import type { FeatureCollection, LineString, MultiLineString } from 'geojson'
import type { GeoJSONSource, Map as MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl'

export type RoadGeometry = LineString | MultiLineString
export type RoadFeatureCollection = FeatureCollection<RoadGeometry>

export type RoadStyleOptions = {
  minzoom?: number
}

export type RoadInteractionHandlers = {
  onClick?: (e: MapLayerMouseEvent) => void
  onMove?: (e: MapLayerMouseEvent) => void
  onLeave?: () => void
}

export const ROAD_SOURCE_ID = 'roads'
export const ROAD_GLOW_LAYER_ID = 'roads-glow'
export const ROAD_LINE_LAYER_ID = 'roads-line'

export function ensureRoadSource(map: MapLibreMap, geojson: RoadFeatureCollection) {
  if (!map.getSource(ROAD_SOURCE_ID)) {
    map.addSource(ROAD_SOURCE_ID, { type: 'geojson', data: geojson, generateId: true })
  } else {
    ;(map.getSource(ROAD_SOURCE_ID) as GeoJSONSource).setData(geojson)
  }
}

export function ensureRoadLayers(map: MapLibreMap, options?: RoadStyleOptions) {
  const minzoom = options?.minzoom

  if (!map.getLayer(ROAD_GLOW_LAYER_ID)) {
    map.addLayer({
      id: ROAD_GLOW_LAYER_ID,
      type: 'line',
      source: ROAD_SOURCE_ID,
      minzoom,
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

  if (!map.getLayer(ROAD_LINE_LAYER_ID)) {
    map.addLayer({
      id: ROAD_LINE_LAYER_ID,
      type: 'line',
      source: ROAD_SOURCE_ID,
      minzoom,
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
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.0, 12, 1.6, 15, 3.0],
        'line-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.98, 0.9],
      },
    })
  }
}

export function bindRoadInteractions(map: MapLibreMap, handlers: RoadInteractionHandlers) {
  if (!map.getLayer(ROAD_LINE_LAYER_ID)) return
  if (handlers.onClick) {
    map.off('click', ROAD_LINE_LAYER_ID, handlers.onClick)
    map.on('click', ROAD_LINE_LAYER_ID, handlers.onClick)
  }
  if (handlers.onMove) {
    map.off('mousemove', ROAD_LINE_LAYER_ID, handlers.onMove)
    map.on('mousemove', ROAD_LINE_LAYER_ID, handlers.onMove)
  }
  if (handlers.onLeave) {
    map.off('mouseleave', ROAD_LINE_LAYER_ID, handlers.onLeave)
    map.on('mouseleave', ROAD_LINE_LAYER_ID, handlers.onLeave)
  }
}

export function unbindRoadInteractions(map: MapLibreMap, handlers: RoadInteractionHandlers) {
  if (handlers.onClick) map.off('click', ROAD_LINE_LAYER_ID, handlers.onClick)
  if (handlers.onMove) map.off('mousemove', ROAD_LINE_LAYER_ID, handlers.onMove)
  if (handlers.onLeave) map.off('mouseleave', ROAD_LINE_LAYER_ID, handlers.onLeave)
}

export function removeRoadOverlay(map: MapLibreMap) {
  if (map.getLayer(ROAD_LINE_LAYER_ID)) map.removeLayer(ROAD_LINE_LAYER_ID)
  if (map.getLayer(ROAD_GLOW_LAYER_ID)) map.removeLayer(ROAD_GLOW_LAYER_ID)
  if (map.getSource(ROAD_SOURCE_ID)) map.removeSource(ROAD_SOURCE_ID)
}
