/** Live traffic: vehicles that follow Porto's real streets around the player, queue, corner, honk and get out of the way. */
import { STALL_DAMAGE, STALL_SECONDS } from './combat';
import { bearingBetween, bearingDelta, clamp, createScooter, damp, metersBetween, standOnWheels, stepScooter, travel, wrapBearing, type GeoScooterState, type Impact } from './geoPhysics';
import { stepOnFoot } from './onFoot';
import { along, type RoadNode, type RoadSegment } from './roads';
import type { LngLat, VehicleId } from './types';
import { getVehicle, type Vehicle } from './vehicles';
import { NO_KNOCK, applyKnock, isKnocked, metresTo, positionOf, type Knock, type World } from './world';

const DEG = Math.PI / 180;

/** The mix on the road. Slot order, so even a small fleet has some of everything worth stealing. */
const FLEET: readonly VehicleId[] = [
  'taxi', 'scooter', 'armored', 'supercar', 'superbike', 'taxi', 'police', 'scooter',
  'taxi', 'supercar', 'scooter', 'taxi', 'superbike', 'armored', 'taxi', 'scooter',
];

const SPAWN_MIN_M = 70;
const SPAWN_MAX_M = 215;
/** Closer than this, a vehicle may only appear where the player is not looking. */
const OPEN_SPAWN_M = 170;
const RECYCLE_M = 270;
const ACCEL = 3.4;
const BRAKE = 9;
const PARKED_SHARE = 0.16;
const FLEE_SECONDS = 7;
/** A driver steers at a point this far up their lane, and further the faster they go: corners are driven round, not pivoted on. */
const CARROT_M = 5.5;
const CARROT_PER_MS = 0.32;
/** The tightest circle a car in traffic turns, and the one it turns round in at a dead end. */
const TURN_RADIUS_M = 4.2;
const U_TURN_RADIUS_M = 2.3;
const U_TURN_MS = 2.4;
/** Nobody at the wheel: a car rolls out against its engine, a bike goes down and grinds along on its side. */
const COAST_BRAKE = 0.3;
const SLIDE_BRAKE = 0.75;
const DROPPED_LEAN = 1.32;

interface Lane {
  segment: RoadSegment;
  /** Driving from `a` to `b`. */
  forward: boolean;
  /** Metres into the segment, in the direction of travel. */
  metres: number;
  next: { segment: RoadSegment; forward: boolean } | null;
}

export interface StreetVehicle {
  car: Vehicle;
  pose: GeoScooterState;
  /** Someone is at the wheel. */
  occupied: boolean;
  lane: Lane | null;
  knock: Knock;
  /** Metres right of the street's centre line. */
  offsetM: number;
  /** Share of the street's usual speed this driver keeps. */
  temper: number;
  stunS: number;
  damage: number;
  haltS: number;
  panicS: number;
  blockedS: number;
  /** While positive, the driver squeezes past whatever is in the way. */
  passS: number;
  honkS: number;
  /** A two-wheeler let go of at speed: on its side, and which side. 0 = upright. */
  dropped: number;
}

/** A driverless vehicle that has just run into something. */
export interface Crash {
  at: LngLat;
  elevationM: number;
  impact: Impact;
}

export interface Fleer {
  id: number;
  pose: GeoScooterState;
  leftS: number;
}

export interface TrafficContext {
  world: World;
  /** The player: the centre of the traffic, and something to stop for. */
  focus: Readonly<GeoScooterState>;
  /** Half the player's width on the road. */
  focusRadiusM: number;
  /** Where the camera looks; null = traffic may appear anywhere. */
  viewBearing: number | null;
}

export class Traffic {
  readonly vehicles: StreetVehicle[] = [];
  /** Drivers who have just lost their vehicle. */
  readonly fleers: Fleer[] = [];
  private spawnS = 0;
  /** Filling an empty city: nobody is watching yet. */
  private warmupS = 2.5;

  constructor(
    private readonly size: number,
    private readonly nextId: () => number,
  ) {}

