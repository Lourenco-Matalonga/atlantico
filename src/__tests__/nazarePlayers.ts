/**
 * People, not autopilots: every player here presses whole keys, sees the water a quarter of a
 * second late, holds a key for at least a tenth of a second and sometimes hits the wrong one.
 * They know only what is on the screen: how high they are on the face, which way the board
 * points, how close the whitewater is and what the warning says.
 */
import { IDLE_INPUT, SURF_STEP, climbOf, createSurfState, stepSurf } from '../games/nazare/surfPhysics';
import type { SurfEvent, SurfInput, SurfState, SwellPreset } from '../games/nazare/types';
import { SWELL_CONFIGS, clamp, lipThrow, waveParams } from '../games/nazare/waveMath';
import type { Dir } from './nazareBots';

/** Whole keys. `side` is + toward the wall, which is up the face. */
export interface Keys {
  side: -1 | 0 | 1;
  w: boolean;
  s: boolean;
  shift: boolean;
}

const NO_KEYS: Keys = { side: 0, w: false, s: false, shift: false };

/** What somebody watching the screen makes of it. */
export interface Glance {
  s: SurfState;
  /** Height on the face as judged by eye: 0 = lip, 1 = trough. */
  u: number;
  climb: number;
  /** Metres ahead of the whitewater, as judged by eye. */
  pocket: number;
  /** The lip is coming over up ahead: a tube is opening right here. */
  hollow: boolean;
  /** The lip is feathering over right above. */
  throwing: boolean;
  warning: SurfState['warning'];
}

export type Brain = (look: Glance) => Partial<Keys>;

export interface Hands {
  /** Seconds between seeing and pressing. */
  delay: number;
  /** Further seconds the reaction wanders by, either way. */
  jitter: number;
  /** Shortest time a key stays where it is. */
  hold: number;
  /** Wrong presses per second. */
  slips: number;
  /** How far off the judgement of height is, as a fraction of the face. */
  blur: number;
}

export type Player = (state: SurfState) => Partial<SurfInput>;

export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The prompt turns to "Release Now" at this point of the sweet spot. */
export const PROMPT = 0.7;

export const NEWCOMER: Hands = { delay: 0.25, jitter: 0.05, hold: 0.12, slips: 0.12, blur: 0.05 };
export const REGULAR: Hands = { delay: 0.25, jitter: 0.03, hold: 0.1, slips: 0.03, blur: 0.03 };
export const VETERAN: Hands = { delay: 0.18, jitter: 0.02, hold: 0.09, slips: 0, blur: 0.015 };

/** Tie a brain to a pair of human hands. */
export function human(dir: Dir, brain: Brain, hands: Hands, seed: number): Player {
  // The same rolls to the left as to the right, so the two can be compared.
  const roll = rng(seed * 7919 + 1);
  const seen: SurfState[] = [];
  const since = { side: 1, w: 1, s: 1, shift: 1 };
  let down: Keys = NO_KEYS;
  let lag = hands.delay;
  let error = 0;
  let nextRoll = 0;
  let slipping = 0;
  let slip: -1 | 0 | 1 = 0;
  return (now) => {
    seen.push(now);
    nextRoll -= SURF_STEP;
    if (nextRoll <= 0) {
      nextRoll = 0.25;
      lag = Math.max(hands.delay + (2 * roll() - 1) * hands.jitter, 0);
      error = (2 * roll() - 1) * hands.blur;
    }
    const s = seen[Math.max(seen.length - 1 - Math.round(lag / SURF_STEP), 0)]!;
    if (s.phase === 'tow') return { steer: dir, release: s.towSweetSpot > PROMPT };
    if (now.phase === 'tow') return {};
    slipping -= SURF_STEP;
    if (slipping <= 0 && roll() < hands.slips * SURF_STEP) {
      slipping = 0.2 + 0.25 * roll();
      slip = (Math.floor(roll() * 3) - 1) as -1 | 0 | 1;
    }
    const p = waveParams(s.t, SWELL_CONFIGS[s.swell], s.waveSeed);
    const want: Keys = {
      ...NO_KEYS,
      ...brain({
        s,
        u: s.wave.faceU + error,
        climb: climbOf(s.heading, dir),
        pocket: s.wave.pocket * (1 + 2 * error),
        hollow: lipThrow(p, s.x + dir * 4) > 0.6,
        throwing: lipThrow(p, s.x) > 0.15,
        warning: s.warning ?? null,
      }),
    };
    if (slipping > 0) want.side = slip;
    const next: Keys = { ...down };
    for (const key of ['side', 'w', 's', 'shift'] as const) {
      since[key] += SURF_STEP;
      if (want[key] !== down[key] && since[key] >= hands.hold) {
        (next as unknown as Record<string, unknown>)[key] = want[key];
        since[key] = 0;
      }
    }
    down = next;
    return { steer: down.side * dir, trim: Number(down.w) - Number(down.s), pump: down.shift };
  };
}

