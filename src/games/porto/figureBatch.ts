/**
 * Modelled people drawn many at a time: one draw call for everybody cut from the same figure, each with their own
 * pose, read by the vertex shader from a row of a texture, and their own dyes.
 */
import * as THREE from 'three';
import { drawsLongShadows } from './atmosphere';
import { patched } from './pbrMaterials';
import { BONE_COUNT, BONE_FLOATS } from './rig';

/** How the cloth is finished, beyond its dye. */
export const STYLE = { plain: 0, stripes: 1, neon: 2, leather: 3, police: 4 } as const;

export interface Dyes {
  top: THREE.ColorRepresentation;
  bottom: THREE.ColorRepresentation;
  trim: THREE.ColorRepresentation;
  hair: THREE.ColorRepresentation;
  /** Multiply what is painted: white leaves it as it is. */
  skin?: THREE.ColorRepresentation;
  shoes?: THREE.ColorRepresentation;
  style?: number;
  /** Hair above this height is under a hat, and not drawn: metres up the figure as modelled, and where on the head (front to back) that is measured. */
  hatM?: number;
  hatAtM?: number;
}

const TEXELS = (BONE_COUNT * BONE_FLOATS) / 4;
/** Floats of pose per figure. */
export const POSE_FLOATS = BONE_COUNT * BONE_FLOATS;

const SKIN_VERTEX = /* glsl */ `
attribute vec4 skinIndex;
attribute vec4 skinWeight;
uniform highp sampler2D boneRows;
mat4 boneAt(float bone) {
  int x = int(bone + 0.5) * 3;
  vec4 a = texelFetch(boneRows, ivec2(x, gl_InstanceID), 0);
  vec4 b = texelFetch(boneRows, ivec2(x + 1, gl_InstanceID), 0);
  vec4 c = texelFetch(boneRows, ivec2(x + 2, gl_InstanceID), 0);
  return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
}
mat4 posed() {
  return skinWeight.x * boneAt(skinIndex.x) + skinWeight.y * boneAt(skinIndex.y) + skinWeight.z * boneAt(skinIndex.z) + skinWeight.w * boneAt(skinIndex.w);
}`;

const DYE_VERTEX = /* glsl */ `
attribute float region;
attribute vec4 dyeA;
attribute vec4 dyeB;
attribute float dyeC;
varying vec3 vDye;
varying vec3 vTrim;
varying vec3 vRest;
varying float vDyed;
varying float vRegion;
varying float vStyle;
varying float vHat;
vec3 dye(float packed) { return pow(vec3(floor(packed / 65536.0), mod(floor(packed / 256.0), 256.0), mod(packed, 256.0)) / 255.0, vec3(2.2)); }`;

/** Region numbers as scripts/people/human.mjs gives them: skin 0, top 1, bottom 2, shoes 3, hair 4, fixed 5, hands 6, trim 7, socks 8, brows 9. */
const DYE_CHOICE = /* glsl */ `
vRegion = region; vRest = position; vStyle = dyeB.z; vTrim = dye(dyeA.z);
// A hat sits a little lower at the back.
vHat = dyeB.w > 0.0 && region > 3.5 && region < 4.5 ? position.y - dyeB.w - (position.z - dyeC) * 0.13 : -1.0;
vDyed = (region > 0.5 && region < 2.5) || (region > 3.5 && region < 4.5) || (region > 6.5 && region < 7.5) || region > 8.5 ? 1.0 : 0.0;
vDye = region < 0.5 || (region > 5.5 && region < 6.5) ? dye(dyeB.x) : region < 1.5 ? dye(dyeA.x) : region < 2.5 ? dye(dyeA.y) : region < 3.5 ? dye(dyeB.y)
  : region < 4.5 ? dye(dyeA.w) : region < 6.5 ? vec3(1.0) : region < 7.5 ? vTrim : region < 8.5 ? vec3(1.0) : dye(dyeA.w) * 0.55;`;

const DYE_FRAGMENT = /* glsl */ `
varying vec3 vDye;
varying vec3 vTrim;
varying vec3 vRest;
varying float vDyed;
varying float vRegion;
varying float vStyle;
varying float vHat;
vec3 figureGlow = vec3(0.0);`;

/**
 * A thigh in mid-stride pushes through the front of a skirt, which has no folds to give. Bare skin between knee and hip
 * is weighed as if it were a hand further off than it is, so the cloth over it always wins; where nothing covers it, it shows.
 */
