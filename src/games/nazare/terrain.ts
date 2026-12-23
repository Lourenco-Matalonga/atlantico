/** Sculpted rock: the headland, its sea stacks, and the cliffs and sands of Praia do Norte. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRandom } from './noiseTexture';
import { fbm3, noise3, strata } from './solidNoise';
import type { ResolvedQuality } from '../../shared/types';

/** Deck level of the fort, in headland units. */
export const FORT_Y = 38;
const INLAND = 470;
/** Units of rock covered by one tile of the rock maps. */
const ROCK_TILE = 26;
/** How far below the sea the rock goes on. */
const ROOT = -7;

export function smooth(lo: number, hi: number, v: number): number {
  return THREE.MathUtils.smoothstep(v, lo, hi);
}

/** Top of the headland: low at the fort, climbing to the town of Sítio. */
export function plateau(z: number): number {
  return FORT_Y + 48 * smooth(95, 330, -z);
}

/** The same ground with its hummocks; flat under the fort. */
export function plateauAt(x: number, z: number): number {
  return plateau(z) + 2.6 * smooth(78, 130, -z) * fbm3(x * 0.035, 3.1, z * 0.035, 3);
}

/** Half the width of the promontory at `inland` units behind its tip. */
export function headlandHalf(inland: number): number {
  return 23 + 24 * smooth(60, 170, inland) + 62 * smooth(150, 430, inland);
}

/** A grid of points with everything the rock shader wants to know about them. */
class Surface {
  private readonly position: Float32Array;
  private readonly shade: Float32Array;
  private readonly uv: Float32Array;

  constructor(
    private readonly columns: number,
    private readonly rows: number,
  ) {
    const count = columns * rows;
    this.position = new Float32Array(count * 3);
    this.shade = new Float32Array(count * 3);
    this.uv = new Float32Array(count * 2);
  }

  set(i: number, j: number, x: number, y: number, z: number, u: number, v: number, plants: number, sand: number): void {
    const k = j * this.columns + i;
    this.position.set([x, y, z], k * 3);
    this.shade.set([1, plants, sand], k * 3);
    this.uv.set([u, v], k * 2);
  }

  /**
   * Bake the light that reaches each point past its neighbours: anything that sticks out
   * further just above shuts the sky out, and hollows between buttresses stay dim.
   */
  occlude(push: (i: number, j: number) => number, strength: number): void {
    for (let j = 0; j < this.rows; j += 1) {
      for (let i = 0; i < this.columns; i += 1) {
        const here = push(i, j);
        let shut = 0;
        for (let up = 1; up <= 5 && j + up < this.rows; up += 1) shut += Math.max(push(i, j + up) - here, 0) / (up + 1);
        let deep = 0;
        for (const side of [2, 4]) {
          const a = push(Math.max(i - side, 0), j);
          const b = push(Math.min(i + side, this.columns - 1), j);
          deep += Math.max((a + b) / 2 - here, 0) / side;
        }
        this.shade[(j * this.columns + i) * 3] = 1 / (1 + strength * (shut * 0.55 + deep * 0.6));
      }
    }
  }

