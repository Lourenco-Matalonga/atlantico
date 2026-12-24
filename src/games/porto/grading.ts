/**
 * Streets levelled into the hillside, as road builders do it.
 *
 * Bare ground slopes every way at once; a street does not. It climbs along its length and is level
 * from kerb to kerb, and where two meet they meet at one height. So every point near a street takes
 * the height of the centre line beside it, and beyond the pavement a short embankment eases back to
 * the natural ground. The terrain, the asphalt, the houses and the wheels all stand on the result.
 */
import { bilinear } from './demLoader';
import { boundsOf, overlaps, type Ground, type LocalStreet, type Point, type Rect } from './localTile';

/** From the outer edge of the pavement back to the natural slope. */
export const SHOULDER_M = 6;
/** Graded ground reaches this far past the chunk's edges, for the houses that straddle them. */
const MARGIN_M = 24;
/** Centre lines are read this often. */
const SAMPLE_M = 2;

// ------------------------------------------------------------------------------ along the street

/** Heights along one street's centre line, at every bend and in between. */
export interface Profile {
  points: Point[];
  levels: Float32Array;
  /** 1 where the street lies on the natural ground, node by node: along the seams of the tile. */
  bare: Uint8Array;
}

const STATION_M = 6;
/** Climbs gentler than this are left to the hill; past `STEEP` a street does everything it can to be gentler. */
const EASY = 0.1;
const STEEP = 0.2;
/** Across from one street to the other the ground is gentler than along them, by this much. */
const TIE = 0.5;
const ROUNDS = 700;
/** Pull back to the natural ground each round. The ratio of the two sets how far a steep stretch may spread: about 80 m. */
const RELUCTANCE = 0.0015;
/** Deepest cutting and highest embankment. More than this and the street would leave its own houses behind. */
const EARTHWORK_M = 14;
/**
 * A street that comes down from the end of a great bridge starts far above the bank, and no houses line the first of it: it may
 * stand this much higher on its embankment there, less with every metre until it is this far off. Without it the street would
 * run level past the abutment and then drop off the end of its embankment like a wall.
 */
const RAMP_FILL_M = 14;
const RAMP_M = 110;
/** Held this firmly, a point of a street is the bridge's. */
const HELD = 0.95;
/**
 * Streets run on into the next tile, which sees them differently. This far from the seam both leave them on the natural ground,
 * and read it at every step instead of between their own nodes: a street is as wide as this at most, so whatever a point beside
 * the seam is made of is the same on either side of it. From there the levelling comes in over `SEAM_M`.
 */
const SEAM_BAND_M = 18;
const SEAM_M = 24;

/** How far a street may be moved off the natural ground here: 0 along the seams of a tile, 1 well inside it. */
function looseness([x, z]: Point, { x0, z0, x1, z1 }: Rect): number {
  return Math.min(1, Math.max(0, (Math.min(x - x0, x1 - x, z - z0, z1 - z) - SEAM_BAND_M) / SEAM_M));
}

/** The map often leaves out the shared point where one street runs into the side of another. An end this near a line is on it. */
const ON_LINE_M = 2.5;
/** Points this close together are one. */
const SAME_M = 1.2;

/**
 * The streets with a point of their own wherever another street meets them. Without it the two never
 * learn of each other, are levelled metres apart, and the ground between them folds like a wave.
 */
function joined(streets: readonly LocalStreet[]): Point[][] {
  const boxes = streets.map(({ points }) => boundsOf(points));
  return streets.map(({ points }, id) => {
    const near = streets.flatMap((other, i) => (i !== id && overlaps(boxes[id]!, boxes[i]!, ON_LINE_M) ? other.points.filter(([x, z]) => overlaps(boxes[id]!, { x0: x, z0: z, x1: x, z1: z }, ON_LINE_M)) : []));
    if (near.length === 0) return points;
    return points.flatMap((b, i) => {
      const a = points[i - 1];
      if (!a) return [b];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const length = Math.hypot(dx, dz);
      if (length < 2 * SAME_M) return [b];
      const meets: { along: number; at: Point }[] = [];
      for (const at of near) {
        const along = ((at[0] - a[0]) * dx + (at[1] - a[1]) * dz) / length;
        const aside = ((at[0] - a[0]) * dz - (at[1] - a[1]) * dx) / length;
        if (along > SAME_M && along < length - SAME_M && Math.abs(aside) < ON_LINE_M) meets.push({ along, at });
      }
      meets.sort((p, q) => p.along - q.along);
      return [...meets.map(({ at }) => at), b];
    });
  });
}

