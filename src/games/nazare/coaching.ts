/** What the game tells the player: what is about to happen, what just happened, and what to do about it. */
import type { ControlsHelp } from '../../shared/components/GameShell';
import type { RideSummary, SurfEvent, SurfWarning, WaveSide, WipeoutCause } from './types';

/** The control names on whatever the player is holding. */
interface Words {
  lean: string;
  leanOff: string;
  tuck: string;
  pop: string;
}
const KEYS: Words = { lean: 'hold W', leanOff: 'let go of W', tuck: 'hold Shift', pop: 'press Shift' };
const THUMBS: Words = { lean: 'push the stick up', leanOff: 'ease the stick back', tuck: 'hold Tuck In', pop: 'tap Pump' };
const wordsFor = (touch: boolean): Words => (touch ? THUMBS : KEYS);

const other = (side: WaveSide): WaveSide => (side === 'left' ? 'right' : 'left');
const ARROW: Record<WaveSide, string> = { left: '←', right: '→' };

export interface Cue {
  text: string;
  /** Which way to steer, if steering is the answer. */
  turn: WaveSide | null;
  /** Edge of the picture the trouble is coming from. */
  from: WaveSide | 'top' | 'bottom' | null;
  /** `hint` is only about the line; `danger` is a wipeout on its way. */
  tone: 'hint' | 'danger';
}

/** What to do about a warning, on the wall being ridden: up the wave is toward `side`, down is away from it. */
export function cueFor(warning: SurfWarning, side: WaveSide, touch: boolean): Cue {
  const words = wordsFor(touch);
  switch (warning) {
    case 'crest':
      return { text: 'Turn back down', turn: other(side), from: null, tone: 'hint' };
    case 'low':
      return { text: 'Too low, turn up', turn: side, from: null, tone: 'hint' };
    case 'foam':
      return { text: `Foam behind you: ${words.lean}`, turn: null, from: other(side), tone: 'danger' };
    case 'lip':
      return { text: 'Lip coming down, turn up', turn: side, from: 'top', tone: 'danger' };
    case 'roof':
      return { text: `Duck: ${words.tuck}`, turn: null, from: 'top', tone: 'danger' };
    case 'nose':
      return { text: `Nose going under: ${words.leanOff}`, turn: null, from: 'bottom', tone: 'danger' };
    case 'land':
      return { text: 'Point it down to land', turn: other(side), from: 'bottom', tone: 'danger' };
  }
}

/** First thing anybody needs to know once they are on the wave. */
export const firstSteps = (side: WaveSide): string => `Steer: ${ARROW[side]} up the wave, ${ARROW[other(side)]} down it`;

const FELL: Record<WipeoutCause, string> = {
  whitewater: 'Caught by the whitewater',
  closeout: 'Shut inside the tube',
  lip: 'Hit by the falling lip',
  falls: 'Went over with the lip',
  pearl: 'The nose went under',
  landing: 'Landed with the nose up',
};

export function headline(summary: RideSummary): string {
  if (summary.outcome === 'wipeout') return FELL[summary.cause ?? 'whitewater'];
  return summary.exit === 'kickout' ? 'Kicked out over the back' : 'Made it to the channel';
}

/** One thing to do differently on the next wave. */
export function advice(summary: RideSummary, touch: boolean): string {
  const words = wordsFor(touch);
  const up = ARROW[summary.side];
  const down = ARROW[other(summary.side)];
  switch (summary.lesson) {
    case 'steer':
      return `The board slowly sinks if nobody steers it. On this side ${up} climbs the wave and ${down} runs down it.`;
    case 'low':
      return `You ran out onto the flat water and lost your speed. Turn back up (${up}) before you reach the bottom.`;
    case 'slow':
      return `The foam was faster than you. Drop low, turn hard back up (${up}), and ${words.lean} when it gets close.`;
    case 'crest':
      return `You kept climbing into the lip. Turn back down (${down}) as you get near the top.`;
    case 'lip':
      return `You stayed right where the lip lands. Climb in behind it (${up}), or drop well below it.`;
    case 'deep':
      return `You stayed in too long. When the foam gets close, ${words.lean} and head for the daylight.`;
    case 'nose':
      return `Too much weight forward on a steep drop: ${words.leanOff} as soon as the nose dips.`;
    case 'landing':
      return `You came down with the nose still pointing up. Steer down the wave (${down}) before you touch down.`;
    case null:
      return summary.bestBarrelSec > 0
        ? 'Now mix it up: a new kind of turn is worth more than the same one again.'
        : `Next, the barrel: stay halfway up, close to the foam, and ${words.tuck} when the lip comes over.`;
  }
}

/** Asked for at the lip and not given: what it needed. */
export function missed({ move, reason }: Extract<SurfEvent, { type: 'miss' }>): string {
  const what = move === 'air' ? 'an air' : 'a floater';
  switch (reason) {
    case 'slow':
      return `Too slow for ${what}`;
    case 'flat':
      return `Climb steeper for ${what}`;
    case 'soft':
      return 'No lip to float over here';
  }
}

export function controlsHelp(touch: boolean): ControlsHelp {
  const words = wordsFor(touch);
  const moves = [
    { keys: ['Bottom turn'], action: 'Run down low, then turn hard back up. This is where your speed comes from' },
    { keys: ['Off the lip'], action: 'Climb to the top and turn back down just before you get there' },
    { keys: ['Cutback'], action: 'Far ahead of the foam? Turn away from the wave leaning back, then come round again' },
    { keys: ['Barrel'], action: `Stay halfway up, close to the foam. When the lip comes over, ${words.tuck}, then ${words.lean} to get out. It only counts if you come out` },
    { keys: ['Floater'], action: `Where the lip is throwing, ${touch ? 'push the stick up' : 'press W'} just as you reach it` },
    { keys: ['Air'], action: `Climb fast, ${words.pop} at the lip, and steer back down before you land` },
  ];
  return {
    desktop: [
      { keys: ['A', 'D', '←', '→'], action: 'Steer: toward the wave to climb, away from it to run down. On the rope, pick your side' },
      { keys: ['Space'], action: 'Let go of the rope. After a ride, next wave' },
      { keys: ['W', '↑'], action: 'Lean forward to outrun the foam. Let go if the nose dips' },
      { keys: ['S', '↓'], action: 'Lean back to turn tighter, or to slow down and let the tube catch you' },
      { keys: ['Shift'], action: 'Press once with each turn up the wave to pump for speed. In the tube, hold to tuck in' },
      { keys: ['C'], action: 'Change camera' },
      { keys: ['R'], action: 'Skip to the next wave' },
      ...(touch ? [] : moves),
    ],
    mobile: [
      { keys: ['Stick ← →'], action: 'Steer: toward the wave to climb, away from it to run down. On the rope, pick your side' },
      { keys: ['Stick ↑ ↓'], action: 'Up leans forward to outrun the foam, down leans back to turn tighter or slow down' },
      { keys: ['Drop In'], action: 'Let go of the rope' },
      { keys: ['Pump'], action: 'Tap with each turn up the wave for speed. In the tube, hold to tuck in' },
      { keys: ['⚙'], action: 'Wave size, sky and camera' },
      ...(touch ? moves : []),
    ],
    tip: 'First wave? Stay halfway up, just ahead of the foam. Getting low, turn up. Getting high, turn down.',
  };
}
