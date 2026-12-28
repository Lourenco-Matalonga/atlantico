/** Camera poses and moves as plain numbers. The engine turns them into a three.js camera. */
import { bearingDelta, clamp, damp, metersBetween, travel, wrapBearing, type GeoScooterState } from './geoPhysics';
import type { LngLat, RideCamera } from './types';

const DEG = Math.PI / 180;

/** An eye in orbit around a target point. */
export interface CameraPose {
  lng: number;
  lat: number;
  /** Height of the target above the sea. */
  altitudeM: number;
  /** Eye to target. */
  distanceM: number;
  /** Degrees from straight down: 90 looks level, more looks up. */
  pitch: number;
  bearing: number;
  /** Head tilted to the right, radians. */
  roll?: number;
}

/** Where the eye of a pose is. */
export function eyeOf({ lng, lat, altitudeM, distanceM, pitch, bearing }: CameraPose): { at: LngLat; altitudeM: number } {
  return { at: travel([lng, lat], bearing, -distanceM * Math.sin(pitch * DEG)), altitudeM: altitudeM + distanceM * Math.cos(pitch * DEG) };
}

/** An eye keeps at least this far above the ground beneath it. */
export const EYE_CLEARANCE_M = 1.1;

/**
 * The same view from above the ground: a pose whose eye would be under a hill is lifted, target and all, until it clears it.
 * A flight from the river to a street up on the ridge would otherwise pass through the hillside between them.
 * @param groundAt terrain height, or null where it is not known
 */
export function clearOfGround(pose: CameraPose, groundAt: (at: LngLat) => number | null): CameraPose {
  const eye = eyeOf(pose);
  const ground = groundAt(eye.at);
  if (ground === null || eye.altitudeM >= ground + EYE_CLEARANCE_M) return pose;
  return { ...pose, altitudeM: pose.altitudeM + ground + EYE_CLEARANCE_M - eye.altitudeM };
}

/** Portrait phones need a wider vertical field to see the same street, and eyes a wider one than a lens. */
export function fovForAspect(aspect: number, firstPerson = false): number {
  const lens = aspect >= 1.2 ? 52 : clamp(52 + (1.2 - aspect) * 22, 52, 68);
  return firstPerson ? lens + 12 : lens;
}

/** Flat out, the lens opens this much wider; the boost adds a kick on top. Degrees. */
const SPEED_FOV = 9;
const BOOST_FOV = 3.5;
/** Nothing below a town pace, everything by motorway pace. m/s */
const FOV_FROM_MS = 9;
const FOV_FULL_MS = 42;

/** How much wider the lens opens with speed, degrees: the street rushes past at the edges while the car stays the size it was. */
export function speedFov(speedMs: number, boosting: boolean, firstPerson = false): number {
  const t = clamp((Math.abs(speedMs) - FOV_FROM_MS) / (FOV_FULL_MS - FOV_FROM_MS), 0, 1);
  // Smooth at both ends: it is felt, never seen to start.
  const eased = t * t * (3 - 2 * t);
  return (eased * SPEED_FOV + (boosting ? BOOST_FOV * Math.min(1, Math.abs(speedMs) / FOV_FROM_MS) : 0)) * (firstPerson ? 0.6 : 1);
}

/** Shop awnings and balconies reach this far out of a wall, and hang in this band of heights above the pavement. */
export const AWNING_REACH_M = 1.7;
export const AWNING_BAND_M: readonly [low: number, high: number] = [1.9, 4.2];

/**
 * How far to the right (+) or left (−) an eye must step to stand clear of whatever hangs off the walls beside it.
 * An eye running along a shopfront at awning height would otherwise look at the street through striped canvas.
 * Between two walls too close together for that, it keeps to the middle.
 */
