/** People on the pavements: they stroll, step aside for a horn or a bumper, and run from trouble. Pure. */
import { bearingBetween, bearingDelta, damp, metersBetween, offsetMeters, travel, wrapBearing, type GeoScooterState } from './geoPhysics';
import { along, type RoadKind, type RoadNode, type RoadSegment } from './roads';
import type { LngLat } from './types';
import { metresTo, positionOf, type World } from './world';

const SPAWN_MIN_M = 26;
const SPAWN_MAX_M = 105;
const RECYCLE_M = 135;
/** Closer than this, nobody pops up in plain view. */
const OPEN_SPAWN_M = 80;
const RUN_MS = 4.6;
const FEAR_S = 6;
const DODGE_S = 1.6;
/** How far a horn makes people look up and step back. */
const HORN_M = 16;
const BODY_M = 0.35;

/** People keep off roads without a pavement. */
const WALKABLE: ReadonlySet<RoadKind> = new Set<RoadKind>(['primary', 'secondary', 'tertiary', 'minor']);

export interface Walker {
  readonly id: number;
  at: LngLat;
  headingDeg: number;
  speedMs: number;
  elevationM: number;
  /** Total distance walked, which drives the stride. */
  distanceM: number;
  /** 0..1: clothes, build and pace. */
  readonly seed: number;
  segment: RoadSegment;
  /** Walking from `a` to `b`. */
  forward: boolean;
  metres: number;
  /** Which pavement: +1 is right of the direction from `a` to `b`. */
  side: 1 | -1;
  /** Running from something, seconds left. */
  fearS: number;
  /** Standing back from the kerb, seconds left. */
  dodgeS: number;
  awayDeg: number;
}

export interface CrowdContext {
  world: World;
  /** The player. */
  focus: Readonly<GeoScooterState>;
  driving: boolean;
  viewBearing: number;
}

export class Pedestrians {
  readonly walkers: Walker[] = [];
  private ids = 0;
  private warmupS = 1.5;

  constructor(private readonly size: number) {}

  /** Start over around a new place. */
  reset(): void {
    this.walkers.length = 0;
    this.warmupS = 1.5;
  }

  /** The player leans on the horn: everyone near steps back. */
  honk(at: LngLat): void {
    for (const walker of this.walkers) if (metersBetween(walker.at, at) < HORN_M) this.stepBack(walker, at);
  }

  /** Shots, crashes, sirens: everyone within earshot runs. */
  scatter(at: LngLat, radiusM: number): void {
    for (const walker of this.walkers) {
      if (metersBetween(walker.at, at) > radiusM) continue;
      walker.fearS = FEAR_S * (0.7 + walker.seed * 0.6);
      walker.awayDeg = bearingBetween(at, walker.at) + (walker.seed - 0.5) * 50;
    }
  }

  step(dt: number, ctx: CrowdContext): void {
    this.recycle(dt, ctx);
    const here = positionOf(ctx.focus);
    for (const walker of this.walkers) {
      walker.fearS = Math.max(0, walker.fearS - dt);
      walker.dodgeS = Math.max(0, walker.dodgeS - dt);
      const near = metersBetween(walker.at, here);
      // A bumper coming straight at them needs no horn.
      if (ctx.driving && near < 4 + Math.abs(ctx.focus.speedMs) * 0.7 && Math.abs(ctx.focus.speedMs) > 2 && walker.dodgeS < 0.4) {
        if (Math.abs(bearingDelta(ctx.focus.bearingDeg, bearingBetween(here, walker.at))) < 28) this.stepBack(walker, here);
      }
      if (near < (ctx.driving ? 1.5 : 0.9)) walker.at = travel(walker.at, bearingBetween(here, walker.at), Math.min(4 * dt, 1.5 - Math.min(near, 1.4)));
      if (walker.fearS > 0) this.run(walker, dt, ctx.world);
      else this.stroll(walker, dt, ctx.world);
      const ground = ctx.world.ground(walker.at[0], walker.at[1], walker.elevationM);
      if (ground !== null) walker.elevationM = damp(walker.elevationM, ground, 12, dt);
    }
  }

  private stepBack(walker: Walker, from: LngLat): void {
    walker.dodgeS = DODGE_S;
    walker.awayDeg = bearingBetween(from, walker.at);
  }

  private run(walker: Walker, dt: number, world: World): void {
    walker.speedMs = damp(walker.speedMs, RUN_MS * (0.85 + walker.seed * 0.35), 5, dt);
    walker.headingDeg = turnTowards(walker.headingDeg, walker.awayDeg, 7, dt);
    const to = travel(walker.at, walker.headingDeg, walker.speedMs * dt);
    const { at, kept } = world.obstacles(walker.at, to, walker.elevationM, BODY_M);
    if (kept < 0.4) walker.awayDeg = wrapBearing(walker.awayDeg + (walker.seed > 0.5 ? 70 : -70));
    walker.distanceM += metersBetween(walker.at, at);
    walker.at = at;
    if (walker.fearS > 0) return;
    this.rejoin(walker, world);
  }

