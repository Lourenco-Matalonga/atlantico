/** Wanted stars, and the PSP cruisers that come with them: who sees the player, who chases, who blocks the road, who gets out and runs, and who shoots. */
import { STALL_DAMAGE, STALL_SECONDS } from './combat';
import { bearingBetween, bearingDelta, clamp, createScooter, metersBetween, stepScooter, travel, type GeoScooterState, type ScooterInput } from './geoPhysics';
import { FootPatrol } from './officers';
import type { LngLat } from './types';
import { getVehicle, type Vehicle } from './vehicles';
import { wayAlong } from './wayfinding';
import { NO_KNOCK, applyKnock, isKnocked, positionOf, type Knock, type World } from './world';

export const MAX_STARS = 5;
/** Further than this from every cruiser nobody has eyes on the player, walls or no walls. */
export const ESCAPE_DISTANCE_M = 200;
/** An officer sees this far down an open street, and knows who stands right beside the car without looking. */
export const SIGHT_M = 105;
const BESIDE_M = 16;
/** Seen from a bridge is not seen: further apart in height than this, nobody recognises anybody. */
const SIGHT_HEIGHT_M = 30;
/** Out of sight for this long at one star and the search is called off; every further star adds to it. */
export const ESCAPE_SECONDS = 10;
const ESCAPE_SECONDS_PER_STAR = 3;
/** The search starts this wide around where the player was last seen, and closes in. */
export const SEARCH_RADIUS_M = 170;
/** Hiding inside that circle only holds the search up: the clock runs this fast there, and in full only once the player is out of it. */
export const HIDING_RATE = 0.25;
/** Nobody gives up before they have arrived. This close to the scene they have, and after this long they will have driven past it. */
const SCENE_M = 45;
export const CALL_SECONDS = 25;
/** Stay next to a working cruiser, on its own level, slower than this, for this long, and it is over. */
export const BUST_DISTANCE_M = 9.5;
export const BUST_HEIGHT_M = 6;
export const BUST_SPEED_MS = 6 / 3.6;
/** On foot a walk is not an escape: only running is. */
export const BUST_FOOT_SPEED_MS = 3.6;
export const BUST_SECONDS = 3;
const ARREST_MS = 4;
/** An officer with a hand on the player needs this long to get the cuffs on. */
export const GRAB_SECONDS = 1.1;
/** The fine, for every star on the player's head when the cuffs go on. */
export const BUST_FINE_EUR = 500;
/** From this many stars the police ram, set up roadblocks, and open fire. */
export const PIT_STARS = 3;
export const ROADBLOCK_STARS = 3;
export const GUNFIRE_STARS = 3;
/** Between one shot from anywhere and the next, seconds, at three, four and five stars: a fight, not a firing squad. */
const VOLLEY_S = [1.7, 1.2, 0.95] as const;
/** The first shot comes after a warning: the player has been in plain view for this long. */
const WARNING_S = 2.5;

/** How many cruisers a star level sends after the player. Roadblocks come on top. */
export function cruisersFor(stars: number): number {
  return Math.min(4, Math.max(0, stars));
}

/** How long the police keep looking for someone they cannot see. */
export function searchSeconds(stars: number): number {
  return ESCAPE_SECONDS + ESCAPE_SECONDS_PER_STAR * Math.max(0, stars - 1);
}

/** What the police know about the player at this moment. */
export interface Sighting {
  /** Metres to the closest cruiser of any kind. */
  nearestM: number;
  /** Metres to the closest cruiser fit to make an arrest, on the player's own level. Infinity when there is none. */
  arrestM: number;
  /** Somebody in uniform has eyes on the player. */
  seen: boolean;
  /** An officer on foot has a hand on the player. */
  grabbed?: boolean;
  /** Metres from the closest cruiser to where the player was last seen. */
  sceneM?: number;
  speedMs: number;
  onFoot: boolean;
  at: LngLat;
}

