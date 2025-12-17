import 'maplibre-gl/dist/maplibre-gl.css'

import type { FeatureCollection, GeoJsonProperties, LineString, MultiLineString } from 'geojson'
import maplibregl, {
  type GeoJSONSource,
  type LngLatBoundsLike,
  type Map as MapLibreMap,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from 'maplibre-gl'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useAppStore } from '@/store/appStore'

type CoordMode = 'wgs84' | 'gcj02'
type BaseMap = 'carto' | 'osm' | 'amap'

type RoadGeometry = LineString | MultiLineString
type RoadFeatureCollection = FeatureCollection<RoadGeometry>

type MapStyleInput = StyleSpecification | string

const ROAD_DATA_URL: Record<CoordMode, string> = {
  wgs84: '/data/chengdu_roads_wgs84.geojson',
  gcj02: '/data/chengdu_roads_gcj02.geojson',
}

const CARTO_STYLE_URL: Record<'light' | 'dark', string> = {
  light: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
}

const OSM_STYLE_URL: Record<'light' | 'dark', string> = {
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
}

const AMAP_TILES = [
  'https://webrd01.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=7&x={x}&y={y}&z={z}',
  'https://webrd02.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=7&x={x}&y={y}&z={z}',
  'https://webrd03.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=7&x={x}&y={y}&z={z}',
  'https://webrd04.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=7&x={x}&y={y}&z={z}',
]

function createAmapRasterStyle(): StyleSpecification {
  return {
    version: 8,
    sources: {
      amap: {
        type: 'raster',
        tiles: AMAP_TILES,
        tileSize: 256,
        attribution: '© 高德地图',
      },
    },
    layers: [{ id: 'base-amap', type: 'raster', source: 'amap' }],
  }
}

const SICHUAN_BOUNDS: LngLatBoundsLike = [
  [97.35, 26.0],
  [108.55, 34.35],
]

function getBaseStyle(baseMap: BaseMap, theme: 'light' | 'dark'): MapStyleInput {
  if (baseMap === 'amap') return createAmapRasterStyle()
  if (baseMap === 'osm') return OSM_STYLE_URL[theme]
  return CARTO_STYLE_URL[theme]
}

function getStyleKey(baseMap: BaseMap, theme: 'light' | 'dark'): string {
  if (baseMap === 'carto' || baseMap === 'osm') return `${baseMap}-${theme}`
  return baseMap
}

function isRoadFeatureCollection(value: unknown): value is RoadFeatureCollection {
  if (!value || typeof value !== 'object') return false
  const v = value as { type?: unknown; features?: unknown }
  return v.type === 'FeatureCollection' && Array.isArray(v.features)
}

function getPropString(props: GeoJsonProperties, key: string, fallback: string): string {
  if (!props) return fallback
  const value = (props as Record<string, unknown>)[key]
  if (typeof value === 'string') return value
  if (value == null) return fallback
  return String(value)
}

