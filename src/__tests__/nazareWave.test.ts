import { describe, expect, it } from 'vitest';
import {
  IDLE_INPUT,
  SURF_STEP,
  createSurfState,
  stepSurf,
  summarizeRide,
  towSpeed,
} from '../games/nazare/surfPhysics';
import type { SurfEvent, SurfInput, SurfState, SwellConfig, SwellPreset } from '../games/nazare/types';
import { WAVE_GLSL } from '../games/nazare/waveGlsl';
import {
  SWELL_CONFIGS,
  SWELL_ORDER,
  breakingSpeed,
  breakingX,
  clamp,
  mix,
  sampleLip,
  sampleWave,
  sampleWaveAt,
  smoothstep,
  waveCrestZ,
  waveHeight,
  waveParams,
} from '../games/nazare/waveMath';

const T = 14;
const { classic15, nazare22, giant30 } = SWELL_CONFIGS;

/** Tallest trough-to-crest height anywhere on the unbroken wall. */
function measuredFace(swell: SwellConfig, t = T): number {
  const p = waveParams(t, swell);
  let tallest = 0;
  for (let q = 10; q <= 60; q += 5) {
    const x = p.breakX + q;
    const crest = waveCrestZ(p, x);
    let hi = -Infinity;
    let lo = Infinity;
    for (let d = -swell.faceWidth * 0.4; d < swell.faceWidth * 1.7; d += 0.25) {
      const h = waveHeight(p, x, crest - d);
      hi = Math.max(hi, h);
      lo = Math.min(lo, h);
    }
    tallest = Math.max(tallest, hi - lo);
  }
  return tallest;
}

/** Point on the wall: `q` metres ahead of the break, `u` from crest (0) to trough (1). */
function wallPoint(swell: SwellConfig, q: number, u: number, t = T) {
  const p = waveParams(t, swell);
  const x = p.breakX + q;
  return sampleWave(x, waveCrestZ(p, x) - u * swell.faceWidth, t, swell);
}

type Bot = (state: SurfState) => Partial<SurfInput>;

interface Run {
  state: SurfState;
  events: SurfEvent[];
  trace: SurfState[];
}

function run(from: SurfState, bot: Bot, seconds: number, stop?: (state: SurfState) => boolean): Run {
  let state = from;
  const events: SurfEvent[] = [];
  const trace: SurfState[] = [state];
  for (let i = 0; i < seconds / SURF_STEP; i += 1) {
    state = stepSurf(state, { ...IDLE_INPUT, ...bot(state) }, SURF_STEP);
    events.push(...state.events);
    trace.push(state);
    if (stop?.(state)) break;
  }
  return { state, events, trace };
}

const releaseInGreen: Bot = (s) => ({ release: s.towSweetSpot > 0.95 });
/** Clean, unspectacular surfing: work the middle of the wall, pump when the foam gets close. */
const cruiser: Bot = (s) => {
  if (s.phase !== 'riding') return releaseInGreen(s);
  const { faceU, pocket } = s.wave;
  return { steer: faceU > 0.45 ? 0.7 : faceU < 0.2 ? -0.6 : 0, pump: pocket < 26 };
};
const ended = (s: SurfState): boolean => s.phase === 'wipeout' || s.phase === 'complete';

function drop(preset: SwellPreset): SurfState {
  return run(createSurfState(preset), releaseInGreen, 15, (s) => s.phase === 'drop').state;
}

/** Stall until the lip covers you, tuck, and stay there for `hold` seconds before driving out. */
function barrelRider(hold: number): Bot {
  return (s) => {
    if (s.phase === 'tow') return releaseInGreen(s);
    if (s.phase === 'drop') return {};
    if (s.barrelTime > hold) return { trim: s.inBarrel ? 1 : 0, pump: s.wave.barrelDepth > 0.05 };
    return { trim: s.wave.pocket > 14 ? -1 : 0, pump: s.wave.barrelDepth > 0.05 };
  };
}

