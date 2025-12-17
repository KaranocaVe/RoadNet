import react from '@vitejs/plugin-react'
import type { Connect, Plugin } from 'vite'
import svgr from 'vite-plugin-svgr'
import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

function terrariumProxyMiddleware(): Connect.NextHandleFunction {
  const prefix = '/terrain/terrarium/'

  return async (req, res, next) => {
    try {
      const rawUrl = req.url
      if (!rawUrl) return next()
      const url = new URL(rawUrl, 'http://127.0.0.1:5173')
      const path = url.pathname
      if (!path.startsWith(prefix)) return next()

      const rest = path.slice(prefix.length)
      if (rest === 'tiles.json') {
        const tilejson = {
          tilejson: '2.0.0',
          name: 'terrarium',
          version: '1.0.0',
          scheme: 'xyz',
          tiles: ['/terrain/terrarium/{z}/{x}/{y}.png'],
          minzoom: 0,
          maxzoom: 15,
          bounds: [-180, -85.051129, 180, 85.051129],
          attribution: 'Elevation tiles (Terrarium)',
        }
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        res.end(JSON.stringify(tilejson))
        return
      }

      const match = rest.match(/^(\d+)\/(\d+)\/(\d+)\.png$/)
      if (!match) {
        res.statusCode = 400
        res.end('Bad terrain tile request')
        return
      }

      const [, z, x, y] = match
      const upstream = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`
      const upstreamRes = await fetch(upstream)

      if (!upstreamRes.ok) {
        res.statusCode = upstreamRes.status
        res.end(await upstreamRes.text())
        return
      }

      res.statusCode = 200
      res.setHeader('Content-Type', upstreamRes.headers.get('content-type') ?? 'image/png')
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable')
      res.end(Buffer.from(await upstreamRes.arrayBuffer()))
    } catch (e) {
      res.statusCode = 502
      res.end(e instanceof Error ? e.message : 'Terrain proxy error')
    }
  }
}

function terrariumProxyPlugin(): Plugin {
  const middleware = terrariumProxyMiddleware()
  return {
    name: 'terrarium-proxy',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tsconfigPaths({ projects: ['./tsconfig.app.json'] }),
    svgr(),
    terrariumProxyPlugin(),
  ],
  test: {
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['tests/e2e/**'],
    passWithNoTests: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
    globals: true,
    css: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
    },
  },
})
