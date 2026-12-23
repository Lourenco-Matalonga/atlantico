/**
 * Big-wave surfing as a deterministic, skill-based state machine: same input, same ride.
 *
 * Pure rail-carving & energy physics — ZERO hidden autopilot, ZERO horizontal pocket
 * rubber-band, ZERO barrel speed override:
 *  - A/D (steer): directly drives rail roll torque -> smooth fin/rail carve rate
 *    proportional to sin(roll) * speed. Left ALWAYS carves Left on screen; Right ALWAYS
 *    carves Right on screen, everywhere on the face and inside the barrel.
 *  - W (trim > 0): weight forward — flattens rocker, drives down the face for raw speed
 *    and projects out of barrels; over-committing nose-down on the steepest critical ledge
 *    risks a pearl / nosedive.
 *  - S (trim < 0): weight back — digs tail, tightens carve radius for explosive bottom turns,
 *    snaps and roundhouse cutbacks, and stalls speed to drop back into the barrel pocket.
 *  - Shift (pump): on the open face, manual rhythmic leg pump (compress/extend in sync with
 *    real carving — no auto-weave); at the lip, pops an air; under the pitching lip, grabs
 *    the rail into a low-drag barrel tuck.
 *
 * Barrels ONLY bank credit, score bonus, and records when cleanly exited into daylight.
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
  lipLanding,
  lipThrow,
  mix,
  peakX,
  sampleWaveAt,
  smoothstep,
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
const KICKOUT_MIN_RIDE = 5;
const KICKOUT_POCKET = 60;
/** Past the channel marker by this much the canyon is behind you. */
const SHOULDER_EXIT = 70;
const TURN_COOLDOWN = 0.95;

