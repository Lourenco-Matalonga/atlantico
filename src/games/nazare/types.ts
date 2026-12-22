/** Surf Nazaré — domain contracts shared by the wave, the physics, the engine and the HUD. */

export type SwellPreset = 'classic15' | 'nazare22' | 'giant30';
export type WeatherMood = 'golden' | 'storm' | 'glassy';
export type SurfCameraMode = 'chase' | 'barrel' | 'heli';
export type SurfPhase = 'tow' | 'drop' | 'riding' | 'wipeout' | 'complete';

/**
 * One canyon swell. Everything is in metres and seconds.
 *
 * The game runs in the wave's own frame: the crest stays near z = 0, the shore
 * is toward -z, the open Atlantic toward +z, and the wave peels toward +x.
 */
export interface SwellConfig {
  readonly id: SwellPreset;
  readonly label: string;
  /** Trough-to-crest height of the biggest section. */
  readonly faceHeight: number;
  /** Horizontal distance from crest to trough in the pocket. */
  readonly faceWidth: number;
  /** Concavity of the face: higher is flatter at the bottom, steeper at the top. */
  readonly power: number;
  /** Mean speed of the breaking point along the wave. */
  readonly peelSpeed: number;
  /** How fast the wave itself runs at the shore. */
  readonly waveSpeed: number;
  /** Mean length of the hollow section ahead of the whitewater. */
  readonly hollow: number;
  /** Distance down the line where the canyon ends and the shoulder goes soft. */
  readonly rideLength: number;
  /** How hard the face drives the board: below ~0.037 you must work to stay ahead. */
  readonly push: number;
  /** Where a hands-off surfer settles on the face (0 = crest, 1 = trough). */
  readonly restLine: number;
  /** Seconds a standing surfer survives under the lip. */
  readonly lipGrace: number;
  readonly scoreScale: number;
}

/** The wave frozen at one instant. The same numbers feed `waveMath.ts` and the GPU. */
export interface WaveParams {
  /** Vertical scale of the unit wave profile. */
  readonly amp: number;
  readonly width: number;
  readonly power: number;
  readonly breakX: number;
  readonly peakX: number;
  readonly hollow: number;
  readonly channelX: number;
  /** Metres of water that have run under the wave so far. */
  readonly flow: number;
  readonly time: number;
  /** Converts local relative amplitude to a face height in metres. */
  readonly faceScale: number;
}

export interface WaveSample {
  height: number;
  nx: number;
  ny: number;
  nz: number;
  /** dh/dx and dh/dz. */
  gradX: number;
  gradZ: number;
  /** Steepness, rise over run. Positive on the face. */
  slope: number;
  /** 0 = trough, 1 = crest. */
  faceProgress: number;
  /** 0 = crest, 1 = trough, beyond 1 = flats. */
  faceU: number;
  /** Metres shoreward of the crest line (negative = behind the wave). */
  crestDistance: number;
  /** Metres ahead of the breaking point (negative = in the whitewater). */
  pocket: number;
  foamIntensity: number;
  inBarrelZone: boolean;
  barrelDepth: number;
  /** Height of the tip of the throwing lip. */
  lipHeight: number;
  /** How far the lip has thrown out from the crest. */
  lipOverhang: number;
  /** Trough-to-crest height of the wave at this point of the line. */
  localFaceHeight: number;
}

export interface SurfInput {
  /** -1 = carve left (down the face), +1 = carve right (up the face). */
  steer: number;
  /** +1 = lean forward and drop, -1 = stall and climb. */
  trim: number;
  /** Tuck in the barrel, pump on the open face. */
  pump: boolean;
  /** Let go of the tow rope. */
  release: boolean;
}

export type WipeoutCause = 'whitewater' | 'closeout' | 'lip' | 'pearl';
export type RideExit = 'shoulder' | 'kickout';

export type SurfEvent =
  | { readonly type: 'release'; readonly sweetSpot: number; readonly auto: boolean }
  | { readonly type: 'bottomTurn'; readonly bonus: number }
  | { readonly type: 'snap'; readonly bonus: number }
  | { readonly type: 'barrelEnter' }
  | { readonly type: 'barrelExit'; readonly seconds: number; readonly bonus: number }
  | { readonly type: 'wipeout'; readonly cause: WipeoutCause }
  | { readonly type: 'complete'; readonly exit: RideExit };

export interface SurfState {
  readonly swell: SwellPreset;
  readonly phase: SurfPhase;
  /** Wave clock, seconds since the tow began. */
  readonly t: number;
  readonly phaseTime: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Speed along the board, in the wave frame. */
  readonly speed: number;
  /** Track across the face: 0 = straight down the line, + = climbing. */
  readonly heading: number;
  readonly headingRate: number;
  /** Smoothed rail angle, -1..1. */
  readonly lean: number;
  /** 0 = standing tall, 1 = fully tucked. */
  readonly crouch: number;
  readonly speedKmh: number;
  readonly carveIntensity: number;
  readonly lipProximity: number;
  readonly wave: WaveSample;
  readonly towSweetSpot: number;
  readonly releaseQuality: number;
  readonly inBarrel: boolean;
  /** Seconds in the current barrel. */
  readonly barrelRun: number;
  readonly barrelTime: number;
  readonly bestSingleBarrel: number;
  /** Seconds spent standing up under the lip. */
  readonly lipExposure: number;
  readonly foamExposure: number;
  readonly pearlExposure: number;
  /** Seconds since the last bonus manoeuvre, so one turn never pays twice. */
  readonly turnCooldown: number;
  /** Deepest point of the current descent, as face position. */
  readonly dropDepth: number;
  /** Lowest point since the last lip snap: a snap has to be earned from below. */
  readonly climbedFrom: number;
  /** 0..1, feeds the score multiplier. */
  readonly flow: number;
  readonly multiplier: number;
  readonly score: number;
  readonly rideTime: number;
  readonly distance: number;
  readonly topSpeedKmh: number;
  readonly peakWaveM: number;
  readonly underwater: boolean;
  readonly wipeoutCause: WipeoutCause | null;
  readonly exit: RideExit | null;
  /** What happened during the last step only. */
  readonly events: readonly SurfEvent[];
}

export interface NazareHudSnapshot {
  phase: SurfPhase;
  swell: SwellPreset;
  weather: WeatherMood;
  camera: SurfCameraMode;
  waveHeightM: number;
  speedKmh: number;
  score: number;
  multiplier: number;
  towSweetSpot: number;
  /** 0..1 position of the surfer on the pocket bar (0 = foam, 1 = shoulder). */
  pocketPosition: number;
  /** Barrel section on the same bar. */
  barrelStart: number;
  barrelEnd: number;
  faceProgress: number;
  inBarrel: boolean;
  barrelDepth: number;
  barrelRun: number;
  barrelTime: number;
  needsTuck: boolean;
  /** The tube is about to close: time to drive out. */
  closing: boolean;
  summary: RideSummary | null;
}

export interface RideSummary {
  outcome: 'wipeout' | 'complete';
  cause: WipeoutCause | null;
  exit: RideExit | null;
  peakWaveM: number;
  topSpeedKmh: number;
  distanceM: number;
  barrelSec: number;
  bestBarrelSec: number;
  rideSec: number;
  score: number;
}
