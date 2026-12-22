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

export function createSurfState(preset: SwellPreset): SurfState {
  const swell = SWELL_CONFIGS[preset];
  const params = waveParams(0, swell);
  const x = 0;
  const z = waveCrestZ(x) + TOW_BACK;
  const wave = sampleWaveAt(params, x, z);
  return {
    swell: preset,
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
    cutbackSwing: 0,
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
      return stepRide(state, safe, dt);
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
  const params = waveParams(t, swell);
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
  const room = smoothstep(5, 16, state.wave.pocket) * (1 - smoothstep(0.85, 1.15, state.wave.faceU));
  return Math.max(-input.steer * dir, 0) * room;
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
  let target = seek * (1 - 0.85 * Math.abs(input.trim)) + bend + trim;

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

/** 0..1: the wave draws itself up and goes hollow, section by section. */
function hollowing(params: WaveParams, swell: SwellConfig): number {
  return smoothstep(0.85, 1.15, params.hollow / swell.hollow);
}

/**
 * Where in the pocket the surfer wants to sit, in metres ahead of the break. When a
 * section goes hollow it throws out over anyone who is not actively running from it.
 */
function wantedPocket(input: SurfInput, drive: number, cut: number, swell: SwellConfig, section: number): number {
  const forward = Math.max(input.trim, 0);
  const stall = Math.max(-input.trim, 0);
  const reach = mix(1.3, 0.52, section);
  const cruise = (0.85 + 0.1 * drive) * reach * (1 - 0.6 * Math.max(stall, 0.6 * cut));
  return swell.hollow * (cruise + 1.15 * forward + (input.pump ? 0.6 : 0));
}

function stepRide(state: SurfState, input: SurfInput, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const events: SurfEvent[] = [];
  const before = state.wave;
  const params0 = waveParams(state.t, swell);
  const direction = chooseDirection(state, input, params0);
  const dir = direction === 0 ? (state.x < peakX(params0) ? -1 : 1) : direction;
  const drive = Math.max(input.steer * dir, 0);
  const cut = cutting(state, input, dir);
  const stall = Math.max(-input.trim, 0);

  // The surfer reads the roof coming over and folds up without being asked.
  const roof = smoothstep(0.02, 0.2, before.barrelDepth);
  const stance = Math.max(input.pump ? 0.8 : 0, input.trim > 0.55 ? 0.7 : 0, 0.18 + 0.3 * Math.abs(state.lean));
  const crouch = damp(state.crouch, mix(stance, 1, state.inBarrel ? 1 : roof), 9, dt);

  // ---- board direction
  const wanted = direction === 0 ? 0 : dir * (ALONG + targetClimb(state, input, direction, swell));
  const agility = 3.2 * (1 - 0.25 * smoothstep(1.1, 1.6, state.speed / swell.peelSpeed));
  let heading = damp(state.heading, wanted, agility, dt);
  const headingRate = (heading - state.heading) / dt;
  const climbRate = headingRate * dir;
  let climb = climbOf(heading, dir);

  // ---- speed: gravity, wave power, drag
  const slopeAlong = before.gradX * Math.sin(heading) - before.gradZ * Math.cos(heading);
  const steep = Math.max(before.slope, 0);
  const gravity = (-GRAVITY * slopeAlong) / (1 + steep * steep);
  const power = swell.push * swell.peelSpeed * swell.peelSpeed * (steep / (steep + 0.45));
  const pumping = input.pump && before.barrelDepth < 0.2 ? 0.12 : 0;
  const drag = DRAG * (1 - 0.16 * crouch - pumping + 0.7 * stall + 0.5 * cut);
  let acceleration = gravity + power - drag * state.speed * state.speed;
  // The pocket is a moving hill: behind your line it pushes, ahead of it you outrun the power.
  const held = 1 - smoothstep(0.9, 1.5, before.faceU);
  const section = hollowing(params0, swell);
  const ahead = wantedPocket(input, drive, cut, swell, section) - before.pocket;
  // Nothing holds you back on the way down: the drop is yours to keep through the bottom turn.
  const braked = ahead > 0 ? 1 : state.phase === 'drop' ? 0.1 : mix(0.1, 1, smoothstep(0, 1.8, state.phaseTime));
  acceleration += swell.grip * (1 + 0.9 * section) * clamp(ahead, -20, 20) * braked * held * Math.max(Math.cos(climb), 0);

  // In the tube the wave carries you. It spits you out unless you ask it to go deeper.
  const cradle = 0.9 * smoothstep(0.35, 0.8, crouch) * smoothstep(0.05, 0.4, before.barrelDepth);
  if (cradle > 0) {
    const patience = input.pump ? TUBE_SECONDS_GRABBED : TUBE_SECONDS;
    const deeper = stall;
    const spit = Math.max(state.barrelRun - patience, 0) * (1 - deeper);
    const seat = (input.pump ? 0.2 : 0.29) * params0.hollow + 9 * spit - 2.4 * deeper * state.barrelRun;
    const leave = Math.max(input.trim, 0.9 * drive * smoothstep(1.2, 2.4, state.barrelRun));
    const wantedAlong =
      breakingSpeed(state.t, swell, before.side) + clamp(0.9 * (seat - before.pocket), -5.5, 6) * (1 - leave) + 4.6 * leave;
    acceleration = mix(acceleration, 3 * (wantedAlong / Math.max(Math.cos(climb), 0.5) - state.speed), cradle);
  }
  let speed = clamp(state.speed + acceleration * dt, 3, Math.min(1.62 * swell.peelSpeed, TOP_SPEED));

  // ---- bottom turn: the harder the rail bites at the base, the more of the drop you keep
  const lean = damp(state.lean, clamp(headingRate * 0.5 + input.steer * 0.4, -1, 1), 9, dt);
  const base = smoothstep(0.4, 0.75, before.faceU) * (1 - smoothstep(1.5, 2, before.faceU));
  if (climbRate > 0.35) speed += 3 * base * clamp(climbRate / 2, 0, 1) * dt;

  // ---- move
  const t = state.t + dt;
  const params = waveParams(t, swell);
  let vx = speed * Math.sin(heading);
  let vz = -speed * Math.cos(heading);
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

  // ---- the lip line: snap off it in the pocket, sail over it on the shoulder
  const rideTime = state.rideTime + dt;
  const pastChannel = dir > 0 ? x > params.channelRightX : x < params.channelLeftX;
  const ledge = crest - 0.04 * swell.faceWidth;
  if (z > ledge && climb > 0 && state.phase === 'riding') {
    const soft = pastChannel || wavePocket(params, x) > KICKOUT_POCKET;
    if (soft && rideTime > KICKOUT_MIN_RIDE) {
      if (z > crest + 6) exit = 'kickout';
    } else {
      if (turnCooldown === 0 && climbedFrom > 0.32 && speed > 0.55 * swell.peelSpeed) {
        events.push({ type: 'snap', bonus: reward(260 + 240 * clamp(speed / swell.peelSpeed - 0.55, 0, 1)) });
        turnCooldown = TURN_COOLDOWN;
        climbedFrom = 0;
        flow += 0.12;
      }
      z = ledge;
      climb = -0.55;
      heading = dir * (ALONG + climb);
      speed *= 0.92;
      vx = speed * Math.sin(heading);
      vz = 0;
    }
  }
  z = Math.max(z, crest - 2.6 * swell.faceWidth);

  const wave = sampleWaveAt(params, x, z);
  const kmh = damp(state.speedKmh, speedKmh(swell, vx, vz), 8, dt);
  const riding = state.phase === 'riding';

  // ---- manoeuvres
  let dropDepth = climb < -0.25 ? Math.max(state.dropDepth, wave.faceU) : state.dropDepth;
  if (turnCooldown === 0 && dropDepth > 0.5 && climb > 0.2 && climbRate > 0.2) {
    events.push({ type: 'bottomTurn', bonus: reward(150 + 180 * clamp(speed / swell.peelSpeed - 0.8, 0, 1)) });
    turnCooldown = TURN_COOLDOWN;
    flow += 0.1;
    dropDepth = 0;
  }
  let cutbackSwing = riding && cut > 0.3 ? Math.max(state.cutbackSwing, -climb) : state.cutbackSwing;
  if (climb > -0.45 && cutbackSwing > 0) {
    if (cutbackSwing > 1.15 && turnCooldown === 0 && wave.pocket < 45) {
      events.push({ type: 'cutback', bonus: reward(320 + 160 * clamp(cutbackSwing - 1.15, 0, 1)) });
      turnCooldown = TURN_COOLDOWN;
      flow += 0.14;
    }
    cutbackSwing = 0;
  }
  const bite = clamp(Math.abs(headingRate) / 1.9 + 0.35 * Math.abs(input.steer), 0, 1);
  const snapped = events.some((event) => event.type === 'snap');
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
  flow = clamp(flow + (inPocket > 0.45 ? 0.05 : -0.05) * dt + (inBarrel ? 0.12 * dt : 0), 0, 1);
  const multiplier = 1 + 2 * flow + (inBarrel ? 1 + wave.barrelDepth : 0) + (grabbing ? 1 : 0);
  const pace = clamp(speed / swell.peelSpeed, 0, 1.6);
  const perSecond = (12 + 55 * inPocket * pace) * multiplier + (inBarrel ? 260 * wave.barrelDepth : 0);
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
  if (exit && !wipeoutCause && inBarrel) {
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
    cutbackSwing,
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

// ----------------------------------------------------------------- after the ride

const HOLD_DOWN_SECONDS = 1.7;

function stepWipeout(state: SurfState, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const t = state.t + dt;
  const params = waveParams(t, swell);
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
  const params = waveParams(t, swell);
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
