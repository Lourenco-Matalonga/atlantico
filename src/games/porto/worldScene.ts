/** The scene: the streamed city, everyone in its streets, the light it stands in and the picture it makes. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { ResolvedQuality } from '../../shared/types';
import { Atmosphere } from './atmosphere';
import { buildBridges, type PlacedBridge } from './bridgeMesh';
import { eyeOf, type CameraPose } from './cameraRig';
import { CharacterMesh, easeAngle, type CharacterMotion } from './characterMesh';
import { Cockpit } from './cockpit';
import { ViewModel } from './viewModel';
import { LINE_22, TRAM_BODY } from './tram';
import { Scenery } from './scenery';
import { Rails, TramCar, type RailSpan } from './tramMesh';
import { CrowdMesh, contactShadow, type CrowdBody, type CrowdRider } from './crowdMesh';
import { WATER_LEVEL_M } from './demLoader';
import { Effects, HeistBeacons, Skidmarks } from './effects';
import { strideOver } from './gait';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, clamp, travel, type GeoScooterState } from './geoPhysics';
import { disposeTree } from './geometry';
import { isOfficer } from './officers';
import { buildLandmarks, type PlacedLandmark } from './landmarkMesh';
import type { CitySink } from './osmTileStream';
import { CityMaterials } from './pbrMaterials';
import type { CityTextures } from './pbrTextures';
import type { Walker } from './pedestrians';
import { People } from './people';
import { AIM_SECONDS, type Sandbox } from './sandbox';
import { LIGHT_FROM_M, STREET_LIGHT, lightNearest, type StreetLight } from './streetLights';
import { LAMP_HEADS, PropKit } from './streetProps';
import { assembleBlock, assembleChunk, type CityPiece } from './tileMeshBuilder';
import type { LightingMood, LngLat } from './types';
import { SEATS, VehicleFactory, type VehicleLook, type VehicleMesh } from './vehicleMeshes';
import { SMOKING_WEAR, getVehicle, type Vehicle } from './vehicles';

const DEG = Math.PI / 180;
/** Beyond this, a vehicle is a few pixels behind several streets of houses. */
const ACTOR_RANGE_M = 260;
/** The scene's zero moves along once the view is this far from it, so 32-bit floats stay exact. */
const REBASE_M = 700;
const HOME: LngLat = [-8.61, 41.15];
const SEA_REACH_M = 9000;
const FAR_M = 9500;
const FAR_SHADOW_TEXELS = { low: 1024, medium: 1536, high: 2048 } as const;

export interface PlayerAction {
  braking: boolean;
  boosting: boolean;
  /** Handlebar position. */
  steer: number;
  /** Trying on clothes: step out of a closed car so they can be seen. */
  fitting: boolean;
  /** The picture is taken from the player's own eyes. */
  firstPerson: boolean;
  /** 0..1: how hard the tyres are sliding. */
  skid: number;
  /** What the speedometers say: the same number as in the corner of the screen. */
  speedKmh: number;
}

