/** Sun, sky and haze: a physically based sky with drifting clouds, the light it sheds, and shadows in two reaches. */
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import type { MoodLight } from './pbrMaterials';
import type { LightingMood } from './types';

interface Mood extends MoodLight {
  sun: { azimuth: number; altitude: number; color: string; strength: number };
  /** The disc in the sky, which may stand elsewhere than the light that casts shadows. */
  discAltitude: number;
  turbidity: number;
  rayleigh: number;
  mie: number;
  /** Colour at the horizon, which is also the colour of distance. */
  haze: string;
  /** How thick it is where the city ends: 1 leaves a third of what stands there. */
  thickness: number;
  cloud: string;
  /** Strength of the light bounced from the whole sky. */
  skylight: number;
  /** And from sunlit walls and pavements, which warms the shade. */
  bounce: { color: string; strength: number };
  exposure: number;
}

const MOODS: Record<LightingMood, Mood> = {
  golden: { sun: { azimuth: 236, altitude: 33, color: '#ffd6a0', strength: 4.3 }, discAltitude: 33, turbidity: 3.2, rayleigh: 1.25, mie: 0.004, haze: '#d9cfc3', thickness: 1.05, cloud: '#fff1dc', skylight: 0.6, bounce: { color: '#ffd3a4', strength: 0.95 }, exposure: 0.92, night: 0.05, indoors: 0.11 },
  noon: { sun: { azimuth: 196, altitude: 58, color: '#fff3e0', strength: 4.8 }, discAltitude: 58, turbidity: 2, rayleigh: 1, mie: 0.003, haze: '#c3d6e6', thickness: 0.85, cloud: '#ffffff', skylight: 0.7, bounce: { color: '#ffe2bd', strength: 0.85 }, exposure: 0.72, night: 0, indoors: 0.13 },
  dusk: { sun: { azimuth: 262, altitude: 7, color: '#ff9a5c', strength: 1.5 }, discAltitude: 1.6, turbidity: 7, rayleigh: 2.6, mie: 0.006, haze: '#a98a8c', thickness: 1.15, cloud: '#e59a7c', skylight: 0.85, bounce: { color: '#ffb48c', strength: 0.42 }, exposure: 1.3, night: 1, indoors: 0.03 },
};

const SHADOW = { nearM: 46, farM: 360, reachM: 520 } as const;
/** The far shadows are drawn again after this much travel, or when the city around has changed. */
const FAR_STEP_M = 45;

/** Is this the eye that draws the long shadows? They are drawn only now and then, so whatever walks would leave its own behind. */
export function drawsLongShadows(eye: THREE.Camera): boolean {
  return (eye as THREE.OrthographicCamera).right > SHADOW.nearM;
}

/** One sun, two shadow maps: crisp around the player, coarse to the end of the street. */
function shareSunBetweenCascades(): void {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  if (chunk.includes('CASCADES')) return;
  const loop = /#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_DIR_LIGHTS; i \+\+ \) \{[\s\S]*?#pragma unroll_loop_end/.exec(chunk);
  if (!loop) throw new Error('Directional light loop not found');
  THREE.ShaderChunk.lights_fragment_begin = chunk.replace(
    loop[0],
    /* glsl */ `
  // CASCADES: only a scene with exactly two shadow-casting suns takes this path.
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2
    directionalLight = directionalLights[ 0 ];
    getDirectionalLightInfo( directionalLight, directLight );
    if ( receiveShadow ) {
      vec3 nearSpot = abs( vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w - 0.5 );
      float edge = smoothstep( 0.42, 0.49, max( nearSpot.x, nearSpot.y ) );
      float lit = 1.0;
      if ( edge < 1.0 ) lit = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
      if ( edge > 0.0 ) lit = mix( lit, getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ), edge );
      directLight.color *= lit;
    }
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  #else
  ${loop[0]}
  #endif`,
  );
}