/** Forward push of one unit of rhythmic leg work against the steep wall, m/s². */
const PUMP_POWER = 2.0;
/** Speed a fully loaded bottom-turn rail hands back on its way up the face, m/s. */
const SLINGSHOT = 5.4;
/** Seconds the board takes to whip round on an off-the-lip snap. */
const LIP_TURN = 0.26;
/** Longest anyone stays skimming on top of a throwing section. */
const FLOAT_SECONDS = 1.5;
/** Seconds of whitewater forgiven right after stomping a lip landing. */
const LANDING_GRACE = 0.55;
/** Minimum clean barrel duration required to bank a made barrel. */
const MIN_MADE_BARREL = 0.45;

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
    pendingBarrelScore: 0,
    barrelTime: 0,
    bestSingleBarrel: 0,
    foamExposure: 0,
    lipExposure: 0,
    pearlExposure: 0,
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
  const direction = pickDirection(input.steer, towAim);
  return {
    ...next,
    phase: 'drop',
    phaseTime: 0,
    direction,
    speed: 0.68 * swell.peelSpeed + 2.4 * quality,
    heading: 0.3 * direction,
    releaseQuality: quality,
    flow: 0.25 * quality,
    score: Math.round(350 * quality * swell.scoreScale),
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

/** Which wall the surfer is committed to. Choice stays open at the peak until it throws. */
function chooseDirection(state: SurfState, input: SurfInput, params: WaveParams): RideDirection {
  if (state.phase !== 'drop') return state.direction === 0 ? (state.rideSide === 'left' ? -1 : 1) : state.direction;
  const off = state.x - peakX(params);
  const room = wavePocket(params, peakX(params)) - SWITCH_MIN_POCKET;
  if (Math.abs(input.steer) > 0.2) {
    const wish = input.steer > 0 ? 1 : -1;
    if (wish * off > -(11 + 0.6 * room) && (room > 0 || state.direction === 0)) return wish;
  }
  if (state.direction !== 0) return state.direction;
  return room > 0 && state.phaseTime < 0.7 ? 0 : off < -3 ? -1 : 1;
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
}

/**
 * Manual rhythmic pumping & grab-rail barrel tuck.
 *  - Open face + Shift: compress on downward carves, extend powerfully through upward carves
 *    to convert real rail G-load into forward drive. Holding Shift in a straight line or on
 *    the flats pays nothing.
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
  const working = riding && input.pump && !inTube;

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
  const base = smoothstep(0.38, 0.68, u) * (1 - smoothstep(1.4, 1.9, u));
  if (bite > 0.28 && climb < 0.35) {
    turnLoad += (1 - turnLoad) * 3.1 * clamp(bite / 2.1, 0, 1) * mix(0.18, 1, base) * dt;
  }
  const unwind = turnLoad * (1 - Math.exp(-2.7 * smoothstep(0.02, 0.36, climb) * dt));
  turnLoad = clamp(turnLoad - unwind, 0, 1);

  // Visual pump animation phase only moves while actively working a real pump on the wall.
  const pumpPhase = working && Math.abs(climbRate) + Math.abs(load) > 0.35 ? state.pumpPhase + (2.6 + 2.2 * link) * dt : 0;
  return {
    crouch,
    turnLoad,
    pumpPhase,
    pumpDrive: damp(state.pumpDrive, link, 7, dt),
    rhythm,
    push: PUMP_POWER * work,
    sling: SLINGSHOT * unwind,
  };
}

function stepRide(state: SurfState, input: SurfInput, dt: number): SurfState {
  const swell = SWELL_CONFIGS[state.swell];
  const events: SurfEvent[] = [];
  const before = state.wave;
  const params0 = waveParams(state.t, swell, state.waveSeed);
  const direction = chooseDirection(state, input, params0);
  const dir: -1 | 1 = direction === 0 ? (state.x < peakX(params0) ? -1 : 1) : direction;
  const forward = Math.max(input.trim, 0);
  const stall = Math.max(-input.trim, 0);

  // ---- direct rail-roll carving (non-inverting screen-space controls)
  const targetLean = input.steer;
  const lean = damp(state.lean, targetLean, 9.5, dt);
  const rollAngle = lean * MAX_RAIL_RAD;
  const speedRatio = clamp(state.speed / swell.peelSpeed, 0.35, 1.5);
  const steep = Math.max(before.slope, 0);
  const onFaceWater = 1 - smoothstep(0.95, 1.6, before.faceU);
  const waterGrip = mix(0.58, 1, onFaceWater);

  // Tail-back weight (S) digs the tail and pivots much tighter; weight forward (W) draws longer lines.
  const pivot = (1 + 0.78 * stall + 0.32 * state.turnLoad) * (1 - 0.24 * forward);
  const railTurn = Math.sin(rollAngle) * 2.55 * speedRatio * pivot * waterGrip;

  // Real gravity pull toward the fall line (heading = 0) when board is flat or nose-weighted (W).
  const flatness = 1 - 0.72 * Math.abs(lean);
  const fallTorque =
    -Math.sin(state.heading) *
    clamp(steep, 0, 1.5) *
    (0.26 + 0.78 * forward) *
    (1 - 0.78 * stall) *
    flatness *
    onFaceWater;

  // Tail-back weight (S) while moving down the line lifts the nose slightly away from the flats.
  const climb0 = climbOf(state.heading, dir);
  const tailLift = state.phase === 'riding' ? dir * 0.22 * stall * onFaceWater * (1 - smoothstep(0.35, 0.9, climb0)) : 0;

  let lipTurn = Math.max(state.lipTurn - dt, 0);
  let heading: number;
  if (lipTurn > 0) {
    // Whip off the lip back down the face.
    heading = damp(state.heading, dir * (ALONG - 0.75), 11, dt);
  } else {
    heading = state.heading + (railTurn + fallTorque + tailLift) * dt;
  }

  // Clamp heading symmetrically around the committed wall (allows full roundhouse cutbacks).
  if (direction !== 0) {
    const rawClimb = climbOf(heading, direction);
    const clampedClimb = clamp(rawClimb, -2.28, 1.18);
    heading = direction * (ALONG + clampedClimb);
  } else {
    heading = clamp(heading, -ALONG - 0.8, ALONG + 0.8);
  }

  const headingRate = (heading - state.heading) / dt;
  const climbRate = headingRate * dir;
  const climb = climbOf(heading, dir);
  const legs = workLegs(state, input, dir, climb, lipTurn > 0 ? 0 : climbRate, dt);
  const { crouch } = legs;

  // ---- pure energy physics: gravity, local wave face uplift, hydrodynamic drag (ZERO autopilot)
  const slopeAlong = before.gradX * Math.sin(heading) - before.gradZ * Math.cos(heading);
  const gravity = (-GRAVITY * slopeAlong) / (1 + steep * steep);
  const onWall = smoothstep(-0.06, 0.1, before.faceU) * (1 - smoothstep(0.86, 1.26, before.faceU));
  const faceAlignment = 0.52 + 0.48 * clamp(Math.cos(climb), 0, 1);
  const steepFactor = steep / (steep + 0.36);
  const grabTuck = (state.inBarrel || before.barrelDepth > 0.16) && input.pump ? 1 : 0;
  const power =
    swell.push *
    swell.peelSpeed *
    swell.peelSpeed *
    steepFactor *
    onWall *
    faceAlignment *
    (1 + 0.24 * forward - 0.34 * stall);
  const railDrag = 0.14 * lean * lean;
  const dragCoeff = DRAG * (1 - 0.14 * crouch * (1 - 0.6 * stall) - 0.16 * grabTuck * (1 - stall) - 0.16 * forward + 1.05 * stall + railDrag);
  const acceleration = gravity + power + legs.push - dragCoeff * state.speed * state.speed;
  let speed = clamp(state.speed + acceleration * dt + legs.sling, 2.2, Math.min(1.65 * swell.peelSpeed, TOP_SPEED));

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

  // ---- lip boundary: snap off it, float over it, pop an air, or kick out on the shoulder
  const rideTime = state.rideTime + dt;
  let { lipPlay, airSpeed } = state;
  let peakAir = 0;
  const pastChannel = dir > 0 ? x > params.channelRightX : x < params.channelLeftX;
  const ledge = crest - 0.04 * swell.faceWidth;
  if (z > ledge && climb > 0 && state.phase === 'riding') {
    const soft = pastChannel || wavePocket(params, x) > KICKOUT_POCKET;
    if (soft && rideTime > KICKOUT_MIN_RIDE) {
      if (z > crest + 5.5) exit = 'kickout';
    } else {
      const fast = speed / swell.peelSpeed;
      const turningBack = input.steer * dir < -0.35;
      const committed = lipTurn === 0 && !state.inBarrel && before.barrelDepth < 0.12 && climbedFrom > 0.26;
      if (committed && input.pump && fast > 0.72 && climb > 0.22) {
        // Shift at the top of a fast climb: launch clear off the lip ramp.
        lipPlay = 'air';
        airSpeed = 2.6 + clamp(0.32 * speed * Math.sin(climb) * steep, 0, 2.8);
        peakAir = 0;
        climbedFrom = 0;
      } else if (committed && (forward > 0.3 || (input.steer * dir > 0.25 && !turningBack)) && fast > 0.65 && lipThrow(params, x) > 0.08) {
        // Weight forward (W) or driving across a throwing lip: float along the top of it.
        lipPlay = 'floater';
        climbedFrom = 0;
      } else if (lipTurn === 0) {
        if (turnCooldown === 0 && climbedFrom > 0.28 && fast > 0.5) {
          events.push({ type: 'snap', bonus: reward(260 + 240 * clamp(fast - 0.5, 0, 1)) });
          turnCooldown = TURN_COOLDOWN;
          climbedFrom = 0;
          flow += 0.12;
        }
        lipTurn = LIP_TURN;
        speed *= 0.92;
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
  } else if (wave.faceU < 0.4 || topClimb > 0) {
    topClimb = Math.max(topClimb, climb);
    topReach = Math.min(topReach, wave.faceU);
    if (topClimb > 0.18 && climb < topClimb - 0.78 && climb < -0.25 && carveG * dir < -2.2) {
      if (turnCooldown === 0 && speed > 0.55 * swell.peelSpeed) {
        const kind = topReach < 0.15 ? 'snap' : 'carve';
        events.push({
          type: kind,
          bonus: reward(240 + 220 * clamp(speed / swell.peelSpeed - 0.55, 0, 1) + 120 * clamp(-climbRate / 3, 0, 1)),
        });
        turnCooldown = TURN_COOLDOWN;
        climbedFrom = 0;
        flow += 0.12;
      }
      topClimb = 0;
      topReach = 1;
    }
  }

  let dropDepth = climb < -0.2 ? Math.max(state.dropDepth, wave.faceU) : state.dropDepth;
  if (turnCooldown === 0 && dropDepth > mix(0.48, 0.66, state.rhythm) && climb > 0.18 && climbRate > 0.25) {
    events.push({ type: 'bottomTurn', bonus: reward(160 + 180 * clamp(speed / swell.peelSpeed - 0.75, 0, 1)) });
    turnCooldown = TURN_COOLDOWN;
    flow += 0.1;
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
        events.push({ type: 'roundhouse', bonus: reward(540 + 220 * clamp(cutbackSwing - 1.15, 0, 1)) });
        speed = Math.max(speed, breakingSpeed(state.t, swell, before.side, state.waveSeed)) + 1.8;
        turnLoad = Math.max(turnLoad, 0.72);
        flow += 0.22;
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
  const carveIntensity = snapped ? 1 : damp(state.carveIntensity, bite * clamp(speed / swell.peelSpeed, 0, 1), 7, dt);

  // ---- dangers & honest wipeouts (4 real causes)
  const foamExposure =
    wave.foamIntensity > 0.52
      ? state.foamExposure + dt * (1 + 2.2 * (wave.foamIntensity - 0.52))
      : Math.max(state.foamExposure - 2.2 * dt, 0);

  // (1) Falling lip impact guillotine or standing tall inside a heavy slab tube.
  const thrown = lipThrow(params, x);
  const hollowHere = waveHollow(params, x);
  const landingU = lipLanding(params);
  const inImpactZone =
    riding &&
    thrown > 0.74 &&
    wave.pocket > -5 &&
    wave.pocket < 0.62 * hollowHere &&
    Math.abs(wave.faceU - landingU) < 0.08;
  const heavyRoofHit = riding && state.inBarrel && wave.barrelDepth > 0.78 && crouch < 0.62 && params.slab > 0.15;
  const lipExposure =
    inImpactZone || heavyRoofHit
      ? state.lipExposure + dt * (inImpactZone ? 1.5 : 0.95)
      : Math.max(state.lipExposure - 2.6 * dt, 0);

  // (2) Pearling / nosediving: greedily holding W straight down the steepest critical upper wall.
  const criticalPearl =
    forward > 0.65 &&
    wave.faceU > 0.02 &&
    wave.faceU < 0.38 &&
    steep > 0.85 &&
    climb < -0.78 &&
    speed > 0.72 * swell.peelSpeed;
  const pearlExposure = criticalPearl
    ? state.pearlExposure + dt * (1 + 0.65 * (steep - 0.85))
    : Math.max(state.pearlExposure - 3.0 * dt, 0);

  let wipeoutCause: WipeoutCause | null = null;
  if (foamExposure > 0.42) wipeoutCause = state.inBarrel ? 'closeout' : 'whitewater';
  else if (lipExposure > 0.34) wipeoutCause = 'lip';
  else if (pearlExposure > 0.36) wipeoutCause = 'pearl';

  // ---- shoulder exit (either past the canyon channel or stalled out on the flat shoulder)
  const beyond = dir > 0 ? x - params.channelRightX : params.channelLeftX - x;
  const stalledOut = riding && wave.faceU > 1.75 && wave.pocket > 55 && speed < 5.5;
  if (exit === null && (beyond > SHOULDER_EXIT || stalledOut)) exit = 'shoulder';

  // ---- barrel tracking: ONLY bank barrel time/records/bonus upon clean exit OUT THE FRONT into daylight!
  let { inBarrel, barrelRun, pendingBarrelScore, barrelTime, bestSingleBarrel } = state;
  const barrelBonus = (seconds: number): number => reward(320 + 440 * Math.min(seconds, 9));
  const grabNow = inBarrel && input.pump;
  const exitedCleanly =
    inBarrel &&
    !wipeoutCause &&
    wave.barrelDepth <= 0.12 &&
    wave.pocket > 0.25 * hollowHere &&
    wave.foamIntensity < 0.22 &&
    foamExposure < 0.04;
  if (riding && !wipeoutCause && ((inBarrel && !exitedCleanly) || wave.inBarrelZone)) {
    if (!inBarrel) {
      inBarrel = true;
      barrelRun = 0;
      pendingBarrelScore = 0;
      events.push({ type: 'barrelEnter' });
    }
    if (wave.barrelDepth > 0.12) {
      barrelRun += dt;
      pendingBarrelScore += (220 + (input.pump ? 140 : 0)) * wave.barrelDepth * swell.scoreScale * dt;
    }
  } else if (exitedCleanly) {
    // Clean exit out the front into daylight -> BANK IT!
    inBarrel = false;
    if (barrelRun >= MIN_MADE_BARREL) {
      barrelTime += barrelRun;
      bestSingleBarrel = Math.max(bestSingleBarrel, barrelRun);
      const banked = barrelBonus(barrelRun) + Math.round(pendingBarrelScore);
      bonus += Math.round(pendingBarrelScore);
      events.push({ type: 'barrelExit', seconds: barrelRun, bonus: banked });
      flow += 0.22;
    }
    barrelRun = 0;
    pendingBarrelScore = 0;
  }

  // ---- score (live open-face & flow score; barrel points wait for clean exit)
  const inPocket = Math.exp(-(((wave.pocket - 20) / 42) ** 2));
  flow = clamp(flow + (inPocket > 0.45 ? 0.05 : -0.05) * dt + (inBarrel ? 0.1 : 0.09 * legs.rhythm) * dt, 0, 1);
  const multiplier = 1 + 2 * flow + (inBarrel ? 1 + wave.barrelDepth : 0) + (grabNow ? 1 : 0);
  const pace = clamp(speed / swell.peelSpeed, 0, 1.6);
  const perSecond = (10 + (55 * inPocket + 50 * legs.rhythm) * pace) * multiplier;
  let score = state.score + perSecond * swell.scoreScale * dt;

  const dropping = state.phase === 'drop' && wave.faceU < 0.56 && state.phaseTime < 3.2 && climb < -0.15;
  const ended = wipeoutCause !== null || exit !== null;

  if (wipeoutCause) {
    // Closeout or any wipeout inside a barrel FORFEITS the current unbanked barrel run.
    barrelRun = 0;
    pendingBarrelScore = 0;
    events.push({ type: 'wipeout', cause: wipeoutCause });
  } else if (exit) {
    // Riding cleanly out of a barrel straight into the channel/kickout still banks the barrel.
    if (inBarrel && barrelRun >= MIN_MADE_BARREL) {
      barrelTime += barrelRun;
      bestSingleBarrel = Math.max(bestSingleBarrel, barrelRun);
      const banked = barrelBonus(barrelRun) + Math.round(pendingBarrelScore);
      bonus += Math.round(pendingBarrelScore);
      events.push({ type: 'barrelExit', seconds: barrelRun, bonus: banked });
    }
    barrelRun = 0;
    pendingBarrelScore = 0;
    events.push({ type: 'complete', exit });
    bonus += Math.round(550 * swell.scoreScale);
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
    pendingBarrelScore,
    barrelTime,
    bestSingleBarrel,
    foamExposure,
    lipExposure,
    pearlExposure,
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
  const running = breakingSpeed(t, swell, dir < 0 ? 'left' : 'right', state.waveSeed);
  const floating = state.lipPlay === 'floater';
  let speed = Math.max(state.speed - (floating ? 1.5 : 0.45) * dt, Math.min(state.speed, 1.02 * running));
  let heading = floating
    ? damp(state.heading, dir * (ALONG - 0.04), 7, dt)
    : damp(state.heading + input.steer * 1.9 * dt, dir * (ALONG - 0.42), 0.45, dt);
  heading = dir * (ALONG + clamp(climbOf(heading, dir), -1.4, 1.05));
  const x = state.x + speed * Math.sin(heading) * dt;
  const crest = waveCrestZ(x);
  let { lipPlay, airSpeed, airTime, floatTime, peakAir, turnLoad, crouch, foamExposure, flow } = state;
  let z: number;
  let air = 0;
  let wave: WaveSample;
  let wipeoutCause: WipeoutCause | null = null;
  const events: SurfEvent[] = [];
  let score = state.score;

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
        const bonus = Math.round(points * swell.scoreScale);
        events.push({ type: floatTime > 0 ? 'floater' : 'air', seconds, bonus });
        score += bonus;
        flow = clamp(flow + 0.18, 0, 1);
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

/** The scorecard, once the ride is over. Only cleanly exited barrels count. */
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
