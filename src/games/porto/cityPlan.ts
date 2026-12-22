/**
 * Where everything stands. Pure layout data derived from the terrain: houses,
 * cellars, trees and lamps are placed here, and only where they leave every
 * street, plaza and bridge deck open.
 */
import { createRng, range, type Rng } from './random';
import {
  BRIDGE,
  NORTH_QUAY_Z,
  PLAZAS,
  QUAY_HEIGHT,
  ROADS,
  SOUTH_QUAY_Z,
  WORLD_BOUNDS,
  getRoadClearance,
  sampleGroundHeight,
  valueNoise,
} from './terrain';
import type { ColliderBox } from './types';

export interface Footprint {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  rotation: number;
}

/** Ground claimed by monuments; nothing procedural may overlap it. */
export const MONUMENTS: Readonly<Record<string, Footprint>> = {
  cathedral: { x: 38, z: -82, halfX: 9.5, halfZ: 11, rotation: 0 },
  station: { x: -4, z: -145, halfX: 14.5, halfZ: 8.5, rotation: 0 },
  clerigosTower: { x: -100, z: -116, halfX: 4.2, halfZ: 4.2, rotation: 0 },
  clerigosNave: { x: -112, z: -116, halfX: 8.5, halfZ: 6, rotation: 0 },
  lello: { x: -65, z: -158.5, halfX: 6.5, halfZ: 5.5, rotation: 0 },
  monastery: { x: 27, z: 87, halfX: 9, halfZ: 9, rotation: 0 },
  cableTop: { x: -17.5, z: 87, halfX: 3, halfZ: 4, rotation: 0 },
  cableBase: { x: -120, z: 61.5, halfX: 4, halfZ: 3, rotation: 0 },
};

/** Cable line from the Gaia quay up to the Jardim do Morro, with one pylon. */
export const CABLE_CAR = {
  base: { x: -120, y: QUAY_HEIGHT + 6.5, z: 61.5 },
  pylon: { x: -70, y: 31, z: 70 },
  top: { x: -17.5, y: BRIDGE.upperY + 5, z: 87 },
} as const;

export const FACADE_STYLES = 12;

export interface House extends Footprint {
  /** Street-level height at the front door. */
  baseY: number;
  /** Bottom of the granite footing. */
  footY: number;
  height: number;
  /** Index into the facade textures. */
  style: number;
  /** Multiplies the facade colour, ~0.86–1.06. */
  shade: number;
  /** Beyond the playable map: drawn, never collided with. */
  backdrop: boolean;
  roofHeight: number;
}

export interface Lodge extends Footprint {
  baseY: number;
  footY: number;
  height: number;
  sign: number;
}

export interface Tree {
  x: number;
  y: number;
  z: number;
  kind: 'jacaranda' | 'pine' | 'palm' | 'bush';
  scale: number;
  spin: number;
}

export interface Lamp {
  x: number;
  y: number;
  z: number;
  /** Direction the bracket points (three.js rotation.y). */
  rotation: number;
}

export interface Parasol {
  x: number;
  z: number;
  color: number;
}

export interface CityPlan {
  houses: readonly House[];
  lodges: readonly Lodge[];
  trees: readonly Tree[];
  lamps: readonly Lamp[];
  parasols: readonly Parasol[];
  colliders: readonly ColliderBox[];
}

// ------------------------------------------------------------------ footprints

export function footprintCorners(f: Footprint, pad = 0): [number, number][] {
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);
  const hx = f.halfX + pad;
  const hz = f.halfZ + pad;
  return [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz],
  ].map(([lx = 0, lz = 0]) => [f.x + lx * cos + lz * sin, f.z - lx * sin + lz * cos]);
}

