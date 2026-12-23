/**
 * What the breaking wave throws into the air on either wall: the thick curling lip, the
 * explosion where it lands, and the spindrift the offshore wind combs off its crest.
 * The ceiling of the tube is exactly the lip the physics knows; all the thickness is outside.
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

/**
 * `position` = along the wall 0..1, crest to tip 0..1 in equal steps of arc, round the section
 * 0 (sky side) .. 1 (tube side). Everything that shapes the sheet is smooth at this mesh's own
 * scale; all the fine water is drawn per pixel, so the curtain never shows a facet.
 */
const LIP_VERTEX = /* glsl */ `
${SAFE_GLSL}
${WAVE_UNIFORM_GLSL}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLip;
varying vec2 vJet;
${WAVE_GLSL}
${CALM_GLSL}
vec3 lipPoint(float x, float s) {
  return vec3(x, lipHeightAt(x, s), waveCrestZ(x) - lipOut(x, s));
}
void main() {
  // Columns crowd toward the mouth, where the lip opens like an eye and every edge is a silhouette.
  float along = 1.0 - safePow(1.0 - position.x, 1.45);
  // While the peak is still whole both lips fold into its middle and stay hidden.
  float x = waveLineX(uDir, mix(-30.0, 1.3 * uHollow * (1.0 + 0.3 * uBowl), along));
  float q = wavePocket(x);
  float thrown = lipThrow(x);
  float arc = position.y;
  // Ragged leading edge: fingers of water reach further than the rest, until they all go in.
  float ragged = calm(vec2(x * 0.021, uTime * 0.02)).r;
  float finger = calm(vec2(x * 0.083 + 0.4, uTime * 0.05)).r;
  float shred = calm(vec2(x * 0.13 + 0.1, uTime * 0.09)).r;
  float hung = 0.86 + 0.13 * ragged + 0.15 * (finger - 0.5) + 0.09 * (shred - 0.5);
  float landed = smoothstep(0.72, 0.97, thrown);
  float s = sin(1.5707963 * arc) * mix(hung, 1.02 + 0.03 * (finger - 0.5), landed);
  vec3 p = lipPoint(x, s);
  float e = 0.03;
  vec3 side = lipPoint(x + 0.5, s) - lipPoint(x - 0.5, s);
  vec3 fall = lipPoint(x, s + e) - lipPoint(x, max(s - e, 0.0));
  float fallLen = length(fall);
  fall = fallLen > 0.0001 ? fall / fallLen : vec3(0.0, 0.0, -1.0);
  vec3 out_ = safeUnit(cross(side, fall));

  // Swells out of the crest without a seam, thins as it falls, then gathers into a heavy nose.
  float body = smoothstep(0.0, 0.4, arc) * mix(1.0, 0.55, smoothstep(0.35, 0.8, arc));
  float nose = smoothstep(0.72, 1.0, arc);
  float thick = uAmp * (0.055 * body + 0.036 * nose * max(1.6 * finger - 0.2 + 0.5 * (shred - 0.5), 0.12)) * (0.25 + 0.75 * thrown) * smoothstep(0.02, 0.25, thrown);
  // Lumps of water travel down the outside of the curtain.
  float lump = calm(vec2(x * 0.045, arc * 0.5 * thrown - uTime * 0.16)).r;
  float round_ = 3.14159265 * position.z;
  float ca = cos(round_);
  float sa = sin(round_);
  p += out_ * thick * (0.5 + 0.5 * ca) * (1.0 + 0.7 * (lump - 0.5) * smoothstep(0.1, 0.4, arc));
  p += fall * thick * 0.62 * sa;
  // The nose curls back under itself.
  p.z += thick * 0.35 * nose * position.z * position.z;
  // Broken water has no smooth skin: heave it about where it is white. Both sides of the sheet go
  // together, or the inside would come through the outside in chips.
  vec4 rough = calm(vec2(x * 0.11, arc * 0.5 - uTime * 0.2));
  p += (vec3(rough.g, rough.r, rough.b) - 0.5) * vec3(0.6, 1.3, 1.3) * uAmp * 0.075 * nose * (0.4 + 0.6 * thrown);
  p.y -= 0.35 * (1.0 - smoothstep(0.0, 0.14, arc));

  vNormalW = safeUnit(out_ * ca + fall * sa + vec3(0.0, 0.0001, 0.0));
  vWorld = p;
  vLip = vec4(q, arc, thrown, position.z);
  // Metres down the jet, so threads keep their length however far the lip has thrown.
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

  // ---- the jet: threads of water drawn out along the throw, four scales of them, all falling
  vec2 jet = vec2(vJet.x, vJet.y - 7.0 * uTime);
  vec4 wide = texture2D(uNoise, jet * vec2(0.046, 0.014));
  vec4 tight = texture2D(uNoise, jet * vec2(0.17, 0.045) + wide.r * 0.09);
  vec4 thread = texture2D(uNoise, jet * vec2(0.55, 0.12) + (wide.gb - 0.5) * 0.16 + 0.31);
#ifdef RICH_WATER
  vec4 hair = texture2D(uNoise, jet * vec2(1.7, 0.42) + (tight.gb - 0.5) * 0.22 + 0.73);
  // A skin of ripples that only shows when the ceiling is within arm's reach.
  vec4 film = texture2D(uNoise, jet * vec2(3.9, 1.5) + (thread.gb - 0.5) * 0.3);
  vec2 skinRipple = (film.gb - 0.5) * 0.9 / (1.0 + dist * dist * 0.012);
#else
  vec4 hair = thread;
  vec2 skinRipple = vec2(0.0);
#endif
  float near = 1.0 / (1.0 + dist * dist * 0.004);
  float weave = smoothstep(0.3, 0.7, 0.2 * wide.r + 0.28 * tight.r + 0.3 * thread.r + 0.22 * mix(0.5, hair.r, near));
  vec2 bump = (wide.gb - 0.5) * 0.5 + (tight.gb - 0.5) * 0.6 + (thread.gb - 0.5) * 0.6 + (hair.gb - 0.5) * 0.75 * near + skinRipple;
  // Threads run down the jet, so the skin ripples across it far more than along it.
  vec3 n = safeUnit(smoothN + vec3(bump.x, bump.y * 0.3, bump.y * 0.6) * mix(0.55, 0.42, inside));

  // ---- bottle glass: the sky behind the sheet, filtered by however much water is in the way
  float metres = mix(3.4, 0.62, smoothstep(0.03, 0.55, arc)) + 1.5 * smoothstep(0.8, 1.0, arc);
  metres *= 0.35 + 1.5 * weave;
  vec3 bent = -v + n * 0.5;
  vec3 behind = skyGradient(safeUnit(vec3(bent.x, abs(bent.y) + 0.12, bent.z)));
  vec3 filtered = behind * exp(-metres * vec3(1.7, 0.5, 0.8) - vec3(1.0, 0.2, 0.3));
  float sunThrough = safePow(clamp(dot(-v, uSunDir) * 0.5 + 0.5, 0.0, 1.0), 2.5);
  vec3 jade = uGlow * uGlowPower * vec3(0.86, 1.06, 0.94);
  // Every ripple is a lens: it gathers the daylight behind it or turns it away.
  filtered *= max(1.0 + 1.5 * (bump.x + bump.y), 0.0);
  // Light rattling about inside the water comes out green, brightest where the sheet is thin.
  float scatter = (1.0 - exp(-metres * 1.1)) * exp(-metres * 0.42) * (0.5 + 0.95 * sunThrough);
  vec3 dark = uDeep * 0.5 + uMid * 0.5;
  vec3 glass = filtered * 0.5 + jade * scatter * 0.72 + dark * (1.0 - exp(-metres * 0.55)) * 0.85;
  // Bright seams where neighbouring threads part and only a film is left.
  float seam = smoothstep(0.62, 0.95, 1.0 - weave) * smoothstep(0.12, 0.4, arc);
  glass += (behind * vec3(0.12, 0.24, 0.18) + jade * 0.16) * seam;

  // From outside it is the back of the wave: solid green water with the sky lying on it.
  float fresnel = mix(0.13, 0.03, inside) + 0.8 * grazing(n, v, 4.0);
  vec3 r = reflect(-v, n);
  vec3 mirror = skyMirror(safeUnit(vec3(r.x, abs(r.y) + 0.1, r.z)));
  vec3 skin = mix(dark * 1.1, uMid * 0.9 + jade * 0.42, clamp(0.12 + 0.9 * scatter + 0.5 * (weave - 0.5), 0.0, 1.0));
  skin = mix(skin, glass, 0.32) * (0.7 + 0.42 * clamp(dot(n, uSunDir), 0.0, 1.0));
  // Deep in the tube the light has a long way to come.
  vec3 roof = glass * mix(0.42, 1.0, smoothstep(-16.0, 12.0, q));
  vec3 color = mix(mix(skin, mirror, fresnel * 0.72), mix(roof, mirror * vec3(0.55, 0.9, 0.8), fresnel * 0.34), inside);
  float open = 1.0 - 0.85 * uCloud * uCloud;
  color += uSunColor * (glint(n, v, 260.0) * 1.5 + glint(n, v, 40.0) * 0.12) * open * mix(1.0, 0.45, inside);

  // ---- white water: strands that thicken down the jet until the nose is solid froth
  float strand = 0.2 * tight.a + 0.3 * thread.a + 0.22 * thread.r + 0.28 * mix(thread.r, hair.a, near);
  float torn = mix(1.02, 0.52, smoothstep(0.45, 1.0, arc)) + 0.1 * inside - 0.25 * (wide.r - 0.5);
  float strands = smoothstep(torn - 0.06, torn + 0.26, strand + 0.14 * smoothstep(0.8, 1.0, arc));
  // Measured in metres from the edge, so the young lip at the mouth has as thick a hem as the old one.
  float fromTip = (1.0 - arc) * uAmp * (0.35 + 1.15 * thrown);
  float froth = 1.0 - smoothstep(0.3, 3.4, fromTip + 3.4 * (weave - 0.5) + 2.4 * (tight.r - 0.5));
  // The nose itself, where the sheet folds under: nothing but churned water.
  float cap = smoothstep(0.02, 0.2, vLip.w) * (1.0 - smoothstep(0.72, 0.96, vLip.w));
  froth = max(froth, cap);
  // Spray combed off the crest as it pitches.
  float crest = (1.0 - smoothstep(0.03, 0.3, arc)) * smoothstep(0.48, 0.7, 0.5 * tight.r + 0.5 * thread.r) * (1.0 - inside) * 0.75;
  float broken = 1.0 - smoothstep(-19.0, 1.0, q + 9.0 * (wide.r - 0.5) + 7.0 * (thread.r - 0.5));
  float foam = clamp(max(max(froth, broken), max(strands * 0.9, crest)), 0.0, 1.0);
  // Froth is grainy whichever way it faces: these coordinates run through it, not along it.
  vec2 lumps = vec2(vWorld.x * 0.12 + vWorld.z * 0.09, vWorld.y * 0.085 + vWorld.z * 0.05 + uTime * 0.42);
  vec4 clot = texture2D(uNoise, lumps);
  vec4 curds = texture2D(uNoise, lumps * vec2(3.7, 3.1) + clot.gb * 0.12);
  float heavy = max(froth, broken);
  float relief = mix(0.42 + 0.36 * tight.r + 0.32 * thread.r, 0.6 + 1.5 * (clot.r - 0.5) + 1.7 * (curds.r - 0.5), heavy);
  vec2 heap = (clot.gb - 0.5) * 1.4 + (curds.gb - 0.5) * 1.1;
  // Light gets into froth from all sides: soften its facing until only the lumps shade it.
  vec3 fluffy = safeUnit(mix(n, n * 0.45 + vec3(0.0, 0.45, 0.0), heavy) + vec3(heap.x, heap.y, 0.6 * (heap.x - heap.y)) * heavy);
  vec3 white = foamLight(fluffy, max(relief, 0.34));
  // Foam over the tube is lit from behind, so it picks up the green.
  white = mix(white, white * vec3(0.62, 0.8, 0.76) + jade * 0.3, inside * (1.0 - 0.5 * froth));
  color = mix(color, white, foam);

  // ---- the root: the sheet is pulled off the back of the wave, so it leaves as that same dark
  // marbled water, its lace drawn in the ocean's own coordinates, and only then stretches to glass
  float root = (1.0 - inside) * (1.0 - smoothstep(0.0, 0.3, arc + 0.24 * (tight.r - 0.5) + 0.3 * (thread.r - 0.5)));
  vec2 g = vec2(vWorld.x, vWorld.z - uFlow);
  vec2 skew = mat2(0.82, 0.57, -0.57, 0.82) * g;
  float web = 0.55 * texture2D(uNoise, g * 0.052).a + 0.45 * texture2D(uNoise, skew * 0.165).a;
  web *= 0.6 + 0.75 * texture2D(uNoise, g * 0.61).a;
  vec3 back = mix(uDeep, uMid, 0.78 + 0.4 * (tight.r - 0.5)) * (0.55 + 0.5 * clamp(dot(n, uSunDir), 0.0, 1.0)) + jade * 0.07;
  back = mix(back, mix(mirror, uZenith, 0.42) * vec3(0.67, 0.85, 0.88), min(fresnel, 0.45) * 0.7);
  back = mix(back, foamLight(n, 0.42 + 0.5 * web), smoothstep(0.42, 0.72, web + 0.16 * (thread.r - 0.5)));
  color = mix(color, back, root);

  // ---- no outline anywhere: the hem comes apart into threads, and each thread into nothing
  float landed = smoothstep(0.8, 1.0, thrown);
  float hem = smoothstep(0.8, 1.0, arc) * (1.0 - 0.6 * landed);
  float rags = 0.3 * thread.r + 0.24 * tight.r + 0.46 * curds.r;
  // Seen edge-on a real nose has no surface at all, only drops leaving it. Along the fold the smooth
  // normal swings through edge-on while the water still faces the lens, so the true facing decides.
  float square = abs(dot(safeUnit(cross(dFdx(vWorld), dFdy(vWorld))), v));
  float rim = (1.0 - smoothstep(0.05, 0.6, clamp(dot(smoothN, v), 0.0, 1.0))) * (1.0 - smoothstep(0.1, 0.4, square));
  float fray = clamp((1.0 - smoothstep(0.0, 1.5, fromTip)) * (1.0 - cap) * 0.5 * (1.0 - landed) + max(hem * rim, cap * rim), 0.0, 1.0);
  float spume = texture2D(uNoise, lumps * vec2(9.1, 7.3) + curds.gb * 0.2).r;
  float alpha = 1.0 - fray * (1.0 - smoothstep(0.22 + 0.24 * fray, 0.5 + 0.24 * fray, 0.4 * rags + 0.6 * spume + 0.03));
  float veil = heavy * (1.0 - smoothstep(2.5, 9.0, dist));
  alpha *= 1.0 - veil * (1.0 - smoothstep(0.42, 0.75, curds.r));
  // What is left of a thread is all spray: bright, never a dark edge.
  color = mix(foamLight(uSunDir, 0.95), color, smoothstep(0.1, 0.75, alpha));
  alpha *= smoothstep(0.03, 0.2, thrown) * smoothstep(-30.0, -14.0, q);
  alpha *= smoothstep(0.7, 2.6, dist);
  if (alpha < 0.03) discard;

  gl_FragColor = vec4(applyHaze(color, toPoint), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** `position` = along the wall 0..1, across the landing strip -1 (tube side) .. 1 (beach side). */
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
  float x = waveLineX(uDir, mix(-32.0, 0.5 * uHollow * (1.0 + 0.3 * uBowl), position.x));
  float q = wavePocket(x);
  float h = waveHollow(x);
  float width = waveWidth(q);
  float hit = smoothstep(0.74, 0.98, lipThrow(x)) * smoothstep(-32.0, -17.0, q) * (1.0 - smoothstep(0.02 * h, 0.5 * h, q));
  float heave = calm(vec2(x * 0.037, uTime * 0.34)).r;
  float knot = calm(vec2(x * 0.11 + 0.3, position.y * 0.23 - uTime * 0.5)).r;
  float d = lipOut(x, 1.0) + width * (0.035 + position.y * (0.12 + 0.12 * step(0.0, position.y)));
  float z = waveCrestZ(x) - d;
  float dome = safePow(max(1.0 - position.y * position.y, 0.0), 1.3);
  vec3 p = vec3(x, waveHeight(x, z), z);
  p.y += dome * hit * uAmp * (0.03 + 0.26 * heave * knot + 0.07 * knot) - 0.12 * (1.0 - dome);
  p.x += (knot - 0.5) * 2.4 * dome;
  vWorld = p;
  // Metres from the curtain at this height (+ = beach side), so the splash can thin out where they
  // meet instead of being sliced by it. This is the arch of lipHeightAt, solved for its reach.
  float rise = clamp((p.y - waveHeight(x, waveCrestZ(x) - lipOut(x, 1.0))) / max(uAmp, 0.01), 0.0, 1.0);
  float root = (sqrt(0.3025 + 1.8 * rise) - 0.55) / 0.9;
  vStrip = vec4(position.y, hit, heave, d - lipOut(x, 1.0) * sqrt(max(1.0 - root * root, 0.0)));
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
  vec2 at = vec2(vWorld.x, vWorld.y * 1.3 + vWorld.z);
  vec4 roll = texture2D(uNoise, at * 0.06 + vec2(0.05, -0.55) * uTime);
  vec4 grain = texture2D(uNoise, at * 0.21 + roll.gb * 0.12 + vec2(-0.1, -0.8) * uTime);
  // Clots of foam thrown up and falling back: solid in the middle, single gobs at the edge.
  vec4 gob = texture2D(uNoise, at * 0.63 + grain.gb * 0.1 + vec2(0.0, -1.1) * uTime);
  float mass = 0.44 * roll.r + 0.34 * grain.r + 0.22 * gob.r;
  float edge = 0.22 + 0.44 * smoothstep(0.1, 1.0, abs(vStrip.x)) + 0.32 * (1.0 - smoothstep(0.05, 0.6, vStrip.y));
  float a = smoothstep(edge, edge + 0.22, mass) * (1.0 - smoothstep(0.86, 1.0, abs(vStrip.x))) * smoothstep(0.02, 0.2, vStrip.y);
  a *= smoothstep(3.0, 13.0, length(toPoint));
  a *= smoothstep(0.0, mix(2.6, 0.7, step(0.0, vStrip.w)), abs(vStrip.w));
  if (a < 0.02) discard;
  vec3 n = safeUnit(vec3((roll.g - 0.5) * 2.0 + (grain.g - 0.5) * 1.8 + (gob.g - 0.5), 0.75, -vStrip.x * 0.8 + (roll.b - 0.5) * 2.0 + (grain.b - 0.5) * 1.2));
  vec3 color = foamLight(n, 0.1 + 1.6 * (mass - 0.2));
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
  p.y = lipHeightAt(x, 0.0) - 0.3 + lift + (flap - 0.5) * 4.5 * t;
  p.x += (flap - 0.5) * 3.0 * t;
  // It blows over the back of the wave, never into it: skim the water, and thin out where it does.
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
  // Long combed streaks tearing off the crest, breaking into cloud further back.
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
  high: { along: 180, down: 44, nose: 11 },
  medium: { along: 132, down: 34, nose: 9 },
  low: { along: 96, down: 26, nose: 7 },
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
