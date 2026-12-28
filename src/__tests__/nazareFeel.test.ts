/** What the ride does to the lens and to the clock: the stomach drop, the weight of a turn, the breath held in the tube. */
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { NazareEngine } from '../games/nazare/NazareEngine';
import type { BoardId } from '../games/nazare/quiver';
import { createSurfState } from '../games/nazare/surfPhysics';
import type { SurfCameraMode, SurfEvent, SurfState, SwellPreset } from '../games/nazare/types';
import { REGULAR, attempt, expert, human, mean, type Brain } from './nazarePlayers';
import { PaperRenderer } from './nazarePaper';
import { QUALITY, setStage } from './nazareStage';

// Whole rides are simulated here: on a busy machine that takes longer than the usual five seconds.
vi.setConfig({ testTimeout: 120_000 });
// Let the worker report between tests: it is taken for dead after a minute of silence.
afterEach(() => new Promise((done) => setTimeout(done)));

vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: (await import('./nazarePaper')).PaperRenderer,
}));

beforeAll(setStage);

const FPS = 60;

interface Still {
  ride: SurfState;
  /** Seconds the wave moved on between this frame and the last. */
  step: number;
  fov: number;
  /** Which way the lens points and which way up it is held. */
  gaze: THREE.Quaternion;
  roll: number;
}

interface Shoot {
  swell: SwellPreset;
  camera?: SurfCameraMode;
  board?: BoardId;
  brain?: Brain;
  dir?: 1 | -1;
  seconds?: number;
  /** The device asks for less motion. */
  calm?: boolean;
}

/** Play a wave and keep every frame of it. */
function shoot({ swell, camera = 'chase', board = 'gun', brain = expert(), dir = 1, seconds = 24, calm = false }: Shoot): { stills: Still[]; events: { at: number; event: SurfEvent }[] } {
  Object.assign(window, { matchMedia: (query: string) => ({ matches: calm && query.includes('reduce') }) });
  const stills: Still[] = [];
  const events: { at: number; event: SurfEvent }[] = [];
  const engine = new NazareEngine({
    container: { clientWidth: 1280, clientHeight: 720, append() {} } as unknown as HTMLElement,
    quality: QUALITY,
    session: { swell, weather: 'golden', camera, board, ride: createSurfState(swell, 3, board) },
    events: { onHud: () => undefined, onMoment: (event) => events.push({ at: stills.length, event }), onRideEnd: () => undefined },
  });
  engine.start();
  const paper = PaperRenderer.latest!;
  const player = human(dir, brain, REGULAR, 3);
  let was = 0;
  for (let i = 1; i < seconds * FPS; i += 1) {
    const before = engine.exportSession().ride;
    if (before.phase === 'wipeout' || before.phase === 'complete') break;
    // Players think in steps of the physics, two to a frame.
    player(before);
    Object.assign(engine.controls, { steer: 0, trim: 0, pump: false }, player(before));
    paper.loop!(1000 + (i * 1000) / FPS);
    const { ride } = engine.exportSession();
    const lens = paper.camera!;
    stills.push({ ride, step: ride.t - was, fov: lens.fov, gaze: lens.quaternion.clone(), roll: new THREE.Euler().setFromQuaternion(lens.quaternion, 'YXZ').z });
    was = ride.t;
  }
  engine.dispose();
  return { stills, events };
}

/** How far the picture jumps about, degrees: what is left of each frame once a smooth pan through its neighbours is taken away. */
function tremor(stills: readonly Still[]): number {
  const between = new THREE.Quaternion();
  return mean(stills.slice(2).map((still, i) => THREE.MathUtils.radToDeg(between.slerpQuaternions(stills[i]!.gaze, still.gaze, 0.5).angleTo(stills[i + 1]!.gaze))));
}

const dropping = ({ ride }: Still): boolean => ride.phase === 'drop' && ride.wave.faceU > 0.1 && ride.wave.faceU < 0.55;

