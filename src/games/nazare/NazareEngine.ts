/** Runs Surf Nazaré: renderer, clock, cameras, spray, jet-ski choreography and sound. */
import * as THREE from 'three';
import { soundEngine } from '../../shared/audio';
import type { ResolvedQuality } from '../../shared/types';
import { Atmosphere, moodPanorama } from './atmosphere';
import { createBarrelLipMesh } from './barrelLip';
import { Coastline } from './coastline';
import { disposeTree } from './meshKit';
import { createNoiseTexture } from './noiseTexture';
import { BoardTrail, SprayPool, type Puff } from './spray';
import { IDLE_INPUT, SURF_STEP, createSurfState, stepSurf, summarizeRide } from './surfPhysics';
import { JetSki, SurferMesh } from './surferMesh';
import type {
  NazareHudSnapshot,
  PocketBarView,
  RideDirection,
  RideSummary,
  SurfCameraMode,
  SurfEvent,
  SurfInput,
  SurfState,
  SwellPreset,
  WaveParams,
  WeatherMood,
} from './types';
import { OceanMesh, applyWaveParams, createWaveUniforms, type WaveUniforms } from './waterShader';
import {
  SWELL_CONFIGS,
  clamp,
  mix,
  peakX,
  sampleLip,
  sampleWaveAt,
  smoothstep,
  waveCrestZ,
  waveHeight,
  waveLineX,
  waveParams,
  wavePocket,
} from './waveMath';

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

const RIDER_SCALE = 1.45;
const TOW_LINE = 12;
const HUD_INTERVAL = 0.08;
const MAX_FRAME = 0.05;
const ALONG = Math.PI / 2;
/** Metres of open face shown on the pocket bar outside the whitewater. */
const BAR_REACH = 85;

/**
 * Where the headland stands for a surfer at `x`. It waits off the left shoulder, sits
 * dead ahead down a left and looms at the end of it, and slides slowly astern on a right.
 */
function headlandX(x: number): number {
  if (x > 0) return 0.62 * x - 270;
  return x - 270 - 130 * smoothstep(0, 260, -x) + 190 * smoothstep(330, 760, -x);
}

/** One camera set-up: a view bearing and offsets in the frame of that bearing. */
interface Shot {
  yaw: number;
  back: number;
  side: number;
  up: number;
  ahead: number;
  lookSide: number;
  lookUp: number;
  fov: number;
}
const SHOT_KEYS = ['yaw', 'back', 'side', 'up', 'ahead', 'lookSide', 'lookUp'] as const;

function blankShot(): Shot {
  return { yaw: 0, back: 12, side: 0, up: 5, ahead: 10, lookSide: 0, lookUp: 0, fov: 64 };
}

function setShot(shot: Shot, yaw: number, back: number, side: number, up: number): void {
  shot.yaw = yaw;
  shot.back = back;
  shot.side = side;
  shot.up = up;
}

function setLook(shot: Shot, ahead: number, side: number, up: number, fov: number): void {
  shot.ahead = ahead;
  shot.lookSide = side;
  shot.lookUp = up;
  shot.fov = fov;
}

