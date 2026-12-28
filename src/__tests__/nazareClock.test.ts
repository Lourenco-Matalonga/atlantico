/** Stopping the game stops all of it, and it goes on from exactly there. */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { NazareEngine } from '../games/nazare/NazareEngine';
import { createSurfState } from '../games/nazare/surfPhysics';
import type { NazareHudSnapshot, RideSummary, SurfPhase } from '../games/nazare/types';
import { PaperRenderer } from './nazarePaper';
import { QUALITY, setStage } from './nazareStage';

// Whole rides are simulated here: on a busy machine that takes longer than the usual five seconds.
vi.setConfig({ testTimeout: 60_000 });

vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: (await import('./nazarePaper')).PaperRenderer,
}));

beforeAll(setStage);

interface Game {
  engine: NazareEngine;
  hud(): NazareHudSnapshot;
  ends: RideSummary[];
  /** Draw frames for this many seconds. */
  run(seconds: number): void;
  /** Time goes by with nothing drawn, as in a tab nobody is looking at. */
  sleep(seconds: number): void;
}

function play(): Game {
  let hud: NazareHudSnapshot | null = null;
  const ends: RideSummary[] = [];
  const engine = new NazareEngine({
    container: { clientWidth: 1280, clientHeight: 720, append() {} } as unknown as HTMLElement,
    quality: QUALITY,
    session: { swell: 'nazare22', weather: 'golden', camera: 'chase', board: 'gun', ride: createSurfState('nazare22', 3) },
    events: { onHud: (next) => (hud = next), onMoment: () => undefined, onRideEnd: (end) => ends.push(end) },
  });
  engine.start();
  const { loop } = PaperRenderer.latest!;
  let now = 1000;
  const run = (seconds: number): void => {
    for (let i = 0; i < seconds * 60; i += 1) loop!((now += 1000 / 60));
  };
  run(0.1);
  return { engine, hud: () => hud!, ends, run, sleep: (seconds) => (now += seconds * 1000) };
}

function until(game: Game, phase: SurfPhase): void {
  for (let i = 0; i < 600 && game.engine.phase !== phase; i += 1) game.run(0.1);
  expect(game.engine.phase).toBe(phase);
}

describe('pause', () => {
  it.each(['tow', 'drop', 'riding', 'wipeout'] as const)('holds everything still during the %s, however long it lasts', (phase) => {
    const game = play();
    if (phase !== 'tow') {
      until(game, 'tow');
      game.run(4);
      game.engine.dropIn(1);
      until(game, phase);
    }
    game.run(0.2);
    game.engine.setPaused(true);
    const before = structuredClone(game.engine.exportSession().ride);
    game.run(3);
    game.sleep(600);
    game.run(1);
    expect(game.engine.exportSession().ride).toEqual(before);
    expect(game.engine.phaseTime).toBe(before.phaseTime);
    game.engine.setPaused(false);
    game.run(1 / 60);
    // No catching up on the ten minutes: the next frame is one frame later.
    expect(game.engine.exportSession().ride.t - before.t).toBeLessThan(0.05);
    game.run(0.5);
    // Slow motion for a wipeout, but moving again.
    expect(game.engine.exportSession().ride.t).toBeGreaterThan(before.t + 0.25);
    game.engine.dispose();
  });

  it('keeps the scorecard waiting: its delay runs on the clock of the game', () => {
    const game = play();
    game.engine.dropIn(1);
    until(game, 'wipeout');
    expect(game.ends).toHaveLength(1);
    game.run(0.3);
    game.engine.setPaused(true);
    game.sleep(30);
    game.run(5);
    expect(game.hud().phaseTime).toBeLessThan(0.6);
    game.engine.setPaused(false);
    game.run(1.5);
    expect(game.hud().phaseTime).toBeGreaterThan(1.35);
    expect(game.ends).toHaveLength(1);
    game.engine.dispose();
  });
});