export function awningShift(eye: LngLat, bearing: number, heightM: number, sightline: Sightline): number {
  if (heightM < AWNING_BAND_M[0] || heightM > AWNING_BAND_M[1]) return 0;
  const [left, right] = [-90, 90].map((side) => sightline(eye, travel(eye, bearing + side, AWNING_REACH_M), heightM, heightM));
  const [needRight, needLeft] = [AWNING_REACH_M - left!, AWNING_REACH_M - right!];
  if (needRight <= 0.01 && needLeft <= 0.01) return 0;
  if (needRight > 0.01 && needLeft > 0.01) return (needRight - needLeft) / 2;
  if (needRight > 0.01) {
    // Away from the wall on the left, as far as the street to the right is open.
    const room = sightline(eye, travel(eye, bearing + 90, needRight + AWNING_REACH_M), heightM, heightM) - AWNING_REACH_M;
    return clamp(needRight, 0, Math.max(0, (needRight + room) / 2, room));
  }
  const room = sightline(eye, travel(eye, bearing - 90, needLeft + AWNING_REACH_M), heightM, heightM) - AWNING_REACH_M;
  return -clamp(needLeft, 0, Math.max(0, (needLeft + room) / 2, room));
}

/** Granite setts under the wheels: how far the view shivers at speed, metres and degrees, and how fast. */
const COBBLE = { eyeM: 0.016, degrees: 0.11, rate: 47 } as const;

/** The part of a player that a camera has to frame. */
export interface Subject {
  /** Half its length: longer vehicles are seen from further back. */
  halfLengthM: number;
  /** The driver's eyes: metres to the left, up and ahead. */
  eyes: readonly [left: number, up: number, ahead: number];
}

interface RideRig {
  pitch: number;
  /** Eye distance at rest and flat out, on top of half the vehicle's length. */
  near: number;
  far: number;
  /** How far ahead of the player the camera looks, at rest and flat out. */
  leadNear: number;
  leadFar: number;
  /** Speed at which it is all the way out, m/s. */
  fullSpeedMs: number;
  /** The player walks relative to the view, so the view must not chase the player's every turn. */
  onFoot: boolean;
}

export type RigId = RideCamera | `foot-${RideCamera}` | 'foot-aim';

const RIDE_RIGS: Record<RigId, RideRig> = {
  // Flat out the eye falls back from the car faster than its aim runs ahead of it, or the car slides off the bottom of the picture.
  chase: { pitch: 77, near: 5.6, far: 8.6, leadNear: 1, leadFar: 1.7, fullSpeedMs: 85 / 3.6, onFoot: false },
  fpv: { pitch: 84, near: 2, far: 2, leadNear: 0, leadFar: 0, fullSpeedMs: 85 / 3.6, onFoot: false },
  wide: { pitch: 66, near: 40, far: 62, leadNear: 6, leadFar: 20, fullSpeedMs: 85 / 3.6, onFoot: false },
  'foot-chase': { pitch: 80, near: 4, far: 5, leadNear: 0.4, leadFar: 0.9, fullSpeedMs: 8, onFoot: true },
  'foot-fpv': { pitch: 88, near: 2, far: 2, leadNear: 0, leadFar: 0, fullSpeedMs: 8, onFoot: true },
  'foot-wide': { pitch: 64, near: 26, far: 30, leadNear: 2, leadFar: 4, fullSpeedMs: 8, onFoot: true },
  // Down the sights: close in over the right shoulder, looking where the barrel points.
  'foot-aim': { pitch: 85, near: 2.25, far: 2.25, leadNear: 1.1, leadFar: 1.1, fullSpeedMs: 8, onFoot: true },
};

/** Over the shoulder the camera stands this far to the player's right, and looks from this high. */
const SHOULDER_M = 0.62;
const SHOULDER_HEIGHT_M = 1.52;

/** Furthest the chase camera stretches past its normal reach in the fastest vehicles. */
const OVERSPEED = 1.5;
const CLOSEST_EYE_M = 3.4;
const CLOSEST_ON_FOOT_M = 1.9;
const TARGET_HEIGHT_M = 1.25;
const STEEPEST_WIDE = 14;
/** Riders keep their heads more level than their machines. */
const HEAD_LEAN = 0.7;

/** How a blow shakes the camera: how far, how fast it swings and how soon it is over. */
const JOLT = { eyeM: 0.34, degrees: 1.9, rate: 34, fade: 6.5 } as const;

/** Metres of open air from one point towards another, at the given heights above the ground. */
export type Sightline = (from: LngLat, to: LngLat, fromHeightM: number, toHeightM: number) => number;

