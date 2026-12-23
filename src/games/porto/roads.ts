/** Porto's streets: where to set the player down, where traffic drives, and how the police get to you. */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, bearingBetween, bearingDelta, clamp, metersBetween } from './geoPhysics';
import type { LngLat } from './types';

export interface RoadSpot {
  at: LngLat;
  bearingDeg: number;
}

/**
 * The nearest point on any street within `maxMeters`, facing along it in whichever
 * direction is closer to `bearingDeg`. Null when there is no street in range.
 */
export function nearestRoadSpot(
  from: LngLat,
  bearingDeg: number,
  streets: readonly (readonly LngLat[])[],
  maxMeters: number,
): RoadSpot | null {
  let best: RoadSpot | null = null;
  let bestDistance = maxMeters;
  for (const street of streets) {
    for (let i = 1; i < street.length; i += 1) {
      const a = street[i - 1]!;
      const b = street[i]!;
      const ax = (a[0] - from[0]) * METERS_PER_DEG_LNG;
      const ay = (a[1] - from[1]) * METERS_PER_DEG_LAT;
      const dx = (b[0] - a[0]) * METERS_PER_DEG_LNG;
      const dy = (b[1] - a[1]) * METERS_PER_DEG_LAT;
      const lengthSq = dx * dx + dy * dy;
      if (lengthSq < 1) continue;
      const t = clamp(-(ax * dx + ay * dy) / lengthSq, 0, 1);
      const distance = Math.hypot(ax + dx * t, ay + dy * t);
      if (distance >= bestDistance) continue;
      bestDistance = distance;
      const along = bearingBetween(a, b);
      best = {
        at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        bearingDeg: Math.abs(bearingDelta(bearingDeg, along)) <= 90 ? along : (along + 180) % 360,
      };
    }
  }
  return best;
}

// ------------------------------------------------------------------------- network

export type RoadKind = 'motorway' | 'trunk' | 'primary' | 'secondary' | 'tertiary' | 'minor' | 'service';

/** A street as the map knows it. One-way streets run along their path. */
export interface Street {
  path: readonly LngLat[];
  kind: RoadKind;
  oneway: boolean;
  bridge: boolean;
  widthM: number;
  speedMs: number;
}

export interface RoadNode {
  at: LngLat;
  segments: RoadSegment[];
}

/** A straight piece of street between two nodes. Traffic may always drive `a` → `b`, and back unless one-way. */
export interface RoadSegment {
  a: RoadNode;
  b: RoadNode;
  lengthM: number;
  /** Compass bearing from `a` to `b`. */
  bearingDeg: number;
  oneway: boolean;
  bridge: boolean;
  widthM: number;
  speedMs: number;
  kind: RoadKind;
}

export interface SegmentSpot {
  segment: RoadSegment;
  /** 0..1 from `a` to `b`. */
  t: number;
  at: LngLat;
  distanceM: number;
}

const CELL_M = 64;
/** No carriageway is wider. */
const WIDEST_M = 16;
/** Vertices this close are the same junction; tiles store them on slightly different grids. */
const MERGE_M = 1.2;
/** A street ending this close to another one joins it. */
const WELD_M = 1.8;
/** A route search that has looked at this many junctions is not worth continuing. */
const MAX_VISITED = 2500;

/** Streets joined into a graph that can be driven, searched and sampled. */
export class RoadNetwork {
  private readonly cells = new Map<string, Set<RoadSegment>>();
  private readonly nodeCells = new Map<string, RoadNode[]>();

  get isEmpty(): boolean {
    return this.cells.size === 0;
  }

  add(streets: readonly Street[]): void {
    const ends: RoadNode[] = [];
    for (const street of streets) {
      const nodes = street.path.map((at) => this.nodeAt(at));
      for (let i = 1; i < nodes.length; i += 1) this.link(nodes[i - 1]!, nodes[i]!, street);
      if (nodes.length > 1) ends.push(nodes[0]!, nodes[nodes.length - 1]!);
    }
    for (const node of ends) if (node.segments.length === 1) this.weld(node);
  }

  clear(): void {
    this.cells.clear();
    this.nodeCells.clear();
  }

