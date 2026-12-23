/** Light, haze and sky for the three moods. Every shader shares these uniforms by reference. */
import * as THREE from 'three';
import { createSkyPanorama } from './gear';
import { SAFE_GLSL } from './safeGlsl';
import type { WeatherMood } from './types';

interface MoodLook {
  sun: readonly [number, number, number];
  sunColor: string;
  sunPower: number;
  zenith: string;
  horizon: string;
  haze: string;
  hazeDensity: number;
  cloud: number;
  cloudLight: string;
  cloudDark: string;
  deep: string;
  mid: string;
  glow: string;
  glowPower: number;
  /** Strength of the wind ripple on the water. */
  ripple: number;
  whitecaps: number;
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  exposure: number;
}

const LOOKS: Record<WeatherMood, MoodLook> = {
  golden: {
    sun: [0.36, 0.27, 0.86],
    sunColor: '#ffc27a',
    sunPower: 3.1,
    zenith: '#1d64a6',
    horizon: '#ffc987',
    haze: '#e8b48a',
    hazeDensity: 0.00062,
    cloud: 0.33,
    cloudLight: '#ffe2b8',
    cloudDark: '#8d97a8',
    deep: '#04152f',
    mid: '#084a60',
    glow: '#1fbd8c',
    glowPower: 1.02,
    ripple: 0.85,
    whitecaps: 0.25,
    hemiSky: '#ffdcb0',
    hemiGround: '#1c4a5c',
    hemi: 1.25,
    exposure: 1.02,
  },
  storm: {
    sun: [0.3, 0.42, 0.85],
    sunColor: '#c9d6dc',
    sunPower: 1.1,
    zenith: '#3b4a58',
    horizon: '#a3b2b8',
    haze: '#8c9ca4',
    hazeDensity: 0.00115,
    cloud: 0.98,
    cloudLight: '#b4c0c6',
    cloudDark: '#36424e',
    deep: '#06172a',
    mid: '#173f4e',
    glow: '#2f9c84',
    glowPower: 0.8,
    ripple: 1.35,
    whitecaps: 1,
    hemiSky: '#c3d0d8',
    hemiGround: '#2b3f48',
    hemi: 1.7,
    exposure: 1.05,
  },
  glassy: {
    sun: [0.24, 0.62, 0.7],
    sunColor: '#fff3dc',
    sunPower: 3.2,
    zenith: '#1a62bb',
    horizon: '#a3d4ef',
    haze: '#9ccae4',
    hazeDensity: 0.0004,
    cloud: 0.24,
    cloudLight: '#ffffff',
    cloudDark: '#9fb8cc',
    deep: '#032050',
    mid: '#066387',
    glow: '#12c9b0',
    glowPower: 0.9,
    ripple: 0.5,
    whitecaps: 0.05,
    hemiSky: '#d8efff',
    hemiGround: '#1f5d74',
    hemi: 1.5,
    exposure: 0.98,
  },
};

export interface EnvUniforms {
  uNoise: THREE.IUniform<THREE.Texture>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uZenith: THREE.IUniform<THREE.Color>;
  uHorizon: THREE.IUniform<THREE.Color>;
  uHaze: THREE.IUniform<THREE.Color>;
  uHazeDensity: THREE.IUniform<number>;
  uCloud: THREE.IUniform<number>;
  uCloudLight: THREE.IUniform<THREE.Color>;
  uCloudDark: THREE.IUniform<THREE.Color>;
  uDeep: THREE.IUniform<THREE.Color>;
  uMid: THREE.IUniform<THREE.Color>;
  uGlow: THREE.IUniform<THREE.Color>;
  uGlowPower: THREE.IUniform<number>;
  uRipple: THREE.IUniform<number>;
  uWhitecaps: THREE.IUniform<number>;
  uClock: THREE.IUniform<number>;
  uUnder: THREE.IUniform<number>;
}

