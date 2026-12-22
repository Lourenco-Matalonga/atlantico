/** Runs Scooter Porto: the live map of the city, the game in it, the cameras, the drone and the sound. */
import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { soundEngine } from '../../shared/audio';
import type { ResolvedQuality } from '../../shared/types';
import { rideSurface } from './bridges';
import {
  RideCameraRig,
  blendPose,
  distanceForZoom,
  dronePose,
  fittingPose,
  fovForAspect,
  introPose,
  zoomForDistance,
  type CameraPose,
  type RigId,
  type Sightline,
} from './cameraRig';
import { CityBlocks } from './cityBlocks';
import { bearingBetween, clamp, clampToPorto, createScooter, kmh, metersBetween, travel, trustedElevation, type GeoScooterState } from './geoPhysics';
import { findDiscovery, getDistrictName, getPlace } from './landmarks';
import { BUILDINGS_LAYER, EXAGGERATION, STREETS_SOURCE, applyLook, buildPortoStyle } from './mapStyle';
import { nearestRoadSpot } from './roads';
import { Sandbox, type SandboxEvent } from './sandbox';
import { SceneLayer } from './sceneLayer';
import type {
  GearId,
  LightingMood,
  LngLat,
  Look,
  MapStatus,
  MapView,
  PortoHudSnapshot,
  PortoLandmarkId,
  PortoPhase,
  PortoPlaceId,
  RideCamera,
  VehicleId,
} from './types';
import { clearOfVehicle, getVehicle, type MotorVoice } from './vehicles';
import type { World } from './world';

setWorkerUrl(workerUrl);

export interface PortoControls {
  /** Driving: gas and brake. On foot and flying: forwards and back. 0..1 */
  throttle: number;
  brake: number;
  /** Driving: steer. On foot and flying: sideways. -1..1 */
  steer: number;
  /** Boost, sprint or fast flight. */
  boost: boolean;
  /** Handbrake in a car. */
  handbrake: boolean;
  fire: boolean;
  /** Drone only: spin the view, -1..1. */
  turn: number;
}

/** A line in the corner that comes and goes by itself. */
export interface PortoNotice {
  text: string;
  tone: 'good' | 'bad';
}

export interface PortoEngineEvents {
  onHud(snapshot: PortoHudSnapshot): void;
  onDiscover(id: PortoLandmarkId): void;
  /** Called with small increments (≈ 0.2 km), never per frame. */
  onDistance(km: number): void;
  onCash(totalEur: number): void;
  onNotice(notice: PortoNotice): void;
  /** The browser took the GPU away; the engine must be rebuilt from its session. */
  onContextLost(): void;
}

/** Everything needed to rebuild the engine (e.g. on a quality change) without losing the game. */
export interface PortoSession {
  phase: PortoPhase;
  camera: RideCamera;
  mood: LightingMood;
  view: MapView;
  game: Sandbox;
  pose: CameraPose;
}

export interface PortoEngineOptions {
  container: HTMLElement;
  quality: ResolvedQuality;
  touch: boolean;
  discovered: readonly PortoLandmarkId[];
  look: Look;
  cashEur: number;
  events: PortoEngineEvents;
  session?: PortoSession | null;
}

const DISTANCE_CHUNK_M = 200;
/** How far detailed façades reach; beyond it stand the plain extrusions. */
const FACADE_RADIUS_M = { low: 260, medium: 380, high: 520 } as const;
/** Eye distance past which façade detail is too small to see. */
const FACADE_MAX_EYE_M = 450;
const HUD_INTERVAL = 0.1;
const DISCOVERY_INTERVAL = 0.25;
const OFFLINE_AFTER_MS = 15_000;
const ROAD_SNAP_M = 90;
const TRAFFIC_SIZE = { low: 12, medium: 14, high: 16 } as const;
/** From further up than this, nobody can see the traffic move. */
const TRAFFIC_VISIBLE_M = 1200;
/** A press shorter and steadier than this is a shot, not a look around. */
const CLICK_MS = 260;
const CLICK_SLOP_PX = 6;
/** One click of the SMG is a burst this long. */
const BURST_S = 0.34;
/** Streets paved with calçada rather than asphalt, for the tyre rumble. */
const COBBLED = new Set(['Ribeira', 'Sé', 'Baixa / Aliados', 'Miragaia']);

