/** Wanted stars, and the PSP cruisers that come with them. */
import { STALL_DAMAGE, STALL_SECONDS } from './combat';
import { bearingBetween, bearingDelta, clamp, createScooter, metersBetween, stepScooter, type GeoScooterState, type ScooterInput } from './geoPhysics';
import type { LngLat } from './types';
import { getVehicle, type Vehicle } from './vehicles';
import { NO_KNOCK, applyKnock, isKnocked, positionOf, type Knock, type World } from './world';

export const MAX_STARS = 5;
/** Stay this far from every cruiser, for this long, and they give up. */
export const ESCAPE_DISTANCE_M = 200;
export const ESCAPE_SECONDS = 10;
/** Stand still next to a working cruiser for this long and it is over. */
export const BUST_DISTANCE_M = 8;
export const BUST_SPEED_MS = 6 / 3.6;
export const BUST_SECONDS = 3;
export const BUST_FINE_EUR = 500;

/** How many cruisers a star level brings. */
export function cruisersFor(stars: number): number {
  return Math.min(4, Math.max(0, stars));
}

/** The law's opinion of the player. */
export class Wanted {
  stars = 0;
  /** 0..1 on the way to the next star. */
  private heat = 0;
  private escapeS = 0;
  private bustS = 0;
  /** False once a new outfit has been put on unseen, until the police learn about it. */
  private recognised = true;

  get escape(): number {
    return this.stars === 0 ? 0 : clamp(this.escapeS / ESCAPE_SECONDS, 0, 1);
  }

  get pinned(): number {
    return clamp(this.bustS / BUST_SECONDS, 0, 1);
  }

  /** Whole stars for a serious crime. */
  raise(stars: number): void {
    this.stars = Math.min(MAX_STARS, this.stars + stars);
    this.escapeS = 0;
    this.recognised = true;
  }

  /** Smaller offences add up to stars. */
  addHeat(heat: number): void {
    this.escapeS = 0;
    this.recognised = true;
    // Rounding errors must not hold back a star that has been earned.
    const total = this.heat + heat + 1e-9;
    this.heat = total % 1;
    this.stars = Math.min(MAX_STARS, this.stars + Math.floor(total));
  }

  /** A change of clothes. Works once until the police recognise the player again. */
  disguise(relief: number): number {
    if (!this.recognised || relief === 0) return 0;
    const dropped = Math.min(this.stars, relief);
    this.stars -= dropped;
    this.heat = 0;
    this.recognised = false;
    return dropped;
  }

  clear(): void {
    this.stars = 0;
    this.heat = 0;
    this.escapeS = 0;
    this.bustS = 0;
  }

  /** @returns `escaped` or `busted` in the step it happens. */
  step(dt: number, nearestCruiserM: number, nearestActiveM: number, playerSpeedMs: number): 'escaped' | 'busted' | null {
    if (this.stars === 0) {
      this.bustS = 0;
      return null;
    }
    if (nearestActiveM < 75) this.recognised = true;

    this.escapeS = nearestCruiserM > ESCAPE_DISTANCE_M ? this.escapeS + dt : 0;
    if (this.escapeS >= ESCAPE_SECONDS) {
      this.clear();
      return 'escaped';
    }
    const caught = nearestActiveM <= BUST_DISTANCE_M && Math.abs(playerSpeedMs) < BUST_SPEED_MS;
    this.bustS = caught ? this.bustS + dt : Math.max(0, this.bustS - dt * 2);
    if (this.bustS >= BUST_SECONDS) {
      this.clear();
      return 'busted';
    }
    return null;
  }
}

export interface Cruiser {
  car: Vehicle;
  pose: GeoScooterState;
  knock: Knock;
  /** Electrics out: no motor, no lights, no arrest. */
  stunS: number;
  damage: number;
  /** Limping after a hit. */
  slowS: number;
  path: LngLat[] | null;
  routeS: number;
  /** Seconds since it last got anywhere, and from where. */
  stuckS: number;
  stuckAt: LngLat;
  reverseS: number;
  /** Times it got stuck in a row; the second time it is sent round another way. */
  stuckCount: number;
}

export interface Quarry {
  pose: Readonly<GeoScooterState>;
  /** The fastest the player can go right now. */
  topSpeedMs: number;
  stars: number;
  viewBearing: number | null;
}

