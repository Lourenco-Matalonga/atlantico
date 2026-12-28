/** The judges, the three-wave heat, the buoy that announces each wave, and what is remembered of it all. */
import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUOY_SECONDS, buoyReport } from '../games/nazare/buoy';
import { EMPTY_SAVE, SAVE_KEY, loadSave, readSave, storeSave } from '../games/nazare/nazareSave';
import { BOARD_ORDER } from '../games/nazare/quiver';
import { HEAT_COUNTING, HEAT_WAVES, addToHeat, judgeWave, viewHeat, type Heat } from '../games/nazare/scorecard';
import { summarizeRide } from '../games/nazare/surfPhysics';
import type { RideSummary, SurfMove } from '../games/nazare/types';
import { SWELL_CONFIGS, SWELL_ORDER, waveCharacter } from '../games/nazare/waveMath';
import { NEWCOMER, REGULAR, VETERAN, expert, human, mean, midFace, ride } from './nazarePlayers';

vi.setConfig({ testTimeout: 60_000 });

const wave = (over: Partial<RideSummary> = {}): RideSummary => ({
  outcome: 'complete', cause: null, lesson: null, exit: 'shoulder', side: 'left', peakWaveM: 20, topSpeedKmh: 70, distanceM: 400,
  barrelSec: 0, bestBarrelSec: 0, rideSec: 25, score: 9000, swell: 'nazare22', board: 'gun', commitment: 0.5, moves: {}, ...over,
});
const score = (over: Partial<RideSummary> = {}): number => judgeWave(wave(over)).score;

const MOVES: SurfMove[] = ['bottomTurn', 'carve', 'snap', 'cutback', 'floater', 'roundhouse', 'air'];
const anyRide = fc.record({
  outcome: fc.constantFrom('complete' as const, 'wipeout' as const),
  exit: fc.constantFrom('shoulder' as const, 'channel' as const, 'faded' as const, null),
  peakWaveM: fc.double({ min: -5, max: 60 }),
  rideSec: fc.double({ min: 0, max: 200 }),
  barrelSec: fc.double({ min: 0, max: 60 }),
  bestBarrelSec: fc.double({ min: 0, max: 60 }),
  commitment: fc.double({ min: -1, max: 2 }),
  moves: fc.dictionary(fc.constantFrom(...MOVES), fc.nat(40)),
});

