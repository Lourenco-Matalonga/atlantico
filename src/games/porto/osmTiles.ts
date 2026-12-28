/** What OpenStreetMap knows about one square of the city, decoded from its vector tile. Pure: runs in the worker and in tests. */
import { VectorTile, type VectorTileFeature, type VectorTileLayer } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, metersBetween } from './geoPhysics';
import { isSouthBank } from './landmarks';
import { nearestRoadSpot, type RoadKind, type Street } from './roads';
import type { LngLat } from './types';
import { insideRings } from './water';

/** OpenFreeMap publishes nothing past zoom 14; the city is cut into finer chunks from there. */
export const DATA_ZOOM = 14;

export interface TileId {
  x: number;
  y: number;
}

export type Archetype = 'historic' | 'granite' | 'modern' | 'cellar' | 'suburb';

export interface Building {
  /** Outer ring counter-clockwise, then any courtyards clockwise. Rings are open (no repeated point). */
  rings: readonly (readonly LngLat[])[];
  heightM: number;
  /** Height of the underside, for arcades and passages. */
  minHeightM: number;
  center: LngLat;
  areaM2: number;
  /** Stable 0..1 value that picks this building's colours. */
  seed: number;
  /** Painted house, granite monument, or a windowless granite buttress or annexe. */
  finish: 'house' | 'stone' | 'blank-stone';
  archetype: Archetype;
}

export interface Water {
  rings: LngLat[][];
  /** Rivers and the ocean lie at sea level; ponds lie where they are. */
  open: boolean;
}

export type GreenKind = 'grass' | 'wood' | 'sand';

export interface Green {
  kind: GreenKind;
  rings: LngLat[][];
}

export interface FootPath {
  path: LngLat[];
  widthM: number;
  /** A flight of steps, by the map's own word. */
  steps: boolean;
}

export type ShopKind = 'cafe' | 'restaurant' | 'bakery' | 'bank' | 'pharmacy' | 'hotel' | 'shop';

export interface Shop {
  at: LngLat;
  name: string;
  kind: ShopKind;
}

export interface NamedStreet {
  name: string;
  path: LngLat[];
}

export interface CityTile {
  buildings: Building[];
  /** Everything with a carriageway, driven by traffic or not. */
  streets: Street[];
  paths: FootPath[];
  /** Squares and pedestrian areas. */
  plazas: LngLat[][][];
  water: Water[];
  greens: Green[];
  shops: Shop[];
  names: NamedStreet[];
}

export function emptyTile(): CityTile {
  return { buildings: [], streets: [], paths: [], plazas: [], water: [], greens: [], shops: [], names: [] };
}

export function tileAt([lng, lat]: LngLat): TileId {
  const n = 2 ** DATA_ZOOM;
  const phi = (lat * Math.PI) / 180;
  return {
    x: Math.floor(((lng + 180) / 360) * n),
    y: Math.floor(((1 - Math.asinh(Math.tan(phi)) / Math.PI) / 2) * n),
  };
}

/** Degrees at a point inside a tile, both coordinates 0..1 from its north-west corner. */
export function tilePoint(tile: TileId, u: number, v: number): LngLat {
  const n = 2 ** DATA_ZOOM;
  const y = Math.PI * (1 - (2 * (tile.y + v)) / n);
  return [((tile.x + u) / n) * 360 - 180, (Math.atan(Math.sinh(y)) * 180) / Math.PI];
}

