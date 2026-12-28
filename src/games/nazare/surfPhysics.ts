/**
 * Big-wave surfing as a deterministic, skill-based state machine: same input, same ride.
 *
 * Nothing here steers for the player, and nothing here is a coin flip:
 *  - A/D roll the board onto a rail and the rail turns it. Left ALWAYS carves left on screen and
 *    right always right, everywhere on the face and inside the barrel. A tap is a nudge, a held key
 *    a full carve, and there is only so far up the face a rail will hold.
 *  - Hands off, the fins settle the board onto a line running along the wave and slowly down it. That
 *    line is a little slower than the wave: it buys time, it never makes the section.
 *  - W is weight forward: down the line and faster. Kept there on a steep drop the nose goes under.
 *  - S is weight back: tighter turns off the bottom and the top, and a brake that lets the tube
 *    catch up.
 *  - Speed comes from the drop, from bottom turns that carry it back up, and from pumping: Shift with
 *    each turn up the face, one press for one push.
 *  - The lip is where turns pay, and it is not a wall: arrive without a turn, a pop (Shift) or a
 *    float (W) and the board hangs there. Do it twice and the surfer goes over with it.
 *
 * The board under them (`quiver.ts`) only ever scales these: the tow gun leaves every one as it is.
 *
 * Every way to fall is announced by `warning` before it can happen, and barrels only count when the
 * lip really was overhead and the surfer came out again.
 */
import { QUIVER, type BoardId } from './quiver';
import type {
  MissReason,
  RideDirection,
  RideExit,
  RideLesson,
  RideSummary,
  SurfEvent,
  SurfInput,
  SurfMove,
  SurfState,
  SurfWarning,
  SwellConfig,
  SwellPreset,
  WaveParams,
  WaveSample,
  WipeoutCause,
} from './types';
import {
  PEAK_BREAKS_AT,
  SWELL_CONFIGS,
  breakingSpeed,
  clamp,
  damp,
  lipLanding,
  lipThrow,
  mix,
  peakX,
  sampleWaveAt,
  smoothstep,
  waveCharacter,
  waveCrestZ,
  waveHollow,
  waveParams,
  wavePocket,
} from './waveMath';

export const SURF_STEP = 1 / 120;
export const IDLE_INPUT: SurfInput = { steer: 0, trim: 0, pump: false, release: false };

const GRAVITY = 9.81;
const DRAG = 0.021;
const ALONG = Math.PI / 2;
/** Real Nazaré tow-in speed cap (~90 km/h water-frame equivalent). */
const TOP_SPEED = 25.5;
/** Max board rail roll angle in radians (~53°). */
const MAX_RAIL_RAD = 0.92;
/** Turn rate of a fully buried rail at the speed of the wave, rad/s. */
const RAIL_TURN = 2.0;
/** Between these two climbs a held rail runs out of face to turn up, radians. */
const HOLD_FROM = 0.5;
const HOLD_TO = 0.95;
/** A rail rolls most of the way in quickly and the rest slowly, so a tap is a nudge and a held key a carve. Full rail per second. */
const ROLL_IN = 4.6;
const ROLL_DEEP = 1.7;
const ROLL_OUT = 9;
/**
 * How steeply a flat board runs down the wave, up under the lip and low on the face, radians. The water
 * racing up the wall all but carries a board that is high, and lets go of one that is low: whichever way
 * it starts to drift it drifts faster, so no fixed lean of the board holds a line for long.
 */
const SINK_TOP = 0.08;
const SINK_LOW = 0.52;
/** Not over the edge yet: the board points down the wave until it goes, radians. */
const LEDGE = 0.65;
/** How much steeper it runs with the weight forward, and the steepest line it ever settles on by itself, radians: short of burying the nose. */
const NOSE_DOWN = 0.3;
const STEEPEST = 0.82;
/** Share of that the water racing up the inside of a tube takes away. */
const TUBE_LIFT = 0.3;
/** How hard the water turns the board away from the middle of the face, rad/s for each face-height off it. */
const DRAW = 1;
const DRAW_AT = 0.45;
/** How far the ribs in the wall push a board off that line, radians. */
const RIBS = 0.09;
/** How quickly a flat board settles onto its own line, and the most it ever turns doing so, rad/s. */
const SETTLE = 2.1;
const SETTLE_MAX = 1.05;
/** Release with the peak this close to throwing and the drop lands right in the pocket. */
const SWEET_POCKET = 34;
const SWEET_WIDTH = 13;
/** The peak will not wait any longer: the wave takes the surfer with it. */
const TOW_MIN_POCKET = 30;
const TOW_MAX_SECONDS = 12;
/** How far along the crest the ski can carry a surfer toward either shoulder. */
const TOW_REACH = 14;
const TOW_DRIFT = 7;
/** Speed off the rope, as a fraction of the wave's own; the drop does the rest. */
const LAUNCH = 0.7;
/** The bottom falls out of the wave on the drop: more of gravity goes into speed than on the face. */
const DROP_PULL = 1.35;
/** Once the peak is this close to throwing, the other wall is out of reach; before that, how far across it is. */
const SWITCH_MIN_POCKET = 13;
const SWITCH_REACH = 0.8;
const SWITCH_MARGIN = 4;
/** Pointing straight down the drop, the board comes round this much quicker. */
const DROP_PIVOT = 1.7;
/** Where the power of the wave is, metres ahead of the break, and how quickly it is worth less further out. */
const POWER_AT = 14;
const POWER_REACH = 28;
/** Points for riding it all the way out. */
const MADE_IT = 2500;
/** You have to have ridden the wave before stepping off the back of it counts as making it. */
const KICKOUT_MIN_RIDE = 14;
/** Out here the wall leans back and stops driving the board, metres ahead of the break. */
const FAT_FROM = 38;
const FAT_TO = 62;
/** How fast a fat shoulder rolls on underneath a board that cannot keep up, as a fraction of the wave's own speed. */
const LEFT_BEHIND = 0.3;
/** Past the channel marker by this much the canyon is behind you. */
const SHOULDER_EXIT = 70;
const TURN_COOLDOWN = 0.95;