export class PortoEngine {
  readonly controls: PortoControls = { throttle: 0, brake: 0, steer: 0, boost: false, handbrake: false, fire: false, turn: 0 };

  private readonly events: PortoEngineEvents;
  private readonly quality: ResolvedQuality;
  private readonly host: HTMLDivElement;
  private readonly map: MapLibreMap;
  private readonly city: CityBlocks;
  private readonly layer: SceneLayer;
  private readonly world: World;
  private readonly rig = new RideCameraRig();
  private readonly teardown: (() => void)[] = [];

  private phase: PortoPhase;
  private camera: RideCamera;
  private mood: LightingMood;
  private view: MapView;
  private readonly game: Sandbox;
  private readonly discovered: Set<PortoLandmarkId>;

  private status: MapStatus = 'loading';
  private styled = false;
  private paused = false;
  private disposed = false;
  private raf = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private discoveryTimer = 0;
  private lastHud = '';
  private jumpQueued = false;
  /** A mouse click waiting to become a shot. */
  private click: { bearing: number; ageS: number } | null = null;
  private steps = 0;
  /** Share of the screen under the wardrobe panel while it is open. */
  private fitting: { right: number; bottom: number } | null = null;
  private lastHonk = -1;
  private reportedDistance: number;

  /** What the camera shows now, and the move in progress towards the live pose. */
  private pose: CameraPose;
  private blend: { from: CameraPose; time: number; duration: number; hump: number } | null = null;
  private droneTarget: CameraPose;
  private droneStart: LngLat | null = null;
  private appliedPose = '';
  private droneSpeed = 0;
  private dragging: { id: number; x: number; y: number; startX: number; startY: number; startedAt: number; mouse: boolean } | null = null;
  private fov = 50;
  private slowFrames = 0;
  private frames = 0;
  private resolution = 1;

  constructor(options: PortoEngineOptions) {
    this.events = options.events;
    this.quality = options.quality;
    this.discovered = new Set(options.discovered);
    this.city = new CityBlocks(FACADE_RADIUS_M[this.quality.tier]);
    this.layer = new SceneLayer(this.city);
    this.world = {
      ground: this.groundUnder,
      obstacles: this.obstacles,
      sight: (from, to) => this.city.walls.clearView(from, to, 1.6, 1.6),
      roads: this.city.roads,
      random: Math.random,
    };

    const session = options.session ?? null;
    this.phase = session?.phase ?? 'intro';
    this.camera = session?.camera ?? 'chase';
    this.mood = session?.mood ?? 'golden';
    this.view = session?.view ?? 'satellite';
    this.game = session?.game ?? new Sandbox({ start: spawnAt('ribeira'), look: options.look, cashEur: options.cashEur, trafficSize: TRAFFIC_SIZE[this.quality.tier] });
    this.reportedDistance = this.game.pose.distanceM;
    this.pose = session?.pose ?? introPose(0);
    this.droneTarget = this.pose;
    this.rig.snap(this.game.pose, this.rigId());

    // MapLibre restyles its container, so give it one of its own.
    this.host = document.createElement('div');
    this.host.className = 'porto-map';
    options.container.appendChild(this.host);

    this.map = new MapLibreMap({
      container: this.host,
      style: buildPortoStyle(),
      center: [this.pose.lng, this.pose.lat],
      zoom: 16,
      pitch: this.pose.pitch,
      bearing: this.pose.bearing,
      minZoom: 10.5,
      maxZoom: 22,
      maxPitch: 82,
      maxBounds: [
        [-9.1, 40.85],
        [-8.2, 41.45],
      ],
      centerClampedToGround: false,
      canvasContextAttributes: { antialias: this.quality.antialias },
      pixelRatio: this.pixelRatio(),
      attributionControl: { compact: options.touch },
      fadeDuration: 150,
      refreshExpiredTiles: false,
      renderWorldCopies: false,
      keyboard: false,
      doubleClickZoom: false,
      boxZoom: false,
    });
    this.map.getCanvas().setAttribute('aria-hidden', 'true');
    this.map.getCanvas().tabIndex = -1;
    this.setGestures(this.phase === 'drone');
    this.listen();
    this.resize();
  }

  // -------------------------------------------------------------------- lifecycle

