/** Giants Nazaré — domain contracts shared by the wave, the physics, the engine and the HUD. */
import type { BoardId } from './quiver';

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
  readonly scoreScale: number;
}

/**
 * What makes one wave of the set different from the next. Mirrored about the peak, so
 * lefts and rights always get the same wave.
 */
export interface WaveCharacter {
  /** Number of the wave. 0 is the textbook wave, with everything at its mean. */
  readonly seed: number;
  /** Height relative to the forecast. */
  readonly height: number;
  /** Relative length of the hollow section. */
  readonly hollow: number;
  /** -1 = a fat rolling wall, +1 = a square slab that throws further. */
  readonly slab: number;
  /** Strength of the speed bowl, 0..1; how far down the ride it waits (0..1); its half-length in metres. */
  readonly bowl: number;
  readonly bowlAt: number;
  readonly bowlSpan: number;
  /** Offshore wind: chop on the face, spindrift off the crest. */
  readonly wind: number;
  /** Shifts the rhythm of the sections, radians. */
  readonly phase: number;
  /** Where along the slow swing of the sandbank this wave comes in, radians: faster early on, or faster late. */
  readonly bank: number;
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
  /** -1 = fat, +1 = slab. */
  readonly slab: number;
  /** The speed bowl: strength, metres from the peak on either wall, half-length. */
  readonly bowl: number;
  readonly bowlAt: number;
  readonly bowlSpan: number;
  readonly wind: number;
  /** 0 = a long open section, 1 = the wave has stalled, stood up and is throwing. Not a shape: the GPU has no use for it. */
  readonly section: number;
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
  /** 0..1: how far into the speed bowl this point is. */
  bowl: number;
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
  /** Work the legs on the open face, pop off the lip, grab the rail in the barrel. Always optional. */
  pump: boolean;
  /** Let go of the tow rope. */
  release: boolean;
}

/** `falls` = hung on the crest without turning and went over with it. */
export type WipeoutCause = 'whitewater' | 'closeout' | 'lip' | 'falls' | 'pearl' | 'landing';
/**
 * What is about to go wrong, early enough to do something about it:
 * `crest` running out of face without turning, `foam` the whitewater is catching up, `foamLow` the same
 * and the board is pointing down the wave or already at the bottom of it, `low` running down onto the
 * flats, `far` so far ahead that the wave is going to leave them behind, `lip` standing where the lip
 * lands, `roof` too tall for this tube, `nose` the nose is going under, `land` coming down out of the
 * air with it still pointing up.
 */
export type SurfWarning = 'crest' | 'foam' | 'foamLow' | 'low' | 'far' | 'lip' | 'roof' | 'nose' | 'land';
/** Moves that pay less every time they are repeated on the same wave. */
export type SurfMove = 'bottomTurn' | 'snap' | 'carve' | 'cutback' | 'roundhouse' | 'floater' | 'air' | 'barrel';
/** What was missing when somebody asked for a move at the lip and did not get it. */
export type MissReason = 'slow' | 'flat' | 'soft' | 'deep';
/** `shoulder` = all the way to the channel, `kickout` = over the back once there, `faded` = left behind by the wave. */
export type RideExit = 'shoulder' | 'kickout' | 'faded';

/** Off the water: skimming along the top of a throwing section, or flying clear of it. */
export type LipPlay = 'none' | 'floater' | 'air';

export type SurfEvent =
  | { readonly type: 'release'; readonly sweetSpot: number; readonly auto: boolean }
  | { readonly type: 'bottomTurn'; readonly bonus: number }
  | { readonly type: 'snap'; readonly bonus: number }
  /** A hard turn on the rail in the top third, short of the lip itself. */
  | { readonly type: 'carve'; readonly bonus: number }
  | { readonly type: 'cutback'; readonly bonus: number }
  /** A cutback carried all the way back to the whitewater and rebounded off it. */
  | { readonly type: 'roundhouse'; readonly bonus: number }
  | { readonly type: 'floater'; readonly seconds: number; readonly bonus: number }
  | { readonly type: 'air'; readonly seconds: number; readonly bonus: number }
  /** Asked for at the lip and not on: says what was missing. */
  | { readonly type: 'miss'; readonly move: 'air' | 'floater'; readonly reason: MissReason }
  | { readonly type: 'barrelEnter' }
  | { readonly type: 'barrelExit'; readonly seconds: number; readonly bonus: number }
  /** The tube shut or let them out the wrong way: it does not count. */
  | { readonly type: 'barrelLost'; readonly seconds: number }
  | { readonly type: 'wipeout'; readonly cause: WipeoutCause }
  | { readonly type: 'complete'; readonly exit: RideExit };