/** Follows the player: eases into turns, sinks behind it on climbs and rises over it on descents. */
export class RideCameraRig {
  /** Player's drag-to-look offset, degrees. */
  orbitBearing = 0;
  orbitPitch = 0;
  private bearing = 0;
  private pitch = 77;
  private speed = 0;
  /** Share of the full eye distance that walls leave free. */
  private reach = 1;
  /** What is left of the last blow, 0..1, and how long ago it landed. */
  private shock = 0;
  private shockS = 0;
  /** The muzzle climbing after a shot, degrees still to come down. */
  private recoil = 0;
  /** Metres the eye stands aside to keep out from under an awning. */
  private aside = 0;
  /** 0..1: how hard the road is shaking the suspension, and for how long it has. */
  private rumbling = 0;
  private rumbleS = 0;

  /** Compass bearing the player looks along. */
  get viewBearing(): number {
    return wrapBearing(this.bearing + this.orbitBearing);
  }

  snap(state: Readonly<GeoScooterState>, camera: RigId): void {
    this.bearing = state.bearingDeg;
    this.pitch = RIDE_RIGS[camera].pitch;
    this.speed = 0;
    this.reach = 1;
    this.shock = 0;
    this.recoil = 0;
    this.aside = 0;
    this.rumbling = 0;
    this.orbitBearing = 0;
    this.orbitPitch = 0;
  }

  /** A shot went off: the view climbs with the barrel and settles again by itself. */
  kick(degrees: number): void {
    this.recoil = Math.min(9, this.recoil + degrees);
    this.orbitBearing += (Math.random() - 0.5) * degrees * 0.35;
  }

  /** Something hit the player, or the other way round. @param strength 0..1 */
  jolt(strength: number): void {
    if (strength < this.shock) return;
    this.shock = clamp(strength, 0, 1);
    this.shockS = 0;
  }

  /** Setts under the wheels: the view takes the weight of the car over every joint. @param amount 0..1, asked for every frame */
  rumble(amount: number): void {
    this.rumbling = clamp(amount, 0, 1);
  }

  /** A fine, fast shiver with a slower heave under it: what a stiff suspension passes on from a granite road. */
  private cobbled(pose: CameraPose, dt: number): CameraPose {
    if (this.rumbling < 0.01) return pose;
    this.rumbleS += dt;
    const t = this.rumbleS * COBBLE.rate;
    const shiver = (Math.sin(t) * 0.6 + Math.sin(t * 1.73 + 1.1) * 0.4) * this.rumbling;
    const heave = Math.sin(t * 0.21 + 0.4) * this.rumbling;
    return { ...pose, altitudeM: pose.altitudeM + shiver * COBBLE.eyeM + heave * COBBLE.eyeM * 0.8, pitch: pose.pitch + shiver * COBBLE.degrees, roll: (pose.roll ?? 0) + Math.sin(t * 0.83) * this.rumbling * COBBLE.degrees * 0.6 * DEG };
  }

  private shaken(pose: CameraPose, dt: number): CameraPose {
    if (this.shock < 0.01) return pose;
    this.shockS += dt;
    this.shock *= Math.exp(-JOLT.fade * dt);
    const swing = (rate: number, phase: number): number => Math.sin(this.shockS * JOLT.rate * rate + phase) * this.shock;
    const [lng, lat] = travel([pose.lng, pose.lat], pose.bearing + 90, swing(1, 0.6) * JOLT.eyeM * 0.6);
    return { ...pose, lng, lat, altitudeM: pose.altitudeM + swing(1.27, 1.4) * JOLT.eyeM, bearing: wrapBearing(pose.bearing + swing(0.9, 2.2) * JOLT.degrees), roll: (pose.roll ?? 0) + swing(0.8, 0) * JOLT.degrees * DEG };
  }

  /**
   * @param groundAt terrain height, or null where it has not loaded
   * @param sightline how far the view is clear of buildings
   */
  follow(state: Readonly<GeoScooterState>, camera: RigId, dt: number, subject: Subject, groundAt: (at: LngLat) => number | null, sightline: Sightline | null = null): CameraPose {
    this.recoil = damp(this.recoil, 0, 7.5, dt);
    const steady = this.steady(state, camera, dt, subject, groundAt, sightline);
    return this.shaken(this.cobbled(this.recoil > 0.01 ? { ...steady, pitch: steady.pitch + this.recoil } : steady, dt), dt);
  }