describe('the canyon wave', () => {
  it('stands 15, 22 and 30 metres from trough to crest', () => {
    const faces = SWELL_ORDER.map((id) => measuredFace(SWELL_CONFIGS[id]));
    SWELL_ORDER.forEach((id, i) => {
      const target = SWELL_CONFIGS[id].faceHeight;
      expect(Math.abs((faces[i] ?? 0) - target) / target).toBeLessThan(0.05);
    });
    expect(faces[0]).toBeLessThan(faces[1]!);
    expect(faces[1]).toBeLessThan(faces[2]!);
  });

  it('is deterministic', () => {
    expect(sampleWave(40, -9, T, nazare22)).toEqual(sampleWave(40, -9, T, nazare22));
  });

  it('returns unit normals that agree with the gradient everywhere', () => {
    for (const id of SWELL_ORDER) {
      const swell = SWELL_CONFIGS[id];
      const p = waveParams(T, swell);
      for (let x = p.breakX - 150; x < p.breakX + 400; x += 37) {
        for (let z = -160; z < 200; z += 23) {
          const s = sampleWaveAt(p, x, z);
          expect(Math.hypot(s.nx, s.ny, s.nz)).toBeCloseTo(1, 6);
          expect(s.ny).toBeGreaterThan(0);
          expect(-s.nx / s.ny).toBeCloseTo(s.gradX, 6);
          expect(-s.nz / s.ny).toBeCloseTo(s.gradZ, 6);
        }
      }
    }
  });

  it('climbs smoothly from trough to crest, steepest near the top', () => {
    for (const id of SWELL_ORDER) {
      const swell = SWELL_CONFIGS[id];
      let last = -Infinity;
      for (let u = 1; u >= 0.06; u -= 0.02) {
        const s = wallPoint(swell, 45, u);
        expect(s.height).toBeGreaterThan(last - 0.05);
        // No cliffs between neighbouring samples: the board never teleports.
        if (last > -Infinity) expect(s.height - last).toBeLessThan(swell.faceHeight * 0.09);
        last = s.height;
      }
      expect(wallPoint(swell, 45, 0.15).slope).toBeGreaterThan(0.85);
      expect(wallPoint(swell, 45, 0.15).slope).toBeGreaterThan(2 * wallPoint(swell, 45, 0.7).slope);
      expect(wallPoint(swell, 45, 0.98).faceProgress).toBeLessThan(0.12);
      expect(wallPoint(swell, 45, 0.02).faceProgress).toBeGreaterThan(0.88);
    }
    expect(wallPoint(giant30, 45, 0.15).slope).toBeGreaterThan(wallPoint(classic15, 45, 0.15).slope);
  });

  it('slopes away gently behind the crest', () => {
    const back = wallPoint(nazare22, 45, -0.6);
    expect(back.slope).toBeLessThan(0);
    expect(Math.abs(back.slope)).toBeLessThan(0.6);
  });

  it('peels down the line in fast and slow sections, never backwards', () => {
    for (const id of SWELL_ORDER) {
      const swell = SWELL_CONFIGS[id];
      const speeds: number[] = [];
      for (let t = 0; t < 50; t += 0.5) {
        const measured = (breakingX(t + 0.01, swell) - breakingX(t - 0.01, swell)) / 0.02;
        expect(measured).toBeCloseTo(breakingSpeed(t, swell), 3);
        speeds.push(measured);
      }
      expect(Math.min(...speeds)).toBeGreaterThan(0.8 * swell.peelSpeed);
      expect(Math.max(...speeds)).toBeGreaterThan(1.08 * swell.peelSpeed);
    }
    expect(breakingX(20, giant30)).toBeGreaterThan(breakingX(20, classic15));
  });

  it('is whitewater behind the breaking point and clean water ahead of it', () => {
    for (const id of SWELL_ORDER) {
      const swell = SWELL_CONFIGS[id];
      expect(wallPoint(swell, -30, 0.5).foamIntensity).toBeGreaterThan(0.95);
      expect(wallPoint(swell, 12, 0.5).foamIntensity).toBe(0);
      expect(wallPoint(swell, 120, 0.5).foamIntensity).toBe(0);
      // The avalanche reaches past the bottom of the wave.
      expect(wallPoint(swell, -40, 1.2).foamIntensity).toBeGreaterThan(0.8);
    }
  });

  it('opens a hollow pocket just ahead of the breaking point, halfway up the wall', () => {
    for (const id of SWELL_ORDER) {
      const swell = SWELL_CONFIGS[id];
      const deep = wallPoint(swell, 6, 0.4);
      expect(deep.inBarrelZone).toBe(true);
      expect(deep.barrelDepth).toBeGreaterThan(0.9);
      expect(deep.lipOverhang).toBeGreaterThan(swell.faceWidth * 0.5);
      expect(deep.lipHeight).toBeLessThan(deep.height + swell.faceHeight * 0.35);
      for (const [q, u] of [
        [70, 0.4],
        [-25, 0.4],
        [6, 1.2],
        [6, -0.2],
      ] as const) {
        expect(wallPoint(swell, q, u).inBarrelZone).toBe(false);
      }
    }
  });

  it('puts a roof with headroom over a surfer in the tube', () => {
    for (const id of SWELL_ORDER) {
      const p = waveParams(T, SWELL_CONFIGS[id]);
      const x = p.breakX + 7;
      const tip = sampleLip(p, x, 1);
      const crest = waveCrestZ(p, x);
      const s = 0.42 / 0.64;
      const roof = sampleLip(p, x, s);
      expect(roof.y - waveHeight(p, x, roof.z)).toBeGreaterThan(2.8);
      expect(tip.z).toBeLessThan(crest - 8);
    }
  });

  it('amplifies the peak where the second canyon swell converges', () => {
    const at = (q: number): number => wallPoint(nazare22, q, 0.5).localFaceHeight;
    expect(at(26)).toBeGreaterThan(at(-30) * 1.5);
    expect(at(26)).toBeGreaterThan(at(130) * 1.15);
  });

  it('dies in the channel at the end of the canyon', () => {
    const t = 40;
    const end = nazare22.rideLength + 200;
    const p = waveParams(t, nazare22);
    expect(sampleWaveAt(p, end, waveCrestZ(p, end) - 12).localFaceHeight).toBeLessThan(5);
  });
});

