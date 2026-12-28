/**
 * The thrown lip of the breaking wave, the foam it beats up where it lands, and the spindrift the
 * offshore wind tears off the crest.
 *
 * The lip is the same water as the ocean sheet: it is shaded by the same functions and drawn opaque in
 * the same pass, so it rises out of the crest without a seam. Its edge is not a line but a place where
 * the sheet comes apart, cut away by noise drawn out along the fall.
 */
import * as THREE from 'three';
import type { ResolvedQuality } from '../../shared/types';
import { ENV_GLSL, type EnvUniforms } from './atmosphere';
import { SAFE_GLSL } from './safeGlsl';
import { FOCUS_GLSL } from './spray';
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
varying vec2 vFoot;
${WAVE_GLSL}
${CALM_GLSL}
vec3 lipPoint(float x, float s) {
  return vec3(x, lipHeightAt(x, s), waveCrestZ(x) - lipOut(x, s));
}
void main() {
  float along = 1.0 - safePow(1.0 - position.x, 1.45);
  float x = waveLineX(uDir, mix(-30.0, 1.3 * uHollow * (1.0 + 0.3 * uBowl), along));
  float q = wavePocket(x);
  float width = waveWidth(q);
  float thrown = lipThrow(x);
  float arc = position.y;

  // A ragged leading edge: fingers of water reach ahead of the curtain, clamped so they never hook past s=1 into a sharp shard.
  float ragged = calm(vec2(x * 0.021, uTime * 0.02)).r;
  float finger = calm(vec2(x * 0.083 + 0.4, uTime * 0.05)).r;
  float shred = calm(vec2(x * 0.13 + 0.1, uTime * 0.09)).r;
  float reach = smoothstep(0.35, 0.85, thrown);
  float hung = min(1.0, 0.78 + 0.14 * ragged + (0.28 * (finger - 0.5) + 0.18 * (shred - 0.5)) * reach);
  // The sheet falls steeply at the end: with the throw all but complete its edge is still metres up. Only
  // where it is really in the water does it hang to its full length.
  float hangs = lipHeightAt(x, 1.0) - waveHeight(x, waveCrestZ(x) - lipOut(x, 1.0));
  float landed = (1.0 - smoothstep(0.3, 3.0, hangs)) * smoothstep(0.6, 0.95, thrown);
  float s = sin(1.5707963 * arc) * mix(hung, 1.0, landed);
  vec3 p = lipPoint(x, s);

  float e = 0.03;
  vec3 side = lipPoint(x + 0.5, s) - lipPoint(x - 0.5, s);
  vec3 fall = lipPoint(x, s + e) - lipPoint(x, max(s - e, 0.0));
  float fallLen = length(fall);
  fall = fallLen > 0.0001 ? fall / fallLen : vec3(0.0, 0.0, -1.0);
  vec3 out_ = safeUnit(cross(side, fall));

  // A slab where it leaves the crest, drawn out to a sheet a hand thick at its edge. It thins to nothing
  // at the mouth, where the wave has only begun to throw, and at the back, where it has already fallen in.
  float backTaper = smoothstep(-28.0, -9.0, q);
  float mouthTaper = smoothstep(0.05, 0.34, thrown);
  float lump = calm(vec2(x * 0.045, arc * 0.5 * thrown - uTime * 0.16)).r;
  float slab = smoothstep(0.0, 0.2, arc) * mix(1.0, 0.13, smoothstep(0.2, 0.95, arc));
  float thick = uAmp * 0.075 * slab * (0.3 + 0.7 * thrown) * mouthTaper * backTaper * (0.75 + 0.5 * lump);

  float round_ = 3.14159265 * position.z;
  float ca = cos(round_);
  float sa = sin(round_);
  p += out_ * thick * (0.5 + 0.5 * ca);
  p += fall * thick * 0.5 * sa;

  // The edge is broken water and heaves about.
  vec4 rough = calm(vec2(x * 0.11, arc * 0.5 - uTime * 0.2));
  p += (vec3(rough.g, rough.r, rough.b) - 0.5) * vec3(0.5, 1.0, 1.0) * uAmp * 0.04 * smoothstep(0.6, 1.0, arc) * (0.35 + 0.65 * thrown) * backTaper;
  // Its foot stands in the water, not on it: no hem to be seen.
  p.y -= 1.6 * landed * smoothstep(0.88, 1.0, arc);
  // The far end sinks into the pile it has become.
  p.y -= (1.0 - backTaper) * 1.6 * smoothstep(0.1, 0.8, arc);
  // The root starts inside the crest, just behind its line, and comes up through the surface: two opaque
  // sheets of the same water crossing, with no edge to line up.
  float seat = 1.0 - smoothstep(0.0, 0.1, arc);
  seat *= seat;
  p.z += seat * 0.05 * width;
  p.y = mix(p.y, waveHeight(p.x, p.z) - 0.15, seat);

  vFoot = vec2(p.y - waveHeight(p.x, p.z), landed);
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
/** Height over the water, and whether the edge below has reached it, 0..1. */
varying vec2 vFoot;
${WATER_LIGHT_GLSL}
${FOCUS_GLSL}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 smoothN = safeUnit(vNormalW);
  float q = vLip.x;
  float arc = vLip.y;
  float thrown = vLip.z;
  float inside = smoothstep(0.4, 0.75, vLip.w);
  float landed = vFoot.y;
  float fromTip = (1.0 - arc) * uAmp * (0.35 + 1.15 * thrown);
  float near = 1.0 / (1.0 + dist * dist * 0.004);

  // ---- water drawn out into threads along the fall
  vec2 jet = vec2(vJet.x, vJet.y - 7.0 * uTime);
  vec4 wide = texture2D(uNoise, jet * vec2(0.046, 0.014));
  vec4 tight = texture2D(uNoise, jet * vec2(0.17, 0.045) + wide.r * 0.09);
  vec4 thread = texture2D(uNoise, jet * vec2(0.55, 0.12) + (wide.gb - 0.5) * 0.16 + 0.31);
  // The finest one is what its edges are made of, so no machine goes without it.
  vec4 hair = texture2D(uNoise, jet * vec2(1.7, 0.42) + (tight.gb - 0.5) * 0.22 + 0.73);

  // ---- where the sheet has come apart: fingers first, then rags, then nothing
  float rag = (0.4 * thread.r + 0.3 * tight.r + 0.3 * hair.r - 0.22) / 0.56;
  // Hanging in the air the edge is long fingers and drips; where it goes into the water only its last metre is torn.
  float tear = 1.0 - smoothstep(0.0, mix(7.5, 0.9, landed), fromTip + (7.0 * (wide.r - 0.5) + 6.0 * (thread.r - 0.5)) * (1.0 - 0.85 * landed));
  // The last of it is always gone, or a piece of the mesh's own straight hem is left hanging.
  tear = max(tear, 1.0 - smoothstep(0.3, 1.8, fromTip));
  float unborn = 1.0 - smoothstep(0.08, 0.42, thrown);
  float spent = 1.0 - smoothstep(-27.0, -11.0, q + 10.0 * (wide.r - 0.5));
  // No outline either: where the sheet turns its back it frays against whatever is behind it.
  float edgeOn = 1.0 - smoothstep(0.04, 0.34, abs(dot(smoothN, v)));
  // Where it leaves the crest the ocean's own surface lies just under it, so it can come out of that in tongues.
  // From on top of the wave a sheet that starts all at once is a ruled line across the picture.
  float root = (1.0 - smoothstep(0.0, 0.2, arc + 0.34 * (wide.r - 0.5) + 0.26 * (thread.r - 0.5))) * (1.0 - inside);
  float gone = max(max(max(tear, root) * 0.98, mix(0.62, 0.8, landed) * edgeOn * smoothstep(0.3, 0.8, arc)), max(unborn, spent));
  // Between the lens and the surfer the curtain hangs in strings: whatever else happens, they can be made out through it.
  vec3 mv = (viewMatrix * vec4(vWorld, 1.0)).xyz;
  gone = max(gone, 0.8 * (1.0 - inTheWay(mv, max(-mv.z, 0.05), 1.4 * (0.5 - wide.r))));
  float alpha = clamp((rag - gone * 1.1) / 0.08 + 1.0, 0.0, 1.0) * smoothstep(0.65, 2.4, dist);
#ifdef LIP_COVERAGE
  // One pixel of soft edge, resolved by the multisample mask.
  alpha = clamp((alpha - 0.5) / max(fwidth(alpha), 0.001) + 0.5, 0.0, 1.0);
  if (alpha < 0.03) discard;
#else
  if (alpha < 0.5) discard;
  alpha = 1.0;
#endif

  // Seen through a tear, from inside the sheet, the far skin is still the same water.
  if (dot(smoothN, v) < 0.0) smoothN = -smoothN;
  float weave = smoothstep(0.3, 0.7, 0.2 * wide.r + 0.28 * tight.r + 0.3 * thread.r + 0.22 * mix(0.5, hair.r, near));
  vec2 bump = (wide.gb - 0.5) * 0.5 + (tight.gb - 0.5) * 0.6 + (thread.gb - 0.5) * 0.6 + (hair.gb - 0.5) * 0.7 * near;
  vec3 n = safeUnit(smoothN + vec3(bump.x, bump.y * 0.3, bump.y * 0.6) * mix(0.5, 0.4, inside) * (0.25 + 0.75 * smoothstep(0.0, 0.3, arc)));

  // ---- the water in the sheet: the ocean's own colour, thinner toward the edge
  float fvLen = length(v.xz);
  vec2 flatView = fvLen > 0.001 ? -v.xz / fvLen : vec2(0.0, 1.0);
  float through = max(dot(flatView, safeUnit(uSunDir.xz)), 0.0);
  float deepIn = 1.0 - smoothstep(-6.0, 0.75 * uHollow, q);
  float sheet = mix(LIP_ROOT_THIN, 1.0, smoothstep(0.2, 0.95, arc)) * (0.62 + 0.6 * (1.0 - weave));
  // Ropes of thicker water hang in it, darker than the glass between them.
  float thin = clamp(sheet * (0.5 + 0.62 * smoothstep(0.3, 0.72, wide.r + 0.4 * (tight.r - 0.5))), 0.0, 1.0) * backlit(smoothN);
  float sunLit = max(dot(n, uSunDir), 0.0) * (1.0 - inside);
  vec3 body = waterBody(1.0, thin, sunLit, through);
  body *= (0.74 + 0.5 * weave) * (1.0 - 0.3 * inside * deepIn);

  // The outside mirrors the sky like any other water. The roof of the tube has only the tube to mirror.
  float fresnel = min(0.02 + 0.98 * grazing(n, v, 5.0), 0.6) * 0.62;
  vec3 mirror = seaMirror(reflect(-v, n), 0.4 * uRipple);
  mirror = mix(mirror, waterBody(1.0, 0.5, 0.0, through) * mix(1.0, 0.55, deepIn), inside * 0.9);
  vec3 color = mix(body, mirror, fresnel);
  float open = (1.0 - 0.85 * uCloud * uCloud) * (1.0 - 0.9 * inside);
  color += mix(uSunColor, vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), 0.3) * (glint(n, v, 240.0) * 1.3 + glint(n, v, 22.0) * 0.07) * open;

  // The roof lights up in ripples thrown back from the water below.
  if (inside > 0.02 && uCloud < 0.95) {
    float net = caustic(vec2(1.2 * vWorld.x, 1.6 * vWorld.y - 0.5 * vWorld.z));
    color += uGlow * uGlowPower * (0.55 * net) * inside * (0.25 + 0.75 * thin) * (1.0 - uCloud * uCloud) * (1.0 - 0.5 * deepIn);
  }

  // ---- air beaten into it: threads that thicken toward the edge until the edge is all white
  float strand = 0.2 * tight.a + 0.3 * thread.a + 0.22 * thread.r + 0.28 * mix(thread.r, hair.a, near);
  float torn = mix(1.04, 0.54, smoothstep(0.2, 0.95, arc)) + 0.1 * inside - 0.25 * (wide.r - 0.5);
  float strands = smoothstep(torn - 0.06, torn + 0.26, strand + 0.14 * smoothstep(0.8, 1.0, arc));
  float froth = (1.0 - smoothstep(0.2, 4.0, fromTip + 5.0 * (weave - 0.5) + 6.0 * (tight.r - 0.5))) * smoothstep(0.24, 0.72, thrown);
  float crest = (1.0 - smoothstep(0.03, 0.3, arc)) * smoothstep(0.5, 0.72, 0.5 * tight.r + 0.5 * thread.r) * (1.0 - inside) * 0.68;
  // Outside, the curtain is white from where it lands. Inside, the roof stays green water for a few
  // lengths behind the rider: the foam ball is further back than the lens.
  float ragged = 9.0 * (wide.r - 0.5) + 7.0 * (thread.r - 0.5);
  float broken = mix(1.0 - smoothstep(-14.0, 2.0, q + ragged), 1.0 - smoothstep(-25.0, -10.0, q + ragged), inside);
  float splash = smoothstep(0.78, 1.0, thrown) * (1.0 - smoothstep(0.2, 2.2, vFoot.x + 1.2 * (tight.r - 0.5)));
  // Where the wave has only begun to throw, the stub of lip is still green water: it thins out, it does not whiten.
  float heavy = max(max(froth, broken), max(splash, smoothstep(0.08, 0.45, max(tear * 0.85, spent))));
  float foam = clamp(max(heavy, max(strands * 0.88, crest)), 0.0, 1.0);
  if (foam > 0.003) {
    vec2 lumps = vec2(vWorld.x * 0.12 + vWorld.z * 0.09, vWorld.y * 0.085 + vWorld.z * 0.05 + uTime * 0.42);
#if WATER_TIER >= 2
    vec4 clot = texture2D(uNoise, lumps);
#else
    vec4 clot = tight.brga;
#endif
    float relief = mix(0.42 + 0.34 * tight.r + 0.3 * thread.r, 0.46 + 2.2 * (clot.r - 0.5) + 1.1 * (hair.r - 0.5) + 1.0 * (tight.r - 0.5), heavy);
    vec2 heap = (clot.gb - 0.5) * 1.5 + (hair.gb - 0.5) * 0.8;
    vec3 fluffy = safeUnit(mix(n, n * 0.45 + vec3(0.0, 0.45, 0.0), heavy) + vec3(heap.x, heap.y, 0.6 * (heap.x - heap.y)) * heavy);
    vec3 white = foamLight(fluffy, max(relief, 0.34));
    // Thin foam still lets the green through, and inside the tube it is lit by the tube.
    white = mix(white * 0.82 + uGlow * 0.08, white, heavy);
    // Falling water is a bundle of ropes, and between them there is shadow.
    white *= 0.72 + 0.4 * thread.r + 0.24 * (tight.r - 0.2);
    // From a few metres away the threads themselves can be made out.
    white *= mix(1.0, 0.62 + 0.76 * hair.r, near * (1.0 - 0.5 * inside));
    white = mix(white, white * vec3(0.56, 0.74, 0.68) + uGlow * 0.06, inside * mix(0.6, 1.0, deepIn) * (1.0 - 0.5 * froth));
    color = mix(color, white, foam);
  }

  gl_FragColor = vec4(applyHaze(color, toPoint), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * The splash where the lip lands: ankle deep where it has only just come down, a rolling heap further back.
 * `splashSize`, `splashOut` and `splashHeight` give its outer limits, which the cameras also steer by; the
 * billows only ever eat into that.
 */
const IMPACT_VERTEX = /* glsl */ `
${SAFE_GLSL}
${WAVE_UNIFORM_GLSL}
uniform sampler2D uNoise;
uniform float uDir;
varying vec3 vWorld;
varying vec4 vHeap;
varying float vLeft;
${WAVE_GLSL}
${CALM_GLSL}
${FOCUS_GLSL}
void main() {
  float x = waveLineX(uDir, mix(-46.0, 0.7 * uHollow * (1.0 + 0.3 * uBowl), position.x));
  float v = position.y;
  float heave = calm(vec2(x * 0.021 + 0.2, v * 0.06 - uTime * 0.17)).r;
  float knot = calm(vec2(x * 0.062 + 0.3, v * 0.17 - uTime * 0.31)).r;
  float curd = textureLod(uNoise, vec2(x * 0.15, v * 0.34 - uTime * 0.52), 4.0).r;
  float z = waveCrestZ(x) - splashOut(x, v);
  float rise = splashHeight(x, v) * clamp(0.18 + 0.75 * heave + 0.55 * (knot - 0.35) + 0.4 * (curd - 0.5), 0.1, 1.0);
  vec3 p = vec3(x, waveHeight(x, z) + rise - 0.06, z);
  // Billows lean about: a heap that is a function of its footprint alone still looks ironed.
  float loose = smoothstep(0.0, 2.0, rise);
  p.x += (knot - 0.5) * 3.4 * loose;
  p.z += (curd - 0.5) * 2.4 * loose;
  vWorld = p;
  vHeap = vec4(v, splashSize(x), rise, curd);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  // White water stands behind it as well: letting the rider through leaves no hole.
  vLeft = inTheWay(mv.xyz, max(-mv.z, 0.4), 0.3);
  gl_Position = projectionMatrix * mv;
}
`;

const IMPACT_FRAGMENT = /* glsl */ `
${WAVE_UNIFORM_GLSL}
${ENV_GLSL}
varying vec3 vWorld;
varying vec4 vHeap;
varying float vLeft;
${WATER_LIGHT_GLSL}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 facet = safeUnit(cross(dFdx(vWorld), dFdy(vWorld)));
  if (dot(facet, v) < 0.0) facet = -facet;
  // Three planes would be better; one that leans with the heap is a third of the price.
  vec2 at = vec2(vWorld.x + 0.35 * vWorld.z, vWorld.y * 1.3 + 0.8 * vWorld.z);
  vec4 roll = texture2D(uNoise, at * 0.045 + vec2(0.03, -0.32) * uTime);
  vec4 grain = texture2D(uNoise, at * 0.15 + roll.gb * 0.1 + vec2(-0.06, -0.5) * uTime);
  vec4 gob = texture2D(uNoise, at * 0.55 + grain.gb * 0.12 + vec2(0.0, -0.9) * uTime);
  float mass = 0.4 * roll.r + 0.35 * grain.r + 0.25 * gob.r;
  // It has no outline to speak of: seen edge-on, along its foot and along its rim it comes apart into rags.
  float square = clamp(dot(facet, v), 0.0, 1.0);
  float rim = 1.0 - smoothstep(0.05, 0.55, square);
  float foot = max(smoothstep(0.5, 1.0, abs(vHeap.x)), 1.0 - smoothstep(0.05, mix(0.45, 0.9, smoothstep(0.3, 0.7, vHeap.y)), vHeap.z));
  float gone = 0.2 + 0.28 * rim + 0.34 * foot + 0.24 * (1.0 - smoothstep(0.0, 0.3, vHeap.y));
  float a = smoothstep(gone, gone + 0.16, mass + 0.05 * (gob.a - 0.5)) * (1.0 - smoothstep(0.88, 1.0, abs(vHeap.x))) * smoothstep(0.0, 0.1, vHeap.y);
  a *= smoothstep(1.2, 5.0, dist) * vLeft;
  if (a < 0.02) discard;
  vec3 bumps = vec3((roll.g - 0.5) * 1.5 + (grain.g - 0.5) * 1.7 + (gob.g - 0.5) * 1.1, 0.35, (roll.b - 0.5) * 1.5 + (grain.b - 0.5) * 1.7 + (gob.b - 0.5) * 1.1);
  vec3 n = safeUnit(facet * 0.75 + bumps);
  // Hollows between the billows are where the light does not get to.
  float depth = 0.3 + 1.35 * (mass - 0.32) + 0.22 * smoothstep(0.0, 3.0, vHeap.z) + 0.3 * (vHeap.w - 0.5);
  vec3 color = foamLight(n, depth);
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a * 0.96, 0.0, 0.96));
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
  // Streamers combed out by the wind, with gaps between them: seen flat-on it is a veil, never a sheet.
  float a = smoothstep(0.4 + 0.26 * t, 0.74 + 0.16 * t, body) * safePow(1.0 - t, 1.25) * smoothstep(0.0, 0.16, t);
  a *= vDrift.z * (0.7 + 0.8 * vDrift.w) * (0.62 + 0.4 * uRipple);
  a *= smoothstep(2.0, 9.0, dist) * smoothstep(0.1, 2.2, vClear);
  vec3 flatN = cross(dFdx(vWorld), dFdy(vWorld));
  float flatLen = length(flatN);
  float square = flatLen > 0.0000001 ? abs(dot(flatN / flatLen, toPoint / dist)) : 0.0;
  a *= mix(1.0, 0.4, smoothstep(0.25, 0.8, square));
  if (a < 0.005) discard;
  float back = safePow(max(dot(toPoint / dist, uSunDir), 0.0), 4.0);
  vec3 color = mix(uZenith, uHorizon, 0.62) * 0.58 + 0.19 + uSunColor * (0.12 * body + 0.28 * back);
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a, 0.0, 0.62));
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
 * The curling roof of one barrel, the foam ball where it lands and the spindrift off its crest.
 *
 * The lip is one opaque draw: 4 texture reads a pixel on low, 5 on medium, 6 on high, where it used to be
 * two blended passes of 10 to 12. Its torn edge is resolved by the multisample mask where there is one
 * and by a hard cut where there is not, so nothing about it needs sorting.
 */
export function createBarrelLipMesh(dir: -1 | 1, quality: ResolvedQuality, wave: WaveUniforms, env: EnvUniforms, focus = new THREE.Vector4()): THREE.Group {
  const { along, down, nose } = DETAIL[quality.tier];
  const uniforms = { ...wave, ...env, uDir: { value: dir }, uFocus: { value: focus } };
  const defines = waterDefines(quality);
  const veil = (geometry: THREE.BufferGeometry, vertexShader: string, fragmentShader: string, order: number): THREE.Mesh => {
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      defines,
    });
    const made = new THREE.Mesh(geometry, material);
    made.frustumCulled = false;
    made.renderOrder = order;
    return made;
  };
  const loop = lipSection(down, nose);
  const across = quality.tier === 'low' ? 10 : 18;
  const lip = new THREE.Mesh(
    sheet(along, loop.length, (row) => [loop[row]!.s, loop[row]!.round]),
    new THREE.ShaderMaterial({
      vertexShader: LIP_VERTEX,
      fragmentShader: LIP_FRAGMENT,
      uniforms,
      side: THREE.DoubleSide,
      alphaToCoverage: quality.antialias,
      defines: quality.antialias ? { ...defines, LIP_COVERAGE: 1 } : defines,
    }),
  );
  lip.frustumCulled = false;
  const group = new THREE.Group();
  group.add(
    lip,
    veil(sheet(along, across + 1, (row) => [(row / across) * 2 - 1, 0]), IMPACT_VERTEX, IMPACT_FRAGMENT, 4),
    veil(sheet(Math.round(along * 0.8), across + 1, (row) => [(row / across) ** 1.4, 0]), SPINDRIFT_VERTEX, SPINDRIFT_FRAGMENT, 5),
  );
  return group;
}
