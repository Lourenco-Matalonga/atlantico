/** Runs Surf Nazaré: renderer, clock, cameras, spray, jet-ski choreography and sound. */
import * as THREE from 'three';
import { soundEngine } from '../../shared/audio';
import type { ResolvedQuality } from '../../shared/types';
import { Atmosphere } from './atmosphere';
import { Coastline } from './coastline';
import { createNoiseTexture } from './noiseTexture';
import { BoardTrail, SprayPool } from './spray';
import { IDLE_INPUT, SURF_STEP, createSurfState, stepSurf, summarizeRide } from './surfPhysics';
import { JetSki, SurferMesh } from './surferMesh';
import type {
  NazareHudSnapshot,
  RideSummary,
  SurfCameraMode,
  SurfEvent,
  SurfInput,
  SurfState,
  SwellPreset,
  WaveParams,
  WeatherMood,
} from './types';
import { OceanMesh, applyWaveParams, createBarrelLipMesh, createWaveUniforms, type WaveUniforms } from './waterShader';
import { SWELL_CONFIGS, clamp, mix, sampleLip, sampleWaveAt, smoothstep, waveCrestZ, waveHeight, waveParams } from './waveMath';

export interface NazareEngineEvents {
  onHud(snapshot: NazareHudSnapshot): void;
  /** Manoeuvres, barrels, release: anything worth a flash on the HUD. */
  onMoment(event: SurfEvent): void;
  /** Exactly once per wave, when the ride is over. */
  onRideEnd(summary: RideSummary): void;
}

/** Everything needed to rebuild the engine (e.g. on a quality change) mid-ride. */
export interface NazareSession {
  swell: SwellPreset;
  weather: WeatherMood;
  camera: SurfCameraMode;
  ride: SurfState;
}

export interface NazareEngineOptions {
  container: HTMLElement;
  quality: ResolvedQuality;
  events: NazareEngineEvents;
  session?: NazareSession | null;
}

export const CAMERA_ORDER: readonly SurfCameraMode[] = ['chase', 'barrel', 'heli'];
export const POCKET_BAR = { from: -10, to: 78 } as const;

const RIDER_SCALE = 1.45;
const TOW_LINE = 13;
const HUD_INTERVAL = 0.08;
const MAX_FRAME = 0.05;
/** The headland closes in at this fraction of the surfer's own progress. */
const COAST_PARALLAX = 0.52;
const COAST_AHEAD = 640;

interface CameraRig {
  offset: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

function damp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

function spread(amount: number): number {
  return (Math.random() - 0.5) * 2 * amount;
}

export class NazareEngine {
  /** Live controls; the UI writes, the engine reads every step. */
  readonly controls: SurfInput = { ...IDLE_INPUT };

  private readonly container: HTMLElement;
  private readonly quality: ResolvedQuality;
  private readonly events: NazareEngineEvents;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(64, 1, 0.2, 7000);
  private readonly noise: THREE.DataTexture;
  private readonly atmosphere: Atmosphere;
  private readonly waveUniforms: WaveUniforms;
  private readonly ocean: OceanMesh;
  private readonly lip: ReturnType<typeof createBarrelLipMesh>;
  private readonly coast: Coastline;
  private readonly surfer: SurferMesh;
  private readonly ski: JetSki;
  private readonly spray: SprayPool;
  private readonly trail: BoardTrail;
  private readonly resizeObserver: ResizeObserver;

  private swell: SwellPreset;
  private weather: WeatherMood;
  private cameraMode: SurfCameraMode;
  private ride: SurfState;
  private wave: WaveParams;

  private paused = false;
  private disposed = false;
  private lastFrame = 0;
  private clock = 0;
  private hudTimer = 0;
  private under = 0;
  private shake = 0;
  private tumble = 0;
  private cheer = 0;
  private towing = 1;
  private spitTimer = 0;
  private slowFrames = 0;
  private resolutionScale = 1;
  private cutCamera = true;

  private readonly rig: CameraRig = { offset: new THREE.Vector3(), look: new THREE.Vector3(), fov: 64 };
  private readonly aim: CameraRig = { offset: new THREE.Vector3(), look: new THREE.Vector3(), fov: 64 };
  private readonly rider = new THREE.Vector3();
  private readonly skiAt = { x: 0, z: 0, vx: 0, vz: 0, heading: 0, relX: TOW_LINE, relZ: 0 };
  private readonly ropeEnd = new THREE.Vector3();
  private readonly budget = { rail: 0, plume: 0, impact: 0, rubble: 0, ski: 0 };

