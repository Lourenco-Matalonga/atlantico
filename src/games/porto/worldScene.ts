/** The scene: the streamed city, everyone in its streets, the light it stands in and the picture it makes. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { ResolvedQuality } from '../../shared/types';
import { Atmosphere } from './atmosphere';
import { buildBridges, type PlacedBridge } from './bridgeMesh';
import { eyeOf, type CameraPose } from './cameraRig';
import { CharacterMesh, easeAngle, type CharacterMotion } from './characterMesh';
import { Cockpit } from './cockpit';
import { CrowdMesh, contactShadow } from './crowdMesh';
import { WATER_LEVEL_M } from './demLoader';
import { Effects, HeistBeacons } from './effects';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, clamp, kmh, travel, type GeoScooterState } from './geoPhysics';
import { disposeTree } from './geometry';
import { buildLandmarks, type PlacedLandmark } from './landmarkMesh';
import type { CitySink } from './osmTileStream';
import { CityMaterials } from './pbrMaterials';
import type { CityTextures } from './pbrTextures';
import type { Walker } from './pedestrians';
import { AIM_SECONDS, type Sandbox } from './sandbox';
import { PropKit } from './streetProps';
import { assembleBlock, assembleChunk, type CityPiece } from './tileMeshBuilder';
import type { LightingMood, LngLat } from './types';
import { HIP_HEIGHT_M, SEATS, VehicleFactory, type VehicleLook, type VehicleMesh } from './vehicleMeshes';
import { getVehicle, type Vehicle } from './vehicles';
import { OUTFITS, wearOutfit } from './wardrobe';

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
}

interface Piece {
  origin: LngLat;
  piece: CityPiece;
}

export class WorldScene implements CitySink {
  readonly effects = new Effects();
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(52, 1, 0.3, FAR_M);
  private readonly atmosphere: Atmosphere;
  private readonly materials: CityMaterials;
  private readonly kit = new PropKit();
  private readonly factory = new VehicleFactory();
  private readonly beacons = new HeistBeacons();
  private readonly bridges: PlacedBridge[];
  private readonly landmarks: PlacedLandmark[];
  private readonly cockpit = new Cockpit();
  private readonly crowd: CrowdMesh;
  private readonly sea: THREE.Mesh;
  private readonly composer: EffectComposer | null;
  private readonly chunks = new Map<string, Piece & { cell: readonly [number, number] }>();
  private readonly blocks = new Map<string, Piece>();
  private readonly vehicles = new Map<number, VehicleMesh>();
  private readonly fleers = new Map<number, CharacterMesh>();
  private player: CharacterMesh | null = null;
  /** Under the player's own feet; everyone else on foot gets a copy. */
  private readonly footing = contactShadow();
  private readonly headlight = new THREE.SpotLight('#ffe2b4', 0, 60, 0.55, 0.85, 1);
  private night = 0;
  private heading = 0;
  private zero: LngLat = HOME;
  private readonly focus = new THREE.Vector3();
  private readonly lookAt = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, quality: ResolvedQuality, crowdSize: number, reachM: number) {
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
    this.crowd = new CrowdMesh(crowdSize);
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(SEA_REACH_M * 2, SEA_REACH_M * 2).rotateX(-Math.PI / 2), this.materials.sea);
    this.sea.receiveShadow = true;
    scene.add(this.headlight, this.headlight.target, this.sea, this.crowd.mesh, this.effects.group, this.beacons.group, this.cockpit.group, ...this.bridges.map(({ group }) => group), ...this.landmarks.map(({ group }) => group));
    this.settle();

    this.composer = post ? this.buildComposer() : null;
  }

  private buildComposer(): EffectComposer {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(this.renderer, target);
    composer.addPass(new RenderPass(this.scene, this.camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.5, 1.15));
    composer.addPass(new OutputPass());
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
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.composer?.setPixelRatio(pixelRatio);
    this.composer?.setSize(width, height);
    this.camera.aspect = width / Math.max(1, height);
  }

  // --------------------------------------------------------------------------- city

  addChunk: CitySink['addChunk'] = (key, origin, cell, chunk) => {
    const piece = assembleChunk(chunk, this.materials, this.kit);
    this.chunks.set(key, { origin, piece, cell });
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
    this.blocks.set(key, { origin, piece });
    this.stand(piece.group, origin);
    this.scene.add(piece.group);
  };

  removeBlock: CitySink['removeBlock'] = (key) => {
    this.blocks.get(key)?.piece.dispose();
    this.blocks.delete(key);
  };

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
    this.materials.setSeaShift((this.zero[0] - HOME[0]) * METERS_PER_DEG_LNG, (HOME[1] - this.zero[1]) * METERS_PER_DEG_LAT);
  }

  // -------------------------------------------------------------------------- actors

  /** Pose everyone for the next frame. */
  update(game: Sandbox, walkers: readonly Walker[], dt: number, action: PlayerAction, groundAt: (at: LngLat) => number | null): void {
    const { pose, car } = game;
    const here: LngLat = [pose.lng, pose.lat];
    const near = (state: Readonly<GeoScooterState>): boolean =>
      Math.hypot((state.lng - pose.lng) * METERS_PER_DEG_LNG, (state.lat - pose.lat) * METERS_PER_DEG_LAT) < ACTOR_RANGE_M;

    const seen = new Set<number>();
    const show = (vehicle: Vehicle, state: Readonly<GeoScooterState>, look: Omit<VehicleLook, 'slope'>): VehicleMesh => {
      seen.add(vehicle.id);
      let mesh = this.vehicles.get(vehicle.id);
      if (!mesh) {
        mesh = this.factory.create(vehicle.kind, vehicle.paint, vehicle.id);
        this.vehicles.set(vehicle.id, mesh);
        this.scene.add(mesh.group);
      }
      this.place([state.lng, state.lat], state.elevationM, mesh.group.position);
      mesh.update(state, dt, { ...look, slope: Math.atan(state.grade) });
      return mesh;
    };

    const ridden = car ? show(car, pose, { braking: action.braking, boosting: action.boosting, siren: car.kind === 'police', rider: false }) : null;
    ridden?.seenFrom(action.firstPerson ? 'inside' : 'behind');
    for (const { car: other, pose: state, occupied, stunS, haltS } of game.traffic.vehicles) {
      if (!near(state)) continue;
      show(other, state, { braking: occupied && (haltS > 0 || state.speedMs < 0.5), boosting: false, siren: false, rider: occupied }).seenFrom('street');
      if (stunS > 0) this.crackle(state, dt);
    }
    for (const { car: other, pose: state, stunS } of game.police.cruisers) {
      if (!near(state)) continue;
      show(other, state, { braking: stunS > 0 || state.speedMs < 0.5, boosting: false, siren: stunS === 0, rider: false }).seenFrom('street');
      if (stunS > 0) this.crackle(state, dt);
    }
    for (const [id, mesh] of this.vehicles) {
      if (seen.has(id)) continue;
      // Geometry and materials are shared, so there is nothing to free.
      this.scene.remove(mesh.group);
      this.vehicles.delete(id);
    }

    this.shine(car, pose);
    this.updatePlayer(game, dt, action, ridden);
    this.updateCockpit(game, action);
    this.updateFleers(game, dt);
    this.crowd.update(walkers, this.place);
    this.beacons.update(dt, here, (id) => game.heists.isReady(id), groundAt);
    this.effects.update(dt);
    for (const landmark of this.landmarks) {
      const ground = groundAt(landmark.at);
      landmark.group.visible = ground !== null || landmark.group.position.y > 0;
      if (ground !== null && Math.abs(ground - landmark.group.position.y) > 0.05) this.stand(landmark.group, landmark.at, ground);
    }
  }

  /** The player's headlights light the street for real. Always in the scene, so dusk needs no new shaders. */
  private shine(car: Vehicle | null, { lng, lat, elevationM, hopHeight, bearingDeg, slipDeg, grade }: Readonly<GeoScooterState>): void {
    const { headlight } = this;
    headlight.intensity = car ? this.night * 13 : 0;
    if (!car) return;
    const { halfLengthM } = getVehicle(car.kind);
    const heading = bearingDeg + slipDeg;
    this.place(travel([lng, lat], heading, halfLengthM - 0.1), elevationM + hopHeight + 0.75 + halfLengthM * grade, headlight.position);
    this.place(travel([lng, lat], heading, halfLengthM + 14), elevationM + hopHeight + 14 * grade, headlight.target.position);
    headlight.target.updateMatrixWorld();
  }

  private updatePlayer(game: Sandbox, dt: number, action: PlayerAction, ridden: VehicleMesh | null): void {
    const { pose, car, look, gear, sinceShotS, aimedAt } = game;
    this.player ??= new CharacterMesh(look);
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
    };

    const { group } = player;
    if (this.footing.parent !== group) group.add(this.footing);
    this.footing.visible = !seat && pose.hopHeight < 0.02;
    if (seat && ridden) {
      if (group.parent !== ridden.saddle) ridden.saddle.add(group);
      group.visible = !action.firstPerson;
      group.position.set(seat.at[0], seat.at[1] - HIP_HEIGHT_M, seat.at[2]);
      group.rotation.y = 0;
    } else {
      if (group.parent !== this.scene) this.scene.add(group);
      group.visible = (!car || action.fitting) && !action.firstPerson;
      const beside = car ? travel([pose.lng, pose.lat], pose.bearingDeg - 90, getVehicle(car.kind).halfWidthM + 0.9) : null;
      this.place(beside ?? [pose.lng, pose.lat], pose.elevationM + pose.hopHeight, group.position);
      const facing = !car && sinceShotS < AIM_SECONDS ? aimedAt : pose.bearingDeg;
      this.heading = easeAngle(this.heading, Math.PI - facing * DEG, 18, dt);
      group.rotation.y = this.heading;
    }
    player.update(motion, dt);
  }

  private updateCockpit(game: Sandbox, { firstPerson, steer, boosting }: PlayerAction): void {
    const { group } = this.cockpit;
    group.visible = firstPerson;
    if (!firstPerson) return;
    const { pose, car, look, gear, sinceShotS } = game;
    this.cockpit.update({ kind: car?.kind ?? null, paint: car?.paint ?? '#ffffff', look, gear, sinceShotS, steer: car ? pose.steer || steer * 0.4 : 0, speedKmh: kmh(Math.abs(pose.speedMs)), boosting, distanceM: pose.distanceM, speedMs: pose.speedMs });
  }

  private updateFleers(game: Sandbox, dt: number): void {
    const seen = new Set<number>();
    for (const { id, pose } of game.traffic.fleers) {
      seen.add(id);
      let mesh = this.fleers.get(id);
      if (!mesh) {
        mesh = new CharacterMesh(wearOutfit(OUTFITS[id % OUTFITS.length]!.id));
        this.fleers.set(id, mesh);
        const footing = this.footing.clone();
        footing.visible = true;
        mesh.group.add(footing);
        this.scene.add(mesh.group);
      }
      this.place([pose.lng, pose.lat], pose.elevationM, mesh.group.position);
      mesh.group.rotation.y = Math.PI - pose.bearingDeg * DEG;
      mesh.update({ stance: 'foot', speedMs: pose.speedMs, distanceM: pose.distanceM, airM: 0, gear: 'unarmed', sinceShotS: Infinity, aim: 0, steer: 0 }, dt);
    }
    for (const [id, mesh] of this.fleers) {
      if (seen.has(id)) continue;
      this.scene.remove(mesh.group);
      disposeTree(mesh.group);
      this.fleers.delete(id);
    }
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
    this.beacons.place((at) => this.place(at, 0, this.lookAt));
    this.place(focus, focusM, this.focus);
    this.sea.position.set(camera.position.x, WATER_LEVEL_M, camera.position.z);
    this.atmosphere.update(this.focus, camera.position, pose.distanceM, timeS);
    this.materials.tick(timeS);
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
    this.crowd.dispose();
    this.atmosphere.dispose();
    disposeTree(this.scene);
    this.factory.dispose();
    this.kit.dispose();
    this.materials.dispose();
    for (const pass of this.composer?.passes ?? []) pass.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
