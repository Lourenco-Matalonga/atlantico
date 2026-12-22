/**
 * The shape of Porto: a terraced river valley, its streets and its double-deck
 * bridge. Pure and deterministic — physics, building placement, the 3D mesh and
 * the minimap all read the same functions, so they can never disagree.
 *
 * Axes: +x east, +z south, +y up. The Douro runs along x through z = 0.
 */
import type { DeckLevel, SurfaceKind } from './types';

export const WATER_LEVEL = 0;
export const RIVER_HALF_WIDTH = 42;
export const QUAY_HEIGHT = 2.2;
/** Landward edge of each quay. */
export const NORTH_QUAY_Z = -64;
export const SOUTH_QUAY_Z = 66;

export const BRIDGE = {
  halfWidth: 7,
  lowerY: 3.8,
  upperY: 34.5,
  /** The lower deck is flat for |z| ≤ this, then ramps down onto the quays. */
  lowerHalfLength: 46,
  rampEnd: 54,
  upperNorthZ: -70,
  upperSouthZ: 72,
} as const;

/** Above this the rider can only be on the upper deck, below it only on the lower one. */
const UPPER_DECK_THRESHOLD = 28;

export const WORLD_BOUNDS = { minX: -138, maxX: 108, minZ: -170, maxZ: 122 } as const;

// ------------------------------------------------------------------ plan data

export interface Plaza {
  id: string;
  x: number;
  z: number;
  /** Circle radius, or half extents for a rectangle. */
  radius?: number;
  halfX?: number;
  halfZ?: number;
  y: number;
  /** `pad` levels the ground for a monument but is not a rideable open space. */
  kind: 'plaza' | 'pad';
}

export const SE_HEIGHT = 34.5;
export const SAO_BENTO_HEIGHT = 23;
export const CLERIGOS_HEIGHT = 37;
export const LELLO_HEIGHT = 31;
const BATALHA_HEIGHT = 28.5;

export const PLAZAS: readonly Plaza[] = [
  { id: 'se', x: 16, z: -80, radius: 12.5, y: SE_HEIGHT, kind: 'plaza' },
  { id: 'bridgehead-north', x: 0, z: -76, halfX: 8, halfZ: 9, y: BRIDGE.upperY, kind: 'plaza' },
  { id: 'sao-bento', x: -15, z: -125, radius: 11, y: SAO_BENTO_HEIGHT, kind: 'plaza' },
  { id: 'batalha', x: 30, z: -118, radius: 7.5, y: BATALHA_HEIGHT, kind: 'plaza' },
  { id: 'clerigos', x: -85, z: -115, radius: 10, y: CLERIGOS_HEIGHT, kind: 'plaza' },
  { id: 'lello', x: -65, z: -145, radius: 8, y: LELLO_HEIGHT, kind: 'plaza' },
  { id: 'serra', x: 0, z: 82, radius: 12, y: BRIDGE.upperY, kind: 'plaza' },
  { id: 'bridgehead-south', x: 0, z: 77, halfX: 8, halfZ: 8, y: BRIDGE.upperY, kind: 'plaza' },
  { id: 'pad-cathedral', x: 38, z: -82, halfX: 10, halfZ: 12, y: SE_HEIGHT, kind: 'pad' },
  { id: 'pad-station', x: -4, z: -145, halfX: 15, halfZ: 9, y: SAO_BENTO_HEIGHT, kind: 'pad' },
  { id: 'pad-clerigos', x: -108, z: -116, halfX: 13, halfZ: 7, y: CLERIGOS_HEIGHT, kind: 'pad' },
  { id: 'pad-lello', x: -65, z: -158.5, halfX: 7, halfZ: 6, y: LELLO_HEIGHT, kind: 'pad' },
  { id: 'pad-serra', x: 26, z: 87, halfX: 10, halfZ: 10, y: BRIDGE.upperY, kind: 'pad' },
];

interface RoadDef {
  id: string;
  name: string;
  surface: 'cobble' | 'asphalt';
  /** Half of the full street, pavements included. */
  halfWidth: number;
  /** `[x, z]` or `[x, z, y]`; missing heights are graded evenly between fixed ones. */
  control: readonly (readonly [number, number, number?])[];
}

