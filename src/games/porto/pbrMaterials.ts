/** The city's physically based materials: façades with rooms behind the glass, worn streets, clay roofs, living water. */
import * as THREE from 'three';
import { BALCONY_GLSL, COMMON, GROUND, SHOP_BAYS, SHOP_LAYERS, STYLES, STYLE_LAYERS, STYLE_SPECS } from './facadeStyles';
import { GROUND_LAYERS, GROUND_TILE_M, type CityTextures, type TextureStack } from './pbrTextures';
import { SURFACE } from './streetSurface';

export interface MoodLight {
  /** 0 = broad day, 1 = lamps lit. */
  night: number;
  /** Brightness of an unlit room by day. */
  indoors: number;
  /** 0 = dry stone, 1 = streets after rain: dark, and mirrors for every lamp. */
  wet: number;
}

/** What a change of light tells the rest of the picture. */
export interface MoodAir extends MoodLight {
  /** Towards the sun, or the moon. */
  sun: THREE.Vector3;
  sunColor: THREE.Color;
  haze: THREE.Color;
  exposure: number;
}

/** Chunks across the wrap-around map of what is shown in full. */
const SHOWN_CELLS = 64;

const glsl = (value: number): string => (Number.isInteger(value) ? `${value}.0` : String(value));

const NOISE_GLSL = /* glsl */ `
float hash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float softNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

/** Every ground texture by name, each at its own real-world size. */
const GROUND_GLSL = /* glsl */ `
uniform sampler2DArray uGroundColor;
uniform sampler2DArray uGroundDetail;
struct Ground { vec3 color; float rough; vec2 slope; float height; };
Ground ground(vec2 metres, float layer, float tileM) {
  vec3 uv = vec3(metres / tileM, layer);
  vec4 color = texture(uGroundColor, uv);
  vec4 detail = texture(uGroundDetail, uv);
  return Ground(color.rgb, color.a, detail.xy * 2.0 - 1.0, detail.z);
}
Ground blend(Ground a, Ground b, float t) {
  return Ground(mix(a.color, b.color, t), mix(a.rough, b.rough, t), mix(a.slope, b.slope, t), mix(a.height, b.height, t));
}
${Object.entries(GROUND_LAYERS)
  .map(([name, layer]) => `#define G_${name.toUpperCase()}(p) ground(p, ${glsl(layer)}, ${glsl(GROUND_TILE_M[layer])})`)
  .join('\n')}`;

/** Skyline geometry steps aside wherever the detailed chunk is on screen. */
const SKYLINE_VERTEX = /* glsl */ `
#ifdef SKYLINE
  if (texelFetch(uShown, ivec2(cell.xy + 0.5), 0).r > 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
#endif`;

type Uniforms = Record<string, THREE.IUniform>;
type Shader = THREE.WebGLProgramParametersWithUniforms;

/** Swap chunks of three's own shaders, loudly if one has moved. */
function patch(source: string, swaps: readonly (readonly [find: string, put: string])[]): string {
  return swaps.reduce((text, [find, put]) => {
    if (!text.includes(find)) throw new Error(`Shader chunk missing: ${find}`);
    return text.replace(find, put);
  }, source);
}

export interface ShaderPatch {
  key: string;
  uniforms: Uniforms;
  vertex?: readonly (readonly [string, string])[];
  fragment?: readonly (readonly [string, string])[];
}

export function patched<T extends THREE.Material>(material: T, { key, uniforms, vertex = [], fragment = [] }: ShaderPatch): T {
  material.onBeforeCompile = (shader: Shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = patch(shader.vertexShader, vertex);
    shader.fragmentShader = patch(shader.fragmentShader, fragment);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

function stackTexture(stack: TextureStack, data: Uint8Array<ArrayBuffer>, color: boolean, repeat: boolean, anisotropy: number): THREE.DataArrayTexture {
  const texture = new THREE.DataArrayTexture(data, stack.size, stack.size, stack.layers);
  texture.format = THREE.RGBAFormat;
  texture.type = THREE.UnsignedByteType;
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function placeholder(): THREE.DataArrayTexture {
  const layers = COMMON.plinth + 1;
  const data = new Uint8Array(layers * 4);
  for (let i = 0; i < layers; i += 1) data.set([176, 170, 160, 128], i * 4);
  const texture = new THREE.DataArrayTexture(data, 1, 1, layers);
  texture.needsUpdate = true;
  return texture;
}

const MONUMENT_VERTEX: NonNullable<ShaderPatch['vertex']> = [
  ['#include <common>', '#include <common>\nvarying vec3 vSpot; varying vec3 vFacing;'],
  ['#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position; vFacing = normal;'],
];
/** Flat coordinates on whichever way a wall faces, metres. */
const MONUMENT_GLSL = /* glsl */ `
varying vec3 vSpot;
varying vec3 vFacing;
vec2 faceOf(vec3 p, vec3 n) {
  vec3 a = abs(n);
  if (a.y > 0.75) return p.xz;
  if (abs(a.x - a.z) < 0.35) return vec2((p.x - p.z * sign(n.x * n.z)) * 0.707, p.y);
  return a.x > a.z ? p.zy : p.xy;
}`;

/** Basalt waves through the limestone, a stride from crest to crest, and rain on any paving. */
const PAVING_GLSL = /* glsl */ `
uniform float uWet;
/** 0 on the limestone, 1 on the dark wave. Too far to tell the waves apart, it is their average grey. */
float calcadaWave(vec2 metres) {
  float phase = metres.x * 7.4 + sin(metres.y * 2.45) * 1.55;
  float blur = fwidth(phase);
  float band = smoothstep(0.5 - blur * 0.7, 0.66 + blur * 0.7, sin(phase));
  return mix(band, 0.31, smoothstep(0.9, 2.4, blur));
}
/** Rain: the stone darkens, the hollows fill and lie flat. */
void soak(inout Ground top, vec2 metres, float hollows) {
  if (uWet <= 0.0) return;
  float puddle = smoothstep(0.5, 0.74, softNoise(metres * 0.17) * 0.62 + softNoise(metres * 0.83 + 7.0) * 0.38) * hollows;
  float wet = uWet * (0.6 + 0.4 * puddle);
  top.color *= 1.0 - 0.34 * wet;
  top.rough = mix(top.rough, mix(0.3, 0.06, puddle), wet);
  top.slope *= 1.0 - 0.85 * puddle * uWet;
}`;

export class CityMaterials {
  readonly facade: THREE.Material;
  readonly roof: THREE.Material;
  readonly trim: THREE.Material;
  readonly surface: THREE.Material;
  readonly paint: THREE.Material;
  readonly pond: THREE.Material;
  readonly sea: THREE.Material;
  /** Dressed granite and riveted plate for the monuments and bridges; both take vertex colours. */
  readonly stone: THREE.Material;
  readonly iron: THREE.Material;
  readonly skylineFacade: THREE.Material;
  readonly skylineRoof: THREE.Material;

  private readonly shownCells = new Uint8Array(SHOWN_CELLS ** 2);
  private readonly shown = new THREE.DataTexture(this.shownCells, SHOWN_CELLS, SHOWN_CELLS, THREE.RedFormat, THREE.UnsignedByteType);
  private readonly ripples = rippleTexture();
  private readonly uniforms = {
    uFacadeColor: { value: placeholder() },
    uFacadeDetail: { value: placeholder() },
    uGroundColor: { value: placeholder() },
    uGroundDetail: { value: placeholder() },
    uShown: { value: this.shown },
    uRipples: { value: this.ripples },
    uNight: { value: 0 },
    uWet: { value: 0 },
    uIndoors: { value: 0.1 },
    /** What a window pane mirrors of the sky. */
    uGlint: { value: new THREE.Color('#9fb6cc') },
    uTime: { value: 0 },
    /** Where the scene's zero lies on an endless ripple pattern, metres. */
    uSeaShift: { value: new THREE.Vector2() },
  } satisfies Uniforms;

  constructor(private readonly anisotropy: number) {
    this.shown.needsUpdate = true;
    this.facade = this.makeFacade(false);
    this.skylineFacade = this.makeFacade(true);
    this.roof = this.makeRoof(false);
    this.skylineRoof = this.makeRoof(true);
    this.trim = patched(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), {
      key: 'porto-trim',
      uniforms: {},
      vertex: [...MONUMENT_VERTEX, ['#include <color_vertex>', 'vColor = pow(color, vec3(2.2));']],
      fragment: [
        ['#include <common>', `#include <common>\n${NOISE_GLSL}\n${MONUMENT_GLSL}`],
        [
          '#include <color_fragment>',
          /* glsl */ `#include <color_fragment>
          // Whatever is grey and pale here is dressed stone: speckled close to, stained and walked smooth from further off.
          float pale = max(vColor.r, max(vColor.g, vColor.b));
          float stony = smoothstep(0.06, 0.14, pale) * (1.0 - smoothstep(0.22, 0.4, (pale - min(vColor.r, min(vColor.g, vColor.b))) / max(pale, 0.001)));
          vec2 face = faceOf(vSpot, vFacing);
          float near = 1.0 - smoothstep(0.012, 0.05, max(fwidth(face.x), fwidth(face.y)));
          float speck = mix(0.5, softNoise(face * 62.0) * 0.6 + softNoise(face * 27.0) * 0.4, near);
          float stain = softNoise(face * 1.1) * 0.6 + softNoise(face * 4.3) * 0.4;
          diffuseColor.rgb *= mix(1.0, mix(0.66, 1.34, speck) * mix(0.68, 1.12, smoothstep(0.2, 0.7, stain)), stony);`,
        ],
      ],
    });
    this.surface = this.makeSurface();
    this.paint = this.makePaint();
    this.pond = this.makeWater(false);
    this.sea = this.makeWater(true);
    this.stone = this.makeStone();
    this.iron = this.makeIron();
  }

  setTextures({ facades, ground }: CityTextures): void {
    const { uFacadeColor, uFacadeDetail, uGroundColor, uGroundDetail } = this.uniforms;
    for (const { value } of [uFacadeColor, uFacadeDetail, uGroundColor, uGroundDetail]) value.dispose();
    uFacadeColor.value = stackTexture(facades, facades.color, true, false, this.anisotropy);
    uFacadeDetail.value = stackTexture(facades, facades.detail, false, false, this.anisotropy);
    uGroundColor.value = stackTexture(ground, ground.color, true, true, this.anisotropy);
    uGroundDetail.value = stackTexture(ground, ground.detail, false, true, this.anisotropy);
  }

  setMood({ night, indoors, wet, haze }: MoodLight & Partial<Pick<MoodAir, 'haze'>>): void {
    if (haze) this.uniforms.uGlint.value.copy(haze);
    this.uniforms.uNight.value = night;
    this.uniforms.uWet.value = wet;
    this.uniforms.uIndoors.value = indoors;
  }

  /** What water mirrors: the open sky, without the houses that glass and paint reflect. */
  setOpenSky(sky: THREE.Texture): void {
    for (const water of [this.sea, this.pond] as THREE.MeshStandardMaterial[]) water.envMap = sky;
  }

  tick(timeS: number): void {
    this.uniforms.uTime.value = timeS % 4096;
  }

  setSeaShift(x: number, z: number): void {
    this.uniforms.uSeaShift.value.set(x % 512, z % 512);
  }

  /** Hide or bring back one chunk's worth of skyline. */
  setShown([x, y]: readonly [number, number], shown: boolean): void {
    this.shownCells[y * SHOWN_CELLS + x] = shown ? 255 : 0;
    this.shown.needsUpdate = true;
  }

  /** Each piece of ground has its own cover map; the program is shared. */
  terrain(cover: Uint8Array<ArrayBuffer>, size: number, skyline: boolean): { material: THREE.Material; texture: THREE.Texture } {
    const texture = new THREE.DataTexture(cover, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    const material = patched(new THREE.MeshStandardMaterial({ roughness: 1, defines: skyline ? { SKYLINE: '' } : {} } as THREE.MeshStandardMaterialParameters), {
      key: `porto-terrain-${skyline}`,
      uniforms: { ...this.uniforms, uCover: { value: texture } },
      vertex: [
        ['#include <common>', `#include <common>\n${skyline ? 'attribute vec4 cell; uniform sampler2D uShown;' : ''}\nvarying vec2 vCover; varying vec3 vSpot;`],
        ['#include <begin_vertex>', '#include <begin_vertex>\nvCover = uv; vSpot = position;'],
        ['#include <project_vertex>', `#include <project_vertex>\n${SKYLINE_VERTEX}`],
      ],
      fragment: [
        ['#include <common>', `#include <common>\n${NOISE_GLSL}\n${GROUND_GLSL}\n${PAVING_GLSL}\nuniform sampler2D uCover; varying vec2 vCover; varying vec3 vSpot;`],
        [
          '#include <map_fragment>',
          /* glsl */ `
          vec4 cover = texture2D(uCover, vCover);
          if (cover.b > 0.5) discard;
          float large = softNoise(vSpot.xz * 0.06) * 0.6 + softNoise(vSpot.xz * 0.31) * 0.4;
          Ground soil = G_EARTH(vSpot.xz);
          #ifdef SKYLINE
            soil = blend(soil, G_SLABS(vSpot.xz), cover.a);
            soil.color *= mix(1.0, 0.62, cover.a);
          #else
            soil = blend(soil, G_SLABS(vSpot.xz), smoothstep(0.15, 0.42, cover.a));
            Ground plaza = G_CALCADA(vSpot.xz);
            plaza.color *= 0.86;
            // Basalt waves through the limestone, as on Porto's squares.
            plaza.color *= mix(vec3(1.0), vec3(0.27, 0.28, 0.3), calcadaWave(vSpot.xz));
            float paved = smoothstep(0.15, 0.42, cover.a);
            soil = blend(soil, plaza, smoothstep(0.68, 0.88, cover.a));
            soak(soil, vSpot.xz, paved);
            // Nobody paves a slope. Where the ground falls away beside a street it is a bank of earth and weeds, and where
            // it falls steeply it is held by a wall of granite blocks, laid in courses.
            float level = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
            float sloping = paved * smoothstep(0.95, 0.88, level);
            if (sloping > 0.0) {
              Ground bank = G_EARTH(vSpot.xz * 1.3);
              Ground weeds = G_GRASS(vSpot.xz);
              weeds.color *= 0.62;
              bank = blend(bank, weeds, smoothstep(0.35, 0.65, large));
              float course = vSpot.y / 0.42;
              float run = (vSpot.x + vSpot.z) * 0.7071 / 0.95 + 0.5 * mod(floor(course), 2.0);
              Ground block = G_GRANITE(vec2(run * 0.95, vSpot.y * 1.4));
              block.color *= 0.8 + 0.34 * hash12(floor(vec2(run, course)));
              vec2 gap = min(fract(vec2(run, course)), 1.0 - fract(vec2(run, course))) * vec2(0.95, 0.42);
              vec2 fine = vec2(fwidth(run) * 0.95, fwidth(course) * 0.42);
              vec2 joint = (1.0 - smoothstep(vec2(0.008), vec2(0.022) + fine, gap)) * (1.0 - smoothstep(0.05, 0.3, fine));
              block.color *= 1.0 - 0.5 * max(joint.x, joint.y);
              // Damp and moss creep up from the foot of it and down from the top.
              block.color *= mix(vec3(0.74, 0.8, 0.68), vec3(1.0), smoothstep(0.2, 0.75, softNoise(vec2(run * 0.6, vSpot.y * 0.5))));
              bank = blend(bank, block, smoothstep(0.82, 0.68, level));
              soil = blend(soil, bank, sloping);
            }
          #endif
          Ground lawn = G_GRASS(vSpot.xz);
          lawn.color *= 0.72 + 0.5 * large;
          soil = blend(soil, lawn, smoothstep(0.25, 0.7, cover.r * (0.72 + 0.5 * large)));
          Ground beach = G_SAND(vSpot.xz);
          // Wet and dark at the water's edge.
          float wet = 1.0 - smoothstep(1.62, 2.2, vSpot.y);
          beach.color *= mix(1.0, 0.62, wet);
          beach.rough = mix(beach.rough, 0.35, wet);
          soil = blend(soil, beach, smoothstep(0.2, 0.6, cover.g));
          diffuseColor.rgb = soil.color * (0.86 + 0.24 * large);`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor = soil.rough;'],
        ['#include <normal_fragment_maps>', 'normal = normalize(normal + mat3(viewMatrix) * vec3(soil.slope.x, 0.0, soil.slope.y) * 0.7);'],
      ],
    });
    return { material, texture };
  }

  dispose(): void {
    for (const material of [this.facade, this.roof, this.trim, this.surface, this.paint, this.pond, this.sea, this.stone, this.iron, this.skylineFacade, this.skylineRoof]) material.dispose();
    const { uFacadeColor, uFacadeDetail, uGroundColor, uGroundDetail } = this.uniforms;
    for (const { value } of [uFacadeColor, uFacadeDetail, uGroundColor, uGroundDetail]) value.dispose();
    this.shown.dispose();
    this.ripples.dispose();
  }

  // ---------------------------------------------------------------------- façades

  private makeFacade(skyline: boolean): THREE.Material {
    const sizes = STYLES.map((style) => `vec2(${glsl(STYLE_SPECS[style].bayM)}, ${glsl(STYLE_SPECS[style].floorM)})`).join(', ');
    return patched(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, defines: skyline ? { SKYLINE: '' } : {} } as THREE.MeshStandardMaterialParameters), {
      key: `porto-facade-${skyline}`,
      uniforms: this.uniforms,
      vertex: [
        ['#include <common>', `#include <common>\nattribute vec2 bay; attribute vec4 facade; attribute vec4 tint;\n${skyline ? 'attribute vec4 cell; uniform sampler2D uShown;' : ''}\nvarying vec2 vBay; flat varying vec4 vFacade; flat varying vec3 vTint; varying vec3 vRay; flat varying vec3 vOut;`],
        ['#include <begin_vertex>', '#include <begin_vertex>\nvBay = bay; vFacade = facade; vTint = pow(tint.rgb, vec3(2.2)); vOut = normal; vRay = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;'],
        ['#include <project_vertex>', `#include <project_vertex>\n${SKYLINE_VERTEX}`],
      ],
      fragment: [
        [
          '#include <common>',
          /* glsl */ `#include <common>
          uniform sampler2DArray uFacadeColor;
          uniform sampler2DArray uFacadeDetail;
          uniform float uNight;
          uniform float uIndoors;
          uniform vec3 uGlint;
          varying vec2 vBay; flat varying vec4 vFacade; flat varying vec3 vTint; varying vec3 vRay; flat varying vec3 vOut;
          const vec2 BAY_M[${STYLES.length}] = vec2[](${sizes});
          ${NOISE_GLSL}
          ${BALCONY_GLSL}
          /** The room behind a pane: follow the line of sight to whichever wall, floor or ceiling it meets. */
          vec3 room(vec2 f, vec2 cell, vec2 size, vec3 ray, float seed, bool shop) {
            vec3 id = vec3(hash12(cell + seed), hash12(cell * 1.7 + seed + 3.1), hash12(cell * 2.3 + seed + 7.7));
            // No two shops are as deep as each other.
            float depthM = shop ? 3.6 + 3.4 * id.x : 3.6;
            vec3 p = vec3(f * size, 0.0);
            vec3 d = normalize(ray);
            d.z = min(d.z, -0.05);
            // Looking dead straight, the side walls are never reached.
            vec3 t = vec3(abs(d.x) < 1e-3 ? 1e4 : ((d.x > 0.0 ? size.x : 0.0) - p.x) / d.x, abs(d.y) < 1e-3 ? 1e4 : ((d.y > 0.0 ? size.y : 0.0) - p.y) / d.y, -depthM / d.z);
            float hit = min(t.x, min(t.y, t.z));
            vec3 q = p + d * hit;
            float deep = -q.z / depthM;
            vec3 walls = mix(mix(vec3(0.72, 0.62, 0.48), vec3(0.55, 0.62, 0.62), id.x), vec3(0.75, 0.42, 0.3), step(0.82, id.y));
            vec3 color = walls;
            if (hit == t.y) color = d.y > 0.0 ? vec3(0.8) : shop ? mix(vec3(0.3, 0.2, 0.13), vec3(0.5, 0.48, 0.44), step(0.5, id.x)) * (0.8 + 0.2 * step(0.5, fract(q.x * 1.6 + floor(q.z * 1.6) * 0.5))) : vec3(0.34, 0.2, 0.11);
            else if (shop) {
              bool back = hit == t.z;
              vec2 w = vec2(back ? q.x / size.x : -q.z / 2.6, q.y / size.y);
              if (id.y < 0.34) {
                // A pastelaria: tiled walls, loaves on the shelves, and a lit glass counter full of pastéis.
                vec2 tile = fract(vec2(w.x * 9.0, w.y * 7.0));
                color = vec3(0.88, 0.85, 0.76) * (0.9 + 0.1 * step(0.07, tile.x) * step(0.07, tile.y));
                vec2 g = vec2(w.x * 7.0, w.y * 5.0);
                float shelf = step(0.38, w.y) * step(w.y, 0.82);
                float loaf = shelf * step(0.25, fract(g.y)) * step(fract(g.y), 0.7) * smoothstep(0.46, 0.34, abs(fract(g.x) - 0.5));
                color = mix(color, mix(vec3(0.8, 0.52, 0.2), vec3(0.52, 0.3, 0.12), hash12(floor(g) + seed)), loaf * (back ? 1.0 : 0.7));
                color = mix(color, vec3(0.34, 0.22, 0.13), shelf * step(fract(g.y), 0.1));
                if (back) {
                  vec2 c = vec2(w.x * 12.0, w.y * 9.0);
                  float cake = smoothstep(0.42, 0.3, length(fract(c) - 0.5));
                  vec3 tray = mix(vec3(1.3, 1.16, 0.86), mix(vec3(1.25, 0.82, 0.22), vec3(0.62, 0.3, 0.1), hash12(floor(c) * 1.9 + seed)), cake);
                  color = mix(color, tray * (0.75 + 0.25 * step(0.08, fract(c.y))), step(w.y, 0.33));
                  color = mix(color, vec3(0.75, 0.76, 0.78), step(abs(w.y - 0.335), 0.008));
                }
              } else if (id.y < 0.67) {
                // A garrafeira: racks of Port standing shoulder to shoulder, lit from behind.
                vec2 g = vec2(w.x * (back ? 20.0 : 14.0), w.y * 5.0);
                vec2 c = fract(g);
                float body = smoothstep(0.4, 0.3, abs(c.x - 0.5)) * step(0.1, c.y) * step(c.y, 0.6);
                float neck = smoothstep(0.17, 0.1, abs(c.x - 0.5)) * step(0.6, c.y) * step(c.y, 0.9);
                float n = hash12(floor(g) + seed);
                vec3 bottle = n < 0.5 ? vec3(0.05, 0.16, 0.05) : n < 0.82 ? vec3(0.3, 0.1, 0.02) : vec3(0.36, 0.03, 0.05);
                vec3 behind = vec3(1.25, 0.92, 0.5);
                color = mix(behind, bottle + behind * 0.1, max(body, neck));
                color = mix(color, vec3(0.86, 0.8, 0.64), body * step(0.24, c.y) * step(c.y, 0.42) * step(abs(c.x - 0.5), 0.22));
                color = mix(color, vec3(0.2, 0.12, 0.06), step(c.y, 0.08));
                // Under the racks, cases of wood.
                color = mix(color, vec3(0.42, 0.29, 0.16) * (0.75 + 0.25 * step(0.06, fract(w.x * 5.0))), step(w.y, 0.2));
              } else {
                // A café: panelled below, a mirror and a shelf of bottles behind the bar, the machine gleaming on it.
                color = mix(walls, vec3(0.27, 0.16, 0.09) * (0.8 + 0.2 * step(0.08, fract(w.x * 6.0))), step(w.y, 0.36));
                if (back) {
                  vec2 g = vec2(w.x * 16.0, (w.y - 0.5) * 9.0);
                  float bottles = step(0.5, w.y) * step(w.y, 0.83) * step(0.18, fract(g.y)) * smoothstep(0.42, 0.3, abs(fract(g.x) - 0.5));
                  color = mix(color, vec3(0.5, 0.56, 0.58) * (0.8 + 0.4 * w.y), step(0.5, w.y) * step(w.y, 0.86) * step(0.08, w.x) * step(w.x, 0.92));
                  color = mix(color, mix(vec3(0.7, 0.42, 0.12), vec3(0.2, 0.42, 0.2), hash12(floor(g) + seed)) * 0.9, bottles);
                  color = mix(color, vec3(0.3, 0.19, 0.11), step(w.y, 0.4));
                  vec2 machine = abs(vec2(w.x - (0.3 + 0.4 * id.z), w.y - 0.47)) - vec2(0.13, 0.07);
                  color = mix(color, vec3(0.78, 0.8, 0.82), step(max(machine.x, machine.y), 0.0));
                }
              }
            } else if (hit == t.z) {
              vec2 w = q.xy / size;
              {
                // A picture, and dark furniture along the wall.
                vec2 a = abs(w - vec2(0.35 + 0.3 * id.z, 0.6)) - vec2(0.13, 0.09);
                color = mix(color, vec3(0.3, 0.34, 0.4) * (0.4 + id.y), step(max(a.x, a.y), 0.0));
                color *= mix(1.0, 0.3, step(w.y, 0.22 + 0.12 * id.x) * step(0.25 * id.y, w.x) * step(w.x, 0.6 + 0.4 * id.z));
              }
            }
            bool lit = id.z < (shop ? 1.0 : 0.46);
            // A shop has its lights on in the daytime too, and brightest at the back.
            float day = uIndoors * (shop ? mix(1.0, 0.6, deep) : mix(1.0, 0.2, deep));
            vec3 lamp = vec3(1.0, 0.66, 0.34) * (lit ? 1.0 : 0.03) * (0.65 + 0.5 * deep) * (shop ? 0.9 : 0.55);
            vec3 seen = color * (vec3(day) + lamp * (uNight * 1.7 + (shop ? 0.3 : 0.0)));
            // The corners of a room are the darkest part of it.
            float nook = min(min(q.x, size.x - q.x), min(q.y, size.y - q.y));
            seen *= mix(0.5, 1.0, smoothstep(0.0, 0.55, nook + (hit == t.z ? 0.25 : 0.0)));
            if (shop) {
              // A pendant lamp hangs over the counter: the nearer the line of sight passes it, the brighter.
              vec3 bulb = vec3(size.x * 0.5, size.y * 0.7, -depthM * (0.32 + 0.3 * id.z));
              float reach = clamp(dot(bulb - p, d), 0.0, hit);
              vec3 past = p + d * reach - bulb;
              float miss = length(past);
              vec3 glow = vec3(1.0, 0.74, 0.42) * (exp(-miss * miss * 26.0) * 2.4 + exp(-miss * miss * 2.2) * 0.22);
              // Its shade is a dark cone over the bulb.
              float shade = step(0.0, past.y) * step(past.y, 0.16) * step(abs(past.x), 0.05 + (0.16 - past.y) * 1.1);
              seen = mix(seen + glow * (0.35 + uNight * 0.9), vec3(0.03), shade * 0.85);
            }
            // Lace curtains drawn part of the way.
            float drawn = shop || id.y > 0.62 ? 0.0 : 0.16 + 0.3 * id.x;
            float side = abs(f.x - 0.5);
            float folds = 0.78 + 0.22 * sin(f.x * size.x * 58.0);
            float veil = step(0.24 - drawn * 0.42, side) * step(0.001, drawn) * 0.88;
            return mix(seen, vec3(0.86, 0.83, 0.77) * folds * (uIndoors * 2.2 + (lit ? uNight * 0.32 : 0.012)), veil);
          }`,
        ],
        [
          '#include <map_fragment>',
          /* glsl */ `
          vec2 cell = floor(vBay);
          vec2 f = vBay - cell;
          float style = floor(vFacade.x + 0.5), seed = floor(vFacade.y + 0.5), floors = floor(vFacade.z + 0.5), base = floor(vFacade.w + 0.5);
          vec2 size = BAY_M[int(style)];
          float layer = style * ${glsl(STYLE_LAYERS.length)};
          bool shop = false;
          vec2 gx = dFdx(vBay), gy = dFdy(vBay);
          if (base == ${glsl(GROUND.blank)}) layer = ${glsl(COMMON.blank)};
          else if (cell.y < 0.0) layer = ${glsl(COMMON.plinth)};
          else if (cell.y >= floors) f.y = min(f.y, 0.18);
          else if (cell.y == 0.0) {
            if (base == ${glsl(GROUND.shop)}) {
              // One shop is a couple of bays wide, and next door is another with a front of its own.
              float unit = floor(cell.x / ${glsl(SHOP_BAYS)});
              layer = ${glsl(COMMON.shop)} + floor(hash12(vec2(unit * 3.7 + 1.3, seed)) * ${glsl(SHOP_LAYERS)} * 0.999);
              shop = true;
            } else if (mod(cell.x + seed, 3.0) == 0.0) layer += 2.0;
            else layer = f.y * size.y < 0.42 ? ${glsl(COMMON.plinth)} : layer + 3.0;
          } else if (hasBalcony(style, cell.y, seed)) layer += 1.0;
          vec4 skin = textureGrad(uFacadeColor, vec3(f, layer), gx, gy);
          vec4 relief = textureGrad(uFacadeDetail, vec3(f, layer), gx, gy);
          float glass = relief.a;
          vec3 east = vec3(vOut.z, 0.0, -vOut.x);
          diffuseColor.rgb = skin.rgb * mix(vec3(1.0), vTint, skin.a);
          // Weather: soot under the eaves, splash above the pavement, and no two walls alike.
          float heightM = vBay.y * size.y;
          float grime = softNoise(vec2(vBay.x * size.x * 0.7 + seed, heightM * 0.22));
          diffuseColor.rgb *= 1.0 - 0.2 * grime * (1.0 - glass);
          diffuseColor.rgb *= mix(0.66, 1.0, smoothstep(-0.1, 0.9, heightM));
          diffuseColor.rgb *= mix(1.0, 0.8, smoothstep(floors - 0.12, floors, vBay.y) * step(vBay.y, floors + 0.001));
          // Crevices: the wall is darker close around every opening, and under every sill, cornice and string course.
          float around = textureLod(uFacadeDetail, vec3(f, layer), 4.5).a;
          vec2 lean = relief.xy * 2.0 - 1.0;
          float crevice = (1.0 - glass) * (0.3 * smoothstep(0.03, 0.55, around) + 0.34 * smoothstep(0.06, 0.55, -lean.y));
          // A balcony shades the wall it stands off: darkest right under its slab.
          bool roofed = cell.y >= 0.0 && cell.y + 1.0 < floors && hasBalcony(style, cell.y + 1.0, seed);
          float under = roofed ? smoothstep(0.74, 0.99, f.y) * smoothstep(0.75, 0.42, abs(f.x - 0.5) * size.x) : 0.0;
          diffuseColor.rgb *= (1.0 - crevice) * (1.0 - 0.45 * under);
          // A shop window is glazed in wood: a transom over the door, and small panes above it.
          float mullion = 0.0;
          if (shop && glass > 0.5) {
            float transom = 1.0 - smoothstep(0.022, 0.04, abs(heightM - 2.28));
            float bars = 1.0 - smoothstep(0.016, 0.03, abs(fract(f.x * 2.0) - 0.5) * size.x * 0.5);
            mullion = max(transom, bars * step(2.28, heightM));
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), glass);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.085, 0.045), mullion);
          glass *= 1.0 - mullion;
          float shadedPane = 1.0 - 0.5 * under;`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(relief.b, 0.045, glass);'],
        [
          '#include <normal_fragment_maps>',
          /* glsl */ `
          vec3 bump = vec3(relief.xy * 2.0 - 1.0, 0.0);
          bump.z = sqrt(max(0.05, 1.0 - dot(bump.xy, bump.xy)));
          // Old panes are never quite flat.
          bump.xy = mix(bump.xy, (vec2(hash12(cell + seed), hash12(cell.yx + seed)) - 0.5) * 0.035, glass);
          normal = normalize(mat3(viewMatrix) * (east * bump.x + vec3(0.0, bump.y, 0.0) + vOut * bump.z));`,
        ],
        [
          '#include <emissivemap_fragment>',
          /* glsl */ `
          if (glass > 0.02) {
            vec3 ray = vec3(dot(vRay, east), vRay.y, dot(vRay, vOut));
            float facing = clamp(-ray.z / length(ray), 0.0, 1.0);
            // Every bay of a shop looks into the same room.
            vec2 lot = shop ? vec2(floor(cell.x / ${glsl(SHOP_BAYS)}) * 5.0, 0.0) : cell;
            vec3 inside = room(f, lot, size, ray, seed, shop) * (1.0 - pow(1.0 - facing, 4.0)) * shadedPane;
            // The pane mirrors the street: sky over a roofline that is never the same in two panes, and more of it the more askance it is seen.
            vec3 mirrored = reflect(normalize(vRay), vOut);
            float roofline = 0.1 + 0.34 * softNoise(vec2(atan(mirrored.x, mirrored.z) * 5.0 + cell.x * 0.61, seed + cell.y));
            vec3 street = mix(vec3(0.05, 0.05, 0.055), uGlint, smoothstep(roofline - 0.05, roofline + 0.05, mirrored.y)) * (1.0 - uNight * 0.93);
            float fresnel = 0.05 + 0.95 * pow(1.0 - facing, 3.0);
            totalEmissiveRadiance += (inside * (1.0 - fresnel * 0.6) + street * fresnel * 0.5) * glass;
          }`,
        ],
        ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(material.specularColor, vec3(0.13), glass);'],
      ],
    });
  }

  private makeRoof(skyline: boolean): THREE.Material {
    return patched(new THREE.MeshStandardMaterial({ roughness: 1, defines: skyline ? { SKYLINE: '' } : {} } as THREE.MeshStandardMaterialParameters), {
      key: `porto-roof-${skyline}`,
      uniforms: this.uniforms,
      vertex: [
        ['#include <common>', `#include <common>\nattribute vec2 slope; attribute vec4 roof;\n${skyline ? 'attribute vec4 cell; uniform sampler2D uShown;' : ''}\nvarying vec2 vSlope; flat varying vec2 vRoof; varying vec3 vUp;`],
        ['#include <begin_vertex>', '#include <begin_vertex>\nvSlope = slope; vRoof = roof.xy; vUp = normal;'],
        ['#include <project_vertex>', `#include <project_vertex>\n${SKYLINE_VERTEX}`],
      ],
      fragment: [
        ['#include <common>', `#include <common>\n${NOISE_GLSL}\n${GROUND_GLSL}\nvarying vec2 vSlope; flat varying vec2 vRoof; varying vec3 vUp;`],
        [
          '#include <map_fragment>',
          /* glsl */ `
          float seed = fract(vRoof.y * 0.137);
          bool clay = vRoof.x < 0.5;
          Ground cover;
          if (clay) cover = G_CLAY(vSlope);
          else cover = G_GRAVEL(vSlope);
          float age = softNoise(vSlope * 0.5 + vRoof.y);
          if (clay) cover.color *= mix(vec3(0.8, 0.74, 0.72), vec3(1.12, 1.0, 0.9), seed) * (0.78 + 0.34 * age);
          else cover.color *= mix(0.62, 1.0, seed) * (0.8 + 0.3 * age);
          // Decades of lichen and soot take the edge off the red.
          diffuseColor.rgb = clay ? mix(vec3(dot(cover.color, vec3(0.3, 0.5, 0.2))), cover.color, 0.82) : cover.color;`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor = cover.rough;'],
        [
          '#include <normal_fragment_maps>',
          /* glsl */ `
          // Eaves run level, so the slope's own axes are easy to find.
          vec3 along = abs(vUp.y) > 0.995 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(vUp.z, 0.0, -vUp.x));
          vec3 rise = normalize(cross(vUp, along));
          normal = normalize(normal + mat3(viewMatrix) * (along * cover.slope.x + rise * cover.slope.y) * 0.9);`,
        ],
      ],
    });
  }

  // ---------------------------------------------------------------------- streets

  private makeSurface(): THREE.Material {
    return patched(new THREE.MeshStandardMaterial({ roughness: 1 }), {
      key: 'porto-street',
      uniforms: this.uniforms,
      vertex: [
        ['#include <common>', '#include <common>\nattribute vec4 surface; varying vec4 vSurface; varying vec3 vSpot;'],
        ['#include <begin_vertex>', '#include <begin_vertex>\nvSurface = surface; vSpot = position;'],
      ],
      fragment: [
        ['#include <common>', `#include <common>\n${NOISE_GLSL}\n${GROUND_GLSL}\n${PAVING_GLSL}\nvarying vec4 vSurface; varying vec3 vSpot;`],
        [
          '#include <map_fragment>',
          /* glsl */ `
          float kind = floor(vSurface.w + 0.5);
          float cobbled = smoothstep(0.35, 0.65, vSurface.z);
          float large = softNoise(vSpot.xz * 0.11) * 0.6 + softNoise(vSpot.xz * 0.53) * 0.4;
          Ground top;
          if (kind == ${glsl(SURFACE.road)}) {
            Ground tar = G_ASPHALT(vSpot.xz);
            // Two worn tracks per lane, polished by tyres; oil between them, dust in the gutter.
            float lane = abs(abs(vSurface.y) - 1.65);
            float track = smoothstep(0.42, 0.1, abs(lane - 0.75));
            float oil = smoothstep(0.35, 0.0, lane) * smoothstep(0.3, 0.8, large);
            tar.color *= (0.78 + 0.42 * large) * (1.0 + 0.1 * track) * (1.0 - 0.2 * oil);
            tar.rough = clamp(tar.rough - 0.12 * track - 0.16 * oil, 0.2, 1.0);
            // Trenches dug and filled again.
            vec2 plot = floor(vSpot.xz / vec2(9.0, 7.0));
            vec2 within = fract(vSpot.xz / vec2(9.0, 7.0));
            float mended = step(0.86, hash12(plot)) * step(0.2, within.x) * step(within.x, 0.62) * step(0.3, within.y) * step(within.y, 0.72);
            tar.color *= 1.0 - 0.24 * mended;
            Ground sett = G_SETTS(vSpot.xz);
            // Granite setts in the sun are a light grey: a lane of them across a square is a change of stone, not a hole.
            sett.color *= 1.42 + 0.4 * large + 0.1 * track;
            top = blend(tar, sett, cobbled);
            float gutter = smoothstep(-0.5, -0.02, vSurface.x);
            top.color = mix(top.color, top.color * vec3(0.62, 0.58, 0.52), gutter * (1.0 - 0.55 * cobbled));
          } else if (kind == ${glsl(SURFACE.kerb)}) {
            top = G_GRANITE(vec2(vSpot.x + vSpot.z, vSpot.y * 2.0));
            top.color *= mix(0.55, 1.0, vSurface.x);
          } else {
            bool walk = kind == ${glsl(SURFACE.sidewalk)};
            Ground stone = G_CALCADA(vSpot.xz);
            stone.color *= 0.86;
            // Basalt set into the limestone: a border line along the kerb.
            float line = walk ? smoothstep(0.05, 0.03, abs(vSurface.x - 0.62)) : 0.0;
            stone.color *= mix(vec3(1.0), vec3(0.3, 0.31, 0.33), line);
            Ground slab = G_SLABS(vSpot.xz);
            top = blend(slab, stone, walk ? cobbled : smoothstep(0.3, 0.7, vSurface.z));
            top.color *= 0.76 + 0.36 * large;
            if (walk) {
              Ground kerb = G_GRANITE(vSpot.xz);
              float edge = smoothstep(0.2, 0.17, vSurface.x);
              top = blend(top, kerb, edge);
              top.color *= 1.0 - 0.45 * smoothstep(0.03, 0.0, abs(vSurface.x - 0.185));
            }
            // The shaded, splashed corner at the foot of a wall.
            top.color *= mix(0.56, 1.0, smoothstep(0.0, 0.7, vSurface.y));
          }
          if (kind != ${glsl(SURFACE.kerb)}) soak(top, vSpot.xz, kind == ${glsl(SURFACE.road)} ? 1.0 : 0.6);
          diffuseColor.rgb = top.color;`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor = top.rough;'],
        ['#include <normal_fragment_maps>', `if (kind != ${glsl(SURFACE.kerb)}) normal = normalize(normal + mat3(viewMatrix) * vec3(top.slope.x, 0.0, top.slope.y) * 0.85);`],
      ],
    });
  }

  private makePaint(): THREE.Material {
    return patched(new THREE.MeshStandardMaterial({ color: '#e6e4dc', roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), {
      key: 'porto-paint',
      uniforms: {},
      vertex: [
        ['#include <common>', '#include <common>\nvarying vec3 vSpot;'],
        ['#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;'],
      ],
      fragment: [
        ['#include <common>', `#include <common>\n${NOISE_GLSL}\nvarying vec3 vSpot;`],
        [
          '#include <map_fragment>',
          /* glsl */ `
          float worn = softNoise(vSpot.xz * 1.3) * 0.55 + softNoise(vSpot.xz * 9.0) * 0.3 + softNoise(vSpot.xz * 38.0) * 0.15;
          diffuseColor.rgb *= mix(0.42, 1.0, smoothstep(0.24, 0.46, worn));`,
        ],
      ],
    });
  }

  // -------------------------------------------------------------------- monuments

  private makeStone(): THREE.Material {
    return patched(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), {
      key: 'porto-stone',
      uniforms: this.uniforms,
      vertex: MONUMENT_VERTEX,
      fragment: [
        ['#include <common>', `#include <common>\n${NOISE_GLSL}\n${GROUND_GLSL}\n${MONUMENT_GLSL}`],
        [
          '#include <color_fragment>',
          /* glsl */ `
          vec2 face = faceOf(vSpot, vFacing);
          Ground granite = G_GRANITE(face);
          float course = floor(face.y / 0.46);
          vec2 block = vec2(face.x / 1.05 + mod(course, 2.0) * 0.5, face.y / 0.46);
          vec2 within = fract(block);
          float blur = max(fwidth(block.x), fwidth(block.y));
          vec2 gap = min(within, 1.0 - within) * vec2(1.05, 0.46);
          float joint = (1.0 - smoothstep(0.008, 0.03, min(gap.x, gap.y))) * (1.0 - smoothstep(0.1, 0.5, blur));
          float seed = hash12(floor(block) + 3.0);
          // Rain leaves long dark streaks under every ledge.
          float streak = softNoise(vec2(face.x * 1.7, face.y * 0.16)) * 0.6 + softNoise(face * 0.7) * 0.4;
          diffuseColor.rgb = vColor * granite.color * 1.9 * mix(0.84, 1.08, seed) * mix(0.62, 1.12, streak) * (1.0 - 0.5 * joint);`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor = 0.92;'],
      ],
    });
  }

  private makeIron(): THREE.Material {
    return patched(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.45 }), {
      key: 'porto-iron',
      uniforms: {},
      vertex: MONUMENT_VERTEX,
      fragment: [
        ['#include <common>', `#include <common>\n${NOISE_GLSL}\n${MONUMENT_GLSL}`],
        [
          '#include <color_fragment>',
          /* glsl */ `
          vec2 face = faceOf(vSpot, vFacing);
          float rust = smoothstep(0.62, 0.86, softNoise(face * 0.9) * 0.6 + softNoise(face * 5.0) * 0.4);
          vec2 rivet = fract(face / 0.24) - 0.5;
          float near = 1.0 - smoothstep(0.12, 0.45, max(fwidth(face.x), fwidth(face.y)) / 0.24);
          float head = smoothstep(0.17, 0.12, length(rivet)) * near;
          diffuseColor.rgb = mix(vColor, vec3(0.16, 0.075, 0.04), rust * 0.5) * mix(0.8, 1.15, softNoise(face * 0.35)) * (1.0 + head * 0.45);`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.46, 0.85, rust);'],
        ['#include <normal_fragment_maps>', 'normal = normalize(normal + (head > 0.02 ? vec3(rivet * 1.6 * head, 0.0) : vec3(0.0)));'],
      ],
    });
  }

  // ------------------------------------------------------------------------ water

  private makeWater(sea: boolean): THREE.Material {
    return patched(new THREE.MeshStandardMaterial({ color: sea ? '#12302a' : '#1f3a2b', roughness: 0.07, metalness: 0 }), {
      key: 'porto-water',
      uniforms: { uRipples: this.uniforms.uRipples, uTime: this.uniforms.uTime, uSeaShift: sea ? this.uniforms.uSeaShift : { value: new THREE.Vector2() } },
      vertex: [
        ['#include <common>', '#include <common>\nuniform vec2 uSeaShift; varying vec2 vSea; varying float vFar;'],
        ['#include <project_vertex>', '#include <project_vertex>\nvSea = (modelMatrix * vec4(position, 1.0)).xz + uSeaShift; vFar = -mvPosition.z;'],
      ],
      fragment: [
        ['#include <common>', `#include <common>\n${NOISE_GLSL}\nuniform sampler2D uRipples; uniform float uTime; varying vec2 vSea; varying float vFar;`],
        [
          '#include <map_fragment>',
          /* glsl */ `
          // The Douro carries silt: green-brown in the slack water, darker where the current runs.
          float current = softNoise(vSea * 0.011 + uTime * 0.004) * 0.6 + softNoise(vSea * 0.047 - uTime * 0.007) * 0.4;
          diffuseColor.rgb *= mix(vec3(0.72, 0.86, 0.8), vec3(1.5, 1.34, 0.98), smoothstep(0.3, 0.75, current));`,
        ],
        [
          '#include <normal_fragment_maps>',
          /* glsl */ `
          // Three fields of ripples, each turned a different way, so no row of them ever lines up with the next.
          vec2 swell = texture2D(uRipples, vSea / 46.0 + uTime * vec2(0.011, 0.006)).xy - 0.5;
          vec2 across = mat2(0.819, 0.574, -0.574, 0.819) * vSea;
          vec2 waves = mat2(0.819, -0.574, 0.574, 0.819) * (texture2D(uRipples, across / 13.7 + uTime * vec2(-0.021, 0.017)).xy - 0.5);
          vec2 skew = mat2(0.342, -0.94, 0.94, 0.342) * vSea;
          vec2 chop = mat2(0.342, 0.94, -0.94, 0.342) * (texture2D(uRipples, skew / 4.3 + uTime * vec2(0.05, -0.041)).xy - 0.5);
          float calm = 1.0 / (1.0 + vFar * 0.0022);
          // Wind lies on the river in streaks: glassy slicks between ruffled water.
          float gust = smoothstep(0.28, 0.7, softNoise(vSea * vec2(0.021, 0.006) + uTime * 0.013) * 0.7 + softNoise(vSea * 0.09) * 0.3);
          vec2 tilt = (swell * 0.3 + waves * 0.3 * mix(0.45, 1.0, gust) + chop * 0.24 * calm * gust) * mix(0.55, 1.0, calm);
          normal = normalize(mat3(viewMatrix) * vec3(tilt.x, 1.0, tilt.y));`,
        ],
        // Far waves blur together into a broad glitter; a slick is a mirror.
        ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.24, smoothstep(40.0, 900.0, vFar));'],
      ],
    });
  }
}

/** A tiling field of little waves: slopes in red and green. */
function rippleTexture(): THREE.Texture {
  const size = 256;
  const waves = Array.from({ length: 34 }, (_, i) => {
    const turn = i * 2.399963;
    const reach = 2 + (i % 17) * 0.9;
    return { fx: Math.round(Math.cos(turn) * reach), fy: Math.round(Math.sin(turn) * reach), phase: i * 1.7, height: 1 / (2 + reach) };
  });
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let sx = 0;
      let sy = 0;
      for (const { fx, fy, phase, height } of waves) {
        const c = Math.cos(((fx * x + fy * y) / size) * Math.PI * 2 + phase) * height;
        sx += fx * c;
        sy += fy * c;
      }
      const at = (y * size + x) * 4;
      data[at] = Math.max(0, Math.min(255, 127.5 + sx * 15));
      data[at + 1] = Math.max(0, Math.min(255, 127.5 + sy * 15));
      data[at + 2] = 255;
      data[at + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
