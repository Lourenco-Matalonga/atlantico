import { describe, expect, it } from 'vitest';
import {
  IDLE_INPUT,
  SURF_STEP,
  climbOf,
  createSurfState,
  stepSurf,
  summarizeRide,
} from '../games/nazare/surfPhysics';
import type { SurfEvent, SurfState, SwellConfig, SwellPreset } from '../games/nazare/types';
import { applyWaveParams, createWaveUniforms } from '../games/nazare/waterShader';
import { WAVE_GLSL, WAVE_UNIFORM_GLSL } from '../games/nazare/waveGlsl';
import {
  PEAK_BREAKS_AT,
  SWELL_CONFIGS,
  SWELL_ORDER,
  breakLeftX,
  breakRightX,
  breakingSpeed,
  clamp,
  describeWave,
  lipThrow,
  mix,
  peakX,
  sampleLip,
  sampleWave,
  sampleWaveAt,
  smoothstep,
  waveCharacter,
  waveCrestZ,
  waveHeight,
  waveLineX,
  waveParams,
  wavePocket,
} from '../games/nazare/waveMath';
import { SIDES, dropped, ended, run, take, type Bot, type Dir } from './nazareBots';

/** Well after the peak has thrown: two walls, whitewater between them. */
const T = 14;
const { classic15, nazare22, giant30 } = SWELL_CONFIGS;
const KNOWN_WAVE = { height: 0.9957524339528755, slab: 0.4174063140526414 };

/** Point on wall `dir`: `q` metres ahead of the break, `u` from crest (0) to trough (1). */
function wallPoint(swell: SwellConfig, dir: Dir, q: number, u: number, t = T) {
  const p = waveParams(t, swell);
  const x = waveLineX(p, dir, q);
  return sampleWaveAt(p, x, waveCrestZ(x) - u * swell.faceWidth);
}

/** Tallest trough-to-crest height anywhere on the unbroken part of wall `dir`. */
function measuredFace(swell: SwellConfig, dir: Dir): number {
  const p = waveParams(T, swell);
  let tallest = 0;
  for (let q = 10; q <= 60; q += 5) {
    const x = waveLineX(p, dir, q);
    let hi = -Infinity;
    let lo = Infinity;
    for (let d = -swell.faceWidth * 0.4; d < swell.faceWidth * 1.7; d += 0.25) {
      const h = waveHeight(p, x, waveCrestZ(x) - d);
      hi = Math.max(hi, h);
      lo = Math.min(lo, h);
    }
    tallest = Math.max(tallest, hi - lo);
  }
  return tallest;
}

const barrels = (events: SurfEvent[]) => events.filter((e) => e.type === 'barrelExit');