/** Forward push of one unit of rhythmic leg work against the steep wall, m/s² for every m/s of the wave's own speed. */
const PUMP_POWER = 0.15;
/** One press is one push of the legs, this long. They need this much rest before there is another in them. */
const STROKE = 1.1;
const STROKE_REST = 0.35;
/** Drive lost on the open face by anyone who stays folded up between pushes, and how fast that sets in and wears off, 1/s. */
const SQUAT = 0.8;
const SQUAT_RATE = 2;
/** Speed a fully loaded bottom turn hands back over the next couple of seconds, as a fraction of the wave's own. */
const SLINGSHOT = 0.8;
/** How fast it does so, 1/s: going up the face, and in trim. */
const UNWIND = 0.9;
const UNWIND_TRIM = 0.6;
/** The rail loads from here down, where there is a wall to be thrown back up. Wobbling about higher up earns nothing. */
const LOAD_FROM = 0.4;
/** Share of that lost under a full lip: there is no room in a tube for a proper bottom turn. */
const TUBE_FLAT = 0.6;
/** Seconds the board takes to whip round on an off-the-lip snap. */
const LIP_TURN = 0.26;
/** Speed left after hanging on the lip without turning. */
const HANG_SPEED = 0.62;
/** A press counts as aimed at the lip for this long. Holding a key all the way up is not a move. */
const FRESH_PRESS = 1.1;
/** Longest anyone stays skimming on top of a throwing section. */
const FLOAT_SECONDS = 1.5;
/** Seconds of whitewater forgiven right after stomping a lip landing. */
const LANDING_GRACE = 0.55;
/** Minimum clean barrel duration required to bank a made barrel. */
const MIN_MADE_BARREL = 0.45;
/** What a second in the right place pays, and what good rhythm adds to it and to the flow. */
const POCKET_PAY = 38;
const RHYTHM_PAY = 30;
const RHYTHM_FLOW = 0.04;
/** What a second deep in the tube pays, and what a hand on the rail adds. */
const TUBE_PAY = 1200;
const TUBE_GRAB = 600;
/** The first seconds in there are worth the most: a longer tube always pays, camping in one does not. */
const TUBE_FULL = 4;
/** Points and flow lost to sawing at the rail in there. */
const TUBE_QUIET = 0.7;
const TUBE_FUSS = 2;
/** Out from under the lip for this long and the barrel is over. */
const BARREL_GAP = 0.3;
/** Seconds of falling before the lip or the nose can catch anyone. */
const DROP_GRACE = 1.5;
/** Seconds under the landing lip, too tall in a slab, or nose-heavy on the drop before it goes wrong. */
const LIP_FUSE = 1.4;
const ROOF_FUSE = 1.3;
const NOSE_FUSE = 0.85;
/** Pointing down the wave more steeply than this with the weight forward puts the nose under, radians. */
const PEARL_FROM = 0.92;
/** How far either side of the landing lip counts as standing under it, as a fraction of the face. */
const LIP_BAND = 0.05;
/** How far ahead, in seconds, the surfer is told about the lip above and the whitewater behind. */
const CREST_LEAD = 0.85;
const FOAM_LEAD = 2.4;
const FOAM_LEAD_TUBE = 1.4;
/** Always worth saying with the whitewater this close, and until it is that far behind again, metres. */
const FOAM_NEAR = 7;
const FOAM_CLEAR = 12;
/** Seconds in the landing zone before anybody is told: a turn goes through it in less. */
const LIP_GRACE = 0.25;
/** Running down the face, the surfer is told this many seconds before the board gets to this height on it. */
const LOW_LEAD = 0.5;
const LOW_LINE = 0.72;
/** Out past here the wave is going to roll on without them, until they are this close to it again, metres ahead of the break. */
const FAR = 36;
const FAR_CLEAR = 28;
/** Shortest time a warning stays on, seconds, unless something more urgent comes up. */
const WARNING_HOLD = 0.4;
/** Leaning forward this long before the end, seconds, is having done as told. */
const COMPLIED = 0.8;
/** Seconds in a tube before it is worth saying that it did not count. */
const LOST_BARREL = 1;
const URGENCY: Record<SurfWarning, number> = { far: 0, low: 1, crest: 1, foam: 2, foamLow: 2, lip: 2, land: 2, roof: 3, nose: 3 };
/** Drive of a board just standing in trim, relative to `push`, and what leaning on the nose adds. */
const TRIM_POWER = 0.7;
/** Drive lost deep in the tube by anyone neither tucked in nor driving for the exit. */
const TUBE_SLOW = 0.4;
/** Share of that a hand on the rail saves: enough to stay in there a while, not to get out again. */
const TUCK_SAVES = 0.5;
/** How much of the draw of the open face a tube takes away. */
const TUBE_HOLD = 0.4;
/** Extra drag out on the flat water in front of the wave, relative to `DRAG`. */
const FLATS_DRAG = 2.2;
/** How far ahead of the feathering lip there is still an edge to launch from, metres. */
const RAMP = 7;
/** Times the board may hang on the lip before the surfer goes over with it. */
const MAX_HANGS = 1;
/** Running this far down the face again makes up for them. */
const HANG_FORGIVEN = 0.6;
/** Weight forward: more drive, less drag. */
const W_POWER = 0.2;
const W_DRAG = 0.1;
/** Seconds of being rolled by whitewater before the board is gone. */
const FOAM_FUSE = 0.55;
/** Face a surfer has to cover between two turns for the second to count as one. */
const TURN_TRAVEL = 0.25;
/** A move is worth this much less each time it is repeated on the same wave, down to a floor. */
const REPEAT = 0.68;
const REPEAT_FLOOR = 0.12;

function approach(current: number, target: number, step: number): number {
  return Math.abs(target - current) <= step ? target : current + Math.sign(target - current) * step;
}

function axis(value: number): number {
  return Number.isFinite(value) ? clamp(value, -1, 1) : 0;
}

/** Speed over the water: along the line, plus the wave's own run at the beach. */
function speedKmh(swell: SwellConfig, vx: number, vz: number): number {
  return 3.6 * Math.hypot(0.75 * vx, 0.92 * swell.waveSpeed - 0.35 * vz);
}

function sweetSpotAt(pocket: number): number {
  const off = (pocket - SWEET_POCKET) / SWEET_WIDTH;
  return Math.exp(-off * off);
}

/** Track up (+) or down (-) the face of the wall in direction `dir`. */
export function climbOf(heading: number, dir: RideDirection): number {
  return (dir === 0 ? Math.abs(heading) : dir * heading) - ALONG;
}

/** The wall this surfer will take if they let go now without choosing: where they aimed, else the side they drifted to, else this wave's own. */
export function wallAhead(state: Pick<SurfState, 'towAim' | 'x' | 'waveSeed'>): -1 | 1 {
  if (Math.abs(state.towAim) > 0.3) return state.towAim < 0 ? -1 : 1;
  if (Math.abs(state.x) > 1.5) return state.x < 0 ? -1 : 1;
  return state.waveSeed % 2 === 0 ? 1 : -1;
}

/** What the next `move` is worth, 1 = full price. Variety pays; the same turn over and over does not. */
export function freshness(repertoire: SurfState['repertoire'], move: SurfMove): number {
  return Math.max(REPEAT ** (repertoire[move] ?? 0), REPEAT_FLOOR);
}

/**
 * What a pop off the lip is short of, if anything. The ramp is where the lip is just starting to go:
 * further out there is none, and where it has thrown there is a roof in the way. `behind` is how far
 * over the lip has come a board-length or two nearer the break.
 */
function airNeeds(fast: number, climb: number, thrown: number, behind: number): MissReason | null {
  return thrown > 0.9 ? 'deep' : behind < 0.02 ? 'soft' : fast < 0.62 ? 'slow' : climb < 0.2 ? 'flat' : null;
}

/** A floater needs a section that is throwing, and the speed to stay on top of it. */
function floatNeeds(fast: number, thrown: number): MissReason | null {
  return thrown < 0.06 ? 'soft' : fast < 0.55 ? 'slow' : null;
}

function used(repertoire: SurfState['repertoire'], move: SurfMove): SurfState['repertoire'] {
  return { ...repertoire, [move]: (repertoire[move] ?? 0) + 1 };
}

/** On the rope behind wave number `waveSeed` of the set. */
export function createSurfState(preset: SwellPreset, waveSeed = 0, board: BoardId = 'gun'): SurfState {
  const swell = SWELL_CONFIGS[preset];
  const params = waveParams(0, swell, waveSeed);
  const x = 0;
  const z = waveCrestZ(x) + TOW_BACK;
  const wave = sampleWaveAt(params, x, z);
  return {
    swell: preset,
    waveSeed,
    board,
    phase: 'tow',
    t: 0,
    phaseTime: 0,
    x,
    y: wave.height,
    z,
    speed: 3,
    heading: 0,
    headingRate: 0,
    direction: 0,
    rideSide: 'right',
    towAim: 0,
    lean: 0,
    crouch: 0.2,
    speedKmh: 3.6 * swell.waveSpeed,
    carveG: 0,
    turnLoad: 0,
    pumpPhase: 0,
    pumpDrive: 0,
    rhythm: 0,
    lipPlay: 'none',
    air: 0,
    peakAir: 0,
    airSpeed: 0,
    airTime: 0,
    floatTime: 0,
    carveIntensity: 0,
    lipProximity: 0,
    wave,
    towSweetSpot: sweetSpotAt(wave.pocket),
    releaseQuality: 0,
    inBarrel: false,
    barrelRun: 0,
    barrelGap: 0,
    deepAgo: Infinity,
    pendingBarrelScore: 0,
    barrelTime: 0,
    bestSingleBarrel: 0,
    foamExposure: 0,
    lipExposure: 0,
    pearlExposure: 0,
    lipStrikes: 0,
    warning: null,
    warnedFor: 0,
    forwardHeld: 0,
    pumpHeld: 0,
    pumpRest: STROKE_REST,
    squat: 0,
    steered: 0,
    endedLow: false,
    endedLeaning: false,
    rangeTop: 1,
    rangeBase: 0,
    repertoire: {},
    turnCooldown: 0,
    dropDepth: 0,
    climbedFrom: 0,
    lipTurn: 0,
    topClimb: 0,
    topReach: 1,
    cutbackSwing: 0,
    cutbackPocket: Infinity,
    flow: 0,
    multiplier: 1,
    score: 0,
    rideTime: 0,
    distance: 0,
    topSpeedKmh: 0,
    peakWaveM: 0,
    underwater: false,
    wipeoutCause: null,
    exit: null,
    events: [],
  };
}

