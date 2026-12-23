/** What the player sees: the surfer has to be in the picture, whatever the camera, the screen and the ride. */
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cueFor } from '../games/nazare/coaching';
import type { SurfCameraMode, SwellPreset } from '../games/nazare/types';
import { REGULAR, attempt, expert, hold, human, linker, mean, midFace, type Brain } from './nazarePlayers';
import { SWELL_CONFIGS, waveHeight, waveParams } from '../games/nazare/waveMath';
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
  /** The same while the wave has them: the lens stands back over the whitewater to keep them in sight. */
  tumbling: number;
  nearest: number;
  /** Least air between the lens and the water. */
  lowest: number;
  /** How fast the picture turned, degrees a second, frame by frame. */
  spin: number[];
  /** Share of the ride with water between the lens and the surfer. Only looked for on the desktop: `nazareSight` does the rest. */
  lost: number | null;
  /** The most the lens zoomed from one frame to the next, degrees. */
  zoom: number;
  /** Frames with a prompt up, and how many of those had the surfer's head behind it. */
  prompted: number;
  covered: number;
}

/** Bottom edge of the prompt on each screen, as a share of the height: `.nz-alert` in nazare.css. */
const PROMPT_ENDS: Record<number, number> = { 720: 0.265, 740: 0.28, 360: 0.247 };

function shoot(camera: SurfCameraMode, width: number, height: number, scene: Scene, dir: 1 | -1, watch: (shown: Shown) => boolean = () => true): Reel {
  const reel: Reel = { seen: new Set(), x: 0, y: 0, smallest: 1, tumbling: 1, nearest: Infinity, lowest: Infinity, spin: [], lost: null, zoom: 0, prompted: 0, covered: 0 };
  const now = new THREE.Vector3();
  const before = new THREE.Vector3();
  let riding = 0;
  let lost = 0;
  let fov = 0;
  film({ swell: scene.swell, seed: 3, camera, width, height, player: human(dir, scene.brain(), REGULAR, 3), limit: scene.limit ?? 26 }, (shown) => {
    if (!watch(shown)) return;
    const { ride } = shown;
    reel.seen.add(ride.inBarrel ? 'barrel' : ride.lipPlay === 'none' ? ride.phase : ride.lipPlay);
    reel.x = Math.max(reel.x, Math.abs(shown.x));
    reel.y = Math.max(reel.y, Math.abs(shown.y));
    if (ride.phase === 'wipeout') reel.tumbling = Math.min(reel.tumbling, shown.size);
    else reel.smallest = Math.min(reel.smallest, shown.size);
    reel.nearest = Math.min(reel.nearest, shown.far);
    reel.lowest = Math.min(reel.lowest, shown.clear);
    shown.camera.getWorldDirection(now);
    if (before.lengthSq() > 0) reel.spin.push(THREE.MathUtils.radToDeg(now.angleTo(before)) / FRAME);
    before.copy(now);
    // Changing swell or camera is a cut. So is the first frame.
    if (fov > 0) reel.zoom = Math.max(reel.zoom, Math.abs(shown.camera.fov - fov));
    fov = shown.camera.fov;
    if (shown.hud?.warning) {
      reel.prompted += 1;
      const head = 0.5 - (shown.y + 0.7 * shown.size) / 2;
      // Nine pixels a letter and some padding, about the middle of the screen.
      const half = 0.5 * (9 * cueFor(shown.hud.warning, shown.hud.direction, width < 1000).text.length + 60);
      if (head < PROMPT_ENDS[height]! && (Math.abs(shown.x) * width) / 2 < half) reel.covered += 1;
    }
    if (ride.phase !== 'riding' || width < 1000) return;
    riding += 1;
    lost += Number(shown.hidden() !== null);
  });
  reel.spin.sort((a, b) => a - b);
  if (riding > 0) reel.lost = lost / riding;
  return reel;
}

