/**
 * Seamless volumetric curling barrel lip, churning aerated foam-ball impact line,
 * and offshore crest spindrift.
 *
 * Rendered with two-pass depthWrite=false BackSide + FrontSide layering and soft
 * height/arc feathering so the lip NEVER Z-clips into the ocean, NEVER shows a razor
 * V-seam, and NEVER terminates in a blunt white styrofoam end-cap!
 */
import * as THREE from 'three';
import type { ResolvedQuality } from '../../shared/types';
import { ENV_GLSL, type EnvUniforms } from './atmosphere';
import { SAFE_GLSL } from './safeGlsl';
import { WATER_LIGHT_GLSL, waterDefines, type WaveUniforms } from './waterShader';
import { WAVE_GLSL, WAVE_UNIFORM_GLSL } from './waveGlsl';

/** Noise with its finest octaves taken off: vertices are too far apart to carry them. */
const CALM_GLSL = /* glsl */ `
vec4 calm(vec2 uv) { return textureLod(uNoise, uv, 5.0); }
`;

const LIP_VERTEX = /* glsl */ `
${SAFE_GLSL}
${WAVE_UNIFORM_GLSL}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLip;
varying vec2 vJet;
varying float vClear;
${WAVE_GLSL}
${CALM_GLSL}
vec3 lipPoint(float x, float s) {
  return vec3(x, lipHeightAt(x, s), waveCrestZ(x) - lipOut(x, s));
}
void main() {
  float along = 1.0 - safePow(1.0 - position.x, 1.45);
  float x = waveLineX(uDir, mix(-30.0, 1.3 * uHollow * (1.0 + 0.3 * uBowl), along));
  float q = wavePocket(x);
  float thrown = lipThrow(x);
  float arc = position.y;

  // Ragged leading edge: organic fingers of water reaching ahead of the curtain.
  float ragged = calm(vec2(x * 0.021, uTime * 0.02)).r;
  float finger = calm(vec2(x * 0.083 + 0.4, uTime * 0.05)).r;
  float shred = calm(vec2(x * 0.13 + 0.1, uTime * 0.09)).r;
  float hung = 0.85 + 0.14 * ragged + 0.16 * (finger - 0.5) + 0.09 * (shred - 0.5);
  float landed = smoothstep(0.72, 0.97, thrown);
  float s = sin(1.5707963 * arc) * mix(hung, 1.01 + 0.03 * (finger - 0.5), landed);
  vec3 p = lipPoint(x, s);

  float e = 0.03;
  vec3 side = lipPoint(x + 0.5, s) - lipPoint(x - 0.5, s);
  vec3 fall = lipPoint(x, s + e) - lipPoint(x, max(s - e, 0.0));
  float fallLen = length(fall);
  fall = fallLen > 0.0001 ? fall / fallLen : vec3(0.0, 0.0, -1.0);
  vec3 out_ = safeUnit(cross(side, fall));

  // Taper thickness organically to zero at BOTH the avalanche tail (q < -8) and leading mouth (thrown -> 0)
  // so there is NEVER a blunt white styrofoam end-cap plug from any angle.
  float backTaper = smoothstep(-28.0, -9.0, q);
  float mouthTaper = smoothstep(0.05, 0.34, thrown);
  float body = smoothstep(0.0, 0.38, arc) * mix(1.0, 0.56, smoothstep(0.35, 0.8, arc));
  float nose = smoothstep(0.7, 1.0, arc);
  float thick = uAmp * (0.052 * body + 0.034 * nose * max(1.5 * finger - 0.15 + 0.45 * (shred - 0.5), 0.14))
    * (0.25 + 0.75 * thrown) * mouthTaper * backTaper;

  float lump = calm(vec2(x * 0.045, arc * 0.5 * thrown - uTime * 0.16)).r;
  float round_ = 3.14159265 * position.z;
  float ca = cos(round_);
  float sa = sin(round_);
  p += out_ * thick * (0.5 + 0.5 * ca) * (1.0 + 0.65 * (lump - 0.5) * smoothstep(0.1, 0.4, arc));
  p += fall * thick * 0.58 * sa;
  p.z += thick * 0.32 * nose * position.z * position.z;

  // Heave broken water organically; keep the root seated smoothly on the crest (no underground Z-fighting!).
  vec4 rough = calm(vec2(x * 0.11, arc * 0.5 - uTime * 0.2));
  p += (vec3(rough.g, rough.r, rough.b) - 0.5) * vec3(0.55, 1.15, 1.15) * uAmp * 0.07 * nose * (0.35 + 0.65 * thrown) * backTaper;
  // Gently tuck the far back tail into the churning whitewater mound as it dissolves.
  p.y -= (1.0 - backTaper) * 1.6 * smoothstep(0.1, 0.8, arc);
  p.y += 0.03 * (1.0 - smoothstep(0.0, 0.14, arc));

  vClear = p.y - waveHeight(p.x, p.z);
  vNormalW = safeUnit(out_ * ca + fall * sa + vec3(0.0, 0.0001, 0.0));
  vWorld = p;
  vLip = vec4(q, arc, thrown, position.z);
  vJet = vec2(x, arc * uAmp * (0.35 + 1.15 * thrown));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const LIP_FRAGMENT = /* glsl */ `
