/** Praia do Norte: the Sítio headland, Fort of São Miguel Arcanjo, the Farol and the beach. */
import * as THREE from 'three';
import type { ResolvedQuality } from '../../shared/types';
import type { EnvUniforms } from './atmosphere';
import {
  createApronMaterial,
  createBeamMaterial,
  createGlareMaterial,
  createMasonryMaterial,
  createMistMaterial,
  createPaintMaterial,
  createRockMaterial,
} from './coastMaterials';
import { createSurfaceMaps, disposeSurfaceMaps, type SurfaceMaps } from './coastTextures';
import { LAMP_HEIGHT, TOWER_AT, buildFort, buildFresnel, buildLighthouse, buildTown } from './fortress';
import { disposeTree, fuse, painted } from './meshKit';
import { createRandom } from './noiseTexture';
import { FORT_Y, buildMist, buildRockwork, buildShore, plateauAt } from './terrain';
import { SHORE_Z } from './waterShader';

/**
 * Seaward tip of the headland and how much larger than life it is built. The group's
 * origin is the headland: the lineup lies toward +x, open beach beyond that.
 */
const TIP_Z = -172;
const SCALE = 1.55;
const BEAM_LENGTH = 420;

/** What each tier can afford. Phones get the same coast with fewer, softer pieces. */
const BUDGET: Record<ResolvedQuality['tier'], { maps: 256 | 512; anisotropy: number; veils: number; blasts: number; houses: number }> = {
  high: { maps: 512, anisotropy: 8, veils: 16, blasts: 46, houses: 92 },
  medium: { maps: 512, anisotropy: 4, veils: 11, blasts: 28, houses: 70 },
  low: { maps: 256, anisotropy: 2, veils: 6, blasts: 12, houses: 44 },
};

