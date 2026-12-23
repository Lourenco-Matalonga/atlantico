/**
 * The Nazaré Canyon wave as a pure function of (x, z, t).
 *
 * `WAVE_GLSL` in `waveGlsl.ts` is a line-for-line port of the functions marked
 * [GPU]; `nazareWave.test.ts` executes both and fails if they drift apart, which
 * is what keeps the board glued to the water that is actually drawn.
 */
import type { SwellConfig, SwellPreset, WaveCharacter, WaveParams, WaveSample } from './types';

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
    push: 0.0365,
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
    push: 0.0342,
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
    push: 0.0325,
    scoreScale: 2.2,
  },
};

export const SWELL_ORDER: readonly SwellPreset[] = ['classic15', 'nazare22', 'giant30'];

/** Fraction of the face width where the plunging lip lands on an average wave. */
export const LIP_LANDING = 0.64;
/** Metres over which the two walls melt into one rounded peak. */
export const PEAK_ROUND = 24;
/** Seconds from the start of the tow until the peak throws. */
export const PEAK_BREAKS_AT = 6.8;
/**
 * Both walls surge and stall to the same rhythm, so a left is exactly as hard as a right. A slower swing
 * runs underneath it: the sandbank is never the same shape twice, and no fixed pace keeps up with all of it.
 */
const SECTION_RATE = 0.42;
const SURGE = 0.3;
const BANK_RATE = 0.23;
const BANK = 0.35;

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

// ---------------------------------------------------------- one wave of the set

/** The textbook wave: every number at its mean. Wave seed 0. */
const TEXTBOOK: WaveCharacter = { seed: 0, height: 1, hollow: 1, slab: 0, bowl: 0, bowlAt: 0.5, bowlSpan: 60, wind: 1, phase: 0, bank: 0 };

