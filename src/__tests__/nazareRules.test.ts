import { describe, expect, it, vi } from 'vitest';
import { IDLE_INPUT, SURF_STEP, climbOf, freshness, stepSurf, summarizeRide, wallAhead } from '../games/nazare/surfPhysics';
import type { SurfState } from '../games/nazare/types';
import { SWELL_CONFIGS, SWELL_ORDER, lipThrow, sampleLip, waveCrestZ, waveParams } from '../games/nazare/waveMath';
import type { Dir } from './nazareBots';
import { PROMPT, REGULAR, attempt, expert, human, midFace, ride } from './nazarePlayers';

// Whole rides are simulated here: on a busy machine that takes longer than the usual five seconds.
vi.setConfig({ testTimeout: 60_000 });

const DIRS: readonly Dir[] = [-1, 1];

describe('the barrel', { timeout: 30_000 }, () => {
  it('only counts with the lip really over the surfer, and only when they come out of the front of it', () => {
    let inside = 0;
    for (const preset of SWELL_ORDER) {
      for (const dir of DIRS) {
        for (const [seed, brain] of [[3, expert()], [4, attempt('barrelExit')], [5, midFace]] as const) {
          let run = 0;
          const r = ride(preset, seed, human(dir, brain, REGULAR, seed), (s) => {
            const paid = s.events.find((e) => e.type === 'barrelExit');
            if (paid?.type === 'barrelExit') {
              expect(paid.seconds).toBeLessThan(run + 0.05);
              expect(s.foamExposure).toBe(0);
              // Daylight ahead: the section is no longer coming all the way over where they came out.
              if (s.phase !== 'complete') expect(lipThrow(waveParams(s.t, SWELL_CONFIGS[preset], seed), s.x)).toBeLessThan(0.9);
            }
            if (!s.inBarrel) run = 0;
            if (!s.inBarrel || s.barrelGap > 0) return;
            run += SURF_STEP;
            inside += 1;
            const p = waveParams(s.t, SWELL_CONFIGS[preset], seed);
            const crest = waveCrestZ(s.x);
            const under = (crest - s.z) / (crest - sampleLip(p, s.x, 1).z);
            // Between the wall and the falling tip, with the sheet overhead.
            if (under > 1 || under < 0) throw new Error(`barrel in the open at ${s.t}`);
            if (sampleLip(p, s.x, under).y < s.y + 0.8) throw new Error(`barrel with no headroom at ${s.t}`);
          });
          const summary = summarizeRide(r.final);
          if (r.made === 0) expect(summary?.bestBarrelSec ?? 0).toBe(0);
        }
      }
    }
    expect(inside).toBeGreaterThan(5000);
  });
});

describe('variety', () => {
  it('pays less for the same move every time it comes round, and full price for a new one', () => {
    let worth = 1;
    for (let n = 1; n < 6; n += 1) {
      const next = freshness({ air: n }, 'air');
      expect(next).toBeLessThan(worth);
      expect(next).toBeGreaterThan(0);
      worth = next;
    }
    expect(freshness({ air: 5 }, 'snap')).toBe(1);

    // On the water: somebody who only ever pops airs.
    const airs = Array.from({ length: 14 }, (_, i) => i + 1).map((seed) =>
      ride('classic15', seed, human(1, attempt('air'), REGULAR, seed)).events.flatMap((e) => (e.type === 'air' ? [e.bonus / (400 + 280 * e.seconds)] : [])),
    );
    const busy = airs.filter((a) => a.length >= 4);
    expect(busy.length).toBeGreaterThan(2);
    for (const [first, , , fourth] of busy) expect(fourth!).toBeLessThan(0.4 * first!);
  });
});

describe('picking a wall', () => {
  it('shows the one that will be ridden before anybody lets go, whatever they did on the rope', () => {
    for (const preset of SWELL_ORDER) {
      for (let seed = 1; seed <= 6; seed += 1) {
        for (const steer of [-1, 0, 1]) {
          let promised = 0;
          ride(preset, seed, (s) => {
            if (s.phase === 'tow') promised = wallAhead(s);
            return s.phase === 'tow' ? { steer: s.t < 0.4 ? steer : 0, release: s.towSweetSpot > PROMPT } : {};
          }, (s) => {
            if (s.phase !== 'tow') expect(s.direction).toBe(promised);
          }, SURF_STEP, 9);
        }
      }
    }
  });

  it('turns the board the way the key points, from the first moment and either way', () => {
    for (const dir of DIRS) {
      for (const steer of DIRS) {
        let from: SurfState | null = null;
        ride('nazare22', 2, (s) => {
          if (s.phase === 'drop') from ??= s;
          return s.phase === 'tow' ? { steer: dir, release: s.towSweetSpot > PROMPT } : {};
        }, undefined, SURF_STEP, 9);
        let s = from! as SurfState;
        let idle = s;
        for (let i = 0; i < 0.4 / SURF_STEP; i += 1) {
          s = stepSurf(s, { ...IDLE_INPUT, steer }, SURF_STEP);
          idle = stepSurf(idle, IDLE_INPUT, SURF_STEP);
        }
        expect((s.heading - idle.heading) * steer).toBeGreaterThan(0.1);
        expect(climbOf(s.heading, dir)).toBeLessThan(0.6);
      }
    }
  });
});