/** A height some point of a street must keep, and how firmly: 1 = exactly, 0 = not at all. Null = free. */
export type Pin = (at: Point) => { levelM: number; hold: number } | null;

/**
 * Level the streets of a tile along their length.
 *
 * Streets that meet share their height there. Wherever a stretch is too steep the climb is spread over
 * the streets on either side of it, cutting into the top of the slope and filling its foot; wide
 * streets give way less than lanes do.
 *
 * @param pin where streets must keep a given height, as at the end of a bridge
 */
export function gradeStreets(streets: readonly LocalStreet[], natural: Ground, bounds: Rect, pin?: Pin): Profile[] {
  const nodes: { at: Point; street: number; edgeM: number; natural: number; mass: number; loose: number; bare: boolean; held: boolean }[] = [];
  const cells = new Map<string, number[]>();
  const nodeAt = (at: Point, street: number, halfM: number, edgeM: number): number => {
    const mass = halfM * halfM;
    const [cx, cz] = [Math.floor(at[0] / 2), Math.floor(at[1] / 2)];
    for (let x = cx - 1; x <= cx + 1; x += 1) {
      for (let z = cz - 1; z <= cz + 1; z += 1) {
        for (const id of cells.get(`${x}/${z}`) ?? []) {
          const node = nodes[id]!;
          if (Math.hypot(node.at[0] - at[0], node.at[1] - at[1]) > SAME_M) continue;
          node.mass = Math.max(node.mass, mass);
          node.edgeM = Math.max(node.edgeM, edgeM);
          return id;
        }
      }
    }
    const ground = natural.at(...at);
    const held = pin?.(at) ?? null;
    // Held to a bridge: the street starts at the deck's height there and may not be argued out of it.
    const level = held ? ground + (held.levelM - ground) * held.hold : ground;
    nodes.push({ at, street, edgeM, natural: level, mass, loose: looseness(at, bounds) * (1 - (held?.hold ?? 0)), bare: !held && looseness(at, bounds) === 0, held: held !== null && held.hold > HELD });
    const key = `${cx}/${cz}`;
    const cell = cells.get(key);
    if (cell) cell.push(nodes.length - 1);
    else cells.set(key, [nodes.length - 1]);
    return nodes.length - 1;
  };

  const edges: { a: number; b: number; lengthM: number }[] = [];
  const lines = joined(streets);
  const chains = streets.map(({ halfM, sidewalkM }, street) => {
    const chain: number[] = [];
    const points = lines[street]!;
    points.forEach((b, i) => {
      const a = points[i - 1] ?? b;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const pieces = Math.max(1, Math.ceil(length / STATION_M));
      for (let k = 1; k <= pieces; k += 1) {
        const id = nodeAt([a[0] + ((b[0] - a[0]) * k) / pieces, a[1] + ((b[1] - a[1]) * k) / pieces], street, halfM, halfM + sidewalkM);
        const last = chain[chain.length - 1];
        if (id === last) continue;
        if (last !== undefined) edges.push({ a: last, b: id, lengthM: Math.hypot(nodes[id]!.at[0] - nodes[last]!.at[0], nodes[id]!.at[1] - nodes[last]!.at[1]) });
        chain.push(id);
      }
    });
    return chain;
  });

  edges.push(...ties(nodes));

  const levels = Float64Array.from(nodes, (node) => node.natural);
  const push = new Float64Array(nodes.length);
  const share = new Float64Array(nodes.length);
  for (const { a, b } of edges) {
    share[a]! += 1;
    share[b]! += 1;
  }
  const fill = fills(nodes, edges);
  for (let round = 0; round < ROUNDS; round += 1) {
    push.fill(0);
    let busy = false;
    for (const { a, b, lengthM } of edges) {
      const climb = levels[b]! - levels[a]!;
      const strain = Math.min(1, (Math.abs(climb) / lengthM - EASY) / (STEEP - EASY));
      if (strain <= 0) continue;
      busy = true;
      const { mass: ma } = nodes[a]!;
      const { mass: mb } = nodes[b]!;
      push[a]! += (climb * strain * mb) / (ma + mb) / share[a]!;
      push[b]! -= (climb * strain * ma) / (ma + mb) / share[b]!;
    }
    if (!busy) break;
    nodes.forEach((node, id) => {
      const moved = levels[id]! + (push[id]! + (node.natural - levels[id]!) * RELUCTANCE) * node.loose - node.natural;
      levels[id] = node.natural + Math.min(fill[id]!, Math.max(-EARTHWORK_M, moved));
    });
  }
  return chains.map((chain) => ({ points: chain.map((id) => nodes[id]!.at), levels: Float32Array.from(chain, (id) => levels[id]!), bare: Uint8Array.from(chain, (id) => (nodes[id]!.bare ? 1 : 0)) }));
}

