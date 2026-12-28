/** The Atlantic: the displaced ocean sheet and the way its water takes the light. */
import * as THREE from 'three';
import { ENV_GLSL, type EnvUniforms } from './atmosphere';
import type { ResolvedQuality } from '../../shared/types';
import { SAFE_GLSL } from './safeGlsl';
import type { WaveParams } from './types';
import { WAVE_GLSL, WAVE_UNIFORM_GLSL } from './waveGlsl';

export interface WaveUniforms {
  uAmp: THREE.IUniform<number>;
  uWidth: THREE.IUniform<number>;
  uPower: THREE.IUniform<number>;
  uBreakRight: THREE.IUniform<number>;
  uBreakLeft: THREE.IUniform<number>;
  uHollow: THREE.IUniform<number>;
  uSlab: THREE.IUniform<number>;
  uBowl: THREE.IUniform<number>;
  uBowlAt: THREE.IUniform<number>;
  uBowlSpan: THREE.IUniform<number>;
  uWind: THREE.IUniform<number>;
  uChannelRight: THREE.IUniform<number>;
  uChannelLeft: THREE.IUniform<number>;
  uFlow: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
}

export function createWaveUniforms(): WaveUniforms {
  const zero = (): THREE.IUniform<number> => ({ value: 0 });
  return {
    uAmp: zero(),
    uWidth: { value: 30 },
    uPower: { value: 2 },
    uBreakRight: zero(),
    uBreakLeft: zero(),
    uHollow: { value: 24 },
    uSlab: zero(),
    uBowl: zero(),
    uBowlAt: { value: 300 },
    uBowlSpan: { value: 60 },
    uWind: { value: 1 },
    uChannelRight: { value: 600 },
    uChannelLeft: { value: -600 },
    uFlow: zero(),
    uTime: zero(),
  };
}

/** Hand the exact numbers used by the physics to the GPU. */
export function applyWaveParams(uniforms: WaveUniforms, p: WaveParams): void {
  uniforms.uAmp.value = p.amp;
  uniforms.uWidth.value = p.width;
  uniforms.uPower.value = p.power;
  uniforms.uBreakRight.value = p.breakRightX;
  uniforms.uBreakLeft.value = p.breakLeftX;
  uniforms.uHollow.value = p.hollow;
  uniforms.uSlab.value = p.slab;
  uniforms.uBowl.value = p.bowl;
  uniforms.uBowlAt.value = p.bowlAt;
  uniforms.uBowlSpan.value = p.bowlSpan;
  uniforms.uWind.value = p.wind;
  uniforms.uChannelRight.value = p.channelRightX;
  uniforms.uChannelLeft.value = p.channelLeftX;
  uniforms.uFlow.value = p.flow;
  uniforms.uTime.value = p.time;
}

/**
 * How one body of Atlantic water takes the light. The ocean sheet, the lip and the rail fan all call
 * these, so where they meet there is no seam to hide.
 */