  /** Start over around a new place. */
  reset(): void {
    this.vehicles.length = 0;
    this.fleers.length = 0;
    this.warmupS = 2.5;
  }

  remove(vehicle: StreetVehicle): void {
    const index = this.vehicles.indexOf(vehicle);
    if (index >= 0) this.vehicles.splice(index, 1);
  }

  /**
   * Leave a vehicle in the street with nobody in it. Whatever speed it had it keeps: a car rolls on,
   * wheels turning, until the road, its own drag or a wall stops it; a bike goes over and slides.
   */
  park(car: Vehicle, pose: GeoScooterState): StreetVehicle {
    const fast = Math.abs(pose.speedMs) > 4;
    const vehicle: StreetVehicle = { ...blank(car, { ...pose, steer: fast ? pose.steer : 0, impact: null }), dropped: fast && getVehicle(car.kind).open ? (pose.lean < 0 ? -1 : 1) : 0 };
    this.vehicles.push(vehicle);
    return vehicle;
  }

  /** Put a vehicle that was doing something else back into traffic. Parks it if there is no street here. */
  merge(car: Vehicle, pose: GeoScooterState, world: World): void {
    const spot = world.roads.nearest(positionOf(pose), 14);
    if (!spot) {
      this.park(car, pose);
      return;
    }
    const { segment, t } = spot;
    const forward = segment.oneway || Math.abs(bearingDelta(pose.bearingDeg, segment.bearingDeg)) <= 90;
    this.vehicles.push({
      ...blank(car, pose),
      occupied: true,
      lane: { segment, forward, metres: (forward ? t : 1 - t) * segment.lengthM, next: null },
    });
  }

  /** The driver bails out and runs. */
  eject(from: Readonly<GeoScooterState>, awayFrom: LngLat): void {
    const away = bearingBetween(awayFrom, positionOf(from));
    const at = travel(positionOf(from), away, 1.6);
    this.fleers.push({ id: this.nextId(), pose: createScooter(at, away, from.elevationM), leftS: FLEE_SECONDS });
  }

  step(dt: number, ctx: TrafficContext): { honks: LngLat[]; crashes: Crash[] } {
    const honks: LngLat[] = [];
    const crashes: Crash[] = [];
    if (!(dt > 0)) return { honks, crashes };
    this.recycle(dt, ctx);
    for (const vehicle of [...this.vehicles]) {
      if (this.drive(vehicle, dt, ctx)) honks.push(positionOf(vehicle.pose));
      const { impact } = vehicle.pose;
      if (impact && !vehicle.lane) crashes.push({ at: positionOf(vehicle.pose), elevationM: vehicle.pose.elevationM, impact });
    }
    for (const fleer of this.fleers) {
      fleer.leftS -= dt;
      const away = bearingBetween(positionOf(ctx.focus), positionOf(fleer.pose));
      const wobble = Math.sin(fleer.leftS * 2.1 + fleer.id) * 30;
      fleer.pose = stepOnFoot(fleer.pose, { moveX: 0, moveY: 1, viewBearing: away + wobble, sprint: true, jump: false, armed: true }, dt, ctx.world.ground, ctx.world.obstacles);
    }
    for (let i = this.fleers.length - 1; i >= 0; i -= 1) if (this.fleers[i]!.leftS <= 0) this.fleers.splice(i, 1);
    return { honks, crashes };
  }

  // --------------------------------------------------------------------- population