  start(): void {
    this.lastTime = performance.now();
    this.applyPose(this.pose);
    this.raf = requestAnimationFrame(this.tick);
    this.emitHud();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) soundEngine.updatePortoAudio({ speedKmh: 0, throttle: 0, isCobblestone: false, isFlying: this.phase !== 'ride', motor: this.motor(), siren: 0 });
  }

  exportSession(): PortoSession {
    return {
      phase: this.phase,
      camera: this.camera,
      mood: this.mood,
      view: this.view,
      game: this.game,
      pose: this.phase === 'drone' && !this.blend ? this.readPose() : this.pose,
    };
  }

  /** Flush any unreported metres ridden to storage (used on tab hide / unload). */
  flushProgress(): void {
    const { distanceM } = this.game.pose;
    const metres = distanceM - this.reportedDistance;
    if (metres < 1) return;
    this.reportedDistance = distanceM;
    this.events.onDistance(metres / 1000);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    for (const undo of this.teardown) undo();
    this.flushProgress();
    if (this.styled) {
      try {
        if (this.map.getStyle() && this.map.getLayer(this.layer.id)) {
          this.map.removeLayer(this.layer.id);
        }
      } catch {
        // On webglcontextlost MapLibre clears map.style before removeLayer runs.
      }
    }
    this.city.dispose();
    this.map.remove();
    this.host.remove();
  }

  // ---------------------------------------------------------------------- actions

  setMood(mood: LightingMood): void {
    this.mood = mood;
    this.restyle();
  }

  setView(view: MapView): void {
    this.view = view;
    this.restyle();
  }

  /** Glide down into the city: at Ribeira from the intro, under the crosshair if the drone moved. */
  dropIn(): void {
    if (this.phase === 'ride') return;
    if (this.phase === 'drone') {
      const { lng, lat, bearing } = this.readPose();
      const moved = this.droneStart ? metersBetween(this.droneStart, [lng, lat]) > 25 : true;
      this.droneStart = null;
      if (moved) this.place(this.streetNear([lng, lat], bearing, this.groundUnder(lng, lat, 0) ?? 0));
    }
    this.enterRide(this.phase === 'intro' ? 1.8 : 1.3, 0);
  }

  toggleDrone(): void {
    if (this.phase === 'drone') {
      this.dropIn();
      return;
    }
    this.pose = this.blend ? this.pose : this.readPose();
    this.droneStart = [this.game.pose.lng, this.game.pose.lat];
    this.droneTarget = dronePose(this.pose);
    this.startBlend(1.1, 0);
    this.phase = 'drone';
    this.droneSpeed = 0;
    this.emitHud();
  }

  /** C: chase → wide → drone → chase. */
  cycleCamera(): void {
    if (this.phase === 'intro') {
      this.dropIn();
    } else if (this.phase === 'drone') {
      this.camera = 'chase';
      this.dropIn();
    } else if (this.camera === 'chase') {
      this.camera = 'wide';
      this.startBlend(0.9, 0);
    } else {
      this.toggleDrone();
    }
    this.emitHud();
  }

  travelTo(id: PortoPlaceId): void {
    const from: LngLat = [this.pose.lng, this.pose.lat];
    if (this.phase === 'drone' && !this.blend) this.pose = this.readPose();
    this.place(spawnAt(id));
    const distance = metersBetween(from, [this.game.pose.lng, this.game.pose.lat]);
    this.enterRide(clamp(1.2 + distance / 2600, 1.4, 3), clamp(distance / 60, 1, 60));
  }

  jump(): void {
    if (this.phase === 'ride') this.jumpQueued = true;
  }

  /** In or out of a vehicle. */
  toggleVehicle(): void {
    if (this.phase !== 'ride') return;
    const wasOnFoot = this.game.onFoot;
    this.game.toggleVehicle(this.world);
    if (this.game.onFoot !== wasOnFoot) this.reframe();
  }

  summon(id: VehicleId): void {
    this.game.summon(id);
    if (this.phase === 'ride') this.reframe();
    else this.dropIn();
  }

  selectGear(id: GearId): void {
    this.game.selectGear(id);
    this.emitHud();
  }

  cycleGear(): void {
    this.game.cycleGear();
    this.emitHud();
  }

  rob(): void {
    if (this.phase === 'ride') this.game.rob();
  }

  wear(look: Look): void {
    this.game.wear(look);
    if (this.styled) this.drawScene(0);
  }

  /** Step into the fitting room while the wardrobe is open, or back out of it. */
  setFitting(panel: { right: number; bottom: number } | null): void {
    if (this.phase !== 'ride' || (panel === null) === (this.fitting === null)) return;
    this.fitting = panel;
    this.startBlend(0.55, 0);
  }

  honk(): void {
    if (this.game.onFoot || this.elapsed - this.lastHonk < 0.25) return;
    this.lastHonk = this.elapsed;
    if (this.motor() === 'scooter') soundEngine.playScooterHorn();
    else soundEngine.playCarHorn(1);
  }

  /** Lost in a courtyard? Back onto the nearest street at the current deck/ground height. */
  recover(): void {
    if (this.phase !== 'ride') return;
    const { lng, lat, bearingDeg, elevationM } = this.game.pose;
    this.game.nudgeTo(this.streetNear([lng, lat], bearingDeg, elevationM));
    this.reframe();
  }

  // ------------------------------------------------------------------- frame loop

  private readonly tick = (now: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    const raw = (now - this.lastTime) / 1000;
    this.lastTime = now;
    // Trying on clothes: the city holds its breath, the camera does not.
    const frozen = this.paused;
    if (frozen && !this.fitting) return;
    const dt = clamp(raw, 0, 0.1);
    this.elapsed += dt;
    this.adaptResolution(raw);

    const riding = this.phase === 'ride';
    if (riding && !frozen) this.simulate(dt);
    this.moveCamera(dt);
    if (riding) {
      this.drawScene(dt);
    } else if (this.phase === 'drone' && this.eyeDistance() < TRAFFIC_VISIBLE_M) {
      this.game.stepAmbient(dt, this.world);
      this.drawScene(dt);
    }
    for (const event of this.game.drainEvents()) this.react(event);
    this.updateCity();
    this.frames += 1;

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = HUD_INTERVAL;
      this.emitHud();
      if (!frozen) this.updateAudio();
    }
  };

  private updateAudio(): void {
    const riding = this.phase === 'ride';
    const { pose } = this.game;
    soundEngine.updatePortoAudio({
      speedKmh: riding ? kmh(pose.speedMs) : this.droneSpeed * 40,
      throttle: riding ? (this.controls.boost ? 1 : this.controls.throttle) : 0,
      isCobblestone: riding && !this.game.onFoot && pose.hopHeight === 0 && COBBLED.has(getDistrictName(pose.lng, pose.lat)),
      isFlying: !riding,
      motor: this.motor(),
      siren: riding ? this.game.sirenLevel() : 0,
    });
  }

  private motor(): MotorVoice | 'none' {
    const { car } = this.game;
    return car ? getVehicle(car.kind).voice : 'none';
  }

  /** How far the camera is from what it looks at, metres. */
  private eyeDistance(): number {
    return distanceForZoom(this.map.getZoom(), this.game.pose.lat, this.host.clientHeight || 1, this.fov);
  }

  private updateCity(): void {
    if (!this.styled || this.phase === 'intro') return;
    const drone = this.phase === 'drone';
    const eyeM = drone ? this.eyeDistance() : 0;
    this.city.group.visible = this.view === 'satellite' && eyeM < FACADE_MAX_EYE_M;
    if (eyeM >= FACADE_MAX_EYE_M) return;
    const { lng, lat } = drone ? this.map.getCenter() : this.game.pose;
    if (this.city.update([lng, lat], this.drawnGround)) this.map.triggerRepaint();
  }

  private drawScene(dt: number): void {
    const riding = this.phase === 'ride';
    const { brake, steer, boost, handbrake } = this.controls;
    const { pose, onFoot } = this.game;
    this.layer.update(
      this.game,
      dt,
      {
        braking: riding && !onFoot && (brake > 0 || handbrake) && pose.speedMs > 0.2,
        boosting: riding && !onFoot && boost && pose.hopHeight === 0 && pose.speedMs > 2,
        steer: riding ? steer : 0,
        fitting: this.fitting !== null,
      },
      this.drawnGround,
    );
    this.map.triggerRepaint();
  }

  private simulate(dt: number): void {
    const { game, controls } = this;
    const { throttle, brake, steer, boost, handbrake, fire } = controls;
    const { click } = this;
    game.step(
      dt,
      { throttle, brake, steer, boost, jump: this.jumpQueued, handbrake, fire: fire || click !== null, aimBearing: click?.bearing ?? null, viewBearing: this.rig.viewBearing },
      this.world,
    );
    this.jumpQueued = false;
    if (click) {
      click.ageS += dt;
      if (click.ageS > BURST_S || (game.gear !== 'smg' && game.sinceShotS === 0)) this.click = null;
    }

    const { pose } = game;
    if (game.onFoot && pose.hopHeight === 0) {
      const steps = Math.floor(pose.distanceM / (pose.speedMs > 4 ? 1.75 : 0.9));
      if (steps !== this.steps && pose.speedMs > 0.5) soundEngine.playFootstep(pose.speedMs > 4);
      this.steps = steps;
    }

    if (pose.distanceM - this.reportedDistance >= DISTANCE_CHUNK_M) this.flushProgress();
    this.discoveryTimer -= dt;
    if (this.discoveryTimer > 0) return;
    this.discoveryTimer = DISCOVERY_INTERVAL;
    const found = findDiscovery([pose.lng, pose.lat], this.discovered);
    if (!found) return;
    // Quiet on purpose: a chime and the counter in the top bar, nothing over the road.
    this.discovered.add(found);
    soundEngine.playDiscoveryChime();
    this.events.onDiscover(found);
    this.emitHud();
  }

  /** Give what just happened in the game a sight and a sound. */
  private react(event: SandboxEvent): void {
    const { effects } = this.layer;
    switch (event.type) {
      case 'shot':
        effects.tracer(event.gear, event.from, event.to, event.fromM, event.toM);
        if (event.hit) effects.burst(event.gear === 'emp' ? 'emp' : event.hit === 'wall' ? 'stone' : 'metal', event.to, event.toM);
        if (event.gear === 'emp') {
          soundEngine.playEmpBlast();
          if (event.hit) effects.shockwave(event.to, event.toM);
        } else {
          soundEngine.playGunshot(event.gear === 'smg' ? 'smg' : 'pistol');
        }
        break;
      case 'stalled':
        effects.burst(event.emp ? 'emp' : 'metal', event.at, event.elevationM + 1.2, 1);
        break;
      case 'impact':
        effects.burst('metal', event.at, event.elevationM + 0.7, event.strength);
        soundEngine.playImpact(event.strength);
        break;
      case 'honk':
        soundEngine.playCarHorn(clamp(1 - event.distanceM / 60, 0, 1));
        break;
      case 'entered':
      case 'exited':
        soundEngine.playCarDoor();
        break;
      case 'robbing':
        soundEngine.playVaultDrill();
        break;
      case 'robbed': {
        const { lng, lat, elevationM } = this.game.pose;
        effects.burst('cash', [lng, lat], elevationM + 1.4);
        soundEngine.playVaultCrack();
        this.events.onNotice({ text: `+€${event.amountEur.toLocaleString('en-GB')}`, tone: 'good' });
        break;
      }
      case 'busted':
        soundEngine.playBusted();
        this.events.onNotice({ text: `Busted · -€${event.fineEur.toLocaleString('en-GB')}`, tone: 'bad' });
        break;
      case 'escaped':
        soundEngine.playDiscoveryChime();
        this.events.onNotice({ text: 'You lost them', tone: 'good' });
        break;
      case 'disguised':
        this.events.onNotice({ text: `New look · -${event.stars}★`, tone: 'good' });
        break;
      case 'cash':
        this.events.onCash(event.totalEur);
        break;
      case 'moved':
        this.rig.snap(this.game.pose, this.rigId());
        // Up and over the roofs in between.
        this.startBlend(0.9, 3);
        break;
    }
  }

  /** Terrain in true metres (MapLibre reports it exaggerated), with bridge decks on top. */
  private readonly groundUnder = (lng: number, lat: number, nearElevationM: number): number | null => {
    const drawn = this.styled ? this.map.queryTerrainElevation([lng, lat]) : null;
    const ground = trustedElevation(drawn === null ? null : drawn / EXAGGERATION, nearElevationM);
    return rideSurface(lng, lat, nearElevationM, ground);
  };

  /** Houses block the way unless one is on a bridge above them. */
  private readonly obstacles: World['obstacles'] = (from, to, elevationM, clearanceM) => {
    const ground = this.drawnGround(from);
    return this.city.walls.slide(from, to, ground === null ? 0 : elevationM - ground / EXAGGERATION, clearanceM);
  };

  private readonly sightline: Sightline = (from, to, fromHeightM, toHeightM) => this.city.walls.clearView(from, to, fromHeightM, toHeightM);

  private readonly drawnGround = ([lng, lat]: LngLat): number | null => (this.styled ? this.map.queryTerrainElevation([lng, lat]) : null);

  // ----------------------------------------------------------------------- cameras

  private moveCamera(dt: number): void {
    if (this.phase === 'drone' && !this.blend) {
      this.flyDrone(dt);
      return;
    }
    const live =
      this.phase === 'intro'
        ? introPose(this.elapsed)
        : this.phase === 'drone'
          ? this.droneTarget
          : this.fitting
            ? this.fittingRoom(this.fitting)
            : this.rig.follow(this.game.pose, this.rigId(), dt, EXAGGERATION, this.drawnGround, this.sightline);
    if (this.blend) {
      this.blend.time += dt;
      const t = Math.min(1, this.blend.time / this.blend.duration);
      this.pose = blendPose(this.blend.from, live, t, this.blend.hump);
      if (t >= 1) {
        this.blend = null;
        if (this.phase === 'drone') this.setGestures(true);
      }
    } else {
      this.pose = live;
    }
    this.applyPose(this.pose);
  }

  private rigId(): RigId {
    if (!this.game.onFoot) return this.camera;
    return this.camera === 'chase' ? 'foot' : 'foot-wide';
  }

  /** Ease into whatever the camera should show now. */
  private reframe(): void {
    this.startBlend(0.6, 0);
  }

  private fittingRoom(panel: { right: number; bottom: number }): CameraPose {
    const screen = { aspect: this.host.clientWidth / Math.max(1, this.host.clientHeight), fovDeg: this.fov };
    const parked = this.game.traffic.vehicles.filter(({ pose }) => metersBetween([pose.lng, pose.lat], [this.game.pose.lng, this.game.pose.lat]) < 16);
    // A van beside the player hides them as well as any house.
    const past: Sightline = (from, to, fromHeightM, toHeightM) =>
      parked.reduce((clear, { car, pose }) => Math.min(clear, clearOfVehicle(from, to, car.kind, pose)), this.sightline(from, to, fromHeightM, toHeightM));
    return fittingPose(this.game.pose, EXAGGERATION, panel, screen, past);
  }

  /** Keys glide the map; drag, pinch, tilt and scroll are MapLibre's own. */
  private flyDrone(dt: number): void {
    const { throttle, brake, steer, boost, turn } = this.controls;
    const forward = throttle - brake;
    const wanted = Math.min(1, Math.hypot(forward, steer)) * (boost ? 2.2 : 1);
    this.droneSpeed += (wanted - this.droneSpeed) * (1 - Math.exp(-6 * dt));
    if (wanted === 0 && turn === 0) return;
    const pose = this.readPose();
    const heading = pose.bearing + (Math.atan2(steer, forward) * 180) / Math.PI;
    const metres = wanted === 0 ? 0 : this.droneSpeed * clamp(pose.distanceM, 60, 4000) * 0.75 * dt;
    const [lng, lat] = travel([pose.lng, pose.lat], heading, metres);
    this.map.jumpTo({ center: [lng, lat], bearing: pose.bearing + turn * 70 * dt });
  }

  private applyPose(pose: CameraPose): void {
    const { lng, lat, altitudeM, distanceM, pitch, bearing } = pose;
    const h = this.host.clientHeight || 1;
    const key = `${lng.toFixed(8)} ${lat.toFixed(8)} ${altitudeM.toFixed(3)} ${distanceM.toFixed(2)} ${pitch.toFixed(3)} ${bearing.toFixed(3)} ${this.fov} ${h}`;
    if (key === this.appliedPose) return;
    this.appliedPose = key;
    this.map.jumpTo({
      center: [lng, lat],
      elevation: altitudeM,
      zoom: zoomForDistance(distanceM, lat, h, this.fov),
      pitch,
      bearing,
    });
  }

  private readPose(): CameraPose {
    const { lng, lat } = this.map.getCenter();
    return {
      lng,
      lat,
      altitudeM: this.map.getCenterElevation(),
      distanceM: distanceForZoom(this.map.getZoom(), lat, this.host.clientHeight || 1, this.fov),
      pitch: this.map.getPitch(),
      bearing: this.map.getBearing(),
    };
  }

  private startBlend(duration: number, hump: number): void {
    this.blend = { from: this.pose, time: 0, duration, hump };
  }

  private enterRide(duration: number, hump: number): void {
    if (this.phase === 'drone' && !this.blend) this.pose = this.readPose();
    this.setGestures(false);
    this.appliedPose = '';
    this.foldAttribution();
    this.phase = 'ride';
    this.discoveryTimer = duration;
    this.startBlend(duration, hump);
    this.emitHud();
  }

  /** On touch the credits start open; fold them to their (i) button before the road needs the room. */
  private foldAttribution(): void {
    const credits = this.host.querySelector('.maplibregl-ctrl-attrib.maplibregl-compact');
    credits?.classList.remove('maplibregl-compact-show');
    credits?.removeAttribute('open');
  }

  /** Native map navigation belongs to the drone; everywhere else the engine owns the camera. */
  private setGestures(on: boolean): void {
    const { map } = this;
    for (const handler of [map.dragPan, map.dragRotate, map.scrollZoom, map.touchZoomRotate, map.touchPitch]) {
      if (on) handler.enable();
      else handler.disable();
    }
    map.setCenterClampedToGround(on);
  }

  // ------------------------------------------------------------------------- places

  private place(next: GeoScooterState): void {
    this.game.moveTo(next);
    this.rig.snap(this.game.pose, this.rigId());
    this.drawScene(0);
  }

  private streetNear(from: LngLat, bearing: number, referenceHeight = this.game.pose.elevationM): GeoScooterState {
    const target = clampToPorto(from);
    const streets: LngLat[][] = [];
    if (this.styled) {
      const features = this.map.querySourceFeatures(STREETS_SOURCE, {
        sourceLayer: 'transportation',
        filter: ['all', ['match', ['get', 'class'], ['primary', 'secondary', 'tertiary', 'minor', 'service', 'path', 'trunk'], true, false], ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'subclass'], 'steps']],
      });
      for (const { geometry } of features) {
        if (geometry.type === 'LineString') streets.push(toPath(geometry.coordinates));
        else if (geometry.type === 'MultiLineString') streets.push(...geometry.coordinates.map(toPath));
      }
    }
    const spot = nearestRoadSpot(target, bearing, streets, ROAD_SNAP_M) ?? { at: target, bearingDeg: bearing };
    const ground = this.groundUnder(...spot.at, 0);
    const height = rideSurface(spot.at[0], spot.at[1], referenceHeight, ground);
    return createScooter(spot.at, spot.bearingDeg, height ?? this.game.pose.elevationM);
  }

  // ----------------------------------------------------------------------- plumbing

  private restyle(): void {
    if (this.styled) {
      applyLook(this.map, this.view, this.mood);
      this.layer.setMood(this.mood);
      this.drawScene(0);
    }
    this.emitHud();
  }

  private listen(): void {
    const { map } = this;
    map.on('style.load', () => {
      this.styled = true;
      map.addLayer(this.layer, BUILDINGS_LAYER);
      this.restyle();
    });
    const setStatus = (status: MapStatus): void => {
      if (this.status === status) return;
      this.status = status;
      this.emitHud();
    };
    const offline = window.setTimeout(() => {
      if (this.status === 'loading') setStatus('offline');
    }, OFFLINE_AFTER_MS);
    map.on('data', (event) => {
      // First imagery or vector map tile on the ground: works in both Satellite 3D and Map 3D.
      if (
        event.dataType === 'source' &&
        'sourceId' in event &&
        (event.sourceId === 'satellite' || event.sourceId === STREETS_SOURCE) &&
        'tile' in event &&
        event.tile
      ) {
        setStatus('ready');
      }
    });
    map.once('idle', () => setStatus('ready'));
    // Tiles fail now and then on mobile networks and MapLibre keeps the coarser one on
    // screen, so a failed request is worth a note, not an interruption.
    map.on('error', ({ error }) => console.warn('[porto] map:', error.message));
    map.on('webglcontextlost', () => {
      if (!this.disposed) this.events.onContextLost();
    });

    const observer = new ResizeObserver(() => this.resize());
    observer.observe(this.host);
    this.teardown.push(() => {
      window.clearTimeout(offline);
      observer.disconnect();
    });
    this.listenForDrag(map.getCanvasContainer());
  }

  /** Drag to look around; a quick mouse click shoots at what is under it. */
  private listenForDrag(target: HTMLElement): void {
    const down = (event: PointerEvent): void => {
      if (this.dragging || this.phase !== 'ride') return;
      this.dragging = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        startX: event.clientX,
        startY: event.clientY,
        startedAt: event.timeStamp,
        mouse: event.pointerType === 'mouse' && event.button === 0,
      };
    };
    const move = (event: PointerEvent): void => {
      const { dragging, rig } = this;
      if (dragging?.id !== event.pointerId || this.phase !== 'ride') return;
      rig.orbitBearing = clamp(rig.orbitBearing + (event.clientX - dragging.x) * 0.3, -180, 180);
      rig.orbitPitch = clamp(rig.orbitPitch - (event.clientY - dragging.y) * 0.18, -40, 8);
      dragging.x = event.clientX;
      dragging.y = event.clientY;
    };
    const up = (event: PointerEvent): void => {
      const { dragging } = this;
      if (dragging?.id !== event.pointerId) return;
      this.dragging = null;
      const steady = Math.hypot(event.clientX - dragging.startX, event.clientY - dragging.startY) < CLICK_SLOP_PX;
      if (event.type !== 'pointerup' || !dragging.mouse || !steady || event.timeStamp - dragging.startedAt > CLICK_MS) return;
      if (this.phase === 'ride' && !this.paused) this.click = { bearing: this.bearingUnder(event), ageS: 0 };
    };
    target.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    this.teardown.push(() => {
      target.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    });
  }

  /** Compass bearing from the player to the spot on the ground under the pointer. */
  private bearingUnder({ clientX, clientY }: PointerEvent): number {
    const box = this.host.getBoundingClientRect();
    const { lng, lat } = this.map.unproject([clientX - box.left, clientY - box.top]);
    const { pose } = this.game;
    return bearingBetween([pose.lng, pose.lat], [lng, lat]);
  }

  private resize(): void {
    this.fov = fovForAspect(this.host.clientWidth / Math.max(1, this.host.clientHeight));
    this.map.setVerticalFieldOfView(this.fov);
  }

  private pixelRatio(): number {
    return Math.min(window.devicePixelRatio || 1, this.quality.maxDpr) * this.resolution;
  }

  /** Trade pixels for frames when a device cannot keep up; never oscillates back. */
  private adaptResolution(rawDt: number): void {
    if (this.frames < 240 || rawDt > 0.25 || this.resolution <= 0.62) return;
    this.slowFrames = rawDt > 1 / 40 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
    if (this.slowFrames < 90) return;
    this.slowFrames = 0;
    this.resolution *= 0.86;
    this.map.setPixelRatio(this.pixelRatio());
  }

  private emitHud(): void {
    const riding = this.phase === 'ride';
    const { pose } = this.game;
    const center = riding ? pose : this.map.getCenter();
    const snapshot: PortoHudSnapshot = {
      ...this.game.hud(),
      phase: this.phase,
      camera: this.camera,
      mood: this.mood,
      view: this.view,
      status: this.status,
      speedKmh: riding ? Math.round(kmh(pose.speedMs)) : 0,
      elevationM: Math.round(Math.max(0, riding ? pose.elevationM : this.map.getCenterElevation() / EXAGGERATION)),
      district: getDistrictName(center.lng, center.lat),
      boosting: riding && !this.game.onFoot && this.controls.boost && pose.speedMs > 7,
      discovered: [...this.discovered],
    };
    // React only hears about it when something on screen would change.
    const key = JSON.stringify(snapshot);
    if (key === this.lastHud) return;
    this.lastHud = key;
    this.events.onHud(snapshot);
  }
}

function spawnAt(id: PortoPlaceId): GeoScooterState {
  const { spawn, spawnBearing, elevationM } = getPlace(id);
  return createScooter(spawn, spawnBearing, elevationM);
}

function toPath(positions: readonly (readonly number[])[]): LngLat[] {
  return positions.map(([lng = 0, lat = 0]) => [lng, lat]);
}