const SPAWN_MIN_M = 85;
const SPAWN_MAX_M = 175;
/** Further away than this a cruiser has lost the player and waits for the escape to run out. */
const LOST_M = 420;
/** A cruiser that has not covered this much ground in this time is stuck. */
const PROGRESS_M = 6;
const STUCK_S = 2;
/** Where a cruiser stops beside a player who is going nowhere, centre to centre, and how gently it gets there. */
const PULL_UP_M = 6.6;
const ARRIVAL_DECEL = 6;
/** Slower than this the player counts as stopped, so cruisers brake instead of keeping pace and shoving. */
const ROLLING_MS = 5;

export class PoliceForce {
  readonly cruisers: Cruiser[] = [];
  private spawnS = 0;

  constructor(private readonly nextId: () => number) {}

  reset(): void {
    this.cruisers.length = 0;
    this.spawnS = 0;
  }

  /** A patrol car already on the street joins the chase. */
  recruit(car: Vehicle, pose: GeoScooterState): void {
    this.cruisers.push({ car, pose, knock: NO_KNOCK, stunS: 0, damage: 0, slowS: 0, path: null, routeS: 0, stuckS: 0, stuckAt: positionOf(pose), reverseS: 0, stuckCount: 0 });
  }

  remove(cruiser: Cruiser): void {
    const index = this.cruisers.indexOf(cruiser);
    if (index >= 0) this.cruisers.splice(index, 1);
  }

  /** Distance to the closest cruiser: any at all, and one fit to make an arrest. */
  nearest(at: LngLat): { anyM: number; activeM: number } {
    let anyM = Infinity;
    let activeM = Infinity;
    for (const { pose, stunS } of this.cruisers) {
      const distance = metersBetween(at, positionOf(pose));
      anyM = Math.min(anyM, distance);
      if (stunS === 0) activeM = Math.min(activeM, distance);
    }
    return { anyM, activeM };
  }

  step(dt: number, quarry: Quarry, world: World): void {
    this.spawnS -= dt;
    if (this.cruisers.length < cruisersFor(quarry.stars) && this.spawnS <= 0) {
      this.spawnS = 1;
      const spot = this.ambush(quarry, world);
      if (spot) this.recruit({ id: this.nextId(), kind: 'police', paint: getVehicle('police').paints[0]!, loaded: false }, spot);
    }
    for (const cruiser of this.cruisers) this.chase(cruiser, dt, quarry, world);
  }

  /** Somewhere on a street nearby, out of the player's sight if possible, facing them. */
  private ambush({ pose, viewBearing }: Quarry, world: World): GeoScooterState | null {
    const here = positionOf(pose);
    const unseen = (at: LngLat, distance: number): boolean =>
      viewBearing === null || Math.abs(bearingDelta(viewBearing, bearingBetween(here, at))) > 60 || world.sight(here, at) < distance - 4;
    const random = (): number => world.random();
    const spot =
      world.roads.randomSpot(here, SPAWN_MIN_M, SPAWN_MAX_M, random, ({ at, distanceM, segment }) => !segment.bridge && unseen(at, distanceM)) ??
      world.roads.randomSpot(here, SPAWN_MIN_M, SPAWN_MAX_M, random, ({ segment }) => !segment.bridge);
    if (!spot) return null;
    const { segment, at } = spot;
    const towards = Math.abs(bearingDelta(segment.bearingDeg, bearingBetween(at, here))) <= 90 ? segment.bearingDeg : segment.bearingDeg + 180;
    return { ...createScooter(at, towards, world.ground(at[0], at[1], pose.elevationM) ?? pose.elevationM), speedMs: 8 };
  }

