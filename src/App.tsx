import { Suspense, useCallback, useEffect, useMemo, useRef } from 'react';
import { GameBoundary, GameLoading } from './app/GameBoundary';
import { titleForRoute } from './app/routes';
import { useHashRoute } from './app/useHashRoute';
import { usePersistentProgress } from './app/usePersistentProgress';
import { GAME_COMPONENTS } from './games/registry';
import { HomePage } from './home/HomePage';
import { soundEngine } from './shared/audio';
import { resolveQuality } from './shared/quality';
import type { GameComponentProps, PlayableGameId, QualityTier } from './shared/types';

export function App() {
  const [route, navigate] = useHashRoute();
  const [progress, updateProgress] = usePersistentProgress();
  const { quality: qualityTier, muted } = progress.settings;
  const resolvedQuality = useMemo(() => resolveQuality(qualityTier), [qualityTier]);
  const stableQualityRef = useRef(resolvedQuality);
  const quality = useMemo(() => {
    const prev = stableQualityRef.current;
    if (
      prev.tier === resolvedQuality.tier &&
      prev.maxDpr === resolvedQuality.maxDpr &&
      prev.shadows === resolvedQuality.shadows &&
      prev.shadowMapSize === resolvedQuality.shadowMapSize &&
      prev.particleScale === resolvedQuality.particleScale &&
      prev.oceanSegments === resolvedQuality.oceanSegments &&
      prev.antialias === resolvedQuality.antialias
    ) {
      return prev;
    }
    stableQualityRef.current = resolvedQuality;
    return resolvedQuality;
  }, [resolvedQuality]);

  // The saved setting is the source of truth for the engine's mute state.
  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  // Leaving any route silences its loops before the next screen starts its own.
  useEffect(() => {
    document.title = titleForRoute(route);
    return () => soundEngine.stopAllLoops();
  }, [route]);

  const toggleMute = useCallback(() => {
    const next = !soundEngine.isMuted;
    soundEngine.setMuted(next);
    if (!next) {
      soundEngine.unlock();
      soundEngine.playUiTap();
    }
    updateProgress((prev) => ({ ...prev, settings: { ...prev.settings, muted: next } }));
  }, [updateProgress]);

  const changeQuality = useCallback(
    (tier: QualityTier) => {
      soundEngine.playUiTap();
      updateProgress((prev) => ({ ...prev, settings: { ...prev.settings, quality: tier } }));
    },
    [updateProgress],
  );

  const goHome = useCallback(() => navigate('home'), [navigate]);
  const openGame = useCallback((game: PlayableGameId) => navigate(game), [navigate]);

  if (route === 'home') {
    return (
      <HomePage
        progress={progress}
        qualityTier={qualityTier}
        onChangeQuality={changeQuality}
        muted={muted}
        onToggleMute={toggleMute}
        onLaunch={openGame}
      />
    );
  }

  const Game = GAME_COMPONENTS[route];
  const gameProps: GameComponentProps = {
    quality,
    qualityTier,
    onChangeQuality: changeQuality,
    muted,
    onToggleMute: toggleMute,
    onGoHome: goHome,
    onSwitchGame: openGame,
    progress,
    onUpdateProgress: updateProgress,
  };

  return (
    <GameBoundary key={route} game={route} onGoHome={goHome}>
      <Suspense fallback={<GameLoading game={route} />}>
        <Game {...gameProps} />
      </Suspense>
    </GameBoundary>
  );
}