${WAVE_UNIFORM_GLSL}
${ENV_GLSL}
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLip;
varying vec2 vJet;
varying float vClear;
${WATER_LIGHT_GLSL}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 smoothN = safeUnit(vNormalW);
  if (dot(smoothN, v) < 0.0) smoothN = -smoothN;
  float q = vLip.x;
  float arc = vLip.y;
  float thrown = vLip.z;
  float inside = smoothstep(0.4, 0.75, vLip.w);
  float backTaper = smoothstep(-27.0, -10.0, q);

  // ---- falling water threads along the pitch
  vec2 jet = vec2(vJet.x, vJet.y - 7.0 * uTime);
  vec4 wide = texture2D(uNoise, jet * vec2(0.046, 0.014));
  vec4 tight = texture2D(uNoise, jet * vec2(0.17, 0.045) + wide.r * 0.09);
  vec4 thread = texture2D(uNoise, jet * vec2(0.55, 0.12) + (wide.gb - 0.5) * 0.16 + 0.31);
#ifdef RICH_WATER
  vec4 hair = texture2D(uNoise, jet * vec2(1.7, 0.42) + (tight.gb - 0.5) * 0.22 + 0.73);
  vec4 film = texture2D(uNoise, jet * vec2(3.9, 1.5) + (thread.gb - 0.5) * 0.3);
  vec2 skinRipple = (film.gb - 0.5) * 0.85 / (1.0 + dist * dist * 0.012);
#else
  vec4 hair = thread;
  vec2 skinRipple = vec2(0.0);
