/** Scooter Porto — domain types shared by the pure simulation, the 3D world and the HUD. */

export type LightingMood = 'golden' | 'noon' | 'dusk';
export type CameraMode = 'chase' | 'fpv' | 'flyover';
export type DeckLevel = 'ground' | 'lower_bridge' | 'upper_bridge';
export type SurfaceKind = 'cobble' | 'asphalt' | 'grass' | 'water';

export type PortoLandmarkId =
  | 'ribeira'
  | 'dom-luis-lower'
  | 'dom-luis-upper'
  | 'se-porto'
  | 'sao-bento'
  | 'clerigos'
  | 'livraria-lello'
  | 'gaia-cellars';

export interface PortoLandmark {
  id: PortoLandmarkId;
  name: string;
  /** Fits a map label or an arrow caption. */
  shortName: string;
  subtitle: string;
  district: string;
  /** One authentic sentence for the discovery postcard. */
  fact: string;
  x: number;
  z: number;
  deck: DeckLevel;
  /** Heading the scooter faces after a fast travel (radians, see `ScooterState.heading`). */
  spawnHeading: number;
}

export interface ScooterInput {
  /** 0..1 */
  throttle: number;
  /** 0..1 — brakes, then reverses once stopped. */
  brake: number;
  /** -1 = full left, +1 = full right. */
  steer: number;
  boost: boolean;
  hop: boolean;
}

/**
 * World axes: +x east, +y up, +z south (the Douro flows along x).
 * Heading `h` faces `(sin h, cos h)` in (x, z), i.e. it is a three.js `rotation.y`
 * for a model that looks down +z.
 */
export interface ScooterState {
  x: number;
  y: number;
  z: number;
  heading: number;
  /** Signed forward speed, m/s. */
  speed: number;
  /** Vertical speed while airborne, m/s. */
  vy: number;
  airborne: boolean;
  /** Smoothed handlebar position, -1..1. */
  steer: number;
  /** Roll into the corner, radians. Positive = leaning right. */
  lean: number;
  /** Weight transfer, radians. Positive = nose up (squat), negative = brake dive. */
  pitch: number;
  /** Road grade under the wheels, radians. Positive = climbing. */
  slope: number;
  /** Suspension travel, metres (cobble chatter + landings). */
  suspension: number;
  /** Total wheel rotation, radians. */
  wheelSpin: number;
  deck: DeckLevel;
  surface: SurfaceKind;
  /** Strength of a wall hit that began this step (m/s into the wall), else 0. */
  impact: number;
  /** True while sliding along an obstacle. */
  scraping: boolean;
  /** Odometer, metres. */
  distance: number;
  /** Times the rider has been fished out of the Douro. */
  recoveries: number;
  safeX: number;
  safeY: number;
  safeZ: number;
  safeHeading: number;
}

/** Oriented box obstacle. `rotation` is a three.js `rotation.y`; 0 / undefined = axis aligned. */
export interface ColliderBox {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  rotation?: number;
  minY: number;
  maxY: number;
}

export interface DeliveryState {
  status: 'idle' | 'active' | 'complete';
  /** Index of the stop being driven to (0-based). */
  stopIndex: number;
  totalStops: number;
  elapsedSec: number;
  targetId: PortoLandmarkId | null;
  lastTimeSec: number | null;
  isNewBest: boolean;
}

export interface PortoHudSnapshot {
  /** `intro` = opening flyover, `drone` = free flight, `ride` = on the scooter. */
  phase: 'intro' | 'drone' | 'ride';
  cameraMode: CameraMode;
  mood: LightingMood;
  speedKmh: number;
  elevationM: number;
  district: string;
  boosting: boolean;
  x: number;
  z: number;
  heading: number;
  discovered: readonly PortoLandmarkId[];
  delivery: DeliveryState;
  /** Metres to the active delivery stop. */
  targetDistanceM: number | null;
  /** Angle to the stop relative to the view, radians, clockwise-positive. */
  targetBearing: number | null;
}