  /** The closest point on any street within `maxM`. */
  nearest(at: LngLat, maxM: number, skip: RoadNode | null = null): SegmentSpot | null {
    let best: SegmentSpot | null = null;
    for (const segment of this.within(at, maxM)) {
      if (segment.a === skip || segment.b === skip) continue;
      const spot = project(at, segment);
      if (spot.distanceM <= (best?.distanceM ?? maxM)) best = spot;
    }
    return best;
  }

  /**
   * The carriageway whose kerb is nearest, when that is within `withinM`: `clearM` is the distance to it,
   * negative out in the road. Bridges do not count, being somewhere else in height.
   */
  kerb(at: LngLat, withinM: number): (SegmentSpot & { clearM: number }) | null {
    let best: (SegmentSpot & { clearM: number }) | null = null;
    for (const segment of this.within(at, withinM + WIDEST_M / 2)) {
      if (segment.bridge) continue;
      const spot = project(at, segment);
      const clearM = spot.distanceM - segment.widthM / 2;
      if (clearM < (best?.clearM ?? withinM)) best = { ...spot, clearM };
    }
    return best;
  }

  /** The closest point of one piece of street. */
  spotOn(segment: RoadSegment, at: LngLat): SegmentSpot {
    return project(at, segment);
  }

  /** Every piece of street within reach of a point, for whoever wants to draw them. */
  near(at: LngLat, radiusM: number): Iterable<RoadSegment> {
    return this.within(at, radiusM);
  }

  /** A random street spot between two distances from a point, or null when none turns up. */
  randomSpot(around: LngLat, minM: number, maxM: number, random: () => number, accept: (spot: SegmentSpot) => boolean = () => true): SegmentSpot | null {
    const segments = [...this.within(around, maxM)];
    for (let tries = 0; tries < 14 && segments.length > 0; tries += 1) {
      const segment = segments[Math.floor(random() * segments.length)]!;
      const t = random();
      const at = along(segment, t);
      const distanceM = metersBetween(around, at);
      const spot: SegmentSpot = { segment, t, at, distanceM };
      if (distanceM >= minM && distanceM <= maxM && accept(spot)) return spot;
    }
    return null;
  }

  /** Shortest way along the streets, ending at `to`. Ignores one-way signs, as a siren does. Null when they do not connect. */
  route(from: LngLat, to: LngLat, headingDeg: number): LngLat[] | null {
    const start = this.nearest(from, 60);
    const goal = this.nearest(to, 60);
    if (!start || !goal) return null;
    if (start.segment === goal.segment) return [to];

    const open = new MinHeap<RoadNode>();
    const cost = new Map<RoadNode, number>();
    const cameFrom = new Map<RoadNode, RoadNode>();
    for (const node of [start.segment.a, start.segment.b]) {
      const behind = Math.abs(bearingDelta(headingDeg, bearingBetween(from, node.at))) > 100;
      const first = metersBetween(from, node.at) + (behind ? 25 : 0);
      cost.set(node, first);
      open.push(node, first + metersBetween(node.at, to));
    }
    const done = new Set<RoadNode>();
    for (let node = open.pop(); node && done.size < MAX_VISITED; node = open.pop()) {
      if (node === goal.segment.a || node === goal.segment.b) {
        const path: LngLat[] = [to];
        for (let step: RoadNode | undefined = node; step; step = cameFrom.get(step)) path.push(step.at);
        return path.reverse();
      }
      if (done.has(node)) continue;
      done.add(node);
      for (const segment of node.segments) {
        const next = segment.a === node ? segment.b : segment.a;
        const total = cost.get(node)! + segment.lengthM;
        if (total >= (cost.get(next) ?? Infinity)) continue;
        cost.set(next, total);
        cameFrom.set(next, node);
        open.push(next, total + metersBetween(next.at, to));
      }
    }
    return null;
  }

  // ----------------------------------------------------------------------- building

  private nodeAt(at: LngLat): RoadNode {
    const [x, y] = toMeters(at);
    for (const dx of [-MERGE_M, MERGE_M]) {
      for (const dy of [-MERGE_M, MERGE_M]) {
        for (const node of this.nodeCells.get(cellKey(x + dx, y + dy)) ?? []) if (metersBetween(node.at, at) < MERGE_M) return node;
      }
    }
    const node: RoadNode = { at, segments: [] };
    const key = cellKey(x, y);
    const cell = this.nodeCells.get(key);
    if (cell) cell.push(node);
    else this.nodeCells.set(key, [node]);
    return node;
  }