/** Advance the ride by `dt` seconds. Never mutates `state`. */
export function stepSurf(state: SurfState, input: SurfInput, dt: number): SurfState {
  if (!Number.isFinite(dt) || dt <= 0) return state;
  const safe: SurfInput = {
    steer: axis(input.steer),
    trim: axis(input.trim),
    pump: input.pump,
    release: input.release,
  };
  switch (state.phase) {
    case 'tow':
      return stepTow(state, safe, dt);
    case 'drop':
    case 'riding':
      return state.lipPlay === 'none' ? stepRide(state, safe, dt) : stepAloft(state, safe, dt);
    case 'wipeout':
      return stepWipeout(state, dt);
    case 'complete':
      return stepComplete(state, dt);
  }
}

function lipProximity(wave: WaveSample): number {
  const near = 1 - smoothstep(4, 62, Math.abs(wave.pocket));
  return near * (1 - 0.5 * smoothstep(0.8, 1.6, wave.faceU));
}

// ------------------------------------------------------------------------- tow

/** Metres behind the crest at the start of the tow, and at the end of it. */
const TOW_BACK = 15;
const TOW_FRONT = 4.5;

function stepTow(state: SurfState, input: SurfInput, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const t = state.t + dt;
  const params = waveParams(t, swell, state.waveSeed);
  const towAim = Math.abs(input.steer) > 0.15 ? damp(state.towAim, Math.sign(input.steer), 16, dt) : state.towAim;
  const lean = damp(state.lean, input.steer * 0.7, 5, dt);
  const vx = TOW_DRIFT * lean;
  const x = clamp(state.x + vx * dt, -TOW_REACH, TOW_REACH);
  const line = waveCrestZ(x) + mix(TOW_BACK, TOW_FRONT, smoothstep(0, 4.2, t));
  const z = damp(state.z, line, 4, dt);
  const wave = sampleWaveAt(params, x, z);
  const towSweetSpot = sweetSpotAt(wave.pocket);
  const kmh = damp(state.speedKmh, 3.6 * Math.hypot(vx, swell.waveSpeed), 4, dt);
  const next: SurfState = {
    ...state,
    t,
    phaseTime: state.phaseTime + dt,
    x,
    y: wave.height,
    z,
    speed: Math.hypot(vx, 3),
    heading: damp(state.heading, 0.55 * lean, 5, dt),
    headingRate: 0,
    rideSide: wave.side,
    towAim,
    lean,
    crouch: damp(state.crouch, 0.25, 5, dt),
    speedKmh: kmh,
    carveIntensity: damp(state.carveIntensity, 0.12 + 0.3 * Math.abs(lean), 6, dt),
    lipProximity: 0.6 * lipProximity(wave),
    wave,
    towSweetSpot,
    events: [],
  };

  const auto = wavePocket(params, peakX(params)) < TOW_MIN_POCKET || next.phaseTime > TOW_MAX_SECONDS;
  if (!input.release && !auto) return next;
  const quality = input.release ? towSweetSpot : 0.25 * towSweetSpot;
  // Held right now, picked on the rope, or failing both the wall the surfer is already leaning to.
  const direction = Math.abs(input.steer) > 0.2 ? (input.steer < 0 ? -1 : 1) : wallAhead(next);
  return {
    ...next,
    phase: 'drop',
    phaseTime: 0,
    direction,
    speed: LAUNCH * swell.peelSpeed + 2.4 * quality,
    // Angled across the face from the first metre: straight down is where the lip lands.
    heading: 0.62 * direction,
    releaseQuality: quality,
    flow: 0.25 * quality,
    score: Math.round(350 * quality * swell.scoreScale),
    events: [{ type: 'release', sweetSpot: quality, auto: !input.release }],
  };
}

// ------------------------------------------------------------------------ ride

/**
 * Which wall the surfer is committed to. Leaning hard the other way on the drop changes it, for as
 * long as there is time to get across before the peak throws. Past that it would only be a trap.
 */
function chooseDirection(state: SurfState, params: WaveParams): -1 | 1 {
  if (state.direction === 0) return state.rideSide === 'left' ? -1 : 1;
  if (state.phase !== 'drop' || state.lean * state.direction > -0.75) return state.direction;
  const across = state.direction * (state.x - peakX(params));
  const room = wavePocket(params, peakX(params)) - SWITCH_MIN_POCKET;
  return across < SWITCH_REACH * room - SWITCH_MARGIN ? (state.direction > 0 ? -1 : 1) : state.direction;
}

/** No wall is even: old wakes and side swells run through it, here sucking the board up the face and there letting it go. */
function ribs({ x, waveSeed, wave, phase, board }: SurfState): number {
  if (phase === 'drop') return 0;
  const { bank, phase: shift } = waveCharacter(waveSeed);
  const out = Math.abs(x);
  return RIBS * QUIVER[board].hull.chatter * (Math.sin(out / 13 + 3 * bank) + Math.sin(out / 21 + 7 * shift)) * (1 - smoothstep(0.85, 1.1, wave.faceU)) * (1 - wave.barrelDepth);
}

/**
 * Turn the water itself gives the board, rail or no rail, + = up the face, rad/s. High up, the wave draws
 * it toward the lip; low down, it lets the nose fall away. Halfway up is the only place it does neither,
 * so a turn has to be judged against where the board is, not against the clock.
 */
function undertow({ phase, wave }: SurfState): number {
  if (phase === 'drop') return 0;
  const { faceU: u, barrelDepth, pocket } = wave;
  return DRAW * clamp(DRAW_AT - u, -0.35, 0.35) * smoothstep(-0.02, 0.1, u) * (1 - smoothstep(0.85, 1.05, u)) * (1 - TUBE_HOLD * barrelDepth) * smoothstep(0, 10, pocket);
}

/**
 * Where a flat board points when nobody is turning it: along the wave and gently down it, steeper up
 * under the lip where the face falls away, level out on the flats. W tips it down the line, S holds it up.
 */
function trimLine(state: SurfState, dir: -1 | 1, forward: number, stall: number): number {
  const { faceU: u } = state.wave;
  const bend = Math.atan2(waveCrestZ(state.x + dir) - waveCrestZ(state.x - dir), 2);
  // Inside the tube the water races up the wall and holds the board where it is.
  const sink = (state.phase === 'drop' ? mix(LEDGE, SINK_LOW, smoothstep(0, 0.4, u)) : mix(SINK_TOP, SINK_LOW, smoothstep(0.08, 0.72, u))) * (1 - smoothstep(0.88, 1.08, u)) * (1 - TUBE_LIFT * (1 + 0.6 * QUIVER[state.board].hull.tube) * state.wave.barrelDepth);
  const down = Math.min(sink + NOSE_DOWN * forward * (1 - smoothstep(0.85, 1.05, u)), STEEPEST);
  return bend - down + ribs(state) + 0.16 * stall * smoothstep(0.1, 0.4, u);
}

interface Trouble {
  wave: WaveSample;
  params: WaveParams;
  dir: -1 | 1;
  climb: number;
  lean: number;
  speed: number;
  /** Speed at which the whitewater is closing, m/s. */
  closing: number;
  width: number;
  /** Length of the hollow section here. */
  hollow: number;
  /** Standing up in a tube with no room for it. */
  tall: boolean;
  /** Free to step off the back of the wave here. */
  soft: boolean;
  /** 0..1: how far this shoulder has gone soft and is rolling on without the board. */
  fat: number;
  /** Under the lip, where the whitewater is meant to be close. */
  tucked: boolean;
  /** What the player is being told already. */
  last: SurfWarning | null;
  foamExposure: number;
  lipExposure: number;
  pearlExposure: number;
  strikes: number;
}

/**
 * What will go wrong next if the player changes nothing, most urgent first. Each one comes on early
 * enough to act on a third of a second later and stays until the board is out of it: a prompt that
 * goes away the moment it is obeyed leaves whoever trusted it half way round the turn.
 */
