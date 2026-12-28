/**
 * People, not autopilots: every player here presses whole keys, sees the water a quarter of a
 * second late, holds a key for at least a tenth of a second and sometimes hits the wrong one.
 * They know only what is on the screen: how high they are on the face, which way the board
 * points, how close the whitewater is and what the warning says.
 */
import { cueFor } from '../games/nazare/coaching';
import { IDLE_INPUT, SURF_STEP, climbOf, createSurfState, stepSurf } from '../games/nazare/surfPhysics';
import type { BoardId } from '../games/nazare/quiver';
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
  /** There is an edge up there to leave from: white along the top, but not yet a sheet of falling water. */
  feathering: boolean;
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
        feathering: lipThrow(p, s.x - dir * 5) > 0.04 && lipThrow(p, s.x) < 0.85,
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

/** The same intentions from a thumb on glass: it slides instead of clicking, never quite reaches the corners, and does not point exactly where it is meant to. */
export function thumbed(player: Player, seed: number): Player {
  const roll = rng(seed * 104729 + 3);
  let x = 0;
  let y = 0;
  let off = 0;
  let push = 1;
  let next = 0;
  return (s) => {
    const { steer = 0, trim = 0, ...rest } = player(s);
    next -= SURF_STEP;
    if (next <= 0) {
      next = 0.35;
      off = (2 * roll() - 1) * 0.3;
      push = 0.8 + 0.2 * roll();
    }
    const reach = Math.hypot(steer, trim) > 0.1 ? push : 0;
    const angle = Math.atan2(trim, steer) + off;
    const ease = 1 - Math.exp(-SURF_STEP / 0.06);
    x += (reach * Math.cos(angle) - x) * ease;
    y += (reach * Math.sin(angle) - y) * ease;
    return { ...rest, steer: x, trim: y };
  };
}

export type Letting = 'early' | 'prompt' | 'late' | 'never';
export const LETTING: readonly Letting[] = ['early', 'prompt', 'late', 'never'];

/** The same ride with another idea of when to let go of the rope. */
export const letting =
  (when: Letting, player: Player): Player =>
  (s) => {
    const input = player(s);
    if (s.phase !== 'tow' || when === 'prompt') return input;
    return { ...input, release: when === 'early' ? s.t > 1.2 : when === 'late' && s.t > 2 && s.wave.pocket < 33 && s.towSweetSpot < 0.65 };
  };

/** No eyes at all: one set of keys for part of every `period`, another for the rest, give or take `jitter` seconds. */
export function metronome(dir: Dir, a: Partial<Keys>, b: Partial<Keys>, period: number, duty: number, jitter: number, seed: number): Player {
  const roll = rng(seed * 31 + dir + 5);
  let at = 0;
  let length = period;
  let on = period * duty;
  let last = 0;
  return (s) => {
    if (s.phase === 'tow') return { steer: dir, release: s.towSweetSpot > PROMPT };
    at += last === 0 ? 0 : s.t - last;
    last = s.t;
    if (at >= length) {
      at = 0;
      length = Math.max(period + (2 * roll() - 1) * jitter, 0.05);
      on = Math.max(period * duty + (2 * roll() - 1) * jitter, 0);
    }
    const keys = { ...NO_KEYS, ...(at < on ? a : b) };
    return { steer: keys.side * dir, trim: Number(keys.w) - Number(keys.s), pump: keys.shift };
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

/** The same idea from somebody who also reads the prompts: what they say comes first, and what they leave open stays as it was. */
export const heedful: Brain = (look) => {
  const told = obey(look);
  return told === null ? midFace(look) : told.side === 0 ? { ...told, side: midFace(look).side ?? 0 } : told;
};

/** Does exactly what the prompt on the screen says, no more: null if there is none. */
export function obey({ warning }: Glance): Partial<Keys> | null {
  if (warning === null) return null;
  const { turn, lean, tuck } = cueFor(warning, 'right', false);
  return { side: turn === null ? 0 : turn === 'right' ? 1 : -1, w: lean > 0, s: lean < 0, shift: tuck };
}

/** Knows nothing about surfing and has no ideas of their own: does what the prompts say, and otherwise nothing at all. */
export const obeyOnly: Brain = (look) => obey(look) ?? NO_KEYS;

/** The foam is on its way, one way or another. */
const chased = ({ warning }: Glance): boolean => warning === 'foam' || warning === 'foamLow';

/** The same surfing with a hand on the rail whenever the lip is overhead. */
export const tucking =
  (brain: Brain): Brain =>
  (look) => ({ ...brain(look), shift: look.s.inBarrel });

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
    if (chased(look) || pocket < 9) return { side: steerFor(look, 0.45), w: true };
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
    // In front of the falling lip there is nothing to be clever about.
    if (look.warning === 'lip') return { side: climb < 0.75 ? 1 : 0, w: pocket < 8 };
    if (mode === 'tube') {
      if (s.inBarrel) last = s.t;
      const out = last > since && s.t - last > 0.4;
      if (out) tubes += 1;
      if (out || s.t - since > 7) go('weave');
      const leave = s.barrelRun > 1.5 || pocket < 7 || chased(look);
      return { side: steerFor(look, 0.42, 1.9, 0.12), shift: s.inBarrel, w: leave, s: !leave && !s.inBarrel && pocket > 12 };
    }
    if (chased(look) || pocket < 8) return { side: steerFor(look, 0.42), w: true };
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
      if (chased(look) || s.barrelRun > 1) return { side: steerFor(look, 0.42), w: true, shift: s.inBarrel };
      return { side: steerFor(look, 0.42), s: !s.inBarrel && pocket > 14, shift: s.inBarrel };
    }
    if (chased(look)) return { side: steerFor(look, 0.45), w: true };
    // An air wants the ramp out in front of the tube, a cutback wants room to come back into: race for it first.
    const wide = move === 'air' || move === 'cutback' || move === 'roundhouse';
    if (wide && back === 0 && !up && (look.throwing || pocket < 22)) return { side: steerFor(look, 0.5), w: true, shift: s.inBarrel };
    if (back > 0) {
      // Cutting back: hold away from the wall with the weight on the tail, then come round again.
      if ((move === 'roundhouse' ? pocket < 18 : climb < -1.1) || u > 0.75 || s.t - back > 3) back = 0;
      else return { side: -1, s: true };
    }
    if (u > 0.62) up = true;
    const top = move === 'bottomTurn' ? 0.45 : move === 'carve' ? 0.34 : move === 'snap' ? 0.2 : (move === 'air' && look.feathering) || (move === 'floater' && look.throwing) ? -1 : 0.3;
    if (up && u < top) {
      up = false;
      if ((move === 'cutback' || move === 'roundhouse') && pocket > 22) back = s.t;
    }
    if (!up) return { side: climb > -0.65 ? -1 : 0, w: wide && pocket < 26 };
    // Off the lip on Shift, along the top of it on W: still climbing, just as the board gets there.
    const there = u < 0.24 && climb > 0.1;
    return { side: climb < 0.85 ? 1 : 0, shift: move === 'air' && there && look.feathering, w: move === 'floater' && there && look.throwing };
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

export function ride(preset: SwellPreset, seed: number, player: Player, each?: (s: SurfState) => void, dt = SURF_STEP, limit = 100, board: BoardId = 'gun'): Ride {
  let s = createSurfState(preset, seed, board);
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
    completed: s.phase === 'complete' && s.exit !== 'faded',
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
