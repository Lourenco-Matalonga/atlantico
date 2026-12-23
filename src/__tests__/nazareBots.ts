/** Scripted surfers shared by the Surf Nazaré suites. */
import { IDLE_INPUT, SURF_STEP, createSurfState, stepSurf } from '../games/nazare/surfPhysics';
import type { SurfEvent, SurfInput, SurfState, SwellPreset, WaveSide } from '../games/nazare/types';

export type Dir = -1 | 1;
export const SIDES: readonly (readonly [Dir, WaveSide])[] = [
  [-1, 'left'],
  [1, 'right'],
];

export type Bot = (state: SurfState) => Partial<SurfInput>;

export interface Run {
  state: SurfState;
  events: SurfEvent[];
  trace: SurfState[];
}

export function run(from: SurfState, bot: Bot, seconds: number, stop?: (state: SurfState) => boolean): Run {
  let state = from;
  const events: SurfEvent[] = [];
  const trace: SurfState[] = [state];
  for (let i = 0; i < seconds / SURF_STEP; i += 1) {
    state = stepSurf(state, { ...IDLE_INPUT, ...bot(state) }, SURF_STEP);
    events.push(...state.events);
    trace.push(state);
    if (stop?.(state)) break;
  }
  return { state, events, trace };
}

export const ended = (s: SurfState): boolean => s.phase === 'wipeout' || s.phase === 'complete';
export const green = (s: SurfState): boolean => s.towSweetSpot > 0.95;

/** Pick a wall on the rope, let go in the sweet spot, then surf with `ride`. */
export const take =
  (dir: Dir, ride: Bot = () => ({})): Bot =>
  (s) =>
    s.phase === 'tow' ? { steer: dir, release: green(s) } : ride(s);

export function dropped(preset: SwellPreset, dir: Dir): SurfState {
  return run(createSurfState(preset), take(dir), 15, (s) => s.phase === 'drop').state;
}
