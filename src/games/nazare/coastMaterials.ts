/** Physically lit coast materials that share the sea's haze, plus every shader of water meeting rock. */
import * as THREE from 'three';
import { ENV_GLSL, type EnvUniforms } from './atmosphere';
import type { SurfaceMaps } from './coastTextures';
import { SAFE_GLSL } from './safeGlsl';

/** Lines spliced into three's standard shader; empty hooks are left alone. */
interface Splice {
  /** After the albedo map: may write `diffuseColor.rgb`, `coastWet` and `coastSoft`. */
  color: string;
  defines?: Record<string, number>;
}

/**
 * Teach a standard material the sky: haze in the colour of the horizon behind it instead
 * of flat fog, a wet sheen (`coastWet`) and softened relief (`coastSoft`).
 * Geometry must carry `shade`: x = ambient light, y = room for plants, z = sand.
 */
function underThisSky(material: THREE.MeshStandardMaterial, env: EnvUniforms, unit: number, splice: Splice, key: string): void {
  material.fog = false;
  material.defines = { ...material.defines, ...splice.defines };
  material.customProgramCacheKey = () => `nazare-${key}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, env, { uUnit: { value: unit } });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec3 shade;
varying vec3 vShade;
varying vec3 vPlace;
varying vec3 vUpright;
varying vec3 vSeen;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vShade = shade;
vPlace = position;
vUpright = normal;
vSeen = (modelMatrix * vec4(position, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
${ENV_GLSL}
uniform float uUnit;
varying vec3 vShade;
varying vec3 vPlace;
varying vec3 vUpright;
varying vec3 vSeen;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float coastWet = 0.0;
float coastSoft = 0.0;
{
${splice.color}
}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.3, coastWet);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
normal = safeUnit(mix(normal, nonPerturbedNormal, coastSoft));`,
      )
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight = applyHaze(outgoingLight, vSeen - cameraPosition);
#include <opaque_fragment>`,
      );
  };
}

