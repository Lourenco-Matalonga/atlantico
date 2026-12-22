/**
 * Big-wave surfing as a deterministic state machine: same input, same ride.
 *
 * Model: a heavy puck on the wave face. Height turns into speed on the way down,
 * the bottom turn redirects that speed along the line, steep water near the
 * pocket keeps feeding it, and the flats and the shoulder starve it — so the
 * whitewater always catches a surfer who stops working the wave.
 */
import type {
  RideExit,
  RideSummary,
  SurfEvent,
  SurfInput,
  SurfState,
  SwellConfig,
  SwellPreset,
  WaveSample,
  WipeoutCause,
} from './types';
import {
  SWELL_CONFIGS,
  breakingSpeed,
  clamp,
  mix,
  sampleWaveAt,
  smoothstep,
  waveCrestZ,
  waveParams,
} from './waveMath';

export const SURF_STEP = 1 / 120;
export const IDLE_INPUT: SurfInput = { steer: 0, trim: 0, pump: false, release: false };

const GRAVITY = 9.81;
const DRAG = 0.022;
/** Release this far ahead of the breaking lip and the drop lands right in the pocket. */
const SWEET_POCKET = 30;
const SWEET_WIDTH = 9;
const TOW_START_X = -8;
const TOW_MAX_SECONDS = 11;
const TOW_MIN_POCKET = 11;
/** You have to commit to the wave before you may kick out of it. */
const KICKOUT_MIN_RIDE = 6;
/** Past the channel marker by this much the canyon is behind you. */
const SHOULDER_EXIT = 70;

function damp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

function axis(value: number): number {
  return Number.isFinite(value) ? clamp(value, -1, 1) : 0;
}

/** Speed the surfer feels: along the line plus running down the wave. */
function speedKmh(swell: SwellConfig, vx: number, vz: number): number {
  return 3.6 * Math.hypot(vx, Math.max(0.45 * swell.waveSpeed - 0.75 * vz, 0));
}

export function towSpeed(swell: SwellConfig): number {
  return swell.peelSpeed - 5.2;
}

function sweetSpotAt(pocket: number): number {
  const off = (pocket - SWEET_POCKET) / SWEET_WIDTH;
  return Math.exp(-off * off);
}

