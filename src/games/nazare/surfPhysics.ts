/**
 * Big-wave surfing as a deterministic state machine: same input, same ride.
 *
 * Model: a heavy puck on the wave face. Height turns into speed on the way down,
 * the bottom turn redirects that speed along the line, and steep water near the
 * pocket keeps feeding it while the flats starve it.
 *
 * The board has one bearing over the water, seen from behind the surfer: 0 runs
 * straight at the beach, +π/2 along the right-hand wall, -π/2 along the left one.
 * Steering left always turns it left and steering right always turns it right, so
 * a left and a right are the same physics. `climb` is how far the bearing points
 * up (+) or down (-) the face of whichever wall the surfer is on.
 */
import type {
  RideDirection,
  RideExit,
  RideSummary,
  SurfEvent,
  SurfInput,
  SurfState,
  SwellConfig,
  SwellPreset,
  WaveParams,
  WaveSample,
  WipeoutCause,
} from './types';
import {
  SWELL_CONFIGS,
  breakingSpeed,
  clamp,
  lipThrow,
  mix,
  peakX,
  sampleWaveAt,
  smoothstep,
  waveCrestZ,
  waveParams,
  wavePocket,
} from './waveMath';

export const SURF_STEP = 1 / 120;
export const IDLE_INPUT: SurfInput = { steer: 0, trim: 0, pump: false, release: false };

const GRAVITY = 9.81;
const DRAG = 0.022;
const ALONG = Math.PI / 2;
/** Nobody has ever gone much faster than this on a surfboard. */
const TOP_SPEED = 25;
/** Release with the peak this close to throwing and the drop lands right in the pocket. */
const SWEET_POCKET = 34;
const SWEET_WIDTH = 13;
/** The peak will not wait any longer: the wave takes the surfer with it. */
const TOW_MIN_POCKET = 21;
const TOW_MAX_SECONDS = 12;
/** How far along the crest the ski can carry a surfer toward either shoulder. */
const TOW_REACH = 14;
const TOW_DRIFT = 7;
/** Once the peak is this close to throwing, the other wall is out of reach. */
const SWITCH_MIN_POCKET = 13;
/** You have to commit to the wave before you may kick out of it. */
const KICKOUT_MIN_RIDE = 6;
const KICKOUT_POCKET = 60;
/** Past the channel marker by this much the canyon is behind you. */
const SHOULDER_EXIT = 70;
const TURN_COOLDOWN = 1.1;
/** Hands off, the wave carries you through the tube for this long and spits you out. */
const TUBE_SECONDS = 3.1;
const TUBE_SECONDS_GRABBED = 6;

/** Forward push of one unit of leg work against the wall, m/s². */
const PUMP_POWER = 1.7;
/** Strokes of a surfer who just holds Shift, radians per second. */
const PUMP_RATE = 3.7;
/** Speed a fully loaded rail gives back on its way up the face, m/s. */
const SLINGSHOT = 6;
/** Seconds the board takes to whip round on the lip. */
const LIP_TURN = 0.3;
/** Longest anyone stays on top of a throwing section. */
const FLOAT_SECONDS = 1.6;
/** Seconds of whitewater forgiven after landing from the lip. */
const LANDING_GRACE = 0.6;

function damp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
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