/** The law's opinion of the player. */
export class Wanted {
  stars = 0;
  /** Where the player was last seen, which is where the search goes. */
  lastSeen: LngLat | null = null;
  /** 0..1 on the way to the next star. */
  private heat = 0;
  private escapeS = 0;
  private bustS = 0;
  private unseenS = Infinity;
  /** Somebody has been called and nobody has come yet: seconds since. Null once they are here. */
  private calledS: number | null = null;
  /** False once a new outfit has been put on unseen, until the police learn about it. */
  private recognised = true;

  /** Stars and the share of the next one already earned: how much trouble, as one number. */
  get trouble(): number {
    return this.stars + (this.stars < MAX_STARS ? this.heat : 0);
  }

  /** 0..1 through the search: at 1 they give up. */
  get escape(): number {
    return this.stars === 0 ? 0 : clamp(this.escapeS / searchSeconds(this.stars), 0, 1);
  }

  get pinned(): number {
    return clamp(this.bustS / BUST_SECONDS, 0, 1);
  }

  /** Eyes on the player now, or a moment ago. */
  get sighted(): boolean {
    return this.stars > 0 && this.unseenS < 0.6;
  }

  /** The police know, and are not here yet: the moment to be gone. */
  get called(): boolean {
    return this.stars > 0 && this.calledS !== null;
  }

  /** How wide the search still is around `lastSeen`, metres. */
  get searchRadiusM(): number {
    return SEARCH_RADIUS_M * (1 - this.escape * 0.82);
  }

  /** Whole stars for a serious crime, committed at `at`. */
  raise(stars: number, at: LngLat | null = null): void {
    if (stars <= 0) return;
    if (this.stars === 0) this.calledS = 0;
    this.stars = Math.min(MAX_STARS, this.stars + stars);
    this.noticed(at);
  }

  /** Smaller offences add up to stars. */
  addHeat(heat: number, at: LngLat | null = null): void {
    if (heat <= 0) return;
    // Rounding errors must not hold back a star that has been earned.
    const total = this.heat + heat + 1e-9;
    this.heat = total % 1;
    if (this.stars === 0 && total >= 1) this.calledS = 0;
    this.stars = Math.min(MAX_STARS, this.stars + Math.floor(total));
    this.noticed(at);
  }

  private noticed(at: LngLat | null): void {
    this.escapeS = 0;
    this.recognised = true;
    if (at) this.lastSeen = at;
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
    this.unseenS = Infinity;
    this.calledS = null;
    this.lastSeen = null;
  }

  /** @returns `escaped` or `busted` in the step it happens. */
  step(dt: number, { nearestM, arrestM, seen, grabbed = false, sceneM = nearestM, speedMs, onFoot, at }: Sighting): 'escaped' | 'busted' | null {
    if (this.stars === 0) {
      this.bustS = 0;
      return null;
    }
    const watched = seen && nearestM <= ESCAPE_DISTANCE_M;
    if (watched) {
      this.recognised = true;
      this.lastSeen = at;
      this.unseenS = 0;
      this.escapeS = 0;
      this.calledS = null;
    } else {
      this.unseenS += dt;
      if (this.calledS !== null) {
        this.calledS += dt;
        if (sceneM <= SCENE_M || this.calledS >= CALL_SECONDS) this.calledS = null;
      } else {
        // The search is lost by being somewhere else, not by sitting still in the middle of it.
        const outside = this.lastSeen === null || metersBetween(this.lastSeen, at) > this.searchRadiusM;
        this.escapeS += dt * (outside ? 1 : HIDING_RATE);
      }
    }
    if (this.escapeS >= searchSeconds(this.stars)) {
      this.clear();
      return 'escaped';
    }
    const caught = arrestM <= BUST_DISTANCE_M && Math.abs(speedMs) < (onFoot ? BUST_FOOT_SPEED_MS : BUST_SPEED_MS);
    this.bustS = grabbed ? this.bustS + (dt * BUST_SECONDS) / GRAB_SECONDS : caught ? this.bustS + dt : Math.max(0, this.bustS - dt * 2);
    if (this.bustS >= BUST_SECONDS) {
      this.clear();
      return 'busted';
    }
    return null;
  }
}

