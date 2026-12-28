/** Runs Porto: the streamed city, the game in it, the cameras, the drone and the sound. */
import { soundEngine } from '../../shared/audio';
import type { ResolvedQuality } from '../../shared/types';
import { arriveOnStreet } from './arrival';
import { rideSurface } from './bridges';
import {
  RideCameraRig,
  blendPose,
  clearOfGround,
  dragDrone,
  droneMoved,
  dronePose,
  overTheRoofs,
  fittingPose,
  fovForAspect,
  introPose,
  speedFov,
  steadyDrone,
  type CameraPose,
  type RigId,
  type Sightline,
  type Subject,
} from './cameraRig';
import { CityWorker } from './cityWorker';
import { CityWorld } from './cityWorld';
import { EYES } from './cockpit';
import { DemLoader, WATER_LEVEL_M } from './demLoader';
import { getGear } from './combat';
import { bearingBetween, bearingDelta, clamp, clampToPorto, createScooter, damp, kmh, metersBetween, shownKmh, travel, type GeoScooterState, type Obstruction } from './geoPhysics';
import { HEISTS } from './heists';
import type { Holdings } from './economy';
import { START, findDiscovery, getDistrictName, getPlace } from './landmarks';
import type { NamedStreet } from './osmTiles';
import { RACES, formatDelta, formatLap, getRace, type RaceId } from './races';
import type { RoadSegment } from './roads';
import { CityStream, nextMapStatus, type StreamBudget } from './osmTileStream';
import { Pedestrians } from './pedestrians';
import { Sandbox, type SandboxEvent } from './sandbox';
import { aspectFor } from './signals';
import { clearOfTram } from './tram';
import type { SparkStyle } from './effects';
import type { GearId, LightingMood, LngLat, Look, MapStatus, OutfitId, PortoHudSnapshot, PortoLandmarkId, PortoPhase, PortoPlaceId, RideCamera, VehicleId } from './types';
import { clearOfVehicle, getVehicle, type MotorVoice } from './vehicles';
import { remainder, trailAlong, wayAlong } from './wayfinding';
import { loadWorkshop, saveWorkshop, type ResprayId, type TunePart, type Workshop } from './workshop';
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
  /** On foot with a weapon: down the sights, over the shoulder. */
  aim: boolean;
  /** Drone only: spin the view, -1..1. */
  turn: number;
}

/** A line in the corner that comes and goes by itself. */
export interface PortoNotice {
  text: string;
  tone: 'good' | 'bad';
}

/** Where the player has just been set down, for the title on the screen. */
export interface PortoArrival {
  title: string;
  detail: string;
}

/** Everything the radar in the corner draws, asked for once per drawing. */
export interface RadarData {
  at: LngLat;
  /** Where the camera looks: the top of the dial. */
  viewDeg: number;
  /** Where the player's nose points. */
  facingDeg: number;
  speedKmh: number;
  onFoot: boolean;
  stars: number;
  sighted: boolean;
  /** 0..1 through the search. */
  escape: number;
  /** Where the police are looking, and how far around it. */
  lastSeen: LngLat | null;
  searchRadiusM: number;
  police: LngLat[];
  heists: { at: LngLat; ready: boolean }[];
  /** The delivery in hand, and the player's own street. */
  job: LngLat | null;
  home: LngLat | null;
  van: LngLat | null;
  /** The way to the nearest job, or to the next gate of a race, along the streets. */
  route: LngLat[] | null;
  /** Gates of the race under way still to be driven through, the next one first; grids to start from otherwise. */
  gates: LngLat[];
  grids: LngLat[];
  /** The tram, when it is running nearby. */
  tram: LngLat | null;
  roads: Iterable<RoadSegment>;
  water: Iterable<readonly LngLat[]>;
  timeS: number;
}

export interface PortoVerdict {
  title: 'Busted' | 'Wasted';
  /** What it cost. */
  detail: string;
}

export interface PortoEngineEvents {
  onHud(snapshot: PortoHudSnapshot): void;
  onDiscover(id: PortoLandmarkId): void;
  /** Called with small increments (≈ 0.2 km), never per frame. */
  onDistance(km: number): void;
  onCash(totalEur: number): void;
  onNotice(notice: PortoNotice): void;
  onArrive(arrival: PortoArrival): void;
  /** The end of a chase or a life: the whole screen stops for it. */
  onVerdict(verdict: PortoVerdict): void;
  /** What the player owns, and how many deliveries they have made, changed: save them. */
  onHoldings(holdings: Holdings): void;
  /** Parts, paint or a best time changed. Already saved; this is for whoever shows them. */
  onWorkshop(workshop: Workshop): void;
  onDeliveries(count: number): void;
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
  holdings: Holdings;
  deliveries: number;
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
  medium: { detailM: 220, skylineM: 1300, chunk: { cells: 192, coverSize: 256 }, blockCover: 512, traffic: 14, crowd: 34, textures: { facades: 384, ground: 384 } },
  high: { detailM: 380, skylineM: 2200, chunk: { cells: 192, coverSize: 256 }, blockCover: 512, traffic: 16, crowd: 56, textures: { facades: 512, ground: 512 } },
};
/** Painted in a blink, shown until the real ones are ready. */
const FIRST_TEXTURES = { facades: 128, ground: 128 } as const;

const DISTANCE_CHUNK_M = 200;
/** A gantry further off than this is not drawn, and a tram's gong further off than this is not heard. */
const GATE_SEEN_M = 700;
const TRAM_HEARD_M = 150;
/** Motors with something to say when the fuel goes in. */
const LOUD: ReadonlySet<MotorVoice> = new Set<MotorVoice>(['sport', 'bike', 'scooter']);
const HUD_INTERVAL = 0.1;
const CITY_INTERVAL = 0.1;
const STREET_INTERVAL = 0.4;
const DISCOVERY_INTERVAL = 0.25;
const ROAD_SNAP_M = 90;
/** A searched address this far from any carriageway, but on a footway, is somewhere to arrive on foot. */
const FOOT_ARRIVAL_M = 9;
const FOOTWAY_M = 18;
/** The radar's route to the next job is worked out this often, to targets no further than this. */
const ROUTE_INTERVAL = 2.2;
const ROUTE_REACH_M = 2600;
/** Further off the way than this the player has chosen another: work it out afresh. */
const ROUTE_LOST_M = 28;
/** The way is painted on the road for this many deliveries; after that the radar is enough. */
const PAINTED_WAYS = 4;
/** Tyres let go this far sideways before they smoke and mark the road, degrees. */
const SKID_DEG = 9;
/** From further up than this, street furniture is too small to see, and so are the people. */
const DETAIL_VISIBLE_M = 650;
/** Travel further than this cuts to the new place instead of flying there. */
const FLIGHT_M = 900;
/** Once there is ground, how long to wait for the streets of a new place before carrying on without them. */
const ARRIVAL_S = 3;
/** The ground this far ahead must be there, in seconds of driving and at least in metres, or the city waits for it. */
const AHEAD_S = 0.35;
const AHEAD_M = 3;
/** Waiting is mentioned once it is long enough to wonder about. */
const PATIENCE_S = 0.5;
/** What must stand around the player before the haze lifts. */
const REVEAL_M = 70;
/** A press shorter and steadier than this is a shot, not a look around. */
const CLICK_MS = 260;
const CLICK_SLOP_PX = 6;
/** One click of the SMG is a burst this long. */
const BURST_S = 0.34;
const SHOT_HEARD_M = 55;
/** Streets that are setts however grand the district: only the small ones of the old town. */
const SETT_KINDS: ReadonlySet<RoadSegment['kind']> = new Set(['minor', 'service', 'tertiary']);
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