describe('GPU twin', () => {
  /** WAVE_GLSL is scalar and branch-free, so it is one keyword swap away from JavaScript. */
  function compile(preset: SwellPreset, t: number) {
    const p = waveParams(t, SWELL_CONFIGS[preset]);
    const source = WAVE_GLSL.replace(/float (\w+)\(([^)]*)\) \{/g, (_, name: string, args: string) => {
      return `function ${name}(${args.replace(/float /g, '')}) {`;
    }).replace(/\bfloat (\w+) =/g, 'let $1 =');
    const scope: Record<string, unknown> = {
      uAmp: p.amp,
      uWidth: p.width,
      uPower: p.power,
      uBreakX: p.breakX,
      uPeakX: p.peakX,
      uHollow: p.hollow,
      uChannelX: p.channelX,
      uFlow: p.flow,
      uTime: p.time,
      clamp: (v: number, lo: number, hi: number) => clamp(v, lo, hi),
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
      `${source}; return { waveHeight, waveFoam, waveCrestZ, lipHeightAt, lipOut };`,
    ) as (...values: unknown[]) => Record<'waveHeight' | 'waveFoam' | 'lipHeightAt' | 'lipOut', (a: number, b: number) => number> & {
      waveCrestZ: (x: number) => number;
    };
    return { p, gpu: build(...Object.values(scope)) };
  }

  it('displaces the ocean exactly where the physics thinks it is', () => {
    for (const preset of SWELL_ORDER) {
      for (const t of [0, 6.5, 21, 44]) {
        const { p, gpu } = compile(preset, t);
        for (let q = -160; q < 420; q += 29) {
          const x = p.breakX + q;
          expect(gpu.waveCrestZ(x)).toBeCloseTo(waveCrestZ(p, x), 9);
          for (let z = -120; z < 300; z += 17) {
            const s = sampleWaveAt(p, x, z);
            expect(gpu.waveHeight(x, z)).toBeCloseTo(s.height, 9);
            expect(gpu.waveFoam(x, z)).toBeCloseTo(s.foamIntensity, 9);
          }
          for (const s of [0, 0.4, 1]) {
            const lip = sampleLip(p, x, s);
            expect(gpu.lipHeightAt(x, s)).toBeCloseTo(lip.y, 9);
            expect(gpu.waveCrestZ(x) - gpu.lipOut(x, s)).toBeCloseTo(lip.z, 9);
          }
        }
      }
    }
  });
});

describe('tow-in', () => {
  it('starts on the rope at the crest, already moving', () => {
    const s = createSurfState('nazare22');
    expect(s.phase).toBe('tow');
    expect(s.speedKmh).toBeGreaterThan(30);
    expect(s.wave.faceProgress).toBeGreaterThan(0.85);
    expect(s.wave.pocket).toBeGreaterThan(50);
  });

  it('sweeps the sweet spot up and back down as the break catches up', () => {
    const { trace, events } = run(createSurfState('nazare22'), () => ({}), 15, (s) => s.phase !== 'tow');
    const peak = trace.reduce((best, s, i) => (s.towSweetSpot > trace[best]!.towSweetSpot ? i : best), 0);
    expect(trace[peak]!.towSweetSpot).toBeGreaterThan(0.99);
    expect(trace[0]!.towSweetSpot).toBeLessThan(0.01);
    expect(peak * SURF_STEP).toBeGreaterThan(3);
    expect(trace[trace.length - 2]!.towSweetSpot).toBeLessThan(0.2);
    // Nobody gets stuck on the rope.
    expect(events).toMatchObject([{ type: 'release', auto: true }]);
  });

  it('lets the surfer choose a line with the stick', () => {
    const left = run(createSurfState('nazare22'), () => ({ steer: -1 }), 3).state;
    const right = run(createSurfState('nazare22'), () => ({ steer: 1 }), 3).state;
    expect(right.z - left.z).toBeGreaterThan(5);
  });

  it('pays a well-timed release with speed and points', () => {
    const good = drop('nazare22');
    const early = stepSurf(createSurfState('nazare22'), { ...IDLE_INPUT, release: true }, SURF_STEP);
    expect(good.phase).toBe('drop');
    expect(early.phase).toBe('drop');
    expect(good.releaseQuality).toBeGreaterThan(0.9);
    expect(good.speed).toBeGreaterThan(early.speed + 2);
    expect(good.score).toBeGreaterThan(early.score);
  });
});

