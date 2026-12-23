/** Building walls, tree trunks and posts as obstacles: what vehicles and people run into, slide along and go round, and what blocks the camera's view. */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, clamp, offsetMeters, type SlideResult } from './geoPhysics';
import type { LngLat } from './types';

/** Anything with an outline that stops a body: a house, a parked car, a river. */
export interface Solid {
  /** Outer ring counter-clockwise, holes clockwise: the solid is on the left of its edges. */
  rings: readonly (readonly LngLat[])[];
  heightM: number;
  minHeightM: number;
}

/** Upright things with a round foot. */
export type PoleKind = 'tree' | 'lamp' | 'signal' | 'post' | 'pier';

export interface Pole {
  at: LngLat;
  radiusM: number;
  /** Anything higher than this passes over it. */
  heightM: number;
  kind: PoleKind;
}

interface PlacedPole extends Omit<Pole, 'at'> {
  x: number;
  y: number;
  owner: string;
}

interface Wall {
  ax: number;
  ay: number;
  /** Unit direction; the building is on the left. */
  dx: number;
  dy: number;
  length: number;
  heightM: number;
  owner: string;
}

const ORIGIN: LngLat = [-8.61, 41.15];
const CELL_M = 32;
/** Arcades at least this high can be ridden through. */
const HEADROOM_M = 2.4;
/** Half a handlebar: how close a scooter gets to a wall. */
const RADIUS_M = 0.7;

/** Most a body is nudged sideways per step, so it glides off a wall instead of jumping. */
const EASE_OFF_M = 0.06;
/** No pole is stouter than this, so looking this much further finds them all. */
const STOUTEST_M = 2.6;
/** A long move is taken in steps, so what is met after the first obstacle counts too. */
const MAX_PIECES = 24;

export class WallMap {
  private readonly cells = new Map<string, Wall[]>();
  private readonly poles = new Map<string, PlacedPole[]>();
  /** The cells each owner has walls in. */
  private readonly owners = new Map<string, Set<string>>();

  /** @param owner whatever brought these walls, so `remove` can take them away again */
  add(solids: readonly Solid[], owner = ''): void {
    const touched = this.owners.get(owner) ?? new Set<string>();
    this.owners.set(owner, touched);
    for (const { rings, heightM, minHeightM } of solids) {
      if (minHeightM >= HEADROOM_M) continue;
      for (const ring of rings) {
        const points = ring.map(toMeters);
        for (let i = 0; i < points.length; i += 1) {
          const [ax, ay] = points[i]!;
          const [bx, by] = points[(i + 1) % points.length]!;
          const length = Math.hypot(bx - ax, by - ay);
          if (length < 0.05) continue;
          const wall: Wall = { ax, ay, dx: (bx - ax) / length, dy: (by - ay) / length, length, heightM, owner };
          forCells(ax, ay, bx, by, (key) => {
            touched.add(key);
            const cell = this.cells.get(key);
            if (cell) cell.push(wall);
            else this.cells.set(key, [wall]);
          });
        }
      }
    }
  }

  /** Trees, lamp posts and the like. They stop a body all round, and the view past them stays open. */
  addPoles(poles: Iterable<Pole>, owner = ''): void {
    const touched = this.owners.get(owner) ?? new Set<string>();
    this.owners.set(owner, touched);
    for (const { at, ...pole } of poles) {
      const [x, y] = toMeters(at);
      const key = `${Math.floor(x / CELL_M)}/${Math.floor(y / CELL_M)}`;
      touched.add(key);
      const cell = this.poles.get(key);
      const placed = { ...pole, x, y, owner };
      if (cell) cell.push(placed);
      else this.poles.set(key, [placed]);
    }
  }

  remove(owner: string): void {
    for (const key of this.owners.get(owner) ?? []) {
      for (const cells of [this.cells, this.poles] as Map<string, { owner: string }[]>[]) {
        const rest = (cells.get(key) ?? []).filter((one) => one.owner !== owner);
        if (rest.length > 0) cells.set(key, rest);
        else cells.delete(key);
      }
    }
    this.owners.delete(owner);
  }