/** Where the player is on the way to, and how to put them down there. */
interface Arriving {
  /** Onto the nearest street. */
  snap: boolean;
  /** Or the nearest footway, when the spot asked for is on one. */
  exact: boolean;
  /** How much longer to wait for a street once there is ground. */
  leftS: number;
  street: string | null;
  card: PortoArrival | null;
}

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

/** “Fine €300 · Loot seized €1,200”, or what there is to say when it cost nothing. */
function costs(items: readonly (readonly [what: string, eur: number])[], free: string): string {
  const paid = items.filter(([, eur]) => eur > 0).map(([what, eur]) => `${what} €${eur.toLocaleString('en-GB')}`);
  return paid.length > 0 ? paid.join(' · ') : free;
}

export class PortoEngine {
  readonly controls: PortoControls = { throttle: 0, brake: 0, steer: 0, boost: false, handbrake: false, fire: false, aim: false, turn: 0 };

  private readonly events: PortoEngineEvents;
  private readonly quality: ResolvedQuality;
  private readonly host: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly scene: WorldScene;
  private readonly dem = new DemLoader();
  private readonly builder = new CityWorker();
  private readonly city: CityStream;
  /** The city as wheels and feet meet it. */
  private readonly solid: CityWorld;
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
  /** The speed last sent to the readout, which is the one the dashboard shows too. */
  private readoutKmh = 0;
  private cityTimer = 0;
  private streetTimer = 0;
  private discoveryTimer = 0;
  private lastHud = '';
  private jumpQueued = false;
  private reloadQueued = false;
  /** The right mouse button is down. */
  private aimHeld = false;
  private wasAiming = false;
  private cobbledHere = false;
  private squealS = 0;
  private route: LngLat[] | null = null;
  /** A race the player asked for from the map: armed once the car stands on its grid. */
  private gridRace: RaceId | null = null;
  /** The light a race borrowed is given back when it is over. */
  private moodBefore: LightingMood | null = null;
  /** Which gear the motor is in, by ear: a shift up cracks in the exhaust. */
  private gearNow = 0;
  private wasBoosting = false;
  private popS = 0;
  private routeTimer = 0;
  /** A mouse click waiting to become a shot. */
  private click: { bearing: number; ageS: number } | null = null;
  private steps = 0;
  /** Share of the screen under the wardrobe panel while it is open. */
  private fitting: { right: number; bottom: number } | null = null;
  private lastHonk = -1;
  private reportedDistance: number;
  /** Set down somewhere whose ground or streets have not arrived: everyone waits. */
  private arriving: Arriving | null = { snap: false, exact: false, leftS: ARRIVAL_S, street: null, card: null };
  /** Where the player stands, not said yet: the opening shot is still running, or there is nothing to see. */
  private card: PortoArrival | null = null;
  /** Seconds the city has been standing still for want of ground ahead. */
  private groundlessS = 0;
  /** The street last asked for by name: at a corner, the one the corner readout names. Forgotten once it is left behind. */
  private askedStreet: string | null = null;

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
    this.game = session?.game ?? new Sandbox({ start: createScooter(START.at, START.bearingDeg, START.elevationM), look: options.look, cashEur: options.cashEur, trafficSize: budget.traffic, holdings: options.holdings, deliveries: options.deliveries, workshop: loadWorkshop(), tram: true });

    this.reportedDistance = this.game.pose.distanceM;
    this.pose = session?.pose ?? introPose(0);
    this.drone = this.pose;
    this.rig.snap(this.game.pose, this.rigId());

    this.host = document.createElement('div');
    this.host.className = 'porto-canvas';
    // The grading pass closes the picture in on the high tier; the stylesheet does it on the others.
    this.host.toggleAttribute('data-graded', this.quality.tier === 'high');
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    this.host.append(this.canvas);
    options.container.append(this.host);
    this.veil(true);