const ROAD_DEFS: readonly RoadDef[] = [
  {
    id: 'mouzinho',
    name: 'Rua Mouzinho da Silveira',
    surface: 'cobble',
    halfWidth: 5.2,
    control: [
      [-92, -56],
      [-94, -70],
      [-80, -82],
      [-60, -88],
      [-43, -99],
      [-29, -112],
      [-15, -125],
    ],
  },
  {
    id: 'clerigos',
    name: 'Rua dos Clérigos',
    surface: 'cobble',
    halfWidth: 5.2,
    control: [
      [-15, -125],
      [-37, -124],
      [-61, -120],
      [-85, -115],
    ],
  },
  {
    id: 'flores',
    name: 'Rua das Flores',
    surface: 'cobble',
    halfWidth: 4.8,
    control: [
      [-15, -125],
      [-30, -138],
      [-47, -146],
      [-65, -145],
    ],
  },
  {
    id: 'carmelitas',
    name: 'Rua das Carmelitas',
    surface: 'cobble',
    halfWidth: 4.8,
    control: [
      [-65, -145],
      [-83, -143],
      [-89, -130],
      [-85, -115],
    ],
  },
  {
    id: 'batalha',
    name: 'Rua da Batalha',
    surface: 'asphalt',
    halfWidth: 5.2,
    control: [
      [-15, -125],
      [8, -122],
      [30, -118],
    ],
  },
  {
    id: 'vimara-peres',
    name: 'Avenida Vímara Peres',
    surface: 'asphalt',
    halfWidth: 5.4,
    control: [
      [30, -118],
      [17, -107],
      [14, -94],
      [16, -80],
    ],
  },
  {
    id: 'guindais',
    name: 'Escadaria dos Guindais',
    surface: 'cobble',
    halfWidth: 5,
    control: [
      [54, -56],
      [76, -68],
      [97, -76],
      [98, -95],
      [79, -108],
      [55, -116],
      [30, -118],
    ],
  },
  {
    id: 'serra-pilar',
    name: 'Rua da Serra do Pilar',
    surface: 'asphalt',
    halfWidth: 5.2,
    control: [
      [40, 58],
      [62, 70],
      [87, 76],
      [98, 92],
      [84, 108],
      [58, 113],
      [32, 111],
      [12, 101],
      [0, 82],
    ],
  },
  {
    id: 'caves',
    name: 'Rua das Caves',
    surface: 'cobble',
    halfWidth: 4.8,
    control: [
      [-28, 58],
      [-38, 74],
      [-61, 87, 8.6],
      [-88, 85, 7.8],
      [-105, 75],
      [-108, 58],
    ],
  },
];

// ----------------------------------------------------------------- math bits

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function gauss(dx: number, dz: number, radius: number): number {
  return Math.exp(-(dx * dx + dz * dz) / (radius * radius));
}

function hash2(ix: number, iz: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [-1, 1]. */
export function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(0, 1, x - ix);
  const fz = smoothstep(0, 1, z - iz);
  const a = hash2(ix, iz) + (hash2(ix + 1, iz) - hash2(ix, iz)) * fx;
  const b = hash2(ix, iz + 1) + (hash2(ix + 1, iz + 1) - hash2(ix, iz + 1)) * fx;
  return (a + (b - a) * fz) * 2 - 1;
}

// --------------------------------------------------------------------- roads

export interface RoadPoint {
  x: number;
  y: number;
  z: number;
  /** Arc length from the start of the road. */
  s: number;
}

