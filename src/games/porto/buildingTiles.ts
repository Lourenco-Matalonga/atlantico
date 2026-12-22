/** Real buildings and streets, decoded from the same OpenStreetMap vector tiles the map draws. */
import { VectorTile, type VectorTileLayer } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, metersBetween } from './geoPhysics';
import type { Street } from './roads';
import type { LngLat } from './types';

export const STREETS_TILEJSON = 'https://tiles.openfreemap.org/planet';
export const BUILDING_ZOOM = 14;

export interface Building {
  /** Outer ring counter-clockwise, then any courtyards clockwise. Rings are open (no repeated point). */
  rings: readonly (readonly LngLat[])[];
  heightM: number;
  /** Height of the underside, for arcades and passages. */
  minHeightM: number;
  center: LngLat;
  /** Stable 0..1 value that picks this building's colours. */
  seed: number;
  /** Painted house, granite monument, or a windowless granite buttress or annexe. */
  finish: 'house' | 'stone' | 'blank-stone';
}

/** Granite monuments the map only knows as plain outlines. */
const MONUMENTS: readonly { at: LngLat; radiusM: number }[] = [
  { at: [-8.6111, 41.1428], radiusM: 48 }, // Sé
  { at: [-8.6142, 41.1457], radiusM: 38 }, // Clérigos
  { at: [-8.6157, 41.1411], radiusM: 40 }, // São Francisco
];
/** Footprints below this are buttresses, chimneys and sheds rather than houses. */
const SMALLEST_HOUSE_M2 = 18;

export interface TileId {
  x: number;
  y: number;
}

export function tileAt([lng, lat]: LngLat): TileId {
  const n = 2 ** BUILDING_ZOOM;
  const phi = (lat * Math.PI) / 180;
  return {
    x: Math.floor(((lng + 180) / 360) * n),
    y: Math.floor(((1 - Math.asinh(Math.tan(phi)) / Math.PI) / 2) * n),
  };
}

/** Twice the signed area in square metres; positive is counter-clockwise seen from above. */
export function signedArea(ring: readonly LngLat[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    sum += (a[0] - ring[0]![0]) * (b[1] - ring[0]![1]) - (b[0] - ring[0]![0]) * (a[1] - ring[0]![1]);
  }
  return sum * METERS_PER_DEG_LNG * METERS_PER_DEG_LAT;
}

function seedFor([lng, lat]: LngLat): number {
  const h = Math.sin(lng * 91_283.17 + lat * 47_231.71) * 43_758.5453;
  return h - Math.floor(h);
}

export function makeBuilding(rings: readonly (readonly LngLat[])[], heightM: number, minHeightM = 0): Building {
  const outer = rings[0]!;
  const center: LngLat = [
    outer.reduce((sum, p) => sum + p[0], 0) / outer.length,
    outer.reduce((sum, p) => sum + p[1], 0) / outer.length,
  ];
  const monument = MONUMENTS.some(({ at, radiusM }) => metersBetween(at, center) < radiusM);
  const small = Math.abs(signedArea(outer)) / 2 < SMALLEST_HOUSE_M2;
  return {
    // Courtyards wind the other way, so a building is always on the left of its walls.
    rings: rings.map((ring, i) => (signedArea(ring) > 0 === (i === 0) ? ring : [...ring].reverse())),
    heightM,
    minHeightM,
    center,
    seed: seedFor(center),
    finish: small ? 'blank-stone' : monument ? 'stone' : 'house',
  };
}

export interface CityTile {
  buildings: Building[];
  streets: Street[];
}

export function decodeTile(data: ArrayBuffer, tile: TileId): CityTile {
  const { layers } = new VectorTile(new PbfReader(new Uint8Array(data)));
  return { buildings: decodeBuildings(layers.building, tile), streets: decodeStreets(layers.transportation, tile) };
}

/** Tile pixels to degrees. */
function projection(tile: TileId, extent: number): (px: number, py: number) => LngLat {
  const n = 2 ** BUILDING_ZOOM;
  return (px, py) => {
    const y = Math.PI * (1 - (2 * (tile.y + py / extent)) / n);
    return [((tile.x + px / extent) / n) * 360 - 180, (Math.atan(Math.sinh(y)) * 180) / Math.PI];
  };
}

/** Streets cars may use: how wide the map draws them, and how fast traffic flows (km/h). */
const DRIVABLE: Readonly<Record<string, { widthM: number; kmh: number }>> = {
  motorway: { widthM: 11, kmh: 80 },
  trunk: { widthM: 11, kmh: 60 },
  primary: { widthM: 10, kmh: 48 },
  secondary: { widthM: 8.5, kmh: 44 },
  tertiary: { widthM: 7.5, kmh: 38 },
  minor: { widthM: 5.5, kmh: 28 },
};

function decodeStreets(layer: VectorTileLayer | undefined, tile: TileId): Street[] {
  if (!layer) return [];
  const toLngLat = projection(tile, layer.extent);
  const out: Street[] = [];
  for (let i = 0; i < layer.length; i += 1) {
    const feature = layer.feature(i);
    const { class: kind, brunnel, oneway } = feature.properties;
    const spec = DRIVABLE[String(kind)];
    if (!spec || feature.type !== 2 || brunnel === 'tunnel') continue;
    for (const points of feature.loadGeometry()) {
      const path = points.map((p) => toLngLat(p.x, p.y));
      // -1 = one-way against the way it was drawn.
      if (oneway === -1) path.reverse();
      out.push({ path, oneway: oneway === 1 || oneway === -1, bridge: brunnel === 'bridge', widthM: spec.widthM, speedMs: spec.kmh / 3.6 });
    }
  }
  return out;
}

function decodeBuildings(layer: VectorTileLayer | undefined, tile: TileId): Building[] {
  if (!layer) return [];
  const toLngLat = projection(tile, layer.extent);
  const out: Building[] = [];
  for (let i = 0; i < layer.length; i += 1) {
    const feature = layer.feature(i);
    if (feature.type !== 3 || feature.properties.hide_3d) continue;
    const heightM = Number(feature.properties.render_height ?? 8);
    const minHeightM = Number(feature.properties.render_min_height ?? 0);
    if (!(heightM > minHeightM)) continue;
    let polygon: LngLat[][] = [];
    const finish = (): void => {
      if (polygon.length === 0) return;
      const building = makeBuilding(polygon, heightM, minHeightM);
      polygon = [];
      // Tiles overlap a little: each building belongs to the one that holds its centre.
      const home = tileAt(building.center);
      if (home.x === tile.x && home.y === tile.y) out.push(building);
    };
    for (const points of feature.loadGeometry()) {
      const ring = points.slice(0, -1);
      if (ring.length < 3) continue;
      // Tile space has y down, where outer rings have positive area and holes negative.
      let area = 0;
      ring.forEach((p, k) => {
        const q = ring[(k + 1) % ring.length]!;
        area += p.x * q.y - q.x * p.y;
      });
      if (area > 0) finish();
      else if (polygon.length === 0) continue;
      polygon.push(ring.map((p) => toLngLat(p.x, p.y)));
    }
    finish();
  }
  return out;
}