/** Sky gradient, haze and underwater murk, shared by water, lip, spray and dome. */
export const ENV_GLSL = /* glsl */ `
${SAFE_GLSL}
uniform sampler2D uNoise;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uHaze;
uniform float uHazeDensity;
uniform float uCloud;
uniform vec3 uCloudLight;
uniform vec3 uCloudDark;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uGlow;
uniform float uGlowPower;
uniform float uRipple;
uniform float uWhitecaps;
uniform float uClock;
uniform float uUnder;

vec3 skyGradient(vec3 dir) {
  float up = max(dir.y, 0.0);
  float sun = max(dot(dir, uSunDir), 0.0);
  float rise = safePow(up, 0.52);
  vec3 c = mix(uHorizon, uZenith, rise);
  // Between a warm horizon and a blue zenith a clear sky passes through pale green, not mauve.
  c += vec3(-0.1, 0.15, 0.02) * rise * (1.0 - rise) * (1.0 - uCloud * uCloud);
  c = mix(uHaze, c, smoothstep(0.0, 0.16, up));
  float clear = 1.0 - 0.75 * uCloud * uCloud;
  c += uSunColor * (0.16 * safePow(sun, 5.0) + 0.3 * safePow(sun, 40.0)) * clear;
  return c;
}

/** What the sea sees overhead: the same gradient with the bigger clouds in it. */
vec3 skyMirror(vec3 dir) {
  vec3 c = skyGradient(dir);
  float up = max(dir.y, 0.0);
  vec2 uv = dir.xz / (up + 0.2);
  float a = texture2D(uNoise, uv * 0.085 + vec2(0.004, 0.0016) * uClock).r;
  float edge = mix(0.68, 0.2, uCloud);
  float cover = smoothstep(edge, edge + 0.24, a) * smoothstep(0.03, 0.22, up);
  vec3 cloud = mix(uCloudDark, uCloudLight, clamp(0.85 - 1.6 * (a - edge), 0.15, 0.9));
  return mix(c, cloud, cover * 0.85);
}

vec3 applyHaze(vec3 color, vec3 toPoint) {
  float dist = length(toPoint);
  vec3 dir = toPoint / max(dist, 0.001);
  float k = dist * uHazeDensity;
  vec3 flatDir = vec3(dir.x, 0.0, dir.z);
  float flatLen = length(flatDir);
  vec3 horiz = flatLen > 0.001 ? flatDir / flatLen : vec3(0.0, 0.0, 1.0);
  vec3 hazeColor = skyGradient(horiz);
  color = mix(color, hazeColor, 1.0 - exp(-k * k * 1.6 - k * 0.12));
  if (uUnder < 0.001) return color;
  // Below the surface: bottle green overhead, falling away to the dark of the canyon.
  vec3 murk = mix(vec3(0.0, 0.075, 0.115), uGlow * 0.6, smoothstep(-0.75, 0.75, dir.y));
  // Daylight finds its way down through broken water in slow shafts, all leaning out from overhead.
  float turn = (abs(dir.x) + abs(dir.z) > 0.0001 ? atan(dir.z, dir.x) : 0.0) * 0.31831;
  float shaft = textureLod(uNoise, vec2(turn, 0.1 * dir.y + 0.021 * uClock), 2.0).r * textureLod(uNoise, vec2(2.0 * turn + 0.4, 0.3 - 0.034 * uClock), 2.0).r;
  murk += uGlow * 0.4 * smoothstep(0.14, 0.46, shaft) * smoothstep(-0.5, 0.5, dir.y) * (1.0 - smoothstep(0.8, 1.0, abs(dir.y)));
  return mix(color, murk, uUnder * (1.0 - exp(-dist * 0.13)));
}
`;

const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;

