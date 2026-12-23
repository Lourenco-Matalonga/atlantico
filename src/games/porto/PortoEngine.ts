/** Runs Porto: the streamed city, the game in it, the cameras, the drone and the sound. */
import { soundEngine } from '../../shared/audio';
import type { ResolvedQuality } from '../../shared/types';
import { keepOnDeck, rideSurface } from './bridges';
import {
  RideCameraRig,
  blendPose,
  dragDrone,
  droneMoved,
  dronePose,
  fittingPose,
  fovForAspect,
  introPose,
  steadyDrone,
  type CameraPose,
  type RigId,
  type Sightline,
  type Subject,
} from './cameraRig';
import { CityWorker } from './cityWorker';
import { EYES } from './cockpit';
import { DemLoader } from './demLoader';
import { bearingBetween, clamp, clampToPorto, createScooter, damp, kmh, metersBetween, travel, trustedElevation, type GeoScooterState, type Obstruction } from './geoPhysics';
import { findDiscovery, getDistrictName, getPlace } from './landmarks';
import type { NamedStreet } from './osmTiles';
import { CityStream, type StreamBudget } from './osmTileStream';
import { Pedestrians } from './pedestrians';
import { Sandbox, type SandboxEvent } from './sandbox';
import { aspectFor } from './signals';
import type { SparkStyle } from './effects';
import { ROAD_LIFT_M } from './surfaceMap';
import type { GearId, LightingMood, LngLat, Look, MapStatus, PortoHudSnapshot, PortoLandmarkId, PortoPhase, PortoPlaceId, RideCamera, VehicleId } from './types';
import { clearOfVehicle, getVehicle, type MotorVoice } from './vehicles';
import { positionOf, type World } from './world';
import { WorldScene } from './worldScene';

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
  game: Sandbox;
  pose: CameraPose;
}

export interface PortoEngineOptions {
  container: HTMLElement;
  quality: ResolvedQuality;
  discovered: readonly PortoLandmarkId[];
  look: Look;
  cashEur: number;
  events: PortoEngineEvents;
  session?: PortoSession | null;
}

interface Budget extends StreamBudget {
  traffic: number;
  crowd: number;
  /** Texels along the side of one façade and one square of ground. */
  textures: { facades: number; ground: number };
}

const BUDGETS: Record<ResolvedQuality['tier'], Budget> = {
  low: { detailM: 210, skylineM: 1100, chunk: { cells: 128, coverSize: 128 }, blockCover: 256, traffic: 12, crowd: 18, textures: { facades: 256, ground: 256 } },
  medium: { detailM: 300, skylineM: 1600, chunk: { cells: 192, coverSize: 256 }, blockCover: 512, traffic: 14, crowd: 34, textures: { facades: 384, ground: 384 } },
  high: { detailM: 380, skylineM: 2200, chunk: { cells: 192, coverSize: 256 }, blockCover: 512, traffic: 16, crowd: 56, textures: { facades: 512, ground: 512 } },
};
/** Painted in a blink, shown until the real ones are ready. */
const FIRST_TEXTURES = { facades: 128, ground: 128 } as const;

