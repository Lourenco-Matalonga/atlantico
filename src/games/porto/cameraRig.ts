/** Camera poses and moves as plain numbers. The engine hands the result to MapLibre. */
import { bearingDelta, clamp, damp, metersBetween, travel, wrapBearing, type GeoScooterState } from './geoPhysics';
import type { LngLat, RideCamera } from './types';

const DEG = Math.PI / 180;

/** Orbit around a target point: MapLibre's camera model, with metres instead of zoom levels. */
export interface CameraPose {
  lng: number;
  lat: number;
  /** Height of the target, in drawn (exaggerated) metres. */
  altitudeM: number;
  /** Eye to target. */
  distanceM: number;
  /** Degrees from straight down. */
  pitch: number;
  bearing: number;
}

const EARTH_CIRCUMFERENCE_M = 40_075_016.7;
const TILE_SIZE = 512;

/** Eye-to-target distance in screen pixels, which MapLibre keeps constant at every zoom. */
function focalPixels(viewportHeight: number, fovDeg: number): number {
  return (0.5 * viewportHeight) / Math.tan((fovDeg * DEG) / 2);
}

export function zoomForDistance(distanceM: number, lat: number, viewportHeight: number, fovDeg: number): number {
  const metersAtZoom0 = (EARTH_CIRCUMFERENCE_M * Math.cos(lat * DEG)) / TILE_SIZE;
  return Math.log2((metersAtZoom0 * focalPixels(viewportHeight, fovDeg)) / distanceM);
}

export function distanceForZoom(zoom: number, lat: number, viewportHeight: number, fovDeg: number): number {
  const metersAtZoom0 = (EARTH_CIRCUMFERENCE_M * Math.cos(lat * DEG)) / TILE_SIZE;
  return (metersAtZoom0 * focalPixels(viewportHeight, fovDeg)) / 2 ** zoom;
}

/** Portrait phones need a wider vertical field to see the same street. */
export function fovForAspect(aspect: number): number {
  return aspect >= 1.2 ? 50 : clamp(50 + (1.2 - aspect) * 22, 50, 66);
}

interface RideRig {
  pitch: number;
  /** Eye distance at rest and flat out. */
  near: number;
  far: number;
  /** How far ahead of the scooter the camera looks, at rest and flat out. */
  leadNear: number;
  leadFar: number;
  /** Speed at which it is all the way out, m/s. */
  fullSpeedMs: number;
  /** The player walks relative to the view, so the view must not chase the player's every turn. */
  onFoot: boolean;
}

export type RigId = RideCamera | 'foot' | 'foot-wide';

const RIDE_RIGS: Record<RigId, RideRig> = {
  chase: { pitch: 74, near: 20, far: 28, leadNear: 3, leadFar: 7, fullSpeedMs: 85 / 3.6, onFoot: false },
  wide: { pitch: 62, near: 95, far: 135, leadNear: 12, leadFar: 34, fullSpeedMs: 85 / 3.6, onFoot: false },
  foot: { pitch: 74, near: 11, far: 13.5, leadNear: 1.2, leadFar: 2, fullSpeedMs: 8, onFoot: true },
  'foot-wide': { pitch: 60, near: 55, far: 60, leadNear: 4, leadFar: 6, fullSpeedMs: 8, onFoot: true },
};

/** Furthest the chase camera stretches past its normal reach in the fastest vehicles. */
const OVERSPEED = 1.5;
const EYE_CLEARANCE_M = 2.6;
const CLOSEST_EYE_M = 7;
const CLOSEST_ON_FOOT_M = 4.5;

/** Metres of open air from one point towards another, at the given heights above the ground. */
export type Sightline = (from: LngLat, to: LngLat, fromHeightM: number, toHeightM: number) => number;

/** Follows the player: eases into turns, sinks behind it on climbs and rises over it on descents. */
export class RideCameraRig {
  /** Player's drag-to-look offset, degrees. */
  orbitBearing = 0;
  orbitPitch = 0;
  private bearing = 0;
  private pitch = 74;
  private speed = 0;
  /** Share of the full eye distance that walls leave free. */
  private reach = 1;