/** Streets that overlap, pavements and all, are one surface, joined on the map or not: their heights are drawn together like those along a street. */
function ties(nodes: readonly { at: Point; street: number; edgeM: number }[]): { a: number; b: number; lengthM: number }[] {
  const out: { a: number; b: number; lengthM: number }[] = [];
  const widest = nodes.reduce((most, { edgeM }) => Math.max(most, edgeM), 1);
  const cellM = 2 * widest;
  const cells = new Map<string, number[]>();
  nodes.forEach(({ at, street, edgeM }, a) => {
    const [cx, cz] = [Math.floor(at[0] / cellM), Math.floor(at[1] / cellM)];
    for (let x = cx - 1; x <= cx + 1; x += 1) {
      for (let z = cz - 1; z <= cz + 1; z += 1) {
        for (const b of cells.get(`${x}/${z}`) ?? []) {
          const other = nodes[b]!;
          const apartM = Math.hypot(other.at[0] - at[0], other.at[1] - at[1]);
          if (other.street !== street && apartM < edgeM + other.edgeM) out.push({ a, b, lengthM: apartM * TIE });
        }
      }
    }
    const key = `${cx}/${cz}`;
    const cell = cells.get(key);
    if (cell) cell.push(a);
    else cells.set(key, [a]);
  });
  return out;
}

/** How far above the natural ground each node may stand: more on the way down from a bridge. */
function fills(nodes: readonly { held: boolean }[], edges: readonly { a: number; b: number; lengthM: number }[]): Float64Array {
  const offM = Float64Array.from(nodes, ({ held }) => (held ? 0 : Infinity));
  for (let busy = offM.includes(0); busy; ) {
    busy = false;
    for (const { a, b, lengthM } of edges) {
      const [viaB, viaA] = [offM[b]! + lengthM, offM[a]! + lengthM];
      if (viaB < Math.min(offM[a]!, RAMP_M)) [offM[a], busy] = [viaB, true];
      if (viaA < Math.min(offM[b]!, RAMP_M)) [offM[b], busy] = [viaA, true];
    }
  }
  return offM.map((off) => EARTHWORK_M + RAMP_FILL_M * Math.max(0, 1 - off / RAMP_M));
}

/** Even samples along a profile. */
function* stations({ points, levels, bare }: Profile, natural: Ground): Generator<[x: number, z: number, level: number]> {
  let next = 0;
  let travelled = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1]!, points[i]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; next <= travelled + length; next += SAMPLE_M) {
      const t = (next - travelled) / length;
      const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      yield [x, z, bare[i - 1] && bare[i] ? natural.at(x, z) : levels[i - 1]! + (levels[i]! - levels[i - 1]!) * t];
    }
    travelled += length;
  }
}

// ------------------------------------------------------------------------------ across it

/** Ground heights on a fine grid over a chunk and a little beyond, natural ground past that. */
export class GradedGround implements Ground {
  constructor(
    private readonly heights: Float32Array,
    private readonly rect: Rect,
    readonly cells: number,
    private readonly margin: number,
    private readonly natural: Ground,
  ) {}

  private get side(): number {
    return this.cells + 2 * this.margin + 1;
  }

  at(x: number, z: number): number {
    const { rect, cells, margin, side } = this;
    const i = ((x - rect.x0) / (rect.x1 - rect.x0)) * cells + margin;
    const j = ((z - rect.z0) / (rect.z1 - rect.z0)) * cells + margin;
    if (i < 0 || j < 0 || i > side - 1 || j > side - 1) return this.natural.at(x, z);
    return bilinear(this.heights, side, side, i, j);
  }

  /** At a grid point of the chunk itself. */
  node(i: number, j: number): number {
    return this.heights[(j + this.margin) * this.side + i + this.margin]!;
  }

  normal(x: number, z: number): readonly [number, number, number] {
    const h = 2;
    const nx = (this.at(x - h, z) - this.at(x + h, z)) / (2 * h);
    const nz = (this.at(x, z - h) - this.at(x, z + h)) / (2 * h);
    const length = Math.hypot(nx, 1, nz);
    return [nx / length, 1 / length, nz / length];
  }