describe('riding', () => {
  it('turns the drop into speed', () => {
    for (const preset of SWELL_ORDER) {
      const start = drop(preset);
      const { trace, state } = run(start, () => ({}), 6, (s) => s.phase === 'riding');
      const swell = SWELL_CONFIGS[preset];
      expect(state.phase).toBe('riding');
      expect(state.y).toBeLessThan(start.y - swell.faceHeight * 0.3);
      expect(state.speed).toBeGreaterThan(towSpeed(swell) * 1.5);
      const top = Math.max(...trace.map((s) => s.speedKmh));
      expect(top).toBeGreaterThan(50);
      expect(top).toBeLessThan(110);
    }
  });

  it('is faster on a bigger wave', () => {
    const top = (preset: SwellPreset): number => run(drop(preset), () => ({}), 10).state.topSpeedKmh;
    expect(top('classic15')).toBeLessThan(top('nazare22'));
    expect(top('nazare22')).toBeLessThan(top('giant30'));
  });

  it('redirects the drop with a bottom turn', () => {
    const low = run(drop('nazare22'), () => ({}), 6, (s) => s.wave.faceU > 0.62).state;
    expect(low.heading).toBeLessThan(-0.3);
    const { state, events, trace } = run(low, () => ({ steer: 1 }), 1.6);
    expect(state.heading).toBeGreaterThan(0.5);
    expect(state.y).toBeGreaterThan(low.y);
    expect(Math.max(...trace.map((s) => s.carveIntensity))).toBeGreaterThan(0.6);
    expect(events.some((e) => e.type === 'bottomTurn')).toBe(true);
    // Most of the drop survives the turn as speed.
    expect(Math.max(...trace.map((s) => s.speed * Math.cos(s.heading)))).toBeGreaterThan(low.speed * 0.85);
  });

  it('snaps off the lip instead of flying over it in the pocket', () => {
    const { events, trace } = run(drop('nazare22'), (s) => (s.phase === 'riding' ? { steer: 1 } : {}), 6);
    const snap = events.find((e) => e.type === 'snap');
    expect(snap).toBeDefined();
    expect(trace.every((s) => s.wave.crestDistance > -2)).toBe(true);
  });

  it('keeps the board on the water at every step', () => {
    const { trace } = run(createSurfState('giant30'), barrelRider(3), 30, ended);
    for (const s of trace) {
      expect(s.y).toBe(sampleWave(s.x, s.z, s.t, giant30).height);
      expect(Number.isFinite(s.speed + s.heading + s.score)).toBe(true);
    }
  });

  it('is deterministic, never mutates its input, and shrugs off bad input', () => {
    const start = Object.freeze(drop('nazare22'));
    const again = (): SurfState => run(start, (s) => ({ steer: Math.sin(s.t * 2) }), 8).state;
    expect(again()).toEqual(again());
    const odd = stepSurf(start, { steer: Number.NaN, trim: 99, pump: false, release: false }, SURF_STEP);
    expect(Number.isFinite(odd.x + odd.z + odd.speed)).toBe(true);
  });
});

