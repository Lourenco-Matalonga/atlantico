/** What the sandbox simulation may ask of the city around it. The engine answers from the streamed city; tests from plain numbers. */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, damp, offsetMeters, wrapBearing, type GeoScooterState, type GroundSampler, type Obstacles } from './geoPhysics';
import type { RoadNetwork } from './roads';
import type { LngLat } from './types';

export interface World {
  ground: GroundSampler;
  obstacles: Obstacles;
  /** Metres of open air from one point towards another at chest height, capped at their distance. */
  sight(from: LngLat, to: LngLat): number;
  /** Metres to the stop line of a red light ahead, or null when the way is clear. Cities without lights leave it out. */
  redLight?(at: LngLat, headingDeg: number): number | null;
  roads: RoadNetwork;
  /** 0..1 */
  random(): number;
}

/** Leftover motion after a collision: metres per second east and north, and spin in degrees per second. */
export interface Knock {
  east: number;
  north: number;
  spin: number;
}

export const NO_KNOCK: Knock = { east: 0, north: 0, spin: 0 };

export function isKnocked({ east, north, spin }: Knock): boolean {
  return Math.abs(east) + Math.abs(north) > 0.05 || Math.abs(spin) > 1;
}

/** Slide a body along its leftover motion, against walls, while friction eats it up. */
export function applyKnock(pose: GeoScooterState, knock: Knock, dt: number, obstacles: Obstacles, clearanceM: number): { pose: GeoScooterState; knock: Knock } {
  const from: LngLat = [pose.lng, pose.lat];
  const { at, kept } = obstacles(from, offsetMeters(from, knock.east * dt, knock.north * dt), pose.elevationM, clearanceM);
  const slow = kept < 1 ? 0.5 : 1;
  return {
    pose: { ...pose, lng: at[0], lat: at[1], bearingDeg: wrapBearing(pose.bearingDeg + knock.spin * dt) },
    knock: { east: damp(knock.east, 0, 2.6, dt) * slow, north: damp(knock.north, 0, 2.6, dt) * slow, spin: damp(knock.spin, 0, 3.2, dt) },
  };
}

export function positionOf({ lng, lat }: Readonly<GeoScooterState>): LngLat {
  return [lng, lat];
}

/** Metres east and north from one point to another. */
export function metresTo(from: LngLat, to: LngLat): readonly [east: number, north: number] {
  return [(to[0] - from[0]) * METERS_PER_DEG_LNG, (to[1] - from[1]) * METERS_PER_DEG_LAT];
}
