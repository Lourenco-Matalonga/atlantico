/**
 * Escadas: where a way on foot is too steep to pave as a ramp, Porto lays it in granite steps between low stone kerbs,
 * with an iron rail to hold on to.
 */
import { inRect, type Ground, type Point, type Rect } from './localTile';
import { rgb, type MeshSink } from './meshSink';

/** What one step climbs. */
export const RISER_M = 0.17;
/** A foot needs this much; and a landing is no longer than a stride and a half. */
export const TREAD_M = { least: 0.3, most: 1.5 } as const;
/** Steeper than this, nobody paves a ramp. */
export const STEEP = 0.2;
/** What the map calls steps is stepped wherever it climbs at all. */
export const STEPPED = 0.06;
export const KERB_M = { wide: 0.24, high: 0.16 } as const;
const RAIL_M = 0.92;
/** A tread lies this far proud of the ground, so the ground never shows through it. */
const PROUD_M = 0.015;
const SAMPLE_M = 0.5;
/** A flight shorter than this is a kerb, not a stair. */
const FLIGHT_MIN_M = 1.6;

export interface Walk {
  points: readonly Point[];
  halfM: number;
  /** The map says it is a stair. */
  steps: boolean;
}

/** A place across a walk: its middle and the way to its left. */
export interface Station {
  at: Point;
  left: Point;
  alongM: number;
}

export interface Tread {
  /** Lower and upper edge, in the order the walk was drawn. */
  from: Station;
  to: Station;
  topM: number;
  /** Which end the riser stands at. */
  climbs: boolean;
  /** How high its kerbs stand at either end: above this tread and its neighbour. */
  kerbM: [number, number];
  /** First and last of a flight close their kerbs. */
  ends: [boolean, boolean];
}

class Line {
  private readonly starts: number[] = [0];
  readonly lengthM: number;

  constructor(private readonly points: readonly Point[]) {
    for (let i = 1; i < points.length; i += 1) this.starts.push(this.starts[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]));
    this.lengthM = this.starts.at(-1)!;
  }

  station(alongM: number): Station {
    const s = Math.min(this.lengthM, Math.max(0, alongM));
    let i = 1;
    while (i < this.points.length - 1 && this.starts[i]! < s) i += 1;
    const [a, b] = [this.points[i - 1]!, this.points[i]!];
    const run = this.starts[i]! - this.starts[i - 1]! || 1;
    const t = (s - this.starts[i - 1]!) / run;
    const [dx, dz] = [(b[0] - a[0]) / run, (b[1] - a[1]) / run];
    return { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], left: [dz, -dx], alongM: s };
  }
}

/** The highest ground under a line across the walk. */
function across(height: Ground, { at, left }: Station, halfM: number, pick: (...values: number[]) => number = Math.max): number {
  return pick(height.at(at[0], at[1]), height.at(at[0] + left[0] * halfM, at[1] + left[1] * halfM), height.at(at[0] - left[0] * halfM, at[1] - left[1] * halfM));
}

/**
 * The steps of a walk: none where it is gentle enough to walk, a flight wherever it is not.
 * Each tread is level, flush with the hill at its upper edge and a riser proud of it at its lower.
 */
export function treadsOf(walk: Walk, height: Ground): Tread[] {
  const line = new Line(walk.points);
  if (walk.points.length < 2 || line.lengthM < FLIGHT_MIN_M) return [];
  const count = Math.ceil(line.lengthM / SAMPLE_M);
  const ground = (alongM: number): number => {
    const { at } = line.station(alongM);
    return height.at(at[0], at[1]);
  };
  const limit = walk.steps ? STEPPED : STEEP;
  const steep: boolean[] = [];
  for (let k = 0; k <= count; k += 1) {
    const s = (k / count) * line.lengthM;
    const [a, b] = [Math.max(0, s - 1.5), Math.min(line.lengthM, s + 1.5)];
    steep.push(Math.abs(ground(b) - ground(a)) / (b - a) >= limit);
  }
  const treads: Tread[] = [];
  for (let k = 0; k <= count; k += 1) {
    if (!steep[k]) continue;
    let end = k;
    // A landing shorter than two strides belongs to the flight it interrupts.
    for (let j = k + 1; j <= count && j - end <= 2 / SAMPLE_M; j += 1) if (steep[j]) end = j;
    const [s0, s1] = [(k / count) * line.lengthM, (end / count) * line.lengthM];
    if (s1 - s0 >= FLIGHT_MIN_M) treads.push(...flight(line, s0, s1, walk.halfM, height, ground));
    k = end;
  }
  return treads;
}

