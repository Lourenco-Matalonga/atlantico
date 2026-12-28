/** Runs Giants Nazaré: renderer, clock, cameras, spray, jet-ski choreography and sound. */
import * as THREE from 'three';
import { soundEngine } from '../../shared/audio';
import type { ResolvedQuality } from '../../shared/types';
import { Atmosphere, moodPanorama } from './atmosphere';
import { createBarrelLipMesh } from './barrelLip';
import { Coastline } from './coastline';
import { WetLens } from './lens';
import { disposeTree } from './meshKit';
import { createNoiseTexture } from './noiseTexture';
import { BUOY_SECONDS, buoyReport } from './buoy';
import type { BoardId } from './quiver';
import { gazeOf, railOf, touchWall, type Gaze } from './riderPose';
import { clearance, overLip, sideOfLip, splashAt } from './sight';
import { BoardTrail, RailFan, SprayPool, type Puff, type RailThrow } from './spray';
import { IDLE_INPUT, SURF_STEP, createSurfState, stepSurf, summarizeRide, wallAhead } from './surfPhysics';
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
  SurfWarning,
  SwellPreset,
  WaveParams,
  WeatherMood,
} from './types';
import { OceanMesh, applyWaveParams, createWaveUniforms, type WaveUniforms } from './waterShader';
import {
  SWELL_CONFIGS,
  clamp,
  damp,
  lipLanding,
  lipThrow,
  mix,
  peakX,
  sampleLip,
  sampleWaveAt,
  smoothstep,
  waveCrestZ,
  waveHeight,
  waveHollow,
  waveLineX,
  waveParams,
  wavePocket,
  waveWidth,
} from './waveMath';

export interface NazareEngineEvents {
  onHud(snapshot: NazareHudSnapshot): void;
  /** Manoeuvres, barrels, release: anything worth a flash on the HUD. */
  onMoment(event: SurfEvent): void;
  /** Exactly once per wave, when the ride is over. */
  onRideEnd(summary: RideSummary): void;
  /** Fired if the browser drops the WebGL context so the host can cleanly rebuild. */
  onContextLost?: () => void;
}

/** Everything needed to rebuild the engine (e.g. on a quality change) mid-ride. */
export interface NazareSession {
  swell: SwellPreset;
  weather: WeatherMood;
  camera: SurfCameraMode;
  /** The board for the next wave, which from the rope on is the one being ridden. */
  board: BoardId;
  ride: SurfState;
}

export interface NazareEngineOptions {
  container: HTMLElement;
  quality: ResolvedQuality;
  events: NazareEngineEvents;
  session?: NazareSession | null;
  /** Size of the first wave, for somebody without a session. */
  swell?: SwellPreset;
  board?: BoardId;
  /** First wave of the set. Left out, every visit to the beach finds its own. */
  waveSeed?: number;
}

export const CAMERA_ORDER: readonly SurfCameraMode[] = ['chase', 'barrel', 'heli'];

/** Realistic 1:1 adult human scale (~1.80m tall against 15-30m North Atlantic walls). */
const RIDER_SCALE = 1.0;
const TOW_LINE = 11.5;
const HUD_INTERVAL = 0.08;
/** Shortest time between two warning whistles, seconds. */
const WHISTLE_GAP = 2.5;
/** Shoulder to fingertips. */
const ARM_REACH = 0.68 * RIDER_SCALE;
const MAX_FRAME = 0.05;
/** Middle of a standing surfer, metres above the board. */
const BODY = 0.9 * RIDER_SCALE;
/** The fastest the lens may move round the surfer, m/s. */
const CRANE = 16;
/** The drone flies to where the surfer will be this many seconds from now. */
const LOOK_AHEAD = 0.3;
/** How long the lens takes to get through the falling curtain, seconds: it sets off that much before the surfer is at it. */
const PUNCH_THROUGH = 0.17;
/** The same for the drone, which has further to go. */
const CROSS_AHEAD = 0.22;
/** Seconds a kick of the lens takes to come on. Anything quicker is a jump cut. */
const PUNCH_IN = 0.12;
/** The fastest the lens zooms by itself, degrees a second, and with every kick on top of it. */
const ZOOM = 40;
const ZOOM_MOST = 60;
/** The widest the lens goes, degrees. */
const WIDEST = 98;
/** Seconds the world holds its breath when the lip closes over the surfer, how slow it gets, and how long before it may do that again. */
const HUSH = 1.1;
const HUSH_PACE = 0.58;
const HUSH_AGAIN = 6;
/** The part of the picture the surfer never leaves, as a share of its half-width and half-height. */
const SAFE_X = 0.5;
const SAFE_Y = 0.42;
const ALONG = Math.PI / 2;
/** Metres of open face shown on the pocket cue outside the whitewater. */
const BAR_REACH = 85;

/**
 * Fixed world x-coordinate of the Sítio headland & Forte de São Miguel Arcanjo.
 * Physically anchored in the world: looms dramatically closer as you charge a Left,
 * and recedes cleanly behind you on a Right (zero artificial sideways sliding!).
 */