  /** Compass bearing the player looks along. */
  get viewBearing(): number {
    return wrapBearing(this.bearing + this.orbitBearing);
  }

  snap(state: Readonly<GeoScooterState>, camera: RigId): void {
    this.bearing = state.bearingDeg;
    this.pitch = RIDE_RIGS[camera].pitch;
    this.speed = 0;
    this.reach = 1;
    this.orbitBearing = 0;
    this.orbitPitch = 0;
  }

  /**
   * @param exaggeration vertical scale of the drawn terrain
   * @param groundAt drawn terrain height, or null where it has not loaded
   * @param sightline how far the view is clear of buildings
   */
  follow(
    state: Readonly<GeoScooterState>,
    camera: RigId,
    dt: number,
    exaggeration: number,
    groundAt: (at: LngLat) => number | null,
    sightline: Sightline | null = null,
  ): CameraPose {
    const rig = RIDE_RIGS[camera];
    const speed = Math.abs(state.speedMs);
    this.speed = damp(this.speed, clamp(speed / rig.fullSpeedMs, 0, OVERSPEED), 1.8, dt);
    let turnRate = camera === 'chase' ? 3.6 + speed * 0.1 : 2;
    if (rig.onFoot) {
      this.bearing = this.viewBearing;
      this.orbitBearing = 0;
      // Swing round gently behind someone walking sideways; let them run towards the camera.
      turnRate = Math.min(speed / 3, 1) * 1.3 * Math.abs(Math.sin(bearingDelta(this.bearing, state.bearingDeg) * DEG));
    } else if (speed > 1.5) {
      this.orbitBearing = damp(this.orbitBearing, 0, 1.4, dt);
      this.orbitPitch = damp(this.orbitPitch, 0, 1.4, dt);
    }
    this.bearing = wrapBearing(this.bearing + bearingDelta(this.bearing, state.bearingDeg) * (1 - Math.exp(-turnRate * dt)));

    const bearing = wrapBearing(this.bearing + this.orbitBearing);
    const fullDistance = rig.near + (rig.far - rig.near) * this.speed;
    const lead = rig.leadNear + (rig.leadFar - rig.leadNear) * this.speed;
    const slope = state.grade * exaggeration;
    const altitudeM = state.elevationM * exaggeration + 1.6 + slope * lead * 0.6;
    const [lng, lat] = travel([state.lng, state.lat], this.bearing, lead);

    let pitch = clamp(rig.pitch + (Math.atan(slope) / DEG) * 0.6 + this.orbitPitch, 35, 81);
    // Narrow streets: come in closer rather than look through a house.
    let free = 1;
    if (sightline && (camera === 'chase' || camera === 'foot')) {
      const back = fullDistance * Math.sin(pitch * DEG);
      const height = altitudeM - state.elevationM * exaggeration;
      const eye = travel([lng, lat], bearing, -back);
      const clear = sightline([state.lng, state.lat], eye, height, height + fullDistance * Math.cos(pitch * DEG));
      const wanted = metersBetween([state.lng, state.lat], eye);
      if (clear < wanted) free = clamp((back - (wanted - clear) - 0.6) / back, (rig.onFoot ? CLOSEST_ON_FOOT_M : CLOSEST_EYE_M) / fullDistance, 1);
    }
    this.reach = damp(this.reach, free, free < this.reach ? 12 : 1.6, dt);
    const distanceM = fullDistance * this.reach;

    // Never let the hill behind swallow the camera.
    const ground = groundAt(travel([lng, lat], bearing, -distanceM * Math.sin(pitch * DEG)));
    if (ground !== null) {
      const lift = (ground + EYE_CLEARANCE_M - altitudeM) / distanceM;
      if (lift > Math.cos(pitch * DEG)) pitch = Math.acos(clamp(lift, 0, 0.9)) / DEG;
    }
    this.pitch = damp(this.pitch, pitch, pitch < this.pitch ? 9 : 3, dt);
    return { lng, lat, altitudeM, distanceM, pitch: this.pitch, bearing };
  }
}

