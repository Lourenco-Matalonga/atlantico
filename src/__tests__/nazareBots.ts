/** Scripted surfers shared by the Giants Nazaré suites. */
import { IDLE_INPUT, SURF_STEP, climbOf, createSurfState, stepSurf } from '../games/nazare/surfPhysics';
import type { SurfEvent, SurfInput, SurfState, SwellPreset, WaveSide } from '../games/nazare/types';
import { SWELL_CONFIGS, clamp, sampleWaveAt, waveCrestZ, waveLineX, waveParams } from '../games/nazare/waveMath';

export type Dir = -1 | 1;
export const SIDES: readonly (readonly [Dir, WaveSide])[] = [
  [-1, 'left'],
  [1, 'right'],
];

export type Bot = (state: SurfState) => Partial<SurfInput>;

export interface Run {
  state: SurfState;
  events: SurfEvent[];
  trace: SurfState[];
}

export function run(from: SurfState, bot: Bot, seconds: number, stop?: (state: SurfState) => boolean): Run {
  let state = from;
  const events: SurfEvent[] = [];
  const trace: SurfState[] = [state];
  for (let i = 0; i < seconds / SURF_STEP; i += 1) {
    state = stepSurf(state, { ...IDLE_INPUT, ...bot(state) }, SURF_STEP);
    events.push(...state.events);
    trace.push(state);
    if (stop?.(state)) break;
  }
  return { state, events, trace };
}

export const ended = (s: SurfState): boolean => s.phase === 'wipeout' || s.phase === 'complete';
export const green = (s: SurfState): boolean => s.towSweetSpot > 0.95;

/** Pick a wall on the rope, let go in the sweet spot, then surf with `ride`. */
export const take =
  (dir: Dir, ride: Bot = () => ({})): Bot =>
  (s) =>
    s.phase === 'tow' ? { steer: dir, release: green(s) } : ride(s);

/**
 * A skilled surfer who actively carves with rail steering (A/D) to hold a target face height
 * `targetU`, trims forward (W) to drive out of barrels or stall (S) to slot into them.
 */
export function trimTo(dir: Dir, targetU = 0.36, opts: { trim?: number; pump?: boolean } = {}): Bot {
  return (s) => {
    const bend = Math.atan2(waveCrestZ(s.x + dir) - waveCrestZ(s.x - dir), 2);
    const climb = climbOf(s.heading, dir);
    // Drop deep first, then carve smoothly onto the line.
    if (s.phase === 'drop' && s.wave.faceU < 0.45) {
      return { steer: dir * 0.35 };
    }
    const wantedClimb = clamp(bend + (s.wave.faceU - targetU) * 1.9, -0.75, 0.75);
    const err = wantedClimb - climb;
    const steer = clamp(dir * (err * 2.4 - s.headingRate * dir * 0.25), -1, 1);
    return { steer, trim: opts.trim ?? 0, pump: opts.pump ?? false };
  };
}

/**
 * A skilled big-wave barrel charger: drops in, bottom-turns into the high pocket,
 * stalls into a hollow tube, grabs the rail inside, then leans forward to project cleanly out.
 */
export function charger(dir: Dir, wantBarrelSec = 1.6): Bot {
  let banked = false;
  return (s) => {
    if (s.bestSingleBarrel >= wantBarrelSec) banked = true;
    // The section behind is coming faster than they are: no more playing about.
    const chased = s.warning === 'foam' || s.warning === 'foamLow';
    const bend = Math.atan2(waveCrestZ(s.x + dir) - waveCrestZ(s.x - dir), 2);
    const climb = climbOf(s.heading, dir);
    if (s.phase === 'drop') {
      // Drop smoothly down the upper half, then bottom-turn back up into the pocket.
      if (s.wave.faceU < 0.48) return { steer: dir * 0.25 };
      return { steer: dir, trim: -0.45 };
    }
    const targetU = s.inBarrel || s.wave.barrelDepth > 0.15 ? 0.35 : 0.36;
    const wantedClimb = clamp(bend + (s.wave.faceU - targetU) * 2.1, -0.7, 0.75);
    const steer = clamp(dir * ((wantedClimb - climb) * 2.6 - s.headingRate * dir * 0.22), -1, 1);
    // Manage speed in the pocket: stall into the tube, hold grab-rail, then drive out into daylight.
    let trim = 0;
    let pump = false;
    if (s.inBarrel) {
      pump = true; // Grab rail for low tuck + reduced drag
      if (chased || s.barrelRun > wantBarrelSec || s.wave.pocket < 4.5 || s.foamExposure > 0.05) {
        trim = 1; // Project cleanly out the exit
      } else if (s.wave.barrelDepth < 0.88 && s.wave.pocket > 5.5) {
        trim = -1; // Stall deeper into the hollow bore
      } else {
        trim = 0.1;
      }
    } else if (!banked && !chased && s.rideTime > 1.2 && s.wave.pocket > 7 && s.wave.pocket < 75) {
      trim = -1; // Stall back into the hollow barrel pocket
    } else if (chased || s.wave.pocket < 10) {
      trim = 1; // Drive clear of the whitewater
    } else {
      trim = 0.45; // Cruise cleanly down the wall to the shoulder
    }
    return { steer, trim, pump };
  };
}

export function dropped(preset: SwellPreset, dir: Dir): SurfState {
  return run(createSurfState(preset), take(dir), 15, (s) => s.phase === 'drop').state;
}

/** A surfer in trim on the open face `q` metres ahead of the break, `u` of the way down it. */
export function onTheFace(preset: SwellPreset, dir: Dir, q: number, u: number, extra: Partial<SurfState> = {}): SurfState {
  const swell = SWELL_CONFIGS[preset];
  const t = 14;
  const p = waveParams(t, swell, 0);
  const x = waveLineX(p, dir, q);
  const z = waveCrestZ(x) - u * swell.faceWidth;
  const wave = sampleWaveAt(p, x, z);
  return {
    ...createSurfState(preset),
    t,
    rideTime: 7,
    x,
    z,
    y: wave.height,
    wave,
    phase: 'riding',
    inBarrel: false,
    barrelRun: 0,
    pendingBarrelScore: 0,
    direction: dir,
    rideSide: wave.side,
    heading: (dir * Math.PI) / 2,
    headingRate: 0,
    speed: swell.peelSpeed,
    crouch: 0.3,
    turnLoad: 0,
    rhythm: 0,
    turnCooldown: 0,
    dropDepth: 0,
    climbedFrom: u,
    // A turn has to cover some face to count: where this one came down from, and where it climbed from.
    rangeTop: extra.dropDepth ? 0.2 : u,
    rangeBase: Math.max(extra.climbedFrom ?? u, u),
    topClimb: 0,
    topReach: 1,
    cutbackSwing: 0,
    cutbackPocket: Infinity,
    foamExposure: 0,
    lipExposure: 0,
    pearlExposure: 0,
    ...extra,
  };
}