  private recycle(dt: number, { world, focus, viewBearing }: TrafficContext): void {
    const here = positionOf(focus);
    for (let i = this.vehicles.length - 1; i >= 0; i -= 1) {
      if (metersBetween(here, positionOf(this.vehicles[i]!.pose)) > RECYCLE_M) this.vehicles.splice(i, 1);
    }
    this.warmupS = Math.max(0, this.warmupS - (world.roads.isEmpty ? 0 : dt));
    this.spawnS -= dt;
    if (this.spawnS > 0 || world.roads.isEmpty) return;
    this.spawnS = this.warmupS > 0 ? 0.05 : 0.25;

    const kind = this.missingKind();
    if (!kind) return;
    const unseen = this.warmupS > 0 || viewBearing === null;
    const spot = world.roads.randomSpot(here, this.warmupS > 0 ? 22 : SPAWN_MIN_M, SPAWN_MAX_M, () => world.random(), ({ at, distanceM, segment }) => {
      if (segment.bridge || segment.lengthM < 4) return false;
      if (this.vehicles.some((other) => metersBetween(at, positionOf(other.pose)) < 13)) return false;
      if (unseen || distanceM > OPEN_SPAWN_M) return true;
      const aside = Math.abs(bearingDelta(viewBearing, bearingBetween(here, at)));
      return aside > 65 || world.sight(here, at) < distanceM - 4;
    });
    if (!spot) return;

    const { paints } = getVehicle(kind);
    const car: Vehicle = { id: this.nextId(), kind, paint: paints[Math.floor(world.random() * paints.length)]!, loaded: kind === 'armored', wear: 0 };
    const { segment, t, at } = spot;
    const forward = segment.oneway || world.random() < 0.5;
    const parked = kind !== 'armored' && world.random() < PARKED_SHARE;
    const elevationM = world.ground(at[0], at[1], focus.elevationM) ?? focus.elevationM;
    const pose = createScooter(at, forward ? segment.bearingDeg : segment.bearingDeg + 180, elevationM);
    if (parked) {
      const { halfWidthM, handling } = getVehicle(kind);
      const kerb = world.obstacles(at, travel(at, pose.bearingDeg + 90, Math.max(0, segment.widthM / 2 - halfWidthM + 0.4)), elevationM, handling.clearanceM);
      this.vehicles.push(blank(car, { ...pose, lng: kerb.at[0], lat: kerb.at[1] }));
      return;
    }
    this.vehicles.push({
      ...blank(car, { ...pose, speedMs: segment.speedMs * 0.7 }),
      occupied: true,
      lane: { segment, forward, metres: (forward ? t : 1 - t) * segment.lengthM, next: null },
      temper: 0.85 + world.random() * 0.3,
    });
  }

  /** The first slot of the fleet that nobody fills at the moment. */
  private missingKind(): VehicleId | null {
    const have = new Map<VehicleId, number>();
    for (const { car } of this.vehicles) have.set(car.kind, (have.get(car.kind) ?? 0) + 1);
    if (this.vehicles.length >= this.size) return null;
    for (const kind of FLEET.slice(0, this.size)) {
      const count = have.get(kind) ?? 0;
      if (count === 0) return kind;
      have.set(kind, count - 1);
    }
    return null;
  }

  // ------------------------------------------------------------------------ driving