function foresee(at: Trouble): SurfWarning | null {
  const { wave, params, dir, climb, last } = at;
  const { faceU: u, pocket } = wave;
  if (at.pearlExposure > 0.04) return 'nose';

  // ---- whitewater: it takes speed to get away from it, and there is none to be had pointing at the beach
  const chased = last === 'foam' || last === 'foamLow';
  const lead = at.tucked ? FOAM_LEAD_TUBE : chased ? FOAM_LEAD + 1 : FOAM_LEAD;
  const near = at.tucked ? 3 : chased ? FOAM_CLEAR : FOAM_NEAR;
  const caught = at.foamExposure > 0 || pocket < 2;
  const foam = caught || pocket < near || pocket - 3 < lead * at.closing;
  const wayDown = climb < (last === 'foamLow' ? 0.24 : -0.1) || (u > 0.62 && climb < 0.24);

  const turningBack = at.lean * dir < -0.2;
  if (!at.soft && !turningBack && u < 0.45) {
    const rising = at.speed * Math.sin(climb);
    if (at.strikes > 0 ? u < 0.2 : !caught && rising > 0.5 && ((u - 0.04) * at.width) / rising < CREST_LEAD) return 'crest';
  }
  if (caught) return wayDown ? 'foamLow' : 'foam';
  // Crossing the place where the lip lands is part of every turn. Lingering there is not.
  const sinking = (-at.speed * Math.sin(climb)) / at.width;
  const landing = pocket > -5 && pocket < 0.7 * at.hollow && Math.abs(u - lipLanding(params)) < LIP_BAND + 0.02;
  if (at.tall) return 'roof';
  if (at.lipExposure > (last === 'lip' ? 0 : LIP_GRACE) || (landing && !foam && Math.abs(sinking) < 0.2)) return 'lip';
  if (foam) return wayDown ? 'foamLow' : 'foam';

  // ---- the line: not down onto the flats, and not out on the shoulder
  const turningUp = at.lean * dir > 0.2;
  // On a shoulder that has gone fat, up the face is only the way off the back of the wave.
  if (pocket < FAT_FROM || at.fat < 0.16) {
    if (last === 'low' ? climb < 0.26 && u > 0.4 : !turningUp && climb < 0.1 && u > 0.42 && u + LOW_LEAD * sinking > LOW_LINE) return 'low';
  }
  // Enough once the wave is catching up: whoever stands on the tail until it has arrived has no speed left to leave with.
  if (!at.soft && (last === 'far' ? pocket > FAR_CLEAR && at.closing < 3 : pocket > FAR && at.closing < 1)) return 'far';
  return null;
}

interface Legs {
  crouch: number;
  turnLoad: number;
  pumpPhase: number;
  pumpDrive: number;
  rhythm: number;
  /** Forward push of manual rhythmic pumping, m/s². */
  push: number;
  /** Speed handed back by the unwinding bottom-turn rail, m/s. */
  sling: number;
  /** Seconds of rest the current push started with, or the legs have had since the last one. */
  rest: number;
  /** 0..1: folded up out in the open with no push left in the legs. */
  squat: number;
}

/**
 * Manual rhythmic pumping & grab-rail barrel tuck.
 *  - Open face + Shift: extend powerfully through an upward carve to convert real rail G-load into
 *    forward drive. One press is one push, so it takes timing: keeping Shift down, hammering it, or
 *    pressing it in a straight line or on the flats pays nothing.
 *  - Inside barrel + Shift: low grab-rail tuck (crouch -> 0.96) for headroom and reduced drag.
 */
function workLegs(
  state: SurfState,
  input: SurfInput,
  dir: RideDirection,
  climb: number,
  climbRate: number,
  dt: number,
): Legs {
  const { faceU: u, barrelDepth, pocket, slope } = state.wave;
  const riding = state.phase === 'riding';
  const inTube = state.inBarrel || barrelDepth > 0.16;
  const grabbing = inTube && input.pump;
  // Rest is counted while Shift is up and spent when it goes down, so it still says how fresh this push is.
  const rest = input.pump ? state.pumpRest : state.pumpHeld > 0 ? dt : state.pumpRest + dt;
  const working = riding && input.pump && !inTube && rest >= STROKE_REST && state.pumpHeld < STROKE;

  let { squat } = state;
  if (inTube || (!input.pump && rest >= STROKE_REST)) squat = Math.max(squat - SQUAT_RATE * dt, 0);
  else if (riding && input.pump && !working) squat = Math.min(squat + SQUAT_RATE * dt, 1);

  let targetCrouch: number;
  if (grabbing) {
    // Low grab-rail tuck: tight profile under the pitching roof.
    targetCrouch = 0.96;
  } else if (inTube) {
    // Natural barrel stance without grabbing rail: crouched slightly, not magically folded.
    targetCrouch = clamp(0.44 + 0.26 * barrelDepth + 0.15 * Math.abs(state.lean), 0.35, 0.74);
  } else if (working) {
    // Manual pump stroke tracks actual carving direction (compress down-face, unweight up-face).
    targetCrouch = clamp(0.5 - 1.35 * climb, 0.06, 0.95);
  } else if (input.pump && squat > 0) {
    targetCrouch = mix(0.4, 0.86, squat);
  } else {
    targetCrouch = clamp(
      0.2 + 0.28 * Math.abs(state.lean) + 0.25 * Math.max(input.trim, 0) + 0.14 * Math.max(-input.trim, 0) - 0.22 * climb,
      0.08,
      0.86,
    );
  }
  const crouch = damp(state.crouch, targetCrouch, grabbing ? 10.5 : working ? 10.5 : 6.5, dt);
  const rising = (state.crouch - crouch) / dt;

  // Rail bite & leg work against steep water.
  const load = state.carveG * (dir || 1);
  const bite = (climbRate * state.speed) / GRAVITY;
  const steep = Math.max(slope, 0);
  const wall = (steep / (steep + 0.42)) * (1 - smoothstep(0.86, 1.18, u)) * (inTube ? 0 : 1) * smoothstep(-2, 5, pocket);

  // Only genuine rail-loaded compression/unweighting strokes generate pump propulsion.
  const strokeWork = working ? clamp(rising * Math.max(load, 0), 0, 5) * wall : 0;
  // Unloading a bottom turn without Shift still drives lightly; Shift amplifies rhythmic linking.
  const freeRailWork = !working && riding ? clamp(rising * Math.max(load - 0.6, 0) * 0.22, 0, 1.0) * wall : 0;
  const work = strokeWork + freeRailWork;

  const link = clamp(strokeWork / 1.1, 0, 1);
  const rhythm = damp(state.rhythm, link, link > state.rhythm ? 2.6 : 0.45, dt);

  // Bottom-turn rail energy storage & slingshot release back up the face.
  let turnLoad = state.turnLoad * Math.exp(-0.35 * dt);
  const base = smoothstep(LOAD_FROM, LOAD_FROM + 0.25, u) * (1 - smoothstep(1.4, 1.9, u)) * (1 - TUBE_FLAT * barrelDepth);
  if (bite > 0.28 && climb < 0.35) {
    turnLoad += (1 - turnLoad) * 3.1 * clamp(bite / 2.1, 0, 1) * base * dt;
  }
  const unwind = turnLoad * (1 - Math.exp(-mix(UNWIND_TRIM * smoothstep(-0.45, -0.2, climb), UNWIND, smoothstep(0.02, 0.36, climb)) * dt));
  turnLoad = clamp(turnLoad - unwind, 0, 1);

  // Visual pump animation phase only moves while actively working a real pump on the wall.
  const pumpPhase = working && Math.abs(climbRate) + Math.abs(load) > 0.35 ? state.pumpPhase + (2.6 + 2.2 * link) * dt : 0;
  return {
    crouch,
    turnLoad,
    pumpPhase,
    pumpDrive: damp(state.pumpDrive, link, 7, dt),
    rhythm,
    push: PUMP_POWER * SWELL_CONFIGS[state.swell].peelSpeed * work,
    sling: SLINGSHOT * SWELL_CONFIGS[state.swell].peelSpeed * unwind,
    rest,
    squat,
  };
}

