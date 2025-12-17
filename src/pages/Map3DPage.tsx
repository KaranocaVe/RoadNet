import 'maplibre-gl/dist/maplibre-gl.css'

import type { FeatureCollection, GeoJsonProperties, LineString, MultiLineString } from 'geojson'
import maplibregl, {
  type GeoJSONSource,
  type LngLatBoundsLike,
  type Map as MapLibreMap,
  type MapLayerMouseEvent,
  type StyleSpecification,
  type TerrainSpecification,
} from 'maplibre-gl'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useAppStore } from '@/store/appStore'

type BaseMap = 'carto' | 'osm' | 'amap'
type MapStyleInput = StyleSpecification | string
type CoordMode = 'wgs84' | 'gcj02'

type RoadGeometry = LineString | MultiLineString
type RoadFeatureCollection = FeatureCollection<RoadGeometry>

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

const TERRARIUM_TILEJSON_URL = '/terrain/terrarium/tiles.json'

const SICHUAN_BOUNDS: LngLatBoundsLike = [
  [97.35, 26.0],
  [108.55, 34.35],
]

const TERRAIN_MIN_ZOOM = 5

const CHENGDU_CAMERA = {
  center: [104.0656, 30.6622] as [number, number],
  zoom: 12.9,
  pitch: 68,
  bearing: 35,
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

function getBaseStyle(baseMap: BaseMap, theme: 'light' | 'dark'): MapStyleInput {
  if (baseMap === 'amap') return createAmapRasterStyle()
  if (baseMap === 'osm') return OSM_STYLE_URL[theme]
  return CARTO_STYLE_URL[theme]
}

function getStyleKey(baseMap: BaseMap, theme: 'light' | 'dark'): string {
  if (baseMap === 'carto' || baseMap === 'osm') return `${baseMap}-${theme}`
  return baseMap
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

function normalizeBearing(n: number): number {
  const next = ((n % 360) + 360) % 360
  return Number.isFinite(next) ? next : 0
}

function normalizeExaggeration(input: number): number {
  if (!Number.isFinite(input)) return 1.4
  return Math.max(0, Math.min(4, input))
}

function buildTerrainSpec(enabled: boolean, exaggeration: number): TerrainSpecification | null {
  if (!enabled) return null
  return { source: 'dem', exaggeration: normalizeExaggeration(exaggeration) }
}

function getInsertBeforeRoadsId(map: MapLibreMap): string | undefined {
  if (map.getLayer('roads-glow')) return 'roads-glow'
  if (map.getLayer('roads-line')) return 'roads-line'
  return undefined
}

function getInsertBeforeBuildingsId(map: MapLibreMap): string | undefined {
  if (map.getLayer('buildings-3d')) return 'buildings-3d'
  return getInsertBeforeRoadsId(map)
}

export function Map3DPage() {
  const theme = useAppStore((s) => s.theme)

  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const popupRef = useRef<maplibregl.Popup | null>(null)
  const styleKeyRef = useRef<string>(getStyleKey('carto', theme))
  const apply3DRef = useRef<(map: MapLibreMap) => void>(() => {})
  const syncRoadOverlayRef = useRef<(map: MapLibreMap) => void>(() => {})

  const roadsDataRef = useRef<RoadFeatureCollection | null>(null)
  const roadsBoundsRef = useRef<LngLatBoundsLike | null>(null)
  const hoveredRoadIdRef = useRef<number | string | null>(null)

  const optionsRef = useRef({
    terrainEnabled: true,
    hillshadeEnabled: true,
    skyEnabled: true,
    buildingsEnabled: true,
    exaggeration: 1.0,
  })

  const [baseMap, setBaseMap] = useState<BaseMap>('carto')
  const [coordMode, setCoordMode] = useState<CoordMode>('wgs84')
  const [baseLoading, setBaseLoading] = useState(true)
  const [roadsLoading, setRoadsLoading] = useState(false)
  const [mapError, setMapError] = useState<string | null>(null)
  const [roadsError, setRoadsError] = useState<string | null>(null)
  const [roadsCount, setRoadsCount] = useState<number | null>(null)

  const [terrainEnabled, setTerrainEnabled] = useState(true)
  const [hillshadeEnabled, setHillshadeEnabled] = useState(true)
  const [skyEnabled, setSkyEnabled] = useState(true)
  const [roadsEnabled, setRoadsEnabled] = useState(true)
  const [buildingsEnabled, setBuildingsEnabled] = useState(true)
  const [exaggeration, setExaggeration] = useState(1.0)

  const [pitch, setPitch] = useState(CHENGDU_CAMERA.pitch)
  const [bearing, setBearing] = useState(CHENGDU_CAMERA.bearing)

  useEffect(() => {
    optionsRef.current = {
      terrainEnabled,
      hillshadeEnabled,
      skyEnabled,
      buildingsEnabled,
      exaggeration,
    }
  }, [buildingsEnabled, exaggeration, hillshadeEnabled, skyEnabled, terrainEnabled])

  const buttonClassName = (active: boolean) =>
    [
      'inline-flex items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium transition',
      'focus:outline-none focus:ring-2 focus:ring-slate-400/50 dark:focus:ring-slate-500/50',
      active
        ? 'border-slate-900 bg-slate-900 text-white shadow-sm dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
        : 'border-slate-200 bg-white/60 text-slate-700 hover:bg-white dark:border-slate-700/60 dark:bg-slate-950/40 dark:text-slate-200 dark:hover:bg-slate-900/60',
    ].join(' ')

  const toggleClassName = (active: boolean) =>
    [
      'inline-flex items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium transition',
      'focus:outline-none focus:ring-2 focus:ring-slate-400/50 dark:focus:ring-slate-500/50',
      active
        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:border-emerald-400/40 dark:bg-emerald-400/10 dark:text-emerald-100'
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

  const unbindRoadInteractions = useCallback(
    (map: MapLibreMap) => {
      map.off('click', 'roads-line', onRoadClick)
      map.off('mousemove', 'roads-line', onRoadMove)
      map.off('mouseleave', 'roads-line', onRoadLeave)
      map.getCanvas().style.cursor = ''
      if (hoveredRoadIdRef.current != null) {
        map.setFeatureState({ source: 'roads', id: hoveredRoadIdRef.current }, { hover: false })
        hoveredRoadIdRef.current = null
      }
    },
    [onRoadClick, onRoadLeave, onRoadMove],
  )

  const removeRoadOverlay = useCallback(
    (map: MapLibreMap) => {
      popupRef.current?.remove()
      popupRef.current = null
      if (map.getSource('roads')) {
        unbindRoadInteractions(map)
      }
      if (map.getLayer('roads-line')) map.removeLayer('roads-line')
      if (map.getLayer('roads-glow')) map.removeLayer('roads-glow')
      if (map.getSource('roads')) {
        map.removeSource('roads')
      }
    },
    [unbindRoadInteractions],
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
            'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.2, 12, 2.4, 15, 4.2],
            'line-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.5, 0.22],
            'line-blur': 1.0,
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
              9,
              ['case', ['boolean', ['feature-state', 'hover'], false], 1.4, 1.0],
              12,
              ['case', ['boolean', ['feature-state', 'hover'], false], 2.4, 1.6],
              15,
              ['case', ['boolean', ['feature-state', 'hover'], false], 4.4, 3.0],
            ],
            'line-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.98, 0.9],
          },
        })
      }

      bindRoadInteractions(map)
    },
    [bindRoadInteractions],
  )

  const apply3D = useCallback(
    (map: MapLibreMap) => {
      const { terrainEnabled, hillshadeEnabled, skyEnabled, buildingsEnabled, exaggeration } =
        optionsRef.current
      const zoom = map.getZoom()
      const terrainActive = terrainEnabled && zoom >= TERRAIN_MIN_ZOOM
      const hillshadeId = 'dem-hillshade'

      if (!map.getSource('dem')) {
        map.addSource('dem', {
          type: 'raster-dem',
          url: TERRARIUM_TILEJSON_URL,
          tileSize: 256,
          maxzoom: 15,
          encoding: 'terrarium',
        })
      }

      map.setTerrain(buildTerrainSpec(terrainActive, exaggeration))

      const hasHillshade = Boolean(map.getLayer(hillshadeId))
      if (hillshadeEnabled && terrainActive && !hasHillshade) {
        map.addLayer(
          {
            id: hillshadeId,
            type: 'hillshade',
            source: 'dem',
            paint: {
              'hillshade-exaggeration': 0.35,
              'hillshade-shadow-color': 'rgba(15, 23, 42, 0.25)',
              'hillshade-highlight-color': 'rgba(255, 255, 255, 0.55)',
            },
          },
          getInsertBeforeBuildingsId(map),
        )
      } else if ((!hillshadeEnabled || !terrainActive) && hasHillshade) {
        map.removeLayer(hillshadeId)
      }

      if (skyEnabled && terrainActive) {
        map.setSky({
          'sky-color': '#88C6FC',
          'horizon-color': '#ffffff',
          'sky-horizon-blend': 0.8,
          'atmosphere-blend': 0.85,
          ...(terrainEnabled
            ? {
                'fog-color': '#eef6ff',
                'fog-ground-blend': 0.35,
                'horizon-fog-blend': 0.85,
              }
            : {}),
        })
      } else {
        map.setSky({
          'sky-color': 'rgba(0,0,0,0)',
          'horizon-color': 'rgba(0,0,0,0)',
          'fog-color': 'rgba(0,0,0,0)',
          'fog-ground-blend': 0,
          'horizon-fog-blend': 0,
          'sky-horizon-blend': 0,
          'atmosphere-blend': 0,
        })
      }

      const buildingsLayerId = 'buildings-3d'
      const can3DBuildings = Boolean(map.getSource('carto'))
      const hasBuildings = Boolean(map.getLayer(buildingsLayerId))

      const buildingsColor: unknown = [
        'case',
        ['has', 'colour'],
        ['get', 'colour'],
        theme === 'dark' ? '#334155' : '#cbd5e1',
      ]
      const buildingsOpacity = theme === 'dark' ? 0.78 : 0.72

      if (buildingsEnabled && can3DBuildings) {
        if (!hasBuildings) {
          map.addLayer(
            {
              id: buildingsLayerId,
              type: 'fill-extrusion',
              source: 'carto',
              'source-layer': 'building',
              minzoom: 12,
              filter: ['!=', ['get', 'hide_3d'], true],
              paint: {
                'fill-extrusion-color': buildingsColor as never,
                'fill-extrusion-height': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  12,
                  0,
                  13,
                  ['case', ['has', 'render_height'], ['get', 'render_height'], 6],
                ],
                'fill-extrusion-base': [
                  'case',
                  ['has', 'render_min_height'],
                  ['get', 'render_min_height'],
                  0,
                ],
                'fill-extrusion-opacity': buildingsOpacity,
              },
            },
            getInsertBeforeRoadsId(map),
          )
        } else {
          map.setPaintProperty(buildingsLayerId, 'fill-extrusion-color', buildingsColor as never)
          map.setPaintProperty(buildingsLayerId, 'fill-extrusion-opacity', buildingsOpacity)
        }
      } else if (hasBuildings) {
        map.removeLayer(buildingsLayerId)
      }
    },
    [theme],
  )

  useEffect(() => {
    apply3DRef.current = apply3D
  }, [apply3D])

  useEffect(() => {
    syncRoadOverlayRef.current = (map: MapLibreMap) => {
      const geojson = roadsDataRef.current
      if (!roadsEnabled) {
        removeRoadOverlay(map)
        return
      }
      if (!geojson) return
      ensureRoadLayers(map, geojson)
    }
  }, [ensureRoadLayers, removeRoadOverlay, roadsEnabled])

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: getBaseStyle('carto', theme),
      center: CHENGDU_CAMERA.center,
      zoom: CHENGDU_CAMERA.zoom,
      pitch: CHENGDU_CAMERA.pitch,
      bearing: CHENGDU_CAMERA.bearing,
      maxPitch: 85,
      dragRotate: true,
      pitchWithRotate: true,
      hash: true,
      localIdeographFontFamily: 'PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans CJK SC',
    })

    ;(window as unknown as { __map3d?: MapLibreMap }).__map3d = map

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }))
    map.addControl(new maplibregl.FullscreenControl(), 'top-right')

    map.on('load', () => {
      map.easeTo({ pitch: CHENGDU_CAMERA.pitch, bearing: CHENGDU_CAMERA.bearing, duration: 0 })
    })

    map.on('styledataloading', () => {
      setBaseLoading(true)
      setMapError(null)
    })

    map.on('style.load', () => {
      setBaseLoading(false)
      setMapError(null)
      apply3DRef.current(map)
      syncRoadOverlayRef.current(map)
    })

    map.on('error', (e) => {
      const message =
        e.error instanceof Error ? e.error.message : e.error ? String(e.error) : '未知地图错误'
      if (message.includes('DEM data')) {
        setMapError('DEM 越界：已自动关闭地形，请放大后再开')
        setTerrainEnabled(false)
        map.setTerrain(null)
        if (map.getLayer('dem-hillshade')) map.removeLayer('dem-hillshade')
        setBaseLoading(false)
        return
      }
      setMapError((prev) => prev ?? message)
      setBaseLoading(false)
    })

    let raf = 0
    const scheduleCameraSync = () => {
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        raf = 0
        setPitch(map.getPitch())
        setBearing(normalizeBearing(map.getBearing()))
      })
    }
    map.on('move', scheduleCameraSync)

    mapRef.current = map
    return () => {
      map.off('move', scheduleCameraSync)
      popupRef.current?.remove()
      popupRef.current = null
      map.remove()
      mapRef.current = null
      delete (window as unknown as { __map3d?: MapLibreMap }).__map3d
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [theme])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const nextKey = getStyleKey(baseMap, theme)
    if (styleKeyRef.current === nextKey) return
    styleKeyRef.current = nextKey
    map.setStyle(getBaseStyle(baseMap, theme), { diff: false })
  }, [baseMap, theme])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const run = () => {
      if (!map.isStyleLoaded()) return
      apply3D(map)
    }

    run()
    if (!map.isStyleLoaded()) map.once('style.load', run)
  }, [apply3D, buildingsEnabled, exaggeration, hillshadeEnabled, skyEnabled, terrainEnabled])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const run = () => {
      if (!map.isStyleLoaded()) return
      syncRoadOverlayRef.current(map)
    }

    run()
    if (!map.isStyleLoaded()) map.once('style.load', run)
  }, [roadsEnabled])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const run = async () => {
      setRoadsLoading(true)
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
        roadsBoundsRef.current = computeGeoJsonBounds(geojson)

        if (roadsEnabled) {
          const apply = () => ensureRoadLayers(map, geojson)
          if (map.isStyleLoaded()) apply()
          else map.once('style.load', apply)
        }
      } catch (e) {
        setRoadsError(e instanceof Error ? e.message : '未知错误')
      } finally {
        setRoadsLoading(false)
      }
    }

    run().catch(() => {})
  }, [coordMode, ensureRoadLayers, roadsEnabled])

  const setMapPitch = (next: number) => {
    const map = mapRef.current
    const clamped = clamp(next, 0, 85)
    setPitch(clamped)
    if (!map) return
    map.setPitch(clamped)
  }

  const setMapBearing = (next: number) => {
    const map = mapRef.current
    const normalized = normalizeBearing(next)
    setBearing(normalized)
    if (!map) return
    map.setBearing(normalized)
  }

  const fitSichuan = () => {
    const map = mapRef.current
    if (!map) return
    map.fitBounds(SICHUAN_BOUNDS, { padding: 56, duration: 400 })
  }

  const fitRoads = () => {
    const map = mapRef.current
    if (!map) return
    const b = roadsBoundsRef.current
    if (!b) return
    map.fitBounds(b, { padding: 64, maxZoom: 15.8, duration: 450 })
  }

  const viewChuanxi = () => {
    const map = mapRef.current
    if (!map) return
    map.easeTo({ center: [101.85, 30.05], zoom: 7.4, pitch: 72, bearing: 25, duration: 650 })
  }

  const viewChengdu = () => {
    const map = mapRef.current
    if (!map) return
    map.easeTo({
      center: CHENGDU_CAMERA.center,
      zoom: CHENGDU_CAMERA.zoom,
      pitch: CHENGDU_CAMERA.pitch,
      bearing: CHENGDU_CAMERA.bearing,
      duration: 650,
    })
  }

  const viewTopDown = () => {
    const map = mapRef.current
    if (!map) return
    map.easeTo({ pitch: 0, bearing: 0, duration: 450 })
  }

  const label = useMemo(() => {
    if (baseLoading) return '底图加载中…'
    if (mapError) return `底图错误：${mapError}`
    if (roadsLoading) return '道路加载中…'
    if (roadsError) return `道路错误：${roadsError}`
    return roadsCount != null ? `roads: ${roadsCount}` : '—'
  }, [baseLoading, mapError, roadsCount, roadsError, roadsLoading])

  return (
    <div className="relative right-1/2 left-1/2 -my-8 mr-[-50vw] ml-[-50vw] h-[calc(100vh-5rem)] w-screen">
      <div className="absolute inset-0">
        <div ref={mapContainerRef} className="h-full w-full" />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/5 via-transparent to-transparent dark:from-slate-950/35" />

      <div className="pointer-events-auto absolute top-4 left-4 w-[min(440px,calc(100vw-2rem))] space-y-3 rounded-2xl border border-white/30 bg-white/75 p-4 shadow-xl backdrop-blur md:top-6 md:left-6 dark:border-slate-700/50 dark:bg-slate-950/60">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-base font-semibold">3D 建筑验证（成都）</div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              MapLibre · Terrain + Buildings + Roads
            </div>
          </div>
          <div className="text-right text-xs text-slate-600 dark:text-slate-300">{label}</div>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">底图</div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setBaseMap('carto')
                  setCoordMode('wgs84')
                }}
                className={buttonClassName(baseMap === 'carto')}
              >
                Carto（矢量）
              </button>
              <button
                type="button"
                onClick={() => {
                  setBaseMap('osm')
                  setCoordMode('wgs84')
                }}
                className={buttonClassName(baseMap === 'osm')}
              >
                OSM（矢量）
              </button>
              <button
                type="button"
                onClick={() => {
                  setBaseMap('amap')
                  setCoordMode('gcj02')
                }}
                className={buttonClassName(baseMap === 'amap')}
              >
                高德（栅格）
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">叠加</div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setTerrainEnabled((v) => !v)}
                className={toggleClassName(terrainEnabled)}
              >
                地形
              </button>
              <button
                type="button"
                onClick={() => setHillshadeEnabled((v) => !v)}
                className={toggleClassName(hillshadeEnabled)}
              >
                阴影
              </button>
              <button
                type="button"
                onClick={() => setSkyEnabled((v) => !v)}
                className={toggleClassName(skyEnabled)}
              >
                天空
              </button>
              <button
                type="button"
                onClick={() => setRoadsEnabled((v) => !v)}
                className={toggleClassName(roadsEnabled)}
              >
                道路
              </button>
              <button
                type="button"
                onClick={() => setBuildingsEnabled((v) => !v)}
                className={toggleClassName(buildingsEnabled)}
              >
                建筑
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">道路坐标</div>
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
            <div className="flex items-center justify-between text-xs">
              <div className="font-medium text-slate-600 dark:text-slate-300">夸张</div>
              <div className="text-slate-500 dark:text-slate-300">
                {normalizeExaggeration(exaggeration).toFixed(1)}×
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={4}
              step={0.1}
              value={exaggeration}
              onChange={(e) => setExaggeration(Number(e.target.value))}
              className="w-full accent-slate-900 dark:accent-slate-100"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <div className="font-medium text-slate-600 dark:text-slate-300">倾斜</div>
              <div className="text-slate-500 dark:text-slate-300">{Math.round(pitch)}°</div>
            </div>
            <input
              type="range"
              min={0}
              max={85}
              step={1}
              value={Math.round(pitch)}
              onChange={(e) => setMapPitch(Number(e.target.value))}
              className="w-full accent-slate-900 dark:accent-slate-100"
            />

            <div className="flex items-center justify-between text-xs">
              <div className="font-medium text-slate-600 dark:text-slate-300">方向</div>
              <div className="text-slate-500 dark:text-slate-300">
                {Math.round(normalizeBearing(bearing))}°
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={Math.round(normalizeBearing(bearing))}
              onChange={(e) => setMapBearing(Number(e.target.value))}
              className="w-full accent-slate-900 dark:accent-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300">视图</div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={viewChengdu} className={buttonClassName(false)}>
                成都（建筑）
              </button>
              <button
                type="button"
                onClick={fitRoads}
                disabled={!roadsBoundsRef.current}
                className={buttonClassName(false)}
              >
                缩放到道路
              </button>
              <button type="button" onClick={viewChuanxi} className={buttonClassName(false)}>
                川西高山
              </button>
              <button type="button" onClick={fitSichuan} className={buttonClassName(false)}>
                四川
              </button>
              <button type="button" onClick={viewTopDown} className={buttonClassName(false)}>
                俯视（2D）
              </button>
            </div>
          </div>

          <div
            className={[
              'rounded-xl border px-3 py-2 text-xs',
              baseMap === 'amap'
                ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-100',
            ].join(' ')}
          >
            {baseMap === 'amap'
              ? '高德为 GCJ-02 栅格底图：与 DEM/矢量底图可能不完全对齐，仅用于对比。'
              : '矢量底图 + DEM 地形：可用于验证成都 3D 建筑与道路叠加可行性。'}
          </div>
        </div>
      </div>
    </div>
  )
}