function flight(line: Line, s0: number, s1: number, halfM: number, height: Ground, ground: (alongM: number) => number): Tread[] {
  const treads: Tread[] = [];
  let s = s0;
  while (s < s1 - 1e-6) {
    const ahead = Math.min(s1, s + 0.6);
    const slope = Math.abs(ground(ahead) - ground(s)) / Math.max(0.05, ahead - s);
    let depth = Math.min(TREAD_M.most, Math.max(TREAD_M.least, RISER_M / Math.max(slope, 0.01)));
    // No sliver of a step at the head of the flight.
    if (s + depth > s1 - TREAD_M.least * 0.5) depth = s1 - s;
    const [from, to] = [line.station(s), line.station(s + depth)];
    const [low, high] = [across(height, from, halfM), across(height, to, halfM)];
    treads.push({ from, to, topM: Math.max(low, high) + PROUD_M, climbs: high >= low, kerbM: [0, 0], ends: [false, false] });
    s += depth;
  }
  treads.forEach((tread, i) => {
    const [before, after] = [treads[i - 1], treads[i + 1]];
    tread.kerbM = [Math.max(tread.topM, before?.topM ?? -Infinity) + KERB_M.high, Math.max(tread.topM, after?.topM ?? -Infinity) + KERB_M.high];
    tread.ends = [!before, !after];
  });
  return treads;
}

type Vec3 = readonly [number, number, number];

const TREAD = [rgb('#b4ad9f'), rgb('#aaa396'), rgb('#bbb4a5')] as const;
const NOSING = rgb('#cfc8b9');
const RISER = rgb('#817b70');
const KERB = rgb('#9d9689');
const COPING = rgb('#c4bba9');
const IRON = rgb('#23272b');

/** A flat piece facing `normal`, whichever way round its corners were given. */
function face(sink: MeshSink, corners: readonly [Vec3, Vec3, Vec3, Vec3], normal: Vec3, color: readonly number[]): void {
  const [a, b, c] = corners;
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const facing = (uy * vz - uz * vy) * normal[0] + (uz * vx - ux * vz) * normal[1] + (ux * vy - uy * vx) * normal[2];
  const [p, q, r, s] = (facing >= 0 ? corners : [corners[3], corners[2], corners[1], corners[0]]).map(([x, y, z]) => sink.vertex(x, y, z, ...normal, ...color));
  sink.quad(p!, q!, r!, s!);
}

/**
 * Lays the flights of every walk into `trim` (position, normal, colour): the treads whose middle lies in `rect`, so
 * neighbouring pieces of the city share a flight between them without a step laid twice.
 * Returns how many treads it laid.
 */
