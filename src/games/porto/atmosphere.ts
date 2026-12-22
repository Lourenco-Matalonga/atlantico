/** Sun, sky and haze for the three times of day, cross-faded when the mood changes. */
import * as THREE from 'three';
import type { ResolvedQuality } from '../../shared/types';
import type { LightingMood } from './types';
import type { RiverPalette } from './worldGround';

interface MoodSpec {
  zenith: string;
  horizon: string;
  /** Sky colour around the sun, near the horizon. */
  flare: string;
  cloud: string;
  sun: string;
  sunIntensity: number;
  /** Direction towards the sun. */
  sunAt: readonly [number, number, number];
  skyLight: string;
  groundLight: string;
  hemi: number;
  fogNear: number;
  fogFar: number;
  exposure: number;
  water: string;
  glint: string;
  bank: string;
  night: number;
}

const MOODS: Record<LightingMood, MoodSpec> = {
  golden: {
    zenith: '#4f83bd',
    horizon: '#f0c99a',
    flare: '#ffb566',
    cloud: '#ffe3c0',
    sun: '#ffc58a',
    sunIntensity: 3.5,
    sunAt: [-0.66, 0.4, 0.56],
    skyLight: '#b9cdec',
    groundLight: '#a9825c',
    hemi: 1.25,
    fogNear: 110,
    fogFar: 720,
    exposure: 1.06,
    water: '#2c5a60',
    glint: '#ffc987',
    bank: '#f7cf9d',
    night: 0,
  },
  noon: {
    zenith: '#2f7ccc',
    horizon: '#cfe5f2',
    flare: '#ffffff',
    cloud: '#ffffff',
    sun: '#fff4e0',
    sunIntensity: 3.6,
    sunAt: [-0.32, 0.84, 0.44],
    skyLight: '#d3e6fb',
    groundLight: '#a79a82',
    hemi: 1.5,
    fogNear: 160,
    fogFar: 860,
    exposure: 1,
    water: '#1f6270',
    glint: '#ffffff',
    bank: '#f5eee0',
    night: 0,
  },
  dusk: {
    zenith: '#101d44',
    horizon: '#b06a6c',
    flare: '#ff8a52',
    cloud: '#7a5570',
    sun: '#8ea2e8',
    sunIntensity: 0.95,
    sunAt: [-0.8, 0.32, 0.5],
    skyLight: '#5f70b4',
    groundLight: '#4a3a48',
    hemi: 1.05,
    fogNear: 80,
    fogFar: 640,
    exposure: 1.12,
    water: '#10233a',
    glint: '#ff9b63',
    bank: '#5b4a5e',
    night: 1,
  },
};

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = clip.xyww;
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uFlare;
  uniform vec3 uCloud;
  uniform vec3 uSunDir;
  uniform float uNight;
  uniform float uTime;
  uniform float uClouds;
  varying vec3 vDirection;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    vec3 dir = normalize(vDirection);
    float up = max(dir.y, 0.0);
    vec3 color = mix(uHorizon, uZenith, 1.0 - pow(1.0 - up, 3.2));
    float toSun = max(dot(dir, uSunDir), 0.0);
    float low = pow(1.0 - up, 4.0);
    color = mix(color, uFlare, pow(toSun, 5.0) * low * 0.55 + pow(toSun, 40.0) * 0.4);

    if (uClouds > 0.5 && dir.y > 0.02) {
      vec2 p = dir.xz / (dir.y + 0.16) * vec2(1.1, 2.0) + vec2(uTime * 0.006, 0.0);
      float n = noise(p) * 0.52 + noise(p * 2.3 + 4.0) * 0.28 + noise(p * 5.1) * 0.14 + noise(p * 11.0) * 0.06;
      float cover = smoothstep(0.52, 0.78, n) * smoothstep(0.02, 0.2, dir.y);
      color = mix(color, uCloud * (0.82 + 0.3 * toSun), cover * 0.72);
    }
    // Disc: the sun by day, its last ember at dusk.
    float disc = smoothstep(0.99915, 0.9995, dot(dir, uSunDir));
    color += uFlare * disc * mix(1.2, 0.35, uNight);
    if (uNight > 0.02 && dir.y > 0.06) {
      vec2 cell = floor(dir.xz / (dir.y + 0.4) * 190.0);
      float star = step(0.9975, hash(cell)) * smoothstep(0.1, 0.5, dir.y);
      color += star * uNight * (0.35 + 0.35 * sin(uTime * 2.0 + hash(cell + 3.0) * 30.0));
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

interface Live {
  zenith: THREE.Color;
  horizon: THREE.Color;
  flare: THREE.Color;
  cloud: THREE.Color;
  sun: THREE.Color;
  skyLight: THREE.Color;
  groundLight: THREE.Color;
  water: THREE.Color;
  glint: THREE.Color;
  bank: THREE.Color;
  sunAt: THREE.Vector3;
  sunIntensity: number;
  hemi: number;
  fogNear: number;
  fogFar: number;
  exposure: number;
  night: number;
}

const COLOR_KEYS = ['zenith', 'horizon', 'flare', 'cloud', 'sun', 'skyLight', 'groundLight', 'water', 'glint', 'bank'] as const;
const NUMBER_KEYS = ['sunIntensity', 'hemi', 'fogNear', 'fogFar', 'exposure', 'night'] as const;

function toLive(spec: MoodSpec): Live {
  return {
    zenith: new THREE.Color(spec.zenith),
    horizon: new THREE.Color(spec.horizon),
    flare: new THREE.Color(spec.flare),
    cloud: new THREE.Color(spec.cloud),
    sun: new THREE.Color(spec.sun),
    skyLight: new THREE.Color(spec.skyLight),
    groundLight: new THREE.Color(spec.groundLight),
    water: new THREE.Color(spec.water),
    glint: new THREE.Color(spec.glint),
    bank: new THREE.Color(spec.bank),
    sunAt: new THREE.Vector3(...spec.sunAt).normalize(),
    sunIntensity: spec.sunIntensity,
    hemi: spec.hemi,
    fogNear: spec.fogNear,
    fogFar: spec.fogFar,
    exposure: spec.exposure,
    night: spec.night,
  };
}

export class Atmosphere {
  readonly group = new THREE.Group();
  readonly fog = new THREE.Fog('#ffffff', 100, 700);
  readonly sun: THREE.DirectionalLight;
  exposure = 1;

  private readonly hemi = new THREE.HemisphereLight();
  private readonly dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly targets: Record<LightingMood, Live>;
  private readonly live: Live;
  private readonly shadowMapSize: number;
  private settled = false;

  constructor(quality: ResolvedQuality, mood: LightingMood) {
    this.targets = { golden: toLive(MOODS.golden), noon: toLive(MOODS.noon), dusk: toLive(MOODS.dusk) };
    this.live = toLive(MOODS[mood]);
    this.shadowMapSize = quality.shadowMapSize;

    this.sun = new THREE.DirectionalLight();
    this.sun.castShadow = quality.shadows;
    this.sun.shadow.mapSize.setScalar(quality.shadowMapSize);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 330;

    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 40, 24),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uZenith: { value: this.live.zenith },
          uHorizon: { value: this.live.horizon },
          uFlare: { value: this.live.flare },
          uCloud: { value: this.live.cloud },
          uSunDir: { value: this.live.sunAt },
          uNight: { value: 0 },
          uTime: { value: 0 },
          uClouds: { value: quality.tier === 'low' ? 0 : 1 },
        },
      }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.group.add(this.sun, this.sun.target, this.hemi, this.dome);
    this.apply();
  }

  get night(): number {
    return this.live.night;
  }

  get sunDirection(): THREE.Vector3 {
    return this.live.sunAt;
  }

  get river(): RiverPalette {
    const { water, zenith, horizon, glint, bank } = this.live;
    return { deep: water, zenith, horizon, sun: glint, bank };
  }

  /** Returns true while colours are still changing. */
  update(dt: number, elapsed: number, mood: LightingMood, focus: THREE.Vector3, reach: number): boolean {
    this.dome.material.uniforms.uTime!.value = elapsed;
    const target = this.targets[mood];
    const k = 1 - Math.exp(-dt * 2.4);
    const changing = !this.settled || Math.abs(this.live.fogFar - target.fogFar) > 0.5 || Math.abs(this.live.night - target.night) > 0.002;
    if (changing) {
      for (const key of COLOR_KEYS) this.live[key].lerp(target[key], k);
      for (const key of NUMBER_KEYS) this.live[key] += (target[key] - this.live[key]) * k;
      this.live.sunAt.lerp(target.sunAt, k).normalize();
      this.settled = true;
      this.apply();
    }

    // Shadow frustum follows the action, snapped to texels so edges don't crawl.
    const camera = this.sun.shadow.camera;
    if (camera.right !== reach) {
      camera.left = camera.bottom = -reach;
      camera.right = camera.top = reach;
      camera.updateProjectionMatrix();
    }
    const texel = (reach * 2) / this.shadowMapSize;
    const snap = (value: number): number => Math.round(value / (texel * 4)) * texel * 4;
    this.sun.target.position.set(snap(focus.x), snap(focus.y), snap(focus.z));
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.live.sunAt, 160);
    return changing;
  }

  dispose(): void {
    this.sun.dispose();
    this.hemi.dispose();
    this.dome.geometry.dispose();
    this.dome.material.dispose();
  }

  private apply(): void {
    const { live } = this;
    this.sun.color.copy(live.sun);
    this.sun.intensity = live.sunIntensity;
    this.hemi.color.copy(live.skyLight);
    this.hemi.groundColor.copy(live.groundLight);
    this.hemi.intensity = live.hemi;
    this.fog.color.copy(live.horizon);
    this.fog.near = live.fogNear;
    this.fog.far = live.fogFar;
    this.exposure = live.exposure;
    this.dome.material.uniforms.uNight!.value = live.night;
  }
}
