import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameComponentProps, PlayableGameId } from '../shared/types';

/**
 * Code-split entry points for the two games. Each engine (and three.js) only
 * downloads when its route is opened or when the homepage warms it up.
 *
 * Contract for game builders: keep the named exports `PortoGame` and
 * `NazareGame`, each a component taking `GameComponentProps`.
 */
const LOADERS: Record<PlayableGameId, () => Promise<ComponentType<GameComponentProps>>> = {
  porto: () => import('./porto/PortoGame').then((module) => module.PortoGame),
  nazare: () => import('./nazare/NazareGame').then((module) => module.NazareGame),
};

function lazyGame(id: PlayableGameId): LazyExoticComponent<ComponentType<GameComponentProps>> {
  return lazy(() => LOADERS[id]().then((component) => ({ default: component })));
}

export const GAME_COMPONENTS: Record<
  PlayableGameId,
  LazyExoticComponent<ComponentType<GameComponentProps>>
> = {
  porto: lazyGame('porto'),
  nazare: lazyGame('nazare'),
};

/** Start downloading a game's chunk ahead of the tap. Safe to call repeatedly. */
export function preloadGame(id: PlayableGameId): void {
  void LOADERS[id]().catch(() => undefined);
}