export interface Road {
  id: string;
  name: string;
  surface: 'cobble' | 'asphalt';
  halfWidth: number;
  length: number;
  points: readonly RoadPoint[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

/** Signed distance to the edge of a plaza (negative inside). */
function plazaDistance(plaza: Plaza, x: number, z: number): number {
  if (plaza.radius !== undefined) return Math.hypot(x - plaza.x, z - plaza.z) - plaza.radius;
  const dx = Math.abs(x - plaza.x) - (plaza.halfX ?? 0);
  const dz = Math.abs(z - plaza.z) - (plaza.halfZ ?? 0);
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0);
}

/** Streets lie flat where they cross a quay or an open plaza. */
function pinnedHeight(x: number, z: number): number | null {
  if (z >= NORTH_QUAY_Z && z <= SOUTH_QUAY_Z) return QUAY_HEIGHT;
  for (const plaza of PLAZAS) {
    if (plaza.kind === 'plaza' && plazaDistance(plaza, x, z) <= 0.4) return plaza.y;
  }
  return null;
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  return (
    0.5 *
    (2 * p1 +
      (p2 - p0) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
      (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
  );
}

function buildRoad(def: RoadDef): Road {
  const control = def.control;
  const at = (index: number): readonly [number, number, number?] => {
    const point = control[clamp(index, 0, control.length - 1)];
    if (!point) throw new Error(`Road ${def.id} has no control points`);
    return point;
  };

  const xs: number[] = [];
  const zs: number[] = [];
  const ys: (number | null)[] = [];
  for (let i = 0; i < control.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const steps = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
    for (let k = i === 0 ? 0 : 1; k <= steps; k += 1) {
      const t = k / steps;
      const x = catmullRom(p0[0], p1[0], p2[0], p3[0], t);
      const z = catmullRom(p0[1], p1[1], p2[1], p3[1], t);
      const authored = k === 0 ? p1[2] : k === steps ? p2[2] : undefined;
      xs.push(x);
      zs.push(z);
      ys.push(pinnedHeight(x, z) ?? authored ?? null);
    }
  }

  const s: number[] = [0];
  for (let i = 1; i < xs.length; i += 1) {
    s.push(s[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, zs[i]! - zs[i - 1]!));
  }

  // Constant grade between fixed heights…
  const heights: number[] = ys.map((y) => y ?? 0);
  let previous = 0;
  for (let i = 1; i < ys.length; i += 1) {
    if (ys[i] === null) continue;
    const y0 = heights[previous]!;
    const span = s[i]! - s[previous]!;
    for (let k = previous + 1; k < i; k += 1) {
      heights[k] = y0 + ((heights[i]! - y0) * (s[k]! - s[previous]!)) / span;
    }
    previous = i;
  }
  // …then ease the kinks where a ramp meets the flat.
  for (let pass = 0; pass < 4; pass += 1) {
    for (let i = 1; i < heights.length - 1; i += 1) {
      if (pinnedHeight(xs[i]!, zs[i]!) !== null) continue;
      heights[i] = (heights[i - 1]! + heights[i]! * 2 + heights[i + 1]!) / 4;
    }
  }

  const points = xs.map((x, i) => ({ x, y: heights[i]!, z: zs[i]!, s: s[i]! }));
  return {
    id: def.id,
    name: def.name,
    surface: def.surface,
    halfWidth: def.halfWidth,
    length: s[s.length - 1]!,
    points,
    bounds: {
      minX: Math.min(...xs) - def.halfWidth,
      maxX: Math.max(...xs) + def.halfWidth,
      minZ: Math.min(...zs) - def.halfWidth,
      maxZ: Math.max(...zs) + def.halfWidth,
    },
  };
}

export const ROADS: readonly Road[] = ROAD_DEFS.map(buildRoad);

export function getRoad(id: string): Road {
  const road = ROADS.find((candidate) => candidate.id === id);
  if (!road) throw new Error(`Unknown road: ${id}`);
  return road;
}

interface RoadHit {
  /** Distance to the centre line. */
  distance: number;
  height: number;
  x: number;
  z: number;
  /** Unit tangent. */
  tx: number;
  tz: number;
}

/** Closest point on a road's centre line. */
export function projectOntoRoad(road: Road, x: number, z: number): RoadHit {
  let best = Infinity;
  let index = 0;
  let along = 0;
  const pts = road.points;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lengthSq = abx * abx + abz * abz;
    const t = clamp(((x - a.x) * abx + (z - a.z) * abz) / lengthSq, 0, 1);
    const dx = x - (a.x + abx * t);
    const dz = z - (a.z + abz * t);
    const d = dx * dx + dz * dz;
    if (d < best) {
      best = d;
      index = i;
      along = t;
    }
  }
  const a = pts[index]!;
  const b = pts[index + 1]!;
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return {
    distance: Math.sqrt(best),
    height: a.y + (b.y - a.y) * along,
    x: a.x + (b.x - a.x) * along,
    z: a.z + (b.z - a.z) * along,
    tx: (b.x - a.x) / length,
    tz: (b.z - a.z) / length,
  };
}

function boundsDistance(road: Road, x: number, z: number): number {
  const { minX, maxX, minZ, maxZ } = road.bounds;
  return Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minZ - z, 0, z - maxZ));
}

// ------------------------------------------------------------------- terrain

/** The hills before anyone built on them. */
function wildHeight(x: number, z: number): number {
  const noise = valueNoise(x * 0.035, z * 0.035) + 0.5 * valueNoise(x * 0.09 + 7, z * 0.09);
  if (z < 0) {
    const s = Math.max(0, NORTH_QUAY_Z - z);
    return (
      QUAY_HEIGHT +
      24 * smoothstep(0, 85, s) +
      9 * gauss(x + 90, z + 118, 26) * smoothstep(0, 25, s) +
      9 * gauss(x - 24, z + 86, 26) * smoothstep(0, 12, s) +
      12 * smoothstep(110, 330, s) +
      noise * 2.4 * smoothstep(4, 50, s)
    );
  }
  const s = Math.max(0, z - SOUTH_QUAY_Z);
  return (
    QUAY_HEIGHT +
    13 * smoothstep(0, 70, s) +
    20 * gauss(x - 10, z - 96, 30) * smoothstep(0, 20, s) +
    18 * smoothstep(60, 300, s) +
    noise * 2.2 * smoothstep(4, 50, s)
  );
}

