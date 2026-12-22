/** The crowd in one draw call: a simple figure whose limbs swing in the vertex shader. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { capsule, ellipsoid } from './geometry';
import type { Walker } from './pedestrians';
import { patched } from './pbrMaterials';

const DEG = Math.PI / 180;
const HIP_M = 0.92;
const KNEE_M = 0.48;
const SHOULDER_M = 1.4;

/** Which joint a part hangs from, and what it is made of. */
const LIMB = { body: 0, leftThigh: 1, rightThigh: 2, leftShin: 3, rightShin: 4, leftArm: 5, rightArm: 6 } as const;
const STUFF = { skin: 0, top: 1, legs: 2, hair: 3, shoes: 4 } as const;

const TOPS = ['#2f4a6b', '#b8452f', '#e9e4d8', '#3c5a48', '#c99a3a', '#1f2226', '#7f8b96', '#8d3a4a', '#d9c4a4', '#4f6fa8'] as const;
const LEGS = ['#26303f', '#1b1d21', '#6a5d4a', '#3d4a5c', '#8d8674', '#44382f'] as const;
const SKINS = ['#e3b490', '#c98f66', '#9a6442', '#f0c8a8', '#6f452c'] as const;
const HAIRS = ['#1c1512', '#4a3020', '#8a6a42', '#a9a49c', '#2b1d16'] as const;

function figure(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, limb: number, stuff: number): void => {
    const count = geometry.getAttribute('position').count;
    geometry.deleteAttribute('uv');
    geometry.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(count).fill(limb), 1));
    geometry.setAttribute('stuff', new THREE.BufferAttribute(new Float32Array(count).fill(stuff), 1));
    parts.push(geometry);
  };
  add(new THREE.CapsuleGeometry(0.155, 0.3, 3, 9).scale(1.16, 1, 0.76).translate(0, 1.2, 0), LIMB.body, STUFF.top);
  add(ellipsoid(0.21, 0.08, 0.11, 8).translate(0, 1.4, 0), LIMB.body, STUFF.top);
  add(new THREE.CylinderGeometry(0.15, 0.145, 0.16, 9).scale(1.08, 1, 0.78).translate(0, 0.95, 0), LIMB.body, STUFF.legs);
  add(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 7).translate(0, 1.5, 0), LIMB.body, STUFF.skin);
  add(ellipsoid(0.095, 0.122, 0.108, 9).translate(0, 1.63, 0.01), LIMB.body, STUFF.skin);
  add(ellipsoid(0.106, 0.105, 0.112, 9).translate(0, 1.675, -0.018), LIMB.body, STUFF.hair);
  for (const [s, thigh, shin, arm] of [[1, LIMB.leftThigh, LIMB.leftShin, LIMB.leftArm], [-1, LIMB.rightThigh, LIMB.rightShin, LIMB.rightArm]] as const) {
    add(capsule([s * 0.09, HIP_M, 0], [s * 0.09, KNEE_M, 0], 0.075, 7), thigh, STUFF.legs);
    add(capsule([s * 0.09, KNEE_M, 0], [s * 0.09, 0.13, 0], 0.058, 7), shin, STUFF.legs);
    add(ellipsoid(0.05, 0.05, 0.125, 7).translate(s * 0.09, 0.05, 0.045), shin, STUFF.shoes);
    add(capsule([s * 0.215, SHOULDER_M, 0], [s * 0.25, 1.12, -0.01], 0.05, 6), arm, STUFF.top);
    add(capsule([s * 0.25, 1.1, 0], [s * 0.25, 0.9, 0.06], 0.04, 6), arm, STUFF.top);
    add(ellipsoid(0.038, 0.055, 0.035, 6).translate(s * 0.25, 0.82, 0.075), arm, STUFF.skin);
  }
  const merged = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));
  for (const part of parts) part.dispose();
  return merged;
}

