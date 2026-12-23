/** The crowd in one draw call: whole people, each dressed their own way, with every joint bent in the vertex shader. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { arm, backpack, collar, crossStrap, ear, flatCap, hand, head, jacket, leg, longHair, neck, nose, seat, shoe, shortHair, shoulderStraps, sideBag, skirt } from './anatomy';
import { drawsLongShadows } from './atmosphere';
import { halo } from './decals';
import { FABRIC_GLSL } from './fabric';
import { BODY, tumblePose, walkPose, type Joints } from './gait';
import { disposeTree } from './geometry';
import type { Walker } from './pedestrians';
import { patched } from './pbrMaterials';

const DEG = Math.PI / 180;

/** What a part hangs from. */
const LIMB = { trunk: 0, head: 1, leftLeg: 2, rightLeg: 3, leftFoot: 4, rightFoot: 5, leftArm: 6, rightArm: 7, skirt: 8 } as const;
/** What it is made of. */
const STUFF = { skin: 0, top: 1, legs: 2, hair: 3, shoes: 4, bag: 5, sole: 6, forearm: 7, shin: 8, face: 9, cap: 10 } as const;
/** Which wardrobe choice shows it; 0 is everybody. */
const PIECE = { always: 0, coat: 1, skirt: 2, trousers: 3, shortHair: 4, longHair: 5, cap: 6, cropped: 7, backpack: 8, sideBag: 9 } as const;

/** What people in Porto wear on a mild day: navy, stone, wool and washed cotton, and one good colour among them. */
const TOPS = ['#2b3648', '#4a4f55', '#6b5b4b', '#34383f', '#7d8287', '#50604f', '#8b7a62', '#6a3f42', '#3f5873', '#a89c88', '#39414a', '#8a6a52', '#b9b2a4', '#3f5150'] as const;
const LEGS = ['#2c3648', '#38455a', '#2f3238', '#5b5243', '#454b52', '#7a705d', '#33302d', '#3a475a'] as const;
const SHIRTS = ['#d9d5cb', '#b8c4cf', '#e6e2d8', '#8f9aa5', '#c9b79c', '#38404c', '#9a6a5c'] as const;
const SKINS = ['#d7a681', '#c18d67', '#e2b896', '#a06e4b', '#cc9a75', '#74492f'] as const;
const HAIRS = ['#1a1411', '#33231a', '#4e3524', '#241b17', '#8c8780', '#6f5236', '#b9b4ab'] as const;
const BAGS = ['#3a2c22', '#24272c', '#6b4a30', '#3d4a45', '#6b443c'] as const;

