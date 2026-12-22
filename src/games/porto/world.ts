/** Assembles Porto and drives everything in it that changes over time. */
import * as THREE from 'three';
import type { ResolvedQuality } from '../../shared/types';
import { buildCityPlan } from './cityPlan';
import { disposeTree } from './geometry';
import { PortoTextures } from './textures';
import type { ColliderBox, LightingMood, PortoLandmarkId } from './types';
import { River, buildGround, type RiverPalette } from './worldGround';
import {
  createBeacons,
  createBoats,
  createCableCar,
  createMetro,
  createPedestrians,
  createSeagulls,
  createTram,
  type LivingThing,
} from './worldLife';
import { buildMonuments } from './worldMonuments';
import { buildTown, type NightGlow } from './worldTown';

export interface PortoWorld {
  group: THREE.Group;
  textures: PortoTextures;
  /** Buildings, piers, trees — never move. */
  colliders: readonly ColliderBox[];
  /** Metro and tram; positions are refreshed by `update`. */
  movingColliders: readonly ColliderBox[];
  setDiscovered(ids: ReadonlySet<PortoLandmarkId>): void;
  setWaterPalette(palette: RiverPalette, sunDirection: THREE.Vector3, night: number): void;
  /** `honkPulse` is true for the frame in which the horn sounded. */
  update(dt: number, elapsed: number, mood: LightingMood, scooterPos: THREE.Vector3, honkPulse: boolean): void;
  dispose(): void;
}

/** Real lights that jump to whichever lamps are nearest the rider. */
function createLampLights(heads: readonly THREE.Vector3[], count: number): {
  group: THREE.Group;
  update(rider: THREE.Vector3, night: number, dt: number): void;
} {
  const group = new THREE.Group();
  const lights = Array.from({ length: count }, () => {
    const light = new THREE.PointLight('#ffb35c', 0, 19, 1.7);
    group.add(light);
    return light;
  });
  let timer = 0;
  return {
    group,
    update(rider, night, dt) {
      timer -= dt;
      if (timer <= 0 && night > 0.02) {
        timer = 0.25;
        const nearest = [...heads]
          .map((head) => ({ head, d: head.distanceToSquared(rider) }))
          .sort((a, b) => a.d - b.d)
          .slice(0, count);
        // Keep a light where it is while its lamp is still one of the closest.
        const free = nearest.filter(({ head }) => !lights.some((light) => light.position.equals(head)));
        for (const light of lights) {
          if (nearest.some(({ head }) => light.position.equals(head))) continue;
          const next = free.shift();
          if (!next) continue;
          light.position.copy(next.head);
          light.intensity = 0;
        }
      }
      for (const light of lights) light.intensity += (night * 34 - light.intensity) * Math.min(1, dt * 4);
    },
  };
}

export function createPortoWorld(quality: ResolvedQuality, maxAnisotropy: number): PortoWorld {
  const textures = new PortoTextures(quality, maxAnisotropy);
  const plan = buildCityPlan();
  const group = new THREE.Group();

  const river = new River(textures);
  const town = buildTown(plan, textures, quality);
  const monuments = buildMonuments(textures, quality);
  const ground = buildGround(textures, quality);
  // None of this ever moves: bake the matrices once.
  for (const part of [ground, town.group, monuments.group, river.mesh]) {
    part.updateMatrixWorld(true);
    part.traverse((node) => {
      node.matrixAutoUpdate = false;
    });
    group.add(part);
  }

  const beacons = createBeacons(textures);
  const living: LivingThing[] = [
    createMetro(quality.shadows),
    createTram(textures, quality.shadows),
    createCableCar(quality.shadows),
    createBoats(textures, quality.shadows),
    createPedestrians(quality),
    createSeagulls(quality),
    beacons,
  ];
  for (const thing of living) group.add(thing.object);

  const lampLights = createLampLights(town.lampHeads, quality.tier === 'high' ? 4 : quality.tier === 'medium' ? 2 : 0);
  group.add(lampLights.group);

  const glows: NightGlow[] = [...town.glows, ...monuments.glows, ...living.flatMap((thing) => thing.glows ?? [])];
  let night = -1;
  const applyNight = (value: number): void => {
    for (const { material, strength } of glows) {
      if (material instanceof THREE.PointsMaterial || material instanceof THREE.MeshBasicMaterial) {
        material.opacity = strength * value;
        material.visible = value > 0.01;
      } else material.emissiveIntensity = strength * value;
    }
  };

  return {
    group,
    textures,
    colliders: plan.colliders,
    movingColliders: living.flatMap((thing) => thing.colliders ?? []),
    setDiscovered: (ids) => beacons.setDiscovered(ids),
    setWaterPalette: (palette, sunDirection, nightLevel) => river.setPalette(palette, sunDirection, nightLevel),
    update(dt, elapsed, mood, scooterPos, honkPulse) {
      const target = mood === 'dusk' ? 1 : mood === 'golden' ? 0.12 : 0;
      const next = night < 0 ? target : night + (target - night) * Math.min(1, dt * 2.2);
      if (Math.abs(next - night) > 0.0005) {
        night = next;
        applyNight(night);
      }
      river.update(elapsed);
      const context = { dt, elapsed, rider: scooterPos, honk: honkPulse };
      for (const thing of living) thing.update(context);
      lampLights.update(scooterPos, mood === 'dusk' ? night : 0, dt);
    },
    dispose() {
      disposeTree(group);
      textures.dispose();
    },
  };
}