/** Integer hash to 0..1: the same on every machine, unlike anything built on Math.sin. */
function dice(seed: number, roll: number): number {
  let h = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(roll + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

let lastCharacter = TEXTBOOK;

/**
 * What the canyon makes of wave number `seed`. Pure: the same seed is always the same wave.
 * Everything here is mirrored about the peak, so a left and a right stay the same ride.
 */
export function waveCharacter(seed: number): WaveCharacter {
  if (seed === 0) return TEXTBOOK;
  if (seed === lastCharacter.seed) return lastCharacter;
  lastCharacter = {
    seed,
    // The bowl adds up to 6% of its own, so the tallest section stays within 12% of the forecast.
    height: mix(0.88, 1.06, dice(seed, 0)),
    hollow: mix(0.9, 1.16, dice(seed, 1)),
    slab: mix(-1, 1, dice(seed, 2)),
    bowl: mix(0.35, 1, dice(seed, 3)),
    bowlAt: mix(0.34, 0.66, dice(seed, 4)),
    bowlSpan: mix(45, 80, dice(seed, 5)),
    wind: mix(0.7, 1.35, dice(seed, 6)),
    phase: mix(-0.6, 0.6, dice(seed, 7)),
    bank: mix(-Math.PI, Math.PI, dice(seed, 8)),
  };
  return lastCharacter;
}

/** What a surfer would call this one from the channel. */
export function describeWave(seed: number): string {
  const wave = waveCharacter(seed);
  if (seed === 0) return 'Textbook peak';
  if (wave.slab > 0.5) return wave.height > 1 ? 'Heavy slab' : 'Shallow slab';
  if (wave.bowl > 0.78) return wave.bowlAt < 0.5 ? 'Early bowl' : 'Late bowl';
  if (wave.hollow > 1.08) return 'Long tube';
  if (wave.slab < -0.55) return 'Rolling wall';
  if (wave.height > 1) return 'Set wave';
  return wave.wind > 1.1 ? 'Wind-combed wall' : 'Clean wall';
}

// --------------------------------------------------------------- the wave line

/**
 * [GPU] The A-frame in one number: metres ahead of whichever wall is breaking.
 * Positive on both open faces, negative between the two breaking points, and
 * rounded off at the peak so there is never a crease in the water.
 */
export function wavePocket(p: WaveParams, x: number): number {
  const across = 2 * x - p.breakRightX - p.breakLeftX;
  return 0.5 * (p.breakLeftX - p.breakRightX + Math.sqrt(across * across + PEAK_ROUND * PEAK_ROUND));
}

/** [GPU] Inverse of `wavePocket`: the x on wall `dir` (-1 or 1) that is `q` metres ahead of the break. */
export function waveLineX(p: WaveParams, dir: number, q: number): number {
  const reach = Math.max(2 * q + p.breakRightX - p.breakLeftX, PEAK_ROUND);
  return 0.5 * (p.breakRightX + p.breakLeftX + dir * Math.sqrt(reach * reach - PEAK_ROUND * PEAK_ROUND));
}

/** Middle of the A-frame: the peak before it breaks, the avalanche after. */
export function peakX(p: WaveParams): number {
  return 0.5 * (p.breakRightX + p.breakLeftX);
}

/** [GPU] Relative size of the wave along the line; `q` = metres ahead of the break. */
function waveSwellSize(q: number): number {
  const collapse = mix(0.5, 1, smoothstep(-36, 5, q));
  // The second canyon swell converges here and stacks the peak up.
  const converge = 1 + 0.16 * bell((q - 26) / 62);
  // Ahead of the pocket the wall leans back and goes fat: there is no slope out there to drive a board.
  const shoulder = mix(1, 0.34, smoothstep(40, 170, q));
  return collapse * converge * shoulder;
}

/** [GPU] The speed bowl: a stretch of either wall where the canyon focuses the swell and it doubles up. */
export function waveBowl(p: WaveParams, x: number): number {
  return p.bowl * bell((Math.sqrt(x * x + 4) - p.bowlAt) / p.bowlSpan);
}

/** [GPU] Length of the hollow section at this point of the line. */
export function waveHollow(p: WaveParams, x: number): number {
  return p.hollow * (1 + 0.3 * waveBowl(p, x));
}

/** [GPU] Concavity of the face: slabs and bowls are steeper on top and scooped out in the middle. */
function wavePower(p: WaveParams, x: number): number {
  return p.power * (1 + 0.1 * p.slab + 0.16 * waveBowl(p, x));
}

/** [GPU] Where the lip comes down, as a fraction of the face width. */
export function lipLanding(p: WaveParams): number {
  return LIP_LANDING + 0.035 * p.slab;
}

/** [GPU] The canyon ends: past either channel the swell fades into deep, safe water. */
function waveChannel(p: WaveParams, x: number): number {
  const right = smoothstep(p.channelRightX - 40, p.channelRightX + 190, x);
  const left = smoothstep(-p.channelLeftX - 40, -p.channelLeftX + 190, -x);
  return 1 - 0.8 * (right + left);
}

/** [GPU] */
export function waveWidth(p: WaveParams, q: number): number {
  return p.width * (1 + 0.5 * smoothstep(40, 170, q) + 0.15 * (1 - smoothstep(-40, 0, q)));
}

/** [GPU] The peak runs ahead over the canyon and both shoulders bend back out to sea. */
export function waveCrestZ(x: number): number {
  const bow = x / 80;
  return 10 * (Math.sqrt(1 + bow * bow) - 1);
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
  const q = wavePocket(p, x);
  const d = waveCrestZ(x) - z;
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
  const q = wavePocket(p, x);
  const d = waveCrestZ(x) - z;
  const width = waveWidth(p, q);
  const channel = waveChannel(p, x);
  const size = p.amp * waveSwellSize(q) * channel * (1 + 0.06 * waveBowl(p, x));
  let h = size * waveProfile(d, width, wavePower(p, x));

  // Collapsed whitewater piles up in front of the broken wave.
  const broken = (1 - smoothstep(-30, 2, q)) * smoothstep(0.22, 0.5, channel);
  h += size * 0.32 * broken * bell((d / width - 0.72) / 0.34);

  // Secondary canyon swells: oblique ridges running into each wall from behind.
  const e = d + 0.46 * (q - 30);
  h +=
    size *
    0.24 *
    bell(e / (0.62 * p.width)) *
    (1 - smoothstep(-46, -9, d)) *
    bell((q - 30) / 190);

  // The next waves of the set, further out (crossed Atlantic swells, faded past Nyquist reach).
  h += p.amp * 0.4 * bell((d + 235) / 40);
  h +=
    p.amp *
    (0.022 * Math.sin(0.031 * d + 0.014 * x) + 0.018 * Math.sin(0.023 * d - 0.019 * x + 1.4)) *
    (1 - smoothstep(-360, -90, d)) *
    smoothstep(-1350, -350, d);

  // Atlantic wind chop and the churn of the foam ball, fixed to the water.
  const zg = z - p.flow;
  const near = bell((q - 30) / 190);
  h +=
    near *
    p.wind *
    (0.1 * Math.sin(0.52 * x + 0.33 * zg) +
      0.08 * Math.sin(0.87 * zg - 0.24 * x + 1.7) +
      0.05 * Math.sin(1.13 * x - 0.71 * zg + 0.6));
  const churn = broken * smoothstep(-8, 4, d) * (1 - smoothstep(width, width + 22, d));
  h +=
    churn *
    (1.7 * Math.sin(0.19 * x + 0.9 * p.time) * Math.sin(0.23 * zg + 0.7) +
      1.3 * Math.sin(0.37 * x - 0.7 * p.time) * Math.sin(0.33 * zg) +
      0.7 * Math.sin(0.83 * x - 0.6 * zg));
  return h;
}

/** [GPU] How far the lip has thrown at this point of the line, 0..1. */
export function lipThrow(p: WaveParams, x: number): number {
  const q = wavePocket(p, x);
  const hollow = waveHollow(p, x);
  return (1 - smoothstep(0.62 * hollow, 1.3 * hollow, q)) * smoothstep(0.6, 0.85, waveChannel(p, x));
}

/** [GPU] Shoreward distance of the lip from the crest; `s` = 0 at the crest, 1 at the tip. */
function lipOut(p: WaveParams, x: number, s: number): number {
  return s * lipThrow(p, x) * lipLanding(p) * waveWidth(p, wavePocket(p, x));
}

/** [GPU] Height of the lip sheet: it leaves the crest level, arches over and lands steeply on the lower face. */
function lipHeightAt(p: WaveParams, x: number, s: number): number {
  const crest = waveCrestZ(x);
  const width = waveWidth(p, wavePocket(p, x));
  const top = waveHeight(p, x, crest + 0.03 * width);
  const land = waveHeight(p, x, crest - lipLanding(p) * width);
  const out = s * lipThrow(p, x);
  const jet = 1 - out * out;
  const arch = mix(jet, Math.sqrt(Math.max(jet, 0)), 0.55);
  return land + (top - land) * (arch + 0.1 * out * (1 - out));
}

/** [GPU] How big the splash is where the lip has landed, 0..1: knee deep at the mouth of the tube, a rolling heap where it has been landing for a while. */
export function splashSize(p: WaveParams, x: number): number {
  const q = wavePocket(p, x);
  const hollow = waveHollow(p, x);
  const landed = smoothstep(0.86, 1, lipThrow(p, x)) * (1 - smoothstep(0.38 * hollow, 0.7 * hollow, q));
  return landed * (0.16 + 0.84 * (1 - smoothstep(-26, -9, q))) * smoothstep(-46, -28, q);
}

/** [GPU] Distance of the splash from the crest line; `v` runs -1 (its wall side) .. 1 (the side facing the beach). */
export function splashOut(p: WaveParams, x: number, v: number): number {
  const width = waveWidth(p, wavePocket(p, x));
  // Nearly all of it is thrown forward: inside the tube there is only what runs back up the wall.
  return lipOut(p, x, 1) + width * (0.02 + v * mix(0.05, 0.05 + 0.3 * splashSize(p, x), smoothstep(-0.1, 0.4, v)));
}

/** [GPU] The most the splash ever stands above the water, metres. */
export function splashHeight(p: WaveParams, x: number, v: number): number {
  return p.amp * 0.3 * splashSize(p, x) * Math.max(1 - v * v, 0);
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

/** How far either wall has peeled from the peak. Negative until the peak throws. */
function peeled(t: number, swell: SwellConfig, seed: number): number {
  const { phase, bank } = waveCharacter(seed);
  return (
    swell.peelSpeed *
    (t - PEAK_BREAKS_AT + SURGE * (Math.sin(SECTION_RATE * t + phase) - Math.sin(phase)) + BANK * (Math.sin(BANK_RATE * t + bank) - Math.sin(BANK_RATE * PEAK_BREAKS_AT + bank)))
  );
}

/** Breaking point of the right-hand wall. Sections run fast, then stall and throw. */
export function breakRightX(t: number, swell: SwellConfig, seed = 0): number {
  return peeled(t, swell, seed);
}

/** Breaking point of the left-hand wall: the mirror image. */
export function breakLeftX(t: number, swell: SwellConfig, seed = 0): number {
  return -peeled(t, swell, seed);
}

/** Speed at which each wall runs away from the peak. */
export function breakingSpeed(t: number, swell: SwellConfig, seed = 0): number {
  const { phase, bank } = waveCharacter(seed);
  return swell.peelSpeed * (1 + SURGE * SECTION_RATE * Math.cos(SECTION_RATE * t + phase) + BANK * BANK_RATE * Math.cos(BANK_RATE * t + bank));
}

let lastParams: { t: number; id: SwellPreset; seed: number; params: WaveParams } | null = null;

/** Wave number `seed` of the set at wave time `t`: every number the GPU needs to draw this exact water. */
export function waveParams(t: number, swell: SwellConfig, seed = 0): WaveParams {
  // Every step starts from the instant the last one ended at.
  if (lastParams && lastParams.t === t && lastParams.id === swell.id && lastParams.seed === seed) return lastParams.params;
  const params = freezeWave(t, swell, seed);
  lastParams = { t, id: swell.id, seed, params };
  return params;
}

function freezeWave(t: number, swell: SwellConfig, seed: number): WaveParams {
  const { amp, peakSize } = CALIBRATION[swell.id];
  const wave = waveCharacter(seed);
  // The swell feels the canyon and stands up while you are still on the rope.
  const grow = mix(0.62, 1, smoothstep(0, PEAK_BREAKS_AT, t)) * wave.height;
  // Sections breathe: they stretch out fast and open, then stall, stand up and throw.
  const breath = 1 - 0.2 * Math.cos(SECTION_RATE * t + wave.phase);
  // The peak crumbles before it throws, so nobody comes off the rope and falls through a lip that is already out.
  const ripe = mix(0.3, 1, smoothstep(PEAK_BREAKS_AT - 1.5, PEAK_BREAKS_AT + 2.2, t));
  return {
    amp: amp * grow,
    width: swell.faceWidth,
    power: swell.power,
    breakRightX: breakRightX(t, swell, seed),
    breakLeftX: breakLeftX(t, swell, seed),
    hollow: swell.hollow * wave.hollow * breath * ripe,
    slab: wave.slab,
    bowl: wave.bowl,
    bowlAt: wave.bowlAt * swell.rideLength,
    bowlSpan: wave.bowlSpan,
    wind: wave.wind,
    section: smoothstep(0.85, 1.15, breath),
    channelRightX: swell.rideLength,
    channelLeftX: -swell.rideLength,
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

  const pocket = wavePocket(p, x);
  const width = waveWidth(p, pocket);
  const channel = waveChannel(p, x);
  const bowl = waveBowl(p, x);
  const hollow = waveHollow(p, x);
  const crestDistance = waveCrestZ(x) - z;
  const faceU = crestDistance / width;
  const size = waveSwellSize(pocket) * channel * (1 + 0.06 * bowl);
  const localFaceHeight = p.faceScale * size;
  const crestTop = p.amp * size * 0.97;

  // In the tube means under it: the sheet has to reach out past the surfer, with room to stand below.
  const reach = lipThrow(p, x) * lipLanding(p);
  const line = smoothstep(-10, -3, pocket) * (1 - smoothstep(0.5 * hollow, 0.9 * hollow, pocket));
  const barrelDepth = line * smoothstep(0.17, 0.27, faceU) * smoothstep(-0.01, 0.06, reach - faceU);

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
    side: x < peakX(p) ? 'left' : 'right',
    pocket,
    bowl,
    foamIntensity: waveFoam(p, x, z),
    inBarrelZone: barrelDepth > 0.3,
    barrelDepth,
    lipHeight: lipHeightAt(p, x, 1),
    lipOverhang: lipOut(p, x, 1),
    localFaceHeight,
  };
}

/** Everything about the water at (x, z) at wave time `t` of wave number `seed`. */
export function sampleWave(x: number, z: number, t: number, swell: SwellConfig, seed = 0): WaveSample {
  return sampleWaveAt(waveParams(t, swell, seed), x, z);
}

/** Point on the throwing lip, for effects. `s` = 0 at the crest, 1 at the tip. */
export function sampleLip(p: WaveParams, x: number, s: number): { y: number; z: number } {
  return { y: lipHeightAt(p, x, s), z: waveCrestZ(x) - lipOut(p, x, s) };
}
