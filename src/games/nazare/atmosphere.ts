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
  /** The horizon with the sun behind you: at dusk the warm band that stands over the land. */
  belt: string;
  haze: string;
  hazeDensity: number;
  cloud: number;
  cloudLight: string;
  cloudDark: string;
  /** 0..1: shafts of light fanning out from behind the clouds, and curtains of rain hanging under them. */
  rays: number;
  rain: number;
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
    sun: [0.36, 0.25, 0.87],
    sunColor: '#ffb866',
    sunPower: 3.1,
    zenith: '#0f4270',
    horizon: '#f2ab63',
    belt: '#dba283',
    haze: '#d9a67f',
    hazeDensity: 0.00046,
    cloud: 0.36,
    cloudLight: '#ffd3a0',
    cloudDark: '#546d88',
    rays: 1,
    rain: 0,
    deep: '#071c20',
    mid: '#174640',
    glow: '#4a9b76',
    glowPower: 0.95,
    ripple: 0.9,
    whitecaps: 0.3,
    hemiSky: '#f7cfa2',
    hemiGround: '#12333c',
    hemi: 1.2,
    exposure: 1.0,
  },
  storm: {
    sun: [0.3, 0.4, 0.86],
    sunColor: '#cfd8da',
    sunPower: 1.3,
    zenith: '#1f2a35',
    horizon: '#8f9ea4',
    belt: '#7b8c94',
    haze: '#76868d',
    hazeDensity: 0.0009,
    cloud: 0.98,
    cloudLight: '#a5b1b5',
    cloudDark: '#28323c',
    rays: 0.35,
    rain: 1,
    deep: '#0a171b',
    mid: '#20403f',
    glow: '#5f8f7e',
    glowPower: 0.66,
    ripple: 1.4,
    whitecaps: 1,
    hemiSky: '#aebcc3',
    hemiGround: '#1b2b32',
    hemi: 1.6,
    exposure: 1.02,
  },
  glassy: {
    sun: [0.24, 0.58, 0.74],
    sunColor: '#fff0d8',
    sunPower: 3.05,
    zenith: '#0d4a8c',
    horizon: '#a9cfe6',
    belt: '#c6d6de',
    haze: '#a4c4d6',
    hazeDensity: 0.00026,
    cloud: 0.22,
    cloudLight: '#fbfcfd',
    cloudDark: '#7f9ab4',
    rays: 0,
    rain: 0,
    deep: '#06202e',
    mid: '#175052',
    glow: '#4faa92',
    glowPower: 0.92,
    ripple: 0.52,
    whitecaps: 0.08,
    hemiSky: '#cce3f2',
    hemiGround: '#153b4a',
    hemi: 1.42,
    exposure: 0.98,
  },
};

