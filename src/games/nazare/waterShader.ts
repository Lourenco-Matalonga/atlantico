/** The Atlantic: the displaced ocean sheet, and the lip that throws over the surfer. */
import * as THREE from 'three';
import { ENV_GLSL, type EnvUniforms } from './atmosphere';
import type { WaveParams } from './types';
import { WAVE_GLSL, WAVE_UNIFORM_GLSL } from './waveGlsl';

export interface WaveUniforms {
  uAmp: THREE.IUniform<number>;
  uWidth: THREE.IUniform<number>;
  uPower: THREE.IUniform<number>;
  uBreakX: THREE.IUniform<number>;
  uPeakX: THREE.IUniform<number>;
  uHollow: THREE.IUniform<number>;
  uChannelX: THREE.IUniform<number>;
  uFlow: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
}

export function createWaveUniforms(): WaveUniforms {
  const zero = (): THREE.IUniform<number> => ({ value: 0 });
  return {
    uAmp: zero(),
    uWidth: { value: 30 },
    uPower: { value: 2 },
    uBreakX: zero(),
    uPeakX: zero(),
    uHollow: { value: 24 },
    uChannelX: { value: 600 },
    uFlow: zero(),
    uTime: zero(),
  };
}

/** Hand the exact numbers used by the physics to the GPU. */
export function applyWaveParams(uniforms: WaveUniforms, p: WaveParams): void {
  uniforms.uAmp.value = p.amp;
  uniforms.uWidth.value = p.width;
  uniforms.uPower.value = p.power;
  uniforms.uBreakX.value = p.breakX;
  uniforms.uPeakX.value = p.peakX;
  uniforms.uHollow.value = p.hollow;
  uniforms.uChannelX.value = p.channelX;
  uniforms.uFlow.value = p.flow;
  uniforms.uTime.value = p.time;
}

/** Colour of a body of Atlantic water, shared by the ocean sheet and the lip. */
const WATER_LIGHT_GLSL = /* glsl */ `
vec3 foamLight(vec3 n, float grain) {
  float sun = clamp(dot(n, uSunDir) * 0.75 + 0.25, 0.0, 1.0);
  vec3 ambient = mix(uZenith, uHorizon, 0.3 + 0.3 * n.y) * 0.5 + 0.2;
  vec3 hollow = uMid * 0.75 + uZenith * 0.24 + 0.05;
  return mix(hollow, ambient + uSunColor * 0.27 * sun, smoothstep(0.12, 0.72, grain));
}

float glint(vec3 n, vec3 v, float sharp) {
  vec3 halfVec = v + uSunDir;
  float hLen = length(halfVec);
  vec3 h = hLen > 0.001 ? halfVec / hLen : vec3(0.0, 1.0, 0.0);
  return pow(max(dot(n, h), 0.0), sharp);
}
`;