  build(): THREE.BufferGeometry {
    const index: number[] = [];
    for (let j = 0; j < this.rows - 1; j += 1) {
      for (let i = 0; i < this.columns - 1; i += 1) {
        const a = j * this.columns + i;
        const b = a + this.columns;
        index.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3));
    geometry.setAttribute('shade', new THREE.BufferAttribute(this.shade, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** A point on the shoreline of a rock: where it is, which way is out to sea, metres walked so far. */
export interface Foot {
  x: number;
  z: number;
  nx: number;
  nz: number;
  along: number;
}

/** How far the rock face stands out from its plan at height fraction `f`. */
function crag(along: number, y: number, f: number, scale: number): number {
  const dip = y + 3.2 * fbm3(along * 0.012, 1.7, 0, 2);
  const beds = 5.2 * (strata(dip, 5.4, 11) - 0.45) + 1.9 * (strata(dip + 1.1, 1.9, 23) - 0.5);
  // The hard beds come and go along the coast instead of ringing it like a cake.
  const held = 0.45 + 0.95 * noise3(along * 0.05, dip * 0.11, 5);
  const ridge = 1 - Math.abs(fbm3(along * 0.021, 8.3, y * 0.004, 3));
  const gully = -13 * smooth(0.78, 1, ridge) * (1 - 0.35 * f);
  const buttress = 7 * fbm3(along * 0.034 + 4, y * 0.012, 2.2, 3);
  const rubble = 2.6 * fbm3(along * 0.13, y * 0.15, 9.4, 3) + 1.1 * fbm3(along * 0.42, y * 0.5, 1.3, 2);
  return (beds * held + gully + buttress + rubble) * scale;
}

function headlandPlan(): THREE.Vector2[] {
  const ring: THREE.Vector2[] = [];
  for (let i = 0; i <= 26; i += 1) {
    const inland = INLAND * (1 - i / 26) ** 1.25;
    ring.push(new THREE.Vector2(-headlandHalf(inland), -inland - 12));
  }
  for (let i = 1; i < 8; i += 1) {
    const a = Math.PI * (1 - i / 8);
    ring.push(new THREE.Vector2(Math.cos(a) * 23, -12 + Math.sin(a) * 17));
  }
  for (let i = 0; i <= 18; i += 1) {
    const inland = INLAND * (i / 18) ** 1.25;
    ring.push(new THREE.Vector2(headlandHalf(inland), -inland - 12));
  }
  return ring;
}

/** Feet of the headland, packed tight round the tip and on the side that faces the lineup. */
function headlandFeet(columns: number): Foot[] {
  const curve = new THREE.SplineCurve(headlandPlan());
  curve.arcLengthDivisions = 600;
  const length = curve.getLength();
  const tip = 0.5;
  const point = new THREE.Vector2();
  const tangent = new THREE.Vector2();
  const feet: Foot[] = [];
  const share = 0.72;
  for (let i = 0; i < columns; i += 1) {
    const f = i / (columns - 1);
    const u = f < share ? tip * (1 - (1 - f / share) ** 1.35) : tip + (1 - tip) * ((f - share) / (1 - share)) ** 1.5;
    curve.getPointAt(Math.min(u, 1), point);
    curve.getTangentAt(Math.min(u, 1), tangent);
    feet.push({ x: point.x, z: point.y, nx: -tangent.y, nz: tangent.x, along: u * length });
  }
  return feet;
}

interface Detail {
  columns: number;
  rows: number;
  shoreColumns: number;
  shoreRows: number;
}

const DETAIL: Record<ResolvedQuality['tier'], Detail> = {
  high: { columns: 420, rows: 78, shoreColumns: 460, shoreRows: 62 },
  medium: { columns: 280, rows: 56, shoreColumns: 300, shoreRows: 46 },
  low: { columns: 170, rows: 34, shoreColumns: 190, shoreRows: 30 },
};

const HEADLAND_TOP_ROWS = 9;

function headlandPush(foot: Foot, f: number): number {
  const top = plateau(foot.z);
  const y = ROOT + (top - ROOT) * f;
  const talus = 17 * (1 - f) ** 1.9;
  // The sea has eaten a notch at the waterline.
  const notch = -4.5 * Math.exp(-(((y - 3.5) / 2.6) ** 2));
  const brow = -4 * smooth(0.9, 1, f) ** 2;
  const push = talus + notch + brow + crag(foot.along, y, f, 1);
  // Never bite into the ground the fort stands on.
  const guard = smooth(108, 70, -foot.z);
  const tame = Math.min(Math.max(push, 1.5 + talus * 0.4), talus + 9 - 5 * smooth(0.6, 0.85, f));
  return push + (tame - push) * guard;
}

function buildHeadland(detail: Detail): { geometry: THREE.BufferGeometry; feet: Foot[] } {
  const feet = headlandFeet(detail.columns);
  const rows = detail.rows + HEADLAND_TOP_ROWS;
  const surface = new Surface(feet.length, rows);
  const pushes = new Float32Array(feet.length * rows);
  feet.forEach((foot, i) => {
    const top = plateau(foot.z);
    let rim = 0;
    let v = 0;
    let lastY = ROOT;
    let lastPush = 0;
    for (let j = 0; j < detail.rows; j += 1) {
      const f = j / (detail.rows - 1);
      const push = headlandPush(foot, f);
      const x = foot.x + foot.nx * push;
      const z = foot.z + foot.nz * push;
      const y = f < 1 ? ROOT + (top - ROOT) * f + 0.8 * fbm3(foot.along * 0.2, f * 9, 3, 2) : plateauAt(x, z);
      if (j > 0) v += Math.hypot(y - lastY, (push - lastPush) * 0.35);
      lastY = y;
      lastPush = push;
      rim = push;
      pushes[j * feet.length + i] = push;
      surface.set(i, j, x, y, z, foot.along / ROCK_TILE, v / ROCK_TILE, smooth(0.9, 1, f), 0);
    }
    // Over the brow and on toward the spine; both sides meet on the same ground.
    const half = headlandHalf(Math.max(-foot.z - 12, 0));
    for (let k = 1; k <= HEADLAND_TOP_ROWS; k += 1) {
      const inward = rim - (half + rim) * (k / HEADLAND_TOP_ROWS) ** 1.6;
      const x = foot.x + foot.nx * inward;
      const z = foot.z + foot.nz * inward;
      const j = detail.rows - 1 + k;
      pushes[j * feet.length + i] = inward;
      surface.set(i, j, x, plateauAt(x, z), z, foot.along / ROCK_TILE, (v + (rim - inward) * 0.6) / ROCK_TILE, 1, 0);
    }
  });
  surface.occlude((i, j) => pushes[j * feet.length + i]!, 0.42);
  return { geometry: surface.build(), feet };
}

interface Stack {
  x: number;
  z: number;
  radius: number;
  height: number;
}

/** Black teeth off the point, all of them well inshore of the wave. */
const STACKS: readonly Stack[] = [
  { x: -30, z: 22, radius: 8.5, height: 17 },
  { x: -47, z: 9, radius: 5.5, height: 9 },
  { x: 8, z: 32, radius: 6.5, height: 10 },
  { x: 29, z: 25, radius: 9, height: 14 },
  { x: -62, z: -22, radius: 6.5, height: 7.5 },
  { x: -74, z: -70, radius: 7.5, height: 10 },
];

function stackFeet(stack: Stack, columns: number, seed: number): Foot[] {
  return Array.from({ length: columns }, (_, i) => {
    const a = (i / (columns - 1)) * Math.PI * 2;
    // Walked clockwise, like the headland, so both have their outside on the same side.
    const nx = Math.cos(-a);
    const nz = Math.sin(-a);
    const wobble = 1 + 0.35 * fbm3(nx * 1.1 + seed, nz * 1.1, seed * 3.3, 2);
    return { x: stack.x + nx * stack.radius * wobble, z: stack.z + nz * stack.radius * wobble * 0.8, nx, nz, along: a * stack.radius };
  });
}

function buildStack(stack: Stack, seed: number, detail: Detail): { geometry: THREE.BufferGeometry; feet: Foot[] } {
  const columns = Math.round(detail.columns * 0.12) + 9;
  const rows = Math.round(detail.rows * 0.42);
  const feet = stackFeet(stack, columns, seed);
  const surface = new Surface(columns, rows);
  const pushes = new Float32Array(columns * rows);
  feet.forEach((foot, i) => {
    // The first and last column are the same place: sample the noise there twice alike.
    const at = i === columns - 1 ? feet[0]! : foot;
    for (let j = 0; j < rows; j += 1) {
      const f = j / (rows - 1);
      const y = ROOT + (stack.height * (1 + 0.5 * fbm3(at.nx * 1.4 + seed * 7, at.nz * 1.4, 1, 2) * f) - ROOT) * f;
      const shrink = Math.sqrt(1 - f ** 7);
      const lean = 2.2 * f * f;
      const wander = seed * 40 + (at.nx + 1) * 9 + (at.nz + 1) * 14;
      const push = 3 * (1 - f) ** 2 - stack.radius * 0.34 * f + crag(wander, y * 1.3 + seed * 11, f, 0.5);
      const x = stack.x + ((at.x - stack.x) + at.nx * push) * shrink + lean;
      const z = stack.z + ((at.z - stack.z) + at.nz * push) * shrink;
      pushes[j * columns + i] = push - (1 - shrink) * stack.radius;
      surface.set(i, j, x, y, z, foot.along / ROCK_TILE + seed * 0.31, (y - ROOT) / ROCK_TILE, 0, 0);
    }
  });
  surface.occlude((i, j) => pushes[j * columns + i]!, 0.3);
  return { geometry: surface.build(), feet };
}

/** Soft organic surf-surge foam aprons hugging sea level around rocks & stacks. */
function buildApron(feet: readonly Foot[], reach: number, every: number, inner: (foot: Foot) => number): THREE.BufferGeometry {
  const rows = [0, 0.12, 0.28, 0.48, 0.72, 1];
  const picked = feet.filter((_, i) => i % every === 0 || i === feet.length - 1);
  const positions: number[] = [];
  const edges: number[] = [];
  const index: number[] = [];
  picked.forEach((foot, i) => {
    const from = inner(foot) - 2.2;
    const organicReach = reach * (0.72 + 0.56 * (0.5 + 0.5 * fbm3(foot.x * 0.06, foot.z * 0.06, 2.3, 2)));
    for (const edge of rows) {
      const push = from + (organicReach + 2.2) * edge;
      positions.push(foot.x + foot.nx * push, 0.45 - 0.38 * edge, foot.z + foot.nz * push);
      edges.push(edge, foot.along * 1.55);
    }
    if (i === picked.length - 1) return;
    for (let r = 0; r < rows.length - 1; r += 1) {
      const a = i * rows.length + r;
      const b = a + rows.length;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('edge', new THREE.Float32BufferAttribute(edges, 2));
  geometry.setIndex(index);
  return geometry;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error('terrain: parts do not share the same attributes');
  for (const part of parts) part.dispose();
  return merged;
}

export interface Rockwork {
  rock: THREE.BufferGeometry;
  apron: THREE.BufferGeometry;
  /** Points on the waterline where swells explode. */
  impacts: readonly Foot[];
}

/** The promontory and its stacks, in headland units (+z out to sea, busy side toward -x). */
export function buildRockwork(tier: ResolvedQuality['tier']): Rockwork {
  const detail = DETAIL[tier];
  const headland = buildHeadland(detail);
  const waterline = (0.8 - ROOT) / (FORT_Y - ROOT);
  const rocks = [headland.geometry];
  const every = tier === 'low' ? 2 : 3;
  const aprons = [buildApron(headland.feet, 44, every, (foot) => headlandPush(foot, waterline))];
  const impacts = headland.feet
    .filter((foot) => foot.x < 26 && foot.z > -250)
    .map((foot) => {
      const push = headlandPush(foot, waterline) + 2;
      return { ...foot, x: foot.x + foot.nx * push, z: foot.z + foot.nz * push };
    });
  STACKS.forEach((stack, k) => {
    const built = buildStack(stack, k + 1, detail);
    rocks.push(built.geometry);
    aprons.push(buildApron(built.feet, 13, 1, () => 1.0));
    impacts.push(...built.feet.filter((foot) => foot.nz > 0.2));
  });
  return { rock: merge(rocks), apron: merge(aprons), impacts };
}

// ----------------------------------------------------------------------- shore

/** Beach, dunes and the sea cliffs behind them, in world metres round the headland. */
export function buildShore(tier: ResolvedQuality['tier'], shoreZ: number): THREE.BufferGeometry {
  const detail = DETAIL[tier];
  const columns = detail.shoreColumns;
  const cliffRows = Math.round(detail.shoreRows * 0.62);
  const sandRows = Math.round(detail.shoreRows * 0.24);
  const inland = [8, 26, 60, 130, 260, 480, 800, 1300, 2000];
  const rows = sandRows + cliffRows + inland.length;
  const surface = new Surface(columns, rows);
  const pushes = new Float32Array(columns * rows);
  const beach: readonly (readonly [number, number])[] = [
    [48, -5],
    [26, -2.2],
    [6, 0.1],
    [-14, 1.8],
    [-44, 4.4],
    [-128, 8.2],
    [-172, 13],
  ];
  const sandAt = (f: number): [number, number] => {
    const at = f * (beach.length - 1);
    const k = Math.min(Math.floor(at), beach.length - 2);
    const a = beach[k]!;
    const b = beach[k + 1]!;
    return [a[0] + (b[0] - a[0]) * (at - k), a[1] + (b[1] - a[1]) * (at - k)];
  };
  const tile = 46;
  const middle = 260;
  for (let i = 0; i < columns; i += 1) {
    // Columns crowd in front of the lineup and thin out toward either horizon.
    const x = middle + (2900 * Math.sinh(2.6 * ((i / (columns - 1)) * 2 - 1))) / Math.sinh(2.6);
    const wobble = 26 * Math.sin(x * 0.0042) + 9 * Math.sin(x * 0.019);
    // The plateau of Sítio: the headland grows out of the same high ground.
    const sitio = smooth(-620, -60, x);
    const south = smooth(260, 900, x);
    // Past the open beach the coast climbs again into a long line of sandstone cliffs.
    const cliffs = smooth(420, 1050, x) * (0.75 + 0.25 * Math.sin(x * 0.0067));
    const bluff = 34 + 16 * Math.sin(x * 0.0031 + 1.2) + 9 * Math.sin(x * 0.013) + 84 * sitio + 62 * cliffs + 9 * fbm3(x * 0.011, 2, 0, 3);
    const edge = shoreZ + wobble + 60 * south;
    let j = 0;
    let v = 0;
    let lastZ = edge + beach[0]![0];
    let lastY: number = beach[0]![1];
    const put = (z: number, y: number, push: number, plants: number, sand: number): void => {
      v += Math.hypot(z - lastZ, y - lastY) * (sand > 0.5 ? 1 : 0.9);
      lastZ = z;
      lastY = y;
      pushes[j * columns + i] = push;
      surface.set(i, j, x, y, z, x / tile, v / tile, plants, sand);
      j += 1;
    };
    for (let k = 0; k < sandRows; k += 1) {
      const f = k / sandRows;
      const [back, rise] = sandAt(f);
      const dune = 3.2 * smooth(0.62, 0.95, f) * fbm3(x * 0.03, back * 0.03, 4, 3) + 0.35 * fbm3(x * 0.02, back * 0.05, 8, 2) * smooth(0.3, 0.6, f);
      put(edge + back, rise + dune, 0, smooth(0.88, 1, f) * 0.5, 1);
    }
    const foot = edge - 176;
    for (let k = 0; k < cliffRows; k += 1) {
      const f = k / (cliffRows - 1);
      const y = 12 + (bluff + 2) * f;
      // Fallen sand and scree lean against the foot; the upper face stands nearly sheer.
      const back = 58 * (0.55 * smooth(0, 0.34, f) + 0.45 * f);
      const ridge = 1 - Math.abs(fbm3(x * 0.0085, 5.1, f * 0.35, 4));
      const gully = -34 * smooth(0.7, 1, ridge) * smooth(0, 0.3, f);
      const face = smooth(0.16, 0.36, f);
      const beds = 9 * (strata(y + 6 * fbm3(x * 0.006, 1, 0, 2), 11.5, 31) - 0.5) + 3.4 * (strata(y, 4.1, 47) - 0.5);
      const held = 0.4 + noise3(x * 0.018, y * 0.05, 2);
      const rough = 9 * fbm3(x * 0.024, y * 0.02, 6, 4) + 2.4 * fbm3(x * 0.1, y * 0.12, 3, 2);
      const push = gully + face * beds * held + rough * (0.35 + 0.65 * face) - 6 * smooth(0.92, 1, f) ** 2;
      const talus = 0.65 * (1 - smooth(0.02, 0.14, f + 0.14 * (noise3(x * 0.02, 4.4) - 0.5)));
      put(foot - back + push, y, push, Math.max(smooth(0.93, 1, f), 0.42 * talus), talus);
    }
    const rim = { z: lastZ, y: lastY };
    for (const back of inland) {
      const z = rim.z - back;
      const hills = 26 * smooth(200, 1300, back) * (0.5 + fbm3(x * 0.0021, z * 0.0021, 1, 3)) + 2.4 * fbm3(x * 0.02, z * 0.02, 1, 2);
      put(z, rim.y + (hills + back * 0.012) * smooth(0, 60, back), -back, 1, 0);
    }
  }
  surface.occlude((i, k) => pushes[k * columns + i]!, 0.11);
  return surface.build();
}

/** Drifting veils and exploding sets, as instanced quads. */
export function buildMist(impacts: readonly Foot[], veils: number, blasts: number): THREE.InstancedBufferGeometry {
  const random = createRandom(907);
  const plane = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  const count = veils + blasts;
  const puffs = new Float32Array(count * 4);
  const bursts = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const foot = impacts[Math.floor(random() * impacts.length)]!;
    if (i < veils) {
      puffs.set([foot.x + foot.nx * (4 + random() * 14), 6 + random() * 9, foot.z + foot.nz * 6, 26 + random() * 26], i * 4);
      bursts.set([0.028 + random() * 0.03, random(), 7 + random() * 9, 0], i * 4);
    } else {
      puffs.set([foot.x + foot.nx * random() * 3, 2 + random() * 2, foot.z + foot.nz * random() * 3, 9 + random() * 13], i * 4);
      bursts.set([0.13 + random() * 0.12, random(), 7 + random() * 15, 1], i * 4);
    }
  }
  geometry.setAttribute('puff', new THREE.InstancedBufferAttribute(puffs, 4));
  geometry.setAttribute('burst', new THREE.InstancedBufferAttribute(bursts, 4));
  geometry.instanceCount = count;
  return geometry;
}
