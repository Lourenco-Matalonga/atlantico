import type { GameId, PlayableGameId } from '../shared/types';

/** Every route in the app, keyed by the path inside the URL hash. */
const ROUTE_BY_PATH: ReadonlyMap<string, GameId> = new Map([
  ['', 'home'],
  ['porto', 'porto'],
  ['nazare', 'nazare'],
]);

export const GAME_TITLES: Readonly<Record<PlayableGameId, string>> = {
  porto: 'Scooter Porto',
  nazare: 'Surf Nazaré',
};

/**
 * `#/porto`, `#porto`, `#/Porto/` and `#/porto?x=1` all resolve to `porto`.
 * Anything unknown is `null` so the caller can normalise the URL to home.
 */
export function parseRoute(hash: string): GameId | null {
  const path = hash
    .replace(/^#/, '')
    .replace(/[?&].*$/, '')
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
  return ROUTE_BY_PATH.get(path) ?? null;
}

export function hashForRoute(route: GameId): string {
  return route === 'home' ? '#/' : `#/${route}`;
}

export function titleForRoute(route: GameId): string {
  return route === 'home'
    ? 'ATLÂNTICO — Porto Scooter & Nazaré Big Wave'
    : `${GAME_TITLES[route]} — ATLÂNTICO`;
}