describe('the A-frame', () => {
  it('stands 15, 22 and 30 metres from trough to crest on both walls', () => {
    for (const id of SWELL_ORDER) {
      const target = SWELL_CONFIGS[id].faceHeight;
      for (const [dir] of SIDES) expect(Math.abs(measuredFace(SWELL_CONFIGS[id], dir) - target) / target).toBeLessThan(0.05);
    }
  });

  it('is one unbroken peak on the rope, then peels away both ways and never backwards', () => {
    for (const id of SWELL_ORDER) {
      const swell = SWELL_CONFIGS[id];
      const early = waveParams(0, swell);
      expect(wavePocket(early, peakX(early))).toBeGreaterThan(50);
      expect(Math.abs(peakX(early))).toBeLessThan(15);
      for (let x = -200; x <= 200; x += 20) expect(sampleWaveAt(early, x, waveCrestZ(x) - 10).foamIntensity).toBe(0);

      const right: number[] = [];
      const left: number[] = [];
      for (let t = 0; t < 50; t += 0.5) {
        right.push((breakRightX(t + 0.01, swell) - breakRightX(t - 0.01, swell)) / 0.02);
        left.push(-(breakLeftX(t + 0.01, swell) - breakLeftX(t - 0.01, swell)) / 0.02);
        expect(right.at(-1)).toBeCloseTo(breakingSpeed(t, swell, 'right'), 3);
        expect(left.at(-1)).toBeCloseTo(breakingSpeed(t, swell, 'left'), 3);
      }
      for (const speeds of [right, left]) {
        expect(Math.min(...speeds)).toBeGreaterThan(0.8 * swell.peelSpeed);
        expect(Math.max(...speeds)).toBeGreaterThan(1.08 * swell.peelSpeed);
      }
      // The two walls section independently.
      expect(right.some((v, i) => Math.abs(v - left[i]!) > 0.05 * swell.peelSpeed)).toBe(true);
    }
  });

  it('measures the pocket the same way on both sides of the peak', () => {
    for (const t of [2, PEAK_BREAKS_AT, 9, 30]) {
      const p = waveParams(t, nazare22);
      const floor = wavePocket(p, peakX(p));
      for (const [dir, side] of SIDES) {
        for (const q of [floor + 1, floor + 12, floor + 90]) {
          const x = waveLineX(p, dir, q);
          expect(wavePocket(p, x)).toBeCloseTo(q, 6);
          expect(sampleWaveAt(p, x, 0).side).toBe(side);
        }
      }
      for (let d = 0; d < 300; d += 25) expect(wavePocket(p, peakX(p) + d)).toBeCloseTo(wavePocket(p, peakX(p) - d), 6);
    }
  });

  it('is whitewater in the middle and clean water ahead of both breaking points', () => {
    for (const id of SWELL_ORDER) {
      const swell = SWELL_CONFIGS[id];
      const p = waveParams(T, swell);
      const middle = peakX(p);
      expect(sampleWaveAt(p, middle, waveCrestZ(middle) - 0.5 * swell.faceWidth).foamIntensity).toBeGreaterThan(0.95);
      for (const [dir] of SIDES) {
        expect(wallPoint(swell, dir, -30, 0.5).foamIntensity).toBeGreaterThan(0.95);
        expect(wallPoint(swell, dir, 12, 0.5).foamIntensity).toBe(0);
        expect(wallPoint(swell, dir, 120, 0.5).foamIntensity).toBe(0);
      }
    }
  });

  it('climbs smoothly from trough to crest, steepest near the top', () => {
    for (const id of SWELL_ORDER) {
      const swell = SWELL_CONFIGS[id];
      for (const [dir] of SIDES) {
        let last = -Infinity;
        for (let u = 1; u >= 0.06; u -= 0.02) {
          const s = wallPoint(swell, dir, 45, u);
          expect(s.height).toBeGreaterThan(last - 0.05);
          // No cliffs between neighbouring samples: the board never teleports.
          if (last > -Infinity) expect(s.height - last).toBeLessThan(swell.faceHeight * 0.09);
          last = s.height;
        }
        expect(wallPoint(swell, dir, 45, 0.15).slope).toBeGreaterThan(0.85);
        expect(wallPoint(swell, dir, 45, 0.15).slope).toBeGreaterThan(1.8 * wallPoint(swell, dir, 45, 0.7).slope);
      }
    }
    expect(wallPoint(giant30, 1, 45, 0.15).slope).toBeGreaterThan(wallPoint(classic15, 1, 45, 0.15).slope);
  });

  it('returns unit normals that agree with the gradient, with no crease at the peak', () => {
    for (const id of SWELL_ORDER) {
      for (const t of [3, PEAK_BREAKS_AT, T]) {
        const p = waveParams(t, SWELL_CONFIGS[id]);
        for (let x = -400; x < 400; x += 37) {
          for (let z = -160; z < 200; z += 23) {
            const s = sampleWaveAt(p, x, z);
            expect(Math.hypot(s.nx, s.ny, s.nz)).toBeCloseTo(1, 6);
            expect(s.ny).toBeGreaterThan(0);
            expect(-s.nx / s.ny).toBeCloseTo(s.gradX, 6);
            expect(-s.nz / s.ny).toBeCloseTo(s.gradZ, 6);
          }
        }
        const z = waveCrestZ(peakX(p)) - 10;
        const beside = (d: number): number => sampleWaveAt(p, peakX(p) + d, z).gradX;
        expect(Math.abs(beside(0.5) - beside(-0.5))).toBeLessThan(0.5);
      }
    }
  });

  it('opens a tube with headroom just ahead of each breaking point, and nowhere else', () => {
    for (const id of SWELL_ORDER) {
      const swell = SWELL_CONFIGS[id];
      const p = waveParams(T, swell);
      for (const [dir] of SIDES) {
        const deep = wallPoint(swell, dir, 6, 0.4);
        expect(deep.inBarrelZone).toBe(true);
        expect(deep.barrelDepth).toBeGreaterThan(0.9);
        expect(deep.lipOverhang).toBeGreaterThan(swell.faceWidth * 0.5);
        const x = waveLineX(p, dir, 7);
        const roof = sampleLip(p, x, 0.42 / 0.64);
        expect(roof.y - waveHeight(p, x, roof.z)).toBeGreaterThan(2.8);
        for (const [q, u] of [
          [70, 0.4],
          [-25, 0.4],
          [6, 1.2],
          [6, -0.2],
        ] as const) {
          expect(wallPoint(swell, dir, q, u).inBarrelZone).toBe(false);
        }
      }
    }
  });

  it('dies in the channel at either end of the canyon', () => {
    const p = waveParams(40, nazare22);
    for (const [dir] of SIDES) {
      const end = dir * (nazare22.rideLength + 200);
      expect(sampleWaveAt(p, end, waveCrestZ(end) - 12).localFaceHeight).toBeLessThan(5);
    }
  });
});