/** Separating-axis test for two oriented rectangles. */
export function footprintsOverlap(a: Footprint, b: Footprint): boolean {
  const reach = Math.hypot(a.halfX, a.halfZ) + Math.hypot(b.halfX, b.halfZ);
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (dx * dx + dz * dz > reach * reach) return false;
  for (const f of [a, b]) {
    const cos = Math.cos(f.rotation);
    const sin = Math.sin(f.rotation);
    for (const [ax, az] of [
      [cos, -sin],
      [sin, cos],
    ] as const) {
      const extent = (g: Footprint): number => {
        const c = Math.cos(g.rotation);
        const n = Math.sin(g.rotation);
        return g.halfX * Math.abs(c * ax - n * az) + g.halfZ * Math.abs(n * ax + c * az);
      };
      if (Math.abs(dx * ax + dz * az) >= extent(a) + extent(b)) return false;
    }
  }
  return true;
}

/** Smallest street clearance over the whole footprint (edges sampled, not just corners). */
export function footprintClearance(f: Footprint): number {
  const corners = footprintCorners(f);
  let clearance = getRoadClearance(f.x, f.z);
  corners.forEach(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % 4]!;
    for (let k = 0; k < 4; k += 1) {
      const t = k / 4;
      clearance = Math.min(clearance, getRoadClearance(x + (nx - x) * t, z + (nz - z) * t));
    }
  });
  return clearance;
}

class Occupancy {
  private readonly cells = new Map<string, Footprint[]>();

  constructor(initial: Iterable<Footprint>) {
    for (const f of initial) this.add(f);
  }

  isFree(f: Footprint): boolean {
    return this.keys(f).every((key) => !(this.cells.get(key) ?? []).some((other) => footprintsOverlap(f, other)));
  }

  add(f: Footprint): void {
    for (const key of this.keys(f)) {
      const list = this.cells.get(key);
      if (list) list.push(f);
      else this.cells.set(key, [f]);
    }
  }

  private keys(f: Footprint): string[] {
    const reach = Math.hypot(f.halfX, f.halfZ);
    const keys: string[] = [];
    for (let cx = Math.floor((f.x - reach) / 24); cx <= Math.floor((f.x + reach) / 24); cx += 1) {
      for (let cz = Math.floor((f.z - reach) / 24); cz <= Math.floor((f.z + reach) / 24); cz += 1) {
        keys.push(`${cx},${cz}`);
      }
    }
    return keys;
  }
}

function groundSpan(f: Footprint): { min: number; max: number } {
  let min = sampleGroundHeight(f.x, f.z);
  let max = min;
  for (const [x, z] of footprintCorners(f)) {
    const h = sampleGroundHeight(x, z);
    min = Math.min(min, h);
    max = Math.max(max, h);
  }
  return { min, max };
}

// ---------------------------------------------------------------------- houses

interface HouseOptions {
  x: number;
  z: number;
  width: number;
  depth: number;
  rotation: number;
  height: number;
  style: number;
  backdrop?: boolean;
}

function tryHouse(options: HouseOptions, occupied: Occupancy, rng: Rng): House | null {
  const f: Footprint = {
    x: options.x,
    z: options.z,
    halfX: options.width / 2,
    halfZ: options.depth / 2,
    rotation: options.rotation,
  };
  if (!options.backdrop && footprintClearance(f) < 0.25) return null;
  if (!occupied.isFree(f)) return null;
  const span = groundSpan(f);
  const front = f.halfZ + 0.3;
  const doorY = sampleGroundHeight(f.x + Math.sin(f.rotation) * front, f.z + Math.cos(f.rotation) * front);
  // A cliff through the living room is not a building plot.
  if (span.max - doorY > options.height * 0.55 || doorY - span.min > 11) return null;
  const house: House = {
    ...f,
    baseY: doorY,
    footY: Math.min(span.min, doorY) - 0.6,
    height: options.height,
    style: options.style,
    shade: range(rng, 0.86, 1.06),
    backdrop: options.backdrop ?? false,
    roofHeight: range(rng, 1.3, 2.3),
  };
  occupied.add(f);
  return house;
}

