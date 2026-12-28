/** One map tile flattened into metres: x runs east and z south from its north-west corner, as in the 3D scene. */
import { DEM_TILE_PX, bilinear } from './demLoader';
import { BRIDGES, abutmentPin, alongDeck, deckCeiling, deckFloor, deckHeight, deckOver } from './bridges';
import { ledgePin } from './ledges';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from './geoPhysics';
import { ROAD_SPECS, isOldTown, tilePoint, type Building, type CityTile, type GreenKind, type Shop, type TileId } from './osmTiles';
import type { RoadKind } from './roads';
import type { LngLat } from './types';

export type Point = readonly [x: number, z: number];

/** Chunks along each side of a tile: about 230 m apiece. */
export const CHUNKS = 8;
/** Coarse skyline blocks along each side of a tile: the classic zoom-15 grid. */
export const BLOCKS = 2;
/** Lattice squares of terrain a chunk is given beyond its own edges. */
export const PATCH_MARGIN = 6;

export interface LocalStreet {
  points: Point[];
  kind: RoadKind;
  halfM: number;
  sidewalkM: number;
  oneway: boolean;
  /** Paved in granite setts, as the old town still is. */
  cobbled: boolean;
}

export interface LocalHouse {
  rings: Point[][];
  center: Point;
  /** The bridge deck passing overhead, if any. */
  deckM: number | null;
  source: Building;
}

export interface LocalTile {
  id: TileId;
  widthM: number;
  depthM: number;
  houses: LocalHouse[];
  streets: LocalStreet[];
  paths: { points: Point[]; halfM: number; old: boolean; steps: boolean }[];
  plazas: Point[][][];
  water: { rings: Point[][]; open: boolean }[];
  greens: { kind: GreenKind; rings: Point[][] }[];
  shops: { at: Point; source: Shop }[];
  names: { name: string; points: Point[] }[];
  toLngLat(point: Point): LngLat;
}

export function tileFrame(id: TileId): { origin: LngLat; widthM: number; depthM: number } {
  const origin = tilePoint(id, 0, 0);
  const far = tilePoint(id, 1, 1);
  return { origin, widthM: (far[0] - origin[0]) * METERS_PER_DEG_LNG, depthM: (origin[1] - far[1]) * METERS_PER_DEG_LAT };
}

/** The Douro bridges are modelled by hand; the map's flat version of them would lie on the river bed. Returns what is left of a street without them. */
function ashore(path: readonly LngLat[], bridge: boolean, groundM?: (lng: number, lat: number) => number): LngLat[][] {
  const runs: LngLat[][] = [[path[0]!]];
  for (let i = 1; i < path.length; i += 1) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const middle: LngLat = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    // Only the stretch that lies on a deck goes: the yards of street before the abutment are what leads onto it.
    const onto = alongDeck(a, b, bridge ? undefined : groundM);
    const crosses = !onto && bridge && BRIDGES.some(({ decks }) => decks.some((deck) => deckHeight({ ...deck, widthM: deck.widthM + 6 }, ...middle) !== null));
    const [from, to] = crosses ? [0, 1] : (onto ?? [1, 1]);
    const at = (t: number): LngLat => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (from > 0) runs[runs.length - 1]!.push(at(from));
    if (from < 1) runs.push(to < 1 ? [at(to), b] : [b]);
  }
  return runs.filter((run) => run.length > 1);
}

export function localStreets(id: TileId, raw: CityTile['streets'], groundM?: (lng: number, lat: number) => number): LocalStreet[] {
  const { origin } = tileFrame(id);
  const local = ([lng, lat]: LngLat): Point => [(lng - origin[0]) * METERS_PER_DEG_LNG, (origin[1] - lat) * METERS_PER_DEG_LAT];
  const streets: LocalStreet[] = [];
  for (const { path, kind, widthM: width, oneway, bridge } of raw) {
    const cobbled = (kind === 'minor' || kind === 'tertiary' || kind === 'service') && isOldTown(path[path.length >> 1]!);
    for (const run of ashore(path, bridge, groundM)) streets.push({ points: run.map(local), kind, halfM: width / 2, sidewalkM: ROAD_SPECS[kind].sidewalkM, oneway, cobbled });
  }
  return streets;
}

/** Where the streets of a tile are held to the height of a bridge they lead onto. */
export function bridgePins(id: TileId): (at: Point) => { levelM: number; hold: number } | null {
  const { origin } = tileFrame(id);
  return ([x, z]) => abutmentPin(origin[0] + x / METERS_PER_DEG_LNG, origin[1] - z / METERS_PER_DEG_LAT);
}

/** Every height a street of a tile must keep: at the ends of the bridges, and along the lanes on their ledges. */
export function streetPins(id: TileId): (at: Point) => { levelM: number; hold: number } | null {
  const { origin } = tileFrame(id);
  return ([x, z]) => {
    const [lng, lat] = [origin[0] + x / METERS_PER_DEG_LNG, origin[1] - z / METERS_PER_DEG_LAT];
    return abutmentPin(lng, lat) ?? ledgePin(lng, lat);
  };
}

/** The underside of the bridge decks over a tile, for ground that must stay beneath them. */
export function bridgeCeiling(id: TileId): (x: number, z: number) => number {
  const { origin } = tileFrame(id);
  return (x, z) => deckCeiling(origin[0] + x / METERS_PER_DEG_LNG, origin[1] - z / METERS_PER_DEG_LAT);
}