  /** Back onto the nearest pavement once the danger has passed. */
  private rejoin(walker: Walker, world: World): void {
    const spot = world.roads.nearest(walker.at, 40);
    if (!spot || !WALKABLE.has(spot.segment.kind)) return;
    walker.segment = spot.segment;
    walker.metres = spot.t * spot.segment.lengthM;
    walker.side = sideOf(spot.segment, spot.at, walker.at);
    walker.forward = Math.abs(bearingDelta(walker.headingDeg, spot.segment.bearingDeg)) < 90;
  }

  private stroll(walker: Walker, dt: number, world: World): void {
    const { segment, forward } = walker;
    const pace = walker.dodgeS > 0 ? 0.35 : 1 + walker.seed * 0.55;
    walker.metres += (forward ? 1 : -1) * pace * dt;
    if (walker.metres < 0 || walker.metres > segment.lengthM) this.turnCorner(walker, world);

    const back = walker.dodgeS > 0 ? 0.9 : 0;
    const rail = along(walker.segment, Math.min(1, Math.max(0, walker.metres / walker.segment.lengthM)));
    const aside = walker.side * (walker.segment.widthM / 2 + 0.75 + walker.seed * 0.5 + back);
    const place = travel(rail, walker.segment.bearingDeg + 90, aside);
    // Where the houses leave no pavement, walk as close to them as they allow.
    const goal = world.obstacles(rail, place, walker.elevationM, BODY_M).at;
    const gap = metersBetween(walker.at, goal);
    const reach = Math.min(gap, (pace + Math.min(gap, 2.5) * 0.9 + (walker.dodgeS > 0 ? 1.8 : 0)) * dt);
    if (gap > 1e-3) {
      const [east, north] = metresTo(walker.at, goal);
      walker.at = offsetMeters(walker.at, (east / gap) * reach, (north / gap) * reach);
    }
    walker.distanceM += reach;
    walker.speedMs = damp(walker.speedMs, reach / Math.max(dt, 1e-3), 8, dt);
    const facing = walker.dodgeS > 0 ? walker.awayDeg + 180 : gap > 0.4 ? bearingBetween(walker.at, goal) : segment.bearingDeg + (forward ? 0 : 180);
    walker.headingDeg = turnTowards(walker.headingDeg, facing, 6, dt);
  }

  private turnCorner(walker: Walker, world: World): void {
    const { segment, metres } = walker;
    const node: RoadNode = metres > 0 ? segment.b : segment.a;
    const options = node.segments.filter((s) => s !== segment && WALKABLE.has(s.kind) && !s.bridge);
    const next = options[Math.floor(world.random() * options.length)];
    if (!next) {
      walker.forward = !walker.forward;
      walker.metres = Math.min(segment.lengthM, Math.max(0, metres));
      return;
    }
    walker.segment = next;
    walker.forward = next.a === node;
    walker.metres = walker.forward ? 0 : next.lengthM;
    walker.side = sideOf(next, along(next, 0.5), walker.at);
  }

  private recycle(dt: number, { world, focus, viewBearing }: CrowdContext): void {
    const here = positionOf(focus);
    for (let i = this.walkers.length - 1; i >= 0; i -= 1) if (metersBetween(this.walkers[i]!.at, here) > RECYCLE_M) this.walkers.splice(i, 1);
    if (world.roads.isEmpty) return;
    this.warmupS = Math.max(0, this.warmupS - dt);
    for (let k = 0; k < (this.warmupS > 0 ? 6 : 1) && this.walkers.length < this.size; k += 1) {
      const spot = world.roads.randomSpot(here, this.warmupS > 0 ? 5 : SPAWN_MIN_M, SPAWN_MAX_M, () => world.random(), ({ segment, at, distanceM }) => {
        if (!WALKABLE.has(segment.kind) || segment.bridge) return false;
        if (this.warmupS > 0 || distanceM > OPEN_SPAWN_M) return true;
        return Math.abs(bearingDelta(viewBearing, bearingBetween(here, at))) > 65;
      });
      if (!spot) return;
      const { segment, t, at } = spot;
      const side = world.random() < 0.5 ? 1 : -1;
      const forward = world.random() < 0.5;
      const place = world.obstacles(at, travel(at, segment.bearingDeg + 90, side * (segment.widthM / 2 + 1)), focus.elevationM, BODY_M).at;
      this.walkers.push({
        id: (this.ids += 1),
        at: place,
        headingDeg: segment.bearingDeg + (forward ? 0 : 180),
        speedMs: 1,
        elevationM: world.ground(place[0], place[1], focus.elevationM) ?? focus.elevationM,
        distanceM: world.random() * 10,
        seed: world.random(),
        segment,
        forward,
        metres: t * segment.lengthM,
        side,
        fearS: 0,
        dodgeS: 0,
        awayDeg: 0,
      });
    }
  }
}

function turnTowards(fromDeg: number, toDeg: number, rate: number, dt: number): number {
  return wrapBearing(fromDeg + bearingDelta(fromDeg, toDeg) * (1 - Math.exp(-rate * dt)));
}

function sideOf({ bearingDeg }: RoadSegment, rail: LngLat, at: LngLat): 1 | -1 {
  return bearingDelta(bearingDeg, bearingBetween(rail, at)) >= 0 ? 1 : -1;
}