#endif
  float near = 1.0 / (1.0 + dist * dist * 0.004);
  float weave = smoothstep(0.3, 0.7, 0.2 * wide.r + 0.28 * tight.r + 0.3 * thread.r + 0.22 * mix(0.5, hair.r, near));
  vec2 bump = (wide.gb - 0.5) * 0.5 + (tight.gb - 0.5) * 0.6 + (thread.gb - 0.5) * 0.6 + (hair.gb - 0.5) * 0.75 * near + skinRipple;
  vec3 n = safeUnit(smoothN + vec3(bump.x, bump.y * 0.3, bump.y * 0.6) * mix(0.55, 0.42, inside));

  // ---- cold North Atlantic sea-glass translucency
  float metres = mix(3.4, 0.64, smoothstep(0.03, 0.55, arc)) + 1.5 * smoothstep(0.8, 1.0, arc);
  metres *= 0.35 + 1.5 * weave;
  vec3 bent = -v + n * 0.48;
  vec3 behind = skyGradient(safeUnit(vec3(bent.x, abs(bent.y) + 0.12, bent.z)));
  vec3 filtered = behind * exp(-metres * vec3(1.85, 0.65, 0.9) - vec3(1.05, 0.26, 0.34));
  float sunThrough = safePow(clamp(dot(-v, uSunDir) * 0.5 + 0.5, 0.0, 1.0), 2.5);
  vec3 jade = uGlow * uGlowPower * vec3(0.84, 0.96, 0.9);
  filtered *= max(1.0 + 1.4 * (bump.x + bump.y), 0.0);
  float scatter = (1.0 - exp(-metres * 1.1)) * exp(-metres * 0.42) * (0.48 + 0.92 * sunThrough);
  vec3 dark = uDeep * 0.55 + uMid * 0.45;
  vec3 glass = filtered * 0.48 + jade * scatter * 0.68 + dark * (1.0 - exp(-metres * 0.58)) * 0.86;
  float seam = smoothstep(0.62, 0.95, 1.0 - weave) * smoothstep(0.12, 0.4, arc);
  glass += (behind * vec3(0.1, 0.2, 0.17) + jade * 0.14) * seam;

  float fresnel = mix(0.13, 0.03, inside) + 0.78 * grazing(n, v, 4.0);
  vec3 r = reflect(-v, n);
  vec3 mirror = skyMirror(safeUnit(vec3(r.x, abs(r.y) + 0.1, r.z)));
  vec3 skin = mix(dark * 1.08, uMid * 0.92 + jade * 0.36, clamp(0.12 + 0.85 * scatter + 0.5 * (weave - 0.5), 0.0, 1.0));
  skin = mix(skin, glass, 0.32) * (0.7 + 0.4 * clamp(dot(n, uSunDir), 0.0, 1.0));
  vec3 roof = glass * mix(0.4, 1.0, smoothstep(-16.0, 12.0, q));
  vec3 color = mix(mix(skin, mirror, fresnel * 0.7), mix(roof, mirror * vec3(0.6, 0.84, 0.84), fresnel * 0.32), inside);
  float open = 1.0 - 0.85 * uCloud * uCloud;
  color += uSunColor * (glint(n, v, 260.0) * 1.4 + glint(n, v, 40.0) * 0.11) * open * mix(1.0, 0.45, inside);

  // ---- aerated whitewater strands & leading froth (modulated by throw so young mouth stays glass)
  float strand = 0.2 * tight.a + 0.3 * thread.a + 0.22 * thread.r + 0.28 * mix(thread.r, hair.a, near);
  float torn = mix(1.04, 0.54, smoothstep(0.45, 1.0, arc)) + 0.1 * inside - 0.25 * (wide.r - 0.5);
  float strands = smoothstep(torn - 0.06, torn + 0.26, strand + 0.14 * smoothstep(0.8, 1.0, arc));
  float fromTip = (1.0 - arc) * uAmp * (0.35 + 1.15 * thrown);
  float froth = (1.0 - smoothstep(0.25, 3.1, fromTip + 3.2 * (weave - 0.5) + 2.2 * (tight.r - 0.5))) * smoothstep(0.24, 0.72, thrown);
  float cap = smoothstep(0.04, 0.22, vLip.w) * (1.0 - smoothstep(0.7, 0.95, vLip.w)) * smoothstep(0.32, 0.82, thrown) * backTaper;
  froth = max(froth, cap * 0.88);
  float crest = (1.0 - smoothstep(0.03, 0.3, arc)) * smoothstep(0.5, 0.72, 0.5 * tight.r + 0.5 * thread.r) * (1.0 - inside) * 0.68;
  float broken = 1.0 - smoothstep(-18.0, 1.0, q + 9.0 * (wide.r - 0.5) + 7.0 * (thread.r - 0.5));
  float foam = clamp(max(max(froth, broken), max(strands * 0.88, crest)), 0.0, 1.0);

  vec2 lumps = vec2(vWorld.x * 0.12 + vWorld.z * 0.09, vWorld.y * 0.085 + vWorld.z * 0.05 + uTime * 0.42);
  vec4 clot = texture2D(uNoise, lumps);
  vec4 curds = texture2D(uNoise, lumps * vec2(3.7, 3.1) + clot.gb * 0.12);
  float heavy = max(froth, broken);
  float relief = mix(0.42 + 0.34 * tight.r + 0.3 * thread.r, 0.58 + 1.4 * (clot.r - 0.5) + 1.5 * (curds.r - 0.5), heavy);
  vec2 heap = (clot.gb - 0.5) * 1.3 + (curds.gb - 0.5) * 1.0;
  vec3 fluffy = safeUnit(mix(n, n * 0.45 + vec3(0.0, 0.45, 0.0), heavy) + vec3(heap.x, heap.y, 0.6 * (heap.x - heap.y)) * heavy);
  vec3 white = foamLight(fluffy, max(relief, 0.34));
  white = mix(white, white * vec3(0.62, 0.76, 0.75) + jade * 0.25, inside * (1.0 - 0.5 * froth));
  color = mix(color, white, foam);

  // ---- seamless root transition from the ocean crest
  float root = (1.0 - inside) * (1.0 - smoothstep(0.0, 0.28, arc + 0.22 * (tight.r - 0.5) + 0.28 * (thread.r - 0.5)));
  vec2 g = vec2(vWorld.x, vWorld.z - uFlow);
  vec2 skew = mat2(0.82, 0.57, -0.57, 0.82) * g;
  float web = 0.55 * texture2D(uNoise, g * 0.052).a + 0.45 * texture2D(uNoise, skew * 0.165).a;
  web *= 0.6 + 0.75 * texture2D(uNoise, g * 0.61).a;
  vec3 back = mix(uDeep, uMid, 0.76 + 0.38 * (tight.r - 0.5)) * (0.55 + 0.48 * clamp(dot(n, uSunDir), 0.0, 1.0)) + jade * 0.06;
  back = mix(back, mix(mirror, uZenith, 0.44) * vec3(0.72, 0.84, 0.88), min(fresnel, 0.45) * 0.7);
  back = mix(back, foamLight(n, 0.42 + 0.48 * web), smoothstep(0.44, 0.74, web + 0.16 * (thread.r - 0.5)));
  color = mix(color, back, root);

  // ---- soft organic alpha feathering at crest root, trough impact, leading mouth, and avalanche tail
  float landed = smoothstep(0.78, 1.0, thrown);
  float hem = smoothstep(0.78, 1.0, arc) * (1.0 - 0.55 * landed);
  float rags = 0.3 * thread.r + 0.24 * tight.r + 0.46 * curds.r;
  float square = abs(dot(safeUnit(cross(dFdx(vWorld), dFdy(vWorld))), v));
  float rim = (1.0 - smoothstep(0.05, 0.58, clamp(dot(smoothN, v), 0.0, 1.0))) * (1.0 - smoothstep(0.1, 0.4, square));
  float fray = clamp((1.0 - smoothstep(0.0, 1.6, fromTip)) * (1.0 - cap) * 0.52 * (1.0 - landed) + max(hem * rim, cap * rim), 0.0, 1.0);
  float spume = texture2D(uNoise, lumps * vec2(9.1, 7.3) + curds.gb * 0.2).r;
  float alpha = 1.0 - fray * (1.0 - smoothstep(0.22 + 0.24 * fray, 0.52 + 0.24 * fray, 0.4 * rags + 0.6 * spume + 0.03));
  // Softly feather the crest root & trough intersection into the ocean surface (zero razor V-seam!).
  float rootFeather = smoothstep(0.0, 0.16, arc + 0.06 * (tight.r - 0.5));
  float troughFeather = mix(1.0, smoothstep(-0.75, 0.85, vClear + 0.9 * (clot.r - 0.5)), smoothstep(0.72, 0.98, arc));
  float veil = heavy * (1.0 - smoothstep(2.5, 9.0, dist));
  alpha *= 1.0 - veil * (1.0 - smoothstep(0.42, 0.75, curds.r));
  color = mix(foamLight(uSunDir, 0.92), color, smoothstep(0.12, 0.76, alpha));
  alpha *= rootFeather * troughFeather * smoothstep(0.05, 0.26, thrown) * backTaper;
  alpha *= smoothstep(0.65, 2.4, dist);
  if (alpha < 0.025) discard;

  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(alpha, 0.0, 0.98));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * Churning aerated foam-ball wrapping right across the lip-meets-trough impact line
 * so the explosion looks violent, volumetric, and seamless from Chase, Barrel POV, and Heli.
 */
