/**
 * The leg rope: two metres of urethane from the cuff on the back ankle to the plug in the tail. With the
 * board under the surfer nearly all of it is slack, and trails in a loop that cuts its own line through the
 * wake. When they part company it runs out straight.
 *
 * The loop is one weight on a spring rather than a chain of links: it cannot tangle, stretch or blow up,
 * and it looks the same at twenty frames a second as at two hundred.
 */
import * as THREE from 'three';
import { skyLit, type SkyLight } from './meshKit';
import { clamp, smoothstep } from './waveMath';

const LENGTH = 1.95;
const RINGS = 30;
const AROUND = 6;
const THICK = 0.0055;
/** A line thinner than this share of its distance from the lens would flicker. */
const LEAST = 0.0007;

export class Leash {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  /** The far end of the loop, where it cuts the water. */
  readonly bight = new THREE.Vector3();
  /** 0..1: how much of it is lying in the water. */
  wet = 0;
  private readonly position = new Float32Array(RINGS * AROUND * 3);
  private readonly normal = new Float32Array(RINGS * AROUND * 3);
  private readonly line = Array.from({ length: RINGS }, () => new THREE.Vector3());
  private readonly loop = new THREE.Vector3();
  private readonly swing = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly middle = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly along = new THREE.Vector3();
  private readonly over = new THREE.Vector3();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private fresh = true;

  constructor(sky?: SkyLight) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('normal', new THREE.BufferAttribute(this.normal, 3).setUsage(THREE.DynamicDrawUsage));
    const index: number[] = [];
    for (let j = 0; j < RINGS - 1; j += 1) {
      for (let i = 0; i < AROUND; i += 1) {
        const a = j * AROUND + i;
        const b = j * AROUND + ((i + 1) % AROUND);
        index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
      }
    }
    geometry.setIndex(index);
    const material = new THREE.MeshStandardMaterial({ color: '#a9bab6', roughness: 0.3, envMapIntensity: 0.6, side: THREE.DoubleSide });
    if (sky) skyLit(material, sky, 1.3);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'leash';
    this.mesh.frustumCulled = false;
  }

  /** Forget where it was: the surfer has been put somewhere else. */
  reset(): void {
    this.fresh = true;
  }

  /**
   * `flow`: how the water runs past the surfer, metres a second. `surface`: height of the water at a point.
   * `lens`: where it is being looked at from.
   */
  update(ankle: THREE.Vector3, plug: THREE.Vector3, flow: THREE.Vector3, surface: (x: number, z: number) => number, lens: THREE.Vector3, clock: number, dt: number): void {
    const { target, loop, swing, middle, side, line, a, b } = this;
    const apart = ankle.distanceTo(plug);
    const slack = 0.5 * Math.sqrt(Math.max(LENGTH ** 2 - apart ** 2, 0));
    const pace = flow.length();
    middle.lerpVectors(ankle, plug, 0.5);
    // Standing still it hangs; at speed the water takes it straight out behind.
    target.copy(flow).multiplyScalar(1 / Math.max(pace, 4));
    target.y -= 0.75 * (1 - smoothstep(2, 14, pace)) + 0.12;
    target.normalize().multiplyScalar(slack);
    if (this.fresh || dt > 0.1) {
      loop.copy(target);
      swing.set(0, 0, 0);
      this.fresh = false;
    } else if (dt > 0) {
      const steps = Math.ceil(dt / 0.012);
      const h = dt / steps;
      for (let i = 0; i < steps; i += 1) {
        swing.addScaledVector(this.along.subVectors(target, loop), 95 * h).multiplyScalar(Math.exp(-9 * h));
        loop.addScaledVector(swing, h);
      }
      loop.clampLength(0, slack);
    }

    side.set(-loop.z, 0, loop.x);
    if (side.lengthSq() < 1e-8) side.set(0, 0, 1);
    side.normalize();
    // Two sides of a narrow loop, open enough that it reads as one from behind.
    const open = 0.1 + 0.07 * Math.sin(clock * 2.3);
    a.copy(ankle).addScaledVector(loop, 1.3).addScaledVector(side, open);
    b.copy(plug).addScaledVector(loop, 1.3).addScaledVector(side, -open);
    let under = 0;
    for (let j = 0; j < RINGS; j += 1) {
      const t = j / (RINGS - 1);
      const u = 1 - t;
      const at = line[j]!;
      at.copy(ankle).multiplyScalar(u * u * u).addScaledVector(a, 3 * u * u * t).addScaledVector(b, 3 * u * t * t).addScaledVector(plug, t * t * t);
      // Water never lets a line lie still.
      const loose = Math.sin(Math.PI * t) ** 2 * clamp(slack, 0, 1) * smoothstep(1, 8, pace);
      at.addScaledVector(side, 0.035 * loose * Math.sin(17 * t - clock * 21));
      at.y += 0.02 * loose * Math.sin(23 * t - clock * 27 + 1);
      const floor = surface(at.x, at.z) + 0.012;
      if (at.y < floor + 0.05) under += loose;
      if (t > 0.04 && t < 0.96) at.y = Math.max(at.y, floor);
    }
    this.wet = clamp(under / (0.3 * RINGS), 0, 1);
    this.bight.copy(line[RINGS >> 1]!);
    this.skin(lens);
  }

  private skin(lens: THREE.Vector3): void {
    const { line, along, side, over } = this;
    let k = 0;
    for (let j = 0; j < RINGS; j += 1) {
      const at = line[j]!;
      along.subVectors(line[Math.min(j + 1, RINGS - 1)]!, line[Math.max(j - 1, 0)]!);
      if (along.lengthSq() < 1e-10) along.set(1, 0, 0);
      along.normalize();
      side.set(0, 1, 0).cross(along);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      side.normalize();
      over.crossVectors(along, side);
      const r = Math.max(THICK, LEAST * at.distanceTo(lens));
      for (let i = 0; i < AROUND; i += 1) {
        const angle = (i / AROUND) * Math.PI * 2;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const nx = side.x * c + over.x * s;
        const ny = side.y * c + over.y * s;
        const nz = side.z * c + over.z * s;
        this.position[k] = at.x + nx * r;
        this.position[k + 1] = at.y + ny * r;
        this.position[k + 2] = at.z + nz * r;
        this.normal[k] = nx;
        this.normal[k + 1] = ny;
        this.normal[k + 2] = nz;
        k += 3;
      }
    }
    this.mesh.geometry.getAttribute('position').needsUpdate = true;
    this.mesh.geometry.getAttribute('normal').needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
