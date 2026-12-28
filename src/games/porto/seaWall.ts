/**
 * The sea wall: where a beach meets the town, Porto holds the promenade up with a breast-high wall of granite under a
 * pale coping, a squat pier at every joint, and a gap every so often where the steps go down to the sand.
 */
import { boundsOf, inRect, overlaps, type Ground, type LocalTile, type Point, type Rect } from './localTile';
import { rgb, type MeshSink } from './meshSink';
import type { Solid } from './walls';

export const SEA_WALL = {
  /** Above the promenade. */
  highM: 0.92,
  thickM: 0.48,
  /** One length of wall between two piers. */
  pieceM: 4.2,
  /** Every so many lengths, one is left out: the way down to the beach. */
  gapEvery: 12,
  /** The wall goes this far into the sand, so no tide of terrain shows under it. */
  footM: 0.7,
} as const;

/** How far to either side of a beach's edge to look for what lies there. */
const PROBE_M = 3;
/** Sea this close behind the land side is no town: a reef or a groyne, which nobody walls. */
const FORESHORE_M = [9, 18, 27, 36] as const;

const STONE = rgb('#8f8878');
const STONE_SHADE = rgb('#7c7567');
const COPING = rgb('#c4bba9');

export interface SeaWallPiece {
  from: Point;
  to: Point;
  /** Unit vector across the wall, towards the town. */
  town: Point;
  /** This length closes the wall at its start, at its end: a gap or the end of the beach comes next. */
  ends: [boolean, boolean];
}

type Rings = readonly (readonly Point[])[];

function inside(rings: Rings, [x, z]: Point): boolean {
  let within = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [a, b] = [ring[i]!, ring[j]!];
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) within = !within;
    }
  }
  return within;
}

/** Whether a point lies in any of these shapes, looking only at those whose bounds hold it. */
function within(shapes: readonly { rings: Rings; box: Rect }[], at: Point): boolean {
  return shapes.some(({ rings, box }) => at[0] >= box.x0 && at[0] <= box.x1 && at[1] >= box.z0 && at[1] <= box.z1 && inside(rings, at));
}

/** Whether two stretches of line cross. */
function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** What the sea wall is laid out from: the beaches and the water, and the ways that go down to the sand through it. */
export type Seafront = Pick<LocalTile, 'greens' | 'water'> & { paths?: readonly { points: readonly Point[]; halfM: number }[]; streets?: readonly { points: readonly Point[]; halfM: number }[] };

/**
 * The lengths of sea wall of a tile whose middle lies in `rect`: along every edge of a beach that has sand on one side
 * and the town on the other. None where the beach meets the water, grass, more sand, or rocks with the sea just behind them,
 * and none across a path or a street that runs down onto the sand.
 */