describe('GPU twin', () => {
  type Fn1 = (a: number) => number;
  type Fn2 = (a: number, b: number) => number;
  interface Gpu {
    waveHeight: Fn2;
    waveFoam: Fn2;
    waveLineX: Fn2;
    lipHeightAt: Fn2;
    lipOut: Fn2;
    lipThrow: Fn1;
    waveCrestZ: Fn1;
    wavePocket: Fn1;
  }

  /** WAVE_GLSL is scalar and branch-free, so it is one keyword swap away from JavaScript. */
  function compile(preset: SwellPreset, t: number, seed: number) {
    const p = waveParams(t, SWELL_CONFIGS[preset], seed);
    // Through the real hand-over, so a number the engine forgets to pass on is caught here.
    const uniforms = createWaveUniforms();
    applyWaveParams(uniforms, p);
    const source = WAVE_GLSL.replace(/float (\w+)\(([^)]*)\) \{/g, (_, name: string, args: string) => {
      return `function ${name}(${args.replace(/float /g, '')}) {`;
    }).replace(/\bfloat (\w+) =/g, 'let $1 =');
    const scope: Record<string, unknown> = {
      ...Object.fromEntries(Object.entries(uniforms).map(([name, uniform]) => [name, (uniform as { value: number }).value])),
      clamp,
      mix,
      smoothstep,
      sin: Math.sin,
      exp: Math.exp,
      sqrt: Math.sqrt,
      pow: Math.pow,
      abs: Math.abs,
      min: Math.min,
      max: Math.max,
    };
    const build = new Function(
      ...Object.keys(scope),
      `${source}; return { waveHeight, waveFoam, waveCrestZ, wavePocket, waveLineX, lipHeightAt, lipOut, lipThrow };`,
    ) as (...values: unknown[]) => Gpu;
    return { p, gpu: build(...Object.values(scope)) };
  }

  /** The textbook wave, and a few very different ones. */
  const SEEDS = [0, 3, 8, 21, 4711];

  it('hands the GPU every number the wave is made of', () => {
    const declared = [...WAVE_UNIFORM_GLSL.matchAll(/uniform float (\w+);/g)].map(([, name]) => name).sort();
    expect(Object.keys(createWaveUniforms()).sort()).toEqual(declared);
    const p = waveParams(T, nazare22, 5);
    const uniforms = createWaveUniforms();
    applyWaveParams(uniforms, p);
    const sent = Object.values(uniforms).map((uniform) => (uniform as { value: number }).value);
    // `faceScale` only feeds the HUD and `section` only the surfer: neither moves water.
    for (const [key, value] of Object.entries(p)) if (key !== 'faceScale' && key !== 'section') expect(sent, key).toContain(value);
  });

  it('displaces the ocean exactly where the physics thinks it is, across the whole A-frame of any wave', () => {
    for (const preset of SWELL_ORDER) {
      for (const [t, seed] of [0, 6.5, 9, 21, 44].flatMap((time, i) => [[time, 0], [time, SEEDS[i % SEEDS.length]!], [time, 100 + i]] as const)) {
        const { p, gpu } = compile(preset, t, seed);
        for (let x = -900; x <= 900; x += 47) {
          expect(gpu.waveCrestZ(x)).toBeCloseTo(waveCrestZ(x), 9);
          expect(gpu.wavePocket(x)).toBeCloseTo(wavePocket(p, x), 9);
          for (let z = -120; z < 300; z += 17) {
            const s = sampleWaveAt(p, x, z);
            expect(gpu.waveHeight(x, z)).toBeCloseTo(s.height, 9);
            expect(gpu.waveFoam(x, z)).toBeCloseTo(s.foamIntensity, 9);
          }
        }
      }
    }
  });

  it('throws both lips exactly where the physics feels them', () => {
    for (const preset of SWELL_ORDER) {
      for (const [t, seed] of [6.5, 9, 21].flatMap((time) => SEEDS.map((n) => [time, n] as const))) {
        const { p, gpu } = compile(preset, t, seed);
        for (const [dir] of SIDES) {
          for (let q = -30; q <= 90; q += 6) {
            const x = waveLineX(p, dir, q);
            expect(gpu.waveLineX(dir, q)).toBeCloseTo(x, 9);
            for (const s of [0, 0.4, 1]) {
              const lip = sampleLip(p, x, s);
              expect(gpu.lipHeightAt(x, s)).toBeCloseTo(lip.y, 9);
              expect(gpu.waveCrestZ(x) - gpu.lipOut(x, s)).toBeCloseTo(lip.z, 9);
            }
          }
          expect(gpu.lipThrow(waveLineX(p, dir, 120))).toBe(0);
        }
        // Once the peak has gone, each wall carries its own full lip.
        if (t > PEAK_BREAKS_AT) for (const [dir] of SIDES) expect(gpu.lipThrow(waveLineX(p, dir, 4))).toBeGreaterThan(0.95);
      }
    }
  });
});