/** On the rope behind wave number `waveSeed` of the set. */
export function createSurfState(preset: SwellPreset, waveSeed = 0): SurfState {
  const swell = SWELL_CONFIGS[preset];
  const params = waveParams(0, swell, waveSeed);
  const x = 0;
  const z = waveCrestZ(x) + TOW_BACK;
  const wave = sampleWaveAt(params, x, z);
  return {
    swell: preset,
    waveSeed,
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
    barrelTime: 0,
    bestSingleBarrel: 0,
    foamExposure: 0,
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
  // The last side the surfer leaned to is the wall they want: a quick tap is enough.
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
  const direction = pickDirection(input.steer, towAim);
  return {
    ...next,
    phase: 'drop',
    phaseTime: 0,
    direction,
    // The whip off the rope: a well-timed release carries more speed into the drop.
    speed: 0.72 * swell.peelSpeed + 2.5 * quality,
    heading: 0.35 * direction,
    releaseQuality: quality,
    flow: 0.3 * quality,
    score: Math.round(400 * quality * swell.scoreScale),
    events: [{ type: 'release', sweetSpot: quality, auto: !input.release }],
  };
}

/** Whatever is held right now wins, then the side picked on the rope, then nothing yet. */
function pickDirection(steer: number, aim: number): RideDirection {
  if (Math.abs(steer) > 0.2) return steer > 0 ? 1 : -1;
  if (Math.abs(aim) > 0.3) return aim > 0 ? 1 : -1;
  return 0;
}

// ------------------------------------------------------------------------ ride

/** Which wall to commit to. The choice stays open until the peak has thrown. */
function chooseDirection(state: SurfState, input: SurfInput, params: WaveParams): RideDirection {
  if (state.phase !== 'drop') return state.direction === 0 ? (state.rideSide === 'left' ? -1 : 1) : state.direction;
  const off = state.x - peakX(params);
  // Metres of open water left to cross: the other wall only counts while it can still be made.
  const room = wavePocket(params, peakX(params)) - SWITCH_MIN_POCKET;
  if (Math.abs(input.steer) > 0.2) {
    const wish = input.steer > 0 ? 1 : -1;
    if (wish * off > -(11 + 0.6 * room) && (room > 0 || state.direction === 0)) return wish;
  }
  if (state.direction !== 0) return state.direction;
  return room > 0 && state.phaseTime < 0.7 ? 0 : off < -3 ? -1 : 1;
}

/**
 * 0..1: how hard the surfer is turning back at the peak. The drop is no place for it,
 * and at the whitewater the board rebounds: steering the wrong way is never fatal by itself.
 */
function cutting(state: SurfState, input: SurfInput, dir: RideDirection): number {
  if (state.phase !== 'riding') return 0;
  const room = smoothstep(3.5, 13, state.wave.pocket) * (1 - smoothstep(0.85, 1.15, state.wave.faceU));
  // With the legs working, the same stick is a short carve down the face to link the next stroke.
  return Math.max(-input.steer * dir, 0) * room * (input.pump ? 0.5 : 1);
}

/**
 * Hold Shift and the surfer weaves up and down the wall alone, about half as wide as somebody
 * steering it. Hands on the controls take over.
 */
function weaving(state: SurfState, input: SurfInput): number {
  if (state.pumpPhase === 0 || state.phase !== 'riding') return 0;
  const against = input.steer * (state.direction || 1) < 0;
  const hands = Math.max(Math.abs(input.trim), Math.abs(input.steer) * (against ? 1 : 0.15));
  return 0.62 * Math.sin(state.pumpPhase) * (1 - clamp(hands, 0, 1)) * (1 - smoothstep(0.05, 0.3, state.wave.barrelDepth));
}

/** The track the surfer is asking for: radians up (+) or down (-) the face. */
function targetClimb(state: SurfState, input: SurfInput, dir: RideDirection, swell: SwellConfig): number {
  const { faceU: u, barrelDepth: depth, pocket } = state.wave;
  const drive = Math.max(input.steer * dir, 0);
  const cut = cutting(state, input, dir);

  // Hands off, a safe line that sags toward the slow water; driving, a high fast one.
  const line = mix(mix(swell.restLine, 0.4, depth), 0.33, drive);
  const seek = clamp((u - line) * mix(1.5, 2.4, drive), -0.45, mix(0.6, 1, drive));
  // The shoulders bend out to sea, so holding a line means climbing with them.
  const bend = Math.atan2(waveCrestZ(state.x + dir) - waveCrestZ(state.x - dir), 2);

  // Turns run out of wall at the bottom: no carving off into the flats.
  const wall = 1 - smoothstep(0.75, 1.3, u);
  const trim =
    input.trim > 0 ? -0.75 * input.trim * (1 - smoothstep(0.45, 0.95, u)) : -0.85 * input.trim * (1 - 0.85 * depth);
  let target = seek * (1 - 0.85 * Math.abs(input.trim)) + bend + trim + weaving(state, input);
  // A loaded rail lets go up the face.
  if (state.phase === 'riding') target += 0.3 * state.turnLoad * (1 - smoothstep(-0.2, 0.1, -climbOf(state.heading, dir)));

  // A cutback swings the nose down and back at the peak, as far as there is room for it.
  const swing = mix(0.9, 2.15, smoothstep(12, 32, pocket)) * mix(0.35, 1, wall);
  target = mix(target, -swing, cut);

  if (state.phase === 'drop') {
    const falling = 1 - smoothstep(0.35, 0.8, u);
    const over = 1 - smoothstep(-0.05, 0.12, u);
    target = mix(target, mix(-0.95 + 0.4 * drive, -1.3 + 0.35 * drive, over), 0.9 * falling);
  }
  // Inside the tube there is only room for small corrections.
  return clamp(target, -2.2, 1.1) * (1 - 0.6 * depth);
}


/**
 * Where in the pocket the surfer wants to sit, in metres ahead of the break. When a
 * section goes hollow it throws out over anyone who is not actively running from it.
 */
function wantedPocket(state: SurfState, input: SurfInput, drive: number, cut: number, swell: SwellConfig, section: number): number {
  const forward = Math.max(input.trim, 0);
  const stall = Math.max(-input.trim, 0);
  const reach = mix(1.3, 0.52, section);
  const cruise = (0.85 + 0.1 * drive) * reach * (1 - 0.6 * Math.max(stall, 0.6 * cut));
  // Good rhythm is how you beat a section: it carries the surfer out ahead of it.
  return swell.hollow * (cruise + 1.15 * forward + 0.75 * state.rhythm);
}

interface Legs {
  crouch: number;
  turnLoad: number;
  pumpPhase: number;
  pumpDrive: number;
  rhythm: number;
  /** Forward push of this stroke, m/s². */
  push: number;
  /** Speed handed back by the unwinding rail during this step, m/s. */
  sling: number;
}

/**
 * Pumping, the way it works on a real wall: sink into the knees on the way down, stand up
 * through the turn back up, when the board weighs the most. The work done is leg speed times
 * the load of the turn, so a wide smooth weave on steep water pays and stirring the stick, or
 * bouncing on the flats, does not. A bottom turn is one big stroke, wound up in the rail at the
 * base and let go on the way to the lip.
 */
function workLegs(state: SurfState, input: SurfInput, climb: number, climbRate: number, dt: number): Legs {
  const { faceU: u, barrelDepth, pocket, slope } = state.wave;
  const riding = state.phase === 'riding';
  // The surfer reads the roof coming over and folds up without being asked.
  const roof = state.inBarrel ? 1 : smoothstep(0.02, 0.2, barrelDepth);
  const working = input.pump && roof < 0.5;
  const stance = working ? 0.5 : Math.max(input.trim > 0.55 ? 0.6 : 0, 0.18 + 0.3 * Math.abs(state.lean));
  const stroke = clamp(stance - (working ? 0.95 : 0.4) * climb, 0.05, 0.95);
  const crouch = damp(state.crouch, mix(stroke, 1, roof), mix(6.5, 9, roof), dt);
  const rising = (state.crouch - crouch) / dt;

  // + = pressed into the board by a turn up the face, - = floating over the top of one. It takes
  // a moment to build, so shaking the stick never gets there.
  const load = state.carveG * (state.direction || 1);
  const bite = (climbRate * state.speed) / GRAVITY;
  const steep = Math.max(slope, 0);
  const wall = (steep / (steep + 0.45)) * (1 - smoothstep(0.85, 1.15, u)) * (1 - roof) * smoothstep(-2, 5, pocket);
  const work = riding ? clamp(rising * load, 0, 4) * wall : 0;
  const link = clamp(work / 2.2, 0, 1);
  const rhythm = damp(state.rhythm, link, link > state.rhythm ? 1.7 : 0.45, dt);

  let turnLoad = state.turnLoad * Math.exp(-0.35 * dt);
  const base = smoothstep(0.4, 0.7, u) * (1 - smoothstep(1.5, 2, u));
  if (bite > 0.25 && climb < 0.35) turnLoad += (1 - turnLoad) * 3 * clamp(bite / 2.2, 0, 1) * mix(0.15, 1, base) * dt;
  const unwind = turnLoad * (1 - Math.exp(-2.6 * smoothstep(0.02, 0.35, climb) * dt));
  turnLoad = clamp(turnLoad - unwind, 0, 1);

  let pumpPhase = 0;
  // The first stroke goes wherever there is room for it.
  if (working && riding) pumpPhase = state.pumpPhase === 0 ? (u < 0.45 ? Math.PI : 0.001) : state.pumpPhase + PUMP_RATE * dt;
  return { crouch, turnLoad, pumpPhase, pumpDrive: damp(state.pumpDrive, link, 7, dt), rhythm, push: PUMP_POWER * work, sling: SLINGSHOT * unwind };
}

function stepRide(state: SurfState, input: SurfInput, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const events: SurfEvent[] = [];
  const before = state.wave;
  const params0 = waveParams(state.t, swell, state.waveSeed);
  const direction = chooseDirection(state, input, params0);
  const dir = direction === 0 ? (state.x < peakX(params0) ? -1 : 1) : direction;
  const drive = Math.max(input.steer * dir, 0);
  const cut = cutting(state, input, dir);
  const stall = Math.max(-input.trim, 0);

  // ---- board direction
  const wanted = direction === 0 ? 0 : dir * (ALONG + targetClimb(state, input, direction, swell));
  const agility = (3.2 + 1.1 * state.turnLoad) * (1 - 0.25 * smoothstep(1.1, 1.6, state.speed / swell.peelSpeed));
  let lipTurn = Math.max(state.lipTurn - dt, 0);
  const heading = lipTurn > 0 ? damp(state.heading, dir * (ALONG - 0.85), 11, dt) : damp(state.heading, wanted, agility, dt);
  const headingRate = (heading - state.heading) / dt;
  const climbRate = headingRate * dir;
  const climb = climbOf(heading, dir);
  const legs = workLegs(state, input, climb, lipTurn > 0 ? 0 : climbRate, dt);
  const { crouch } = legs;

  // ---- speed: gravity, wave power, drag
  const slopeAlong = before.gradX * Math.sin(heading) - before.gradZ * Math.cos(heading);
  const steep = Math.max(before.slope, 0);
  const gravity = (-GRAVITY * slopeAlong) / (1 + steep * steep);
  const power = swell.push * swell.peelSpeed * swell.peelSpeed * (steep / (steep + 0.45));
  const drag = DRAG * (1 - 0.16 * crouch + 0.7 * stall + 0.5 * cut);
  let acceleration = gravity + power + legs.push - drag * state.speed * state.speed;
  // The pocket is a moving hill: behind your line it pushes, ahead of it you outrun the power.
  const held = 1 - smoothstep(0.9, 1.5, before.faceU);
  const { section } = params0;
  const ahead = wantedPocket(state, input, drive, cut, swell, section) - before.pocket;
  // Nothing holds you back on the way down: the drop is yours to keep through the bottom turn.
  const braked = ahead > 0 ? 1 : state.phase === 'drop' ? 0.1 : mix(0.1, 1, smoothstep(0, 1.8, state.phaseTime));
  acceleration += swell.grip * (1 + 0.9 * section) * clamp(ahead, -20, 20) * braked * held * Math.max(Math.cos(climb), 0);

  // In the tube the wave carries you. It spits you out unless you ask it to go deeper.
  const cradle = 0.9 * smoothstep(0.35, 0.8, crouch) * smoothstep(0.05, 0.4, before.barrelDepth);
  if (cradle > 0) {
    const patience = input.pump ? TUBE_SECONDS_GRABBED : TUBE_SECONDS;
    // Nobody camps in there for ever: sooner or later the section blows out whatever you do.
    const deeper = stall * (1 - smoothstep(9, 13, state.barrelRun));
    const spit = Math.max(state.barrelRun - patience, 0) * (1 - deeper);
    const seat = (input.pump ? 0.2 : 0.29) * params0.hollow + 9 * spit - 2.4 * deeper * state.barrelRun;
    const leave = Math.max(input.trim, 0.9 * drive * smoothstep(1.2, 2.4, state.barrelRun), smoothstep(9, 13, state.barrelRun));
    const wantedAlong =
      breakingSpeed(state.t, swell, before.side, state.waveSeed) + clamp(0.9 * (seat - before.pocket), -5.5, 6) * (1 - leave) + 4.6 * leave;
    acceleration = mix(acceleration, 3 * (wantedAlong / Math.max(Math.cos(climb), 0.5) - state.speed), cradle);
  }
  let speed = clamp(state.speed + acceleration * dt + legs.sling, 3, Math.min(1.62 * swell.peelSpeed, TOP_SPEED));
  const lean = damp(state.lean, clamp(headingRate * 0.5 + input.steer * 0.4, -1, 1), 9, dt);

  // ---- move
  const t = state.t + dt;
  const params = waveParams(t, swell, state.waveSeed);
  const vx = speed * Math.sin(heading);
  const vz = -speed * Math.cos(heading);
  const x = state.x + vx * dt;
  const crest = waveCrestZ(x);
  let z = state.z + vz * dt;

  let turnCooldown = Math.max(state.turnCooldown - dt, 0);
  let bonus = 0;
  let flow = state.flow;
  let exit: RideExit | null = null;
  let climbedFrom = Math.max(state.climbedFrom, before.faceU);
  const reward = (points: number): number => {
    const paid = Math.round(points * swell.scoreScale);
    bonus += paid;
    return paid;
  };

  // ---- the lip line: snap off it, float over it or launch from it; on the shoulder, sail out the back
  const rideTime = state.rideTime + dt;
  let { lipPlay, airSpeed } = state;
  const pastChannel = dir > 0 ? x > params.channelRightX : x < params.channelLeftX;
  const ledge = crest - 0.04 * swell.faceWidth;
  if (z > ledge && climb > 0 && state.phase === 'riding') {
    const soft = pastChannel || wavePocket(params, x) > KICKOUT_POCKET;
    if (soft && rideTime > KICKOUT_MIN_RIDE) {
      if (z > crest + 6) exit = 'kickout';
    } else {
      const fast = speed / swell.peelSpeed;
      const turningIn = input.trim > 0.35 || input.steer * dir < -0.3;
      const committed = lipTurn === 0 && !turningIn && !state.inBarrel && before.barrelDepth < 0.1 && climbedFrom > 0.3;
      if (committed && input.pump && fast > 0.78 && climb > 0.25) {
        // Shift at the top of a fast climb: pop off the ramp.
        lipPlay = 'air';
        airSpeed = 2.4 + clamp(0.3 * speed * Math.sin(climb) * steep, 0, 2.6);
        climbedFrom = 0;
      } else if (committed && drive > 0.25 && fast > 0.7 && lipThrow(params, x) > 0.1) {
        // Still driving down the line as the section throws: go over the top of it.
        lipPlay = 'floater';
        climbedFrom = 0;
      } else if (lipTurn === 0) {
        if (turnCooldown === 0 && climbedFrom > 0.32 && fast > 0.55) {
          events.push({ type: 'snap', bonus: reward(260 + 240 * clamp(fast - 0.55, 0, 1)) });
          turnCooldown = TURN_COOLDOWN;
          climbedFrom = 0;
          flow += 0.12;
        }
        lipTurn = LIP_TURN;
        speed *= 0.93;
      }
      z = ledge;
    }
  }
  z = Math.max(z, crest - 2.6 * swell.faceWidth);

  const wave = sampleWaveAt(params, x, z);
  const kmh = damp(state.speedKmh, speedKmh(swell, vx, vz), 8, dt);
  const riding = state.phase === 'riding';

  // ---- manoeuvres
  // Top third: come up on one rail, lay it over on the other. Short of the lip that is a power carve.
  let { topClimb, topReach } = state;
  if (wave.faceU > 0.5 || !riding || lipTurn > 0 || lipPlay !== 'none') {
    topClimb = 0;
    topReach = 1;
  } else if (wave.faceU < 0.38 || topClimb > 0) {
    topClimb = Math.max(topClimb, climb);
    topReach = Math.min(topReach, wave.faceU);
    // A linked pump rolls over the top at two or three g; this has to bite harder than that.
    if (topClimb > 0.2 && climb < topClimb - 0.9 && climb < -0.35 && state.carveG * dir < -3) {
      if (turnCooldown === 0 && speed > 0.6 * swell.peelSpeed) {
        const kind = topReach < 0.13 ? 'snap' : 'carve';
        events.push({ type: kind, bonus: reward(240 + 220 * clamp(speed / swell.peelSpeed - 0.6, 0, 1) + 120 * clamp(-climbRate / 3, 0, 1)) });
        turnCooldown = TURN_COOLDOWN;
        climbedFrom = 0;
        flow += 0.12;
      }
      topClimb = 0;
      topReach = 1;
    }
  }
  let dropDepth = climb < -0.25 ? Math.max(state.dropDepth, wave.faceU) : state.dropDepth;
  // Strokes linked across the middle of the wall are pumps, not bottom turns.
  if (turnCooldown === 0 && dropDepth > mix(0.5, 0.68, state.rhythm) && climb > 0.2 && climbRate > 0.2) {
    events.push({ type: 'bottomTurn', bonus: reward(150 + 180 * clamp(speed / swell.peelSpeed - 0.8, 0, 1)) });
    turnCooldown = TURN_COOLDOWN;
    flow += 0.1;
    dropDepth = 0;
  }
  let { turnLoad } = legs;
  let cutbackSwing = riding && cut > 0.3 ? Math.max(state.cutbackSwing, -climb) : state.cutbackSwing;
  let cutbackPocket = cutbackSwing > 0 ? Math.min(state.cutbackPocket, wave.pocket) : Infinity;
  if (climb > -0.45 && cutbackSwing > 0) {
    if (cutbackSwing > 1.15 && turnCooldown === 0 && wave.pocket < 45) {
      if (cutbackPocket < 0.68 * params.hollow) {
        // All the way back to the source: the foam throws the board round again.
        events.push({ type: 'roundhouse', bonus: reward(520 + 200 * clamp(cutbackSwing - 1.15, 0, 1)) });
        speed = Math.max(speed, breakingSpeed(state.t, swell, before.side, state.waveSeed)) + 1.5;
        turnLoad = Math.max(turnLoad, 0.7);
        flow += 0.2;
      } else {
        events.push({ type: 'cutback', bonus: reward(320 + 160 * clamp(cutbackSwing - 1.15, 0, 1)) });
        flow += 0.14;
      }
      turnCooldown = TURN_COOLDOWN;
    }
    cutbackSwing = 0;
    cutbackPocket = Infinity;
  }
  const bite = clamp(Math.abs(headingRate) / 1.9 + 0.35 * Math.abs(input.steer) + 0.3 * turnLoad, 0, 1);
  const snapped = lipTurn > 0 || events.some((event) => event.type === 'snap' || event.type === 'carve' || event.type === 'roundhouse');
  const carveIntensity = snapped
    ? 1
    : damp(state.carveIntensity, bite * clamp(speed / swell.peelSpeed, 0, 1), 7, dt);

  // ---- barrel
  let { inBarrel, barrelRun, barrelTime, bestSingleBarrel } = state;
  const barrelBonus = (seconds: number): number => reward(300 + 420 * Math.min(seconds, 8));
  if (riding && (inBarrel ? wave.barrelDepth > 0.12 : wave.inBarrelZone)) {
    if (!inBarrel) {
      inBarrel = true;
      barrelRun = 0;
      events.push({ type: 'barrelEnter' });
    }
    barrelRun += dt;
    barrelTime += dt;
    bestSingleBarrel = Math.max(bestSingleBarrel, barrelRun);
  } else if (inBarrel && wave.foamIntensity < 0.35) {
    inBarrel = false;
    if (barrelRun >= 0.5) {
      events.push({ type: 'barrelExit', seconds: barrelRun, bonus: barrelBonus(barrelRun) });
      flow += 0.2;
    }
  }

  // ---- score
  const inPocket = Math.exp(-(((wave.pocket - 20) / 42) ** 2));
  const grabbing = inBarrel && input.pump;
  flow = clamp(flow + (inPocket > 0.45 ? 0.05 : -0.05) * dt + (inBarrel ? 0.12 : 0.09 * legs.rhythm) * dt, 0, 1);
  const multiplier = 1 + 2 * flow + (inBarrel ? 1 + wave.barrelDepth : 0) + (grabbing ? 1 : 0);
  const pace = clamp(speed / swell.peelSpeed, 0, 1.6);
  const perSecond = (12 + (55 * inPocket + 45 * legs.rhythm) * pace) * multiplier + (inBarrel ? 260 * wave.barrelDepth : 0);
  let score = state.score + perSecond * swell.scoreScale * dt;

  // ---- danger: only ever the whitewater, and only once it has really got hold of you
  const foamExposure =
    wave.foamIntensity > 0.55
      ? state.foamExposure + dt * (1 + 2 * (wave.foamIntensity - 0.55))
      : Math.max(state.foamExposure - 2 * dt, 0);
  const wipeoutCause: WipeoutCause | null = foamExposure > 0.45 ? (inBarrel ? 'closeout' : 'whitewater') : null;
  const beyond = dir > 0 ? x - params.channelRightX : params.channelLeftX - x;
  if (exit === null && beyond > SHOULDER_EXIT) exit = 'shoulder';

  const dropping = state.phase === 'drop' && wave.faceU < 0.6 && state.phaseTime < 4 && climb < 0.15;
  const ended = wipeoutCause !== null || exit !== null;
  // Riding out of a barrel straight past the shoulder still pays the barrel.
  if (exit && !wipeoutCause && inBarrel && barrelRun >= 0.5) {
    events.push({ type: 'barrelExit', seconds: barrelRun, bonus: barrelBonus(barrelRun) });
  }
  if (wipeoutCause) events.push({ type: 'wipeout', cause: wipeoutCause });
  else if (exit) {
    events.push({ type: 'complete', exit });
    bonus += Math.round(600 * swell.scoreScale);
  }
  score += bonus;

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
    direction,
    rideSide: wave.side,
    lean,
    crouch,
    speedKmh: kmh,
    carveG: damp(state.carveG, clamp((headingRate * speed) / GRAVITY, -6, 6), 6, dt),
    turnLoad,
    pumpPhase: legs.pumpPhase,
    pumpDrive: legs.pumpDrive,
    rhythm: legs.rhythm,
    lipPlay: ended ? 'none' : lipPlay,
    air: 0,
    airSpeed,
    airTime: 0,
    floatTime: 0,
    carveIntensity,
    lipProximity: lipProximity(wave),
    wave,
    towSweetSpot: 0,
    inBarrel: inBarrel && !ended,
    barrelRun,
    barrelTime,
    bestSingleBarrel,
    foamExposure,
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
 * Off the water. A floater skims the top of the throwing section until it runs out, then falls
 * with it; an air is the same fall with a pop at the start. Both always land back on the face.
 */
function stepAloft(state: SurfState, input: SurfInput, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const t = state.t + dt;
  const params = waveParams(t, swell, state.waveSeed);
  const dir = state.direction === 0 ? 1 : state.direction;
  const running = breakingSpeed(t, swell, dir < 0 ? 'left' : 'right', state.waveSeed);
  const floating = state.lipPlay === 'floater';
  // Never slower than the section it is trying to beat.
  let speed = Math.max(state.speed - (floating ? 1.6 : 0.4) * dt, Math.min(state.speed, 1.04 * running));
  const heading = damp(state.heading, dir * (ALONG - (floating ? 0.05 : 0.5)), floating ? 7 : 3.4, dt);
  const x = state.x + speed * Math.sin(heading) * dt;
  const crest = waveCrestZ(x);
  let { lipPlay, airSpeed, airTime, floatTime, turnLoad, crouch, foamExposure, flow } = state;
  let z: number;
  let air = 0;
  let wave: WaveSample;
  const events: SurfEvent[] = [];
  let score = state.score;

  if (floating) {
    floatTime += dt;
    z = damp(state.z, crest - 0.012 * swell.faceWidth, 8, dt);
    wave = sampleWaveAt(params, x, z);
    // Weightless on top of falling water.
    crouch = damp(crouch, 0.45 + 0.2 * Math.sin(9 * floatTime), 7, dt);
    const over = lipThrow(params, x) < 0.06;
    const down = input.trim > 0.35 || input.steer * dir < -0.3;
    if (floatTime > FLOAT_SECONDS || (floatTime > 0.4 && (over || down))) {
      lipPlay = 'air';
      airSpeed = 0.9;
    }
  } else {
    airTime += dt;
    airSpeed -= GRAVITY * dt;
    // Drifting shoreward off the lip: the face drops away underneath.
    z = state.z - (floatTime > 0 ? 3.4 : 1.3) * dt;
    wave = sampleWaveAt(params, x, z);
    air = state.y + state.air + airSpeed * dt - wave.height;
    crouch = damp(crouch, air < 1.2 && airSpeed < 0 ? 0.35 : 0.8, 7, dt);
    if (air <= 0 && airTime > 0.1) {
      const seconds = floatTime > 0 ? floatTime + airTime : airTime;
      const points = floatTime > 0 ? 340 + 200 * seconds : 380 + 260 * seconds;
      const bonus = Math.round(points * swell.scoreScale);
      events.push({ type: floatTime > 0 ? 'floater' : 'air', seconds, bonus });
      score += bonus;
      flow = clamp(flow + 0.18, 0, 1);
      // The landing soaks into the knees and comes back out as the next turn.
      lipPlay = 'none';
      speed = Math.min(Math.max(speed, running) + 1, 1.62 * swell.peelSpeed, TOP_SPEED);
      turnLoad = 0.55;
      foamExposure = -LANDING_GRACE;
      air = 0;
      airSpeed = 0;
    } else air = Math.max(air, 0);
  }

  const kmh = damp(state.speedKmh, speedKmh(swell, speed * Math.sin(heading), -speed * Math.cos(heading)), 8, dt);
  const landed = lipPlay === 'none';
  return {
    ...state,
    phase: 'riding',
    phaseTime: state.phaseTime + dt,
    t,
    x,
    y: wave.height,
    z,
    speed,
    heading,
    headingRate: (heading - state.heading) / dt,
    rideSide: wave.side,
    lean: damp(state.lean, 0.35 * input.steer, 6, dt),
    crouch: landed ? Math.max(crouch, 0.75) : crouch,
    speedKmh: kmh,
    carveG: damp(state.carveG, 0, 6, dt),
    turnLoad,
    pumpPhase: 0,
    pumpDrive: damp(state.pumpDrive, 0, 5, dt),
    rhythm: damp(state.rhythm, 0, 0.3, dt),
    lipPlay,
    air,
    airSpeed,
    airTime: landed ? 0 : airTime,
    floatTime: landed ? 0 : floatTime,
    carveIntensity: damp(state.carveIntensity, floating ? 0.75 : 0, floating ? 8 : 5, dt),
    lipProximity: lipProximity(wave),
    wave,
    foamExposure,
    turnCooldown: landed ? 0.6 : TURN_COOLDOWN,
    dropDepth: 0,
    climbedFrom: 0,
    lipTurn: 0,
    topClimb: 0,
    topReach: 1,
    cutbackSwing: 0,
    cutbackPocket: Infinity,
    flow,
    multiplier: 1 + 2 * flow,
    score,
    rideTime: state.rideTime + dt,
    distance: state.distance + Math.hypot(speed, 0.45 * swell.waveSpeed) * dt,
    topSpeedKmh: Math.max(state.topSpeedKmh, kmh),
    peakWaveM: Math.max(state.peakWaveM, wave.localFaceHeight),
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
  // The wave rolls over the top and leaves the surfer floating behind it.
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

/** The scorecard, once the ride is over. */
export function summarizeRide(state: SurfState): RideSummary | null {
  if (state.phase !== 'wipeout' && state.phase !== 'complete') return null;
  return {
    outcome: state.phase,
    cause: state.wipeoutCause,
    exit: state.exit,
    side: state.direction < 0 ? 'left' : 'right',
    peakWaveM: state.peakWaveM,
    topSpeedKmh: state.topSpeedKmh,
    distanceM: state.distance,
    barrelSec: state.barrelTime,
    bestBarrelSec: state.bestSingleBarrel,
    rideSec: state.rideTime,
    score: Math.round(state.score),
  };
}
