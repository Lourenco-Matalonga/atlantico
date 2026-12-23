/**
 * Vehicle simulation in real GPS coordinates. Pure: no scenery, no WebGL, no DOM.
 *
 * Bearings are compass degrees (0 = north, 90 = east), clockwise positive.
 * Heights are true metres above sea level.
 */
import type { LngLat } from './types';

const DEG = Math.PI / 180;
/** Porto's latitude: every metre-to-degree conversion is anchored here. */
export const PORTO_LAT = 41.15;
export const METERS_PER_DEG_LAT = 111_132;
export const METERS_PER_DEG_LNG = 111_320 * Math.cos(PORTO_LAT * DEG);

/** Greater Porto: Matosinhos to Gaia, the Atlantic to Campanhã. */
export const PORTO_BOUNDS = { west: -8.75, east: -8.5, south: 41.08, north: 41.22 } as const;
const EDGE_SOFTNESS_M = 220;

/** What makes one vehicle ride differently from another. */
export interface Handling {
  topSpeedMs: number;
  boostSpeedMs: number;
  reverseSpeedMs: number;
  driveAccel: number;
  boostAccel: number;
  brakeDecel: number;
  /** Tightest corner at walking pace. */
  turnRadiusM: number;
  /** Turn rate at full lock (rad/s) and how quickly speed takes it away. */
  yawRate: number;
  yawFalloff: number;
  /** Roll in a hard corner, radians. Two-wheelers lean in (+), car bodies roll out (-). */
  maxLean: number;
  /** Launch speed of a kerb hop; 0 = wheels stay on the ground. */
  hopSpeedMs: number;
  /** How far the tail steps out in a fast corner, degrees. */
  driftDeg: number;
  wheelRadiusM: number;
  /** How close the centre gets to a wall. */
  clearanceM: number;
  /** How far ahead of the centre, and behind it, the same holds: a car is longer than it is wide. */
  reachM: number;
  /** From the centre to the axles, and from the middle to the wheels on either side; 0 = in line. */
  halfBaseM: number;
  halfTrackM: number;
}

/** The classic 125: the baseline every other vehicle is tuned against. */
export const CLASSIC_SCOOTER: Handling = {
  topSpeedMs: 62 / 3.6,
  boostSpeedMs: 85 / 3.6,
  reverseSpeedMs: 3.2,
  driveAccel: 4.4,
  boostAccel: 6.6,
  brakeDecel: 9.5,
  turnRadiusM: 2.1,
  yawRate: 1.95,
  yawFalloff: 0.085,
  maxLean: 34 * DEG,
  hopSpeedMs: 3.3,
  driftDeg: 0,
  wheelRadiusM: 0.27,
  clearanceM: 0.7,
  reachM: 0,
  halfBaseM: 0.62,
  halfTrackM: 0,
};

const GRAVITY = 9.81;
const REVERSE_ACCEL = 3.2;
const HANDBRAKE_DECEL = 5.5;
const HOP_GRAVITY = 12;
/** Road falling away by more than this under the wheels is a drop, not a slope: the vehicle flies. */
const LEDGE_M = 0.7;
/** Granite setts hold a tyre this much worse than asphalt. */
export const COBBLE_GRIP = 0.78;
/** The longest stretch of time simulated in one call; a frame that took longer is a hitch, not motion. */
export const MAX_FRAME_S = 0.25;
/** With the rear wheels locked the nose swings this much faster than the car changes direction. */
const SLIDE_YAW = 2.1;
const SLIDE_TURN = 0.78;
/** How quickly rolling tyres pull the direction of travel round to where the nose points, per second. */
const BITE = 3.6;
const BITE_LOCKED = 0.45;
const BITE_POWER = 1.25;
/** Steering into the slide catches it. */
const COUNTER_BITE = 3.2;
/** Tyres going sideways eat speed: metres per second squared at a right angle. */
const SCRUB_DECEL = 7.5;
/** Past this the car has spun, and nobody holds a slide. */
export const MAX_SLIP_DEG = 62;
/** Steeper than any street, for whoever drives off one. */
const MAX_GRADE = 0.45;
const MAX_CAMBER = 0.3;
const MAX_STEP = 1 / 60;
/** The body on its springs: how stiff they are (radians per second), how well damped, how hard a damper pushes before it blows off, and how far it all travels. */
const SPRING_RATE = 13;
const SPRING_DAMPING = 0.75;
const DAMPER_MAX_MS2 = 95;
const SPRING_TRAVEL_M = 0.17;
/** Slower than this into something solid is a nudge, not a crash. */
const CRASH_MS = 2.2;
/** Less than this of the movement left means whatever it was stood in the way rather than alongside. */
const CRASH_KEPT = 0.75;
/** A bumper gives back this share of the blow, up to a walking pace or so. */
const RECOIL = 0.2;
const MAX_RECOIL_MS = 3.4;
/** A wall met flatter than this, and barely slowing the move, turns a vehicle along itself. */
const GLANCE_DEG = 38;
const GLANCE_KEPT = 0.55;