describe('the set', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1);

  it('names every wave, and always the same way', () => {
    const names = new Set<string>();
    for (let seed = 0; seed < 200; seed += 1) {
      expect(describeWave(seed)).toBe(describeWave(seed));
      names.add(describeWave(seed));
    }
    expect(names.size).toBeGreaterThan(5);
  });

  it('closes the tube: a fully thrown lip comes all the way down to the water on any wave', () => {
    for (const seed of [0, 3, 8, 21]) {
      for (const dir of [-1, 1]) {
        const p = waveParams(20, SWELL_CONFIGS.nazare22, seed);
        const x = waveLineX(p, dir, 2);
        expect(lipThrow(p, x)).toBeCloseTo(1, 5);
        const tip = sampleLip(p, x, 1);
        expect(tip.y).toBeCloseTo(waveHeight(p, x, tip.z), 1);
        // ...and leaves room to stand up in on the way.
        const middle = sampleLip(p, x, 0.7);
        expect(middle.y - waveHeight(p, x, middle.z)).toBeGreaterThan(5);
      }
    }
  });

  it('makes wave zero the textbook wave', () => {
    expect(waveCharacter(0)).toMatchObject({ height: 1, hollow: 1, slab: 0, bowl: 0, wind: 1, phase: 0 });
    expect(waveParams(T, nazare22)).toEqual(waveParams(T, nazare22, 0));
  });

  it('rolls the same wave for the same number, in any order, and never two alike in a row', () => {
    const first = seeds.map((seed) => ({ ...waveCharacter(seed) }));
    const again = [...seeds].reverse().map((seed) => ({ ...waveCharacter(seed) })).reverse();
    expect(again).toEqual(first);
    // Known numbers, so a different engine or a refactor cannot quietly reshuffle the ocean.
    expect(waveCharacter(1).height).toBeCloseTo(KNOWN_WAVE.height, 12);
    expect(waveCharacter(1).slab).toBeCloseTo(KNOWN_WAVE.slab, 12);
    for (let i = 1; i < first.length; i += 1) {
      const [a, b] = [first[i - 1]!, first[i]!];
      const apart = Math.abs(a.height - b.height) / 0.18 + Math.abs(a.slab - b.slab) / 2 + Math.abs(a.hollow - b.hollow) / 0.26 + Math.abs(a.phase - b.phase) / 1.2;
      expect(apart).toBeGreaterThan(0.2);
    }
  });

  it('keeps the tallest section within 12% of the forecast', () => {
    const tallest = (swell: SwellConfig, seed: number): number => {
      const p = waveParams(T, swell, seed);
      let best = 0;
      for (let x = 60; x < swell.rideLength - 60; x += 6) {
        // Ride the wave down the line: put the surfer's favourite pocket at each x.
        const there = { ...p, breakRightX: x - 26, breakLeftX: -(x - 26) };
        let hi = -Infinity;
        let lo = Infinity;
        for (let d = -0.3 * swell.faceWidth; d < 1.6 * swell.faceWidth; d += 0.5) {
          const h = waveHeight(there, x, waveCrestZ(x) - d);
          hi = Math.max(hi, h);
          lo = Math.min(lo, h);
        }
        best = Math.max(best, hi - lo);
      }
      return best;
    };
    const ratios = seeds.map((seed) => tallest(nazare22, seed) / nazare22.faceHeight);
    // A hair over for the wind chop on top.
    expect(Math.max(...ratios)).toBeLessThan(1.135);
    expect(Math.min(...ratios)).toBeGreaterThan(0.865);
    expect(Math.max(...ratios) - Math.min(...ratios)).toBeGreaterThan(0.12);
  });

  it('mirrors its bowl and its lip about the peak', () => {
    for (const seed of seeds) {
      const p = { ...waveParams(T, giant30, seed), flow: 0 };
      const even = { ...p, breakRightX: 90, breakLeftX: -90 };
      for (let x = 100; x < 700; x += 50) {
        const [left, right] = [sampleWaveAt(even, -x, waveCrestZ(x) - 14), sampleWaveAt(even, x, waveCrestZ(x) - 14)];
        expect(left.bowl).toBeCloseTo(right.bowl, 12);
        expect(left.barrelDepth).toBeCloseTo(right.barrelDepth, 12);
        expect(left.localFaceHeight).toBeCloseTo(right.localFaceHeight, 12);
      }
    }
  });

  it('gives a steeper top, a further lip and a taller face where the bowl or the slab wants them', () => {
    const p = waveParams(T, nazare22, 0);
    const at = (extra: object): ReturnType<typeof sampleWaveAt> => {
      const q = { ...p, bowlAt: waveLineX(p, 1, 22), bowlSpan: 60, ...extra };
      const x = waveLineX(q, 1, 22);
      return sampleWaveAt(q, x, waveCrestZ(x) - 0.12 * nazare22.faceWidth);
    };
    expect(at({ slab: 1 }).slope).toBeGreaterThan(at({ slab: -1 }).slope);
    expect(at({ slab: 1 }).lipOverhang).toBeGreaterThan(at({ slab: -1 }).lipOverhang);
    expect(at({ bowl: 1 }).slope).toBeGreaterThan(at({}).slope);
    expect(at({ bowl: 1 }).localFaceHeight).toBeGreaterThan(at({}).localFaceHeight * 1.04);
    expect(at({ bowl: 1 }).lipOverhang).toBeGreaterThan(at({}).lipOverhang);
  });

  it('is a fair, makeable, barrelling ride both ways, whatever number comes up', () => {
    for (const preset of SWELL_ORDER) {
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        const [left, right] = SIDES.map(([dir]) => run(createSurfState(preset, seed), take(dir), 90, ended).state) as [SurfState, SurfState];
        for (const s of [left, right]) {
          expect(s.waveSeed).toBe(seed);
          expect(s.phase, `${preset} wave ${seed}`).toBe('complete');
          expect(s.bestSingleBarrel, `${preset} wave ${seed}`).toBeGreaterThan(2);
        }
        expect(Math.abs(left.score - right.score) / right.score).toBeLessThan(0.12);
      }
    }
  });
});