const LEFT_KEYS = { plume: 'plumeL', fringe: 'fringeL', impact: 'impactL', rubble: 'rubbleL' } as const;
const RIGHT_KEYS = { plume: 'plumeR', fringe: 'fringeR', impact: 'impactR', rubble: 'rubbleR' } as const;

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
  /** What the board and the ski reflect; repainted when the weather turns. */
  private panorama: THREE.DataTexture;
  private readonly atmosphere: Atmosphere;
  private readonly waveUniforms: WaveUniforms;
  private readonly ocean: OceanMesh;
  private readonly leftLipMesh: THREE.Group;
  private readonly rightLipMesh: THREE.Group;
  private readonly coast: Coastline;
  private readonly surfer: SurferMesh;
  private readonly ski: JetSki;
  private readonly spray: SprayPool;
  private readonly trail: BoardTrail;
  /** The frothy road the ski leaves behind it. */
  private readonly wake: BoardTrail;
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
  /** Seconds of the current blast of barrel spit still to come. */
  private spitting = 0;
  private slowFrames = 0;
  private resolutionScale = 1;
  private cutCamera = true;

  /** 0 = looking over the ledge, 1 = looking down the line. */
  private lineUp = 0;
  /** The dense part of the ocean mesh sits a little ahead of the surfer. */
  private meshLead = 0;
  private frameTime = 0;
  /** The wall the surfer's chest is turned to, and where it is turning. */
  private facing = 1;
  private facingGoal: -1 | 1 = 1;
  /** Held for exactly one step: the side tapped on the drop-in prompt. */
  private pick: RideDirection = 0;

  private readonly rig = blankShot();
  private readonly aim = blankShot();
  private readonly rider = new THREE.Vector3();
  private readonly skiAt = { x: 0, z: 0, vx: 0, vz: 0, heading: 0, relX: 0, relZ: 0, aim: 1 };
  private readonly ropeEnd = new THREE.Vector3();
  private readonly budget = { rail: 0, ski: 0, peak: 0, plumeL: 0, fringeL: 0, impactL: 0, rubbleL: 0, plumeR: 0, fringeR: 0, impactR: 0, rubbleR: 0, wake: 0, breath: 0, spit: 0 };
  private readonly drop: Puff = {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, size: 1, grow: 1, alpha: 1, wet: 0, gravity: 0, drag: 0,
  };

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
    this.noise = createNoiseTexture(anisotropy, quality.tier === 'low' ? 256 : 512);
    this.atmosphere = new Atmosphere(this.scene, this.noise, this.weather, quality.shadows ? quality.shadowMapSize : 0);
    const env = this.atmosphere.uniforms;
    this.waveUniforms = createWaveUniforms();
    this.ocean = new OceanMesh(quality, this.waveUniforms, env);
    this.leftLipMesh = createBarrelLipMesh(-1, quality, this.waveUniforms, env);
    this.rightLipMesh = createBarrelLipMesh(1, quality, this.waveUniforms, env);
    this.coast = new Coastline(quality, env);
    this.surfer = new SurferMesh(RIDER_SCALE, anisotropy);
    this.ski = new JetSki(RIDER_SCALE);
    this.panorama = moodPanorama(this.weather);
    this.surfer.setSky(this.panorama);
    this.ski.setSky(this.panorama);
    this.spray = new SprayPool(Math.round(3400 * quality.particleScale), env);
    this.trail = new BoardTrail(env);
    this.wake = new BoardTrail(env, 2, 60);
    this.scene.add(
      this.ocean.mesh,
      this.leftLipMesh,
      this.rightLipMesh,
      this.coast.group,
      this.surfer.group,
      this.ski.group,
      this.ski.rope,
      this.trail.mesh,
      this.wake.mesh,
      this.spray.points,
    );
    this.towing = this.ride.phase === 'tow' ? 1 : 0;
    this.lineUp = this.ride.phase === 'riding' ? 1 : 0;
    this.facingGoal = this.ride.direction || 1;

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
    disposeTree(this.leftLipMesh);
    disposeTree(this.rightLipMesh);
    this.coast.dispose();
    this.surfer.dispose();
    this.ski.dispose();
    this.spray.dispose();
    this.trail.dispose();
    this.wake.dispose();
    this.atmosphere.dispose();
    this.noise.dispose();
    this.panorama.dispose();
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
    this.lineUp = 0;
    this.facingGoal = 1;
    this.pick = 0;
    this.cutCamera = true;
    this.skiAt.vx = 0;
    this.skiAt.vz = 0;
    this.skiAt.aim = 1;
    this.trail.clear();
    this.wake.clear();
    this.spitting = 0;
    this.spray.clear();
    this.emitHud();
  }

  /** Let go of the rope, optionally straight onto one of the two walls. */
  dropIn(direction: RideDirection = 0): void {
    if (this.ride.phase !== 'tow') return;
    this.controls.release = true;
    // Read the stick now: the key may be up again before the next frame.
    const steer = this.controls.steer;
    this.pick = direction || (Math.abs(steer) > 0.2 ? (steer < 0 ? -1 : 1) : 0);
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
    if (weather !== this.weather) {
      const old = this.panorama;
      this.panorama = moodPanorama(weather);
      this.surfer.setSky(this.panorama);
      this.ski.setSky(this.panorama);
      old.dispose();
    }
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
    if (dt > 0) this.wake.update(wave, this.ski.group.position.x, this.ski.group.position.z, this.ski.group.visible ? 0.9 : 0, drift, dt);

    this.placeCamera(elapsed);
    this.meshLead = damp(this.meshLead, ride.phase === 'tow' ? 0 : 12 * ride.direction, 2, dt);
    this.ocean.follow(ride.x + this.meshLead, this.rider, ride.phase === 'wipeout' ? 0 : 1);
    if (dt > 0) {
      this.coast.update(headlandX(ride.x), this.clock, this.weather === 'glassy' ? 0.1 : this.weather === 'storm' ? 1 : 0.5);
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
      if (this.pick !== 0 && this.ride.phase === 'tow') {
        this.ride = stepSurf(this.ride, { ...this.controls, steer: this.pick }, span / steps);
      } else this.ride = stepSurf(this.ride, this.controls, span / steps);
      if (this.ride.events.length > 0) this.react(this.ride.events);
    }
    this.controls.release = false;
    this.pick = 0;
    this.wave = waveParams(this.ride.t, SWELL_CONFIGS[this.swell]);
  }

  private react(events: readonly SurfEvent[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'release':
          soundEngine.playRopeRelease();
          this.skiAt.vz = 3;
          this.ropeEnd.copy(this.surfer.hands);
          break;
        case 'barrelExit':
          soundEngine.playBarrelBonus();
          this.spitting = 0.7;
          break;
        case 'snap':
          this.railBurst(38);
          this.shake = Math.max(this.shake, 0.35);
          break;
        case 'bottomTurn':
          this.railBurst(14);
          break;
        case 'cutback':
          this.railBurst(44);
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
    const fx = Math.sin(heading) * speed;
    const fz = -Math.cos(heading) * speed - (this.ride.phase === 'wipeout' ? 0 : water);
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
    // On the rope the surfer opens toward the wall they are aiming for.
    const wall = ride.phase === 'tow' ? (ride.towAim < -0.3 ? -1 : 1) : ride.direction || this.facingGoal;
    this.facingGoal = wall;
    this.facing = this.cutCamera ? wall : damp(this.facing, wall, 6, dt);
    this.surfer.group.position.copy(this.rider);
    // Held down first, then floating high in the vest.
    if (ride.phase === 'wipeout') this.surfer.group.position.y -= mix(1.6, 0.4, smoothstep(1, 2.4, ride.phaseTime));
    this.orient(this.surfer.group, ride.x, ride.z, ride.heading, 0.3, this.cutCamera ? 1000 : 13, dt);
    this.surfer.showBody(!(this.cameraMode === 'barrel' && ride.phase !== 'wipeout' && ride.phase !== 'complete'));
    this.surfer.update({
      lean: ride.lean,
      facing: this.facing,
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
      // Straight ahead at first; at the crest the ski peels off along it, toward the chosen wall.
      const back = ride.z - waveCrestZ(ride.x);
      const swing = Math.acos(clamp((back - 1.5) / TOW_LINE, 0, 1));
      const aim = damp(skiAt.aim, ride.towAim < -0.3 ? -1 : 1, 3, dt);
      skiAt.aim = aim;
      const bearing = swing * aim;
      const x = ride.x + TOW_LINE * Math.sin(bearing);
      const z = Math.max(ride.z - TOW_LINE * Math.cos(bearing), waveCrestZ(x) + 1) + 0.5 * Math.sin(this.clock * 0.9);
      skiAt.vx = 9 * aim;
      skiAt.x = this.cutCamera ? x : damp(skiAt.x, x, 6, dt);
      skiAt.z = this.cutCamera ? z : damp(skiAt.z, z, 6, dt);
      skiAt.heading = bearing * 0.85 + 0.06 * Math.cos(this.clock * 0.9);
      ropeOut = true;
    } else if (rescue) {
      const side = this.facingGoal;
      if (!ski.group.visible) {
        skiAt.relX = 70 * side;
        skiAt.relZ = 34;
        skiAt.heading = -side * 1.1;
      }
      skiAt.relX = damp(skiAt.relX, 5 * side, 1.1, dt);
      skiAt.relZ = damp(skiAt.relZ, 1.5, 1.1, dt);
      skiAt.x = ride.x + skiAt.relX;
      skiAt.z = ride.z + skiAt.relZ;
      skiAt.heading = damp(skiAt.heading, -side * 1.2, 0.8, dt);
    } else if (ride.phase === 'wipeout' || ride.phase === 'complete') {
      visible = false;
    } else {
      // Off the back of the wave and out to sea, clear of the surfer.
      const age = ride.rideTime;
      skiAt.vz = damp(skiAt.vz, 15, 1.4, dt);
      skiAt.x += skiAt.vx * dt;
      skiAt.z += skiAt.vz * dt;
      skiAt.heading = damp(skiAt.heading, skiAt.aim * 2.5, 1.5, dt);
      visible = age < 5;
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
      this.ropeEnd.x += (skiAt.vx * 0.8) * dt;
      this.ropeEnd.z += (skiAt.z - this.ropeEnd.z) * 1.6 * dt;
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

  /** Fill the shared particle record and hand it to the pool: nothing is allocated per drop. */
  private puff(
    x: number, y: number, z: number, vx: number, vy: number, vz: number,
    life: number, size: number, grow: number, alpha: number, wet: number, gravity: number, drag: number,
  ): void {
    const p = this.drop;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = life; p.size = size; p.grow = grow; p.alpha = alpha;
    p.wet = wet; p.gravity = gravity; p.drag = drag;
    this.spray.emit(p);
  }

  private emitSpray(dt: number): void {
    if (dt === 0) return;
    const { ride } = this;
    const swell = SWELL_CONFIGS[this.swell];
    const big = swell.faceHeight / 22;
    if (ride.phase === 'drop' || ride.phase === 'riding' || ride.phase === 'tow') {
      const power = ride.carveIntensity * clamp(ride.speed / swell.peelSpeed, 0, 1.4);
      for (let n = this.quota('rail', 14 + 300 * power, dt); n > 0; n -= 1) this.railDrop(power);
    }

    this.wallSpray(-1, dt, big);
    this.wallSpray(1, dt, big);
    this.peakPlume(dt, big);

    if (this.ski.group.visible) {
      const at = this.ski.group.position;
      this.forward.set(1, 0, 0).applyQuaternion(this.ski.group.quaternion);
      // The jet throws a rooster tail from under the sled...
      for (let n = this.quota('ski', 95, dt); n > 0; n -= 1) {
        const jet = 3 + Math.random() * 4;
        this.puff(
          at.x - this.forward.x * 4.4 + spread(0.4), at.y + 0.15, at.z - this.forward.z * 4.4 + spread(0.4),
          -this.forward.x * jet + spread(0.8), 2.2 + Math.random() * 3.6, 3 - this.forward.z * jet + spread(0.8),
          0.35 + Math.random() * 0.4, 0.3 + Math.random() * 0.7, 1.8, 0.5, Math.random() < 0.65 ? 0.9 : 0.2, 9, 0.6,
        );
      }
      // ...and the hull folds a sheet of water off either chine.
      for (let n = this.quota('wake', 60, dt); n > 0; n -= 1) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const along = 1.4 - Math.random() * 2.6;
        const out = 2 + Math.random() * 2.4;
        this.puff(
          at.x + this.forward.x * along - this.forward.z * side * 0.85, at.y + 0.1, at.z + this.forward.z * along + this.forward.x * side * 0.85,
          -this.forward.z * side * out, 0.8 + Math.random() * 1.4, this.forward.x * side * out + 2,
          0.35 + Math.random() * 0.35, 0.3 + Math.random() * 0.5, 1.8, 0.42, Math.random() < 0.6 ? 0.9 : 0.2, 9.8, 0.5,
        );
      }
    }

    if (this.spitting > 0) {
      this.spitting -= dt;
      for (let n = this.quota('spit', 420, dt); n > 0; n -= 1) this.spitDrop(1);
    }
    // Compressed air coughs mist out of the tube.
    if (ride.inBarrel) {
      this.spitTimer -= dt;
      if (this.spitTimer <= 0) {
        this.spitTimer = 1.5 + Math.random() * 1.2;
        this.spitting = 0.45;
      }
      // Between coughs a fine mist keeps breathing past the surfer toward the light.
      for (let n = this.quota('breath', 26 * ride.wave.barrelDepth, dt); n > 0; n -= 1) this.spitDrop(0.45);
    } else this.spitTimer = 0.8;
  }

  /** Crest plume, lip impact and rolling rubble along one of the two breaking walls. */
  private wallSpray(dir: -1 | 1, dt: number, big: number): void {
    const { wave } = this;
    const swell = SWELL_CONFIGS[this.swell];
    const front = waveLineX(wave, dir, 0);
    // Particles on a wall nobody can see would only starve the one in frame.
    const near = 1 - smoothstep(150, 420, Math.abs(front - this.ride.x));
    if (near <= 0) return;
    const keys = dir < 0 ? LEFT_KEYS : RIGHT_KEYS;
    const unbroken = wavePocket(wave, peakX(wave));

    // Offshore wind tears the crest away and streams it back out to sea, thickest over the throwing lip.
    const wind = this.weather === 'storm' ? 1.35 : this.weather === 'glassy' ? 0.7 : 1;
    for (let n = this.quota(keys.plume, 130 * near * wind, dt); n > 0; n -= 1) {
      const q = mix(-60, swell.hollow * 2.3, Math.random() ** 0.8);
      // Before the peak throws there is no line back there yet, only the middle.
      if (q < unbroken) continue;
      const x = waveLineX(wave, dir, q);
      const crest = sampleLip(wave, x, 0);
      this.puff(
        x, crest.y + Math.random(), crest.z + spread(1.5),
        spread(2), 3 + Math.random() * 5 * big, (9 + Math.random() * 11) * wind,
        1.2 + Math.random() * 1.6, 1.4 + Math.random() * 3 * big, 2.8, 0.26, Math.random() < 0.3 ? 0.8 : 0.1, 3, 0.45,
      );
    }
    if (unbroken > 0) return;

    // The falling edge sheds beads and rags of water all the way down.
    for (let n = this.quota(keys.fringe, 150 * near, dt); n > 0; n -= 1) {
      const x = waveLineX(wave, dir, mix(0.1, 1.25, Math.random()) * wave.hollow);
      const tip = sampleLip(wave, x, 0.8 + 0.2 * Math.random());
      this.puff(
        x + spread(0.8), tip.y + spread(0.9), tip.z + spread(0.8),
        spread(1.4) + dir, spread(1.6) - 1, -(1 + Math.random() * 5),
        0.5 + Math.random() * 0.7, 0.7 + Math.random() * 1.5, 1.6, 0.5, Math.random() < 0.6 ? 0.95 : 0.2, 9.8, 0.4,
      );
    }

    // The lip detonating on the lower face.
    for (let n = this.quota(keys.impact, 170 * near, dt); n > 0; n -= 1) {
      const q = mix(-34, 0.42 * wave.hollow, Math.sqrt(Math.random()));
      if (q < unbroken) continue;
      const x = waveLineX(wave, dir, q);
      const tip = sampleLip(wave, x, 1);
      const burst = 0.6 + Math.random() * 0.8;
      this.puff(
        x, tip.y + 0.4, tip.z - Math.random() * 3,
        spread(2.5) - 2 * dir, (4 + 7 * Math.random()) * burst * big, -(2 + 6 * Math.random()),
        0.8 + Math.random() * 0.9, (2 + Math.random() * 3.4) * big, 1.5, 0.62, Math.random() < 0.3 ? 0.9 : 0.12, 9, 0.7,
      );
    }

    // Rolling front of the avalanche.
    for (let n = this.quota(keys.rubble, 200 * near, dt); n > 0; n -= 1) {
      const q = -4 - Math.random() ** 1.6 * 110;
      if (q < unbroken) continue;
      const x = waveLineX(wave, dir, q);
      const z = waveCrestZ(x) - swell.faceWidth * mix(0.12, 1.35, Math.random());
      this.puff(
        x, waveHeight(wave, x, z) + 0.2, z,
        spread(3), 2.5 + Math.random() * 6 * big, -1 - Math.random() * 6,
        0.8 + Math.random() * 1.1, (2.4 + Math.random() * 4) * big, 1.1, 0.62, Math.random() < 0.25 ? 0.8 : 0.1, 8, 0.6,
      );
    }
  }

  /** The peak going off: a tower of mist over the middle of the A-frame as it throws. */
  private peakPlume(dt: number, big: number): void {
    const { wave } = this;
    const middle = peakX(wave);
    const pocket = wavePocket(wave, middle);
    const fresh = smoothstep(16, 2, pocket) * smoothstep(-150, -20, pocket);
    if (fresh <= 0) return;
    const half = clamp(8 - pocket, 8, 60);
    for (let n = this.quota('peak', 150 * fresh, dt); n > 0; n -= 1) {
      const x = middle + spread(half);
      const z = waveCrestZ(x) - SWELL_CONFIGS[this.swell].faceWidth * Math.random() * 0.9;
      const lift = 0.5 + Math.random();
      this.puff(
        x, waveHeight(wave, x, z) + 1, z,
        spread(4), 9 * lift * big, 2 + Math.random() * 7,
        1.6 + Math.random() * 1.8, (3.5 + Math.random() * 5) * big, 1.9, 0.42, Math.random() < 0.2 ? 0.7 : 0.05, 5, 0.6,
      );
    }
  }

  private railDrop(power: number): void {
    const { ride, rider } = this;
    // Water peels off the rail opposite the turn, fanning away from the curve.
    const outside = ride.lean > 0 ? -1 : 1;
    const vx = Math.sin(ride.heading) * ride.speed;
    const vz = -Math.cos(ride.heading) * ride.speed;
    const back = -0.9 - Math.random() * 1.5;
    this.right.set(0, 0, 1).applyQuaternion(this.surfer.group.quaternion);
    this.forward.set(1, 0, 0).applyQuaternion(this.surfer.group.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(this.surfer.group.quaternion);
    const fling = (2 + 9 * power) * (0.4 + Math.random() * 0.8);
    this.puff(
      rider.x + this.forward.x * back + this.right.x * outside * 0.4,
      rider.y + this.forward.y * back + this.right.y * outside * 0.4 + 0.1,
      rider.z + this.forward.z * back + this.right.z * outside * 0.4,
      vx * 0.42 + this.right.x * outside * fling + this.up.x * fling * 0.5 + spread(1),
      this.right.y * outside * fling * 0.5 + this.up.y * fling * 0.75 + spread(0.7),
      vz * 0.42 + this.right.z * outside * fling + this.up.z * fling * 0.4 + 3,
      0.45 + Math.random() * 0.6, 0.22 + Math.random() * (0.4 + 1.2 * power), 1.8, 0.35 + 0.4 * power,
      Math.random() < 0.55 ? 0.95 : 0.25, 9.8, 0.7,
    );
  }

  private railBurst(count: number): void {
    for (let i = 0; i < count * this.quality.particleScale; i += 1) this.railDrop(1.15);
  }

  /** One gob of mist fired down the tube, corkscrewing the way the lip turns. */
  private spitDrop(force: number): void {
    const { wave, ride } = this;
    const dir = ride.direction < 0 ? -1 : 1;
    const width = SWELL_CONFIGS[this.swell].faceWidth;
    const x = waveLineX(wave, dir, Math.random() * 7 - 1);
    const axis = waveCrestZ(x) - width * 0.38;
    const floor = waveHeight(wave, x, axis);
    const bore = Math.max(sampleLip(wave, x, 0.6).y - floor, 2) * 0.5;
    const a = Math.random() * Math.PI * 2;
    const r = bore * (0.35 + 0.5 * Math.random());
    const swirl = (3 + 5 * Math.random()) * force;
    this.puff(
      x, floor + bore + Math.sin(a) * r * 0.9, axis + Math.cos(a) * r,
      // It has to outrun the surfer, or it would never be seen leaving the tube.
      dir * (ride.speed + 16 + (10 + 16 * Math.random()) * force), Math.cos(a) * swirl, -Math.sin(a) * swirl,
      0.9 + Math.random() * 0.8, 0.8 + Math.random() * 1.4, 2.6, 0.14 + 0.36 * force, Math.random() < 0.35 ? 0.9 : 0.12, 0.8, 0.55,
    );
  }

  private wipeoutBurst(): void {
    const { rider } = this;
    for (let i = 0; i < 130 * this.quality.particleScale; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const out = 2 + Math.random() * 8;
      this.puff(
        rider.x + spread(1.5), rider.y + 0.3, rider.z + spread(1.5),
        Math.cos(a) * out, 4 + Math.random() * 11, Math.sin(a) * out,
        0.9 + Math.random() * 1.2, 0.8 + Math.random() * 2.8, 1.6, 0.7, Math.random() < 0.4 ? 1 : 0.15, 9.8, 0.5,
      );
    }
  }

  // ------------------------------------------------------------------------ camera

  /**
   * Where the lens wants to be, as a view bearing (0 = at the beach, ±π/2 = down the
   * line) plus offsets in that frame. Left and right are one shot with the sides swapped,
   * so committing to a wall swings the camera round instead of cutting.
   */
  private aimCamera(): void {
    const { ride, aim } = this;
    const swell = SWELL_CONFIGS[this.swell];
    const pace = clamp(ride.speed / swell.peelSpeed, 0, 1.6);
    const { faceU: u, barrelDepth } = ride.wave;
    const dir = ride.direction || this.facingGoal;
    // An upright phone sees a narrow slice of the wave instead of a wide one.
    const narrow = clamp(1.25 - this.camera.aspect, 0, 0.8);

    if (ride.phase === 'wipeout') {
      const surfacing = smoothstep(1.3, 3, ride.phaseTime);
      setShot(aim, dir * 1.35, mix(6.5, 11, surfacing), dir * mix(-2, 5, surfacing), mix(1.2, 5.2, surfacing));
      setLook(aim, 2, 0, mix(0.2, 1.4, surfacing), 66);
      return;
    }
    if (ride.phase === 'complete') {
      const orbit = Math.min(ride.phaseTime * 0.1, 0.5);
      // Kick out facing the beach: headland, cliffs and the wave rolling away.
      setShot(aim, dir * mix(1.2, 0.75, orbit * 2), 12, dir * 4, 3.4 + orbit * 3);
      setLook(aim, 10, 0, 3.4, 64);
      return;
    }
    const heli = this.cameraMode === 'heli';
    if (ride.phase === 'tow') {
      // Crane up behind the crest as the peak jacks, until both walls lie open below.
      const reveal = smoothstep(1.5, 5, ride.t);
      const pan = 0.2 * ride.lean - 0.24 * (1 - narrow);
      if (heli) {
        setShot(aim, pan, 30, 0, mix(20, 30, reveal) * (swell.faceHeight / 22) ** 0.5);
        // Tilted just far enough up to hold the headland and the lighthouse over the peak.
        setLook(aim, 48, 0, 0, 60);
        return;
      }
      setShot(aim, pan, mix(12.5, 10, reveal), 0, mix(4.8, 7.4, reveal));
      setLook(aim, 13, 0, mix(2.4, 1.2, reveal), 66);
      return;
    }
    // From looking over the ledge to looking down the line, as the board comes round.
    const turned = ride.direction === 0 ? 0 : mix(0.45, 0.9, smoothstep(0, 0.6, u));
    this.lineUp = ride.phase === 'riding' ? damp(this.lineUp, 1, 2.5, this.frameTime) : Math.max(turned, this.lineUp);
    const line = this.lineUp;
    if (heli) {
      const arc = 0.5 + 0.5 * Math.sin(this.clock * 0.16 - 0.9);
      const far = 20 + swell.faceHeight * 1.05;
      // Swing round ahead over the open shoulder, where no lip can come between, and look back at
      // the surfer with the whole peak behind; when the lip closes over, film straight into the tube.
      const orbit = mix(mix(0.35, mix(-2.1, -2.45, arc), line), -1.98, smoothstep(0.35, 0.8, barrelDepth));
      setShot(aim, dir * orbit, far * mix(1, 0.62, barrelDepth), 0, swell.faceHeight * mix(mix(0.85, 0.62, arc), 0.2, barrelDepth));
      setLook(aim, swell.faceHeight * 0.55 * (1 - barrelDepth), 0, swell.faceHeight * 0.1, 52);
      return;
    }
    // Chase: behind the surfer on the open side, always leaving room for the wall and the lip.
    const low = smoothstep(0.15, 0.85, u);
    const back = mix(9.8, 12, low) - 3.6 * barrelDepth;
    const open = mix(3.2, 6.2, low) * (1 - 0.86 * barrelDepth);
    setShot(aim, dir * mix(0.3, ALONG, line), back, -dir * open * line, mix(mix(mix(8.5, 4.6, smoothstep(0, 0.3, u)), 2.6, low), 1.8, barrelDepth));
    setLook(
      aim,
      9,
      dir * line * (mix(-0.4, 3, low) - 1.9 * barrelDepth - 3.4 * narrow * (1 - barrelDepth)),
      mix(-3.4 * (1 - line) - 0.4, 3.4, low) * (1 - 0.4 * barrelDepth) + 0.8 * barrelDepth,
      58 + 13 * smoothstep(0.7, 1.45, pace) + 9 * barrelDepth,
    );
  }

  /** First person: low over the nose, straight down the tube, whichever way it runs. */
  private rideOnBoard(): void {
    const { ride, camera } = this;
    this.forward.set(1, 0, 0).applyQuaternion(this.surfer.group.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(this.surfer.group.quaternion);
    camera.position.copy(this.rider).addScaledVector(this.forward, 0.1).addScaledVector(this.up, 1.75 - 0.35 * ride.crouch);
    camera.position.y = Math.max(camera.position.y, waveHeight(this.wave, camera.position.x, camera.position.z) + 0.75);
    this.lookAt.copy(this.rider).addScaledVector(this.forward, 7).addScaledVector(this.up, 1.1);
    if (ride.phase !== 'tow') this.lookAt.x += 6 * Math.sin(ride.heading);
    this.lookAt.y += 1.2 + 1.4 * ride.wave.barrelDepth;
  }

  private placeCamera(dt: number): void {
    const { rig, aim, ride, wave, camera } = this;
    this.frameTime = dt;
    this.aimCamera();
    const attached = this.cameraMode === 'barrel' && (ride.phase === 'drop' || ride.phase === 'riding' || ride.phase === 'tow');
    const cut = this.cutCamera;
    for (const key of SHOT_KEYS) rig[key] = cut ? aim[key] : damp(rig[key], aim[key], key === 'yaw' ? 3.2 : 3.8, dt);
    // Phones held upright see a tall slice of the wave instead of a wide one.
    const portrait = clamp(1.25 - camera.aspect, 0, 0.8);
    const fov = Math.min((attached ? 84 : aim.fov) + portrait * 24, 94);
    rig.fov = cut ? fov : damp(rig.fov, fov, 3, dt);
    this.cutCamera = false;

    if (attached) this.rideOnBoard();
    else {
      const reach = 1 + portrait * 0.35;
      const sin = Math.sin(rig.yaw);
      const cos = Math.cos(rig.yaw);
      camera.position.set(
        this.rider.x + (-sin * rig.back + cos * rig.side) * reach,
        this.rider.y + rig.up * reach,
        this.rider.z + (cos * rig.back + sin * rig.side) * reach,
      );
      this.lookAt.set(
        this.rider.x + sin * rig.ahead + cos * rig.lookSide,
        this.rider.y + rig.lookUp,
        this.rider.z - cos * rig.ahead + sin * rig.lookSide,
      );
      if (this.cameraMode === 'heli') {
        camera.position.y = Math.max(camera.position.y, waveHeight(wave, camera.position.x, camera.position.z) + 6);
      } else this.keepInTheOpen(Math.abs(sin));
    }

    if (this.under > 0.05 && ride.underwater) {
      const surface = waveHeight(wave, camera.position.x, camera.position.z);
      camera.position.y = mix(camera.position.y, surface - 1.6, this.under);
      this.lookAt.y = mix(this.lookAt.y, surface - 1.2, this.under);
    }

    // Rumble: grows as the lip closes in, spikes on impact.
    this.shake = damp(this.shake, 0, 2.2, dt);
    const close = ride.phase === 'riding' || ride.phase === 'drop' ? ride.lipProximity ** 3 * 0.14 : 0;
    const strength = (close + this.shake * 0.55) * (this.cameraMode === 'heli' ? 0.4 : attached ? 0.35 : 1) * (this.paused ? 0 : 1);
    const c = this.clock;
    camera.position.x += Math.sin(c * 31) * strength * 0.5;
    camera.position.y += (Math.sin(c * 37 + 1) + Math.sin(c * 53)) * strength * 0.4;
    this.lookAt.y += Math.sin(c * 29 + 2) * strength * 1.3;
    this.lookAt.z += Math.sin(c * 23) * strength * 1.3;

    camera.up.set(0, 1, 0);
    camera.lookAt(this.lookAt);
    camera.rotateZ(attached ? -ride.lean * 0.16 : -ride.lean * 0.045);
    if (Math.abs(camera.fov - rig.fov) > 0.01) {
      camera.fov = rig.fov;
      camera.updateProjectionMatrix();
      this.updateLens();
    }
  }

  /** Never inside the water, never behind the falling lip, never in the whitewater. */
  private keepInTheOpen(alongLine: number): void {
    const { camera, wave, ride } = this;
    const at = camera.position;
    if ((ride.phase === 'drop' || ride.phase === 'riding') && ride.direction !== 0) {
      const dir = ride.direction;
      const limit = waveLineX(wave, dir, Math.min(ride.wave.pocket - 5, 1.5));
      const behind = Math.max((limit - at.x) * dir, 0);
      at.x += dir * behind * smoothstep(0.35, 0.85, alongLine);
    }
    const floor = waveHeight(wave, at.x, at.z) + 1.15;
    at.y = Math.max(at.y, floor);
    const tip = sampleLip(wave, at.x, 1);
    const crest = waveCrestZ(at.x);
    const over = (crest - at.z) / Math.max(crest - tip.z, 0.1);
    if (crest - tip.z > 3 && over > 0 && over < 1.15) {
      const roof = sampleLip(wave, at.x, Math.min(over, 1)).y - 1.1;
      if (at.y > roof) at.y = Math.max(roof, floor - 0.6);
    }
  }

  // --------------------------------------------------------------------------- hud

  /** The whole A-frame on one bar: the avalanche grows in the middle, a pocket on each side. */
  private barView(): PocketBarView {
    const { ride, wave } = this;
    const middle = peakX(wave);
    const broken = Math.max(-wavePocket(wave, middle), 0);
    const foamHalf = 0.31 * (1 - Math.exp(-broken / 110));
    const perMetre = (0.5 - foamHalf) / BAR_REACH;
    const at = (dir: number, q: number): number => clamp(0.5 + dir * (foamHalf + q * perMetre), 0, 1);
    const off = Math.abs(ride.x - middle);
    // Before the peak throws there is no pocket to measure from, only distance to the middle.
    const surfer = broken > 0 ? (ride.wave.pocket > 0 ? at(ride.x < middle ? -1 : 1, ride.wave.pocket) : 0.5 + ((ride.x - middle) / Math.max(broken, off, 1)) * foamHalf) : at(ride.x < middle ? -1 : 1, off);
    const width = 0.85 * wave.hollow * perMetre;
    return { foamFrom: 0.5 - foamHalf, foamTo: 0.5 + foamHalf, leftBarrel: 0.5 - foamHalf - width, rightBarrel: 0.5 + foamHalf, barrelWidth: width, surfer };
  }

  private emitHud(): void {
    this.hudTimer = HUD_INTERVAL;
    const { ride } = this;
    const live = ride.phase === 'riding' || ride.phase === 'drop';
    this.events.onHud({
      phase: ride.phase,
      swell: this.swell,
      weather: this.weather,
      camera: this.cameraMode,
      waveHeightM: ride.wave.localFaceHeight,
      speedKmh: ride.speedKmh,
      score: Math.round(ride.score),
      multiplier: ride.multiplier,
      direction:
        ride.phase === 'tow'
          ? Math.abs(ride.towAim) < 0.3 ? 'peak' : ride.towAim < 0 ? 'left' : 'right'
          : ride.direction === 0 ? 'peak' : ride.direction < 0 ? 'left' : 'right',
      towSweetSpot: ride.towSweetSpot,
      bar: this.barView(),
      inBarrel: ride.inBarrel,
      barrelDepth: ride.inBarrel ? ride.wave.barrelDepth : 0,
      barrelRun: ride.barrelRun,
      danger: live && (ride.foamExposure > 0.05 || ride.wave.pocket < 1.5),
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