const STRIDE_VERTEX = /* glsl */ `
attribute float limb;
attribute vec2 gait;
vec3 swingAbout(vec3 p, float y, float angle) {
  float s = sin(angle), c = cos(angle);
  p.y -= y;
  return vec3(p.x, p.y * c - p.z * s + y, p.y * s + p.z * c);
}
/** pivot = false for normals, which turn but do not move. */
vec3 stride(vec3 p, bool pivot) {
  float hip = pivot ? ${HIP_M} : 0.0, knee = pivot ? ${KNEE_M} : 0.0, shoulder = pivot ? ${SHOULDER_M} : 0.0;
  bool left = mod(limb, 2.0) > 0.5;
  float phase = gait.x + (left ? 0.0 : 3.14159);
  float reach = gait.y;
  if (limb > 4.5) return swingAbout(p, shoulder, sin(phase) * reach * 0.8 - reach * 0.12);
  if (limb > 0.5) {
    if (limb > 2.5) p = swingAbout(p, knee, 0.06 + max(0.0, cos(phase)) * reach * 1.5);
    return swingAbout(p, hip, -sin(phase) * reach);
  }
  return p;
}`;

export class CrowdMesh {
  readonly mesh: THREE.InstancedMesh;
  private readonly gait: THREE.InstancedBufferAttribute;
  private readonly wear: Record<'top' | 'legs' | 'skin' | 'hair', THREE.InstancedBufferAttribute>;
  private readonly dressed: number[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();

  constructor(size: number) {
    const geometry = figure();
    const attribute = (items: number): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(size * items), items);
    this.gait = attribute(2).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.wear = { top: attribute(3), legs: attribute(3), skin: attribute(3), hair: attribute(3) };
    geometry.setAttribute('gait', this.gait);
    for (const [name, values] of Object.entries(this.wear)) geometry.setAttribute(`${name}Color`, values);
    const material = patched(new THREE.MeshStandardMaterial({ roughness: 0.86 }), {
      key: 'porto-crowd',
      uniforms: {},
      vertex: [
        ['#include <common>', `#include <common>\n${STRIDE_VERTEX}\nattribute float stuff; attribute vec3 topColor; attribute vec3 legsColor; attribute vec3 skinColor; attribute vec3 hairColor; varying vec3 vWear;`],
        ['#include <beginnormal_vertex>', 'vec3 objectNormal = stride(normal, false);'],
        ['#include <begin_vertex>', 'vec3 transformed = stride(position, true);\nvWear = stuff < 0.5 ? skinColor : stuff < 1.5 ? topColor : stuff < 2.5 ? legsColor : stuff < 3.5 ? hairColor : vec3(0.03);'],
      ],
      fragment: [
        ['#include <common>', '#include <common>\nvarying vec3 vWear;'],
        ['#include <color_fragment>', 'diffuseColor.rgb = vWear;'],
      ],
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, size);
    this.mesh.customDepthMaterial = patched(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), {
      key: 'porto-crowd-depth',
      uniforms: {},
      vertex: [['#include <common>', `#include <common>\n${STRIDE_VERTEX}`], ['#include <begin_vertex>', 'vec3 transformed = stride(position, true);']],
    });
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  update(walkers: readonly Walker[], place: (at: Walker['at'], elevationM: number, out: THREE.Vector3) => void): void {
    const { mesh, dummy, gait, dressed } = this;
    const count = Math.min(walkers.length, mesh.instanceMatrix.count);
    for (let i = 0; i < count; i += 1) {
      const walker = walkers[i]!;
      if (dressed[i] !== walker.id) this.dress(i, walker);
      place(walker.at, walker.elevationM, dummy.position);
      dummy.rotation.y = Math.PI - walker.headingDeg * DEG;
      dummy.scale.setScalar(0.93 + ((walker.seed * 13.7) % 1) * 0.13);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const running = Math.min(1, Math.max(0, (walker.speedMs - 1.8) / 2.5));
      gait.setXY(i, (walker.distanceM / (1.35 + running * 1.1)) * Math.PI * 2, Math.min(1, walker.speedMs / 0.7) * (0.42 + running * 0.45));
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    gait.needsUpdate = true;
  }

  private dress(i: number, { id, seed }: Walker): void {
    const pick = (list: readonly string[], salt: number): THREE.Color => this.color.set(list[Math.floor(((seed * salt) % 1) * list.length)]!);
    const { top, legs, skin, hair } = this.wear;
    for (const [attribute, list, salt] of [[top, TOPS, 91.7], [legs, LEGS, 57.3], [skin, SKINS, 33.1], [hair, HAIRS, 71.9]] as const) {
      const { r, g, b } = pick(list, salt);
      attribute.setXYZ(i, r, g, b);
      attribute.needsUpdate = true;
    }
    this.dressed[i] = id;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.customDepthMaterial?.dispose();
    this.mesh.dispose();
  }
}