export const WATER_LIGHT_GLSL = /* glsl */ `
vec3 foamLight(vec3 n, float grain) {
  // Bubbles scatter the light right through, so the far side of a heap is dimmer but never grey.
  float sun = clamp(dot(n, uSunDir) * 0.62 + 0.38, 0.1, 1.0);
  // Whitewater stays white: it only borrows a third of the warmth of a low sun.
  vec3 sunTint = mix(vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), uSunColor, 0.34);
  // From below it is lit by the bright sea it hangs over.
  vec3 dome = mix(uZenith, uHorizon, clamp(0.5 + 0.22 * n.y, 0.4, 0.75));
  vec3 ambient = mix(vec3(dot(dome, vec3(0.3, 0.55, 0.15))), dome, 0.55) * 0.42 + 0.32;
  vec3 hollow = uMid * 0.72 + uZenith * 0.17 + 0.075;
  return mix(hollow, ambient + sunTint * 0.27 * sun, smoothstep(0.12, 0.72, grain));
}

float glint(vec3 n, vec3 v, float sharp) {
  vec3 halfVec = v + uSunDir;
  float hLen = length(halfVec);
  vec3 h = hLen > 0.001 ? halfVec / hLen : vec3(0.0, 1.0, 0.0);
  return safePow(max(dot(n, h), 0.0), sharp);
}

/** How much daylight still comes through the slab a thrown lip hangs from, next to the thin top of an open wall. */
const float LIP_ROOT_THIN = 0.3;

/** 1 on the side of a sheet of water that the sun is behind, 0 on the side it shines on. */
float backlit(vec3 n) {
  return 1.0 - smoothstep(-0.4, 0.1, dot(n, uSunDir));
}

/**
 * Sunlight that has come through moving water: a net of bright lines where the ripples of the roof draw it
 * together, crossing and parting as they go by. 0 in between, 1 on a knot.
 */
float caustic(vec2 p) {
  vec2 sway = (texture2D(uNoise, p * 0.021 + vec2(0.013, -0.02) * uClock).gb - 0.5) * 0.5;
  float a = texture2D(uNoise, p * 0.047 + sway + vec2(0.021, 0.034) * uClock).a;
  float b = texture2D(uNoise, p * vec2(0.059, 0.052) - sway + vec2(-0.027, 0.019) * uClock + 0.43).a;
  return safePow(min(a, b) * 1.45, 2.2);
}

/** What a ray leaving the water finds: sky above the horizon, more sea below it. */
vec3 seaMirror(vec3 r, float rough) {
  vec3 up = safeUnit(vec3(r.x, max(r.y, 0.0) + 0.05 + 0.13 * rough, r.z));
#ifdef CLOUD_MIRROR
  vec3 sky = skyMirror(up);
#else
  vec3 sky = skyGradient(up);
#endif
  // The near side of every wavelet leans toward the eye and shows it the sky overhead, so open water is
  // always bluer than the horizon it lies under.
  sky = mix(sky, uZenith * 1.15, 0.7 * (1.0 - uCloud) * (1.0 - smoothstep(0.1, 0.7, up.y))) * vec3(0.9, 1.0, 1.05);
  vec3 sea = uDeep * 0.8 + uHorizon * 0.03;
  // Every facet is a crowd of smaller ones, so the edge between the two is never a line.
  return mix(sea, sky, smoothstep(-0.4, 0.16 + 0.1 * rough, r.y));
}

/**
 * Light coming out of the water itself, before anything is mirrored on top of it.
 *   lift     0 = the open deep seen from above, 1 = a standing wall with its lit upper water in view
 *   thin     0 = metres of sea behind the surface, 1 = a sheet that daylight passes through
 *   sun      0..1 direct sun on this side of the surface
 *   through  0..1 looking toward the sun through the water
 */
vec3 waterBody(float lift, float thin, float sun, float through) {
  vec3 body = mix(uDeep, uMid, lift) * (0.7 + 0.42 * sun);
  vec3 lit = uGlow * uGlowPower * (0.34 + 0.66 * through);
  return mix(body, body * 0.3 + lit, thin);
}
`;

const OCEAN_VERTEX = /* glsl */ `
${SAFE_GLSL}
${WAVE_UNIFORM_GLSL}
uniform vec2 uCenter;
varying vec3 vWorld;
varying vec3 vNormalW;
${WAVE_GLSL}
void main() {
  // Rows hug the crest line, so the triangles are dense exactly where the wall is.
  float x = uCenter.x + position.x;
  float z = waveCrestZ(x) - position.z * (uWidth / 30.0);
  float y = waveHeight(x, z);
  float e = 0.3;
  float hx = waveHeight(x + e, z) - y;
  float hz = waveHeight(x, z + e) - y;
  vNormalW = safeUnit(vec3(-hx, e, -hz));
  vWorld = vec3(x, y, z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const OCEAN_FRAGMENT = /* glsl */ `
${WAVE_UNIFORM_GLSL}
${ENV_GLSL}
uniform vec4 uRider;
uniform float uShoreZ;
varying vec3 vWorld;
varying vec3 vNormalW;
${WAVE_GLSL}
${WATER_LIGHT_GLSL}
// The wind blows offshore and a little across the line. Chop crests lie along the first axis of each frame.
const mat2 WIND = mat2(0.94, 0.342, -0.342, 0.94);
const mat2 CROSS = mat2(0.829, -0.559, 0.559, 0.829);

/** Slope of one sheet of chop, sampled in its own frame and turned back to world x and z. */
vec2 chop(vec4 s, mat2 frame, float ratio, float gain) {
  return ((s.gb - 0.5) * vec2(ratio, 1.0) * gain) * frame;
}

