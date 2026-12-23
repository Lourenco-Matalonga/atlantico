/**
 * People on the pavements. They keep to the footway: round its corners, past its lamp posts and trees, and over the
 * road only at a zebra once nothing is coming. They step aside for a horn or a bumper, run from trouble, and go down
 * when a car does hit them. Pure.
 */
import { FALL, strideOver } from './gait';
import { bearingBetween, bearingDelta, clamp, damp, metersBetween, offsetMeters, travel, wrapBearing, type GeoScooterState } from './geoPhysics';
import { ROAD_SPECS } from './osmTiles';
import { along, type RoadKind, type RoadNetwork, type RoadNode, type RoadSegment } from './roads';
import type { Crossing } from './streetFurniture';
import type { LngLat, VehicleId } from './types';
import { distanceToVehicle, getVehicle } from './vehicles';
import { metresTo, positionOf, type World } from './world';

const DEG = Math.PI / 180;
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
/** Half a pair of shoulders. */
const BODY_M = 0.32;
/** Nobody comes closer to a carriageway than this, except on a crossing. */
export const KERB_M = 0.45;
/** Where people walk, from the kerb: clear of the lamp posts, or behind the trees where the pavement has room for any. */
const PAST_LAMPS_M = 1.04;
const PAST_TREES_M = 1.97;
/** The way ahead is felt out in strides this long, this many at a time; one that gains less than this share of itself leads nowhere. */
const FEEL_M = 1.5;
const FEEL_STRIDES = 14;
const FEEL_GAIN = 0.3;
/** People look at least this far along their way, so they round its corners instead of turning on the spot. */
const LOOK_AHEAD_M = 1;
/** Kept from going on for this long, somebody stops, stands for a while, and thinks of another way. */
const HELD_UP_S = 0.4;
const REST_S = 1.1;
/** Nobody is worth watching who has nowhere to go: a pavement shorter than this is not walked on. */
const SHORTEST_WALK_M = 7;
/** Nobody steps out while something is coming from closer than this, or this many seconds away. */
const YIELD_M = 14;
const YIELD_S = 1.8;
const PATIENCE_S = 14;
const PERSONAL_M = 0.75;
/** Half of somebody lying down. */
const LYING_M = 0.6;

/** People keep off roads without a pavement. */
const WALKABLE: ReadonlySet<RoadKind> = new Set<RoadKind>(['primary', 'secondary', 'tertiary', 'minor']);

/** Over the road at a zebra: from one kerb to the other. */
interface Traverse {
  crossing: Crossing;
  near: LngLat;
  far: LngLat;
  /** Out on the stripes; until then, waiting at the kerb or on the way to it. */
  over: boolean;
  waitedS: number;
}

export interface Walker {
  readonly id: number;
  at: LngLat;
  headingDeg: number;
  speedMs: number;
  elevationM: number;
  /** Strides taken, which is what moves the legs. */
  stride: number;
  /** 0..1: clothes, build and pace. */
  readonly seed: number;
  /** On a street's pavement, or on a street that is all pavement. */
  footway: 'pavement' | 'pedestrian';
  segment: RoadSegment;
  /** Walking from `a` to `b`. */
  forward: boolean;
  /** Which side of the street, seen the way they walk: +1 is the right. */
  hand: 1 | -1;
  /** The stretch being walked, corner to corner, and the street after it. Null turns them round at the end. */
  leg: { from: LngLat; to: LngLat; next: { segment: RoadSegment; forward: boolean } | null };
  traverse: Traverse | null;
  /** The last crossing they made their mind up about. */
  considered: Crossing | null;
  /** Running from something, seconds left. */
  fearS: number;
  /** Standing back from the kerb, seconds left. */
  dodgeS: number;
  awayDeg: number;
  /** The next strides along the leg, felt out beforehand, round posts and corners; and whether it goes on after them. */
  path: LngLat[];
  open: boolean;
  /** How long they have been kept from going on, and how long they will stand still for now. */
  stuckS: number;
  restS: number;
  turns: number;
  /** Knocked over: how long ago, sliding how fast, and whether onto their face or their back. */
  fall: { ageS: number; east: number; north: number; forwards: boolean } | null;
}