describe('the judges', () => {
  it('score any ride at all on 0.00 to 10.00, to the hundredth, from the middle three of five', () => {
    fc.assert(
      fc.property(anyRide, (over) => {
        const { score: total, panel, call } = judgeWave(wave(over as Partial<RideSummary>));
        expect(total).toBeGreaterThanOrEqual(0);
        expect(total).toBeLessThanOrEqual(10);
        expect(Math.round(total * 100) / 100).toBe(total);
        expect(panel).toHaveLength(5);
        const kept = panel.filter((judge) => judge.counts).map((judge) => judge.score);
        const dropped = panel.filter((judge) => !judge.counts).map((judge) => judge.score);
        expect(kept).toHaveLength(3);
        expect(Math.min(...kept)).toBeGreaterThanOrEqual(Math.min(...dropped));
        expect(Math.max(...kept)).toBeLessThanOrEqual(Math.max(...dropped));
        expect(total).toBeCloseTo(mean(kept), 2);
        expect(call.length).toBeGreaterThan(0);
      }),
    );
  });

  it('never fall for a number that is not one', () => {
    expect(score({ peakWaveM: NaN, commitment: Infinity, barrelSec: NaN, bestBarrelSec: NaN, rideSec: NaN })).toBeGreaterThanOrEqual(0);
  });

  it('want a big wave, a deep drop, clean time in the tube and more than one trick', () => {
    const plain = score();
    expect(score({ peakWaveM: 28 })).toBeGreaterThan(plain);
    expect(score({ commitment: 1 })).toBeGreaterThan(plain);
    expect(score({ barrelSec: 4, bestBarrelSec: 4 })).toBeGreaterThan(plain + 1);
    // One long barrel is worth more than the same seconds in bits.
    expect(score({ barrelSec: 6, bestBarrelSec: 6 })).toBeGreaterThan(score({ barrelSec: 6, bestBarrelSec: 1.5 }));
    // Six different things beat the same thing six times over.
    const mixed = Object.fromEntries(MOVES.slice(0, 6).map((move) => [move, 1]));
    expect(score({ moves: mixed })).toBeGreaterThan(score({ moves: { carve: 6 } }) + 0.8);
    // Doing it again still shows them something, and less every time.
    const again = [1, 2, 3, 4].map((times) => score({ moves: { snap: times } }));
    expect(again[1]! - again[0]!).toBeGreaterThan(0);
    expect(again[3]! - again[2]!).toBeLessThanOrEqual(again[1]! - again[0]!);
  });

  it('mark down a fall and a wave that was only dropped into', () => {
    const good = { barrelSec: 3, bestBarrelSec: 3, moves: { snap: 1, cutback: 1 } };
    expect(score({ ...good, outcome: 'wipeout', exit: null })).toBeLessThan(0.8 * score(good));
    expect(score({ ...good, rideSec: 2 })).toBeLessThan(0.6 * score(good));
    expect(score({ rideSec: 0 })).toBe(0);
  });

  it('keep the top of the scale for the ride of a lifetime', () => {
    expect(score({ peakWaveM: 30, commitment: 1, barrelSec: 12, bestBarrelSec: 9, moves: { bottomTurn: 5, carve: 4, snap: 3, cutback: 2, air: 2, floater: 1, roundhouse: 1 } })).toBeGreaterThan(9);
    expect(judgeWave(wave({ peakWaveM: 12, commitment: 0.2 })).call).toMatch(/Poor|Fair/);
  });

  it('tell the beginner, the regular and the expert apart on real waves', () => {
    const typical = (who: 'beginner' | 'expert'): number =>
      mean(
        [1, 2, 3, 4, 5, 6].flatMap((seed) =>
          ([-1, 1] as const).map((dir) => {
            const player = who === 'expert' ? human(dir, expert(), VETERAN, seed) : human(dir, midFace, who === 'beginner' ? NEWCOMER : REGULAR, seed);
            const { final } = ride('nazare22', seed, player, undefined, undefined, 70);
            const summary = summarizeRide({ ...final, phase: final.phase === 'wipeout' ? 'wipeout' : 'complete' });
            return summary ? judgeWave(summary).score : 0;
          }),
        ),
      );
    const beginner = typical('beginner');
    const best = typical('expert');
    expect(beginner).toBeGreaterThan(1);
    expect(beginner).toBeLessThan(6);
    expect(best).toBeGreaterThan(beginner + 2);
    expect(best).toBeLessThan(10);
  });
});

describe('the heat', () => {
  const play = (...scores: number[]): Heat => scores.reduce<Heat>((heat, next) => addToHeat(heat, next), []);

  it('is three waves, and the best two of them count', () => {
    expect([HEAT_WAVES, HEAT_COUNTING]).toEqual([3, 2]);
    const over = viewHeat(play(6.17, 3.5, 8.23));
    expect(over).toMatchObject({ total: 14.4, next: null, over: true });
    expect(over.waves).toEqual([
      { score: 6.17, counts: true, top: false },
      { score: 3.5, counts: false, top: false },
      { score: 8.23, counts: true, top: true },
    ]);
  });

  it('says which wave is next, counts what there is so far, and then starts afresh', () => {
    expect(viewHeat([])).toEqual({ waves: [], total: 0, next: 1, over: false });
    expect(viewHeat(play(5))).toMatchObject({ total: 5, next: 2, over: false });
    expect(viewHeat(play(5, 7))).toMatchObject({ total: 12, next: 3, over: false });
    expect(play(5, 7, 2, 9)).toEqual([9]);
  });

  it('holds together for any run of scores', () => {
    fc.assert(
      fc.property(fc.array(fc.oneof(fc.double(), fc.double({ min: 0, max: 10 })), { maxLength: 12 }), (scores) => {
        const heat = play(...scores);
        expect(heat).toHaveLength(scores.length === 0 ? 0 : ((scores.length - 1) % HEAT_WAVES) + 1);
        const { waves, total } = viewHeat(heat);
        expect(waves.filter((w) => w.counts)).toHaveLength(Math.min(heat.length, HEAT_COUNTING));
        expect(waves.filter((w) => w.top)).toHaveLength(Math.min(heat.length, 1));
        expect(total).toBeGreaterThanOrEqual(0);
        expect(total).toBeLessThanOrEqual(20);
        // Nothing that was left out would have been worth more.
        const least = Math.min(...waves.filter((w) => w.counts).map((w) => w.score));
        for (const w of waves) if (!w.counts) expect(w.score).toBeLessThanOrEqual(least);
      }),
    );
  });
});

