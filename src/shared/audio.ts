/**
 * ATLÂNTICO procedural sound engine — zero audio assets, everything is
 * synthesised with WebAudio at runtime.
 *
 * Contract for game builders:
 *  - Every public method is safe to call at any time (before a user gesture,
 *    while muted, with WebAudio missing). Nothing here ever throws.
 *  - `start*Ambience()` is idempotent. If the AudioContext is still locked the
 *    request is remembered and starts on the first user gesture.
 *  - `update*Audio()` is cheap and designed to be called every frame.
 *  - The app shell calls `stopAllLoops()` on every route change.
 */

export interface PortoAudioParams {
  speedKmh: number;
  /** 0..1 */
  throttle: number;
  isCobblestone: boolean;
  /** Drone flyover camera: motor fades out, rotors + high wind fade in. */
  isFlying: boolean;
  /** What is under the bonnet; `none` on foot. */
  motor: 'scooter' | 'car' | 'sport' | 'bike' | 'truck' | 'none';
  /** 0..1 — how close the nearest police siren is. */
  siren: number;
  /** -1..1 — the siren's side of the view: left to right. */
  sirenPan?: number;
  /** 0..1 — how hard the tyres are sliding. */
  squeal?: number;
}

/**
 * Each of Porto's motors: a two-stroke Vespa's buzz, a taxi's four, a V10's roar, a superbike's howl, a diesel's rumble.
 * `wave` and `harm` are the two voices of the exhaust and how far apart they sing; `revs` is how much the note climbs with speed.
 */
const MOTORS: Record<PortoAudioParams['motor'], { pitch: number; bright: number; level: number; chug: number; wave: OscillatorType; top: OscillatorType; harm: number; revs: number }> = {
  scooter: { pitch: 1.18, bright: 1.25, level: 1, chug: 1.15, wave: 'square', top: 'triangle', harm: 2.005, revs: 1 },
  car: { pitch: 1.1, bright: 0.72, level: 0.8, chug: 0.35, wave: 'sawtooth', top: 'triangle', harm: 2.005, revs: 1 },
  sport: { pitch: 1.5, bright: 1.6, level: 1.12, chug: 0.6, wave: 'sawtooth', top: 'sawtooth', harm: 2.52, revs: 1.5 },
  bike: { pitch: 2.25, bright: 2.3, level: 0.95, chug: 0.2, wave: 'sawtooth', top: 'square', harm: 2.01, revs: 2.1 },
  truck: { pitch: 0.56, bright: 0.55, level: 1.4, chug: 1.5, wave: 'sawtooth', top: 'triangle', harm: 1.5, revs: 0.7 },
  none: { pitch: 1, bright: 1, level: 0, chug: 0, wave: 'sawtooth', top: 'triangle', harm: 2.005, revs: 1 },
};

export interface NazareAudioParams {
  speedKmh: number;
  /** 0..1 — how hard the rail is engaged. */
  carveIntensity: number;
  /** 0..1 — 1 = right under the throwing lip. */
  lipProximity: number;
  /** 0..1 — 0 = open face, 1 = deep in the tube. */
  barrelDepth: number;
  towActive: boolean;
  /** True when the rescue jet-ski is approaching after a wipeout or ride exit. */
  rescueActive?: boolean;
  /** 0..1 — how close the rescue jet-ski is. */
  skiProximity?: number;
  underwater: boolean;
  /** 0..1 — how fast the bottom is falling away: air tearing past the ears down a steep, tall wall. */
  plunge?: number;
  /** 0..1 — the rush of open air on being blown out of a tube. */
  gust?: number;
}

type AmbienceKind = 'porto' | 'nazare';

interface LoopGraph {
  out: GainNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
}

interface PortoGraph extends LoopGraph {
  motorA: OscillatorNode;
  motorB: OscillatorNode;
  motorSub: OscillatorNode;
  motorFilter: BiquadFilterNode;
  motorGain: GainNode;
  chug: OscillatorNode;
  chugDepth: GainNode;
  rumbleGain: GainNode;
  rattleLfo: OscillatorNode;
  rattleGain: GainNode;
  windFilter: BiquadFilterNode;
  windGain: GainNode;
  droneA: OscillatorNode;
  droneB: OscillatorNode;
  droneGain: GainNode;
  sirenGain: GainNode;
  sirenPan: StereoPannerNode | null;
  squealFilter: BiquadFilterNode;
  squealGain: GainNode;
}

interface NazareGraph extends LoopGraph {
  bus: BiquadFilterNode;
  /** Pumps the whole mix down against the roar of the tube. */
  squeeze: DynamicsCompressorNode;
  /** Wind, spray and crash: everything the lip shuts out. */
  openAir: BiquadFilterNode;
  roarFilter: BiquadFilterNode;
  roarGain: GainNode;
  barrelGain: GainNode;
  tubeGain: GainNode;
  tubeThrob: OscillatorNode;
  crashGain: GainNode;
  sprayFilter: BiquadFilterNode;
  sprayGain: GainNode;
  windFilter: BiquadFilterNode;
  windGain: GainNode;
  galeFilter: BiquadFilterNode;
  galeGain: GainNode;
  cavitationFilter: BiquadFilterNode;
  cavitationGain: GainNode;
  depthGain: GainNode;
  jetFund: OscillatorNode;
  jetHarm: OscillatorNode;
  jetRumble: OscillatorNode;
  jetFilter: BiquadFilterNode;
  jetLfo: OscillatorNode;
  jetLope: GainNode;
  jetHissFilter: BiquadFilterNode;
  jetHissGain: GainNode;
  jetGain: GainNode;
}

const MASTER_LEVEL = 0.9;
/** Time constant for per-frame parameter smoothing (seconds). */
const SMOOTH = 0.09;
const SILENCE = 0.0001;
/** Seconds between two adjustments of the Nazaré mix. */
const MIX_INTERVAL = 0.055;

