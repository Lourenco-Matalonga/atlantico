/** What the game says has to be true, doable, and about the controls the player is actually holding. */
import { describe, expect, it } from 'vitest';
import { advice, controlsHelp, cueFor, firstSteps, headline, missed } from '../games/nazare/coaching';
import { scoreRide } from '../games/nazare/scorecard';
import type { RideLesson, RideSummary, SurfWarning, WaveSide, WipeoutCause } from '../games/nazare/types';

const WARNINGS: SurfWarning[] = ['crest', 'foam', 'foamLow', 'low', 'far', 'lip', 'roof', 'nose', 'land'];
const CAUSES: WipeoutCause[] = ['whitewater', 'closeout', 'lip', 'falls', 'pearl', 'landing'];
const LESSONS: (RideLesson | null)[] = ['steer', 'low', 'slow', 'late', 'crest', 'lip', 'deep', 'nose', 'landing', 'far', null];
const SIDES: WaveSide[] = ['left', 'right'];

const KEYBOARD = /\b(hold|press|let go of) (W|S|Shift)\b/;
const THUMBS = /stick|Pump|Tuck In/;

const summary = (over: Partial<RideSummary>): RideSummary => ({
  outcome: 'wipeout', cause: 'whitewater', lesson: 'slow', exit: null, side: 'right', peakWaveM: 20, topSpeedKmh: 60,
  distanceM: 200, barrelSec: 0, bestBarrelSec: 0, rideSec: 12, score: 1000, swell: 'nazare22', board: 'gun', commitment: 0.6, moves: {}, ...over,
});

describe('warnings', () => {
  /** What gets a surfer out of each one: which way to turn, where the weight goes, and whether to tuck. */
  const WAY_OUT: Record<SurfWarning, { turn: 'up' | 'down' | null; lean: -1 | 0 | 1; tuck: boolean }> = {
    crest: { turn: 'down', lean: 0, tuck: false },
    low: { turn: 'up', lean: 0, tuck: false },
    far: { turn: null, lean: -1, tuck: false },
    foam: { turn: null, lean: 1, tuck: false },
    foamLow: { turn: 'up', lean: 1, tuck: false },
    lip: { turn: 'up', lean: 0, tuck: false },
    roof: { turn: null, lean: 0, tuck: true },
    nose: { turn: null, lean: 0, tuck: false },
    land: { turn: 'down', lean: 0, tuck: false },
  };

  it.each(WARNINGS)('"%s" points the way that gets you out of it, in words, arrow and keys alike', (warning) => {
    const { turn, lean, tuck } = WAY_OUT[warning];
    for (const side of SIDES) for (const touch of [true, false]) {
      const cue = cueFor(warning, side, touch);
      expect(cue).toMatchObject({ lean, tuck, turn: turn === null ? null : (turn === 'up') === (side === 'left') ? 'left' : 'right' });
      // About the foam there is one sentence, and the arrow says the rest: it must not flicker while somebody is reading it.
      if (warning === 'foam' || warning === 'foamLow') expect(cue.text).toBe(cueFor('foam', side, touch).text);
      else expect(/turn up/.test(cue.text), cue.text).toBe(turn === 'up');
      expect(/\bdown to land|turn back down/i.test(cue.text), cue.text).toBe(turn === 'down');
      expect(/hold W|push the stick up/i.test(cue.text), cue.text).toBe(lean > 0);
      expect(/hold S\b|pull the stick down/.test(cue.text), cue.text).toBe(lean < 0);
      expect(/hold Shift|hold Tuck In/.test(cue.text), cue.text).toBe(tuck);
    }
  });

  it.each(WARNINGS)('"%s" is the same advice on both walls, with the arrow turned round', (warning) => {
    const left = cueFor(warning, 'left', false);
    const right = cueFor(warning, 'right', false);
    expect(left.text).toBe(right.text);
    expect(left.tone).toBe(right.tone);
    if (left.turn) expect(left.turn).not.toBe(right.turn);
    else expect(right.turn).toBeNull();
  });

  it('is short enough to read at sixty kilometres an hour', () => {
    for (const warning of WARNINGS) for (const touch of [true, false]) {
      expect(cueFor(warning, 'left', touch).text.split(' ').length).toBeLessThanOrEqual(9);
    }
  });
});

