/** Surf Nazaré — domain contracts shared by the wave, the physics, the engine and the HUD. */

export type SwellPreset = 'classic15' | 'nazare22' | 'giant30';
export type WeatherMood = 'golden' | 'storm' | 'glassy';
export type SurfCameraMode = 'chase' | 'barrel' | 'heli';
export type SurfPhase = 'tow' | 'drop' | 'riding' | 'wipeout' | 'complete';

/** Seen by a surfer facing the beach: a left peels toward -x, a right toward +x. */
export type WaveSide = 'left' | 'right';
/** -1 = left, +1 = right, 0 = not committed yet. */
export type RideDirection = -1 | 0 | 1;

/**
 * One canyon swell. Everything is in metres and seconds.
 *
 * The game runs in the wave's own frame: the crest stays near z = 0, the shore
 * is toward -z and the open Atlantic toward +z. The peak stands up at x = 0 and
 * splits into two walls, one peeling toward -x and one toward +x.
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
  /** Mean speed at which each breaking point runs away from the peak. */
  readonly peelSpeed: number;
  /** How fast the wave itself runs at the shore. */
  readonly waveSpeed: number;
  /** Mean length of the hollow section ahead of the whitewater. */
  readonly hollow: number;
  /** Distance from the peak, either way, where the canyon ends and the shoulder goes soft. */
  readonly rideLength: number;
  /** How hard the steep face drives the board. */
  readonly push: number;
  /** How firmly the pocket holds a surfer in place: softer on the big days. */
  readonly grip: number;
  /** Where a hands-off surfer settles on the face (0 = crest, 1 = trough). */
  readonly restLine: number;
  readonly scoreScale: number;
}

/** The wave frozen at one instant. The same numbers feed `waveMath.ts` and the GPU. */
export interface WaveParams {
  /** Vertical scale of the unit wave profile. */
  readonly amp: number;
  readonly width: number;
  readonly power: number;
  /**
   * Where each wall is breaking. Until the peak throws, left is still to the
   * right of right: the two walls overlap and nothing has broken.
   */
  readonly breakRightX: number;
  readonly breakLeftX: number;
  readonly hollow: number;
  readonly channelRightX: number;
  readonly channelLeftX: number;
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
  /** Which wall this point belongs to. */
  side: WaveSide;
  /** Metres ahead of the nearest breaking point (negative = in the whitewater). */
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
  /** -1 = turn left, +1 = turn right, as seen from behind the surfer. */
  steer: number;
  /** +1 = lean forward and drop, -1 = lean back: climb and stall. */
  trim: number;
  /** Pump on the open face, grab the rail in the barrel. Always optional. */
  pump: boolean;
  /** Let go of the tow rope. */
  release: boolean;
}

export type WipeoutCause = 'whitewater' | 'closeout';
export type RideExit = 'shoulder' | 'kickout';

export type SurfEvent =
  | { readonly type: 'release'; readonly sweetSpot: number; readonly auto: boolean }
  | { readonly type: 'bottomTurn'; readonly bonus: number }
  | { readonly type: 'snap'; readonly bonus: number }
  | { readonly type: 'cutback'; readonly bonus: number }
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
  /** Track over the water: 0 = straight at the beach, +π/2 = right along the wall, -π/2 = left. */
  readonly heading: number;
  readonly headingRate: number;
  /** The wall the surfer has committed to. */
  readonly direction: RideDirection;
  /** The wall the surfer is on right now. */
  readonly rideSide: WaveSide;
  /** Last side picked on the rope, -1..1. */
  readonly towAim: number;
  /** Smoothed rail angle, -1 = hard left, +1 = hard right. */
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
  readonly foamExposure: number;
  /** Seconds since the last bonus manoeuvre, so one turn never pays twice. */
  readonly turnCooldown: number;
  /** Deepest point of the current descent, as face position. */
  readonly dropDepth: number;
  /** Lowest point since the last lip snap: a snap has to be earned from below. */
  readonly climbedFrom: number;
  /** How far the current cutback has swung back toward the peak, radians. */
  readonly cutbackSwing: number;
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

/** Every position on the pocket bar is 0..1 from the far left wall to the far right one. */
export interface PocketBarView {
  foamFrom: number;
  foamTo: number;
  leftBarrel: number;
  rightBarrel: number;
  /** Width of one barrel pocket. */
  barrelWidth: number;
  surfer: number;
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
  /** The wall being ridden, or `peak` while it is still undecided. */
  direction: WaveSide | 'peak';
  towSweetSpot: number;
  bar: PocketBarView;
  inBarrel: boolean;
  barrelDepth: number;
  barrelRun: number;
  /** The whitewater is on the surfer's tail. */
  danger: boolean;
}

export interface RideSummary {
  outcome: 'wipeout' | 'complete';
  cause: WipeoutCause | null;
  exit: RideExit | null;
  side: WaveSide;
  peakWaveM: number;
  topSpeedKmh: number;
  distanceM: number;
  barrelSec: number;
  bestBarrelSec: number;
  rideSec: number;
  score: number;
}