export function seaWallPieces(tile: Seafront, rect: Rect): SeaWallPiece[] {
  const boxed = (rings: Rings): { rings: Rings; box: Rect } => ({ rings, box: boundsOf(rings[0]!) });
  const beaches = tile.greens.filter(({ kind }) => kind === 'sand').map(({ rings }) => boxed(rings));
  const lawns = tile.greens.filter(({ kind }) => kind !== 'sand').map(({ rings }) => boxed(rings));
  const waters = tile.water.map(({ rings }) => boxed(rings));
  const seas = tile.water.filter(({ open }) => open).map(({ rings }) => boxed(rings));
  const pieces: SeaWallPiece[] = [];
  for (const beach of beaches) {
    if (!overlaps(beach.box, rect, SEA_WALL.pieceM)) continue;
    // Every stretch of a way on foot or on wheels that comes near this beach.
    const ways: { a: Point; b: Point; halfM: number }[] = [];
    for (const { points, halfM } of [...(tile.paths ?? []), ...(tile.streets ?? [])]) {
      for (let i = 1; i < points.length; i += 1) {
        const [a, b] = [points[i - 1]!, points[i]!];
        if (overlaps(boundsOf([a, b]), beach.box, halfM + 1)) ways.push({ a, b, halfM });
      }
    }
    for (const ring of beach.rings) {
      // Lengths are counted round the whole beach, so two pieces of the city agree on where its gaps are.
      let count = 0;
      // A sandpit in a park is no beach: only sand with the sea or the river at its edge, or just beyond its rocks, has a sea wall.
      let washed = false;
      const walled: (SeaWallPiece | null)[] = [];
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length]!;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (length < 0.05) return;
        const lengths = Math.max(1, Math.round(length / SEA_WALL.pieceM));
        const [nx, nz] = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
        for (let k = 0; k < lengths; k += 1) {
          count += 1;
          const from: Point = [a[0] + ((b[0] - a[0]) * k) / lengths, a[1] + ((b[1] - a[1]) * k) / lengths];
          const to: Point = [a[0] + ((b[0] - a[0]) * (k + 1)) / lengths, a[1] + ((b[1] - a[1]) * (k + 1)) / lengths];
          const mid: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
          const side = (sign: number, reachM: number): Point => [mid[0] + nx * sign * reachM, mid[1] + nz * sign * reachM];
          const [left, right] = [within(beaches, side(1, PROBE_M)), within(beaches, side(-1, PROBE_M))];
          const sign = left ? -1 : 1;
          const town = side(sign, PROBE_M);
          washed ||= left !== right && [0, ...FORESHORE_M].some((reachM) => within(seas, side(sign, PROBE_M + reachM)));
          const walls =
            left !== right &&
            count % SEA_WALL.gapEvery !== 0 &&
            !within(waters, town) &&
            !within(lawns, town) &&
            // Narrow lengths at a corner of the outline would be all pier and no wall.
            length / lengths > SEA_WALL.pieceM * 0.4 &&
            FORESHORE_M.every((reachM) => !within(waters, side(sign, PROBE_M + reachM))) &&
            // Where a way goes down to the sand the wall opens for it, as wide as the way is.
            !ways.some(({ a: p, b: q, halfM }) => {
              const reach = (halfM + 0.4) / (length / lengths);
              return crosses([from[0] - (to[0] - from[0]) * reach, from[1] - (to[1] - from[1]) * reach], [to[0] + (to[0] - from[0]) * reach, to[1] + (to[1] - from[1]) * reach], p, q);
            });
          walled.push(walls ? { from, to, town: [nx * sign, nz * sign], ends: [false, false] } : null);
        }
      });
      if (!washed) continue;
      walled.forEach((piece, i) => {
        if (!piece) return;
        const [before, after] = [walled[(i - 1 + walled.length) % walled.length], walled[(i + 1) % walled.length]];
        // A corner of the beach is an end too: the next length stands off at an angle.
        const turns = (other: SeaWallPiece | null | undefined): boolean => !other || other.town[0] * piece.town[0] + other.town[1] * piece.town[1] < 0.9;
        piece.ends = [turns(before), turns(after)];
        if (inRect(rect, [(piece.from[0] + piece.to[0]) / 2, (piece.from[1] + piece.to[1]) / 2])) pieces.push(piece);
      });
    }
  }
  return pieces;
}

type Vec3 = readonly [number, number, number];

function face(sink: MeshSink, corners: readonly [Vec3, Vec3, Vec3, Vec3], normal: Vec3, color: readonly number[]): void {
  const [a, b, c] = corners;
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const facing = (uy * vz - uz * vy) * normal[0] + (uz * vx - ux * vz) * normal[1] + (ux * vy - uy * vx) * normal[2];
  const [p, q, r, s] = (facing >= 0 ? corners : [corners[3], corners[2], corners[1], corners[0]]).map(([x, y, z]) => sink.vertex(x, y, z, ...normal, ...color));
  sink.quad(p!, q!, r!, s!);
}

/** The top of the wall at a point of its line: breast high above the promenade behind it. */
export function seaWallTop(height: Ground, at: Point, town: Point): number {
  return Math.max(height.at(at[0], at[1]), height.at(at[0] + town[0] * SEA_WALL.thickM, at[1] + town[1] * SEA_WALL.thickM)) + SEA_WALL.highM;
}

/**
 * Builds the sea wall of a piece of the city into `trim` (position, normal, colour) and returns what of it stops a body:
 * one outline for each length, in the tile's own metres, counter-clockwise seen from above.
 */
