/**
 * The Nazaré Canyon wave as a pure function of (x, z, t).
 *
 * `WAVE_GLSL` in `waveGlsl.ts` is a line-for-line port of the functions marked
 * [GPU]; `nazareWave.test.ts` executes both and fails if they drift apart, which
 * is what keeps the board glued to the water that is actually drawn.
 */
import type { SwellConfig, SwellPreset, WaveParams, WaveSample } from './types';

export const SWELL_CONFIGS: Record<SwellPreset, SwellConfig> = {
  classic15: {
    id: 'classic15',
    label: '15m',
    faceHeight: 15,
    faceWidth: 23,
    power: 2,
    peelSpeed: 12.5,
    waveSpeed: 11,
    hollow: 21,
    rideLength: 470,
    push: 0.0375,
    restLine: 0.48,
    lipGrace: 1.8,
    scoreScale: 1,
  },
  nazare22: {
    id: 'nazare22',
    label: '22m',
    faceHeight: 22,
    faceWidth: 30,
    power: 2.2,
    peelSpeed: 15.5,
    waveSpeed: 13.5,
    hollow: 24,
    rideLength: 610,
    push: 0.0348,
    restLine: 0.56,
    lipGrace: 1.25,
    scoreScale: 1.5,
  },
  giant30: {
    id: 'giant30',
    label: '30m',
    faceHeight: 30,
    faceWidth: 37,
    power: 2.35,
    peelSpeed: 18.5,
    waveSpeed: 16,
    hollow: 30,
    rideLength: 730,
    push: 0.0335,
    restLine: 0.6,
    lipGrace: 0.95,
    scoreScale: 2.2,
  },
};

export const SWELL_ORDER: readonly SwellPreset[] = ['classic15', 'nazare22', 'giant30'];

/** Fraction of the face width where the plunging lip lands. */
export const LIP_LANDING = 0.64;
const BREAK_START = -70;
const SECTION_RATE = 0.42;

