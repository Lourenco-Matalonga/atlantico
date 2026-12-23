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
import { LAMP_HEIGHT, TOWER_AT, WALL_TOP, buildFort, buildFresnel, buildLighthouse, buildTown } from './fortress';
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

    // ---- lantern (compact warm Fresnel inside the squat rust-red Farol da Nazaré)
    const [tx, ty, tz] = TOWER_AT;
    const lampY = ty + LAMP_HEIGHT;
    const lens = new THREE.Mesh(
      buildFresnel(),
      new THREE.MeshStandardMaterial({ color: '#ffedd0', emissive: '#ffaa38', emissiveIntensity: 1.65, roughness: 0.2, flatShading: true, fog: false }),
    );
    lens.position.set(tx, lampY, tz);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(1.52, 1.52, 2.05, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: '#9ab0b8', transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.35, depthWrite: false, fog: false }),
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

    // ---- grounded North Atlantic winter spectators behind the fort parapet
    const body = fuse([
      painted(new THREE.CapsuleGeometry(0.28, 0.62, 3, 8), '#ffffff', { at: [0, 1.08, 0], scale: [1.05, 1, 0.78] }),
      painted(new THREE.CapsuleGeometry(0.12, 0.56, 2, 6), '#171a20', { at: [-0.14, 0.38, 0] }),
      painted(new THREE.CapsuleGeometry(0.12, 0.56, 2, 6), '#171a20', { at: [0.14, 0.38, 0] }),
      painted(new THREE.SphereGeometry(0.18, 8, 7), '#22262e', { at: [0, 1.76, 0] }),
      // Arms resting calmly at sides (no pogo-hopping cheerleaders).
      painted(new THREE.CapsuleGeometry(0.08, 0.5, 2, 5), '#ffffff', { at: [-0.36, 1.02, 0], turn: [0, 0, -0.14] }),
      painted(new THREE.CapsuleGeometry(0.08, 0.5, 2, 5), '#ffffff', { at: [0.36, 1.02, 0], turn: [0, 0, 0.14] }),
    ]);
    const count = Math.round(95 * quality.particleScale);
    this.crowd = new THREE.InstancedMesh(body, new THREE.MeshLambertMaterial({ vertexColors: true }), count);
    this.crowd.frustumCulled = false;
    const jackets = ['#181c22', '#222730', '#2b3038', '#36322d', '#1e262c', '#3d2a27', '#252a26', '#2e343d'];
    const tint = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      const onWall = i < count * 0.72;
      const z = onWall ? -14 - random() * 58 : -84 - random() * 78;
      const wall = z > -26 ? 5 + 13 * ((-z - 4) / 22) ** 0.85 : z > -54 ? 16.5 : 17.5;
      const x = onWall ? -(wall - 2.2 - random() * 2.0) : -14 - random() * 12;
      const y = onWall ? FORT_Y + WALL_TOP + 0.05 : plateauAt(x, z) - 0.1;
      this.fans.push({ x, y, z, phase: random() * 6.28, pace: 0.7 + random() * 0.8 });
      this.crowd.setColorAt(i, tint.set(jackets[Math.floor(random() * jackets.length)] ?? '#222730'));
    }

    // ---- weathered Portuguese flag over the garrison
    const cloths = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const pole = new THREE.Mesh(fuse([painted(new THREE.CylinderGeometry(0.08, 0.13, 10, 8), '#c5c1b8'), painted(new THREE.SphereGeometry(0.2, 8, 6), '#a88d42', { at: [0, 5.1, 0] })]), cloths);
    pole.position.set(0, FORT_Y + WALL_TOP + 11.5, -55);
    const cloth = new THREE.PlaneGeometry(5.8, 3.8, 16, 5);
    cloth.translate(2.9, 0, 0);
    const clothColors: number[] = [];
    const clothPos = cloth.getAttribute('position');
    for (let i = 0; i < clothPos.count; i += 1) {
      const fromShield = Math.hypot(clothPos.getX(i) - 2.3, clothPos.getY(i));
      tint.set(fromShield < 0.8 ? '#c7ae42' : clothPos.getX(i) < 2.3 ? '#0e5229' : '#961820').toArray(clothColors, i * 3);
    }
    cloth.setAttribute('color', new THREE.Float32BufferAttribute(clothColors, 3));
    this.flag = new THREE.Mesh(cloth, cloths);
    this.flag.position.set(0, FORT_Y + WALL_TOP + 14.3, -55);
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
      // Calm grounded spectators watching the Atlantic swells (subtle wind shift, never hopping).
      const sway = Math.sin(clock * fan.pace + fan.phase) * 0.08;
      this.crowd.setMatrixAt(i, this.matrix.makeRotationY(fan.phase + sway).setPosition(fan.x, fan.y, fan.z));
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