export function createSurfState(preset: SwellPreset): SurfState {
  const swell = SWELL_CONFIGS[preset];
  const params = waveParams(0, swell);
  const x = TOW_START_X;
  const z = waveCrestZ(params, x);
  const wave = sampleWaveAt(params, x, z);
  return {
    swell: preset,
    phase: 'tow',
    t: 0,
    phaseTime: 0,
    x,
    y: wave.height,
    z,
    speed: towSpeed(swell),
    heading: 0,
    headingRate: 0,
    lean: 0,
    crouch: 0.2,
    speedKmh: speedKmh(swell, towSpeed(swell), 0),
    carveIntensity: 0,
    lipProximity: 0,
    wave,
    towSweetSpot: sweetSpotAt(wave.pocket),
    releaseQuality: 0,
    inBarrel: false,
    barrelRun: 0,
    barrelTime: 0,
    bestSingleBarrel: 0,
    lipExposure: 0,
    foamExposure: 0,
    pearlExposure: 0,
    turnCooldown: 0,
    dropDepth: 0,
    climbedFrom: 0,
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

function stepTow(state: SurfState, input: SurfInput, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const t = state.t + dt;
  const params = waveParams(t, swell);
  const x = state.x + towSpeed(swell) * dt;
  const crest = waveCrestZ(params, x);
  // Steering picks the entry line: left hangs over the ledge, right sits back.
  const line = clamp(crest + 1.5 + (input.steer - input.trim * 0.6) * 5, crest - 4.5, crest + 7);
  const z = damp(state.z, line, 1.8, dt);
  const vz = (z - state.z) / dt;
  const wave = sampleWaveAt(params, x, z);
  const towSweetSpot = sweetSpotAt(wave.pocket);
  const lean = damp(state.lean, input.steer * 0.7, 5, dt);
  const kmh = speedKmh(swell, towSpeed(swell), vz);
  const next: SurfState = {
    ...state,
    t,
    phaseTime: state.phaseTime + dt,
    x,
    y: wave.height,
    z,
    speed: towSpeed(swell),
    heading: damp(state.heading, clamp(vz * 0.06, -0.4, 0.4), 5, dt),
    headingRate: 0,
    lean,
    crouch: damp(state.crouch, 0.25, 5, dt),
    speedKmh: kmh,
    carveIntensity: damp(state.carveIntensity, 0.12 + 0.3 * Math.abs(lean), 6, dt),
    lipProximity: 0.6 * lipProximity(wave),
    wave,
    towSweetSpot,
    events: [],
  };

  const auto = wave.pocket < TOW_MIN_POCKET || next.phaseTime > TOW_MAX_SECONDS;
  if (!input.release && !auto) return next;
  const quality = auto && !input.release ? 0.25 * towSweetSpot : towSweetSpot;
  return {
    ...next,
    phase: 'drop',
    phaseTime: 0,
    // The whip off the rope: a well-timed release carries more speed into the drop.
    speed: towSpeed(swell) + 2 + 3.5 * quality,
    heading: -0.35,
    releaseQuality: quality,
    flow: 0.3 * quality,
    score: Math.round(400 * quality * swell.scoreScale),
    events: [{ type: 'release', sweetSpot: quality, auto: auto && !input.release }],
  };
}

// ------------------------------------------------------------------------ ride

/** The track the surfer is asking for, in radians across the face. */
function targetHeading(state: SurfState, input: SurfInput, depth: number): number {
  const u = state.wave.faceU;
  const committed = Math.max(Math.abs(input.steer), Math.abs(input.trim));
  // Hands off: a safe line that sags toward the slow water, lower on a heavier swell.
  const hold = clamp((u - mix(SWELL_CONFIGS[state.swell].restLine, 0.42, depth)) * 1.5, -0.42, 0.55) * (1 - 0.85 * committed);
  // Turns run out of wall at the bottom: no carving off into the flats.
  const floor = 1 - smoothstep(0.75, 1.35, u);
  const steer = input.steer > 0 ? input.steer * 1.02 : input.steer * 1.05 * floor;
  const trim = input.trim > 0 ? -0.72 * input.trim * (1 - smoothstep(0.45, 0.95, u)) : -0.5 * input.trim;
  let target = steer + trim + hold;
  if (state.phase === 'drop') {
    const falling = 1 - smoothstep(0.35, 0.8, u);
    target = mix(target, -1.0 + 0.45 * Math.max(input.steer, 0), 0.85 * falling);
  }
  // Inside the tube there is only room for small corrections.
  return clamp(target, -1.15, 1.08) * (1 - 0.55 * depth);
}

function stepRide(state: SurfState, input: SurfInput, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const events: SurfEvent[] = [];
  const before = state.wave;
  const tucking = input.pump || input.trim > 0.55;
  const crouch = damp(state.crouch, tucking ? 1 : 0.18 + 0.3 * Math.abs(state.lean), 8, dt);

  // ---- board direction
  const wanted = targetHeading(state, input, before.barrelDepth);
  const agility = 3.1 * (1 - 0.25 * smoothstep(1.1, 1.7, state.speed / swell.peelSpeed));
  let heading = damp(state.heading, wanted, agility, dt);

  // ---- speed: gravity, wave power, drag
  const along = before.gradX * Math.cos(heading) + before.gradZ * Math.sin(heading);
  const steep = Math.max(before.slope, 0);
  const gravity = (-GRAVITY * along) / (1 + steep * steep);
  const drive = swell.push * swell.peelSpeed * swell.peelSpeed * (steep / (steep + 0.45));
  const pumping = input.pump && before.barrelDepth < 0.2 ? 0.1 : 0;
  const stall = Math.max(-input.trim, 0);
  const drag = DRAG * (1 - 0.16 * crouch - pumping + 0.75 * stall);
  let acceleration = gravity + drive - drag * state.speed * state.speed;

  // Tucked in the tube the wave carries you: hold the pocket, lean on W to drive out.
  const params0 = waveParams(state.t, swell);
  const cradle = 0.85 * smoothstep(0.35, 0.8, crouch) * smoothstep(0.05, 0.4, before.barrelDepth);
  if (cradle > 0) {
    const seat = 0.36 * params0.hollow - 1.7 * state.barrelRun;
    const wantedVx =
      breakingSpeed(state.t, swell) +
      clamp(0.45 * (seat - before.pocket), -3, 3) * (1 - Math.max(input.trim, 0)) +
      4.2 * Math.max(input.trim, 0) -
      3 * stall;
    acceleration = mix(acceleration, 3 * (wantedVx / Math.cos(heading) - state.speed), cradle);
  }
  let speed = clamp(state.speed + acceleration * dt, 2.5, 2.1 * swell.peelSpeed);

  // ---- bottom turn: the harder the rail bites at the base, the more of the drop you keep
  const headingRate = (heading - state.heading) / dt;
  const lean = damp(state.lean, clamp(headingRate * 0.55 + input.steer * 0.35, -1, 1), 9, dt);
  const base = smoothstep(0.4, 0.75, before.faceU) * (1 - smoothstep(1.5, 2, before.faceU));
  if (headingRate > 0.35) speed += 2.6 * base * clamp(headingRate / 2, 0, 1) * dt;

  // ---- move
  const t = state.t + dt;
  const params = waveParams(t, swell);
  let vx = speed * Math.cos(heading);
  let vz = speed * Math.sin(heading);
  const x = state.x + vx * dt;
  const crest = waveCrestZ(params, x);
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
  const ledge = crest - 0.04 * swell.faceWidth;
  if (z > ledge && heading > 0 && state.phase === 'riding') {
    const pocket = x - params.breakX;
    const soft = pocket > 85 || x > params.channelX;
    if (soft && rideTime > KICKOUT_MIN_RIDE) {
      if (z > crest + 6) exit = 'kickout';
    } else {
      if (turnCooldown === 0 && climbedFrom > 0.32 && speed > 0.55 * swell.peelSpeed) {
        events.push({ type: 'snap', bonus: reward(260 + 240 * clamp(speed / swell.peelSpeed - 0.55, 0, 1)) });
        turnCooldown = 1.1;
        climbedFrom = 0;
        flow += 0.12;
      }
      z = ledge;
      heading = -0.55;
      speed *= 0.9;
      vx = speed * Math.cos(heading);
      vz = 0;
    }
  }
  z = Math.max(z, crest - 2.6 * swell.faceWidth);

  const wave = sampleWaveAt(params, x, z);
  const kmh = damp(state.speedKmh, speedKmh(swell, vx, vz), 12, dt);

  // ---- manoeuvres
  const dropDepth = heading < -0.25 ? Math.max(state.dropDepth, wave.faceU) : state.dropDepth;
  let droppedTo = dropDepth;
  if (turnCooldown === 0 && dropDepth > 0.55 && heading > 0.3 && headingRate > 0.2) {
    events.push({ type: 'bottomTurn', bonus: reward(150 + 180 * clamp(speed / swell.peelSpeed - 0.8, 0, 1)) });
    turnCooldown = 1.1;
    flow += 0.1;
    droppedTo = 0;
  }
  const bite = clamp(Math.abs(headingRate) / 1.9 + 0.35 * Math.abs(input.steer), 0, 1);
  const snapped = events.some((event) => event.type === 'snap');
  const carveIntensity = snapped
    ? 1
    : damp(state.carveIntensity, bite * clamp(speed / swell.peelSpeed, 0, 1), 7, dt);

  // ---- barrel
  let { inBarrel, barrelRun, barrelTime, bestSingleBarrel } = state;
  // Standing under the lip is not a barrel: it only counts from a crouch.
  if (inBarrel ? wave.barrelDepth > 0.12 : wave.inBarrelZone && crouch > 0.5) {
    if (!inBarrel) {
      inBarrel = true;
      barrelRun = 0;
      events.push({ type: 'barrelEnter' });
    }
    barrelRun += dt;
    barrelTime += dt;
    bestSingleBarrel = Math.max(bestSingleBarrel, barrelRun);
  }
  const leftBarrel = inBarrel && wave.barrelDepth <= 0.12 && wave.foamIntensity < 0.35;
  if (leftBarrel) {
    inBarrel = false;
    if (barrelRun >= 0.5) {
      events.push({
        type: 'barrelExit',
        seconds: barrelRun,
        bonus: reward(300 + 420 * Math.min(barrelRun, 8)),
      });
      flow += 0.2;
    }
  }

  // ---- score
  const inPocket = Math.exp(-(((wave.pocket - 20) / 42) ** 2));
  flow = clamp(flow + (inPocket > 0.45 ? 0.05 : -0.05) * dt + (inBarrel ? 0.12 * dt : 0), 0, 1);
  const multiplier = 1 + 2 * flow + (inBarrel ? 1 + wave.barrelDepth : 0);
  const pace = clamp(speed / swell.peelSpeed, 0, 1.6);
  const perSecond = (12 + 55 * inPocket * pace) * multiplier + (inBarrel ? 260 * wave.barrelDepth : 0);
  const score = state.score + perSecond * swell.scoreScale * dt + bonus;

  // ---- danger
  const exposed = state.phase === 'riding' && wave.barrelDepth > 0.45 && crouch < 0.5;
  const lipExposure = exposed
    ? state.lipExposure + wave.barrelDepth * dt
    : Math.max(state.lipExposure - 1.5 * dt, 0);
  const foamExposure =
    wave.foamIntensity > 0.5
      ? state.foamExposure + dt * (1 + 3 * (wave.foamIntensity - 0.5))
      : Math.max(state.foamExposure - 2 * dt, 0);
  const pearling =
    heading < -0.62 && wave.faceU > 0.78 && wave.faceU < 1.4 && speed > 1.42 * swell.peelSpeed && input.trim > 0.6;
  const pearlExposure = pearling ? state.pearlExposure + dt : 0;

  let wipeoutCause: WipeoutCause | null = null;
  if (foamExposure > 0.3) wipeoutCause = inBarrel ? 'closeout' : 'whitewater';
  else if (lipExposure > swell.lipGrace) wipeoutCause = 'lip';
  else if (pearlExposure > 0.22) wipeoutCause = 'pearl';
  if (exit === null && x > params.channelX + SHOULDER_EXIT) exit = 'shoulder';

  const dropping = state.phase === 'drop' && wave.faceU < 0.6 && state.phaseTime < 4 && heading < 0.15;
  const next: SurfState = {
    ...state,
    phase: dropping ? 'drop' : 'riding',
    phaseTime: state.phase === 'drop' && !dropping ? 0 : state.phaseTime + dt,
    t,
    x,
    y: wave.height,
    z,
    speed,
    heading,
    headingRate,
    lean,
    crouch,
    speedKmh: kmh,
    carveIntensity,
    lipProximity: lipProximity(wave),
    wave,
    towSweetSpot: 0,
    inBarrel,
    barrelRun,
    barrelTime,
    bestSingleBarrel,
    lipExposure,
    foamExposure,
    pearlExposure,
    turnCooldown,
    dropDepth: droppedTo,
    climbedFrom,
    flow,
    multiplier,
    score,
    rideTime,
    distance: state.distance + Math.hypot(vx, 0.45 * swell.waveSpeed - 0.75 * vz) * dt,
    topSpeedKmh: Math.max(state.topSpeedKmh, kmh),
    peakWaveM: Math.max(state.peakWaveM, wave.localFaceHeight),
    events,
  };

  if (wipeoutCause) {
    events.push({ type: 'wipeout', cause: wipeoutCause });
    return { ...next, phase: 'wipeout', phaseTime: 0, underwater: true, inBarrel: false, multiplier: 1, wipeoutCause };
  }
  if (exit) {
    // Riding out of a barrel straight past the shoulder still pays the barrel.
    if (inBarrel) events.push({ type: 'barrelExit', seconds: barrelRun, bonus: reward(300 + 420 * Math.min(barrelRun, 8)) });
    events.push({ type: 'complete', exit });
    const clean = Math.round(600 * swell.scoreScale);
    return {
      ...next,
      phase: 'complete',
      phaseTime: 0,
      inBarrel: false,
      multiplier: 1,
      score: state.score + perSecond * swell.scoreScale * dt + bonus + clean,
      exit,
    };
  }
  return next;
}

// ----------------------------------------------------------------- after the ride

const HOLD_DOWN_SECONDS = 1.7;

function stepWipeout(state: SurfState, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const t = state.t + dt;
  const params = waveParams(t, swell);
  const phaseTime = state.phaseTime + dt;
  const speed = damp(state.speed, 1.5, 1.6, dt);
  const x = state.x + speed * dt;
  // The wave rolls over the top and leaves the surfer floating behind it.
  const drift = swell.waveSpeed * 0.75 * smoothstep(0.3, 2.2, phaseTime);
  const z = Math.min(state.z + drift * dt, waveCrestZ(params, x) + 78);
  const wave = sampleWaveAt(params, x, z);
  return {
    ...state,
    t,
    phaseTime,
    x,
    y: wave.height,
    z,
    speed,
    heading: damp(state.heading, 0, 2, dt),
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
  const heading = damp(state.heading, 0.25, 1.5, dt);
  const x = state.x + speed * Math.cos(heading) * dt;
  const drift = swell.waveSpeed * 0.6 * smoothstep(0, 2.5, phaseTime);
  const z = Math.min(state.z + (drift + speed * Math.sin(heading)) * dt, waveCrestZ(params, x) + 70);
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
    peakWaveM: state.peakWaveM,
    topSpeedKmh: state.topSpeedKmh,
    distanceM: state.distance,
    barrelSec: state.barrelTime,
    bestBarrelSec: state.bestSingleBarrel,
    rideSec: state.rideTime,
    score: Math.round(state.score),
  };
}