  private link(a: RoadNode, b: RoadNode, { oneway, bridge, widthM, speedMs, kind }: Omit<Street, 'path'>): void {
    // Neighbouring tiles both carry the streets along their shared edge.
    if (a === b || a.segments.some((s) => s.a === b || s.b === b)) return;
    const segment: RoadSegment = { a, b, lengthM: metersBetween(a.at, b.at), bearingDeg: bearingBetween(a.at, b.at), oneway, bridge, widthM, speedMs, kind };
    a.segments.push(segment);
    b.segments.push(segment);
    forSegmentCells(segment, (key) => {
      const cell = this.cells.get(key);
      if (cell) cell.add(segment);
      else this.cells.set(key, new Set([segment]));
    });
  }

  /** Join a loose end to the street it stops at, splitting that street in two. */
  private weld(node: RoadNode): void {
    const spot = this.nearest(node.at, WELD_M, node);
    if (!spot) return;
    const { segment } = spot;
    const { a, b } = segment;
    for (const end of [a, b]) end.segments.splice(end.segments.indexOf(segment), 1);
    forSegmentCells(segment, (key) => this.cells.get(key)?.delete(segment));
    this.link(a, node, segment);
    this.link(node, b, segment);
  }

  private within(at: LngLat, radiusM: number): Set<RoadSegment> {
    const [x, y] = toMeters(at);
    const found = new Set<RoadSegment>();
    for (let cx = Math.floor((x - radiusM) / CELL_M); cx <= Math.floor((x + radiusM) / CELL_M); cx += 1) {
      for (let cy = Math.floor((y - radiusM) / CELL_M); cy <= Math.floor((y + radiusM) / CELL_M); cy += 1) {
        for (const segment of this.cells.get(`${cx}/${cy}`) ?? []) found.add(segment);
      }
    }
    return found;
  }
}

/** The point a share of the way along a segment. */
export function along({ a, b }: RoadSegment, t: number): LngLat {
  return [a.at[0] + (b.at[0] - a.at[0]) * t, a.at[1] + (b.at[1] - a.at[1]) * t];
}

function project(at: LngLat, segment: RoadSegment): SegmentSpot {
  const [ax, ay] = toMeters(segment.a.at);
  const [bx, by] = toMeters(segment.b.at);
  const [px, py] = toMeters(at);
  const t = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / segment.lengthM ** 2, 0, 1);
  return { segment, t, at: along(segment, t), distanceM: Math.hypot(ax + (bx - ax) * t - px, ay + (by - ay) * t - py) };
}

function toMeters([lng, lat]: LngLat): [number, number] {
  return [(lng + 8.61) * METERS_PER_DEG_LNG, (lat - 41.15) * METERS_PER_DEG_LAT];
}

function cellKey(x: number, y: number): string {
  return `${Math.floor(x / CELL_M)}/${Math.floor(y / CELL_M)}`;
}

function forSegmentCells({ a, b }: RoadSegment, visit: (key: string) => void): void {
  const [ax, ay] = toMeters(a.at);
  const [bx, by] = toMeters(b.at);
  for (let x = Math.floor(Math.min(ax, bx) / CELL_M); x <= Math.floor(Math.max(ax, bx) / CELL_M); x += 1) {
    for (let y = Math.floor(Math.min(ay, by) / CELL_M); y <= Math.floor(Math.max(ay, by) / CELL_M); y += 1) visit(`${x}/${y}`);
  }
}

class MinHeap<T> {
  private readonly items: { value: T; rank: number }[] = [];

  push(value: T, rank: number): void {
    const { items } = this;
    let i = items.length;
    items.push({ value, rank });
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (items[up]!.rank <= rank) break;
      items[i] = items[up]!;
      i = up;
    }
    items[i] = { value, rank };
  }

  pop(): T | undefined {
    const { items } = this;
    const top = items[0];
    const last = items.pop();
    if (!top || !last) return undefined;
    if (items.length === 0) return top.value;
    let i = 0;
    for (;;) {
      let child = 2 * i + 1;
      if (child >= items.length) break;
      if (child + 1 < items.length && items[child + 1]!.rank < items[child]!.rank) child += 1;
      if (items[child]!.rank >= last.rank) break;
      items[i] = items[child]!;
      i = child;
    }
    items[i] = last;
    return top.value;
  }
}