  /**
   * First wall entered between two points, as a fraction of the way. Walls are one-way:
   * leaving a building is always possible, so nobody can be trapped inside one.
   */
  private hit(fx: number, fy: number, tx: number, ty: number, aboveGroundM: number): { t: number; wall: Wall } | null {
    const mx = tx - fx;
    const my = ty - fy;
    let best: { t: number; wall: Wall } | null = null;
    forCells(fx, fy, tx, ty, (key) => {
      for (const wall of this.cells.get(key) ?? []) {
        if (wall.heightM <= aboveGroundM) continue;
        const entering = wall.dx * my - wall.dy * mx;
        if (entering <= 1e-9) continue;
        const rx = wall.ax - fx;
        const ry = wall.ay - fy;
        const t = (wall.dx * ry - wall.dy * rx) / entering;
        const along = (mx * ry - my * rx) / entering;
        if (t < 0 || t > 1 || along < 0 || along > wall.length) continue;
        if (!best || t < best.t) best = { t, wall };
      }
    });
    return best;
  }

  /**
   * First pole a round body touches on its way, as a fraction of the way. One it already overlaps
   * only stops it from going further in, so nobody is ever stuck to a tree.
   */
  private bump(fx: number, fy: number, mx: number, my: number, radiusM: number, aboveGroundM: number): { t: number; nx: number; ny: number; pole: PlacedPole } | null {
    const reach = radiusM + STOUTEST_M;
    const lengthSq = mx * mx + my * my;
    let best: { t: number; nx: number; ny: number; pole: PlacedPole } | null = null;
    forCells(Math.min(fx, fx + mx) - reach, Math.min(fy, fy + my) - reach, Math.max(fx, fx + mx) + reach, Math.max(fy, fy + my) + reach, (key) => {
      for (const pole of this.poles.get(key) ?? []) {
        if (pole.heightM <= aboveGroundM) continue;
        const rx = fx - pole.x;
        const ry = fy - pole.y;
        const closing = -(rx * mx + ry * my);
        if (closing <= 1e-9) continue;
        const apart = rx * rx + ry * ry - (radiusM + pole.radiusM) ** 2;
        let t = 0;
        if (apart > 0) {
          const root = closing * closing - lengthSq * apart;
          if (root < 0) continue;
          t = (closing - Math.sqrt(root)) / lengthSq;
        }
        if (t > 1 || (best && t >= best.t)) continue;
        const [nx, ny] = [rx + mx * t, ry + my * t];
        const length = Math.hypot(nx, ny) || 1;
        best = { t, nx: nx / length, ny: ny / length, pole };
      }
    });
    return best;
  }

  /** Move a body `radiusM` wide from one point towards another, sliding along whatever is in the way. */
  slide(from: LngLat, to: LngLat, aboveGroundM: number, radiusM = RADIUS_M): SlideResult {
    const east = (to[0] - from[0]) * METERS_PER_DEG_LNG;
    const north = (to[1] - from[1]) * METERS_PER_DEG_LAT;
    const pieces = Math.min(MAX_PIECES, Math.max(1, Math.ceil(Math.hypot(east, north) / (radiusM * 0.5))));
    let result: SlideResult = { at: from, kept: 1 };
    for (let k = 0; k < pieces; k += 1) {
      const goal = pieces === 1 ? to : offsetMeters(result.at, east / pieces, north / pieces);
      const step = this.slidePast(result.at, goal, aboveGroundM, radiusM);
      result = step.kept < result.kept ? step : { ...result, at: step.at };
      if (result.kept === 0) break;
    }
    return result;
  }

  private slidePast(from: LngLat, to: LngLat, aboveGroundM: number, radiusM: number): SlideResult {
    const past = this.roundPoles(from, this.slideCentre(from, to, aboveGroundM, radiusM), aboveGroundM, radiusM);
    // Handlebars fit anywhere; a car's flanks must be kept off the walls beside it.
    return radiusM > RADIUS_M ? { ...past, at: this.easeOff(past.at, aboveGroundM, radiusM) } : past;
  }

