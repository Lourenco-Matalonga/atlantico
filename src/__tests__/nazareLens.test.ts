import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Atmosphere } from '../games/nazare/atmosphere';
import { LensWater, WetLens } from '../games/nazare/lens';
import { createRandom } from '../games/nazare/noiseTexture';
import { PaperRenderer } from './nazarePaper';

const STEP = 1 / 60;
const WIDE = 16 / 9;
const water = (seed = 1): LensWater => new LensWater(72, createRandom(seed));
const run = (lens: LensWater, seconds: number, aspect = WIDE, downX = 0, downY = -1, gust = 0.8): void => {
  for (let t = 0; t < seconds; t += STEP) lens.update(STEP, aspect, downX, downY, gust);
};
const on = (lens: LensWater): LensWater['beads'] => lens.beads.filter((bead) => bead.r > 0);

describe('water on the lens', () => {
  it('starts dry, gets wet, and is dry again before the next wave', () => {
    const lens = water();
    expect(lens.wet).toBe(false);
    lens.splash(1, WIDE);
    expect(lens.film).toBe(1);
    expect(on(lens).length).toBeGreaterThan(30);
    run(lens, 0.9);
    // The sheet is gone within a second: nobody rides blind.
    expect(lens.film).toBeLessThan(0.12);
    run(lens, 14);
    expect(lens.film).toBe(0);
    expect(on(lens).length).toBeLessThan(4);
    lens.clear();
    expect(lens.wet).toBe(false);
  });

  it('runs down the glass, whichever way down is, and only the heavy beads run', () => {
    for (const [downX, downY] of [[0, -1], [0.5, -Math.sqrt(0.75)], [-0.5, -Math.sqrt(0.75)]] as const) {
      const lens = water(4);
      lens.splash(1, WIDE);
      const start = on(lens).map((bead) => ({ bead, x: bead.x, y: bead.y, heavy: bead.r > 0.03, seed: bead.seed }));
      run(lens, 0.7, WIDE, downX, downY, 0);
      const way = start
        .filter(({ bead, seed }) => bead.r > 0 && bead.seed === seed)
        .map(({ bead, x, y, heavy }) => ({ heavy, ran: (bead.x - x) * downX + (bead.y - y) * downY }));
      const heavy = way.filter((w) => w.heavy);
      expect(heavy.length).toBeGreaterThan(2);
      expect(Math.min(...heavy.map((w) => w.ran))).toBeGreaterThan(0.01);
      expect(Math.max(...way.filter((w) => !w.heavy).map((w) => Math.abs(w.ran)))).toBeLessThan(Math.max(...heavy.map((w) => w.ran)));
    }
  });

  it('never puts a big bead in front of the surfer, wide or upright', () => {
    for (const aspect of [WIDE, 740 / 360, 360 / 740]) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const lens = water(seed);
        lens.splash(1, aspect);
        for (const bead of on(lens)) {
          if (Math.hypot(bead.x / Math.max(aspect, 0.7), bead.y) < 0.3) expect(bead.r).toBeLessThan(0.008);
        }
      }
    }
  });

  it('keeps every bead a finite, sensible size however long it rains', () => {
    const lens = water(9);
    let biggest = 0;
    let broken = 0;
    for (let i = 0; i < 3000; i += 1) {
      lens.speckle(40, WIDE, STEP);
      if (i % 400 === 0) lens.splash(0.8, WIDE);
      lens.update(STEP, WIDE, 0.2, -0.98, 1);
      for (const bead of lens.beads) {
        if (!Number.isFinite(bead.x + bead.y + bead.r + bead.tail)) broken += 1;
        biggest = Math.max(biggest, bead.r);
      }
    }
    expect(broken).toBe(0);
    expect(biggest).toBeLessThanOrEqual(0.05);
  });

  it('takes a copy of the picture only while there is water to look through, and never on the weakest machines', () => {
    const env = new Atmosphere(new THREE.Scene(), new THREE.Texture(), 'golden', 0).uniforms;
    for (const refract of [true, false]) {
      const paper = new PaperRenderer();
      let copies = 0;
      let passes = 0;
      const renderer = Object.assign(paper, {
        copyFramebufferToTexture: () => void (copies += 1),
        render: () => void (passes += 1),
      }) as unknown as THREE.WebGLRenderer;
      const lens = new WetLens(env, 28, refract);
      lens.update(STEP, WIDE, 0, 0.5);
      lens.render(renderer);
      expect([copies, passes]).toEqual([0, 0]);
      lens.splash(1);
      lens.update(STEP, WIDE, 0.1, 0.5);
      lens.render(renderer);
      expect([copies, passes]).toEqual([refract ? 1 : 0, 1]);
      // The engine clears the picture before the next frame, not the lens.
      expect(renderer.autoClear).toBe(true);
      lens.dispose();
    }
  });
});