function figure(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, limb: number, stuff: number, piece: number = PIECE.always): void => {
    const count = geometry.getAttribute('position').count;
    if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, i) => i));
    geometry.deleteAttribute('uv');
    geometry.setAttribute('part', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => [limb, stuff, piece][i % 3]!), 3));
    parts.push(geometry);
  };
  const { hipM, neckM, shoulderM, shoulderWidthM, hipWidthM, ankleM } = BODY;

  // Trunk
  add(jacket(16).translate(0, hipM, 0), LIMB.trunk, STUFF.top);
  add(seat(14).translate(0, hipM, 0), LIMB.trunk, STUFF.legs, PIECE.trousers);
  add(collar(12).translate(0, hipM, 0), LIMB.trunk, STUFF.top);
  add(skirt(0.13, -0.34, 0.16, 0.215, 14).translate(0, hipM, 0), LIMB.skirt, STUFF.top, PIECE.coat);
  add(skirt(0.09, -0.44, 0.15, 0.188, 14).translate(0, hipM, 0), LIMB.skirt, STUFF.legs, PIECE.skirt);
  add(backpack().translate(0, hipM, 0), LIMB.trunk, STUFF.bag, PIECE.backpack);
  for (const band of shoulderStraps()) add(band.translate(0, hipM, 0), LIMB.trunk, STUFF.bag, PIECE.backpack);
  add(sideBag().translate(0, hipM, 0), LIMB.trunk, STUFF.bag, PIECE.sideBag);
  add(crossStrap().translate(0, hipM, 0), LIMB.trunk, STUFF.bag, PIECE.sideBag);

  // Head
  const above = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => geometry.translate(0, neckM, 0);
  add(above(neck(10)), LIMB.head, STUFF.skin);
  add(above(head(16)), LIMB.head, STUFF.face);
  add(above(nose()), LIMB.head, STUFF.skin);
  for (const side of [1, -1]) add(above(ear(side)), LIMB.head, STUFF.skin);
  add(above(shortHair(16)), LIMB.head, STUFF.hair, PIECE.shortHair);
  add(above(longHair(16)), LIMB.head, STUFF.hair, PIECE.longHair);
  add(above(shortHair(14).scale(0.93, 0.985, 0.94)), LIMB.head, STUFF.hair, PIECE.cropped);
  add(above(shortHair(14).scale(0.93, 0.93, 0.94)), LIMB.head, STUFF.hair, PIECE.cap);
  add(above(flatCap(16)), LIMB.head, STUFF.cap, PIECE.cap);

  for (const side of [1, -1] as const) {
    const [legs, foot, sleeve] = side === 1 ? [LIMB.leftLeg, LIMB.leftFoot, LIMB.leftArm] : [LIMB.rightLeg, LIMB.rightFoot, LIMB.rightArm];
    const atHip = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => geometry.translate(side * hipWidthM, hipM, 0);
    const atShoulder = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => geometry.translate(side * shoulderWidthM, shoulderM, 0);
    add(atHip(leg('trouser', 0.03, -0.83, 11)), legs, STUFF.legs, PIECE.trousers);
    add(atHip(leg('bare', -0.02, -0.86, 10)), legs, STUFF.shin, PIECE.skirt);
    const [upper, sole] = shoe(-ankleM, 12);
    add(upper.translate(side * hipWidthM, ankleM, 0), foot, STUFF.shoes);
    add(sole.translate(side * hipWidthM, ankleM, 0), foot, STUFF.sole);
    add(atShoulder(arm(side, 'sleeve', 0.041, -0.24, 10)), sleeve, STUFF.top);
    add(atShoulder(arm(side, 'sleeve', -0.24, -0.515, 10)), sleeve, STUFF.forearm);
    for (const piece of hand(side, 7)) add(piece.translate(side * shoulderWidthM, shoulderM - BODY.upperArmM - BODY.forearmM - 0.01, 0), sleeve, STUFF.skin);
  }
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

const f = (value: number): string => value.toFixed(4);

