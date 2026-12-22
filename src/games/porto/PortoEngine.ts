/** Runs Scooter Porto: renderer, clock, cameras, drone, delivery challenge and sound. */
import * as THREE from 'three';
import { soundEngine } from '../../shared/audio';
import type { ResolvedQuality } from '../../shared/types';
import { Atmosphere } from './atmosphere';
import { disposeTree } from './geometry';
import { DELIVERY_ROUTE, DELIVERY_START, PORTO_LANDMARKS, getLandmark } from './landmarks';
import { ColliderIndex, PHYSICS_STEP, createScooterState, kmh, pointInsideAny, stepScooter } from './physics';
import { ScooterMesh } from './scooterMesh';
import { BRIDGE, WORLD_BOUNDS, clamp, districtAt, findRideSpot, sampleGroundHeight, sampleRideSurface } from './terrain';
import type {
  CameraMode,
  ColliderBox,
  DeliveryState,
  LightingMood,
  PortoHudSnapshot,
  PortoLandmark,
  PortoLandmarkId,
  ScooterState,
} from './types';
import { createPortoWorld, type PortoWorld } from './world';

export interface PortoControls {
  throttle: number;
  brake: number;
  steer: number;
  boost: boolean;
  /** Drone only: nose up / down, -1..1. */
  pitch: number;
  /** Drone only: climb / descend, -1..1. */
  lift: number;
}

export interface PortoEngineEvents {
  onHud(snapshot: PortoHudSnapshot): void;
  onDiscover(landmark: PortoLandmark): void;
  onDeliveryComplete(timeSec: number): void;
  /** Called with small increments (≈ 0.2 km), never per frame. */
  onDistance(km: number): void;
  onSplash(): void;
}

/** Everything needed to rebuild the engine (e.g. on a quality change) without losing the ride. */
export interface PortoSession {
  phase: PortoHudSnapshot['phase'];
  cameraMode: Exclude<CameraMode, 'flyover'>;
  mood: LightingMood;
  scooter: ScooterState;
  drone: { x: number; y: number; z: number; yaw: number; pitch: number };
  delivery: DeliveryState;
}

export interface PortoEngineOptions {
  container: HTMLElement;
  quality: ResolvedQuality;
  discovered: readonly PortoLandmarkId[];
  bestDeliveryTimeSec: number | null;
  events: PortoEngineEvents;
  session?: PortoSession | null;
}

const IDLE_DELIVERY: DeliveryState = {
  status: 'idle',
  stopIndex: 0,
  totalStops: DELIVERY_ROUTE.length,
  elapsedSec: 0,
  targetId: null,
  lastTimeSec: null,
  isNewBest: false,
};

const DISCOVER_RADIUS = 11;
const DELIVERY_RADIUS = 7;
const DISTANCE_CHUNK_M = 200;
const HUD_INTERVAL = 0.09;

/** Opening flight: over the river, around the bridge, Ribeira always in frame. */
const FLYOVER_PATH = new THREE.CatmullRomCurve3(
  [
    [-104, 24, 27],
    [-62, 30, 33],
    [-26, 43, 34],
    [6, 55, 30],
    [48, 52, 22],
    [74, 44, -4],
    [44, 56, -26],
    [4, 60, -20],
    [-34, 46, -12],
    [-82, 32, 2],
  ].map(([x = 0, y = 0, z = 0]) => new THREE.Vector3(x, y, z)),
  true,
  'centripetal',
);
const FLYOVER_SECONDS = 84;

interface CameraPose {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  fov: number;
}

function damp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