void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 ng = safeUnit(vNormalW);

  // Coordinates that ride with the water, not with the wave.
  vec2 g = vec2(vWorld.x, vWorld.z - uFlow);
  float q = wavePocket(vWorld.x);
  float d = waveCrestZ(vWorld.x) - vWorld.z;
  float width = waveWidth(q);
  float u = d / width;
  float channel = waveChannel(vWorld.x);
  float size = waveSwellSize(q) * channel * (1.0 + 0.06 * waveBowl(vWorld.x));
  float hollow = waveHollow(vWorld.x);
  // Height as a share of the crest standing here, which is taller than the swell where the peak converges.
  float h01 = clamp((vWorld.y + 0.04 * uAmp) / max(uAmp * max(size, 0.3) * 0.96, 0.001), 0.0, 1.0);
  float steep = clamp(1.0 - ng.y, 0.0, 1.0);
  // How much of a wall this is. Slope alone decides, so the colour never changes at a line on the water.
  float wall = smoothstep(0.08, 0.5, steep);
  float near = 1.0 / (1.0 + dist * dist * 0.0009);

  // ---- the surface: swell trains marching in with the set, then sheets of wind chop, each finer and steeper
  vec4 warp = texture2D(uNoise, g * 0.0021 + vec2(0.0009, -0.0006) * uTime);
  // A gentle wander only: pushed further, the chop is dragged round every bump of the warp into a whirlpool.
  vec2 wob = (warp.gb - 0.5) * 1.2;
  vec2 w = WIND * g + wob;
  vec2 w2 = CROSS * g - wob * 0.6;
  vec4 c1 = texture2D(uNoise, w * vec2(0.0034, 0.0125) + vec2(0.0, -0.038) * uTime);
  vec4 c2 = texture2D(uNoise, w2 * vec2(0.013, 0.049) + vec2(0.004, -0.09) * uTime);
  vec4 c3 = texture2D(uNoise, w * vec2(0.055, 0.19) + vec2(-0.01, -0.21) * uTime + c2.gb * 0.02);
  float p1 = dot(g, vec2(0.012, 0.058)) + 0.55 * uTime + 1.6 * warp.r;
  float p2 = dot(g, vec2(-0.027, 0.079)) + 0.71 * uTime - 1.1 * warp.r + 1.7;
  // A train too fine for the pixel grid fades out instead of shimmering on the horizon.
  vec2 swell = vec2(0.012, 0.058) * cos(p1) * 1.15 * (1.0 - smoothstep(0.5, 1.8, fwidth(p1)))
    + vec2(-0.027, 0.079) * cos(p2) * 0.6 * (1.0 - smoothstep(0.5, 1.8, fwidth(p2)));
  // Long chop is nearly flat; the steepness is all in the short stuff, as it is at sea. The two long sheets
  // only tilt across their crests: a bump that tilted every way would mirror the sky in rings, like a whirlpool.
  vec2 bump = swell * (1.0 - 0.7 * wall) + chop(c1, WIND, 0.1, 0.17) + chop(c2, CROSS, 0.18, 0.38) + chop(c3, WIND, 0.29, 0.9);
#if WATER_TIER >= 2
  vec4 c4 = texture2D(uNoise, w2 * vec2(0.31, 0.78) + vec2(0.05, -0.33) * uTime + c3.gb * 0.03);
  bump += chop(c4, CROSS, 0.4, 0.75) * near;
#endif
  bump *= uRipple * mix(1.0, 0.78, wall);
  // Seen almost along the water, the facets that lean away are hidden behind the ones that lean this way:
  // what is left to see is far smoother than what is there.
  float facing = dot(ng, v);
  bump *= mix(0.3, 1.0, smoothstep(0.02, 0.42, facing));
  vec3 tx = safeUnit(vec3(ng.y, -ng.x, 0.0));
  vec3 tz = safeUnit(vec3(0.0, -ng.z, ng.y));
  vec3 n = safeUnit(ng - tx * bump.x - tz * bump.y);

  // ---- whitewater, laid out first: both sides of the surface need it
  float hit = lipThrow(vWorld.x);
  float cover = waveFoam(vWorld.x, vWorld.z);
  vec4 fa = texture2D(uNoise, g * 0.052 + bump * 0.02 + c2.gb * 0.012);
  vec4 fb = texture2D(uNoise, (CROSS * g) * 0.165 - bump * 0.02);
  // Old foam drawn up the wall: long threads that belong to the water and stretch as it stands up.
  vec4 st = texture2D(uNoise, vec2(g.x * 0.071 + (c1.r - 0.5) * 0.25, g.y * 0.0085 + c2.r * 0.02));
  float streak = st.r;
  float vein = st.a;
  float web = fa.a * 0.55 + fb.a * 0.45;