/** Dramatic wet Atlantic basalt cliff base + weathered cool limestone strata + muted Atlantic scrub + breaking shorebreak. */
const ROCK_COLOR = /* glsl */ `
  float metres = vPlace.y * uUnit;
  vec2 ground = vPlace.xz * uUnit;
  vec4 broad = texture2D(uNoise, ground * 0.0021 + metres * 0.0013);
  vec4 local = texture2D(uNoise, vMapUv * 0.37 + 0.21);
  vec3 far = texture2D(map, vMapUv * 0.231 + 0.37).rgb;
  vec3 rock = diffuseColor.rgb * (0.58 + 2.15 * dot(far, vec3(0.333)));

  // Fractured limestone & basalt strata: dramatic cool charcoal-slate and salt-weathered stone (no flat tan clay).
  float bed = metres + 13.0 * (broad.r - 0.5) + 2.4 * (local.r - 0.5);
  float layer = texture2D(uNoise, vec2(0.137, bed * 0.0093)).r;
  float leaf = texture2D(uNoise, vec2(0.613, bed * 0.047)).r;
  vec3 tint = mix(vec3(0.56, 0.54, 0.51), vec3(0.92, 0.86, 0.76), smoothstep(0.46, 0.72, layer));
  tint = mix(tint, vec3(0.66, 0.54, 0.44), smoothstep(0.56, 0.78, leaf) * 0.34);
  tint = mix(tint, vec3(0.32, 0.34, 0.37), (1.0 - smoothstep(0.34, 0.56, layer)) * 0.72 * smoothstep(0.32, 0.62, leaf));
#ifdef SHORE
  tint = mix(tint, vec3(0.72, 0.64, 0.53), 0.26);
  float black = 1.0 - smoothstep(10.0, 28.0, bed + 7.0 * (local.r - 0.5));
#else
  float black = 1.0 - smoothstep(20.0, 46.0, bed + 10.0 * (local.r - 0.5));
#endif
  // Dark wet North Atlantic charcoal basalt across the lower cliff & surge zone.
  tint = mix(tint, vec3(0.16, 0.175, 0.2), black * 0.92);
  rock *= tint;
  // Rain, salt, and iron seepage draw deep dark vertical curtains down the strata.
  float curtain = texture2D(uNoise, vec2(vMapUv.x * 0.83, vMapUv.y * 0.05)).r;
  rock *= 1.0 - 0.44 * smoothstep(0.48, 0.74, curtain);

  // Muted dark North Atlantic coastal heather & scrub on upper slopes and headland plateau.
  float flat_ = safeUnit(vUpright).y;
  float bushy = texture2D(uNoise, ground * 0.031).r;
  float fine = texture2D(uNoise, ground * 0.19).r;
  float room = smoothstep(0.42, 0.72, flat_ + 0.5 * (bushy - 0.5)) * smoothstep(0.1, 0.5, vShade.y);
  float ledge = smoothstep(0.45, 0.8, flat_) * smoothstep(0.5, 0.66, bushy) * smoothstep(24.0, 44.0, metres) * 0.75;
  float green = clamp(max(room, ledge), 0.0, 1.0);
  vec3 grass = mix(vec3(0.1, 0.125, 0.068), vec3(0.22, 0.195, 0.115), smoothstep(0.35, 0.68, broad.r + 0.5 * (fine - 0.5)));
  grass = mix(grass, vec3(0.055, 0.08, 0.042), smoothstep(0.42, 0.72, bushy + 0.3 * (fine - 0.5)) * 0.85);
  grass *= 0.65 + 0.65 * fine;
  grass = mix(grass, vec3(0.3, 0.25, 0.18), (1.0 - smoothstep(0.012, 0.035, abs(broad.r - 0.52))) * 0.55);
  rock = mix(rock, grass, green);
  coastSoft = green * 0.7;

  // Praia do Norte beach sand & breaking white shorebreak swash lines.
  float sandy = smoothstep(0.3, 0.75, vShade.z + 0.5 * (bushy - 0.5) + 0.25 * (local.r - 0.5)) * step(0.004, vShade.z);
  if (sandy > 0.001) {
    float comb = texture2D(uNoise, ground * vec2(0.045, 0.21)).r;
    vec3 sand = mix(vec3(0.46, 0.39, 0.31), vec3(0.58, 0.5, 0.39), comb) * (0.86 + 0.24 * fine);
    float reach = 1.2 + 1.15 * sin(uClock * 0.38 + broad.r * 21.0) + 1.5 * (bushy - 0.5);
    float damp_ = 1.0 - smoothstep(1.8, 5.2, metres + 2.4 * (bushy - 0.5));
    sand = mix(sand, sand * vec3(0.38, 0.36, 0.35), damp_);
    float wash = texture2D(uNoise, ground * 0.043 + vec2(0.0, uClock * 0.014)).a;
    // Primary swash tongue + secondary rolling shorebreak foam line.
    float lip = (1.0 - smoothstep(reach - 0.12, reach + 0.28, metres)) * smoothstep(0.24, 0.68, wash + smoothstep(reach - 1.0, reach, metres) * 0.55);
    float breaker = (1.0 - smoothstep(0.2, 2.4, abs(metres - (0.35 + 0.5 * sin(uClock * 0.6 + ground.x * 0.008 + broad.r * 6.0))))) * smoothstep(0.35, 0.78, wash);
    float surfFoam = clamp(max(lip * 0.9, breaker * 0.85), 0.0, 1.0);
    sand = mix(sand, vec3(0.84, 0.87, 0.88), surfFoam);
    rock = mix(rock, sand, sandy);
    coastWet = damp_ * (1.0 - surfFoam) * sandy * 0.92;
    coastSoft = max(coastSoft, sandy * 0.95);
  }
#ifndef SHORE
  // Atlantic surf surge soaking the dark basalt shelves and draining back in white lace threads.
  float surge = 0.5 + 0.5 * sin(uClock * 0.55 + broad.g * 30.0 + local.r * 4.0);
  float soaked = 1.0 - smoothstep(6.0, 19.0, metres + 9.0 * (local.r - 0.5));
  rock *= 1.0 - 0.54 * soaked;
  coastWet = max(coastWet, soaked * 0.92);
  float thread = texture2D(uNoise, vec2(vMapUv.x * 0.9, vMapUv.y * 0.45 + uClock * 0.05)).r;
  float lace = texture2D(uNoise, vMapUv * 0.9 + vec2(0.0, uClock * 0.05)).a;
  float climb = 2.6 + 6.8 * surge;
  float white = (1.0 - smoothstep(climb * 0.25, climb, metres)) * smoothstep(0.5, 0.86, 0.5 * thread + 0.55 * lace + 0.3 * (1.0 - smoothstep(0.0, climb, metres)));
  rock = mix(rock, vec3(0.76, 0.81, 0.83), white * 0.85);
  coastWet *= 1.0 - white;
#endif
  diffuseColor.rgb = rock * vShade.x;
`;