const UNDER_CLOTH = /* glsl */ `
float thigh = region < 0.5 ? smoothstep(0.42, 0.5, position.y) * (1.0 - smoothstep(0.98, 1.06, position.y)) * step(abs(position.x), 0.3) : 0.0;
if (thigh > 0.0) {
  vec4 deeper = projectionMatrix * vec4(mvPosition.xyz * (1.0 + 0.09 * thigh / max(length(mvPosition.xyz), 0.2)), 1.0);
  gl_Position.z = deeper.z / deeper.w * gl_Position.w;
}`;

/** Dyed cloth is painted grey with its plain tone at one half: sRGB 0.5 is 0.214 once it is light. */
const DYE_MAP = /* glsl */ `
if (vHat > 0.0) discard;
vec4 painted = texture2D(map, vMapUv);
float shade = min(painted.g / 0.214, 1.55);
vec3 worn = vDyed > 0.5 ? vDye * shade : painted.rgb * vDye;
bool top = vRegion > 0.5 && vRegion < 1.5;
if (vStyle > 0.5 && vStyle < 1.5 && top && abs(vRest.x) < 0.2) {
  // The jersey: upright stripes on the body, plain sleeves.
  float stripe = smoothstep(0.42, 0.5, abs(fract(vRest.x * 10.5 + 0.5) - 0.5) * 2.0);
  worn = mix(worn, vTrim * shade, stripe);
} else if (vStyle > 1.5 && vStyle < 2.5 && vDyed > 0.5 && vRegion < 2.5) {
  // Piping that glows: two hoops round the chest, a band on each arm and a line down each leg.
  float hoop = top ? max(smoothstep(0.011, 0.007, abs(vRest.y - 1.33)), smoothstep(0.011, 0.007, abs(vRest.y - 1.13))) * step(abs(vRest.x), 0.21)
    + smoothstep(0.011, 0.007, abs(abs(vRest.x) - 0.47 + (1.42 - vRest.y) * 0.9)) * step(0.23, abs(vRest.x)) : smoothstep(0.012, 0.008, abs(vRest.z + 0.012)) * step(0.1, abs(vRest.x)) * step(vRest.y, 0.86);
  figureGlow = (top && abs(vRest.y - 1.13) < 0.02 && abs(vRest.x) < 0.21 ? vec3(1.0, 0.57, 0.07) : vTrim) * min(1.0, hoop) * 1.6;
  worn *= 1.0 - min(1.0, hoop);
} else if (vStyle > 3.5 && top && abs(vRest.x) < 0.19 && vRest.y > 0.98) {
  // The yellow vest over the uniform, with its two silver bands.
  float band = max(smoothstep(0.03, 0.024, abs(vRest.y - 1.08)), smoothstep(0.03, 0.024, abs(vRest.y - 1.24)));
  worn = mix(vec3(0.62, 0.86, 0.06), vec3(0.72, 0.75, 0.78), band) * shade;
}
diffuseColor = vec4(worn, painted.a);`;

const DYE_ROUGHNESS = /* glsl */ `
float roughnessFactor = vRegion < 0.5 || (vRegion > 5.5 && vRegion < 6.5) ? 0.58 : vRegion > 2.5 && vRegion < 4.5 ? 0.5 : vStyle > 2.5 && vStyle < 3.5 && vRegion < 1.5 ? 0.36 : roughness;`;

/**
 * Skin lets light through at its edges and cloth has a nap that catches it: neither is paint. Where a body turns away
 * from the eye, lit skin warms towards red and lit cloth lifts a little.
 */
export const FIGURE_EDGE = /* glsl */ `
float figureEdge = pow(1.0 - saturate(dot(normal, geometryViewDir)), 3.0);
vec3 figureLit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
bool figureSkin = vRegion < 0.5 || (vRegion > 5.5 && vRegion < 6.5);
outgoingLight += figureSkin ? figureLit * vec3(0.55, 0.16, 0.1) * figureEdge * 0.9 : vRegion < 2.5 ? figureLit * figureEdge * 0.35 : vec3(0.0);
#include <opaque_fragment>`;

export class FigureBatch {
  readonly mesh: THREE.InstancedMesh;
  /** `POSE_FLOATS` numbers for each figure, in the order `Skeleton.pose` writes them. */
  readonly poses: Float32Array;
  private readonly rows: THREE.DataTexture;
  private readonly dyeA: THREE.InstancedBufferAttribute;
  private readonly dyeB: THREE.InstancedBufferAttribute;
  private readonly dyeC: THREE.InstancedBufferAttribute;
  private readonly tint = new THREE.Color();