  /** What is left of a move once the poles in its way have had their say: up to the first one, then round it. */
  private roundPoles(from: LngLat, move: SlideResult, aboveGroundM: number, radiusM: number): SlideResult {
    const [fx, fy] = toMeters(from);
    const [tx, ty] = toMeters(move.at);
    const [mx, my] = [tx - fx, ty - fy];
    const distance = Math.hypot(mx, my);
    if (distance < 1e-6) return move;
    const met = this.bump(fx, fy, mx, my, radiusM, aboveGroundM);
    if (!met) return move;
    const { t, nx, ny, pole } = met;
    const hit = { kind: pole.kind, normal: [nx, ny] as const };
    const [cx, cy] = [mx * t, my * t];
    const round = (mx * -ny + my * nx) * (1 - t);
    // A hair's breadth outwards, so the next step does not start by touching.
    const [sx, sy] = [-ny * round + nx * 0.004, nx * round + ny * 0.004];
    const kept = Math.min(move.kept, Math.abs(mx * -ny + my * nx) / distance);
    const stuck = this.hit(fx + cx, fy + cy, fx + cx + sx, fy + cy + sy, aboveGroundM) ?? this.bump(fx + cx, fy + cy, sx, sy, radiusM, aboveGroundM);
    return stuck ? { at: offsetMeters(from, cx, cy), kept: 0, hit } : { at: offsetMeters(from, cx + sx, cy + sy), kept, hit };
  }

  /** Nudge a point away from walls closer than `radiusM`, a few centimetres per call. */
  private easeOff(at: LngLat, aboveGroundM: number, radiusM: number): LngLat {
    const [x, y] = toMeters(at);
    let east = 0;
    let north = 0;
    const seen = new Set<Wall>();
    forCells(x - radiusM, y - radiusM, x + radiusM, y + radiusM, (key) => {
      for (const wall of this.cells.get(key) ?? []) {
        if (seen.has(wall) || wall.heightM <= aboveGroundM) continue;
        seen.add(wall);
        const rx = x - wall.ax;
        const ry = y - wall.ay;
        const along = rx * wall.dx + ry * wall.dy;
        // The building is on the left, so open air is a positive distance to the right.
        const out = rx * wall.dy - ry * wall.dx;
        if (along < 0 || along > wall.length || out < 0 || out >= radiusM) continue;
        east += wall.dy * (radiusM - out);
        north -= wall.dx * (radiusM - out);
      }
    });
    const wanted = Math.hypot(east, north);
    if (wanted < 1e-3) return at;
    const share = Math.min(wanted, EASE_OFF_M) / wanted;
    const mx = east * share;
    const my = north * share;
    return this.hit(x, y, x + mx, y + my, aboveGroundM) ? at : offsetMeters(at, mx, my);
  }

  private slideCentre(from: LngLat, to: LngLat, aboveGroundM: number, radiusM: number): SlideResult {
    const [fx, fy] = toMeters(from);
    const [tx, ty] = toMeters(to);
    const mx = tx - fx;
    const my = ty - fy;
    const distance = Math.hypot(mx, my);
    if (distance < 1e-6) return { at: to, kept: 1 };
    const reach = 1 + radiusM / distance;
    const blocked = this.hit(fx, fy, fx + mx * reach, fy + my * reach, aboveGroundM);
    if (!blocked) return { at: to, kept: 1 };

    const { wall } = blocked;
    const hit = { kind: 'wall', normal: [wall.dy, -wall.dx] } as const;
    const along = mx * wall.dx + my * wall.dy;
    // Ease a finger's width off the wall while sliding, so corners do not snag.
    const sx = wall.dx * along + wall.dy * 0.015;
    const sy = wall.dy * along - wall.dx * 0.015;
    const slideReach = 1 + Math.min(radiusM, RADIUS_M) / Math.max(Math.hypot(sx, sy), 1e-6);
    if (this.hit(fx, fy, fx + sx * slideReach, fy + sy * slideReach, aboveGroundM)) return { at: from, kept: 0, hit };
    return { at: offsetMeters(from, sx, sy), kept: Math.abs(along) / distance, hit };
  }