export interface SurfState {
  readonly swell: SwellPreset;
  /** Which wave of the set this is; see `waveCharacter`. */
  readonly waveSeed: number;
  /** What is under their feet: see `quiver.ts`. */
  readonly board: BoardId;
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
  /** Sideways load of the turn in g: + swinging right, - swinging left. */
  readonly carveG: number;
  /** 0..1: the turn wound up in the rail and the knees, waiting to be let go up the face. */
  readonly turnLoad: number;
  /** Where the legs are in their stroke while Shift is held, radians. 0 = not pumping. */
  readonly pumpPhase: number;
  /** 0..1: how hard the legs are driving the board right now. */
  readonly pumpDrive: number;
  /** 0..1: how well the last few strokes linked up. Good rhythm outruns the section. */
  readonly rhythm: number;
  readonly lipPlay: LipPlay;
  /** Metres between the board and the water under it. */
  readonly air: number;
  /** Peak height reached during the current air. */
  readonly peakAir: number;
  /** Climb rate and time aloft while `lipPlay` is on. */
  readonly airSpeed: number;
  readonly airTime: number;
  /** Seconds spent on top of the section before dropping back in; 0 for a plain air. */
  readonly floatTime: number;
  readonly carveIntensity: number;
  readonly lipProximity: number;
  readonly wave: WaveSample;
  readonly towSweetSpot: number;
  readonly releaseQuality: number;
  readonly inBarrel: boolean;
  /** Seconds under the lip in the current unbanked barrel run. */
  readonly barrelRun: number;
  /** Seconds since the lip was last over the surfer, while `inBarrel`. */
  readonly barrelGap: number;
  /** Seconds since the surfer was last deep in the tube. */
  readonly deepAgo: number;
  /** Unbanked barrel score held until a clean exit into daylight. */
  readonly pendingBarrelScore: number;
  readonly barrelTime: number;
  readonly bestSingleBarrel: number;
  readonly foamExposure: number;
  readonly lipExposure: number;
  readonly pearlExposure: number;
  /** Times the board has hung on the lip since it was last properly down the face. Too many and it goes over. */
  readonly lipStrikes: number;
  readonly warning: SurfWarning | null;
  /** Seconds the current warning has been on. */
  readonly warnedFor: number;
  /** Seconds the weight has been forward, and Shift down. A move at the lip needs a fresh press. */
  readonly forwardHeld: number;
  readonly pumpHeld: number;
  /** Seconds the legs have rested since the last push, or had when this one began. */
  readonly pumpRest: number;
  /** 0..1: folded up on the open face with no push left in the legs, which only slows the board. */
  readonly squat: number;
  /** Seconds of steering since letting go of the rope. */
  readonly steered: number;
  /** The ride ended at the bottom of the wave rather than on it. */
  readonly endedLow: boolean;
  /** The weight was already forward when the whitewater won, as the prompt asks. */
  readonly endedLeaning: boolean;
  /** Highest and lowest point since the last scored turn: a turn has to cover some face to count. */
  readonly rangeTop: number;
  readonly rangeBase: number;
  /** How often each move has been paid for on this wave. */
  readonly repertoire: Readonly<Partial<Record<SurfMove, number>>>;
  /** Seconds since the last bonus manoeuvre, so one turn never pays twice. */
  readonly turnCooldown: number;
  /** Deepest point of the current descent, as face position. */
  readonly dropDepth: number;
  /** Lowest point since the last lip snap: a snap has to be earned from below. */
  readonly climbedFrom: number;
  /** Seconds left of the whip off the lip. */
  readonly lipTurn: number;
  /** Steepest track up the face since the surfer came into the top third, radians; 0 = not there. */
  readonly topClimb: number;
  /** Highest point of that climb, as face position. */
  readonly topReach: number;
  /** How far the current cutback has swung back toward the peak, radians. */
  readonly cutbackSwing: number;
  /** Closest the current cutback has come to the whitewater, metres. */
  readonly cutbackPocket: number;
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
  /** The wall being ridden; on the rope, the one that letting go now leads to. */
  direction: WaveSide;
  towSweetSpot: number;
  bar: PocketBarView;
  inBarrel: boolean;
  grabbing: boolean;
  barrelDepth: number;
  barrelRun: number;
  /** The whitewater or pitching lip is right on top of the surfer. */
  /** It has already begun to go wrong: a moment or two from a wipeout. */
  imminent: boolean;
  danger: boolean;
  /** What is about to go wrong. */
  warning: SurfWarning | null;
  /** Seconds since the phase began, on the game's own clock: it stops when the game does. */
  phaseTime: number;
  /** 0..1: rhythm of the pumping, for the drive meter. */
  drive: number;
  /** 0..1: mist blown over the lens as the tube spits. */
  mist: number;
  /** What the canyon buoy says about this wave, while it is still news. */
  buoy: BuoyReport | null;
  board: BoardId;
}

/** One line of telemetry from the canyon buoy at the start of a wave. */
export interface BuoyReport {
  /** Where the swell comes from and its period, e.g. `WNW 18s`. */
  swell: string;
  /** Height of this wave and what it breaks on, e.g. `22.4m Canyon Peak`. */
  size: string;
  /** What kind of wave it is, e.g. `Hollow Left Slab`. */
  call: string;
}

/** The one thing worth doing differently next time. */
export type RideLesson = 'steer' | 'low' | 'slow' | 'late' | 'crest' | 'lip' | 'deep' | 'nose' | 'landing' | 'far';

export interface RideSummary {
  outcome: 'wipeout' | 'complete';
  cause: WipeoutCause | null;
  lesson: RideLesson | null;
  exit: RideExit | null;
  side: WaveSide;
  peakWaveM: number;
  topSpeedKmh: number;
  distanceM: number;
  barrelSec: number;
  bestBarrelSec: number;
  rideSec: number;
  score: number;
  swell: SwellPreset;
  board: BoardId;
  /** 0..1: how close to the throwing peak they let go of the rope. */
  commitment: number;
  /** What was done on the wave, and how often. */
  moves: Readonly<Partial<Record<SurfMove, number>>>;
}