/** `position` = distance along the beam, side of it, and which way it points. */
function beamGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  const steps = 14;
  for (const way of [-1, 1]) {
    for (let i = 0; i <= steps; i += 1) {
      const start = positions.length / 3;
      positions.push((i / steps) ** 1.6, -1, way, (i / steps) ** 1.6, 1, way);
      if (i < steps) index.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

interface Fan {
  x: number;
  y: number;
  z: number;
  phase: number;
  pace: number;
}

export class Coastline {
  readonly group = new THREE.Group();
  private readonly headland = new THREE.Group();
  private readonly beams: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly glare: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly crowd: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly fans: Fan[] = [];
  private readonly flag: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  private readonly matrix = new THREE.Matrix4();
  private readonly maps: readonly SurfaceMaps[];

  constructor(quality: ResolvedQuality, env: EnvUniforms) {
    const random = createRandom(1577);
    const budget = BUDGET[quality.tier];
    const rock = createSurfaceMaps('rock', budget.maps, budget.anisotropy);
    const masonry = createSurfaceMaps('masonry', budget.maps, budget.anisotropy);
    this.maps = [rock, masonry];

    const work = buildRockwork(quality.tier);
    const cliff = new THREE.Mesh(work.rock, createRockMaterial(rock, env, SCALE, false));
    const fort = new THREE.Mesh(buildFort(), createMasonryMaterial(masonry, env, SCALE));
    const paint = createPaintMaterial(env, SCALE, 0.72);
    const tower = new THREE.Mesh(buildLighthouse(), paint);
    const town = new THREE.Mesh(buildTown(random, budget.houses), paint);

    const apron = new THREE.Mesh(work.apron, createApronMaterial(env));
    apron.renderOrder = 1;
    const mist = new THREE.Mesh(buildMist(work.impacts, budget.veils, budget.blasts), createMistMaterial(env));
    mist.frustumCulled = false;
    mist.renderOrder = 1;

    // ---- lantern
    const [tx, ty, tz] = TOWER_AT;
    const lampY = ty + LAMP_HEIGHT;
    const lens = new THREE.Mesh(
      buildFresnel(),
      new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffb648', emissiveIntensity: 1.7, roughness: 0.18, flatShading: true, fog: false }),
    );
    lens.position.set(tx, lampY, tz);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 3.4, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: '#bcd6dc', transparent: true, opacity: 0.24, roughness: 0.08, metalness: 0.4, depthWrite: false, fog: false }),
    );
    glass.position.copy(lens.position);
    this.beams = new THREE.Mesh(beamGeometry(), createBeamMaterial(env, BEAM_LENGTH));
    this.beams.position.copy(lens.position);
    this.beams.frustumCulled = false;
    this.beams.renderOrder = 1;
    this.glare = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), createGlareMaterial(env));
    this.glare.position.copy(lens.position);
    this.glare.frustumCulled = false;
    this.glare.renderOrder = 1;

    // ---- the crowd on the walls
    const body = fuse([
      painted(new THREE.CapsuleGeometry(0.3, 0.6, 3, 8), '#ffffff', { at: [0, 1.15, 0], scale: [1.1, 1, 0.8] }),
      painted(new THREE.CapsuleGeometry(0.13, 0.6, 2, 6), '#2c3140', { at: [-0.15, 0.4, 0] }),
      painted(new THREE.CapsuleGeometry(0.13, 0.6, 2, 6), '#2c3140', { at: [0.15, 0.4, 0] }),
      painted(new THREE.SphereGeometry(0.2, 8, 7), '#d9a47c', { at: [0, 1.95, 0] }),
      painted(new THREE.CapsuleGeometry(0.09, 0.6, 2, 5), '#ffffff', { at: [-0.45, 1.75, 0], turn: [0, 0, 0.45] }),
      painted(new THREE.CapsuleGeometry(0.09, 0.6, 2, 5), '#ffffff', { at: [0.45, 1.75, 0], turn: [0, 0, -0.45] }),
    ]);
    const count = Math.round(130 * quality.particleScale);
    this.crowd = new THREE.InstancedMesh(body, new THREE.MeshLambertMaterial({ vertexColors: true }), count);
    this.crowd.frustumCulled = false;
    const jackets = ['#e4572e', '#f5bd60', '#1e64b7', '#22a48c', '#f7f4ec', '#c4223f', '#2b2d42', '#5b6478'];
    const tint = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      const onWall = i < count * 0.72;
      const z = onWall ? -11 - random() * 64 : -86 - random() * 80;
      // Three deep behind the parapet, which narrows toward the sea.
      const wall = z > -30 ? 5 + 15 * ((-z - 3) / 27) ** 0.85 : z > -58 ? 17.5 : 18.5;
      const x = onWall ? -(wall - 2.4 - random() * 2.2) : -14 - random() * 13;
      const y = onWall ? FORT_Y + 13.1 : plateauAt(x, z) - 0.1;
      this.fans.push({ x, y, z, phase: random() * 6.28, pace: 3 + random() * 4 });
      this.crowd.setColorAt(i, tint.set(jackets[Math.floor(random() * jackets.length)] ?? '#ffffff'));
    }

    // ---- flag over the keep
    const cloths = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const pole = new THREE.Mesh(fuse([painted(new THREE.CylinderGeometry(0.1, 0.16, 13, 8), '#e4e2dc'), painted(new THREE.SphereGeometry(0.26, 8, 6), '#d9b44a', { at: [0, 6.6, 0] })]), cloths);
    pole.position.set(0, FORT_Y + 27, -50);
    const cloth = new THREE.PlaneGeometry(7.5, 5, 18, 6);
    cloth.translate(3.75, 0, 0);
    const clothColors: number[] = [];
    const clothPos = cloth.getAttribute('position');
    for (let i = 0; i < clothPos.count; i += 1) {
      const fromShield = Math.hypot(clothPos.getX(i) - 3, clothPos.getY(i));
      tint.set(fromShield < 1 ? '#f2d64b' : clothPos.getX(i) < 3 ? '#0a6b32' : '#c9101d').toArray(clothColors, i * 3);
    }
    cloth.setAttribute('color', new THREE.Float32BufferAttribute(clothColors, 3));
    this.flag = new THREE.Mesh(cloth, cloths);
    this.flag.position.set(0, FORT_Y + 30.7, -50);
    this.flag.rotation.y = -2.3;

    this.headland.add(cliff, fort, tower, town, apron, mist, lens, glass, this.beams, this.glare, this.crowd, pole, this.flag);
    // Built with its busy side toward -x: mirrored, so the fort and the crowd face the lineup.
    this.headland.scale.set(-SCALE, SCALE, SCALE);
    this.headland.position.set(0, 0, TIP_Z);
    const shore = new THREE.Mesh(buildShore(quality.tier, SHORE_Z), createRockMaterial(rock, env, 1, true));
    this.group.add(this.headland, shore);
  }

  /** `beam` 0..1: how visible the light is in this weather. */
  update(x: number, clock: number, beam: number): void {
    this.group.position.x = x;
    this.beams.rotation.y = clock * 0.42;
    const strength = 0.1 + 0.55 * beam;
    this.beams.material.uniforms.uStrength!.value = strength;
    this.glare.material.uniforms.uStrength!.value = strength;
    // The mirrored group turns the other way round: flash as either beam sweeps the lineup.
    this.glare.material.uniforms.uSweep!.value = clock * 0.42;
    this.fans.forEach((fan, i) => {
      const hop = Math.max(Math.sin(clock * fan.pace + fan.phase), 0) * 0.35;
      this.crowd.setMatrixAt(i, this.matrix.makeRotationY(fan.phase).setPosition(fan.x, fan.y + hop, fan.z));
    });
    this.crowd.instanceMatrix.needsUpdate = true;
    const cloth = this.flag.geometry.getAttribute('position');
    for (let i = 0; i < cloth.count; i += 1) {
      const along = cloth.getX(i);
      cloth.setZ(i, Math.sin(along * 1.1 - clock * 7 + cloth.getY(i) * 0.4) * 0.12 * along);
    }
    cloth.needsUpdate = true;
  }

  dispose(): void {
    disposeTree(this.group);
    for (const maps of this.maps) disposeSurfaceMaps(maps);
    this.group.removeFromParent();
  }
}