  constructor(geometry: THREE.BufferGeometry, sheet: THREE.Texture, size: number, { shadows = true }: { shadows?: boolean } = {}) {
    this.poses = new Float32Array(size * POSE_FLOATS);
    this.rows = new THREE.DataTexture(this.poses, TEXELS, size, THREE.RGBAFormat, THREE.FloatType);
    this.rows.minFilter = this.rows.magFilter = THREE.NearestFilter;
    this.rows.needsUpdate = true;
    // The cut of the cloth is shared; who wears which colour is this batch's own.
    const own = new THREE.BufferGeometry();
    own.setIndex(geometry.index);
    for (const [name, attribute] of Object.entries(geometry.attributes)) own.setAttribute(name, attribute);
    this.dyeA = new THREE.InstancedBufferAttribute(new Float32Array(size * 4), 4);
    this.dyeB = new THREE.InstancedBufferAttribute(new Float32Array(size * 4), 4);
    own.setAttribute('dyeA', this.dyeA);
    own.setAttribute('dyeB', this.dyeB);
    this.dyeC = new THREE.InstancedBufferAttribute(new Float32Array(size), 1);
    own.setAttribute('dyeC', this.dyeC);
    const uniforms = { boneRows: { value: this.rows } };
    const material = patched(new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.9, alphaTest: 0.42 }), {
      key: 'porto-figure',
      uniforms,
      vertex: [
        ['#include <common>', `#include <common>\n${SKIN_VERTEX}\n${DYE_VERTEX}`],
        ['#include <skinbase_vertex>', 'mat4 figureBone = posed();'],
        ['#include <skinnormal_vertex>', 'objectNormal = mat3(figureBone) * objectNormal;'],
        ['#include <skinning_vertex>', `transformed = (figureBone * vec4(transformed, 1.0)).xyz;\n${DYE_CHOICE}`],
        ['#include <project_vertex>', `#include <project_vertex>\n${UNDER_CLOTH}`],
      ],
      fragment: [
        ['#include <common>', `#include <common>\n${DYE_FRAGMENT}`],
        ['#include <map_fragment>', DYE_MAP],
        ['#include <roughnessmap_fragment>', DYE_ROUGHNESS],
        ['#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += figureGlow;'],
        ['#include <opaque_fragment>', FIGURE_EDGE],
      ],
    });
    this.mesh = new THREE.InstancedMesh(own, material, size);
    this.mesh.customDepthMaterial = patched(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), {
      key: 'porto-figure-depth',
      uniforms,
      vertex: [
        ['#include <common>', `#include <common>\n${SKIN_VERTEX}`],
        ['#include <skinbase_vertex>', 'mat4 figureBone = posed();'],
        ['#include <skinning_vertex>', 'transformed = (figureBone * vec4(transformed, 1.0)).xyz;'],
      ],
    });
    this.mesh.castShadow = shadows;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    // The long shadows are drawn only now and then: somebody walking would leave theirs behind.
    let shown = 0;
    this.mesh.onBeforeShadow = (_renderer, _object, _camera, eye) => {
      shown = this.mesh.count;
      if (drawsLongShadows(eye)) this.mesh.count = 0;
    };
    this.mesh.onAfterShadow = () => {
      this.mesh.count = shown;
    };
  }

  get size(): number {
    return this.mesh.instanceMatrix.count;
  }

  dress(i: number, { top, bottom, trim, hair, skin = '#ffffff', shoes = '#ffffff', style = STYLE.plain, hatM = 0, hatAtM = 0 }: Dyes): void {
    const pack = (colour: THREE.ColorRepresentation): number => this.tint.set(colour).getHex();
    this.dyeA.setXYZW(i, pack(top), pack(bottom), pack(trim), pack(hair));
    this.dyeB.setXYZW(i, pack(skin), pack(shoes), style, hatM);
    this.dyeC.setX(i, hatAtM);
    this.dyeA.needsUpdate = this.dyeB.needsUpdate = this.dyeC.needsUpdate = true;
  }

  /** Show the first `count` figures as they are now posed and placed. */
  show(count: number): void {
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    if (count === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.rows.needsUpdate = true;
  }

  /** Frees what is this batch's own; the figure's cut and its painting belong to `People`. */
  dispose(): void {
    this.mesh.removeFromParent();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.customDepthMaterial?.dispose();
    // The cut of the figure is shared with others: only this batch's own dyes go.
    const own = this.mesh.geometry;
    own.setIndex(null);
    for (const name of Object.keys(own.attributes)) if (!name.startsWith('dye')) own.deleteAttribute(name);
    own.dispose();
    this.rows.dispose();
    this.mesh.dispose();
  }
}
