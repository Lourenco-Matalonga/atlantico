/**
 * What Giants Nazaré remembers between visits besides the shared records: the board under your arm and the
 * heat you are in the middle of. Its own key, so that an old save knows nothing of it and loses nothing.
 */
import { isBoardId, type BoardId } from './quiver';
import { HEAT_WAVES, type Heat } from './scorecard';

export const SAVE_KEY = 'atlantico.nazare.v1';

export interface NazareSave {
  readonly board: BoardId;
  /** Judged scores of the heat so far, 0..HEAT_WAVES of them. */
  readonly heat: Heat;
  /** Best finished heat, out of 20, and the best single wave, out of 10. 0 = none yet. */
  readonly bestHeat: number;
  readonly bestWaveScore: number;
}

export const EMPTY_SAVE: NazareSave = { board: 'gun', heat: [], bestHeat: 0, bestWaveScore: 0 };

const within = (value: unknown, max: number): value is number => typeof value === 'number' && value >= 0 && value <= max;

/** Anything at all in, a save out: whatever makes no sense is left behind, and the rest is kept. */
export function readSave(raw: unknown): NazareSave {
  if (typeof raw !== 'object' || raw === null) return EMPTY_SAVE;
  const { board, heat, bestHeat, bestWaveScore } = raw as Record<string, unknown>;
  return {
    board: isBoardId(board) ? board : EMPTY_SAVE.board,
    heat: Array.isArray(heat) && heat.length <= HEAT_WAVES && heat.every((score) => within(score, 10)) ? (heat as number[]) : [],
    bestHeat: within(bestHeat, 20) ? bestHeat : 0,
    bestWaveScore: within(bestWaveScore, 10) ? bestWaveScore : 0,
  };
}

export function loadSave(): NazareSave {
  try {
    return readSave(JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? 'null'));
  } catch {
    return EMPTY_SAVE;
  }
}

export function storeSave(save: NazareSave): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Private browsing or a full disk: the heat goes on, it is just not there next time.
  }
}