/** `chase` runs the player down, `flank` gets ahead and boxes them in, `block` stands across the road. */
export type CruiserRole = 'chase' | 'flank' | 'block';

export interface Cruiser {
  car: Vehicle;
  pose: GeoScooterState;
  knock: Knock;
  role: CruiserRole;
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
  /** Backing out of trouble: for how long still, and with the wheel which way. */
  reverseS: number;
  reverseSteer: number;
  /** Times it got stuck in a row; each try backs out further and the other way. */
  stuckCount: number;
  /** Until the officer in the passenger seat fires again. */
  shotS: number;
  /** Somewhere to look while nobody knows where the player is. */
  lookAt: LngLat | null;
  lookS: number;
  /** A roadblock holds its place this long after the player has gone by. */
  holdS: number;
}

export interface Quarry {
  pose: Readonly<GeoScooterState>;
  /** The fastest the player can go right now. */
  topSpeedMs: number;
  stars: number;
  viewBearing: number | null;
  onFoot: boolean;
  /** Somebody has eyes on the player; otherwise the chase goes to `lastSeen`. */
  seen: boolean;
  lastSeen: LngLat | null;
}

/** A shot from a cruiser's window: where from, for the sandbox to decide where it lands. */
export interface PoliceShot {
  from: LngLat;
  fromM: number;
  distanceM: number;
}

/** How fast the police take the city's streets, by stars: a first offence is followed, a manhunt is raced. */
const STREET_PACE_MS = [12.5, 14.5, 17, 19.5, 23] as const;
/** And how fast they take its corners, against what the car could do. */
const CORNERING = [0.7, 0.74, 0.77, 0.83, 0.92] as const;
/** Nobody keeps that up for ever. Stay ahead for this long without another crime, by stars, and over the next minute or so they start to drop back, down to this share of the pace. */
const FRESH_S = [20, 25, 30, 40, 50] as const;
const TIRING_S = 70;
const TIRED = 0.68;
/** Lose a cruiser and the next one takes this long to come, by stars: shaking one off is worth something. */
const REINFORCE_S = [16, 13, 10, 8, 6] as const;
const SPAWN_MIN_M = 85;
const SPAWN_MAX_M = 175;
/** Further away than this a cruiser has lost the player for good. */
const LOST_M = 420;
/** What the player's camera takes in, either side of where it looks; and how close nothing can come or go unnoticed. */
const VIEW_HALF_DEG = 66;
const NEVER_UNSEEN_M = 34;
/** A cruiser that has not covered this much ground in this time is stuck. */
const PROGRESS_M = 6;
const STUCK_S = 2;
/** Where a cruiser stops beside a player who is going nowhere, centre to centre, and how gently it gets there. */
const PULL_UP_M = 7;
/** Only the first one there closes in. Each of the others hangs back this much further, so a chase is a string of cars and not a scrum. */
const HANG_BACK_M = 4.5;
/** After somebody on foot it stops further off, and an officer goes the rest of the way. */
const DROP_OFF_M = 12;
const DEPLOY_M = 24;
const DEPLOY_MS = 4.5;
const ARRIVAL_DECEL = 6;
/** Slower than this the player counts as stopped, so cruisers brake instead of keeping pace and shoving. */
const ROLLING_MS = 5;
/** A ramming cruiser comes in this much faster than the car it is after. */
const RAM_MS = 6;
const ROADBLOCK_EVERY_S = 22;
const ROADBLOCK_AHEAD_M = 150;
const GUN_RANGE_M = 62;

export class PoliceForce {
  readonly cruisers: Cruiser[] = [];
  readonly foot = new FootPatrol();
  private spawnS = 0;
  private stars = 0;
  /** Since the last star. */
  private chaseS = 0;
  private blockS = 6;
  /** Until anybody may fire again. */
  private volleyS = 0;
  private inSightS = 0;

  constructor(private readonly nextId: () => number) {}

  reset(): void {
    this.cruisers.length = 0;
    this.foot.reset();
    this.spawnS = 0;
    this.stars = 0;
    this.chaseS = 0;
    this.blockS = 6;
    this.volleyS = 0;
    this.inSightS = 0;
  }