export function clamp(value: number, lo: number, hi: number): number {
  return Math.min(Math.max(value, lo), hi);
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(lo: number, hi: number, value: number): number {
  const t = clamp((value - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
}

function bell(value: number): number {
  return Math.exp(-value * value);
}

// --------------------------------------------------------------- the wave line

/** [GPU] Relative size of the wave along the line; `q` = metres ahead of the break. */
function waveSwellSize(q: number): number {
  const collapse = mix(0.5, 1, smoothstep(-36, 5, q));
  // The second canyon swell converges here and stacks the peak up.
  const converge = 1 + 0.16 * bell((q - 26) / 62);
  const shoulder = mix(1, 0.34, smoothstep(55, 280, q));
  return collapse * converge * shoulder;
}

/** [GPU] The canyon ends: past `channelX` the swell fades into deep, safe water. */
function waveChannel(p: WaveParams, x: number): number {
  return 1 - 0.8 * smoothstep(p.channelX - 40, p.channelX + 190, x);
}

/** [GPU] */
function waveWidth(p: WaveParams, q: number): number {
  return p.width * (1 + 0.4 * smoothstep(45, 240, q) + 0.15 * (1 - smoothstep(-40, 0, q)));
}

/** [GPU] The line bows toward the shore at the peak, as it does over the canyon. */
export function waveCrestZ(p: WaveParams, x: number): number {
  const q = (x - p.breakX - 20) / 85;
  return 9 * (Math.sqrt(1 + q * q) - 1);
}

/** [GPU] Unit cross-section: `d` metres shoreward of the crest. */
function waveProfile(d: number, width: number, power: number): number {
  const round = 0.07 * width;
  const u = (0.5 * (d + Math.sqrt(d * d + round * round))) / width;
  const face = Math.pow(Math.max(1 - u, 0.0001), power);
  const back = bell(Math.min(d, 0) / (1.7 * width));
  return face * back - 0.07 * bell((u - 1.15) / 0.45);
}

/** [GPU] Whitewater coverage, 0..1. */
function waveFoam(p: WaveParams, x: number, z: number): number {
  const q = x - p.breakX;
  const d = waveCrestZ(p, x) - z;
  const width = waveWidth(p, q);
  const front = 1 - smoothstep(-12, 1, q + 5 * Math.abs(d / width - 0.55));
  const top = smoothstep(-14, -3, d);
  const reach = width + 9 + clamp(-0.35 * q, 0, 70);
  const bottom = 1 - smoothstep(reach - 12, reach + 8, d);
  const alive = smoothstep(0.22, 0.5, waveChannel(p, x));
  return front * top * bottom * alive;
}

/** [GPU] Height of the sea surface. */
export function waveHeight(p: WaveParams, x: number, z: number): number {
  const q = x - p.breakX;
  const d = waveCrestZ(p, x) - z;
  const width = waveWidth(p, q);
  const channel = waveChannel(p, x);
  const size = p.amp * waveSwellSize(q) * channel;
  let h = size * waveProfile(d, width, p.power);

  // Collapsed whitewater piles up in front of the broken wave.
  const broken = (1 - smoothstep(-30, 2, q)) * smoothstep(0.22, 0.5, channel);
  h += size * 0.32 * broken * bell((d / width - 0.72) / 0.34);

  // Secondary canyon swell: an oblique ridge running into the peak from behind.
  const e = d + 0.46 * (x - p.peakX);
  h +=
    size *
    0.24 *
    bell(e / (0.62 * p.width)) *
    (1 - smoothstep(-46, -9, d)) *
    bell((x - p.peakX) / 190);

  // The next waves of the set, further out.
  h += p.amp * 0.4 * bell((d + 235) / 40);
  h += p.amp * 0.045 * Math.sin(0.043 * d) * (1 - smoothstep(-320, -90, d));

  // Atlantic wind chop and the churn of the foam ball, fixed to the water.
  const zg = z - p.flow;
  const near = bell((q - 30) / 190);
  h +=
    near *
    (0.1 * Math.sin(0.52 * x + 0.33 * zg) +
      0.08 * Math.sin(0.87 * zg - 0.24 * x + 1.7) +
      0.05 * Math.sin(1.13 * x - 0.71 * zg + 0.6));
  const churn = broken * smoothstep(-8, 4, d) * (1 - smoothstep(width, width + 22, d));
  h += churn * near * (1.5 * Math.sin(0.31 * x + 0.8 * p.time) * Math.sin(0.27 * zg) + 0.7 * Math.sin(0.83 * x - 0.6 * zg));
  return h;
}

/** [GPU] How far the lip has thrown at this point of the line, 0..1. */
function lipThrow(p: WaveParams, x: number): number {
  const q = x - p.breakX;
  return (1 - smoothstep(0.5 * p.hollow, 1.2 * p.hollow, q)) * smoothstep(0.6, 0.85, waveChannel(p, x));
}

/** [GPU] Shoreward distance of the lip from the crest; `s` = 0 at the crest, 1 at the tip. */
function lipOut(p: WaveParams, x: number, s: number): number {
  return s * lipThrow(p, x) * LIP_LANDING * waveWidth(p, x - p.breakX);
}

/** [GPU] Height of the lip sheet: a plunging jet that lands on the lower face. */
function lipHeightAt(p: WaveParams, x: number, s: number): number {
  const crest = waveCrestZ(p, x);
  const width = waveWidth(p, x - p.breakX);
  const top = waveHeight(p, x, crest + 0.03 * width);
  const land = waveHeight(p, x, crest - LIP_LANDING * width);
  const out = s * lipThrow(p, x);
  return top + 0.08 * (top - land) * out * (1 - out) - (top - land) * out * out;
}

// ------------------------------------------------------------------ parameters

interface Calibration {
  amp: number;
  peakSize: number;
}

/** Scale the unit wave so the tallest section measures exactly `faceHeight`. */
function calibrate(swell: SwellConfig): Calibration {
  let lo = Infinity;
  let hi = -Infinity;
  for (let d = -swell.faceWidth; d < swell.faceWidth * 2.5; d += 0.1) {
    const h = waveProfile(d, swell.faceWidth, swell.power);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  }
  let peakSize = 0;
  for (let q = -40; q < 200; q += 0.5) peakSize = Math.max(peakSize, waveSwellSize(q));
  return { amp: swell.faceHeight / ((hi - lo) * peakSize), peakSize };
}

const CALIBRATION: Record<SwellPreset, Calibration> = {
  classic15: calibrate(SWELL_CONFIGS.classic15),
  nazare22: calibrate(SWELL_CONFIGS.nazare22),
  giant30: calibrate(SWELL_CONFIGS.giant30),
};

/** Where the wave is breaking right now. Sections run fast, then stall and throw. */
export function breakingX(t: number, swell: SwellConfig): number {
  return BREAK_START + swell.peelSpeed * t + 0.3 * swell.peelSpeed * Math.sin(SECTION_RATE * t);
}

/** Speed of the breaking point. */
export function breakingSpeed(t: number, swell: SwellConfig): number {
  return swell.peelSpeed * (1 + 0.3 * SECTION_RATE * Math.cos(SECTION_RATE * t));
}

export function waveParams(t: number, swell: SwellConfig): WaveParams {
  const { amp, peakSize } = CALIBRATION[swell.id];
  // The swell feels the canyon and stands up while you are still on the rope.
  const grow = mix(0.66, 1, smoothstep(0, 8, t));
  const breakX = breakingX(t, swell);
  return {
    amp: amp * grow,
    width: swell.faceWidth,
    power: swell.power,
    breakX,
    peakX: breakX + 30 + 8 * Math.sin(0.23 * t),
    hollow: swell.hollow * (1 - 0.2 * Math.cos(SECTION_RATE * t)),
    channelX: swell.rideLength,
    flow: swell.waveSpeed * t,
    time: t,
    faceScale: (swell.faceHeight * grow) / peakSize,
  };
}

// --------------------------------------------------------------------- sampling

const EPS = 0.2;

export function sampleWaveAt(p: WaveParams, x: number, z: number): WaveSample {
  const height = waveHeight(p, x, z);
  const gradX = (waveHeight(p, x + EPS, z) - waveHeight(p, x - EPS, z)) / (2 * EPS);
  const gradZ = (waveHeight(p, x, z + EPS) - waveHeight(p, x, z - EPS)) / (2 * EPS);
  const length = Math.hypot(gradX, 1, gradZ);

  const pocket = x - p.breakX;
  const width = waveWidth(p, pocket);
  const channel = waveChannel(p, x);
  const crestDistance = waveCrestZ(p, x) - z;
  const faceU = crestDistance / width;
  const localFaceHeight = p.faceScale * waveSwellSize(pocket) * channel;
  const crestTop = p.amp * waveSwellSize(pocket) * channel * 0.97;

  const line = smoothstep(-10, -3, pocket) * (1 - smoothstep(0.55 * p.hollow, 1.05 * p.hollow, pocket));
  const tube = smoothstep(0.08, 0.22, faceU) * (1 - smoothstep(0.62, 0.8, faceU));
  const barrelDepth = line * tube * smoothstep(0.6, 0.85, channel);

  return {
    height,
    nx: -gradX / length,
    ny: 1 / length,
    nz: -gradZ / length,
    gradX,
    gradZ,
    slope: gradZ,
    faceProgress: clamp((height - (crestTop - localFaceHeight)) / Math.max(localFaceHeight, 0.01), 0, 1),
    faceU,
    crestDistance,
    pocket,
    foamIntensity: waveFoam(p, x, z),
    inBarrelZone: barrelDepth > 0.3,
    barrelDepth,
    lipHeight: lipHeightAt(p, x, 1),
    lipOverhang: lipOut(p, x, 1),
    localFaceHeight,
  };
}

/** Everything about the water at (x, z) at wave time `t`. */
export function sampleWave(x: number, z: number, t: number, swell: SwellConfig): WaveSample {
  return sampleWaveAt(waveParams(t, swell), x, z);
}

/** Point on the throwing lip, for effects. `s` = 0 at the crest, 1 at the tip. */
export function sampleLip(p: WaveParams, x: number, s: number): { y: number; z: number } {
  return { y: lipHeightAt(p, x, s), z: waveCrestZ(p, x) - lipOut(p, x, s) };
}