// ------------------------------------------------------------------------ brains

/** Lets go when told to and never touches anything again. */
export const handsOff: Brain = () => NO_KEYS;

/** One thing held down from the rope to the end. */
export const hold =
  (keys: Partial<Keys>): Brain =>
  () =>
    keys;

/** "Just stay in the middle of the wave": toward the wall when low, away when high and not already on the way down. */
export const midFace: Brain = ({ u, climb }) => ({ side: u > 0.62 ? 1 : u < 0.32 && climb > -0.4 ? -1 : 0 });

/** The same idea from somebody who also reads the warnings and does what they say. */
export const heedful: Brain = (look) => obey(look) ?? midFace(look);

/** Does what the warning on the screen says, or nothing if there is none. */
export function obey(look: Glance): Partial<Keys> | null {
  switch (look.warning) {
    case 'crest':
    case 'land':
      return { side: -1 };
    case 'foam':
      return { ...midFace(look), w: true };
    case 'lip':
    case 'low':
    case 'nose':
      return { side: 1 };
    case 'roof':
      return { shift: true };
    default:
      return null;
  }
}

/** Steers for a height, looking at where the board points as well as where it is. */
function steerFor({ u, climb }: Glance, target: number, urgency = 1.9, slack = 0.16): -1 | 0 | 1 {
  const off = clamp((u - target) * urgency, -0.75, 0.75) - climb;
  return Math.abs(off) < slack ? 0 : off > 0 ? 1 : -1;
}

/** Links bottom turns to top turns down the line and drives when the foam gets close. */
export function linker(): Brain {
  let up = false;
  return (look) => {
    const { s, u, climb, pocket } = look;
    if (s.phase === 'drop') {
      up = u > 0.5;
      return { side: up ? 1 : 0 };
    }
    if (look.warning === 'foam' || pocket < 9) return { side: steerFor(look, 0.45), w: true };
    const saved = obey(look);
    if (saved) return saved;
    if (u > 0.68) up = true;
    if (u < 0.3) up = false;
    if (up) return { side: climb < 0.6 ? 1 : 0 };
    return { side: climb > -0.6 ? -1 : 0 };
  };
}

/** Everything: turns off the top and the bottom, cutbacks when too far ahead, and the tube when it opens. */
export function expert(): Brain {
  let mode: 'weave' | 'cut' | 'tube' = 'weave';
  let up = false;
  let since = 0;
  let last = -1;
  let tubes = 0;
  let airs = 0;
  return (look) => {
    const { s, u, climb, pocket } = look;
    const go = (next: typeof mode): void => {
      mode = next;
      since = s.t;
    };
    if (s.phase === 'drop') {
      up = u > 0.5;
      return { side: up ? 1 : 0 };
    }
    if (look.warning === 'nose') return { side: 1 };
    if (mode === 'tube') {
      if (s.inBarrel) last = s.t;
      const out = last > since && s.t - last > 0.4;
      if (out) tubes += 1;
      if (out || s.t - since > 7) go('weave');
      const leave = s.barrelRun > 1.5 || pocket < 7 || look.warning === 'foam';
      return { side: steerFor(look, 0.42, 1.9, 0.12), shift: s.inBarrel, w: leave, s: !leave && !s.inBarrel && pocket > 12 };
    }
    if (look.warning === 'foam' || pocket < 8) return { side: steerFor(look, 0.42), w: true };
    if (mode === 'cut') {
      if (climb < -1.5 || pocket < 14 || s.t - since > 1.6) go('weave');
      return { side: -1, s: true };
    }
    if (look.hollow && tubes < 3 && pocket < 34 && u > 0.25 && u < 0.6 && s.t - since > 2) go('tube');
    if (pocket > 46 && u > 0.25 && u < 0.62 && s.t - since > 3) go('cut');
    if (u > 0.7) up = true;
    if (u < 0.3 && climb < 0.15) up = false;
    if (up) {
      // Every third climb goes all the way: over the lip or off the top of it.
      if (u < 0.26) {
        up = false;
        airs += 1;
      }
      return { side: climb < 0.75 ? 1 : 0, s: u > 0.7 && climb < 0.2 };
    }
    if (climb > 0.2 && u < 0.3 && airs % 3 === 2) return { shift: true };
    return { side: climb > -0.65 ? -1 : 0 };
  };
}