  /** A patrol car already on the street joins the chase. */
  recruit(car: Vehicle, pose: GeoScooterState, role: CruiserRole | null = null): Cruiser {
    const chasing = this.cruisers.filter((c) => c.role !== 'block').length;
    const cruiser: Cruiser = {
      car,
      pose,
      knock: NO_KNOCK,
      role: role ?? (chasing % 2 === 0 ? 'chase' : 'flank'),
      stunS: 0,
      damage: 0,
      slowS: 0,
      path: null,
      routeS: 0,
      stuckS: 0,
      stuckAt: positionOf(pose),
      reverseS: 0,
      reverseSteer: 1,
      stuckCount: 0,
      shotS: 1.5,
      lookAt: null,
      lookS: 0,
      holdS: 0,
    };
    this.cruisers.push(cruiser);
    return cruiser;
  }

  remove(cruiser: Cruiser): void {
    const index = this.cruisers.indexOf(cruiser);
    if (index >= 0) this.cruisers.splice(index, 1);
  }

  /**
   * Distance to the closest cruiser, and to the closest one that could make an arrest: working,
   * and on the same level as the player. A cruiser on the quay arrests nobody on the bridge above it.
   */
  nearest(at: LngLat, elevationM: number): { anyM: number; arrestM: number } {
    let anyM = Infinity;
    let arrestM = Infinity;
    for (const { pose, stunS } of this.cruisers) {
      const distance = metersBetween(at, positionOf(pose));
      anyM = Math.min(anyM, distance);
      // Nobody is arrested out of the window of a car that is still going.
      if (stunS === 0 && Math.abs(pose.speedMs) < ARREST_MS && Math.abs(pose.elevationM - elevationM) < BUST_HEIGHT_M) arrestM = Math.min(arrestM, distance);
    }
    return { anyM, arrestM };
  }

  /** How near the closest working cruiser is to a place. */
  nearestTo(place: LngLat): number {
    return this.cruisers.reduce((near, { pose, stunS }) => (stunS === 0 ? Math.min(near, metersBetween(place, positionOf(pose))) : near), Infinity);
  }

  /** Does any working cruiser, or anybody who got out of one, have eyes on this spot? */
  sees(at: LngLat, elevationM: number, world: Pick<World, 'sight'>): boolean {
    if (this.foot.sees(at, elevationM, world)) return true;
    for (const { pose, stunS } of this.cruisers) {
      if (stunS > 0) continue;
      const from = positionOf(pose);
      const distance = metersBetween(from, at);
      const height = Math.abs(pose.elevationM - elevationM);
      if (distance > SIGHT_M || height > SIGHT_HEIGHT_M) continue;
      if ((distance < BESIDE_M && height < BUST_HEIGHT_M) || world.sight(from, at) >= distance - 2) return true;
    }
    return false;
  }

  /** @returns the shots fired at the player in this step */
  step(dt: number, quarry: Quarry, world: World): PoliceShot[] {
    this.spawnS -= dt;
    this.blockS -= dt;
    const chasing = this.cruisers.filter((c) => c.role !== 'block').length;
    // A new star brings its cruiser at once. A cruiser shaken off or wrecked is replaced in its own time.
    if (quarry.stars > this.stars) this.spawnS = Math.min(this.spawnS, 0);
    else if (chasing >= cruisersFor(quarry.stars)) this.spawnS = REINFORCE_S[clamp(quarry.stars, 1, MAX_STARS) - 1]!;
    this.chaseS = quarry.stars > this.stars ? 0 : this.chaseS + dt;
    this.stars = quarry.stars;
    if (chasing < cruisersFor(quarry.stars) && this.spawnS <= 0) {
      this.spawnS = 1;
      const spot = this.ambush(quarry, world);
      if (spot) this.recruit(this.newCar(), spot);
    }
    if (quarry.stars >= ROADBLOCK_STARS && this.blockS <= 0) {
      this.blockS = 2;
      if (this.blockRoad(quarry, world)) this.blockS = ROADBLOCK_EVERY_S;
    }
    this.volleyS = Math.max(0, this.volleyS - dt);
    this.inSightS = quarry.seen ? this.inSightS + dt : 0;
    const shots: PoliceShot[] = [];
    for (const cruiser of [...this.cruisers]) {
      this.drive(cruiser, dt, quarry, world);
      const shot = this.aim(cruiser, dt, quarry, world);
      if (shot) shots.push(shot);
      this.dropOff(cruiser, quarry, world);
    }
    this.foot.step(
      dt,
      { player: quarry.pose, playerOnFoot: quarry.onFoot, seen: quarry.seen, stars: quarry.stars },
      (carId) => {
        const cruiser = this.cruisers.find(({ car, stunS }) => car.id === carId && stunS === 0);
        return cruiser ? positionOf(cruiser.pose) : null;
      },
      (at) => !this.inView(quarry, at, world),
      world,
    );
    return shots;
  }