export interface EnvUniforms {
  uNoise: THREE.IUniform<THREE.Texture>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uZenith: THREE.IUniform<THREE.Color>;
  uHorizon: THREE.IUniform<THREE.Color>;
  uBelt: THREE.IUniform<THREE.Color>;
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
uniform vec3 uBelt;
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
  float rise = safePow(up, 0.5);
  // The gold is on the sun's side. Behind you the same light comes back off the haze as a rose band over the land.
  vec2 flatDir = dir.xz / max(length(dir.xz), 0.001);
  float across = 0.5 - 0.5 * dot(flatDir, uSunDir.xz / max(length(uSunDir.xz), 0.001));
  float clear = 1.0 - uCloud * uCloud;
  vec3 horizon = mix(uHorizon, uBelt, across);
  vec3 c = mix(horizon, uZenith, rise);
  // Above the band it is already evening there, and a warm horizon turns to blue by way of pale green, not mauve.
  c = mix(c, uZenith * 1.5 + 0.05, 0.42 * across * smoothstep(0.08, 0.34, up) * (1.0 - smoothstep(0.4, 0.9, up)) * clear);
  c += vec3(-0.15, 0.13, 0.06) * rise * (1.0 - rise) * clear;
  c = mix(mix(uHaze, uBelt * 0.96, across), c, smoothstep(0.0, 0.12, up));
  c += uSunColor * (0.13 * safePow(sun, 4.0) + 0.3 * safePow(sun, 36.0)) * (1.0 - 0.75 * uCloud * uCloud);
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
  // Under a closed sky a far headland dissolves into the dark storm deck behind it, not into a paler band of its own.
  hazeColor = mix(hazeColor, mix(uCloudDark, uCloudLight, 0.24), uCloud * uCloud * exp(-0.1 / (max(dir.y, 0.0) + 0.012)));
  color = mix(color, hazeColor, 1.0 - exp(-k * k * 1.6 - k * 0.12));
  if (uUnder < 0.001) return color;
  // Below the surface: a dark green room that brightens toward the silver ceiling, with ~6 m of sight.
  vec3 abyss = uDeep * 0.55 + vec3(0.004, 0.012, 0.014);
  vec3 lit = uMid * 0.85 + uGlow * uGlowPower * 0.3;
  vec3 murk = mix(abyss, lit, smoothstep(-0.6, 0.85, dir.y));
  // Shafts of daylight wander down through the broken ceiling.
  vec2 skyProj = dir.xz / (max(dir.y, 0.0) + 0.34);
  float shaft = texture2D(uNoise, skyProj * 0.28 + vec2(0.08, -0.11) * uClock).r * texture2D(uNoise, skyProj * 0.62 - vec2(0.14, 0.09) * uClock).r;
  murk += uGlow * uGlowPower * 0.3 * smoothstep(0.16, 0.5, shaft) * smoothstep(0.0, 0.72, dir.y);
  return mix(color, murk, uUnder * (1.0 - exp(-dist * 0.17)));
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
uniform float uRays;
uniform float uRain;
varying vec3 vDir;

/** Compass bearing in quarter turns: 0 = the beach, +-1 = down the line, +-2 = out to sea. */
float bearing(vec2 f) {
  float p = f.x / (1.0 + abs(f.y));
  p *= 1.3476 - 0.3476 * abs(p);
  return f.y < 0.0 ? p : (f.x < 0.0 ? -2.0 : 2.0) - p;
}

// Everything on the compass repeats after four quarter turns, so whole numbers of tiles go round without a seam.
// The jump from +2 to -2 would pick the coarsest mip along one line of pixels: the level is given by hand.
vec4 round_(vec2 uv, float level) { return textureLod(uNoise, uv, level); }

float billow(float n) { return 1.0 - abs(2.0 * n - 1.0); }

/**
 * One bank of cumulus standing on the horizon: flat bases, heaped tops, taller where the column noise says so.
 * x = how much of it is in the way, y = 0 in its own shadow .. 1 where the light falls on it, z = how solid.
 */
vec3 bank(float a, float up, float tiles, float base, float tall, float want, float seed, vec2 light) {
  vec2 uv = vec2(0.25 * tiles * a, 0.24 * tiles * up) + vec2(seed, 1.7 * seed);
  float column = smoothstep(0.26, 0.74, 0.7 * round_(vec2(0.5 * a + seed * 2.3, seed), 2.0).r + 0.3 * round_(vec2(1.5 * a + seed, 0.4 + seed), 2.0).r);
  float big = round_(uv, 1.0).r;
  vec4 mid = round_(uv * 3.0 + 0.31, 1.0);
  float fine = round_(uv * 8.0 + 0.17 + (mid.gb - 0.5) * 0.05, 1.0).r;
  float h = (up - base) / tall;
  float grow = want + 0.42 * (0.5 - column);
  float body = 0.56 * big + 0.29 * billow(mid.r) + 0.15 * billow(fine);
  float edge = grow + 0.4 * h * abs(h);
  float cover = smoothstep(edge, edge + 0.075 + 0.05 * clamp(h, 0.0, 1.0), body) * smoothstep(-0.16, 0.05, h + 0.24 * (mid.r - 0.5));
  float toward = 0.56 * round_(uv + light * 0.021, 1.0).r + 0.29 * billow(round_((uv + light * 0.012) * 3.0 + 0.31, 1.0).r) + 0.15 * billow(fine);
  float lit = clamp(0.36 + 4.6 * (body - toward) + 0.34 * clamp(h, 0.0, 1.0), 0.0, 1.0);
  return vec3(cover, lit, smoothstep(edge + 0.03, edge + 0.24, body));
}

void main() {
  vec3 dir = safeUnit(vDir);
  vec3 color = skyGradient(dir);
  float sun = max(dot(dir, uSunDir), 0.0);
  float up = max(dir.y, 0.0);
  vec2 flatDir = safeUnit(dir.xz);
  vec2 sunward = safeUnit(uSunDir.xz);
  // 1 looking into the light, -1 with it behind you.
  float facing = dot(flatDir, sunward);
  float around = bearing(flatDir);
  float overcast = uCloud * uCloud;
  float grey = 1.0 - 0.8 * overcast;
  vec2 drift = vec2(0.004, 0.0016) * uClock;
  vec3 air = skyGradient(vec3(dir.x, 0.0, dir.z));
  float rim = 0.5 * safePow(sun, 9.0) + 0.13 * safePow(sun, 2.0);

  // ---- high cirrus: combed ice far above the weather, the first thing a low sun sets alight
  vec2 uv = dir.xz / (up + 0.09);
  vec2 comb = vec2(uv.x * 0.047 + uv.y * 0.034, uv.y * 0.2 - uv.x * 0.06) + drift * 0.5;
  vec4 wisp = texture2D(uNoise, uv * 0.036 + 0.21);
  float ice = 0.62 * texture2D(uNoise, comb + (wisp.gb - 0.5) * 0.1).r + 0.38 * texture2D(uNoise, comb * vec2(2.6, 4.2) + 0.4 + (wisp.gb - 0.5) * 0.2).r;
  float veil = smoothstep(0.44, 0.8, ice) * smoothstep(0.34, 0.66, wisp.r) * smoothstep(0.04, 0.22, up) * (1.0 - overcast);
  vec3 iceLight = mix(uCloudLight, uSunColor * 0.36, 0.4) * (0.9 + 0.5 * safePow(sun, 3.0));
  color = mix(color, iceLight, veil * 0.62);

  // ---- shafts of light between the clouds: out from the sun, and drawn together again over the land
  if (uRays > 0.01) {
    vec3 east = safeUnit(cross(uSunDir, vec3(0.0, 1.0, 0.0)));
    vec2 spoke = safeUnit(vec2(dot(dir, east), dot(dir, cross(east, uSunDir))));
    float shaft = round_(spoke * 0.23 + 0.5 + drift * 0.35, 1.0).r * 0.65 + round_(spoke * 0.71 + 0.2 - drift * 0.5, 1.0).r * 0.35;
    float reach = (1.0 - smoothstep(0.0, 0.6, up)) * (0.35 + 0.65 * smoothstep(0.1, 0.9, abs(facing)));
    color += mix(uBelt, uSunColor * 0.34, smoothstep(-0.2, 0.6, facing)) * uRays * reach * (smoothstep(0.47, 0.68, shaft) * 0.3 - 0.05);
  }

  // ---- the deck: cloud on a flat ceiling, relief-lit from the sun side
  uv = dir.xz / (up + 0.06);
  vec2 fold = (texture2D(uNoise, uv * 0.15 + drift).gb - 0.5) * mix(0.09, 0.018, overcast);
  float a = texture2D(uNoise, uv * 0.062 + drift + fold * 0.35).r;
  float b = texture2D(uNoise, uv * 0.19 + drift * 1.7 + 0.37 + fold).r;
  float c = texture2D(uNoise, uv * 0.56 + drift * 2.6 + 0.11 + fold * mix(2.0, 0.8, overcast)).r;
  float body = a * 0.6 + b * 0.28 + c * 0.12;
  float low = 1.0 - smoothstep(0.0, 0.3, up);
  vec2 lift = sunward * 0.026 * (1.0 - 0.7 * low) - uv * 0.0085 * low;
  float shadow = texture2D(uNoise, uv * 0.062 + drift + fold * 0.35 + lift).r * 0.6 + texture2D(uNoise, uv * 0.19 + drift * 1.7 + 0.37 + fold + lift * 2.4).r * 0.28 + c * 0.12;
  float edge = mix(0.7, 0.2, uCloud);
  float cover = smoothstep(edge - 0.5 * low * overcast, edge + mix(0.4, 0.34, uCloud), body);
  cover = mix(cover * (1.0 - 0.85 * low), 1.0, low * low * overcast);
  float thick = smoothstep(edge + 0.04, edge + 0.3, body);
  float shade = clamp((body - shadow) * mix(4.2, 3.4, overcast) + mix(0.72, 0.6, overcast) - mix(0.5, 0.34, overcast) * thick, 0.0, 1.0);
  // A closed deck hangs in great soft bellies, dark where it is deepest.
  shade = mix(shade, clamp(0.16 + 0.5 * (1.0 - smoothstep(0.3, 0.62, a)) + 0.5 * (shade - 0.4), 0.0, 1.0), overcast);
  vec3 cloud = mix(uCloudDark, uCloudLight, shade);
  // Where the deck wears thin the light behind it burns the edge white.
  float torn = (1.0 - thick * 0.85) * (1.0 - smoothstep(0.2, 0.7, thick) * 0.6 * overcast);
  cloud += uSunColor * rim * torn * mix(1.0, 0.75, overcast);
  float depth = exp(-(0.02 + 0.03 * overcast) / (up + 0.012));
  color = mix(color, mix(air, cloud, depth), cover * mix(0.72 * smoothstep(0.02, 0.14, up), 0.94, overcast));

  // ---- cumulus standing round the horizon, the far bank first
  vec2 light = vec2(around > 0.0 ? 1.0 : -1.0, 0.75);
  light = mix(light, vec2(0.0, 1.2), smoothstep(0.55, 1.0, abs(facing)));
  float into = smoothstep(-0.15, 0.75, facing);
#ifdef RICH_SKY
  const int BANKS = 2;
#else
  const int BANKS = 1;
#endif
  for (int i = 0; i < BANKS; i += 1) {
    bool far = i == 0 && BANKS == 2;
    float drifted = around + uClock * (far ? 0.0004 : 0.0009);
    vec3 heap = far
      ? bank(drifted, up, 7.0, 0.012, 0.13, 0.68 - 0.32 * uCloud + 0.08 * overcast, 0.13, light)
      : bank(drifted, up, 3.0, 0.045, 0.36, 0.82 - 0.48 * uCloud + 0.16 * overcast, 0.47, light);
    // With the sun behind you they are lit up; toward it they are dark, and burn along the rim.
    vec3 front = mix(uCloudDark * 1.05 + uBelt * 0.12, uCloudLight * 1.06, heap.y);
    vec3 back = mix(uCloudDark * 0.8, mix(uCloudDark, uCloudLight, 0.5), heap.y);
    // Under a closed deck nothing lights them: ragged scud, darker than what is behind.
    vec3 lump = mix(mix(front, back, into), mix(uCloudDark * 0.9, uCloudLight, 0.42 * heap.y), overcast);
    lump += uSunColor * (rim * 1.5 + 0.12 * into) * (1.0 - heap.z) * mix(1.0, 0.6, overcast);
    // Kilometres of air in between: the far ones are only a shade different from the haze they stand in.
    lump = mix(air, lump, (far ? 0.52 : 0.82) * (0.45 + 0.55 * smoothstep(0.0, 0.14, up)) * mix(1.0, 0.85, overcast));
    color = mix(color, lump, heap.x * (far ? 0.85 : 0.94));
  }

  // ---- rain: curtains let down from the deck, slanting with the wind
  if (uRain > 0.01) {
    float slant = around - 0.34 * up;
    float sheet = round_(vec2(0.5 * slant + 0.0011 * uClock, 0.3 + 0.1 * up), 1.0).r;
    float strand = round_(vec2(5.0 * slant + 0.004 * uClock, 0.55 * up - 0.02 * uClock), 1.0).r;
    float fall = smoothstep(0.42, 0.72, sheet + 0.12 * (strand - 0.5)) * (1.0 - smoothstep(0.04, 0.42, up));
    vec3 wet = mix(uCloudDark * 1.35, air, 0.45 + 0.25 * (strand - 0.5));
    color = mix(color, wet, uRain * fall * 0.8);
    // And between two of them, a bright slot under the edge of the cloud.
    float slot = (1.0 - smoothstep(0.26, 0.56, sheet)) * (1.0 - smoothstep(0.02, 0.17, up));
    color += (uSunColor * 0.2 + uCloudLight * 0.18) * uRain * slot * (0.45 + 0.55 * into);
  }

  float disc = smoothstep(0.9993, 0.99975, sun) * (1.0 - cover * 0.85) * (1.0 - smoothstep(0.6, 0.9, uCloud));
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
    uBelt: color(),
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

const MURK = new THREE.Color('#062028');

export class Atmosphere {
  readonly uniforms: EnvUniforms;
  readonly fog = new THREE.FogExp2(0xffffff, 0.001);
  readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x224455, 1);
  exposure = 1;

  private readonly dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly rays: THREE.IUniform<number> = { value: 0 };
  private readonly rain: THREE.IUniform<number> = { value: 0 };
  private readonly scratch = new THREE.Color();
  private readonly sunTarget = new THREE.Vector3();
  private readonly hazeBase = new THREE.Color();

  constructor(
    private readonly scene: THREE.Scene,
    noise: THREE.Texture,
    mood: WeatherMood,
    shadowMapSize: number,
    /** Two banks of cumulus round the horizon instead of one. */
    rich = true,
  ) {
    this.uniforms = blankUniforms(noise);
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(10, 32, 20),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: { ...this.uniforms, uRays: this.rays, uRain: this.rain },
        defines: rich ? { RICH_SKY: 1 } : {},
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    // The shadow frustum is ten metres square round the rider: half the asked-for size is still a centimetre a texel.
    const shadowSize = shadowMapSize >= 2048 ? 1024 : shadowMapSize >= 1024 ? 512 : 0;
    if (shadowSize > 0) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(shadowSize, shadowSize);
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
    this.blend(mood, 1 - Math.exp(-5.0 * dt));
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
    color(u.uBelt.value, look.belt);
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
    number(this.rays, look.rays);
    number(this.rain, look.rain);
    color(this.sun.color, look.sunColor);
    color(this.hemi.color, look.hemiSky);
    color(this.hemi.groundColor, look.hemiGround);
    this.sun.intensity = THREE.MathUtils.lerp(this.sun.intensity, look.sunPower, amount);
    this.hemi.intensity = THREE.MathUtils.lerp(this.hemi.intensity, look.hemi, amount);
    this.exposure = THREE.MathUtils.lerp(this.exposure, look.exposure, amount);
  }
}
