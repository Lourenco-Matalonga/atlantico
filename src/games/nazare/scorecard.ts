/**
 * What a ride was worth: arcade points against the best there has been, a panel of five judges on the
 * 0.00–10.00 scale big-wave contests use, and a three-wave heat in which the best two count.
 */
import type { NazareProgress } from '../../shared/types';
import type { RideSummary, SurfMove } from './types';

/** A wave has to be ridden for this long to go in the book. */
const RIDDEN_SEC = 5;

// ----------------------------------------------------------------------- judges

/** What the panel looks at, each 0..1. */
export interface Criteria {
  /** How big a wave they put themselves on. */
  height: number;
  /** How deep and late the drop was. */
  commitment: number;
  /** Clean time in the tube: only barrels they came out of. */
  barrel: number;
  /** How many different things they did on it, and how hard those are. */
  variety: number;
}

export interface JudgedWave {
  /** 0–10, two decimals: the middle three of the five scores, averaged. */
  score: number;
  /** One score per judge, to a tenth, with the highest and the lowest thrown out. */
  panel: readonly { readonly score: number; readonly counts: boolean }[];
  criteria: Criteria;
  /** The word a commentator would use for that score. */
  call: 'Poor' | 'Fair' | 'Average' | 'Good' | 'Excellent' | 'Perfect';
}

const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);
const finite = (value: number): number => (Number.isFinite(value) ? value : 0);

/** Difficulty of each move the first time it is done; a repeat shows the judges much less. */
const DIFFICULTY: Record<Exclude<SurfMove, 'barrel'>, number> = { bottomTurn: 0.45, carve: 0.7, snap: 0.9, cutback: 0.8, floater: 0.85, roundhouse: 1.1, air: 1.2 };
const REPEAT = 0.3;

function varietyOf(moves: RideSummary['moves']): number {
  let shown = 0;
  for (const [move, worth] of Object.entries(DIFFICULTY)) {
    const times = finite(moves[move as SurfMove] ?? 0);
    if (times > 0) shown += worth * (1 + (REPEAT * (1 - REPEAT ** (times - 1))) / (1 - REPEAT));
  }
  return 1 - Math.exp(-shown / 2.4);
}

export function criteriaOf(summary: RideSummary): Criteria {
  const best = Math.max(finite(summary.bestBarrelSec), 0);
  const rest = Math.max(finite(summary.barrelSec) - best, 0);
  return {
    height: clamp01((finite(summary.peakWaveM) - 5) / 22) ** 0.85,
    commitment: clamp01(finite(summary.commitment)),
    barrel: 1 - Math.exp(-(best + 0.4 * rest) / 2.4),
    variety: varietyOf(summary.moves),
  };
}

/** Five people who agree on what matters and not quite on how much. Each row adds up to one. */
const PANEL: readonly Criteria[] = [
  { height: 0.3, commitment: 0.12, barrel: 0.33, variety: 0.25 },
  { height: 0.34, commitment: 0.14, barrel: 0.3, variety: 0.22 },
  { height: 0.27, commitment: 0.12, barrel: 0.34, variety: 0.27 },
  { height: 0.32, commitment: 0.16, barrel: 0.28, variety: 0.24 },
  { height: 0.28, commitment: 0.1, barrel: 0.36, variety: 0.26 },
];

/** Falling off is an incomplete ride: everything done before it still counts, but for less. */
const INCOMPLETE = 0.74;

function callFor(score: number): JudgedWave['call'] {
  if (score >= 10) return 'Perfect';
  if (score >= 8) return 'Excellent';
  if (score >= 6) return 'Good';
  if (score >= 4) return 'Average';
  return score >= 2 ? 'Fair' : 'Poor';
}