/** Forward kinematics: the far joint first, then each one nearer the body, every bend spread over a hand's width of cloth. */
const POSE_VERTEX = /* glsl */ `
attribute vec3 part;
attribute vec4 legPose, armPose, trunkPose, footPose, kit;
void turnX(inout vec3 p, inout vec3 n, float y, float z, float angle) {
  float s = sin(angle), c = cos(angle);
  p = vec3(p.x, y + (p.y - y) * c - (p.z - z) * s, z + (p.y - y) * s + (p.z - z) * c);
  n = vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c);
}
bool chosen(float bit) { return mod(floor(kit.x / bit), 2.0) > 0.5; }
bool worn() {
  float piece = part.z;
  float hair = mod(floor(kit.x / 16.0), 4.0), bag = mod(floor(kit.x / 64.0), 4.0);
  if (piece < 0.5) return true;
  if (piece < 1.5) return chosen(1.0);
  if (piece < 2.5) return chosen(2.0);
  if (piece < 3.5) return !chosen(2.0);
  if (piece < 7.5) return abs(hair - (piece - 4.0)) < 0.5;
  return abs(bag - (piece - 7.0)) < 0.5;
}
void posed(inout vec3 p, inout vec3 n) {
  if (!worn()) { p = vec3(0.0, 1.0, 0.0); return; }
  float limb = part.x;
  vec3 rest = p;
  if (chosen(256.0)) {
    // Narrower across the shoulders, wider at the hips.
    if (limb > 5.5 && limb < 7.5) p.x -= sign(rest.x) * 0.016;
    else if (limb < 0.5 || limb > 7.5) p.x *= 1.04 - 0.13 * smoothstep(0.95, 1.12, rest.y) + 0.03 * smoothstep(1.12, 1.4, rest.y);
  }
  if (limb > 7.5 || (limb < 0.5 && rest.y < ${f(BODY.hipM + 0.05)})) {
    // Cloth is carried along by whichever thigh is under it, and hangs where the leg moves away from it.
    float thigh = mix(legPose.z, legPose.x, smoothstep(-0.07, 0.07, rest.x));
    float carried = thigh * rest.z < 0.0 ? 1.0 : 0.45;
    turnX(p, n, ${f(BODY.hipM)}, 0.0, thigh * mix(0.7, carried, smoothstep(0.0, 0.05, abs(rest.z))) * smoothstep(${f(BODY.hipM + 0.05)}, ${f(BODY.hipM - 0.07)}, rest.y));
  } else if (limb > 1.5 && limb < 5.5) {
    bool left = mod(limb, 2.0) < 0.5;
    vec2 bend = left ? legPose.xy : legPose.zw;
    bool foot = limb > 3.5;
    if (foot) turnX(p, n, ${f(BODY.ankleM)}, 0.0, left ? footPose.x : footPose.y);
    float knee = foot ? 1.0 : smoothstep(${f(BODY.hipM - BODY.thighM + 0.075)}, ${f(BODY.hipM - BODY.thighM - 0.075)}, rest.y);
    turnX(p, n, ${f(BODY.hipM - BODY.thighM)}, 0.0, bend.y * knee);
    turnX(p, n, ${f(BODY.hipM)}, 0.0, bend.x * smoothstep(${f(BODY.hipM + 0.05)}, ${f(BODY.hipM - 0.07)}, rest.y));
  } else {
    if (limb > 5.5) {
      bool left = limb < 6.5;
      float side = left ? 1.0 : -1.0;
      vec2 bend = left ? armPose.xy : armPose.zw;
      float elbow = smoothstep(${f(BODY.shoulderM - BODY.upperArmM + 0.055)}, ${f(BODY.shoulderM - BODY.upperArmM - 0.055)}, rest.y);
      turnX(p, n, ${f(BODY.shoulderM - BODY.upperArmM)}, 0.0, bend.y * elbow);
      turnX(p, n, ${f(BODY.shoulderM)}, 0.0, bend.x);
      float s = sin(side * trunkPose.w), c = cos(side * trunkPose.w);
      vec2 hung = p.xy - vec2(side * ${f(BODY.shoulderWidthM)}, ${f(BODY.shoulderM)});
      p.xy = vec2(side * ${f(BODY.shoulderWidthM)}, ${f(BODY.shoulderM)}) + vec2(hung.x * c - hung.y * s, hung.x * s + hung.y * c);
      n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c);
    }
    if (limb > 0.5 && limb < 1.5) turnX(p, n, ${f(BODY.neckM)}, 0.0, footPose.w * smoothstep(${f(BODY.neckM - 0.04)}, ${f(BODY.neckM + 0.06)}, rest.y));
    float chest = limb > 0.5 ? 1.0 : smoothstep(${f(BODY.hipM + 0.02)}, ${f(BODY.hipM + 0.3)}, rest.y);
    // The shoulders turn with each stride; the eyes stay on the way ahead.
    float turned = trunkPose.z * (limb > 0.5 && limb < 1.5 ? 0.15 : chest);
    float s = sin(turned), c = cos(turned);
    p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s);
    n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s);
    turnX(p, n, ${f(BODY.hipM + 0.05)}, 0.0, trunkPose.y * chest);
  }
  p.x += footPose.z * smoothstep(0.1, 0.9, rest.y);
  p.y += trunkPose.x;
}`;

