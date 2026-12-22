import { Component, type ErrorInfo, type ReactNode } from 'react';
import { TileEmblem } from '../shared/components/GameShell';
import type { PlayableGameId } from '../shared/types';
import { GAME_TITLES } from './routes';

/** Shown for the blink between tapping a card and the game chunk arriving. */
export function GameLoading({ game }: { game: PlayableGameId }) {
  return (
    <div className="loading-screen" data-game={game} role="status" aria-live="polite">
      <span className="loading-screen__emblem">
        <TileEmblem size={52} />
      </span>
      <p className="loading-screen__title">{GAME_TITLES[game]}</p>
      <span className="loading-screen__bar" aria-hidden="true" />
      <span className="visually-hidden">Loading…</span>
    </div>
  );
}

interface GameBoundaryProps {
  game: PlayableGameId;
  onGoHome: () => void;
  children: ReactNode;
}

interface GameBoundaryState {
  failed: boolean;
}

/**
 * Catches a game that fails to download or crashes (no WebGL, lost context,
 * flaky network) and offers a way out instead of a blank screen.
 */
export class GameBoundary extends Component<GameBoundaryProps, GameBoundaryState> {
  override state: GameBoundaryState = { failed: false };

  static getDerivedStateFromError(): GameBoundaryState {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[atlantico] ${this.props.game} failed`, error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    const { game, onGoHome } = this.props;
    return (
      <div className="loading-screen" data-game={game} role="alert">
        <TileEmblem size={52} />
        <p className="loading-screen__title">{GAME_TITLES[game]} couldn’t start</p>
        <p className="loading-screen__text">
          The game failed to load on this device. Check your connection and that WebGL is
          enabled, then try again.
        </p>
        <div className="loading-screen__actions">
          <button type="button" className="btn btn--ghost" onClick={onGoHome}>
            Back to home
          </button>
          <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    );
  }
}
