/** Live traffic: vehicles that follow Porto's real streets around the player, queue, corner, honk and get out of the way. */
import { STALL_DAMAGE, STALL_SECONDS } from './combat';
import { bearingBetween, bearingDelta, clamp, createScooter, damp, metersBetween, offsetMeters, travel, wrapBearing, type GeoScooterState } from './geoPhysics';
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
  /** Metres it was pushed off its lane, east and north. */
  strayed: [east: number, north: number];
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

  /** Leave a vehicle standing in the street, rolling out whatever speed it had. */
  park(car: Vehicle, pose: GeoScooterState): StreetVehicle {
    const heading = pose.bearingDeg * DEG;
    const vehicle: StreetVehicle = {
      ...blank(car, { ...pose, speedMs: 0, steer: 0, lean: 0, pitch: 0, slipDeg: 0, hopHeight: 0, hopVel: 0 }),
      knock: { east: Math.sin(heading) * pose.speedMs, north: Math.cos(heading) * pose.speedMs, spin: 0 },
    };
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
      strayed: [...metresTo(spot.at, positionOf(pose))],
    });
  }

  /** The driver bails out and runs. */
  eject(from: Readonly<GeoScooterState>, awayFrom: LngLat): void {
    const away = bearingBetween(awayFrom, positionOf(from));
    const at = travel(positionOf(from), away, 1.6);
    this.fleers.push({ id: this.nextId(), pose: createScooter(at, away, from.elevationM), leftS: FLEE_SECONDS });
  }

  step(dt: number, ctx: TrafficContext): { honks: LngLat[] } {
    const honks: LngLat[] = [];
    this.recycle(dt, ctx);
    for (const vehicle of [...this.vehicles]) {
      if (this.drive(vehicle, dt, ctx)) honks.push(positionOf(vehicle.pose));
    }
    for (const fleer of this.fleers) {
      fleer.leftS -= dt;
      const away = bearingBetween(positionOf(ctx.focus), positionOf(fleer.pose));
      const wobble = Math.sin(fleer.leftS * 2.1 + fleer.id) * 30;
      fleer.pose = stepOnFoot(fleer.pose, { moveX: 0, moveY: 1, viewBearing: away + wobble, sprint: true, jump: false, armed: true }, dt, ctx.world.ground, ctx.world.obstacles);
    }
    for (let i = this.fleers.length - 1; i >= 0; i -= 1) if (this.fleers[i]!.leftS <= 0) this.fleers.splice(i, 1);
    return { honks };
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
    const car: Vehicle = { id: this.nextId(), kind, paint: paints[Math.floor(world.random() * paints.length)]!, loaded: kind === 'armored' };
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
      const before = positionOf(v.pose);
      const slid = applyKnock(v.pose, v.knock, dt, world.obstacles, handling.clearanceM);
      v.pose = slid.pose;
      v.knock = slid.knock;
      const [east, north] = metresTo(before, positionOf(v.pose));
      v.strayed = [v.strayed[0] + east, v.strayed[1] + north];
    }

    const { lane } = v;
    if (!lane) {
      const here = world.ground(v.pose.lng, v.pose.lat, v.pose.elevationM);
      if (here !== null) v.pose = { ...v.pose, elevationM: damp(v.pose.elevationM, here, 11, dt) };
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

    lane.metres += speedMs * dt;
    while (lane.metres >= lane.segment.lengthM) {
      const taken: Lane['next'] = lane.next ?? chooseTurn(lane, world.random());
      if (!taken) {
        // The street leaves the loaded city: hand this one back to be recycled.
        this.remove(v);
        return false;
      }
      lane.metres -= lane.segment.lengthM;
      lane.segment = taken.segment;
      lane.forward = taken.forward;
      lane.next = null;
    }

    const heading = headingOf(lane);
    const turned = bearingDelta(v.pose.bearingDeg, heading) * (1 - Math.exp(-(1.5 + speedMs * 0.55) * dt));
    const bearingDeg = wrapBearing(v.pose.bearingDeg + turned);
    const yawRate = (turned * DEG) / Math.max(dt, 1e-3);
    const { segment } = lane;
    const share = lane.metres / segment.lengthM;
    const rail = along(segment, lane.forward ? share : 1 - share);

    // Keep right, as far as the houses allow; swing left to pass.
    const side = segment.oneway ? 0 : segment.widthM / 4;
    let offset = v.passS > 0 ? -Math.max(side, 1.8) : side;
    if (offset !== 0 && world.obstacles(rail, travel(rail, bearingDeg + 90, offset), v.pose.elevationM, handling.clearanceM).kept < 1) offset = 0;
    v.offsetM = damp(v.offsetM, offset, 1.8, dt);
    v.strayed = [damp(v.strayed[0], 0, 0.9, dt), damp(v.strayed[1], 0, 0.9, dt)];
    const [lng, lat] = offsetMeters(travel(rail, bearingDeg + 90, v.offsetM), v.strayed[0], v.strayed[1]);

    const near = v.pose.elevationM;
    const here = world.ground(lng, lat, near);
    const ahead = world.ground(...travel([lng, lat], bearingDeg, 4), near);
    const grade = here !== null && ahead !== null ? damp(v.pose.grade, clamp((ahead - here) / 4, -0.32, 0.32), 6, dt) : v.pose.grade;
    v.pose = {
      ...v.pose,
      lng,
      lat,
      bearingDeg,
      speedMs,
      grade,
      elevationM: here === null ? near : damp(near + grade * speedMs * dt, here, 10, dt),
      steer: damp(v.pose.steer, clamp(bearingDelta(bearingDeg, heading) / 25, -1, 1), 8, dt),
      lean: open ? damp(v.pose.lean, clamp(Math.atan((speedMs * yawRate) / 9.81), -0.5, 0.5), 6, dt) : 0,
      wheelSpin: v.pose.wheelSpin + (speedMs * dt) / handling.wheelRadiusM,
      distanceM: v.pose.distanceM + speedMs * dt,
    };
    return honk;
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
  return { car, pose, occupied: false, lane: null, knock: NO_KNOCK, strayed: [0, 0], offsetM: 0, temper: 1, stunS: 0, damage: 0, haltS: 0, panicS: 0, blockedS: 0, passS: 0, honkS: 0 };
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