    this.scene = new WorldScene(this.canvas, this.quality, budget.crowd, budget.skylineM);
    this.city = new CityStream(this.builder, this.dem, budget, this.scene);
    this.solid = new CityWorld(this.city, this.dem);
    this.crowd = new Pedestrians(budget.crowd);
    this.world = {
      ground: this.solid.ground,
      obstacles: this.solid.obstacles,
      afloat: this.solid.afloat,
      sight: (from, to) => this.city.walls.clearView(from, to, 1.6, 1.6),
      redLight: this.redLight,
      crossing: (at, withinM) => this.city.crossings.near(at, withinM),
      walkerAhead: (at, headingDeg, lookM) => this.crowd.ahead(at, headingDeg, lookM),
      strike: (kind, pose) => this.crowd.strike(kind, pose),
      witness: (at, withinM) => this.crowd.walkers.some((walker) => Math.abs(walker.elevationM - this.game.pose.elevationM) < 12 && metersBetween(walker.at, at) <= withinM),
      cobbled: () => this.cobbledHere,
      streetName: (at) => this.city.streetName(at),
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
    if (paused) soundEngine.updatePortoAudio({ speedKmh: 0, throttle: 0, isCobblestone: false, isFlying: this.phase !== 'ride', motor: this.motor(), siren: 0, sirenPan: 0, squeal: 0 });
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

  /** Glide down into the city: from the intro to the riverside, or home; from the drone to the spot under the crosshair, if it moved. */
  dropIn(): void {
    if (this.phase === 'ride') return;
    if (this.phase === 'intro' && this.game.holdings.home) {
      this.travelHome();
      return;
    }
    if (this.phase === 'drone') {
      const { lng, lat, bearing } = this.pose;
      const moved = droneMoved(this.droneStart, [lng, lat]);
      this.droneStart = null;
      // A chase is not left by air.
      if (moved && this.game.mayTravel()) this.setDown([lng, lat], bearing);
    }
    this.enterRide(this.phase === 'intro' ? 1.8 : 1.3, 0);
    this.sayWhere();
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

  /** All travel is refused, and said to be, while the police are after the player. */
  travelTo(id: PortoPlaceId): void {
    if (!this.game.mayTravel()) return;
    const { spawn, spawnBearing, elevationM, name, subtitle } = getPlace(id);
    this.goTo(createScooter(spawn, spawnBearing, elevationM), { snap: false, exact: false, street: null, card: { title: name, detail: subtitle } });
  }

  /**
   * To any address, as soon as its streets are known: at the wheel on a street cars may use, on foot on one they may not.
   * @param street the name of the street it is on, when it is on one
   */
  travelToPoint(at: LngLat, street: string | null = null, card: PortoArrival | null = null): void {
    if (!this.game.mayTravel()) return;
    const target = clampToPorto(at);
    this.goTo(createScooter(target, 0, this.dem.sampleElevation(...target) ?? this.game.pose.elevationM), { snap: true, exact: true, street, card });
  }

  travelHome(): void {
    const { home } = this.game.holdings;
    if (home) this.travelToPoint(home.at, home.street, { title: home.street, detail: home.detail });
  }

  private goTo(state: GeoScooterState, how: Omit<Arriving, 'leftS'>): void {
    const distance = metersBetween([this.pose.lng, this.pose.lat], positionOf(state));
    this.place(state);
    this.arriving = { ...how, leftS: ARRIVAL_S };
    this.askedStreet = null;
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

  reload(): void {
    if (this.phase === 'ride') this.reloadQueued = true;
  }

  /** Down the sights or back to the hip: the key and the phone button toggle, the right mouse button holds. */
  toggleAim(): void {
    this.controls.aim = !this.controls.aim;
  }

  /** In or out of a vehicle. */
  toggleVehicle(): void {
    if (this.phase !== 'ride') return;
    const wasOnFoot = this.game.onFoot;
    this.game.toggleVehicle(this.world);
    if (this.game.onFoot !== wasOnFoot) this.reframe();
  }

  summon(id: VehicleId): void {
    if (!this.game.summon(id)) return;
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

  /** In front of the mirror, and out of the door again in whatever it is to be. */
  tryOn(look: Look): void {
    this.game.tryOn(look);
  }

  wear(look: Look): void {
    this.game.wear(look);
  }

  buyVehicle(id: VehicleId): boolean {
    return this.atTheCounter(() => this.game.buyVehicle(id));
  }

  buyOutfit(id: OutfitId): boolean {
    return this.atTheCounter(() => this.game.buyOutfit(id));
  }

  buyVest(): boolean {
    return this.atTheCounter(() => this.game.buyVest());
  }

  buyGarage(): boolean {
    return this.atTheCounter(() => this.game.buyGarage());
  }

  repair(): boolean {
    return this.atTheCounter(() => this.game.repair());
  }

  tune(part: TunePart): boolean {
    return this.atTheCounter(() => this.game.tune(part));
  }

  respray(id: ResprayId): boolean {
    return this.atTheCounter(() => this.game.respray(id));
  }

  restock(): boolean {
    return this.atTheCounter(() => this.game.restock());
  }

  /** To a race's grid, at the wheel, and onto the lights as soon as there is a road under the car. */
  startRace(id: RaceId): void {
    const { game } = this;
    if (!game.mayTravel()) return;
    if (game.onFoot && !game.summon('scooter')) return;
    const { start, name, blurb } = getRace(id);
    game.quitRace();
    this.gridRace = id;
    this.goTo(createScooter(start.at, start.bearingDeg, this.dem.sampleElevation(...start.at) ?? game.pose.elevationM), { snap: true, exact: false, street: null, card: { title: name, detail: blurb } });
  }

  quitRace(): void {
    this.gridRace = null;
    this.game.quitRace();
  }

  /** Shopping is done with the city paused behind a sheet: what came of it is seen, heard and saved at once. */
  private atTheCounter(deal: () => boolean): boolean {
    const done = deal();
    for (const event of this.game.drainEvents()) this.react(event);
    this.emitHud();
    return done;
  }

  /** Yes to whatever is on offer right here. */
  takeDeal(): void {
    if (this.phase === 'ride') this.game.takeDeal();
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
    if (this.phase !== 'ride' || !this.game.unstick()) return;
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
    // A frame of no length moves nothing: the picture is drawn again, the game is not asked to divide by zero.
    const grounded = this.isGroundAhead();
    this.groundlessS = grounded || this.arriving ? 0 : this.groundlessS + dt;
    // Held here a moment, the run-up is spent: whoever would rather turn back can.
    if (this.groundlessS > PATIENCE_S && this.game.pose.speedMs !== 0) this.game.pose = { ...this.game.pose, speedMs: 0 };
    if (!frozen && !this.arriving && !(riding && this.isVeiled) && grounded && dt > 0) {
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

  /** Nobody drives off the edge of the map: where the next street has not been built yet, the city holds its breath until it is. */
  private isGroundAhead(): boolean {
    if (this.phase !== 'ride') return true;
    const { pose, onFoot } = this.game;
    const { throttle, brake, steer } = this.controls;
    const at = positionOf(pose);
    // From a standstill it is where they mean to go that counts.
    const heading = onFoot ? (throttle !== brake || steer !== 0 ? this.rig.viewBearing + (Math.atan2(steer, throttle - brake) * 180) / Math.PI : pose.bearingDeg) : pose.bearingDeg + (pose.speedMs < 0 || (pose.speedMs < 0.5 && brake > throttle) ? 180 : 0);
    const ahead = travel(at, heading, Math.max(AHEAD_M, Math.abs(pose.speedMs) * AHEAD_S));
    return [at, ahead].every((spot) => this.city.surface.at(...spot) !== null || this.city.isBuilt(spot, 1));
  }

  private updateAudio(): void {
    const riding = this.phase === 'ride';
    const { pose } = this.game;
    const siren = riding ? this.sirenFrom() : { level: 0, pan: 0 };
    soundEngine.updatePortoAudio({
      speedKmh: riding ? kmh(pose.speedMs) : this.droneSpeed * 40,
      throttle: riding ? (this.controls.boost ? 1 : this.controls.throttle) : 0,
      isCobblestone: riding && !this.game.onFoot && pose.hopHeight === 0 && this.cobbledHere,
      isFlying: !riding,
      motor: this.motor(),
      siren: siren.level,
      sirenPan: siren.pan,
      squeal: riding ? this.skidding() : 0,
    });
  }

  /** How loud the nearest wailing cruiser is, and on which side of the view it is. */
  private sirenFrom(): { level: number; pan: number } {
    const level = this.game.sirenLevel();
    if (level === 0) return { level, pan: 0 };
    const here = positionOf(this.game.pose);
    let nearest: LngLat | null = null;
    for (const { pose, stunS } of this.game.police.cruisers) {
      if (stunS === 0 && (!nearest || metersBetween(here, positionOf(pose)) < metersBetween(here, nearest))) nearest = positionOf(pose);
    }
    return { level, pan: nearest ? Math.sin((bearingDelta(this.pose.bearing, bearingBetween(here, nearest)) * Math.PI) / 180) : 0 };
  }

  /** 0..1: how hard the player's tyres are sliding. */
  private skidding(): number {
    const { pose, car } = this.game;
    if (!car || pose.hopHeight > 0 || Math.abs(pose.speedMs) < 5) return 0;
    const locked = this.controls.handbrake && !getVehicle(car.kind).open ? 0.5 : 0;
    return clamp((Math.abs(pose.slipDeg) - SKID_DEG) / 24 + locked, 0, 1);
  }

  private motor(): MotorVoice | 'none' {
    const { car } = this.game;
    return car ? getVehicle(car.kind).voice : 'none';
  }

  /** What the streets are loaded around, and what the shadows are sharpest near. */
  private centre(): LngLat {
    // The opening shot circles the bridge while the street the game starts on is made ready.
    return this.phase !== 'drone' ? positionOf(this.game.pose) : [this.pose.lng, this.pose.lat];
  }

  private updateCity(dt: number): void {
    const at = this.centre();
    this.city.update(at, this.pose.distanceM < DETAIL_VISIBLE_M);
    // Said only when the map itself cannot be reached. However long this machine takes to build what arrived, that is loading.
    this.setStatus(nextMapStatus(this.status, { ready: this.city.isReady, failing: this.city.isFailing || this.dem.isFailing || (typeof navigator !== 'undefined' && navigator.onLine === false && !this.city.isReady), stalled: this.city.isStalled }));
    if (!this.arriving && this.isVeiled && this.city.isBuilt(at, REVEAL_M)) {
      this.veil(false);
      this.sayWhere();
    }
    this.streetTimer -= dt;
    if (this.streetTimer > 0) return;
    this.streetTimer = STREET_INTERVAL;
    const name = this.city.streetName(at, this.askedStreet);
    if (this.askedStreet !== null && name?.toLocaleLowerCase('pt') !== this.askedStreet.toLocaleLowerCase('pt')) this.askedStreet = null;
    this.street = this.game.pose.elevationM > 40 ? (name?.replace('(tabuleiro inferior)', '(tabuleiro superior)') ?? null) : name;
    const under = this.city.roads.nearest(at, 12)?.segment;
    this.cobbledHere = COBBLED.has(getDistrictName(...at)) && !under?.bridge && (!under || SETT_KINDS.has(under.kind));
    this.routeTimer -= STREET_INTERVAL;
    if (this.routeTimer <= 0 || (this.route && remainder(this.route, positionOf(this.game.pose)).offM > ROUTE_LOST_M)) {
      this.routeTimer = ROUTE_INTERVAL;
      this.route = this.routeToJob();
    }
    this.showTheWay();
  }

  /** The place to go stands in light, and the first few times the way there is painted on the road. */
  private showTheWay(): void {
    const { game } = this;
    const { jobs, pose } = game;
    const racing = this.phase === 'ride' && game.races.active !== null;
    const target = this.phase === 'ride' && !racing && game.wanted.stars === 0 && jobs ? jobs.target : null;
    const here = positionOf(pose);
    const height = ([lng, lat]: LngLat): number => this.solid.ground(lng, lat, pose.elevationM) ?? pose.elevationM;
    this.scene.effects.wayfinder.guide = {
      target: target && { at: target, elevationM: this.surfaceAt(target) ?? pose.elevationM, distanceM: metersBetween(here, target) },
      // A racing line is always painted: nobody reads a map at that speed.
      trail: racing || (target && jobs && jobs.done < PAINTED_WAYS) ? trailAlong(this.route, here).map((mark) => ({ ...mark, elevationM: height(mark.at) })) : [],
    };
    this.showGates();
  }

  /** The gantries of the race under way, or the rings of the grids nearby. */
  private showGates(): void {
    const { game } = this;
    const { pose, races } = game;
    const here = positionOf(pose);
    if (this.phase !== 'ride') {
      this.scene.effects.gates.show = { gates: [], grids: [] };
      return;
    }
    const level = (at: LngLat, deckM: number | undefined): number => {
      // A gate on the top deck hangs over the top deck, whichever one the car is on now.
      const near = deckM ?? pose.elevationM;
      return rideSurface(at[0], at[1], near, this.surfaceAt(at)) ?? this.solid.ground(at[0], at[1], near) ?? pose.elevationM;
    };
    const ahead = races.ahead.slice(0, 2);
    let from = here;
    const gates = ahead.flatMap((gate, i) => {
      if (metersBetween(here, gate.at) > GATE_SEEN_M) return [];
      const road = this.city.roads.nearest(gate.at, 30)?.segment.bearingDeg;
      const towards = bearingBetween(from, gate.at);
      from = gate.at;
      const bearingDeg = road === undefined ? towards : Math.abs(bearingDelta(road, towards)) > 90 ? road + 180 : road;
      return [{ at: gate.at, elevationM: level(gate.at, gate.minM !== undefined ? gate.minM + 27 : gate.maxM !== undefined ? 8 : undefined), bearingDeg, finish: races.ahead.length - i === 1 }];
    });
    const grids = races.active ? [] : RACES.filter(({ start }) => metersBetween(here, start.at) < GATE_SEEN_M).map(({ start }) => ({ at: start.at, elevationM: level(start.at, undefined) }));
    this.scene.effects.gates.show = { gates, grids };
  }

  /** Along the streets to the delivery in hand, or else to the nearest vault worth opening. Nothing while the police are after the player: then the job is getting away. */
  private routeToJob(): LngLat[] | null {
    const { game } = this;
    const here = positionOf(game.pose);
    // A race goes on with the police in the mirrors: the way to the next gate, and on through the one after it.
    if (this.phase === 'ride' && game.races.target) {
      const [next, after] = game.races.ahead;
      const first = wayAlong(this.city.roads, here, game.pose.elevationM, next!.at, game.pose.bearingDeg);
      if (!first) return [here, next!.at];
      const second = after ? wayAlong(this.city.roads, next!.at, game.pose.elevationM, after.at, bearingBetween(here, next!.at)) : null;
      return [here, ...first, ...(second ?? [])];
    }
    if (this.phase !== 'ride' || game.wanted.stars > 0) return null;
    const way = (to: LngLat): LngLat[] | null => {
      const route = wayAlong(this.city.roads, here, game.pose.elevationM, to, game.pose.bearingDeg);
      return route && [here, ...route];
    };
    if (game.jobs?.target) return way(game.jobs.target);
    let best: LngLat | null = null;
    for (const { id, at } of HEISTS) {
      if (!game.heists.isReady(id)) continue;
      if (!best || metersBetween(here, at) < metersBetween(here, best)) best = at;
    }
    if (!best || metersBetween(here, best) > ROUTE_REACH_M || metersBetween(here, best) < 25) return null;
    return way(best);
  }

  /** What the radar draws. Cheap enough to ask for every time it is drawn. */
  radar(rangeM: number): RadarData {
    const { game } = this;
    const riding = this.phase === 'ride';
    const at = this.centre();
    const { wanted, police, traffic } = game;
    const van = traffic.vehicles.find(({ car, occupied }) => car.kind === 'armored' && car.loaded && occupied);
    const reach = rangeM * 1.5;
    const east = reach / 84_000;
    const north = reach / 111_000;
    return {
      at,
      viewDeg: this.pose.bearing,
      facingDeg: riding ? game.pose.bearingDeg + game.pose.slipDeg : this.pose.bearing,
      speedKmh: riding ? kmh(game.pose.speedMs) : 0,
      onFoot: game.onFoot,
      stars: wanted.stars,
      sighted: wanted.sighted,
      escape: wanted.escape,
      lastSeen: wanted.stars > 0 ? wanted.lastSeen : null,
      searchRadiusM: wanted.searchRadiusM,
      police: [...police.cruisers, ...police.foot.officers].map(({ pose }) => positionOf(pose)),
      heists: HEISTS.map(({ id, at: where }) => ({ at: where, ready: game.heists.isReady(id) })),
      job: wanted.stars === 0 ? (game.jobs?.target ?? null) : null,
      home: game.holdings.home?.at ?? null,
      van: van ? positionOf(van.pose) : null,
      route: this.route,
      gates: game.races.ahead.map((gate) => gate.at),
      grids: game.races.active ? [] : RACES.map(({ start }) => start.at),
      tram: game.tram && game.tramM !== null ? game.tram.pose.at : null,
      roads: this.city.roads.near(at, reach),
      water: this.city.water.outlines(at[0] - east, at[1] - north, at[0] + east, at[1] + north),
      timeS: this.elapsed,
    };
  }

  private draw(dt: number, cameraDt: number): void {
    const riding = this.phase === 'ride';
    const { brake, steer, boost, handbrake } = this.controls;
    const { pose, onFoot } = this.game;
    const firstPerson = this.isFirstPerson();
    const pushing = riding && !onFoot && boost && pose.hopHeight === 0 && pose.speedMs > 2;
    const wantedFov = fovForAspect(this.host.clientWidth / Math.max(1, this.host.clientHeight), firstPerson) + (riding && !onFoot && !this.fitting ? speedFov(pose.speedMs, pushing, firstPerson) : 0);
    // Setts under the tyres: the view takes the weight of the car over them.
    this.rig.rumble(riding && !onFoot && pose.hopHeight === 0 && this.cobbledHere ? clamp(Math.abs(pose.speedMs) / 22, 0, 1) : 0);
    this.fov = cameraDt === 0 ? wantedFov : damp(this.fov, wantedFov, wantedFov > this.fov ? 5 : 3, cameraDt);
    const focus: LngLat = riding ? positionOf(pose) : [this.pose.lng, this.pose.lat];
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
        skid: riding ? this.skidding() : 0,
        // The dial reads what the corner of the screen reads, to the digit and at the same moment.
        speedKmh: riding ? this.readoutKmh : 0,
      },
      this.surfaceAt,
    );
    this.scene.render();
  }

  private simulate(dt: number): void {
    const { game, controls } = this;
    const { throttle, brake, steer, boost, handbrake, fire } = controls;
    const { click } = this;
    const aim = (controls.aim || this.aimHeld) && this.camera !== 'wide';
    // Down the sights the shot goes where the cross is, which is a little to the left of straight ahead from the shoulder.
    const sights = game.aiming ? bearingBetween(positionOf(game.pose), travel([this.pose.lng, this.pose.lat], this.pose.bearing, 60)) : null;
    game.step(
      dt,
      { throttle, brake, steer, boost, jump: this.jumpQueued, handbrake, fire: fire || click !== null, aim, reload: this.reloadQueued, aimBearing: sights ?? click?.bearing ?? null, viewBearing: this.rig.viewBearing },
      this.world,
    );
    this.jumpQueued = false;
    this.reloadQueued = false;
    if (game.aiming !== this.wasAiming) {
      this.wasAiming = game.aiming;
      this.startBlend(0.24, 0);
    }
    this.backfire(dt);
    const squeal = this.skidding();
    if (squeal > 0) {
      this.squealS -= dt;
      if (this.squealS <= 0) {
        this.squealS = 0.07;
        const { lng, lat, elevationM, bearingDeg, slipDeg } = game.pose;
        const { halfLengthM, halfWidthM } = getVehicle(game.car!.kind);
        for (const side of [-1, 1]) this.scene.effects.smoke('tyre', travel(travel([lng, lat], bearingDeg + slipDeg, -halfLengthM * 0.7), bearingDeg + slipDeg + 90, side * halfWidthM * 0.8), elevationM + 0.2, squeal);
      }
    }
    // What goes down leaves the river white above it.
    if (game.inRiver && game.pose.elevationM < WATER_LEVEL_M) {
      this.squealS -= dt;
      if (this.squealS <= 0) {
        this.squealS = 0.12;
        this.scene.effects.smoke('foam', positionOf(game.pose), WATER_LEVEL_M + 0.3, 1);
      }
    }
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

  /**
   * Unburnt fuel in a hot exhaust: a crack and a lick of flame when the boost comes in, and on every shift up under power.
   * The gears are heard rather than simulated: five of them, spread over what the motor can do.
   */
  private backfire(dt: number): void {
    const { game, controls } = this;
    const { car, pose } = game;
    this.popS = Math.max(0, this.popS - dt);
    if (!car || game.races.holding) {
      this.gearNow = 0;
      this.wasBoosting = false;
      return;
    }
    const spec = getVehicle(car.kind);
    const boosting = controls.boost && pose.speedMs > 2;
    const gear = Math.min(4, Math.floor((Math.max(0, pose.speedMs) / spec.handling.boostSpeedMs) * 5.4));
    const shifted = gear > this.gearNow && (controls.throttle > 0.5 || boosting) && gear >= 1;
    const kicked = boosting && !this.wasBoosting && pose.speedMs > 4;
    this.gearNow = gear;
    this.wasBoosting = boosting;
    // A taxi and a cash van have nothing in their exhausts worth hearing.
    if ((!shifted && !kicked) || this.popS > 0 || !LOUD.has(spec.voice)) return;
    this.popS = 0.35;
    const heading = pose.bearingDeg + pose.slipDeg;
    const tail = travel(positionOf(pose), heading, -(spec.halfLengthM + 0.12));
    const strength = kicked ? 1 : 0.6;
    for (const side of spec.halfWidthM > 0.6 ? [-0.42, 0.42] : [0.16]) {
      const pipe = travel(tail, heading + 90, side);
      this.scene.effects.burst('backfire', pipe, pose.elevationM + (spec.open ? 0.42 : 0.3), strength);
      this.scene.effects.flash(pipe, pose.elevationM + 0.34, '#ff9a4a');
    }
    soundEngine.playBackfire(strength);
  }

  /** Give what just happened in the game a sight and a sound. */
  private react(event: SandboxEvent): void {
    const { effects } = this.scene;
    switch (event.type) {
      case 'shot':
        this.crowd.scatter(event.from, SHOT_HEARD_M);
        effects.tracer(event.gear, event.from, event.to, event.fromM, event.toM);
        effects.flash(event.from, event.fromM, event.gear === 'emp' ? '#7fe9ff' : '#ffc37a');
        this.rig.kick(getGear(event.gear).kickDeg * (this.game.aiming ? 0.55 : 0.8));
        if (event.hit) effects.burst(event.gear === 'emp' ? 'emp' : event.hit === 'wall' ? 'stone' : 'metal', event.to, event.toM);
        if (event.hit === 'wall') effects.smoke('dust', event.to, event.toM, 0.5);
        if (event.gear === 'emp') {
          soundEngine.playEmpBlast();
          if (event.hit) effects.shockwave(event.to, event.toM);
        } else {
          soundEngine.playGunshot(event.gear === 'smg' ? 'smg' : 'pistol');
        }
        break;
      case 'policeShot':
        effects.tracer('pistol', event.from, event.to, event.fromM, event.toM);
        effects.flash(event.from, event.fromM, '#ffd6a0');
        soundEngine.playGunshot('pistol', clamp(1 - metersBetween(event.from, positionOf(this.game.pose)) / 90, 0.25, 0.8));
        if (event.hit) {
          effects.burst('metal', event.to, event.toM, 0.6);
          this.rig.jolt(0.3);
        } else {
          effects.burst('stone', event.to, event.toM - 0.9, 0.5);
        }
        break;
      case 'reload':
        soundEngine.playReload();
        break;
      case 'tyre':
        effects.burst('metal', event.at, event.elevationM + 0.3, 0.7);
        effects.smoke('tyre', event.at, event.elevationM + 0.3, 1);
        soundEngine.playTyreBurst();
        break;
      case 'bailed':
        this.rig.jolt(clamp(event.speedMs / 22, 0.3, 1));
        soundEngine.playThud(clamp(event.speedMs / 22, 0.3, 1), 'body');
        break;
      case 'landed': {
        const { lng, lat, elevationM } = this.game.pose;
        const strength = clamp(event.dropM / 9, 0.2, 1);
        effects.smoke('dust', [lng, lat], elevationM + 0.2, strength);
        this.rig.jolt(strength * 0.8);
        soundEngine.playThud(strength, this.game.onFoot ? 'body' : 'stone');
        break;
      }
      case 'hurt':
        this.rig.jolt(clamp(event.amount / 40, 0.2, 0.8));
        if (event.amount >= 8) this.events.onNotice({ text: event.cause === 'fall' ? 'That was a long way down' : event.cause === 'shot' ? 'You’re hit' : event.cause === 'bail' ? 'Road rash' : 'Ouch', tone: 'bad' });
        break;
      case 'jammed':
        soundEngine.playEmpBlast();
        this.events.onNotice({ text: `${event.name}: alarm out`, tone: 'good' });
        break;
      case 'banked':
        soundEngine.playVaultCrack();
        this.events.onNotice({ text: `Banked €${event.amountEur.toLocaleString('en-GB')}`, tone: 'good' });
        break;
      case 'wasted':
        soundEngine.playBusted();
        this.events.onVerdict({ title: 'Wasted', detail: costs([['Clinic', event.feeEur], ['Loot lost', event.lostEur]], 'The clinic patched you up for free') });
        break;
      case 'stalled':
        effects.burst(event.emp ? 'emp' : 'metal', event.at, event.elevationM + 1.2, 1);
        effects.smoke('engine', event.at, event.elevationM + 1, 1);
        break;
      case 'impact':
        this.crowd.scatter(event.at, CRASH_HEARD_M);
        this.crash(event);
        break;
      case 'scrape':
        effects.burst('scrape', event.at, event.elevationM + 0.55);
        // Paint and steel on granite: more of it, and it lights the wall.
        if (event.against === 'wall') {
          effects.burst('metal', event.at, event.elevationM + 0.5, 0.45);
          effects.flash(event.at, event.elevationM + 0.5, '#ffb45a');
        }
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
        this.events.onNotice(event.silent ? { text: 'Quiet job: the alarm is out', tone: 'good' } : { text: 'Alarm! Stay on the vault', tone: 'bad' });
        break;
      case 'robbed': {
        const { lng, lat, elevationM } = this.game.pose;
        effects.burst('cash', [lng, lat], elevationM + 1.4);
        soundEngine.playVaultCrack();
        this.events.onNotice({ text: `€${event.amountEur.toLocaleString('en-GB')} in the bag. Lose the police to bank it`, tone: 'good' });
        break;
      }
      case 'busted':
        soundEngine.playBusted();
        this.events.onVerdict({ title: 'Busted', detail: costs([['Fine', event.fineEur], ['Loot seized', event.lostEur]], 'Let off with a warning') });
        break;
      case 'splash':
        effects.burst('splash', event.at, event.elevationM + 0.3, event.strength);
        effects.burst('splash', event.at, event.elevationM + 1.1, event.strength);
        effects.smoke('spray', event.at, event.elevationM + 0.4, event.strength);
        effects.smoke('foam', event.at, event.elevationM + 0.3, event.strength);
        this.rig.jolt(event.strength);
        soundEngine.playThud(event.strength, 'water');
        break;
      case 'fishedOut':
        this.events.onNotice({ text: event.feeEur > 0 ? `Fished out of the Douro · crane -€${event.feeEur}` : 'Fished out of the Douro', tone: 'bad' });
        break;
      case 'escaped':
        soundEngine.playDiscoveryChime();
        this.events.onNotice({ text: 'You lost them', tone: 'good' });
        break;
      case 'refused':
        this.events.onNotice({ text: event.why === 'wanted' ? 'Lose the police first' : event.why === 'moving' ? 'Stop first' : `That takes €${event.priceEur.toLocaleString('en-GB')}`, tone: 'bad' });
        break;
      case 'called':
        if (event.terms === 'trial') this.events.onNotice({ text: 'First drive is on the house', tone: 'good' });
        else if (event.feeEur > 0) this.events.onNotice({ text: `Delivered · -€${event.feeEur.toLocaleString('en-GB')}`, tone: 'good' });
        break;
      case 'bought':
        soundEngine.playVaultCrack();
        this.events.onNotice({ text: `${event.what} · yours for €${event.priceEur.toLocaleString('en-GB')}`, tone: 'good' });
        break;
      case 'repaired':
        soundEngine.playCarDoor();
        this.events.onNotice({ text: `Good as new · -€${event.feeEur.toLocaleString('en-GB')}`, tone: 'good' });
        break;
      case 'garaged':
        soundEngine.playCarDoor();
        this.events.onNotice({ text: event.stars > 0 ? 'Garage door down. They never saw you' : 'Patched up at home', tone: 'good' });
        break;
      case 'settled':
        soundEngine.playDiscoveryChime();
        this.events.onNotice({ text: `Home: ${event.street}`, tone: 'good' });
        break;
      case 'holdings':
        this.events.onHoldings(event.holdings);
        break;
      case 'workshop':
        saveWorkshop(event.workshop);
        this.events.onWorkshop(event.workshop);
        break;
      case 'tuned':
        soundEngine.playCarDoor();
        soundEngine.playBackfire(0.8);
        this.events.onNotice({ text: `${event.name} · stage ${event.stage} fitted · -€${event.priceEur.toLocaleString('en-GB')}`, tone: 'good' });
        break;
      case 'resprayed':
        soundEngine.playVaultCrack();
        this.events.onNotice({ text: `${event.name} · fresh out of the booth · -€${event.priceEur.toLocaleString('en-GB')}`, tone: 'good' });
        break;
      case 'restocked':
        soundEngine.playReload();
        this.events.onNotice({ text: `Magazines full · -€${event.priceEur.toLocaleString('en-GB')}`, tone: 'good' });
        break;
      case 'tramBell':
        soundEngine.playTramBell(1 - event.distanceM / TRAM_HEARD_M);
        break;
      case 'raceArmed': {
        const { mood, name } = getRace(event.race);
        if (mood && mood !== this.mood) {
          this.moodBefore = this.mood;
          this.setMood(mood);
        }
        soundEngine.playRaceLight(false);
        this.routeTimer = this.streetTimer = 0;
        this.events.onNotice({ text: `${name} · on the grid`, tone: 'good' });
        break;
      }
      case 'raceGo':
        soundEngine.playRaceLight(true);
        break;
      case 'raceGate': {
        const { lng, lat, elevationM } = this.game.pose;
        soundEngine.playRaceGate(event.deltaS === null || event.deltaS <= 0);
        effects.burst('emp', [lng, lat], elevationM + 1.2, 0.5);
        this.routeTimer = this.streetTimer = 0;
        if (event.index < event.total - 1) this.events.onNotice({ text: `${event.name} · ${formatLap(event.splitS)}${event.deltaS === null ? '' : ` (${formatDelta(event.deltaS)})`}`, tone: event.deltaS !== null && event.deltaS > 0 ? 'bad' : 'good' });
        break;
      }
      case 'raceWon': {
        const { lng, lat, elevationM } = this.game.pose;
        effects.burst('cash', [lng, lat], elevationM + 1.4);
        soundEngine.playRaceWin();
        this.restoreMood();
        this.route = null;
        this.events.onNotice({ text: `${event.medal[0]!.toUpperCase()}${event.medal.slice(1)} · ${formatLap(event.timeS)}${event.record ? ' · new best' : ''} · +€${event.prizeEur.toLocaleString('en-GB')}`, tone: 'good' });
        break;
      }
      case 'raceOver':
        this.restoreMood();
        this.route = null;
        this.routeTimer = this.streetTimer = 0;
        if (event.why !== 'held') this.events.onNotice({ text: event.why === 'timeout' ? 'The marshals have gone home' : 'Race abandoned', tone: 'bad' });
        break;
      case 'jobPicked':
        soundEngine.playCarDoor();
        this.routeTimer = this.streetTimer = 0;
        this.events.onNotice({ text: `${event.cargo} for ${event.toName}`, tone: 'good' });
        break;
      case 'jobDone': {
        const { lng, lat, elevationM } = this.game.pose;
        effects.burst('cash', [lng, lat], elevationM + 1.4);
        soundEngine.playVaultCrack();
        this.routeTimer = this.streetTimer = 0;
        this.events.onNotice({ text: `Delivered · €${event.payEur}${event.tipEur > 0 ? ` + €${event.tipEur} tip` : ', no tip'}`, tone: 'good' });
        this.events.onDeliveries(event.count);
        break;
      }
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

  private restoreMood(): void {
    if (this.moodBefore) this.setMood(this.moodBefore);
    this.moodBefore = null;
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
    if (thud === 'stone' && strength > 0.3) effects.smoke('dust', at, elevationM + 0.7, strength);
    soundEngine.playThud(strength, thud);
    if (thud !== 'water' && strength > 0.35) soundEngine.playImpact(strength * 0.6);
  }

  // --------------------------------------------------------------------------- city

  /** The ground as it is drawn, or the bare hillside where nothing has been built yet. */
  private readonly surfaceAt = (at: LngLat): number | null => this.solid.surfaceAt(at);

  /** Height above the ground, for passing over a wall or under a bridge. */
  private aboveGround(at: LngLat, elevationM: number): number {
    return this.solid.aboveGround(at, elevationM);
  }

  /** Around the player, whose own height counts: the roofs under a bridge hide nothing on it. */
  private readonly sightline: Sightline = (from, to, fromHeightM, toHeightM) => {
    const { pose } = this.game;
    const above = this.aboveGround(positionOf(pose), pose.elevationM);
    // Houses, and what stands in the street: no camera sits in a tree's crown or against a lamp post.
    const clear = Math.min(this.city.walls.clearView(from, to, fromHeightM + above, toHeightM + above), this.city.walls.clearOfPoles(from, to, fromHeightM + above, toHeightM + above));
    // Nor among the seats of the tram, when it is the tram that is passing.
    const { tram, tramM } = this.game;
    if (!tram || tramM === null) return clear;
    const rails = pose.elevationM - tramM;
    return Math.min(clear, clearOfTram(tram.pose, from, to, fromHeightM + rails, toHeightM + rails));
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

  private get isVeiled(): boolean {
    return this.host.dataset.veil !== undefined;
  }

  /** Haze over the view while there is nothing behind it yet. The HUD stays clear. */
  private veil(on: boolean): void {
    this.host.toggleAttribute('data-veil', on);
  }

  /** The name of the street goes up with the street in view, however long this machine took to build it. */
  private sayWhere(): void {
    if (!this.card || this.phase === 'intro' || this.isVeiled) return;
    this.events.onArrive(this.card);
    this.card = null;
  }

  private setStatus(status: MapStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.emitHud();
  }

  // ----------------------------------------------------------------------- cameras

  private moveCamera(dt: number): void {
    if (this.phase === 'drone' && !this.blend) {
      this.flyDrone(dt);
      this.pose = overTheRoofs(this.drone, this.flightGround);
      return;
    }
    const live =
      this.phase === 'intro'
        ? introPose(this.elapsed)
        : this.phase === 'drone'
          ? overTheRoofs(this.drone, this.flightGround)
          : this.fitting
            ? this.fittingRoom(this.fitting)
            : this.rig.follow(this.poseToFollow(), this.rigId(), dt, this.subject(), this.cameraGround, this.sightline);
    if (!this.blend) {
      this.pose = live;
      return;
    }
    this.blend.time += dt;
    const t = Math.min(1, this.blend.time / this.blend.duration);
    // The flight keeps above whatever hill lies between the two.
    this.pose = clearOfGround(blendPose(this.blend.from, live, t, this.blend.hump), this.flightGround);
    if (t >= 1) this.blend = null;
  }

  /** What sinks is watched from above the water. */
  private poseToFollow(): Readonly<GeoScooterState> {
    const { pose, inRiver } = this.game;
    return inRiver && pose.elevationM < WATER_LEVEL_M ? { ...pose, elevationM: WATER_LEVEL_M } : pose;
  }

  /** The ground under a camera in flight: the city where it is built, the bare hill where it is not yet. */
  private readonly flightGround = ([lng, lat]: LngLat): number | null => this.city.surface.at(lng, lat) ?? this.dem.sampleElevation(lng, lat);

  /** The camera keeps above the bridge it is on, too. */
  private readonly cameraGround = ([lng, lat]: LngLat): number | null => rideSurface(lng, lat, this.game.pose.elevationM - 1, this.surfaceAt([lng, lat]));

  private rigId(): RigId {
    if (!this.game.onFoot) return this.camera;
    return this.game.aiming && this.camera === 'chase' ? 'foot-aim' : `foot-${this.camera}`;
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
    this.arriving = { snap: true, exact: false, leftS: ARRIVAL_S, street: null, card: null };
  }

  /**
   * Hold everyone still until there is ground, and a street if one was asked for. There is no giving up on the ground:
   * nobody is ever let go over a hole in the map. The line at the top of the screen says what is being waited for.
   */
  private arrive(dt: number): void {
    const { arriving, game } = this;
    if (!arriving) return;
    const at = positionOf(game.pose);
    const ground = this.city.surface.at(...at) ?? (this.city.isBuilt(at, 1) ? this.dem.sampleElevation(...at) : null);
    if (ground === null) return;
    arriving.leftS -= dt;
    const named = arriving.street === null ? null : arriveOnStreet({ names: this.city.names(), roads: this.city.roads, walks: this.city.walks, ground: this.solid.ground, obstacles: this.solid.obstacles }, arriving.street, at, !game.onFoot, ground);
    // Asked for by name: the house may stand on ground that is there while its street is on the next piece.
    if (named && this.city.surface.at(...positionOf(named.pose)) === null && arriving.leftS > 0) return;
    const road = arriving.snap ? this.city.roads.nearest(at, ROAD_SNAP_M) : null;
    const footway = arriving.exact ? this.city.walks.nearest(at, FOOTWAY_M) : null;
    if (arriving.leftS > 0 && !named && arriving.snap && !road && !footway) return;
    this.arriving = null;
    const { bearingDeg, elevationM } = game.pose;
    if (named) {
      if (named.onFoot && !game.onFoot) game.arriveOnFoot(named.pose, named.park);
      else game.nudgeTo(named.pose);
    } else if (footway && (!road || road.distanceM > Math.max(FOOT_ARRIVAL_M, footway.distanceM + 5))) {
      // On a way without cars: arrive there, on foot, and leave the wheels where wheels may go.
      const spot = footway.distanceM < 4 ? at : footway.at;
      const height = this.solid.ground(...spot, ground) ?? ground;
      game.arriveOnFoot(createScooter(spot, footway.segment.bearingDeg, height), road ? this.streetNear(road.at, footway.segment.bearingDeg, height) : null);
    } else if (arriving.snap) game.nudgeTo(this.streetNear(at, bearingDeg, ground));
    else game.nudgeTo({ ...game.pose, elevationM: this.solid.ground(...at, elevationM) ?? ground });
    this.askedStreet = named?.street ?? arriving.street;
    this.streetTimer = 0;
    this.rig.snap(game.pose, this.rigId());
    const [lng, lat] = positionOf(game.pose);
    const street = this.city.streetName([lng, lat], this.askedStreet);
    const card = arriving.card ?? { title: street ?? getDistrictName(lng, lat), detail: street === null ? 'Porto' : getDistrictName(lng, lat) };
    this.card = card;
    this.sayWhere();
    if (this.gridRace) {
      // Square to the road the grid is on, nose the way the course goes.
      const { start } = getRace(this.gridRace);
      game.nudgeTo({ ...game.pose, bearingDeg: Math.abs(bearingDelta(game.pose.bearingDeg, start.bearingDeg)) > 90 ? game.pose.bearingDeg + 180 : game.pose.bearingDeg });
      this.rig.snap(game.pose, this.rigId());
      game.startRace(this.gridRace);
      this.gridRace = null;
    }
    // Looked up by name: it may well be where they live.
    game.visit(arriving.street !== null && named ? { at: [lng, lat], street: named.street, detail: card.detail } : null);
  }

  private streetNear(from: LngLat, bearing: number, referenceHeight: number): GeoScooterState {
    const target = this.city.water.ashore(clampToPorto(from), 400) ?? from;
    const spot = this.city.roads.nearest(target, ROAD_SNAP_M);
    if (!spot) return createScooter(target, bearing, this.solid.ground(...target, referenceHeight) ?? referenceHeight);
    const { bearingDeg: along, oneway } = spot.segment;
    const facing = oneway || Math.abs(((bearing - along + 540) % 360) - 180) <= 90 ? along : (along + 180) % 360;
    return createScooter(spot.at, facing, this.solid.ground(...spot.at, referenceHeight) ?? referenceHeight);
  }

  // ----------------------------------------------------------------------- plumbing

  private listen(): void {
    const onLost = (event: Event): void => {
      event.preventDefault();
      if (!this.disposed) this.events.onContextLost();
    };
    this.canvas.addEventListener('webglcontextlost', onLost);
    const observer = new ResizeObserver(() => this.resize());
    observer.observe(this.host);
    this.teardown.push(() => {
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
      if (this.phase === 'ride' && pointerType === 'mouse' && button === 2) this.aimHeld = true;
    };
    const move = (event: PointerEvent): void => {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      const dx = event.clientX - finger.x;
      const dy = event.clientY - finger.y;
      if (this.phase === 'ride') {
        // Down the sights the hand is steadier: half the sweep for the same drag.
        const fine = this.game.aiming ? 0.55 : 1;
        this.rig.orbitBearing = clamp(this.rig.orbitBearing + dx * 0.3 * fine, -180, 180);
        this.rig.orbitPitch = clamp(this.rig.orbitPitch - dy * 0.18 * fine, -40, 14);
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
      if (finger.turning) this.aimHeld = false;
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
    this.readoutKmh = riding ? shownKmh(pose.speedMs) : 0;
    const snapshot: PortoHudSnapshot = {
      ...this.game.hud(),
      phase: this.phase,
      camera: this.camera,
      mood: this.mood,
      status: this.status,
      speedKmh: this.readoutKmh,
      elevationM: Math.round(Math.max(0, riding ? pose.elevationM : this.pose.altitudeM)),
      district: getDistrictName(lng, lat),
      street: this.street,
      held: riding && (this.arriving !== null || this.isVeiled || this.groundlessS > PATIENCE_S),
      veiled: this.isVeiled,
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
