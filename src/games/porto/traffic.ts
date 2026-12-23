/** Live traffic: vehicles that follow Porto's real streets around the player, queue, corner, honk and get out of the way. */
import { STALL_DAMAGE, STALL_SECONDS } from './combat';
import { advance, bearingBetween, bearingDelta, clamp, createScooter, damp, metersBetween, standOnWheels, stepScooter, travel, wrapBearing, type GeoScooterState, type Handling, type Impact } from './geoPhysics';
import { stepOnFoot } from './onFoot';
import { along, type RoadNode, type RoadSegment } from './roads';
import type { LngLat, VehicleId } from './types';
import { footprintOverlap, getVehicle, type Vehicle } from './vehicles';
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

/** Two cars meeting need a street this wide between them; on anything narrower only one-way traffic goes. */
const TWO_WAY_M = 5.4;
/** Air a driver keeps between their mirrors and a house, and between them and whatever stands in the road. */
const WALL_GAP_M = 0.2;
const PASS_GAP_M = 0.3;
/** Bumpers and doors never come closer to each other than this under anyone's own steam. */
const BUMPER_GAP_M = 0.12;
/** Whether a car fits a street is looked at this often along it, and remembered for this long: houses arrive after streets do. */
const FIT_EVERY_M = 4;
const FIT_MEMORY_S = 12;
/** Drivers in traffic mind their front corners more than a player has to. */
const NOSE_ROOM_M = 0.35;
/** Nobody drives into a street that is over within so many corners, unless there is no other. */
const LOOK_ON = 4;
/** Nose to nose with another driver, or against a wall, for this long: one of them backs up, for as long as this. */
const GIVE_WAY_S = 1.6;
/** Behind a player who just stands there: this long with a hand on the horn, then round them. */
const PLAYER_PATIENCE_S = 6;
const BACK_UP_S = 1.7;
const BACK_UP_MS = 1.8;
/** Nobody looks: a car that has got nowhere for this long has turned off somewhere. */
const LOST_PATIENCE_S = 9;
/** Cars are left at the kerb this far from the next corner, with the outer wheels this far up on the pavement. */
const PARK_CORNER_M = 9;
const PARK_ON_KERB_M = 0.4;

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
  /** Seconds since it last got anywhere, though its driver wants to; and who is in the way, if it is another car. */
  blockedS: number;
  blockedBy: StreetVehicle | null;
  /** While positive, the driver has waited long enough for the player and goes round them, where there is room. */
  passS: number;
  /** Backing up to let somebody through, seconds left. */
  backS: number;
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
  private readonly running: Fleer[] = [];
  /** Others who have got out of a car, moved by somebody else: officers on foot. */
  alongside: readonly Pick<Fleer, 'id' | 'pose'>[] = [];
  private spawnS = 0;
  /** Filling an empty city: nobody is watching yet. */
  private warmupS = 2.5;
  private clock = 0;
  /** Which streets each size of vehicle fits, and until when that is believed. */
  private readonly fits = new WeakMap<RoadSegment, Map<number, { fits: boolean; until: number }>>();

  constructor(
    private readonly size: number,
    private readonly nextId: () => number,
  ) {}

  /** Everybody on foot in the road who is not one of the crowd. */
  get fleers(): readonly Pick<Fleer, 'id' | 'pose'>[] {
    return this.alongside.length === 0 ? this.running : [...this.running, ...this.alongside];
  }

  /** Start over around a new place. */
  reset(): void {
    this.vehicles.length = 0;
    this.running.length = 0;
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
    this.running.push({ id: this.nextId(), pose: createScooter(at, away, from.elevationM), leftS: FLEE_SECONDS });
  }

  step(dt: number, ctx: TrafficContext): { honks: LngLat[]; crashes: Crash[] } {
    const honks: LngLat[] = [];
    const crashes: Crash[] = [];
    if (!(dt > 0)) return { honks, crashes };
    this.clock += dt;
    this.recycle(dt, ctx);
    for (const vehicle of [...this.vehicles]) {
      if (this.drive(vehicle, dt, ctx)) honks.push(positionOf(vehicle.pose));
      const { impact } = vehicle.pose;
      if (impact && !vehicle.lane) crashes.push({ at: positionOf(vehicle.pose), elevationM: vehicle.pose.elevationM, impact });
    }
    for (const fleer of this.running) {
      fleer.leftS -= dt;
      const away = bearingBetween(positionOf(ctx.focus), positionOf(fleer.pose));
      const wobble = Math.sin(fleer.leftS * 2.1 + fleer.id) * 30;
      fleer.pose = stepOnFoot(fleer.pose, { moveX: 0, moveY: 1, viewBearing: away + wobble, sprint: true, jump: false, armed: true }, dt, ctx.world.ground, ctx.world.obstacles);
    }
    for (let i = this.running.length - 1; i >= 0; i -= 1) if (this.running[i]!.leftS <= 0) this.running.splice(i, 1);
    return { honks, crashes };
  }

  // --------------------------------------------------------------------- population

  private recycle(dt: number, { world, focus, viewBearing }: TrafficContext): void {
    const here = positionOf(focus);
    const unseen = (at: LngLat, distanceM: number): boolean => {
      if (this.warmupS > 0 || viewBearing === null || distanceM > OPEN_SPAWN_M) return true;
      return Math.abs(bearingDelta(viewBearing, bearingBetween(here, at))) > 65 || world.sight(here, at) < distanceM - 4;
    };
    for (let i = this.vehicles.length - 1; i >= 0; i -= 1) {
      const { pose, lane, blockedS, haltS, stunS } = this.vehicles[i]!;
      const at = positionOf(pose);
      const distanceM = metersBetween(here, at);
      const lost = lane !== null && blockedS > LOST_PATIENCE_S && haltS === 0 && stunS === 0 && distanceM > 30 && unseen(at, distanceM);
      if (distanceM > RECYCLE_M || lost) this.vehicles.splice(i, 1);
    }
    this.warmupS = Math.max(0, this.warmupS - (world.roads.isEmpty ? 0 : dt));
    this.spawnS -= dt;
    if (this.spawnS > 0 || world.roads.isEmpty) return;
    this.spawnS = this.warmupS > 0 ? 0.05 : 0.25;

    const kind = this.missingKind();
    if (!kind) return;
    const { paints, halfWidthM, halfLengthM } = getVehicle(kind);
    const spot = world.roads.randomSpot(here, this.warmupS > 0 ? 22 : SPAWN_MIN_M, SPAWN_MAX_M, () => world.random(), ({ at, t, distanceM, segment }) => {
      if (segment.bridge || segment.lengthM < 4 || !unseen(at, distanceM)) return false;
      if (Math.min(t, 1 - t) * segment.lengthM < Math.min(halfLengthM, segment.lengthM * 0.3)) return false;
      if (this.vehicles.some((other) => metersBetween(at, positionOf(other.pose)) < 13)) return false;
      return this.fitsIn(segment, kind, world, focus.elevationM) && this.leadsOn(segment, segment.b, kind, world, focus.elevationM) && (segment.oneway || this.leadsOn(segment, segment.a, kind, world, focus.elevationM));
    });
    if (!spot) return;

    const car: Vehicle = { id: this.nextId(), kind, paint: paints[Math.floor(world.random() * paints.length)]!, loaded: kind === 'armored', wear: 0 };
    const { segment, t, at } = spot;
    const forward = segment.oneway || world.random() < 0.5;
    const parked = kind !== 'armored' && world.random() < PARKED_SHARE;
    const elevationM = world.ground(at[0], at[1], focus.elevationM) ?? focus.elevationM;
    const pose = createScooter(at, forward ? segment.bearingDeg : segment.bearingDeg + 180, elevationM);
    if (parked) {
      const kerbM = segment.widthM / 2 - halfWidthM + PARK_ON_KERB_M;
      const kerb = travel(at, pose.bearingDeg + 90, kerbM);
      // Along a straight kerb with nothing in the way; whoever finds no such place drives on.
      const room = Math.min(t, 1 - t) * segment.lengthM > PARK_CORNER_M && segment.widthM - (kerbM - segment.widthM / 2 + halfWidthM) >= halfWidthM * 4;
      const free = [-halfLengthM, 0, halfLengthM].every((ahead) => {
        const beside = travel(kerb, pose.bearingDeg, ahead);
        return world.obstacles(travel(at, pose.bearingDeg, ahead), beside, elevationM, halfWidthM + WALL_GAP_M).kept === 1;
      });
      if (room && free) {
        const stood = { ...pose, lng: kerb[0], lat: kerb[1], elevationM: world.ground(kerb[0], kerb[1], elevationM) ?? elevationM };
        if (!this.vehicles.some((other) => footprintOverlap(kind, stood, other.car.kind, other.pose, 0.8) > 0)) this.vehicles.push(blank(car, stood));
        return;
      }
    }
    const side = laneOffset(segment);
    const [lng, lat] = travel(at, pose.bearingDeg + 90, side);
    this.vehicles.push({
      ...blank(car, { ...pose, lng, lat, elevationM: world.ground(lng, lat, elevationM) ?? elevationM, speedMs: segment.speedMs * 0.7 }),
      occupied: true,
      lane: { segment, forward, metres: (forward ? t : 1 - t) * segment.lengthM, next: null },
      offsetM: side,
      temper: 0.85 + world.random() * 0.3,
    });
  }

  /**
   * Does a vehicle get through this street without folding its mirrors in? Old Porto has lanes the map calls streets,
   * and houses that stand further out than the map thinks the kerb is: drivers know them, and take another way.
   */
  private fitsIn(segment: RoadSegment, kind: VehicleId, world: World, nearM: number): boolean {
    const { halfWidthM } = getVehicle(kind);
    const known = this.fits.get(segment)?.get(halfWidthM);
    if (known && known.until > this.clock) return known.fits;
    const fits = this.looksWideEnough(segment, halfWidthM, world, nearM);
    const byWidth = this.fits.get(segment) ?? new Map<number, { fits: boolean; until: number }>();
    byWidth.set(halfWidthM, { fits, until: this.clock + FIT_MEMORY_S * (0.8 + world.random() * 0.4) });
    this.fits.set(segment, byWidth);
    return fits;
  }

  /** Is there a way on from the far end of a street, or is it a yard that the map gives a name? */
  private leadsOn(segment: RoadSegment, far: RoadNode, kind: VehicleId, world: World, nearM: number): boolean {
    let [from, node] = [segment, far];
    for (let hops = 0; hops < LOOK_ON; hops += 1) {
      const exits = node.segments.filter((s) => s !== from && (!s.oneway || s.a === node) && this.fitsIn(s, kind, world, nearM));
      if (exits.length === 0) return false;
      if (exits.length > 1) return true;
      from = exits[0]!;
      node = from.a === node ? from.b : from.a;
    }
    return true;
  }

  private looksWideEnough(segment: RoadSegment, halfWidthM: number, world: World, nearM: number): boolean {
    if (!segment.oneway && segment.widthM < TWO_WAY_M) return false;
    if (segment.bridge) return true;
    const reach = laneOffset(segment) + halfWidthM + WALL_GAP_M;
    const pieces = Math.max(1, Math.round(segment.lengthM / FIT_EVERY_M));
    let elevationM = nearM;
    for (let i = 0; i <= pieces; i += 1) {
      const at = along(segment, i / pieces);
      elevationM = world.ground(at[0], at[1], elevationM) ?? elevationM;
      for (const side of [-90, 90]) if (world.obstacles(at, travel(at, segment.bearingDeg + side, reach), elevationM, 0.05).kept < 1) return false;
    }
    return true;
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
    const { handling, open, halfLengthM } = getVehicle(v.car.kind);
    v.stunS = Math.max(0, v.stunS - dt);
    v.haltS = Math.max(0, v.haltS - dt);
    v.panicS = Math.max(0, v.panicS - dt);
    v.backS = Math.max(0, v.backS - dt);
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

    lane.next ??= this.chooseTurn(v, lane, world);
    if (v.backS > 0 && v.stunS === 0) {
      this.backUp(v, dt, world);
      return false;
    }
    const stopped = v.stunS > 0 || v.haltS > 0;
    const side = laneOffset(lane.segment);
    const way = stopped ? { offsetM: side, gapM: Infinity, player: false, by: null } : this.wayAhead(v, lane, side, ctx);
    let wanted = stopped ? 0 : lane.segment.speedMs * v.temper * (v.panicS > 0 ? 1.8 : 1);
    const remaining = lane.segment.lengthM - lane.metres;
    if (lane.next) {
      const turn = Math.abs(bearingDelta(headingOf(lane), headingOf(lane.next)));
      const cornering = turn > 60 ? 4 : turn > 25 ? 7 : Infinity;
      wanted = Math.min(wanted, Math.sqrt(cornering ** 2 + 2 * 4 * Math.max(0, remaining)));
    }
    const light = stopped || v.panicS > 0 ? null : (world.redLight?.(positionOf(v.pose), v.pose.bearingDeg) ?? null);
    if (light !== null) wanted = Math.min(wanted, Math.sqrt(2 * 4 * Math.max(0, light - halfLengthM)));
    const walker = stopped || v.panicS > 0 ? null : (world.walkerAhead?.(positionOf(v.pose), v.pose.bearingDeg, 7 + v.pose.speedMs * 1.6) ?? null);
    if (walker !== null) wanted = Math.min(wanted, Math.sqrt(2 * 4 * Math.max(0, walker - halfLengthM - 1.2)));
    const waiting = light !== null || walker !== null;
    if (way.gapM < Infinity) wanted = Math.min(wanted, Math.max(0, (way.gapM - 2) * 1.1));
    // Past something standing in the road, at a pace that leaves the paint on.
    if (way.offsetM !== side) wanted = Math.min(wanted, 5);

    let { speedMs } = v.pose;
    speedMs = speedMs < wanted ? Math.min(wanted, Math.max(0, speedMs) + ACCEL * dt) : Math.max(wanted, speedMs - BRAKE * dt);
    // Keep right, as far as the houses allow, and swing out round whatever is parked there.
    v.offsetM = damp(v.offsetM, way.offsetM, 1.8, dt);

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

    // Houses and other cars are as solid to a driver in traffic as they are to the player.
    const step = advance(before, bearingDeg, speedMs * dt, v.pose.elevationM, world.obstacles, handling.clearanceM, { reachM: noseOf(handling), fromDeg: v.pose.bearingDeg, toDeg: bearingDeg });
    const [lng, lat] = step.at;
    const moved: GeoScooterState = { ...v.pose, lng, lat, bearingDeg, speedMs };
    const into = this.wouldHit(v, moved);
    const wedged = speedMs > 0.3 && step.kept < 0.5;
    v.blockedBy = into ?? way.by;
    const queueing = v.blockedBy !== null && v.blockedBy.lane !== null && this.headOfQueue(v) !== v && !wedged;
    const stuck = !stopped && !waiting && !queueing && (into !== null || wedged || (way.gapM < Infinity && speedMs < 0.6));
    v.blockedS = stuck ? v.blockedS + dt : Math.max(0, v.blockedS - dt * 2);
    if (into) {
      v.pose = { ...v.pose, speedMs: 0, steer: damp(v.pose.steer, 0, 8, dt), impact: null };
      this.giveWay(v);
      return false;
    }
    if (wedged) {
      speedMs = damp(speedMs, 0, 12, dt);
      this.giveWay(v);
    }
    let honk = false;
    if (v.blockedS > 2 && way.player && v.honkS === 0) {
      v.honkS = 5;
      honk = true;
    }
    if (v.blockedS > PLAYER_PATIENCE_S && way.player) v.passS = PLAYER_PATIENCE_S;

    // How far along its street that has brought it: the street does the counting, so a cut corner or a wide one costs nothing.
    for (let hops = 0; hops < 4; hops += 1) {
      const [east, north] = metresTo(along(lane.segment, lane.forward ? 0 : 1), [lng, lat]);
      const heading = headingOf(lane) * DEG;
      lane.metres = clamp(east * Math.sin(heading) + north * Math.cos(heading), lane.metres, lane.segment.lengthM);
      // Round the corner a lane's width early: the lane it is turning into starts that much before the crossing.
      const reach = Math.min(Math.abs(v.offsetM) + 1.2, lane.segment.lengthM * 0.5);
      if (lane.metres < lane.segment.lengthM - reach) break;
      const taken: Lane['next'] = lane.next ?? this.chooseTurn(v, lane, world);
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

    const yawRate = (turned * DEG) / Math.max(dt, 1e-3);
    const rolledM = step.movedM * Math.sign(speedMs);
    v.pose = {
      ...moved,
      speedMs,
      ...standOnWheels(v.pose, [lng, lat], bearingDeg, speedMs, handling, dt, world.ground),
      steer: damp(v.pose.steer, clamp(off / 25, -1, 1), 8, dt),
      lean: open ? damp(v.pose.lean, clamp(Math.atan((speedMs * yawRate) / 9.81), -0.5, 0.5), 6, dt) : 0,
      slipDeg: 0,
      wheelSpin: v.pose.wheelSpin + rolledM / handling.wheelRadiusM,
      distanceM: v.pose.distanceM + step.movedM,
      impact: null,
    };
    return honk;
  }

  /** Another vehicle this one would drive into, or further into, by moving there. */
  private wouldHit(v: StreetVehicle, moved: Readonly<GeoScooterState>): StreetVehicle | null {
    for (const other of this.vehicles) {
      if (other === v) continue;
      const depth = footprintOverlap(v.car.kind, moved, other.car.kind, other.pose, BUMPER_GAP_M);
      if (depth > 0 && depth > footprintOverlap(v.car.kind, v.pose, other.car.kind, other.pose, BUMPER_GAP_M) + 1e-4) return other;
    }
    return null;
  }

  /** Whoever everybody in this line is waiting for: themselves, when they are all waiting for each other. */
  private headOfQueue(v: StreetVehicle): StreetVehicle {
    let head = v;
    for (let hops = 0; hops < 8 && head.blockedBy; hops += 1) {
      head = head.blockedBy;
      if (head === v) return v;
    }
    return head;
  }

  /** Nose to nose, or nose to wall: somebody has to back up, and of drivers waiting for each other it is the last one to arrive. */
  private giveWay(v: StreetVehicle): void {
    if (v.blockedS < GIVE_WAY_S || v.backS > 0) return;
    // The ring of those in each other's way need not lead back to this one: everybody in it is asked once.
    const asked = new Set([v]);
    for (let other = v.blockedBy; other && !asked.has(other); other = other.blockedBy) {
      if (other.backS > 0) return;
      // Give them the chance first; when they cannot, it falls to the next.
      if (other.car.id > v.car.id && v.blockedS < GIVE_WAY_S * 2.5) return;
      asked.add(other);
    }
    v.backS = BACK_UP_S;
  }

  private backUp(v: StreetVehicle, dt: number, world: World): void {
    const { handling } = getVehicle(v.car.kind);
    const before = positionOf(v.pose);
    const speedMs = damp(v.pose.speedMs, -BACK_UP_MS, 4, dt);
    const { bearingDeg } = v.pose;
    const step = advance(before, bearingDeg, speedMs * dt, v.pose.elevationM, world.obstacles, handling.clearanceM, { reachM: noseOf(handling), fromDeg: bearingDeg, toDeg: bearingDeg });
    const moved: GeoScooterState = { ...v.pose, lng: step.at[0], lat: step.at[1], speedMs };
    if (this.wouldHit(v, moved) || step.kept < 0.5) {
      v.pose = { ...v.pose, speedMs: 0 };
      v.backS = 0;
      return;
    }
    if (v.lane) v.lane.metres = Math.max(0, v.lane.metres - step.movedM);
    v.pose = { ...moved, ...standOnWheels(v.pose, step.at, bearingDeg, speedMs, handling, dt, world.ground), steer: 0, wheelSpin: v.pose.wheelSpin - step.movedM / handling.wheelRadiusM, distanceM: v.pose.distanceM + step.movedM, impact: null };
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

  /**
   * What is in this driver's path, and how to go on: `offsetM` is where on the road to drive, which is to one side of whatever
   * stands there if there is room for that and nobody is coming; `gapM` the free road before whatever there is no way round.
   */
  private wayAhead(v: StreetVehicle, lane: Lane, side: number, { focus, focusRadiusM }: TrafficContext): { offsetM: number; gapM: number; player: boolean; by: StreetVehicle | null } {
    const { halfLengthM, halfWidthM } = getVehicle(v.car.kind);
    const lookM = 6 + v.pose.speedMs * 1.5;
    const from = positionOf(v.pose);
    const [forwardE, forwardN] = [Math.sin(v.pose.bearingDeg * DEG), Math.cos(v.pose.bearingDeg * DEG)];
    const heading = headingOf(lane) * DEG;
    const [laneE, laneN] = [Math.sin(heading), Math.cos(heading)];
    const start = along(lane.segment, lane.forward ? 0 : 1);
    /** Metres right of the middle of the street somebody is. */
    const across = (pose: Readonly<GeoScooterState>): number => {
      const [east, north] = metresTo(start, positionOf(pose));
      return east * laneN - north * laneE;
    };

    const standing: { gapM: number; low: number; high: number; player: boolean; by: StreetVehicle | null }[] = [];
    let best: { gapM: number; player: boolean; by: StreetVehicle | null } = { gapM: Infinity, player: false, by: null };
    let oncomingM = Infinity;
    const consider = (pose: Readonly<GeoScooterState>, wideM: number, longM: number, player: boolean, by: StreetVehicle | null, still: boolean): void => {
      if (Math.abs(pose.elevationM - v.pose.elevationM) > 5) return;
      const [east, north] = metresTo(from, positionOf(pose));
      const ahead = east * forwardE + north * forwardN;
      const gapM = ahead - halfLengthM - longM;
      if (ahead <= 0 || gapM > lookM + (still ? 8 : 0)) return;
      const aside = Math.abs(east * forwardN - north * forwardE);
      if (still) {
        const right = across(pose);
        const room = halfWidthM + wideM + PASS_GAP_M;
        if (Math.abs(right) < lane.segment.widthM / 2 + wideM + 1) standing.push({ gapM, low: right - room, high: right + room, player, by });
        return;
      }
      if (aside <= halfWidthM + wideM + 0.35 && gapM < best.gapM) best = { gapM, player, by };
    };
    consider(focus, focusRadiusM, focusRadiusM, true, null, Math.abs(focus.speedMs) < 0.5 && v.passS > 0);
    for (const other of this.vehicles) {
      if (other === v) continue;
      const turn = Math.abs(bearingDelta(v.pose.bearingDeg, other.pose.bearingDeg));
      const spec = getVehicle(other.car.kind);
      const [wide, long] = turn > 45 && turn < 135 ? [spec.halfLengthM, spec.halfWidthM] : [spec.halfWidthM, spec.halfLengthM];
      if (!other.lane || other.stunS > 0 || other.haltS > 0.5) {
        consider(other.pose, wide, long, false, null, Math.abs(other.pose.speedMs) < 0.5);
        continue;
      }
      if (turn > 125) {
        // Oncoming traffic keeps to its side; whoever wants to use that side waits for it.
        const [east, north] = metresTo(from, positionOf(other.pose));
        const ahead = east * forwardE + north * forwardN;
        if (ahead > -2 && ahead < 45 && Math.abs(east * forwardN - north * forwardE) < 9) oncomingM = Math.min(oncomingM, ahead);
        continue;
      }
      // At a crossing one of the two has right of way, unless the other already stands in it.
      if (turn > 45 && v.car.id < other.car.id && other.pose.speedMs > 1) continue;
      consider(other.pose, wide, long, false, other, false);
    }

    // Round what stands there, as close to the driver's own side as the road allows.
    const limit = lane.segment.widthM / 2 - halfWidthM + 0.1;
    const clear = (offsetM: number): boolean => standing.every(({ low, high }) => offsetM <= low + 1e-6 || offsetM >= high - 1e-6);
    let offsetM = side;
    if (!clear(side)) {
      const options = standing.flatMap(({ low, high }) => [low, high]).filter((at) => Math.abs(at) <= limit && clear(at)).sort((a, b) => Math.abs(a - side) - Math.abs(b - side));
      const way = options[0];
      const nearest = standing.filter(({ low, high }) => side > low && side < high).reduce((a, b) => (b.gapM < a.gapM ? b : a));
      const crosses = !lane.segment.oneway && way !== undefined && way - halfWidthM < 0.1 && oncomingM < 12 + nearest.gapM * 2.4;
      if (way !== undefined && !crosses) offsetM = way;
      // Until the car has moved over, what stands there is still in front of it.
      const beside = offsetM === side ? false : nearest.gapM > 1 || v.offsetM <= nearest.low + 0.25 || v.offsetM >= nearest.high - 0.25;
      if (!beside && nearest.gapM < best.gapM) best = { gapM: nearest.gapM, player: nearest.player, by: nearest.by };
    }
    return { offsetM, ...best };
  }

  /** Where to go at the end of the street: mostly on, sometimes round the corner, back only from a dead end. */
  private chooseTurn(v: StreetVehicle, lane: Pick<Lane, 'segment' | 'forward'>, world: World): Lane['next'] {
    const { segment, forward } = lane;
    const node: RoadNode = forward ? segment.b : segment.a;
    const heading = headingOf(lane);
    const exits = node.segments.filter((s) => s !== segment && (!s.oneway || s.a === node));
    const fitting = exits.filter((s) => this.fitsIn(s, v.car.kind, world, v.pose.elevationM));
    const through = fitting.filter((s) => this.leadsOn(s, s.a === node ? s.b : s.a, v.car.kind, world, v.pose.elevationM));
    const open = through.length > 0 ? through : fitting;
    const options = open.map((s) => {
      const option = { segment: s, forward: s.a === node };
      const turn = Math.abs(bearingDelta(heading, headingOf(option)));
      return { ...option, weight: turn > 150 ? 0.02 : turn > 100 ? 0.25 : turn > 45 ? 0.8 : 2.2 };
    });
    let pick = world.random() * options.reduce((sum, option) => sum + option.weight, 0);
    for (const option of options) {
      pick -= option.weight;
      if (pick <= 0) return { segment: option.segment, forward: option.forward };
    }
    return segment.oneway ? null : { segment, forward: !forward };
  }
}

function blank(car: Vehicle, pose: GeoScooterState): StreetVehicle {
  return { car, pose, occupied: false, lane: null, knock: NO_KNOCK, offsetM: 0, temper: 1, stunS: 0, damage: 0, haltS: 0, panicS: 0, blockedS: 0, blockedBy: null, passS: 0, backS: 0, honkS: 0, dropped: 0 };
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

const noseOf = ({ reachM }: Handling): number => (reachM > 0 ? reachM + NOSE_ROOM_M : 0);

/** Where in the street a driver keeps: right of its middle, or in it where everybody goes the same way. */
function laneOffset({ oneway, widthM }: RoadSegment): number {
  return oneway ? 0 : widthM / 4;
}

function headingOf({ segment, forward }: { segment: RoadSegment; forward: boolean }): number {
  return forward ? segment.bearingDeg : wrapBearing(segment.bearingDeg + 180);
}