/** Level verge beside a street before the ground starts to blend back into the hill. */
const SHOULDER = 2.8;
const BLEND = 12;
/** Beyond this a feature has no say in the ground height. */
const REACH = SHOULDER + BLEND + 3;

/**
 * Bare ground: hills, terraces, streets, quays and the bridge ramps — never the
 * bridge decks. The river surface counts as ground at y = 0.
 */
export function sampleGroundHeight(x: number, z: number): number {
  const az = Math.abs(z);
  if (az < RIVER_HALF_WIDTH) return WATER_LEVEL;

  let weightSum = 0;
  let heightSum = 0;
  let influence = 0;
  const blendIn = (signedDistance: number, height: number, shoulder: number): void => {
    const e = Math.max(0, signedDistance);
    const softened = e * e + 0.3;
    const weight = 1 / (softened * softened);
    weightSum += weight;
    heightSum += weight * height;
    influence = Math.max(influence, 1 - smoothstep(shoulder, shoulder + BLEND, e));
  };

  blendIn(z < 0 ? NORTH_QUAY_Z - z : z - SOUTH_QUAY_Z, QUAY_HEIGHT, 1);
  for (const plaza of PLAZAS) {
    const d = plazaDistance(plaza, x, z);
    if (d < REACH) blendIn(d, plaza.y, plaza.kind === 'pad' ? 1 : SHOULDER);
  }
  for (const road of ROADS) {
    if (boundsDistance(road, x, z) > REACH) continue;
    const hit = projectOntoRoad(road, x, z);
    const d = hit.distance - road.halfWidth;
    if (d < REACH) blendIn(d, hit.height, SHOULDER);
  }

  const wild = wildHeight(x, z);
  const height = wild + (heightSum / weightSum - wild) * influence;

  // Granite ramps that lift the quays onto the lower deck.
  const side = Math.abs(x) - BRIDGE.halfWidth;
  if (az <= BRIDGE.rampEnd && side < 1.5) {
    const along = 1 - clamp((az - BRIDGE.lowerHalfLength) / (BRIDGE.rampEnd - BRIDGE.lowerHalfLength), 0, 1);
    const ramp = QUAY_HEIGHT + (BRIDGE.lowerY - QUAY_HEIGHT) * along;
    return Math.max(height, height + (ramp - height) * (1 - clamp(side / 1.5, 0, 1)));
  }
  return height;
}

export interface RideSurface {
  height: number;
  deck: DeckLevel;
  surface: SurfaceKind;
}

export function isUnderOrOnUpperDeck(x: number, z: number): boolean {
  return Math.abs(x) <= BRIDGE.halfWidth && z >= BRIDGE.upperNorthZ && z <= BRIDGE.upperSouthZ;
}

/**
 * What the wheels rest on. The two decks overlap in plan, so `currentY` decides:
 * a rider up high stays on the upper deck, everyone else is on the lower one.
 */
export function sampleRideSurface(x: number, z: number, currentY: number): RideSurface {
  if (isUnderOrOnUpperDeck(x, z)) {
    if (currentY >= UPPER_DECK_THRESHOLD) {
      return { height: BRIDGE.upperY, deck: 'upper_bridge', surface: 'asphalt' };
    }
    if (Math.abs(z) <= BRIDGE.lowerHalfLength) {
      return { height: BRIDGE.lowerY, deck: 'lower_bridge', surface: 'asphalt' };
    }
  }
  if (Math.abs(z) < RIVER_HALF_WIDTH) {
    return { height: WATER_LEVEL, deck: 'ground', surface: 'water' };
  }
  return { height: sampleGroundHeight(x, z), deck: 'ground', surface: groundSurface(x, z) };
}