function escapeHtml(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function computeGeoJsonBounds(
  geojson: RoadFeatureCollection,
): [[number, number], [number, number]] | null {
  const features = geojson.features
  let minLon = Infinity
  let minLat = Infinity
  let maxLon = -Infinity
  let maxLat = -Infinity

  for (const f of features) {
    const geom = f.geometry
    if (!geom) continue

    if (geom.type === 'LineString') {
      for (const [lon, lat] of geom.coordinates) {
        if (typeof lon !== 'number' || typeof lat !== 'number') continue
        minLon = Math.min(minLon, lon)
        minLat = Math.min(minLat, lat)
        maxLon = Math.max(maxLon, lon)
        maxLat = Math.max(maxLat, lat)
      }
      continue
    }

    if (geom.type === 'MultiLineString') {
      for (const line of geom.coordinates) {
        for (const [lon, lat] of line) {
          if (typeof lon !== 'number' || typeof lat !== 'number') continue
          minLon = Math.min(minLon, lon)
          minLat = Math.min(minLat, lat)
          maxLon = Math.max(maxLon, lon)
          maxLat = Math.max(maxLat, lat)
        }
      }
    }
  }

  if (
    !Number.isFinite(minLon) ||
    !Number.isFinite(minLat) ||
    !Number.isFinite(maxLon) ||
    !Number.isFinite(maxLat)
  ) {
    return null
  }
  return [
    [minLon, minLat],
    [maxLon, maxLat],
  ]
}

export function RoadNetworkPage() {
  const theme = useAppStore((s) => s.theme)

  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const popupRef = useRef<maplibregl.Popup | null>(null)
  const roadsDataRef = useRef<RoadFeatureCollection | null>(null)
  const roadsBoundsRef = useRef<LngLatBoundsLike | null>(null)
  const hoveredRoadIdRef = useRef<number | string | null>(null)
  const baseMapRef = useRef<BaseMap>('carto')
  const styleKeyRef = useRef<string>(getStyleKey(baseMapRef.current, theme))

  const [baseMap, setBaseMap] = useState<BaseMap>('carto')
  const [coordMode, setCoordMode] = useState<CoordMode>('wgs84')
  const [roadsCount, setRoadsCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [baseLoading, setBaseLoading] = useState(true)
  const [roadsError, setRoadsError] = useState<string | null>(null)
  const [mapError, setMapError] = useState<string | null>(null)
  const dataFileName = useMemo(
    () => ROAD_DATA_URL[coordMode].split('/').pop() ?? ROAD_DATA_URL[coordMode],
    [coordMode],
  )

  const buttonClassName = (active: boolean) =>
    [
      'inline-flex items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium transition',
      'focus:outline-none focus:ring-2 focus:ring-slate-400/50 dark:focus:ring-slate-500/50',
      active
        ? 'border-slate-900 bg-slate-900 text-white shadow-sm dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
        : 'border-slate-200 bg-white/60 text-slate-700 hover:bg-white dark:border-slate-700/60 dark:bg-slate-950/40 dark:text-slate-200 dark:hover:bg-slate-900/60',
    ].join(' ')

  const softButtonClassName = (disabled?: boolean) =>
    [
      'inline-flex items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium transition',
      'focus:outline-none focus:ring-2 focus:ring-slate-400/50 dark:focus:ring-slate-500/50',
      disabled
        ? 'cursor-not-allowed border-slate-200 bg-white/40 text-slate-400 dark:border-slate-800 dark:bg-slate-950/30 dark:text-slate-500'
        : 'border-slate-200 bg-white/60 text-slate-700 hover:bg-white dark:border-slate-700/60 dark:bg-slate-950/40 dark:text-slate-200 dark:hover:bg-slate-900/60',
    ].join(' ')

  const onRoadClick = useCallback((e: MapLayerMouseEvent) => {
    const map = mapRef.current
    if (!map) return
    const f = e.features?.[0]
    if (!f) return
    const props = f.properties as GeoJsonProperties
    const name = getPropString(props, 'name', '(未命名道路)')
    const highway = getPropString(props, 'highway', 'unknown')
    const html = `<div class="road-popup"><div class="road-popup__title">${escapeHtml(
      name,
    )}</div><div class="road-popup__meta">highway: ${escapeHtml(highway)}</div></div>`

    popupRef.current?.remove()
    popupRef.current = new maplibregl.Popup({
      closeButton: true,
      closeOnClick: true,
      maxWidth: '320px',
    })
      .setLngLat(e.lngLat)
      .setHTML(html)
      .addTo(map)
  }, [])

  const onRoadMove = useCallback((e: MapLayerMouseEvent) => {
    const map = mapRef.current
    if (!map) return
    const f = e.features?.[0]
    const nextId = f?.id ?? null
    if (hoveredRoadIdRef.current != null && hoveredRoadIdRef.current !== nextId) {
      map.setFeatureState({ source: 'roads', id: hoveredRoadIdRef.current }, { hover: false })
    }
    if (nextId != null && hoveredRoadIdRef.current !== nextId) {
      hoveredRoadIdRef.current = nextId
      map.setFeatureState({ source: 'roads', id: nextId }, { hover: true })
    }
    map.getCanvas().style.cursor = nextId != null ? 'pointer' : ''
  }, [])

  const onRoadLeave = useCallback(() => {
    const map = mapRef.current
    if (!map) return
    map.getCanvas().style.cursor = ''
    if (hoveredRoadIdRef.current != null) {
      map.setFeatureState({ source: 'roads', id: hoveredRoadIdRef.current }, { hover: false })
      hoveredRoadIdRef.current = null
    }
  }, [])

  const bindRoadInteractions = useCallback(
    (map: MapLibreMap) => {
      if (!map.getLayer('roads-line')) return
      map.off('click', 'roads-line', onRoadClick)
      map.off('mousemove', 'roads-line', onRoadMove)
      map.off('mouseleave', 'roads-line', onRoadLeave)
      map.on('click', 'roads-line', onRoadClick)
      map.on('mousemove', 'roads-line', onRoadMove)
      map.on('mouseleave', 'roads-line', onRoadLeave)
    },
    [onRoadClick, onRoadLeave, onRoadMove],
  )

  const ensureRoadLayers = useCallback(
    (map: MapLibreMap, geojson: RoadFeatureCollection) => {
      if (!map.getSource('roads')) {
        map.addSource('roads', { type: 'geojson', data: geojson, generateId: true })
      } else {
        ;(map.getSource('roads') as GeoJSONSource).setData(geojson)
      }

      if (!map.getLayer('roads-glow')) {
        map.addLayer({
          id: 'roads-glow',
          type: 'line',
          source: 'roads',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': [
              'match',
              ['get', 'highway'],
              'motorway',
              '#fb7185',
              'trunk',
              '#fdba74',
              'primary',
              '#fcd34d',
              'secondary',
              '#86efac',
              'tertiary',
              '#7dd3fc',
              'residential',
              '#c4b5fd',
              'service',
              '#cbd5e1',
              '#94a3b8',
            ],
            'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.2, 8, 2.2, 12, 4.0, 15, 7.0],
            'line-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.55, 0.25],
            'line-blur': 1.2,
          },
        })
      }

      if (!map.getLayer('roads-line')) {
        map.addLayer({
          id: 'roads-line',
          type: 'line',
          source: 'roads',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': [
              'case',
              ['boolean', ['feature-state', 'hover'], false],
              '#0ea5e9',
              [
                'match',
                ['get', 'highway'],
                'motorway',
                '#ef4444',
                'trunk',
                '#f97316',
                'primary',
                '#f59e0b',
                'secondary',
                '#22c55e',
                'tertiary',
                '#38bdf8',
                'residential',
                '#a78bfa',
                'service',
                '#94a3b8',
                '#64748b',
              ],
            ],
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              5,
              ['case', ['boolean', ['feature-state', 'hover'], false], 1.2, 0.9],
              8,
              ['case', ['boolean', ['feature-state', 'hover'], false], 2.0, 1.4],
              12,
              ['case', ['boolean', ['feature-state', 'hover'], false], 3.2, 2.2],
              15,
              ['case', ['boolean', ['feature-state', 'hover'], false], 5.2, 3.6],
            ],
            'line-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.95, 0.85],
          },
        })
      }

      bindRoadInteractions(map)
    },
    [bindRoadInteractions],
  )

  const syncRoadOverlay = useCallback(
    (map: MapLibreMap) => {
      const geojson = roadsDataRef.current
      if (!geojson) return
      ensureRoadLayers(map, geojson)
    },
    [ensureRoadLayers],
  )

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: getBaseStyle(baseMapRef.current, theme),
      center: [102.7, 30.8],
      zoom: 5.8,
      hash: true,
      localIdeographFontFamily: 'PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans CJK SC',
    })

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }))
    map.addControl(new maplibregl.FullscreenControl(), 'top-right')

    map.on('load', () => {
      map.fitBounds(SICHUAN_BOUNDS, { padding: 48, duration: 0 })
    })

    map.on('style.load', () => {
      setBaseLoading(false)
      setMapError(null)
      syncRoadOverlay(map)
    })

    map.on('error', (e) => {
      const message =
        e.error instanceof Error ? e.error.message : e.error ? String(e.error) : '未知地图错误'
      setMapError((prev) => prev ?? message)
      setBaseLoading(false)
    })

    mapRef.current = map
    return () => {
      popupRef.current?.remove()
      map.remove()
      mapRef.current = null
    }
  }, [syncRoadOverlay, theme])

  useEffect(() => {
    baseMapRef.current = baseMap
    const map = mapRef.current
    if (!map) return

    const nextKey = getStyleKey(baseMap, theme)
    if (styleKeyRef.current === nextKey) return
    styleKeyRef.current = nextKey
    setMapError(null)
    setBaseLoading(true)
    popupRef.current?.remove()
    popupRef.current = null
    hoveredRoadIdRef.current = null
    map.setStyle(getBaseStyle(baseMap, theme), { diff: false })
  }, [baseMap, theme])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const run = async () => {
      setLoading(true)
      setRoadsError(null)
      setRoadsCount(null)

      try {
        const res = await fetch(ROAD_DATA_URL[coordMode])
        if (!res.ok) throw new Error(`加载失败：${res.status} ${res.statusText}`)
        const raw = (await res.json()) as unknown
        if (!isRoadFeatureCollection(raw)) throw new Error('GeoJSON 格式不正确')
        const geojson = raw

        roadsDataRef.current = geojson
        setRoadsCount(geojson.features.length)

        const bounds = computeGeoJsonBounds(geojson)
        roadsBoundsRef.current = bounds

        const apply = () => {
          ensureRoadLayers(map, geojson)
        }

        if (map.isStyleLoaded()) apply()
        else map.once('style.load', apply)
      } catch (e) {
        setRoadsError(e instanceof Error ? e.message : '未知错误')
      } finally {
        setLoading(false)
      }
    }

    run().catch(() => {})
  }, [coordMode, ensureRoadLayers])

  const fitSichuan = () => {
    const map = mapRef.current
    if (!map) return
    map.fitBounds(SICHUAN_BOUNDS, { padding: 48, duration: 400 })
  }

  const fitRoads = () => {
    const map = mapRef.current
    if (!map) return
    const b = roadsBoundsRef.current
    if (!b) return
    map.fitBounds(b, { padding: 64, maxZoom: 15.5, duration: 400 })
  }

  const alignmentHint =
    (baseMap === 'carto' || baseMap === 'osm') && coordMode === 'gcj02'
      ? '当前：WGS84 底图 + GCJ-02 数据 → 会出现偏移（用于验证）。'
      : baseMap === 'amap' && coordMode === 'wgs84'
        ? '当前：GCJ-02 底图 + WGS84 数据 → 会出现偏移（建议切到 GCJ-02）。'
        : '当前坐标与底图对齐。'

  return (
    <div className="relative right-1/2 left-1/2 -my-8 mr-[-50vw] ml-[-50vw] h-[calc(100vh-5rem)] w-screen">
      <div className="absolute inset-0">
        <div ref={mapContainerRef} className="h-full w-full" />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/5 via-transparent to-transparent dark:from-slate-950/35" />

      <div className="pointer-events-auto absolute top-4 left-4 w-[min(420px,calc(100vw-2rem))] space-y-3 rounded-2xl border border-white/30 bg-white/75 p-4 shadow-xl backdrop-blur md:top-6 md:left-6 dark:border-slate-700/50 dark:bg-slate-950/60">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-base font-semibold">道路网验证（四川视图）</div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Overpass → GeoJSON → MapLibre · {dataFileName}
            </div>
          </div>
          <div className="text-right text-xs text-slate-600 dark:text-slate-300">
            {baseLoading
              ? '底图加载中…'
              : loading
                ? '加载中…'
                : mapError
                  ? `底图错误：${mapError}`
                  : roadsError
                    ? `错误：${roadsError}`
                    : roadsCount != null
                      ? `roads: ${roadsCount}`
                      : '—'}
          </div>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">底图</div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setBaseMap('carto')}
                className={buttonClassName(baseMap === 'carto')}
              >
                Carto（矢量·Voyager）
              </button>
              <button
                type="button"
                onClick={() => setBaseMap('osm')}
                className={buttonClassName(baseMap === 'osm')}
              >
                OSM（矢量·Positron）
              </button>
              <button
                type="button"
                onClick={() => setBaseMap('amap')}
                className={buttonClassName(baseMap === 'amap')}
              >
                高德（GCJ-02）
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
              道路数据坐标
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCoordMode('wgs84')}
                className={buttonClassName(coordMode === 'wgs84')}
              >
                WGS84
              </button>
              <button
                type="button"
                onClick={() => setCoordMode('gcj02')}
                className={buttonClassName(coordMode === 'gcj02')}
              >
                GCJ-02
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">视图</div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={fitSichuan} className={softButtonClassName()}>
                缩放到四川
              </button>
              <button
                type="button"
                onClick={fitRoads}
                disabled={!roadsBoundsRef.current}
                className={softButtonClassName(!roadsBoundsRef.current)}
              >
                缩放到道路
              </button>
            </div>
          </div>

          <div
            className={[
              'rounded-xl border px-3 py-2 text-xs',
              baseMap === 'amap' && coordMode === 'wgs84'
                ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100'
                : baseMap === 'osm' && coordMode === 'gcj02'
                  ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-100',
            ].join(' ')}
          >
            {alignmentHint}
          </div>
        </div>
      </div>

      <div className="pointer-events-auto absolute bottom-4 left-4 hidden rounded-2xl border border-white/30 bg-white/75 px-3 py-2 text-xs text-slate-700 shadow-lg backdrop-blur md:bottom-6 md:left-6 md:block dark:border-slate-700/50 dark:bg-slate-950/60 dark:text-slate-200">
        点击道路查看属性；鼠标悬停高亮。数据脚本：<code>scripts/osm/download_roads.py</code>
      </div>
    </div>
  )
}
