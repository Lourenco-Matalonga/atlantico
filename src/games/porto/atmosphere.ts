/** Sun, sky and haze: a physically based sky with drifting clouds, the light it sheds, and shadows in two reaches. */
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import type { MoodAir, MoodLight } from './pbrMaterials';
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
  /** How many stars are out, 0..1. */
  stars: number;
}

/**
 * The sun does the lighting and the shade is left dark: about five to one between a sunlit wall and the one across the street,
 * as a camera sees a southern city. What fills the shade is the sky and the little that bounces off the pavement.
 */
const MOODS: Record<LightingMood, Mood> = {
  golden: { sun: { azimuth: 236, altitude: 31, color: '#ffcf96', strength: 4.9 }, discAltitude: 31, turbidity: 3.6, rayleigh: 1.3, mie: 0.0045, haze: '#d3bfa6', thickness: 1.2, cloud: '#ffeeda', skylight: 0.38, bounce: { color: '#f2c79c', strength: 0.52 }, exposure: 0.98, night: 0.04, indoors: 0.08, wet: 0, stars: 0 },
  noon: { sun: { azimuth: 196, altitude: 58, color: '#fff1dc', strength: 5.3 }, discAltitude: 58, turbidity: 2.2, rayleigh: 1, mie: 0.003, haze: '#c2ccd2', thickness: 0.9, cloud: '#fbfbf8', skylight: 0.44, bounce: { color: '#f0dcbd', strength: 0.48 }, exposure: 0.76, night: 0, indoors: 0.09, wet: 0, stars: 0 },
  dusk: { sun: { azimuth: 262, altitude: 6, color: '#ff8f52', strength: 1.5 }, discAltitude: 1.4, turbidity: 7.5, rayleigh: 2.7, mie: 0.007, haze: '#8d7078', thickness: 1.25, cloud: '#d98a70', skylight: 0.58, bounce: { color: '#e79c7c', strength: 0.26 }, exposure: 1.22, night: 0.85, indoors: 0.025, wet: 0.55, stars: 0.15 },
  // The moon stands in for the sun; the streets are lit by their own lamps and windows.
  night: { sun: { azimuth: 148, altitude: 44, color: '#8ea8e6', strength: 0.78 }, discAltitude: -16, turbidity: 2, rayleigh: 0.35, mie: 0.002, haze: '#0c111c', thickness: 1.3, cloud: '#1a2233', skylight: 0.62, bounce: { color: '#34447a', strength: 0.5 }, exposure: 1.18, night: 1, indoors: 0.012, wet: 1, stars: 1 },
};

const SHADOW = { nearM: 46, farM: 360, reachM: 520 } as const;
/** The far shadows are drawn again after this much travel, or when the city around has changed. */
const FAR_STEP_M = 45;

/** Is this the eye that draws the long shadows? They are drawn only now and then, so whatever walks would leave its own behind. */
export function drawsLongShadows(eye: THREE.Camera): boolean {
  return (eye as THREE.OrthographicCamera).right > SHADOW.nearM;
}

/**
 * Keep a thing out of the long shadows: it moves, and would leave its shadow behind, or it is too slight to throw one
 * that anybody could make out from a street away. It still throws a crisp one nearby.
 */