/** Opening shot: a slow orbit over the Dom Luís bridge and Ribeira, looking out to the ocean first. */
export function introPose(elapsedSec: number): CameraPose {
  return {
    lng: -8.6108,
    lat: 41.1404,
    altitudeM: 45,
    distanceM: 760,
    pitch: 66 + Math.sin(elapsedSec * 0.11) * 2.5,
    bearing: wrapBearing(-62 + elapsedSec * 2.6),
  };
}

const FITTING_DISTANCE_M = 8.5;
/** Views of the player to try, degrees from their back: face on first, then further round. */
const FITTING_TURNS = [155, 205, 180, 130, 230, 105, 255, 80, 280, 50, 310] as const;

/**
 * Fitting room: face to face with the player, who stands clear of the wardrobe panel.
 * @param panel share of the screen the panel covers, from the right and from the bottom
 */
export function fittingPose(
  state: Readonly<GeoScooterState>,
  exaggeration: number,
  panel: { right: number; bottom: number },
  screen: { aspect: number; fovDeg: number },
  sightline: Sightline,
): CameraPose {
  const at: LngLat = [state.lng, state.lat];
  const pitch = 76;
  const back = FITTING_DISTANCE_M * Math.sin(pitch * DEG);
  const viewHeightM = 2 * FITTING_DISTANCE_M * Math.tan((screen.fovDeg * DEG) / 2);
  // Looking past the player's shoulder is what leaves the panel its room.
  const aside = (panel.right / 2) * viewHeightM * screen.aspect;
  const eyeDistance = Math.hypot(back, aside);
  // Straight on if there is room, otherwise from whichever side the street leaves open.
  const views = FITTING_TURNS.map((turn) => {
    const bearing = wrapBearing(state.bearingDeg + turn);
    const eye = travel(travel(at, bearing, -back), bearing + 90, aside);
    const shoulders = [-0.35, 0.35].map((side) => travel(at, bearing + 90, side));
    return { bearing, room: Math.min(...shoulders.map((from) => sightline(from, eye, 1, 3))) / eyeDistance };
  });
  const best = views.reduce((a, b) => (b.room > a.room + 0.08 ? b : a));
  const zoom = clamp(best.room, 0.5, 1);
  const [lng, lat] = travel(at, best.bearing + 90, aside * zoom);
  return {
    lng,
    lat,
    altitudeM: state.elevationM * exaggeration + 1.3 - (panel.bottom / 2) * viewHeightM * zoom,
    distanceM: FITTING_DISTANCE_M * zoom,
    pitch,
    bearing: best.bearing,
  };
}

/** Take-off point for the drone: up and back from wherever the camera is now. */
export function dronePose(from: CameraPose): CameraPose {
  return { ...from, distanceM: clamp(from.distanceM * 9, 260, 900), pitch: 60 };
}

/** Smooth camera move between two poses; `hump` pulls the eye back mid-flight (1 = doubles it). */
export function blendPose(from: CameraPose, to: CameraPose, t: number, hump: number): CameraPose {
  const e = t * t * t * (t * (t * 6 - 15) + 10);
  const mix = (a: number, b: number): number => a + (b - a) * e;
  return {
    lng: mix(from.lng, to.lng),
    lat: mix(from.lat, to.lat),
    altitudeM: mix(from.altitudeM, to.altitudeM),
    // Distances span street level to skyline, so blend them as ratios.
    distanceM: Math.exp(mix(Math.log(from.distanceM), Math.log(to.distanceM))) * (1 + hump * Math.sin(Math.PI * e) ** 2),
    pitch: mix(from.pitch, to.pitch),
    bearing: wrapBearing(from.bearing + bearingDelta(from.bearing, to.bearing) * e),
  };
}