  private readonly forward = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly lookAt = new THREE.Vector3();

  constructor(options: NazareEngineOptions) {
    const { container, quality, session } = options;
    this.container = container;
    this.quality = quality;
    this.events = options.events;
    this.swell = session?.swell ?? 'nazare22';
    this.weather = session?.weather ?? 'golden';
    this.cameraMode = session?.camera ?? 'chase';
    this.ride = session?.ride ?? createSurfState(this.swell);
    this.wave = waveParams(this.ride.t, SWELL_CONFIGS[this.swell]);

    this.renderer = new THREE.WebGLRenderer({ antialias: quality.antialias, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'game-canvas';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    container.append(this.renderer.domElement);

    const anisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), quality.tier === 'low' ? 2 : 8);
    this.noise = createNoiseTexture(anisotropy);
    this.atmosphere = new Atmosphere(this.scene, this.noise, this.weather, quality.shadows ? quality.shadowMapSize : 0);
    const env = this.atmosphere.uniforms;
    this.waveUniforms = createWaveUniforms();
    this.ocean = new OceanMesh(quality.oceanSegments, this.waveUniforms, env);
    this.lip = createBarrelLipMesh(
      quality.tier === 'low' ? 48 : quality.tier === 'medium' ? 64 : 90,
      this.waveUniforms,
      env,
    );
    this.coast = new Coastline(quality, env);
    this.surfer = new SurferMesh(RIDER_SCALE);
    this.ski = new JetSki(RIDER_SCALE);
    this.spray = new SprayPool(Math.round(1700 * quality.particleScale), env);
    this.trail = new BoardTrail(env);
    this.scene.add(
      this.ocean.mesh,
      this.lip,
      this.coast.group,
      this.surfer.group,
      this.ski.group,
      this.ski.rope,
      this.trail.mesh,
      this.spray.points,
    );
    this.towing = this.ride.phase === 'tow' ? 1 : 0;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  // -------------------------------------------------------------------- lifecycle

  start(): void {
    soundEngine.startNazareAmbience();
    this.emitHud();
    this.renderer.setAnimationLoop((now: number) => {
      const seconds = now / 1000;
      const elapsed = this.lastFrame === 0 ? 1 / 60 : seconds - this.lastFrame;
      this.lastFrame = seconds;
      this.watchFrameRate(elapsed);
      this.frame(clamp(elapsed, 0, MAX_FRAME));
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.ocean.dispose();
    this.lip.geometry.dispose();
    this.lip.material.dispose();
    this.coast.dispose();
    this.surfer.dispose();
    this.ski.dispose();
    this.spray.dispose();
    this.trail.dispose();
    this.atmosphere.dispose();
    this.noise.dispose();
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  // ---------------------------------------------------------------------- actions

  /** Straight back on the rope for another one. */
  nextWave(): void {
    this.ride = createSurfState(this.swell);
    this.wave = waveParams(0, SWELL_CONFIGS[this.swell]);
    this.controls.release = false;
    this.towing = 1;
    this.tumble = 0;
    this.cheer = 0;
    this.under = 0;
    this.shake = 0;
    this.cutCamera = true;
    this.skiAt.x = this.ride.x + TOW_LINE;
    this.skiAt.z = this.ride.z;
    this.skiAt.vx = 0;
    this.skiAt.vz = 0;
    this.skiAt.heading = 0;
    this.skiAt.relX = TOW_LINE;
    this.skiAt.relZ = 0;
    this.trail.clear();
    this.spray.clear();
    this.emitHud();
  }

  releaseRope(): void {
    if (this.ride.phase === 'tow') this.controls.release = true;
  }

  get phase(): SurfState['phase'] {
    return this.ride.phase;
  }

  get settings(): Omit<NazareSession, 'ride'> {
    return { swell: this.swell, weather: this.weather, camera: this.cameraMode };
  }

  /** A different swell is a different wave, so it always starts from the rope. */
  setSwell(swell: SwellPreset): void {
    if (swell === this.swell) return;
    this.swell = swell;
    this.nextWave();
  }

  setWeather(weather: WeatherMood): void {
    this.weather = weather;
    this.emitHud();
  }

  setCamera(mode: SurfCameraMode): void {
    this.cameraMode = mode;
    this.cutCamera = true;
    this.emitHud();
  }

  cycleCamera(): void {
    const next = CAMERA_ORDER[(CAMERA_ORDER.indexOf(this.cameraMode) + 1) % CAMERA_ORDER.length];
    this.setCamera(next ?? 'chase');
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  exportSession(): NazareSession {
    return { swell: this.swell, weather: this.weather, camera: this.cameraMode, ride: this.ride };
  }

  // ------------------------------------------------------------------------- frame

  private frame(elapsed: number): void {
    const dt = this.paused ? 0 : elapsed;
    this.clock += dt;
    if (dt > 0) this.simulate(dt);

    const { ride, wave } = this;
    this.rider.set(ride.x, ride.y, ride.z);
    applyWaveParams(this.waveUniforms, wave);

    this.under = damp(this.under, ride.underwater ? 1 : 0, ride.underwater ? 9 : 2.6, dt);
    this.placeSurfer(dt);
    this.placeSki(dt);
    this.emitSpray(dt);
    if (dt > 0) this.spray.update(dt);
    const drawing = ride.phase === 'drop' || ride.phase === 'riding' || ride.phase === 'tow';
    const drift = SWELL_CONFIGS[this.swell].waveSpeed;
    if (dt > 0) this.trail.update(wave, ride.x, ride.z, drawing ? 0.35 + 0.65 * ride.carveIntensity : 0, drift, dt);

    this.placeCamera(elapsed);
    this.ocean.follow(ride.x + 12, this.rider, ride.phase === 'wipeout' ? 0 : 1);
    if (dt > 0) {
      this.coast.update(COAST_AHEAD + ride.x * COAST_PARALLAX, this.clock, this.weather === 'glassy' ? 0.1 : this.weather === 'storm' ? 1 : 0.5);
    }
    this.coast.group.visible = this.under < 0.5;
    this.atmosphere.update(this.weather, this.rider, this.under, this.clock, elapsed);
    this.renderer.toneMappingExposure = this.atmosphere.exposure;

    this.renderer.render(this.scene, this.camera);

    soundEngine.updateNazareAudio({
      speedKmh: this.paused ? 0 : ride.speedKmh,
      carveIntensity: this.paused ? 0 : ride.carveIntensity,
      lipProximity: this.paused ? 0.1 : ride.lipProximity,
      barrelDepth: ride.inBarrel ? ride.wave.barrelDepth : 0,
      towActive: ride.phase === 'tow' && !this.paused,
      underwater: ride.underwater,
    });

    this.hudTimer -= elapsed;
    if (this.hudTimer <= 0) this.emitHud();
  }

  private simulate(dt: number): void {
    // Time stretches a little inside the tube, and for the instant it all goes wrong.
    const { ride: before } = this;
    let pace = 1;
    if (before.inBarrel) pace = mix(1, 0.8, before.wave.barrelDepth);
    if (before.phase === 'wipeout') pace = mix(0.45, 1, smoothstep(0, 0.6, before.phaseTime));
    const span = dt * pace;
    const steps = Math.max(Math.ceil(span / SURF_STEP), 1);
    for (let i = 0; i < steps; i += 1) {
      this.ride = stepSurf(this.ride, this.controls, span / steps);
      if (this.ride.events.length > 0) this.react(this.ride.events);
    }
    this.controls.release = false;
    this.wave = waveParams(this.ride.t, SWELL_CONFIGS[this.swell]);
  }

  private react(events: readonly SurfEvent[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'release':
          soundEngine.playRopeRelease();
          this.skiAt.vx = this.ride.speed + 5;
          this.skiAt.vz = 2;
          this.ropeEnd.copy(this.surfer.hands);
          break;
        case 'barrelExit':
          soundEngine.playBarrelBonus();
          this.barrelSpit(46);
          break;
        case 'snap':
          this.railBurst(38);
          this.shake = Math.max(this.shake, 0.35);
          break;
        case 'bottomTurn':
          this.railBurst(24);
          break;
        case 'wipeout':
          soundEngine.playWipeoutSplash();
          this.wipeoutBurst();
          this.shake = 1;
          break;
        case 'barrelEnter':
        case 'complete':
          break;
      }
      this.events.onMoment(event);
      if (event.type === 'wipeout' || event.type === 'complete') {
        const summary = summarizeRide(this.ride);
        if (summary) this.events.onRideEnd(summary);
        this.emitHud();
      }
    }
  }

  // ------------------------------------------------------------------------ actors

  /** Align +x with the board's path over the water and +y mostly with the surface. */
  private orient(target: THREE.Group, x: number, z: number, heading: number, dig: number, rate: number, dt: number): void {
    const s = sampleWaveAt(this.wave, x, z);
    const water = 0.2 * SWELL_CONFIGS[this.swell].waveSpeed;
    const speed = Math.max(this.ride.speed, 6);
    const fx = Math.cos(heading) * speed;
    const fz = Math.sin(heading) * speed - (this.ride.phase === 'wipeout' ? 0 : water);
    this.forward.set(fx, s.gradX * fx + s.gradZ * fz, fz).normalize();
    this.up.set(s.nx, s.ny, s.nz).lerp(THREE.Object3D.DEFAULT_UP, dig);
    this.up.addScaledVector(this.forward, -this.up.dot(this.forward)).normalize();
    this.right.crossVectors(this.forward, this.up);
    this.turn.setFromRotationMatrix(this.basis.makeBasis(this.forward, this.up, this.right));
    target.quaternion.slerp(this.turn, rate >= 1000 ? 1 : 1 - Math.exp(-rate * dt));
  }

  private placeSurfer(dt: number): void {
    const { ride } = this;
    this.towing = damp(this.towing, ride.phase === 'tow' ? 1 : 0, 5, dt);
    this.tumble = damp(this.tumble, ride.phase === 'wipeout' ? (ride.phaseTime < 2.4 ? 1 : 0.12) : 0, 5, dt);
    this.cheer = damp(this.cheer, ride.phase === 'complete' ? 1 : 0, 3, dt);
    this.surfer.group.position.copy(this.rider);
    // Held down first, then floating high in the vest.
    if (ride.phase === 'wipeout') this.surfer.group.position.y -= mix(1.6, 0.4, smoothstep(1, 2.4, ride.phaseTime));
    const track = ride.phase === 'complete' ? 0 : ride.heading;
    this.orient(this.surfer.group, ride.x, ride.z, track, 0.3, this.cutCamera ? 1000 : 13, dt);
    this.surfer.showBody(!(this.cameraMode === 'barrel' && ride.phase !== 'wipeout' && ride.phase !== 'complete'));
    this.surfer.update({
      lean: ride.lean,
      crouch: ride.crouch,
      towing: this.towing,
      cheering: this.cheer,
      tumble: this.tumble,
      clock: this.clock,
    });
  }

  private placeSki(dt: number): void {
    const { ride, skiAt, ski, wave } = this;
    const rescue = (ride.phase === 'wipeout' && ride.phaseTime > 1.3) || (ride.phase === 'complete' && ride.phaseTime > 1);
    let visible = true;
    let whip = 0;
    let ropeOut = false;
    if (ride.phase === 'tow') {
      const x = ride.x + TOW_LINE;
      const z = waveCrestZ(wave, x) + 2.4 + 1.3 * Math.sin(this.clock * 0.9);
      skiAt.vz = dt > 0 ? (z - skiAt.z) / dt : 0;
      skiAt.x = x;
      skiAt.z = this.cutCamera ? z : damp(skiAt.z, z, 4, dt);
      skiAt.heading = 0.12 * Math.cos(this.clock * 0.9) + 0.18;
      ropeOut = true;
    } else if (rescue) {
      if (!ski.group.visible) {
        skiAt.relX = 70;
        skiAt.relZ = 34;
        skiAt.heading = 3.6;
      }
      skiAt.relX = damp(skiAt.relX, 5, 1.1, dt);
      skiAt.relZ = damp(skiAt.relZ, 1.5, 1.1, dt);
      skiAt.x = ride.x + skiAt.relX;
      skiAt.z = ride.z + skiAt.relZ;
      skiAt.heading = damp(skiAt.heading, 2.75, 0.8, dt);
    } else if (ride.phase === 'wipeout' || ride.phase === 'complete') {
      visible = false;
    } else {
      // Off the back of the wave and into the channel.
      const age = ride.rideTime;
      skiAt.vz = damp(skiAt.vz, 15, 0.9, dt);
      skiAt.x += skiAt.vx * dt;
      skiAt.z += skiAt.vz * dt;
      skiAt.heading = damp(skiAt.heading, 0.7, 1.5, dt);
      visible = age < 6;
      whip = smoothstep(0, 0.35, age) * (1 - smoothstep(0.7, 1.5, age));
      ropeOut = age < 1.5;
    }
    ski.group.visible = visible;
    ski.rope.visible = visible && ropeOut;
    if (!visible) return;
    ski.group.position.set(skiAt.x, waveHeight(wave, skiAt.x, skiAt.z) + 0.05, skiAt.z);
    this.orient(ski.group, skiAt.x, skiAt.z, skiAt.heading, 0.35, this.cutCamera ? 1000 : 8, dt);
    if (!ropeOut) return;
    if (ride.phase === 'tow') {
      this.ropeEnd.copy(this.surfer.hands);
      ski.drawRope(this.ropeEnd, 0.35 + 0.18 * Math.sin(this.clock * 2.3), 0, this.clock);
    } else {
      this.ropeEnd.x += (skiAt.vx - 1) * dt;
      this.ropeEnd.z += (skiAt.z - this.ropeEnd.z) * 1.2 * dt;
      this.ropeEnd.y = damp(this.ropeEnd.y, waveHeight(wave, this.ropeEnd.x, this.ropeEnd.z) + 0.3, 5, dt);
      ski.drawRope(this.ropeEnd, 0.6, whip, this.clock);
    }
  }

  // ------------------------------------------------------------------------- spray

  /** Turn a per-second rate into a whole number of particles for this frame. */
  private quota(key: keyof NazareEngine['budget'], rate: number, dt: number): number {
    this.budget[key] += rate * this.quality.particleScale * dt;
    const whole = Math.floor(this.budget[key]);
    this.budget[key] -= whole;
    return whole;
  }

  private emitSpray(dt: number): void {
    if (dt === 0) return;
    const { ride, wave, spray } = this;
    const swell = SWELL_CONFIGS[this.swell];
    const big = swell.faceHeight / 22;
    const riding = ride.phase === 'drop' || ride.phase === 'riding';

    if (riding || ride.phase === 'tow') {
      const power = ride.carveIntensity * clamp(ride.speed / swell.peelSpeed, 0, 1.4);
      for (let n = this.quota('rail', 14 + 300 * power, dt); n > 0; n -= 1) this.railDrop(power);
    }

    // Offshore wind tears the crest away.
    for (let n = this.quota('plume', 80, dt); n > 0; n -= 1) {
      const x = wave.breakX + mix(-75, swell.hollow * 1.9, Math.random());
      const crest = sampleLip(wave, x, 0);
      spray.emit({
        x, y: crest.y + Math.random(), z: crest.z + spread(1.5),
        vx: spread(2), vy: 3 + Math.random() * 4 * big, vz: 7 + Math.random() * 8,
        life: 1.2 + Math.random() * 1.3, size: 2.2 + Math.random() * 3 * big, grow: 2.2, alpha: 0.3, wet: 0.25, gravity: 3, drag: 0.5,
      });
    }

    // The lip detonating on the lower face.
    for (let n = this.quota('impact', 170, dt); n > 0; n -= 1) {
      const x = wave.breakX + mix(-34, 0.42 * wave.hollow, Math.sqrt(Math.random()));
      const tip = sampleLip(wave, x, 1);
      const burst = 0.6 + Math.random() * 0.8;
      spray.emit({
        x, y: tip.y + 0.4, z: tip.z - Math.random() * 3,
        vx: spread(2.5) - 2, vy: (4 + 7 * Math.random()) * burst * big, vz: -(2 + 6 * Math.random()),
        life: 0.8 + Math.random() * 0.9, size: (2 + Math.random() * 3.4) * big, grow: 1.5, alpha: 0.62, wet: Math.random() < 0.3 ? 0.9 : 0.12, gravity: 9, drag: 0.7,
      });
    }

    // Rolling front of the avalanche.
    for (let n = this.quota('rubble', 210, dt); n > 0; n -= 1) {
      const q = -4 - Math.random() ** 1.6 * 110;
      const x = wave.breakX + q;
      const z = waveCrestZ(wave, x) - swell.faceWidth * mix(0.12, 1.35, Math.random());
      spray.emit({
        x, y: waveHeight(wave, x, z) + 0.2, z,
        vx: spread(3), vy: 2.5 + Math.random() * 6 * big, vz: -1 - Math.random() * 6,
        life: 0.8 + Math.random() * 1.1, size: (2.4 + Math.random() * 4) * big, grow: 1.1, alpha: 0.62, wet: Math.random() < 0.25 ? 0.8 : 0.1, gravity: 8, drag: 0.6,
      });
    }

    if (this.ski.group.visible) {
      for (let n = this.quota('ski', 70, dt); n > 0; n -= 1) {
        const at = this.ski.group.position;
        spray.emit({
          x: at.x - 3.4 + spread(0.4), y: at.y + 0.2, z: at.z + spread(0.5),
          vx: -3 - Math.random() * 3, vy: 2.5 + Math.random() * 3, vz: 3 + spread(1.4),
          life: 0.5 + Math.random() * 0.5, size: 0.5 + Math.random() * 0.8, grow: 2, alpha: 0.5, wet: 0.45, gravity: 9, drag: 0.6,
        });
      }
    }

    // Compressed air coughs mist out of the tube.
    if (ride.inBarrel) {
      this.spitTimer -= dt;
      if (this.spitTimer <= 0) {
        this.spitTimer = 1.5 + Math.random() * 1.2;
        this.barrelSpit(16);
      }
    } else this.spitTimer = 0.8;
  }

  private railDrop(power: number): void {
    const { ride, rider } = this;
    const outside = ride.lean > 0 ? -1 : 1;
    const vx = Math.cos(ride.heading) * ride.speed;
    const vz = Math.sin(ride.heading) * ride.speed;
    const back = -0.2 - Math.random() * 1.7;
    this.right.set(0, 0, 1).applyQuaternion(this.surfer.group.quaternion);
    this.forward.set(1, 0, 0).applyQuaternion(this.surfer.group.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(this.surfer.group.quaternion);
    const fling = (2 + 9 * power) * (0.4 + Math.random() * 0.8);
    this.spray.emit({
      x: rider.x + this.forward.x * back + this.right.x * outside * 0.4,
      y: rider.y + this.forward.y * back + this.right.y * outside * 0.4 + 0.1,
      z: rider.z + this.forward.z * back + this.right.z * outside * 0.4,
      vx: vx * 0.42 + this.right.x * outside * fling + this.up.x * fling * 0.5 + spread(1),
      vy: this.right.y * outside * fling * 0.5 + this.up.y * fling * 0.75 + spread(0.7),
      vz: vz * 0.42 + this.right.z * outside * fling + this.up.z * fling * 0.4 + 3,
      life: 0.45 + Math.random() * 0.6,
      size: 0.3 + Math.random() * (0.5 + 1.3 * power),
      grow: 1.8,
      alpha: 0.35 + 0.4 * power,
      wet: Math.random() < 0.55 ? 0.95 : 0.25,
      gravity: 9.8,
      drag: 0.7,
    });
  }

  private railBurst(count: number): void {
    for (let i = 0; i < count * this.quality.particleScale; i += 1) this.railDrop(1.15);
  }

  private barrelSpit(count: number): void {
    const { wave } = this;
    const width = SWELL_CONFIGS[this.swell].faceWidth;
    for (let i = 0; i < count * this.quality.particleScale; i += 1) {
      const x = wave.breakX + Math.random() * 4;
      const z = waveCrestZ(wave, x) - width * (0.3 + Math.random() * 0.2);
      this.spray.emit({
        x, y: waveHeight(wave, x, z) + 1 + Math.random() * 4, z,
        vx: this.ride.speed * (1.5 + Math.random() * 1), vy: spread(1.5), vz: spread(1.5),
        life: 0.7 + Math.random() * 0.7, size: 1.2 + Math.random() * 1.8, grow: 2.4, alpha: 0.24, wet: 0.35, gravity: 1, drag: 0.8,
      });
    }
  }

  private wipeoutBurst(): void {
    const { rider } = this;
    for (let i = 0; i < 130 * this.quality.particleScale; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const out = 2 + Math.random() * 8;
      this.spray.emit({
        x: rider.x + spread(1.5), y: rider.y + 0.3, z: rider.z + spread(1.5),
        vx: Math.cos(a) * out + 4, vy: 4 + Math.random() * 11, vz: Math.sin(a) * out,
        life: 0.9 + Math.random() * 1.2, size: 0.8 + Math.random() * 2.8, grow: 1.6, alpha: 0.7, wet: Math.random() < 0.4 ? 1 : 0.15, gravity: 9.8, drag: 0.5,
      });
    }
  }

  // ------------------------------------------------------------------------ camera

  private aimCamera(): void {
    const { ride, aim } = this;
    const swell = SWELL_CONFIGS[this.swell];
    const pace = clamp(ride.speed / swell.peelSpeed, 0, 1.6);
    const { faceU: u, barrelDepth } = ride.wave;
    const riding = ride.phase === 'drop' || ride.phase === 'riding';

    if (ride.phase === 'wipeout') {
      const surfacing = smoothstep(1.3, 3, ride.phaseTime);
      aim.offset.set(mix(-6.5, -11, surfacing), mix(1.2, 5.2, surfacing), mix(-2, 7, surfacing));
      aim.look.set(2, mix(0.2, 1.4, surfacing), mix(0.5, -2, surfacing));
      aim.fov = 66;
      return;
    }
    if (ride.phase === 'complete') {
      const orbit = Math.min(ride.phaseTime * 0.1, 0.5);
      aim.offset.set(-11 + orbit * 3, 3 + orbit * 2, 5.5);
      aim.look.set(9, 6.4, -4.5);
      aim.fov = 64;
      return;
    }
    if (this.cameraMode === 'barrel') {
      // Low over the nose, looking out through the tube.
      this.forward.set(1, 0, 0).applyQuaternion(this.surfer.group.quaternion);
      this.up.set(0, 1, 0).applyQuaternion(this.surfer.group.quaternion);
      aim.offset.copy(this.forward).multiplyScalar(0.1).addScaledVector(this.up, 1.75 - 0.35 * ride.crouch);
      aim.look.copy(this.forward).multiplyScalar(7).addScaledVector(this.up, 1.1);
      aim.look.x += 6;
      aim.look.y += 1.2 + 1.4 * barrelDepth;
      aim.fov = 84;
      return;
    }
    if (this.cameraMode === 'heli') {
      // A slow arc from the beach side to over the shoulder, headland sliding through frame.
      const arc = 0.5 + 0.5 * Math.sin(this.clock * 0.16 - 0.9);
      const angle = mix(0.35, 1.36, arc);
      const radius = 14 + swell.faceHeight * 1.5;
      // When the lip closes over, swing ahead and film straight into the tube.
      const swing = mix(-angle, 1.02, barrelDepth);
      aim.offset.set(Math.sin(swing) * radius, swell.faceHeight * mix(mix(0.78, 0.7, arc), 0.24, barrelDepth), -Math.cos(swing) * radius);
      aim.look.set(swell.faceHeight * mix(0.6, 0.02, barrelDepth), swell.faceHeight * 0.16, swell.faceWidth * 0.1);
      aim.fov = 50;
      return;
    }
    // Chase: over the shoulder, always leaving room in frame for the wall and the lip.
    if (!riding) {
      aim.offset.set(-10.5, 4.2, 3.2);
      aim.look.set(11, -0.6, -4.5);
      aim.fov = 62;
      return;
    }
    const low = smoothstep(0.15, 0.85, u);
    aim.offset.set(
      -mix(9.8, 12, low) + 4.2 * barrelDepth,
      mix(4.4, 2.5, low) - 1.1 * barrelDepth,
      mix(-3.2, -6.2, low) + 5.4 * barrelDepth,
    );
    // An upright phone sees a narrow slice: turn toward the headland to keep the lighthouse in it.
    const narrow = clamp(1.25 - this.camera.aspect, 0, 0.8);
    aim.look.set(9, mix(-0.4, 3.6, low) + 1.3 * barrelDepth, mix(-0.6, 3, low) - 2.4 * barrelDepth - 4.6 * narrow * (1 - barrelDepth));
    aim.fov = 58 + 13 * smoothstep(0.7, 1.45, pace) + 8 * barrelDepth;
  }

  private placeCamera(dt: number): void {
    const { rig, aim, ride, wave, camera } = this;
    this.aimCamera();
    const attached = this.cameraMode === 'barrel' && (ride.phase === 'drop' || ride.phase === 'riding' || ride.phase === 'tow');
    const rate = this.cutCamera ? 1 : 1 - Math.exp(-(attached ? 16 : 3.4) * dt);
    rig.offset.lerp(aim.offset, rate);
    rig.look.lerp(aim.look, rate);
    // Phones held upright see a tall slice of the wave instead of a wide one.
    const portrait = clamp(1.25 - camera.aspect, 0, 0.8);
    const fov = Math.min(aim.fov + portrait * 24, 94);
    rig.fov = this.cutCamera ? fov : damp(rig.fov, fov, 3, dt);
    this.cutCamera = false;

    const reach = attached ? 1 : 1 + portrait * 0.35;
    camera.position.copy(this.rider).addScaledVector(rig.offset, reach);
    this.lookAt.copy(this.rider).add(rig.look);

    if (!attached && this.cameraMode !== 'heli') this.keepInTheOpen();
    else if (attached) camera.position.y = Math.max(camera.position.y, waveHeight(wave, camera.position.x, camera.position.z) + 0.75);

    if (this.under > 0.05 && ride.underwater) {
      const surface = waveHeight(wave, camera.position.x, camera.position.z);
      camera.position.y = mix(camera.position.y, surface - 1.6, this.under);
      this.lookAt.y = mix(this.lookAt.y, surface - 1.2, this.under);
    }

    // Rumble: grows as the lip closes in, spikes on impact.
    this.shake = damp(this.shake, 0, 2.2, dt);
    const close = ride.phase === 'riding' || ride.phase === 'drop' ? ride.lipProximity ** 3 * 0.16 : 0;
    const strength = (close + this.shake * 0.55) * (this.cameraMode === 'heli' ? 0.4 : attached ? 0.35 : 1) * (this.paused ? 0 : 1);
    const c = this.clock;
    camera.position.x += Math.sin(c * 31) * strength * 0.5;
    camera.position.y += (Math.sin(c * 37 + 1) + Math.sin(c * 53)) * strength * 0.4;
    this.lookAt.y += Math.sin(c * 29 + 2) * strength * 1.3;
    this.lookAt.z += Math.sin(c * 23) * strength * 1.3;

    camera.up.set(0, 1, 0);
    camera.lookAt(this.lookAt);
    camera.rotateZ(attached ? -ride.lean * 0.16 : -ride.lean * 0.035);
    if (Math.abs(camera.fov - rig.fov) > 0.01) {
      camera.fov = rig.fov;
      camera.updateProjectionMatrix();
      this.updateLens();
    }
  }

  /** Never inside the water, never behind the falling lip, never in the whitewater. */
  private keepInTheOpen(): void {
    const { camera, wave, ride } = this;
    const at = camera.position;
    if (ride.phase === 'drop' || ride.phase === 'riding') {
      at.x = Math.max(at.x, Math.min(ride.x - 5, wave.breakX + 1.5));
    }
    const floor = waveHeight(wave, at.x, at.z) + 1.15;
    at.y = Math.max(at.y, floor);
    const tip = sampleLip(wave, at.x, 1);
    const crest = waveCrestZ(wave, at.x);
    const over = (crest - at.z) / Math.max(crest - tip.z, 0.1);
    if (crest - tip.z > 3 && over > 0 && over < 1.15) {
      const roof = sampleLip(wave, at.x, Math.min(over, 1)).y - 1.1;
      if (at.y > roof) at.y = Math.max(roof, floor - 0.6);
    }
  }

  // --------------------------------------------------------------------------- hud

  private emitHud(): void {
    this.hudTimer = HUD_INTERVAL;
    const { ride, wave } = this;
    const bar = (q: number): number => clamp((q - POCKET_BAR.from) / (POCKET_BAR.to - POCKET_BAR.from), 0, 1);
    this.events.onHud({
      phase: ride.phase,
      swell: this.swell,
      weather: this.weather,
      camera: this.cameraMode,
      waveHeightM: ride.wave.localFaceHeight,
      speedKmh: ride.speedKmh,
      score: Math.round(ride.score),
      multiplier: ride.multiplier,
      towSweetSpot: ride.towSweetSpot,
      pocketPosition: bar(ride.wave.pocket),
      barrelStart: bar(-2),
      barrelEnd: bar(0.85 * wave.hollow),
      faceProgress: ride.wave.faceProgress,
      inBarrel: ride.inBarrel,
      barrelDepth: ride.inBarrel ? ride.wave.barrelDepth : 0,
      barrelRun: ride.barrelRun,
      barrelTime: ride.barrelTime,
      needsTuck: ride.lipExposure > 0.12 && (ride.phase === 'riding' || ride.phase === 'drop'),
      closing: ride.inBarrel && ride.wave.pocket < 2.5,
      summary: summarizeRide(ride),
    });
  }

  // ------------------------------------------------------------------------ canvas

  private resize(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality.maxDpr) * this.resolutionScale);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.updateLens();
  }

  private updateLens(): void {
    const pixels = this.renderer.domElement.height;
    this.spray.setLens(pixels / (2 * Math.tan((this.camera.fov * Math.PI) / 360)), pixels * (this.quality.tier === 'low' ? 0.24 : 0.38));
  }

  /** If the device cannot hold the frame rate, trade pixels for smoothness. */
  private watchFrameRate(elapsed: number): void {
    if (this.paused || elapsed > 0.25 || this.resolutionScale <= 0.6) return;
    this.slowFrames = Math.max(this.slowFrames + (elapsed > 1 / 26 ? 1 : -1.5), 0);
    if (this.slowFrames < 75) return;
    this.slowFrames = 0;
    this.resolutionScale *= 0.84;
    this.resize();
  }
}