  /** The player is on foot and close: somebody gets out. */
  private dropOff({ car, pose, stunS, role }: Cruiser, quarry: Quarry, world: World): void {
    if (!quarry.onFoot || !quarry.seen || stunS > 0 || role === 'block' || Math.abs(pose.speedMs) > DEPLOY_MS || this.foot.isOut(car.id)) return;
    if (this.foot.officers.length >= Math.min(3, quarry.stars) || metersBetween(positionOf(pose), positionOf(quarry.pose)) > DEPLOY_M || Math.abs(pose.elevationM - quarry.pose.elevationM) > BUST_HEIGHT_M) return;
    this.foot.deploy(car.id, pose, positionOf(quarry.pose), world);
  }

  private newCar(): Vehicle {
    return { id: this.nextId(), kind: 'police', paint: getVehicle('police').paints[0]!, loaded: false, wear: 0 };
  }

  /** Could the player see something standing here? What appears or vanishes must not. */
  private inView({ pose, viewBearing }: Quarry, at: LngLat, world: Pick<World, 'sight'>): boolean {
    if (viewBearing === null) return false;
    const here = positionOf(pose);
    const distance = metersBetween(here, at);
    if (distance < NEVER_UNSEEN_M) return true;
    return Math.abs(bearingDelta(viewBearing, bearingBetween(here, at))) <= VIEW_HALF_DEG && world.sight(here, at) >= distance - 4;
  }

  /**
   * Somewhere on a street nearby that the player cannot see, facing them. Null when every street is in plain view: then nobody
   * comes yet. Nearby is near what the police know: while nobody sees the player, that is where they were last seen.
   */
  private ambush(quarry: Quarry, world: World): GeoScooterState | null {
    const here = quarry.seen ? positionOf(quarry.pose) : (quarry.lastSeen ?? positionOf(quarry.pose));
    const spot = world.roads.randomSpot(here, SPAWN_MIN_M, SPAWN_MAX_M, () => world.random(), ({ at, segment }) => !segment.bridge && !this.inView(quarry, at, world));
    if (!spot) return null;
    const { segment, at } = spot;
    const towards = Math.abs(bearingDelta(segment.bearingDeg, bearingBetween(at, here))) <= 90 ? segment.bearingDeg : segment.bearingDeg + 180;
    return { ...createScooter(at, towards, world.ground(at[0], at[1], quarry.pose.elevationM) ?? quarry.pose.elevationM), speedMs: 8 };
  }

