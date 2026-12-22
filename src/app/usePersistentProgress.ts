import { useCallback, useEffect, useRef, useState } from 'react';
import { loadProgress, saveProgress } from '../shared/storage';
import type { SavedProgress } from '../shared/types';

const SAVE_DEBOUNCE_MS = 400;

export type ProgressUpdater = (updater: (prev: SavedProgress) => SavedProgress) => void;

/**
 * Saved progress as React state, written back to localStorage at most once per
 * debounce window. Pending writes are flushed when the tab is hidden or closed
 * so a phone that kills the page never loses the last milestone.
 */
export function usePersistentProgress(): readonly [SavedProgress, ProgressUpdater] {
  const [progress, setProgress] = useState<SavedProgress>(loadProgress);
  const latest = useRef(progress);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!dirty.current) return;
    dirty.current = false;
    saveProgress(latest.current);
  }, []);

  const scheduleSave = useCallback(() => {
    dirty.current = true;
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DEBOUNCE_MS);
  }, [flush]);

  useEffect(() => {
    const onVisibility = (): void => {
      if (document.hidden) flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      flush();
    };
  }, [flush]);

  const update = useCallback<ProgressUpdater>(
    (updater) => {
      const next = updater(latest.current);
      if (next === latest.current) return;
      latest.current = next;
      setProgress(next);
      scheduleSave();
    },
    [scheduleSave],
  );

  return [progress, update] as const;
}
