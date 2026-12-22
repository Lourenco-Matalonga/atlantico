/** Geometry batching: hundreds of little parts, one draw call per material. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Vec3 = readonly [number, number, number];

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Collects parts per material key, then merges each key into a single mesh.
 * Colours are baked into vertices, so one white material serves every tint.
 */
export class GeoBatch {
  private readonly parts = new Map<string, THREE.BufferGeometry[]>();
  private readonly tint = new THREE.Color();

  add(
    material: string,
    geometry: THREE.BufferGeometry,
    [x, y, z]: Vec3 = [0, 0, 0],
    color = '#ffffff',
    rotation: Vec3 = [0, 0, 0],
  ): this {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    if (part !== geometry) geometry.dispose();
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)).setPosition(x, y, z);
    this.push(material, part, matrix, color);
    return this;
  }

  box(material: string, size: Vec3, position: Vec3, color = '#ffffff'): this {
    return this.add(material, new THREE.BoxGeometry(...size), position, color);
  }

  cylinder(
    material: string,
    [radiusTop, radiusBottom, height]: Vec3,
    position: Vec3,
    color = '#ffffff',
    segments = 10,
    rotation: Vec3 = [0, 0, 0],
  ): this {
    return this.add(material, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), position, color, rotation);
  }

  /** Rectangular member from `a` to `b`; `width` is its size across x when it runs along z. */
  beam(material: string, a: Vec3, b: Vec3, thickness: number, color = '#ffffff', width = thickness): this {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const direction = to.clone().sub(from);
    const geometry = new THREE.BoxGeometry(width, direction.length(), thickness).toNonIndexed();
    const matrix = new THREE.Matrix4().compose(
      from.add(to).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(UP, direction.normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    this.push(material, geometry, matrix, color);
    return this;
  }

  /** A thin bar seen from arm's length at best: a three-sided tube without ends. */
  slat(material: string, a: Vec3, b: Vec3, radius: number, color = '#ffffff'): this {
    const from = new THREE.Vector3(...a);
    const along = new THREE.Vector3(...b).sub(from);
    const matrix = new THREE.Matrix4().compose(from.addScaledVector(along, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, along.clone().normalize()), new THREE.Vector3(1, 1, 1));
    this.push(material, new THREE.CylinderGeometry(radius, radius, along.length(), 3, 1, true).toNonIndexed(), matrix, color);
    return this;
  }

  build(materials: Readonly<Record<string, THREE.Material>>): THREE.Group {
    const group = new THREE.Group();
    for (const [key, parts] of this.parts) {
      const material = materials[key];
      if (!material) throw new Error(`GeoBatch: no material named "${key}"`);
      const merged = mergeGeometries(parts, false);
      for (const part of parts) part.dispose();
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = key;
      group.add(mesh);
    }
    this.parts.clear();
    return group;
  }

  private push(material: string, part: THREE.BufferGeometry, matrix: THREE.Matrix4, color: string): void {
    part.applyMatrix4(matrix);
    const count = part.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    this.tint.set(color);
    for (let i = 0; i < count; i += 1) this.tint.toArray(colors, i * 3);
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const list = this.parts.get(material);
    if (list) list.push(part);
    else this.parts.set(material, [part]);
  }
}

export function ellipsoid(rx: number, ry: number, rz: number, detail = 18): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, detail, Math.round(detail * 0.66)).scale(rx, ry, rz);
}

export function capsule(from: Vec3, to: Vec3, radius: number, segments = 9): THREE.BufferGeometry {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const direction = b.clone().sub(a);
  const geometry = new THREE.CapsuleGeometry(radius, direction.length(), 4, segments);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, direction.normalize()));
  return geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** One cross-section of a car body: position along the car, half width, underside and top. */
export type Station = readonly [z: number, halfWidth: number, bottom: number, top: number];

/**
 * A smooth skin over rounded-rectangle cross-sections, closed at both ends. `boxiness` 2 is an
 * ellipse; higher numbers square it off.
 */
export function loft(stations: readonly Station[], boxiness = 5, around = 28): THREE.BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  const bend = (v: number): number => Math.sign(v) * Math.abs(v) ** (2 / boxiness);
  for (const [z, halfWidth, bottom, top] of stations) {
    for (let i = 0; i < around; i += 1) {
      const angle = ((i + 0.5) / around) * Math.PI * 2;
      positions.push(bend(Math.cos(angle)) * halfWidth, (bottom + top) / 2 + (bend(Math.sin(angle)) * (top - bottom)) / 2, z);
    }
  }
  for (let s = 1; s < stations.length; s += 1) {
    for (let i = 0; i < around; i += 1) {
      const a = (s - 1) * around + i;
      const b = (s - 1) * around + ((i + 1) % around);
      index.push(a, b, a + around, b, b + around, a + around);
    }
  }
  for (const end of [0, stations.length - 1]) {
    const [z, , bottom, top] = stations[end]!;
    const centre = positions.length / 3;
    positions.push(0, (bottom + top) / 2, z);
    for (let i = 0; i < around; i += 1) {
      const a = end * around + i;
      const b = end * around + ((i + 1) % around);
      index.push(...(end === 0 ? [centre, b, a] : [centre, a, b]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setIndex(index);
  // Stations may run nose to tail or tail to nose; faces must point outwards either way.
  if (stations[0]![0] > stations[stations.length - 1]![0]) {
    for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1]!, index[i]!];
    geometry.setIndex(index);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Free every geometry, material and texture below a node. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((node) => {
    const { geometry, material } = node as Partial<THREE.Mesh>;
    geometry?.dispose();
    for (const one of Array.isArray(material) ? material : material ? [material] : []) {
      if ('map' in one && one.map instanceof THREE.Texture) one.map.dispose();
      one.dispose();
    }
  });
  root.clear();
}
