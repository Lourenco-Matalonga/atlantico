/** Walking, sprinting and jumping through the city. Pure, and shares its state shape with the vehicles. */
import { MAX_FRAME_S, advance, airtime, bearingDelta, clamp, damp, isFinitePose, wrapBearing, type GeoScooterState, type GroundSampler, type Obstacles } from './geoPhysics';
import type { LngLat } from './types';

export const WALK_SPEED_MS = 2.8;
/** Sprint with both hands free, and with something in them. */
export const SPRINT_SPEED_MS = 8.4;
export const ARMED_SPRINT_SPEED_MS = 7;
/** Looking down the sights: a careful pace, and no running. */
export const AIM_SPEED_MS = 1.9;
const JUMP_SPEED = 4.6;
const PERSON_RADIUS_M = 0.5;
const MAX_STEP = 1 / 60;
/** Ground further below the feet than this is a drop, and a drop is fallen, not walked. */
const LEDGE_M = 0.9;
/** A sprint lasts this long, and comes back in this time. */
export const SPRINT_SECONDS = 9;
export const SPRINT_RECOVERY_S = 6;
/** Out of breath, nobody runs again until this much has come back. */
export const SECOND_WIND = 0.25;

/** Breath for running, 0..1: spent by sprinting, regained otherwise. */
export function nextStamina(stamina: number, sprinting: boolean, dt: number): number {
  return clamp(stamina + (sprinting ? -dt / SPRINT_SECONDS : dt / SPRINT_RECOVERY_S), 0, 1);
}

export interface WalkInput {
  /** Stick or keys relative to the view: +x right, +y away from the camera. */
  moveX: number;
  moveY: number;
  /** Compass bearing the camera looks along. */
  viewBearing: number;
  sprint: boolean;
  jump: boolean;
  armed: boolean;
  /** Sights up: slower, and facing wherever the camera looks. */
  aim?: boolean;
}

function substep(s: GeoScooterState, input: WalkInput, dt: number, ground: GroundSampler, obstacles: Obstacles | null): GeoScooterState {
  const push = Math.min(1, Math.hypot(input.moveX, input.moveY));
  const top = input.aim ? AIM_SPEED_MS : !input.sprint ? WALK_SPEED_MS : input.armed ? ARMED_SPRINT_SPEED_MS : SPRINT_SPEED_MS;
  const airborne = s.hopHeight > 0;

  let { bearingDeg } = s;
  const stride = input.viewBearing + (Math.atan2(input.moveX, input.moveY) * 180) / Math.PI;
  // Aiming, the body squares up to the view and the legs carry it sideways and back.
  const wanted = input.aim ? input.viewBearing : stride;
  if (push > 0.05 || input.aim) bearingDeg = wrapBearing(bearingDeg + bearingDelta(bearingDeg, wanted) * (1 - Math.exp(-(airborne ? 3 : input.aim ? 16 : 13) * dt)));
  let speed = airborne ? s.speedMs : damp(s.speedMs, push * top, push > 0.05 ? 9 : 14, dt);
  if (push <= 0.05 && Math.abs(speed) < 0.05) speed = 0;

  const from: LngLat = [s.lng, s.lat];
  const step = advance(from, input.aim && push > 0.05 ? stride : bearingDeg, speed * dt, s.elevationM + s.hopHeight, obstacles, PERSON_RADIUS_M);
  // Glide along a wall at a walking pace rather than running on the spot against it.
  if (step.kept < 1) speed = damp(speed, speed * Math.max(step.kept, 0.2), 10, dt);

  const [lng, lat] = step.at;
  const here = ground(lng, lat, s.elevationM);
  // Off a wall, a quay or a roof: the ground is suddenly far below, and the way down is a fall.
  const dropM = here !== null && s.elevationM - here > LEDGE_M ? s.elevationM - here : 0;
  // Feet are on the ground or above it, never in it.
  const elevationM = here === null ? s.elevationM : dropM > 0 ? here : Math.max(here, damp(s.elevationM, here, 14, dt));
  return {
    ...s,
    lng,
    lat,
    bearingDeg,
    speedMs: speed,
    elevationM,
    grade: damp(s.grade, step.movedM > 1e-4 && dropM === 0 ? clamp((elevationM - s.elevationM) / step.movedM, -0.32, 0.32) : 0, 5, dt),
    steer: 0,
    lean: 0,
    slipDeg: 0,
    pitch: damp(s.pitch, speed > WALK_SPEED_MS + 1 ? 0.12 : 0, 8, dt),
    // A run-up and a jump off the quay is a dive, not a wall.
    impact: airborne && step.hit?.kind === 'water' && speed > WALK_SPEED_MS ? { kind: 'water', speedMs: speed, normal: step.hit.normal } : (s.impact ?? null),
    ...airtime(dropM > 0 ? { hopHeight: s.hopHeight + dropM, hopVel: s.hopVel } : s, input.jump && !airborne ? JUMP_SPEED : 0, dt),
    distanceM: s.distanceM + step.movedM,
  };
}

/** Advance a person by `dt` seconds. Never mutates `state`. */
export function stepOnFoot(state: Readonly<GeoScooterState>, input: WalkInput, dt: number, ground: GroundSampler, obstacles: Obstacles | null = null): GeoScooterState {
  if (!(dt > 0)) return state;
  const span = Math.min(dt, MAX_FRAME_S);
  const steps = Math.max(1, Math.ceil(span / MAX_STEP - 1e-9));
  let next: GeoScooterState = state.impact ? { ...state, impact: null } : state;
  for (let i = 0; i < steps; i += 1) next = substep(next, i === 0 ? input : { ...input, jump: false }, span / steps, ground, obstacles);
  return isFinitePose(next) ? next : { ...state, speedMs: 0 };
}