function stepRide(state: SurfState, input: SurfInput, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const { hull } = QUIVER[state.board];
  const events: SurfEvent[] = [];
  const before = state.wave;
  const params0 = waveParams(state.t, swell, state.waveSeed);
  const dir = chooseDirection(state, params0);
  const forward = Math.max(input.trim, 0);
  const stall = Math.max(-input.trim, 0);
  const forwardHeld = forward > 0.3 ? state.forwardHeld + dt : 0;
  const pumpHeld = input.pump ? state.pumpHeld + dt : 0;

  // ---- the rail: rolls in under the feet and turns the board, the same way round everywhere
  const rollingIn = Math.abs(input.steer) > Math.abs(state.lean) && input.steer * state.lean >= 0;
  const roll = rollingIn ? (Math.abs(state.lean) < 0.6 ? ROLL_IN : ROLL_DEEP) : ROLL_OUT;
  const lean = approach(state.lean, input.steer, roll * hull.roll * dt);
  const speedRatio = clamp(state.speed / swell.peelSpeed, 0.4, 1.4);
  const steep = Math.max(before.slope, 0);
  const waterGrip = mix(0.62, 1, 1 - smoothstep(0.95, 1.6, before.faceU));

  // Tail-back weight (S) digs the tail and pivots much tighter; weight forward (W) draws longer lines.
  const climb0 = climbOf(state.heading, dir);
  const pivot = (1 + 0.78 * stall + 0.32 * state.turnLoad) * (1 - 0.24 * forward);
  // A rail only holds so far up the face, or back round toward the peak; standing on the tail gets the rest.
  const holds =
    lean * dir > 0
      ? 1 - (state.phase === 'drop' ? smoothstep(-0.75, -0.3, climb0) : smoothstep(HOLD_FROM, mix(HOLD_TO, 1.18, stall), climb0))
      : 1 - smoothstep(0.8, mix(1.35, 2.3, Math.min(2 * stall, 1)), -climb0);
  const swing = state.phase === 'drop' && climb0 < -1.1 && lean * dir > 0 ? DROP_PIVOT : 1;
  const railTurn = (Math.sin(lean * MAX_RAIL_RAD) / Math.sin(MAX_RAIL_RAD)) * RAIL_TURN * hull.turn * speedRatio * pivot * waterGrip * holds * swing;
  // Off the rail the fins take over and the board settles onto its own line.
  const flat = (1 - Math.abs(lean)) ** 2 * waterGrip * (state.phase === 'drop' ? 0.62 : 1);
  const settle = dir * flat * clamp(SETTLE * hull.track * (trimLine(state, dir, forward, stall) - climb0), -SETTLE_MAX, SETTLE_MAX);

  let lipTurn = Math.max(state.lipTurn - dt, 0);
  let heading: number;
  if (lipTurn > 0) {
    // Whip off the lip back down the face; a board that only hung there just slides back.
    heading = damp(state.heading, dir * (ALONG - (state.lipStrikes > 0 ? 0.35 : 0.75)), 11, dt);
  } else heading = state.heading + (railTurn + settle + dir * undertow(state)) * dt;
  heading = dir * (ALONG + clamp(climbOf(heading, dir), -2.28, 1.18));

  const headingRate = (heading - state.heading) / dt;
  const climbRate = headingRate * dir;
  const climb = climbOf(heading, dir);
  const legs = workLegs(state, input, dir, climb, lipTurn > 0 ? 0 : climbRate, dt);
  const { crouch } = legs;

  // ---- pure energy physics: gravity, local wave face uplift, hydrodynamic drag
  const slopeAlong = before.gradX * Math.sin(heading) - before.gradZ * Math.cos(heading);
  const gravity = ((state.phase === 'drop' ? DROP_PULL : 1) * -GRAVITY * slopeAlong) / (1 + steep * steep);
  const onWall = smoothstep(-0.06, 0.1, before.faceU) * (1 - smoothstep(0.86, 1.26, before.faceU));
  const faceAlignment = 0.52 + 0.48 * clamp(Math.cos(climb), 0, 1);
  // Before the peak has broken there is no shoulder to be out on: letting go early is a slow start, not a lost wave.
  const fat = smoothstep(FAT_FROM, FAT_TO, before.pocket) * smoothstep(PEAK_BREAKS_AT, PEAK_BREAKS_AT + 7, state.t);
  const steepFactor = steep / (steep + 0.36);
  const grabTuck = (state.inBarrel || before.barrelDepth > 0.16) && input.pump ? 1 : 0;
  const power =
    TRIM_POWER *
    swell.push *
    swell.peelSpeed *
    swell.peelSpeed *
    steepFactor *
    onWall *
    faceAlignment *
    (1 - fat) *
    (1 + W_POWER * forward - 0.34 * stall) *
    (1 - SQUAT * legs.squat) *
    (1 - TUBE_SLOW * (1 - 0.5 * hull.tube) * before.barrelDepth * (1 - Math.max(forward, TUCK_SAVES * grabTuck)));
  const railDrag = 0.14 * lean * lean;
  const dragCoeff = DRAG * hull.drag * (1 - 0.14 * crouch * (1 - 0.6 * stall) - 0.16 * grabTuck * (1 - stall) - W_DRAG * forward + 1.05 * stall + railDrag + FLATS_DRAG * smoothstep(0.86, 1.05, before.faceU));
  const acceleration = gravity + power + legs.push * hull.drive - dragCoeff * state.speed * state.speed;
  let speed = clamp(state.speed + acceleration * dt + legs.sling * hull.drive, 2.2, Math.min(1.65 * swell.peelSpeed, TOP_SPEED));

  // ---- move
  const t = state.t + dt;
  const params = waveParams(t, swell, state.waveSeed);
  const vx = speed * Math.sin(heading);
  const vz = -speed * Math.cos(heading);
  const x = state.x + vx * dt;
  const crest = waveCrestZ(x);
  // The wave does not wait for a board it is no longer pushing: the shoulder rolls on underneath it.
  let z = state.z + (vz + LEFT_BEHIND * swell.waveSpeed * fat) * dt;

  let turnCooldown = Math.max(state.turnCooldown - dt, 0);
  let bonus = 0;
  let { flow, repertoire } = state;
  let exit: RideExit | null = null;
  let climbedFrom = Math.max(state.climbedFrom, before.faceU);
  let rangeTop = Math.min(state.rangeTop, before.faceU);
  let rangeBase = Math.max(state.rangeBase, before.faceU);
  /** Pay for a move: full price once, less every time it comes round again. */
  const reward = (move: SurfMove, points: number, stoke: number): number => {
    const worth = freshness(repertoire, move);
    const paid = Math.round(points * worth * swell.scoreScale);
    repertoire = used(repertoire, move);
    bonus += paid;
    flow += stoke * worth;
    return paid;
  };
  /** Ready to be scored for another turn: a breath since the last one, and some face covered. */
  const turnable = (): boolean => turnCooldown === 0 && rangeBase - rangeTop > TURN_TRAVEL;
  const scored = (): void => {
    turnCooldown = TURN_COOLDOWN;
    rangeTop = before.faceU;
    rangeBase = before.faceU;
  };

  // ---- lip boundary: snap off it, float over it, pop an air, or kick out on the shoulder
  const rideTime = state.rideTime + dt;
  let { lipPlay, airSpeed, lipStrikes } = state;
  if (before.faceU > HANG_FORGIVEN) lipStrikes = 0;
  let peakAir = 0;
  let wentOver = false;
  const pastChannel = dir > 0 ? x > params.channelRightX : x < params.channelLeftX;
  const soft = (rideTime > KICKOUT_MIN_RIDE && pastChannel) || fat > 0.25;
  const ledge = crest - 0.04 * swell.faceWidth;
  if (z > ledge && climb > 0 && state.phase === 'riding') {
    if (soft) {
      if (z > crest + 5.5) exit = pastChannel ? 'kickout' : 'faded';
    } else {
      const fast = speed / swell.peelSpeed;
      const turningBack = Math.min(input.steer * dir, lean * dir) < -0.2;
      if (lipTurn === 0) {
        const wantsAir = pumpHeld > 0 && pumpHeld < FRESH_PRESS;
        const wantsFloat = forwardHeld > 0 && forwardHeld < FRESH_PRESS;
        const missing = wantsAir ? airNeeds(fast, climb, lipThrow(params, x), lipThrow(params, x - dir * RAMP)) : wantsFloat ? floatNeeds(fast, lipThrow(params, x)) : null;
        if ((wantsAir || wantsFloat) && !missing && !state.inBarrel && before.barrelDepth < 0.12 && climbedFrom > 0.26) {
          lipPlay = wantsAir ? 'air' : 'floater';
          if (wantsAir) airSpeed = (2.6 + clamp(0.32 * speed * Math.sin(climb) * steep, 0, 2.8)) * hull.pop;
          climbedFrom = 0;
          lipStrikes = 0;
        } else {
          if (turningBack) {
            if (turnable() && fast > 0.45) {
              events.push({ type: 'snap', bonus: reward('snap', (260 + 240 * clamp(fast - 0.5, 0, 1)) * hull.bite, 0.12) });
              scored();
            }
            speed *= 0.94;
            lipStrikes = 0;
          } else {
            // Nobody told the board to turn: it hangs on the lip, loses its way and slides back.
            if (missing) events.push({ type: 'miss', move: wantsAir ? 'air' : 'floater', reason: missing });
            speed *= HANG_SPEED;
            lipStrikes += 1;
            wentOver = lipStrikes > MAX_HANGS;
          }
          climbedFrom = 0;
          lipTurn = LIP_TURN;
        }
      }
      z = ledge;
    }
  }
  z = Math.max(z, crest - 2.6 * swell.faceWidth);

  const wave = sampleWaveAt(params, x, z);
  const kmh = damp(state.speedKmh, speedKmh(swell, vx, vz), 8, dt);
  const riding = state.phase === 'riding';
  const carveG = damp(state.carveG, clamp((headingRate * speed) / GRAVITY, -6, 6), 6, dt);

  // ---- manoeuvres (all triggered organically by player rail carves)
  let { topClimb, topReach } = state;
  if (wave.faceU > 0.52 || !riding || lipTurn > 0 || lipPlay !== 'none') {
    topClimb = 0;
    topReach = 1;
  } else if (wave.faceU < 0.42 || topClimb > 0) {
    topClimb = Math.max(topClimb, climb);
    topReach = Math.min(topReach, wave.faceU);
    if (topClimb > 0.18 && climb < topClimb - 0.7 && climb < -0.2 && carveG * dir < -1.7) {
      if (turnable() && speed > 0.55 * swell.peelSpeed) {
        const kind = topReach < 0.15 ? 'snap' : 'carve';
        events.push({
          type: kind,
          bonus: reward(kind, (240 + 220 * clamp(speed / swell.peelSpeed - 0.55, 0, 1) + 120 * clamp(-climbRate / 3, 0, 1)) * (kind === 'snap' ? hull.bite : 1), 0.12),
        });
        scored();
        climbedFrom = 0;
      }
      topClimb = 0;
      topReach = 1;
    }
  }

  let dropDepth = climb < -0.2 ? Math.max(state.dropDepth, wave.faceU) : state.dropDepth;
  if (dropDepth > 0.48 && climb > 0.18 && climbRate > 0.25 && turnable()) {
    events.push({ type: 'bottomTurn', bonus: reward('bottomTurn', 160 + 180 * clamp(speed / swell.peelSpeed - 0.75, 0, 1), 0.1) });
    scored();
    dropDepth = 0;
  }

  let { turnLoad } = legs;
  // Cutting back toward the peak/whitewater on the open face.
  const turningIntoPeak = riding && input.steer * dir < -0.2 && wave.faceU < 1.05;
  let cutbackSwing = turningIntoPeak || (state.cutbackSwing > 0 && climb < -0.35) ? Math.max(state.cutbackSwing, -climb) : state.cutbackSwing;
  let cutbackPocket = cutbackSwing > 0 ? Math.min(state.cutbackPocket, wave.pocket) : Infinity;
  if (climb > -0.45 && cutbackSwing > 0) {
    if (cutbackSwing > 1.15 && turnCooldown === 0 && wave.pocket < 60) {
      if (cutbackPocket < 0.72 * waveHollow(params, x)) {
        // Carried all the way back to the whitewater foam rebound: Roundhouse cutback!
        events.push({ type: 'roundhouse', bonus: reward('roundhouse', 540 + 220 * clamp(cutbackSwing - 1.15, 0, 1), 0.22) });
        speed = Math.max(speed, breakingSpeed(state.t, swell, state.waveSeed)) + 1.8;
        turnLoad = Math.max(turnLoad, 0.72);
      } else {
        events.push({ type: 'cutback', bonus: reward('cutback', 320 + 160 * clamp(cutbackSwing - 1.15, 0, 1), 0.14) });
      }
      scored();
    }
    cutbackSwing = 0;
    cutbackPocket = Infinity;
  }

  const bite = clamp(Math.abs(headingRate) / 1.9 + 0.35 * Math.abs(input.steer) + 0.3 * turnLoad, 0, 1);
  const snapped = lipTurn > 0 || events.some((event) => event.type === 'snap' || event.type === 'carve' || event.type === 'roundhouse');
  const carveIntensity = snapped ? 1 : damp(state.carveIntensity, bite * clamp(speed / swell.peelSpeed, 0, 1), 7, dt);

  // ---- dangers: each one builds up where the player can see it, and drains away when they react
  const foamExposure =
    wave.foamIntensity > 0.52
      ? state.foamExposure + dt * (1 + 1.4 * (wave.foamIntensity - 0.52))
      : Math.max(state.foamExposure - 2.2 * dt, 0);

  const thrown = lipThrow(params, x);
  const hollowHere = waveHollow(params, x);
  const underLanding =
    riding &&
    rideTime > DROP_GRACE &&
    thrown > 0.74 &&
    wave.pocket > -5 &&
    wave.pocket < 0.62 * hollowHere &&
    Math.abs(wave.faceU - lipLanding(params)) < LIP_BAND;
  // A long low board fits under a roof that makes a short one duck.
  const headInRoof = riding && state.inBarrel && wave.barrelDepth > 0.78 && crouch < 0.62 - 0.2 * hull.tube && params.slab > 0.15;
  const lipExposure =
    underLanding || headInRoof
      ? state.lipExposure + dt * (underLanding ? 1 : LIP_FUSE / ROOF_FUSE)
      : Math.max(state.lipExposure - 1.8 * dt, 0);

  // Weight over the nose, pointing straight down something steep: the nose goes under a little more every moment.
  const nosing = forward > 0.65 && rideTime > DROP_GRACE && climb < -PEARL_FROM && wave.faceU > 0.02 && wave.faceU < 1 && steep > 0.3 && speed > 0.72 * swell.peelSpeed;
  const pearlExposure = nosing ? state.pearlExposure + dt : Math.max(state.pearlExposure - 2.5 * dt, 0);

  const deepAgo = wave.barrelDepth > 0.5 ? 0 : state.deepAgo + dt;
  let wipeoutCause: WipeoutCause | null = null;
  if (wentOver) wipeoutCause = 'falls';
  else if (foamExposure > FOAM_FUSE) wipeoutCause = deepAgo < 0.5 ? 'closeout' : 'whitewater';
  else if (lipExposure > LIP_FUSE) wipeoutCause = 'lip';
  else if (pearlExposure > NOSE_FUSE) wipeoutCause = 'pearl';

  // ---- shoulder exit: past the canyon channel, in deep water
  const beyond = dir > 0 ? x - params.channelRightX : params.channelLeftX - x;
  if (exit === null && beyond > SHOULDER_EXIT) exit = 'shoulder';

  // ---- barrel: the clock runs only with the lip overhead, and pays only for coming out again
  let { inBarrel, barrelRun, barrelGap, pendingBarrelScore, barrelTime, bestSingleBarrel } = state;
  const grabNow = inBarrel && input.pump;
  const bank = (): void => {
    if (barrelRun >= MIN_MADE_BARREL) {
      barrelTime += barrelRun;
      bestSingleBarrel = Math.max(bestSingleBarrel, barrelRun);
      const full = (TUBE_FULL * (1 - Math.exp(-barrelRun / TUBE_FULL))) / barrelRun;
      const paid = reward('barrel', 320 + full * pendingBarrelScore, 0.22);
      events.push({ type: 'barrelExit', seconds: barrelRun, bonus: paid });
    }
  };
  if (riding && !wipeoutCause && wave.inBarrelZone) {
    if (!inBarrel) {
      inBarrel = true;
      barrelRun = 0;
      pendingBarrelScore = 0;
      events.push({ type: 'barrelEnter' });
    }
    barrelGap = 0;
    barrelRun += dt;
    // Deep, tucked in and on a quiet rail is what the judges want to see.
    pendingBarrelScore += (TUBE_PAY + (input.pump ? TUBE_GRAB : 0)) * wave.barrelDepth * (1 - TUBE_QUIET * Math.abs(lean)) * (1 + 0.25 * hull.tube) * dt;
  } else if (inBarrel && !wipeoutCause) {
    barrelGap += dt;
    if (barrelGap > BARREL_GAP) {
      // Out in front of the section is a made barrel. Out through the curtain, or into the foam, is not.
      if (foamExposure === 0 && thrown < 0.9) bank();
      else if (barrelRun >= LOST_BARREL) events.push({ type: 'barrelLost', seconds: barrelRun });
      inBarrel = false;
      barrelRun = 0;
      barrelGap = 0;
      pendingBarrelScore = 0;
    }
  }

  // ---- score: a little for being in the right place, much more for what is done there
  const onFace = 1 - smoothstep(0.6, 0.88, wave.faceU);
  const inPocket = Math.exp(-(((wave.pocket - POWER_AT) / POWER_REACH) ** 2));
  const drift = inPocket > 0.45 && flow < 0.3 ? 0.03 : -0.035;
  flow = clamp(flow + (drift + (inBarrel ? 0.1 * (1 - TUBE_FUSS * Math.abs(lean)) : RHYTHM_FLOW * legs.rhythm * onFace)) * dt, 0, 1);
  const multiplier = 1 + 2 * flow + (inBarrel ? 1 + wave.barrelDepth : 0) + (grabNow ? 1 : 0);
  const pace = clamp(speed / swell.peelSpeed, 0, 1.6);
  // What the tube itself is worth is only ever paid on the way out of it.
  const perSecond = (8 + (POCKET_PAY + RHYTHM_PAY * legs.rhythm) * onFace * inPocket * pace) * (1 + 2 * flow);
  let score = state.score + perSecond * swell.scoreScale * dt;

  const dropping = state.phase === 'drop' && (wave.faceU < 0.15 || (wave.faceU < 0.56 && state.phaseTime < 3.2 && climb < -0.15));
  if (wipeoutCause) {
    // Closeout or any wipeout inside a barrel FORFEITS the current unbanked barrel run.
    events.push({ type: 'wipeout', cause: wipeoutCause });
  } else if (exit) {
    // Riding cleanly out of a barrel straight into the channel/kickout still banks the barrel.
    if (inBarrel) bank();
    events.push({ type: 'complete', exit });
    if (exit !== 'faded') bonus += Math.round(MADE_IT * swell.scoreScale);
  }
  const ended = wipeoutCause !== null || exit !== null;
  if (ended) {
    barrelRun = 0;
    pendingBarrelScore = 0;
  }
  score += bonus;

  const seen = ended
    ? null
    : foresee({
        wave,
        params,
        dir,
        climb,
        lean,
        speed,
        closing: breakingSpeed(t, swell, state.waveSeed) - vx * dir,
        width: swell.faceWidth,
        hollow: hollowHere,
        tall: headInRoof && !underLanding,
        soft,
        fat,
        tucked: inBarrel || wave.barrelDepth > 0.12,
        last: state.warning,
        foamExposure,
        lipExposure,
        pearlExposure,
        strikes: lipStrikes,
      });
  // A warning stays up long enough to be read.
  const reading = !ended && state.warning !== null && state.warnedFor < WARNING_HOLD;
  const warning = reading && (seen === null || URGENCY[seen] <= URGENCY[state.warning]) ? state.warning : seen;

  return {
    ...state,
    phase: wipeoutCause ? 'wipeout' : exit ? 'complete' : dropping ? 'drop' : 'riding',
    phaseTime: ended || (state.phase === 'drop' && !dropping) ? 0 : state.phaseTime + dt,
    t,
    x,
    y: wave.height,
    z,
    speed,
    heading,
    headingRate,
    direction: dir,
    rideSide: wave.side,
    lean,
    crouch,
    speedKmh: kmh,
    carveG,
    turnLoad,
    pumpPhase: legs.pumpPhase,
    pumpDrive: legs.pumpDrive,
    rhythm: legs.rhythm,
    lipPlay: ended ? 'none' : lipPlay,
    air: 0,
    peakAir,
    airSpeed,
    airTime: 0,
    floatTime: 0,
    carveIntensity,
    lipProximity: lipProximity(wave),
    wave,
    towSweetSpot: 0,
    inBarrel: inBarrel && !ended,
    barrelRun,
    barrelGap: ended ? 0 : barrelGap,
    deepAgo,
    pendingBarrelScore,
    barrelTime,
    bestSingleBarrel,
    foamExposure,
    lipExposure,
    pearlExposure,
    lipStrikes,
    warning,
    warnedFor: warning === null ? 0 : warning === state.warning ? state.warnedFor + dt : dt,
    forwardHeld,
    pumpHeld,
    pumpRest: legs.rest,
    squat: legs.squat,
    endedLow: ended && wave.faceU > 0.82,
    endedLeaning: ended && forwardHeld > COMPLIED,
    steered: state.steered + (Math.abs(input.steer) > 0.2 ? dt : 0),
    rangeTop,
    rangeBase,
    repertoire,
    turnCooldown,
    dropDepth,
    climbedFrom,
    lipTurn,
    topClimb,
    topReach,
    cutbackSwing,
    cutbackPocket,
    flow,
    multiplier: ended ? 1 : multiplier,
    score,
    rideTime,
    distance: state.distance + Math.hypot(vx, 0.45 * swell.waveSpeed - 0.75 * vz) * dt,
    topSpeedKmh: Math.max(state.topSpeedKmh, kmh),
    peakWaveM: Math.max(state.peakWaveM, wave.localFaceHeight),
    underwater: wipeoutCause !== null,
    wipeoutCause,
    exit: wipeoutCause ? null : exit,
    events,
  };
}