  /**
   * Metres from one point towards another before the line runs into a tree's crown, or ends beside a trunk, a lamp post
   * or a bridge pier. Thin things half way along are looked past; leaves are not, and nothing ends up inside either.
   */
  clearOfPoles(from: LngLat, to: LngLat, fromHeightM: number, toHeightM: number): number {
    const [fx, fy] = toMeters(from);
    const [tx, ty] = toMeters(to);
    const total = Math.hypot(tx - fx, ty - fy);
    if (total < 1e-6) return total;
    const ux = (tx - fx) / total;
    const uy = (ty - fy) / total;
    let clear = total;
    const seen = new Set<PlacedPole>();
    const reach = STOUTEST_M * 2;
    forCells(Math.min(fx, tx) - reach, Math.min(fy, ty) - reach, Math.max(fx, tx) + reach, Math.max(fy, ty) + reach, (key) => {
      for (const pole of this.poles.get(key) ?? []) {
        if (seen.has(pole)) continue;
        seen.add(pole);
        const along = (pole.x - fx) * ux + (pole.y - fy) * uy;
        const aside = Math.abs((pole.x - fx) * uy - (pole.y - fy) * ux);
        const heightAt = (metres: number): number => fromHeightM + ((toHeightM - fromHeightM) * clamp(metres, 0, total)) / total;
        // The stem: only where the line ends, for that is where the eye would be.
        const stem = pole.radiusM + POLE_MARGIN_M;
        if (aside < stem && along > total - stem - 0.6 && along < total + stem && heightAt(along) < pole.heightM + POLE_MARGIN_M) {
          clear = Math.min(clear, along - Math.sqrt(stem * stem - aside * aside));
        }
        if (pole.kind !== 'tree') continue;
        const radius = pole.heightM * CROWN.radius + POLE_MARGIN_M;
        if (aside >= radius || along <= 0) continue;
        const half = Math.sqrt(radius * radius - aside * aside);
        const enter = along - half;
        if (enter >= clear || along + half <= 0) continue;
        const [low, high] = [pole.heightM * CROWN.bottom - POLE_MARGIN_M, pole.heightM * CROWN.top + POLE_MARGIN_M];
        const a = heightAt(Math.max(0, enter));
        const b = heightAt(Math.min(total, along + half));
        if (Math.max(a, b) < low || Math.min(a, b) > high) continue;
        clear = Math.min(clear, Math.max(0, enter));
      }
    });
    return Math.max(0, clear);
  }

  /** Metres of clear view from a point towards another, both at the given heights above the ground. */
  clearView(from: LngLat, to: LngLat, fromHeightM: number, toHeightM: number): number {
    let [fx, fy] = toMeters(from);
    const [tx, ty] = toMeters(to);
    const total = Math.hypot(tx - fx, ty - fy);
    let travelled = 0;
    // Low walls are looked over: step past each one until something tall enough appears.
    for (let guard = 0; guard < 12 && travelled < total; guard += 1) {
      const blocked = this.hit(fx, fy, tx, ty, 0);
      if (!blocked) return total;
      const step = Math.hypot(tx - fx, ty - fy) * blocked.t;
      const at = travelled + step;
      if (blocked.wall.heightM > fromHeightM + ((toHeightM - fromHeightM) * at) / total) return at;
      const ux = (tx - fx) / Math.hypot(tx - fx, ty - fy);
      const uy = (ty - fy) / Math.hypot(tx - fx, ty - fy);
      fx += ux * (step + 0.01);
      fy += uy * (step + 0.01);
      travelled = at + 0.01;
    }
    return total;
  }
}

/** How wide a tree's crown is, and where on the trunk it sits, as shares of the tree's height: the model in streetProps. */
const CROWN = { radius: 0.36, bottom: 0.38, top: 1.02 } as const;
/** A camera keeps this far from leaves and posts. */
const POLE_MARGIN_M = 0.45;

function toMeters([lng, lat]: LngLat): [number, number] {
  return [(lng - ORIGIN[0]) * METERS_PER_DEG_LNG, (lat - ORIGIN[1]) * METERS_PER_DEG_LAT];
}

function forCells(ax: number, ay: number, bx: number, by: number, visit: (key: string) => void): void {
  const x1 = Math.floor(Math.max(ax, bx) / CELL_M);
  const y1 = Math.floor(Math.max(ay, by) / CELL_M);
  for (let x = Math.floor(Math.min(ax, bx) / CELL_M); x <= x1; x += 1) {
    for (let y = Math.floor(Math.min(ay, by) / CELL_M); y <= y1; y += 1) visit(`${x}/${y}`);
  }
}
