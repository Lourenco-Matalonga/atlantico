/** Three.js inside MapLibre: everyone on the street, the façades, the Douro bridges and the action, drawn into the map's own depth buffer. */
import { MercatorCoordinate, type CustomLayerInterface, type CustomRenderMethodInput, type Map as MapLibreMap } from 'maplibre-gl';
import * as THREE from 'three';
import { buildBridges, type PlacedBridge } from './bridgeMesh';
import { CharacterMesh, easeAngle, type CharacterMotion } from './characterMesh';
import type { CityBlocks } from './cityBlocks';
import { Effects, HeistBeacons } from './effects';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, travel, type GeoScooterState } from './geoPhysics';
import { disposeTree } from './geometry';
import { EXAGGERATION, MOODS } from './mapStyle';
import { AIM_SECONDS, type Sandbox } from './sandbox';
import type { LightingMood, LngLat } from './types';
import { HIP_HEIGHT_M, SEATS, VehicleFactory, type VehicleLook, type VehicleMesh } from './vehicleMeshes';
import { getVehicle, type Vehicle } from './vehicles';
import { OUTFITS, wearOutfit } from './wardrobe';

const DEG = Math.PI / 180;
const PERSON_SCALE = 1.35;
/** Beyond this, a vehicle is a few pixels behind several streets of houses. */
const ACTOR_RANGE_M = 330;

/**
 * Matrix from local metres (+x east, +y up, +z south) around a point to MapLibre's
 * mercator world (+x east, +y south, +z up). It mirrors handedness exactly once, as
 * MapLibre's own projection does, so front faces stay front faces.
 */
export function localToMercator(origin: { x: number; y: number; z: number }, unitsPerMeter: number, out = new THREE.Matrix4()): THREE.Matrix4 {
  const s = unitsPerMeter;
  // prettier-ignore
  return out.set(
    s, 0, 0, origin.x,
    0, 0, s, origin.y,
    0, s, 0, origin.z,
    0, 0, 0, 1,
  );
}

export interface PlayerAction {
  braking: boolean;
  boosting: boolean;
  /** Handlebar position. */
  steer: number;
  /** Trying on clothes: step out of a closed car so they can be seen. */
  fitting: boolean;
}

export class SceneLayer implements CustomLayerInterface {
  readonly id = 'scene';
  readonly type = 'custom' as const;
  readonly renderingMode = '3d' as const;
  readonly effects = new Effects(EXAGGERATION);

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera();
  private readonly hemisphere = new THREE.HemisphereLight();
  private readonly sun = new THREE.DirectionalLight();
  private readonly factory = new VehicleFactory();
  private readonly beacons = new HeistBeacons();
  private readonly bridges: PlacedBridge[] = buildBridges();
  private readonly vehicles = new Map<number, VehicleMesh>();
  private readonly fleers = new Map<number, CharacterMesh>();
  private player: CharacterMesh | null = null;
  private heading = 0;
  private renderer: THREE.WebGLRenderer | null = null;

  private origin = { lng: 0, lat: 0, altitude: 0 };
  private readonly toMercator = new THREE.Matrix4();
  private readonly clip = new THREE.Matrix4();
  private readonly inverse = new THREE.Matrix4();
  private readonly eye = new THREE.Vector4();
  private readonly lookAt = new THREE.Vector3(0, 1, 0);

  constructor(private readonly city: CityBlocks) {
    // The camera's matrices are written by hand every frame.
    this.camera.matrixAutoUpdate = false;
    this.camera.matrixWorldAutoUpdate = false;
    this.scene.add(this.hemisphere, this.sun, city.group, this.effects.group, this.beacons.group, ...this.bridges.map((bridge) => bridge.group));
  }

  onAdd(map: MapLibreMap, gl: WebGL2RenderingContext): void {
    this.renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  }

  onRemove(): void {
    disposeTree(this.scene);
    this.factory.dispose();
    // Frees Three's programs and buffers; the WebGL context itself belongs to the map.
    this.renderer?.dispose();
    this.renderer = null;
  }

