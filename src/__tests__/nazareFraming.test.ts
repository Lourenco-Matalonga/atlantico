/** What the player sees: the surfer has to be in the picture, whatever the camera, the screen and the ride. */
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { SurfCameraMode, SwellPreset } from '../games/nazare/types';
import { REGULAR, attempt, expert, hold, human, linker, mean, midFace, type Brain } from './nazarePlayers';
import { FRAME, film, setStage, type Shown } from './nazareStage';

vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: (await import('./nazarePaper')).PaperRenderer,
}));

beforeAll(setStage);
vi.setConfig({ testTimeout: 60_000 });
// Vitest wants to hear from its worker now and then.
afterEach(() => new Promise((done) => setTimeout(done)));

interface Scene {
  name: string;
  brain: () => Brain;
  swell: SwellPreset;
  /** Seconds to watch, unless it is over sooner. */
  limit?: number;
}

/** Every way to get the surfer somewhere awkward: against the lip, on top of it, over it, under it, and in the soup. */
const SCENES: Scene[] = [
  { name: 'against the lip', brain: () => hold({ side: 1 }), swell: 'giant30' },
  { name: 'mid-face', brain: () => midFace, swell: 'classic15' },
  { name: 'turn after turn', brain: linker, swell: 'nazare22' },
  { name: 'everything', brain: expert, swell: 'giant30' },
  { name: 'through the barrel', brain: () => attempt('barrelExit'), swell: 'nazare22', limit: 65 },
  { name: 'over the lip', brain: () => attempt('floater'), swell: 'classic15' },
  { name: 'airs', brain: () => attempt('air'), swell: 'nazare22' },
];

const SCREENS = [
  { screen: 'desktop', width: 1280, height: 720 },
  { screen: 'phone upright', width: 360, height: 740 },
  { screen: 'phone sideways', width: 740, height: 360 },
];

interface Reel {
  seen: Set<string>;
  /** Farthest the surfer ever got from the middle of the picture. 1 is the edge. */
  x: number;
  y: number;
  smallest: number;
  nearest: number;
  /** Least air between the lens and the water. */
  lowest: number;
  /** How fast the picture turned, degrees a second, frame by frame. */
  spin: number[];
  /** Share of the ride with water between the lens and the surfer. Only looked for on the desktop. */
  lost: number | null;
}

function shoot(camera: SurfCameraMode, width: number, height: number, scene: Scene, dir: 1 | -1, watch: (shown: Shown) => boolean = () => true): Reel {
  const reel: Reel = { seen: new Set(), x: 0, y: 0, smallest: 1, nearest: Infinity, lowest: Infinity, spin: [], lost: null };
  const now = new THREE.Vector3();
  const before = new THREE.Vector3();
  let riding = 0;
  let lost = 0;
  film({ swell: scene.swell, seed: 3, camera, width, height, player: human(dir, scene.brain(), REGULAR, 3), limit: scene.limit ?? 26 }, (shown) => {
    if (!watch(shown)) return;
    const { ride } = shown;
    reel.seen.add(ride.inBarrel ? 'barrel' : ride.lipPlay === 'none' ? ride.phase : ride.lipPlay);
    reel.x = Math.max(reel.x, Math.abs(shown.x));
    reel.y = Math.max(reel.y, Math.abs(shown.y));
    reel.smallest = Math.min(reel.smallest, shown.size);
    reel.nearest = Math.min(reel.nearest, shown.far);
    reel.lowest = Math.min(reel.lowest, shown.clear);
    shown.camera.getWorldDirection(now);
    if (before.lengthSq() > 0) reel.spin.push(THREE.MathUtils.radToDeg(now.angleTo(before)) / FRAME);
    before.copy(now);
    if (ride.phase !== 'riding' || width < 1000) return;
    riding += 1;
    lost += Number(shown.hidden());
  });
  reel.spin.sort((a, b) => a - b);
  if (riding > 0) reel.lost = lost / riding;
  return reel;
}

describe.each([
  // The helicopter is meant to show the size of the wave; the chase camera, the surfer.
  { camera: 'chase', size: 0.05, lost: 0.1 },
  { camera: 'heli', size: 0.035, lost: 0.2 },
] as const)('$camera camera', ({ camera, size, lost }) => {
  const reels: Reel[] = [];

  describe.each(SCREENS)('$screen', ({ width, height }) => {
    it.each(SCENES.map((scene, i) => ({ ...scene, scene, dir: (i + Number(camera === 'heli') + Number(width === 740)) % 2 ? (-1 as const) : (1 as const) })))('$name ($dir)', ({ scene, dir }) => {
      const reel = shoot(camera, width, height, scene, dir);
      reels.push(reel);
      expect(reel.x).toBeLessThan(0.55);
      expect(reel.y).toBeLessThan(0.5);
      expect(reel.smallest).toBeGreaterThan(size);
      expect(reel.nearest).toBeGreaterThan(2.8);
      // Never under water, not even in the worst of a wipeout.
      expect(reel.lowest).toBeGreaterThan(0.3);
      // It follows, it does not cut or whip round.
      expect(reel.spin[Math.floor(reel.spin.length * 0.99)]).toBeLessThan(240);
      expect(reel.spin.at(-1)).toBeLessThan(400);
    });
  });

  it('was put to the test by all of that, and kept the surfer in view', () => {
    const seen = new Set(reels.flatMap((reel) => [...reel.seen]));
    expect([...seen]).toEqual(expect.arrayContaining(['tow', 'drop', 'riding', 'barrel', 'floater', 'air', 'wipeout', 'complete']));
    expect(mean(reels.filter((reel) => reel.lost !== null).map((reel) => reel.lost!))).toBeLessThan(lost);
  });
});

describe('camera on the board', () => {
  it.each([1, -1] as const)('rides with the surfer and steps back once they are off it (%i)', (dir) => {
    const scene = { ...SCENES[2]!, limit: 65 };
    let attached = 0;
    const after = shoot('barrel', 1280, 720, scene, dir, ({ ride, far }) => {
      if (ride.phase === 'wipeout' || ride.phase === 'complete') return true;
      attached = Math.max(attached, far);
      return false;
    });
    expect(attached).toBeLessThan(2);
    expect(after.seen.size).toBe(1);
    expect(after.x).toBeLessThan(0.55);
    expect(after.y).toBeLessThan(0.5);
    expect(after.lowest).toBeGreaterThan(0.3);
  });
});