  /** Two cruisers nose to tail across the street the player is heading down, set up where they cannot see it happen. */
  private blockRoad(quarry: Quarry, world: World): boolean {
    const { pose, onFoot } = quarry;
    if (onFoot || pose.speedMs < 9 || this.cruisers.some((c) => c.role === 'block') || this.cruisers.length >= 6) return false;
    const here = positionOf(pose);
    const ahead = travel(here, pose.bearingDeg, ROADBLOCK_AHEAD_M + pose.speedMs * 2);
    const spot = world.roads.randomSpot(ahead, 0, 70, () => world.random(), ({ at, segment }) => !segment.bridge && segment.widthM >= 5 && segment.lengthM > 12 && !this.inView(quarry, at, world));
    if (!spot) return false;
    const { segment, at } = spot;
    const elevationM = world.ground(at[0], at[1], pose.elevationM) ?? pose.elevationM;
    const { halfLengthM, handling } = getVehicle('police');
    for (const side of [-1, 1]) {
      const across = segment.bearingDeg + 90;
      const stood = world.obstacles(at, travel(at, across, side * (halfLengthM + 0.15)), elevationM, handling.clearanceM).at;
      const cruiser = this.recruit(this.newCar(), createScooter(stood, across + (side < 0 ? 180 : 0), world.ground(stood[0], stood[1], elevationM) ?? elevationM), 'block');
      cruiser.holdS = 14;
    }
    return true;
  }

  /** The officer riding along opens fire when it has come to that, the player is in range, and there is a line to them. */
  private aim(c: Cruiser, dt: number, { pose, stars }: Quarry, world: World): PoliceShot | null {
    c.shotS -= dt;
    if (stars < GUNFIRE_STARS || c.stunS > 0 || c.shotS > 0 || this.volleyS > 0 || this.inSightS < WARNING_S) return null;
    const from = positionOf(c.pose);
    const at = positionOf(pose);
    const distanceM = metersBetween(from, at);
    if (distanceM > GUN_RANGE_M || distanceM < 2 || Math.abs(c.pose.elevationM - pose.elevationM) > 12 || world.sight(from, at) < distanceM - 2) return null;
    c.shotS = (0.9 + world.random() * 1.1) * (stars >= 5 ? 0.65 : stars >= 4 ? 0.8 : 1);
    this.volleyS = VOLLEY_S[clamp(stars - GUNFIRE_STARS, 0, 2)]!;
    return { from, fromM: c.pose.elevationM + 1.25, distanceM };
  }