export interface CrowdContext {
  world: World;
  /** The player. */
  focus: Readonly<GeoScooterState>;
  driving: boolean;
  viewBearing: number;
  /** What the player drives, and everything else on the road, for people about to cross it. */
  car?: VehicleId | null;
  vehicles?: readonly Readonly<GeoScooterState>[];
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
    for (const walker of this.walkers) if (metersBetween(walker.at, at) < HORN_M) stepBack(walker, at);
  }

  /** Shots, crashes, sirens: everyone within earshot runs. */
  scatter(at: LngLat, radiusM: number): void {
    for (const walker of this.walkers) {
      if (metersBetween(walker.at, at) > radiusM) continue;
      walker.fearS = FEAR_S * (0.7 + walker.seed * 0.6);
      walker.awayDeg = bearingBetween(at, walker.at) + (walker.seed - 0.5) * 50;
    }
  }

  /** Metres to the nearest person out in the road ahead of a driver, or null. */
  ahead(at: LngLat, headingDeg: number, lookM: number): number | null {
    let nearest: number | null = null;
    for (const { at: place, traverse, fall } of this.walkers) {
      if (!traverse?.over && !fall) continue;
      const distance = metersBetween(at, place);
      if (distance > lookM + 2) continue;
      const aside = bearingDelta(headingDeg, bearingBetween(at, place)) * DEG;
      const metres = Math.cos(aside) * distance;
      if (metres <= 0 || metres > lookM || Math.abs(Math.sin(aside) * distance) > 2.6) continue;
      if (nearest === null || metres < nearest) nearest = metres;
    }
    return nearest;
  }

  /** A vehicle moves through here: whoever it touches is thrown clear. Returns them. */
  strike(kind: VehicleId, pose: Readonly<GeoScooterState>): { at: LngLat; elevationM: number }[] {
    const struck: { at: LngLat; elevationM: number }[] = [];
    for (const walker of this.walkers) {
      if (walker.fall || Math.abs(walker.elevationM - pose.elevationM) > 2 || distanceToVehicle(walker.at, kind, pose) > BODY_M) continue;
      const travelDeg = pose.speedMs >= 0 ? pose.bearingDeg : pose.bearingDeg + 180;
      const aside = bearingDelta(travelDeg, bearingBetween(positionOf(pose), walker.at)) || walker.seed - 0.5;
      // Off to whichever side they were on, never straight ahead of the car.
      const direction = travelDeg + Math.sign(aside) * clamp(Math.abs(aside), 24, 60);
      const thrown = Math.min(11, 1.2 + Math.abs(pose.speedMs) * 0.8);
      // They fall the way they are thrown: on their face if it came from behind.
      const forwards = Math.abs(bearingDelta(walker.headingDeg, direction)) < 90;
      walker.headingDeg = wrapBearing(forwards ? direction : direction + 180);
      walker.fall = { ageS: 0, east: Math.sin(direction * DEG) * thrown, north: Math.cos(direction * DEG) * thrown, forwards };
      walker.traverse = null;
      walker.speedMs = 0;
      struck.push({ at: walker.at, elevationM: walker.elevationM });
    }
    return struck;
  }

  step(dt: number, ctx: CrowdContext): void {
    this.recycle(dt, ctx);
    const here = positionOf(ctx.focus);
    const speed = Math.abs(ctx.focus.speedMs);
    for (const walker of this.walkers) {
      const { world } = ctx;
      walker.fearS = Math.max(0, walker.fearS - dt);
      walker.dodgeS = Math.max(0, walker.dodgeS - dt);
      if (walker.fall) {
        this.tumble(walker, walker.fall, dt, world);
        rolledAside(walker, dt, ctx);
      } else {
        const near = metersBetween(walker.at, here);
        // A bumper coming straight at them needs no horn.
        if (ctx.driving && near < 4 + speed * 0.7 && speed > 2 && walker.dodgeS < 0.4) {
          if (Math.abs(bearingDelta(ctx.focus.bearingDeg, bearingBetween(here, walker.at))) < 28) stepBack(walker, here);
        }
        if (walker.traverse?.over) this.cross(walker, walker.traverse, dt, ctx);
        else if (walker.fearS > 0) this.run(walker, dt, ctx);
        else this.stroll(walker, dt, ctx);
      }
      const ground = world.ground(walker.at[0], walker.at[1], walker.elevationM);
      if (ground !== null) walker.elevationM = Math.max(ground, damp(walker.elevationM, ground, 12, dt));
    }
  }

  // ------------------------------------------------------------------------- walking

  private stroll(walker: Walker, dt: number, ctx: CrowdContext): void {
    const { world } = ctx;
    if (walker.dodgeS > 0) {
      // A couple of quick steps towards the houses, then a look at whatever it is.
      const inwards = this.inwards(walker, world) ?? walker.awayDeg;
      if (walker.dodgeS > DODGE_S * 0.45 && this.pace(walker, inwards, 2.1, dt, world)) return;
      this.stand(walker, dt, walker.awayDeg + 180);
      return;
    }
    walker.restS = Math.max(0, walker.restS - dt);
    if (walker.traverse) {
      this.approach(walker, walker.traverse, dt, ctx);
      return;
    }
    if (walker.restS > 0) {
      this.stand(walker, dt, walker.path[0] ? bearingBetween(walker.at, walker.path[0]) : null, ctx);
      return;
    }
    this.considerCrossing(walker, world);

    while (walker.path.length > 1 && metersBetween(walker.at, walker.path[0]!) < LOOK_AHEAD_M) walker.path.shift();
    const goal = walker.path[0];
    if (!goal || (walker.path.length === 1 && metersBetween(walker.at, goal) < 0.3)) {
      if (goal && walker.open && metersBetween(walker.at, walker.leg.to) > 0.6) this.feelOut(walker, world);
      else this.turnCorner(walker, world);
      return;
    }
    this.walkTo(walker, goal, 1.02 + walker.seed * 0.5, dt, ctx);
  }

  /** Towards a point at a pace, giving others their room. Whoever is held up stands a moment and then finds another way. */
  private walkTo(walker: Walker, goal: LngLat, briskMs: number, dt: number, ctx: CrowdContext): void {
    const { world } = ctx;
    const pace = this.paceBehind(walker, briskMs);
    // Giving way is a matter of steering: a little to the side, on the way there.
    const [toE, toN] = unit(bearingBetween(walker.at, goal));
    const [asideE, asideN] = this.giveRoom(walker, ctx);
    const [east, north] = [toE * pace + asideE, toN * pace + asideN];
    const speed = Math.hypot(east, north);
    const wanted = speed < 0.12 ? walker.headingDeg : (Math.atan2(east, north) / DEG);
    if (speed >= 0.12 && this.pace(walker, wanted, Math.min(speed, pace + 0.35), dt, world)) {
      walker.stuckS = Math.max(0, walker.stuckS - dt * 2);
      return;
    }
    if (speed < 0.12) this.stand(walker, dt, null);
    walker.stuckS += dt;
    if (walker.stuckS < HELD_UP_S) return;
    walker.stuckS = 0;
    walker.restS = REST_S * (0.6 + walker.seed);
    this.feelOut(walker, world);
    if (walker.path.length < 2) this.turnRound(walker, world);
  }

  /**
   * One stride the way they face, once they face more or less where they mean to go. The legs move by what the stride gains, so
   * nobody marches on the spot or slides sideways; when a wall or a kerb takes most of it, it is not taken at all.
   */
  private pace(walker: Walker, wantedDeg: number, paceMs: number, dt: number, world: World): boolean {
    walker.headingDeg = turnTowards(walker.headingDeg, wantedDeg, 7, dt);
    const facing = Math.cos(bearingDelta(walker.headingDeg, wantedDeg) * DEG);
    // Turning on the spot comes before setting off.
    const strideM = facing < 0.35 ? 0 : paceMs * facing * dt;
    const [e, n] = unit(walker.headingDeg);
    let gained = 0;
    if (strideM > 0) {
      const at = this.reach(walker.at, travel(walker.at, walker.headingDeg, strideM), walker.elevationM, world);
      const [east, north] = metresTo(walker.at, at);
      gained = east * e + north * n;
      const aside = Math.abs(east * n - north * e);
      if (gained > strideM * FEEL_GAIN && gained > aside) walker.at = at;
      else gained = 0;
    }
    this.legs(walker, gained, dt);
    return strideM === 0 || gained > 0;
  }

  private legs(walker: Walker, gainedM: number, dt: number): void {
    walker.speedMs = damp(walker.speedMs, gainedM / Math.max(dt, 1e-3), gainedM > 0 ? 9 : 14, dt);
    walker.stride += strideOver(gainedM, walker.speedMs);
  }

  /** On both feet, looking somewhere; out of the way of whoever walks into them. */
  private stand(walker: Walker, dt: number, lookDeg: number | null, ctx?: CrowdContext): void {
    if (ctx) {
      const [east, north] = this.giveRoom(walker, ctx);
      const press = Math.hypot(east, north);
      if (press > 0.6 && this.pace(walker, Math.atan2(east, north) / DEG, press, dt, ctx.world)) return;
    }
    if (lookDeg !== null) walker.headingDeg = turnTowards(walker.headingDeg, lookDeg, 5, dt);
    this.legs(walker, 0, dt);
  }

  /** Feel out the next strides along the leg: past posts, round corners, and no further than one gets. */
  private feelOut(walker: Walker, world: World): void {
    const { to } = walker.leg;
    const path: LngLat[] = [];
    let { at, elevationM } = walker;
    walker.open = true;
    for (let k = 0; k < FEEL_STRIDES; k += 1) {
      const left = metersBetween(at, to);
      if (left < 0.3) break;
      const strideM = Math.min(FEEL_M, left);
      const ahead = bearingBetween(at, to);
      let best = at;
      let gained = strideM * FEEL_GAIN;
      // Straight on; failing that, a step to either side of what is there.
      for (const turn of [0, 48, -48, 80, -80]) {
        const tried = this.reach(at, travel(at, ahead + turn, strideM), elevationM, world);
        const gain = turn === 0 ? left - metersBetween(tried, to) : Math.min(metersBetween(at, tried), left - metersBetween(this.reach(tried, travel(tried, bearingBetween(tried, to), strideM), elevationM, world), to));
        if (gain <= gained) continue;
        best = tried;
        gained = gain;
        if (turn === 0) break;
      }
      if (best === at) {
        walker.open = false;
        break;
      }
      path.push(best);
      at = best;
      elevationM = world.ground(at[0], at[1], elevationM) ?? elevationM;
    }
    walker.path = path;
  }

  /** How far they would get along the way they have felt out. */
  private wayAheadM({ at, path }: Walker): number {
    return path.reduce<{ from: LngLat; sum: number }>(({ from, sum }, to) => ({ from: to, sum: sum + metersBetween(from, to) }), { from: at, sum: 0 }).sum;
  }

  /** The one way anybody on foot changes place: not through walls, and not into the road. */
  private reach(from: LngLat, to: LngLat, elevationM: number, world: World): LngLat {
    const past = world.obstacles(from, to, elevationM, BODY_M).at;
    const kept = keptOffRoad(from, past, world.roads);
    // Being kept out of the road must never push somebody through a wall.
    if (kept === past) return past;
    const resolved = world.obstacles(from, kept, elevationM, BODY_M).at;
    return keptOffRoad(from, resolved, world.roads) === resolved ? resolved : from;
  }

  /** Slow down behind somebody rather than walk into their back. */
  private paceBehind(walker: Walker, pace: number): number {
    for (const other of this.walkers) {
      if (other === walker || other.fall) continue;
      const distance = metersBetween(walker.at, other.at);
      if (distance > 1.5 || Math.abs(bearingDelta(walker.headingDeg, bearingBetween(walker.at, other.at))) > 35) continue;
      if (Math.abs(bearingDelta(walker.headingDeg, other.headingDeg)) < 60) pace = Math.min(pace, Math.max(0, other.speedMs * 0.92 + (distance - 0.8) * 0.6));
    }
    return pace;
  }

  /** Arm's length from each other, from the player and from the player's car: which way to give, metres per second east and north. */
  private giveRoom(walker: Walker, { focus, driving, car }: CrowdContext): readonly [number, number] {
    let [east, north] = [0, 0];
    const lean = (from: LngLat, reachM: number, distance: number, rate: number): void => {
      const [dx, dy] = metresTo(from, walker.at);
      const length = Math.hypot(dx, dy) || 1;
      const push = Math.min(1, (reachM - distance) / reachM + 0.15) * rate;
      east += (dx / length) * push;
      north += (dy / length) * push;
    };
    for (const other of this.walkers) {
      if (other === walker || other.fall) continue;
      const distance = metersBetween(other.at, walker.at);
      if (distance < PERSONAL_M) lean(other.at, PERSONAL_M, distance, 1.1);
      else if (distance < 2.6 && Math.abs(bearingDelta(walker.headingDeg, other.headingDeg)) > 120) {
        // Somebody coming the other way: both keep right.
        const [dx, dy] = metresTo(walker.at, other.at);
        const [sin, cos] = unit(walker.headingDeg);
        if (dx * sin + dy * cos > 0 && Math.abs(dx * cos - dy * sin) < 0.7) [east, north] = [east + cos * 0.45, north - sin * 0.45];
      }
    }
    const here = positionOf(focus);
    const gap = driving && car ? distanceToVehicle(walker.at, car, focus) : metersBetween(walker.at, here);
    const reach = driving && car ? 0.5 : driving ? 1.5 : 0.9;
    if (gap < reach && Math.abs(focus.elevationM - walker.elevationM) < 3) lean(here, reach, gap, 4);
    return [east, north];
  }

  // ------------------------------------------------------------------------- routing

  /** At the end of a stretch: round the corner and along the next street, or back again. */
  private turnCorner(walker: Walker, world: World): void {
    const { next, to } = walker.leg;
    if (!next || metersBetween(walker.at, to) > 1.2) {
      this.turnRound(walker, world);
      return;
    }
    walker.segment = next.segment;
    walker.forward = next.forward;
    this.setOut(walker, legFrom(walker), world);
    if (this.wayAheadM(walker) > SHORTEST_WALK_M) walker.turns = 0;
  }

  private setOut(walker: Walker, leg: Walker['leg'], world: World): void {
    walker.leg = leg;
    this.feelOut(walker, world);
  }

  private turnRound(walker: Walker, world: World): void {
    walker.turns += 1;
    walker.forward = !walker.forward;
    // Facing the other way, the same pavement is on the other hand.
    walker.hand = walker.hand === 1 ? -1 : 1;
    walker.stuckS = 0;
    // A look round first: whoever turns on their heel the moment a pavement ends is a clockwork toy.
    walker.restS = Math.max(walker.restS, REST_S * (0.5 + walker.seed));
    this.setOut(walker, legFrom(walker), world);
    // Boxed in on this stretch: see whether another one is close by.
    if (this.wayAheadM(walker) < 2) this.rejoin(walker, world);
    else if (this.wayAheadM(walker) > SHORTEST_WALK_M) walker.turns = 0;
  }

  /** Back onto the nearest pavement, wherever they have ended up. */
  private rejoin(walker: Walker, world: World): void {
    const spots = [world.roads, ...(world.walks ? [world.walks] : [])].flatMap((network, i) => {
      const spot = network.nearest(walker.at, 40);
      return spot && walkable(spot.segment) ? [{ spot, footway: i === 0 ? ('pavement' as const) : ('pedestrian' as const) }] : [];
    });
    if (spots.length === 0) return;
    const { spot, footway } = spots.reduce((a, b) => (b.spot.distanceM - b.spot.segment.widthM / 2 < a.spot.distanceM - a.spot.segment.widthM / 2 ? b : a));
    const { segment, t } = spot;
    walker.footway = footway;
    walker.segment = segment;
    walker.forward = Math.abs(bearingDelta(walker.headingDeg, segment.bearingDeg)) < 90;
    const right = bearingDelta(segment.bearingDeg, bearingBetween(spot.at, walker.at)) >= 0;
    walker.hand = right === walker.forward ? 1 : -1;
    const beside = travel(along(segment, t), segment.bearingDeg + (right ? 90 : -90), asideOf(walker, segment));
    // Straight off the road first, then along the pavement.
    this.setOut(walker, metersBetween(beside, walker.at) > 1 ? { from: walker.at, to: beside, next: { segment, forward: walker.forward } } : legFrom(walker), world);
  }

  /** Compass bearing from the kerb towards the houses. */
  private inwards(walker: Walker, world: World): number | null {
    const kerb = world.roads.kerb(walker.at, 6);
    return kerb && kerb.distanceM > 0.1 ? bearingBetween(kerb.at, walker.at) : null;
  }

  // ------------------------------------------------------------------------ crossings

  /** Passing a zebra, some people want to be on the other side. */
  private considerCrossing(walker: Walker, world: World): void {
    const crossing = world.crossing?.(walker.at, 11);
    if (!crossing || crossing === walker.considered) return;
    const { at, streetDeg, halfM } = crossing;
    const [east, north] = metresTo(at, walker.at);
    const [sin, cos] = [Math.sin(streetDeg * DEG), Math.cos(streetDeg * DEG)];
    const across = east * cos - north * sin;
    if (Math.abs(east * sin + north * cos) > 1 || Math.abs(across) < halfM || Math.abs(across) > halfM + 4.5) return;
    walker.considered = crossing;
    if (world.random() > 0.45) return;
    const side = Math.sign(across);
    const [near, far] = [side, -side].map((s) => travel(at, streetDeg + 90, s * (halfM + 0.75))) as [LngLat, LngLat];
    // There has to be a pavement at the other end.
    if (world.roads.kerb(near, KERB_M) || world.roads.kerb(far, KERB_M) || world.obstacles(near, far, walker.elevationM, BODY_M).kept < 1) return;
    walker.traverse = { crossing, near, far, over: false, waitedS: 0 };
  }

  /** To the kerb, then wait for a gap. */
  private approach(walker: Walker, traverse: Traverse, dt: number, ctx: CrowdContext): void {
    const { near, far, crossing } = traverse;
    traverse.waitedS += dt;
    if (traverse.waitedS > PATIENCE_S) {
      walker.traverse = null;
      return;
    }
    if (metersBetween(walker.at, near) > 0.35) {
      this.walkTo(walker, near, 1.1, dt, ctx);
      return;
    }
    this.stand(walker, dt, bearingBetween(walker.at, far));
    if (Math.abs(bearingDelta(walker.headingDeg, bearingBetween(walker.at, far))) < 25 && !somethingComing(crossing, ctx)) traverse.over = true;
  }

  private cross(walker: Walker, traverse: Traverse, dt: number, { world, focus, driving }: CrowdContext): void {
    const { far } = traverse;
    const hurried = walker.fearS > 0 || walker.dodgeS > 0 || (driving && metersBetween(positionOf(focus), walker.at) < YIELD_M && Math.abs(focus.speedMs) > 3);
    const left = metersBetween(walker.at, far);
    const strideM = Math.min(left, (hurried ? 3.4 : 1.35) * dt);
    walker.headingDeg = turnTowards(walker.headingDeg, bearingBetween(walker.at, far), 7, dt);
    walker.at = travel(walker.at, bearingBetween(walker.at, far), strideM);
    this.legs(walker, strideM, dt);
    if (left > 0.15) return;
    walker.traverse = null;
    this.rejoin(walker, world);
  }

  // ------------------------------------------------------------------------- trouble

  private run(walker: Walker, dt: number, { world }: CrowdContext): void {
    walker.traverse = null;
    walker.restS = 0;
    if (!this.pace(walker, walker.awayDeg, RUN_MS * (0.85 + walker.seed * 0.35), dt, world)) {
      // A road or a wall in the way: along it, whichever way leads further off; and from a corner, back out of it.
      const { bearingDeg } = world.roads.nearest(walker.at, 20)?.segment ?? walker.segment;
      const along = Math.abs(bearingDelta(walker.awayDeg, bearingDeg)) <= 90 ? bearingDeg : bearingDeg + 180;
      const straight = Math.abs(bearingDelta(walker.awayDeg, along)) >= 5;
      walker.awayDeg = wrapBearing(straight ? along : walker.awayDeg + (walker.seed > 0.5 ? 70 : -70));
    }
    if (walker.fearS <= dt) this.rejoin(walker, world);
  }

  /** Thrown, sliding to a stop, lying there, and up again a little shaken. */
  private tumble(walker: Walker, fall: NonNullable<Walker['fall']>, dt: number, world: World): void {
    fall.ageS += dt;
    const friction = fall.ageS < FALL.downS ? 1.2 : 6;
    const { at, kept } = world.obstacles(walker.at, offsetMeters(walker.at, fall.east * dt, fall.north * dt), walker.elevationM, BODY_M);
    walker.at = at;
    fall.east = damp(fall.east, 0, friction, dt) * (kept < 1 ? 0.6 : 1);
    fall.north = damp(fall.north, 0, friction, dt) * (kept < 1 ? 0.6 : 1);
    if (fall.ageS < FALL.upS) return;
    walker.fall = null;
    walker.fearS = 0;
    walker.dodgeS = 0;
    this.rejoin(walker, world);
  }

  // ---------------------------------------------------------------------- population

  private recycle(dt: number, { world, focus, viewBearing }: CrowdContext): void {
    const here = positionOf(focus);
    const unseen = (at: LngLat, distanceM: number): boolean => this.warmupS > 0 || distanceM > OPEN_SPAWN_M || Math.abs(bearingDelta(viewBearing, bearingBetween(here, at))) > 65;
    for (let i = this.walkers.length - 1; i >= 0; i -= 1) {
      const walker = this.walkers[i]!;
      const distanceM = metersBetween(walker.at, here);
      if (distanceM > RECYCLE_M || (walker.turns >= 3 && unseen(walker.at, distanceM))) this.walkers.splice(i, 1);
    }
    if (world.roads.isEmpty) return;
    this.warmupS = Math.max(0, this.warmupS - dt);
    for (let k = 0; k < (this.warmupS > 0 ? 6 : 1) && this.walkers.length < this.size; k += 1) {
      const pedestrian = world.walks !== undefined && !world.walks.isEmpty && world.random() < 0.4;
      const network = pedestrian ? world.walks! : world.roads;
      let found: Walker | null = null;
      network.randomSpot(here, this.warmupS > 0 ? 5 : SPAWN_MIN_M, SPAWN_MAX_M, () => world.random(), ({ segment, t, at, distanceM }) => {
        if (!walkable(segment) || !unseen(at, distanceM)) return false;
        found = this.settle(segment, t, pedestrian ? 'pedestrian' : 'pavement', world, focus.elevationM);
        return found !== null;
      });
      if (!found) return;
      this.walkers.push(found);
    }
  }

  /** Somebody beside a street, on whichever side has a pavement to stand on. Null when neither does. */
  private settle(segment: RoadSegment, t: number, footway: Walker['footway'], world: World, nearM: number): Walker | null {
    const forward = world.random() < 0.5;
    const first = world.random() < 0.5 ? 1 : -1;
    const seed = world.random();
    const rail = along(segment, t);
    for (const hand of [first, -first] as (1 | -1)[]) {
      const walker: Walker = {
        id: 0,
        at: rail,
        headingDeg: wrapBearing(segment.bearingDeg + (forward ? 0 : 180)),
        speedMs: 1,
        elevationM: nearM,
        stride: seed * 7,
        seed,
        footway,
        segment,
        forward,
        hand,
        leg: { from: rail, to: rail, next: null },
        traverse: null,
        considered: null,
        fearS: 0,
        dodgeS: 0,
        awayDeg: 0,
        path: [],
        open: true,
        stuckS: 0,
        restS: 0,
        turns: 0,
        fall: null,
      };
      const place = travel(rail, walker.headingDeg + 90 * hand, asideOf(walker, segment));
      const elevationM = world.ground(place[0], place[1], nearM) ?? nearM;
      const { at } = world.obstacles(rail, place, elevationM, BODY_M);
      if (metersBetween(at, place) > 0.5 || world.roads.kerb(at, KERB_M)) continue;
      if (this.walkers.some((other) => metersBetween(other.at, at) < 1.2)) continue;
      walker.at = at;
      walker.elevationM = elevationM;
      this.setOut(walker, legFrom(walker), world);
      if (this.wayAheadM(walker) < SHORTEST_WALK_M) {
        walker.forward = !walker.forward;
        walker.hand = walker.hand === 1 ? -1 : 1;
        walker.headingDeg = wrapBearing(walker.headingDeg + 180);
        this.setOut(walker, legFrom(walker), world);
        if (this.wayAheadM(walker) < SHORTEST_WALK_M) continue;
      }
      return { ...walker, id: (this.ids += 1) };
    }
    return null;
  }
}