export function shortShadowsOnly(mesh: THREE.Mesh): void {
  if (mesh instanceof THREE.InstancedMesh) {
    let shown = 0;
    mesh.onBeforeShadow = (_renderer, _object, _camera, eye) => {
      shown = mesh.count;
      if (drawsLongShadows(eye)) mesh.count = 0;
    };
    mesh.onAfterShadow = () => {
      mesh.count = shown;
    };
    return;
  }
  // The geometry may be shared, so it is put back the moment the pass has gone by. Less than nothing to draw is skipped outright.
  let range = { start: 0, count: Infinity };
  mesh.onBeforeShadow = (_renderer, _object, _camera, eye) => {
    range = { ...mesh.geometry.drawRange };
    if (drawsLongShadows(eye)) mesh.geometry.setDrawRange(0, -1);
  };
  mesh.onAfterShadow = () => {
    mesh.geometry.setDrawRange(range.start, range.count);
  };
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

/**
 * Haze that lies in the valley: thick over the river, thin on the hills, and glowing where the eye looks towards the sun.
 * Like the cascades, it only takes over in a scene with two shadow-casting suns, which is this one; everything else keeps
 * three's own fog to the letter.
 */
function thickenAirInValleys(): void {
  const chunks = THREE.ShaderChunk;
  if (chunks.fog_fragment.includes('PORTO AIR')) return;
  const ours = 'defined( FOG_EXP2 ) && NUM_DIR_LIGHT_SHADOWS == 2';
  chunks.fog_pars_vertex += /* glsl */ `
#ifdef USE_FOG
  #if ${ours}
    varying float vFogRise;
  #endif
#endif`;
  chunks.fog_vertex += /* glsl */ `
#ifdef USE_FOG
  #if ${ours}
    // Metres above the eye: the second column of the view matrix is the world's up, seen from the camera.
    vFogRise = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz );
  #endif
#endif`;
  chunks.fog_pars_fragment += /* glsl */ `
#ifdef USE_FOG
  #if ${ours}
    varying float vFogRise;
  #endif
#endif`;
  const plain = chunks.fog_fragment;
  chunks.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #if ${ours}
    // PORTO AIR: the haze thins with height, so a line of sight is as thick as the air it crosses on the way.
    float airEye = exp( -0.011 * max( cameraPosition.y, 0.0 ) );
    float airThere = exp( -0.011 * max( cameraPosition.y + vFogRise, 0.0 ) );
    float airMean = abs( vFogRise ) < 0.5 ? airEye : ( airEye - airThere ) / ( 0.011 * vFogRise );
    float airDepth = vFogDepth * mix( 0.5, 1.55, clamp( airMean, 0.0, 1.0 ) );
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * airDepth * airDepth );
    vec3 airColor = fogColor;
    #if defined( RE_Direct ) && NUM_DIR_LIGHTS > 0
      // Looking into the light the haze itself is lit.
      float towardsSun = max( dot( normalize( -vViewPosition ), directionalLights[ 0 ].direction ), 0.0 );
      airColor *= 1.0 + 0.6 * pow( towardsSun, 5.0 ) * clamp( directionalLights[ 0 ].color.r * 0.5, 0.0, 1.0 );
    #endif
    gl_FragColor.rgb = mix( gl_FragColor.rgb, airColor, fogFactor );
  #else
    ${plain.replace('#ifdef USE_FOG', '').replace(/#endif\s*$/, '')}
  #endif
#endif`;
}

/** three's Sky, fading into the haze at the horizon and with clouds of our own. */
function buildSky(): Sky {
  const sky = new Sky();
  const { material } = sky;
  Object.assign(material.uniforms, { uHaze: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uTime: { value: 0 }, uStars: { value: 0 } });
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
    uniform float uStars;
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
    if ( uStars > 0.0 && direction.y > 0.02 ) {
      // A night sky is not black: deep blue overhead, and stars that the haze near the horizon puts out.
      retColor += vec3( 0.012, 0.02, 0.045 ) * uStars * ( 0.35 + 0.65 * direction.y );
      vec2 cellAt = direction.xz / ( direction.y + 0.35 ) * 190.0;
      vec2 inCell = fract( cellAt ) - 0.5;
      float chance = hash( floor( cellAt ) );
      float star = step( 0.988, chance ) * smoothstep( 0.24, 0.0, length( inCell ) ) * ( 0.4 + 0.6 * hash( floor( cellAt ) + 17.0 ) );
      retColor += vec3( 0.95, 0.97, 1.0 ) * star * uStars * smoothstep( 0.03, 0.3, direction.y ) * 2.4;
    }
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
    thickenAirInValleys();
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

  setMood(mood: LightingMood): MoodAir {
    const { sun, discAltitude, turbidity, rayleigh, mie, haze, thickness, cloud, skylight, bounce, exposure, night, indoors, wet, stars } = MOODS[mood];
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
    uniforms.uStars!.value = stars;
    this.farAt.setX(Infinity);
    this.scene.environmentIntensity = skylight;
    this.bakeEnvironment(new THREE.Color(sun.color).multiplyScalar(0.12 * sun.strength), night);
    return { night, indoors, wet, sun: this.toSun.clone(), sunColor: new THREE.Color(sun.color), haze: new THREE.Color(haze), exposure };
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
