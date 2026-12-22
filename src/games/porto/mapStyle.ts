/** One MapLibre style for the whole city, with a satellite skin and a vector-map skin over the same 3D. */
import type { LayerSpecification, Map as MapLibreMap, SkySpecification, StyleSpecification } from 'maplibre-gl';
import type { LightingMood, MapView } from './types';

/** Terrain is drawn a little taller than life so Porto's hills read on a flat screen. */
export const EXAGGERATION = 1.25;
/** Custom 3D layers slot in just below the buildings, which then draw over them. */
export const BUILDINGS_LAYER = 'buildings';
export const STREETS_SOURCE = 'streets';

const TERRAIN_SOURCE = 'terrain-dem';

type Expression = ['interpolate', ...unknown[]] | ['match', ...unknown[]] | ['all', ...unknown[]] | ['case', ...unknown[]];
type Paint = Record<string, unknown>;

/** Real street widths in metres, turned into pixels: a pixel halves in size with every zoom level. */
function streetWidth(factor: number, extraMeters = 0): Expression {
  const meters = (value: number): number => value * factor + extraMeters;
  const at = (zoom: number): Expression => {
    const pixelsPerMeter = 2 ** zoom / (78_271.5 * Math.cos((41.15 * Math.PI) / 180));
    const px = (value: number): number => Math.max(meters(value) * pixelsPerMeter, 0.4);
    return ['match', ['get', 'class'], 'motorway', px(11), 'trunk', px(11), 'primary', px(10), 'secondary', px(8.5), 'tertiary', px(7.5), 'minor', px(5.5), 'service', px(3.5), px(2.5)];
  };
  return ['interpolate', ['exponential', 2], ['zoom'], 12, at(12), 22, at(22)];
}

/** Translucent over the imagery from above; solid walls once you are down in the street. */
const SATELLITE_BUILDING_OPACITY: Expression = ['interpolate', ['linear'], ['zoom'], 16.5, 0.78, 18.5, 1];

const STREET_CLASSES = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'];
const isStreet: Expression = ['all', ['==', ['geometry-type'], 'LineString'], ['match', ['get', 'class'], STREET_CLASSES, true, false], ['!=', ['get', 'brunnel'], 'tunnel']];
const isPath: Expression = ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'class'], 'path'], ['!=', ['get', 'brunnel'], 'tunnel']];
const isRail: Expression = ['all', ['==', ['geometry-type'], 'LineString'], ['match', ['get', 'class'], ['rail', 'transit'], true, false], ['!=', ['get', 'brunnel'], 'tunnel']];
const NAME = ['coalesce', ['get', 'name:pt'], ['get', 'name']];

function layer(spec: Record<string, unknown>): LayerSpecification {
  return spec as unknown as LayerSpecification;
}

function vector(id: string, type: string, sourceLayer: string, rest: Record<string, unknown>): LayerSpecification {
  return layer({ id, type, source: STREETS_SOURCE, 'source-layer': sourceLayer, ...rest });
}

const height = ['coalesce', ['get', 'render_height'], 8];
const minHeight = ['coalesce', ['get', 'render_min_height'], 0];

/** Layers that belong to one skin only. Everything else is shared. */
const SKIN_LAYERS: Record<MapView, readonly string[]> = {
  satellite: ['satellite', 'mood-wash', 'street-glow', 'street-veil', 'lane-marks'],
  vector: ['land', 'green', 'park', 'sand', 'water', 'street-casing', 'path', 'street', 'rail'],
};

