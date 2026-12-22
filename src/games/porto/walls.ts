/** Building walls as obstacles: what vehicles and people slide along and what blocks the camera's view. */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, offsetMeters } from './geoPhysics';
import type { LngLat } from './types';

/** Anything with an outline that stops a body: a house, a parked car, a river. */
export interface Solid {
  /** Outer ring counter-clockwise, holes clockwise: the solid is on the left of its edges. */
  rings: readonly (readonly LngLat[])[];
  heightM: number;
  minHeightM: number;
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

export interface SlideResult {
  at: LngLat;
  /** Share of the movement that survived, 0..1. 1 = nothing in the way. */
  kept: number;
}

export class WallMap {
  private readonly cells = new Map<string, Wall[]>();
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

  remove(owner: string): void {
    for (const key of this.owners.get(owner) ?? []) {
      const rest = (this.cells.get(key) ?? []).filter((wall) => wall.owner !== owner);
      if (rest.length > 0) this.cells.set(key, rest);
      else this.cells.delete(key);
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

  /** Move a body `radiusM` wide from one point towards another, sliding along whatever is in the way. */
  slide(from: LngLat, to: LngLat, aboveGroundM: number, radiusM = RADIUS_M): SlideResult {
    const moved = this.slideCentre(from, to, aboveGroundM, radiusM);
    // Handlebars fit anywhere; a car's flanks must be kept off the walls beside it.
    return radiusM > RADIUS_M ? { ...moved, at: this.easeOff(moved.at, aboveGroundM, radiusM) } : moved;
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
    const along = mx * wall.dx + my * wall.dy;
    // Ease a finger's width off the wall while sliding, so corners do not snag.
    const sx = wall.dx * along + wall.dy * 0.015;
    const sy = wall.dy * along - wall.dx * 0.015;
    const slideReach = 1 + Math.min(radiusM, RADIUS_M) / Math.max(Math.hypot(sx, sy), 1e-6);
    if (this.hit(fx, fy, fx + sx * slideReach, fy + sy * slideReach, aboveGroundM)) return { at: from, kept: 0 };
    return { at: offsetMeters(from, sx, sy), kept: Math.abs(along) / distance };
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