/** three's Sky, fading into the haze at the horizon and with clouds of our own. */
function buildSky(): Sky {
  const sky = new Sky();
  const { material } = sky;
  Object.assign(material.uniforms, { uHaze: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uTime: { value: 0 } });
  const swap = (find: string, put: string): void => {
    if (!material.fragmentShader.includes(find)) throw new Error(`Sky shader has changed: ${find}`);
    material.fragmentShader = material.fragmentShader.replace(find, put);
  };
  swap(
    'void main() {',
    /* glsl */ `
    uniform vec3 uHaze;
    uniform vec3 uCloud;
    uniform float uTime;
    float hash( vec2 p ) {
      vec3 q = fract( vec3( p.xyx ) * 0.1031 );
      q += dot( q, q.yzx + 33.33 );
      return fract( ( q.x + q.y ) * q.z );
    }
    float puff( vec2 p ) {
      vec2 i = floor( p );
      vec2 f = fract( p );
      f = f * f * ( 3.0 - 2.0 * f );
      return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
    }
    float billow( vec2 p ) {
      float sum = 0.0;
      float weight = 0.5;
      for ( int i = 0; i < 5; i ++ ) {
        sum += puff( p ) * weight;
        p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p;
        weight *= 0.5;
      }
      return sum;
    }
    void main() {`,
  );
  swap(
    'gl_FragColor = vec4( retColor, 1.0 );',
    /* glsl */ `
    // The disc itself is left to the lights and the bloom; unchecked it would blind the reflections.
    retColor = min( retColor, vec3( 14.0 ) );
    if ( direction.y > 0.015 ) {
      vec2 at = direction.xz / ( direction.y + 0.09 ) * 1.15 + uTime * vec2( 0.0021, 0.0012 );
      float body = billow( at );
      float cover = smoothstep( 0.55, 0.82, body ) * smoothstep( 0.015, 0.16, direction.y );
      // Lit from the sun's side, grey underneath.
      float shade = clamp( 0.62 + ( body - billow( at + vSunDirection.xz * 0.16 ) ) * 2.6, 0.32, 1.15 );
      float rim = pow( max( cosTheta, 0.0 ), 8.0 ) * 0.7;
      retColor = mix( retColor, uCloud * ( shade + rim ), cover * 0.9 );
    }
    retColor = mix( uHaze, retColor, smoothstep( -0.01, 0.11, direction.y ) );
    gl_FragColor = vec4( retColor, 1.0 );`,
  );
  sky.scale.setScalar(9000);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

/** three mixes fog in after tone mapping, so without post-processing its colour must arrive already mapped. */
function toneMapped(color: THREE.Color, exposure: number): THREE.Color {
  const e = exposure / 0.6;
  const [r, g, b] = [color.r * e, color.g * e, color.b * e];
  const curve = (v: number): number => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  const [x, y, z] = [curve(0.59719 * r + 0.35458 * g + 0.04823 * b), curve(0.076 * r + 0.90834 * g + 0.01566 * b), curve(0.0284 * r + 0.13383 * g + 0.83777 * b)];
  const fit = (v: number): number => THREE.MathUtils.clamp(v, 0, 1);
  return new THREE.Color(fit(1.60475 * x - 0.53108 * y - 0.07367 * z), fit(-0.10208 * x + 1.10813 * y - 0.00605 * z), fit(-0.00327 * x - 0.07276 * y + 1.07602 * z));
}

export interface ShadowBudget {
  /** Texels along the side of each map; 0 = no shadows at that reach. */
  near: number;
  far: number;
}

export class Atmosphere {
  readonly sun = new THREE.DirectionalLight();
  private readonly farSun = new THREE.DirectionalLight('#000000', 0);
  private readonly bounced = new THREE.AmbientLight();
  private readonly sky = buildSky();
  private readonly fog = new THREE.FogExp2('#ffffff', 0);
  private hazeDensity = 0;
  private readonly toSun = new THREE.Vector3(0, 1, 0);
  private readonly farAt = new THREE.Vector3(Infinity, 0, 0);
  private environment: THREE.WebGLRenderTarget | null = null;
  private bare: THREE.WebGLRenderTarget | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly renderer: THREE.WebGLRenderer,
    budget: ShadowBudget,
    /** Tone mapping happens in a later pass instead of in every material. */
    private readonly mapsLater: boolean,
    /** How far the city is loaded: the haze hides its edge. */
    private readonly reachM: number,
  ) {
    shareSunBetweenCascades();
    scene.fog = this.fog;
    scene.add(this.sky, this.bounced, this.sun, this.sun.target);
    this.prepare(this.sun, budget.near, SHADOW.nearM, 0.02, 0.05);
    if (budget.far > 0) {
      scene.add(this.farSun, this.farSun.target);
      this.prepare(this.farSun, budget.far, SHADOW.farM, 0.35, 0.3);
      this.farSun.shadow.autoUpdate = false;
    }
  }

  /** @param slackM how far behind a surface its shadow begins: too far, and people float over theirs */
  private prepare(light: THREE.DirectionalLight, texels: number, reachM: number, normalBias: number, slackM: number): void {
    light.castShadow = true;
    const { shadow } = light;
    shadow.mapSize.set(texels, texels);
    shadow.camera = new THREE.OrthographicCamera(-reachM, reachM, reachM, -reachM, 1, SHADOW.reachM * 2);
    shadow.bias = -slackM / (SHADOW.reachM * 2);
    shadow.normalBias = normalBias + (reachM / texels) * 1.2;
    shadow.radius = 1.6;
  }

  setMood(mood: LightingMood): MoodLight {
    const { sun, discAltitude, turbidity, rayleigh, mie, haze, thickness, cloud, skylight, bounce, exposure, night, indoors } = MOODS[mood];
    const direction = (altitudeDeg: number, out: THREE.Vector3): THREE.Vector3 => {
      const azimuth = THREE.MathUtils.degToRad(sun.azimuth);
      const altitude = THREE.MathUtils.degToRad(altitudeDeg);
      return out.set(Math.sin(azimuth) * Math.cos(altitude), Math.sin(altitude), -Math.cos(azimuth) * Math.cos(altitude));
    };
    direction(sun.altitude, this.toSun);
    this.sun.color.set(sun.color);
    this.sun.intensity = sun.strength;
    this.fog.color.set(haze);
    if (!this.mapsLater) this.fog.color.copy(toneMapped(this.fog.color, exposure));
    this.hazeDensity = thickness / this.reachM;
    this.bounced.color.set(bounce.color);
    this.bounced.intensity = bounce.strength;
    this.renderer.toneMappingExposure = exposure;
    const { uniforms } = this.sky.material;
    direction(discAltitude, uniforms.sunPosition!.value as THREE.Vector3);
    uniforms.turbidity!.value = turbidity;
    uniforms.rayleigh!.value = rayleigh;
    uniforms.mieCoefficient!.value = mie;
    uniforms.mieDirectionalG!.value = 0.8;
    (uniforms.uHaze!.value as THREE.Color).set(haze);
    (uniforms.uCloud!.value as THREE.Color).set(cloud);
    this.farAt.setX(Infinity);
    this.scene.environmentIntensity = skylight;
    this.bakeEnvironment(new THREE.Color(sun.color).multiplyScalar(0.12 * sun.strength), night);
    return { night, indoors };
  }

  /** What glass, paint and water reflect: this sky, over a ring of sunlit houses. */
  private bakeEnvironment(bounce: THREE.Color, night: number): void {
    const generator = new THREE.PMREMGenerator(this.renderer);
    const stage = new THREE.Scene();
    const sky = new THREE.Mesh(this.sky.geometry, this.sky.material);
    sky.scale.setScalar(400);
    stage.add(sky);
    this.bare?.dispose();
    this.bare = generator.fromScene(stage, 0, 0.1, 1000);
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const materials = ['#d8c3a0', '#b98a62', '#c9c4b8', '#9c5a3c'].map((color) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiply(bounce).multiplyScalar(1.6) }));
    const window = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb566').multiplyScalar(night * 1.4) });
    for (let i = 0; i < 26; i += 1) {
      const angle = (i / 26) * Math.PI * 2;
      const height = 9 + ((i * 7) % 5) * 2.2;
      const house = new THREE.Mesh(geometry, materials[i % materials.length]!);
      house.position.set(Math.cos(angle) * 48, height / 2 - 2, Math.sin(angle) * 48);
      house.scale.set(4, height, 11.7);
      house.rotation.y = -angle;
      stage.add(house);
      if (night === 0) continue;
      const lit = new THREE.Mesh(geometry, window);
      lit.position.set(Math.cos(angle) * 45.8, 3 + (i % 3) * 3, Math.sin(angle) * 45.8);
      lit.scale.set(0.4, 1.4, 2.2);
      lit.rotation.y = -angle;
      stage.add(lit);
    }
    const road = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color('#77736c').multiply(bounce).multiplyScalar(1.5) }));
    road.position.y = -2.5;
    road.scale.set(130, 1, 130);
    stage.add(road);
    const next = generator.fromScene(stage, 0.01, 0.1, 1000);
    this.environment?.dispose();
    this.environment = next;
    this.scene.environment = next.texture;
    generator.dispose();
    geometry.dispose();
    road.material.dispose();
    window.dispose();
    for (const material of materials) material.dispose();
  }

  /** The sky alone, for water. New after every `setMood`. */
  get openSky(): THREE.Texture {
    return this.bare!.texture;
  }

  /** Force the long shadows to be drawn again: the city around has changed. */
  refresh(): void {
    this.farAt.setX(Infinity);
  }

  /**
   * Call after the scene's zero has moved, too: `refresh` first.
   * @param distanceM from the eye to what it looks at: the haze thins for a view from high up
   */
  update(focus: THREE.Vector3, eye: THREE.Vector3, distanceM: number, timeS: number): void {
    this.fog.density = this.hazeDensity / Math.max(1, distanceM / 450);
    this.sky.position.copy(eye);
    this.sky.material.uniforms.uTime!.value = timeS;
    this.aim(this.sun, focus, SHADOW.nearM);
    if (!this.farSun.castShadow || this.farAt.distanceTo(focus) < FAR_STEP_M) return;
    this.farAt.copy(focus);
    this.aim(this.farSun, focus, SHADOW.farM);
    this.farSun.shadow.needsUpdate = true;
  }

  /** Follow in whole texels, so shadow edges do not crawl. */
  private aim(light: THREE.DirectionalLight, focus: THREE.Vector3, reachM: number): void {
    const texel = (reachM * 2) / light.shadow.mapSize.x;
    const right = new THREE.Vector3(0, 1, 0).cross(this.toSun).normalize();
    const up = this.toSun.clone().cross(right);
    const snap = (axis: THREE.Vector3): number => Math.round(focus.dot(axis) / texel) * texel - focus.dot(axis);
    light.target.position.copy(focus).addScaledVector(right, snap(right)).addScaledVector(up, snap(up));
    light.position.copy(light.target.position).addScaledVector(this.toSun, SHADOW.reachM);
    light.target.updateMatrixWorld();
  }

  dispose(): void {
    this.environment?.dispose();
    this.bare?.dispose();
    this.sun.dispose();
    this.farSun.dispose();
    this.sky.geometry.dispose();
    this.sky.material.dispose();
  }
}