export function buildPortoStyle(): StyleSpecification {
  const label = { 'text-font': ['Noto Sans Bold'], 'text-field': NAME };
  const halo = { 'text-halo-color': 'rgba(9, 22, 36, 0.78)', 'text-halo-width': 1.5, 'text-halo-blur': 0.4 };
  const layers: LayerSpecification[] = [
    layer({ id: 'background', type: 'background', paint: { 'background-color': '#39505a' } }),

    // ---- satellite skin
    layer({ id: 'satellite', type: 'raster', source: 'satellite', paint: { 'raster-fade-duration': 200, 'raster-resampling': 'linear' } }),
    layer({ id: 'mood-wash', type: 'background', paint: { 'background-color': '#ffb066', 'background-opacity': 0 } }),
    vector('street-glow', 'line', 'transportation', {
      minzoom: 13,
      filter: isStreet,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffb45e', 'line-opacity': 0, 'line-width': streetWidth(1.5), 'line-blur': ['interpolate', ['exponential', 2], ['zoom'], 14, 2, 20, 60] },
    }),
    vector('street-veil', 'line', 'transportation', {
      minzoom: 13,
      filter: isStreet,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      // Imagery stops at zoom 19; close up, a paved surface carries the street instead.
      paint: { 'line-color': '#8b8680', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 16, 0.08, 19.5, 0.62], 'line-width': streetWidth(1) },
    }),

    vector('lane-marks', 'line', 'transportation', {
      minzoom: 18,
      filter: ['all', isStreet, ['match', ['get', 'class'], ['primary', 'secondary', 'tertiary'], true, false], ['!=', ['get', 'ramp'], 1]],
      paint: { 'line-color': '#f4f1e8', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 18.5, 0, 19.5, 0.6], 'line-width': streetWidth(0.018), 'line-dasharray': [18, 22] },
    }),

    // ---- vector skin
    layer({ id: 'land', type: 'background', paint: { 'background-color': '#efebe2' } }),
    vector('green', 'fill', 'landcover', {
      filter: ['match', ['get', 'class'], ['wood', 'grass'], true, false],
      paint: { 'fill-color': ['match', ['get', 'class'], 'wood', '#b5d3a2', '#cbe2b6'] },
    }),
    vector('park', 'fill', 'park', { paint: { 'fill-color': '#c2deab', 'fill-opacity': 0.7 } }),
    vector('sand', 'fill', 'landcover', { filter: ['==', ['get', 'class'], 'sand'], paint: { 'fill-color': '#f3e3b8' } }),
    vector('water', 'fill', 'water', { filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': '#8dc4e6' } }),
    vector('street-casing', 'line', 'transportation', {
      minzoom: 12,
      filter: isStreet,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#c9c1b1', 'line-width': streetWidth(1.25, 0.8) },
    }),
    vector('path', 'line', 'transportation', {
      minzoom: 14,
      filter: isPath,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#fbf7ee', 'line-width': streetWidth(1) },
    }),
    vector('street', 'line', 'transportation', {
      minzoom: 11,
      filter: isStreet,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['match', ['get', 'class'], ['motorway', 'trunk'], '#f7c46c', 'primary', '#fbdc8f', 'secondary', '#fdeebb', '#ffffff'],
        'line-width': streetWidth(1.25),
      },
    }),
    vector('rail', 'line', 'transportation', { minzoom: 13, filter: isRail, paint: { 'line-color': '#a7a3a0', 'line-width': 1.6, 'line-dasharray': [4, 2] } }),

    // ---- shared: 3D city
    vector(BUILDINGS_LAYER, 'fill-extrusion', 'building', {
      minzoom: 13,
      filter: ['!', ['has', 'hide_3d']],
      paint: {
        'fill-extrusion-height': height,
        'fill-extrusion-base': minHeight,
        'fill-extrusion-opacity': SATELLITE_BUILDING_OPACITY,
        'fill-extrusion-vertical-gradient': true,
      },
    }),

    // ---- shared: labels
    vector('street-names', 'symbol', 'transportation_name', {
      minzoom: 15,
      // Down in the street they would be painted across the walls.
      maxzoom: 19.2,
      // Tunnel names would float over the houses above them.
      filter: [
        'all',
        ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'path'], true, false],
        ['!=', ['slice', ['coalesce', ['get', 'name'], ''], 0, 5], 'Túnel'],
      ],
      layout: { ...label, 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-size': 12.5, 'text-max-angle': 30, 'text-padding': 12 },
      paint: { 'text-color': '#ffffff', 'text-opacity': ['interpolate', ['linear'], ['zoom'], 17, 0.82, 18.6, 0.45], ...halo },
    }),
    vector('water-names', 'symbol', 'water_name', {
      layout: { ...label, 'text-font': ['Noto Sans Italic'], 'text-size': 14, 'text-letter-spacing': 0.08 },
      paint: { 'text-color': '#d6ecfb', 'text-opacity': 0.85, ...halo },
    }),
    vector('place-names', 'symbol', 'place', {
      maxzoom: 17,
      filter: ['match', ['get', 'class'], ['city', 'town', 'village', 'suburb', 'quarter', 'neighbourhood'], true, false],
      layout: {
        ...label,
        'text-size': ['match', ['get', 'class'], 'city', 19, 'town', 16, 'suburb', 14, 12],
        'text-letter-spacing': 0.04,
        'text-max-width': 8,
        'text-padding': 18,
      },
      paint: { 'text-color': '#ffffff', 'text-opacity': 0.92, ...halo },
    }),
  ];

  return {
    version: 8,
    // Terrain keeps a painted copy of the ground; a fading colour would be frozen into it half-way.
    transition: { duration: 0, delay: 0 },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      satellite: {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
      },
      [TERRAIN_SOURCE]: {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 15,
        attribution: 'Terrain: Mapzen',
      },
      [STREETS_SOURCE]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    },
    terrain: { source: TERRAIN_SOURCE, exaggeration: EXAGGERATION },
    layers,
  };
}