export function buildSeaWall(tile: Seafront, rect: Rect, height: Ground, trim: MeshSink): { ring: Point[]; heightM: number }[] {
  const solids: { ring: Point[]; heightM: number }[] = [];
  const { thickM, footM } = SEA_WALL;
  const [COPING_M, LIP_M, PIER_M] = [0.11, 0.05, 0.16];
  for (const { from, to, town, ends } of seaWallPieces(tile, rect)) {
    const along: Point = [(to[0] - from[0]) / Math.hypot(to[0] - from[0], to[1] - from[1]), (to[1] - from[1]) / Math.hypot(to[0] - from[0], to[1] - from[1])];
    /** A corner of the wall: at an end, so far towards the town, at a height. */
    const corner = (end: Point, out: number, y: number, back = 0): Vec3 => [end[0] + town[0] * out + along[0] * back, y, end[1] + town[1] * out + along[1] * back];
    const [topA, topB] = [seaWallTop(height, from, town), seaWallTop(height, to, town)];
    const foot = (end: Point): number => Math.min(height.at(end[0] - town[0] * 1.2, end[1] - town[1] * 1.2), height.at(end[0], end[1])) - footM;
    const [footA, footB] = [foot(from), foot(to)];
    const [seaward, landward, up]: [Vec3, Vec3, Vec3] = [[-town[0], 0, -town[1]], [town[0], 0, town[1]], [0, 1, 0]];
    const [bodyA, bodyB] = [topA - COPING_M, topB - COPING_M];
    face(trim, [corner(from, 0, bodyA), corner(to, 0, bodyB), corner(to, 0, footB), corner(from, 0, footA)], seaward, STONE);
    face(trim, [corner(from, thickM, bodyA), corner(to, thickM, bodyB), corner(to, thickM, footB), corner(from, thickM, footA)], landward, STONE_SHADE);
    // The coping oversails the wall by a finger's width on either face.
    face(trim, [corner(from, -LIP_M, topA), corner(to, -LIP_M, topB), corner(to, thickM + LIP_M, topB), corner(from, thickM + LIP_M, topA)], up, COPING);
    face(trim, [corner(from, -LIP_M, topA), corner(to, -LIP_M, topB), corner(to, -LIP_M, bodyB), corner(from, -LIP_M, bodyA)], seaward, COPING);
    face(trim, [corner(from, thickM + LIP_M, topA), corner(to, thickM + LIP_M, topB), corner(to, thickM + LIP_M, bodyB), corner(from, thickM + LIP_M, bodyA)], landward, COPING);

    // A pier where each length begins, and another where the wall stops.
    const pier = (end: Point, top: number, base: number): void => {
      const [half, wide] = [0.34, thickM + 0.14];
      const y = top + PIER_M;
      const at = (out: number, back: number, level: number): Vec3 => corner(end, out, level, back);
      face(trim, [at(-0.07, -half, y), at(-0.07, half, y), at(wide - 0.07, half, y), at(wide - 0.07, -half, y)], up, COPING);
      face(trim, [at(-0.07, -half, y), at(-0.07, half, y), at(-0.07, half, base), at(-0.07, -half, base)], seaward, STONE);
      face(trim, [at(wide - 0.07, -half, y), at(wide - 0.07, half, y), at(wide - 0.07, half, base), at(wide - 0.07, -half, base)], landward, STONE_SHADE);
      face(trim, [at(-0.07, half, y), at(wide - 0.07, half, y), at(wide - 0.07, half, base), at(-0.07, half, base)], [along[0], 0, along[1]], STONE_SHADE);
      face(trim, [at(-0.07, -half, y), at(wide - 0.07, -half, y), at(wide - 0.07, -half, base), at(-0.07, -half, base)], [-along[0], 0, -along[1]], STONE_SHADE);
    };
    pier(from, topA, footA);
    if (ends[1]) pier(to, topB, footB);

    const ring: Point[] = [
      [from[0], from[1]],
      [to[0], to[1]],
      [to[0] + town[0] * thickM, to[1] + town[1] * thickM],
      [from[0] + town[0] * thickM, from[1] + town[1] * thickM],
    ];
    // Counter-clockwise seen from above, where north is up and z runs south.
    const area = ring.reduce((sum, [x, z], i) => sum + x * -ring[(i + 1) % 4]![1] - ring[(i + 1) % 4]![0] * -z, 0);
    solids.push({ ring: area < 0 ? ring.reverse() : ring, heightM: SEA_WALL.highM });
  }
  return solids;
}

/** The sea wall as the walls it is to whoever runs into it. */
export function seaWallSolids(tile: Pick<LocalTile, 'toLngLat'>, pieces: readonly { ring: readonly Point[]; heightM: number }[]): Solid[] {
  return pieces.map(({ ring, heightM }) => ({ rings: [ring.map((point) => tile.toLngLat(point))], heightM, minHeightM: 0 }));
}