const OCEAN_VERTEX = /* glsl */ `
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
  vNormalW = normalize(vec3(-hx, e, -hz));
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
  float dist = length(toPoint);
  vec3 v = -toPoint / dist;
  vec3 ng = normalize(vNormalW);

  // Coordinates that ride with the water, not with the wave.
  vec2 g = vec2(vWorld.x, vWorld.z - uFlow);
  float q = vWorld.x - uBreakX;
  float d = waveCrestZ(vWorld.x) - vWorld.z;
  float width = waveWidth(q);
  float u = d / width;
  float channel = waveChannel(vWorld.x);
  float size = waveSwellSize(q) * channel;
  float h01 = clamp((vWorld.y + 0.04 * uAmp) / (uAmp * 1.02), 0.0, 1.0);
  float steep = clamp(1.0 - ng.y, 0.0, 1.0);
  float onFace = smoothstep(-0.05, 0.12, u) * (1.0 - smoothstep(0.8, 1.25, u));

  // ---- ripples
  float fine = 1.0 / (1.0 + dist * 0.012);
  vec4 s1 = texture2D(uNoise, g * 0.0127 + vec2(0.006, 0.004) * uTime);
  vec4 s2 = texture2D(uNoise, g.yx * 0.047 - vec2(0.011, 0.007) * uTime);
  vec4 s3 = texture2D(uNoise, g * vec2(0.19, 0.13) + vec2(0.021, 0.013) * uTime);
  vec2 bump = (s1.gb - 0.5) * 0.55 + (s2.gb - 0.5) * 0.6 + (s3.gb - 0.5) * 0.5 * fine;
  bump *= uRipple * mix(1.0, 0.55, onFace);
  vec3 tz = normalize(vec3(0.0, -ng.z, ng.y));
  vec3 n = normalize(ng + vec3(1.0, 0.0, 0.0) * bump.x + tz * bump.y);
  // Never let a ripple face away from the eye: it would sparkle black.
  n = normalize(n + v * max(0.0, 0.06 - dot(n, v)));

  // ---- the body of water
  float facing = max(dot(n, v), 0.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
  // A wind-roughened sea never becomes a mirror, however low you look across it.
  fresnel = min(fresnel, 0.5) * mix(1.0, 0.55, onFace * smoothstep(0.1, 0.5, steep));
  vec3 r = reflect(-v, n);
  r.y = abs(r.y) + 0.24 + 0.1 * uRipple;
  vec3 sky = skyGradient(normalize(r)) * 0.86;
  // What a ruffled sea mirrors is mostly the high sky, not the glow on the horizon.
  sky = mix(sky, uZenith * 1.15, 0.42);
  sky = mix(sky, mix(uCloudDark, uCloudLight, 0.45), 0.6 * uCloud * uCloud * smoothstep(0.05, 0.4, r.y));

  vec3 body = mix(uDeep, uMid, smoothstep(0.02, 0.62, h01) * 0.85 + 0.18 * s1.r);
  // Water drawn up the face: long vertical filaments of light and shade.
  float streak = texture2D(uNoise, vec2(g.x * 0.055, g.y * 0.0085)).r * 0.6 + texture2D(uNoise, vec2(g.x * 0.17 + 0.3, g.y * 0.021)).r * 0.4;
  body *= mix(1.0, 0.62 + 0.8 * streak, onFace);

  // Sun coming through the thin upper wall.
  vec2 flatView = normalize(-v.xz + 0.0001);
  float through = max(dot(flatView, normalize(uSunDir.xz)), 0.0);
  float thin = smoothstep(0.36, 1.0, h01);
  float lens = thin * smoothstep(0.08, 0.42, steep) * step(-2.0, d) * smoothstep(0.35, 0.8, size);
  float scatter = lens * (0.3 + 0.75 * through * through) * (0.25 + 1.25 * streak);
  vec3 glow = uGlow * uGlowPower * scatter;
  // The last metre under the crest goes warm, almost yellow-green.
  glow += (uGlow * 0.5 + uSunColor * vec3(0.05, 0.075, 0.02)) * smoothstep(0.84, 1.0, h01) * lens * through;
  glow += uGlow * 0.1 * onFace * h01 * (0.4 + facing);

  vec3 color = body * (0.55 + 0.5 * max(dot(n, uSunDir), 0.0)) + glow * (1.0 - 0.6 * fresnel);
  color = mix(color, sky, fresnel);

  float open = 1.0 - 0.85 * uCloud * uCloud;
  float sparkle = glint(n, v, 420.0) * 2.6 + glint(n, v, 60.0) * 0.16;
  color += uSunColor * sparkle * open;

  // ---- foam
  float cover = waveFoam(vWorld.x, vWorld.z);
  float churn = texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime).r;
  float lace = texture2D(uNoise, g * 0.052 + bump * 0.02).a;
  float laceFine = texture2D(uNoise, g * 0.165 - bump * 0.02).a;
  float web = lace * 0.55 + laceFine * 0.45;

  // Everything the breaker has already run over stays marbled behind it.
  float wake = smoothstep(-6.0, 30.0, -q - max(-d, 0.0) * 1.1) * smoothstep(8.0, -20.0, d) * exp(min(d, 0.0) / 150.0) * smoothstep(0.3, 0.6, channel);
  // Old foam sucked up the wall, combed into streaks.
  float combed = texture2D(uNoise, vec2(g.x * 0.078 + 0.21, g.y * 0.0065)).r * 0.65 + 0.35 * texture2D(uNoise, vec2(g.x * 0.26, g.y * 0.034)).r;
  float dregs = onFace * (0.3 + 0.35 * exp(-max(q, 0.0) / 45.0)) * smoothstep(0.3, 0.7, size);
  // The feathering edge about to throw.
  float feather = smoothstep(-6.0, -1.0, d) * (1.0 - smoothstep(0.02, 0.13, u)) * (1.0 - smoothstep(20.0, 120.0, q)) * smoothstep(0.55, 0.8, size);
  float caps = uWhitecaps * smoothstep(0.66, 0.82, s1.r) * (1.0 - onFace) * 0.75;
  float surf = smoothstep(uShoreZ + 150.0, uShoreZ + 20.0, vWorld.z) * smoothstep(0.35, 0.8, sin(vWorld.z * 0.13 + uTime * 0.5 + s1.r * 5.0));

  float solid = smoothstep(1.02 - cover * 1.22, 1.3 - cover * 1.1, 0.62 * churn + 0.5 * web + cover * 0.22);
  solid = max(solid, smoothstep(0.82, 1.0, cover) * 0.96);
  float thinFoam = max(wake * 0.62, max(feather * 0.85, max(caps, surf)));
  float marbled = smoothstep(0.92 - thinFoam * 0.62, 1.12 - thinFoam * 0.42, web + 0.18 * churn);
  float combing = smoothstep(0.52, 0.78, combed) * dregs * (0.35 + 0.65 * smoothstep(0.3, 0.75, web));
  float foam = clamp(max(solid, max(marbled * min(thinFoam * 1.5, 1.0), combing)), 0.0, 1.0);

  if (foam > 0.003) {
    vec2 rough = (texture2D(uNoise, g * 0.09).gb - 0.5) * 1.5 + (s3.gb - 0.5) * 1.1 * fine;
    vec3 fn = normalize(ng + vec3(rough.x, 0.0, 0.0) + tz * rough.y);
    vec2 toLight = normalize(uSunDir.xz) * 0.013;
    float relief = (texture2D(uNoise, g * 0.052).a - texture2D(uNoise, g * 0.052 + toLight).a) * 0.55 + (churn - texture2D(uNoise, g * 0.041 + vec2(0.05, 0.03) * uTime + toLight).r) * 1.3;
    vec3 white = foamLight(fn, 0.42 + 0.3 * web + 0.25 * churn + relief);
    // Thin foam still lets the green through.
    white = mix(white * 0.82 + uGlow * 0.08, white, solid);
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

export class OceanMesh {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly center = new THREE.Vector2();
  private readonly rider = new THREE.Vector4();

  constructor(segments: number, wave: WaveUniforms, env: EnvUniforms) {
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
    });
    this.mesh = new THREE.Mesh(oceanGeometry(segments), material);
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

// ------------------------------------------------------------------- the lip

const LIP_VERTEX = /* glsl */ `
${WAVE_UNIFORM_GLSL}
uniform sampler2D uNoise;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vLip;
${WAVE_GLSL}
vec3 lipPoint(float x, float s) {
  return vec3(x, lipHeightAt(x, s), waveCrestZ(x) - lipOut(x, s));
}
void main() {
  float q = mix(-30.0, 1.2 * uHollow, position.x);
  float x = uBreakX + q;
  // Ragged leading edge: fingers of water reach further than the rest.
  float ragged = texture2D(uNoise, vec2(x * 0.021, uTime * 0.02)).r;
  float s = position.y * mix(0.84, 1.06, ragged);
  vec3 p = lipPoint(x, s);
  float e = 0.04;
  vec3 along = lipPoint(x + 0.5, s) - lipPoint(x - 0.5, s);
  vec3 across = lipPoint(x, s + e) - lipPoint(x, s - e);
  vNormalW = normalize(cross(along, across) + vec3(0.0, 0.0001, 0.0));
  // The sheet leaves the crest from inside the water, so there is never a seam.
  p.y -= 0.35 * (1.0 - smoothstep(0.0, 0.12, position.y));
  vWorld = p;
  vLip = vec3(q, position.y, lipThrow(x));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const LIP_FRAGMENT = /* glsl */ `
${WAVE_UNIFORM_GLSL}
${ENV_GLSL}
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vLip;
${WATER_LIGHT_GLSL}
void main() {
  vec3 toPoint = vWorld - cameraPosition;
  float dist = length(toPoint);
  vec3 v = -toPoint / dist;
  vec3 n = normalize(vNormalW);
  if (dot(n, v) < 0.0) n = -n;
  float q = vLip.x;
  float s = vLip.y;
  float thrown = vLip.z;

  // Filaments running from the crest to the tip.
  float slide = s * 0.55 - uTime * 0.55;
  vec4 wide = texture2D(uNoise, vec2(vWorld.x * 0.052, slide * 0.32));
  vec4 tight = texture2D(uNoise, vec2(vWorld.x * 0.19, slide * 0.7));
  float streak = 0.6 * wide.r + 0.4 * tight.r;
  vec2 bump = (wide.gb - 0.5) * 0.7 + (tight.gb - 0.5) * 0.6;
  n = normalize(n + vec3(bump.x, 0.0, bump.y) * 0.7);

  float facing = max(dot(n, v), 0.0);
  float fresnel = 0.03 + 0.8 * pow(1.0 - facing, 4.0);
  float through = pow(max(dot(-v, uSunDir) * 0.5 + 0.5, 0.0), 3.0);
  // Thick and dark where it leaves the crest, thinning to lit glass as it falls.
  float thin = smoothstep(0.05, 0.7, s) * (0.3 + 0.7 * through);
  vec3 color = mix(uDeep * 0.6 + uMid * 0.55, uGlow * uGlowPower * 0.95, clamp(thin * (0.15 + 1.25 * streak), 0.0, 1.0));
  color *= 0.55 + 0.75 * tight.r;
  color += uSunColor * uGlow * 0.16 * through * thin;
  color = mix(color, skyGradient(normalize(reflect(-v, n) * vec3(1.0, sign(reflect(-v, n).y), 1.0))), fresnel * 0.55);
  color += uSunColor * glint(n, v, 160.0) * 0.8 * (1.0 - 0.85 * uCloud * uCloud);

  // White where it tears apart: the tip, the trailing whitewater, and flecks between.
  float tip = smoothstep(0.55, 1.0, s + 0.45 * (streak - 0.5));
  float broken = 1.0 - smoothstep(-9.0, 3.0, q + 6.0 * (wide.r - 0.5));
  float flecks = smoothstep(0.56, 0.86, streak + 0.12 * s) * (0.15 + 0.65 * s);
  float crest = 1.0 - smoothstep(0.02, 0.16, s);
  float foam = clamp(max(max(tip * 0.92, broken), max(flecks, crest * 0.7 * smoothstep(0.35, 0.65, wide.r))), 0.0, 1.0);
  color = mix(color, foamLight(n, 0.4 + 0.6 * tight.r), foam);

  // The fringe dissolves into drops instead of ending on a polygon.
  float alpha = mix(0.955, 1.0, foam);
  alpha *= 1.0 - smoothstep(0.88, 1.02, s + 0.24 * (tight.r - 0.42));
  alpha *= smoothstep(0.1, 0.5, thrown) * smoothstep(-30.0, -14.0, q);
  alpha *= smoothstep(0.7, 2.6, dist);
  if (alpha < 0.02) discard;

  gl_FragColor = vec4(applyHaze(color, toPoint), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** The curling roof of the barrel: throws from the crest and lands on the lower face. */
export function createBarrelLipMesh(
  segments: number,
  wave: WaveUniforms,
  env: EnvUniforms,
): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const geometry = new THREE.PlaneGeometry(1, 1, segments, Math.round(segments * 0.4));
  geometry.translate(0.5, 0.5, 0);
  const material = new THREE.ShaderMaterial({
    vertexShader: LIP_VERTEX,
    fragmentShader: LIP_FRAGMENT,
    uniforms: { ...wave, ...env },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}