  setMood(mood: LightingMood): void {
    const { sun, sunStrength, hemisphere, facade, night } = MOODS[mood];
    const azimuth = THREE.MathUtils.degToRad(sun.azimuth);
    const altitude = THREE.MathUtils.degToRad(sun.altitude);
    this.sun.position.set(Math.sin(azimuth) * Math.cos(altitude), Math.sin(altitude), -Math.cos(azimuth) * Math.cos(altitude));
    this.sun.color.set(sun.color);
    this.sun.intensity = sunStrength;
    this.hemisphere.color.set(hemisphere.sky);
    this.hemisphere.groundColor.set(hemisphere.ground);
    this.hemisphere.intensity = hemisphere.intensity;
    this.factory.setNight(night);
    this.city.setLight({ ...facade, sunDirection: this.sun.position, sun: sun.color, night });
  }

  /** Pose everything for the next map frame. */
  update(game: Sandbox, dt: number, action: PlayerAction, groundAt: (at: LngLat) => number | null): void {
    const { pose, car } = game;
    this.origin = { lng: pose.lng, lat: pose.lat, altitude: pose.elevationM * EXAGGERATION };

    const seen = new Set<number>();
    const show = (vehicle: Vehicle, state: Readonly<GeoScooterState>, look: Omit<VehicleLook, 'slope'>): VehicleMesh => {
      seen.add(vehicle.id);
      let mesh = this.vehicles.get(vehicle.id);
      if (!mesh) {
        mesh = this.factory.create(vehicle.kind, vehicle.paint, vehicle.id);
        this.vehicles.set(vehicle.id, mesh);
        this.scene.add(mesh.group);
      }
      this.put(mesh.group, state);
      mesh.update(state, dt, { ...look, slope: Math.atan(state.grade * EXAGGERATION) });
      return mesh;
    };

    const ridden = car ? show(car, pose, { braking: action.braking, boosting: action.boosting, siren: car.kind === 'police', rider: false }) : null;
    for (const { car: other, pose: state, occupied, stunS, haltS } of game.traffic.vehicles) {
      if (this.distance(state) > ACTOR_RANGE_M) continue;
      show(other, state, { braking: occupied && (haltS > 0 || state.speedMs < 0.5), boosting: false, siren: false, rider: occupied });
      if (stunS > 0) this.crackle(state, dt);
    }
    for (const { car: other, pose: state, stunS } of game.police.cruisers) {
      if (this.distance(state) > ACTOR_RANGE_M) continue;
      show(other, state, { braking: stunS > 0 || state.speedMs < 0.5, boosting: false, siren: stunS === 0, rider: false });
      if (stunS > 0) this.crackle(state, dt);
    }
    for (const [id, mesh] of this.vehicles) {
      if (seen.has(id)) continue;
      // Geometry and materials are shared, so there is nothing to free.
      this.scene.remove(mesh.group);
      this.vehicles.delete(id);
    }

    this.updatePlayer(game, dt, action, ridden);
    this.updateFleers(game, dt);
    this.beacons.update(dt, [pose.lng, pose.lat], (id) => game.heists.isReady(id), groundAt);
    this.effects.update(dt);
  }

  render(_gl: WebGL2RenderingContext, options: CustomRenderMethodInput): void {
    const { renderer, camera } = this;
    if (!renderer) return;
    const origin = MercatorCoordinate.fromLngLat([this.origin.lng, this.origin.lat], this.origin.altitude);
    const unitsPerMeter = origin.meterInMercatorCoordinateUnits();
    const position = ([lng, lat]: LngLat): { x: number; y: number; z: number } => {
      const place = MercatorCoordinate.fromLngLat([lng, lat], 0);
      return { x: (place.x - origin.x) / unitsPerMeter, y: -this.origin.altitude, z: (place.y - origin.y) / unitsPerMeter };
    };
    for (const { group, origin: at } of this.bridges) {
      group.position.copy(position([at[0], at[1]]));
      group.scale.y = EXAGGERATION;
    }
    this.city.place(position);
    this.beacons.place(position);
    this.effects.group.position.copy(position(this.effects.anchor));

    // Everything is relative to the player, so 32-bit GPU floats never see world coordinates.
    this.clip.fromArray(options.defaultProjectionData.mainMatrix).multiply(localToMercator(origin, unitsPerMeter, this.toMercator));

    // Shading needs a real eye position, so split `clip` into projection × view. The eye is the
    // one point a projection sends to (0, 0, z, 0); the product stays exact whatever view we pick.
    this.eye.set(0, 0, 1, 0).applyMatrix4(this.inverse.copy(this.clip).invert());
    camera.position.set(this.eye.x, this.eye.y, this.eye.z).divideScalar(this.eye.w);
    camera.lookAt(this.lookAt);
    camera.updateMatrix();
    camera.matrixWorld.copy(camera.matrix);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.projectionMatrix.multiplyMatrices(this.clip, camera.matrixWorld);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    const { drawingBufferWidth, drawingBufferHeight } = _gl;
    renderer.setViewport(0, 0, drawingBufferWidth, drawingBufferHeight);
    renderer.resetState();
    renderer.render(this.scene, camera);
  }