/** Even styles are 4-storey shop houses, odd ones 3-storey balcony houses. */
function houseHeight(style: number, rng: Rng): number {
  return style % 2 === 0 ? range(rng, 11.4, 14.6) : range(rng, 8.8, 11.2);
}

function buildHouses(occupied: Occupancy): House[] {
  const rng = createRng(1886);
  const houses: House[] = [];
  let lastStyle = -1;
  const nextStyle = (tallBias = 0.5): number => {
    let style = lastStyle;
    while (style === lastStyle) {
      style = Math.floor(rng() * (FACADE_STYLES / 2)) * 2 + (rng() < tallBias ? 0 : 1);
    }
    lastStyle = style;
    return style;
  };
  const place = (options: HouseOptions): boolean => {
    const house = tryHouse(options, occupied, rng);
    if (house) houses.push(house);
    return house !== null;
  };

  // 1. The Ribeira postcard: narrow, tall, shoulder to shoulder on the water.
  for (let x = WORLD_BOUNDS.minX - 40; x < WORLD_BOUNDS.maxX + 40; ) {
    const width = range(rng, 4.2, 6);
    const depth = range(rng, 7.5, 9);
    const style = nextStyle(0.86);
    const placed = place({
      x: x + width / 2,
      z: NORTH_QUAY_Z - 0.9 - depth / 2,
      width: width - 0.04,
      depth,
      rotation: 0,
      height: houseHeight(style, rng) * 1.08,
      style,
    });
    x += placed ? width : 1.2;
  }
  // …and the quieter houses facing them from Gaia, east of the bridge.
  for (let x = 10; x < WORLD_BOUNDS.maxX + 40; ) {
    const width = range(rng, 4.6, 6.4);
    const depth = range(rng, 7, 8.5);
    const style = nextStyle(0.4);
    const placed = place({
      x: x + width / 2,
      z: SOUTH_QUAY_Z + 0.9 + depth / 2,
      width: width - 0.04,
      depth,
      rotation: Math.PI,
      height: houseHeight(style, rng),
      style,
    });
    x += placed ? width : 1.4;
  }

  // 2. Continuous frontages down both sides of every street.
  for (const road of ROADS) {
    for (const side of [1, -1]) {
      for (let s = 3; s < road.length - 3; ) {
        const width = range(rng, 4.6, 6.8);
        const depth = range(rng, 6.5, 8.5);
        const index = road.points.findIndex((p) => p.s >= s + width / 2);
        const a = road.points[Math.max(0, index - 1)];
        const b = road.points[index];
        if (!a || !b) break;
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        const nx = ((b.z - a.z) / length) * side;
        const nz = (-(b.x - a.x) / length) * side;
        const offset = road.halfWidth + 0.7 + depth / 2;
        const style = nextStyle(0.55);
        const placed = place({
          x: b.x + nx * offset,
          z: b.z + nz * offset,
          width: width - 0.04,
          depth,
          rotation: Math.atan2(-nx, -nz),
          height: houseHeight(style, rng),
          style,
        });
        s += placed ? width : 1.5;
      }
    }
  }

  // 3. Plaza edges.
  for (const plaza of PLAZAS) {
    if (plaza.kind !== 'plaza' || plaza.radius === undefined) continue;
    const count = Math.floor((2 * Math.PI * (plaza.radius + 4)) / 5.4);
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const depth = 7;
      const r = plaza.radius + 1.2 + depth / 2;
      const style = nextStyle(0.6);
      place({
        x: plaza.x + Math.sin(angle) * r,
        z: plaza.z + Math.cos(angle) * r,
        width: 5.2,
        depth,
        rotation: angle + Math.PI,
        height: houseHeight(style, rng),
        style,
      });
    }
  }

  // 4. Terraces stacked up the hills, all craning for a view of the river.
  const terrace = (zFrom: number, zTo: number, step: number, facing: number, density: number): void => {
    for (let z = zFrom; step < 0 ? z > zTo : z < zTo; z += step) {
      for (let x = WORLD_BOUNDS.minX - 6; x < WORLD_BOUNDS.maxX + 6; ) {
        const width = range(rng, 5, 7.4);
        if (rng() > density || valueNoise(x * 0.05, z * 0.05 + 40) > 0.62) {
          x += width;
          continue;
        }
        const style = nextStyle(0.35);
        const placed = place({
          x: x + width / 2,
          z: z + range(rng, -0.8, 0.8),
          width: width - 0.1,
          depth: range(rng, 6.5, 8),
          rotation: facing + range(rng, -0.05, 0.05),
          height: houseHeight(style, rng),
          style,
        });
        x += placed ? width : 1.6;
      }
    }
  };
  terrace(-80, WORLD_BOUNDS.minZ - 4, -10.5, 0, 0.86);
  terrace(82, WORLD_BOUNDS.maxZ + 4, 11, Math.PI, 0.5);

  // 5. The city beyond the map edge: silhouettes only.
  const far = (x: number, z: number, facing: number): void => {
    const style = Math.floor(rng() * FACADE_STYLES);
    place({
      x: x + range(rng, -2, 2),
      z: z + range(rng, -2, 2),
      width: range(rng, 6, 10),
      depth: range(rng, 7, 10),
      rotation: facing + range(rng, -0.12, 0.12),
      height: houseHeight(style, rng),
      style,
      backdrop: true,
    });
  };
  for (let z = -184; z > -292; z -= 16) {
    for (let x = -250; x < 240; x += 11) if (rng() < 0.72) far(x, z, 0);
  }
  for (let z = 136; z < 236; z += 17) {
    for (let x = -240; x < 230; x += 12) if (rng() < 0.55) far(x, z, Math.PI);
  }
  for (const [from, to] of [
    [-262, WORLD_BOUNDS.minX - 12],
    [WORLD_BOUNDS.maxX + 12, 250],
  ] as const) {
    for (let x = from; x < to; x += 10) {
      for (let z = -78; z > -178; z -= 13) if (rng() < 0.72) far(x, z, 0);
      for (let z = 80; z < 130; z += 15) if (rng() < 0.5) far(x, z, Math.PI);
    }
  }
  return houses;
}