const STONE_COLOR = /* glsl */ `
  float metres = vPlace.y * uUnit;
  vec4 broad = texture2D(uNoise, vMapUv * 0.13 + 0.4);
  float curtain = texture2D(uNoise, vec2(vMapUv.x * 0.9, vMapUv.y * 0.07)).r;
  vec3 stone = diffuseColor.rgb * (0.95 + 0.7 * broad.r);
  stone = mix(stone, vec3(dot(stone, vec3(0.3, 0.55, 0.15))), 0.22);
  // Salt-bleached to windward, soot and lichen under the ledges.
  stone = mix(stone, stone * vec3(0.52, 0.5, 0.46), smoothstep(0.5, 0.8, curtain) * 0.55);
  stone = mix(stone, stone * vec3(0.95, 0.82, 0.58), smoothstep(0.52, 0.7, broad.a) * 0.25);
  diffuseColor.rgb = stone * vShade.x;
`;

const PAINT_COLOR = /* glsl */ `
  float grime = texture2D(uNoise, vec2(vPlace.x + vPlace.z, vPlace.y * 0.22) * 0.043).r;
  float blotch = texture2D(uNoise, vec2(vPlace.x - vPlace.z, vPlace.y) * 0.09).r;
  diffuseColor.rgb *= vShade.x * (0.8 + 0.3 * blotch) * (1.0 - 0.3 * smoothstep(0.5, 0.78, grime));
`;

/** `unit` = metres per unit of local geometry. */
export function createRockMaterial(maps: SurfaceMaps, env: EnvUniforms, unit: number, shore: boolean): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ ...maps, side: THREE.DoubleSide, roughness: 1 });
  material.normalScale.setScalar(shore ? 1.3 : 1.15);
  underThisSky(material, env, unit, { color: ROCK_COLOR, defines: shore ? { SHORE: 1 } : {} }, shore ? 'shore' : 'rock');
  return material;
}

export function createMasonryMaterial(maps: SurfaceMaps, env: EnvUniforms, unit: number): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ ...maps, vertexColors: true, side: THREE.DoubleSide });
  underThisSky(material, env, unit, { color: STONE_COLOR }, 'masonry');
  return material;
}

/** Limewash, tiles, ironwork: anything whose colour lives in its vertices. */
export function createPaintMaterial(env: EnvUniforms, unit: number, roughness: number): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, side: THREE.DoubleSide });
  underThisSky(material, env, unit, { color: PAINT_COLOR }, 'paint');
  return material;
}

// --------------------------------------------------------------- water on rock