describe('the barrel', () => {
  it('times the tube, multiplies the score and pays on a clean exit', () => {
    for (const preset of SWELL_ORDER) {
      const { state, events, trace } = run(createSurfState(preset), barrelRider(3), 60, (s) =>
        ended(s) || s.events.some((e) => e.type === 'barrelExit' && e.seconds > 2.5),
      );
      const exit = events.find((e) => e.type === 'barrelExit' && e.seconds > 2.5);
      expect(exit, preset).toMatchObject({ type: 'barrelExit' });
      expect(state.phase).toBe('riding');
      expect(state.barrelTime).toBeGreaterThan(2.9);
      expect(state.bestSingleBarrel).toBeLessThanOrEqual(state.barrelTime);
      const inside = trace.filter((s) => s.inBarrel && s.wave.barrelDepth > 0.8);
      expect(inside.length).toBeGreaterThan(60);
      expect(Math.min(...inside.map((s) => s.multiplier))).toBeGreaterThan(2);
    }
  });

  it('scores the tube far above open-face cruising', () => {
    const tube = run(createSurfState('nazare22'), barrelRider(4), 22).state;
    const cruise = run(createSurfState('nazare22'), releaseInGreen, 22).state;
    expect(tube.score).toBeGreaterThan(cruise.score * 1.6);
  });

  it('drops the lip on anyone standing up in it, sooner on bigger swells', () => {
    const exposure = SWELL_ORDER.map((preset) => {
      const { state } = run(
        createSurfState(preset),
        (s) => (s.phase === 'tow' ? releaseInGreen(s) : { trim: s.wave.pocket > 10 ? -1 : 0 }),
        40,
        ended,
      );
      expect(state.phase).toBe('wipeout');
      expect(state.wipeoutCause).toBe('lip');
      return state.lipExposure;
    });
    expect(exposure[0]).toBeGreaterThan(exposure[2]!);
  });

  it('does not count standing under the lip as a barrel', () => {
    const { events } = run(
      createSurfState('nazare22'),
      (s) => (s.phase === 'tow' ? releaseInGreen(s) : { trim: s.wave.pocket > 10 ? -1 : 0 }),
      40,
      ended,
    );
    expect(events.some((e) => e.type === 'barrelEnter')).toBe(false);
  });

  it('closes on anyone who never leaves', () => {
    const { state } = run(createSurfState('giant30'), barrelRider(Infinity), 60, ended);
    expect(state.phase).toBe('wipeout');
    expect(state.wipeoutCause).toBe('closeout');
    expect(state.barrelTime).toBeGreaterThan(5);
  });
});

describe('how a ride ends', () => {
  it('whitewater swallows a surfer who runs out onto the flats', () => {
    const { state, events } = run(drop('nazare22'), () => ({ steer: -1 }), 30, ended);
    expect(state.phase).toBe('wipeout');
    expect(state.wipeoutCause).toBe('whitewater');
    expect(state.underwater).toBe(true);
    expect(events.filter((e) => e.type === 'wipeout')).toHaveLength(1);
    expect(summarizeRide(state)).toMatchObject({ outcome: 'wipeout', cause: 'whitewater' });

    // Held down, then back at the surface behind the wave.
    const later = run(state, () => ({}), 4).state;
    expect(later.phase).toBe('wipeout');
    expect(later.underwater).toBe(false);
    expect(later.score).toBe(state.score);
  });

  it('sticking with the wave to the shoulder is a completed ride', () => {
    for (const preset of SWELL_ORDER) {
      const { state, events } = run(createSurfState(preset), cruiser, 90, ended);
      expect(state.phase).toBe('complete');
      expect(state.exit).toBe('shoulder');
      expect(events.at(-1)).toEqual({ type: 'complete', exit: 'shoulder' });
      const summary = summarizeRide(state)!;
      expect(summary.peakWaveM).toBeCloseTo(SWELL_CONFIGS[preset].faceHeight, 0);
      expect(summary.score).toBeGreaterThan(1000);
      expect(summary.distanceM).toBeGreaterThan(300);
      expect(summary.rideSec).toBeGreaterThan(25);
    }
  });

  it('a surfer far out on the shoulder can kick out over the back', () => {
    const riding = run(drop('nazare22'), () => ({}), 12).state;
    const x = riding.x - riding.wave.pocket + 110;
    const p = waveParams(riding.t, nazare22);
    const z = waveCrestZ(p, x) - 8;
    const shoulder: SurfState = { ...riding, x, z, wave: sampleWaveAt(p, x, z), heading: 0.4 };
    const { state } = run(shoulder, () => ({ steer: 1 }), 8, ended);
    expect(state.phase).toBe('complete');
    expect(state.exit).toBe('kickout');
  });

  it('forgives a passenger on the small day only', () => {
    const passenger = (preset: SwellPreset): SurfState => run(createSurfState(preset), releaseInGreen, 90, ended).state;
    expect(passenger('classic15').phase).toBe('complete');
    expect(passenger('nazare22').phase).toBe('wipeout');
    expect(passenger('giant30').rideTime).toBeLessThan(passenger('nazare22').rideTime);
  });

  it('has no scorecard while the ride is still on', () => {
    expect(summarizeRide(createSurfState('classic15'))).toBeNull();
  });
});