const SKY_FRAGMENT = /* glsl */ `
${ENV_GLSL}
varying vec3 vDir;
void main() {
  vec3 dir = safeUnit(vDir);
  vec3 color = skyGradient(dir);
  float sun = max(dot(dir, uSunDir), 0.0);
  float up = max(dir.y, 0.0);

  // Two sheets of cloud on a flat ceiling, lit from the sun side.
  vec2 uv = dir.xz / (up + 0.13);
  vec2 drift = vec2(0.004, 0.0016) * uClock;
  // High cirrus first: combed ice, far above the weather.
  vec2 comb = vec2(uv.x * 0.052 + uv.y * 0.021, uv.y * 0.19) + drift * 0.6;
  float ice = texture2D(uNoise, comb + texture2D(uNoise, uv * 0.03).gb * 0.12).r;
  color = mix(color, uCloudLight, smoothstep(0.5, 0.86, ice) * 0.42 * smoothstep(0.05, 0.35, up) * (1.0 - uCloud * uCloud));
  // Cumulus: billows folded into billows, thin and torn at the rim.
  vec2 fold = (texture2D(uNoise, uv * 0.16 + drift).gb - 0.5) * 0.11;
  float a = texture2D(uNoise, uv * 0.085 + drift + fold * 0.35).r;
  float b = texture2D(uNoise, uv * 0.23 + drift * 1.7 + 0.37 + fold).r;
  float c = texture2D(uNoise, uv * 0.71 + drift * 2.6 + 0.11 + fold * 2.0).r;
  float body = a * 0.6 + b * 0.27 + c * 0.13;
  vec2 toSun = safeUnit(uSunDir.xz) * 0.03;
  float lit = texture2D(uNoise, uv * 0.085 + drift + toSun).r * 0.6 + texture2D(uNoise, uv * 0.23 + drift * 1.7 + 0.37 + fold + toSun * 1.6).r * 0.27 + c * 0.13;
  float edge = mix(0.68, 0.2, uCloud);
  float cover = smoothstep(edge, edge + mix(0.13, 0.26, uCloud), body) * smoothstep(0.012, 0.12, up);
  float thick = smoothstep(edge + 0.04, edge + 0.3, body);
  float shade = clamp((body - lit) * 4.2 + 0.72 - 0.5 * thick, 0.0, 1.0);
  vec3 cloud = mix(uCloudDark, uCloudLight, shade * mix(1.0, 0.72, uCloud * uCloud));
  // Silver lining where the sun shines through the torn rim.
  cloud += uSunColor * (0.42 * safePow(sun, 10.0) + 0.1 * safePow(sun, 2.0)) * (1.0 - thick * 0.85) * (1.0 - 0.8 * uCloud * uCloud);
  color = mix(color, cloud, cover * 0.94);

  float disc = smoothstep(0.9993, 0.99975, sun) * (1.0 - cover * 0.85) * (1.0 - 0.95 * smoothstep(0.7, 0.95, uCloud));
  color += uSunColor * disc * 7.0;
  if (uUnder > 0.001) color = applyHaze(color, dir * 40.0);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function blankUniforms(noise: THREE.Texture): EnvUniforms {
  const color = (): THREE.IUniform<THREE.Color> => ({ value: new THREE.Color() });
  return {
    uNoise: { value: noise },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: color(),
    uZenith: color(),
    uHorizon: color(),
    uHaze: color(),
    uHazeDensity: { value: 0 },
    uCloud: { value: 0 },
    uCloudLight: color(),
    uCloudDark: color(),
    uDeep: color(),
    uMid: color(),
    uGlow: color(),
    uGlowPower: { value: 1 },
    uRipple: { value: 1 },
    uWhitecaps: { value: 0 },
    uClock: { value: 0 },
    uUnder: { value: 0 },
  };
}

/** The sky of one mood as a panorama for glossy things to reflect. The caller disposes it. */
export function moodPanorama(mood: WeatherMood): THREE.DataTexture {
  const look = LOOKS[mood];
  return createSkyPanorama({
    sun: new THREE.Vector3(...look.sun).normalize(),
    sunColor: new THREE.Color(look.sunColor),
    zenith: new THREE.Color(look.zenith),
    horizon: new THREE.Color(look.horizon),
    sea: new THREE.Color(look.deep).lerp(new THREE.Color(look.mid), 0.5),
    cloud: look.cloud,
  });
}

const MURK = new THREE.Color('#0d6470');

export class Atmosphere {
  readonly uniforms: EnvUniforms;
  readonly fog = new THREE.FogExp2(0xffffff, 0.001);
  readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x224455, 1);
  exposure = 1;

  private readonly dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly scratch = new THREE.Color();
  private readonly sunTarget = new THREE.Vector3();
  private readonly hazeBase = new THREE.Color();

  constructor(
    private readonly scene: THREE.Scene,
    noise: THREE.Texture,
    mood: WeatherMood,
    shadowMapSize: number,
  ) {
    this.uniforms = blankUniforms(noise);
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(10, 32, 20),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: { ...this.uniforms },
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    if (shadowMapSize > 0) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      const lens = this.sun.shadow.camera;
      lens.left = -5;
      lens.right = 5;
      lens.top = 5;
      lens.bottom = -5;
      lens.near = 1;
      lens.far = 60;
      this.sun.shadow.bias = -0.002;
      this.sun.shadow.normalBias = 0.03;
    }
    scene.fog = this.fog;
    scene.add(this.dome, this.sun, this.sun.target, this.hemi);
    this.blend(mood, 1);
  }

  /** Ease toward a mood; `amount` 1 snaps. `under` is 0 in air, 1 below the surface. */
  update(mood: WeatherMood, focus: THREE.Vector3, under: number, clock: number, dt: number): void {
    this.blend(mood, 1 - Math.exp(-2.4 * dt));
    this.uniforms.uClock.value = clock;
    this.uniforms.uUnder.value = under;
    this.fog.color.copy(this.hazeBase).lerp(MURK, under);
    this.fog.density = THREE.MathUtils.lerp(this.uniforms.uHazeDensity.value * 1.25, 0.09, under * under);
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(this.uniforms.uSunDir.value, 30);
  }

  dispose(): void {
    this.scene.remove(this.dome, this.sun, this.sun.target, this.hemi);
    this.scene.fog = null;
    this.dome.geometry.dispose();
    this.dome.material.dispose();
    this.sun.dispose();
    this.hemi.dispose();
  }

  private blend(mood: WeatherMood, amount: number): void {
    const look = LOOKS[mood];
    const u = this.uniforms;
    const color = (target: THREE.Color, hex: string, scale = 1): void => {
      target.lerp(this.scratch.set(hex).multiplyScalar(scale), amount);
    };
    const number = (slot: THREE.IUniform<number>, value: number): void => {
      slot.value = THREE.MathUtils.lerp(slot.value, value, amount);
    };
    this.sunTarget.set(...look.sun).normalize();
    u.uSunDir.value.lerp(this.sunTarget, amount).normalize();
    color(u.uSunColor.value, look.sunColor, look.sunPower);
    color(u.uZenith.value, look.zenith);
    color(u.uHorizon.value, look.horizon);
    color(u.uHaze.value, look.haze);
    color(this.hazeBase, look.haze);
    color(u.uCloudLight.value, look.cloudLight);
    color(u.uCloudDark.value, look.cloudDark);
    color(u.uDeep.value, look.deep);
    color(u.uMid.value, look.mid);
    color(u.uGlow.value, look.glow);
    number(u.uGlowPower, look.glowPower);
    number(u.uHazeDensity, look.hazeDensity);
    number(u.uCloud, look.cloud);
    number(u.uRipple, look.ripple);
    number(u.uWhitecaps, look.whitecaps);
    color(this.sun.color, look.sunColor);
    color(this.hemi.color, look.hemiSky);
    color(this.hemi.groundColor, look.hemiGround);
    this.sun.intensity = THREE.MathUtils.lerp(this.sun.intensity, look.sunPower, amount);
    this.hemi.intensity = THREE.MathUtils.lerp(this.hemi.intensity, look.hemi, amount);
    this.exposure = THREE.MathUtils.lerp(this.exposure, look.exposure, amount);
  }
}