/** Port lodges: long, low, whitewashed naves with their gables to the river. */
function buildLodges(occupied: Occupancy): Lodge[] {
  const rng = createRng(1756);
  const lodges: Lodge[] = [];
  const place = (x: number, z: number, width: number, depth: number): boolean => {
    const f: Footprint = { x, z, halfX: width / 2, halfZ: depth / 2, rotation: Math.PI };
    if (footprintClearance(f) < 0.3 || !occupied.isFree(f)) return false;
    const span = groundSpan(f);
    const doorY = sampleGroundHeight(x, z - depth / 2 - 0.3);
    if (span.max - doorY > 5.5 || doorY - span.min > 8) return false;
    occupied.add(f);
    lodges.push({
      ...f,
      baseY: doorY,
      footY: span.min - 0.6,
      height: range(rng, 5.6, 6.8),
      sign: lodges.length % 5,
    });
    return true;
  };
  for (const z of [73, 74.5, 93, 100, 108, 117]) {
    for (let x = WORLD_BOUNDS.minX; x < -14; ) {
      const width = range(rng, 9, 12);
      const depth = z < 80 ? range(rng, 10, 12) : range(rng, 11, 15);
      x += place(x + width / 2, z, width, depth) ? width + 0.05 : 1.5;
    }
  }
  return lodges;
}

// ------------------------------------------------------------- trees and lamps

