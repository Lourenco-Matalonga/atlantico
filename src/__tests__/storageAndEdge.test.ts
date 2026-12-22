import { describe, expect, it } from 'vitest';
import { createSurfState, stepSurf } from '../games/nazare/surfPhysics';
import { DEFAULT_LOOK, restoreLook } from '../games/porto/wardrobe';
import { DEFAULT_PROGRESS, sanitizeProgress } from '../shared/storage';

describe('storage sanitization', () => {
  it('falls back cleanly on null or malformed input', () => {
    expect(sanitizeProgress(null)).toEqual(DEFAULT_PROGRESS);
    expect(sanitizeProgress('corrupt')).toEqual(DEFAULT_PROGRESS);
    expect(sanitizeProgress({ porto: 'bad', nazare: 42 })).toEqual(DEFAULT_PROGRESS);
  });

  it('clamps invalid numbers and deduplicates landmarks', () => {
    const clean = sanitizeProgress({
      porto: {
        discoveredLandmarks: ['ribeira', 'ribeira', 123, 'clerigos'],
        bestDeliveryTimeSec: -5,
        totalDistanceKm: Number.NaN,
      },
      nazare: {
        biggestWaveM: 29.4,
        bestScore: 18500,
        longestBarrelSec: -2,
        wavesRidden: 4.9,
      },
      settings: {
        quality: 'high',
        muted: true,
      },
    });

    expect(clean.porto.discoveredLandmarks).toEqual(['ribeira', 'clerigos']);
    expect(clean.porto.bestDeliveryTimeSec).toBeNull();
    expect(clean.porto.totalDistanceKm).toBe(0);
    expect(clean.nazare.biggestWaveM).toBe(29.4);
    expect(clean.nazare.bestScore).toBe(18500);
    expect(clean.nazare.longestBarrelSec).toBe(0);
    expect(clean.nazare.wavesRidden).toBe(5);
    expect(clean.settings).toEqual({ quality: 'high', muted: true });
  });
});

describe('sandbox progress', () => {
  it('gives players from before the sandbox safe defaults and keeps what they had', () => {
    const { porto } = sanitizeProgress({ porto: { discoveredLandmarks: ['ribeira'], totalDistanceKm: 12.5 } });
    expect(porto.discoveredLandmarks).toEqual(['ribeira']);
    expect(porto.totalDistanceKm).toBe(12.5);
    expect(porto.cashEur).toBe(0);
    expect(restoreLook(porto)).toEqual(DEFAULT_LOOK);
  });

  it('keeps a saved wallet and look through a round trip', () => {
    const saved = { ...DEFAULT_PROGRESS, porto: { ...DEFAULT_PROGRESS.porto, cashEur: 23_500, outfit: 'biker', topColor: '#2563c9', headgear: 'mask' } };
    const { porto } = sanitizeProgress(JSON.parse(JSON.stringify(saved)));
    expect(porto.cashEur).toBe(23_500);
    expect(restoreLook(porto)).toEqual({ outfit: 'biker', topColor: '#2563c9', headgear: 'mask' });
  });

  it('never lets a tampered save reach the renderer', () => {
    const { porto } = sanitizeProgress({ porto: { cashEur: -900, outfit: 'clown', topColor: 'url(evil)', headgear: 7 } });
    expect(porto.cashEur).toBe(0);
    expect(restoreLook(porto)).toEqual(DEFAULT_LOOK);
  });
});

describe('surfPhysics dt edge guard', () => {
  it('returns state untouched without NaN when dt is 0 or negative', () => {
    const start = createSurfState('nazare22');
    const zero = stepSurf(start, { steer: 1, trim: 1, pump: true, release: false }, 0);
    const neg = stepSurf(start, { steer: -1, trim: -1, pump: false, release: true }, -0.016);
    expect(zero).toBe(start);
    expect(neg).toBe(start);
    expect(Number.isFinite(zero.x)).toBe(true);
    expect(Number.isFinite(zero.speedKmh)).toBe(true);
  });
});