  // -------------------------------------------------------------------------- people

  private updatePlayer(game: Sandbox, dt: number, action: PlayerAction, ridden: VehicleMesh | null): void {
    const { pose, car, look, gear, sinceShotS, aimedAt } = game;
    this.player ??= new CharacterMesh(look);
    const { player } = this;
    player.wear(look);

    const seat = car ? SEATS[car.kind] : undefined;
    const motion: CharacterMotion = {
      stance: seat?.stance ?? 'foot',
      speedMs: car ? 0 : pose.speedMs,
      distanceM: pose.distanceM,
      airM: car ? 0 : pose.hopHeight,
      gear: action.fitting ? 'unarmed' : gear,
      sinceShotS: action.fitting ? Infinity : sinceShotS,
      aim: (aimedAt - pose.bearingDeg) * DEG,
      steer: action.steer,
    };
    motion.aim = Math.atan2(Math.sin(motion.aim), Math.cos(motion.aim));

    const { group } = player;
    if (seat && ridden) {
      if (group.parent !== ridden.saddle) ridden.saddle.add(group);
      group.visible = true;
      group.scale.setScalar(1);
      group.position.set(seat.at[0], seat.at[1] - HIP_HEIGHT_M, seat.at[2]);
      group.rotation.y = 0;
    } else {
      if (group.parent !== this.scene) this.scene.add(group);
      group.visible = !car || action.fitting;
      group.scale.setScalar(PERSON_SCALE);
      const beside = car ? travel([pose.lng, pose.lat], pose.bearingDeg - 90, getVehicle(car.kind).halfWidthM + 0.9) : null;
      this.put(group, beside ? { ...pose, lng: beside[0], lat: beside[1] } : pose);
      group.position.y += pose.hopHeight;
      const facing = !car && sinceShotS < AIM_SECONDS ? aimedAt : pose.bearingDeg;
      this.heading = easeAngle(this.heading, Math.PI - facing * DEG, 18, dt);
      group.rotation.y = this.heading;
    }
    player.update(motion, dt);
  }

  private updateFleers(game: Sandbox, dt: number): void {
    const seen = new Set<number>();
    for (const { id, pose } of game.traffic.fleers) {
      seen.add(id);
      let mesh = this.fleers.get(id);
      if (!mesh) {
        mesh = new CharacterMesh(wearOutfit(OUTFITS[id % OUTFITS.length]!.id));
        this.fleers.set(id, mesh);
        this.scene.add(mesh.group);
      }
      mesh.group.scale.setScalar(PERSON_SCALE);
      this.put(mesh.group, pose);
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

  // ------------------------------------------------------------------------- helpers

  /** Stand something on the road, relative to the player. */
  private put(group: THREE.Object3D, { lng, lat, elevationM }: Readonly<GeoScooterState>): void {
    group.position.set((lng - this.origin.lng) * METERS_PER_DEG_LNG, elevationM * EXAGGERATION - this.origin.altitude, -(lat - this.origin.lat) * METERS_PER_DEG_LAT);
  }

  private distance({ lng, lat }: Readonly<GeoScooterState>): number {
    return Math.hypot((lng - this.origin.lng) * METERS_PER_DEG_LNG, (lat - this.origin.lat) * METERS_PER_DEG_LAT);
  }

  /** Blue arcs over a vehicle whose electrics are out. */
  private crackle({ lng, lat, elevationM }: Readonly<GeoScooterState>, dt: number): void {
    if (Math.random() < dt * 9) this.effects.burst('emp', [lng, lat], elevationM + 1.2, 0.18);
  }
}