  private steady(state: Readonly<GeoScooterState>, camera: RigId, dt: number, subject: Subject, groundAt: (at: LngLat) => number | null, sightline: Sightline | null): CameraPose {
    const rig = RIDE_RIGS[camera];
    const speed = Math.abs(state.speedMs);
    const firstPerson = camera === 'fpv' || camera === 'foot-fpv';
    this.speed = damp(this.speed, clamp(speed / rig.fullSpeedMs, 0, OVERSPEED), 1.8, dt);
    let turnRate = camera === 'fpv' ? 14 : camera === 'chase' ? 3.6 + speed * 0.1 : 2;
    if (rig.onFoot) {
      this.bearing = this.viewBearing;
      this.orbitBearing = 0;
      // Swing round gently behind someone walking sideways; let them run towards the camera.
      turnRate = firstPerson || camera === 'foot-aim' ? 0 : Math.min(speed / 3, 1) * 1.3 * Math.abs(Math.sin(bearingDelta(this.bearing, state.bearingDeg) * DEG));
    } else if (speed > 1.5) {
      this.orbitBearing = damp(this.orbitBearing, 0, 1.4, dt);
      this.orbitPitch = damp(this.orbitPitch, 0, 1.4, dt);
    }
    this.bearing = wrapBearing(this.bearing + bearingDelta(this.bearing, state.bearingDeg) * (1 - Math.exp(-turnRate * dt)));
    if (firstPerson) return this.throughEyes(state, rig, subject, dt);

    const bearing = wrapBearing(this.bearing + this.orbitBearing);
    const length = camera === 'chase' ? subject.halfLengthM : 0;
    const fullDistance = length + rig.near + (rig.far - rig.near) * this.speed;
    const lead = rig.leadNear + (rig.leadFar - rig.leadNear) * this.speed;
    // Over the roof of a van rather than into its back doors.
    const aiming = camera === 'foot-aim';
    // The view rides with the body, on its springs, not with the wheels.
    const altitudeM = state.elevationM + (state.heaveM ?? 0) + state.hopHeight * (aiming ? 1 : 0) + (aiming ? SHOULDER_HEIGHT_M : TARGET_HEIGHT_M) + Math.max(0, length - 2.4) * 1.1 + state.grade * lead * 0.6;
    const ahead = travel([state.lng, state.lat], this.bearing, lead);
    const [lng, lat] = aiming ? travel(ahead, bearing + 90, SHOULDER_M) : ahead;

    let pitch = clamp(rig.pitch + (Math.atan(state.grade) / DEG) * 0.6 + this.orbitPitch * (aiming ? 1.6 : 1), 35, aiming ? 112 : 84);
    // Between tall houses the wide view climbs until it can see down into the street.
    if (sightline && (camera === 'wide' || camera === 'foot-wide')) {
      const sees = (degrees: number): boolean => {
        const eye = travel([lng, lat], bearing, -fullDistance * Math.sin(degrees * DEG));
        const height = altitudeM - state.elevationM;
        return sightline([state.lng, state.lat], eye, height, height + fullDistance * Math.cos(degrees * DEG)) >= metersBetween([state.lng, state.lat], eye) - 0.5;
      };
      while (pitch > STEEPEST_WIDE && !sees(pitch)) pitch -= 6;
    }
    // Narrow streets: come in closer rather than look through a house.
    let free = 1;
    if (sightline && (camera === 'chase' || camera === 'foot-chase' || aiming)) {
      const back = fullDistance * Math.sin(pitch * DEG);
      const height = altitudeM - state.elevationM;
      const eye = travel([lng, lat], bearing, -back);
      const clear = sightline([state.lng, state.lat], eye, height, height + fullDistance * Math.cos(pitch * DEG));
      const wanted = metersBetween([state.lng, state.lat], eye);
      // Stopped short of the wall by more than an awning's reach when the eye is at an awning's height.
      const eyeHeight = height + fullDistance * Math.cos(pitch * DEG);
      const standoff = eyeHeight >= AWNING_BAND_M[0] && eyeHeight <= AWNING_BAND_M[1] ? AWNING_REACH_M : 0.45;
      if (clear < wanted + standoff - 0.45) free = clamp((back - (wanted - clear) - standoff) / back, (aiming ? 0.9 : rig.onFoot ? CLOSEST_ON_FOOT_M : CLOSEST_EYE_M) / fullDistance, 1);
    }
    this.reach = damp(this.reach, free, free < this.reach ? 14 : 1.8, dt);
    const distanceM = fullDistance * this.reach;
    // Alongside a shopfront: step out from under whatever hangs off it.
    let step = 0;
    if (sightline && (camera === 'chase' || camera === 'foot-chase')) {
      const reachBack = distanceM * Math.sin(pitch * DEG);
      step = awningShift(travel([lng, lat], bearing, -reachBack), bearing, altitudeM - state.elevationM + distanceM * Math.cos(pitch * DEG), sightline);
    }
    this.aside = damp(this.aside, step, Math.abs(step) > Math.abs(this.aside) ? 9 : 2.2, dt);

    // Never let the hill behind swallow the camera.
    const ground = groundAt(travel([lng, lat], bearing, -distanceM * Math.sin(pitch * DEG)));
    if (ground !== null) {
      const lift = (ground + EYE_CLEARANCE_M - altitudeM) / distanceM;
      if (lift > Math.cos(pitch * DEG)) pitch = Math.acos(clamp(lift, 0, 0.9)) / DEG;
    }
    this.pitch = damp(this.pitch, pitch, pitch < this.pitch ? 9 : 3, dt);
    if (Math.abs(this.aside) < 0.005) return { lng, lat, altitudeM, distanceM, pitch: this.pitch, bearing };
    const [asideLng, asideLat] = travel([lng, lat], bearing + 90, this.aside);
    return { lng: asideLng, lat: asideLat, altitudeM, distanceM, pitch: this.pitch, bearing };
  }

