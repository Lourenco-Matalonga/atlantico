/** Geometry batching: thousands of little parts, one draw call per material. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Vec3 = readonly [number, number, number];

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Dissolves whatever is pressed against the lens, so a tree canopy or a passer-by
 * never blocks the view of the scooter. Screen-door dither: no sorting, no blending.
 */
export function dissolveNearCamera<T extends THREE.MeshLambertMaterial>(material: T, gone = 2.6, solid = 4.6): T {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
      float lensGap = smoothstep(${gone.toFixed(2)}, ${solid.toFixed(2)}, length(vViewPosition));
      float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
      if (lensGap <= grain) discard;`,
    );
  };
  material.customProgramCacheKey = () => `lens-${gone}-${solid}`;
  return material;
}

/** Box whose UVs are in world units, so masonry keeps its scale on any wall. */
export function tiledBox(w: number, h: number, d: number, tile: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
  const faces: readonly (readonly [number, number])[] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  faces.forEach(([fu, fv], face) => {
    for (let i = 0; i < 4; i += 1) {
      const index = face * 4 + i;
      uv.setXY(index, (uv.getX(index) * fu) / tile, (uv.getY(index) * fv) / tile);
    }
  });
  return geometry;
}

/** Hip roof on a unit footprint: eaves at y = 0, ridge along x at y = 1. */
export function hipRoof(ridge = 0.5): THREE.BufferGeometry {
  const r = ridge / 2;
  const e = 0.5;
  const eave: Vec3[] = [
    [-e, 0, e],
    [e, 0, e],
    [e, 0, -e],
    [-e, 0, -e],
  ];
  const [a, b, c, d] = eave as [Vec3, Vec3, Vec3, Vec3];
  const p: Vec3 = [-r, 1, 0];
  const q: Vec3 = [r, 1, 0];
  const positions: number[] = [];
  const uvs: number[] = [];
  const tri = (...points: [Vec3, Vec3, Vec3]): void => {
    for (const [x, y, z] of points) {
      positions.push(x, y, z);
      uvs.push((x + z) * 1.4, y * 1.1);
    }
  };
  tri(a, b, q);
  tri(a, q, p);
  tri(c, d, p);
  tri(c, p, q);
  tri(b, c, q);
  tri(d, a, p);
  // Soffit, so eaves are not see-through from the street.
  tri(a, c, b);
  tri(a, d, c);
  return fromTriangles(positions, uvs);
}

/** Gable roof on a unit footprint with the ridge along z. */
export function gableRoof(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): void => {
    for (const [p, u, v] of [
      [a, 0, 0],
      [b, 3, 0],
      [c, 3, 1.2],
      [a, 0, 0],
      [c, 3, 1.2],
      [d, 0, 1.2],
    ] as const) {
      positions.push(...p);
      uvs.push(u, v);
    }
  };
  quad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [0, 1, 0.5], [0, 1, -0.5]);
  quad([0.5, 0, 0.5], [0.5, 0, -0.5], [0, 1, -0.5], [0, 1, 0.5]);
  quad([-0.5, 0, 0.5], [-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5]);
  return fromTriangles(positions, uvs);
}

export function fromTriangles(positions: number[], uvs: number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function archShape(width: number, height: number, pointed: boolean): THREE.Shape {
  const r = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(r, 0);
  if (pointed) {
    const spring = Math.max(height - width * 0.95, 0);
    shape.lineTo(r, spring);
    shape.quadraticCurveTo(r * 0.92, height - width * 0.3, 0, height);
    shape.quadraticCurveTo(-r * 0.92, height - width * 0.3, -r, spring);
  } else {
    shape.lineTo(r, height - r);
    shape.absarc(0, height - r, r, 0, Math.PI, false);
  }
  shape.closePath();
  return shape;
}

/**
 * Collects parts per material key, then merges each key into a single mesh.
 * Colours are baked into vertices, so one white material serves every tint.
 */
export class GeoBatch {
  private readonly parts = new Map<string, THREE.BufferGeometry[]>();
  private readonly frame = new THREE.Matrix4();
  private readonly tint = new THREE.Color();

  /** Subsequent parts are placed relative to this origin and heading. */
  at(x: number, y: number, z: number, rotation = 0): this {
    this.frame.makeRotationY(rotation).setPosition(x, y, z);
    return this;
  }

  add(
    material: string,
    geometry: THREE.BufferGeometry,
    [x, y, z]: Vec3 = [0, 0, 0],
    color = '#ffffff',
    rotation: Vec3 = [0, 0, 0],
    scale: Vec3 = [1, 1, 1],
  ): this {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    if (part !== geometry) geometry.dispose();
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
      new THREE.Vector3(...scale),
    );
    this.push(material, part, matrix, color);
    return this;
  }

  box(material: string, size: Vec3, position: Vec3, color = '#ffffff', rotationY = 0, tile = 4): this {
    return this.add(material, tiledBox(size[0], size[1], size[2], tile), position, color, [0, rotationY, 0]);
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

  /** Flat arched panel facing +z. */
  arch(material: string, width: number, height: number, position: Vec3, color = '#ffffff', pointed = false): this {
    return this.add(material, new THREE.ShapeGeometry(archShape(width, height, pointed), 8), position, color);
  }

  /** Square-section member from `a` to `b`. */
  beam(material: string, a: Vec3, b: Vec3, thickness: number, color = '#ffffff', depth = thickness): this {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const direction = to.clone().sub(from);
    const length = direction.length();
    const geometry = new THREE.BoxGeometry(depth, length, thickness).toNonIndexed();
    const matrix = new THREE.Matrix4().compose(
      from.add(to).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(UP, direction.normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    this.push(material, geometry, matrix, color);
    return this;
  }

  /** Merge one key into a single geometry (for instancing or animated props). */
  merge(material: string): THREE.BufferGeometry {
    const parts = this.parts.get(material);
    const merged = parts && parts.length > 0 ? mergeGeometries(parts, false) : null;
    if (!merged) throw new Error(`GeoBatch: nothing to merge for "${material}"`);
    for (const part of parts ?? []) part.dispose();
    this.parts.delete(material);
    return merged;
  }

  build(materials: Readonly<Record<string, THREE.Material>>, shadows: boolean): THREE.Group {
    const group = new THREE.Group();
    for (const key of [...this.parts.keys()]) {
      const material = materials[key];
      if (!material) throw new Error(`GeoBatch: no material named "${key}"`);
      const mesh = new THREE.Mesh(this.merge(key), material);
      mesh.name = key;
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      group.add(mesh);
    }
    return group;
  }

  private push(material: string, part: THREE.BufferGeometry, matrix: THREE.Matrix4, color: string): void {
    part.applyMatrix4(matrix.premultiply(this.frame));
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

/** Free every geometry, material and instance buffer below a node. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (node instanceof THREE.InstancedMesh) node.dispose();
    if (node instanceof THREE.Mesh || node instanceof THREE.Points || node instanceof THREE.Line) {
      const mesh = node as THREE.Mesh;
      mesh.geometry.dispose();
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose();
    }
  });
  root.clear();
}