/** The last word on the picture: a film's contrast, the shade cooled, the light warmed, the corners held back. */
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uNight: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uNight;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D( tDiffuse, vUv );
      vec3 c = texel.rgb;
      float luma = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      // A gentle S: blacks that are black, without clipping the sky.
      vec3 curved = c * c * ( 3.0 - 2.0 * c );
      c = mix( c, curved, 0.34 );
      // Shade leans to blue-green, sunlit stone to amber, and nothing is as loud as paint from the tin.
      c = mix( vec3( luma ), c, 0.9 - 0.06 * uNight );
      c *= mix( vec3( 0.93, 0.99, 1.05 ), vec3( 1.045, 1.0, 0.94 ), smoothstep( 0.12, 0.72, luma ) );
      vec2 q = vUv - 0.5;
      float corner = smoothstep( 0.42, 0.98, length( q * vec2( 1.0, 0.86 ) ) * 1.42 );
      c *= 1.0 - corner * ( 0.3 + 0.16 * uNight );
      // Finer than eight bits, so the dusk does not band.
      float grain = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5;
      gl_FragColor = vec4( c + grain / 255.0, texel.a );
    }`,
};

/** How many lanterns and shop windows near the player throw real light at once. */
const LAMP_LIGHTS = { low: 2, medium: 3, high: 5 } as const;
/** How often the nearest lamps are looked for. */
const LAMP_SEARCH_S = 0.2;
const SIREN_LIGHT_M = 90;

interface Piece {
  origin: LngLat;
  piece: CityPiece;
}

/** Where a chunk's street lamps shine from: metres east, up and south of its origin. */
/** Lantern heads and lit shop windows of one piece of the city, in its own metres. */
type LampHeads = readonly (readonly [x: number, y: number, z: number, shop: boolean])[];

/** What `ambientOcclusion` leaves out of the picture it shades by. */
export function castsNoOcclusion(object: THREE.Object3D): boolean {
  if (object instanceof THREE.Points || object instanceof THREE.Line) return true;
  const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
  if (!material || Array.isArray(material)) return false;
  // Light, glass, leaves and foam are not walls: a beam of light or a card of leaves would shade the street as a solid slab.
  return material.transparent || material.alphaTest > 0 || !material.depthWrite;
}

/**
 * Crevice shade is worked out from a second, plain picture of the scene's solid shapes. Further off than this the shade is
 * finer than a pixel of that picture, so the far city is left out of it: only the streets around the camera are drawn twice.
 */
export const OCCLUSION_REACH_M = 240;

/** The eye the crevice shade looks through: the camera's own place, turn and lens, short-sighted. */
export function occlusionEye(camera: THREE.PerspectiveCamera, eye: THREE.PerspectiveCamera): THREE.PerspectiveCamera {
  eye.position.copy(camera.position);
  eye.quaternion.copy(camera.quaternion);
  eye.fov = camera.fov;
  eye.aspect = camera.aspect;
  eye.near = camera.near;
  eye.far = Math.min(camera.far, OCCLUSION_REACH_M);
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld();
  return eye;
}

/**
 * Shade where stone meets stone: under balconies and cornices, in doorways, between a kerb and a wheel.
 * The pass draws the scene once more in plain normals; whatever is not solid is hidden from that drawing, and so is
 * whatever stands beyond `OCCLUSION_REACH_M`.
 */
export function ambientOcclusion(scene: THREE.Scene, camera: THREE.PerspectiveCamera): GTAOPass {
  const eye = new THREE.PerspectiveCamera();
  const pass = new GTAOPass(scene, eye, 1, 1);
  pass.updateGtaoMaterial({ radius: 0.85, distanceExponent: 1.5, thickness: 1.3, scale: 1.2, samples: 8, screenSpaceRadius: false });
  pass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 8 });
  pass.blendIntensity = 0.8;
  const inner = pass as unknown as { _overrideVisibility(): void; _visibilityCache: Map<THREE.Object3D, boolean> };
  inner._overrideVisibility = (): void => {
    scene.traverse((object) => {
      inner._visibilityCache.set(object, object.visible);
      if (castsNoOcclusion(object)) object.visible = false;
    });
  };
  const draw = pass.render.bind(pass);
  pass.render = (renderer, ...rest): void => {
    occlusionEye(camera, eye);
    // The sun's shadows were drawn for the picture itself a moment ago. Plain normals need none, and every drawing of the
    // scene would otherwise draw the shadow maps over again.
    const { autoUpdate } = renderer.shadowMap;
    renderer.shadowMap.autoUpdate = false;
    try {
      draw(renderer, ...rest);
    } finally {
      renderer.shadowMap.autoUpdate = autoUpdate;
    }
  };
  return pass;
}

export class WorldScene implements CitySink {
  readonly effects = new Effects();
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(52, 1, 0.3, FAR_M);
  private readonly atmosphere: Atmosphere;
  private readonly materials: CityMaterials;
  private readonly kit: PropKit;
  private readonly factory: VehicleFactory;
  /** A phone: fewer things throw shadows. */
  private readonly lean: boolean;
  private readonly beacons = new HeistBeacons();
  private readonly bridges: PlacedBridge[];
  private readonly landmarks: PlacedLandmark[];
  private readonly cockpit = new Cockpit();
  /** The hands and the weapon of someone on foot, seen through their own eyes: they hang from the camera. */
  private readonly hands = new ViewModel();
  /** The Eléctrico 22 and the track it keeps to. */
  private readonly tramCar = new TramCar();
  private readonly rails = new Rails(LINE_22);
  private readonly scenery = new Scenery();
  private readonly people: People;
  private readonly crowd: CrowdMesh;
  private readonly sea: THREE.Mesh;
  private readonly composer: EffectComposer | null;
  private readonly chunks = new Map<string, Piece & { cell: readonly [number, number]; lamps: LampHeads }>();
  private readonly blocks = new Map<string, Piece & { extent: THREE.Box3 }>();
  private readonly vehicles = new Map<number, VehicleMesh>();
  /** Drivers running from their cars: how far each has run, and the strides that took. */
  private readonly fleers = new Map<number, { stride: number; ranM: number }>();
  private readonly riders: CrowdRider[] = [];
  private player: CharacterMesh | null = null;
  /** Under the player's own feet; everyone else on foot gets a copy. */
  private readonly footing = contactShadow();
  private readonly headlight = new THREE.SpotLight('#ffe6c2', 0, 70, 0.5, 0.8, 1);
  /** The lamps nearest the player light the street for real; the rest are painted pools. */
  private readonly lampLights: THREE.PointLight[];
  private lampTimer = 0;
  private readonly sirenLights = [new THREE.PointLight('#ff2a2a', 0, 34, 1.5), new THREE.PointLight('#2a55ff', 0, 34, 1.5)] as const;
  private readonly skids = new Skidmarks();
  private readonly grade: ShaderPass | null = null;
  private occlusion: GTAOPass | null = null;
  private smokeTimer = 0;
  private clock = 0;
  private night = 0;
  private heading = 0;
  private zero: LngLat = HOME;
  private readonly focus = new THREE.Vector3();
  private readonly lookAt = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, quality: ResolvedQuality, crowdSize: number, reachM: number) {
    this.lean = quality.tier !== 'high';
    this.kit = new PropKit(this.lean);
    const post = quality.tier === 'high';
    // With post-processing the picture is antialiased in its own buffer.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.antialias && !post, powerPreference: 'high-performance', stencil: false });
    const { renderer, scene } = this;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = quality.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.info.autoReset = false;
    scene.matrixAutoUpdate = false;

    this.materials = new CityMaterials(Math.min(quality.tier === 'low' ? 4 : 8, renderer.capabilities.getMaxAnisotropy()));
    this.atmosphere = new Atmosphere(scene, renderer, { near: quality.shadowMapSize, far: FAR_SHADOW_TEXELS[quality.tier] }, post, reachM);
    this.bridges = buildBridges(this.materials, this.kit);
    this.landmarks = buildLandmarks(this.materials.stone);
    // Phones carry the figures' paintings at half size.
    // Cars are drawn as finely as the machine can afford: the same shapes, with fewer faces on a phone.
    this.factory = new VehicleFactory({ high: 1, medium: 0.62, low: 0.48 }[quality.tier]);
    this.people = new People(quality.tier === 'high' ? 1024 : 512);
    this.crowd = new CrowdMesh(crowdSize + 10, this.people, quality.tier);
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(SEA_REACH_M * 2, SEA_REACH_M * 2).rotateX(-Math.PI / 2), this.materials.sea);
    this.sea.receiveShadow = true;
    this.lampLights = Array.from({ length: LAMP_LIGHTS[quality.tier] }, () => new THREE.PointLight(STREET_LIGHT.lamp.color, 0, STREET_LIGHT.lamp.reachM, 1.35));
    scene.add(this.headlight, this.headlight.target, ...this.lampLights, ...this.sirenLights, this.skids.mesh, this.sea, this.crowd.mesh, this.effects.group, this.beacons.group, this.cockpit.group, ...this.bridges.map(({ group }) => group), ...this.landmarks.map(({ group }) => group));
    // What hangs from the camera is drawn only if the camera itself is in the scene.
    this.camera.add(this.hands.group);
    this.tramCar.group.visible = false;
    scene.add(this.camera, this.tramCar.group, this.scenery.group);
    this.settle();

    if (post) {
      this.grade = new ShaderPass(GRADE);
      this.composer = this.buildComposer(this.grade);
    } else {
      this.composer = null;
    }
  }

  private buildComposer(grade: ShaderPass): EffectComposer {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(this.renderer, target);
    composer.addPass(new RenderPass(this.scene, this.camera));
    composer.addPass(this.occlusion = ambientOcclusion(this.scene, this.camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.5, 1.15));
    composer.addPass(new OutputPass());
    composer.addPass(grade);
    return composer;
  }

  setTextures(textures: CityTextures): void {
    this.materials.setTextures(textures);
  }

  setMood(mood: LightingMood): void {
    const light = this.atmosphere.setMood(mood);
    this.materials.setMood(light);
    this.materials.setOpenSky(this.atmosphere.openSky);
    this.kit.setNight(light.night);
    this.factory.setNight(light.night);
    this.night = light.night;
    this.effects.daylight = 1 - light.night * 0.78;
    if (this.grade) this.grade.uniforms.uNight!.value = light.night;
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.composer?.setPixelRatio(pixelRatio);
    this.composer?.setSize(width, height);
    // Shade in the crevices is soft by nature: half the picture's sharpness is plenty for it.
    this.occlusion?.setSize(Math.ceil((width * pixelRatio) / 2), Math.ceil((height * pixelRatio) / 2));
    this.camera.aspect = width / Math.max(1, height);
  }

  // --------------------------------------------------------------------------- city

  addChunk: CitySink['addChunk'] = (key, origin, cell, chunk) => {
    const piece = assembleChunk(chunk, this.materials, this.kit, this.lean);
    const { lamps, glows } = chunk;
    const heads: LampHeads[number][] = [];
    for (let row = 0; row < lamps.length; row += 5) {
      const { y, out } = LAMP_HEADS[lamps[row + 4] === 1 ? 1 : 0];
      const yaw = lamps[row + 3]!;
      heads.push([lamps[row]! + Math.sin(yaw) * out, lamps[row + 1]! + y - 0.35, lamps[row + 2]! + Math.cos(yaw) * out, false]);
    }
    for (let row = 0; row < glows.length; row += 3) heads.push([glows[row]!, glows[row + 1]!, glows[row + 2]!, true]);
    this.chunks.set(key, { origin, piece, cell, lamps: heads });
    this.stand(piece.group, origin);
    this.scene.add(piece.group);
    this.materials.setShown(cell, true);
    this.atmosphere.refresh();
  };

  removeChunk: CitySink['removeChunk'] = (key) => {
    const chunk = this.chunks.get(key);
    if (!chunk) return;
    this.materials.setShown(chunk.cell, false);
    chunk.piece.dispose();
    this.chunks.delete(key);
  };

  addBlock: CitySink['addBlock'] = (key, origin, block) => {
    const piece = assembleBlock(block, this.materials);
    const extent = new THREE.Box3();
    if (block.terrain) extent.setFromArray(block.terrain.position);
    this.blocks.set(key, { origin, piece, extent });
    this.stand(piece.group, origin);
    this.scene.add(piece.group);
    this.footings();
  };

  removeBlock: CitySink['removeBlock'] = (key) => {
    this.blocks.get(key)?.piece.dispose();
    this.blocks.delete(key);
    this.footings();
  };

  /** A landmark is only there once the city around it is: on its own it hangs in the sky. */
  private footings(): void {
    for (const landmark of this.landmarks) {
      const [lng, lat] = landmark.at;
      landmark.grounded = [...this.blocks.values()].some(({ origin, extent: { min, max } }) => {
        const x = (lng - origin[0]) * METERS_PER_DEG_LNG;
        const z = (origin[1] - lat) * METERS_PER_DEG_LAT;
        return x >= min.x && x <= max.x && z >= min.z && z <= max.z;
      });
    }
  }

  // --------------------------------------------------------------------- coordinates

  /** Scene coordinates of a point: metres east (x), up (y) and south (z) of the current zero. */
  private readonly place = ([lng, lat]: LngLat, elevationM: number, out: THREE.Vector3): THREE.Vector3 =>
    out.set((lng - this.zero[0]) * METERS_PER_DEG_LNG, elevationM, (this.zero[1] - lat) * METERS_PER_DEG_LAT);

  /** Position something that does not move by itself. */
  private stand(group: THREE.Object3D, at: LngLat, elevationM = 0): void {
    this.place(at, elevationM, group.position);
    group.matrixAutoUpdate = false;
    group.updateMatrix();
  }

  private rebase(at: LngLat): void {
    if (this.place(at, 0, this.focus).length() < REBASE_M) return;
    this.zero = at;
    this.settle();
    this.atmosphere.refresh();
  }

  private settle(): void {
    for (const { piece, origin } of [...this.chunks.values(), ...this.blocks.values()]) this.stand(piece.group, origin);
    for (const { group, origin } of this.bridges) this.stand(group, origin);
    for (const { group, at } of this.landmarks) this.stand(group, at, group.position.y);
    for (const { group, origin } of this.rails.laid) this.stand(group, origin);
    this.stand(this.scenery.group, this.scenery.origin);
    this.materials.setSeaShift((this.zero[0] - HOME[0]) * METERS_PER_DEG_LNG, (HOME[1] - this.zero[1]) * METERS_PER_DEG_LAT);
  }

  // -------------------------------------------------------------------------- actors

  /** Pose everyone for the next frame. */
  update(game: Sandbox, walkers: readonly Walker[], dt: number, action: PlayerAction, groundAt: (at: LngLat) => number | null): void {
    const { pose, car } = game;
    const here: LngLat = [pose.lng, pose.lat];
    const near = (state: Readonly<GeoScooterState>): boolean =>
      Math.hypot((state.lng - pose.lng) * METERS_PER_DEG_LNG, (state.lat - pose.lat) * METERS_PER_DEG_LAT) < ACTOR_RANGE_M;

    this.clock += dt;
    this.skids.step();
    this.smokeTimer -= dt;
    const puffing = this.smokeTimer <= 0;
    if (puffing) this.smokeTimer = 0.12;
    let wailing: Readonly<GeoScooterState> | null = null;
    const seen = new Set<number>();
    this.riders.length = 0;
    const show = (vehicle: Vehicle, state: Readonly<GeoScooterState>, look: Omit<VehicleLook, 'slope'>): VehicleMesh => {
      seen.add(vehicle.id);
      const { halfLengthM, open, handling } = getVehicle(vehicle.kind);
      // An engine on its way out: grey at first, black and thick at the end.
      if (puffing && dt > 0 && vehicle.wear > SMOKING_WEAR) {
        const nose = travel([state.lng, state.lat], state.bearingDeg + state.slipDeg, open ? 0 : halfLengthM * 0.72);
        this.effects.smoke(vehicle.wear > 0.85 ? 'engine' : 'tyre', nose, state.elevationM + state.hopHeight + (open ? 0.5 : 0.95), (vehicle.wear - SMOKING_WEAR) / (1 - SMOKING_WEAR));
      }
      // Rubber on the road wherever a car goes sideways.
      const sliding = vehicle === car ? action.skid : clamp((Math.abs(state.slipDeg) - 12) / 22, 0, 1);
      if (dt > 0 && sliding > 0.05 && state.hopHeight === 0 && Math.abs(state.speedMs) > 4) {
        const heading = state.bearingDeg + state.slipDeg;
        const axle = travel([state.lng, state.lat], heading, -handling.halfBaseM);
        // On the road under each tyre: across a camber or a hill that is not the height under the middle of the car.
        const mark = (key: number, tyre: LngLat): void => {
          const ground = groundAt(tyre);
          this.skids.lay(key, tyre, ground !== null && Math.abs(ground - state.elevationM) < 0.6 ? ground : state.elevationM, sliding);
        };
        if (open) mark(vehicle.id * 2, axle);
        else for (const side of [-1, 1]) mark(vehicle.id * 2 + (side > 0 ? 1 : 0), travel(axle, heading + 90, side * handling.halfTrackM));
      }
      let mesh = this.vehicles.get(vehicle.id);
      // The machine the player takes is drawn afresh in full: it is about to fill the picture.
      if (mesh && vehicle === car && !mesh.fine) {
        mesh.group.removeFromParent();
        mesh = undefined;
      }
      if (!mesh) {
        mesh = this.factory.create(vehicle.kind, vehicle.paint, vehicle === car);
        this.vehicles.set(vehicle.id, mesh);
        this.scene.add(mesh.group);
      }
      this.place([state.lng, state.lat], state.elevationM, mesh.group.position);
      mesh.update(state, dt, { ...look, slope: Math.atan(state.grade) });
      const seat = SEATS[vehicle.kind];
      // Whoever rides a two-wheeler in the traffic is one of the crowd, sat on its saddle.
      if (seat && look.rider) this.riders.push({ id: -vehicle.id - 1, seed: ((vehicle.id * 0.6180339887) % 1 + 1) % 1, stance: seat.stance, saddle: mesh.saddle, seat: seat.at, steer: state.steer });
      return mesh;
    };

    // Whoever drives a car is seen through its glass; on two wheels the player's own figure sits in the saddle.
    const ridden = car ? show(car, pose, { braking: action.braking, boosting: action.boosting, siren: car.kind === 'police', rider: !SEATS[car.kind], reversing: pose.speedMs < -0.3 }) : null;
    ridden?.seenFrom(action.firstPerson ? 'inside' : 'behind');
    for (const { car: other, pose: state, occupied, stunS, haltS } of game.traffic.vehicles) {
      if (!near(state)) continue;
      show(other, state, { braking: occupied && (haltS > 0 || state.speedMs < 0.5), boosting: false, siren: false, rider: occupied, reversing: occupied && state.speedMs < -0.3 }).seenFrom('street');
      if (stunS > 0) this.crackle(state, dt);
    }
    for (const { car: other, pose: state, stunS } of game.police.cruisers) {
      if (!near(state)) continue;
      show(other, state, { braking: stunS > 0 || Math.abs(state.speedMs) < 0.5, boosting: false, siren: stunS === 0, rider: true, reversing: state.speedMs < -0.3 }).seenFrom('street');
      if (stunS > 0) this.crackle(state, dt);
      else {
        const away = (other: Readonly<GeoScooterState>): number => Math.hypot((other.lng - pose.lng) * METERS_PER_DEG_LNG, (other.lat - pose.lat) * METERS_PER_DEG_LAT);
        if (away(state) < (wailing ? away(wailing) : SIREN_LIGHT_M)) wailing = state;
      }
    }
    if (car?.kind === 'police') wailing = pose;
    this.updateTram(game, groundAt);
    this.flashSirens(wailing);
    this.lightLamps(here, pose.elevationM, dt);
    for (const [id, mesh] of this.vehicles) {
      if (seen.has(id)) continue;
      // Geometry and materials are shared, so there is nothing to free.
      this.scene.remove(mesh.group);
      this.vehicles.delete(id);
    }

    this.shine(car, pose);
    this.updatePlayer(game, dt, action, ridden);
    this.updateCockpit(game, action, dt);
    this.crowd.update([...walkers, ...this.fleeing(game)], this.place, this.camera.position, this.riders);
    this.beacons.update(dt, here, (id) => (!game.heists.isReady(id) ? 'spent' : game.heists.isSilenced(id) ? 'silent' : 'ready'), groundAt, this.night);
    this.effects.update(dt);
    for (const landmark of this.landmarks) {
      const ground = groundAt(landmark.at);
      landmark.group.visible = landmark.grounded && (ground !== null || landmark.group.position.y > 0);
      if (ground !== null && Math.abs(ground - landmark.group.position.y) > 0.05) this.stand(landmark.group, landmark.at, ground);
      if (landmark.group.visible) landmark.tick?.(this.clock, this.night);
    }
    this.scenery.update(this.clock, this.night, this.camera.position, groundAt);
  }

  /** The player's headlights light the street for real. Always in the scene, so dusk needs no new shaders. */
  private shine(car: Vehicle | null, { lng, lat, elevationM, hopHeight, bearingDeg, slipDeg, grade }: Readonly<GeoScooterState>): void {
    const { headlight } = this;
    headlight.intensity = car ? this.night * 42 : 0;
    if (!car) return;
    const { halfLengthM } = getVehicle(car.kind);
    const heading = bearingDeg + slipDeg;
    // Dipped: from the lamps, down onto the road a few car lengths ahead.
    this.place(travel([lng, lat], heading, halfLengthM - 0.1), elevationM + hopHeight + 0.7 + halfLengthM * grade, headlight.position);
    this.place(travel([lng, lat], heading, halfLengthM + 16), elevationM + hopHeight - 0.2 + 16 * grade, headlight.target.position);
    headlight.target.updateMatrixWorld();
  }

  /** Red and blue on the walls around the nearest cruiser with its lights going, by day as a hint and by night as the whole street. */
  private flashSirens(cruiser: Readonly<GeoScooterState> | null): void {
    const [red, blue] = this.sirenLights;
    const power = cruiser ? 5 + this.night * 26 : 0;
    // The bar on the roof: one side, then the other, twice over each time.
    const beat = (this.clock * 2.6) % 1;
    const strobe = (from: number): number => (beat >= from && beat < from + 0.38 && Math.floor((beat - from) * 10.5) % 2 === 0 ? 1 : 0.04);
    red.intensity = power * strobe(0);
    blue.intensity = power * strobe(0.5);
    if (!cruiser) return;
    const { lng, lat, elevationM, hopHeight, bearingDeg } = cruiser;
    this.place(travel([lng, lat], bearingDeg - 90, 0.45), elevationM + hopHeight + 1.85, red.position);
    this.place(travel([lng, lat], bearingDeg + 90, 0.45), elevationM + hopHeight + 1.85, blue.position);
  }

  /** Give the few real lamp lights to the lamps nearest the player. Each fades in as it is approached, so none is seen to switch. */
  private lightLamps(here: LngLat, elevationM: number, dt: number): void {
    this.lampTimer -= dt;
    if (this.night < 0.05) {
      for (const light of this.lampLights) light.intensity = 0;
      return;
    }
    if (this.lampTimer > 0 && dt > 0) return;
    this.lampTimer = LAMP_SEARCH_S;
    const sources: StreetLight[] = [];
    for (const { origin, lamps } of this.chunks.values()) {
      const east = (origin[0] - here[0]) * METERS_PER_DEG_LNG;
      const south = (here[1] - origin[1]) * METERS_PER_DEG_LAT;
      for (const [x, y, z, shop] of lamps) {
        const distance = Math.hypot(east + x, south + z, (y - elevationM) * 2);
        if (distance <= LIGHT_FROM_M) sources.push({ x: east + x, y, z: south + z, distance, shop });
      }
    }
    const lit = lightNearest(sources, this.lampLights.length);
    const [hx, , hz] = this.place(here, 0, this.lookAt).toArray();
    this.lampLights.forEach((light, i) => {
      const burning = lit[i];
      if (!burning) {
        light.intensity = 0;
        return;
      }
      const { source, level } = burning;
      const { color, strength, reachM } = STREET_LIGHT[source.shop ? 'shop' : 'lamp'];
      light.position.set(hx + source.x, source.y, hz + source.z);
      light.color.set(color);
      light.distance = reachM;
      light.intensity = this.night * strength * level;
    });
  }

  private updatePlayer(game: Sandbox, dt: number, action: PlayerAction, ridden: VehicleMesh | null): void {
    const { pose, car, look, gear, sinceShotS, aimedAt } = game;
    this.player ??= new CharacterMesh(look, this.people);
    const { player } = this;
    player.wear(look);

    const seat = car ? SEATS[car.kind] : undefined;
    const turn = (aimedAt - pose.bearingDeg) * DEG;
    const motion: CharacterMotion = {
      stance: seat?.stance ?? 'foot',
      speedMs: car ? 0 : pose.speedMs,
      distanceM: pose.distanceM,
      airM: car ? 0 : pose.hopHeight,
      gear: action.fitting ? 'unarmed' : gear,
      sinceShotS: action.fitting ? Infinity : sinceShotS,
      aim: Math.atan2(Math.sin(turn), Math.cos(turn)),
      steer: action.steer,
      aiming: game.aiming && !action.fitting,
    };

    const { group } = player;
    if (this.footing.parent !== group) group.add(this.footing);
    this.footing.visible = !seat && pose.hopHeight < 0.02;
    if (seat && ridden) {
      if (group.parent !== ridden.saddle) ridden.saddle.add(group);
      group.visible = !action.firstPerson;
      group.position.set(seat.at[0], seat.at[1] - player.hipM, seat.at[2]);
      group.rotation.y = 0;
    } else {
      if (group.parent !== this.scene) this.scene.add(group);
      group.visible = (!car || action.fitting) && !action.firstPerson;
      const beside = car ? travel([pose.lng, pose.lat], pose.bearingDeg - 90, getVehicle(car.kind).halfWidthM + 0.9) : null;
      this.place(beside ?? [pose.lng, pose.lat], pose.elevationM + pose.hopHeight, group.position);
      const facing = !car && (sinceShotS < AIM_SECONDS || game.aiming) ? aimedAt : pose.bearingDeg;
      this.heading = easeAngle(this.heading, Math.PI - facing * DEG, 18, dt);
      // Thrown off at speed: down on the road, sliding, then up again.
      const down = car ? 0 : clamp(game.tumbleS / 0.3, 0, 1);
      group.rotation.set(1.38 * down, this.heading, 0, 'YXZ');
      group.position.y += 0.24 * down;
    }
    player.update(motion, dt);
  }

  private updateCockpit(game: Sandbox, { firstPerson, steer, boosting, speedKmh }: PlayerAction, dt: number): void {
    const { pose, car, look, gear, sinceShotS } = game;
    const { group } = this.cockpit;
    group.visible = firstPerson && car !== null;
    this.hands.update({ shown: firstPerson && car === null, gear, look, aiming: game.aiming, sinceShotS, speedMs: pose.speedMs, distanceM: pose.distanceM, timeS: this.clock, reloading: game.reloading, rounds: game.roundsLeft, night: this.night }, dt);
    if (car && firstPerson) this.cockpit.update({ kind: car.kind, paint: car.paint, look, steer: pose.steer || steer * 0.4, speedKmh, boosting });
  }

  /** The tram stands on its rails, nose up the hill it is climbing; the rails are laid as the streets under them arrive. */
  private updateTram({ tram, tramM }: Sandbox, groundAt: (at: LngLat) => number | null): void {
    const { group } = this.tramCar;
    this.rails.update(groundAt, (span: RailSpan) => {
      this.scene.add(span.group);
      this.stand(span.group, span.origin);
    });
    this.rails.shine(this.night);
    group.visible = tram !== null && tramM !== null;
    if (!tram || tramM === null) return;
    const { at, bearingDeg } = tram.pose;
    const [nose, tail] = [groundAt(travel(at, bearingDeg, TRAM_BODY.truckM)), groundAt(travel(at, bearingDeg, -TRAM_BODY.truckM))];
    const slope = nose !== null && tail !== null ? Math.atan2(nose - tail, TRAM_BODY.truckM * 2) : 0;
    this.place(at, nose !== null && tail !== null ? (nose + tail) / 2 : tramM, group.position);
    group.rotation.set(-clamp(slope, -0.3, 0.3), Math.PI - bearingDeg * DEG, 0, 'YXZ');
    this.tramCar.light(this.night);
  }

  /** Whoever has just lost their car runs off with the rest of the crowd. */
  private fleeing(game: Sandbox): CrowdBody[] {
    const seen = new Set<number>();
    const bodies = game.traffic.fleers.map(({ id, pose }): CrowdBody => {
      seen.add(id);
      let run = this.fleers.get(id);
      if (!run) {
        run = { stride: 0, ranM: pose.distanceM };
        this.fleers.set(id, run);
      }
      run.stride += strideOver(Math.abs(pose.distanceM - run.ranM), Math.abs(pose.speedMs));
      run.ranM = pose.distanceM;
      return { id: -1e6 - id, uniform: isOfficer(id), seed: ((id * 0.7548776662) % 1 + 1) % 1, at: [pose.lng, pose.lat], elevationM: pose.elevationM, headingDeg: pose.bearingDeg, stride: run.stride, speedMs: Math.abs(pose.speedMs) };
    });
    for (const id of this.fleers.keys()) if (!seen.has(id)) this.fleers.delete(id);
    return bodies;
  }

  /** Blue arcs over a vehicle whose electrics are out. */
  private crackle({ lng, lat, elevationM }: Readonly<GeoScooterState>, dt: number): void {
    if (Math.random() < dt * 9) this.effects.burst('emp', [lng, lat], elevationM + 1.2, 0.18);
  }

  // ------------------------------------------------------------------------- picture

  /** Point the camera. `focus` is what the sharp shadows gather around. */
  aim(pose: CameraPose, fovDeg: number, focus: LngLat, focusM: number, timeS: number, rider: { pose: Readonly<GeoScooterState>; driving: boolean } | null): void {
    this.rebase([pose.lng, pose.lat]);
    const { camera } = this;
    const eye = eyeOf(pose);
    this.place(eye.at, eye.altitudeM, camera.position);
    this.place([pose.lng, pose.lat], pose.altitudeM, this.lookAt);
    // Looking straight down, "up" is where the camera faces.
    const bearing = pose.bearing * DEG;
    if (pose.pitch < 2) camera.up.set(Math.sin(bearing), 0, -Math.cos(bearing));
    else camera.up.set(0, 1, 0);
    camera.lookAt(this.lookAt);
    if (pose.roll) camera.rotateZ(-pose.roll);
    camera.fov = fovDeg;
    camera.near = rider ? 0.09 : clamp(pose.distanceM * 0.05, 0.3, 12);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    if (rider) {
      const { grade, camber, pitch, bearingDeg, slipDeg, lean, lng, lat, elevationM, hopHeight } = rider.pose;
      const { group } = this.cockpit;
      this.place([lng, lat], elevationM + hopHeight, group.position);
      // On foot the hands follow the eyes; at the wheel they stay with the vehicle.
      if (rider.driving) group.rotation.set(-(Math.atan(grade) + pitch), Math.PI - (bearingDeg + slipDeg) * DEG, lean + camber, 'YXZ');
      else group.rotation.set(0, Math.PI - bearing, 0, 'YXZ');
    }
    this.place(this.effects.anchor, 0, this.effects.group.position);
    this.effects.face.copy(camera.quaternion);
    this.place(this.skids.origin, 0, this.skids.mesh.position);
    this.beacons.place((at) => this.place(at, 0, this.lookAt));
    this.place(focus, focusM, this.focus);
    this.sea.position.set(camera.position.x, WATER_LEVEL_M, camera.position.z);
    this.atmosphere.update(this.focus, camera.position, pose.distanceM, timeS);
    this.materials.tick(timeS);
    this.kit.tick(timeS);
    for (const { piece } of this.chunks.values()) piece.tick(timeS);
  }

  render(): void {
    this.renderer.info.reset();
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  /** The point on level ground, `elevationM` high, under a spot on the screen (-1..1). */
  groundUnder(x: number, y: number, elevationM: number): LngLat {
    const ray = new THREE.Vector3(x, y, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    if (ray.y > -0.004) {
      // Up in the sky: straight on in that direction.
      const far = 300 / Math.max(1e-3, Math.hypot(ray.x, ray.z));
      return this.toLngLat(this.camera.position.x + ray.x * far, this.camera.position.z + ray.z * far);
    }
    const reach = (elevationM - this.camera.position.y) / ray.y;
    return this.toLngLat(this.camera.position.x + ray.x * reach, this.camera.position.z + ray.z * reach);
  }

  private toLngLat(x: number, z: number): LngLat {
    return [this.zero[0] + x / METERS_PER_DEG_LNG, this.zero[1] - z / METERS_PER_DEG_LAT];
  }

  dispose(): void {
    for (const key of [...this.chunks.keys()]) this.removeChunk(key);
    for (const key of [...this.blocks.keys()]) this.removeBlock(key);
    this.cockpit.dispose();
    this.hands.dispose();
    this.tramCar.dispose();
    this.rails.dispose();
    this.scenery.dispose();
    this.beacons.dispose();
    this.skids.dispose();
    this.crowd.dispose();
    this.player?.dispose();
    this.atmosphere.dispose();
    disposeTree(this.scene);
    this.people.dispose();
    this.factory.dispose();
    this.kit.dispose();
    this.materials.dispose();
    for (const pass of this.composer?.passes ?? []) pass.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