  /** From the saddle or the driver's seat: the eyes lean, climb and hop with the vehicle. */
  private throughEyes(state: Readonly<GeoScooterState>, rig: RideRig, { eyes }: Subject, dt: number): CameraPose {
    const [left, up, ahead] = eyes;
    const roll = state.lean + state.camber;
    const cos = Math.cos(roll);
    const sin = Math.sin(roll);
    const aside = left * cos - up * sin;
    const heading = rig.onFoot ? this.bearing : state.bearingDeg + state.slipDeg;
    const at = travel(travel([state.lng, state.lat], heading, ahead), heading - 90, aside);
    const level = clamp(rig.pitch + (Math.atan(state.grade) / DEG) * (rig.onFoot ? 0.3 : 0.9) + this.orbitPitch * 0.9, 30, 125);
    this.pitch = damp(this.pitch, level, 10, dt);
    this.reach = 1;
    const bearing = wrapBearing(this.bearing + this.orbitBearing);
    const [lng, lat] = travel(at, bearing, rig.near * Math.sin(this.pitch * DEG));
    const eyeM = state.elevationM + (state.heaveM ?? 0) + state.hopHeight + up * cos + left * sin + ahead * state.grade;
    return { lng, lat, altitudeM: eyeM - rig.near * Math.cos(this.pitch * DEG), distanceM: rig.near, pitch: this.pitch, bearing, roll: roll * HEAD_LEAN };
  }
}

/** Opening shot: a slow orbit over the Dom Luís bridge and the avenue the game starts on, looking out to the ocean first. */
export function introPose(elapsedSec: number): CameraPose {
  return {
    lng: -8.6094,
    lat: 41.1409,
    altitudeM: 38,
    distanceM: 430,
    pitch: 72 + Math.sin(elapsedSec * 0.11) * 2,
    bearing: wrapBearing(-34 + elapsedSec * 2.2),
  };
}

const FITTING_DISTANCE_M = 5.2;
/** Views of the player to try, degrees from their back: face on first, then further round. */
const FITTING_TURNS = [155, 205, 180, 130, 230, 105, 255, 80, 280, 50, 310] as const;

/**
 * Fitting room: face to face with the player, who stands clear of the wardrobe panel.
 * @param panel share of the screen the panel covers, from the right and from the bottom
 */