function angleDelta(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export class PortoEngine {
  readonly controls: PortoControls = { throttle: 0, brake: 0, steer: 0, boost: false, pitch: 0, lift: 0 };

  private readonly container: HTMLElement;
  private readonly events: PortoEngineEvents;
  private readonly quality: ResolvedQuality;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.12, 1600);
  private readonly atmosphere: Atmosphere;
  private readonly world: PortoWorld;
  private readonly colliders: ColliderIndex;
  private readonly scooter: ScooterMesh;
  private readonly target: THREE.Group;
  private readonly arrow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly resizeObserver: ResizeObserver;
  private readonly teardown: (() => void)[] = [];

  private phase: PortoHudSnapshot['phase'];
  private cameraMode: Exclude<CameraMode, 'flyover'>;
  private mood: LightingMood;
  private state: ScooterState;
  private previous: ScooterState;
  /** Interpolated state that is actually drawn. */
  private shown: ScooterState;
  private drone: PortoSession['drone'];
  private readonly droneVelocity = new THREE.Vector3();
  private delivery: DeliveryState;
  private bestTime: number | null;
  private readonly discovered: Set<PortoLandmarkId>;

  private frame = 0;
  private lastTime = 0;
  private elapsed = 0;
  private accumulator = 0;
  private hudTimer = 0;
  private paused = false;
  private disposed = false;
  private hopQueued = false;
  private honkQueued = false;
  private lastHonk = -1;
  private reportedDistance = 0;
  private discoveryDelay = 0;

  private readonly pose: CameraPose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: 60 };
  private readonly from: CameraPose = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: 60 };
  private blend = { time: 0, duration: 0, hump: 0 };
  private chaseYaw = 0;
  private chaseY = 0;
  private chaseDistance = 5.6;
  private orbitYaw = 0;
  private orbitPitch = 0;
  private dragging: { id: number; x: number; y: number } | null = null;
  private shake = 0;
  private slowFrames = 0;
  private resolution = 1;

  private readonly scratch = new THREE.Vector3();
  private readonly lookAt = new THREE.Vector3();
  private readonly focus = new THREE.Vector3();
  private readonly riderPosition = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly roll = new THREE.Quaternion();

  constructor(options: PortoEngineOptions) {
    this.container = options.container;
    this.events = options.events;
    this.quality = options.quality;
    this.bestTime = options.bestDeliveryTimeSec;
    this.discovered = new Set(options.discovered);

    const session = options.session ?? null;
    this.phase = session?.phase ?? 'intro';
    this.cameraMode = session?.cameraMode ?? 'chase';
    this.mood = session?.mood ?? 'golden';
    this.state = session?.scooter ?? this.spawnAt(getLandmark('ribeira'));
    this.previous = this.state;
    this.shown = this.state;
    this.reportedDistance = this.state.distance;
    this.drone = session?.drone ?? { x: 0, y: 40, z: 20, yaw: Math.PI, pitch: -0.2 };
    this.delivery = session?.delivery ?? IDLE_DELIVERY;
    this.chaseYaw = this.state.heading;
    this.chaseY = this.state.y;

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.quality.antialias,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.renderer.shadowMap.type = this.quality.tier === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    const canvas = this.renderer.domElement;
    canvas.className = 'porto-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    this.container.appendChild(canvas);

    this.atmosphere = new Atmosphere(this.quality, this.mood);
    this.scene.fog = this.atmosphere.fog;
    this.world = createPortoWorld(this.quality, this.renderer.capabilities.getMaxAnisotropy());
    this.world.setDiscovered(this.discovered);
    this.colliders = new ColliderIndex(this.world.colliders);
    this.scooter = new ScooterMesh(this.world.textures, {
      shadows: this.quality.shadows,
      spotlight: this.quality.tier !== 'low',
    });
    this.target = this.buildTarget();
    this.arrow = this.buildArrow();
    this.scene.add(this.atmosphere.group, this.world.group, this.scooter.group, this.target, this.arrow);
    this.syncTarget();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.resize();
    this.listenForDrag(canvas);
  }

  // -------------------------------------------------------------------- lifecycle

  start(): void {
    this.lastTime = performance.now();
    this.syncScooterMesh(0);
    this.computePose(0.016);
    this.renderer.setAnimationLoop((now) => this.tick(now));
    this.emitHud();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.accumulator = 0;
  }

  exportSession(): PortoSession {
    return {
      phase: this.phase,
      cameraMode: this.cameraMode,
      mood: this.mood,
      scooter: this.state,
      drone: { ...this.drone },
      delivery: this.delivery,
    };
  }

  /** Flush any unreported metres ridden to storage (used on tab hide / unload). */
  flushProgress(): void {
    this.flushDistance(5);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    for (const undo of this.teardown) undo();
    this.flushDistance(20);

    this.world.dispose();
    disposeTree(this.scooter.group);
    disposeTree(this.target);
    this.arrow.geometry.dispose();
    this.arrow.material.dispose();
    this.scooter.headlight?.dispose();
    this.atmosphere.dispose();
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  // ---------------------------------------------------------------------- actions

  setMood(mood: LightingMood): void {
    this.mood = mood;
    this.emitHud();
  }

  /** Swoop from wherever the drone is onto the scooter. */
  dropInToScooter(): void {
    if (this.phase === 'ride') return;
    // Mid-delivery the scooter stays where it was parked, so flying is never a shortcut.
    if (this.phase === 'drone' && this.delivery.status !== 'active') {
      const spot = findRideSpot(this.camera.position.x, this.camera.position.z, this.drone.yaw);
      this.place(createScooterState(spot), true);
    }
    this.phase = 'ride';
    this.discoveryDelay = 1.5;
    this.startBlend(1.7, 0);
    this.emitHud();
  }

  toggleDrone(): void {
    if (this.phase === 'drone') {
      this.dropInToScooter();
      return;
    }
    const { position } = this.camera;
    this.camera.getWorldDirection(this.scratch);
    const lift = this.phase === 'ride' ? 14 : 0;
    this.drone = {
      x: position.x - this.scratch.x * lift * 0.6,
      y: position.y + lift,
      z: position.z - this.scratch.z * lift * 0.6,
      yaw: Math.atan2(this.scratch.x, this.scratch.z),
      pitch: this.phase === 'ride' ? -0.32 : Math.asin(clamp(this.scratch.y, -0.9, 0.5)),
    };
    this.droneVelocity.set(0, 0, 0);
    this.startBlend(this.phase === 'ride' ? 1.4 : 0.6, 0);
    this.phase = 'drone';
    this.emitHud();
  }

  /** C: chase → first person → drone → chase. */
  cycleCamera(): void {
    if (this.phase === 'intro') {
      this.dropInToScooter();
    } else if (this.phase === 'drone') {
      this.cameraMode = 'chase';
      this.dropInToScooter();
    } else if (this.cameraMode === 'chase') {
      this.cameraMode = 'fpv';
      this.startBlend(0.5, 0);
    } else {
      this.cameraMode = 'chase';
      this.toggleDrone();
    }
    this.emitHud();
  }

  /** Fast travel. Ends a running delivery: the clock only counts ridden streets. */
  teleportToLandmark(id: PortoLandmarkId): void {
    if (this.delivery.status === 'active') this.cancelDelivery();
    const landmark = getLandmark(id);
    const distance = Math.hypot(landmark.x - this.camera.position.x, landmark.z - this.camera.position.z);
    this.place(this.spawnAt(landmark), true);
    this.phase = 'ride';
    this.discoveryDelay = 1.1;
    this.startBlend(clamp(0.8 + distance / 220, 0.9, 1.6), clamp(distance * 0.28, 6, 46));
    this.emitHud();
  }

  hop(): void {
    if (this.phase === 'ride') this.hopQueued = true;
  }

  honk(): void {
    if (this.elapsed - this.lastHonk < 0.25) return;
    this.lastHonk = this.elapsed;
    this.honkQueued = true;
    soundEngine.playScooterHorn();
  }

  /** Wedged somewhere silly? Back to the middle of the nearest street. */
  recover(): void {
    if (this.phase !== 'ride') return;
    const { x, z, heading, deck } = this.state;
    const spot = deck === 'upper_bridge' ? { x: clamp(x, -4, 0), z, heading, deck } : findRideSpot(x, z, heading);
    this.place(createScooterState(spot), true);
    this.startBlend(0.5, 0);
  }

  startDelivery(): void {
    this.teleportToLandmark(DELIVERY_START);
    this.delivery = { ...IDLE_DELIVERY, status: 'active', targetId: DELIVERY_ROUTE[0] ?? null };
    this.syncTarget();
    this.emitHud();
  }

  cancelDelivery(): void {
    this.delivery = { ...IDLE_DELIVERY, lastTimeSec: this.delivery.lastTimeSec };
    this.syncTarget();
    this.emitHud();
  }

  // ------------------------------------------------------------------- frame loop

  private tick(now: number): void {
    const raw = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = clamp(raw, 0, 0.1);
    this.adaptResolution(raw);
    if (this.paused) {
      soundEngine.updatePortoAudio({ speedKmh: 0, throttle: 0, isCobblestone: false, isFlying: this.phase !== 'ride' });
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.elapsed += dt;
    this.frame += 1;

    if (this.phase === 'ride') this.simulate(dt);
    else this.fly(dt);
    this.updateDelivery(dt);
    this.shown = this.interpolate();

    this.syncScooterMesh(dt);
    this.computePose(dt);
    this.applyBlend(dt);
    this.updateGuides(dt);

    const riding = this.phase === 'ride';
    this.focus.copy(riding ? this.riderPosition : this.camera.position);
    if (!riding) {
      this.camera.getWorldDirection(this.scratch);
      this.focus.addScaledVector(this.scratch, 55);
      this.focus.y = clamp(this.focus.y, 0, 35);
    }
    if (this.atmosphere.update(dt, this.elapsed, this.mood, this.focus, riding ? 62 : 120)) {
      this.renderer.toneMappingExposure = this.atmosphere.exposure;
      this.world.setWaterPalette(this.atmosphere.river, this.atmosphere.sunDirection, this.atmosphere.night);
    }
    this.world.update(dt, this.elapsed, this.mood, this.riderPosition, this.honkQueued);
    this.honkQueued = false;

    soundEngine.updatePortoAudio({
      speedKmh: riding ? kmh(this.state.speed) : this.droneVelocity.length() * 3.6,
      throttle: riding ? this.controls.throttle : 0,
      isCobblestone: riding && !this.state.airborne && this.state.surface === 'cobble',
      isFlying: !riding,
    });

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = HUD_INTERVAL;
      this.emitHud();
    }
    this.renderer.render(this.scene, this.camera);
  }

  private simulate(dt: number): void {
    this.accumulator += dt;
    const input = {
      throttle: this.controls.throttle,
      brake: this.controls.brake,
      steer: this.controls.steer,
      boost: this.controls.boost,
      hop: false,
    };
    // Holding boost alone is enough to go: one thumb, full send.
    if (input.boost && input.brake === 0) input.throttle = 1;
    while (this.accumulator >= PHYSICS_STEP) {
      this.accumulator -= PHYSICS_STEP;
      input.hop = this.hopQueued;
      this.hopQueued = false;
      this.previous = this.state;
      const near = this.nearbyColliders();
      this.state = stepScooter(this.state, input, PHYSICS_STEP, near);
      if (this.state.impact > 3) this.shake = Math.min(0.5, this.shake + this.state.impact * 0.03);
      if (this.state.recoveries !== this.previous.recoveries) {
        this.previous = this.state;
        this.chaseYaw = this.state.heading;
        this.chaseY = this.state.y;
        this.startBlend(0.9, 3);
        this.events.onSplash();
      }
    }

    if (this.state.distance - this.reportedDistance >= DISTANCE_CHUNK_M) this.flushDistance(0);
    this.discoveryDelay = Math.max(0, this.discoveryDelay - dt);
    if (this.discoveryDelay === 0) this.checkDiscoveries();
  }

  private nearbyColliders(): readonly ColliderBox[] {
    const fixed = this.colliders.near(this.state.x, this.state.z);
    const moving = this.world.movingColliders.filter(
      (box) => Math.hypot(box.x - this.state.x, box.z - this.state.z) < 22,
    );
    return moving.length > 0 ? [...fixed, ...moving] : fixed;
  }

  private fly(dt: number): void {
    if (this.phase === 'intro') return;
    const { controls, drone } = this;
    drone.yaw -= controls.steer * 1.25 * dt;
    drone.pitch = clamp(drone.pitch + controls.pitch * 0.9 * dt, -1.25, 0.6);
    const drive = controls.throttle - controls.brake * 0.7;
    const speed = controls.boost ? 44 : 23;
    this.scratch.set(
      Math.sin(drone.yaw) * Math.cos(drone.pitch) * drive,
      Math.sin(drone.pitch) * drive + controls.lift * 0.7,
      Math.cos(drone.yaw) * Math.cos(drone.pitch) * drive,
    );
    this.droneVelocity.lerp(this.scratch.multiplyScalar(speed), 1 - Math.exp(-2.6 * dt));
    // Slide along façades. Boxes the drone is already in never block, so it can always leave.
    const walls = this.colliders.near(drone.x, drone.z).filter((box) => box.maxY - drone.y >= 6 && !pointInsideAny(drone.x, drone.y, drone.z, [box], 1.2));
    const x = clamp(drone.x + this.droneVelocity.x * dt, WORLD_BOUNDS.minX - 25, WORLD_BOUNDS.maxX + 25);
    if (pointInsideAny(x, drone.y, drone.z, walls, 1.2)) this.droneVelocity.x = 0;
    else drone.x = x;
    const z = clamp(drone.z + this.droneVelocity.z * dt, WORLD_BOUNDS.minZ - 15, WORLD_BOUNDS.maxZ + 15);
    if (pointInsideAny(drone.x, drone.y, z, walls, 1.2)) this.droneVelocity.z = 0;
    else drone.z = z;
    drone.y += this.droneVelocity.y * dt;

    // Glide over rooftops and hills instead of through them.
    let floor = Math.max(sampleGroundHeight(drone.x, drone.z), 0) + 2.6;
    for (const box of this.colliders.near(drone.x, drone.z)) {
      if (box.maxY + 2 > floor && drone.y > box.maxY - 6 && pointInsideAny(drone.x, box.maxY - 0.1, drone.z, [box], 1.5)) floor = box.maxY + 2;
    }
    if (drone.y < floor) drone.y = damp(drone.y, floor, 9, dt);
    drone.y = clamp(drone.y, 2, 130);
  }

  private interpolate(): ScooterState {
    if (this.phase !== 'ride') return this.state;
    const a = this.previous;
    const b = this.state;
    const t = this.accumulator / PHYSICS_STEP;
    return {
      ...b,
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
      heading: a.heading + angleDelta(a.heading, b.heading) * t,
    };
  }

  private syncScooterMesh(dt: number): void {
    const riding = this.phase === 'ride';
    this.riderPosition.set(this.shown.x, this.shown.y, this.shown.z);
    this.scooter.setFirstPerson(riding && this.cameraMode === 'fpv' && this.blend.duration === 0);
    this.scooter.update(this.shown, dt, {
      braking: riding && this.controls.brake > 0 && this.state.speed > 0.2,
      boosting: riding && this.controls.boost && !this.state.airborne && this.state.speed > 2,
      night: this.atmosphere.night,
    });
  }

  // ----------------------------------------------------------------------- cameras

  private computePose(dt: number): void {
    if (this.phase === 'intro') this.flyoverPose();
    else if (this.phase === 'drone') this.dronePose();
    else if (this.cameraMode === 'fpv') this.firstPersonPose();
    else this.chasePose(dt);
    if (this.shake > 0.002) {
      this.shake *= Math.exp(-6 * dt);
      this.pose.position.x += Math.sin(this.elapsed * 71) * this.shake * 0.25;
      this.pose.position.y += Math.sin(this.elapsed * 89) * this.shake * 0.25;
    }
  }

  private aim(target: THREE.Vector3, bank: number): void {
    this.matrix.lookAt(this.pose.position, target, UP);
    this.pose.quaternion.setFromRotationMatrix(this.matrix);
    if (bank !== 0) this.pose.quaternion.multiply(this.roll.setFromAxisAngle(FORWARD, bank));
  }

  /** Portrait phones need a wider vertical field to see the same street. */
  private fovFor(base: number): number {
    const aspect = this.camera.aspect;
    return aspect >= 1.2 ? base : Math.min(base + (1.2 - aspect) * 24, base + 18);
  }

  private flyoverPose(): void {
    const t = (this.elapsed / FLYOVER_SECONDS) % 1;
    FLYOVER_PATH.getPointAt(t, this.pose.position);
    this.pose.position.y += Math.sin(this.elapsed * 0.5) * 0.5;
    // Keep the bridge and Ribeira framed, leading slightly into the flight.
    this.lookAt.set(-14 + this.pose.position.x * 0.12, 17, -58);
    this.pose.fov = this.fovFor(52);
    this.aim(this.lookAt, Math.sin(this.elapsed * 0.23) * 0.02);
  }

  private dronePose(): void {
    const { drone } = this;
    this.pose.position.set(drone.x, drone.y + Math.sin(this.elapsed * 1.4) * 0.08, drone.z);
    this.lookAt.set(
      drone.x + Math.sin(drone.yaw) * Math.cos(drone.pitch),
      this.pose.position.y + Math.sin(drone.pitch),
      drone.z + Math.cos(drone.yaw) * Math.cos(drone.pitch),
    );
    this.pose.fov = this.fovFor(60 + Math.min(this.droneVelocity.length() * 0.25, 9));
    this.aim(this.lookAt, -this.controls.steer * 0.07);
  }

  private firstPersonPose(): void {
    const s = this.shown;
    const sin = Math.sin(s.heading);
    const cos = Math.cos(s.heading);
    const back = -0.12;
    // Leaning right (−x when facing +z) carries the eyes with it.
    const side = -Math.sin(s.lean) * 1.5;
    this.pose.position.set(s.x + sin * back + cos * side, s.y + 0.1 + 1.62 * Math.cos(s.lean) + s.suspension, s.z + cos * back - sin * side);
    const yaw = s.heading - s.steer * 0.14 + this.orbitYaw;
    const pitch = (s.slope + s.pitch) * 0.9 - 0.14 + this.orbitPitch;
    this.lookAt.set(
      this.pose.position.x + Math.sin(yaw) * Math.cos(pitch),
      this.pose.position.y + Math.sin(pitch),
      this.pose.position.z + Math.cos(yaw) * Math.cos(pitch),
    );
    this.pose.fov = this.fovFor(70 + clamp(Math.abs(s.speed) - 8, 0, 12) * 0.9);
    this.aim(this.lookAt, -s.lean * 0.55);
  }

  private chasePose(dt: number): void {
    const s = this.shown;
    const speed = Math.abs(s.speed);
    if (!this.dragging && speed > 1.5) {
      this.orbitYaw = damp(this.orbitYaw, 0, 1.6, dt);
      this.orbitPitch = damp(this.orbitPitch, 0, 1.6, dt);
    }
    this.chaseYaw += angleDelta(this.chaseYaw, s.heading - s.steer * 0.1) * (1 - Math.exp(-(3.4 + speed * 0.16) * dt));
    this.chaseY = damp(this.chaseY, s.y, 14, dt);

    const yaw = this.chaseYaw + this.orbitYaw;
    const portrait = this.camera.aspect < 0.8 ? 0.8 : 0;
    const wanted = 5.1 + speed * 0.09 + portrait;
    // Climbing: sink with the street behind you. Descending: rise above it.
    const tilt = clamp(0.36 - s.slope * 0.55 + this.orbitPitch, -0.1, 1.2);
    const headY = this.chaseY + 1.45;
    const dirX = -Math.sin(yaw) * Math.cos(tilt);
    const dirY = Math.sin(tilt);
    const dirZ = -Math.cos(yaw) * Math.cos(tilt);

    // March outwards and stop before the first wall.
    let clear = wanted;
    const boxes = this.colliders.near(s.x, s.z);
    for (let d = 1.2; d <= wanted + 0.3; d += 0.35) {
      if (pointInsideAny(s.x + dirX * d, headY + dirY * d, s.z + dirZ * d, boxes, 0.25)) {
        clear = Math.max(1.5, d - 0.5);
        break;
      }
    }
    this.chaseDistance = clear < this.chaseDistance ? damp(this.chaseDistance, clear, 16, dt) : damp(this.chaseDistance, clear, 3, dt);

    const { position } = this.pose;
    position.set(s.x + dirX * this.chaseDistance, headY + dirY * this.chaseDistance, s.z + dirZ * this.chaseDistance);
    const surface = sampleRideSurface(position.x, position.z, s.y + 1);
    if (surface.surface !== 'water') position.y = Math.max(position.y, surface.height + 0.7);

    this.lookAt.set(s.x + Math.sin(yaw) * 2.2, headY + 0.05 + s.slope * 1.6, s.z + Math.cos(yaw) * 2.2);
    this.pose.fov = this.fovFor(58 + clamp(speed - 6, 0, 16) * 1.05);
    this.aim(this.lookAt, -s.lean * 0.16);
  }

  private startBlend(duration: number, hump: number): void {
    this.from.position.copy(this.camera.position);
    this.from.quaternion.copy(this.camera.quaternion);
    this.from.fov = this.camera.fov;
    this.blend = { time: 0, duration, hump };
  }

  private applyBlend(dt: number): void {
    const { blend, pose, camera } = this;
    if (blend.duration > 0) {
      blend.time += dt;
      const u = clamp(blend.time / blend.duration, 0, 1);
      const e = u * u * u * (u * (u * 6 - 15) + 10);
      camera.position.lerpVectors(this.from.position, pose.position, e);
      camera.position.y += Math.sin(Math.PI * e) * blend.hump;
      camera.quaternion.slerpQuaternions(this.from.quaternion, pose.quaternion, e);
      camera.fov = this.from.fov + (pose.fov - this.from.fov) * e;
      if (u >= 1) blend.duration = 0;
    } else {
      camera.position.copy(pose.position);
      camera.quaternion.copy(pose.quaternion);
      camera.fov = damp(camera.fov, pose.fov, 7, dt);
    }
    camera.updateProjectionMatrix();
  }

  private listenForDrag(canvas: HTMLCanvasElement): void {
    const down = (event: PointerEvent): void => {
      if (this.dragging) return;
      this.dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent): void => {
      if (this.dragging?.id !== event.pointerId) return;
      const dx = event.clientX - this.dragging.x;
      const dy = event.clientY - this.dragging.y;
      this.dragging.x = event.clientX;
      this.dragging.y = event.clientY;
      if (this.phase === 'drone') {
        this.drone.yaw += dx * 0.0042;
        this.drone.pitch = clamp(this.drone.pitch + dy * 0.0036, -1.25, 0.6);
      } else if (this.phase === 'ride') {
        this.orbitYaw = clamp(this.orbitYaw + dx * 0.006, -Math.PI, Math.PI);
        this.orbitPitch = clamp(this.orbitPitch + dy * 0.004, -0.35, 0.8);
      }
    };
    const up = (event: PointerEvent): void => {
      if (this.dragging?.id === event.pointerId) this.dragging = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    this.teardown.push(() => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    });
  }

  // ---------------------------------------------------------------------- gameplay

  private spawnAt(landmark: PortoLandmark): ScooterState {
    return createScooterState({ x: landmark.x, z: landmark.z, heading: landmark.spawnHeading, deck: landmark.deck });
  }

  /** Put the scooter somewhere new, keeping the odometer running. */
  private place(next: ScooterState, stop: boolean): void {
    const { distance, recoveries } = this.state;
    this.state = { ...next, distance, recoveries, speed: stop ? 0 : this.state.speed };
    this.previous = this.state;
    this.shown = this.state;
    this.accumulator = 0;
    this.chaseYaw = this.state.heading;
    this.chaseY = this.state.y;
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.chaseDistance = 5.6;
  }

  private checkDiscoveries(): void {
    const { x, y, z } = this.state;
    for (const landmark of PORTO_LANDMARKS) {
      if (this.discovered.has(landmark.id)) continue;
      if (Math.hypot(landmark.x - x, landmark.z - z) > DISCOVER_RADIUS) continue;
      const surface = sampleRideSurface(landmark.x, landmark.z, landmark.deck === 'upper_bridge' ? BRIDGE.upperY : 0);
      if (Math.abs(surface.height - y) > 6) continue;
      this.discovered.add(landmark.id);
      this.world.setDiscovered(this.discovered);
      soundEngine.playDiscoveryChime();
      this.events.onDiscover(landmark);
      this.discoveryDelay = 1;
      return;
    }
  }

  private updateDelivery(dt: number): void {
    const { delivery } = this;
    if (delivery.status !== 'active' || !delivery.targetId) return;
    const elapsedSec = delivery.elapsedSec + dt;
    const stop = getLandmark(delivery.targetId);
    const height = sampleRideSurface(stop.x, stop.z, 0).height;
    const reached =
      Math.hypot(stop.x - this.state.x, stop.z - this.state.z) < DELIVERY_RADIUS && Math.abs(height - this.state.y) < 6;
    if (!reached) {
      this.delivery = { ...delivery, elapsedSec };
      return;
    }
    const stopIndex = delivery.stopIndex + 1;
    if (stopIndex < DELIVERY_ROUTE.length) {
      this.delivery = { ...delivery, elapsedSec, stopIndex, targetId: DELIVERY_ROUTE[stopIndex] ?? null };
      soundEngine.playDiscoveryChime();
    } else {
      const isNewBest = this.bestTime === null || elapsedSec < this.bestTime;
      if (isNewBest) this.bestTime = elapsedSec;
      this.delivery = { ...delivery, status: 'complete', stopIndex, elapsedSec, targetId: null, lastTimeSec: elapsedSec, isNewBest };
      soundEngine.playDeliveryComplete();
      this.events.onDeliveryComplete(elapsedSec);
    }
    this.syncTarget();
    this.emitHud();
  }

  private flushDistance(minimumMetres: number): void {
    const metres = this.state.distance - this.reportedDistance;
    if (metres < Math.max(minimumMetres, 1)) return;
    this.reportedDistance = this.state.distance;
    this.events.onDistance(metres / 1000);
  }

  // ----------------------------------------------------------------- delivery guides

  private buildTarget(): THREE.Group {
    const group = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: '#ffc85a', emissive: '#ffae2e', emissiveIntensity: 1.5, roughness: 0.4 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.2, 10, 56).rotateX(Math.PI / 2), gold);
    ring.position.y = 0.5;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.4, 26, 40, 1, true).translate(0, 13, 0),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: 'varying float vY; void main() { vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying float vY; void main() { gl_FragColor = vec4(1.0, 0.72, 0.25, pow(1.0 - vY, 2.0) * 0.42); }',
      }),
    );
    // A giant pastel de nata floats over the drop-off.
    const nata = new THREE.Group();
    const crust = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.72, 0.62, 18), new THREE.MeshStandardMaterial({ color: '#d99a4a', roughness: 0.75 }));
    const custard = new THREE.Mesh(new THREE.SphereGeometry(0.88, 18, 8).scale(1, 0.24, 1), new THREE.MeshStandardMaterial({ color: '#ffd45e', roughness: 0.35, emissive: '#7a4a00', emissiveIntensity: 0.35 }));
    custard.position.y = 0.29;
    nata.add(crust, custard);
    for (const [x, z, r] of [
      [0.3, 0.2, 0.2],
      [-0.28, 0.3, 0.14],
      [-0.1, -0.35, 0.18],
    ] as const) {
      const spot = new THREE.Mesh(new THREE.CircleGeometry(r, 10).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7a3c12' }));
      spot.position.set(x, 0.5, z);
      nata.add(spot);
    }
    nata.name = 'nata';
    nata.position.y = 4.2;
    ring.name = 'ring';
    group.add(ring, beam, nata);
    return group;
  }

  private buildArrow(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.5);
    shape.lineTo(0.34, -0.12);
    shape.lineTo(0.13, -0.06);
    shape.lineTo(0.13, -0.42);
    shape.lineTo(-0.13, -0.42);
    shape.lineTo(-0.13, -0.06);
    shape.lineTo(-0.34, -0.12);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
    geometry.rotateX(Math.PI / 2); // tip looks down +z
    const arrow = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color: '#ffc85a', emissive: '#ff9d1e', emissiveIntensity: 0.9, roughness: 0.35 }),
    );
    arrow.visible = false;
    return arrow;
  }

  private syncTarget(): void {
    const id = this.delivery.status === 'active' ? this.delivery.targetId : null;
    this.target.visible = id !== null;
    this.arrow.visible = id !== null;
    if (!id) return;
    const { x, z } = getLandmark(id);
    this.target.position.set(x, sampleRideSurface(x, z, 0).height, z);
  }

  private updateGuides(dt: number): void {
    if (!this.target.visible) return;
    for (const child of this.target.children) {
      if (child.name === 'nata') {
        child.rotation.y += dt * 1.4;
        child.position.y = 4.2 + Math.sin(this.elapsed * 2) * 0.3;
      } else if (child.name === 'ring') child.scale.setScalar(1 + 0.05 * Math.sin(this.elapsed * 4));
    }
    this.arrow.visible = this.phase === 'ride' && this.cameraMode === 'chase' && this.blend.duration === 0;
    this.arrow.position.set(this.shown.x, this.shown.y + 2.65 + Math.sin(this.elapsed * 3) * 0.05, this.shown.z);
    const want = Math.atan2(this.target.position.x - this.shown.x, this.target.position.z - this.shown.z);
    this.arrow.rotation.y += angleDelta(this.arrow.rotation.y, want) * (1 - Math.exp(-10 * dt));
  }

  // --------------------------------------------------------------------------- output

  private emitHud(): void {
    const riding = this.phase === 'ride';
    const at = riding ? this.state : this.camera.position;
    this.camera.getWorldDirection(this.scratch);
    const viewYaw = Math.atan2(this.scratch.x, this.scratch.z);
    const targetId = this.delivery.status === 'active' ? this.delivery.targetId : null;
    const target = targetId ? getLandmark(targetId) : null;
    this.events.onHud({
      phase: this.phase,
      cameraMode: riding ? this.cameraMode : 'flyover',
      mood: this.mood,
      speedKmh: riding ? kmh(this.state.speed) : this.droneVelocity.length() * 3.6,
      elevationM: Math.max(0, at.y),
      district: districtAt(at.x, at.z, riding ? this.state.deck : 'ground'),
      boosting: riding && this.controls.boost && this.state.speed > 2,
      x: at.x,
      z: at.z,
      heading: riding ? this.state.heading : viewYaw,
      discovered: [...this.discovered],
      delivery: this.delivery,
      targetDistanceM: target ? Math.hypot(target.x - at.x, target.z - at.z) : null,
      targetBearing: target ? -angleDelta(viewYaw, Math.atan2(target.x - at.x, target.z - at.z)) : null,
    });
  }

  private resize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality.maxDpr) * this.resolution);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Trade pixels for frames when a device cannot keep up; never oscillates back. */
  private adaptResolution(rawDt: number): void {
    if (this.frame < 90 || rawDt > 0.25 || this.resolution <= 0.62) return;
    this.slowFrames = rawDt > 1 / 42 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
    if (this.slowFrames < 80) return;
    this.slowFrames = 0;
    this.resolution *= 0.86;
    this.resize();
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