describe('tow-in', () => {
  it('starts on the rope at the peak, already moving, with both walls open', () => {
    const s = createSurfState('nazare22');
    expect(s.phase).toBe('tow');
    expect(s.direction).toBe(0);
    expect(s.x).toBe(0);
    expect(s.speedKmh).toBeGreaterThan(30);
    expect(s.wave.pocket).toBeGreaterThan(50);
  });

  it('sweeps the sweet spot up and back down, and nobody gets stuck on the rope', () => {
    const { trace, events, state } = run(createSurfState('nazare22'), () => ({}), 15, (s) => s.phase !== 'tow');
    const peak = trace.reduce((best, s, i) => (s.towSweetSpot > trace[best]!.towSweetSpot ? i : best), 0);
    expect(trace[peak]!.towSweetSpot).toBeGreaterThan(0.99);
    expect(trace[0]!.towSweetSpot).toBeLessThan(0.01);
    expect(peak * SURF_STEP).toBeGreaterThan(3);
    expect(events).toMatchObject([{ type: 'release', auto: true }]);
    expect(state.phase).toBe('drop');
  });

  it('drops toward the side held at release', () => {
    for (const [dir] of SIDES) {
      const s = dropped('nazare22', dir);
      expect(s.direction).toBe(dir);
      expect(s.x * dir).toBeGreaterThan(3);
    }
  });

  it('remembers a quick tap toward a wall', () => {
    for (const [dir] of SIDES) {
      const tapped = run(createSurfState('nazare22'), (s) => ({ steer: s.t > 1 && s.t < 1.05 ? dir : 0 }), 2).state;
      const released = stepSurf(tapped, { ...IDLE_INPUT, release: true }, SURF_STEP);
      expect(released.direction).toBe(dir);
    }
  });

  it('pays a well-timed release with speed and points', () => {
    const good = dropped('nazare22', 1);
    const early = stepSurf(createSurfState('nazare22'), { ...IDLE_INPUT, release: true }, SURF_STEP);
    expect(early.phase).toBe('drop');
    expect(good.releaseQuality).toBeGreaterThan(0.9);
    expect(good.speed).toBeGreaterThan(early.speed + 2);
    expect(good.score).toBeGreaterThan(early.score);
  });

  it('lets the surfer change their mind at the peak before committing', () => {
    for (const [dir] of SIDES) {
      const { state, trace } = run(dropped('nazare22', dir), () => ({ steer: -dir }), 6);
      expect(state.phase).toBe('riding');
      expect(state.direction).toBe(-dir);
      expect(state.rideSide).toBe(dir > 0 ? 'left' : 'right');
      expect(trace.every((s) => s.wipeoutCause === null)).toBe(true);
    }
  });
});