// ----------------------------------------------------------------- off the lip

/**
 * Off the water. A floater skims along the top of a throwing lip until it runs out or the
 * player drops back in; an air pops clear off the ramp and requires clean down-line alignment
 * on big landings.
 */
function stepAloft(state: SurfState, input: SurfInput, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const t = state.t + dt;
  const params = waveParams(t, swell, state.waveSeed);
  const dir: -1 | 1 = state.direction === 0 ? 1 : state.direction;
  const running = breakingSpeed(t, swell, state.waveSeed);
  const floating = state.lipPlay === 'floater';
  let speed = Math.max(state.speed - (floating ? 1.5 : 0.45) * dt, Math.min(state.speed, 1.02 * running));
  let heading = floating
    ? damp(state.heading, dir * (ALONG - 0.04), 7, dt)
    : damp(state.heading + input.steer * 1.9 * Math.max(QUIVER[state.board].hull.pop, 1) * dt, dir * (ALONG - 0.42), 0.45, dt);
  heading = dir * (ALONG + clamp(climbOf(heading, dir), -1.4, 1.05));
  const x = state.x + speed * Math.sin(heading) * dt;
  const crest = waveCrestZ(x);
  let { lipPlay, airSpeed, airTime, floatTime, peakAir, turnLoad, crouch, foamExposure, flow } = state;
  let z: number;
  let air = 0;
  let wave: WaveSample;
  let wipeoutCause: WipeoutCause | null = null;
  const events: SurfEvent[] = [];
  let { score, repertoire } = state;

  if (floating) {
    floatTime += dt;
    z = damp(state.z, crest - 0.012 * swell.faceWidth, 8, dt);
    wave = sampleWaveAt(params, x, z);
    crouch = damp(crouch, 0.45 + 0.18 * Math.sin(9 * floatTime), 7, dt);
    const over = lipThrow(params, x) < 0.06;
    const dropBack = input.steer * dir < -0.3 || input.trim < -0.35;
    if (floatTime > FLOAT_SECONDS || (floatTime > 0.35 && (over || dropBack))) {
      lipPlay = 'air';
      airSpeed = 0.85;
    }
  } else {
    airTime += dt;
    airSpeed -= GRAVITY * dt;
    z = state.z - (floatTime > 0 ? 3.2 : 1.5 + 1.2 * Math.max(input.trim, 0)) * dt;
    wave = sampleWaveAt(params, x, z);
    air = state.y + state.air + airSpeed * dt - wave.height;
    peakAir = Math.max(peakAir, air);
    crouch = damp(crouch, air < 1.2 && airSpeed < 0 ? 0.35 : 0.8, 7, dt);
    if (air <= 0 && airTime > 0.1) {
      const landingClimb = climbOf(heading, dir);
      const badAirLanding =
        floatTime === 0 &&
        peakAir > 1.35 &&
        (landingClimb > 0.52 || (wave.faceU > 1.18 && peakAir > 2.1));
      if (badAirLanding) {
        wipeoutCause = 'landing';
        events.push({ type: 'wipeout', cause: 'landing' });
      } else {
        const seconds = floatTime > 0 ? floatTime + airTime : airTime;
        const points = floatTime > 0 ? 340 + 210 * seconds : 400 + 280 * seconds;
        const move = floatTime > 0 ? 'floater' : 'air';
        const worth = freshness(repertoire, move);
        const bonus = Math.round(points * worth * swell.scoreScale);
        repertoire = used(repertoire, move);
        events.push({ type: move, seconds, bonus });
        score += bonus;
        flow = clamp(flow + 0.18 * worth, 0, 1);
        speed = Math.min(Math.max(speed, running) + 1, 1.65 * swell.peelSpeed, TOP_SPEED);
        turnLoad = 0.55;
        foamExposure = -LANDING_GRACE;
      }
      lipPlay = 'none';
      air = 0;
      peakAir = 0;
      airSpeed = 0;
    } else {
      air = Math.max(air, 0);
    }
  }

  const kmh = damp(state.speedKmh, speedKmh(swell, speed * Math.sin(heading), -speed * Math.cos(heading)), 8, dt);
  const landed = lipPlay === 'none';
  // Coming down with the nose still up the wave is the one way to spoil a landing. The other thing worth knowing up there is what is waiting below.
  const flying = !floating && !wipeoutCause && airTime > 0.25;
  const warning = !flying ? null : floatTime === 0 && climbOf(heading, dir) > 0.42 ? 'land' : wave.pocket < 4 ? 'foam' : null;
  return {
    ...state,
    phase: wipeoutCause ? 'wipeout' : 'riding',
    phaseTime: wipeoutCause ? 0 : state.phaseTime + dt,
    t,
    x,
    y: wave.height,
    z,
    speed,
    heading,
    headingRate: (heading - state.heading) / dt,
    rideSide: wave.side,
    lean: damp(state.lean, 0.4 * input.steer, 6, dt),
    crouch: landed ? Math.max(crouch, 0.75) : crouch,
    speedKmh: kmh,
    carveG: damp(state.carveG, 0, 6, dt),
    turnLoad,
    pumpPhase: 0,
    pumpDrive: damp(state.pumpDrive, 0, 5, dt),
    rhythm: damp(state.rhythm, 0, 0.3, dt),
    lipPlay,
    air,
    peakAir: landed ? 0 : peakAir,
    airSpeed,
    airTime: landed ? 0 : airTime,
    floatTime: landed ? 0 : floatTime,
    carveIntensity: damp(state.carveIntensity, floating ? 0.75 : 0, floating ? 8 : 5, dt),
    lipProximity: lipProximity(wave),
    wave,
    foamExposure,
    lipExposure: 0,
    pearlExposure: 0,
    lipStrikes: 0,
    warning,
    warnedFor: warning ? state.warnedFor + dt : 0,
    forwardHeld: input.trim > 0.3 ? state.forwardHeld + dt : 0,
    pumpHeld: input.pump ? state.pumpHeld + dt : 0,
    deepAgo: state.deepAgo + dt,
    rangeTop: wave.faceU,
    rangeBase: wave.faceU,
    repertoire,
    turnCooldown: landed ? 0.6 : TURN_COOLDOWN,
    dropDepth: 0,
    climbedFrom: 0,
    lipTurn: 0,
    topClimb: 0,
    topReach: 1,
    cutbackSwing: 0,
    cutbackPocket: Infinity,
    flow,
    multiplier: wipeoutCause ? 1 : 1 + 2 * flow,
    score,
    rideTime: state.rideTime + dt,
    distance: state.distance + Math.hypot(speed, 0.45 * swell.waveSpeed) * dt,
    topSpeedKmh: Math.max(state.topSpeedKmh, kmh),
    peakWaveM: Math.max(state.peakWaveM, wave.localFaceHeight),
    underwater: wipeoutCause !== null,
    wipeoutCause,
    exit: null,
    events,
  };
}