describe('scorecard', () => {
  it('has its own words for every way to fall, and none for a wave that was made', () => {
    const fell = CAUSES.map((cause) => headline(summary({ cause })));
    expect(new Set(fell).size).toBe(CAUSES.length);
    const made = (['shoulder', 'kickout', 'faded'] as const).map((exit) => headline(summary({ outcome: 'complete', cause: null, exit })));
    expect(new Set([...fell, ...made]).size).toBe(CAUSES.length + 3);
  });

  it('gives one different thing to try for every mistake', () => {
    for (const side of SIDES) expect(new Set(LESSONS.map((lesson) => advice(summary({ lesson, side }), false))).size).toBe(LESSONS.length);
  });

  it('turns its arrows round with the wave', () => {
    const swap = (text: string): string => text.replace(/[←→]/g, (arrow) => (arrow === '←' ? '→' : '←'));
    for (const lesson of LESSONS) expect(swap(advice(summary({ lesson, side: 'left' }), false))).toBe(advice(summary({ lesson, side: 'right' }), false));
    expect(swap(firstSteps('left'))).toBe(firstSteps('right'));
    expect(firstSteps('right')).toMatch(/→ up/);
  });

  it('calls it a record only when there was one to beat', () => {
    const none = { biggestWaveM: 0, bestScore: 0, longestBarrelSec: 0, wavesRidden: 0 };
    const ride = summary({ score: 1000, peakWaveM: 20.04, bestBarrelSec: 2.13, rideSec: 12 });
    const first = scoreRide(ride, none);
    expect(first.card).toMatchObject({ bestScore: false, bestWave: false, bestBarrel: false });
    expect(first.progress).toEqual({ biggestWaveM: 20, bestScore: 1000, longestBarrelSec: 2.1, wavesRidden: 1 });
    // The same again is not a record either; a better one is, for whatever was better.
    expect(scoreRide(ride, first.progress).card).toMatchObject({ bestScore: false, bestWave: false, bestBarrel: false });
    expect(scoreRide({ ...ride, score: 1001 }, first.progress).card).toMatchObject({ bestScore: true, bestWave: false, bestBarrel: false });
    expect(scoreRide({ ...ride, bestBarrelSec: 3 }, first.progress).card).toMatchObject({ bestScore: false, bestBarrel: true });
    // A first barrel after ten rides without one: good, but nothing was beaten.
    expect(scoreRide(ride, { ...first.progress, longestBarrelSec: 0 }).card.bestBarrel).toBe(false);
    // Dropping in and falling straight off goes in the count and nowhere else.
    expect(scoreRide({ ...ride, rideSec: 2, score: 5000, peakWaveM: 30, bestBarrelSec: 0 }, first.progress)).toMatchObject({
      card: { bestScore: false, bestWave: false, bestBarrel: false },
      progress: { ...first.progress, wavesRidden: 2 },
    });
  });

  it('says what a move at the lip was missing', () => {
    for (const move of ['floater', 'air'] as const) {
      const said = (['slow', 'flat', 'soft', 'deep'] as const).map((reason) => missed({ type: 'miss', move, reason }));
      expect(new Set(said).size).toBe(4);
      // The same words for a jump as for a slide along the top would be wrong for one of them.
      expect(said.join()).not.toMatch(move === 'air' ? /float/ : /\bair\b|launch/);
    }
  });
});

describe('talks about the controls in hand', () => {
  const everything = (touch: boolean): string => {
    const help = controlsHelp(touch);
    return [
      ...WARNINGS.map((warning) => cueFor(warning, 'left', touch).text),
      ...LESSONS.map((lesson) => advice(summary({ lesson }), touch)),
      ...(touch ? help.mobile : help.desktop).map(({ action }) => action),
    ].join('\n');
  };

  it('keys on a keyboard', () => {
    expect(everything(false)).toMatch(KEYBOARD);
    expect(everything(false)).not.toMatch(THUMBS);
  });

  it('stick and buttons on a phone', () => {
    expect(everything(true)).toMatch(THUMBS);
    expect(everything(true)).not.toMatch(KEYBOARD);
  });
});