describe.each(SIDES)('riding direction %i: the %s', (dir, side) => {
  it('tows in, drops, gets barrelled without touching Shift, and exits cleanly', () => {
    for (const preset of SWELL_ORDER) {
      const { state, events, trace } = run(createSurfState(preset), take(dir), 90, ended);
      const riding = trace.filter((s) => s.phase === 'riding');
      expect(riding.length, preset).toBeGreaterThan(100);
      expect(riding.every((s) => s.x * dir > 0 && s.rideSide === side && s.direction === dir)).toBe(true);

      const tubes = barrels(events);
      expect(tubes.length, preset).toBeGreaterThan(0);
      expect(tubes[0]!.bonus).toBeGreaterThan(300);
      expect(state.bestSingleBarrel).toBeGreaterThan(2);
      const deep = trace.filter((s) => s.inBarrel && s.wave.barrelDepth > 0.8);
      // Tucked by themselves, and paid for it.
      expect(Math.min(...deep.slice(60).map((s) => s.crouch))).toBeGreaterThan(0.8);
      expect(Math.min(...deep.map((s) => s.multiplier))).toBeGreaterThan(2);

      expect(state.phase).toBe('complete');
      expect(events.at(-1)).toMatchObject({ type: 'complete' });
      const summary = summarizeRide(state)!;
      expect(summary).toMatchObject({ outcome: 'complete', side, cause: null });
      expect(summary.peakWaveM).toBeCloseTo(SWELL_CONFIGS[preset].faceHeight, 0);
      expect(summary.score).toBeGreaterThan(1000);
    }
  });

  it('runs at big-wave speed, faster on a bigger wave', () => {
    const tops = SWELL_ORDER.map((preset) => {
      const { trace, state } = run(createSurfState(preset), take(dir), 90, ended);
      const kmh = trace.filter((s) => s.phase === 'riding').map((s) => s.speedKmh);
      const average = kmh.reduce((sum, v) => sum + v, 0) / kmh.length;
      expect(average).toBeGreaterThan(45);
      expect(average).toBeLessThan(82);
      return state.topSpeedKmh;
    });
    expect(tops[0]).toBeLessThan(tops[1]!);
    expect(tops[1]).toBeLessThan(tops[2]!);
    expect(tops[2]).toBeLessThan(95);
  });

  it('always turns toward the side that is held', () => {
    const start = run(createSurfState('nazare22'), take(dir), 40, (s) => s.phase === 'riding' && s.wave.pocket > 18 && s.barrelTime > 1).state;
    expect(start.phase).toBe('riding');
    const held = (steer: number): number => run(start, () => ({ steer }), 0.5).state.heading;
    expect(held(-1)).toBeLessThan(held(0));
    expect(held(1)).toBeGreaterThanOrEqual(held(0) - 1e-6);
    expect(held(1)).toBeGreaterThan(held(-1) + 0.2);
  });

  it('drops with forward and climbs with back', () => {
    const start = run(createSurfState('nazare22'), take(dir), 40, (s) => s.phase === 'riding' && s.barrelTime > 1 && !s.inBarrel).state;
    const down = run(start, () => ({ trim: 1 }), 0.8).state;
    const up = run(start, () => ({ trim: -1 }), 0.8).state;
    expect(climbOf(down.heading, dir)).toBeLessThan(climbOf(up.heading, dir) - 0.3);
    expect(down.wave.faceU).toBeGreaterThan(up.wave.faceU);
  });

  it('turns the drop into speed and redirects it with a bottom turn', () => {
    const start = dropped('nazare22', dir);
    const { events, state, trace } = run(start, () => ({ steer: dir }), 5);
    expect(Math.max(...trace.map((s) => s.speed))).toBeGreaterThan(start.speed + 2);
    expect(state.y).toBeLessThan(start.y);
    expect(events.some((e) => e.type === 'bottomTurn')).toBe(true);
  });

  it('snaps off the lip and cuts back for points', () => {
    const carver = take(dir, (s) => (s.phase === 'riding' ? { steer: dir, trim: s.wave.pocket > 16 && s.t % 4 < 2 ? -1 : 0 } : {}));
    expect(run(createSurfState('nazare22'), carver, 90, ended).events.some((e) => e.type === 'snap' && e.bonus > 0)).toBe(true);
    const cutter = take(dir, (s) => ({ steer: s.phase === 'riding' && s.t % 6 < 1.2 ? -dir : s.t % 6 < 3 ? dir : 0 }));
    const cut = run(createSurfState('nazare22'), cutter, 90, ended);
    expect(cut.events.some((e) => e.type === 'cutback' && e.bonus > 0)).toBe(true);
    expect(cut.state.phase).toBe('complete');
  });

  it('kicks out over the shoulder', () => {
    const riding = run(createSurfState('nazare22'), take(dir), 40, (s) => s.rideTime > 12).state;
    const p = waveParams(riding.t, nazare22);
    const x = waveLineX(p, dir, 110);
    const z = waveCrestZ(x) - 8;
    const shoulder: SurfState = { ...riding, inBarrel: false, x, z, wave: sampleWaveAt(p, x, z), heading: dir * (Math.PI / 2 + 0.4) };
    const { state } = run(shoulder, () => ({ trim: -1 }), 8, ended);
    expect(state.phase).toBe('complete');
    expect(state.exit).toBe('kickout');
    expect(summarizeRide(state)!.side).toBe(side);
  });

  it('closes the tube on anyone who keeps stalling deeper', () => {
    const { state } = run(createSurfState('nazare22'), take(dir, () => ({ trim: -1 })), 60, ended);
    expect(state.phase).toBe('wipeout');
    expect(state.wipeoutCause).toBe('closeout');
    expect(state.barrelTime).toBeGreaterThan(3);
  });

  it('pays more for a grabbed rail in the tube, but does not need it', () => {
    const inTube = run(createSurfState('nazare22'), take(dir), 40, (s) => s.barrelRun > 1).state;
    const gained = (pump: boolean): number => run(inTube, () => ({ pump }), 1.5).state.score - inTube.score;
    expect(gained(true)).toBeGreaterThan(gained(false) * 1.05);
  });
});