// -------------------------------------------------------------------------- moods

interface MoodSpec {
  sky: SkySpecification;
  /** Compass azimuth and height above the horizon, degrees. Shared by MapLibre and Three.js. */
  sun: { azimuth: number; altitude: number; color: string; intensity: number };
  /** Three.js fill light: sky colour, bounce colour, strength. */
  hemisphere: { sky: string; ground: string; intensity: number };
  sunStrength: number;
  /** Light on the street-level façades: sun strength, open sky, bounce from the street, window reflections. */
  facade: { sunStrength: number; sky: string; bounce: string; glass: string };
  satellite: Paint;
  wash: { color: string; opacity: number };
  glow: number;
  /** Building colour by height: 0 m, 9 m, 20 m, 45 m and up. */
  buildings: Record<MapView, readonly [string, string, string, string]>;
  /** 0 = day, 1 = headlights on. */
  night: number;
}

export const MOODS: Record<LightingMood, MoodSpec> = {
  golden: {
    sky: {
      'sky-color': '#5b8fc7',
      'horizon-color': '#ffd9a8',
      'fog-color': '#f3cfa4',
      'sky-horizon-blend': 0.75,
      'horizon-fog-blend': 0.7,
      'fog-ground-blend': 0.72,
      'atmosphere-blend': 0,
    },
    sun: { azimuth: 248, altitude: 28, color: '#ffe2b8', intensity: 0.42 },
    hemisphere: { sky: '#c4d6f2', ground: '#b08a63', intensity: 1.5 },
    sunStrength: 3.4,
    facade: { sunStrength: 0.85, sky: '#a3b4d0', bounce: '#9a8268', glass: '#e8c49a' },
    satellite: { 'raster-saturation': 0.12, 'raster-contrast': 0.08, 'raster-brightness-max': 1, 'raster-brightness-min': 0.03 },
    wash: { color: '#ff9d45', opacity: 0.07 },
    glow: 0,
    buildings: {
      satellite: ['#d9a583', '#ecd2ac', '#eeddc2', '#e3dacb'],
      vector: ['#ecd9c2', '#f3e6d2', '#f4ebdd', '#e9e4da'],
    },
    night: 0,
  },
  noon: {
    sky: {
      'sky-color': '#3f8edb',
      'horizon-color': '#d9ecf8',
      'fog-color': '#dcebf3',
      'sky-horizon-blend': 0.7,
      'horizon-fog-blend': 0.6,
      'fog-ground-blend': 0.8,
      'atmosphere-blend': 0,
    },
    sun: { azimuth: 200, altitude: 62, color: '#ffffff', intensity: 0.32 },
    hemisphere: { sky: '#dcebfb', ground: '#a89c86', intensity: 1.8 },
    sunStrength: 3.4,
    facade: { sunStrength: 0.8, sky: '#b9c9de', bounce: '#9c9484', glass: '#a9cbe8' },
    satellite: { 'raster-saturation': 0.08, 'raster-contrast': 0.06, 'raster-brightness-max': 1, 'raster-brightness-min': 0.04 },
    wash: { color: '#ffffff', opacity: 0 },
    glow: 0,
    buildings: {
      satellite: ['#d3a88f', '#e8dcc6', '#ebe5d8', '#dfe0de'],
      vector: ['#e6ddd1', '#eee9e0', '#f1eee8', '#e6e8ea'],
    },
    night: 0,
  },
  dusk: {
    sky: {
      'sky-color': '#13234f',
      'horizon-color': '#d98b74',
      'fog-color': '#54486b',
      'sky-horizon-blend': 0.85,
      'horizon-fog-blend': 0.65,
      'fog-ground-blend': 0.55,
      'atmosphere-blend': 0,
    },
    sun: { azimuth: 268, altitude: 14, color: '#b9b4e6', intensity: 0.38 },
    hemisphere: { sky: '#7385cc', ground: '#4d4055', intensity: 1.25 },
    sunStrength: 0.9,
    facade: { sunStrength: 0.12, sky: '#56609a', bounce: '#5a4a52', glass: '#5a5f96' },
    satellite: { 'raster-saturation': -0.28, 'raster-contrast': 0.05, 'raster-brightness-max': 0.5, 'raster-brightness-min': 0 },
    wash: { color: '#1b2a63', opacity: 0.3 },
    glow: 0.42,
    buildings: {
      satellite: ['#5d4f63', '#6d6076', '#6b6580', '#5f6688'],
      vector: ['#6a5f78', '#7a7090', '#787498', '#6d749a'],
    },
    night: 1,
  },
};