function waterOnRock(env: EnvUniforms, vertexShader: string, fragmentShader: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { ...env },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** `edge`: x = 0 against the rock, 1 out at sea; y = metres along the foot of the rock. */
const APRON_VERTEX = /* glsl */ `
uniform sampler2D uNoise;
uniform float uClock;
attribute vec2 edge;
varying vec2 vEdge;
varying vec3 vWorld;
varying float vSurge;
void main() {
  vEdge = edge;
  float n = texture2D(uNoise, vec2(edge.y * 0.0041, uClock * 0.013)).r;
  float surge = 0.5 + 0.5 * sin(uClock * 0.7 + edge.y * 0.043 - edge.x * 3.4 + n * 9.0);
  float near = 1.0 - edge.x;
  vec3 p = position;
  float lump = texture2D(uNoise, vec2(edge.y * 0.017, edge.x * 0.4 - uClock * 0.02)).r;
  p.y += near * near * (0.4 + 2.6 * surge) * (0.3 + 1.4 * lump) + 2.2 * (lump - 0.4) * near;
  vSurge = surge;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const APRON_FRAGMENT = /* glsl */ `
${ENV_GLSL}
varying vec2 vEdge;
varying vec3 vWorld;
varying float vSurge;
void main() {
  // Organic, softly feathered surf-surge foam around cliffs & sea stacks (zero hard polygonal skirts).
  vec2 at = vec2(vEdge.y, vEdge.x * 58.0);
  vec2 roll = vec2(0.0, -uClock * 0.95);
  vec4 big = texture2D(uNoise, (at + roll) * 0.014);
  vec4 mid = texture2D(uNoise, (at + roll * 1.6) * vec2(0.042, 0.052) + big.gb * 0.14);
  vec4 tiny = texture2D(uNoise, (at + roll * 0.7) * 0.15 + mid.gb * 0.09);
  float web = 0.52 * mid.a + 0.48 * tiny.a;
  float reach = 0.14 + 0.46 * big.r + 0.18 * vSurge;
  float warped = vEdge.x + 0.3 * (mid.r - 0.5) + 0.18 * (big.g - 0.5);
  float boil = (1.0 - smoothstep(reach * 0.15, reach, warped)) * smoothstep(0.28, 0.66, web + 0.25 * vSurge);
  float veil = (1.0 - smoothstep(0.22, 0.92, warped)) * smoothstep(0.46, 0.82, web + 0.65 * (big.r - 0.5));
  float innerSoft = smoothstep(0.0, 0.12, vEdge.x);
  float outerSoft = 1.0 - smoothstep(0.55, 0.98, vEdge.x + 0.22 * (big.r - 0.5));
  float a = clamp(max(boil * 0.82, veil * 0.55) * innerSoft * outerSoft, 0.0, 0.84);
  if (a < 0.015) discard;
  vec2 slope = (mid.gb - 0.5) * 1.3 + (tiny.gb - 0.5) * 0.9;
  vec3 n = safeUnit(vec3(slope.x, 1.0, slope.y));
  float sun = clamp(dot(n, uSunDir) * 0.75 + 0.25, 0.0, 1.0);
  vec3 sunTint = mix(vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), uSunColor, 0.45);
  vec3 color = mix(uZenith, uHorizon, 0.5) * 0.42 + 0.15 + sunTint * 0.24 * sun;
  color *= 0.48 + 0.58 * smoothstep(0.25, 0.75, 0.5 * mid.r + 0.4 * tiny.r + 0.15 * boil);
  color = mix(uMid * 0.85 + uGlow * 0.18, color, smoothstep(0.08, 0.58, a));
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** `puff` = xyz + size; `burst` = pace, phase, rise, 1 for an explosion or 0 for a drifting veil. */
const MIST_VERTEX = /* glsl */ `
uniform float uClock;
attribute vec4 puff;
attribute vec4 burst;
varying vec2 vUv;
varying vec4 vPuff;
varying vec3 vWorld;
void main() {
  vUv = uv;
  float life = fract(uClock * burst.x + burst.y);
  float turn = floor(uClock * burst.x + burst.y);
  float wild = fract(sin(turn * 12.9898 + burst.y * 78.233) * 43758.5453);
  float up = mix(life, 1.0 - (1.0 - life) * (1.0 - life) - 0.55 * life * life * life, burst.w);
  float size = puff.w * mix(0.85 + 0.4 * life, (0.55 + 0.75 * sqrt(life)) * (0.65 + 0.6 * wild), burst.w);
  vec3 p = puff.xyz;
  p.x += burst.w * (wild - 0.5) * puff.w * 1.4;
  // A veil drifts up whole. A burst stays rooted on the rock that threw it: only its top climbs and falls.
  p.y += burst.z * up * mix(1.0, 0.12, burst.w);
  // Offshore wind carries it back out to sea.
  p.z += life * puff.w * 0.42;
  vec4 center = modelMatrix * vec4(p, 1.0);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  float wide = mix(2.3, 1.0, burst.w);
  float tall = mix(1.0, clamp((0.5 + 1.5 * up) * (0.7 + 0.6 * wild) * burst.z / max(puff.w, 1.0), 0.45, 1.15), burst.w);
  vec3 w = center.xyz + right * position.x * size * wide + vec3(0.0, (position.y + 0.42 * burst.w) * size * tall, 0.0);
  vWorld = w;
  float fade = mix(smoothstep(0.0, 0.3, life) * (1.0 - smoothstep(0.55, 1.0, life)), smoothstep(0.0, 0.07, life) * (1.0 - life) * (1.0 - life) * 1.5, burst.w);
  vPuff = vec4(burst.y * 7.31 + wild, life, fade, burst.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const MIST_FRAGMENT = /* glsl */ `
${ENV_GLSL}
varying vec2 vUv;
varying vec4 vPuff;
varying vec3 vWorld;
void main() {
  vec2 c = vUv * 2.0 - 1.0;
  float r = length(c);
  float n = texture2D(uNoise, vUv * vec2(0.4, 0.26) + vec2(vPuff.x + uClock * 0.006, vPuff.x * 1.7 - vPuff.y * 0.12)).r;
  float m = texture2D(uNoise, vUv * 0.9 + vec2(vPuff.x * 2.3, -vPuff.y * 0.35)).r;
  float veil = (1.0 - smoothstep(0.15, 1.0, r + 0.7 * (0.5 - m))) * smoothstep(0.25, 0.85, n) * (0.42 + 0.3 * uCloud);
  // A burst off rock is a fan: narrow where it leaves the stone, spread and torn where it tops out,
  // and it comes apart in rags as it falls back rather than fading as a ball.
  float h = vUv.y;
  float side = abs(c.x) / mix(0.5, 0.98, sqrt(h));
  vec2 rays = vec2(c.x / mix(0.3, 1.0, h) * 0.21 + vPuff.x, h * 0.075 - vPuff.y * 0.11 + vPuff.x * 1.7);
  float comb = texture2D(uNoise, rays).r;
  float body = 0.5 * comb + 0.3 * m + 0.2 * n;
  float spent = smoothstep(0.2, 1.0, vPuff.y);
  float blast = (1.0 - smoothstep(0.2, 1.0, side + 1.1 * (0.5 - comb))) * (1.0 - smoothstep(0.3, 0.95, h + 0.9 * (0.5 - m))) * smoothstep(0.0, 0.14, h);
  blast *= smoothstep(0.62 * spent - 0.08, 0.62 * spent + 0.2, body + 0.22 * (1.0 - side) * (1.0 - h));
  float a = clamp(mix(veil * (1.0 - smoothstep(0.85, 1.0, r)), blast * 0.72, vPuff.w) * vPuff.z, 0.0, 1.0);
  if (a < 0.004) discard;
  vec3 toPoint = vWorld - cameraPosition;
  float top = clamp(0.5 + c.y * 0.4 + (n - 0.5) * 0.9, 0.0, 1.0);
  vec3 color = mix(uZenith, uHorizon, 0.62) * mix(0.55, 0.62, vPuff.w) + mix(0.19, 0.3, vPuff.w);
  color = color * mix(0.72, 1.08, top) + uSunColor * mix(0.16, 0.24, vPuff.w) * top * (0.6 + 0.8 * body);
  gl_FragColor = vec4(applyHaze(color, toPoint), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createApronMaterial(env: EnvUniforms): THREE.ShaderMaterial {
  return waterOnRock(env, APRON_VERTEX, APRON_FRAGMENT);
}

export function createMistMaterial(env: EnvUniforms): THREE.ShaderMaterial {
  return waterOnRock(env, MIST_VERTEX, MIST_FRAGMENT);
}

// ------------------------------------------------------------------------ light

/** A quad per beam that always turns its flat side to the lens. `position` = along 0..1, across -1..1. */
const BEAM_VERTEX = /* glsl */ `
${SAFE_GLSL}
uniform float uLength;
varying vec2 vBeam;
varying vec3 vWorld;
varying float vAim;
void main() {
  vBeam = position.xy;
  vec3 from = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 axis = safeUnit((modelMatrix * vec4(position.z, 0.0, 0.0, 0.0)).xyz);
  vec3 p = from + axis * position.x * uLength;
  vec3 side = cross(axis, cameraPosition - p);
  float sideLen = length(side);
  side = sideLen > 0.001 ? side / sideLen : vec3(0.0, 1.0, 0.0);
  vec3 eye = cameraPosition - from;
  vAim = dot(axis, eye / max(length(eye), 0.001));
  p += side * position.y * (1.6 + position.x * uLength * 0.055);
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const BEAM_FRAGMENT = /* glsl */ `
${ENV_GLSL}
uniform float uStrength;
varying vec2 vBeam;
varying vec3 vWorld;
varying float vAim;
void main() {
  float across = exp(-vBeam.y * vBeam.y * 5.5) - 0.004;
  float along = (1.0 - vBeam.x) * (1.0 - vBeam.x) / (1.0 + vBeam.x * 5.0);
  float drift = texture2D(uNoise, vWorld.xy * 0.006 + uClock * 0.01).r;
  // Forward scattering: brightest when it swings toward the lens.
  float swing = 0.45 + 0.75 * safePow(clamp(vAim * 0.5 + 0.5, 0.0, 1.0), 3.0);
  float a = max(across, 0.0) * along * swing * (0.55 + 0.7 * drift) * smoothstep(0.0, 0.012, vBeam.x) * uStrength;
  gl_FragColor = vec4(1.0, 0.86, 0.6, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createBeamMaterial(env: EnvUniforms, length: number): THREE.ShaderMaterial {
  const material = waterOnRock(env, BEAM_VERTEX, BEAM_FRAGMENT);
  material.uniforms.uLength = { value: length };
  material.uniforms.uStrength = { value: 0.5 };
  material.blending = THREE.AdditiveBlending;
  return material;
}

/** Bloom round the lantern; flares for an instant as a beam sweeps past the lens. */
const GLARE_VERTEX = /* glsl */ `
${SAFE_GLSL}
uniform float uSweep;
varying vec2 vUv;
varying float vFlash;
void main() {
  vUv = position.xy;
  vec4 center = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 eye = cameraPosition - (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float len = max(length(eye.xz), 0.001);
  // The headland is mirrored in x, and so is the way its light turns.
  float facing = abs(dot(eye.xz / len, vec2(-cos(uSweep), -sin(uSweep))));
  vFlash = safePow(facing, 60.0);
  center.xy += position.xy * (9.0 + 26.0 * vFlash);
  center.z += 6.0;
  gl_Position = projectionMatrix * center;
}
`;
const GLARE_FRAGMENT = /* glsl */ `
${SAFE_GLSL}
uniform float uStrength;
varying vec2 vUv;
varying float vFlash;
void main() {
  float r = length(vUv);
  float halo = safePow(max(1.0 - r, 0.0), 3.0);
  float core = safePow(max(1.0 - r * 3.2, 0.0), 2.0);
  float a = (halo * (0.5 + 0.7 * vFlash) + core * (0.5 + vFlash)) * (0.35 + uStrength);
  if (a < 0.003) discard;
  gl_FragColor = vec4(1.0, 0.8, 0.5, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createGlareMaterial(env: EnvUniforms): THREE.ShaderMaterial {
  const material = waterOnRock(env, GLARE_VERTEX, GLARE_FRAGMENT);
  material.uniforms.uStrength = { value: 0.5 };
  material.uniforms.uSweep = { value: 0 };
  material.blending = THREE.AdditiveBlending;
  return material;
}