export interface ScooterInput {
  /** 0..1 */
  throttle: number;
  /** 0..1 — brakes, then reverses once stopped. */
  brake: number;
  /** -1 = full left, +1 = full right. */
  steer: number;
  boost: boolean;
  hop: boolean;
  /** Locks the rear wheels: sheds speed and swings the tail out. */
  handbrake?: boolean;
  /** How well the road holds the tyres: 1 on dry asphalt, less on granite setts. */
  grip?: number;
  /** Share of its power the motor still has; a wrecked one limps. Default 1. */
  power?: number;
}

export interface GeoScooterState {
  lng: number;
  lat: number;
  /** Compass bearing, [0, 360). */
  bearingDeg: number;
  /** Signed forward speed. */
  speedMs: number;
  /** Smoothed height of the road under the wheels. */
  elevationM: number;
  /** Rise over run along the bearing. Positive = climbing. */
  grade: number;
  /** Fall of the road from left to right under the wheels, radians. Positive = right side lower. */
  camber: number;
  /** Smoothed handlebar position, -1..1. */
  steer: number;
  /** Roll into the corner, radians. Positive = leaning right. */
  lean: number;
  /** Weight transfer, radians. Positive = nose up. */
  pitch: number;
  /** Height above the road during a kerb hop. */
  hopHeight: number;
  hopVel: number;
  /** Body angle beyond the direction of travel in a drift, degrees. Positive = nose to the right. */
  slipDeg: number;
  /** Total wheel rotation, radians. */
  wheelSpin: number;
  /** Odometer. */
  distanceM: number;
  /** How far the body rides above (+) or below (-) where its springs hold it, metres: `elevationM` is where the wheels are. */
  heaveM?: number;
  /** How fast that changes, and how fast the wheels were climbing in the last step; metres per second. */
  heaveMs?: number;
  climbMs?: number;
  /** What it crashed into during the last step, if anything. */
  impact?: Impact | null;
}

export interface Impact {
  kind: Obstruction;
  /** Speed straight into it. */
  speedMs: number;
  /** Unit, east and north, from the obstacle towards the vehicle. */
  normal: readonly [number, number];
}

/** Ground height at a point, or null while the terrain there is still loading. */
export type GroundSampler = (lng: number, lat: number, nearElevationM: number) => number | null;

/** What a body can run into. */
export type Obstruction = 'wall' | 'railing' | 'water' | 'tree' | 'lamp' | 'signal' | 'post' | 'pier';

export interface SlideResult {
  at: LngLat;
  /** Share of the movement that survived, 0..1. 1 = nothing in the way. */
  kept: number;
  /** What was in the way, and the direction from it to the body: unit, east and north. */
  hit?: { kind: Obstruction; normal: readonly [number, number] };
}

/** Moves a body from one point towards another, stopping or sliding along what is in the way. */
export type Obstacles = (from: LngLat, to: LngLat, elevationM: number, clearanceM?: number) => SlideResult;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Frame-rate independent exponential approach. */
export function damp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

