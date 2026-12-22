import { useCallback, useEffect, useState } from 'react';
import type { GameId } from '../shared/types';
import { hashForRoute, parseRoute } from './routes';

function readRoute(): GameId {
  if (typeof window === 'undefined') return 'home';
  return parseRoute(window.location.hash) ?? 'home';
}

/**
 * The URL hash is the single source of truth for the route (`#/`, `#/porto`,
 * `#/nazare`), so browser back / forward, reloads and shared links all work.
 * Unknown hashes are rewritten to home without adding a history entry.
 */
export function useHashRoute(): readonly [GameId, (route: GameId) => void] {
  const [route, setRoute] = useState<GameId>(readRoute);

  useEffect(() => {
    const sync = (): void => {
      if (window.location.hash !== '' && parseRoute(window.location.hash) === null) {
        window.history.replaceState(null, '', hashForRoute('home'));
      }
      setRoute(readRoute());
    };
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  const navigate = useCallback((next: GameId) => {
    const target = hashForRoute(next);
    if (window.location.hash !== target) {
      // Assigning the hash pushes a history entry and fires `hashchange`.
      window.location.hash = target;
    }
    // Update immediately: a launch tap must not wait for the async event.
    setRoute(next);
  }, []);

  return [route, navigate] as const;
}