/** The player's car is solid to people on the ground, too: it rolls them out of its way, or stands beside them. */
function rolledAside(walker: Walker, dt: number, { world, focus, driving, car }: CrowdContext): void {
  if (!driving || !car || Math.abs(focus.elevationM - walker.elevationM) > 2) return;
  const { halfLengthM, halfWidthM } = getVehicle(car);
  const [east, north] = metresTo(positionOf(focus), walker.at);
  const [sin, cos] = unit(focus.bearingDeg);
  const [ahead, aside] = [east * sin + north * cos, east * cos - north * sin];
  const [endways, sideways] = [halfLengthM + LYING_M - Math.abs(ahead), halfWidthM + LYING_M - Math.abs(aside)];
  if (endways <= 0 || sideways <= 0) return;
  const speed = Math.abs(focus.speedMs);
  const push = (metres: number, bearingDeg: number, sign: number): number => {
    const to = travel(walker.at, bearingDeg, (sign || 1) * Math.min(metres, (5 + speed) * dt));
    const { at, kept } = world.obstacles(walker.at, to, walker.elevationM, BODY_M);
    walker.at = at;
    return kept;
  };
  // Out past the nearer bumper of a car that has stopped; to the side of one that has not, unless a wall is there.
  const beside = speed > 1 || sideways < endways;
  if (beside && push(sideways, focus.bearingDeg + 90, Math.sign(aside)) === 1) return;
  push(endways, focus.bearingDeg, Math.sign(ahead));
}