/** Shift with every turn up the wave, and off it on the way down. */
export const pumping =
  (brain: Brain): Brain =>
  (look) => {
    const keys = brain(look);
    return { ...keys, shift: keys.shift || (look.u > 0.3 && keys.side === 1 && look.climb < 0.5) };
  };

/** The same surfing with Shift never let go of, or hammered. */
export const leaningOnShift =
  (brain: Brain, perSecond = 0): Brain =>
  (look) => ({ ...brain(look), shift: perSecond === 0 || (look.s.t * perSecond) % 1 < 0.5 });

export type HelpMove = 'bottomTurn' | 'carve' | 'snap' | 'cutback' | 'roundhouse' | 'floater' | 'air' | 'barrelExit';

/**
 * Somebody who has read one line of the Help text and tries that one move, over and over:
 * down to the bottom, turn, climb, and then whatever the line says.
 */
export function attempt(move: HelpMove): Brain {
  let up = false;
  let back = 0;
  return (look) => {
    const { s, u, climb, pocket } = look;
    if (s.phase === 'drop') {
      up = u > 0.5;
      return { side: up ? 1 : 0 };
    }
    // In the air: point the nose back down before touching down.
    if (s.lipPlay === 'air') return { side: climb > 0.1 ? -1 : 0 };
    if (move === 'barrelExit') {
      // Sit mid-face in front of the foam, tuck in when it comes over, drive for the light.
      if (look.warning === 'foam' || s.barrelRun > 1) return { side: steerFor(look, 0.42), w: true, shift: s.inBarrel };
      return { side: steerFor(look, 0.42), s: !s.inBarrel && pocket > 14, shift: s.inBarrel };
    }
    if (look.warning === 'foam') return { side: steerFor(look, 0.45), w: true };
    if (back > 0) {
      // Cutting back: hold away from the wall with the weight on the tail, then come round again.
      if ((move === 'roundhouse' ? pocket < 18 : climb < -1.1) || u > 0.75 || s.t - back > 3) back = 0;
      else return { side: -1, s: true };
    }
    if (u > 0.62) up = true;
    const top = move === 'bottomTurn' ? 0.45 : move === 'carve' ? 0.34 : move === 'snap' ? 0.2 : move === 'air' || (move === 'floater' && look.throwing) ? -1 : 0.3;
    if (up && u < top) {
      up = false;
      if (move === 'cutback' || move === 'roundhouse') back = s.t;
    }
    if (!up) return { side: climb > -0.65 ? -1 : 0 };
    // Off the lip on Shift, along the top of it on W: still climbing, just as the board gets there.
    const there = u < 0.24 && climb > 0.1;
    return { side: climb < 0.85 ? 1 : 0, shift: move === 'air' && there, w: move === 'floater' && there && look.throwing };
  };
}

// -------------------------------------------------------------------------- rides

export interface Ride {
  seconds: number;
  score: number;
  completed: boolean;
  /** Why it ended: a wipeout cause, or the way out. */
  end: string;
  made: number;
  bestBarrel: number;
  barrelSec: number;
  events: SurfEvent[];
  final: SurfState;
}

export function ride(preset: SwellPreset, seed: number, player: Player, each?: (s: SurfState) => void, dt = SURF_STEP, limit = 100): Ride {
  let s = createSurfState(preset, seed);
  const events: SurfEvent[] = [];
  for (let i = 0; i < limit / dt; i += 1) {
    s = stepSurf(s, { ...IDLE_INPUT, ...player(s) }, dt);
    if (s.events.length > 0) events.push(...s.events);
    each?.(s);
    if (s.phase === 'wipeout' || s.phase === 'complete') break;
  }
  return {
    seconds: s.rideTime,
    score: Math.round(s.score),
    completed: s.phase === 'complete',
    end: s.phase === 'wipeout' ? s.wipeoutCause! : s.phase === 'complete' ? `made:${s.exit}` : 'still riding',
    made: events.filter((e) => e.type === 'barrelExit').length,
    bestBarrel: s.bestSingleBarrel,
    barrelSec: s.barrelTime,
    events,
    final: s,
  };
}

export const quantile = (values: readonly number[], q: number): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
};
export const median = (values: readonly number[]): number => quantile(values, 0.5);
export const mean = (values: readonly number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;
