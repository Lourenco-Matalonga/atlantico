/**
 * The surfer is not just in the picture but can be seen: no wave, lip or splash between them and the lens
 * for longer than a blink, in any camera, either way, on any swell and screen, however they let go of the rope.
 */
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { SurfCameraMode, SwellPreset } from '../games/nazare/types';
import { LETTING, NEWCOMER, REGULAR, VETERAN, attempt, expert, human, letting, linker, midFace, obeyOnly, type Brain, type Hands } from './nazarePlayers';
import { SWELL_CONFIGS, waveCrestZ, waveHeight, waveLineX, waveParams, waveWidth } from '../games/nazare/waveMath';
import { FRAME, film, obstacle, setStage } from './nazareStage';

vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: (await import('./nazarePaper')).PaperRenderer,
}));

beforeAll(setStage);
vi.setConfig({ testTimeout: 120_000 });
afterEach(() => new Promise((done) => setTimeout(done)));

const CAMERAS: SurfCameraMode[] = ['chase', 'heli', 'barrel'];
const SWELLS: SwellPreset[] = ['classic15', 'nazare22', 'giant30'];
const SCREENS = [
  { screen: 'desktop', width: 1280, height: 720 },
  { screen: 'phone upright', width: 360, height: 740 },
  { screen: 'phone sideways', width: 740, height: 360 },
];
const SURFERS: { who: string; brain: () => Brain; hands: Hands }[] = [
  { who: 'obeying prompts', brain: () => obeyOnly, hands: NEWCOMER },
  { who: 'expert', brain: expert, hands: VETERAN },
  { who: 'mid-face', brain: () => midFace, hands: NEWCOMER },
  { who: 'linking turns', brain: linker, hands: REGULAR },
  // Up on the lip and over it: the hardest places to film.
  { who: 'chasing airs', brain: () => attempt('air'), hands: REGULAR },
];
/** Look at every third frame. */
const EVERY = 3;
/** Seconds out of sight that anybody would notice, and the longest there may ever be. */
const BLINK = 0.3;
const LONGEST = 0.45;

interface Watch {
  /** Every spell without sight of the surfer, seconds. */
  spells: { seconds: number; where: string }[];
  hidden: number;
  frames: number;
}

function watch(camera: SurfCameraMode, swell: SwellPreset, dir: 1 | -1, screen: (typeof SCREENS)[number], surfer: (typeof SURFERS)[number], when: (typeof LETTING)[number], seed: number): Watch {
  const out: Watch = { spells: [], hidden: 0, frames: 0 };
  let frame = 0;
  let blind = false;
  film({ swell, seed, camera, width: screen.width, height: screen.height, player: letting(when, human(dir, surfer.brain(), surfer.hands, seed)), limit: 50, after: 0.1 }, ({ ride, hidden }) => {
    if (ride.phase !== 'drop' && ride.phase !== 'riding') return;
    frame += 1;
    if (frame % EVERY !== 0) return;
    out.frames += 1;
    const what = hidden();
    if (what !== null) {
      out.hidden += 1;
      if (!blind) out.spells.push({ seconds: 0, where: `${surfer.who}, ${when}, seed ${seed}: ${what} at ${ride.rideTime.toFixed(1)}s, u ${ride.wave.faceU.toFixed(2)}, ${ride.wave.pocket.toFixed(0)}m ahead` });
      out.spells.at(-1)!.seconds += EVERY * FRAME;
    }
    blind = what !== null;
  });
  return out;
}

describe('the line of sight', () => {
  // A surfer in the pocket under a lip that has thrown, eight metres ahead of the foam.
  const p = waveParams(20, SWELL_CONFIGS.nazare22, 3);
  const at = (q: number, u: number, up: number): THREE.Vector3 => {
    const x = waveLineX(p, 1, q);
    const z = waveCrestZ(x) - u * waveWidth(p, q);
    return new THREE.Vector3(x, waveHeight(p, x, z) + up, z);
  };

  it('runs clear down the tube and stops at the curtain, the wall and the splash', () => {
    const surfer = at(8, 0.5, 0.9);
    expect(obstacle(p, at(20, 0.5, 2.5), surfer)).toBeNull();
    expect(obstacle(p, at(8, 1.2, 1.5), surfer)).toBe('lip');
    expect(obstacle(p, new THREE.Vector3(surfer.x, surfer.y + 2, waveCrestZ(surfer.x) + 30), surfer)).toBe('water');
  });
});

describe.each(CAMERAS)('%s camera', (camera) => {
  const reels: Watch[] = [];

  describe.each(SCREENS)('$screen', (screen) => {
    it.each(SWELLS.flatMap((swell) => ([1, -1] as const).map((dir) => ({ swell, dir }))))('$swell ($dir)', ({ swell, dir }) => {
      // Deal the surfers and the ways to let go round, so that every camera meets every one of them.
      const n = SWELLS.indexOf(swell) * 2 + Number(dir < 0) + SCREENS.indexOf(screen) * 6 + CAMERAS.indexOf(camera) * 2;
      const reel = watch(camera, swell, dir, screen, SURFERS[n % SURFERS.length]!, LETTING[(n + Math.floor(n / 4)) % LETTING.length]!, 3 + (n % 11));
      reels.push(reel);
      expect(reel.frames).toBeGreaterThan(20);
      // The lens sets off for the other side of the curtain before the surfer gets there. Even falling through it, or
      // perched on top of it, they are back before anybody has begun to look for them.
      const worst = reel.spells.reduce((a, b) => (b.seconds > a.seconds ? b : a), { seconds: 0, where: '' });
      expect(worst.seconds, worst.where).toBeLessThan(LONGEST);
    });
  });

  it('loses the surfer for no more than a blink', () => {
    const frames = reels.reduce((sum, reel) => sum + reel.frames, 0);
    const hidden = reels.reduce((sum, reel) => sum + reel.hidden, 0);
    expect(hidden / frames).toBeLessThan(0.0125);
    const noticed = reels.filter((reel) => reel.spells.some(({ seconds }) => seconds > BLINK));
    expect(noticed.length, noticed.flatMap((reel) => reel.spells.map(({ where }) => where)).join('\n')).toBeLessThanOrEqual(1);
  });
});
