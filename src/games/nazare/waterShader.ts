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

/** Colour of a body of Atlantic water, shared by the ocean sheet and the lip. */
export const WATER_LIGHT_GLSL = /* glsl */ `
vec3 foamLight(vec3 n, float grain) {
  float sun = clamp(dot(n, uSunDir) * 0.75 + 0.25, 0.0, 1.0);
  // Whitewater stays white: it only borrows half the warmth of a low sun.
  vec3 sunTint = mix(vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), uSunColor, 0.5);
  // From below it is lit by the bright sea it hangs over.
  vec3 ambient = mix(uZenith, uHorizon, clamp(0.5 + 0.22 * n.y, 0.4, 0.75)) * 0.46 + 0.22;
  vec3 hollow = uMid * 0.72 + uZenith * 0.17 + 0.075;
  return mix(hollow, ambient + sunTint * 0.27 * sun, smoothstep(0.12, 0.72, grain));
}

float glint(vec3 n, vec3 v, float sharp) {
  vec3 halfVec = v + uSunDir;
  float hLen = length(halfVec);
  vec3 h = hLen > 0.001 ? halfVec / hLen : vec3(0.0, 1.0, 0.0);
  return safePow(max(dot(n, h), 0.0), sharp);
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
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = max(length(toPoint), 0.001);
  vec3 v = -toPoint / dist;
  vec3 ng = safeUnit(vNormalW);

  // Coordinates that ride with the water, not with the wave.
  vec2 g = vec2(vWorld.x, vWorld.z - uFlow);
  // The same water at an odd angle: mixing both keeps the noise tile from showing across the bay.
  vec2 skew = mat2(0.82, 0.57, -0.57, 0.82) * g;
  float q = wavePocket(vWorld.x);
  float d = waveCrestZ(vWorld.x) - vWorld.z;
  float width = waveWidth(q);
  float u = d / width;
  float channel = waveChannel(vWorld.x);
  float size = waveSwellSize(q) * channel * (1.0 + 0.06 * waveBowl(vWorld.x));
  float hollow = waveHollow(vWorld.x);
  float h01 = clamp((vWorld.y + 0.04 * uAmp) / max(uAmp * 1.02, 0.001), 0.0, 1.0);
  float steep = clamp(1.0 - ng.y, 0.0, 1.0);
  float onFace = smoothstep(-0.05, 0.12, u) * (1.0 - smoothstep(0.8, 1.25, u));

  // ---- ripples: long chop, short chop, then capillaries that only resolve up close
  float fine = 1.0 / (1.0 + dist * 0.012);
  vec4 s1 = texture2D(uNoise, g * 0.0127 + vec2(0.006, 0.004) * uTime);
  vec4 s2 = texture2D(uNoise, g.yx * 0.047 - vec2(0.011, 0.007) * uTime);
  vec4 s3 = texture2D(uNoise, g * vec2(0.19, 0.13) + vec2(0.021, 0.013) * uTime);
  vec2 bump = (s1.gb - 0.5) * 0.5 + (s2.gb - 0.5) * 0.5 + (s3.gb - 0.5) * 0.55 * fine;
#ifdef RICH_WATER
  float close = 1.0 / (1.0 + dist * dist * 0.0011);
  vec4 s4 = texture2D(uNoise, g.yx * vec2(0.52, 0.43) - vec2(0.045, 0.03) * uTime);
  vec4 s5 = texture2D(uNoise, g * vec2(1.13, 0.94) + vec2(0.08, -0.06) * uTime + s3.rg * 0.05);
  // Capillaries: a crisp skin of tiny wind ripples, alive in gusts and slick in between.
  vec4 s6 = texture2D(uNoise, g.yx * vec2(2.9, 2.3) + vec2(0.16, 0.11) * uTime + s4.rg * 0.06);
  float gust = 0.35 + 1.1 * smoothstep(0.32, 0.68, s2.r);
  bump += ((s4.gb - 0.5) * 0.7 + (s5.gb - 0.5) * 0.62 * gust) * close;
  bump += (s6.gb - 0.5) * 0.42 * gust / (1.0 + dist * dist * 0.012);
#else
  vec4 s4 = s3;
#endif
  bump *= uRipple * mix(1.0, 0.62, onFace);
  // Gravity ribs: the wind sea wraps up the wall as long ridges lying along the wave.
  float ribAt = g.y * 1.05 + (s1.r - 0.5) * 16.0 + (s2.r - 0.5) * 5.0;
  float ribFade = onFace * smoothstep(0.08, 0.35, steep) * (1.0 - smoothstep(30.0, 230.0, dist)) * (0.35 + 0.65 * uRipple);
  bump.y += (cos(ribAt) * 0.6 + cos(ribAt * 2.3 + s1.r * 9.0) * 0.4) * 0.23 * ribFade * smoothstep(0.2, 0.75, s2.a + s1.r * 0.6);
  vec3 tz = safeUnit(vec3(0.0, -ng.z, ng.y));
  vec3 n = safeUnit(ng + vec3(1.0, 0.0, 0.0) * bump.x + tz * bump.y);
  // Never let a ripple face away from the eye: it would sparkle black.
  n = safeUnit(n + v * max(0.0, 0.06 - dot(n, v)));

  // ---- the body of water
  float facing = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = 0.02 + 0.98 * grazing(n, v, 5.0);
  // A wind-roughened sea never becomes a mirror, however low you look across it.
  fresnel = min(fresnel, 0.52) * mix(1.0, 0.58, onFace * smoothstep(0.1, 0.5, steep));
  vec3 r = reflect(-v, n);
  r.y = abs(r.y) + 0.15 + 0.08 * uRipple;
  vec3 sky = skyMirror(safeUnit(r)) * 0.9;
  // What a ruffled sea mirrors is mostly the high sky, not the glow on the horizon.
  sky = mix(sky, uZenith * 1.05, 0.42);
  // Light that has bounced off the sea comes back a little greener than the sky that sent it.
  sky *= vec3(0.74, 0.94, 0.98);
  // Under the lip there is no sky, only light that has already come through the water overhead.
  float hit = lipThrow(vWorld.x);
  float ceiling = lipLanding() * hit;
  float roofed = smoothstep(0.3, 0.85, hit) * smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(ceiling - 0.14, ceiling + 0.03, u)) * smoothstep(-16.0, -4.0, q);
  float deepIn = 1.0 - smoothstep(-6.0, 0.75 * hollow, q);
  sky = mix(sky, (uGlow * uGlowPower * 0.5 + uMid * 0.7) * mix(1.0, 0.55, deepIn), roofed * 0.85);

  // Cobalt in the flats, indigo where the trough drops away over the canyon.
  float front = smoothstep(-7.0, 3.0, d);
  float trough = smoothstep(0.5, 0.95, u) * (1.0 - smoothstep(1.5, 3.2, u)) * smoothstep(0.35, 0.8, size);
  vec3 abyss = mix(uDeep * vec3(0.9, 0.95, 1.22), uDeep * vec3(0.72, 0.5, 1.02), trough);
  vec3 body = mix(abyss, uMid, smoothstep(0.02, 0.62, h01) * mix(0.42, 0.88, front) + 0.16 * s1.r);
  // Water drawn up the face: long vertical filaments of light and shade.
  float streak = texture2D(uNoise, vec2(g.x * 0.055, g.y * 0.0085)).r * 0.6 + texture2D(uNoise, vec2(g.x * 0.17 + 0.3, g.y * 0.021)).r * 0.4;
  body *= mix(1.0, 0.62 + 0.8 * streak, onFace);

  // Sun coming through the thin upper wall.
  float fvLen = length(v.xz);
  vec2 flatView = fvLen > 0.001 ? -v.xz / fvLen : vec2(0.0, 1.0);
  float through = max(dot(flatView, safeUnit(uSunDir.xz)), 0.0);
  float thin = smoothstep(0.36, 1.0, h01);
  float lens = thin * smoothstep(0.08, 0.42, steep) * step(-2.0, d) * smoothstep(0.35, 0.8, size);
  // Each ripple is a little lens: the light in the wall is broken up, never a smooth gradient.
  float ripple = clamp(0.5 + 0.9 * bump.y + 0.7 * bump.x, 0.0, 1.0);
  float scatter = lens * (0.36 + 0.85 * through * through) * (0.2 + 0.95 * streak + 0.35 * s4.r) * (0.45 + 1.1 * ripple);
  vec3 glow = uGlow * uGlowPower * scatter;
  // The last metre under the crest goes warm, almost yellow-green.
  glow += (uGlow * 0.5 + uSunColor * vec3(0.05, 0.075, 0.02)) * smoothstep(0.84, 1.0, h01) * lens * through;
  glow += uGlow * 0.1 * onFace * h01 * (0.4 + facing);

  vec3 color = body * (0.55 + 0.5 * max(dot(n, uSunDir), 0.0) * (1.0 - 0.8 * roofed)) + glow * (1.0 - 0.6 * fresnel) * mix(1.0, 0.8, roofed);
  color = mix(color, sky, fresnel);

  float open = 1.0 - 0.85 * uCloud * uCloud;
  float sparkle = glint(n, v, 420.0) * 2.6 + glint(n, v, 60.0) * 0.16;
  // Glitter: stray facets of the chop catch the sun for an instant.
  float facet = texture2D(uNoise, skew * 0.71 + vec2(0.05, -0.04) * uTime).r * (0.3 + 0.7 * s3.r) * (0.45 + 1.1 * texture2D(uNoise, skew * 0.021).r);
  sparkle += smoothstep(0.36, 0.6, facet) * glint(n, v, 26.0) * 0.8 / (1.0 + dist * dist * 0.0012);
  color += uSunColor * sparkle * open * (1.0 - 0.85 * roofed);

  // ---- foam
  float cover = waveFoam(vWorld.x, vWorld.z);
  float churn = clamp(0.5 + 0.8 * (texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime).r - 0.5) + 0.75 * (texture2D(uNoise, skew * 0.0091).r - 0.5), 0.0, 1.0);
  float lace = texture2D(uNoise, g * 0.052 + bump * 0.02).a;
  float laceFine = texture2D(uNoise, skew * 0.165 - bump * 0.02).a;
  float web = lace * 0.55 + laceFine * 0.45;
#ifdef RICH_WATER
  // Bubbles inside the lace, so foam still has a grain a metre from the lens.
  float froth = texture2D(uNoise, g * 0.61 + bump * 0.03).a;
  web = mix(web, web * (0.6 + 0.75 * froth), close);
#endif

  // Everything the breaker has already run over stays marbled behind it.
  float wake = smoothstep(-6.0, 30.0, -q - max(-d, 0.0) * 0.8) * (1.0 - smoothstep(-20.0, 8.0, d)) * exp(min(d, 0.0) / 150.0) * smoothstep(0.3, 0.6, channel);
  // Old foam sucked up the wall, combed into streaks.
  float combed = texture2D(uNoise, vec2(g.x * 0.078 + 0.21, g.y * 0.0065)).r * 0.65 + 0.35 * texture2D(uNoise, vec2(g.x * 0.26, g.y * 0.034)).r;
  float dregs = onFace * (0.26 + 0.4 * exp(-max(q, 0.0) / 45.0)) * smoothstep(0.3, 0.7, size);
  // The feathering edge about to throw.
  float feather = smoothstep(-7.0, -1.0, d) * (1.0 - smoothstep(0.02, 0.16, u)) * (1.0 - smoothstep(15.0, 110.0, q)) * smoothstep(0.55, 0.8, size);
  float caps = uWhitecaps * smoothstep(0.66, 0.82, s1.r) * (1.0 - onFace) * 0.75;
  float surf = (1.0 - smoothstep(uShoreZ + 20.0, uShoreZ + 150.0, vWorld.z)) * smoothstep(0.35, 0.8, sin(vWorld.z * 0.13 + uTime * 0.5 + s1.r * 5.0));

  float solid = smoothstep(1.02 - cover * 1.22, 1.3 - cover * 1.1, 0.62 * churn + 0.5 * web + cover * 0.22);
  solid *= smoothstep(0.03, 0.2, cover);
  solid = max(solid, smoothstep(0.82, 1.0, cover) * 0.96);
  float thinFoam = max(wake * 0.62, max(feather * 0.85, max(caps, surf)));
  float marbled = smoothstep(0.92 - thinFoam * 0.62, 1.12 - thinFoam * 0.42, web + 0.18 * churn);
  // Veins: threads of foam that break off the crest and stream down the steep wall.
  vec2 stream = vec2(g.x * 0.085 + (s1.r - 0.5) * 0.22, g.y * 0.0085 + s2.r * 0.02);
  float vein = texture2D(uNoise, stream).a * 0.6 + texture2D(uNoise, stream * vec2(2.7, 1.9) + 0.37).a * 0.4;
  float veins = smoothstep(0.55, 0.95, vein + 0.3 * (streak - 0.5)) * onFace * smoothstep(0.12, 0.45, steep) * smoothstep(0.35, 0.75, size)
    * (0.12 + 0.5 * exp(-max(q, 0.0) / 38.0)) * (0.4 + 0.6 * h01);
  // Where the lip comes down the trough is beaten white and stays aerated all round it.
  float landing = bell((d - lipOut(vWorld.x, 1.0)) / (0.2 * width)) * smoothstep(0.72, 1.0, hit) * (1.0 - smoothstep(0.1 * hollow, 0.6 * hollow, q));
  solid = max(solid, smoothstep(0.75 - 0.72 * landing, 1.1 - 0.6 * landing, web * 0.7 + churn * 0.5) * smoothstep(0.02, 0.3, landing));
  float combing = smoothstep(0.52, 0.78, combed) * dregs * (0.35 + 0.65 * smoothstep(0.3, 0.75, web));
  float foam = clamp(max(solid, max(marbled * min(thinFoam * 1.5, 1.0), max(combing, veins))), 0.0, 1.0);

  if (foam > 0.003) {
    vec2 rough = (texture2D(uNoise, g * 0.09).gb - 0.5) * 1.5 + (s3.gb - 0.5) * 1.1 * fine;
    vec3 fn = safeUnit(ng + vec3(rough.x, 0.0, 0.0) + tz * rough.y);
    vec2 toLight = safeUnit(uSunDir.xz) * 0.013;
    float relief = (texture2D(uNoise, g * 0.052).a - texture2D(uNoise, g * 0.052 + toLight).a) * 0.55 + (texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime).r - texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime + toLight).r) * 1.3;
    vec3 white = foamLight(fn, 0.42 + 0.3 * web + 0.25 * churn + relief);
    // Thin foam still lets the green through.
    white = mix(white * 0.82 + uGlow * 0.08, white, solid);
    white = mix(white, white * vec3(0.5, 0.74, 0.7) + uGlow * 0.06, roofed * mix(0.6, 1.0, deepIn));
    color = mix(color, white, foam);
  }

  // ---- contact shadow under the board
  vec2 toRider = vWorld.xz - uRider.xz;
  color *= 1.0 - uRider.w * 0.55 * exp(-dot(toRider, toRider) * 0.55);

  color = applyHaze(color, toPoint);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Offsets that are uniform across the wave face, then grow out to the horizon. */
function rowOffsets(count: number): number[] {
  const near = Math.round(count * 0.58);
  const lo = -13;
  const hi = 46;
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

/** Close-up water detail costs four more texture reads per pixel: weak GPUs go without. */
export function waterDefines(quality: ResolvedQuality): Record<string, number> {
  return quality.tier === 'low' ? {} : { RICH_WATER: 1 };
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