function headlandX(_preset: SwellPreset): number {
  return -195;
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

/** `value` up to `soft`, then easing toward `limit` and never past it. */
function contain(value: number, soft: number, limit: number): number {
  return value <= soft ? value : soft + (limit - soft) * (1 - Math.exp((soft - value) / (limit - soft)));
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
  private readonly fan: RailFan;
  private readonly trail: BoardTrail;
  /** The thin line the trailing fingers draw on the wall. */
  private readonly fingerTrail: BoardTrail;
  /** The frothy road the ski leaves behind it. */
  private readonly wake: BoardTrail;
  private readonly lens: WetLens;
  private readonly resizeObserver: ResizeObserver;
  private readonly handleContextLost: (event: Event) => void;

  private swell: SwellPreset;
  private weather: WeatherMood;
  private cameraMode: SurfCameraMode;
  private board: BoardId;
  private ride: SurfState;
  private wave: WaveParams;

  private paused = false;
  private disposed = false;
  private lastFrame = 0;
  private clock = 0;
  private hudTimer = 0;
  /** Which side of the falling curtain the surfer is on, and how far across it the lens has got (1 = beach side). */
  private beyond = true;
  private outside = 1;
  private shake = 0;
  private tumble = 0;
  private cheer = 0;
  private towing = 1;
  private spitTimer = 0;
  /** Seconds of the current blast of barrel spit still to come. */
  private spitting = 0;
  /** The section was throwing on the last frame, so the next detonation is counted once. */
  private loaded = false;
  /** 0..1: water on the lens. */
  private mist = 0;
  private aloft = 0;
  /** 0..1: the drone has come down in front of the tube to look into it. */
  private dive = 0;
  /** The drone has lost sight of the surfer and is on its way to finding them, 0..1. */
  private hurry = 0;
  /** Metres from the crest to the surfer on the last frame, how fast that grows and how fast that changes. */
  private depthWas = 0;
  private slip = 0;
  private slipping = 0;
  /** The curtain has come between the drone and the surfer, and it is on its way to their side of it, 1..0. */
  private crossing = 0;
  /** How fast the surfer is going down the face, face widths a second, and where they were a frame ago. */
  private sinking = 0;
  private faceWas = 0;
  /** Their height over the lip, or over the crest where there is none, a frame ago, metres. */
  private loftWas = 0;
  /** The same over the sheet alone. */
  private gapWas: number | null = null;
  /** 0..1 how far the lens has ducked under a lip that is over the surfer. */
  private duck = 0;
  /** Seconds since the drone last had to be down there. */
  private sinceDive = 0;
  /** A phone held sideways: no height to spare. */
  private low = false;
  /** 0..1: up on the roof of the section. */
  private perch = 0;
  private shade = 0;
  /** 0..1.2: water still leaving the rail after a big turn. */
  private surge = 0;
  /** 0..1: the trailing hand is on the wall. */
  private drag = 0;
  /** Degrees of lens still to spring back after a burst of speed, and how much of that has been let in. */
  private punch = 0;
  private kick = 0;
  /** 0..1: the bottom is falling out from under them: fast, down something steep and very tall. */
  private plunge = 0;
  /** 0..1: how hard the turn is pressing down on whoever holds the camera. */
  private squash = 0;
  /** Seconds left of the breath held on going under the lip, and until the next one. */
  private hush = 0;
  private hushAgain = 0;
  /** 1..0: open air rushing in after being blown out of the tube. */
  private gust = 0;
  /** What is left of all shaking, tilting and lunging for somebody who has asked their device for less motion. */
  private readonly motion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.15 : 1;
  /** How far the lens is rolled into the turn, radians. */
  private bank = 0;
  /** How far the look runs ahead of the board, radians. */
  private lead = 0;
  /** Metres the chase camera is raised to see over the water in between. */
  private lift = 0;
  private slowFrames = 0;
  private fastFrames = 0;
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
  private warned: SurfWarning | null = null;
  private whistledAt = -Infinity;
  /** Held for exactly one step: the side tapped on the drop-in prompt. */
  private pick: RideDirection = 0;
  /** Which way round the stick is read. It follows the picture, but never under a key that is already down. */
  private hands: -1 | 1 = 1;

  private readonly rig = blankShot();
  private readonly aim = blankShot();
  private readonly rider = new THREE.Vector3();
  private readonly wall = new THREE.Vector3();
  private gaze: Gaze = { yaw: 0, pitch: 0 };
  private readonly throwing: RailThrow = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, power: 0 };
  private readonly skiAt = { x: 0, z: 0, vx: 0, vz: 0, heading: 0, relX: 0, relZ: 0, aim: 1 };
  private readonly ropeEnd = new THREE.Vector3();
  private readonly budget = { rail: 0, ski: 0, peak: 0, plumeL: 0, fringeL: 0, impactL: 0, rubbleL: 0, plumeR: 0, fringeR: 0, impactR: 0, rubbleR: 0, wake: 0, leash: 0, breath: 0, spit: 0, tip: 0 };
  private readonly drop: Puff = {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, size: 1, grow: 1, alpha: 1, wet: 0, gravity: 0, drag: 0,
  };

  private readonly forward = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly lookAt = new THREE.Vector3();
  private readonly body = new THREE.Vector3();
  private readonly flow = new THREE.Vector3();
  /** Where the lens sits, seen from the surfer. */
  private readonly seat = new THREE.Vector3();
  /** Where the surfer was on the last frame, and what the drone is looking at. */
  private readonly trailing = new THREE.Vector3();
  private readonly target = new THREE.Vector3();

  constructor(options: NazareEngineOptions) {
    const { container, quality, session } = options;
    this.container = container;
    this.quality = quality;
    this.events = options.events;
    this.swell = session?.swell ?? options.swell ?? 'nazare22';
    this.weather = session?.weather ?? 'golden';
    this.cameraMode = session?.camera ?? 'chase';
    this.board = session?.board ?? options.board ?? 'gun';
    this.hands = this.mirrored ? -1 : 1;
    this.ride = session?.ride ?? createSurfState(this.swell, options.waveSeed ?? 1 + Math.floor(Math.random() * 9999), this.board);
    this.wave = this.waveNow();

    this.renderer = new THREE.WebGLRenderer({ antialias: quality.antialias, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'game-canvas';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    this.handleContextLost = (event: Event): void => {
      event.preventDefault();
      if (this.disposed) return;
      this.renderer.setAnimationLoop(null);
      soundEngine.stopAllLoops();
      this.events.onContextLost?.();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    container.append(this.renderer.domElement);

    const anisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), quality.tier === 'low' ? 2 : 8);
    this.noise = createNoiseTexture(anisotropy, quality.tier === 'low' ? 256 : 512);
    this.atmosphere = new Atmosphere(this.scene, this.noise, this.weather, quality.shadows ? quality.shadowMapSize : 0, quality.tier !== 'low');
    const env = this.atmosphere.uniforms;
    this.waveUniforms = createWaveUniforms();
    this.ocean = new OceanMesh(quality, this.waveUniforms, env);
    this.spray = new SprayPool(Math.round(5200 * quality.particleScale), this.waveUniforms, env, quality.tier !== 'low');
    this.leftLipMesh = createBarrelLipMesh(-1, quality, this.waveUniforms, env, this.spray.focus);
    this.rightLipMesh = createBarrelLipMesh(1, quality, this.waveUniforms, env, this.spray.focus);
    this.coast = new Coastline(quality, env);
    this.surfer = new SurferMesh(RIDER_SCALE, anisotropy, env, this.ride.board);
    this.surfer.group.name = 'surfer';
    this.ski = new JetSki(RIDER_SCALE, env);
    this.panorama = moodPanorama(this.weather);
    this.surfer.setSky(this.panorama);
    this.ski.setSky(this.panorama);
    this.fan = new RailFan(env, this.spray.focus);
    this.trail = new BoardTrail(env);
    this.fingerTrail = new BoardTrail(env, 0.3);
    this.wake = new BoardTrail(env, 2, 60);
    this.lens = new WetLens(env, quality.tier === 'high' ? 72 : quality.tier === 'medium' ? 52 : 28, quality.tier !== 'low');
    this.scene.add(
      this.ocean.mesh,
      this.leftLipMesh,
      this.rightLipMesh,
      this.coast.group,
      this.surfer.group,
      this.surfer.leash.mesh,
      this.ski.group,
      this.ski.rope,
      this.trail.mesh,
      this.fingerTrail.mesh,
      this.wake.mesh,
      this.fan.mesh,
      this.spray.mesh,
    );
    this.towing = this.ride.phase === 'tow' ? 1 : 0;
    this.lineUp = this.ride.phase === 'riding' ? 1 : 0;
    this.facingGoal = this.ride.direction || wallAhead(this.ride);
    this.skiAt.aim = this.facingGoal;
    if (this.ride.phase !== 'tow') {
      const aim = this.ride.direction || 1;
      this.skiAt.x = this.ride.x - aim * 12;
      this.skiAt.z = this.ride.z + 24;
      this.skiAt.vx = -aim * 6;
      this.skiAt.vz = 15;
      this.skiAt.aim = aim;
      this.skiAt.heading = aim * 2.5;
      this.ropeEnd.set(this.skiAt.x, waveHeight(this.wave, this.skiAt.x, this.skiAt.z) + 0.3, this.skiAt.z - 6);
    }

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
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.resizeObserver.disconnect();
    this.ocean.dispose();
    disposeTree(this.leftLipMesh);
    disposeTree(this.rightLipMesh);
    this.coast.dispose();
    this.surfer.dispose();
    this.ski.dispose();
    this.spray.dispose();
    this.fan.dispose();
    this.trail.dispose();
    this.fingerTrail.dispose();
    this.wake.dispose();
    this.lens.dispose();
    this.atmosphere.dispose();
    this.noise.dispose();
    this.panorama.dispose();
    this.scene.clear();
    this.renderer.dispose();
    if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  // ---------------------------------------------------------------------- actions

  /** Straight back on the rope for another one. */
  nextWave(): void {
    this.ride = createSurfState(this.swell, this.ride.waveSeed + 1, this.board);
    this.wave = this.waveNow();
    this.controls.release = false;
    this.towing = 1;
    this.tumble = 0;
    this.cheer = 0;
    this.shake = 0;
    this.lineUp = 0;
    this.facingGoal = wallAhead(this.ride);
    this.pick = 0;
    this.cutCamera = true;
    this.skiAt.vx = 0;
    this.skiAt.vz = 0;
    this.skiAt.aim = this.facingGoal;
    this.trail.clear();
    this.fingerTrail.clear();
    this.wake.clear();
    this.fan.clear();
    this.spray.clear();
    this.spitting = 0;
    this.loaded = false;
    this.mist = 0;
    this.lens.clear();
    this.aloft = 0;
    this.perch = 0;
    this.shade = 0;
    this.surge = 0;
    this.drag = 0;
    this.punch = 0;
    this.kick = 0;
    this.plunge = 0;
    this.squash = 0;
    this.hush = 0;
    this.hushAgain = 0;
    this.gust = 0;
    this.sinceDive = 0;
    this.lead = 0;
    this.lift = 0;
    this.emitHud();
  }

  /** Let go of the rope, optionally straight onto one of the two walls: `direction` is a side of the picture. */
  dropIn(direction: RideDirection = 0): void {
    if (this.ride.phase !== 'tow') return;
    this.controls.release = true;
    // Read the stick now: the key may be up again before the next frame.
    const steer = this.controls.steer * this.hands;
    this.pick = direction !== 0 ? (this.mirrored ? (direction < 0 ? 1 : -1) : direction) : Math.abs(steer) > 0.2 ? (steer < 0 ? -1 : 1) : 0;
  }

  /**
   * The drone films the surfer coming toward it, so in its picture the right-hand wall runs off to the left.
   * Keys, prompts and the pocket bar all speak of the picture, never of the map.
   */
  get mirrored(): boolean {
    return this.cameraMode === 'heli';
  }

  get phase(): SurfState['phase'] {
    return this.ride.phase;
  }

  /** Seconds of game time since that phase began. */
  get phaseTime(): number {
    return this.ride.phaseTime;
  }

  get settings(): Omit<NazareSession, 'ride'> {
    return { swell: this.swell, weather: this.weather, camera: this.cameraMode, board: this.board };
  }

  /** A different swell is a different wave, so it always starts from the rope. */
  setSwell(swell: SwellPreset): void {
    if (swell === this.swell) return;
    this.swell = swell;
    this.nextWave();
  }

  /** On the rope they change boards there and then. Nobody swaps one half-way down a wave: that is for the next. */
  setBoard(board: BoardId): void {
    this.board = board;
    if (this.ride.phase === 'tow') this.ride = { ...this.ride, board };
    this.emitHud();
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
    // However long the break was, the ride picks up where it stopped.
    this.lastFrame = 0;
  }

  exportSession(): NazareSession {
    return { ...this.settings, ride: this.ride };
  }

  /** The water exactly as the physics last saw it. */
  private waveNow(): WaveParams {
    return waveParams(this.ride.t, SWELL_CONFIGS[this.swell], this.ride.waveSeed);
  }

  // ------------------------------------------------------------------------- frame

  private frame(elapsed: number): void {
    const dt = this.paused ? 0 : elapsed;
    this.clock += dt;
    if (dt > 0) this.simulate(dt);

    const { ride, wave } = this;
    // Popping out over a section that is already throwing puts the surfer above it just the same.
    this.body.set(this.rider.x, this.rider.y + BODY, this.rider.z);
    // Judged by where they will be in a moment: the lens needs that long to get up there, or back down.
    const loft = overLip(wave, this.body) ?? this.body.y - sampleLip(wave, ride.x, 0).y;
    const climbing = this.cutCamera || dt <= 0 || ride.lipPlay === 'none' ? 0 : clamp((loft - this.loftWas) / dt, -14, 14);
    this.loftWas = loft;
    const aboveLip = loft + 0.16 * climbing > 0;
    this.perch = damp(this.perch, ride.lipPlay === 'floater' ? 1 : ride.lipPlay === 'air' && aboveLip ? smoothstep(0.1, 0.28, Math.max(lipThrow(wave, ride.x), lipThrow(wave, this.camera.position.x))) : 0, aboveLip ? 6 : 10, dt);
    // Skimming a section means riding on top of the lip, and the lip is as thick as a car.
    this.rider.set(ride.x, ride.y + ride.air + 0.045 * wave.amp * lipThrow(wave, ride.x) * this.perch, ride.z);
    applyWaveParams(this.waveUniforms, wave);

    this.placeSurfer(dt);
    this.placeSki(dt);
    this.emitSpray(dt);
    this.spray.setFocus(this.rider.x, this.rider.y + 0.9, this.rider.z, ride.phase === 'wipeout' ? 0.35 : 1);
    if (dt > 0) this.spray.update(dt);
    const drawing = ride.phase === 'drop' || ride.phase === 'riding' || ride.phase === 'tow';
    const drift = SWELL_CONFIGS[this.swell].waveSpeed;
    if (dt > 0) {
      this.trail.update(wave, ride.x, ride.z, drawing && ride.air < 0.1 ? 0.35 + 0.65 * ride.carveIntensity : 0, drift, dt);
      this.fingerTrail.update(wave, this.surfer.fingertips.x, this.surfer.fingertips.z, this.drag > 0.35 ? this.drag : 0, drift, dt);
    }
    if (dt > 0) this.wake.update(wave, this.ski.group.position.x, this.ski.group.position.z, this.ski.group.visible ? 0.9 : 0, drift, dt);

    this.feel(dt);
    this.placeCamera(elapsed);
    this.meshLead = damp(this.meshLead, ride.phase === 'tow' ? 0 : 12 * ride.direction, 2, dt);
    this.ocean.follow(ride.x + this.meshLead, this.rider, ride.phase === 'wipeout' ? 0 : 1);
    if (dt > 0) {
      this.coast.update(headlandX(this.swell), this.clock, this.weather === 'glassy' ? 0.1 : this.weather === 'storm' ? 1 : 0.5);
    }
    // The murk belongs to the lens: the moment it goes below the surface there is no more sky to see.
    const { position: lens } = this.camera;
    const murk = smoothstep(-0.15, 0.2, waveHeight(wave, lens.x, lens.z) - lens.y);
    this.coast.group.visible = murk < 0.5;
    this.atmosphere.update(this.weather, this.rider, murk, this.clock, elapsed);
    this.renderer.toneMappingExposure = this.atmosphere.exposure;

    this.renderer.render(this.scene, this.camera);
    this.lens.update(dt, this.camera.aspect, this.bank, clamp(ride.speed / 22, 0, 1));
    this.lens.render(this.renderer);

    const rescueActive =
      !this.paused &&
      this.ski.group.visible &&
      ((ride.phase === 'wipeout' && ride.phaseTime > 1.3) || (ride.phase === 'complete' && ride.phaseTime > 1));
    const skiDist = rescueActive ? Math.hypot(this.skiAt.x - ride.x, this.skiAt.z - ride.z) : 100;
    soundEngine.updateNazareAudio({
      speedKmh: this.paused ? 0 : ride.speedKmh,
      carveIntensity: this.paused ? 0 : ride.carveIntensity,
      lipProximity: this.paused ? 0.1 : ride.lipProximity,
      barrelDepth: ride.inBarrel ? ride.wave.barrelDepth : 0,
      towActive: ride.phase === 'tow' && !this.paused,
      rescueActive,
      skiProximity: rescueActive ? clamp(1 - skiDist / 75, 0.15, 1) : 0,
      underwater: ride.underwater,
      plunge: this.paused ? 0 : this.plunge,
      gust: this.paused ? 0 : this.gust,
    });

    this.hudTimer -= elapsed;
    if (this.hudTimer <= 0) this.emitHud();
  }

  private simulate(dt: number): void {
    // Time stretches a little inside the tube, and for the instant it all goes wrong.
    const { ride: before } = this;
    let pace = 1;
    if (before.inBarrel) pace = mix(1, 0.8, before.wave.barrelDepth);
    // Straight in, and slowly out of it again.
    if (before.phase === 'riding') pace *= mix(1, HUSH_PACE, smoothstep(0, 0.85, this.hush) * smoothstep(HUSH, HUSH - 0.12, this.hush));
    if (before.phase === 'wipeout') pace = mix(0.45, 1, smoothstep(0, 0.6, before.phaseTime));
    const span = dt * pace;
    const steps = Math.max(Math.ceil(span / SURF_STEP), 1);
    // A key held through a change of camera keeps its meaning until it is let go of.
    if (Math.abs(this.controls.steer) < 0.1) this.hands = this.mirrored ? -1 : 1;
    const input = { ...this.controls, steer: this.controls.steer * this.hands };
    const picked = { ...input, steer: this.pick };
    for (let i = 0; i < steps; i += 1) {
      this.ride = stepSurf(this.ride, this.pick !== 0 && this.ride.phase === 'tow' ? picked : input, span / steps);
      if (this.ride.events.length > 0) this.react(this.ride.events);
      this.warn();
    }
    this.controls.release = false;
    this.pick = 0;
    this.wave = this.waveNow();
  }

  /** A whistle from the ski when it is about to go wrong. Running up to the lip is only surfing, until the board has hung there once. */
  private warn(): void {
    const { warning, lipStrikes } = this.ride;
    const fresh = warning !== null && warning !== this.warned;
    this.warned = warning;
    if (!fresh || warning === 'low' || warning === 'far' || (warning === 'crest' && lipStrikes === 0) || this.clock - this.whistledAt < WHISTLE_GAP) return;
    this.whistledAt = this.clock;
    this.hudTimer = 0;
    soundEngine.playSurfWarning();
  }

  private react(events: readonly SurfEvent[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'release':
          soundEngine.playRopeRelease();
          this.punch = 4;
          this.skiAt.vz = 3;
          this.ropeEnd.copy(this.surfer.hands);
          break;
        case 'barrelExit':
          soundEngine.playBarrelBonus();
          // Out with everything the tube had been holding in.
          this.spitting = 1.1;
          this.punch = 9;
          this.shake = Math.max(this.shake, 0.6);
          this.gust = 1;
          this.hush = 0;
          for (let i = 0; i < 90 * this.quality.particleScale; i += 1) this.spitDrop(0.8 + 0.7 * Math.random());
          this.soak(0.85);
          break;
        case 'snap':
          soundEngine.playRailCarve(0.95);
          this.railBurst(1.15);
          this.punch = Math.max(this.punch, 3);
          this.shake = Math.max(this.shake, 0.35);
          break;
        case 'carve':
          soundEngine.playRailCarve(0.85);
          this.railBurst(1);
          break;
        case 'bottomTurn':
          soundEngine.playRailCarve(0.75);
          this.railBurst(0.85);
          this.punch = Math.max(this.punch, 4.5);
          break;
        case 'cutback':
          soundEngine.playRailCarve(0.85);
          this.railBurst(0.95);
          break;
        case 'roundhouse':
          soundEngine.playRailCarve(1);
          this.railBurst(1.25);
          this.foamBurst(40);
          this.punch = Math.max(this.punch, 5);
          this.shake = Math.max(this.shake, 0.4);
          break;
        case 'floater':
        case 'air':
          soundEngine.playBoardSlap(event.type === 'air' ? 0.95 : 0.78);
          this.foamBurst(event.type === 'floater' ? 46 : 28);
          this.punch = Math.max(this.punch, 4);
          this.shake = Math.max(this.shake, 0.45);
          break;
        case 'wipeout':
          soundEngine.playWipeoutSplash();
          this.wipeoutBurst();
          this.shake = 1;
          this.soak(1);
          break;
        case 'barrelEnter':
          // One long breath as the light goes green. Ducking in and out does not earn another.
          if (this.hushAgain <= 0) {
            this.hush = HUSH;
            this.hushAgain = HUSH_AGAIN;
          }
          break;
        case 'miss':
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
  private orient(target: THREE.Group, x: number, z: number, heading: number, dig: number, rate: number, dt: number, flight = 0, dip = 0): void {
    const s = sampleWaveAt(this.wave, x, z);
    const water = 0.2 * SWELL_CONFIGS[this.swell].waveSpeed;
    const speed = Math.max(this.ride.speed, 6);
    const fx = Math.sin(heading) * speed;
    const fz = -Math.cos(heading) * speed - (this.ride.phase === 'wipeout' ? 0 : water);
    // Clear of the water the nose follows the arc of the flight instead of the slope below.
    this.forward.set(fx, mix(s.gradX * fx + s.gradZ * fz, 0.55 * this.ride.airSpeed, flight) - dip * Math.hypot(fx, fz), fz).normalize();
    this.up.set(s.nx, s.ny, s.nz).lerp(THREE.Object3D.DEFAULT_UP, mix(dig, 1, flight));
    this.up.addScaledVector(this.forward, -this.up.dot(this.forward)).normalize();
    this.right.crossVectors(this.forward, this.up);
    this.turn.setFromRotationMatrix(this.basis.makeBasis(this.forward, this.up, this.right));
    target.quaternion.slerp(this.turn, rate >= 1000 ? 1 : 1 - Math.exp(-rate * dt));
  }

  private placeSurfer(dt: number): void {
    const { ride } = this;
    this.towing = damp(this.towing, ride.phase === 'tow' ? 1 : 0, 5, dt);
    this.tumble = damp(this.tumble, ride.phase === 'wipeout' ? 1 : 0, 9, dt);
    this.cheer = damp(this.cheer, ride.phase === 'complete' ? 1 : 0, 3, dt);
    // On the rope the surfer opens toward the wall they are aiming for.
    const wall = ride.phase === 'tow' ? wallAhead(ride) : ride.direction || this.facingGoal;
    this.facingGoal = wall;
    this.facing = this.cutCamera ? wall : damp(this.facing, wall, 6, dt);
    this.aloft = damp(this.aloft, ride.lipPlay === 'air' || ride.air > 0.25 ? 1 : 0, 9, dt);
    const drowned = ride.phase === 'wipeout';
    const afloat = drowned ? smoothstep(0.8, 2, ride.phaseTime) : 0;
    this.surfer.group.position.copy(this.rider);
    // Held down first, then floating high in the vest.
    if (drowned) this.surfer.group.position.y -= mix(1.7, 0, afloat) * smoothstep(0, 0.35, ride.phaseTime);
    this.surfer.setBoard(ride.board);
    this.orient(this.surfer.group, ride.x, ride.z, ride.heading, drowned ? mix(0.4, 0.85, afloat) : 0.3, this.cutCamera ? 1000 : 13, dt, this.aloft, drowned ? 0 : 0.5 * smoothstep(0, 0.6, ride.pearlExposure));
    this.shade = damp(this.shade, ride.inBarrel ? 0.75 * ride.wave.barrelDepth : 0, 4, dt);
    this.reachForWall(dt);
    this.gaze = gazeOf(ride);
    const downhill = ride.lean * ride.direction < 0 ? smoothstep(0.5, 1.6, Math.hypot(ride.wave.gradX, ride.wave.gradZ)) : 0;
    this.surfer.update({
      lean: ride.lean,
      facing: this.facing,
      crouch: ride.crouch,
      towing: this.towing,
      cheering: this.cheer,
      gaze: this.gaze,
      rail: railOf(ride.phase === 'tow' ? 0 : ride.carveG, ride.lean, ride.turnLoad, downhill),
      g: ride.carveG,
      drive: ride.pumpDrive,
      stroke: ride.pumpPhase,
      drag: this.drag,
      wall: this.wall,
      aloft: this.aloft,
      shade: this.shade,
      tumble: this.tumble,
      afloat,
      clock: this.clock,
      dt,
    });
    this.trailLeash(dt);
  }

  /** The leash streams out the way the water runs past, and throws a few drops where its loop cuts the surface. */
  private trailLeash(dt: number): void {
    const { ride, wave, surfer, flow } = this;
    const { gradX, gradZ } = ride.wave;
    const vx = Math.sin(ride.heading) * ride.speed;
    const vz = -Math.cos(ride.heading) * ride.speed - (ride.phase === 'wipeout' ? 0 : 0.2 * SWELL_CONFIGS[this.swell].waveSpeed);
    flow.set(-vx, -mix(gradX * vx + gradZ * vz, ride.airSpeed, this.aloft), -vz);
    if (this.cutCamera) surfer.leash.reset();
    surfer.trailLeash(flow, (x, z) => waveHeight(wave, x, z), this.camera.position, this.clock, dt);
    const { bight, wet } = surfer.leash;
    if (ride.phase === 'wipeout' || ride.phase === 'complete') return;
    for (let n = this.quota('leash', 60 * wet * smoothstep(8, 20, ride.speed), dt); n > 0; n -= 1) {
      this.puff(
        bight.x + spread(0.12), bight.y, bight.z + spread(0.12),
        spread(1) - 0.25 * flow.x, 1.4 + Math.random() * 1.6 - 0.2 * flow.y, spread(1) - 0.25 * flow.z,
        0.22 + Math.random() * 0.2, 0.12 + Math.random() * 0.14, 1.4, 0.5, 1, 9.8, 0.8,
      );
    }
  }

  /** Trailing hand: into the wall deep in the tube, and to steady a hard turn at the base. */
  private reachForWall(dt: number): void {
    const { ride, wave, surfer } = this;
    const dir = ride.direction;
    let wanted = 0;
    if (ride.phase === 'riding' && dir !== 0 && ride.air === 0) {
      const s = ride.wave;
      const grabbing = ride.inBarrel && this.controls.pump;
      const tube = ride.inBarrel && !grabbing ? smoothstep(0.2, 0.6, s.barrelDepth) : 0;
      const turn = smoothstep(0.9, 2.2, ride.carveG * dir) * smoothstep(0.3, 0.6, s.faceU);
      wanted = Math.max(tube, 0.95 * turn);
      if (wanted > 0.01) {
        const steep = Math.max(Math.hypot(s.gradX, s.gradZ), 1e-4);
        // Up the slope and a little behind, where the hand would trail.
        const dx = (0.85 * s.gradX) / steep - 0.55 * Math.sin(ride.heading);
        const dz = (0.85 * s.gradZ) / steep + 0.55 * Math.cos(ride.heading);
        const touch = touchWall((x, z) => waveHeight(wave, x, z), surfer.backShoulder, dx, dz, ARM_REACH);
        wanted *= touch.hold;
        this.wall.set(touch.x, touch.y, touch.z);
      }
    }
    this.drag = damp(this.drag, wanted, 8, dt);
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
      const aim = damp(skiAt.aim, wallAhead(ride), 3, dt);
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
      ski.drawRope(this.ropeEnd, 0.35 + 0.18 * Math.sin(this.clock * 2.3), 0, this.clock, this.camera.position);
    } else {
      this.ropeEnd.x += (skiAt.vx * 0.8) * dt;
      this.ropeEnd.z += (skiAt.z - this.ropeEnd.z) * 1.6 * dt;
      this.ropeEnd.y = damp(this.ropeEnd.y, waveHeight(wave, this.ropeEnd.x, this.ropeEnd.z) + 0.3, 5, dt);
      ski.drawRope(this.ropeEnd, 0.6, whip, this.clock, this.camera.position);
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
    this.railSpray(dt);
    // A hand in the wall peels a fine sheet of droplets off the fingertips.
    if (this.drag > 0.3) {
      const { fingertips } = this.surfer;
      for (let n = this.quota('tip', 260 * this.drag, dt); n > 0; n -= 1) {
        const flick = 0.5 + Math.random();
        this.puff(
          fingertips.x + spread(0.08), fingertips.y + spread(0.08), fingertips.z + spread(0.08),
          0.45 * ride.speed * Math.sin(ride.heading) + 2.6 * flick * ride.wave.nx + spread(0.9), 1.2 + 2 * flick * ride.wave.ny + spread(0.7), 2.4 - 2.6 * flick + spread(0.9),
          0.28 + Math.random() * 0.34, 0.1 + Math.random() * 0.22, 1.3, 0.85, Math.random() < 0.8 ? 1 : 0.2, 9.8, 0.9,
        );
      }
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

    this.spit(dt);
  }

  /** The tube holds its breath, then the section behind detonates and blows everything out past the lens. */
  private spit(dt: number): void {
    const { ride, wave } = this;
    const near = ride.direction !== 0 && ride.phase === 'riding' && ride.wave.pocket < 2.2 * wave.hollow;
    const throwing = wave.section > 0.55;
    if (throwing && !this.loaded && near) this.spitting = Math.max(this.spitting, 0.95);
    this.loaded = throwing;
    if (ride.inBarrel) {
      this.spitTimer -= dt;
      if (this.spitTimer <= 0) {
        this.spitTimer = 1.9 + Math.random() * 1.4;
        this.spitting = Math.max(this.spitting, 0.5);
      }
      // Between coughs a fine mist keeps breathing past the surfer toward the light.
      for (let n = this.quota('breath', 34 * ride.wave.barrelDepth, dt); n > 0; n -= 1) this.spitDrop(0.45);
    } else this.spitTimer = 0.8;
    const blowing = this.spitting > 0;
    if (blowing) {
      this.spitting -= dt;
      for (let n = this.quota('spit', 420, dt); n > 0; n -= 1) this.spitDrop(1);
    }
    // The lens only gets wet when it is in the line of fire.
    const close = near && this.cameraMode !== 'heli' ? smoothstep(0, 0.4, Math.max(ride.wave.barrelDepth, this.mist)) : 0;
    this.mist = damp(this.mist, blowing ? 0.85 * close : 0, blowing ? 5 : 1.1, dt);
    if (close > 0) this.lens.speckle((blowing ? 34 : 2.5) * close, dt);
  }

  /** Water over the lens itself. The drone flies well clear of all of it. */
  private soak(force: number): void {
    if (this.cameraMode === 'heli') return;
    this.mist = force;
    this.lens.splash(force);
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
    const wind = wave.wind * (this.weather === 'storm' ? 1.35 : this.weather === 'glassy' ? 0.7 : 1);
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
    const maxHollow = wave.hollow * (1 + 0.3 * wave.bowl);
    for (let n = this.quota(keys.fringe, 330 * near, dt); n > 0; n -= 1) {
      const q = mix(0.1, 1.25, Math.random()) * maxHollow;
      const x = waveLineX(wave, dir, q);
      if (q > 1.25 * waveHollow(wave, x)) continue;
      const tip = sampleLip(wave, x, 0.8 + 0.2 * Math.random());
      const wet = Math.random() < 0.9;
      this.puff(
        x + spread(0.8), tip.y + spread(0.9), tip.z + spread(0.8),
        spread(1.4) + dir, spread(1.6) - 1, -(1 + Math.random() * 5),
        0.5 + Math.random() * 0.7, 0.5 + Math.random() * 1.2, 1.6, wet ? 0.6 : 0.16, wet ? 0.95 : 0.1, 9.8, 0.4,
      );
    }

    // The lip detonating violently on the lower face, wrapping the impact seam in boiling whitewater.
    for (let n = this.quota(keys.impact, 430 * near, dt); n > 0; n -= 1) {
      const q = mix(-34, 0.66 * maxHollow, Math.sqrt(Math.random()));
      if (q < unbroken) continue;
      const x = waveLineX(wave, dir, q);
      if (q > 0.66 * waveHollow(wave, x)) continue;
      const tip = sampleLip(wave, x, 1);
      const burst = 0.65 + Math.random() * 0.85;
      // Young where the lip has only just come down, big where it has been landing for a while.
      const grown = smoothstep(0.45 * maxHollow, -14, q);
      const size = (1 + Math.random() * mix(1.2, 3.4, grown)) * big;
      // It lands outside the curtain and is thrown further out: nothing of it may poke through into the tube.
      this.puff(
        x, tip.y + 0.35, tip.z - 0.6 * size - Math.random() * 3.2,
        spread(2.6) - 2 * dir, (3.4 + mix(3.5, 8, grown) * Math.random()) * burst * big, -(3 + 6 * Math.random()),
        0.7 + Math.random() * 0.9, size, 1.5, 0.6, Math.random() < 0.4 ? 0.9 : 0.12, 9, 0.68,
      );
      // One burst in twelve leaves a veil hanging over the impact zone after the water has fallen back.
      if (n % 12 === 0) {
        this.puff(
          x, tip.y + (2 + Math.random() * 5) * big, tip.z - 5 * big - Math.random() * 6,
          spread(1.5), 0.8 + Math.random() * 1.4, (2 + Math.random() * 3) * wind,
          2.6 + Math.random() * 2, (5 + Math.random() * 6) * big, 1.2, 0.2, 0, 0.2, 0.5,
        );
      }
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

  /** Rooster tail: a sheet off the buried rail with a crown of drops flying ahead of it. */
  private railSpray(dt: number): void {
    const { ride, throwing } = this;
    const afoot = (ride.phase === 'drop' || ride.phase === 'riding') && ride.air < 0.1;
    const pace = clamp(ride.speed / SWELL_CONFIGS[this.swell].peelSpeed, 0, 1.35);
    const load = Math.max(clamp((Math.abs(ride.carveG) - 0.5) / 1.9, 0, 1), ride.lipTurn > 0 ? 1 : 0, this.surge);
    this.surge = Math.max(this.surge - 2.6 * dt, 0);
    const power = afoot ? load * pace : 0;
    this.throwRail(power, throwing);
    this.fan.update(this.wave, throwing, dt);
    if (!afoot && ride.phase !== 'tow') return;
    const cruise = 26 * pace;
    for (let n = this.quota('rail', cruise + 460 * power * power + 110 * power, dt); n > 0; n -= 1) this.railDrop(power);
  }

  /** Where the inside rail is cutting right now and which way it throws the water. */
  private throwRail(power: number, out: RailThrow): void {
    const { ride, rider } = this;
    // Water peels off the rail opposite the turn, fanning away from the curve.
    const outside = ride.lean + 0.2 * ride.carveG > 0 ? -1 : 1;
    this.right.set(0, 0, 1).applyQuaternion(this.surfer.group.quaternion);
    this.forward.set(1, 0, 0).applyQuaternion(this.surfer.group.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(this.surfer.group.quaternion);
    const fling = 2.4 + 7.5 * power;
    const jump = 2.8 + 8.6 * power;
    const carried = 0.3 * ride.speed;
    out.x = rider.x - this.forward.x * 1.15 + this.right.x * outside * 0.12;
    out.y = rider.y - this.forward.y * 1.15 + this.right.y * outside * 0.12 + 0.04;
    out.z = rider.z - this.forward.z * 1.15 + this.right.z * outside * 0.12;
    out.vx = Math.sin(ride.heading) * carried + this.right.x * outside * fling + this.up.x * jump;
    out.vy = this.right.y * outside * fling * 0.6 + this.up.y * jump + 2.4 * power;
    // The whole wall is running up the wave, and whatever leaves it keeps that.
    out.vz = -Math.cos(ride.heading) * carried + this.right.z * outside * fling + this.up.z * jump + 3;
    out.power = clamp(power * 1.15, 0, 1);
  }

  private railDrop(power: number): void {
    const { throwing: t } = this;
    // Most of the drops ride the rim of the sheet; the rest fill it in.
    const share = 0.35 + 0.85 * Math.random() ** 0.6;
    const along = -Math.random() * 1.1;
    const wet = Math.random() < 0.86 ? 1 : 0.15;
    this.puff(
      t.x + this.forward.x * along, t.y + this.forward.y * along, t.z + this.forward.z * along,
      t.vx * share + spread(0.7 + 1.1 * power), t.vy * share + spread(0.7 + 1.1 * power), t.vz * share + spread(0.7 + 1.1 * power),
      0.4 + Math.random() * (0.35 + 0.5 * power), (wet > 0.5 ? 0.14 : 0.3) + Math.random() * (0.2 + 0.75 * power), 1.5, 0.45 + 0.45 * power,
      wet, 9.8, 0.8,
    );
  }

  /** A manoeuvre landing: the rail lets go of everything it was holding over the next few strides. */
  private railBurst(force: number): void {
    this.surge = Math.max(this.surge, force);
    this.throwRail(force, this.throwing);
    for (let i = 0; i < 26 * force * this.quality.particleScale; i += 1) this.railDrop(force);
  }

  /** Landing or bouncing on whitewater: it goes up all round the board. */
  private foamBurst(count: number): void {
    const { rider, ride } = this;
    for (let i = 0; i < count * this.quality.particleScale; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const out = 1.5 + Math.random() * 4;
      this.puff(
        rider.x + Math.cos(a) * 0.7, rider.y + 0.1, rider.z + Math.sin(a) * 0.7,
        0.4 * ride.speed * Math.sin(ride.heading) + Math.cos(a) * out, 2 + Math.random() * 5, Math.sin(a) * out + 1.5,
        0.5 + Math.random() * 0.7, 0.4 + Math.random() * 1.3, 1.7, 0.6, Math.random() < 0.55 ? 1 : 0.15, 9.8, 0.7,
      );
    }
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
      0.9 + Math.random() * 0.8, 0.8 + Math.random() * 1.6, 2.8, 0.07 + 0.09 * force, Math.random() < 0.5 ? 0.9 : 0.08, 0.8, 0.55,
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

  /** What the ride does to whoever is on it: the drop in the stomach, the weight of a turn, the breath held in the tube. */
  private feel(dt: number): void {
    const { ride } = this;
    const live = ride.phase === 'drop' || ride.phase === 'riding';
    const { gradX, gradZ, localFaceHeight } = ride.wave;
    // Metres a second straight down: the slope under the board along the way it is going.
    const falling = ride.air > 0.1 ? -ride.airSpeed : ride.speed * (gradZ * Math.cos(ride.heading) - gradX * Math.sin(ride.heading));
    const tall = smoothstep(10, 23, localFaceHeight);
    const fast = smoothstep(50, 78, ride.speedKmh);
    const plunge = live ? tall * clamp(smoothstep(4, 15, falling) * (0.45 + 0.55 * fast) + 0.3 * fast, 0, 1) * (1 - 0.6 * ride.wave.barrelDepth) : 0;
    this.plunge = damp(this.plunge, plunge, plunge > this.plunge ? 4.5 : 1.7, dt);
    const press = live && ride.air < 0.1 ? smoothstep(1.1, 2.7, Math.abs(ride.carveG)) : 0;
    this.squash = damp(this.squash, press, press > this.squash ? 9 : 3.5, dt);
    this.hush = Math.max(this.hush - dt, 0);
    this.hushAgain -= dt;
    this.gust = Math.max(this.gust - dt / 2.6, 0);
  }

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
    // The scorecard takes the lower part of the picture, or the left half on a phone held sideways.
    const aside = this.low ? 1 : 0;

    if (ride.phase === 'wipeout') {
      const surfacing = smoothstep(0.8, 2.2, ride.phaseTime);
      // Up and back over the explosion, then down again to meet the head coming up and the ski coming in.
      setShot(aim, dir * mix(1.25, 0.95, surfacing), mix(12, 9.5, surfacing), dir * mix(0, 3.4, surfacing), mix(7.5, 4.6, surfacing));
      // The scorecard comes up on the right of a wide picture and on the left of a low one.
      setLook(aim, 2.5, mix(1.8 * (1 - narrow / 0.8), -4.2, aside) * surfacing, mix(0.6, -4.8 - 3.6 * narrow + 3.2 * aside, surfacing), 60);
      return;
    }
    if (ride.phase === 'complete') {
      const orbit = Math.min(ride.phaseTime * 0.1, 0.5);
      const settled = smoothstep(0.2, 1, ride.phaseTime);
      setShot(aim, dir * mix(1.15, 0.72, orbit * 2), 9.5, dir * 3.4, 2.8 + orbit * 2.6);
      setLook(aim, 8.5, -9 * aside * settled, mix(2.4, -5.4 - 8 * narrow + 4.2 * aside, settled), 62);
      return;
    }
    const close = this.cameraMode === 'barrel';
    if (ride.phase === 'tow') {
      const reveal = smoothstep(1.2, 5, ride.t);
      const pan = 0.2 * ride.lean - 0.22 * (1 - narrow);
      if (close) {
        setShot(aim, 0.6 * pan, mix(4.6, 4.1, reveal), 0, mix(1.9, 2.4, reveal));
        setLook(aim, 9, 0, mix(1.3, 0.5, reveal) - 1.4 * narrow, 78);
        return;
      }
      setShot(aim, pan, mix(9.6, 8.2, reveal), 0, mix(3.6, 5.4, reveal));
      setLook(aim, 12, 0, mix(1.6, 0.8, reveal) - 3.2 * narrow, 64);
      return;
    }
    const turned = ride.direction === 0 ? 0 : mix(0.45, 0.9, smoothstep(0, 0.6, u));
    this.lineUp = ride.phase === 'riding' ? damp(this.lineUp, 1, 2.5, this.frameTime) : Math.max(turned, this.lineUp);
    const line = this.lineUp;
    const low = smoothstep(0.15, 0.85, u);
    const roof = this.perch;
    // For an air it swings out over open water instead, to see them come off the lip and not hang in it.
    const clear = this.aloft * (1 - roof);
    const { plunge, squash } = this;
    const hush = smoothstep(0, 0.6, this.hush);
    const lunge = mix(0.35, 1, this.motion);
    if (close) {
      // The follow camera: a second surfer an arm and a pole behind, on the wall with them, with a very wide lens.
      setShot(
        aim,
        dir * mix(0.3, ALONG, line),
        mix(3.3, 2.9, barrelDepth) + 1.2 * roof - 0.25 * hush + 0.2 * squash,
        dir * (1.4 * roof - 2 * clear - mix(0.75, 1.15, low) * (1 - 0.35 * barrelDepth) * (1 - 0.6 * narrow) * (1 - roof)) * line,
        mix(mix(2.3, 1.75, line), 1.3, barrelDepth) - 0.4 * roof - 0.16 * squash,
      );
      setLook(
        aim,
        8,
        dir * line * (mix(0.1, 1.2, low) - 0.4 * barrelDepth) * (1 - 0.8 * narrow),
        mix(-0.5 * (1 - line) + 0.9, 1.7, low) * (1 - 0.35 * barrelDepth) + 0.3 * barrelDepth - 1.1 * narrow,
        78 + 5 * smoothstep(0.7, 1.45, pace) + 4 * barrelDepth + lunge * (9 * plunge + 4 * hush),
      );
      return;
    }
    // Chase cam: monumental 1.0-scale framing + breathing room inside barrels (surfer on one third, bright barrel exit ahead).
    const back = mix(6.5, 6.8, low) - 0.55 * barrelDepth;
    const open = mix(2.1, 3.4, low) * (1 - 0.65 * barrelDepth) * (1 - 0.82 * narrow);
    setShot(
      aim,
      dir * mix(0.3, ALONG, line),
      back + 1.8 * roof - 0.35 * plunge - 0.3 * hush + 0.35 * squash,
      dir * (3.8 * roof - 2.6 * clear - open * (1 - roof)) * line,
      mix(mix(mix(mix(4.2, 3.1, line), 3.1, smoothstep(0, 0.3, u)), 2.1, low), 1.65, barrelDepth) - 0.95 * roof - 0.3 * squash,
    );
    setLook(
      aim,
      10.2,
      dir * line * (mix(-0.2, 2.5, low) - 0.85 * barrelDepth - 2.6 * narrow * low * (1 - barrelDepth)),
      mix(-0.7 * (1 - line) + 0.1, 2.4, low) * (1 - 0.45 * barrelDepth) + 0.35 * barrelDepth - 2.8 * narrow,
      58 + 9 * smoothstep(0.7, 1.45, pace) + 4 * ride.rhythm * ride.pumpDrive + 7 * barrelDepth + lunge * (17 * plunge + 4 * hush),
    );
  }

  /**
   * The drone flies ahead of the surfer, out over the open shoulder, looking back into the pocket: the lip
   * throws behind them and never comes between. Out on the face it stands off and shows the whole wall;
   * for a tube it comes down in front of the mouth and looks straight in.
   */
  private droneSeat(dive: number, out: THREE.Vector3): THREE.Vector3 {
    const { ride, wave, rider } = this;
    const { faceHeight } = SWELL_CONFIGS[this.swell];
    const { pocket } = ride.wave;
    // Where the surfer is about to be: a drone that only follows is always too late.
    const u = ride.wave.faceU + LOOK_AHEAD * this.sinking;
    const dir = ride.direction || this.facingGoal;
    // A slow drift of the shot, so it never looks bolted down.
    const arc = Math.sin(this.clock * 0.16 - 0.9);
    // Always in the open, however far back in the tube the surfer is: then the lens gets longer, not nearer.
    const open = clamp(1.2 * wave.hollow - pocket, 16, 40);
    out.x = rider.x + dir * mix(16 + (0.24 + 0.03 * arc) * faceHeight, open, dive);
    // Inside the tube it looks up the tube; out in front of the curtain it stays out there as well.
    const land = lipLanding(wave);
    // Close to the surfer's own line in both, so that it is a short way from one to the other.
    // Right behind the curtain the only way to see them is from further up the face, in under its hem.
    const inside = mix(clamp(u, 0.44, land - 0.07), 0.42, smoothstep(land - 0.12, land - 0.02, ride.wave.faceU));
    const low = this.beyond ? Math.max(u + 0.04, land + 0.07) : inside;
    // Before the surfer has come over the crest, and when they are back on top of it, it has to look down on it.
    const top = Math.max(1 - smoothstep(-0.2, 0.16, u), this.aloft, this.perch);
    const wide = mix(Math.max(1.08 + 0.06 * arc, u + 0.1), 0.8, top);
    out.z = waveCrestZ(out.x) - waveWidth(wave, wavePocket(wave, out.x)) * mix(wide, low, dive);
    out.y = waveHeight(wave, out.x, out.z) + mix((0.38 + 0.6 * top) * faceHeight, 3, dive);
    return out;
  }

  /** The operator's zoom: the surfer keeps their size in the picture while the drone keeps its distance. */
  private droneLens(narrow: number): number {
    const { camera, rider, ride } = this;
    if (ride.phase !== 'drop' && ride.phase !== 'riding') return 50 + 24 * narrow;
    // On a phone held sideways the whole picture is a hand high: a tighter shot, or the surfer is a speck.
    const size = mix(0.085, 0.115, this.dive) * (1 - 0.6 * narrow) * (this.low ? 1.4 : 1);
    const lens = THREE.MathUtils.radToDeg(2 * Math.atan(BODY / (size * Math.max(camera.position.distanceTo(rider), 8))));
    return clamp(lens, 24, 50 + 24 * narrow);
  }

  private flyDrone(cut: boolean, dt: number): void {
    const { ride, wave, camera, rider, target, body } = this;
    const { faceHeight } = SWELL_CONFIGS[this.swell];
    const at = camera.position;
    const seat = this.forward;
    const live = ride.phase === 'drop' || ride.phase === 'riding';
    const dir = ride.direction || wallAhead(ride);
    const narrow = clamp(1.25 - camera.aspect, 0, 0.8);
    const aside = this.low ? 1 : 0;
    const look = this.right;
    if (live) {
      body.set(rider.x, rider.y + BODY, rider.z);
      const { faceU } = ride.wave;
      if (cut || dt <= 0) this.sinking = 0;
      else this.sinking = damp(this.sinking, clamp((faceU - this.faceWas) / dt, -1, 1), 8, dt);
      this.faceWas = faceU;
      const curtain = lipLanding(wave) * waveWidth(wave, ride.wave.pocket);
      const beyond = this.depthIn(CROSS_AHEAD) > curtain + (this.beyond ? -0.3 : 0.3);
      this.crossing = cut ? 0 : beyond !== this.beyond ? 1 : Math.max(this.crossing - 2 * dt, 0);
      this.beyond = beyond;
      // On top of the lip, or on the way there. Coming down through it does not wait until they are.
      const gap = overLip(wave, body);
      const rising = gap !== null && this.gapWas !== null && dt > 0 && !cut ? clamp((gap - this.gapWas) / dt, -14, 14) : 0;
      this.gapWas = gap;
      const falling = gap !== null && gap + LOOK_AHEAD * rising < 0;
      const top = faceU + 0.5 * LOOK_AHEAD * Math.min(this.sinking, 0) < 0.03;
      // Under the root of the lip they are only to be seen from below, however near the top.
      const over = (top && (gap === null || gap + 0.5 * LOOK_AHEAD * rising > -0.15)) || (Math.max(this.aloft, this.perch) > 0.3 && !falling && (gap === null || gap > 0));
      const blocked = !over && (falling || sideOfLip(wave, body) < 0 || clearance(wave, this.droneSeat(0, seat), body) < 0.4 || lipThrow(wave, ride.x + 5 * dir) > 0.9 || (!beyond && lipThrow(wave, ride.x) > 0.7));
      // Behind something after all: out of there, and never mind how smooth it is.
      this.hurry = cut ? 0 : damp(this.hurry, Number(clearance(wave, at, body) < 0), 9, dt);
      this.sinceDive = blocked ? 0 : this.sinceDive + dt;
      // Down as soon as the view closes, up again only when it has been open for a while, or when the surfer goes over the top.
      const dive = !over && this.sinceDive < 0.9;
      const down = cut ? Number(blocked) : damp(this.dive, Number(dive), dive ? mix(3.4, 9, Math.max(this.hurry, Number(falling))) : over ? 8 : 1.1, dt);
      this.dive = down;
      this.droneSeat(down, seat);
      // Middle of the wall as much as the surfer: turns are seen against it, instead of the wave rocking round them.
      look.set(rider.x - dir * mix(2.5, 1, down), mix(rider.y + 0.09 * faceHeight, rider.y + 1.3, down) - 1.6 * narrow, rider.z);
    } else if (ride.phase === 'tow') {
      this.dive = 0;
      const reveal = smoothstep(1.2, 5, ride.t);
      const yaw = this.skiAt.aim * mix(2.22, 2.04, reveal);
      const back = 17 + faceHeight * 0.36;
      seat.set(rider.x - Math.sin(yaw) * back, rider.y + mix(10.5, 14.5, reveal) * (faceHeight / 22) ** 0.5, rider.z + Math.cos(yaw) * back);
      look.set(rider.x + 2 * Math.sin(yaw), rider.y + faceHeight * 0.1, rider.z - 2 * Math.cos(yaw));
    } else {
      // It holds its side of the wave and comes in closer, leaving the scorecard its part of the picture.
      const after = smoothstep(0, 2, ride.phaseTime);
      const yaw = dir * mix(2.2, 2.6, after);
      const back = mix(16, 14, after);
      seat.set(rider.x - Math.sin(yaw) * back, rider.y + mix(8, 7, after), rider.z + Math.cos(yaw) * back);
      const right = -4.6 * aside * after;
      look.set(rider.x + Math.cos(yaw) * right, rider.y - (4 + 2 * narrow - 2 * aside) * after, rider.z + Math.sin(yaw) * right);
    }
    seat.y = Math.max(seat.y, waveHeight(wave, seat.x, seat.z) + 2);
    if (cut) {
      at.copy(seat);
      target.copy(look);
    } else {
      // It flies along with the wave. Only once the ride is over does it follow the surfer in every direction.
      at.x += rider.x - this.trailing.x;
      target.x += rider.x - this.trailing.x;
      if (!live && ride.phase !== 'tow') {
        this.up.subVectors(rider, this.trailing).setX(0);
        at.add(this.up);
        target.add(this.up);
      }
      const rush = live ? Math.max(this.hurry, smoothstep(0, 0.3, this.crossing) * this.dive) : 0;
      at.add(seat.sub(at).multiplyScalar(1 - Math.exp(-mix(2.8, 8, rush) * dt)).clampLength(0, mix(24, 56, rush) * dt));
      target.lerp(look, 1 - Math.exp(-7 * dt));
    }
    this.trailing.copy(rider);
    at.y = Math.max(at.y, waveHeight(wave, at.x, at.z) + 1.4);
    this.lookAt.copy(target);
  }

  private placeCamera(dt: number): void {
    const { rig, aim, ride, camera } = this;
    this.frameTime = dt;
    const drone = this.cameraMode === 'heli';
    const near = this.cameraMode === 'barrel';
    const cut = this.cutCamera;
    // Phones held upright see a tall slice of the wave instead of a wide one.
    const portrait = clamp(1.25 - camera.aspect, 0, 0.8);
    this.trackDepth(cut, dt);
    if (!drone) this.aimCamera();
    for (const key of SHOT_KEYS) rig[key] = cut ? aim[key] : damp(rig[key], aim[key], key === 'yaw' ? 3.2 : 3.8, dt);
    const fov = drone ? this.droneLens(portrait) : Math.min(aim.fov + portrait * 24, 94);
    rig.fov = cut ? fov : rig.fov + clamp(damp(rig.fov, fov, 3, dt) - rig.fov, -ZOOM * dt, ZOOM * dt);
    this.punch = damp(this.punch, 0, 2.2, dt);
    this.kick = cut ? 0 : damp(this.kick, this.punch * mix(0.4, 1, this.motion) * (drone ? 0.5 : 1), 1 / PUNCH_IN, dt);
    // The look runs ahead of the board: into the turn before the board gets there.
    const live = ride.phase === 'riding' || ride.phase === 'drop';
    const lead = live && !ride.inBarrel ? clamp(0.2 * ride.headingRate, -0.26, 0.26) : 0;
    this.lead = cut ? lead : damp(this.lead, lead, 2.6, dt);
    this.cutCamera = false;

    if (drone) this.flyDrone(cut, dt);
    else {
      const reach = 1 + portrait * (near ? 0.2 : 0.35);
      const sin = Math.sin(rig.yaw);
      const cos = Math.cos(rig.yaw);
      camera.position.set(
        this.rider.x + (-sin * rig.back + cos * rig.side) * reach,
        this.rider.y + rig.up * reach,
        this.rider.z + (cos * rig.back + sin * rig.side) * reach,
      );
      const gazeSin = Math.sin(rig.yaw + this.lead);
      const gazeCos = Math.cos(rig.yaw + this.lead);
      this.lookAt.set(
        this.rider.x + gazeSin * rig.ahead + cos * rig.lookSide,
        this.rider.y + rig.lookUp,
        this.rider.z - gazeCos * rig.ahead + sin * rig.lookSide,
      );
      this.keepInTheOpen(Math.abs(sin), cut);
      this.keepBack(near);
      this.keepInSight(cut, dt);
      this.keepSteady(cut, dt);
      this.keepUnderRoof(cut, dt);
    }

    // Rumble: grows as the lip closes in, spikes on impact.
    this.shake = damp(this.shake, 0, 2.2, dt);
    const close = live ? ride.lipProximity ** 3 * 0.14 : 0;
    const strength = (close + this.shake * 0.55) * (drone ? 0.4 : near ? 0.5 : 1) * (this.paused ? 0 : this.motion);
    const c = this.clock;
    camera.position.x += Math.sin(c * 31) * strength * 0.5;
    camera.position.y += (Math.sin(c * 37 + 1) + Math.sin(c * 53)) * strength * 0.4;
    this.lookAt.y += Math.sin(c * 29 + 2) * strength * 1.3;
    this.lookAt.z += Math.sin(c * 23) * strength * 1.3;

    camera.up.set(0, 1, 0);
    this.keepInFrame();
    camera.lookAt(this.lookAt);
    // Bank with the load of the turn, the way a chase drone does.
    const g = live ? clamp(ride.carveG, -3, 3) : 0;
    const lean = this.hush > 0 && !drone ? 0.055 * (ride.direction || 1) * smoothstep(0, 0.6, this.hush) : 0;
    const bank = (near ? -ride.lean * 0.09 - g * 0.034 : (-ride.lean * 0.035 - g * 0.03) * (drone ? 0.3 : 1)) + lean;
    this.bank = cut ? bank : damp(this.bank, bank, lean !== 0 ? 6 : 14, dt);
    camera.rotateZ(this.bank * mix(0.4, 1, this.motion));
    if (!drone) this.buffet();
    const wanted = Math.min(rig.fov + this.kick, WIDEST);
    const lens = cut || dt <= 0 ? wanted : camera.fov + clamp(wanted - camera.fov, -ZOOM_MOST * dt, ZOOM_MOST * dt);
    if (Math.abs(camera.fov - lens) > 0.01) {
      camera.fov = lens;
      camera.updateProjectionMatrix();
      this.updateLens();
    }
  }

  /** Air tearing at the lens and chop hammering the arm that holds it: tiny, quick, and never the same twice. */
  private buffet(): void {
    const { camera, clock: c } = this;
    const force = this.paused ? 0 : (0.85 * this.plunge + 0.5 * this.gust * this.gust + 0.22 * this.shade) * this.motion;
    if (force < 0.01) return;
    camera.rotateX(0.0042 * force * (Math.sin(c * 47) + 0.7 * Math.sin(c * 71.3 + 1.9) + 0.5 * Math.sin(c * 19.7)));
    camera.rotateY(0.0034 * force * (Math.sin(c * 41.7 + 0.6) + 0.6 * Math.sin(c * 63.1 + 2.4)));
    camera.rotateZ(0.0052 * force * (Math.sin(c * 23.3 + 1.1) + 0.5 * Math.sin(c * 53.9)));
  }

  /** How far from the crest the surfer will be this many seconds from now, metres. */
  private depthIn(seconds: number): number {
    return this.depthWas + seconds * (this.slip + 0.5 * seconds * this.slipping);
  }

  private trackDepth(cut: boolean, dt: number): void {
    const { crestDistance } = this.ride.wave;
    const slip = cut || dt <= 0 ? 0 : clamp((crestDistance - this.depthWas) / dt, -20, 20);
    if (cut) this.slipping = 0;
    else if (dt > 0) this.slipping = damp(this.slipping, clamp((slip - this.slip) / dt, -40, 40), 14, dt);
    if (cut || dt > 0) this.slip = slip;
    this.depthWas = crestDistance;
  }

  /** All of the above may change its mind from one frame to the next. The lens does not: it glides to its new seat beside the surfer. */
  private keepSteady(cut: boolean, dt: number): void {
    const { camera, seat, wave } = this;
    const at = camera.position;
    this.forward.subVectors(at, this.rider);
    if (cut) seat.copy(this.forward);
    else {
      this.forward.sub(seat).multiplyScalar(1 - Math.exp(-8 * dt));
      seat.add(this.forward.clampLength(0, CRANE * dt));
    }
    at.addVectors(this.rider, seat);
    at.y = Math.max(at.y, waveHeight(wave, at.x, at.z) + 0.8 + splashAt(wave, at.x, at.z));
  }

  /** While the lip is over the surfer it is over the lens too: whatever put the lens above it, it ducks under. */
  private keepUnderRoof(cut: boolean, dt: number): void {
    const { camera, wave, ride, body } = this;
    const at = camera.position;
    const live = ride.phase === 'drop' || ride.phase === 'riding';
    const under = live && sideOfLip(wave, body.set(this.rider.x, this.rider.y + BODY, this.rider.z)) < 0;
    this.duck = cut ? Number(under) : damp(this.duck, Number(under), under ? 14 : 5, dt);
    if (this.duck < 0.01) return;
    const crest = waveCrestZ(at.x);
    const over = (crest - at.z) / Math.max(crest - sampleLip(wave, at.x, 1).z, 0.1);
    if (over <= 0 || over >= 1.1) return;
    const roof = Math.max(sampleLip(wave, at.x, Math.min(over, 1)).y - 1.2, waveHeight(wave, at.x, at.z) + 0.6);
    at.y = Math.min(at.y, mix(at.y, roof, this.duck));
  }

  /** Never so close that the surfer no longer fits in the picture. */
  private keepBack(near: boolean): void {
    const { camera, ride, wave } = this;
    const at = camera.position;
    this.body.set(this.rider.x, this.rider.y + BODY, this.rider.z);
    const room = near ? 2.7 : mix(5.4, 3.6, ride.wave.barrelDepth);
    const far = at.distanceTo(this.body);
    if (far >= room) return;
    // Out toward the beach and up, where there is always clear air.
    this.forward.subVectors(at, this.body).addScaledVector(this.up.set(0, 0.35, -1), 1.2 * (1 - far / room)).normalize();
    at.copy(this.body).addScaledVector(this.forward, room);
    at.y = Math.max(at.y, waveHeight(wave, at.x, at.z) + 0.9);
  }

  /**
   * Whatever the lens would like to look at, the surfer stays in the middle part of the picture.
   * Inside it nothing changes; toward the edge the look is drawn back, more the further out they are.
   */
  private keepInFrame(): void {
    const { camera, body, forward } = this;
    body.set(this.rider.x, this.rider.y + BODY, this.rider.z);
    const tan = Math.tan((Math.min(this.rig.fov + this.kick, WIDEST) * Math.PI) / 360);
    // Twice, because turning to look at somebody also changes which way up they are.
    for (let pass = 0; pass < 2; pass += 1) {
      camera.lookAt(this.lookAt);
      camera.updateMatrixWorld();
      const seen = this.up.copy(body).applyMatrix4(camera.matrixWorldInverse);
      const across = Math.hypot(seen.x, seen.y);
      if (across < 1e-4) return;
      const off = Math.atan2(across, -seen.z);
      // Where the line from the middle of the picture through the surfer leaves the safe area.
      const edge = Math.atan((tan * across) / Math.max(Math.abs(seen.x) / (SAFE_X * camera.aspect), Math.abs(seen.y) / SAFE_Y));
      const excess = off - contain(off, 0.7 * edge, edge);
      if (excess < 1e-4) return;
      const reach = camera.position.distanceTo(this.lookAt);
      forward.subVectors(this.lookAt, camera.position).normalize();
      this.right.subVectors(body, camera.position).cross(forward).negate().normalize();
      this.lookAt.copy(camera.position).addScaledVector(forward.applyAxisAngle(this.right, excess), reach);
    }
  }

  /** Rises just far enough to see the surfer (and arriving rescue ski) over any wave swell in between. */
  private keepInSight(cut: boolean, dt: number): void {
    const { camera, wave, ride } = this;
    const at = camera.position;
    let need = 0;
    // Active on the open face AND during wipeout surfacing so the surfer & rescue ski are never hidden behind the wave.
    const active = ride.wave.barrelDepth < 0.15 || ride.phase === 'wipeout';
    if (active) {
      const eyes = this.rider.y + (ride.phase === 'wipeout' ? 0.9 : 1.35);
      for (let i = 0; i <= 8; i += 1) {
        const f = i / 9.5;
        const x = mix(at.x, this.rider.x, f);
        const z = mix(at.z, this.rider.z, f);
        need = Math.max(need, (waveHeight(wave, x, z) + splashAt(wave, x, z) + 0.55 - mix(at.y, eyes, f)) / (1 - f));
      }
    }
    need = Math.min(need, 16);
    this.lift = cut ? need : damp(this.lift, need, need > this.lift ? 7 : 1.8, dt);
    at.y += this.lift;
  }

  /** Never inside the water, never behind the falling lip, never in the whitewater. */
  private keepInTheOpen(alongLine: number, cut: boolean): void {
    const { camera, wave, ride } = this;
    const at = camera.position;
    if ((ride.phase === 'drop' || ride.phase === 'riding') && ride.direction !== 0) {
      const dir = ride.direction;
      // While the surfer is still up on the ledge the lip is throwing right beside them: stay ahead of it.
      const down = smoothstep(0.12, 0.5, ride.wave.faceU);
      const limit = waveLineX(wave, dir, Math.min(ride.wave.pocket - mix(1, 5, down), mix(1.2 * wave.hollow, 1.5, ride.phase === 'drop' ? down : 1)));
      const behind = Math.max((limit - at.x) * dir, 0);
      at.x += dir * behind * smoothstep(0.35, 0.85, alongLine);
      // Once the surfer drops over the ledge, follow them over the crest rather than jumping ahead while still behind it.
      const over = smoothstep(0.02, 0.24, ride.wave.faceU);
      if (over > 0) {
        const crestPull = waveCrestZ(at.x) - 0.05 * wave.width;
        at.z = mix(at.z, Math.min(at.z, crestPull), over);
      }
    }
    const tip = sampleLip(wave, at.x, 1);
    const crest = waveCrestZ(at.x);
    const throwing = (ride.phase === 'drop' || ride.phase === 'riding' ? 1 : 0) * smoothstep(0.3, 0.7, lipThrow(wave, at.x)) * (1 - this.perch);
    if (throwing > 0) {
      // The falling curtain is no place for a lens: stay on whichever side of it the surfer is.
      const curtain = crest - tip.z;
      const off = crest - at.z;
      // Going by where the surfer will be when the lens gets there, the two of them go through together.
      const beyond = this.depthIn(PUNCH_THROUGH) > curtain + (this.beyond ? -0.25 : 0.15);
      // It never loiters in the sheet: once the surfer is through, the lens punches after them and comes out streaming.
      if (beyond !== this.beyond && throwing > 0.5 && !cut) {
        this.soak(1);
        this.hudTimer = 0;
      }
      this.beyond = beyond;
      this.outside = cut ? Number(beyond) : damp(this.outside, Number(beyond), 9, this.frameTime);
      const { outside } = this;
      at.z = crest - mix(off, mix(Math.min(off, curtain - 2.4), Math.max(off, curtain + 3), outside), throwing);
    } else {
      this.beyond = true;
      this.outside = 1;
    }
    const floor = waveHeight(wave, at.x, at.z) + 1.15;
    at.y = Math.max(at.y, floor);
    if (this.perch > 0.05) {
      at.y = Math.max(at.y, mix(at.y, sampleLip(wave, at.x, 0).y + 2.6, smoothstep(0.05, 0.8, this.perch)));
      if (this.perch > 0.5) return;
    }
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
    // Everything on it is the same both ways round but the surfer.
    return { foamFrom: 0.5 - foamHalf, foamTo: 0.5 + foamHalf, leftBarrel: 0.5 - foamHalf - width, rightBarrel: 0.5 + foamHalf, barrelWidth: width, surfer: this.mirrored ? 1 - surfer : surfer };
  }

  private emitHud(): void {
    this.hudTimer = HUD_INTERVAL;
    const { ride } = this;
    const live = ride.phase === 'riding' || ride.phase === 'drop';
    // The side of the picture the ride runs off to. On the rope, the one that letting go now would lead to.
    const direction = (ride.direction || wallAhead(ride)) * (this.mirrored ? -1 : 1) < 0 ? 'left' : 'right';
    this.events.onHud({
      phase: ride.phase,
      swell: this.swell,
      weather: this.weather,
      camera: this.cameraMode,
      waveHeightM: ride.wave.localFaceHeight,
      speedKmh: ride.speedKmh,
      score: Math.round(ride.score),
      multiplier: ride.multiplier,
      direction,
      towSweetSpot: ride.towSweetSpot,
      bar: this.barView(),
      inBarrel: ride.inBarrel,
      grabbing: ride.inBarrel && this.controls.pump,
      barrelDepth: ride.inBarrel ? ride.wave.barrelDepth : 0,
      barrelRun: ride.barrelRun,
      imminent: live && (ride.foamExposure > 0 || ride.lipExposure > 0.5 || ride.pearlExposure > 0.3 || ride.lipStrikes > 0),
      danger: live && ride.warning !== null && (ride.warning !== 'crest' || ride.lipStrikes > 0) && ride.warning !== 'low' && ride.warning !== 'far',
      warning: live ? ride.warning : null,
      phaseTime: ride.phaseTime,
      drive: live ? ride.rhythm : 0,
      mist: this.mist,
      buoy: ride.phase === 'tow' && ride.t < BUOY_SECONDS ? buoyReport(this.swell, ride.waveSeed, direction) : null,
      board: this.board,
    });
  }

  // ------------------------------------------------------------------------ canvas

  private resize(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality.maxDpr) * this.resolutionScale);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.low = width > height && height <= 540;
    this.camera.updateProjectionMatrix();
    this.updateLens();
  }

  private updateLens(): void {
    const pixels = this.renderer.domElement.height;
    const short = Math.min(pixels, this.renderer.domElement.width);
    this.spray.setLens(pixels / (2 * Math.tan((this.camera.fov * Math.PI) / 360)), short * (this.quality.tier === 'low' ? 0.19 : 0.24));
  }

  /** Dynamic resolution scaler with warmup grace & hysteresis recovery so desktop never stays blurry. */
  private watchFrameRate(elapsed: number): void {
    // Ignore paused ticks, initial shader-compilation frames, or backgrounded-tab resume spikes.
    if (this.paused || this.clock < 2.5 || elapsed > 1.0) return;
    if (elapsed > 1 / 25) {
      this.slowFrames += elapsed > 0.25 ? 2 : 1;
      this.fastFrames = 0;
      if (this.slowFrames >= 75 && this.resolutionScale > 0.68) {
        this.slowFrames = 0;
        this.resolutionScale = Math.max(0.68, this.resolutionScale * 0.86);
        this.resize();
      }
    } else {
      this.slowFrames = Math.max(this.slowFrames - 1.5, 0);
      if (this.resolutionScale < 1 && elapsed < 1 / 46) {
        this.fastFrames += 1;
        if (this.fastFrames >= 120) {
          this.fastFrames = 0;
          this.resolutionScale = Math.min(1, this.resolutionScale / 0.86);
          this.resize();
        }
      } else {
        this.fastFrames = Math.max(this.fastFrames - 1, 0);
      }
    }
  }
}