#if WATER_TIER >= 2
  vec4 st2 = texture2D(uNoise, vec2(g.x * 0.23 + 0.37 + (c2.r - 0.5) * 0.2, g.y * 0.027));
  streak = streak * 0.62 + st2.r * 0.38;
  vein = vein * 0.6 + st2.a * 0.4;
  // Bubbles inside the lace, so foam still has a grain a metre from the lens.
  web = mix(web, web * (0.6 + 0.75 * texture2D(uNoise, g * 0.61 + bump * 0.03).a), near);
#endif
  float churn = clamp(0.5 + 0.8 * (fa.r - 0.5) + 0.75 * (c1.r - 0.5), 0.0, 1.0);
  float onFace = smoothstep(-0.05, 0.12, u) * (1.0 - smoothstep(0.8, 1.25, u)) * wall;

  // Everything the breaker has already run over stays marbled behind it.
  float wake = smoothstep(-6.0, 30.0, -q - max(-d, 0.0) * 0.8) * (1.0 - smoothstep(-20.0, 8.0, d)) * exp(min(d, 0.0) / 150.0) * smoothstep(0.3, 0.6, channel);
  float dregs = onFace * (0.2 + 0.38 * exp(-max(q, 0.0) / 45.0)) * smoothstep(0.3, 0.7, size);
  // The feathering edge about to throw.
  // Torn by the wind: its back edge wanders with the noise, or from on top of the wave it is a ruled line.
  float ragged = 9.0 * (fa.r - 0.5) + 6.0 * (fb.a - 0.5);
  float feather = smoothstep(-9.0, 1.0, d + ragged) * (0.62 + 0.38 * smoothstep(0.35, 0.65, web)) * (1.0 - smoothstep(0.02, 0.16, u)) * (1.0 - smoothstep(15.0, 110.0, q)) * smoothstep(0.55, 0.8, size);
  // Whitecaps: only the very lip of the steepest chop is solid white, a torn line along the crest. Behind it the
  // gust drags the foam off downwind in long lacy threads, which thin out before they end. Nowhere is it a patch.
  float gust = smoothstep(0.44, 0.72, 0.62 * c1.r + 0.38 * warp.r + 0.07 * sin(p1) + 0.04 * sin(p2));
  float capAt = mix(0.84, 0.64, uWhitecaps);
  float flat_ = (1.0 - wall) * (1.0 - smoothstep(600.0, 1500.0, dist));
  float toppling = 0.44 * c2.r + 0.38 * c3.r + 0.18 * fa.r;
  float torn = smoothstep(0.3, 0.72, web + 0.3 * (fb.r - 0.5));
  float lipline = smoothstep(capAt, capAt + 0.09, toppling + 0.05 * (torn - 0.5)) * (0.25 + 0.75 * torn);
  float thread = smoothstep(0.56, 0.9, vein + 0.42 * (streak - 0.5)) * (0.35 + 0.65 * smoothstep(0.2, 0.6, fb.a));
  float tail = smoothstep(capAt - 0.17, capAt + 0.02, toppling + 0.1 * (fa.r - 0.5)) * thread;
  float caps = max(lipline * 0.95, tail * 0.62) * gust * flat_;
  // In a gale old foam lies on the sea in long thin windrows.
  float rows = thread * smoothstep(0.36, 0.7, 0.6 * c1.r + 0.4 * fa.r) * flat_ * uWhitecaps * uWhitecaps;
  // Shorebreak lines along Praia do Norte.
  float shoreBand = 1.0 - smoothstep(uShoreZ + 12.0, uShoreZ + 185.0, vWorld.z);
  float sbWaveA = smoothstep(0.42, 0.85, sin(vWorld.z * 0.11 + uTime * 0.55 + c1.r * 7.5 + sin(vWorld.x * 0.009) * 2.2));
  float sbWaveB = smoothstep(0.55, 0.9, sin(vWorld.z * 0.18 + uTime * 0.78 + c2.r * 6.0));
  float surf = shoreBand * clamp(sbWaveA * 0.85 + sbWaveB * 0.55, 0.0, 1.0);

  float solid = smoothstep(0.98 - cover * 1.22, 1.42 - cover * 1.06, 0.62 * churn + 0.5 * web + cover * 0.22);
  solid *= smoothstep(0.03, 0.2, cover);
  solid = max(solid, smoothstep(0.82, 1.0, cover) * 0.96);
  float thinFoam = max(wake * 0.62, max(feather * 0.85, surf));
  // On the flat, lace. On the wall the same foam is drawn out into threads by the water climbing under it.
  float marbled = smoothstep(0.86 - thinFoam * 0.62, 1.24 - thinFoam * 0.42, mix(web, 0.62 * vein + 0.38 * fb.a, wall) + 0.18 * churn);
  // Veins: threads of foam that break off the crest and stream down the steep wall.
  float veins = smoothstep(0.58, 0.95, vein + 0.3 * (streak - 0.5)) * onFace * smoothstep(0.35, 0.75, size)
    * (0.1 + 0.42 * exp(-max(q, 0.0) / 38.0)) * (0.4 + 0.6 * h01);
  // Where the lip comes down the trough is beaten white and stays aerated all round it.
  float landing = bell((d - lipOut(vWorld.x, 1.0)) / (0.2 * width)) * smoothstep(0.86, 1.0, hit) * (1.0 - smoothstep(0.58 * hollow, 0.8 * hollow, q));
  solid = max(solid, smoothstep(0.75 - 0.72 * landing, 1.1 - 0.6 * landing, web * 0.7 + churn * 0.5) * smoothstep(0.02, 0.3, landing));
  // Drawn out by the climbing water, so it reads as threads up the wall and never as floes.
  float combing = smoothstep(0.54, 0.8, streak) * dregs * (0.3 + 0.7 * smoothstep(0.3, 0.75, vein));
  float capFoam = max(caps, rows * (0.1 + 0.3 * fb.a));
  float foam = clamp(max(max(solid, capFoam), max(marbled * min(thinFoam * 1.5, 1.0), max(combing, veins))), 0.0, 1.0);

  vec3 color;
  if (gl_FrontFacing) {
    n = safeUnit(n + v * max(0.0, 0.06 - dot(n, v)));

    // Under the lip there is no sky, only the light that comes through the roof.
    float ceiling = lipLanding() * hit;
    float thrown = smoothstep(0.3, 0.85, hit);
    float roofed = thrown * smoothstep(-0.02, 0.05, u) * (1.0 - smoothstep(ceiling - 0.14, ceiling + 0.03, u)) * smoothstep(-16.0, -4.0, q);
    float deepIn = 1.0 - smoothstep(-6.0, 0.75 * hollow, q);

    // ---- the water itself: one function of slope, height and light for flats, wall and crest alike
    float fvLen = length(v.xz);
    vec2 flatView = fvLen > 0.001 ? -v.xz / fvLen : vec2(0.0, 1.0);
    float through = max(dot(flatView, safeUnit(uSunDir.xz)), 0.0);
    float lift = clamp(0.2 + 0.5 * h01 + 0.8 * steep, 0.0, 1.0);
    // Only the top of the wall is a thin sheet, and it only shows on the side the sun is behind: the broad
    // back of the swell is metres of water, and so is the slab a thrown lip hangs from.
    float thin = smoothstep(0.62, 1.0, h01);
    thin = thin * thin * smoothstep(0.3, 0.75, size) * backlit(ng) * mix(0.6, LIP_ROOT_THIN, thrown) * (0.35 + 0.65 * through);
    // From overhead the eye goes down into the deep, not through the wedge to the lit side.
    thin *= 1.0 - 0.75 * smoothstep(0.25, 0.75, v.y);
    float sunLit = max(dot(n, uSunDir), 0.0) * (1.0 - 0.8 * roofed);
    vec3 body = waterBody(lift, thin * (0.55 + 0.6 * streak), sunLit, through);
    // Sand and bubbles churned into the wall show as paler and darker threads up it.
    body *= mix(1.0, 0.74 + 0.5 * streak, wall);
    // Behind the avalanche the sea stays milky with air for a long time.
    float aerated = clamp(max(wake * 0.75, cover) * (0.45 + 0.7 * churn), 0.0, 1.0);
    body = mix(body, uGlow * (0.42 + 0.16 * uGlowPower) + uMid * 0.42 + 0.03, aerated * 0.62);
    body *= 1.0 - 0.3 * roofed * deepIn;

    // Unresolved chop never adds up to a perfect mirror, and a concave wall mostly mirrors itself.
    float fresnel = 0.02 + 0.98 * safePow(1.0 - clamp(0.55 * dot(n, v) + 0.45 * facing + 0.07, 0.0, 1.0), 5.0);
    fresnel *= mix(0.95, 0.56, wall);
    float farness = smoothstep(40.0, 900.0, dist);
    vec3 mirror = seaMirror(reflect(-v, n), farness + 0.4 * uRipple);
    mirror = mix(mirror, waterBody(1.0, 0.5, 0.0, through) * mix(1.0, 0.55, deepIn), roofed * 0.9);
    color = mix(body, mirror, fresnel);

    // Sun on the chop: a tight sparkle near the lens that widens into a road of light toward the horizon.
    float open = (1.0 - 0.85 * uCloud * uCloud) * (1.0 - 0.9 * roofed);
    float sparkle = glint(n, v, mix(360.0, 34.0, farness)) * mix(2.2, 0.42, farness) + glint(n, v, 22.0) * 0.07;
    color += mix(uSunColor, vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), 0.3) * sparkle * open;

    // Where the sun comes through the pitching lip it lays its net over the lower wall and the trough.
    if (roofed > 0.02 && uCloud < 0.95) {
      // It belongs to the lip and not to the water under it, which runs up the wall through the light.
      vec2 fallen = vec2(vWorld.x + 0.35 * d, 0.6 * d + 0.24 * vWorld.y);
      // Beside the lens its meshes are a hand wide. Down the line only the broad ones can be told apart.
      float net = mix(0.4 * caustic(fallen * 2.1 + 0.31), 0.85 * caustic(fallen), smoothstep(5.0, 34.0, dist));
      float shaft = smoothstep(0.38, 0.68, 0.65 * c1.r + 0.35 * warp.r) * smoothstep(0.06, 0.34, u) * (0.4 + 0.6 * smoothstep(-8.0, 0.5 * hollow, q));
      vec3 beam = uGlow * uGlowPower * 0.95 + uSunColor * vec3(0.075, 0.095, 0.024);
      color += beam * (0.1 + 1.05 * net) * shaft * roofed * (1.0 - uCloud * uCloud) * (0.45 + 0.55 * through);
    }

    if (foam > 0.003) {
      vec2 rough = (fa.gb - 0.5) * 1.5 + (fb.gb - 0.5) * 1.1;
      vec3 fn = safeUnit(ng - tx * rough.x - tz * rough.y);
      // Each clump is lit on the side that faces the sun.
      float relief = dot(rough, safeUnit(uSunDir.xz)) * 0.9;
      // A field of whitewater is heaps with water-grey valleys between them, not a sheet of paper.
      float heap = smoothstep(0.36, 0.6, 0.42 * fa.r + 0.33 * c2.r + 0.25 * fb.r + 0.16 * relief);
      float valley = (1.0 - heap) * smoothstep(0.25, 0.8, max(cover, wake));
      vec3 white = foamLight(fn, 0.3 + 0.42 * web + 0.3 * churn + relief - 0.34 * valley);
      white *= 1.05 - 0.2 * valley;
      // Thin foam still lets the green through.
      white = mix(white * 0.82 + uGlow * 0.08, white, max(solid, capFoam));
      white = mix(white, white * vec3(0.56, 0.74, 0.68) + uGlow * 0.06, roofed * mix(0.6, 1.0, deepIn));
      color = mix(color, white, foam);
    }

    // ---- contact shadow under the board
    vec2 toRider = vWorld.xz - uRider.xz;
    color *= 1.0 - uRider.w * 0.55 * exp(-dot(toRider, toRider) * 0.55);
  } else {
    // ---- from below: a window of sky straight up, the dim mirror of the deep all round it
    vec3 upRay = -v;
    float window = smoothstep(0.6, 0.8, clamp(dot(upRay, n), 0.0, 1.0));
    vec3 sky = skyGradient(safeUnit(vec3(upRay.x + n.x * 0.7, abs(upRay.y) + 0.4, upRay.z + n.z * 0.7))) * vec3(0.7, 0.94, 0.88);
    sky += uSunColor * 0.5 * glint(n, upRay, 14.0) * (1.0 - 0.85 * uCloud * uCloud);
    color = mix(uDeep * 0.95 + uMid * 0.3, sky, window);
    // Foam overhead is a lamp: daylight scattered down through a ceiling of bubbles.
    float lamp = smoothstep(0.12, 0.7, max(cover, 0.75 * wake) * (0.55 + 0.9 * churn));
    vec3 milk = (uGlow * uGlowPower * 0.75 + mix(uZenith, uHorizon, 0.5) * 0.5 + 0.1) * (0.5 + 0.7 * web * churn + 0.3 * fa.r);
    color = mix(color, milk, lamp * 0.9);
  }

  color = applyHaze(color, toPoint);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Offsets that are uniform across the wave face, then grow gently out to the horizon (no banding). */
