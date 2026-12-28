/** The mix follows the ride without flooding the audio thread with work. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SoundEngine, type NazareAudioParams } from '../shared/audio';

const SECONDS = 20;
let scheduled = 0;
/** What every parameter was last told to become, and how quickly. */
let targets: Map<object, number>;
let hurry: Map<object, number>;
let clock: { currentTime: number };

function param(): object {
  const self = {
    value: 0,
    setTargetAtTime(target: number, _at: number, tau: number): void {
      scheduled += 1;
      targets.set(self, target);
      hurry.set(self, tau);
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
  hurry = new Map();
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

  describe('tells where you are with your eyes shut', () => {
    type Dial = { name: string; of(graph: Record<string, Record<string, object>>): object };
    const dial = (name: string, param: 'gain' | 'frequency' | 'threshold'): Dial => ({ name, of: (graph) => (param === 'threshold' ? graph[name]!.threshold! : graph[name]![param]!) });
    const OUTSIDE = dial('openAir', 'frequency');
    const THROB = dial('tubeGain', 'gain');
    const WIND = dial('windGain', 'gain');
    const GALE = dial('galeGain', 'gain');
    const SQUEEZE = dial('squeeze', 'threshold');
    const CHURN = dial('cavitationGain', 'gain');
    const WEIGHT = dial('depthGain', 'gain');
    const ENGINE = dial('jetGain', 'gain');

    /** Settle into each moment in turn and read the dials there. */
    function listen(...moments: Partial<NazareAudioParams>[]): (dial: Dial) => { at: number; within: number }[] {
      const engine = riding();
      const { nazare } = engine as unknown as { nazare: Record<string, Record<string, object>> };
      const read: { at: Map<object, number>; within: Map<object, number> }[] = [];
      for (const moment of moments) {
        clock.currentTime += 0.2;
        engine.updateNazareAudio({ ...RIDE, ...moment });
        read.push({ at: new Map(targets), within: new Map(hurry) });
      }
      return (which) => read.map(({ at, within }) => ({ at: at.get(which.of(nazare)) ?? 0, within: within.get(which.of(nazare)) ?? 0 }));
    }

    it('shuts the wind out as the tube closes, and lets a deep throb in', () => {
      const depths = [0, 0.3, 0.6, 1];
      const read = listen(...depths.map((barrelDepth) => ({ barrelDepth })));
      const [outside, throb, squeeze] = [OUTSIDE, THROB, SQUEEZE].map((which) => read(which).map(({ at }) => at));
      for (let i = 1; i < depths.length; i += 1) {
        expect(outside![i]!).toBeLessThan(outside![i - 1]!);
        expect(throb![i]!).toBeGreaterThan(throb![i - 1]!);
        expect(squeeze![i]!).toBeLessThan(squeeze![i - 1]!);
      }
      expect(outside![0]!).toBeGreaterThan(15000);
      expect(outside![3]!).toBeLessThan(600);
      expect(throb![0]!).toBe(0);
    });

    it('takes its time going in and blows wide open coming out', () => {
      const outside = listen({ barrelDepth: 0 }, { barrelDepth: 1 }, { barrelDepth: 0, gust: 1 })(OUTSIDE);
      expect(outside[1]!.within).toBeGreaterThan(0.1);
      expect(outside[2]!.within).toBeLessThan(0.05);
      expect(outside[2]!.at).toBeGreaterThan(15000);
      const gale = listen({ barrelDepth: 1 }, { gust: 1 }, { gust: 0.4 }, { gust: 0 })(GALE).map(({ at }) => at);
      expect(gale[1]!).toBeGreaterThan(gale[2]!);
      expect(gale[2]!).toBeGreaterThan(gale[3]!);
      expect(gale[3]!).toBe(0);
    });

    it('roars past the ears down a steep wall', () => {
      const wind = listen({ plunge: 0 }, { plunge: 1 })(WIND).map(({ at }) => at);
      expect(wind[1]!).toBeGreaterThan(1.8 * wind[0]!);
    });

    it('is all weight and churning under water, with nothing of the air or the ski', () => {
      const read = listen({ towActive: true }, { towActive: true, barrelDepth: 1, underwater: true }, {});
      for (const heavy of [CHURN, WEIGHT]) expect(read(heavy).map(({ at }) => at > 0)).toEqual([false, true, false]);
      for (const dry of [WIND, THROB, ENGINE, GALE]) expect(read(dry)[1]!.at, dry.name).toBe(0);
      expect(read(ENGINE)[0]!.at).toBeGreaterThan(0);
    });
  });

  it('plays every sound of a ride without a word of complaint', () => {
    const engine = riding();
    // The engine swallows whatever goes wrong with sound: here it may not have to.
    const guard = vi.spyOn(engine as unknown as { guard(run: () => void): void }, 'guard').mockImplementation((play) => play());
    vi.stubGlobal('setTimeout', () => 0);
    expect(() => {
      engine.playRopeRelease();
      engine.playRailCarve(1);
      engine.playBoardSlap(1);
      engine.playBarrelBonus();
      engine.playWipeoutSplash();
      engine.playSurfWarning();
      engine.stopAllLoops();
    }).not.toThrow();
    expect(guard).toHaveBeenCalled();
    vi.unstubAllGlobals();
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