describe('fairness', () => {
  it('treats both walls alike', () => {
    for (const preset of SWELL_ORDER) {
      const [left, right] = SIDES.map(([dir]) => run(createSurfState(preset), take(dir), 90, ended).state) as [SurfState, SurfState];
      expect(Math.abs(left.score - right.score) / right.score).toBeLessThan(0.1);
      expect(Math.abs(left.rideTime - right.rideTime)).toBeLessThan(3);
    }
  });

  it('never wipes anyone out for steering, whichever way and whenever', () => {
    const bots: Bot[] = [
      () => ({}),
      (s) => ({ steer: Math.sin(s.t * 2.3) * 1.4, release: s.t > 3 }),
      ...SIDES.flatMap(([dir]): Bot[] => [take(dir, () => ({ steer: dir })), take(dir, () => ({ steer: -dir })), take(dir, () => ({ trim: 1 }))]),
    ];
    for (const preset of SWELL_ORDER) {
      for (const bot of bots) expect(run(createSurfState(preset), bot, 90, ended).state.phase).toBe('complete');
    }
  });

  it('scores the tube far above open-face cruising', () => {
    const tube = run(createSurfState('nazare22'), take(1), 22).state;
    const cruise = run(createSurfState('nazare22'), take(1, () => ({ trim: 1 })), 22).state;
    expect(cruise.barrelTime).toBe(0);
    expect(tube.score).toBeGreaterThan(cruise.score * 1.6);
  });
});

