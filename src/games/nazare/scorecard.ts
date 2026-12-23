/** What a ride was worth, next to the best there has been. */
import type { NazareProgress } from '../../shared/types';
import type { RideSummary } from './types';

/** A wave has to be ridden for this long to go in the book. */
const RIDDEN_SEC = 5;

export interface Scorecard {
  summary: RideSummary;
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