/** Vector-skin colours that must darken with the light. */
const VECTOR_TINTS: Record<'day' | 'dusk', readonly (readonly [string, string, unknown])[]> = {
  day: [
    ['land', 'background-color', '#efebe2'],
    ['water', 'fill-color', '#8dc4e6'],
    ['green', 'fill-color', ['match', ['get', 'class'], 'wood', '#b5d3a2', '#cbe2b6']],
    ['park', 'fill-color', '#c2deab'],
    ['sand', 'fill-color', '#f3e3b8'],
    ['street-casing', 'line-color', '#c9c1b1'],
    ['path', 'line-color', '#fbf7ee'],
    ['street', 'line-color', ['match', ['get', 'class'], ['motorway', 'trunk'], '#f7c46c', 'primary', '#fbdc8f', 'secondary', '#fdeebb', '#ffffff']],
  ],
  dusk: [
    ['land', 'background-color', '#2c2f4a'],
    ['water', 'fill-color', '#1d3a63'],
    ['green', 'fill-color', '#2d4448'],
    ['park', 'fill-color', '#2d4a48'],
    ['sand', 'fill-color', '#5a4f58'],
    ['street-casing', 'line-color', '#22243b'],
    ['path', 'line-color', '#4a4a68'],
    ['street', 'line-color', ['match', ['get', 'class'], ['motorway', 'trunk'], '#d99a55', 'primary', '#b98a5c', 'secondary', '#8d7672', '#646385']],
  ],
};

/** Style values above are plain data; this is the one place they meet MapLibre's per-property types. */
function setPaint(map: MapLibreMap, id: string, property: string, value: unknown): void {
  map.setPaintProperty(id, property as Parameters<MapLibreMap['setPaintProperty']>[1], value as never);
}

/** Apply a skin and a mood. Only touches paint and visibility, so switching never reloads a tile. */
export function applyLook(map: MapLibreMap, view: MapView, mood: LightingMood): void {
  const spec = MOODS[mood];
  for (const [skin, ids] of Object.entries(SKIN_LAYERS)) {
    for (const id of ids) map.setLayoutProperty(id, 'visibility', skin === view ? 'visible' : 'none');
  }
  for (const [property, value] of Object.entries(spec.satellite)) setPaint(map, 'satellite', property, value);
  setPaint(map, 'mood-wash', 'background-color', spec.wash.color);
  setPaint(map, 'mood-wash', 'background-opacity', spec.wash.opacity);
  setPaint(map, 'street-glow', 'line-opacity', spec.glow);
  setPaint(map, 'street-veil', 'line-color', spec.night ? '#23263d' : '#8b8680');
  for (const [id, property, value] of VECTOR_TINTS[spec.night ? 'dusk' : 'day']) setPaint(map, id, property, value);

  const [low, mid, tall, tower] = spec.buildings[view];
  setPaint(map, BUILDINGS_LAYER, 'fill-extrusion-color', ['interpolate', ['linear'], height, 3, low, 9, mid, 20, tall, 45, tower]);
  setPaint(map, BUILDINGS_LAYER, 'fill-extrusion-opacity', view === 'satellite' ? SATELLITE_BUILDING_OPACITY : 0.92);

  map.setLight({
    anchor: 'map',
    // MapLibre measures the polar angle down from the zenith.
    position: [1.5, spec.sun.azimuth, 90 - spec.sun.altitude],
    color: spec.sun.color,
    intensity: spec.sun.intensity,
  });
  map.setSky(spec.sky);
}