/** Faces, shirt fronts, buttons, belts and the lie of the cloth, painted from where each point is on the body. */
const WEAR_FRAGMENT = /* glsl */ `
varying vec3 vRest; varying vec3 vWear; varying vec3 vShirt; varying vec3 vHair;
varying float vStuff; varying float vOpen; varying float vSeed; varying float vBeard;
${FABRIC_GLSL}
vec3 dressed() {
  vec3 colour = vWear;
  vec3 at = vRest;
  float across = abs(at.x);
  if (vStuff > 8.5 && vStuff < 9.5) {
    // The face, from the neck joint up.
    float up = at.y - ${f(BODY.neckM)};
    if (at.z > 0.04) {
      float eye = length(vec2((across - 0.031) / 0.0128, (up - 0.147) / 0.0058));
      float iris = length(vec2(across - 0.031, up - 0.147)) / 0.0058;
      colour = mix(colour, colour * 0.72, smoothstep(2.2, 1.0, eye) * 0.7);
      colour = mix(colour, vec3(0.4, 0.385, 0.365), smoothstep(1.1, 0.85, eye));
      colour = mix(colour, vec3(0.035, 0.024, 0.018), smoothstep(1.15, 0.85, iris) * step(eye, 1.05));
      float brow = smoothstep(0.0048, 0.0026, abs(up - 0.1665 + (across - 0.03) * (across - 0.03) * 5.0)) * smoothstep(0.012, 0.017, across) * smoothstep(0.05, 0.044, across);
      colour = mix(colour, vHair, brow * 0.85);
      float lips = length(vec2(at.x / 0.0245, (up - 0.0705) / 0.0062));
      colour = mix(colour, colour * vec3(0.78, 0.5, 0.48), smoothstep(1.1, 0.7, lips));
      colour *= 1.0 - 0.45 * smoothstep(0.0016, 0.0004, abs(up - 0.0708)) * step(across, 0.022);
    }
    float jaw = smoothstep(0.1, 0.075, up + max(0.0, 0.05 - at.z) * -0.6) * smoothstep(-0.02, 0.03, at.z);
    colour = mix(colour, vHair, jaw * vBeard);
    return colour * (0.95 + 0.1 * drift(at * 60.0));
  }
  if (vStuff < 0.5) return colour;
  if (vStuff > 2.5 && vStuff < 3.5) return colour * (0.72 + 0.5 * drift(vec3(at.x * 130.0, at.y * 14.0, at.z * 130.0)));
  bool top = vStuff < 1.5, legs = vStuff < 2.5 && !top;
  float folds = folded(at, vSeed);
  colour *= woven(at, folds);
  if (top && at.z > 0.03 && across < 0.13 && at.y < ${f(BODY.hipM + 0.545)}) {
    if (vOpen > 0.5) {
      float gap = 0.012 + 0.058 * smoothstep(1.12, 1.45, at.y);
      float edge = across - gap;
      if (edge < 0.0) colour = vShirt * (0.86 + 0.24 * folds);
      else colour *= 1.0 - 0.5 * smoothstep(0.007, 0.0, edge) + 0.16 * smoothstep(0.004, 0.012, edge) * smoothstep(0.045, 0.035, edge) * step(1.2, at.y);
    } else {
      colour *= 1.0 - 0.45 * smoothstep(0.0035, 0.001, abs(at.x));
      float button = length(vec2(at.x - 0.013, mod(at.y, 0.095) - 0.047));
      colour = mix(colour, colour * 0.35, smoothstep(0.0075, 0.0055, button));
    }
    // Pocket flaps
    colour *= 1.0 - 0.35 * step(abs(at.y - 1.045), 0.004) * step(abs(across - 0.1), 0.045);
  }
  if (legs) {
    colour *= 1.0 - 0.3 * smoothstep(0.004, 0.0, abs(at.y - 0.118));
    colour *= 0.94 + 0.12 * smoothstep(0.0, 0.05, abs(across - ${f(BODY.hipWidthM)}));
  }
  return colour;
}`;

/** The dark patch under somebody's feet, which the sun's own shadow does not give them in the shade of a house. */
export function contactShadow(): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const material = new THREE.MeshBasicMaterial({ map: halo(0.55), color: '#0b0a10', transparent: true, opacity: 0.68, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.12).rotateX(-Math.PI / 2).translate(0, 0.012, 0.03), material);
}