const IMPACT_VERTEX = /* glsl */ `
${SAFE_GLSL}
${WAVE_UNIFORM_GLSL}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec4 vStrip;
${WAVE_GLSL}
${CALM_GLSL}
void main() {
  float x = waveLineX(uDir, mix(-34.0, 0.62 * uHollow * (1.0 + 0.3 * uBowl), position.x));
  float q = wavePocket(x);
  float h = waveHollow(x);
  float width = waveWidth(q);
  float hit = smoothstep(0.66, 0.96, lipThrow(x)) * smoothstep(-34.0, -16.0, q) * (1.0 - smoothstep(0.08 * h, 0.62 * h, q));
  float heave = calm(vec2(x * 0.037, uTime * 0.36)).r;
  float knot = calm(vec2(x * 0.11 + 0.3, position.y * 0.23 - uTime * 0.54)).r;
  float d = lipOut(x, 1.0) + width * (0.015 + position.y * (0.16 + 0.14 * step(0.0, position.y)));
  float z = waveCrestZ(x) - d;
  float dome = safePow(max(1.0 - position.y * position.y, 0.0), 1.15);
  vec3 p = vec3(x, waveHeight(x, z), z);
  p.y += dome * hit * uAmp * (0.065 + 0.28 * heave * knot + 0.08 * knot) - 0.08 * (1.0 - dome);
  p.x += (knot - 0.5) * 2.6 * dome;
  vWorld = p;
  vStrip = vec4(position.y, hit, heave, dome);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const IMPACT_FRAGMENT = /* glsl */ `