  private drive(c: Cruiser, dt: number, quarry: Quarry, world: World): void {
    const { handling } = getVehicle('police');
    c.stunS = Math.max(0, c.stunS - dt);
    c.slowS = Math.max(0, c.slowS - dt);
    if (isKnocked(c.knock)) {
      const slid = applyKnock(c.pose, c.knock, dt, world, handling.clearanceM);
      c.pose = slid.pose;
      c.knock = slid.knock;
    }

    const at = positionOf(c.pose);
    const player = positionOf(quarry.pose);
    const distance = metersBetween(at, player);
    // Gone for good, and nobody is looking: off the books, without a puff of smoke.
    if (distance > LOST_M && !this.inView(quarry, at, world)) {
      this.remove(c);
      return;
    }
    const speed = c.pose.speedMs;
    const rolling = quarry.pose.speedMs > ROLLING_MS && !quarry.onFoot;
    let input: ScooterInput;
    let top = handling.topSpeedMs;
    if (c.stunS > 0 || distance > LOST_M || this.foot.isOut(c.car.id)) {
      input = { throttle: 0, brake: speed > 0.1 ? 0.5 : 0, steer: 0, boost: false, hop: false };
    } else if (c.role === 'block' && this.holding(c, dt, quarry, distance, world)) {
      input = { throttle: 0, brake: Math.abs(speed) > 0.1 ? 1 : 0, steer: 0, boost: false, hop: false, handbrake: true };
    } else if (c.reverseS > 0) {
      // Back out with the wheel hard over, so the nose comes round to where it needs to go.
      c.reverseS -= dt;
      input = { throttle: 0, brake: 1, steer: c.reverseSteer, boost: false, hop: false };
    } else {
      const { goal, target } = this.nextGoal(c, dt, quarry, distance, world);
      const aim = bearingDelta(c.pose.bearingDeg, bearingBetween(at, goal));
      // Fast enough to be a threat to whatever the player is in, never impossible to shake. Interceptors come with four stars.
      const keen = 0.84 + 0.035 * quarry.stars + (quarry.stars >= 4 ? 0.05 : 0);
      const level = clamp(quarry.stars, 1, MAX_STARS) - 1;
      const stamina = 1 - (1 - TIRED) * clamp((this.chaseS - FRESH_S[level]!) / TIRING_S, 0, 1);
      const pace = Math.min(clamp(quarry.topSpeedMs * keen, 9, handling.boostSpeedMs), STREET_PACE_MS[level]!) * stamina * (c.slowS > 0 ? 0.5 : 1);
      const turning = (Math.abs(aim) > 70 ? 5 : Math.abs(aim) > 30 ? 10 : Infinity) * CORNERING[level]! * stamina;
      // Pull up alongside a player who has stopped instead of driving over them; one who runs gets rammed off the road.
      const ahead = this.cruisers.filter((o) => o !== c && o.stunS === 0 && o.role !== 'block' && metersBetween(positionOf(o.pose), player) < distance).length;
      const ramming = rolling && quarry.seen && !quarry.onFoot && quarry.stars >= PIT_STARS && c.role === 'chase' && ahead < quarry.stars - PIT_STARS + 1;
      const gapM = quarry.onFoot && quarry.seen ? DROP_OFF_M : PULL_UP_M + (quarry.seen ? ahead * HANG_BACK_M : 0);
      const lead = rolling ? quarry.pose.speedMs + (ramming ? RAM_MS : 0) : 0;
      // How far there is still to go: to the player, or to where the search is headed. Never to the next corner
      // of the route, or a cruiser pulls up short of it and waits there for ever.
      const toGoal = quarry.seen ? distance : metersBetween(at, target);
      const arriving = lead + Math.sqrt(2 * ARRIVAL_DECEL * Math.max(0, toGoal - (ramming ? 0 : gapM)));
      // A flanker that has got in front slows the whole procession down.
      const boxing = c.role === 'flank' && rolling && quarry.seen && distance < 22 && Math.abs(bearingDelta(quarry.pose.bearingDeg, bearingBetween(player, at))) < 50 ? quarry.pose.speedMs * 0.55 : Infinity;
      const wanted = Math.min(pace, turning, arriving, boxing);
      top = Math.max(pace, 4);
      input = { throttle: speed < wanted ? 1 : 0, brake: speed > wanted + 0.8 || wanted < 0.5 ? (speed > 0.3 ? 0.8 : 0) : 0, steer: clamp(aim / 22, -1, 1), boost: false, hop: false };

      // Measured in ground covered: scraping along a wall has speed but gets nowhere.
      c.stuckS = toGoal > (quarry.onFoot ? DROP_OFF_M + 5 : gapM + 4.5) ? c.stuckS + dt : 0;
      if (c.stuckS === 0 || metersBetween(c.stuckAt, at) > PROGRESS_M) {
        if (c.stuckS > 0) c.stuckCount = 0;
        c.stuckS = 0;
        c.stuckAt = at;
      }
      if (c.stuckS > STUCK_S && this.unstick(c, quarry, world, aim, distance)) return;
    }
    c.pose = stepScooter(c.pose, input, dt, world.ground, world.obstacles, { ...handling, topSpeedMs: top });
  }

  /**
   * A roadblock stands until the player is past it and away, or it has stood long enough for nothing. Then it joins the chase if
   * the chase is short of cars. Otherwise it stays put and is gone once nobody looks: getting past one must not make the pack bigger.
   */
  private holding(c: Cruiser, dt: number, quarry: Quarry, distance: number, world: World): boolean {
    const { pose } = quarry;
    const passed = distance < 40 && Math.abs(bearingDelta(pose.bearingDeg, bearingBetween(positionOf(pose), positionOf(c.pose)))) > 100;
    c.holdS -= dt * (passed || distance > 260 ? 4 : distance > 120 ? 0.35 : 1);
    if (c.holdS > 0) return true;
    if (this.cruisers.filter(({ role }) => role !== 'block').length < cruisersFor(quarry.stars)) {
      c.role = 'chase';
      return false;
    }
    if (distance > 60 && !this.inView(quarry, positionOf(c.pose), world)) this.remove(c);
    return true;
  }