export class CrowdMesh {
  readonly mesh: THREE.InstancedMesh;
  private readonly shades: THREE.InstancedMesh;
  private readonly pose: Record<'legPose' | 'armPose' | 'trunkPose' | 'footPose', THREE.InstancedBufferAttribute>;
  /** Four packed colours: top, legs, skin, hair. */
  private readonly palette: THREE.InstancedBufferAttribute;
  /** Choices as bits, then shirt and bag colours, then the wearer's seed. */
  private readonly kit: THREE.InstancedBufferAttribute;
  private readonly dressed: number[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly pelvis = new THREE.Vector3();

  constructor(size: number) {
    const geometry = figure();
    const attribute = (): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(size * 4), 4);
    const live = (): THREE.InstancedBufferAttribute => attribute().setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.pose = { legPose: live(), armPose: live(), trunkPose: live(), footPose: live() };
    this.palette = attribute();
    this.kit = attribute();
    for (const [name, values] of Object.entries({ ...this.pose, palette: this.palette, kit: this.kit })) geometry.setAttribute(name, values);

    const material = patched(new THREE.MeshStandardMaterial({ roughness: 0.88 }), {
      key: 'porto-crowd',
      uniforms: {},
      vertex: [
        [
          '#include <common>',
          `#include <common>\n${POSE_VERTEX}
attribute vec4 palette;
varying vec3 vRest; varying vec3 vWear; varying vec3 vShirt; varying vec3 vHair;
varying float vStuff; varying float vOpen; varying float vSeed; varying float vBeard;
vec3 dye(float packed) { return pow(vec3(floor(packed / 65536.0), mod(floor(packed / 256.0), 256.0), mod(packed, 256.0)) / 255.0, vec3(2.2)); }`,
        ],
        ['#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 bodyPoint = position; posed(bodyPoint, objectNormal);'],
        [
          '#include <begin_vertex>',
          `vec3 transformed = bodyPoint;
vRest = position; vStuff = part.y; vSeed = kit.w;
vOpen = chosen(4.0) ? 1.0 : 0.0;
vHair = dye(palette.w); vShirt = dye(kit.y);
vBeard = fract(kit.w * 17.3) < 0.5 ? 0.0 : smoothstep(0.35, 1.0, fract(kit.w * 7.7)) * 0.8;
vec3 skinTone = dye(palette.z), top = dye(palette.x), bag = dye(kit.z);
vWear = vStuff < 0.5 || (vStuff > 8.5 && vStuff < 9.5) ? skinTone : vStuff < 1.5 ? top : vStuff < 2.5 ? dye(palette.y) : vStuff < 3.5 ? vHair
  : vStuff < 4.5 ? mix(vec3(0.02, 0.018, 0.017), vec3(0.42), step(0.72, fract(kit.w * 5.3))) : vStuff < 5.5 ? bag : vStuff < 6.5 ? mix(vec3(0.03), vec3(0.6), step(0.55, fract(kit.w * 5.3)))
  : vStuff < 7.5 ? (chosen(8.0) ? skinTone : top) : vStuff < 8.5 ? (fract(kit.w * 9.1) < 0.5 ? skinTone * 0.92 : vec3(0.02, 0.019, 0.022)) : top * 0.62;
// Bare arms are skin, not cloth.
if ((vStuff > 6.5 && vStuff < 7.5 && chosen(8.0)) || (vStuff > 7.5 && vStuff < 8.5)) vStuff = 0.0;`,
        ],
      ],
      fragment: [
        ['#include <common>', `#include <common>\n${WEAR_FRAGMENT}`],
        ['#include <color_fragment>', 'diffuseColor.rgb = dressed();'],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor = roughness; if (vStuff < 0.5 || (vStuff > 8.5 && vStuff < 9.5)) roughnessFactor = 0.62; else if (vStuff > 2.5 && vStuff < 5.5) roughnessFactor = 0.55;'],
      ],
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, size);
    this.mesh.customDepthMaterial = patched(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), {
      key: 'porto-crowd-depth',
      uniforms: {},
      vertex: [['#include <common>', `#include <common>\n${POSE_VERTEX}`], ['#include <begin_vertex>', 'vec3 transformed = position, facing = vec3(0.0); posed(transformed, facing);']],
    });
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    const shade = contactShadow();
    this.shades = new THREE.InstancedMesh(shade.geometry, shade.material, size);
    this.shades.frustumCulled = false;
    this.mesh.add(this.shades);
    this.mesh.onBeforeShadow = (_renderer, _object, _camera, eye) => {
      if (drawsLongShadows(eye)) this.mesh.count = 0;
    };
    this.mesh.onAfterShadow = () => {
      this.mesh.count = this.shades.count;
    };
  }

