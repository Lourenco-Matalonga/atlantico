/** The mix follows the ride without flooding the audio thread with work. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SoundEngine, type NazareAudioParams } from '../shared/audio';

const SECONDS = 20;
let scheduled = 0;
/** What every parameter was last told to become. */
let targets: Map<object, number>;
let clock: { currentTime: number };

function param(): object {
  const self = {
    value: 0,
    setTargetAtTime(target: number): void {
      scheduled += 1;
      targets.set(self, target);
    },
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {},
  };
  return self;
}

/** Stands in for any audio node: has whatever parameter it is asked for, and connects to anything. */
function node(): unknown {
  const params = new Map<string, unknown>();
  const own: Record<string, unknown> = { connect: () => undefined, disconnect: () => undefined, start: () => undefined, stop: () => undefined, addEventListener: () => undefined };
  return new Proxy(own, {
    get(target, key) {
      if (typeof key !== 'string') return undefined;
      if (key in target) return target[key];
      if (!params.has(key)) params.set(key, param());
      return params.get(key);
    },
    set: (target, key, value) => Reflect.set(target, key, value),
  });
}

class PaperContext {
  currentTime = 0;
  state = 'running';
  sampleRate = 8000;
  destination = node();
  constructor() {
    clock = this;
  }
  createGain = node;
  createBiquadFilter = node;
  createOscillator = node;
  createBufferSource = node;
  createDelay = node;
  createDynamicsCompressor = node;
  createBuffer(_channels: number, length: number): unknown {
    const data = new Float32Array(length);
    return { getChannelData: () => data, length, duration: length / this.sampleRate };
  }
  resume = (): Promise<void> => Promise.resolve();
  suspend = (): Promise<void> => Promise.resolve();
}

const RIDE: NazareAudioParams = { speedKmh: 55, carveIntensity: 0.4, lipProximity: 0.3, barrelDepth: 0, towActive: false, underwater: false };

function riding(): SoundEngine {
  const engine = new SoundEngine();
  engine.unlock();
  engine.startNazareAmbience();
  scheduled = 0;
  targets.clear();
  return engine;
}

/** Changes sent to the audio thread per second, for a display drawing `hz` frames a second. */
function perSecond(engine: SoundEngine, hz: number, at: (t: number) => NazareAudioParams): number {
  for (let i = 0; i < SECONDS * hz; i += 1) {
    clock.currentTime += 1 / hz;
    engine.updateNazareAudio(at(i / hz));
  }
  return scheduled / SECONDS;
}

beforeEach(() => {
  scheduled = 0;
  targets = new Map();
  vi.stubGlobal('window', { AudioContext: PaperContext, addEventListener() {} });
  vi.stubGlobal('document', { hidden: false, addEventListener() {} });
});

describe('the Nazaré mix', () => {
  /** Everything moving at once, about as fast as a ride ever does. */
  const lively = (t: number): NazareAudioParams => ({
    ...RIDE,
    speedKmh: 55 + 20 * Math.sin(t),
    carveIntensity: 0.5 + 0.5 * Math.sin(2 * t),
    lipProximity: 0.5 + 0.5 * Math.sin(0.7 * t),
    barrelDepth: Math.max(0, Math.sin(0.4 * t)),
  });

  it('costs no more on a fast screen than on a slow one', () => {
    const at60 = perSecond(riding(), 60, lively);
    const at240 = perSecond(riding(), 240, lively);
    expect(at60).toBeGreaterThan(50);
    // Twenty parameters sixty times a second would be 1200.
    expect(at60).toBeLessThan(400);
    expect(at240).toBeLessThan(400);
  });

  it('goes quiet when nothing changes', () => {
    expect(perSecond(riding(), 60, () => RIDE)).toBeLessThan(2);
  });

  it('still ends up where the ride is', () => {
    const [fast, slow] = [240, 20].map((hz) => {
      const engine = riding();
      perSecond(engine, hz, (t) => (t > SECONDS - 1 ? { ...RIDE, barrelDepth: 1, lipProximity: 1 } : lively(t)));
      return [...targets.values()];
    });
    expect(fast!.length).toBe(slow!.length);
    fast!.forEach((target, i) => expect(Math.abs(target - slow![i]!)).toBeLessThanOrEqual(0.009 * Math.abs(target) + 1e-3));
  });

  it('goes under water at once, in the middle of whatever it was doing', () => {
    const engine = riding();
    perSecond(engine, 60, lively);
    const before = scheduled;
    clock.currentTime += 0.001;
    engine.updateNazareAudio({ ...RIDE, underwater: true });
    expect(scheduled).toBeGreaterThan(before);
  });
});