  /**
   * Where to steer for now, and where that leads: the player in the open, the streets to them otherwise,
   * and their last known whereabouts when nobody can see them.
   */
  private nextGoal(c: Cruiser, dt: number, quarry: Quarry, distance: number, world: World): { goal: LngLat; target: LngLat } {
    const at = positionOf(c.pose);
    const player = positionOf(quarry.pose);
    let target = player;
    if (!quarry.seen) {
      target = this.searching(c, dt, quarry, world) ?? player;
    } else if (quarry.pose.speedMs > ROLLING_MS && !quarry.onFoot) {
      // Flankers race for the street ahead; chasers go for a rear corner, which is where a car is turned round.
      if (c.role === 'flank') target = travel(player, quarry.pose.bearingDeg, clamp(distance * 0.6, 8, 60));
      else if (quarry.stars >= PIT_STARS && distance < 16) target = travel(travel(player, quarry.pose.bearingDeg + 180, 1.6), quarry.pose.bearingDeg + 90, c.car.id % 2 === 0 ? 0.9 : -0.9);
    }
    c.routeS -= dt;
    if (c.routeS <= 0) {
      c.routeS = 0.8 + world.random() * 0.4;
      const span = metersBetween(at, target);
      const open = span < 90 && world.sight(at, target) >= span - 1.5;
      c.path = open ? null : wayAlong(world.roads, at, c.pose.elevationM, target, c.pose.bearingDeg, quarry.pose.elevationM);
    }
    const { path } = c;
    if (!path) return { goal: target, target };
    const reach = 5 + Math.max(0, c.pose.speedMs) * 0.35;
    while (path.length > 1 && metersBetween(at, path[0]!) < reach) path.shift();
    return { goal: path[0] ?? target, target };
  }

  /** Nobody can see the player: go to where they were last seen, then comb the streets around it. */
  private searching(c: Cruiser, dt: number, { lastSeen }: Quarry, world: World): LngLat | null {
    if (!lastSeen) return null;
    const at = positionOf(c.pose);
    c.lookS -= dt;
    if (c.lookAt && (c.lookS <= 0 || metersBetween(at, c.lookAt) < 14)) c.lookAt = null;
    if (c.lookAt) return c.lookAt;
    if (metersBetween(at, lastSeen) > 26) return lastSeen;
    c.lookAt = world.roads.randomSpot(lastSeen, 30, SEARCH_RADIUS_M * 0.8, () => world.random(), ({ segment }) => !segment.bridge)?.at ?? null;
    c.lookS = 7;
    c.routeS = 0;
    return c.lookAt ?? lastSeen;
  }

  /**
   * Stuck: back out with the wheel over, further and the other way each time, until the nose is free.
   * A cruiser that cannot get out at all is quietly taken off the street, but only where the player
   * cannot see it go. Nothing is ever picked up and put down somewhere else. Returns true when it left.
   */
  private unstick(c: Cruiser, quarry: Quarry, world: World, aimDeg: number, distance: number): boolean {
    c.stuckS = 0;
    c.stuckCount += 1;
    c.routeS = 0;
    if (c.stuckCount > 3 && distance > 60 && !this.inView(quarry, positionOf(c.pose), world)) {
      this.remove(c);
      return true;
    }
    // Reversing with the wheel away from the goal swings the nose towards it: the first move of a three-point turn.
    const away = -Math.sign(aimDeg || 1);
    c.reverseSteer = c.stuckCount % 2 === 1 ? away : -away;
    c.reverseS = 0.9 + 0.5 * Math.min(3, c.stuckCount);
    return false;
  }
}

/** Metal on metal costs both sides: whoever rams, or is rammed, falls back for a moment, and a few hard ones put a cruiser out. The heavier the other, the fewer. */
export function shunt(cruiser: Pick<Cruiser, 'stunS' | 'damage' | 'slowS'>, closingMs: number, byKg: number): boolean {
  return hitCruiser(cruiser, clamp((closingMs - 3) / 8, 0, 1.2) * clamp(byKg / getVehicle('police').massKg, 0.3, 2.5), 0);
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