const DISTANCE_CHUNK_M = 200;
const HUD_INTERVAL = 0.1;
const CITY_INTERVAL = 0.1;
const STREET_INTERVAL = 0.4;
const DISCOVERY_INTERVAL = 0.25;
const OFFLINE_AFTER_MS = 15_000;
const ROAD_SNAP_M = 90;
/** From further up than this, street furniture is too small to see, and so are the people. */
const DETAIL_VISIBLE_M = 650;
/** Travel further than this cuts to the new place instead of flying there. */
const FLIGHT_M = 900;
/** How long to wait for the streets of a new place before carrying on without them. */
const ARRIVAL_S = 16;
/** What must stand around the player before the haze lifts. */
const REVEAL_M = 70;
/** A press shorter and steadier than this is a shot, not a look around. */
const CLICK_MS = 260;
const CLICK_SLOP_PX = 6;
/** One click of the SMG is a burst this long. */
const BURST_S = 0.34;
const SHOT_HEARD_M = 55;
const CRASH_HEARD_M = 16;
const CHASE_CLEARS_M = 13;
/** Drivers look this far ahead for a light, and stop this far from the middle of its junction. */
const STOP_LOOK_M = 17;
const STOP_LINE_M = 10;
/** Streets paved with setts rather than asphalt, for the tyre rumble. */
const COBBLED = new Set(['Ribeira', 'Sé', 'Baixa / Aliados', 'Miragaia']);
/** What flies off each thing one can crash into, and what it sounds like. */
const CRASHES: Record<Obstruction, { sparks: readonly SparkStyle[]; thud: 'wood' | 'post' | 'stone' | 'water' }> = {
  tree: { sparks: ['bark', 'leaves'], thud: 'wood' },
  lamp: { sparks: ['metal', 'dust'], thud: 'post' },
  signal: { sparks: ['metal', 'dust'], thud: 'post' },
  post: { sparks: ['metal'], thud: 'post' },
  railing: { sparks: ['metal'], thud: 'post' },
  wall: { sparks: ['stone', 'dust', 'metal'], thud: 'stone' },
  pier: { sparks: ['stone', 'dust', 'metal'], thud: 'stone' },
  water: { sparks: ['splash'], thud: 'water' },
};
const NEXT_CAMERA: Record<RideCamera, RideCamera> = { chase: 'fpv', fpv: 'wide', wide: 'chase' };

interface Finger {
  x: number;
  y: number;
  startX: number;
  startY: number;
  startedAt: number;
  mouse: boolean;
  /** Turning and tilting rather than dragging. */
  turning: boolean;
}

export class PortoEngine {
  readonly controls: PortoControls = { throttle: 0, brake: 0, steer: 0, boost: false, handbrake: false, fire: false, turn: 0 };

  private readonly events: PortoEngineEvents;
  private readonly quality: ResolvedQuality;
  private readonly host: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly scene: WorldScene;
  private readonly dem = new DemLoader();
  private readonly builder = new CityWorker();
  private readonly city: CityStream;
  private readonly crowd: Pedestrians;
  private readonly world: World;
  private readonly rig = new RideCameraRig();
  private readonly teardown: (() => void)[] = [];

  private phase: PortoPhase;
  private camera: RideCamera;
  private mood: LightingMood;
  private readonly game: Sandbox;
  private readonly discovered: Set<PortoLandmarkId>;

  private status: MapStatus = 'loading';
  private street: string | null = null;
  private paused = false;
  private disposed = false;
  private raf = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private cityTimer = 0;
  private streetTimer = 0;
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
  /** Set down somewhere whose ground or streets have not arrived: everyone waits. */
  private arriving: { snap: boolean; leftS: number } | null = { snap: false, leftS: ARRIVAL_S };

  /** What the camera shows now, and the move in progress towards the live pose. */
  private pose: CameraPose;
  private blend: { from: CameraPose; time: number; duration: number; hump: number } | null = null;
  private drone: CameraPose;
  private droneStart: LngLat | null = null;
  private droneSpeed = 0;
  private readonly fingers = new Map<number, Finger>();
  private fov = 52;
  private slowFrames = 0;
  private frames = 0;
  private resolution = 1;

  constructor(options: PortoEngineOptions) {
    this.events = options.events;
    this.quality = options.quality;
    this.discovered = new Set(options.discovered);
    const budget = BUDGETS[this.quality.tier];

    const session = options.session ?? null;
    this.phase = session?.phase ?? 'intro';
    this.camera = session?.camera ?? 'chase';
    this.mood = session?.mood ?? 'golden';
    this.game = session?.game ?? new Sandbox({ start: spawnAt('ribeira'), look: options.look, cashEur: options.cashEur, trafficSize: budget.traffic });
    this.reportedDistance = this.game.pose.distanceM;
    this.pose = session?.pose ?? introPose(0);
    this.drone = this.pose;
    this.rig.snap(this.game.pose, this.rigId());

    this.host = document.createElement('div');
    this.host.className = 'porto-canvas';
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    this.host.append(this.canvas);
    options.container.append(this.host);
    this.veil(true);

    this.scene = new WorldScene(this.canvas, this.quality, budget.crowd, budget.skylineM);
    this.city = new CityStream(this.builder, this.dem, budget, this.scene);
    this.crowd = new Pedestrians(budget.crowd);
    this.world = {
      ground: this.groundUnder,
      obstacles: this.obstacles,
      sight: (from, to) => this.city.walls.clearView(from, to, 1.6, 1.6),
      redLight: this.redLight,
      crossing: (at, withinM) => this.city.crossings.near(at, withinM),
      walkerAhead: (at, headingDeg, lookM) => this.crowd.ahead(at, headingDeg, lookM),
      strike: (kind, pose) => this.crowd.strike(kind, pose),
      roads: this.city.roads,
      walks: this.city.walks,
      random: Math.random,
    };
    this.scene.setMood(this.mood);
    this.listen();
    this.resize();
    void this.paintTextures(budget.textures);
  }

