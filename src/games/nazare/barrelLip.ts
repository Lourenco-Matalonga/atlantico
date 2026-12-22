/**
 * What the breaking wave throws into the air on either wall: the thick curling lip, the
 * explosion where it lands, and the spindrift the offshore wind combs off its crest.
 * The ceiling of the tube is exactly the lip the physics knows; all the thickness is outside.
 */
import * as THREE from 'three';
import type { ResolvedQuality } from '../../shared/types';
import { ENV_GLSL, type EnvUniforms } from './atmosphere';
import { WATER_LIGHT_GLSL, waterDefines, type WaveUniforms } from './waterShader';
import { WAVE_GLSL, WAVE_UNIFORM_GLSL } from './waveGlsl';

/** Noise with its finest octaves taken off: vertices are too far apart to carry them. */
const CALM_GLSL = /* glsl */ `
vec4 calm(vec2 uv) { return textureLod(uNoise, uv, 5.0); }
`;

/** `position` = along the wall 0..1, crest to tip 0..1, round the section 0 (sky side) .. 1 (tube side). */
const LIP_VERTEX = /* glsl */ `
${WAVE_UNIFORM_GLSL}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLip;
${WAVE_GLSL}
${CALM_GLSL}
vec3 lipPoint(float x, float s) {
  return vec3(x, lipHeightAt(x, s), waveCrestZ(x) - lipOut(x, s));
}
void main() {
  // While the peak is still whole both lips fold into its middle and stay hidden.
  float x = waveLineX(uDir, mix(-30.0, 1.3 * uHollow, position.x));
  float q = wavePocket(x);
  float thrown = lipThrow(x);
  // Ragged leading edge: fingers of water reach further than the rest.
  float ragged = calm(vec2(x * 0.021, uTime * 0.02)).r;
  float finger = calm(vec2(x * 0.083 + 0.4, uTime * 0.05)).r;
  float shred = calm(vec2(x * 0.13 + 0.1, uTime * 0.09)).r;
  float s = position.y * (0.83 + 0.15 * ragged + 0.17 * (finger - 0.5) + 0.1 * (shred - 0.5));
  vec3 p = lipPoint(x, s);
  float e = 0.03;
  vec3 along = lipPoint(x + 0.5, s) - lipPoint(x - 0.5, s);
  vec3 fall = lipPoint(x, s + e) - lipPoint(x, max(s - e, 0.0));
  float fallLen = length(fall);
  fall = fallLen > 0.0001 ? fall / fallLen : vec3(0.0, 0.0, -1.0);
  vec3 out_ = cross(along, fall);
  float outLen = length(out_);
  out_ = outLen > 0.0001 ? out_ / outLen : vec3(0.0, 1.0, 0.0);

  // Swells out of the crest without a seam, thins as it falls, then gathers into a heavy nose.
  float body = smoothstep(0.0, 0.3, position.y) * mix(1.0, 0.62, smoothstep(0.3, 0.75, position.y));
  float nose = smoothstep(0.66, 1.0, position.y);
  float thick = uAmp * (0.062 * body + 0.04 * nose * max(1.6 * finger - 0.2 + 0.5 * (shred - 0.5), 0.1)) * (0.25 + 0.75 * thrown) * smoothstep(0.02, 0.25, thrown);
  // Lumps of water travel down the outside of the curtain.
  float lump = calm(vec2(x * 0.045, position.y * 0.5 * thrown - uTime * 0.16)).r;
  float round_ = 3.14159265 * position.z;
  float ca = cos(round_);
  float sa = sin(round_);
  p += out_ * thick * (0.5 + 0.5 * ca) * (1.0 + 0.7 * (lump - 0.5) * smoothstep(0.1, 0.4, position.y));
  p += fall * thick * 0.62 * sa;
  // The nose curls back under itself.
  p.z += thick * 0.35 * nose * position.z * position.z;
  // Broken water has no smooth skin: heave it about where it is white.
  vec4 rough = calm(vec2(x * 0.11, position.y * 0.5 + position.z * 0.2 - uTime * 0.2));
  p += (vec3(rough.g, rough.r, rough.b) - 0.5) * vec3(0.6, 1.3, 1.3) * uAmp * 0.06 * nose * (0.4 + 0.6 * thrown);
  p.y -= 0.35 * (1.0 - smoothstep(0.0, 0.12, position.y));

  vNormalW = normalize(out_ * ca + fall * sa + vec3(0.0, 0.0001, 0.0));
  vWorld = p;
  vLip = vec4(q, position.y, thrown, position.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const LIP_FRAGMENT = /* glsl */ `