function rowOffsets(count: number): number[] {
  const near = Math.round(count * 0.54);
  const lo = -16;
  const hi = 50;
  const step = (hi - lo) / near;
  const out: number[] = [];
  for (let i = 0; i <= near; i += 1) out.push(lo + step * i);
  const tail = (cells: number, reach: number): number[] => {
    // Solve step * (r^n - 1) / (r - 1) = reach for the growth ratio.
    let a = 1.0001;
    let b = 3;
    for (let i = 0; i < 60; i += 1) {
      const r = (a + b) / 2;
      if ((step * (r ** cells - 1)) / (r - 1) < reach) a = r;
      else b = r;
    }
    const sums: number[] = [];
    let offset = 0;
    let cell = step;
    for (let i = 0; i < cells; i += 1) {
      offset += cell;
      cell *= a;
      sums.push(offset);
    }
    return sums;
  };
  const rest = count - near;
  const sea = Math.round(rest * 0.52);
  const seaSide = tail(sea, 3200).map((o) => lo - o);
  const shoreSide = tail(rest - sea, 1500).map((o) => hi + o);
  return [...seaSide.reverse(), ...out, ...shoreSide];
}

function columnOffsets(count: number): number[] {
  const out: number[] = [];
  const bend = 6.2;
  for (let i = 0; i <= count; i += 1) {
    out.push((Math.sinh(bend * ((i / count) * 2 - 1)) / Math.sinh(bend)) * 3200);
  }
  return out;
}