// ----------------------------------------------------------------- after the ride

const HOLD_DOWN_SECONDS = 1.7;

function stepWipeout(state: SurfState, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const t = state.t + dt;
  const params = waveParams(t, swell, state.waveSeed);
  const phaseTime = state.phaseTime + dt;
  const speed = damp(state.speed, 1.5, 1.6, dt);
  const x = state.x + speed * Math.sin(state.heading) * dt;
  const drift = swell.waveSpeed * 0.75 * smoothstep(0.3, 2.2, phaseTime);
  const z = Math.min(state.z + drift * dt, waveCrestZ(x) + 78);
  const wave = sampleWaveAt(params, x, z);
  return {
    ...state,
    t,
    phaseTime,
    x,
    y: wave.height,
    z,
    speed,
    heading: damp(state.heading, (state.direction || 1) * ALONG, 2, dt),
    headingRate: 0,
    lean: damp(state.lean, 0, 3, dt),
    speedKmh: damp(state.speedKmh, 0, 3, dt),
    carveIntensity: damp(state.carveIntensity, 0, 6, dt),
    lipProximity: damp(state.lipProximity, 0.15, 0.9, dt),
    wave,
    underwater: phaseTime < HOLD_DOWN_SECONDS,
    events: [],
  };
}

function stepComplete(state: SurfState, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const t = state.t + dt;
  const params = waveParams(t, swell, state.waveSeed);
  const phaseTime = state.phaseTime + dt;
  const speed = damp(state.speed, 3, 0.7, dt);
  const heading = damp(state.heading, (state.direction || 1) * (ALONG + 0.25), 1.5, dt);
  const x = state.x + speed * Math.sin(heading) * dt;
  const drift = swell.waveSpeed * 0.6 * smoothstep(0, 2.5, phaseTime);
  const z = Math.min(state.z + (drift - speed * Math.cos(heading)) * dt, waveCrestZ(x) + 70);
  const wave = sampleWaveAt(params, x, z);
  return {
    ...state,
    t,
    phaseTime,
    x,
    y: wave.height,
    z,
    speed,
    heading,
    headingRate: 0,
    lean: damp(state.lean, 0, 3, dt),
    crouch: damp(state.crouch, 0, 3, dt),
    speedKmh: damp(state.speedKmh, speed * 3.6, 2, dt),
    carveIntensity: damp(state.carveIntensity, 0, 4, dt),
    lipProximity: damp(state.lipProximity, 0.05, 1.5, dt),
    wave,
    events: [],
  };
}

