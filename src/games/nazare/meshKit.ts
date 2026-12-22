/** Vertex-painted parts merged into single draw calls. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Place {
  at?: readonly [number, number, number];
  turn?: readonly [number, number, number];
  scale?: readonly [number, number, number];
}

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const euler = new THREE.Euler();
const scaling = new THREE.Vector3();

/** Consumes `source` and returns it placed, un-indexed and painted a flat colour. */
export function painted(source: THREE.BufferGeometry, color: THREE.ColorRepresentation, place: Place = {}): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  source.dispose();
  position.set(...(place.at ?? [0, 0, 0]));
  rotation.setFromEuler(euler.set(...(place.turn ?? [0, 0, 0])));
  scaling.set(...(place.scale ?? [1, 1, 1]));
  geometry.applyMatrix4(matrix.compose(position, rotation, scaling));
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
  }
  const tint = new THREE.Color(color);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) tint.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Triangle soup with one colour per triangle. */
export class Facets {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];

  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: THREE.Color): void {
    for (const p of [a, b, c]) {
      this.positions.push(p.x, p.y, p.z);
      this.colors.push(color.r, color.g, color.b);
    }
  }

  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, color: THREE.Color): void {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** Merge painted parts into one geometry and free the pieces. */
export function fuse(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error('meshKit: parts do not share the same attributes');
  for (const part of parts) part.dispose();
  return merged;
}

/** Free every geometry, material and instance buffer under `root`. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (node instanceof THREE.InstancedMesh) node.dispose();
    if (node instanceof THREE.Mesh || node instanceof THREE.Points) {
      const { geometry, material } = node as THREE.Mesh;
      geometry.dispose();
      for (const m of Array.isArray(material) ? material : [material]) m.dispose();
    }
  });
}