  update(walkers: readonly Walker[], place: (at: Walker['at'], elevationM: number, out: THREE.Vector3) => void): void {
    const { mesh, dummy, dressed, pelvis } = this;
    const count = Math.min(walkers.length, mesh.instanceMatrix.count);
    for (let i = 0; i < count; i += 1) {
      const walker = walkers[i]!;
      if (dressed[i] !== walker.id) this.dress(i, walker);
      const { tall, wide } = buildOf(walker.seed);
      place(walker.at, walker.elevationM, dummy.position);
      dummy.rotation.set(0, Math.PI - walker.headingDeg * DEG, 0, 'YXZ');
      dummy.scale.set(tall * wide, tall, tall * (0.5 + wide / 2));
      dummy.updateMatrix();
      this.shades.setMatrixAt(i, dummy.matrix);
      let joints: Joints;
      if (walker.fall) {
        const tumble = tumblePose(walker.fall.ageS);
        joints = { ...tumble.joints, rise: 0 };
        dummy.rotation.x = tumble.tipped * (Math.PI / 2) * (walker.fall.forwards ? 1 : -1);
        // They tip over about the pelvis, not the soles.
        pelvis.set(0, BODY.hipM * tall, 0).applyEuler(dummy.rotation);
        dummy.position.add(pelvis.negate());
        dummy.position.y += tumble.hipM * tall;
      } else {
        joints = walkPose(walker.stride, walker.speedMs);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      this.bend(i, joints);
    }
    mesh.count = this.shades.count = count;
    mesh.instanceMatrix.needsUpdate = this.shades.instanceMatrix.needsUpdate = true;
    for (const attribute of Object.values(this.pose)) attribute.needsUpdate = true;
  }

  private bend(i: number, { thighs, shins, feet, arms, forearms, rise, lean, twist, spread, sway }: Joints): void {
    const { legPose, armPose, trunkPose, footPose } = this.pose;
    legPose.setXYZW(i, thighs[0], shins[0], thighs[1], shins[1]);
    armPose.setXYZW(i, arms[0], forearms[0], arms[1], forearms[1]);
    trunkPose.setXYZW(i, rise, lean, twist, spread);
    // Eyes stay level while the chest leans.
    footPose.setXYZW(i, feet[0], feet[1], sway, -lean * 0.7);
  }

  private dress(i: number, { id, seed }: Walker): void {
    const roll = (salt: number): number => (seed * salt) % 1;
    const pick = (list: readonly string[], salt: number): number => Number.parseInt(list[Math.floor(roll(salt) * list.length)]!.slice(1), 16);
    const { woman } = buildOf(seed);
    const coat = roll(137.3) < 0.34;
    const skirted = woman && roll(83.9) < 0.34;
    const open = roll(59.1) < 0.55;
    const bareArms = !coat && !open && roll(29.7) < 0.45;
    const hair = woman ? (roll(67.7) < 0.72 ? 1 : 0) : roll(67.7) < 0.17 ? 2 : roll(67.7) < 0.34 ? 3 : 0;
    const bag = woman ? (roll(43.3) < 0.5 ? 2 : roll(43.3) < 0.6 ? 1 : 0) : roll(43.3) < 0.24 ? 1 : roll(43.3) < 0.36 ? 2 : 0;
    this.palette.setXYZW(i, pick(TOPS, 91.7), pick(LEGS, 57.3), pick(SKINS, 33.1), pick(HAIRS, 71.9));
    this.kit.setXYZW(i, Number(coat) + 2 * Number(skirted) + 4 * Number(open) + 8 * Number(bareArms) + 16 * hair + 64 * bag + 256 * Number(woman), pick(SHIRTS, 47.1), pick(BAGS, 23.7), seed);
    this.palette.needsUpdate = true;
    this.kit.needsUpdate = true;
    this.dressed[i] = id;
  }

  dispose(): void {
    disposeTree(this.mesh);
    this.mesh.customDepthMaterial?.dispose();
    this.mesh.dispose();
    this.shades.dispose();
  }
}

/** Height and girth, as shares of the pattern everybody is cut from. */
function buildOf(seed: number): { woman: boolean; tall: number; wide: number } {
  const woman = (seed * 17.3) % 1 < 0.5;
  const tall = (woman ? 0.915 : 0.975) + ((seed * 13.7) % 1) * 0.075;
  return { woman, tall, wide: (woman ? 0.9 : 0.97) + ((seed * 31.9) % 1) * 0.11 };
}