function stepBack(walker: Walker, from: LngLat): void {
  if (walker.fall) return;
  walker.dodgeS = DODGE_S;
  walker.awayDeg = bearingBetween(from, walker.at);
}

function walkable({ kind, bridge }: RoadSegment): boolean {
  return WALKABLE.has(kind) && !bridge;
}

/** How far from the middle of a street somebody walks. */
function asideOf({ footway, seed }: Pick<Walker, 'footway' | 'seed'>, { kind, widthM }: RoadSegment): number {
  if (footway === 'pedestrian') return 0.35 + seed * Math.max(0, widthM / 2 - 0.9);
  const { sidewalkM } = ROAD_SPECS[kind];
  const nearest = sidewalkM >= 2.3 ? PAST_TREES_M : PAST_LAMPS_M;
  return widthM / 2 + nearest + seed * Math.max(0.15, sidewalkM - 0.4 - nearest);
}

/** Where a street leaves a junction to. */
function outwards(segment: RoadSegment, node: RoadNode): number {
  return segment.a === node ? segment.bearingDeg : wrapBearing(segment.bearingDeg + 180);
}

/**
 * The stretch from here to the next corner. The pavement leads round it into whichever street comes next on that
 * side, so nobody has to set foot in the road.
 */
function legFrom(walker: Walker): Walker['leg'] {
  const { segment, forward, hand, at: from } = walker;
  const node = forward ? segment.b : segment.a;
  const home = outwards(segment, node);
  const turnTo = (other: RoadSegment): number => wrapBearing((home - outwards(other, node)) * hand) || 360;
  const next = node.segments.filter((other) => other !== segment).reduce<RoadSegment | null>((best, other) => (best === null || turnTo(other) < turnTo(best) ? other : best), null);

  const aside = asideOf(walker, segment);
  const side = unit(home - 90 * hand);
  const plain: LngLat = offsetMeters(node.at, side[0] * aside, side[1] * aside);
  if (!next || !walkable(next)) return { from, to: plain, next: null };
  const nextAside = asideOf(walker, next);
  const nextSide = unit(outwards(next, node) + 90 * hand);
  const det = side[0] * nextSide[1] - side[1] * nextSide[0];
  let corner = plain;
  if (Math.abs(det) < 0.2) {
    // Straight on; or a hairpin, which has no pavement between its two halves.
    if (side[0] * nextSide[0] + side[1] * nextSide[1] < 0) return { from, to: plain, next: null };
  } else {
    corner = offsetMeters(node.at, (aside * nextSide[1] - nextAside * side[1]) / det, (nextAside * side[0] - aside * nextSide[0]) / det);
  }
  return { from, to: corner, next: { segment: next, forward: next.a === node } };
}