function groundSurface(x: number, z: number): SurfaceKind {
  if (z >= NORTH_QUAY_Z && z <= SOUTH_QUAY_Z) return 'cobble';
  let kind: SurfaceKind = 'grass';
  for (const road of ROADS) {
    if (boundsDistance(road, x, z) > 0) continue;
    if (projectOntoRoad(road, x, z).distance > road.halfWidth) continue;
    if (road.surface === 'cobble') return 'cobble';
    kind = 'asphalt';
  }
  if (kind !== 'grass') return kind;
  for (const plaza of PLAZAS) if (plazaDistance(plaza, x, z) <= 0) return 'cobble';
  return kind;
}

/**
 * Signed distance to the nearest space that must stay open (streets, plazas,
 * quays, bridge corridor, river). Negative inside. Anything solid needs a
 * positive clearance over its whole footprint.
 */
export function getRoadClearance(x: number, z: number): number {
  let clearance = z < 0 ? NORTH_QUAY_Z - z : z - SOUTH_QUAY_Z;
  const bridgeX = Math.abs(x) - (BRIDGE.halfWidth + 2);
  const bridgeZ = Math.max(BRIDGE.upperNorthZ - z, z - BRIDGE.upperSouthZ);
  clearance = Math.min(clearance, Math.max(bridgeX, bridgeZ));
  for (const plaza of PLAZAS) {
    if (plaza.kind === 'plaza') clearance = Math.min(clearance, plazaDistance(plaza, x, z));
  }
  for (const road of ROADS) {
    if (boundsDistance(road, x, z) >= Math.max(clearance, 0) + road.halfWidth) continue;
    clearance = Math.min(clearance, projectOntoRoad(road, x, z).distance - road.halfWidth);
  }
  return clearance;
}

export function isRoadOrPlaza(x: number, z: number): boolean {
  return getRoadClearance(x, z) <= 0;
}

export interface RideSpot {
  x: number;
  y: number;
  z: number;
  heading: number;
  deck: DeckLevel;
}

/** Closest open, rideable place under a point in the air (drone drop-in). */
export function findRideSpot(x: number, z: number, viewHeading: number): RideSpot {
  const px = clamp(x, WORLD_BOUNDS.minX + 4, WORLD_BOUNDS.maxX - 4);
  const pz = clamp(z, WORLD_BOUNDS.minZ + 4, WORLD_BOUNDS.maxZ - 4);
  const facing = (tx: number, tz: number): number => {
    const heading = Math.atan2(tx, tz);
    return Math.cos(heading - viewHeading) >= 0 ? heading : Math.atan2(-tx, -tz);
  };

  if (Math.abs(px) <= BRIDGE.halfWidth + 5 && pz > BRIDGE.upperNorthZ && pz < BRIDGE.upperSouthZ) {
    return {
      x: clamp(px, -BRIDGE.halfWidth + 2, 0),
      y: BRIDGE.upperY,
      z: pz,
      heading: facing(0, 1),
      deck: 'upper_bridge',
    };
  }

  // Quays: the default landing for anything over the water.
  const quayZ = pz < 0 ? clamp(pz, NORTH_QUAY_Z + 4, -47) : clamp(pz, 47, SOUTH_QUAY_Z - 4);
  let best: RideSpot = {
    x: Math.abs(px) < 13 ? (px < 0 ? -13 : 13) : px,
    y: QUAY_HEIGHT,
    z: quayZ,
    heading: facing(1, 0),
    deck: 'ground',
  };
  let bestDistance = Math.hypot(best.x - px, best.z - pz);
  for (const road of ROADS) {
    const hit = projectOntoRoad(road, px, pz);
    if (hit.distance >= bestDistance) continue;
    bestDistance = hit.distance;
    best = { x: hit.x, y: hit.height, z: hit.z, heading: facing(hit.tx, hit.tz), deck: 'ground' };
  }
  return { ...best, y: sampleRideSurface(best.x, best.z, best.y).height };
}

/** Neighbourhood name for the HUD. */
export function districtAt(x: number, z: number, deck: DeckLevel): string {
  if (deck !== 'ground') return 'Ponte Dom Luís I';
  if (Math.abs(z) < RIVER_HALF_WIDTH) return 'Rio Douro';
  if (z > 0) {
    if (z <= SOUTH_QUAY_Z) return 'Cais de Gaia';
    return x > -18 ? 'Serra do Pilar' : 'Caves de Gaia';
  }
  if (z >= NORTH_QUAY_Z) return x < -70 ? 'Miragaia' : 'Cais da Ribeira';
  if (x > 44) return 'Guindais';
  if (z > -103) return x > -14 ? 'Sé' : 'São Nicolau';
  if (x > 14) return 'Batalha';
  if (x > -46) return 'Baixa · São Bento';
  return z < -132 ? 'Carmelitas' : 'Clérigos';
}
