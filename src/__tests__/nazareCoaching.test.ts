/** What the game says has to be true, doable, and about the controls the player is actually holding. */
import { describe, expect, it } from 'vitest';
import { advice, controlsHelp, cueFor, firstSteps, headline, missed } from '../games/nazare/coaching';
import type { RideLesson, RideSummary, SurfWarning, WaveSide, WipeoutCause } from '../games/nazare/types';
import { obey, type Glance } from './nazarePlayers';

const WARNINGS: SurfWarning[] = ['crest', 'foam', 'low', 'lip', 'roof', 'nose', 'land'];
const CAUSES: WipeoutCause[] = ['whitewater', 'closeout', 'lip', 'falls', 'pearl', 'landing'];
const LESSONS: (RideLesson | null)[] = ['steer', 'low', 'slow', 'crest', 'lip', 'deep', 'nose', 'landing', null];
const SIDES: WaveSide[] = ['left', 'right'];

const KEYBOARD = /\b(hold|press|let go of) (W|Shift)\b/;
const THUMBS = /stick|Pump|Tuck In/;

const summary = (over: Partial<RideSummary>): RideSummary => ({
  outcome: 'wipeout', cause: 'whitewater', lesson: 'slow', exit: null, side: 'right', peakWaveM: 20, topSpeedKmh: 60,
  distanceM: 200, barrelSec: 0, bestBarrelSec: 0, rideSec: 12, score: 1000, ...over,
});

describe('warnings', () => {
  it.each(WARNINGS)('"%s" points the way that gets you out of it', (warning) => {
    const glance: Glance = { u: 0.5, climb: 0, warning } as Glance;
    const answer = obey(glance)!;
    for (const side of SIDES) {
      const { turn } = cueFor(warning, side, false);
      if (turn === null) expect(answer.w || answer.shift || warning === 'nose').toBeTruthy();
      else expect(answer.side).toBe(turn === side ? 1 : -1);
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
    const made = (['shoulder', 'kickout'] as const).map((exit) => headline(summary({ outcome: 'complete', cause: null, exit })));
    expect(new Set([...fell, ...made]).size).toBe(CAUSES.length + 2);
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

  it('says what a move at the lip was missing', () => {
    const said = (['slow', 'flat', 'soft'] as const).map((reason) => missed({ type: 'miss', move: 'floater', reason }));
    expect(new Set(said).size).toBe(3);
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