export function fittingPose(
  state: Readonly<GeoScooterState>,
  panel: { right: number; bottom: number },
  screen: { aspect: number; fovDeg: number },
  sightline: Sightline,
): CameraPose {
  const at: LngLat = [state.lng, state.lat];
  // With the panel below, the player stands in the upper half of the picture: look down a little, or the eye would be in the gutter.
  const pitch = 82 - 30 * panel.bottom;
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
    return { bearing, room: Math.min(...shoulders.map((from) => sightline(from, eye, 1, 1.8))) / eyeDistance };
  });
  const best = views.reduce((a, b) => (b.room > a.room + 0.08 ? b : a));
  const zoom = clamp(best.room, 0.5, 1);
  const [lng, lat] = travel(at, best.bearing + 90, aside * zoom);
  return {
    lng,
    lat,
    altitudeM: state.elevationM + 0.98 - (panel.bottom / 2) * viewHeightM * zoom,
    distanceM: FITTING_DISTANCE_M * zoom,
    pitch,
    bearing: best.bearing,
  };
}

/** Take-off point for the drone: up and back from wherever the camera is now. */
export function dronePose(from: CameraPose): CameraPose {
  return { ...from, distanceM: clamp(from.distanceM * 24, 190, 700), pitch: 62, roll: 0 };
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
    roll: mix(from.roll ?? 0, to.roll ?? 0),
  };
}

/** Limits of the free flight. */
const DRONE = { nearest: 25, furthest: 1600, steepest: 8, flattest: 84 } as const;

/** Keep a free-flying pose sensible after the player has pulled at it. */
export function steadyDrone(pose: CameraPose): CameraPose {
  return { ...pose, distanceM: clamp(pose.distanceM, DRONE.nearest, DRONE.furthest), pitch: clamp(pose.pitch, DRONE.steepest, DRONE.flattest), bearing: wrapBearing(pose.bearing), roll: 0 };
}

/** Grab the ground and pull: screen pixels to metres at the target's distance. */
export function dragDrone(pose: CameraPose, dxPx: number, dyPx: number, viewHeightPx: number, fovDeg: number): CameraPose {
  const metresPerPixel = (2 * pose.distanceM * Math.tan((fovDeg * DEG) / 2)) / Math.max(1, viewHeightPx);
  // Towards the horizon a pixel covers more ground.
  const depth = 1 / Math.max(0.35, Math.cos(pose.pitch * DEG));
  const [lng, lat] = travel(travel([pose.lng, pose.lat], pose.bearing - 90, dxPx * metresPerPixel), pose.bearing, dyPx * metresPerPixel * depth);
  return { ...pose, lng, lat };
}

/** Moving a drone further than this means the player wants to be there. */
/** A drone flies over the roofs, never among them: at least this far above the ground under its eye. */
export const DRONE_CLEARANCE_M = 24;

/**
 * The drone's view of the same spot, from where that spot can be seen. Tilted flat with a hill or a terrace of houses
 * behind it, its eye would back into them: it looks down more steeply instead, by as much as it takes and no more.
 * The spot under the crosshair, the distance and the heading stay what they were.
 */
export function overTheRoofs(pose: CameraPose, groundAt: (at: LngLat) => number | null): CameraPose {
  const clear = (pitch: number): boolean => {
    const eye = eyeOf({ ...pose, pitch });
    const ground = groundAt(eye.at);
    return ground === null || eye.altitudeM >= ground + DRONE_CLEARANCE_M;
  };
  if (clear(pose.pitch)) return pose;
  let buried = pose.pitch;
  let open = pose.pitch;
  do open -= 2;
  while (open > DRONE.steepest && !clear(open));
  if (open <= DRONE.steepest) return { ...pose, pitch: Math.min(pose.pitch, DRONE.steepest) };
  buried = Math.min(pose.pitch, open + 2);
  // Between the last tilt that was buried and the first that was not: close enough that flying along a ridge is smooth.
  for (let k = 0; k < 5; k += 1) {
    const middle = (open + buried) / 2;
    if (clear(middle)) open = middle;
    else buried = middle;
  }
  return { ...pose, pitch: open };
}

const DRONE_MOVED_M = 25;

/** Did the player fly somewhere, or only look around? */
export function droneMoved(from: LngLat | null, to: LngLat): boolean {
  return from === null || metersBetween(from, to) > DRONE_MOVED_M;
}