export function wrapBearing(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** Shortest signed turn from one bearing to another, in (-180, 180]. */
export function bearingDelta(from: number, to: number): number {
  const delta = wrapBearing(to - from);
  return delta > 180 ? delta - 360 : delta;
}

/** The number on every speedometer: whole km/h, never negative, the same on the dashboard as in the corner of the screen. */
export function shownKmh(speedMs: number): number {
  return Math.round(Math.abs(speedMs) * 3.6);
}

export function kmh(speedMs: number): number {
  return Math.abs(speedMs) * 3.6;
}

/** Move a point by metres east and north. */
export function offsetMeters([lng, lat]: LngLat, east: number, north: number): LngLat {
  return [lng + east / METERS_PER_DEG_LNG, lat + north / METERS_PER_DEG_LAT];
}

/** Move a point along a compass bearing. */
export function travel(from: LngLat, bearingDeg: number, meters: number): LngLat {
  return offsetMeters(from, Math.sin(bearingDeg * DEG) * meters, Math.cos(bearingDeg * DEG) * meters);
}

export function metersBetween(a: LngLat, b: LngLat): number {
  return Math.hypot((b[0] - a[0]) * METERS_PER_DEG_LNG, (b[1] - a[1]) * METERS_PER_DEG_LAT);
}

export function bearingBetween(a: LngLat, b: LngLat): number {
  return wrapBearing(Math.atan2((b[0] - a[0]) * METERS_PER_DEG_LNG, (b[1] - a[1]) * METERS_PER_DEG_LAT) / DEG);
}

export function clampToPorto([lng, lat]: LngLat): LngLat {
  return [clamp(lng, PORTO_BOUNDS.west, PORTO_BOUNDS.east), clamp(lat, PORTO_BOUNDS.south, PORTO_BOUNDS.north)];
}

/**
 * An unloaded or empty elevation tile reads as exactly 0 m. Only believe sea level when the
 * scooter is already near it; anywhere else a hard zero means "not loaded yet".
 */
export function trustedElevation(raw: number | null, lastKnownM: number): number | null {
  if (raw === null || !Number.isFinite(raw)) return null;
  return raw === 0 && lastKnownM > 12 ? null : raw;
}

export function createScooter(at: LngLat, bearingDeg: number, elevationM = 0): GeoScooterState {
  const [lng, lat] = clampToPorto(at);
  return {
    lng,
    lat,
    bearingDeg: wrapBearing(bearingDeg),
    speedMs: 0,
    elevationM,
    grade: 0,
    camber: 0,
    steer: 0,
    lean: 0,
    pitch: 0,
    hopHeight: 0,
    hopVel: 0,
    slipDeg: 0,
    wheelSpin: 0,
    distanceM: 0,
  };
}

/** Turn rate at full lock, rad/s: tight at walking pace, calm at speed. */
function fullLockYawRate(speed: number, h: Handling): number {
  return Math.min(speed / h.turnRadiusM, h.yawRate / (1 + speed * h.yawFalloff));
}

/** Speed change along the road for one step: motor, brakes, drag and gravity. */
function nextSpeed(speed: number, input: ScooterInput, h: Handling, grade: number, dt: number): number {
  const throttle = input.boost && input.brake === 0 ? 1 : clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const slope = -GRAVITY * (grade / Math.hypot(1, grade));
  const grip = clamp(input.grip ?? 1, 0.3, 1);
  const power = clamp(input.power ?? 1, 0, 1);

  if (brake > 0) {
    if (speed > 0.05) return Math.max(0, speed - (h.brakeDecel * brake * grip - slope) * dt);
    return Math.max(-h.reverseSpeedMs * brake, speed - REVERSE_ACCEL * brake * dt);
  }
  if (input.handbrake && speed > 0.35) return Math.max(0, speed - (HANDBRAKE_DECEL * grip - slope) * dt);
  if (throttle > 0 && power > 0) {
    const top = (input.boost ? h.boostSpeedMs : h.topSpeedMs) * (0.45 + 0.55 * power);
    const ratio = Math.max(speed, 0) / top;
    // Past the limiter the motor drags the vehicle back down to its top speed.
    const pull = clamp(throttle - ratio * ratio, -1, 1);
    // Setts spin a wheel that asphalt would hold: only the push suffers, never the limiter.
    const drive = (input.boost ? h.boostAccel : h.driveAccel) * pull * (pull > 0 ? power * (0.55 + 0.45 * grip) : 1);
    return speed + (drive + slope) * dt;
  }
  // Coasting. A parked vehicle holds itself on any hill.
  const drag = 0.55 + 0.06 * Math.abs(speed) + 0.0035 * speed * speed;
  if (Math.abs(speed) < 0.35) return damp(speed, 0, 12, dt);
  const coasted = speed + (slope - Math.sign(speed) * drag) * dt;
  return Math.sign(coasted) === Math.sign(speed) ? coasted : 0;
}

/** Fades outward movement to nothing near the edge of Greater Porto. */
function edgeFactor(position: number, delta: number, min: number, max: number, metersPerDeg: number): number {
  if (delta === 0) return 1;
  const room = (delta > 0 ? max - position : position - min) * metersPerDeg;
  return clamp(room / EDGE_SOFTNESS_M, 0, 1);
}

export interface Step {
  at: LngLat;
  movedM: number;
  /** Share of the movement that walls let through, 0..1. */
  kept: number;
  hit?: SlideResult['hit'];
  /** True where the city runs out. */
  atEdge: boolean;
}

/**
 * One stride or wheel-turn across the map: walls slide it, the edge of the city slows it.
 *
 * @param body set for one longer than it is wide, which is stopped by its nose and tail as well
 */
export function advance(from: LngLat, headingDeg: number, metres: number, heightM: number, obstacles: Obstacles | null, clearanceM: number, body: LongBody | null = null): Step {
  const heading = headingDeg * DEG;
  const dLng = (Math.sin(heading) * metres) / METERS_PER_DEG_LNG;
  const dLat = (Math.cos(heading) * metres) / METERS_PER_DEG_LAT;
  const fx = edgeFactor(from[0], dLng, PORTO_BOUNDS.west, PORTO_BOUNDS.east, METERS_PER_DEG_LNG);
  const fy = edgeFactor(from[1], dLat, PORTO_BOUNDS.south, PORTO_BOUNDS.north, METERS_PER_DEG_LAT);
  const to = clampToPorto([from[0] + dLng * fx, from[1] + dLat * fy]);
  const past: SlideResult = obstacles && metres !== 0 ? slideLong(from, to, heightM, obstacles, clearanceM, body) : { at: to, kept: 1 };
  return { ...past, movedM: metersBetween(from, past.at), atEdge: fx < 1 || fy < 1 };
}

export interface LongBody {
  /** From the centre to the bumpers, less the clearance. */
  reachM: number;
  /** Which way it points before and after the move: turning swings the nose into things. */
  fromDeg: number;
  toDeg: number;
}

/** Slide a row of three circles, centre first. Whatever stops one of them moves them all. */
function slideLong(from: LngLat, to: LngLat, heightM: number, obstacles: Obstacles, clearanceM: number, body: LongBody | null): SlideResult {
  let result = obstacles(from, to, heightM, clearanceM);
  if (!body || body.reachM === 0) return result;
  const { reachM, fromDeg, toDeg } = body;
  // Twice, because clearing the nose may push the tail into something.
  for (let round = 0; round < 2; round += 1) {
    let clear = true;
    for (const ahead of [reachM, -reachM]) {
      const [here, goal] = [travel(from, fromDeg, ahead), travel(result.at, toDeg, ahead)];
      const past = obstacles(here, goal, heightM, clearanceM);
      const [east, north] = [(past.at[0] - goal[0]) * METERS_PER_DEG_LNG, (past.at[1] - goal[1]) * METERS_PER_DEG_LAT];
      if (Math.abs(east) + Math.abs(north) < 1e-4) continue;
      clear = false;
      const at = offsetMeters(result.at, east, north);
      result = past.kept < result.kept ? { ...past, at } : { ...result, at };
    }
    if (clear) return result;
  }
  // Wedged: the centre itself may never be pushed through a wall.
  const centre = obstacles(from, result.at, heightM, clearanceM);
  return centre.kept < 1 ? { ...result, at: from, kept: 0 } : result;
}

/**
 * How a vehicle stands on the ground: every wheel feels for the road, the body rests on all of them,
 * and nothing is ever below the surface. Falling behind a crest is eased; climbing is not.
 */
export function standOnWheels(s: Readonly<GeoScooterState>, at: LngLat, bearingDeg: number, speedMs: number, { halfBaseM, halfTrackM }: Handling, dt: number, ground: GroundSampler): Pick<GeoScooterState, 'elevationM' | 'grade' | 'camber'> & { dropM?: number } {
  const feel = (ahead: number, aside: number): number | null => {
    const axle = travel(at, bearingDeg, ahead);
    return ground(...(aside === 0 ? axle : travel(axle, bearingDeg + 90, aside)), s.elevationM);
  };
  const { elevationM, grade, camber } = s;
  const centre = feel(0, 0);
  const wheels = halfTrackM === 0 ? [feel(halfBaseM, 0), feel(halfBaseM, 0), feel(-halfBaseM, 0), feel(-halfBaseM, 0)] : [feel(halfBaseM, -halfTrackM), feel(halfBaseM, halfTrackM), feel(-halfBaseM, -halfTrackM), feel(-halfBaseM, halfTrackM)];
  if (centre === null || wheels.some((height) => height === null)) return { elevationM, grade, camber };
  const [fl, fr, rl, rr] = wheels as [number, number, number, number];
  const rise = clamp((fl + fr - rl - rr) / (4 * halfBaseM), -MAX_GRADE, MAX_GRADE);
  const fall = halfTrackM === 0 ? 0 : clamp((fl + rl - fr - rr) / (4 * halfTrackM), -MAX_CAMBER, MAX_CAMBER);
  const floor = Math.max(centre, (fl + fr + rl + rr) / 4);
  // Off the edge of a quay, a stair or a bridge that ended: the road is suddenly far below, and the fall is a fall.
  if (elevationM - floor > LEDGE_M && elevationM - Math.max(fl, fr, rl, rr) > LEDGE_M) return { elevationM: floor, grade: damp(grade, 0, 6, dt), camber: damp(camber, 0, 6, dt), dropM: elevationM - floor };
  return {
    elevationM: Math.max(floor, damp(elevationM + rise * speedMs * dt, floor, 32, dt)),
    grade: damp(grade, rise, 32, dt),
    camber: damp(camber, Math.atan(fall), 26, dt),
  };
}

/**
 * The wheels take a kerb or a joint in the road at once; the body above them does not. It is thrown off its springs by as much
 * as the wheels were lifted, and settles again within a third of a second. On a steady climb it rides where it always does.
 */
export function rideSprings(s: Pick<GeoScooterState, 'heaveM' | 'heaveMs' | 'climbMs'>, liftM: number, dt: number): { heaveM: number; heaveMs: number; climbMs: number } {
  const climbMs = liftM / dt;
  const heaveMs = (s.heaveMs ?? 0) - (climbMs - (s.climbMs ?? climbMs));
  const heaveM = s.heaveM ?? 0;
  const damper = clamp(-2 * SPRING_DAMPING * SPRING_RATE * heaveMs, -DAMPER_MAX_MS2, DAMPER_MAX_MS2);
  const speed = heaveMs + (damper - SPRING_RATE * SPRING_RATE * heaveM) * dt;
  const next = heaveM + speed * dt;
  // On the bump stops the body goes where the wheels go.
  if (Math.abs(next) > SPRING_TRAVEL_M) return { heaveM: Math.sign(next) * SPRING_TRAVEL_M, heaveMs: 0, climbMs };
  return { heaveM: next, heaveMs: speed, climbMs };
}

function substep(s: GeoScooterState, input: ScooterInput, h: Handling, dt: number, ground: GroundSampler, obstacles: Obstacles | null): GeoScooterState {
  const airborne = s.hopHeight > 0 || s.hopVel > 0;
  const steer = damp(s.steer, clamp(input.steer, -1, 1), 9, dt);
  const grip = clamp(input.grip ?? 1, 0.3, 1);
  const drifts = h.driftDeg > 0 && !airborne;
  const sliding = input.handbrake === true && drifts && s.speedMs > 2.5;

  let speed = airborne ? s.speedMs : nextSpeed(s.speedMs, input, h, s.grade, dt);
  // Tyres pushed sideways across the road eat speed.
  if (drifts && speed > 0) speed = Math.max(0, speed - Math.abs(Math.sin(s.slipDeg * DEG)) * SCRUB_DECEL * grip * dt);
  const accel = (speed - s.speedMs) / dt;

  const lock = steer * fullLockYawRate(Math.abs(speed), h) * Math.sign(speed);
  // The nose answers the wheel; the direction of travel follows as far as the tyres hold.
  const noseRate = lock * (airborne ? 0.35 : sliding ? SLIDE_YAW : 1);
  const yawRate = lock * (airborne ? 0.35 : sliding ? SLIDE_TURN : 1) * (drifts ? 0.62 + 0.38 * grip : 1);
  let slipDeg = s.slipDeg;
  let caught = 0;
  if (drifts) {
    // The tail steps out a little in any fast corner, and a long way with the rear wheels locked or spinning.
    const easy = steer * h.driftDeg * clamp((speed - 6) / 14, 0, 1) * (2 - grip);
    const powered = !sliding && Math.abs(slipDeg) > 9 && speed > 7 && clamp(input.throttle, 0, 1) > 0.6 && h.driftDeg >= 9;
    const countering = Math.sign(steer) === -Math.sign(slipDeg) && Math.abs(steer) > 0.15;
    const bite = (sliding ? BITE_LOCKED : powered ? BITE_POWER : BITE) * grip + (countering ? COUNTER_BITE * Math.abs(steer) : 0);
    slipDeg += ((noseRate - yawRate) * dt) / DEG;
    // Where the nose points is where the car goes, once the tyres bite again.
    caught = (slipDeg - easy) * (1 - Math.exp(-bite * dt));
    slipDeg = clamp(slipDeg - caught, -MAX_SLIP_DEG, MAX_SLIP_DEG);
    if (Math.abs(speed) < 1.2) slipDeg = damp(slipDeg, 0, 8, dt);
  } else if (slipDeg !== 0) {
    slipDeg = damp(slipDeg, 0, 5, dt);
  }
  let bearingDeg = wrapBearing(s.bearingDeg + (yawRate * dt) / DEG + (speed > 0 ? caught : 0));

  // Ride along the mean bearing of the step, so arcs stay arcs at any frame rate.
  const heading = s.bearingDeg + bearingDelta(s.bearingDeg, bearingDeg) / 2;
  const from: LngLat = [s.lng, s.lat];
  const step = advance(from, heading, (speed * dt) / Math.hypot(1, s.grade), s.elevationM + s.hopHeight, obstacles, h.clearanceM, { reachM: h.reachM, fromDeg: s.bearingDeg + s.slipDeg, toDeg: bearingDeg + slipDeg });
  const [lng, lat] = step.at;
  let impact: Impact | null = null;
  if (step.kept < 1) {
    const normal = step.hit?.normal ?? [0, 0];
    const facing = Math.sin(heading * DEG) * normal[0] + Math.cos(heading * DEG) * normal[1];
    const into = -facing * speed;
    if (step.hit && step.kept < CRASH_KEPT && into > CRASH_MS) {
      // The blow takes all the speed that went into it and gives a little back; what ran along it is kept.
      impact = { kind: step.hit.kind, speedMs: into, normal };
      speed += facing * (into + Math.min(MAX_RECOIL_MS, into * RECOIL));
      slipDeg *= 0.4;
    } else {
      // Scrape along a wall and be turned with it; lean on it square on and stop.
      speed = step.kept < 0.25 ? damp(speed, 0, 20, dt) : damp(speed, speed * step.kept, 5, dt);
    }
    // Only a glancing touch steers: whoever meets a wall at an angle is stopped by it, not lined up with it.
    const along = bearingDelta(bearingDeg, bearingBetween(from, step.at));
    if (speed > 0 && step.kept >= GLANCE_KEPT && Math.abs(along) < GLANCE_DEG) bearingDeg = wrapBearing(bearingDeg + along * (1 - Math.exp(-4 * dt)));
  }
  if (step.atEdge) speed = Math.sign(speed) * Math.min(Math.abs(speed), step.movedM / dt + 2);

  const stance = standOnWheels(s, step.at, bearingDeg, speed, h, dt, ground);
  // A drop becomes height above the road below, and gravity does the rest.
  const dropped = stance.dropM ?? 0;
  const { hopHeight, hopVel } = airtime(dropped > 0 ? { ...s, hopHeight: s.hopHeight + dropped } : s, input.hop && !airborne ? h.hopSpeedMs : 0, dt);
  const sprung = dropped > 0 || airborne ? { heaveM: damp(s.heaveM ?? 0, 0, 8, dt), heaveMs: 0, climbMs: 0 } : rideSprings(s, stance.elevationM - s.elevationM, dt);
  const cornering = Math.atan((Math.abs(speed) * yawRate) / GRAVITY);
  const limit = Math.abs(h.maxLean);
  return {
    lng,
    lat,
    bearingDeg,
    speedMs: speed,
    elevationM: stance.elevationM,
    grade: stance.grade,
    camber: stance.camber,
    steer,
    lean: damp(s.lean, clamp(Math.sign(h.maxLean) * cornering, -limit, limit), 8, dt),
    pitch: damp(s.pitch, airborne ? 0.06 : clamp(accel * 0.011, -0.085, 0.06), 9, dt),
    hopHeight,
    hopVel,
    slipDeg,
    wheelSpin: s.wheelSpin + (sliding ? 0 : (speed * dt) / h.wheelRadiusM),
    distanceM: s.distanceM + step.movedM,
    ...sprung,
    // The hardest blow of the whole step is the one worth telling.
    impact: (impact?.speedMs ?? 0) > (s.impact?.speedMs ?? 0) ? impact : (s.impact ?? null),
  };
}

/** Height above the road after `dt`, taking off at `launchMs` if that is not zero. */
export function airtime(s: Pick<GeoScooterState, 'hopHeight' | 'hopVel'>, launchMs: number, dt: number): { hopHeight: number; hopVel: number } {
  if (launchMs === 0 && s.hopVel === 0 && s.hopHeight === 0) return { hopHeight: 0, hopVel: 0 };
  const hopVel = (launchMs || s.hopVel) - HOP_GRAVITY * dt;
  const hopHeight = s.hopHeight + hopVel * dt;
  return hopHeight <= 0 ? { hopHeight: 0, hopVel: 0 } : { hopHeight, hopVel };
}

/** Advance a vehicle by `dt` seconds. Never mutates `state`. */
export function stepScooter(
  state: Readonly<GeoScooterState>,
  input: ScooterInput,
  dt: number,
  ground: GroundSampler,
  obstacles: Obstacles | null = null,
  handling: Handling = CLASSIC_SCOOTER,
): GeoScooterState {
  // No time, no motion: a frame of zero length must leave the pose exactly as it was, not divide by it.
  if (!(dt > 0)) return { ...state, impact: null };
  const span = Math.min(dt, MAX_FRAME_S);
  const steps = Math.max(1, Math.ceil(span / MAX_STEP - 1e-9));
  let next: GeoScooterState = { ...state, impact: null };
  for (let i = 0; i < steps; i += 1) {
    next = substep(next, i === 0 ? input : { ...input, hop: false }, handling, span / steps, ground, obstacles);
  }
  return isFinitePose(next) ? next : { ...state, speedMs: 0, impact: null };
}

/** Every number a pose is drawn from. One NaN among them and the vehicle is gone from the picture. */
export function isFinitePose(s: Readonly<GeoScooterState>): boolean {
  return Number.isFinite(s.lng + s.lat + s.bearingDeg + s.speedMs + s.elevationM + s.grade + s.camber + s.steer + s.lean + s.pitch + s.hopHeight + s.hopVel + s.slipDeg + s.wheelSpin + s.distanceM + (s.heaveM ?? 0) + (s.heaveMs ?? 0) + (s.climbMs ?? 0));
}