function oceanGeometry(segments: number): THREE.BufferGeometry {
  const xs = columnOffsets(segments);
  const zs = rowOffsets(segments);
  const positions = new Float32Array(xs.length * zs.length * 3);
  let k = 0;
  for (const z of zs) {
    for (const x of xs) {
      positions[k] = x;
      positions[k + 2] = z;
      k += 3;
    }
  }
  const index: number[] = [];
  const stride = xs.length;
  for (let row = 0; row < zs.length - 1; row += 1) {
    for (let col = 0; col < stride - 1; col += 1) {
      const a = row * stride + col;
      index.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

export const SHORE_Z = -560;

const WATER_TIER: Record<ResolvedQuality['tier'], number> = { low: 0, medium: 1, high: 2 };

/**
 * Texture reads per pixel of open water: 7 on low, 8 on medium, 12 on high. The finest chop, the second
 * thread sheet and the bubble grain are for desktops; only the low tier mirrors a sky without clouds.
 */
export function waterDefines(quality: ResolvedQuality): Record<string, number> {
  const defines: Record<string, number> = { WATER_TIER: WATER_TIER[quality.tier] };
  if (quality.tier !== 'low') defines.CLOUD_MIRROR = 1;
  return defines;
}

export class OceanMesh {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly center = new THREE.Vector2();
  private readonly rider = new THREE.Vector4();

  constructor(quality: ResolvedQuality, wave: WaveUniforms, env: EnvUniforms) {
    const material = new THREE.ShaderMaterial({
      vertexShader: OCEAN_VERTEX,
      fragmentShader: OCEAN_FRAGMENT,
      uniforms: {
        ...wave,
        ...env,
        uCenter: { value: this.center },
        uRider: { value: this.rider },
        uShoreZ: { value: SHORE_Z },
      },
      side: THREE.DoubleSide,
      defines: waterDefines(quality),
    });
    this.mesh = new THREE.Mesh(oceanGeometry(quality.oceanSegments), material);
    this.mesh.frustumCulled = false;
  }

  /** `grip` 0..1 fades the contact shadow out when nobody is standing on the water. */
  follow(x: number, rider: THREE.Vector3, grip: number): void {
    this.center.set(x, 0);
    this.rider.set(rider.x, rider.y, rider.z, grip);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
