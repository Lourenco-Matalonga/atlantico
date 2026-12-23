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

/** Merge painted parts into one geometry and free the pieces. */
export function fuse(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error('meshKit: parts do not share the same attributes');
  for (const part of parts) part.dispose();
  return merged;
}

/** The three colours of the atmosphere a lit thing needs, shared by reference so they follow the mood. */
export interface SkyLight {
  uZenith: THREE.IUniform<THREE.Color>;
  uHorizon: THREE.IUniform<THREE.Color>;
  uSunColor: THREE.IUniform<THREE.Color>;
}

/**
 * A person on a dark sea is lit by the whole sky, not only by the sun behind them. This adds that
 * wrap-around light to one material: a fill that keeps the colour of the side in shadow, and a rim
 * that draws the outline of a head, an arm or a rail against the water. Nothing else in the scene
 * pays for it, which a second light would not manage.
 */
export function skyLit(material: THREE.MeshStandardMaterial, sky: SkyLight, strength = 1): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uZenith = sky.uZenith;
    shader.uniforms.uHorizon = sky.uHorizon;
    shader.uniforms.uSunColor = sky.uSunColor;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uZenith;\nuniform vec3 uHorizon;\nuniform vec3 uSunColor;')
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `{
  float skyLength = length(vViewPosition);
  vec3 skyView = skyLength > 0.0001 ? vViewPosition / skyLength : vec3(0.0, 0.0, 1.0);
  float skyUp = 0.5 + 0.5 * dot(normal, mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
  float skyRim = 1.0 - clamp(dot(normal, skyView), 0.0, 1.0);
  skyRim *= skyRim * skyRim;
  vec3 skyGlow = mix(uHorizon, uZenith, 0.35) * 0.55 + dot(uSunColor, vec3(0.012)) + 0.04;
  outgoingLight += (diffuseColor.rgb * skyGlow * (0.3 + 0.3 * skyUp) + skyGlow * skyRim * (0.14 + 0.3 * skyUp)) * float(${strength.toFixed(2)});
}
#include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `skyLit${strength.toFixed(2)}`;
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