${WAVE_UNIFORM_GLSL}
${ENV_GLSL}
varying vec3 vWorld;
varying vec4 vStrip;
${WATER_LIGHT_GLSL}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  vec2 at = vec2(vWorld.x, vWorld.y * 1.25 + vWorld.z);
  vec4 roll = texture2D(uNoise, at * 0.058 + vec2(0.05, -0.58) * uTime);
  vec4 grain = texture2D(uNoise, at * 0.2 + roll.gb * 0.14 + vec2(-0.1, -0.82) * uTime);
  vec4 gob = texture2D(uNoise, at * 0.62 + grain.gb * 0.12 + vec2(0.0, -1.15) * uTime);
  float mass = 0.42 * roll.r + 0.34 * grain.r + 0.24 * gob.r;
  float edge = 0.18 + 0.44 * smoothstep(0.12, 1.0, abs(vStrip.x)) + 0.34 * (1.0 - smoothstep(0.05, 0.65, vStrip.y));
  float a = smoothstep(edge, edge + 0.24, mass + 0.14 * vStrip.w) * (1.0 - smoothstep(0.84, 1.0, abs(vStrip.x))) * smoothstep(0.02, 0.24, vStrip.y);
  a *= smoothstep(1.8, 7.5, length(toPoint));
  if (a < 0.02) discard;
  vec3 n = safeUnit(vec3((roll.g - 0.5) * 2.0 + (grain.g - 0.5) * 1.8 + (gob.g - 0.5), 0.78, -vStrip.x * 0.8 + (roll.b - 0.5) * 2.0 + (grain.b - 0.5) * 1.2));
  vec3 color = foamLight(n, 0.16 + 1.55 * (mass - 0.18));
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a * 0.94, 0.0, 0.94));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Offshore crest spindrift blowing back out to sea. */
const SPINDRIFT_VERTEX = /* glsl */ `
${WAVE_UNIFORM_GLSL}
uniform sampler2D uNoise;
uniform float uDir;
uniform float uRipple;
varying vec3 vWorld;
varying vec4 vDrift;
varying float vClear;
${WAVE_GLSL}
${CALM_GLSL}
void main() {
  float x = waveLineX(uDir, mix(-60.0, 3.0 * uHollow, position.x));
  float q = wavePocket(x);
  float t = position.y;
  float size = waveSwellSize(q) * waveChannel(x);
  float gust = calm(vec2(x * 0.013 + uTime * 0.02, uTime * 0.045)).r;
  float flap = calm(vec2(x * 0.03 - uTime * 0.05, t * 0.4 - uTime * 0.35)).r;
  float reach = uWidth * (0.55 + 0.9 * gust) * (0.7 + 0.4 * uRipple) * uWind;
  float lift = uAmp * (0.16 + 0.3 * gust) * (1.75 * t - 1.05 * t * t) * (0.7 + 0.3 * uWind);
  float crest = waveCrestZ(x);
  vec3 p = vec3(x, 0.0, crest - 0.02 * uWidth + t * reach);
  p.y = lipHeightAt(x, 0.0) - 0.25 + lift + (flap - 0.5) * 4.5 * t;
  p.x += (flap - 0.5) * 3.0 * t;
  float water = waveHeight(p.x, p.z);
  p.y = max(p.y, water + 2.5 * t);
  vClear = p.y - water;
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
varying float vClear;
void main() {
  float t = vDrift.y;
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  float run = t * 0.55 - uTime * 0.62;
  float comb = texture2D(uNoise, vec2(vDrift.x * 0.09 + t * 0.12, run * 0.5)).r;
  float hair = texture2D(uNoise, vec2(vDrift.x * 0.31 + comb * 0.1, run * 1.3)).r;
  float puff = texture2D(uNoise, vec2(vDrift.x * 0.028, run * 0.8 + 0.3)).r;
  float body = 0.42 * comb + 0.26 * hair + 0.32 * puff;
  float a = smoothstep(0.3 + 0.3 * t, 0.72 + 0.16 * t, body) * safePow(1.0 - t, 1.25) * smoothstep(0.0, 0.16, t);
  a *= vDrift.z * (0.7 + 0.8 * vDrift.w) * (0.62 + 0.4 * uRipple);
  a *= smoothstep(2.0, 9.0, dist) * smoothstep(0.1, 2.2, vClear);
  if (a < 0.005) discard;
  float back = safePow(max(dot(toPoint / dist, uSunDir), 0.0), 4.0);
  vec3 color = mix(uZenith, uHorizon, 0.62) * 0.58 + 0.19 + uSunColor * (0.12 * body + 0.28 * back);
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a, 0.0, 0.82));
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
  high: { along: 180, down: 44, nose: 11 },
  medium: { along: 132, down: 34, nose: 9 },
  low: { along: 96, down: 26, nose: 7 },
};

/**
 * The curling roof of one barrel with its churning aerated foam-ball impact line & spindrift.
 * Uses BackSide (order 2) + FrontSide (order 3) with depthWrite: false for zero Z-clipping seams.
 */
export function createBarrelLipMesh(dir: -1 | 1, quality: ResolvedQuality, wave: WaveUniforms, env: EnvUniforms): THREE.Group {
  const { along, down, nose } = DETAIL[quality.tier];
  const uniforms = { ...wave, ...env, uDir: { value: dir } };
  const mesh = (
    geometry: THREE.BufferGeometry,
    vertexShader: string,
    fragmentShader: string,
    side: THREE.Side,
    order: number,
  ): THREE.Mesh => {
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      side,
      defines: waterDefines(quality),
    });
    const made = new THREE.Mesh(geometry, material);
    made.frustumCulled = false;
    made.renderOrder = order;
    return made;
  };
  const loop = lipSection(down, nose);
  const across = quality.tier === 'low' ? 8 : 14;
  const lipGeoBack = sheet(along, loop.length, (row) => [loop[row]!.s, loop[row]!.round]);
  const lipGeoFront = lipGeoBack.clone();
  const group = new THREE.Group();
  group.add(
    mesh(lipGeoBack, LIP_VERTEX, LIP_FRAGMENT, THREE.BackSide, 2),
    mesh(lipGeoFront, LIP_VERTEX, LIP_FRAGMENT, THREE.FrontSide, 3),
    mesh(sheet(along, across + 1, (row) => [(row / across) * 2 - 1, 0]), IMPACT_VERTEX, IMPACT_FRAGMENT, THREE.DoubleSide, 4),
    mesh(sheet(Math.round(along * 0.8), across + 1, (row) => [(row / across) ** 1.4, 0]), SPINDRIFT_VERTEX, SPINDRIFT_FRAGMENT, THREE.DoubleSide, 5),
  );
  return group;
}