  private chase(c: Cruiser, dt: number, quarry: Quarry, world: World): void {
    const { handling } = getVehicle('police');
    c.stunS = Math.max(0, c.stunS - dt);
    c.slowS = Math.max(0, c.slowS - dt);
    if (isKnocked(c.knock)) {
      const slid = applyKnock(c.pose, c.knock, dt, world.obstacles, handling.clearanceM);
      c.pose = slid.pose;
      c.knock = slid.knock;
    }

    const at = positionOf(c.pose);
    const target = positionOf(quarry.pose);
    const distance = metersBetween(at, target);
    const speed = c.pose.speedMs;
    let input: ScooterInput;
    let top = handling.topSpeedMs;
    if (c.stunS > 0 || distance > LOST_M) {
      input = { throttle: 0, brake: speed > 0.1 ? 0.5 : 0, steer: 0, boost: false, hop: false };
    } else if (c.reverseS > 0) {
      c.reverseS -= dt;
      const aim = bearingDelta(c.pose.bearingDeg, bearingBetween(at, target));
      input = { throttle: 0, brake: 1, steer: -Math.sign(aim || 1), boost: false, hop: false };
    } else {
      const goal = this.nextGoal(c, dt, target, distance, world);
      const aim = bearingDelta(c.pose.bearingDeg, bearingBetween(at, goal));
      // Fast enough to be a threat to whatever the player is in, never impossible to shake.
      const pace = clamp(quarry.topSpeedMs * (0.84 + 0.035 * quarry.stars), 9, handling.boostSpeedMs) * (c.slowS > 0 ? 0.5 : 1);
      const turning = Math.abs(aim) > 70 ? 5 : Math.abs(aim) > 30 ? 10 : Infinity;
      // Pull up alongside a player who has stopped instead of driving over them.
      const lead = quarry.pose.speedMs > ROLLING_MS ? quarry.pose.speedMs : 0;
      const arriving = lead + Math.sqrt(2 * ARRIVAL_DECEL * Math.max(0, distance - PULL_UP_M));
      const wanted = Math.min(pace, turning, arriving);
      top = Math.max(pace, 4);
      input = { throttle: speed < wanted ? 1 : 0, brake: speed > wanted + 0.8 || wanted < 0.5 ? (speed > 0.3 ? 0.8 : 0) : 0, steer: clamp(aim / 22, -1, 1), boost: false, hop: false };

      // Measured in ground covered: scraping along a wall has speed but gets nowhere.
      c.stuckS = distance > 11 ? c.stuckS + dt : 0;
      if (c.stuckS === 0 || metersBetween(c.stuckAt, at) > PROGRESS_M) {
        if (c.stuckS > 0) c.stuckCount = 0;
        c.stuckS = 0;
        c.stuckAt = at;
      }
      if (c.stuckS > STUCK_S) this.unstick(c, quarry, world, distance);
    }
    c.pose = stepScooter(c.pose, input, dt, world.ground, world.obstacles, { ...handling, topSpeedMs: top });
  }

  /** Straight at the player when they are in the open, otherwise along the streets. */
  private nextGoal(c: Cruiser, dt: number, target: LngLat, distance: number, world: World): LngLat {
    const at = positionOf(c.pose);
    c.routeS -= dt;
    if (c.routeS <= 0) {
      c.routeS = 0.8 + world.random() * 0.4;
      const open = distance < 90 && world.sight(at, target) >= distance - 1.5;
      c.path = open ? null : world.roads.route(at, target, c.pose.bearingDeg);
    }
    const { path } = c;
    if (!path) return target;
    const reach = 5 + Math.max(0, c.pose.speedMs) * 0.35;
    while (path.length > 1 && metersBetween(at, path[0]!) < reach) path.shift();
    return path[0] ?? target;
  }

  /** First back out; if that did not help, come from another street. */
  private unstick(c: Cruiser, quarry: Quarry, world: World, distance: number): void {
    c.stuckS = 0;
    c.stuckCount += 1;
    c.routeS = 0;
    if (c.stuckCount < 2) {
      c.reverseS = 1.1;
      return;
    }
    c.stuckCount = 0;
    // Never closer than it was, so getting stuck cannot undo an escape.
    if (distance > ESCAPE_DISTANCE_M) return;
    const elsewhere = this.ambush(quarry, world);
    if (elsewhere) c.pose = elsewhere;
  }
}

/** A hit slows a cruiser down; an EMP bolt or enough bullets stop it. Returns true when it stops. */
export function hitCruiser(cruiser: Pick<Cruiser, 'stunS' | 'damage' | 'slowS'>, damage: number, stunS: number): boolean {
  cruiser.damage += damage;
  cruiser.slowS = 2;
  if (stunS > 0) cruiser.stunS = Math.max(cruiser.stunS, stunS);
  if (cruiser.damage < STALL_DAMAGE) return stunS > 0;
  cruiser.damage = 0;
  cruiser.stunS = Math.max(cruiser.stunS, STALL_SECONDS);
  return true;
}
