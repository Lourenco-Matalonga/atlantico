/** The look of woven cloth, drawn from where a point is on the body rather than from a picture. */
import * as THREE from 'three';
import { patched } from './pbrMaterials';

/** `grain` is white noise; `drift` is the same smoothed, about one lump to a unit. */
export const FABRIC_GLSL = /* glsl */ `
float grain(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float drift(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(grain(i), grain(i + vec3(1, 0, 0)), f.x), mix(grain(i + vec3(0, 1, 0)), grain(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(grain(i + vec3(0, 0, 1)), grain(i + vec3(1, 0, 1)), f.x), mix(grain(i + vec3(0, 1, 1)), grain(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
/** Broad soft folds, then the weave. */
float folded(vec3 at, float seed) { return drift(vec3(at.x * 13.0, at.y * 7.0 + at.x * 5.0, at.z * 13.0) + seed * 40.0); }
float woven(vec3 at, float folds) { return 0.8 + 0.34 * folds + 0.07 * (grain(floor(at * 420.0)) - 0.5); }`;

/** Clothes tinted by their vertices, with folds and a weave. */
export function clothMaterial(): THREE.MeshStandardMaterial {
  return patched(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), {
    key: 'porto-cloth',
    uniforms: {},
    vertex: [
      ['#include <common>', '#include <common>\nvarying vec3 vRest;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\n// Folds run on from one piece of a limb into the next.\nvRest = vec3(position.x, uv.y, position.z);'],
    ],
    fragment: [
      ['#include <common>', `#include <common>\nvarying vec3 vRest;\n${FABRIC_GLSL}`],
      ['#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= woven(vRest, folded(vRest, 0.3));'],
    ],
  });
}