describe('the drop', () => {
  it('opens the lens the bigger and faster it is, and never in a jump', () => {
    const [small, big] = (['classic15', 'giant30'] as const).map((swell) => shoot({ swell }).stills);
    const wide = (stills: readonly Still[]): number => {
      const down = stills.filter(dropping);
      expect(down.length).toBeGreaterThan(20);
      return Math.max(...down.map(({ fov }) => fov)) - down[0]!.fov;
    };
    // Thirty metres at seventy-five an hour is a punch; fifteen at fifty is a wave.
    expect(Math.max(...big!.filter(dropping).map(({ ride }) => ride.speedKmh))).toBeGreaterThan(70);
    expect(wide(big!)).toBeGreaterThan(8);
    expect(wide(small!)).toBeLessThan(0.6 * wide(big!));
    for (const stills of [small!, big!]) for (let i = 1; i < stills.length; i += 1) expect(Math.abs(stills[i]!.fov - stills[i - 1]!.fov)).toBeLessThanOrEqual(60 / FPS + 0.02);
  });

  it('shakes the lens, by less than a degree', () => {
    const [small, big] = (['classic15', 'giant30'] as const).map((swell) => tremor(shoot({ swell }).stills.filter(dropping)));
    expect(big!).toBeGreaterThan(1.5 * small!);
    expect(big!).toBeLessThan(1);
  });

  it('leaves nearly all of that out for somebody who has asked for less motion', () => {
    const [full, calm] = [false, true].map((asked) => shoot({ swell: 'giant30', calm: asked }).stills.filter(dropping));
    expect(tremor(calm!)).toBeLessThan(0.55 * tremor(full!));
    expect(Math.max(...calm!.map(({ fov }) => fov))).toBeLessThan(Math.max(...full!.map(({ fov }) => fov)) - 4);
  });
});

describe('a hard turn', () => {
  it.each(['chase', 'barrel'] as const)('leans the %s lens into it, the same either way and never far', (camera) => {
    const [left, right] = ([-1, 1] as const).map((dir) => shoot({ swell: 'nazare22', camera, dir }).stills.filter(({ ride }) => ride.phase === 'riding'));
    const lean = (stills: readonly Still[], sign: number): number => {
      const hard = stills.filter(({ ride }) => ride.carveG * sign > 1.8 && ride.air === 0 && !ride.inBarrel);
      expect(hard.length).toBeGreaterThan(5);
      return mean(hard.map(({ roll }) => roll));
    };
    // Into the turn, whichever way it goes.
    expect(lean(right!, 1)).toBeLessThan(-0.03);
    expect(lean(left!, -1)).toBeGreaterThan(0.03);
    expect(Math.abs(lean(right!, 1) + lean(left!, -1))).toBeLessThan(0.05);
    for (const { roll } of [...left!, ...right!]) expect(Math.abs(roll)).toBeLessThan(0.35);
  });
});

describe('the breath held in the tube', () => {
  const stills: Still[] = [];
  const events: { at: number; event: SurfEvent }[] = [];
  beforeAll(() => {
    const take = shoot({ swell: 'nazare22', brain: attempt('barrelExit'), seconds: 40 });
    stills.push(...take.stills);
    events.push(...take.events);
  });
  const pace = (from: number, frames: number): number => mean(stills.slice(from, from + frames).map(({ step }) => step * FPS));
  const slow = (): number[] => {
    const starts: number[] = [];
    for (let i = 1; i < stills.length; i += 1) if (stills[i]!.step * FPS < 0.7 && stills[i - 1]!.step * FPS >= 0.7) starts.push(i);
    return starts;
  };

  it('slows the world as the lip closes over, and lets it go again within a second or so', () => {
    const first = events.find(({ event }) => event.type === 'barrelEnter')!;
    expect(pace(first.at - 20, 15)).toBeGreaterThan(0.95);
    expect(pace(first.at + 8, 12)).toBeLessThan(0.72);
    // What stays is the slight stretch there has always been in there.
    expect(pace(first.at + 100, 10)).toBeGreaterThan(0.75);
  });

  it('does it for a tube, not for every time the lip brushes past', () => {
    const entries = events.filter(({ event }) => event.type === 'barrelEnter').length;
    const breaths = slow();
    expect(entries).toBeGreaterThan(2);
    expect(breaths.length).toBeGreaterThan(0);
    for (let i = 1; i < breaths.length; i += 1) expect(breaths[i]! - breaths[i - 1]!).toBeGreaterThan(5 * FPS);
  });

  it('bursts back out: wide open and at full speed', () => {
    const out = events.find(({ event }) => event.type === 'barrelExit')!;
    expect(pace(out.at + 5, 20)).toBeGreaterThan(0.95);
    const before = stills[out.at - 1]!.fov;
    expect(Math.max(...stills.slice(out.at, out.at + 25).map(({ fov }) => fov)) - before).toBeGreaterThan(3);
  });
});