export function readTileTemplate(tileJson: unknown): string {
  const tiles = typeof tileJson === 'object' && tileJson !== null && 'tiles' in tileJson ? tileJson.tiles : null;
  const first: unknown = Array.isArray(tiles) ? tiles[0] : null;
  if (typeof first !== 'string' || !first.startsWith('https://')) throw new Error('Unexpected TileJSON');
  return first;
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

/** The same dice for the same spot, every time. */
export function seedAt([lng, lat]: LngLat, salt = 0): number {
  const h = Math.sin(lng * 91_283.17 + lat * 47_231.71 + salt * 12.9898) * 43_758.5453;
  return h - Math.floor(h);
}

// ------------------------------------------------------------------------------ buildings

/** Granite monuments the map only knows as plain outlines. */
const MONUMENTS: readonly { at: LngLat; radiusM: number }[] = [
  { at: [-8.6111, 41.1428], radiusM: 48 }, // Sé
  { at: [-8.6142, 41.1457], radiusM: 42 }, // Clérigos
  { at: [-8.6157, 41.1411], radiusM: 40 }, // São Francisco
];
/** Footprints below this are buttresses, chimneys and sheds rather than houses. */
const SMALLEST_HOUSE_M2 = 18;

const OLD_TOWN: readonly { at: LngLat; radiusM: number }[] = [
  { at: [-8.6125, 41.1432], radiusM: 640 },
  { at: [-8.6205, 41.1445], radiusM: 520 },
  { at: [-8.6145, 41.1498], radiusM: 620 },
  { at: [-8.6055, 41.1475], radiusM: 520 },
];
/** Avenida dos Aliados, from Praça da Liberdade to the city hall. */
const ALIADOS: readonly LngLat[] = [
  [-8.6113, 41.1462],
  [-8.6109, 41.1478],
  [-8.6106, 41.1492],
];
const LODGES: { at: LngLat; radiusM: number } = { at: [-8.6165, 41.1362], radiusM: 620 };
const APARTMENTS: readonly { at: LngLat; radiusM: number }[] = [
  { at: [-8.6335, 41.1585], radiusM: 900 },
  { at: [-8.6555, 41.1585], radiusM: 1300 },
  { at: [-8.6835, 41.1735], radiusM: 1200 },
];

export function isOldTown(at: LngLat): boolean {
  return !isSouthBank(at) && OLD_TOWN.some((zone) => metersBetween(zone.at, at) < zone.radiusM);
}

function archetypeOf(center: LngLat, areaM2: number, heightM: number, seed: number): Archetype {
  if (ALIADOS.some((at) => metersBetween(at, center) < 125)) return 'granite';
  if (metersBetween(LODGES.at, center) < LODGES.radiusM && isSouthBank(center) && areaM2 > 190) return 'cellar';
  if (isOldTown(center)) return heightM > 27 ? 'modern' : 'historic';
  if (heightM >= 14 || (areaM2 > 420 && seed < 0.7)) return 'modern';
  if (areaM2 > 160 && APARTMENTS.some(({ at, radiusM }) => metersBetween(at, center) < radiusM)) return 'modern';
  return 'suburb';
}

export function makeBuilding(rings: readonly (readonly LngLat[])[], heightM: number, minHeightM = 0): Building {
  const outer = rings[0]!;
  const center: LngLat = [outer.reduce((sum, p) => sum + p[0], 0) / outer.length, outer.reduce((sum, p) => sum + p[1], 0) / outer.length];
  const monument = MONUMENTS.some(({ at, radiusM }) => metersBetween(at, center) < radiusM);
  const areaM2 = Math.abs(signedArea(outer)) / 2;
  const seed = seedAt(center);
  return {
    // Courtyards wind the other way, so a building is always on the left of its walls.
    rings: rings.map((ring, i) => (signedArea(ring) > 0 === (i === 0) ? ring : [...ring].reverse())),
    heightM,
    minHeightM,
    center,
    areaM2,
    seed,
    finish: areaM2 < SMALLEST_HOUSE_M2 ? 'blank-stone' : monument ? 'stone' : 'house',
    archetype: archetypeOf(center, areaM2, heightM, seed),
  };
}

/** Most of Porto is tagged with no height, which the tiles report as 5 m. */
const UNKNOWN_HEIGHT_M = 5;

/** A believable height for a building nobody has measured: old Porto stands four floors tall on narrow plots. */
export function guessHeight({ archetype, areaM2, seed, finish }: Building): number {
  const floors = (low: number, high: number): number => Math.round(low + (high - low) * ((seed * 7.31) % 1));
  if (finish === 'blank-stone') return 3.2;
  if (finish === 'stone') return 15;
  switch (archetype) {
    case 'granite':
      return 3.7 * floors(5, 7) + 1;
    case 'historic':
      return areaM2 < 38 ? 3.1 * floors(2, 3) : 3.25 * floors(3, 5) + 0.6;
    case 'cellar':
      return 6.4 + seed * 2.4;
    case 'modern':
      return areaM2 > 2400 ? 9 : 3.1 * floors(4, 8);
    case 'suburb':
      return areaM2 < 45 ? 3.4 : 3.1 * floors(2, 3) + 0.4;
  }
}

// ------------------------------------------------------------------------------ streets

interface RoadSpec {
  widthM: number;
  onewayM: number;
  sidewalkM: number;
  kmh: number;
}

export const ROAD_SPECS: Readonly<Record<RoadKind, RoadSpec>> = {
  motorway: { widthM: 14, onewayM: 11, sidewalkM: 0, kmh: 80 },
  trunk: { widthM: 13, onewayM: 9.5, sidewalkM: 0.6, kmh: 60 },
  primary: { widthM: 11, onewayM: 7.5, sidewalkM: 3.2, kmh: 48 },
  secondary: { widthM: 9.5, onewayM: 7, sidewalkM: 2.8, kmh: 44 },
  tertiary: { widthM: 8, onewayM: 6, sidewalkM: 2.3, kmh: 38 },
  minor: { widthM: 6.2, onewayM: 5, sidewalkM: 1.7, kmh: 28 },
  service: { widthM: 3.8, onewayM: 3.6, sidewalkM: 0, kmh: 15 },
};

function isRoadKind(value: string): value is RoadKind {
  return value in ROAD_SPECS;
}

const FOOTWAY_WIDTH_M: Readonly<Record<string, number>> = { pedestrian: 5.5, footway: 2.2, steps: 2.6, path: 1.8, cycleway: 2.2 };

// ------------------------------------------------------------------------------ shops

const SHOP_KINDS: Readonly<Record<string, ShopKind>> = {
  cafe: 'cafe',
  ice_cream: 'cafe',
  bar: 'restaurant',
  beer: 'restaurant',
  restaurant: 'restaurant',
  fast_food: 'restaurant',
  bakery: 'bakery',
  bank: 'bank',
  pharmacy: 'pharmacy',
  lodging: 'hotel',
  shop: 'shop',
  clothing_store: 'shop',
  grocery: 'shop',
  hairdresser: 'shop',
  library: 'shop',
  laundry: 'shop',
  alcohol_shop: 'shop',
  jewelry: 'shop',
};

// ------------------------------------------------------------------------------ decoding

export function decodeTile(data: ArrayBuffer, tile: TileId): CityTile {
  const out = emptyTile();
  if (data.byteLength === 0) return out;
  const { layers } = new VectorTile(new PbfReader(new Uint8Array(data)));
  const home = ({ x, y }: TileId): boolean => x === tile.x && y === tile.y;

  each(layers.building, tile, (feature, toLngLat) => {
    if (feature.type !== 3 || feature.properties.hide_3d) return;
    const heightM = Number(feature.properties.render_height ?? UNKNOWN_HEIGHT_M);
    const minHeightM = Number(feature.properties.render_min_height ?? 0);
    if (!(heightM > minHeightM)) return;
    for (const rings of polygons(feature, toLngLat)) {
      let building = makeBuilding(rings, heightM, minHeightM);
      // Tiles overlap a little: each building belongs to the one that holds its centre.
      if (!home(tileAt(building.center))) continue;
      if (heightM === UNKNOWN_HEIGHT_M && minHeightM === 0) building = { ...building, heightM: guessHeight(building) };
      out.buildings.push(building);
    }
  });

  out.buildings = grounded(withoutSheds(out.buildings));

  each(layers.transportation, tile, (feature, toLngLat) => {
    const { class: kind, subclass, brunnel, oneway } = feature.properties;
    if (brunnel === 'tunnel') return;
    if (feature.type === 3) {
      if (kind === 'path' && subclass !== 'platform') out.plazas.push(...polygons(feature, toLngLat));
      return;
    }
    if (feature.type !== 2) return;
    const name = String(kind);
    for (const points of feature.loadGeometry()) {
      const path = points.map((p) => toLngLat(p.x, p.y));
      if (path.length < 2) continue;
      if (name === 'path') {
        const widthM = FOOTWAY_WIDTH_M[String(subclass)];
        if (widthM && brunnel !== 'bridge') out.paths.push({ path, widthM, steps: subclass === 'steps' });
        continue;
      }
      if (!isRoadKind(name)) continue;
      // -1 = one-way against the way it was drawn.
      if (oneway === -1) path.reverse();
      const spec = ROAD_SPECS[name];
      const single = oneway === 1 || oneway === -1;
      out.streets.push({ path, kind: name, oneway: single, bridge: brunnel === 'bridge', widthM: single ? spec.onewayM : spec.widthM, speedMs: spec.kmh / 3.6 });
    }
  });

  each(layers.water, tile, (feature, toLngLat) => {
    if (feature.type !== 3 || feature.properties.brunnel) return;
    const kind = String(feature.properties.class);
    if (kind === 'swimming_pool') return;
    for (const rings of polygons(feature, toLngLat)) out.water.push({ rings, open: kind === 'river' || kind === 'ocean' });
  });

  each(layers.landcover, tile, (feature, toLngLat) => {
    if (feature.type !== 3) return;
    const kind = String(feature.properties.class);
    const green: GreenKind | null = kind === 'sand' ? 'sand' : kind === 'wood' ? 'wood' : kind === 'grass' || kind === 'farmland' ? 'grass' : null;
    if (green) for (const rings of polygons(feature, toLngLat)) out.greens.push({ kind: green, rings });
  });

  each(layers.poi, tile, (feature, toLngLat) => {
    const kind = SHOP_KINDS[String(feature.properties.class)];
    const name = feature.properties.name;
    if (feature.type !== 1 || !kind || typeof name !== 'string') return;
    const point = feature.loadGeometry()[0]?.[0];
    if (!point) return;
    const at = toLngLat(point.x, point.y);
    if (home(tileAt(at))) out.shops.push({ at, name, kind });
  });

  each(layers.transportation_name, tile, (feature, toLngLat) => {
    const { name, class: kind } = feature.properties;
    if (feature.type !== 2 || typeof name !== 'string' || kind === 'ferry' || kind === 'aerialway' || kind === 'rail') return;
    // Tunnels are not in the game, and this layer does not mark them: without this, the hill above one goes by its name.
    if (/^t[uú]nel\s/i.test(name)) return;
    for (const points of feature.loadGeometry()) if (points.length > 1) out.names.push({ name, path: points.map((p) => toLngLat(p.x, p.y)) });
  });
  return out;
}

/** Kiosks, vents and garages standing by themselves say nothing about how they look: leave them out. */
function withoutSheds(buildings: Building[]): Building[] {
  const isShed = ({ finish, areaM2, heightM }: Building): boolean => finish === 'blank-stone' || (areaM2 < 45 && heightM <= UNKNOWN_HEIGHT_M);
  const houses = buildings
    .filter((building) => !isShed(building))
    .map(({ rings: [outer] }) => ({ outer: outer!, reachM: Math.max(...outer!.map((p) => metersBetween(outer![0]!, p))) + 12 }));
  const leansOn = (shed: Building): boolean =>
    houses.some(({ outer, reachM }) => {
      if (metersBetween(outer[0]!, shed.center) > reachM) return false;
      const wall = [...outer, outer[0]!];
      return shed.rings[0]!.some((corner) => insideRings([outer], corner) || nearestRoadSpot(corner, 0, [wall], 1.5) !== null);
    });
  return buildings.filter((building) => !isShed(building) || leansOn(building));
}

/** Higher undersides than this are towers on a podium, not passages one walks through. */
const PASSAGE_M = 9;

/** The map draws some towers from the podium up and leaves out their stem. Those come down to whatever stands beneath them. */
export function grounded(buildings: readonly Building[]): Building[] {
  return buildings.map((tower) => {
    const { center, minHeightM } = tower;
    if (minHeightM < PASSAGE_M) return tower;
    const beneath = buildings.filter((other) => other !== tower && other.minHeightM < minHeightM && insideRings(other.rings, center));
    const topM = Math.max(0, ...beneath.map(({ heightM }) => heightM));
    return topM < minHeightM ? { ...tower, minHeightM: topM } : tower;
  });
}

type ToLngLat = (px: number, py: number) => LngLat;

function each(layer: VectorTileLayer | undefined, tile: TileId, visit: (feature: VectorTileFeature, toLngLat: ToLngLat) => void): void {
  if (!layer) return;
  const { extent } = layer;
  const toLngLat: ToLngLat = (px, py) => tilePoint(tile, px / extent, py / extent);
  for (let i = 0; i < layer.length; i += 1) visit(layer.feature(i), toLngLat);
}

/** A multipolygon as separate polygons, each an outer ring followed by its holes. */
function polygons(feature: VectorTileFeature, toLngLat: ToLngLat): LngLat[][][] {
  const out: LngLat[][][] = [];
  for (const points of feature.loadGeometry()) {
    const ring = points.slice(0, -1);
    if (ring.length < 3) continue;
    // Tile space has y down, where outer rings have positive area and holes negative.
    let area = 0;
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % ring.length]!;
      area += p.x * q.y - q.x * p.y;
    });
    const path = ring.map((p) => toLngLat(p.x, p.y));
    if (area > 0) out.push([path]);
    else out[out.length - 1]?.push(path);
  }
  return out;
}