${WAVE_UNIFORM_GLSL}
${ENV_GLSL}
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLip;
${WATER_LIGHT_GLSL}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 smoothN = normalize(vNormalW);
  if (dot(smoothN, v) < 0.0) smoothN = -smoothN;
  float q = vLip.x;
  float s = vLip.y;
  float thrown = vLip.z;
  float inside = smoothstep(0.4, 0.75, vLip.w);
  float tipZone = smoothstep(0.02, 0.35, vLip.w) * (1.0 - smoothstep(0.65, 0.98, vLip.w));

  // Filaments running from the crest to the tip, measured along the jet.
  float slide = s * (0.12 + 0.43 * thrown) + 0.16 * vLip.w * smoothstep(0.8, 1.0, s) - uTime * 0.4;
  vec4 wide = texture2D(uNoise, vec2(vWorld.x * 0.043, slide * 0.55));
  vec4 tight = texture2D(uNoise, vec2(vWorld.x * 0.13 + wide.r * 0.06, slide * 1.5));
#ifdef RICH_WATER
  vec4 bead = texture2D(uNoise, vec2(vWorld.x * 0.42 + wide.g * 0.1, slide * 4.6));
#else
  vec4 bead = wide;
#endif
  float streak = 0.5 * wide.r + 0.32 * tight.r + 0.18 * bead.r;
  vec2 bump = (wide.gb - 0.5) * 0.8 + (tight.gb - 0.5) * 0.65 + (bead.gb - 0.5) * 0.5;
  vec3 n = smoothN + vec3(bump.x, bump.y * 0.4, bump.y) * mix(0.62, 0.5, inside);
  float nLen = length(n);
  n = nLen > 0.001 ? n / nLen : smoothN;

  float facing = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = 0.03 + 0.9 * pow(1.0 - facing, 4.0);
  // Standing in the tube you look up through the lip at the sky: it glows like bottle glass.
  float through = pow(clamp(dot(-v, uSunDir) * 0.5 + 0.5, 0.0, 1.0), 2.0);
  float skylight = clamp(0.5 + 0.5 * -v.y, 0.0, 1.0);
  // Thickest at the root and at the nose, thinnest over the middle of the arch.
  float depth_ = mix(1.7, 0.42, smoothstep(0.02, 0.42, s)) + 0.7 * smoothstep(0.72, 1.0, s);
  float lens = 0.45 + 1.1 * streak + 0.55 * (tight.r - 0.5);
  float passed = exp(-depth_ * (1.7 - 0.9 * streak)) * (0.55 + 0.9 * through + 0.4 * skylight);

  vec3 jade = uGlow * uGlowPower * vec3(0.92, 1.04, 0.98);
  vec3 dark = uDeep * 0.55 + uMid * 0.42;
  vec3 ceiling = mix(dark, jade, clamp(passed * lens * 1.05, 0.0, 1.0));
  // Bright threads where the curtain is only a hand thick.
  ceiling += (jade * 0.5 + uSunColor * vec3(0.06, 0.085, 0.045)) * smoothstep(0.58, 0.8, streak) * passed * 0.8;
  ceiling *= mix(0.62, 1.0, smoothstep(-13.0, 9.0, q));
  vec3 mirror = skyMirror(normalize(vec3(reflect(-v, n)) * vec3(1.0, 0.0, 1.0) + vec3(0.0, abs(reflect(-v, n).y) + 0.08, 0.0)));

  vec3 back = mix(dark * 1.15, uMid + jade * 0.42, clamp(0.25 + 0.75 * passed * lens, 0.0, 1.0));
  back *= 0.7 + 0.45 * clamp(dot(n, uSunDir), 0.0, 1.0);
  vec3 color = mix(back, ceiling, inside);
  color = mix(color, mirror, fresnel * mix(0.8, 0.42, inside));
  float open = 1.0 - 0.85 * uCloud * uCloud;
  color += uSunColor * (glint(n, v, 220.0) * 1.7 + glint(n, v, 40.0) * 0.14) * open;

  // White where it tears apart: the nose, the trailing whitewater, and veins between.
  float tip = smoothstep(mix(0.72, 0.84, inside), mix(1.0, 1.06, inside), s + 0.6 * (streak - 0.5) + 0.12 * tipZone);
  float broken = 1.0 - smoothstep(-17.0, -3.0, q + 9.0 * (wide.r - 0.5));
  float vein = smoothstep(0.6, 0.88, 0.62 * tight.a + 0.38 * bead.a + 0.3 * (streak - 0.5) + 0.14 * s) * (0.12 + 0.55 * s) * mix(1.0, 0.55, inside);
  float crest = (1.0 - smoothstep(0.02, 0.2, s)) * smoothstep(0.35, 0.65, wide.r) * 0.75;
  float solid = smoothstep(0.86, 0.97, s + 0.12 * (streak - 0.5));
  tip = max(tip, solid);
  float foam = clamp(max(max(max(tip * (0.78 + 0.4 * bead.a), solid), broken), max(vein, crest)), 0.0, 1.0);
  // Froth is grainy whichever way it faces: these coordinates run through it, not along it.
  vec2 lumps = vec2(vWorld.x * 0.12 + vWorld.z * 0.09, vWorld.y * 0.052 + vWorld.z * 0.03 + uTime * 0.3);
  vec4 clot = texture2D(uNoise, lumps);
  vec4 curds = texture2D(uNoise, lumps * vec2(3.7, 2.6) + wide.gb * 0.1);
  float froth = smoothstep(0.72, 0.94, s);
  float relief = mix(0.3 + 0.45 * tight.r + 0.35 * bead.r, 0.6 + 0.95 * (clot.r - 0.5) + 1.0 * (curds.r - 0.5), froth);
  relief = max(relief, 0.42 * froth);
  vec2 heap = (clot.gb - 0.5) * 1.5 + (curds.gb - 0.5) * 1.2;
  vec3 clotN = smoothN + vec3(heap.x, heap.y, 0.6 * (heap.x - heap.y)) * froth;
  float clotLen = length(clotN);
  vec3 white = foamLight(clotLen > 0.001 ? mix(n, clotN / clotLen, froth) : n, relief);
  // Foam over the tube is lit from behind, so it picks up the green.
  white = mix(white, white * 0.6 + jade * 0.42, inside * (1.0 - tip) * 0.8);
  color = mix(color, white, foam);

  // Froth has no outline: it frays into rags at the tip, at its own silhouette and close to the lens.
  float rags = 0.55 * texture2D(uNoise, vec2((vWorld.x + vWorld.z * 0.8) * 0.23, vWorld.y * 0.035 + uTime * 0.22)).r + 0.45 * curds.r;
  float hem = smoothstep(0.86, 1.0, s);
  float rim = 1.0 - smoothstep(0.0, 0.5, clamp(dot(smoothN, v), 0.0, 1.0));
  float cut = -0.2 + hem * (0.5 + 0.3 * rim) + 1.4 * froth * (1.0 - smoothstep(2.5, 9.0, dist));
  float alpha = smoothstep(cut - 0.03, cut + 0.09, rags);
  alpha *= smoothstep(0.03, 0.16, thrown) * smoothstep(-30.0, -14.0, q);
  alpha *= smoothstep(0.7, 2.6, dist);
  if (alpha < 0.05) discard;

  gl_FragColor = vec4(applyHaze(color, toPoint), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** `position` = along the wall 0..1, across the landing strip -1 (tube side) .. 1 (beach side). */
const IMPACT_VERTEX = /* glsl */ `
${WAVE_UNIFORM_GLSL}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec3 vStrip;
${WAVE_GLSL}
${CALM_GLSL}
void main() {
  float x = waveLineX(uDir, mix(-32.0, 0.5 * uHollow, position.x));
  float q = wavePocket(x);
  float width = waveWidth(q);
  float hit = smoothstep(0.74, 0.98, lipThrow(x)) * smoothstep(-32.0, -17.0, q) * (1.0 - smoothstep(0.02 * uHollow, 0.5 * uHollow, q));
  float heave = calm(vec2(x * 0.037, uTime * 0.34)).r;
  float knot = calm(vec2(x * 0.11 + 0.3, position.y * 0.23 - uTime * 0.5)).r;
  float d = lipOut(x, 1.0) + width * (0.035 + position.y * (0.12 + 0.12 * step(0.0, position.y)));
  float z = waveCrestZ(x) - d;
  float dome = pow(max(1.0 - position.y * position.y, 0.0), 1.3);
  vec3 p = vec3(x, waveHeight(x, z), z);
  p.y += dome * hit * uAmp * (0.03 + 0.26 * heave * knot + 0.07 * knot) - 0.12 * (1.0 - dome);
  p.x += (knot - 0.5) * 2.4 * dome;
  vWorld = p;
  vStrip = vec3(position.y, hit, heave);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const IMPACT_FRAGMENT = /* glsl */ `
${WAVE_UNIFORM_GLSL}
${ENV_GLSL}
varying vec3 vWorld;
varying vec3 vStrip;
${WATER_LIGHT_GLSL}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  vec2 at = vec2(vWorld.x, vWorld.y * 1.3 + vWorld.z);
  vec4 roll = texture2D(uNoise, at * 0.06 + vec2(0.05, -0.55) * uTime);
  vec4 grain = texture2D(uNoise, at * 0.21 + roll.gb * 0.12 + vec2(-0.1, -0.8) * uTime);
  float edge = abs(vStrip.x) + 1.1 * (0.5 - roll.r) + 0.6 * (0.5 - grain.r);
  float a = (1.0 - smoothstep(0.1, 0.95, edge)) * (1.0 - smoothstep(0.8, 1.0, abs(vStrip.x))) * smoothstep(0.02, 0.5, vStrip.y);
  a *= smoothstep(3.0, 13.0, length(toPoint));
  if (a < 0.01) discard;
  vec3 n = normalize(vec3((roll.g - 0.5) * 1.8 + (grain.g - 0.5) * 1.2, 0.75, -vStrip.x * 0.8 + (roll.b - 0.5) * 1.6));
  vec3 color = foamLight(n, 0.18 + 0.5 * roll.r + 0.42 * grain.r);
  gl_FragColor = vec4(applyHaze(color, toPoint), a * 0.96);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** `position` = along the wall 0..1, crest (0) to where the wind has thinned it to nothing (1). */
const SPINDRIFT_VERTEX = /* glsl */ `
${WAVE_UNIFORM_GLSL}
uniform sampler2D uNoise;
uniform float uDir;
uniform float uRipple;
varying vec3 vWorld;
varying vec4 vDrift;
${WAVE_GLSL}
${CALM_GLSL}
void main() {
  float x = waveLineX(uDir, mix(-60.0, 3.0 * uHollow, position.x));
  float q = wavePocket(x);
  float t = position.y;
  float size = waveSwellSize(q) * waveChannel(x);
  float gust = calm(vec2(x * 0.013 + uTime * 0.02, uTime * 0.045)).r;
  float flap = calm(vec2(x * 0.03 - uTime * 0.05, t * 0.4 - uTime * 0.35)).r;
  float reach = uWidth * (0.55 + 0.9 * gust) * (0.7 + 0.4 * uRipple);
  float lift = uAmp * (0.16 + 0.3 * gust) * (1.75 * t - 1.05 * t * t);
  float crest = waveCrestZ(x);
  vec3 p = vec3(x, 0.0, crest - 0.02 * uWidth + t * reach);
  p.y = lipHeightAt(x, 0.0) - 0.3 + lift + (flap - 0.5) * 4.5 * t;
  p.x += (flap - 0.5) * 3.0 * t;
  vWorld = p;
  float broken = 1.0 - smoothstep(-55.0, -18.0, q);
  float ahead = 1.0 - smoothstep(1.2 * uHollow, 3.0 * uHollow, q);
  vDrift = vec4(x, t, smoothstep(0.45, 0.85, size) * ahead * (1.0 - broken), gust);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const SPINDRIFT_FRAGMENT = /* glsl */ `
${WAVE_UNIFORM_GLSL}
${ENV_GLSL}
varying vec3 vWorld;
varying vec4 vDrift;
void main() {
  float t = vDrift.y;
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  // Long combed streaks tearing off the crest, breaking into cloud further back.
  float run = t * 0.55 - uTime * 0.62;
  float comb = texture2D(uNoise, vec2(vDrift.x * 0.09 + t * 0.12, run * 0.5)).r;
  float hair = texture2D(uNoise, vec2(vDrift.x * 0.31 + comb * 0.1, run * 1.3)).r;
  float puff = texture2D(uNoise, vec2(vDrift.x * 0.028, run * 0.8 + 0.3)).r;
  float body = 0.42 * comb + 0.26 * hair + 0.32 * puff;
  float a = smoothstep(0.3 + 0.3 * t, 0.72 + 0.16 * t, body) * pow(1.0 - t, 1.25) * smoothstep(0.0, 0.16, t);
  a *= vDrift.z * (0.7 + 0.8 * vDrift.w) * (0.62 + 0.4 * uRipple);
  a *= smoothstep(2.0, 9.0, dist);
  if (a < 0.005) discard;
  float back = pow(max(dot(toPoint / dist, uSunDir), 0.0), 4.0);
  vec3 color = mix(uZenith, uHorizon, 0.62) * 0.6 + 0.2 + uSunColor * (0.13 * body + 0.3 * back);
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a, 0.0, 0.85));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