/** What to do differently, read off the way it ended. */
function lessonOf(state: SurfState): RideLesson | null {
  switch (state.wipeoutCause) {
    case null:
      return state.exit === 'faded' ? 'far' : null;
    case 'whitewater':
      return state.steered < 0.4 ? 'steer' : state.endedLow ? 'low' : state.endedLeaning ? 'late' : 'slow';
    case 'closeout':
      return 'deep';
    case 'lip':
      return 'lip';
    case 'falls':
      return 'crest';
    case 'pearl':
      return 'nose';
    case 'landing':
      return 'landing';
  }
}

/** The scorecard, once the ride is over. Only cleanly exited barrels count. */
export function summarizeRide(state: SurfState): RideSummary | null {
  if (state.phase !== 'wipeout' && state.phase !== 'complete') return null;
  return {
    outcome: state.phase,
    cause: state.wipeoutCause,
    lesson: lessonOf(state),
    exit: state.exit,
    side: state.direction < 0 ? 'left' : 'right',
    peakWaveM: state.peakWaveM,
    topSpeedKmh: state.topSpeedKmh,
    distanceM: state.distance,
    barrelSec: state.barrelTime,
    bestBarrelSec: state.bestSingleBarrel,
    rideSec: state.rideTime,
    score: Math.round(state.score),
    swell: state.swell,
    board: state.board,
    commitment: state.releaseQuality,
    moves: state.repertoire,
  };
}