  /** Returns true when the driver leans on the horn. */
  private drive(v: StreetVehicle, dt: number, ctx: TrafficContext): boolean {
    const { world } = ctx;
    const { handling, open } = getVehicle(v.car.kind);
    v.stunS = Math.max(0, v.stunS - dt);
    v.haltS = Math.max(0, v.haltS - dt);
    v.panicS = Math.max(0, v.panicS - dt);
    v.passS = Math.max(0, v.passS - dt);
    v.honkS = Math.max(0, v.honkS - dt);

    if (isKnocked(v.knock)) {
      const slid = applyKnock(v.pose, v.knock, dt, world, handling.clearanceM);
      v.pose = slid.pose;
      v.knock = slid.knock;
    }

    const { lane } = v;
    if (!lane) {
      this.coast(v, dt, world);
      return false;
    }

    lane.next ??= chooseTurn(lane, world.random());
    const stopped = v.stunS > 0 || v.haltS > 0;
    const blockedBy = stopped || v.passS > 0 ? null : this.obstacleAhead(v, ctx);
    let wanted = stopped ? 0 : lane.segment.speedMs * v.temper * (v.panicS > 0 ? 1.8 : 1);
    const remaining = lane.segment.lengthM - lane.metres;
    if (lane.next) {
      const turn = Math.abs(bearingDelta(headingOf(lane), headingOf(lane.next)));
      const cornering = turn > 60 ? 4 : turn > 25 ? 7 : Infinity;
      wanted = Math.min(wanted, Math.sqrt(cornering ** 2 + 2 * 4 * Math.max(0, remaining)));
    }
    const light = stopped || v.panicS > 0 ? null : (world.redLight?.(positionOf(v.pose), v.pose.bearingDeg) ?? null);
    if (light !== null) wanted = Math.min(wanted, Math.sqrt(2 * 4 * Math.max(0, light - getVehicle(v.car.kind).halfLengthM)));
    const walker = stopped || v.panicS > 0 ? null : (world.walkerAhead?.(positionOf(v.pose), v.pose.bearingDeg, 7 + v.pose.speedMs * 1.6) ?? null);
    if (walker !== null) wanted = Math.min(wanted, Math.sqrt(2 * 4 * Math.max(0, walker - getVehicle(v.car.kind).halfLengthM - 1.2)));
    if (blockedBy) wanted = Math.min(wanted, Math.max(0, (blockedBy.gapM - 2) * 1.1));

    let { speedMs } = v.pose;
    speedMs = speedMs < wanted ? Math.min(wanted, speedMs + ACCEL * dt) : Math.max(wanted, speedMs - BRAKE * dt);

    let honk = false;
    v.blockedS = blockedBy && speedMs < 0.6 ? v.blockedS + dt : 0;
    if (v.blockedS > 2 && blockedBy?.player && v.honkS === 0) {
      v.honkS = 5;
      honk = true;
    }
    if (v.blockedS > 6) {
      v.passS = 4;
      v.blockedS = 0;
    }

    // Keep right, as far as the houses allow; swing left to pass.
    const side = lane.segment.oneway ? 0 : lane.segment.widthM / 4;
    const offset = v.passS > 0 ? -Math.max(side, 1.8) : side;
    v.offsetM = damp(v.offsetM, offset, 1.8, dt);

    // The driver steers at a point up the lane and the car goes where its nose points. It is never put anywhere: it cannot slide
    // sideways, whatever the road does, and it finds its own way back after a shove.
    const before = positionOf(v.pose);
    const reverse = lane.next !== null && lane.next.segment === lane.segment;
    const doubling = reverse || Math.abs(bearingDelta(v.pose.bearingDeg, headingOf(lane))) > 115;
    if (doubling) speedMs = Math.min(speedMs, U_TURN_MS);
    const carrot = laneAt(lane, CARROT_M + speedMs * CARROT_PER_MS, v.offsetM, world, v.pose.elevationM, handling.clearanceM);
    const off = bearingDelta(v.pose.bearingDeg, bearingBetween(before, carrot));
    const swing = ((speedMs / (doubling ? U_TURN_RADIUS_M : TURN_RADIUS_M)) * dt) / DEG;
    // Turning round, always across the road: to the left, where there is the room to do it.
    const wanted180 = Math.abs(off) > 150 && v.offsetM >= 0 ? -Math.abs(off) : off;
    const turned = clamp(wanted180 * (1 - Math.exp(-9 * dt)), -swing, swing);
    const bearingDeg = wrapBearing(v.pose.bearingDeg + turned);
    const yawRate = (turned * DEG) / Math.max(dt, 1e-3);
    const [lng, lat] = travel(before, bearingDeg, speedMs * dt);

    // How far along its street that has brought it: the street does the counting, so a cut corner or a wide one costs nothing.
    for (let hops = 0; hops < 4; hops += 1) {
      const [east, north] = metresTo(along(lane.segment, lane.forward ? 0 : 1), [lng, lat]);
      const heading = headingOf(lane) * DEG;
      lane.metres = clamp(east * Math.sin(heading) + north * Math.cos(heading), lane.metres, lane.segment.lengthM);
      // Round the corner a lane's width early: the lane it is turning into starts that much before the crossing.
      const reach = Math.min(Math.abs(v.offsetM) + 1.2, lane.segment.lengthM * 0.5);
      if (lane.metres < lane.segment.lengthM - reach) break;
      const taken: Lane['next'] = lane.next ?? chooseTurn(lane, world.random());
      if (!taken) {
        // The street leaves the loaded city: hand this one back to be recycled.
        this.remove(v);
        return false;
      }
      lane.segment = taken.segment;
      lane.forward = taken.forward;
      lane.metres = 0;
      lane.next = null;
    }

    v.pose = {
      ...v.pose,
      lng,
      lat,
      bearingDeg,
      speedMs,
      ...standOnWheels(v.pose, [lng, lat], bearingDeg, speedMs, handling, dt, world.ground),
      steer: damp(v.pose.steer, clamp(off / 25, -1, 1), 8, dt),
      lean: open ? damp(v.pose.lean, clamp(Math.atan((speedMs * yawRate) / 9.81), -0.5, 0.5), 6, dt) : 0,
      slipDeg: 0,
      wheelSpin: v.pose.wheelSpin + (speedMs * dt) / handling.wheelRadiusM,
      distanceM: v.pose.distanceM + speedMs * dt,
      impact: null,
    };
    return honk;
  }

