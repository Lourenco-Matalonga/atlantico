/** Walking, sprinting and jumping through the city. Pure, and shares its state shape with the vehicles. */
import { advance, airtime, bearingDelta, clamp, damp, wrapBearing, type GeoScooterState, type GroundSampler, type Obstacles } from './geoPhysics';
import type { LngLat } from './types';

export const WALK_SPEED_MS = 2.8;
/** Sprint with both hands free, and with something in them. */
export const SPRINT_SPEED_MS = 8.4;
export const ARMED_SPRINT_SPEED_MS = 7;
const JUMP_SPEED = 4.6;
const PERSON_RADIUS_M = 0.5;
const MAX_STEP = 1 / 60;

export interface WalkInput {
  /** Stick or keys relative to the view: +x right, +y away from the camera. */
  moveX: number;
  moveY: number;
  /** Compass bearing the camera looks along. */
  viewBearing: number;
  sprint: boolean;
  jump: boolean;
  armed: boolean;
}

function substep(s: GeoScooterState, input: WalkInput, dt: number, ground: GroundSampler, obstacles: Obstacles | null): GeoScooterState {
  const push = Math.min(1, Math.hypot(input.moveX, input.moveY));
  const top = !input.sprint ? WALK_SPEED_MS : input.armed ? ARMED_SPRINT_SPEED_MS : SPRINT_SPEED_MS;
  const airborne = s.hopHeight > 0;

  let { bearingDeg } = s;
  if (push > 0.05) {
    const wanted = input.viewBearing + (Math.atan2(input.moveX, input.moveY) * 180) / Math.PI;
    bearingDeg = wrapBearing(bearingDeg + bearingDelta(bearingDeg, wanted) * (1 - Math.exp(-(airborne ? 3 : 13) * dt)));
  }
  let speed = airborne ? s.speedMs : damp(s.speedMs, push * top, push > 0.05 ? 9 : 14, dt);
  if (push <= 0.05 && Math.abs(speed) < 0.05) speed = 0;

  const from: LngLat = [s.lng, s.lat];
  const step = advance(from, bearingDeg, speed * dt, s.elevationM + s.hopHeight, obstacles, PERSON_RADIUS_M);
  // Glide along a wall at a walking pace rather than running on the spot against it.
  if (step.kept < 1) speed = damp(speed, speed * Math.max(step.kept, 0.2), 10, dt);

  const [lng, lat] = step.at;
  const here = ground(lng, lat, s.elevationM);
  // Feet are on the ground or above it, never in it.
  const elevationM = here === null ? s.elevationM : Math.max(here, damp(s.elevationM, here, 14, dt));
  return {
    ...s,
    lng,
    lat,
    bearingDeg,
    speedMs: speed,
    elevationM,
    grade: damp(s.grade, step.movedM > 1e-4 ? clamp((elevationM - s.elevationM) / step.movedM, -0.32, 0.32) : 0, 5, dt),
    steer: 0,
    lean: 0,
    slipDeg: 0,
    pitch: damp(s.pitch, speed > WALK_SPEED_MS + 1 ? 0.12 : 0, 8, dt),
    ...airtime(s, input.jump && !airborne ? JUMP_SPEED : 0, dt),
    distanceM: s.distanceM + step.movedM,
  };
}

/** Advance a person by `dt` seconds. Never mutates `state`. */
export function stepOnFoot(state: Readonly<GeoScooterState>, input: WalkInput, dt: number, ground: GroundSampler, obstacles: Obstacles | null = null): GeoScooterState {
  const steps = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-9));
  let next: GeoScooterState = state;
  for (let i = 0; i < steps; i += 1) next = substep(next, i === 0 ? input : { ...input, jump: false }, dt / steps, ground, obstacles);
  return next;
}