describe('the avalanche', () => {
  it('swallows a surfer caught in the whitewater at the peak, once and cleanly', () => {
    const riding = run(createSurfState('nazare22'), take(1), 40, (s) => s.rideTime > 5).state;
    const p = waveParams(riding.t, nazare22);
    const x = peakX(p);
    const z = waveCrestZ(x) - 0.5 * nazare22.faceWidth;
    const caught: SurfState = { ...riding, inBarrel: false, x, z, wave: sampleWaveAt(p, x, z) };
    const { state, events } = run(caught, () => ({}), 3, ended);
    expect(state.phase).toBe('wipeout');
    expect(state.wipeoutCause).toBe('whitewater');
    expect(state.underwater).toBe(true);
    expect(events.filter((e) => e.type === 'wipeout')).toHaveLength(1);
    expect(summarizeRide(state)).toMatchObject({ outcome: 'wipeout', cause: 'whitewater' });

    // Held down, then back at the surface behind the wave, score untouched.
    const later = run(state, () => ({ steer: 1, release: true }), 4).state;
    expect(later.phase).toBe('wipeout');
    expect(later.underwater).toBe(false);
    expect(later.score).toBe(state.score);
  });

  it('forgives a brush with the foam', () => {
    const riding = run(createSurfState('nazare22'), take(1), 40, (s) => s.rideTime > 5).state;
    const nudged: SurfState = { ...riding, foamExposure: 0.3 };
    expect(run(nudged, () => ({}), 1).state).toMatchObject({ phase: 'riding', foamExposure: 0 });
  });
});

describe('the state machine', () => {
  it('ignores a zero, negative or broken time step', () => {
    for (const from of [createSurfState('nazare22'), dropped('giant30', -1), dropped('giant30', 1)]) {
      for (const dt of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
        const same = stepSurf(from, { steer: 1, trim: 1, pump: true, release: true }, dt);
        expect(same).toBe(from);
        expect(Number.isFinite(same.heading + same.headingRate + same.x)).toBe(true);
      }
    }
  });

  it('is deterministic, never mutates its input, and shrugs off bad input', () => {
    const start = Object.freeze(dropped('nazare22', -1));
    const again = (): SurfState => run(start, (s) => ({ steer: Math.sin(s.t * 2) }), 8).state;
    expect(again()).toEqual(again());
    const odd = stepSurf(start, { steer: Number.NaN, trim: 99, pump: false, release: false }, SURF_STEP);
    expect(Number.isFinite(odd.x + odd.z + odd.speed)).toBe(true);
  });

  it('keeps the board on the water at every step, both ways', () => {
    for (const [dir] of SIDES) {
      const { trace } = run(createSurfState('giant30'), take(dir), 60, ended);
      for (const s of trace) {
        expect(s.y).toBe(sampleWave(s.x, s.z, s.t, giant30).height);
        expect(Number.isFinite(s.speed + s.heading + s.score + s.speedKmh)).toBe(true);
      }
    }
  });

  it('has no scorecard while the ride is still on', () => {
    expect(summarizeRide(createSurfState('classic15'))).toBeNull();
  });
});