function buildTrees(occupied: Occupancy): Tree[] {
  const rng = createRng(2205);
  const trees: Tree[] = [];
  const plant = (x: number, z: number, kind: Tree['kind'], scale: number): void => {
    const f: Footprint = { x, z, halfX: 0.9, halfZ: 0.9, rotation: 0 };
    if (!occupied.isFree(f)) return;
    occupied.add(f);
    trees.push({ x, y: sampleGroundHeight(x, z), z, kind, scale, spin: rng() * Math.PI * 2 });
  };

  // Palms along the Gaia waterfront, jacarandas on the Ribeira side.
  for (let x = -132; x < 104; x += 13) {
    if (Math.abs(x) > 16) plant(x, 45.6, 'palm', range(rng, 0.9, 1.15));
  }
  for (const x of [-112, -80, 30, 44, 72, 92]) plant(x, -61.6, 'jacaranda', range(rng, 0.8, 1));

  // A ring of shade around the squares, leaving the street mouths open.
  const ring = (id: string, count: number, kind: Tree['kind'], inset: number): void => {
    const plaza = PLAZAS.find((candidate) => candidate.id === id);
    if (!plaza || plaza.radius === undefined) return;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + 0.3;
      const x = plaza.x + Math.sin(angle) * (plaza.radius + inset);
      const z = plaza.z + Math.cos(angle) * (plaza.radius + inset);
      const onStreet = ROADS.some((road) => road.points.some((p) => Math.hypot(p.x - x, p.z - z) < road.halfWidth + 0.4));
      if (!onStreet && Math.abs(x) > 1) plant(x, z, kind, range(rng, 0.85, 1.1));
    }
  };
  ring('serra', 11, 'jacaranda', 0.6);
  ring('clerigos', 9, 'jacaranda', 0.4);
  ring('sao-bento', 9, 'jacaranda', 0.2);
  ring('lello', 7, 'jacaranda', 0.4);
  ring('batalha', 7, 'jacaranda', 0.4);
  ring('se', 9, 'pine', 0.6);

  // Everything still green on the hillsides.
  for (let i = 0; i < 2400 && trees.length < 260; i += 1) {
    const x = range(rng, WORLD_BOUNDS.minX - 60, WORLD_BOUNDS.maxX + 60);
    const z = rng() < 0.58 ? range(rng, -186, -70) : range(rng, 72, 140);
    if (getRoadClearance(x, z) < 1.1) continue;
    plant(x, z, rng() < 0.62 ? 'pine' : 'jacaranda', range(rng, 0.8, 1.25));
  }
  // Scrub on the slopes nobody could build on.
  for (let i = 0; i < 5200 && trees.length < 640; i += 1) {
    const x = range(rng, WORLD_BOUNDS.minX - 10, WORLD_BOUNDS.maxX + 10);
    const z = rng() < 0.62 ? range(rng, WORLD_BOUNDS.minZ, -67) : range(rng, 69, WORLD_BOUNDS.maxZ);
    if (Math.abs(x - 8) < 28 && Math.abs(z) < 71) continue; // bridge walls
    const y = sampleGroundHeight(x, z);
    const slope = Math.hypot(sampleGroundHeight(x + 1, z) - y, sampleGroundHeight(x, z + 1) - y);
    if (slope < 0.45 || getRoadClearance(x, z) < 1.4) continue;
    plant(x, z, 'bush', range(rng, 0.7, 1.7));
  }
  return trees;
}