  /** Nobody at the wheel: roll out, run into things, and come to rest. */
  private coast(v: StreetVehicle, dt: number, world: World): void {
    const { handling } = getVehicle(v.car.kind);
    if (Math.abs(v.pose.speedMs) < 0.15 && v.pose.hopHeight === 0) {
      v.pose = { ...v.pose, speedMs: 0, slipDeg: damp(v.pose.slipDeg, 0, 6, dt), ...standOnWheels(v.pose, positionOf(v.pose), v.pose.bearingDeg, 0, handling, dt, world.ground), impact: null };
      if (v.dropped !== 0) v.pose = { ...v.pose, lean: v.dropped * DROPPED_LEAN };
      return;
    }
    const rolled = stepScooter(v.pose, { throttle: 0, brake: v.dropped !== 0 ? SLIDE_BRAKE : COAST_BRAKE, steer: 0, boost: false, hop: false }, dt, world.ground, world.obstacles, handling);
    // It only ever rolls out: brakes that would have put it in reverse just hold it.
    v.pose = { ...rolled, speedMs: Math.sign(rolled.speedMs) === Math.sign(v.pose.speedMs) ? rolled.speedMs : 0, lean: v.dropped !== 0 ? damp(v.pose.lean, v.dropped * DROPPED_LEAN, 9, dt) : rolled.lean };
  }

  /** The nearest thing in this driver's path, and the free road before it. */
  private obstacleAhead(v: StreetVehicle, { focus, focusRadiusM }: TrafficContext): { gapM: number; player: boolean } | null {
    const { halfLengthM, halfWidthM } = getVehicle(v.car.kind);
    const lookM = 6 + v.pose.speedMs * 1.5;
    const from = positionOf(v.pose);
    const forwardE = Math.sin(v.pose.bearingDeg * DEG);
    const forwardN = Math.cos(v.pose.bearingDeg * DEG);
    let best: { gapM: number; player: boolean } | null = null;
    const consider = (pose: Readonly<GeoScooterState>, radiusM: number, lengthM: number, player: boolean): void => {
      if (Math.abs(pose.elevationM - v.pose.elevationM) > 5) return;
      const [east, north] = metresTo(from, positionOf(pose));
      const ahead = east * forwardE + north * forwardN;
      const aside = Math.abs(east * forwardN - north * forwardE);
      const gapM = ahead - halfLengthM - lengthM;
      if (ahead <= 0 || gapM > lookM || aside > halfWidthM + radiusM + 0.35) return;
      if (!best || gapM < best.gapM) best = { gapM, player };
    };
    consider(focus, focusRadiusM, focusRadiusM, true);
    for (const other of this.vehicles) {
      if (other === v) continue;
      const turn = Math.abs(bearingDelta(v.pose.bearingDeg, other.pose.bearingDeg));
      // Oncoming traffic keeps to its side; at a crossing one of the two has right of way.
      if (other.occupied && (turn > 125 || (turn > 45 && v.car.id < other.car.id))) continue;
      const spec = getVehicle(other.car.kind);
      consider(other.pose, spec.halfWidthM, turn > 45 && turn < 135 ? spec.halfWidthM : spec.halfLengthM, false);
    }
    return best;
  }
}