  // -------------------------------------------------------------------- lifecycle

  start(): void {
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.tick);
    this.emitHud();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) soundEngine.updatePortoAudio({ speedKmh: 0, throttle: 0, isCobblestone: false, isFlying: this.phase !== 'ride', motor: this.motor(), siren: 0 });
  }

  exportSession(): PortoSession {
    return { phase: this.phase, camera: this.camera, mood: this.mood, game: this.game, pose: this.pose };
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
    this.city.dispose();
    this.builder.dispose();
    this.dem.dispose();
    this.scene.dispose();
    // Browsers allow a handful of live contexts; hand this one back now rather than at the next collection.
    this.scene.renderer.forceContextLoss();
    this.host.remove();
  }

  // ---------------------------------------------------------------------- actions

  setMood(mood: LightingMood): void {
    this.mood = mood;
    this.scene.setMood(mood);
    this.emitHud();
  }

  /** Glide down into the city: at Ribeira from the intro, under the crosshair if the drone moved. */
  dropIn(): void {
    if (this.phase === 'ride') return;
    if (this.phase === 'drone') {
      const { lng, lat, bearing } = this.pose;
      const moved = droneMoved(this.droneStart, [lng, lat]);
      this.droneStart = null;
      if (moved) this.setDown([lng, lat], bearing);
    }
    this.enterRide(this.phase === 'intro' ? 1.8 : 1.3, 0);
  }

  toggleDrone(): void {
    if (this.phase === 'drone') {
      this.dropIn();
      return;
    }
    const { pose } = this.game;
    this.droneStart = positionOf(pose);
    this.drone = dronePose({ ...this.pose, lng: pose.lng, lat: pose.lat, altitudeM: pose.elevationM });
    this.startBlend(1.1, 0);
    this.phase = 'drone';
    this.droneSpeed = 0;
    this.emitHud();
  }

  /** C: chase → first person → wide → chase. The drone has its own key. */
  cycleCamera(): void {
    if (this.phase === 'intro') {
      this.dropIn();
    } else if (this.phase === 'drone') {
      this.camera = 'chase';
      this.dropIn();
    } else {
      this.camera = NEXT_CAMERA[this.camera];
      this.startBlend(this.camera === 'fpv' ? 0.5 : 0.8, 0);
    }
    this.emitHud();
  }

  travelTo(id: PortoPlaceId): void {
    const { spawn, spawnBearing, elevationM } = getPlace(id);
    this.goTo(createScooter(spawn, spawnBearing, elevationM), false);
  }

  /** To any address: onto the nearest street, as soon as its streets are known. */
  travelToPoint(at: LngLat): void {
    const target = clampToPorto(at);
    this.goTo(createScooter(target, 0, this.dem.sampleElevation(...target) ?? this.game.pose.elevationM), true);
  }

  private goTo(state: GeoScooterState, snap: boolean): void {
    const distance = metersBetween([this.pose.lng, this.pose.lat], positionOf(state));
    this.place(state);
    this.arriving = { snap, leftS: ARRIVAL_S };
    if (distance < FLIGHT_M) {
      this.enterRide(clamp(1.2 + distance / 900, 1.4, 2.4), clamp(distance / 40, 1, 24));
      return;
    }
    // Too far to fly through a city that is not there yet: come down out of the haze.
    this.veil(true);
    this.pose = { ...this.pose, lng: state.lng, lat: state.lat, altitudeM: state.elevationM, distanceM: 90, pitch: 48, bearing: state.bearingDeg, roll: 0 };
    this.enterRide(2, 0);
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
    this.crowd.honk(positionOf(this.game.pose));
    if (this.motor() === 'scooter') soundEngine.playScooterHorn();
    else soundEngine.playCarHorn(1);
  }

  /** Lost in a courtyard? Back onto the nearest street at the current deck/ground height. */
  recover(): void {
    if (this.phase !== 'ride') return;
    const { bearingDeg, elevationM } = this.game.pose;
    this.game.nudgeTo(this.streetNear(positionOf(this.game.pose), bearingDeg, elevationM));
    this.reframe();
  }

  /** Every named street loaded so far, for the search box. */
  streetNames(): Iterable<NamedStreet> {
    return this.city.names();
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

    if (this.arriving) this.arrive(dt);
    const riding = this.phase === 'ride';
    if (!frozen && !this.arriving) {
      if (riding) this.simulate(dt);
      else this.game.stepAmbient(dt, this.world);
      const { traffic, police, car } = this.game;
      const vehicles = [...traffic.vehicles, ...police.cruisers].map(({ pose }) => pose);
      this.crowd.step(dt, { world: this.world, focus: this.game.pose, driving: riding && car !== null, viewBearing: this.pose.bearing, car: car?.kind ?? null, vehicles });
    }
    this.moveCamera(dt);
    this.draw(frozen ? 0 : dt, dt);
    for (const event of this.game.drainEvents()) this.react(event);
    this.frames += 1;

    this.cityTimer += dt;
    // The ground is levelled a few milliseconds at a time: keep at it until it is done.
    if (this.cityTimer >= CITY_INTERVAL || this.city.isWaiting) {
      this.updateCity(this.cityTimer);
      this.cityTimer = 0;
    }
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

  /** What the streets are loaded around, and what the shadows are sharpest near. */
  private centre(): LngLat {
    return this.phase === 'ride' ? positionOf(this.game.pose) : [this.pose.lng, this.pose.lat];
  }

  private updateCity(dt: number): void {
    const at = this.centre();
    this.city.update(at, this.pose.distanceM < DETAIL_VISIBLE_M);
    if (this.city.isReady) this.setStatus('ready');
    else if (this.city.isFailing) this.setStatus('offline');
    if (!this.arriving && this.host.dataset.veil !== undefined && this.city.isBuilt(at, REVEAL_M)) this.veil(false);
    this.streetTimer -= dt;
    if (this.streetTimer > 0) return;
    this.streetTimer = STREET_INTERVAL;
    const name = this.city.streetName(at);
    this.street = this.game.pose.elevationM > 40 ? (name?.replace('(tabuleiro inferior)', '(tabuleiro superior)') ?? null) : name;
  }

  private draw(dt: number, cameraDt: number): void {
    const riding = this.phase === 'ride';
    const { brake, steer, boost, handbrake } = this.controls;
    const { pose, onFoot } = this.game;
    const firstPerson = this.isFirstPerson();
    const wantedFov = fovForAspect(this.host.clientWidth / Math.max(1, this.host.clientHeight), firstPerson);
    this.fov = cameraDt === 0 ? wantedFov : damp(this.fov, wantedFov, 9, cameraDt);
    const focus = this.centre();
    this.scene.aim(this.pose, this.fov, focus, riding ? pose.elevationM : this.pose.altitudeM, this.elapsed, firstPerson ? { pose, driving: !onFoot } : null);
    this.scene.update(
      this.game,
      this.crowd.walkers,
      dt,
      {
        braking: riding && !onFoot && (brake > 0 || handbrake) && pose.speedMs > 0.2,
        boosting: riding && !onFoot && boost && pose.hopHeight === 0 && pose.speedMs > 2,
        steer: riding ? steer : 0,
        fitting: this.fitting !== null,
        firstPerson,
      },
      this.surfaceAt,
    );
    this.scene.render();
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
    // A chase clears the pavements as it passes.
    if (game.wanted.stars > 0 && Math.abs(pose.speedMs) > 9) this.crowd.scatter(positionOf(pose), CHASE_CLEARS_M);
    if (game.onFoot && pose.hopHeight === 0) {
      const steps = Math.floor(pose.distanceM / (pose.speedMs > 4 ? 1.75 : 0.9));
      if (steps !== this.steps && pose.speedMs > 0.5) soundEngine.playFootstep(pose.speedMs > 4);
      this.steps = steps;
    }

    if (pose.distanceM - this.reportedDistance >= DISTANCE_CHUNK_M) this.flushProgress();
    this.discoveryTimer -= dt;
    if (this.discoveryTimer > 0) return;
    this.discoveryTimer = DISCOVERY_INTERVAL;
    const found = findDiscovery(positionOf(pose), this.discovered);
    if (!found) return;
    // Quiet on purpose: a chime and the counter in the top bar, nothing over the road.
    this.discovered.add(found);
    soundEngine.playDiscoveryChime();
    this.events.onDiscover(found);
    this.emitHud();
  }

  /** Give what just happened in the game a sight and a sound. */
  private react(event: SandboxEvent): void {
    const { effects } = this.scene;
    switch (event.type) {
      case 'shot':
        this.crowd.scatter(event.from, SHOT_HEARD_M);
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
        this.crowd.scatter(event.at, CRASH_HEARD_M);
        this.crash(event);
        break;
      case 'scrape':
        effects.burst('scrape', event.at, event.elevationM + 0.55);
        soundEngine.playScrape();
        break;
      case 'struck':
        this.crowd.scatter(event.at, CRASH_HEARD_M);
        this.rig.jolt(event.strength * 0.5);
        soundEngine.playThud(event.strength, 'body');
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
        this.crowd.reset();
        // Up and over the roofs in between.
        this.startBlend(0.9, 3);
        break;
    }
  }

  /** Bodywork against something solid: seen, heard and felt. */
  private crash({ with: struck, at, elevationM, strength }: Extract<SandboxEvent, { type: 'impact' }>): void {
    const { effects } = this.scene;
    this.rig.jolt(strength);
    if (struck === 'vehicle') {
      effects.burst('metal', at, elevationM + 0.7, strength);
      soundEngine.playImpact(strength);
      return;
    }
    const { sparks, thud } = CRASHES[struck];
    for (const style of sparks) effects.burst(style, at, elevationM + (style === 'leaves' ? 3.4 : 0.6), strength);
    soundEngine.playThud(strength, thud);
    if (thud !== 'water' && strength > 0.35) soundEngine.playImpact(strength * 0.6);
  }

  // --------------------------------------------------------------------------- city

  /** The ground as it is drawn, or the bare hillside where nothing has been built yet. */
  private readonly surfaceAt = ([lng, lat]: LngLat): number | null => this.city.surface.at(lng, lat) ?? this.dem.sampleElevation(lng, lat);

  /** What wheels and feet stand on: graded streets, kerbs, pavements, open ground and bridge decks. Everyone asks here. */
  private readonly groundUnder = (lng: number, lat: number, nearElevationM: number): number | null => {
    const built = this.city.surface.at(lng, lat);
    if (built !== null) return rideSurface(lng, lat, nearElevationM, built);
    const bare = trustedElevation(this.dem.sampleElevation(lng, lat), nearElevationM);
    return rideSurface(lng, lat, nearElevationM, bare === null ? null : bare + ROAD_LIFT_M);
  };

  /** Height above the ground, for passing over a wall or under a bridge. */
  private aboveGround(at: LngLat, elevationM: number): number {
    return Math.max(0, elevationM - (this.surfaceAt(at) ?? elevationM));
  }

  /** Houses, trees, posts, railings and the river block the way, unless one is above them. */
  private readonly obstacles: World['obstacles'] = (from, to, elevationM, clearanceM) => {
    const railed = keepOnDeck(from, to, elevationM, clearanceM);
    if (railed) return railed;
    const above = this.aboveGround(from, elevationM);
    const past = this.city.walls.slide(from, to, above, clearanceM);
    // Little road bridges carry their streets across; everywhere else the shore is the end of the road.
    if (this.city.roads.nearest(past.at, 9)?.segment.bridge) return past;
    const dry = this.city.water.slide(from, past.at, above, clearanceM);
    return dry.kept < past.kept ? dry : { ...past, at: dry.at };
  };

  /** Around the player, whose own height counts: the roofs under a bridge hide nothing on it. */
  private readonly sightline: Sightline = (from, to, fromHeightM, toHeightM) => {
    const { pose } = this.game;
    const above = this.aboveGround(positionOf(pose), pose.elevationM);
    return this.city.walls.clearView(from, to, fromHeightM + above, toHeightM + above);
  };

  private readonly redLight = (at: LngLat, headingDeg: number): number | null => {
    const junction = this.city.signals.near(travel(at, headingDeg, STOP_LOOK_M), STOP_LOOK_M);
    if (!junction) return null;
    const line = metersBetween(at, junction.at) - STOP_LINE_M;
    const aspect = aspectFor(junction, headingDeg, this.elapsed);
    if (aspect === 'green' || line < 0 || (aspect === 'amber' && line < 7)) return null;
    return line;
  };

  private async paintTextures(size: Budget['textures']): Promise<void> {
    const painter = new CityWorker();
    this.teardown.push(() => painter.dispose());
    try {
      for (const ask of [FIRST_TEXTURES, size]) {
        const textures = await painter.run('textures', ask);
        if (this.disposed) return;
        this.scene.setTextures(textures);
      }
    } catch (error) {
      if (!this.disposed) console.warn('[porto] textures:', error);
    } finally {
      painter.dispose();
    }
  }

  /** Haze over the view while there is nothing behind it yet. The HUD stays clear. */
  private veil(on: boolean): void {
    this.host.toggleAttribute('data-veil', on);
  }

  private setStatus(status: MapStatus): void {
    if (this.status === status || (this.status === 'ready' && status !== 'offline')) return;
    this.status = status;
    this.emitHud();
  }

  // ----------------------------------------------------------------------- cameras

  private moveCamera(dt: number): void {
    if (this.phase === 'drone' && !this.blend) {
      this.flyDrone(dt);
      this.pose = this.drone;
      return;
    }
    const live =
      this.phase === 'intro'
        ? introPose(this.elapsed)
        : this.phase === 'drone'
          ? this.drone
          : this.fitting
            ? this.fittingRoom(this.fitting)
            : this.rig.follow(this.game.pose, this.rigId(), dt, this.subject(), this.cameraGround, this.sightline);
    if (!this.blend) {
      this.pose = live;
      return;
    }
    this.blend.time += dt;
    const t = Math.min(1, this.blend.time / this.blend.duration);
    this.pose = blendPose(this.blend.from, live, t, this.blend.hump);
    if (t >= 1) this.blend = null;
  }

  /** The camera keeps above the bridge it is on, too. */
  private readonly cameraGround = ([lng, lat]: LngLat): number | null => rideSurface(lng, lat, this.game.pose.elevationM - 1, this.surfaceAt([lng, lat]));

  private rigId(): RigId {
    return this.game.onFoot ? `foot-${this.camera}` : this.camera;
  }

  private subject(): Subject {
    const { car } = this.game;
    return { halfLengthM: car ? getVehicle(car.kind).halfLengthM : 0, eyes: EYES[car?.kind ?? 'foot'] };
  }

  /** Behind the player's own eyes, and done getting there. */
  private isFirstPerson(): boolean {
    return this.phase === 'ride' && this.camera === 'fpv' && !this.fitting && (!this.blend || this.blend.time > this.blend.duration * 0.82);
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
    return fittingPose(this.game.pose, panel, screen, past);
  }

  /** Keys glide the drone; drag, pinch and scroll move it directly. */
  private flyDrone(dt: number): void {
    const { throttle, brake, steer, boost, turn } = this.controls;
    const forward = throttle - brake;
    const wanted = Math.min(1, Math.hypot(forward, steer)) * (boost ? 2.2 : 1);
    this.droneSpeed = damp(this.droneSpeed, wanted, 6, dt);
    let next = this.drone;
    if (wanted > 0) {
      const heading = next.bearing + (Math.atan2(steer, forward) * 180) / Math.PI;
      const [lng, lat] = travel([next.lng, next.lat], heading, this.droneSpeed * clamp(next.distanceM, 60, 1600) * 0.75 * dt);
      next = { ...next, lng, lat };
    }
    const [lng, lat] = clampToPorto([next.lng, next.lat]);
    const ground = this.surfaceAt([lng, lat]) ?? next.altitudeM;
    this.drone = steadyDrone({ ...next, lng, lat, altitudeM: damp(next.altitudeM, ground, 3, dt), bearing: next.bearing + turn * 70 * dt });
  }

  private startBlend(duration: number, hump: number): void {
    this.blend = { from: this.pose, time: 0, duration, hump };
  }

  private enterRide(duration: number, hump: number): void {
    this.phase = 'ride';
    this.discoveryTimer = duration;
    this.startBlend(duration, hump);
    this.emitHud();
  }

  // ------------------------------------------------------------------------- places

  private place(next: GeoScooterState): void {
    this.game.moveTo(next);
    this.crowd.reset();
    this.rig.snap(this.game.pose, this.rigId());
  }

  /** Somewhere the player pointed at: the nearest street, now or once it has loaded. */
  private setDown(at: LngLat, bearing: number): void {
    const target = clampToPorto(at);
    const elevationM = this.dem.sampleElevation(...target) ?? this.pose.altitudeM;
    this.place(createScooter(target, bearing, elevationM));
    this.arriving = { snap: true, leftS: ARRIVAL_S };
  }

  /** Hold everyone still until there is ground, and a street if one was asked for. */
  private arrive(dt: number): void {
    const { arriving, game } = this;
    if (!arriving) return;
    arriving.leftS -= dt;
    const at = positionOf(game.pose);
    const ground = this.city.surface.at(...at) ?? (arriving.leftS > 0 ? null : this.dem.sampleElevation(...at));
    const street = arriving.snap && this.city.roads.nearest(at, ROAD_SNAP_M) !== null;
    if (arriving.leftS > 0 && (ground === null || (arriving.snap && !street))) return;
    this.arriving = null;
    const { bearingDeg, elevationM } = game.pose;
    if (arriving.snap) game.nudgeTo(this.streetNear(at, bearingDeg, ground ?? elevationM));
    else if (ground !== null) game.nudgeTo({ ...game.pose, elevationM: this.groundUnder(...at, elevationM) ?? ground });
    this.rig.snap(game.pose, this.rigId());
  }

  private streetNear(from: LngLat, bearing: number, referenceHeight: number): GeoScooterState {
    const target = this.city.water.ashore(clampToPorto(from), 400) ?? from;
    const spot = this.city.roads.nearest(target, ROAD_SNAP_M);
    if (!spot) return createScooter(target, bearing, this.groundUnder(...target, referenceHeight) ?? referenceHeight);
    const { bearingDeg: along, oneway } = spot.segment;
    const facing = oneway || Math.abs(((bearing - along + 540) % 360) - 180) <= 90 ? along : (along + 180) % 360;
    return createScooter(spot.at, facing, this.groundUnder(...spot.at, referenceHeight) ?? referenceHeight);
  }

  // ----------------------------------------------------------------------- plumbing

  private listen(): void {
    const offline = window.setTimeout(() => {
      if (this.status === 'loading') this.setStatus('offline');
    }, OFFLINE_AFTER_MS);
    const onLost = (event: Event): void => {
      event.preventDefault();
      if (!this.disposed) this.events.onContextLost();
    };
    this.canvas.addEventListener('webglcontextlost', onLost);
    const observer = new ResizeObserver(() => this.resize());
    observer.observe(this.host);
    this.teardown.push(() => {
      window.clearTimeout(offline);
      this.canvas.removeEventListener('webglcontextlost', onLost);
      observer.disconnect();
    });
    this.listenForFingers(this.host);
  }

  /** Riding: drag to look around, click to shoot. Flying: drag, turn, tilt and pinch the city. */
  private listenForFingers(target: HTMLElement): void {
    const { fingers } = this;
    const down = (event: PointerEvent): void => {
      if (this.phase === 'intro' || fingers.size >= (this.phase === 'drone' ? 2 : 1)) return;
      const { clientX: x, clientY: y, pointerType, button, ctrlKey } = event;
      fingers.set(event.pointerId, { x, y, startX: x, startY: y, startedAt: event.timeStamp, mouse: pointerType === 'mouse' && button === 0, turning: button === 2 || ctrlKey });
    };
    const move = (event: PointerEvent): void => {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      const dx = event.clientX - finger.x;
      const dy = event.clientY - finger.y;
      if (this.phase === 'ride') {
        this.rig.orbitBearing = clamp(this.rig.orbitBearing + dx * 0.3, -180, 180);
        this.rig.orbitPitch = clamp(this.rig.orbitPitch - dy * 0.18, -40, 14);
      } else if (this.phase === 'drone' && !this.blend) {
        this.steerDrone(event.pointerId, finger, dx, dy);
      }
      finger.x = event.clientX;
      finger.y = event.clientY;
    };
    const up = (event: PointerEvent): void => {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      fingers.delete(event.pointerId);
      const steady = Math.hypot(event.clientX - finger.startX, event.clientY - finger.startY) < CLICK_SLOP_PX;
      if (event.type !== 'pointerup' || !finger.mouse || !steady || event.timeStamp - finger.startedAt > CLICK_MS) return;
      if (this.phase === 'ride' && !this.paused) this.click = { bearing: this.bearingUnder(event), ageS: 0 };
    };
    const wheel = (event: WheelEvent): void => {
      if (this.phase !== 'drone' || this.blend) return;
      event.preventDefault();
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 32 : 1;
      this.drone = steadyDrone({ ...this.drone, distanceM: this.drone.distanceM * Math.exp(clamp(event.deltaY * lines, -240, 240) * 0.0016) });
    };
    const menu = (event: Event): void => event.preventDefault();
    target.addEventListener('pointerdown', down);
    target.addEventListener('wheel', wheel, { passive: false });
    target.addEventListener('contextmenu', menu);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    this.teardown.push(() => {
      target.removeEventListener('pointerdown', down);
      target.removeEventListener('wheel', wheel);
      target.removeEventListener('contextmenu', menu);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    });
  }

  private steerDrone(id: number, finger: Finger, dx: number, dy: number): void {
    const other = [...this.fingers].find(([key]) => key !== id)?.[1];
    if (!other) {
      this.drone = finger.turning ? steadyDrone({ ...this.drone, bearing: this.drone.bearing + dx * 0.3, pitch: this.drone.pitch - dy * 0.22 }) : dragDrone(this.drone, dx, dy, this.host.clientHeight, this.fov);
      return;
    }
    // Two fingers: spread to zoom, twist to turn, slide up and down together to tilt.
    const before = [finger.x - other.x, finger.y - other.y] as const;
    const after = [before[0] + dx, before[1] + dy] as const;
    const spread = Math.hypot(...before) / Math.max(20, Math.hypot(...after));
    const twist = Math.atan2(before[0] * after[1] - before[1] * after[0], before[0] * after[0] + before[1] * after[1]);
    const sideBySide = Math.abs(before[0]) > Math.abs(before[1]);
    this.drone = steadyDrone({
      ...this.drone,
      distanceM: this.drone.distanceM * clamp(spread, 0.8, 1.25),
      bearing: this.drone.bearing - (twist * 180) / Math.PI,
      pitch: this.drone.pitch - (sideBySide ? dy * 0.12 : 0),
    });
  }

  /** Compass bearing from the player to the spot under the pointer. */
  private bearingUnder({ clientX, clientY }: PointerEvent): number {
    const box = this.host.getBoundingClientRect();
    const { pose } = this.game;
    const spot = this.scene.groundUnder(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2, pose.elevationM + 1);
    return bearingBetween(positionOf(pose), spot);
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.host;
    if (clientWidth === 0 || clientHeight === 0) return;
    this.scene.resize(clientWidth, clientHeight, Math.min(window.devicePixelRatio || 1, this.quality.maxDpr) * this.resolution);
    // A resized canvas is blank until the next frame, which a paused game does not draw.
    if (this.paused) this.draw(0, 0);
  }

  /** Trade pixels for frames when a device cannot keep up; never oscillates back. */
  private adaptResolution(rawDt: number): void {
    if (this.frames < 240 || rawDt > 0.25 || this.resolution <= 0.62) return;
    this.slowFrames = rawDt > 1 / 40 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
    if (this.slowFrames < 90) return;
    this.slowFrames = 0;
    this.resolution *= 0.86;
    this.resize();
  }

  private emitHud(): void {
    const riding = this.phase === 'ride';
    const { pose } = this.game;
    const [lng, lat] = this.centre();
    const snapshot: PortoHudSnapshot = {
      ...this.game.hud(),
      phase: this.phase,
      camera: this.camera,
      mood: this.mood,
      status: this.status,
      speedKmh: riding ? Math.round(kmh(pose.speedMs)) : 0,
      elevationM: Math.round(Math.max(0, riding ? pose.elevationM : this.pose.altitudeM)),
      district: getDistrictName(lng, lat),
      street: this.street,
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