  /** The chunk's own grid, `(cells + 1)²`, to send away. */
  sheet(): Float32Array {
    const across = this.cells + 1;
    const out = new Float32Array(across * across);
    for (let j = 0; j < across; j += 1) for (let i = 0; i < across; i += 1) out[j * across + i] = this.node(i, j);
    return out;
  }
}

/** How far past its pavement a street still helps to level another, and what is left of its weight beyond: enough for a verge with no other. */
const OUTSIDE_M = 2;
const FAINT = 0.03;

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** The most a floor lifts the ground it is given. */
const FLOOR_REACH_M = 2.5;

/**
 * @param profiles from `gradeStreets`, one for each street
 * @param ceiling the highest the ground may stand at a point, as under a bridge deck; Infinity elsewhere
 * @param floor the lowest it may lie, as in the mouth of one; -Infinity elsewhere
 */
export function gradeGround(streets: readonly LocalStreet[], profiles: readonly Profile[], rect: Rect, cells: number, natural: Ground, ceiling?: (x: number, z: number) => number, floor?: (x: number, z: number) => number): GradedGround {
  const stepX = (rect.x1 - rect.x0) / cells;
  const stepZ = (rect.z1 - rect.z0) / cells;
  const margin = Math.ceil(MARGIN_M / Math.min(stepX, stepZ));
  const side = cells + 2 * margin + 1;
  const [left, top] = [rect.x0 - margin * stepX, rect.z0 - margin * stepZ];
  const total = new Float64Array(side * side);
  const weight = new Float64Array(side * side);
  /** Metres past the nearest pavement. */
  const beyond = new Float32Array(side * side).fill(SHOULDER_M);

  for (const [id, { points, halfM, sidewalkM }] of streets.entries()) {
    const edge = halfM + sidewalkM;
    const reach = edge + SHOULDER_M + SAMPLE_M;
    if (!overlaps(boundsOf(points), rect, MARGIN_M + reach)) continue;
    // Narrow enough to follow a bend, wide enough to iron out the corners; a wide street outweighs a lane.
    const fade = -1 / (2 * Math.max(2, edge * 0.5) ** 2);
    for (const [x, z, level] of stations(profiles[id]!, natural)) {
      const i0 = Math.max(0, Math.ceil((x - reach - left) / stepX));
      const i1 = Math.min(side - 1, Math.floor((x + reach - left) / stepX));
      const j0 = Math.max(0, Math.ceil((z - reach - top) / stepZ));
      const j1 = Math.min(side - 1, Math.floor((z + reach - top) / stepZ));
      if (i0 > i1 || j0 > j1) continue;
      for (let j = j0; j <= j1; j += 1) {
        const dz = top + j * stepZ - z;
        for (let i = i0; i <= i1; i += 1) {
          const dx = left + i * stepX - x;
          const square = dx * dx + dz * dz;
          if (square > reach * reach) continue;
          const node = j * side + i;
          // Past its own pavement a street soon has no say: the one beside it, higher or lower, is not to be tilted by it.
          const past = Math.max(0, Math.sqrt(square) - edge);
          const w = Math.exp(square * fade) * halfM * Math.max(FAINT, 1 - past / OUTSIDE_M) ** 2;
          total[node]! += w * level;
          weight[node]! += w;
          beyond[node] = Math.min(beyond[node]!, Math.max(0, Math.sqrt(square) - edge));
        }
      }
    }
  }

  const heights = new Float32Array(side * side);
  for (let j = 0; j < side; j += 1) {
    for (let i = 0; i < side; i += 1) {
      const node = j * side + i;
      const [x, z] = [left + i * stepX, top + j * stepZ];
      const ground = natural.at(x, z);
      const built = weight[node]! > 0 ? ground + (total[node]! / weight[node]! - ground) * (1 - smooth(beyond[node]! / SHOULDER_M)) : ground;
      // A street cut off at an abutment would otherwise carry its road bed on under the deck, and up through it;
      // and the open ground of an abutment is level with its deck until here, where the bed is cut into it.
      const capped = ceiling ? Math.min(built, ceiling(x, z)) : built;
      // The floor mends what a street's verges took away; it does not raise an abutment where the hill never came.
      const least = floor ? floor(x, z) : -Infinity;
      heights[node] = least > capped && least - capped < FLOOR_REACH_M ? least : capped;
    }
  }
  return new GradedGround(heights, rect, cells, margin, natural);
}