function blank(car: Vehicle, pose: GeoScooterState): StreetVehicle {
  return { car, pose, occupied: false, lane: null, knock: NO_KNOCK, offsetM: 0, temper: 1, stunS: 0, damage: 0, haltS: 0, panicS: 0, blockedS: 0, passS: 0, honkS: 0, dropped: 0 };
}

/** A bullet or a bolt lands. Enough of it stalls the vehicle; the rest scares the driver. Returns true on a stall. */
export function hitStreetVehicle(vehicle: Pick<StreetVehicle, 'stunS' | 'damage' | 'panicS'>, damage: number, stunS: number): boolean {
  vehicle.damage += damage;
  vehicle.panicS = 6;
  if (stunS > 0) vehicle.stunS = Math.max(vehicle.stunS, stunS);
  if (vehicle.damage < STALL_DAMAGE) return stunS > 0;
  vehicle.damage = 0;
  vehicle.stunS = Math.max(vehicle.stunS, STALL_SECONDS);
  return true;
}

/** A point `metres` further down a lane's centre line, on into the street it turns into. */
function pointAlong(lane: Lane, metres: number): LngLat {
  const { segment, forward, next } = lane;
  const at = lane.metres + metres;
  if (at <= segment.lengthM || !next) {
    const share = clamp(at / segment.lengthM, 0, 1);
    const end = along(segment, forward ? share : 1 - share);
    // Past the end of the loaded city the street simply carries straight on.
    return at <= segment.lengthM ? end : travel(end, headingOf(lane), at - segment.lengthM);
  }
  const over = at - segment.lengthM;
  const share = clamp(over / next.segment.lengthM, 0, 1);
  const end = along(next.segment, next.forward ? share : 1 - share);
  return over <= next.segment.lengthM ? end : travel(end, headingOf(next), over - next.segment.lengthM);
}

/** The point a driver aims for: so far up the street, and so far right of its centre line, as far as the houses allow. */
function laneAt(lane: Lane, metres: number, offsetM: number, world: World, elevationM: number, clearanceM: number): LngLat {
  const centre = pointAlong(lane, metres);
  if (offsetM === 0) return centre;
  const { segment, next } = lane;
  const on = lane.metres + metres <= segment.lengthM || !next ? lane : next;
  const aside = travel(centre, headingOf(on) + 90, offsetM);
  return world.obstacles(centre, aside, elevationM, clearanceM).kept < 1 ? centre : aside;
}

function headingOf({ segment, forward }: { segment: RoadSegment; forward: boolean }): number {
  return forward ? segment.bearingDeg : wrapBearing(segment.bearingDeg + 180);
}

/** Where to go at the end of the street: mostly on, sometimes round the corner, back only from a dead end. */
function chooseTurn(lane: Pick<Lane, 'segment' | 'forward'>, roll: number): Lane['next'] {
  const { segment, forward } = lane;
  const node: RoadNode = forward ? segment.b : segment.a;
  const heading = headingOf(lane);
  const options = node.segments
    .filter((s) => s !== segment && (!s.oneway || s.a === node))
    .map((s) => {
      const option = { segment: s, forward: s.a === node };
      const turn = Math.abs(bearingDelta(heading, headingOf(option)));
      return { ...option, weight: turn > 150 ? 0.02 : turn > 100 ? 0.25 : turn > 45 ? 0.8 : 2.2 };
    });
  let pick = roll * options.reduce((sum, option) => sum + option.weight, 0);
  for (const option of options) {
    pick -= option.weight;
    if (pick <= 0) return { segment: option.segment, forward: option.forward };
  }
  return segment.oneway ? null : { segment, forward: !forward };
}