const UNLOCK_EVENTS = ['pointerup', 'mousedown', 'touchend', 'keydown', 'click'] as const;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { webkitAudioContext?: typeof AudioContext };
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private echo: GainNode | null = null;
  private whiteBuffer: AudioBuffer | null = null;
  private brownBuffer: AudioBuffer | null = null;

  private muted = false;
  private failed = false;
  private wanted: AmbienceKind | null = null;
  private porto: PortoGraph | null = null;
  private nazare: NazareGraph | null = null;
  private nazareMixedAt = -Infinity;
  private nazareUnder = false;
  /** How deep in the tube the mix last was. */
  private nazareTube = 0;
  /** Where each parameter of the Nazaré mix was last sent. */
  private readonly aimed = new WeakMap<AudioParam, number>();
  private suspendTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    if (typeof window === 'undefined') return;
    try {
      const onGesture = (): void => {
        if (!this.ctx || this.ctx.state !== 'running') this.unlock();
      };
      for (const type of UNLOCK_EVENTS) {
        window.addEventListener(type, onGesture, { capture: true, passive: true });
      }
      document.addEventListener('visibilitychange', () => {
        this.guard(() => {
          if (!this.ctx) return;
          if (document.hidden) void this.ctx.suspend().catch(() => undefined);
          else if (!this.muted) void this.ctx.resume().catch(() => undefined);
        });
      });
    } catch {
      // Listener registration can only fail in exotic sandboxes — stay silent.
    }
  }

  // ---------------------------------------------------------------- lifecycle

  /** True once the AudioContext exists and is audibly running. */
  get isReady(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  get isMuted(): boolean {
    return this.muted;
  }

  /**
   * Create / resume the AudioContext. Must be called from a user gesture the
   * first time (the engine also self-unlocks on any pointer / key event).
   */
  unlock(): void {
    this.guard(() => {
      if (this.failed) return;
      if (!this.ctx) this.createContext();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state !== 'running' && !this.muted) {
        void ctx
          .resume()
          .then(() => this.startWanted())
          .catch(() => undefined);
      } else {
        this.startWanted();
      }
    });
  }

  setMuted(muted: boolean): void {
    this.guard(() => {
      this.muted = muted;
      const { ctx, master } = this;
      if (!ctx || !master) return;
      if (this.suspendTimer !== null) {
        clearTimeout(this.suspendTimer);
        this.suspendTimer = null;
      }
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(muted ? 0 : MASTER_LEVEL, now, 0.05);
      if (muted) {
        // Park the audio thread once the fade has finished: saves battery.
        this.suspendTimer = setTimeout(() => {
          this.suspendTimer = null;
          if (this.muted) void this.ctx?.suspend().catch(() => undefined);
        }, 400);
      } else {
        void ctx
          .resume()
          .then(() => this.startWanted())
          .catch(() => undefined);
      }
    });
  }

  /** Fade out and tear down every looping layer (ambience, motors, swell). */
  stopAllLoops(): void {
    this.guard(() => {
      this.wanted = null;
      this.teardown(this.porto);
      this.teardown(this.nazare);
      this.porto = null;
      this.nazare = null;
    });
  }

  // -------------------------------------------------------------------- porto

  startPortoAmbience(): void {
    this.guard(() => {
      this.wanted = 'porto';
      this.startWanted();
    });
  }

  updatePortoAudio(params: PortoAudioParams): void {
    this.guard(() => {
      const g = this.porto;
      const ctx = this.ctx;
      if (!g || !ctx) return;
      const now = ctx.currentTime;
      const speed = Math.min(Math.max(params.speedKmh, 0) / 60, 1.3);
      const throttle = clamp01(params.throttle);
      const riding = params.isFlying ? 0 : 1;
      const motor = MOTORS[params.motor];

      // Motor: CVT-style — revs jump with throttle, then climb with road speed.
      const hz = (34 + 46 * motor.revs * Math.pow(speed, 0.8) + 20 * throttle) * motor.pitch;
      if (g.motorA.type !== motor.wave) g.motorA.type = motor.wave;
      if (g.motorB.type !== motor.top) g.motorB.type = motor.top;
      g.motorA.frequency.setTargetAtTime(hz, now, SMOOTH);
      g.motorB.frequency.setTargetAtTime(hz * motor.harm, now, SMOOTH);
      g.motorSub.frequency.setTargetAtTime(hz * 0.5, now, SMOOTH);
      g.motorFilter.frequency.setTargetAtTime((280 + 760 * throttle + 420 * speed) * motor.bright, now, SMOOTH);
      const motorLevel = riding * motor.level * (0.085 + 0.075 * throttle + 0.04 * Math.min(speed, 1));
      g.motorGain.gain.setTargetAtTime(motorLevel, now, SMOOTH);
      // Idle "putt-putt" that smooths out into a hum as revs rise.
      g.chug.frequency.setTargetAtTime(hz * 0.5, now, SMOOTH);
      g.chugDepth.gain.setTargetAtTime(
        motorLevel * motor.chug * (0.5 - 0.36 * Math.min(speed, 1)),
        now,
        SMOOTH,
      );

      // Calçada portuguesa: low rumble + speed-synced stone chatter.
      const cobble = params.isCobblestone ? riding * Math.min(speed, 1) : 0;
      g.rumbleGain.gain.setTargetAtTime(cobble * 0.5, now, 0.12);
      g.rattleGain.gain.setTargetAtTime(cobble * 0.04, now, 0.12);
      g.rattleLfo.frequency.setTargetAtTime(9 + 17 * Math.min(speed, 1), now, SMOOTH);

      // Douro breeze: gentle at rest, wind-in-the-helmet at speed, wide when flying.
      const wind = params.isFlying ? 0.11 : 0.03 + 0.085 * speed * speed;
      g.windGain.gain.setTargetAtTime(wind, now, 0.2);
      g.windFilter.frequency.setTargetAtTime(
        params.isFlying ? 820 : 460 + 380 * speed,
        now,
        0.25,
      );

      // Drone rotors during the flyover.
      g.droneGain.gain.setTargetAtTime(params.isFlying ? 0.028 : 0, now, 0.25);
      g.droneA.frequency.setTargetAtTime(168 + 26 * speed, now, 0.2);
      g.droneB.frequency.setTargetAtTime(173.5 + 27 * speed, now, 0.2);

      // Police siren: quiet even right behind you, gone when they are.
      g.sirenGain.gain.setTargetAtTime(0.045 * clamp01(params.siren) ** 1.5, now, 0.25);
      const pan = params.sirenPan ?? 0;
      g.sirenPan?.pan.setTargetAtTime(Number.isFinite(pan) ? Math.max(-1, Math.min(1, pan)) * 0.85 : 0, now, 0.18);

      // Tyres letting go: a howl that rises with how far the car is sideways.
      const squeal = riding * clamp01(params.squeal ?? 0);
      g.squealGain.gain.setTargetAtTime(squeal > 0.02 ? 0.035 + 0.075 * squeal : 0, now, squeal > 0.02 ? 0.05 : 0.12);
      g.squealFilter.frequency.setTargetAtTime(1250 + 900 * squeal + 180 * Math.min(speed, 1), now, 0.08);
    });
  }

  /** Friendly two-tone "beep-beep!" */
  playScooterHorn(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.01;
      const filter = this.filter('lowpass', 2300, 0.9);
      const nasal = this.filter('peaking', 1150, 1.4);
      nasal.gain.value = 7;
      filter.connect(nasal);
      nasal.connect(out);
      const beeps: ReadonlyArray<readonly [number, number]> = [
        [0, 0.11],
        [0.175, 0.17],
      ];
      for (const [offset, hold] of beeps) {
        for (const freq of [440, 554.37]) {
          this.heldTone({
            type: 'square',
            freq,
            at: t0 + offset,
            hold,
            release: 0.035,
            gain: 0.085,
            dest: filter,
          });
        }
      }
      this.releaseLater([filter, nasal], 0.8);
    });
  }

  /** Warm Portuguese-guitar pluck arpeggio (Dadd9) with a soft echo tail. */
  playDiscoveryChime(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.01;
      const notes = [293.66, 440, 587.33, 739.99, 880, 1318.51];
      notes.forEach((freq, i) => {
        this.pluck(freq, t0 + i * 0.075, 0.11 - i * 0.008, 1.25, out, true);
      });
    });
  }

  /** A shoe on stone. */
  playFootstep(running: boolean): void {
    this.oneShot((ctx, out) => {
      this.noiseBurst({
        brown: false,
        at: ctx.currentTime + 0.003,
        attack: 0.002,
        decay: running ? 0.06 : 0.045,
        gain: running ? 0.05 : 0.028,
        filterType: 'bandpass',
        q: 1.1,
        freq: 620 + Math.random() * 380,
        dest: out,
      });
    });
  }

  /** A gunshot in a stone street: a dry crack, a low thump and the echo off the houses. `level` 0..1 for one fired further off. */
  playGunshot(kind: 'pistol' | 'smg', level = 1): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.003;
      const heavy = kind === 'pistol';
      const loud = clamp01(level);
      this.noiseBurst({
        brown: false,
        at: t0,
        attack: 0.001,
        decay: heavy ? 0.13 : 0.07,
        gain: (heavy ? 0.3 : 0.17) * loud,
        filterType: 'lowpass',
        freq: heavy ? 5200 : 6400,
        freqTo: 700,
        sweepTime: 0.1,
        dest: out,
      });
      this.tone({
        type: 'triangle',
        freq: heavy ? 210 : 260,
        glideTo: 58,
        glideTime: 0.08,
        at: t0,
        attack: 0.001,
        decay: heavy ? 0.12 : 0.06,
        gain: (heavy ? 0.3 : 0.15) * loud,
        dest: out,
        echo: heavy,
      });
    });
  }

  /** A magazine out, a magazine in, and the slide let go. */
  playReload(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.004;
      const clicks: ReadonlyArray<readonly [at: number, freq: number, gain: number]> = [
        [0, 2400, 0.07],
        [0.34, 1500, 0.09],
        [0.58, 3100, 0.1],
      ];
      for (const [at, freq, gain] of clicks) {
        this.noiseBurst({ brown: false, at: t0 + at, attack: 0.001, decay: 0.035, gain, filterType: 'bandpass', q: 2.4, freq, dest: out });
        this.tone({ type: 'triangle', freq: freq * 0.32, at: t0 + at, attack: 0.001, decay: 0.03, gain: gain * 0.6, dest: out });
      }
    });
  }

  /** A tyre shot out: the bang, then the air leaving. */
  playTyreBurst(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.003;
      this.tone({ type: 'sine', freq: 170, glideTo: 60, glideTime: 0.09, at: t0, attack: 0.001, decay: 0.16, gain: 0.3, dest: out });
      this.noiseBurst({ brown: false, at: t0, attack: 0.002, decay: 0.5, gain: 0.12, filterType: 'bandpass', q: 0.8, freq: 2600, freqTo: 900, sweepTime: 0.45, dest: out });
    });
  }

  /** EMP blaster: charge zip, electric crackle and a falling hum. */
  playEmpBlast(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.003;
      this.tone({ type: 'sawtooth', freq: 1900, glideTo: 90, glideTime: 0.32, at: t0, attack: 0.004, decay: 0.4, gain: 0.13, dest: out, echo: true });
      this.tone({ type: 'sine', freq: 150, glideTo: 42, glideTime: 0.4, at: t0, attack: 0.004, decay: 0.5, gain: 0.32, dest: out });
      for (let i = 0; i < 6; i += 1) {
        this.noiseBurst({
          brown: false,
          at: t0 + 0.03 + i * 0.05 + Math.random() * 0.03,
          attack: 0.001,
          decay: 0.035,
          gain: 0.12 - i * 0.014,
          filterType: 'highpass',
          freq: 3200,
          dest: out,
        });
      }
    });
  }

  /** Metal on metal. `strength` 0..1. */
  playImpact(strength: number): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.003;
      const level = 0.12 + 0.3 * clamp01(strength);
      this.noiseBurst({ brown: true, at: t0, attack: 0.002, decay: 0.28, gain: level * 1.6, filterType: 'lowpass', freq: 1400, freqTo: 160, dest: out });
      for (const freq of [310, 497, 822]) {
        this.tone({ type: 'triangle', freq: freq * (0.92 + Math.random() * 0.16), at: t0, attack: 0.001, decay: 0.16, gain: level * 0.22, dest: out });
      }
    });
  }

  /** Something that does not give: a trunk, a lamp post, a house, a person, the river. */
  playThud(strength: number, kind: 'wood' | 'post' | 'stone' | 'body' | 'water'): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.003;
      const level = 0.16 + 0.34 * clamp01(strength);
      if (kind === 'water') {
        this.noiseBurst({ brown: false, at: t0, attack: 0.012, decay: 0.55, gain: level * 0.7, filterType: 'bandpass', q: 0.6, freq: 1500, freqTo: 420, dest: out });
        return;
      }
      const from = { wood: 128, post: 176, stone: 104, body: 92 }[kind];
      this.tone({ type: 'sine', freq: from, glideTo: from * 0.36, glideTime: 0.12, at: t0, attack: 0.001, decay: 0.24, gain: level * (kind === 'body' ? 0.8 : 1.3), dest: out });
      this.noiseBurst({ brown: true, at: t0, attack: 0.001, decay: kind === 'body' ? 0.09 : 0.2, gain: level * 1.5, filterType: 'lowpass', freq: kind === 'body' ? 480 : 1100, freqTo: 130, dest: out });
      if (kind === 'wood') {
        // The trunk cracks, then the crown shakes itself.
        this.noiseBurst({ brown: false, at: t0, attack: 0.001, decay: 0.05, gain: level * 0.5, filterType: 'bandpass', q: 1.4, freq: 900, dest: out });
        this.noiseBurst({ brown: false, at: t0 + 0.07, attack: 0.09, decay: 0.75, gain: level * 0.16, filterType: 'highpass', freq: 3600, dest: out });
      } else if (kind === 'post') {
        for (const freq of [421, 688, 1130, 1764]) this.tone({ type: 'triangle', freq: freq * (0.96 + Math.random() * 0.08), at: t0, attack: 0.001, decay: 0.55, gain: level * 0.13, dest: out });
      }
    });
  }

  /** Metal dragged along metal, a tenth of a second of it. */
  playScrape(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.002;
      this.noiseBurst({ brown: false, at: t0, attack: 0.012, decay: 0.12, gain: 0.07, filterType: 'bandpass', q: 3.2, freq: 1900 + Math.random() * 1500, dest: out });
    });
  }

  /** Someone else leaning on the horn. `closeness` 0..1. */
  playCarHorn(closeness: number): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.005;
      const filter = this.filter('lowpass', 1500 + 900 * clamp01(closeness), 0.8);
      filter.connect(out);
      for (const freq of [349.23, 440]) {
        this.heldTone({ type: 'sawtooth', freq, at: t0, hold: 0.26, release: 0.05, gain: 0.05 * clamp01(closeness), dest: filter });
      }
      this.releaseLater([filter], 0.8);
    });
  }

  /** Door shut, or a boot on the footboard. */
  playCarDoor(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.003;
      this.tone({ type: 'sine', freq: 132, glideTo: 58, glideTime: 0.09, at: t0, attack: 0.002, decay: 0.13, gain: 0.34, dest: out });
      this.noiseBurst({ brown: false, at: t0, attack: 0.001, decay: 0.05, gain: 0.1, filterType: 'bandpass', q: 0.9, freq: 1500, dest: out });
    });
  }

  /** Two seconds of tumblers and a rising drill, in time with the robbery. */
  playVaultDrill(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.01;
      for (let i = 0; i < 13; i += 1) {
        this.tone({ type: 'square', freq: i % 4 === 3 ? 1480 : 1120, at: t0 + i * 0.16, attack: 0.001, decay: 0.022, gain: 0.035, dest: out });
      }
      this.tone({ type: 'sawtooth', freq: 82, glideTo: 190, glideTime: 2.1, at: t0, attack: 0.4, decay: 1.75, gain: 0.03, dest: out });
    });
  }

  /** The bolt gives, the door swings, the coins fall. */
  playVaultCrack(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.005;
      this.tone({ type: 'sine', freq: 96, glideTo: 40, glideTime: 0.2, at: t0, attack: 0.002, decay: 0.42, gain: 0.45, dest: out });
      this.noiseBurst({ brown: false, at: t0, attack: 0.001, decay: 0.07, gain: 0.2, filterType: 'bandpass', q: 2, freq: 2100, dest: out });
      const coins = [1567.98, 1975.53, 2349.32, 2637.02, 3135.96, 2637.02, 3520];
      coins.forEach((freq, i) => {
        this.tone({ type: 'sine', freq, at: t0 + 0.16 + i * 0.07, attack: 0.002, decay: 0.3, gain: 0.06, dest: out, echo: true });
      });
    });
  }

  /** The brass gong under a tram driver's foot: two strokes, bright and short. `closeness` 0..1. */
  playTramBell(closeness: number): void {
    const level = clamp01(closeness);
    if (level <= 0.02) return;
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.005;
      for (const [i, at] of [0, 0.28].entries()) {
        // A struck bowl of brass: the strike tone, the hum under it and two partials that are not quite in tune with either.
        for (const [freq, gain, decay] of [[1244.5, 0.09, 0.9], [622.3, 0.05, 1.3], [2093, 0.035, 0.45], [3322.4, 0.02, 0.25]] as const) {
          this.tone({ type: 'sine', freq: freq * (i === 0 ? 1 : 0.997), at: t0 + at, attack: 0.001, decay, gain: gain * level, dest: out, echo: freq < 1500 });
        }
        this.noiseBurst({ brown: false, at: t0 + at, attack: 0.001, decay: 0.02, gain: 0.05 * level, filterType: 'bandpass', q: 2.4, freq: 3400, dest: out });
      }
    });
  }

  /** Unburnt fuel going off in a hot exhaust: one flat crack with a little body under it. */
  playBackfire(strength = 1): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.002;
      const level = 0.35 + 0.65 * clamp01(strength);
      this.noiseBurst({ brown: false, at: t0, attack: 0.001, decay: 0.045, gain: 0.3 * level, filterType: 'bandpass', q: 0.8, freq: 1250 + Math.random() * 500, dest: out });
      this.noiseBurst({ brown: true, at: t0, attack: 0.001, decay: 0.11, gain: 0.5 * level, filterType: 'lowpass', freq: 380, dest: out });
      this.tone({ type: 'sine', freq: 150, glideTo: 62, glideTime: 0.07, at: t0, attack: 0.001, decay: 0.09, gain: 0.22 * level, dest: out });
    });
  }

  /** One of the start lights coming on, or all of them going out. */
  playRaceLight(go: boolean): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.005;
      this.heldTone({ type: 'square', freq: go ? 987.77 : 493.88, at: t0, hold: go ? 0.42 : 0.14, release: 0.06, gain: 0.05, dest: out });
      this.tone({ type: 'sine', freq: go ? 1975.53 : 987.77, at: t0, attack: 0.002, decay: go ? 0.5 : 0.16, gain: 0.05, dest: out });
    });
  }

  /** Through a gate: a rising pair of notes. Ahead of the best run it is a major third, behind it a flat one. */
  playRaceGate(ahead: boolean): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.005;
      this.tone({ type: 'triangle', freq: 880, at: t0, attack: 0.002, decay: 0.16, gain: 0.09, dest: out });
      this.tone({ type: 'triangle', freq: ahead ? 1108.73 : 1046.5, at: t0 + 0.09, attack: 0.002, decay: 0.28, gain: 0.09, dest: out, echo: true });
    });
  }

  /** Over the line: a short fanfare on the Portuguese guitar. */
  playRaceWin(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.01;
      [392, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((freq, i) => this.pluck(freq, t0 + i * 0.09, 0.12, 1.5, out, true));
      this.pluck(1567.98, t0 + 0.62, 0.13, 2.2, out, true);
    });
  }

  /** Two falling notes: that is that. */
  playBusted(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.01;
      this.pluck(293.66, t0, 0.12, 0.7, out, true);
      this.pluck(220, t0 + 0.2, 0.12, 0.8, out, true);
      this.pluck(146.83, t0 + 0.42, 0.14, 1.4, out, true);
    });
  }

  // ------------------------------------------------------------------- nazaré

  startNazareAmbience(): void {
    this.guard(() => {
      this.wanted = 'nazare';
      this.startWanted();
    });
  }

  updateNazareAudio(params: NazareAudioParams): void {
    this.guard(() => {
      const g = this.nazare;
      const ctx = this.ctx;
      if (!g || !ctx) return;
      const now = ctx.currentTime;
      // Every change is smoothed over tens of milliseconds anyway: more often than this is only more work.
      if (Math.abs(now - this.nazareMixedAt) < MIX_INTERVAL && params.underwater === this.nazareUnder) return;
      this.nazareMixedAt = now;
      this.nazareUnder = params.underwater;
      const glide = (param: AudioParam, target: number, tau: number): void => this.glide(param, target, now, tau);
      const speed = Math.min(Math.max(params.speedKmh, 0) / 80, 1.2);
      const carve = clamp01(params.carveIntensity);
      const lip = clamp01(params.lipProximity);
      const barrel = clamp01(params.barrelDepth);
      const plunge = clamp01(params.plunge ?? 0);
      const gust = clamp01(params.gust ?? 0);
      const dry = params.underwater ? 0 : 1;
      // Going in, the pressure builds. Coming out, the lid flies off.
      const blownOut = barrel < this.nazareTube - 0.2;
      this.nazareTube = barrel;
      const lid = params.underwater ? 0.045 : blownOut ? 0.022 : 0.2;

      // Whole mix: wide open on the face, pressurized in the tube, muffled turbulent cavitation underwater.
      glide(g.bus.frequency, params.underwater ? 360 : 18000 * (3200 / 18000) ** barrel, lid);
      // Outside air goes first and furthest: a few metres in, the wind is only something on the other side of a wall.
      glide(g.openAir.frequency, 18000 * (460 / 18000) ** (barrel ** 0.8), lid);
      glide(g.squeeze.threshold, lerp(-10, -24, barrel), lid);

      // Atlantic swell roar — deepens and pressurizes as the barrel closes overhead.
      const roarHz = params.underwater ? 170 : lerp(410, 180, barrel) + 230 * lip * (1 - 0.75 * barrel);
      glide(g.roarFilter.frequency, roarHz, 0.12);
      glide(g.roarFilter.Q, 0.75 + 5.8 * barrel, 0.15);
      glide(g.roarGain.gain, 0.46 + 0.3 * lip * (1 - barrel) - 0.1 * barrel, blownOut ? 0.04 : 0.15);
      glide(g.barrelGain.gain, dry * barrel * 1.1, blownOut ? 0.04 : 0.15);
      // The column of air in there breathes: a throb felt more than heard, quicker the deeper it goes.
      glide(g.tubeGain.gain, dry * barrel ** 1.3 * 0.42, blownOut ? 0.05 : 0.28);
      glide(g.tubeThrob.frequency, 1.5 + 1.5 * barrel, 0.4);

      // Lip detonating overhead.
      glide(g.crashGain.gain, dry * Math.pow(lip, 1.5) * 0.18 * (1 - 0.52 * barrel), 0.1);

      // Rail spray: crisp hydrodynamic sheet hiss that brightens with carve load.
      const spray = clamp01(carve * (0.35 + 0.65 * Math.min(speed, 1)));
      glide(g.sprayGain.gain, dry * spray * 0.13 * (1 - 0.45 * barrel), 0.055);
      glide(g.sprayFilter.frequency, 2800 + 2800 * carve, 0.075);

      glide(g.windGain.gain, dry * (0.02 + 0.075 * speed * speed + 0.12 * plunge) * (1 - 0.35 * barrel), 0.2);
      glide(g.windFilter.frequency, 600 + 260 * speed + 620 * plunge, 0.25);
      glide(g.galeGain.gain, dry * gust * 0.42, gust > 0.8 ? 0.03 : 0.3);
      glide(g.galeFilter.frequency, 420 + 1100 * gust, 0.3);

      // Held down: the roar of the whole wave going over, and air collapsing in it all around.
      glide(g.cavitationGain.gain, params.underwater ? 0.5 : 0, params.underwater ? 0.05 : 0.22);
      glide(g.cavitationFilter.frequency, params.underwater ? 240 + 90 * lip : 180, 0.12);
      glide(g.depthGain.gain, params.underwater ? 1.5 : 0, params.underwater ? 0.08 : 0.3);

      // Warm filtered 4-stroke marine PWC engine + water-jet hiss (tow-in AND rescue ski approach).
      const rescue = params.rescueActive ? clamp01(params.skiProximity ?? 0.65) : 0;
      const skiLevel = params.towActive ? 1 : rescue * 0.85;
      const rpm = params.towActive ? 0.35 + 0.65 * Math.min(speed, 1) : 0.25 + 0.45 * rescue;
      const baseHz = 44 + 38 * rpm;
      glide(g.jetGain.gain, dry * skiLevel * 0.085, 0.16);
      // Every other firing stroke is the stronger one: that is the lope of a four-stroke, and it smooths out as it revs.
      glide(g.jetLfo.frequency, baseHz * 0.25, 0.14);
      glide(g.jetLope.gain, 0.36 - 0.2 * rpm, 0.2);
      glide(g.jetFund.frequency, baseHz, 0.14);
      glide(g.jetHarm.frequency, baseHz * 2.004, 0.14);
      glide(g.jetRumble.frequency, baseHz * 0.5, 0.14);
      glide(g.jetFilter.frequency, 175 + 245 * rpm, 0.16);
      glide(g.jetHissGain.gain, dry * skiLevel * (0.028 + 0.036 * rpm), 0.16);
      glide(g.jetHissFilter.frequency, 1100 + 950 * rpm, 0.16);
    });
  }

  /** Heavy Atlantic lip impact, collapsing whitewater, and muffled underwater turbulent cavitation. */
  playWipeoutSplash(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.01;
      this.tone({
        type: 'sine',
        freq: 98,
        glideTo: 28,
        glideTime: 0.65,
        at: t0,
        attack: 0.005,
        decay: 0.95,
        gain: 0.56,
        dest: out,
      });
      this.noiseBurst({
        brown: true,
        at: t0,
        attack: 0.008,
        decay: 1.65,
        gain: 0.96,
        filterType: 'lowpass',
        freq: 2200,
        freqTo: 150,
        sweepTime: 1.15,
        dest: out,
      });
      this.noiseBurst({
        brown: false,
        at: t0,
        attack: 0.004,
        decay: 0.42,
        gain: 0.24,
        filterType: 'bandpass',
        q: 0.8,
        freq: 1900,
        freqTo: 420,
        sweepTime: 0.42,
        dest: out,
      });
      // Muffled turbulent underwater churning pulses (mature & visceral, no cartoon bloops).
      for (let i = 0; i < 6; i += 1) {
        const at = t0 + 0.26 + i * 0.18 + Math.random() * 0.08;
        this.noiseBurst({
          brown: true,
          at,
          attack: 0.04,
          decay: 0.28 + Math.random() * 0.14,
          gain: 0.26 - i * 0.028,
          filterType: 'bandpass',
          q: 2.2,
          freq: 180 + Math.random() * 160,
          freqTo: 110 + Math.random() * 70,
          dest: out,
        });
      }
    });
  }

  /** Deep compressed barrel-spit pressure boom + rushing air-cannon mist roar (clean barrel exit). */
  playBarrelBonus(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.008;
      // The crack of it: trapped air letting go all at once, and once more off the wall behind.
      for (const [late, level] of [[0, 0.9], [0.055, 0.42]] as const) {
        this.noiseBurst({ brown: false, at: t0 + late, attack: 0.0015, decay: 0.075, gain: level, filterType: 'bandpass', q: 0.7, freq: 3400, freqTo: 1100, sweepTime: 0.06, dest: out });
      }
      this.tone({ type: 'triangle', freq: 210, glideTo: 58, glideTime: 0.07, at: t0, attack: 0.002, decay: 0.13, gain: 0.4, dest: out });
      // Compressed pneumatic tube detonation sub-boom.
      this.tone({
        type: 'sine',
        freq: 76,
        glideTo: 27,
        glideTime: 0.42,
        at: t0,
        attack: 0.008,
        decay: 0.58,
        gain: 0.48,
        dest: out,
      });
      // Hollow resonant cavity pressure surge.
      this.noiseBurst({
        brown: true,
        at: t0,
        attack: 0.025,
        decay: 0.88,
        gain: 0.72,
        filterType: 'bandpass',
        q: 1.4,
        freq: 150,
        freqTo: 520,
        sweepTime: 0.35,
        dest: out,
      });
      // High-velocity mist spit cannon blasting past the camera.
      this.noiseBurst({
        brown: false,
        at: t0 + 0.02,
        attack: 0.035,
        decay: 0.95,
        gain: 0.5,
        filterType: 'bandpass',
        q: 0.95,
        freq: 1400,
        freqTo: 4200,
        sweepTime: 0.26,
        dest: out,
      });
      this.noiseBurst({
        brown: false,
        at: t0 + 0.18,
        attack: 0.08,
        decay: 0.9,
        gain: 0.16,
        filterType: 'lowpass',
        freq: 3600,
        freqTo: 650,
        sweepTime: 0.85,
        dest: out,
      });
    });
  }

  /** Hydrodynamic rail-carve water-slice burst on bottom turns, snaps, power carves & cutbacks. */
  playRailCarve(intensity = 0.8): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.004;
      const lvl = clamp01(intensity);
      // Crisp high-velocity water sheet tearing off the buried rail.
      this.noiseBurst({
        brown: false,
        at: t0,
        attack: 0.018,
        decay: 0.36 + 0.18 * lvl,
        gain: 0.14 + 0.14 * lvl,
        filterType: 'bandpass',
        q: 1.15,
        freq: 1450 + 600 * lvl,
        freqTo: 3900,
        sweepTime: 0.16,
        dest: out,
      });
      // Low hydrodynamic rail-bite body through heavy Atlantic water.
      this.noiseBurst({
        brown: true,
        at: t0,
        attack: 0.015,
        decay: 0.32 + 0.16 * lvl,
        gain: 0.28 + 0.22 * lvl,
        filterType: 'lowpass',
        freq: 460 + 220 * lvl,
        freqTo: 160,
        sweepTime: 0.34,
        dest: out,
      });
    });
  }

  /** Flat-hull board slap & immediate spray burst when landing an air or floater. */
  playBoardSlap(intensity = 0.85): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.004;
      const lvl = clamp01(intensity);
      this.tone({
        type: 'triangle',
        freq: 148,
        glideTo: 48,
        glideTime: 0.09,
        at: t0,
        attack: 0.002,
        decay: 0.14,
        gain: 0.28 + 0.14 * lvl,
        dest: out,
      });
      this.noiseBurst({
        brown: false,
        at: t0,
        attack: 0.003,
        decay: 0.26,
        gain: 0.22 + 0.12 * lvl,
        filterType: 'bandpass',
        q: 0.85,
        freq: 2400,
        freqTo: 620,
        sweepTime: 0.22,
        dest: out,
      });
      this.noiseBurst({
        brown: true,
        at: t0 + 0.01,
        attack: 0.01,
        decay: 0.38,
        gain: 0.36,
        filterType: 'lowpass',
        freq: 700,
        freqTo: 180,
        dest: out,
      });
    });
  }

  /** Tow-rope let go: snap, twang, whoosh. */
  playRopeRelease(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.01;
      this.noiseBurst({
        brown: false,
        at: t0,
        attack: 0.001,
        decay: 0.045,
        gain: 0.34,
        filterType: 'highpass',
        freq: 2500,
        dest: out,
      });
      this.tone({
        type: 'triangle',
        freq: 640,
        glideTo: 140,
        glideTime: 0.13,
        at: t0,
        attack: 0.002,
        decay: 0.16,
        gain: 0.2,
        dest: out,
      });
      this.noiseBurst({
        brown: false,
        at: t0 + 0.02,
        attack: 0.09,
        decay: 0.3,
        gain: 0.2,
        filterType: 'bandpass',
        q: 1.4,
        freq: 480,
        freqTo: 2900,
        sweepTime: 0.3,
        dest: out,
      });
    });
  }

  /** The spotter on the ski blowing a whistle: two short chirps, over the roar and gone. */
  playSurfWarning(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.01;
      for (const at of [t0, t0 + 0.13]) {
        this.tone({ type: 'triangle', freq: 1950, glideTo: 2350, glideTime: 0.05, at, attack: 0.008, decay: 0.085, gain: 0.085, dest: out });
        this.noiseBurst({ brown: false, at, attack: 0.006, decay: 0.07, gain: 0.05, filterType: 'bandpass', q: 6, freq: 2300, dest: out });
      }
    });
  }

  // ----------------------------------------------------------------------- ui

  /** Tiny porcelain "tick" for menu interactions. */
  playUiTap(): void {
    this.oneShot((ctx, out) => {
      this.tone({
        type: 'sine',
        freq: 880,
        glideTo: 1320,
        glideTime: 0.04,
        at: ctx.currentTime + 0.005,
        attack: 0.003,
        decay: 0.07,
        gain: 0.07,
        dest: out,
      });
    });
  }

  /** Rising swell used when a game is launched from the homepage. */
  playLaunch(): void {
    this.oneShot((ctx, out) => {
      const t0 = ctx.currentTime + 0.01;
      this.noiseBurst({
        brown: false,
        at: t0,
        attack: 0.22,
        decay: 0.5,
        gain: 0.1,
        filterType: 'bandpass',
        q: 0.9,
        freq: 320,
        freqTo: 2400,
        sweepTime: 0.5,
        dest: out,
      });
      this.pluck(587.33, t0 + 0.02, 0.07, 0.9, out, true);
      this.pluck(880, t0 + 0.11, 0.06, 1.1, out, true);
    });
  }

  // ---------------------------------------------------------------- internals

  /** Run an audio action; swallow everything so gameplay never breaks. */
  private guard(action: () => void): void {
    try {
      action();
    } catch {
      // WebAudio quirks must never surface to the game loop.
    }
  }

  private oneShot(schedule: (ctx: AudioContext, out: AudioNode) => void): void {
    this.guard(() => {
      const { ctx, sfx } = this;
      if (this.muted || !ctx || !sfx) return;
      if (ctx.state === 'running') {
        schedule(ctx, sfx);
        return;
      }
      // Context still waking up (first tap): play if it gets going promptly,
      // drop the cue otherwise so stale sounds never pile up.
      const askedAt = performance.now();
      void ctx
        .resume()
        .then(() => {
          if (performance.now() - askedAt < 400) this.guard(() => schedule(ctx, sfx));
        })
        .catch(() => undefined);
    });
  }

  private createContext(): void {
    const Ctor = getAudioContextCtor();
    if (!Ctor) {
      this.failed = true;
      return;
    }
    try {
      const ctx = new Ctor({ latencyHint: 'interactive' });
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.knee.value = 18;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.22;
      limiter.connect(ctx.destination);

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : MASTER_LEVEL;
      master.connect(limiter);

      const sfx = ctx.createGain();
      sfx.gain.value = 0.9;
      sfx.connect(master);

      // Shared feedback echo for chimes: a little "tiled courtyard" bloom.
      const echoIn = ctx.createGain();
      echoIn.gain.value = 0.32;
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.235;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.34;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 2600;
      echoIn.connect(delay);
      delay.connect(damp);
      damp.connect(feedback);
      feedback.connect(delay);
      damp.connect(master);

      this.ctx = ctx;
      this.master = master;
      this.sfx = sfx;
      this.echo = echoIn;
      this.whiteBuffer = this.buildNoise(ctx, 2, false);
      this.brownBuffer = this.buildNoise(ctx, 4, true);
    } catch {
      this.failed = true;
      this.ctx = null;
    }
  }

  private buildNoise(ctx: AudioContext, seconds: number, brown: boolean): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      } else {
        data[i] = white;
      }
    }
    return buffer;
  }

  private startWanted(): void {
    this.guard(() => {
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running' || this.wanted === null) return;
      if (this.wanted === 'porto' && !this.porto) {
        this.teardown(this.nazare);
        this.nazare = null;
        this.porto = this.buildPorto(ctx);
      } else if (this.wanted === 'nazare' && !this.nazare) {
        this.teardown(this.porto);
        this.porto = null;
        this.nazare = this.buildNazare(ctx);
      }
    });
  }

  private teardown(graph: LoopGraph | null): void {
    const ctx = this.ctx;
    if (!graph || !ctx) return;
    const now = ctx.currentTime;
    try {
      graph.out.gain.cancelScheduledValues(now);
      graph.out.gain.setTargetAtTime(0, now, 0.07);
    } catch {
      // ignore
    }
    for (const source of graph.sources) {
      try {
        source.stop(now + 0.45);
      } catch {
        // already stopped
      }
    }
    setTimeout(() => {
      for (const node of [...graph.sources, ...graph.nodes, graph.out]) {
        try {
          node.disconnect();
        } catch {
          // ignore
        }
      }
    }, 650);
  }

  private releaseLater(nodes: AudioNode[], seconds: number): void {
    setTimeout(() => {
      for (const node of nodes) {
        try {
          node.disconnect();
        } catch {
          // ignore
        }
      }
    }, seconds * 1000);
  }

  // ----- node factories (ctx is guaranteed by callers) -----

  private requireCtx(): AudioContext {
    if (!this.ctx) throw new Error('AudioContext unavailable');
    return this.ctx;
  }

  private gain(value: number): GainNode {
    const node = this.requireCtx().createGain();
    node.gain.value = value;
    return node;
  }

  private filter(type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode {
    const node = this.requireCtx().createBiquadFilter();
    node.type = type;
    node.frequency.value = freq;
    node.Q.value = q;
    return node;
  }

  /** Ease a parameter toward `target`, unless it is already on its way there. */
  private glide(param: AudioParam, target: number, now: number, tau: number): void {
    const last = this.aimed.get(param);
    if (last !== undefined && Math.abs(target - last) <= 0.004 * Math.abs(last) + 1e-4) return;
    this.aimed.set(param, target);
    param.setTargetAtTime(target, now, tau);
  }

  private osc(type: OscillatorType, freq: number): OscillatorNode {
    const node = this.requireCtx().createOscillator();
    node.type = type;
    node.frequency.value = freq;
    return node;
  }

  private noiseSource(brown: boolean): AudioBufferSourceNode {
    const ctx = this.requireCtx();
    const node = ctx.createBufferSource();
    node.buffer = brown ? this.brownBuffer : this.whiteBuffer;
    node.loop = true;
    return node;
  }

  // ----- one-shot voices -----

  private tone(o: {
    type: OscillatorType;
    freq: number;
    at: number;
    attack: number;
    decay: number;
    gain: number;
    dest: AudioNode;
    glideTo?: number;
    glideTime?: number;
    detune?: number;
    echo?: boolean;
  }): void {
    const osc = this.osc(o.type, o.freq);
    if (o.detune !== undefined) osc.detune.value = o.detune;
    if (o.glideTo !== undefined) {
      osc.frequency.setValueAtTime(o.freq, o.at);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(o.glideTo, 1),
        o.at + (o.glideTime ?? o.decay),
      );
    }
    const amp = this.gain(0);
    amp.gain.setValueAtTime(SILENCE, o.at);
    amp.gain.exponentialRampToValueAtTime(Math.max(o.gain, SILENCE), o.at + o.attack);
    amp.gain.exponentialRampToValueAtTime(SILENCE, o.at + o.attack + o.decay);
    osc.connect(amp);
    amp.connect(o.dest);
    if (o.echo && this.echo) amp.connect(this.echo);
    const end = o.at + o.attack + o.decay + 0.05;
    osc.start(o.at);
    osc.stop(end);
    osc.onended = () => {
      try {
        osc.disconnect();
        amp.disconnect();
      } catch {
        // ignore
      }
    };
  }

  private heldTone(o: {
    type: OscillatorType;
    freq: number;
    at: number;
    hold: number;
    release: number;
    gain: number;
    dest: AudioNode;
  }): void {
    const osc = this.osc(o.type, o.freq);
    const amp = this.gain(0);
    amp.gain.setValueAtTime(0, o.at);
    amp.gain.linearRampToValueAtTime(o.gain, o.at + 0.006);
    amp.gain.setValueAtTime(o.gain, o.at + o.hold);
    amp.gain.linearRampToValueAtTime(0, o.at + o.hold + o.release);
    osc.connect(amp);
    amp.connect(o.dest);
    osc.start(o.at);
    osc.stop(o.at + o.hold + o.release + 0.03);
    osc.onended = () => {
      try {
        osc.disconnect();
        amp.disconnect();
      } catch {
        // ignore
      }
    };
  }

  /** Double-course plucked string: fundamental + two quick-fading partials. */
  private pluck(
    freq: number,
    at: number,
    gain: number,
    decay: number,
    dest: AudioNode,
    echo: boolean,
  ): void {
    const level = Math.max(gain, 0.01);
    this.tone({ type: 'triangle', freq, at, attack: 0.004, decay, gain: level, dest, echo });
    this.tone({
      type: 'triangle',
      freq,
      detune: 7,
      at: at + 0.006,
      attack: 0.004,
      decay: decay * 0.85,
      gain: level * 0.55,
      dest,
    });
    this.tone({
      type: 'sine',
      freq: freq * 2,
      at,
      attack: 0.003,
      decay: decay * 0.45,
      gain: level * 0.4,
      dest,
      echo,
    });
    this.tone({
      type: 'sine',
      freq: freq * 3.01,
      at,
      attack: 0.002,
      decay: decay * 0.2,
      gain: level * 0.18,
      dest,
    });
  }

  private noiseBurst(o: {
    brown: boolean;
    at: number;
    attack: number;
    decay: number;
    gain: number;
    filterType: BiquadFilterType;
    freq: number;
    freqTo?: number;
    sweepTime?: number;
    q?: number;
    dest: AudioNode;
  }): void {
    const ctx = this.requireCtx();
    const buffer = o.brown ? this.brownBuffer : this.whiteBuffer;
    if (!buffer) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.filter(o.filterType, o.freq, o.q ?? 0.7);
    if (o.freqTo !== undefined) {
      filter.frequency.setValueAtTime(o.freq, o.at);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(o.freqTo, 20),
        o.at + (o.sweepTime ?? o.decay),
      );
    }
    const amp = this.gain(0);
    amp.gain.setValueAtTime(SILENCE, o.at);
    amp.gain.exponentialRampToValueAtTime(Math.max(o.gain, SILENCE), o.at + o.attack);
    amp.gain.exponentialRampToValueAtTime(SILENCE, o.at + o.attack + o.decay);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(o.dest);
    source.start(o.at, Math.random() * Math.max(buffer.duration - 0.1, 0));
    source.stop(o.at + o.attack + o.decay + 0.05);
    source.onended = () => {
      try {
        source.disconnect();
        filter.disconnect();
        amp.disconnect();
      } catch {
        // ignore
      }
    };
  }

  // ----- loop graphs -----

  private openLoop(ctx: AudioContext, fadeIn: number): GainNode {
    const out = this.gain(0);
    out.gain.setValueAtTime(0, ctx.currentTime);
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + fadeIn);
    return out;
  }

  private buildPorto(ctx: AudioContext): PortoGraph {
    if (!this.master) throw new Error('master bus missing');
    const out = this.openLoop(ctx, 0.9);
    out.connect(this.master);

    // --- scooter motor ---
    const motorA = this.osc('sawtooth', 34);
    const motorB = this.osc('triangle', 68);
    const motorSub = this.osc('sine', 17);
    const mixA = this.gain(0.5);
    const mixB = this.gain(0.2);
    const mixSub = this.gain(0.6);
    const motorFilter = this.filter('lowpass', 300, 1.1);
    const motorGain = this.gain(0);
    motorA.connect(mixA);
    motorB.connect(mixB);
    motorSub.connect(mixSub);
    mixA.connect(motorFilter);
    mixB.connect(motorFilter);
    mixSub.connect(motorFilter);
    motorFilter.connect(motorGain);
    motorGain.connect(out);
    const chug = this.osc('sine', 17);
    const chugDepth = this.gain(0);
    chug.connect(chugDepth);
    chugDepth.connect(motorGain.gain);

    // --- cobblestones ---
    const brown = this.noiseSource(true);
    const white = this.noiseSource(false);
    const rumbleFilter = this.filter('bandpass', 72, 0.7);
    const rumbleGain = this.gain(0);
    brown.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(out);
    const rattleFilter = this.filter('bandpass', 1050, 1.2);
    const rattleAm = this.gain(0.5);
    const rattleLfo = this.osc('triangle', 12);
    const rattleLfoDepth = this.gain(0.5);
    const rattleGain = this.gain(0);
    white.connect(rattleFilter);
    rattleFilter.connect(rattleAm);
    rattleLfo.connect(rattleLfoDepth);
    rattleLfoDepth.connect(rattleAm.gain);
    rattleAm.connect(rattleGain);
    rattleGain.connect(out);

    // --- breeze + river ---
    const windFilter = this.filter('bandpass', 460, 0.45);
    const windGain = this.gain(0.03);
    const windLfo = this.osc('sine', 0.11);
    const windLfoDepth = this.gain(140);
    white.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(out);
    windLfo.connect(windLfoDepth);
    windLfoDepth.connect(windFilter.frequency);
    const riverFilter = this.filter('bandpass', 2400, 0.9);
    const riverGain = this.gain(0.007);
    const riverLfo = this.osc('sine', 0.23);
    const riverLfoDepth = this.gain(0.004);
    white.connect(riverFilter);
    riverFilter.connect(riverGain);
    riverGain.connect(out);
    riverLfo.connect(riverLfoDepth);
    riverLfoDepth.connect(riverGain.gain);

    // --- drone rotors (flyover) ---
    const droneA = this.osc('triangle', 168);
    const droneB = this.osc('triangle', 173.5);
    const droneFilter = this.filter('lowpass', 900, 0.7);
    const droneGain = this.gain(0);
    droneA.connect(droneFilter);
    droneB.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(out);

    // --- police siren: a slow wail between two pitches, softened by the houses ---
    const siren = this.osc('triangle', 930);
    const sirenSweep = this.osc('sine', 0.42);
    const sirenDepth = this.gain(330);
    const sirenFilter = this.filter('bandpass', 1100, 0.8);
    const sirenGain = this.gain(0);
    sirenSweep.connect(sirenDepth);
    sirenDepth.connect(siren.frequency);
    siren.connect(sirenFilter);
    sirenFilter.connect(sirenGain);
    // Heard from the side it comes from, where the browser can place a sound at all.
    const sirenPan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (sirenPan) {
      sirenGain.connect(sirenPan);
      sirenPan.connect(out);
    } else {
      sirenGain.connect(out);
    }

    // --- tyres sliding: a narrow band of noise, sung rather than hissed ---
    const squealNoise = this.noiseSource(false);
    const squealFilter = this.filter('bandpass', 1500, 9);
    const squealGain = this.gain(0);
    squealNoise.connect(squealFilter);
    squealFilter.connect(squealGain);
    squealGain.connect(out);

    const sources: AudioScheduledSourceNode[] = [
      siren,
      sirenSweep,
      squealNoise,
      motorA,
      motorB,
      motorSub,
      chug,
      brown,
      white,
      rattleLfo,
      windLfo,
      riverLfo,
      droneA,
      droneB,
    ];
    for (const source of sources) source.start();

    return {
      out,
      sources,
      nodes: [
        mixA,
        mixB,
        mixSub,
        motorFilter,
        motorGain,
        chugDepth,
        rumbleFilter,
        rumbleGain,
        rattleFilter,
        rattleAm,
        rattleLfoDepth,
        rattleGain,
        windFilter,
        windGain,
        windLfoDepth,
        riverFilter,
        riverGain,
        riverLfoDepth,
        droneFilter,
        droneGain,
        sirenDepth,
        sirenFilter,
        sirenGain,
        squealFilter,
        squealGain,
        ...(sirenPan ? [sirenPan] : []),
      ],
      motorA,
      motorB,
      motorSub,
      motorFilter,
      motorGain,
      chug,
      chugDepth,
      rumbleGain,
      rattleLfo,
      rattleGain,
      windFilter,
      windGain,
      droneA,
      droneB,
      droneGain,
      sirenGain,
      sirenPan,
      squealFilter,
      squealGain,
    };
  }

  private buildNazare(ctx: AudioContext): NazareGraph {
    if (!this.master) throw new Error('master bus missing');
    const out = this.openLoop(ctx, 1.2);
    const bus = this.filter('lowpass', 18000, 0.5);
    const squeeze = ctx.createDynamicsCompressor();
    squeeze.threshold.value = -10;
    squeeze.knee.value = 12;
    squeeze.ratio.value = 5;
    squeeze.attack.value = 0.02;
    squeeze.release.value = 0.18;
    bus.connect(squeeze);
    squeeze.connect(out);
    out.connect(this.master);
    const openAir = this.filter('lowpass', 18000, 0.5);
    openAir.connect(bus);

    const brown = this.noiseSource(true);
    const white = this.noiseSource(false);

    // --- swell roar with slow "breathing" ---
    const roarFilter = this.filter('lowpass', 430, 0.7);
    const roarGain = this.gain(0.46);
    const swellLfo = this.osc('sine', 0.085);
    const swellDepth = this.gain(0.11);
    brown.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(bus);
    swellLfo.connect(swellDepth);
    swellDepth.connect(roarGain.gain);

    // --- hollow tube resonances ---
    const resLow = this.filter('bandpass', 96, 9);
    const resHigh = this.filter('bandpass', 188, 11);
    const barrelGain = this.gain(0);
    brown.connect(resLow);
    brown.connect(resHigh);
    resLow.connect(barrelGain);
    resHigh.connect(barrelGain);
    barrelGain.connect(bus);

    // --- the column of air in the tube, breathing ---
    const tubeLow = this.osc('sine', 41);
    const tubeHigh = this.osc('sine', 61.7);
    const tubeHighMix = this.gain(0.42);
    const tubeFilter = this.filter('lowpass', 74, 1.1);
    const tubeNoiseMix = this.gain(2.2);
    const tubeBreath = this.gain(0.68);
    const tubeThrob = this.osc('sine', 1.5);
    const tubeThrobDepth = this.gain(0.32);
    const tubeGain = this.gain(0);
    tubeLow.connect(tubeBreath);
    tubeHigh.connect(tubeHighMix);
    tubeHighMix.connect(tubeBreath);
    brown.connect(tubeFilter);
    tubeFilter.connect(tubeNoiseMix);
    tubeNoiseMix.connect(tubeBreath);
    tubeThrob.connect(tubeThrobDepth);
    tubeThrobDepth.connect(tubeBreath.gain);
    tubeBreath.connect(tubeGain);
    tubeGain.connect(bus);

    // --- lip crash ---
    const crashFilter = this.filter('bandpass', 1200, 0.6);
    const crashGain = this.gain(0);
    white.connect(crashFilter);
    crashFilter.connect(crashGain);
    crashGain.connect(openAir);

    // --- rail spray ---
    const sprayFilter = this.filter('highpass', 3800, 0.7);
    const sprayGain = this.gain(0);
    white.connect(sprayFilter);
    sprayFilter.connect(sprayGain);
    sprayGain.connect(openAir);

    // --- wind ---
    const windFilter = this.filter('bandpass', 650, 0.5);
    const windGain = this.gain(0.02);
    white.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(openAir);

    // --- open air again, all at once ---
    const galeFilter = this.filter('bandpass', 420, 0.55);
    const galeGain = this.gain(0);
    white.connect(galeFilter);
    galeFilter.connect(galeGain);
    galeGain.connect(bus);

    // --- muffled underwater hold-down turbulent cavitation ---
    const cavitationFilter = this.filter('bandpass', 220, 1.5);
    const cavitationGain = this.gain(0);
    const cavLfo = this.osc('sine', 1.7);
    const cavLfoDepth = this.gain(85);
    brown.connect(cavitationFilter);
    white.connect(cavitationFilter);
    // It comes in surges, with a flutter on top: two rates that never line up.
    const cavChurn = this.gain(0.72);
    const cavSurge = this.osc('sine', 0.62);
    const cavSurgeDepth = this.gain(0.26);
    const cavFlutter = this.osc('triangle', 6.3);
    const cavFlutterDepth = this.gain(0.2);
    cavitationFilter.connect(cavChurn);
    cavChurn.connect(cavitationGain);
    cavitationGain.connect(out);
    cavLfo.connect(cavLfoDepth);
    cavLfoDepth.connect(cavitationFilter.frequency);
    cavSurge.connect(cavSurgeDepth);
    cavSurgeDepth.connect(cavChurn.gain);
    cavFlutter.connect(cavFlutterDepth);
    cavFlutterDepth.connect(cavChurn.gain);
    // The weight of the water itself.
    const depthFilter = this.filter('lowpass', 88, 0.9);
    const depthGain = this.gain(0);
    brown.connect(depthFilter);
    depthFilter.connect(depthGain);
    depthGain.connect(out);

    // --- warm filtered 4-stroke marine jet-ski purr + water-jet nozzle hiss ---
    const jetFund = this.osc('triangle', 54);
    const jetHarm = this.osc('sine', 108);
    const jetRumble = this.osc('sawtooth', 27);
    const jetMixFund = this.gain(0.55);
    const jetMixHarm = this.gain(0.24);
    const jetMixRumble = this.gain(0.28);
    const jetFilter = this.filter('lowpass', 260, 0.85);
    const jetGain = this.gain(0);
    const jetLfo = this.osc('sine', 20);
    const jetLope = this.gain(0.2);
    const jetAm = this.gain(0.8);
    // Wet exhaust, burbling in time with the strokes.
    const jetExhaust = this.filter('bandpass', 104, 1.3);
    const jetMixExhaust = this.gain(1.5);
    jetFund.connect(jetMixFund);
    jetHarm.connect(jetMixHarm);
    jetRumble.connect(jetMixRumble);
    jetMixFund.connect(jetFilter);
    jetMixHarm.connect(jetFilter);
    jetMixRumble.connect(jetFilter);
    jetFilter.connect(jetAm);
    jetAm.connect(jetGain);
    jetGain.connect(bus);
    brown.connect(jetExhaust);
    jetExhaust.connect(jetMixExhaust);
    jetMixExhaust.connect(jetAm);
    jetLfo.connect(jetLope);
    jetLope.connect(jetAm.gain);

    // Water-jet impeller spray hiss coupled with engine load.
    const jetHissFilter = this.filter('bandpass', 1450, 0.9);
    const jetHissGain = this.gain(0);
    white.connect(jetHissFilter);
    jetHissFilter.connect(jetHissGain);
    jetHissGain.connect(bus);

    const sources: AudioScheduledSourceNode[] = [brown, white, swellLfo, tubeLow, tubeHigh, tubeThrob, cavLfo, cavSurge, cavFlutter, jetFund, jetHarm, jetRumble, jetLfo];
    for (const source of sources) source.start();

    return {
      out,
      sources,
      nodes: [
        bus,
        squeeze,
        openAir,
        roarFilter,
        roarGain,
        swellDepth,
        resLow,
        resHigh,
        barrelGain,
        tubeHighMix,
        tubeFilter,
        tubeNoiseMix,
        tubeBreath,
        tubeThrobDepth,
        tubeGain,
        crashFilter,
        crashGain,
        sprayFilter,
        sprayGain,
        windFilter,
        windGain,
        galeFilter,
        galeGain,
        cavitationFilter,
        cavitationGain,
        cavLfoDepth,
        cavChurn,
        cavSurgeDepth,
        cavFlutterDepth,
        depthFilter,
        depthGain,
        jetMixFund,
        jetMixHarm,
        jetMixRumble,
        jetFilter,
        jetAm,
        jetGain,
        jetLope,
        jetExhaust,
        jetMixExhaust,
        jetHissFilter,
        jetHissGain,
      ],
      bus,
      squeeze,
      openAir,
      roarFilter,
      roarGain,
      barrelGain,
      tubeGain,
      tubeThrob,
      crashGain,
      sprayFilter,
      sprayGain,
      windFilter,
      windGain,
      galeFilter,
      galeGain,
      cavitationFilter,
      cavitationGain,
      depthGain,
      jetFund,
      jetHarm,
      jetRumble,
      jetFilter,
      jetLfo,
      jetLope,
      jetHissFilter,
      jetHissGain,
      jetGain,
    };
  }
}

/** App-wide singleton. Import this — do not construct another engine. */
export const soundEngine = new SoundEngine();