/** The least the ground may be in the mouths of the bridge decks over a tile. */
export function bridgeFloor(id: TileId): (x: number, z: number) => number {
  const { origin } = tileFrame(id);
  return (x, z) => deckFloor(origin[0] + x / METERS_PER_DEG_LNG, origin[1] - z / METERS_PER_DEG_LAT);
}

export function toLocalTile(id: TileId, tile: CityTile, groundM?: (lng: number, lat: number) => number): LocalTile {
  const { origin, widthM, depthM } = tileFrame(id);
  const local = ([lng, lat]: LngLat): Point => [(lng - origin[0]) * METERS_PER_DEG_LNG, (origin[1] - lat) * METERS_PER_DEG_LAT];
  const streets = localStreets(id, tile.streets, groundM);
  return {
    id,
    widthM,
    depthM,
    houses: tile.buildings.map((source) => ({ rings: source.rings.map((ring) => ring.map(local)), center: local(source.center), deckM: deckOver(source.rings[0]!), source })),
    streets,
    paths: tile.paths.map(({ path, widthM: width, steps }) => ({ points: path.map(local), halfM: width / 2, old: isOldTown(path[0]!), steps })),
    plazas: tile.plazas.map((rings) => rings.map((ring) => ring.map(local))),
    water: tile.water.map(({ rings, open }) => ({ rings: rings.map((ring) => ring.map(local)), open })),
    greens: tile.greens.map(({ kind, rings }) => ({ kind, rings: rings.map((ring) => ring.map(local)) })),
    shops: tile.shops.map((source) => ({ at: local(source.at), source })),
    names: tile.names.map(({ name, path }) => ({ name, points: path.map(local) })),
    toLngLat: ([x, z]) => [origin[0] + x / METERS_PER_DEG_LNG, origin[1] - z / METERS_PER_DEG_LAT],
  };
}

/** Everything of a tile that is levelled into the hill: its streets, and the lanes, steps and paths of people on foot, which meet them. */
export function levelled({ streets, paths }: Pick<LocalTile, 'streets' | 'paths'>): LocalStreet[] {
  return [...streets, ...paths.map(({ points, halfM, old }): LocalStreet => ({ points, kind: 'service', halfM, sidewalkM: 0, oneway: false, cobbled: old }))];
}

/** Something with a height and an upward normal everywhere. */
export interface Ground {
  at(x: number, z: number): number;
  normal(x: number, z: number): readonly [number, number, number];
}

/** The natural ground over part of a tile, before any street is graded into it. */
export class HeightPatch implements Ground {
  constructor(
    private readonly values: Float32Array,
    /** Lattice squares along each side. */
    readonly size: number,
    /** Lattice position of the first value, relative to the tile's corner. */
    readonly i0: number,
    readonly j0: number,
    private readonly stepX: number,
    private readonly stepZ: number,
  ) {}

  static forTile(tile: Pick<LocalTile, 'widthM' | 'depthM'>, values: Float32Array, size: number, i0: number, j0: number): HeightPatch {
    return new HeightPatch(values, size, i0, j0, tile.widthM / DEM_TILE_PX, tile.depthM / DEM_TILE_PX);
  }

  at(x: number, z: number): number {
    return bilinear(this.values, this.size + 1, this.size + 1, x / this.stepX - this.i0, z / this.stepZ - this.j0);
  }

  normal(x: number, z: number): readonly [number, number, number] {
    const h = 4;
    const nx = (this.at(x - h, z) - this.at(x + h, z)) / (2 * h);
    const nz = (this.at(x, z - h) - this.at(x, z + h)) / (2 * h);
    const length = Math.hypot(nx, 1, nz);
    return [nx / length, 1 / length, nz / length];
  }
}

export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export function boundsOf(points: readonly Point[]): Rect {
  const rect = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (const [x, z] of points) {
    rect.x0 = Math.min(rect.x0, x);
    rect.z0 = Math.min(rect.z0, z);
    rect.x1 = Math.max(rect.x1, x);
    rect.z1 = Math.max(rect.z1, z);
  }
  return rect;
}

export function overlaps(a: Rect, b: Rect, margin = 0): boolean {
  return a.x0 - margin < b.x1 && a.x1 + margin > b.x0 && a.z0 - margin < b.z1 && a.z1 + margin > b.z0;
}

export function inRect({ x0, z0, x1, z1 }: Rect, [x, z]: Point): boolean {
  return x >= x0 && x < x1 && z >= z0 && z < z1;
}

export interface OnLine {
  distanceM: number;
  /** Positive to the right of the line's direction. */
  sideM: number;
  at: Point;
  /** Unit direction of the line there. */
  direction: Point;
}

/** Closest point of a polyline. */
export function nearestOnLine(points: readonly Point[], [x, z]: Point): OnLine | null {
  let best: OnLine | null = null;
  for (let i = 1; i < points.length; i += 1) {
    const [ax, az] = points[i - 1]!;
    const [bx, bz] = points[i]!;
    const dx = bx - ax;
    const dz = bz - az;
    const lengthSq = dx * dx + dz * dz;
    if (lengthSq < 1e-6) continue;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / lengthSq));
    const px = ax + dx * t;
    const pz = az + dz * t;
    const distanceM = Math.hypot(x - px, z - pz);
    if (best && distanceM >= best.distanceM) continue;
    const length = Math.sqrt(lengthSq);
    best = { distanceM, sideM: ((x - ax) * -dz + (z - az) * dx) / length, at: [px, pz], direction: [dx / length, dz / length] };
  }
  return best;
}