interface Section {
  s: number;
  round: number;
}

/** One loop of the curtain: down the outside, round the nose, back up inside the tube. */
export function lipSection(rows: number, noseRows: number): Section[] {
  const loop: Section[] = [];
  for (let i = 0; i <= rows; i += 1) loop.push({ s: i / rows, round: 0 });
  for (let i = 1; i < noseRows; i += 1) loop.push({ s: 1, round: i / noseRows });
  for (let i = rows; i >= 0; i -= 1) loop.push({ s: i / rows, round: 1 });
  return loop;
}

function sheet(columns: number, rows: number, at: (row: number) => readonly [number, number]): THREE.BufferGeometry {
  const positions = new Float32Array((columns + 1) * rows * 3);
  const index: number[] = [];
  for (let row = 0; row < rows; row += 1) {
    const [y, z] = at(row);
    for (let i = 0; i <= columns; i += 1) positions.set([i / columns, y, z], (row * (columns + 1) + i) * 3);
    if (row === rows - 1) break;
    for (let i = 0; i < columns; i += 1) {
      const a = row * (columns + 1) + i;
      const b = a + columns + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

const DETAIL: Record<ResolvedQuality['tier'], { along: number; down: number; nose: number }> = {
  high: { along: 110, down: 30, nose: 9 },
  medium: { along: 76, down: 22, nose: 7 },
  low: { along: 50, down: 14, nose: 5 },
};

/**
 * The curling roof of one barrel with its splash-up and spindrift.
 * `dir` -1 is the left-hand wall, +1 the right-hand one. Free it with `disposeTree`.
 */
export function createBarrelLipMesh(dir: -1 | 1, quality: ResolvedQuality, wave: WaveUniforms, env: EnvUniforms): THREE.Group {
  const { along, down, nose } = DETAIL[quality.tier];
  const uniforms = { ...wave, ...env, uDir: { value: dir } };
  const mesh = (geometry: THREE.BufferGeometry, vertexShader: string, fragmentShader: string, depthWrite: boolean, order: number): THREE.Mesh => {
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite,
      side: THREE.DoubleSide,
      defines: waterDefines(quality),
    });
    const made = new THREE.Mesh(geometry, material);
    made.frustumCulled = false;
    made.renderOrder = order;
    return made;
  };
  const loop = lipSection(down, nose);
  const across = quality.tier === 'low' ? 8 : 14;
  const group = new THREE.Group();
  group.add(
    mesh(sheet(along, loop.length, (row) => [loop[row]!.s, loop[row]!.round]), LIP_VERTEX, LIP_FRAGMENT, true, 2),
    mesh(sheet(along, across + 1, (row) => [(row / across) * 2 - 1, 0]), IMPACT_VERTEX, IMPACT_FRAGMENT, false, 3),
    mesh(sheet(Math.round(along * 0.8), across + 1, (row) => [(row / across) ** 1.4, 0]), SPINDRIFT_VERTEX, SPINDRIFT_FRAGMENT, false, 4),
  );
  return group;
}