function buildLamps(): Lamp[] {
  const lamps: Lamp[] = [];
  for (let x = WORLD_BOUNDS.minX; x <= WORLD_BOUNDS.maxX; x += 15) {
    if (Math.abs(x) < 11) continue;
    lamps.push({ x, y: QUAY_HEIGHT, z: -43.4, rotation: Math.PI });
    lamps.push({ x: x + 7, y: QUAY_HEIGHT, z: 43.4, rotation: 0 });
  }
  for (const road of ROADS) {
    let side = 1;
    for (let s = 9; s < road.length - 6; s += 15) {
      const index = road.points.findIndex((p) => p.s >= s);
      const a = road.points[index - 1];
      const b = road.points[index];
      if (!a || !b) continue;
      side = -side;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const nx = ((b.z - a.z) / length) * side;
      const nz = (-(b.x - a.x) / length) * side;
      const x = b.x + nx * (road.halfWidth - 0.45);
      const z = b.z + nz * (road.halfWidth - 0.45);
      const crossing = ROADS.some(
        (other) => other !== road && other.points.some((p) => Math.hypot(p.x - x, p.z - z) < other.halfWidth),
      );
      const inPlaza = PLAZAS.some((p) => p.radius !== undefined && Math.hypot(p.x - x, p.z - z) < p.radius);
      if (crossing || inPlaza || (z > NORTH_QUAY_Z && z < SOUTH_QUAY_Z)) continue;
      lamps.push({ x, y: sampleGroundHeight(x, z), z, rotation: Math.atan2(-nx, -nz) });
    }
  }
  for (let z = -63; z <= 65; z += 16) {
    for (const side of [1, -1]) {
      lamps.push({ x: side * 6.75, y: BRIDGE.upperY, z, rotation: -side * (Math.PI / 2) });
    }
  }
  return lamps;
}

function buildParasols(): Parasol[] {
  const parasols: Parasol[] = [];
  for (let x = -66; x <= -17; x += 4.6) parasols.push({ x, z: -61.8, color: parasols.length % 3 });
  for (let x = -92; x <= -42; x += 5.4) parasols.push({ x, z: 63.4, color: parasols.length % 3 });
  // Keep the mouth of Rua das Caves and Rua Mouzinho open.
  return parasols.filter((p) => !ROADS.some((r) => r.points.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < r.halfWidth + 1.5)));
}

// ----------------------------------------------------------------------- build

function monumentColliders(): ColliderBox[] {
  const heights: Record<string, number> = {
    cathedral: 30,
    station: 16,
    clerigosTower: 52,
    clerigosNave: 16,
    lello: 18,
    monastery: 16,
    cableTop: 6,
    cableBase: 7,
  };
  const boxes: ColliderBox[] = Object.entries(MONUMENTS).map(([id, f]) => {
    const y = sampleGroundHeight(f.x, f.z);
    return { x: f.x, z: f.z, halfX: f.halfX, halfZ: f.halfZ, rotation: f.rotation, minY: y - 8, maxY: y + (heights[id] ?? 10) };
  });
  // Bridge portals (either side of the lower deck) and the iron piers on the quays.
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      boxes.push({ x: sx * 9.2, z: sz * 47, halfX: 1.7, halfZ: 2.6, minY: -4, maxY: 19 });
      boxes.push({ x: sx * 6, z: sz * 59.5, halfX: 0.7, halfZ: 0.7, minY: 0, maxY: 33 });
    }
  }
  return boxes;
}

export function buildCityPlan(): CityPlan {
  const occupied = new Occupancy(Object.values(MONUMENTS));
  const lodges = buildLodges(occupied);
  const houses = buildHouses(occupied);
  const trees = buildTrees(occupied);
  const lamps = buildLamps();
  const parasols = buildParasols();

  const colliders = monumentColliders();
  for (const h of houses) {
    if (h.backdrop) continue;
    colliders.push({ x: h.x, z: h.z, halfX: h.halfX, halfZ: h.halfZ, rotation: h.rotation, minY: h.footY, maxY: h.baseY + h.height + h.roofHeight });
  }
  for (const l of lodges) {
    colliders.push({ x: l.x, z: l.z, halfX: l.halfX, halfZ: l.halfZ, rotation: l.rotation, minY: l.footY, maxY: l.baseY + l.height + 3 });
  }
  for (const t of trees) {
    if (t.kind === 'bush') continue;
    colliders.push({ x: t.x, z: t.z, halfX: 0.25, halfZ: 0.25, minY: t.y - 1, maxY: t.y + 3 });
  }
  for (const p of parasols) {
    colliders.push({ x: p.x, z: p.z, halfX: 0.5, halfZ: 0.5, minY: 0, maxY: QUAY_HEIGHT + 1.2 });
  }
  return { houses, lodges, trees, lamps, parasols, colliders };
}
