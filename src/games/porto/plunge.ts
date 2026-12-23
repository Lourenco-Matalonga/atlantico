/** Going into the river: over the edge, through the surface, and down, until somebody fishes the player out. */
import { WATER_LEVEL_M } from './demLoader';
import { clamp, damp, travel, type GeoScooterState } from './geoPhysics';

/** The coping stops a car that rolls up to it. One that comes at it faster than this goes over. */
export const PLUNGE_MS = 8;
/** From the splash to being pulled out. */
export const PLUNGE_SECONDS = 1.5;
/** Nobody hangs in the air for longer than this before the water takes them. */
const MAX_FALL_S = 2.4;
const GRAVITY = 9.81;
/** How fast a car goes under, once it has stopped floating. */
const SINK_MS = 1.1;
const NOSE_DOWN = -0.42;

export interface Plunge {
  /** Up is positive, metres per second. */
  riseMs: number;
  /** Seconds in the air, and in the water. */
  fallS: number;
  wetS: number;
}

export const OVER_THE_EDGE: Plunge = { riseMs: 0.9, fallS: 0, wetS: 0 };

/** One step of the way down. `splash` is true in the step the surface breaks, `done` when it is over. */
export function stepPlunge(pose: Readonly<GeoScooterState>, plunge: Readonly<Plunge>, dt: number): { pose: GeoScooterState; plunge: Plunge; splash: boolean; done: boolean } {
  const inWater = plunge.wetS > 0;
  const speedMs = damp(pose.speedMs, 0, inWater ? 3.5 : 0.15, dt);
  const [lng, lat] = travel([pose.lng, pose.lat], pose.bearingDeg, speedMs * dt);
  const riseMs = inWater ? damp(plunge.riseMs, -SINK_MS, 5, dt) : plunge.riseMs - GRAVITY * dt;
  const elevationM = Math.max(WATER_LEVEL_M - 3, pose.elevationM + riseMs * dt);
  const fallS = inWater ? plunge.fallS : plunge.fallS + dt;
  const splash = !inWater && (elevationM <= WATER_LEVEL_M || fallS > MAX_FALL_S);
  const wetS = inWater || splash ? plunge.wetS + dt : 0;
  return {
    pose: { ...pose, lng, lat, speedMs, elevationM, hopHeight: 0, hopVel: 0, camber: damp(pose.camber, 0, 2, dt), grade: clamp(damp(pose.grade, NOSE_DOWN, inWater ? 1.2 : 2, dt), NOSE_DOWN, 0.4), steer: 0, impact: null },
    plunge: { riseMs, fallS, wetS },
    splash,
    done: wetS >= PLUNGE_SECONDS,
  };
}
