/**
 * Vehicle simulation in real GPS coordinates. Pure: no map, no WebGL, no DOM.
 *
 * Bearings are compass degrees (0 = north, 90 = east), clockwise positive, exactly like
 * MapLibre's `bearing`. Heights are true metres above sea level.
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
};

const GRAVITY = 9.81;
const REVERSE_ACCEL = 3.2;
const HANDBRAKE_DECEL = 5.5;
const HOP_GRAVITY = 12;
/** Elevation data has the odd spike (quay walls, viaducts); no street is steeper than this. */
const MAX_GRADE = 0.32;
const GRADE_BASE_M = 5;
const MAX_STEP = 1 / 60;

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
}

/** Ground height at a point, or null while the terrain there is still loading. */
export type GroundSampler = (lng: number, lat: number, nearElevationM: number) => number | null;

/** Moves a body from one point towards another, stopping or sliding along what is in the way. */
export type Obstacles = (from: LngLat, to: LngLat, elevationM: number, clearanceM?: number) => { at: LngLat; kept: number };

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
 * The map reports an unloaded tile as exactly 0 m. Only believe sea level when the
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

  if (brake > 0) {
    if (speed > 0.05) return Math.max(0, speed - (h.brakeDecel * brake - slope) * dt);
    return Math.max(-h.reverseSpeedMs * brake, speed - REVERSE_ACCEL * brake * dt);
  }
  if (input.handbrake && speed > 0.35) return Math.max(0, speed - (HANDBRAKE_DECEL - slope) * dt);
  if (throttle > 0) {
    const top = input.boost ? h.boostSpeedMs : h.topSpeedMs;
    const ratio = Math.max(speed, 0) / top;
    // Past the limiter the motor drags the vehicle back down to its top speed.
    const drive = (input.boost ? h.boostAccel : h.driveAccel) * clamp(throttle - ratio * ratio, -1, 1);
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
  /** True where the city runs out. */
  atEdge: boolean;
}

/** One stride or wheel-turn across the map: walls slide it, the edge of the city slows it. */
export function advance(from: LngLat, headingDeg: number, metres: number, heightM: number, obstacles: Obstacles | null, clearanceM: number): Step {
  const heading = headingDeg * DEG;
  const dLng = (Math.sin(heading) * metres) / METERS_PER_DEG_LNG;
  const dLat = (Math.cos(heading) * metres) / METERS_PER_DEG_LAT;
  const fx = edgeFactor(from[0], dLng, PORTO_BOUNDS.west, PORTO_BOUNDS.east, METERS_PER_DEG_LNG);
  const fy = edgeFactor(from[1], dLat, PORTO_BOUNDS.south, PORTO_BOUNDS.north, METERS_PER_DEG_LAT);
  const to = clampToPorto([from[0] + dLng * fx, from[1] + dLat * fy]);
  const { at, kept } = obstacles && metres !== 0 ? obstacles(from, to, heightM, clearanceM) : { at: to, kept: 1 };
  return { at, kept, movedM: metersBetween(from, at), atEdge: fx < 1 || fy < 1 };
}

function substep(s: GeoScooterState, input: ScooterInput, h: Handling, dt: number, ground: GroundSampler, obstacles: Obstacles | null): GeoScooterState {
  const airborne = s.hopHeight > 0 || s.hopVel > 0;
  const steer = damp(s.steer, clamp(input.steer, -1, 1), 9, dt);
  const sliding = input.handbrake === true && !airborne && h.driftDeg > 0;

  let speed = airborne ? s.speedMs : nextSpeed(s.speedMs, input, h, s.grade, dt);
  const accel = (speed - s.speedMs) / dt;

  const yawRate = steer * fullLockYawRate(Math.abs(speed), h) * Math.sign(speed) * (airborne ? 0.35 : sliding ? 1.4 : 1);
  let bearingDeg = wrapBearing(s.bearingDeg + (yawRate * dt) / DEG);

  // Ride along the mean bearing of the step, so arcs stay arcs at any frame rate.
  const heading = s.bearingDeg + bearingDelta(s.bearingDeg, bearingDeg) / 2;
  const from: LngLat = [s.lng, s.lat];
  const step = advance(from, heading, (speed * dt) / Math.hypot(1, s.grade), s.elevationM + s.hopHeight, obstacles, h.clearanceM);
  const [lng, lat] = step.at;
  if (step.kept < 1) {
    // Scrape along a wall and be turned with it; hit it square on and stop.
    speed = step.kept < 0.25 ? damp(speed, 0, 20, dt) : damp(speed, speed * step.kept, 5, dt);
    if (speed > 0 && step.kept >= 0.25) bearingDeg = wrapBearing(bearingDeg + bearingDelta(bearingDeg, bearingBetween(from, step.at)) * (1 - Math.exp(-4 * dt)));
  }
  if (step.atEdge) speed = Math.sign(speed) * Math.min(Math.abs(speed), step.movedM / dt + 2);

  // Road height and grade.
  const here = ground(lng, lat, s.elevationM);
  const ahead = ground(...travel([lng, lat], bearingDeg, GRADE_BASE_M), s.elevationM);
  const behind = ground(...travel([lng, lat], bearingDeg, -GRADE_BASE_M), s.elevationM);
  let { grade, elevationM } = s;
  if (here !== null && ahead !== null && behind !== null) {
    grade = damp(grade, clamp((ahead - behind) / (2 * GRADE_BASE_M), -MAX_GRADE, MAX_GRADE), 7, dt);
    // Feed the slope forward, then ease out what is left: smooth, without lagging into the hill.
    elevationM = damp(elevationM + grade * speed * dt, here, 11, dt);
  }

  const { hopHeight, hopVel } = airtime(s, input.hop && !airborne ? h.hopSpeedMs : 0, dt);
  const cornering = Math.atan((Math.abs(speed) * yawRate) / GRAVITY);
  const limit = Math.abs(h.maxLean);
  const drift = steer * h.driftDeg * clamp((speed - 6) / 14, 0, 1) * (sliding ? 2.6 : 1);
  return {
    lng,
    lat,
    bearingDeg,
    speedMs: speed,
    elevationM,
    grade,
    steer,
    lean: damp(s.lean, clamp(Math.sign(h.maxLean) * cornering, -limit, limit), 8, dt),
    pitch: damp(s.pitch, airborne ? 0.06 : clamp(accel * 0.011, -0.085, 0.06), 9, dt),
    hopHeight,
    hopVel,
    slipDeg: damp(s.slipDeg, drift, 5, dt),
    wheelSpin: s.wheelSpin + (sliding ? 0 : (speed * dt) / h.wheelRadiusM),
    distanceM: s.distanceM + step.movedM,
  };
}

/** Height above the road after `dt`, taking off at `launchMs` if that is not zero. */
export function airtime(s: Readonly<GeoScooterState>, launchMs: number, dt: number): { hopHeight: number; hopVel: number } {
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
  const steps = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-9));
  let next: GeoScooterState = state;
  for (let i = 0; i < steps; i += 1) {
    next = substep(next, i === 0 ? input : { ...input, hop: false }, handling, dt / steps, ground, obstacles);
  }
  return next;
}