describe.each([
  // The helicopter is meant to show the size of the wave; the chase camera, the surfer.
  { camera: 'chase', size: 0.05, lost: 0.04 },
  { camera: 'heli', size: 0.035, lost: 0.04 },
] as const)('$camera camera', ({ camera, size, lost }) => {
  const reels: Reel[] = [];

  describe.each(SCREENS)('$screen', ({ width, height }) => {
    it.each(SCENES.map((scene, i) => ({ ...scene, scene, dir: (i + Number(camera === 'heli') + Number(width === 740)) % 2 ? (-1 as const) : (1 as const) })))('$name ($dir)', ({ scene, dir }) => {
      const reel = shoot(camera, width, height, scene, dir);
      reels.push(reel);
      expect(reel.x).toBeLessThan(0.55);
      expect(reel.y).toBeLessThan(0.5);
      expect(reel.smallest).toBeGreaterThan(size);
      expect(reel.tumbling).toBeGreaterThan(0.8 * size);
      expect(reel.nearest).toBeGreaterThan(2.8);
      // Never under water, not even in the worst of a wipeout.
      expect(reel.lowest).toBeGreaterThan(0.3);
      // It follows, it does not cut or whip round.
      expect(reel.spin[Math.floor(reel.spin.length * 0.99)]).toBeLessThan(240);
      expect(reel.spin.at(-1)).toBeLessThan(400);
      // A bump of the lens on impact is a push, not a jump cut.
      expect(reel.zoom).toBeLessThan(2.2);
      // Prompts go above the surfer, not over them.
      expect(reel.covered).toBeLessThanOrEqual(0.02 * reel.prompted);
    });
  });

  it('was put to the test by all of that, and kept the surfer in view', () => {
    const seen = new Set(reels.flatMap((reel) => [...reel.seen]));
    expect([...seen]).toEqual(expect.arrayContaining(['tow', 'drop', 'riding', 'barrel', 'floater', 'air', 'wipeout', 'complete']));
    expect(mean(reels.filter((reel) => reel.lost !== null).map((reel) => reel.lost!))).toBeLessThan(lost);
  });
});

describe('camera behind the board', () => {
  it.each([1, -1] as const)('rides at the surfer\'s heels and steps back once they are off it (%i)', (dir) => {
    const scene = { ...SCENES[2]!, limit: 65 };
    let nearest = Infinity;
    let farthest = 0;
    const after = shoot('barrel', 1280, 720, scene, dir, ({ ride, far }) => {
      if (ride.phase === 'wipeout' || ride.phase === 'complete') return true;
      if (ride.phase === 'riding') {
        nearest = Math.min(nearest, far);
        farthest = Math.max(farthest, far);
      }
      return false;
    });
    // Close enough to be in the tube with them, far enough to see all of them: it used to sit on the
    // helmet, where the player saw a pair of gloves and never the surfer.
    expect(nearest).toBeGreaterThan(1.8);
    expect(farthest).toBeLessThan(6);
    expect(after.seen.size).toBe(1);
    expect(after.x).toBeLessThan(0.55);
    expect(after.y).toBeLessThan(0.5);
    expect(after.lowest).toBeGreaterThan(0.3);
  });
});

describe('left and right', () => {
  const up = new THREE.Vector3();
  it.each((['chase', 'barrel', 'heli'] as const).flatMap((camera) => ([1, -1] as const).map((dir) => ({ camera, dir }))))('mean what the picture shows ($camera, $dir)', ({ camera, dir }) => {
    let frames = 0;
    let agreed = 0;
    film({ swell: 'nazare22', seed: 5, camera, width: 1280, height: 720, player: human(dir, linker(), REGULAR, 5), limit: 30, after: 0.1 }, (shown) => {
      const { ride, hud, camera: lens } = shown;
      if (ride.phase !== 'riding' || ride.rideTime < 1.5 || !hud) return;
      // Five metres up the wave from the surfer: the side to steer for to climb.
      const sea = waveParams(ride.t, SWELL_CONFIGS[ride.swell], ride.waveSeed);
      up.set(ride.x, waveHeight(sea, ride.x, ride.z + 5), ride.z + 5).applyMatrix4(lens.matrixWorldInverse);
      const x = up.x / (Math.max(-up.z, 1e-3) * Math.tan((lens.fov * Math.PI) / 360) * lens.aspect);
      const side = x > shown.x ? 'right' : 'left';
      frames += 1;
      // The arrow on every prompt, the glow, the telemetry and the marker on the pocket bar all hang on these two.
      if (hud.direction === side && hud.bar.surfer > 0.5 === (side === 'right')) agreed += 1;
    });
    expect(frames).toBeGreaterThan(60);
    expect(agreed / frames).toBeGreaterThan(0.97);
  });
});