/** The wave as five judges on the cliff see it. */
export function judgeWave(summary: RideSummary): JudgedWave {
  const criteria = criteriaOf(summary);
  // Dropping in is not yet surfing the wave.
  const ridden = clamp01(finite(summary.rideSec) / (2 * RIDDEN_SEC));
  const finish = (summary.outcome === 'complete' && summary.exit !== 'faded' ? 1 : INCOMPLETE) * (0.35 + 0.65 * ridden) * Number(summary.rideSec > 0);
  const scores = PANEL.map((judge) => {
    const seen = judge.height * criteria.height + judge.commitment * criteria.commitment + judge.barrel * criteria.barrel + judge.variety * criteria.variety;
    return Math.round(100 * clamp01(seen * 1.05 * finish)) / 10;
  });
  const order = scores.map((_, i) => i).sort((a, b) => scores[a]! - scores[b]! || a - b);
  const counting = new Set(order.slice(1, -1));
  const score = Math.round((scores.reduce((sum, value, i) => sum + (counting.has(i) ? value : 0), 0) / counting.size) * 100) / 100;
  return { score, panel: scores.map((value, i) => ({ score: value, counts: counting.has(i) })), criteria, call: callFor(score) };
}

// ------------------------------------------------------------------------- heat

/** Waves in a heat, and how many of them count. */
export const HEAT_WAVES = 3;
export const HEAT_COUNTING = 2;

/** Judged scores in the order they were ridden. */
export type Heat = readonly number[];

export interface HeatView {
  readonly waves: readonly { readonly score: number; readonly counts: boolean; readonly top: boolean }[];
  /** Out of 20. */
  readonly total: number;
  /** Which wave of the heat comes next, 1..3; the heat is over when there is none. */
  readonly next: number | null;
  readonly over: boolean;
}

const cents = (value: number): number => Math.round(value * 100) / 100;

/** A finished heat makes room for a new one. */
export const addToHeat = (heat: Heat, score: number): Heat => [...(heat.length >= HEAT_WAVES ? [] : heat), cents(Math.min(Math.max(finite(score), 0), 10))];

export function viewHeat(heat: Heat): HeatView {
  // Of two equal waves the earlier one counts, so the board never reshuffles.
  const ranked = heat.map((_, i) => i).sort((a, b) => heat[b]! - heat[a]! || a - b);
  const counting = new Set(ranked.slice(0, HEAT_COUNTING));
  const over = heat.length >= HEAT_WAVES;
  return {
    waves: heat.map((score, i) => ({ score, counts: counting.has(i), top: i === ranked[0] })),
    total: cents(heat.reduce((sum, score, i) => sum + (counting.has(i) ? score : 0), 0)),
    next: over ? null : heat.length + 1,
    over,
  };
}

// ------------------------------------------------------------------------ record

export interface Scorecard {
  summary: RideSummary;
  judged: JudgedWave;
  bestScore: boolean;
  bestWave: boolean;
  bestBarrel: boolean;
}

const tenths = (value: number): number => Math.round(value * 10) / 10;

/** The first of anything is not a record: there was nothing to beat. */
const beats = (value: number, best: number): boolean => best > 0 && value > best;

/**
 * Whatever was done on the wave counts, however it ended: a barrel is only ever banked by riding out of it,
 * and a wave has to be ridden, not just dropped into.
 */
export function scoreRide(summary: RideSummary, best: NazareProgress): { card: Scorecard; progress: NazareProgress } {
  const ridden = summary.outcome === 'complete' || summary.rideSec >= RIDDEN_SEC;
  const wave = ridden ? tenths(summary.peakWaveM) : 0;
  const score = ridden ? summary.score : 0;
  const barrel = tenths(summary.bestBarrelSec);
  return {
    card: {
      summary: { ...summary, bestBarrelSec: barrel },
      judged: judgeWave(summary),
      bestScore: beats(score, best.bestScore),
      bestWave: beats(wave, best.biggestWaveM),
      bestBarrel: beats(barrel, best.longestBarrelSec),
    },
    progress: {
      biggestWaveM: Math.max(best.biggestWaveM, wave),
      bestScore: Math.max(best.bestScore, score),
      longestBarrelSec: Math.max(best.longestBarrelSec, barrel),
      wavesRidden: best.wavesRidden + 1,
    },
  };
}