/** A step that would end too near a carriageway is shifted out along its kerb, or not taken at all. */
function keptOffRoad(from: LngLat, to: LngLat, roads: RoadNetwork): LngLat {
  let at = to;
  for (let tries = 0; tries < 3; tries += 1) {
    const kerb = roads.kerb(at, KERB_M);
    if (!kerb) return at;
    // Somebody already too near may stay as near as they are, but no nearer.
    const allowed = Math.min(KERB_M, roads.kerb(from, KERB_M)?.clearM ?? KERB_M);
    if (kerb.clearM >= allowed - 1e-4) return at;
    const [east, north] = metresTo(kerb.at, at);
    const length = Math.hypot(east, north);
    if (length < 0.05) return from;
    const out = allowed - kerb.clearM + 1e-3;
    at = offsetMeters(at, (east / length) * out, (north / length) * out);
  }
  return from;
}

/** Is anything about to drive over a crossing? */
function somethingComing({ at }: Crossing, { focus, driving, vehicles = [] }: CrowdContext): boolean {
  return [...(driving ? [focus] : []), ...vehicles].some((vehicle) => {
    const speed = Math.abs(vehicle.speedMs);
    const distance = metersBetween(positionOf(vehicle), at);
    if (distance < 3.2) return true;
    if (speed < 0.6 || distance > Math.max(YIELD_M, speed * YIELD_S)) return false;
    const towards = bearingDelta(vehicle.speedMs >= 0 ? vehicle.bearingDeg : vehicle.bearingDeg + 180, bearingBetween(positionOf(vehicle), at));
    return Math.abs(towards) < 65;
  });
}

function unit(bearingDeg: number): readonly [number, number] {
  return [Math.sin(bearingDeg * DEG), Math.cos(bearingDeg * DEG)];
}

function turnTowards(fromDeg: number, toDeg: number, rate: number, dt: number): number {
  return wrapBearing(fromDeg + bearingDelta(fromDeg, toDeg) * (1 - Math.exp(-rate * dt)));
}