export function buildStairs(walks: readonly Walk[], rect: Rect, height: Ground, trim: MeshSink): number {
  let laid = 0;
  for (const walk of walks) {
    const treads = treadsOf(walk, height);
    treads.forEach((tread, index) => {
      const { from, to, topM, climbs, kerbM, ends } = tread;
      if (!inRect(rect, [(from.at[0] + to.at[0]) / 2, (from.at[1] + to.at[1]) / 2])) return;
      laid += 1;
      const half = walk.halfM;
      const corner = ({ at, left }: Station, side: number, y: number, out = 0): Vec3 => [at[0] + left[0] * side * (half + out), y, at[1] + left[1] * side * (half + out)];
      const [low, high] = climbs ? [from, to] : [to, from];
      const depth = to.alongM - from.alongM;
      // The worn edge of the step is paler than the rest of it.
      const lip = Math.min(0.3, 0.075 / Math.max(depth, 0.01));
      const mix = (side: number): Vec3 => {
        const [a, b] = [corner(low, side, topM), corner(high, side, topM)];
        return [a[0] + (b[0] - a[0]) * lip, topM, a[2] + (b[2] - a[2]) * lip];
      };
      const up: Vec3 = [0, 1, 0];
      face(trim, [corner(low, 1, topM), corner(low, -1, topM), mix(-1), mix(1)], up, NOSING);
      face(trim, [mix(1), mix(-1), corner(high, -1, topM), corner(high, 1, topM)], up, TREAD[index % TREAD.length]!);
      // The riser looks down the hill.
      const sign = climbs ? -1 : 1;
      const down: Vec3 = [-low.left[1] * sign, 0, low.left[0] * sign];
      const foot = across(height, low, half, Math.min) - 0.25;
      face(trim, [corner(low, 1, topM), corner(low, -1, topM), corner(low, -1, foot), corner(low, 1, foot)], down, RISER);

      for (const side of [1, -1]) {
        const [y0, y1] = kerbM;
        const [b0, b1] = [across(height, from, half + KERB_M.wide, Math.min) - 0.3, across(height, to, half + KERB_M.wide, Math.min) - 0.3];
        const inward: Vec3 = [-from.left[0] * side, 0, -from.left[1] * side];
        const outward: Vec3 = [from.left[0] * side, 0, from.left[1] * side];
        face(trim, [corner(from, side, y0), corner(to, side, y1), corner(to, side, b1), corner(from, side, b0)], inward, KERB);
        face(trim, [corner(from, side, y0, KERB_M.wide), corner(to, side, y1, KERB_M.wide), corner(to, side, b1, KERB_M.wide), corner(from, side, b0, KERB_M.wide)], outward, KERB);
        face(trim, [corner(from, side, y0), corner(to, side, y1), corner(to, side, y1, KERB_M.wide), corner(from, side, y0, KERB_M.wide)], up, COPING);
        const along: Vec3 = [-from.left[1], 0, from.left[0]];
        if (ends[0]) face(trim, [corner(from, side, y0), corner(from, side, y0, KERB_M.wide), corner(from, side, b0, KERB_M.wide), corner(from, side, b0)], [-along[0], 0, -along[2]], KERB);
        if (ends[1]) face(trim, [corner(to, side, y1), corner(to, side, y1, KERB_M.wide), corner(to, side, b1, KERB_M.wide), corner(to, side, b1)], along, KERB);
      }

      // An iron rail on the left kerb, on a post at every few steps.
      const rail = (station: Station, y: number, out: number): Vec3 => corner(station, 1, y, KERB_M.wide / 2 + out);
      const [r0, r1] = [kerbM[0] + RAIL_M, kerbM[1] + RAIL_M];
      const T = 0.022;
      const outward: Vec3 = [from.left[0], 0, from.left[1]];
      face(trim, [rail(from, r0 + T, -T), rail(to, r1 + T, -T), rail(to, r1 + T, T), rail(from, r0 + T, T)], up, IRON);
      face(trim, [rail(from, r0 + T, T), rail(to, r1 + T, T), rail(to, r1 - T, T), rail(from, r0 - T, T)], outward, IRON);
      face(trim, [rail(from, r0 + T, -T), rail(to, r1 + T, -T), rail(to, r1 - T, -T), rail(from, r0 - T, -T)], [-outward[0], 0, -outward[2]], IRON);
      if (index % 4 === 0 || ends[0]) {
        const along: Vec3 = [-from.left[1], 0, from.left[0]];
        const post = (dx: number, dz: number, y: number): Vec3 => {
          const [x, , z] = rail(from, y, dx);
          return [x + along[0] * dz, y, z + along[2] * dz];
        };
        const [top, base] = [r0 + T, kerbM[0]];
        face(trim, [post(T, -T, top), post(T, T, top), post(T, T, base), post(T, -T, base)], outward, IRON);
        face(trim, [post(-T, -T, top), post(-T, T, top), post(-T, T, base), post(-T, -T, base)], [-outward[0], 0, -outward[2]], IRON);
        face(trim, [post(-T, T, top), post(T, T, top), post(T, T, base), post(-T, T, base)], along, IRON);
        face(trim, [post(-T, -T, top), post(T, -T, top), post(T, -T, base), post(-T, -T, base)], [-along[0], 0, -along[2]], IRON);
      }
    });
  }
  return laid;
}