describe('the buoy', () => {
  it('has its say in two and a half seconds, in one line, whatever the wave', () => {
    expect(BUOY_SECONDS).toBe(2.5);
    for (const swell of SWELL_ORDER) {
      for (let seed = 0; seed < 200; seed += 1) {
        const left = buoyReport(swell, seed, 'left');
        const right = buoyReport(swell, seed, 'right');
        expect(left.swell).toMatch(/^(W|WNW|NW) 1[2-9]s$|^(W|WNW|NW) 2[01]s$/);
        expect(`${left.swell} · ${left.size}`.length).toBeLessThan(34);
        // The size is the size of the wave that is coming.
        expect(parseFloat(left.size)).toBeCloseTo(SWELL_CONFIGS[swell].faceHeight * waveCharacter(seed).height, 0);
        expect(left.call).toContain('Left');
        // The same wave from the other side.
        expect(right).toEqual({ ...left, call: left.call.replace('Left', 'Right') });
      }
    }
  });

  it('has more than one thing to say', () => {
    expect(new Set(Array.from({ length: 60 }, (_, seed) => buoyReport('nazare22', seed + 1, 'left').call)).size).toBeGreaterThan(5);
  });
});

describe('what is remembered', () => {
  afterEach(() => vi.unstubAllGlobals());

  const shelf = (): Map<string, string> => {
    const kept = new Map<string, string>();
    vi.stubGlobal('window', { localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value) } });
    return kept;
  };

  it('brings back the board and the heat exactly as they were', () => {
    const kept = shelf();
    expect(loadSave()).toEqual(EMPTY_SAVE);
    for (const board of BOARD_ORDER) {
      const save = { board, heat: [6.5, 7.25], bestHeat: 15.1, bestWaveScore: 8.4 };
      storeSave(save);
      expect(loadSave()).toEqual(save);
    }
    expect([...kept.keys()]).toEqual([SAVE_KEY]);
  });

  it('keeps what makes sense of a damaged save and never throws', () => {
    expect(readSave({ board: 'foamie', heat: [4], bestHeat: 12 })).toEqual({ board: 'gun', heat: [4], bestHeat: 12, bestWaveScore: 0 });
    expect(readSave({ board: 'twin', heat: [4, 'x'], bestHeat: 99, bestWaveScore: -1 })).toEqual({ ...EMPTY_SAVE, board: 'twin' });
    expect(readSave({ heat: [1, 2, 3, 4] })).toEqual(EMPTY_SAVE);
    fc.assert(
      fc.property(fc.anything(), (raw) => {
        const { board, heat, bestHeat, bestWaveScore } = readSave(raw);
        expect(BOARD_ORDER).toContain(board);
        expect(heat.length).toBeLessThanOrEqual(HEAT_WAVES);
        expect(bestHeat).toBeLessThanOrEqual(20);
        expect(bestWaveScore).toBeLessThanOrEqual(10);
      }),
    );
    const kept = shelf();
    kept.set(SAVE_KEY, '{"board":');
    expect(loadSave()).toEqual(EMPTY_SAVE);
  });

  it('goes on without a disk to write to', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('denied');
      },
    });
    expect(loadSave()).toEqual(EMPTY_SAVE);
    expect(() => storeSave(EMPTY_SAVE)).not.toThrow();
  });
});
