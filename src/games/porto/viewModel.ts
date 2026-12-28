/**
 * What someone on foot sees of themselves through their own eyes: two forearms in the sleeves of what they are wearing,
 * hands closed round a pistol, a machine pistol or the pulse emitter. The weapon floats at the hip with the breath and the
 * stride, comes up until its sights sit on the middle of the picture, kicks, cycles its slide, throws its brass and
 * lights the wall beside it.
 *
 * Everything hangs from the camera, in the camera's own metres: +x to the right, +y up, −z ahead.
 */
import * as THREE from 'three';
import { GeoBatch, capsule, disposeTree, ellipsoid } from './geometry';
import { damp } from './geoPhysics';
import { patched } from './pbrMaterials';
import type { GearId, Look } from './types';
import { getOutfit } from './wardrobe';

type Vec3 = readonly [number, number, number];
export type Firearm = Exclude<GearId, 'unarmed'>;

const SKIN = '#b88364';
const SKIN_SHADE = '#99694f';
const SKIN_DEEP = '#ad7a5c';
const NAIL = '#d8b5a0';
const STEEL = '#565d67';
const STEEL_WORN = '#737a85';
const POLYMER = '#282b30';
const BLACK = '#07080a';
const DOT = '#e8e6da';
const PULSE = '#47e4ff';

interface Hold {
  /** Where the web of the firing hand rests while the weapon is carried, and how it is turned: pitch, yaw, roll. */
  hip: Vec3;
  hipTurn: Vec3;
  /** How far ahead of the eye the same point sits once the sights are up. */
  eyeM: number;
  /** The tops of the sights above that point: the line the eye looks along. */
  sightM: number;
  /** Rear and front sight, along the barrel. */
  sightsZ: readonly [rear: number, front: number];
  /** A shot shoves the weapon this far back and tips its mouth this far up, in radians. */
  kickM: number;
  kickRad: number;
  /** How far the slide or bolt travels, how long going back and how long coming home. */
  slideM: number;
  slideS: readonly [back: number, home: number];
  /** The mouth of the barrel and the port the brass leaves by. */
  muzzle: Vec3;
  port: Vec3 | null;
}

export const HOLDS: Record<Firearm, Hold> = {
  pistol: { hip: [0.104, -0.13, -0.37], hipTurn: [0.02, 0.06, -0.05], eyeM: 0.33, sightM: 0.058, sightsZ: [0.022, -0.152], kickM: 0.034, kickRad: 0.11, slideM: 0.032, slideS: [0.022, 0.06], muzzle: [0, 0.034, -0.168], port: [0.02, 0.044, -0.058] },
  smg: { hip: [0.112, -0.152, -0.37], hipTurn: [0.02, 0.07, -0.06], eyeM: 0.28, sightM: 0.085, sightsZ: [0.02, -0.2], kickM: 0.016, kickRad: 0.035, slideM: 0.026, slideS: [0.016, 0.034], muzzle: [0, 0.03, -0.325], port: [0.024, 0.042, -0.06] },
  emp: { hip: [0.118, -0.16, -0.37], hipTurn: [0.02, 0.07, -0.06], eyeM: 0.28, sightM: 0.104, sightsZ: [0.0, -0.11], kickM: 0.05, kickRad: 0.07, slideM: 0, slideS: [0.02, 0.05], muzzle: [0, 0.03, -0.37], port: null },
};

/** The stride that rocks the hands: the same beat the figure walks to. Radians per metre. */
const STRIDE = 3.4;
const FLASH_S = 0.05;
const KICK_FADE = 16;

export interface HandsInput {
  gear: Firearm;
  /** 0..1: how far the weapon has come up to the eye. */
  aim: number;
  /** Seconds since the last shot; anything large when there was none. */
  sinceShotS: number;
  speedMs: number;
  distanceM: number;
  timeS: number;
  /** 0..1 through a change of magazine; 0 when the weapon is ready. */
  reloading: number;
  /** Rounds left in the magazine: a pistol fired dry holds its slide open. */
  rounds: number;
}

export interface HandsPose {
  at: Vec3;
  /** Pitch (mouth up), yaw (mouth to the left) and roll, in radians. */
  turn: Vec3;
  /** How far back the slide or bolt is. */
  slideM: number;
  /** 0..1: the burst at the mouth of the barrel. */
  flash: number;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
const mix = (from: number, to: number, t: number): number => from + (to - from) * t;
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Where the slide is, this long after a shot: thrown back, then carried home by its spring. */
export function slideAt(gear: Firearm, sinceShotS: number, rounds: number): number {
  const { slideM, slideS: [back, home] } = HOLDS[gear];
  if (slideM === 0 || sinceShotS < 0) return 0;
  if (sinceShotS < back) return slideM * (sinceShotS / back);
  // The last round leaves a pistol's slide locked open on an empty magazine.
  if (gear === 'pistol' && rounds <= 0 && Number.isFinite(sinceShotS)) return slideM;
  if (sinceShotS < back + home) return slideM * (1 - (sinceShotS - back) / home);
  return 0;
}

/**
 * Where the weapon is held and how it is turned.
 * At the hip it sits low and to the right, rocking with the breath and the stride. Up at the eye it is all but still and
 * its two sights lie on the line straight out of the middle of the picture.
 */
export function handsPose({ gear, aim, sinceShotS, speedMs, distanceM, timeS, reloading, rounds }: HandsInput): HandsPose {
  const hold = HOLDS[gear];
  const up = smooth(clamp01(aim));
  // How much the weapon floats: at the eye it is braced, and a fifth of what it was.
  const loose = 1 - 0.8 * up;
  const stride = clamp01(Math.abs(speedMs) / 3) * loose;
  const beat = distanceM * STRIDE;
  const breath = Math.sin(timeS * 1.65) * loose;
  const kick = sinceShotS >= 0 && sinceShotS < 0.5 ? Math.exp(-sinceShotS * KICK_FADE) : 0;
  const braced = 1 - 0.4 * up;
  // A change of magazine: the weapon drops out of the eye-line, rolls its well towards the other hand, and comes back.
  const dip = Math.sin(Math.PI * clamp01(reloading));
  return {
    at: [
      mix(hold.hip[0], 0, up) + Math.sin(beat) * 0.011 * stride - dip * 0.03,
      mix(hold.hip[1], -hold.sightM, up) - Math.abs(Math.cos(beat)) * 0.013 * stride + breath * 0.0032 + kick * 0.005 * braced - dip * 0.13,
      mix(hold.hip[2], -hold.eyeM, up) + kick * hold.kickM * braced + dip * 0.03,
    ],
    turn: [
      hold.hipTurn[0] * (1 - up) + kick * hold.kickRad * braced + breath * 0.004 - dip * 0.3,
      hold.hipTurn[1] * (1 - up) + Math.sin(beat * 0.5) * 0.012 * stride,
      hold.hipTurn[2] * (1 - up) + Math.sin(beat) * 0.02 * stride + dip * 0.55,
    ],
    slideM: slideAt(gear, sinceShotS, rounds),
    flash: sinceShotS >= 0 && sinceShotS < FLASH_S ? 1 - sinceShotS / FLASH_S : 0,
  };
}

/** The two sights of a weapon held like this, in the camera's metres: rear, then front. */
export function sightLine(gear: Firearm, pose: HandsPose): readonly [Vec3, Vec3] {
  const { sightM, sightsZ } = HOLDS[gear];
  const frame = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pose.turn[0], pose.turn[1], pose.turn[2], 'YXZ')).setPosition(...pose.at);
  const [rear, front] = sightsZ.map((z) => new THREE.Vector3(0, sightM, z).applyMatrix4(frame).toArray());
  return [rear as unknown as Vec3, front as unknown as Vec3];
}

const CASING_LIFE_S = 0.55;

/** A spent case, this long out of the port: flung up and to the right, tumbling, falling. Metres from the port. */
export function casingAt(ageS: number, odd: number): { offset: Vec3; spin: number } | null {
  if (ageS < 0 || ageS >= CASING_LIFE_S) return null;
  const [vx, vy, vz] = [1.25 + odd * 0.7, 1.1 + odd * 0.5, 0.25 - odd * 0.3];
  return { offset: [vx * ageS, vy * ageS - 4.9 * ageS * ageS, vz * ageS], spin: ageS * (26 + odd * 14) };
}

// ------------------------------------------------------------------------------------------------------------ modelling

/**
 * Hands seen from a hand's breadth away are not one colour. Where skin turns away from the eye it falls into the shade
 * of the finger beside it, and what light does reach it there comes back warm, through the flesh; a sleeve only lifts.
 */
export const HAND_SKIN = /* glsl */ `
float handFacing = saturate(dot(normal, geometryViewDir));
vec3 handLit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
outgoingLight *= mix(0.34, 1.0, smoothstep(0.02, 0.78, handFacing));
outgoingLight += handLit * vec3(0.5, 0.14, 0.08) * pow(1.0 - handFacing, 2.0) * 0.7;
#include <opaque_fragment>`;
export const HAND_CLOTH = /* glsl */ `
float sleeveFacing = saturate(dot(normal, geometryViewDir));
outgoingLight *= mix(0.74, 1.0, smoothstep(0.0, 0.5, sleeveFacing));
outgoingLight += (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * pow(1.0 - sleeveFacing, 3.0) * 0.3;
#include <opaque_fragment>`;
/**
 * Blued steel and moulded polymer are dark, but neither is a hole in the picture: turned edge on to the eye they give
 * back the sky, and that sheen along a slide or a rail is what says metal.
 */
export const GUN_SHEEN = /* glsl */ `
float gunFacing = saturate(dot(normal, geometryViewDir));
outgoingLight += (reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular) * (0.6 + 5.0 * pow(1.0 - gunFacing, 3.0));
#include <opaque_fragment>`;

/** A finger: knuckle to tip through its joints, each bone a little slimmer than the last and a shade apart from it, so the joints read. */
function finger(b: GeoBatch, joints: readonly Vec3[], radius: number, color = SKIN): void {
  for (let k = 0; k + 1 < joints.length; k += 1) b.add('skin', capsule(joints[k]!, joints[k + 1]!, radius * (1 - k * 0.07), 8), [0, 0, 0], shade(color, k % 2 === 0 ? 1 : 0.93));
}

interface Grasp {
  /** +1 the right hand, its palm on the right of what it holds; −1 the left. */
  side: 1 | -1;
  /** The middle of the thing held, level with the first knuckle. */
  at: Vec3;
  /** Half its width, and half its length front to back. */
  half: number;
  depth: number;
  /** The first finger lies along the frame to the trigger, or closes with the others. */
  index: 'trigger' | 'closed';
  /** This hand closes over the other rather than round the grip itself: its heel lies along the side and its thumb forward under the other's. */
  over?: boolean;
  /** Where the forearm goes: the elbow, far out of the picture. */
  elbow: Vec3;
  sleeve: string;
}

/**
 * A hand closed round a grip, and the forearm behind it. Four fingers come round the front from the palm's side, the
 * thumb lies forward along the other; the heel of the hand fills the back strap.
 */
function grasp(b: GeoBatch, { side: s, at: [gx, gy, gz], half, depth, index, over = false, elbow, sleeve }: Grasp): void {
  const out = half + 0.012;
  // The back of the hand, and the heel: behind the grip, or along the side of the hand it closes over.
  b.add('skin', ellipsoid(0.015, 0.044, 0.041, 16), [gx + s * (out + 0.003), gy - 0.04, gz + 0.006], SKIN);
  if (over) b.add('skin', ellipsoid(0.016, 0.042, 0.026, 14), [gx + s * half * 0.74, gy - 0.042, gz + depth * 0.62], SKIN);
  else b.add('skin', ellipsoid(0.024, 0.044, 0.02, 14), [gx + s * 0.01, gy - 0.036, gz + depth + 0.008], SKIN);
  // Knuckles: a ridge where the fingers leave the hand.
  for (let k = 0; k < 4; k += 1) b.add('skin', ellipsoid(0.0115, 0.0105, 0.012, 10), [gx + s * (out + 0.006), gy - 0.007 - k * 0.0212, gz - depth * 0.55], SKIN_SHADE);
  const closed = index === 'closed' ? [0, 1, 2, 3] : [1, 2, 3];
  for (const k of closed) {
    const y = gy - 0.007 - k * 0.0212;
    // The little finger is shorter and tucks in under the others.
    const reach = k === 3 ? 0.8 : 1;
    finger(b, [
      [gx + s * (out + 0.004), y, gz - depth * 0.5],
      [gx + s * (half + 0.007), y - 0.002, gz - depth - 0.007],
      [gx - s * half * 0.45 * reach, y - 0.005, gz - depth - 0.012],
      [gx - s * (half + 0.005) * reach, y - 0.008, gz - depth + 0.012],
    ], k === 3 ? 0.0088 : 0.0098, k % 2 === 0 ? SKIN : SKIN_DEEP);
  }
  if (index === 'trigger') {
    // Straight along the frame and bent in to the trigger: its tip is the only part of the hand ahead of the guard.
    const tip: Vec3 = [gx + s * 0.003, gy - 0.014, gz - depth - 0.05];
    finger(b, [[gx + s * (out + 0.004), gy - 0.006, gz - depth * 0.5], [gx + s * (half + 0.006), gy - 0.009, gz - depth - 0.03], tip], 0.0102);
    b.add('skin', ellipsoid(0.0062, 0.003, 0.0072, 8), [tip[0] + s * 0.004, tip[1] + 0.007, tip[2] + 0.004], NAIL);
  }
  // The thumb: out of the web behind the grip and forward along the far side; or, over another hand, forward along its own.
  const thumbTip: Vec3 = over ? [gx + s * (out - 0.011), gy + 0.015, gz - depth - 0.014] : [gx - s * (half + 0.01), gy + 0.008, gz - depth - 0.006];
  const thumbRoot: readonly Vec3[] = over
    ? [[gx + s * (out - 0.003), gy + 0.003, gz + depth * 0.55], [gx + s * (out + 0.002), gy + 0.011, gz - depth * 0.25]]
    : [[gx + s * 0.006, gy + 0.006, gz + depth + 0.006], [gx - s * (half + 0.009), gy + 0.008, gz + depth * 0.45]];
  finger(b, [...thumbRoot, thumbTip], 0.0116);
  b.add('skin', ellipsoid(0.0068, 0.003, 0.0082, 8), [thumbTip[0], thumbTip[1] + 0.0092, thumbTip[2] - 0.001], NAIL);
  // Wrist, the cuff, and the sleeve away to the elbow.
  const wrist: Vec3 = over ? [gx + s * out * 0.86, gy - 0.07, gz + depth + 0.058] : [gx + s * 0.02, gy - 0.068, gz + depth + 0.07];
  const along = new THREE.Vector3(elbow[0] - wrist[0], elbow[1] - wrist[1], elbow[2] - wrist[2]).normalize();
  const on = (m: number): Vec3 => [wrist[0] + along.x * m, wrist[1] + along.y * m, wrist[2] + along.z * m];
  const heel: Vec3 = over ? [gx + s * half * 0.78, gy - 0.047, gz + depth * 0.66] : [gx + s * 0.012, gy - 0.045, gz + depth + 0.016];
  b.add('skin', capsule(heel, on(0.035), 0.0275, 12), [0, 0, 0], SKIN);
  b.add('cloth', capsule(on(0.02), on(0.05), 0.039, 14), [0, 0, 0], shade(sleeve, 0.78));
  b.add('cloth', capsule(on(0.04), on(0.2), 0.041, 14), [0, 0, 0], sleeve);
  b.add('cloth', capsule(on(0.18), elbow, 0.05, 14), [0, 0, 0], sleeve);
}

/** A bar of one section from end to end: the outline is given looking along it from behind, anticlockwise. */
function bar(outline: readonly (readonly [x: number, y: number])[], backZ: number, frontZ: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: backZ - frontZ, bevelEnabled: false }).translate(0, 0, frontZ);
}

function shade(color: string, factor: number): string {
  return `#${new THREE.Color(color).multiplyScalar(factor).getHexString()}`;
}

/** The grip every one of them shares: raked back, chequered, with the guard and the trigger ahead of it. */
function pistolGrip(b: GeoBatch, wide: number): void {
  b.add('polymer', new THREE.BoxGeometry(wide, 0.112, 0.046), [0, -0.052, 0.021], POLYMER, [-0.2, 0, 0]);
  // Chequering: fine ribs across both flanks.
  for (let k = 0; k < 7; k += 1) for (const s of [-1, 1]) b.add('polymer', new THREE.BoxGeometry(0.0015, 0.004, 0.034), [s * (wide / 2), -0.024 - k * 0.011, 0.016 + k * 0.0022], '#0c0d10', [-0.2, 0, 0]);
  b.add('steel', new THREE.BoxGeometry(wide + 0.003, 0.008, 0.052), [0, -0.108, 0.033], STEEL, [-0.2, 0, 0]);
  // Trigger guard and trigger.
  b.box('polymer', [0.009, 0.0045, 0.05], [0, -0.034, -0.04], POLYMER);
  b.add('polymer', new THREE.BoxGeometry(0.009, 0.032, 0.0045), [0, -0.02, -0.066], POLYMER, [0.25, 0, 0]);
  b.add('steel', new THREE.BoxGeometry(0.0055, 0.02, 0.005), [0, -0.016, -0.04], STEEL_WORN, [-0.3, 0, 0]);
}

/** Notch and post: the three white dots that line up when the weapon is at the eye. */
function sights(b: GeoBatch, gear: Firearm, tall: number, gap: number): void {
  const { sightM, sightsZ: [rear, front] } = HOLDS[gear];
  for (const s of [-1, 1]) {
    b.box('steel', [0.0055, tall, 0.007], [s * gap, sightM - tall / 2, rear], BLACK);
    b.box('glow', [0.0026, 0.0026, 0.0006], [s * gap, sightM - 0.0026, rear + 0.0037], DOT);
  }
  b.box('steel', [gap * 2 + 0.0055, tall * 0.45, 0.007], [0, sightM - tall * 0.775, rear], BLACK);
  b.box('steel', [0.0042, tall, 0.007], [0, sightM - tall / 2, front], BLACK);
  b.box('glow', [0.0026, 0.0026, 0.0006], [0, sightM - 0.0026, front + 0.0037], DOT);
}

interface Built {
  /** Bolted together: frame, hands, sleeves. */
  fixed: GeoBatch;
  /** What a shot throws back: the slide, or the bolt and its handle. */
  moving: GeoBatch;
}

function pistol(sleeve: string): Built {
  const fixed = new GeoBatch();
  const moving = new GeoBatch();
  // A service nine: polymer frame with a rail under the barrel.
  fixed.box('polymer', [0.0285, 0.024, 0.165], [0, 0.007, -0.072], POLYMER);
  fixed.box('polymer', [0.024, 0.012, 0.052], [0, -0.008, -0.128], '#0d0e11');
  for (let k = 0; k < 3; k += 1) fixed.box('polymer', [0.026, 0.003, 0.004], [0, -0.014, -0.11 - k * 0.014], BLACK);
  fixed.box('steel', [0.004, 0.006, 0.018], [-0.0155, 0.012, -0.03], STEEL_WORN);
  fixed.cylinder('steel', [0.0045, 0.0045, 0.03], [0, 0.011, -0.146], STEEL_WORN, 8, [Math.PI / 2, 0, 0]);
  pistolGrip(fixed, 0.03);
  // The slide: steel, bevelled along the top, serrated at the back, the barrel showing through its port.
  moving.add('steel', bar([[-0.01475, 0.019], [0.01475, 0.019], [0.01475, 0.043], [0.0098, 0.052], [-0.0098, 0.052], [-0.01475, 0.043]], 0.03, -0.16), [0, 0, 0], STEEL);
  // The back plate, and the striker's end in the middle of it.
  moving.box('polymer', [0.022, 0.02, 0.0012], [0, 0.034, 0.0302], POLYMER);
  moving.cylinder('steel', [0.0026, 0.0026, 0.0012], [0, 0.036, 0.0312], STEEL_WORN, 10, [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 7; k += 1) moving.box('polymer', [0.0302, 0.021, 0.003], [0, 0.033, 0.022 - k * 0.0068], BLACK);
  moving.box('steel', [0.0036, 0.009, 0.04], [0.0133, 0.038, -0.058], '#8a8f96');
  moving.box('polymer', [0.013, 0.0012, 0.042], [0.0034, 0.0522, -0.058], BLACK);
  moving.cylinder('polymer', [0.0068, 0.0068, 0.004], [0, 0.034, -0.1605], BLACK, 12, [Math.PI / 2, 0, 0]);
  moving.cylinder('steel', [0.0094, 0.0094, 0.003], [0, 0.034, -0.1598], STEEL_WORN, 12, [Math.PI / 2, 0, 0]);
  sights(moving, 'pistol', 0.0085, 0.0078);
  grasp(fixed, { side: 1, at: [0, -0.012, 0.014], half: 0.015, depth: 0.023, index: 'trigger', elbow: [0.13, -0.27, 0.52], sleeve });
  // The other hand closes over the first from the left, thumb forward under the slide.
  grasp(fixed, { side: -1, at: [-0.003, -0.026, 0.008], half: 0.029, depth: 0.037, index: 'closed', over: true, elbow: [-0.3, -0.3, 0.4], sleeve });
  return { fixed, moving };
}

function smg(sleeve: string): Built {
  const fixed = new GeoBatch();
  const moving = new GeoBatch();
  // A compact machine pistol: a receiver bevelled along the top, a rail on it, a stick magazine ahead of the guard.
  fixed.add('steel', bar([[-0.021, 0.001], [0.021, 0.001], [0.021, 0.047], [0.0135, 0.059], [-0.0135, 0.059], [-0.021, 0.047]], 0.0405, -0.2245), [0, 0, 0], STEEL);
  fixed.box('polymer', [0.024, 0.008, 0.2], [0, 0.063, -0.09], BLACK);
  for (let k = 0; k < 10; k += 1) fixed.box('steel', [0.026, 0.0045, 0.008], [0, 0.0692, -0.002 - k * 0.0195], STEEL_WORN);
  fixed.box('polymer', [0.047, 0.052, 0.112], [0, 0.021, -0.176], POLYMER);
  for (let k = 0; k < 4; k += 1) for (const s of [-1, 1]) fixed.box('polymer', [0.002, 0.012, 0.018], [s * 0.0238, 0.03, -0.14 - k * 0.026], BLACK);
  fixed.cylinder('steel', [0.0175, 0.0175, 0.07], [0, 0.03, -0.262], STEEL, 16, [Math.PI / 2, 0, 0]);
  fixed.cylinder('steel', [0.0215, 0.0215, 0.034], [0, 0.03, -0.308], STEEL_WORN, 16, [Math.PI / 2, 0, 0]);
  fixed.cylinder('polymer', [0.0095, 0.0095, 0.004], [0, 0.03, -0.3255], BLACK, 12, [Math.PI / 2, 0, 0]);
  fixed.add('polymer', new THREE.BoxGeometry(0.027, 0.16, 0.036), [0, -0.085, -0.108], '#0e0f12', [0.1, 0, 0]);
  fixed.add('steel', new THREE.BoxGeometry(0.03, 0.008, 0.04), [0, -0.166, -0.116], STEEL, [0.1, 0, 0]);
  fixed.box('polymer', [0.031, 0.082, 0.031], [0, -0.046, -0.196], POLYMER);
  // The end cap, with the loop a sling clips to.
  fixed.box('polymer', [0.036, 0.046, 0.006], [0, 0.027, 0.0435], POLYMER);
  fixed.add('steel', new THREE.TorusGeometry(0.0075, 0.0017, 6, 14), [0, 0.012, 0.0505], STEEL_WORN, [0, Math.PI / 2, 0]);
  fixed.box('polymer', [0.0015, 0.014, 0.036], [0.0214, 0.042, -0.06], BLACK);
  pistolGrip(fixed, 0.031);
  // Hooded front sight.
  fixed.add('steel', new THREE.TorusGeometry(0.0105, 0.0022, 6, 18), [0, HOLDS.smg.sightM - 0.004, HOLDS.smg.sightsZ[1]], STEEL);
  sights(fixed, 'smg', 0.016, 0.0092);
  // The bolt, seen through the port, and its handle on the left.
  moving.box('steel', [0.002, 0.012, 0.03], [0.0212, 0.042, -0.064], '#9a9fa6');
  moving.cylinder('steel', [0.0055, 0.0055, 0.026], [-0.033, 0.046, -0.15], STEEL_WORN, 10, [0, 0, Math.PI / 2]);
  moving.add('steel', ellipsoid(0.008, 0.008, 0.008, 10), [-0.047, 0.046, -0.15], STEEL_WORN);
  grasp(fixed, { side: 1, at: [0, -0.012, 0.014], half: 0.0155, depth: 0.023, index: 'trigger', elbow: [0.12, -0.26, 0.5], sleeve });
  grasp(fixed, { side: -1, at: [0, -0.03, -0.196], half: 0.0155, depth: 0.0155, index: 'closed', elbow: [-0.32, -0.27, 0.28], sleeve });
  return { fixed, moving };
}

function emp(sleeve: string): Built {
  const fixed = new GeoBatch();
  const moving = new GeoBatch();
  // A pulse emitter: capacitor block and coils round a ceramic barrel, a dish at its mouth.
  fixed.box('steel', [0.06, 0.066, 0.205], [0, 0.03, -0.072], '#343941');
  fixed.box('polymer', [0.05, 0.03, 0.135], [0, 0.076, -0.05], '#16181b');
  for (let k = 0; k < 4; k += 1) fixed.box('glow', [0.03, 0.004, 0.018], [0, 0.0925, -0.006 - k * 0.028], PULSE);
  for (const s of [-1, 1]) fixed.box('glow', [0.0012, 0.006, 0.12], [s * 0.0304, 0.045, -0.07], PULSE);
  fixed.cylinder('steel', [0.03, 0.03, 0.175], [0, 0.03, -0.258], '#c9ced4', 18, [Math.PI / 2, 0, 0]);
  for (const z of [-0.2, -0.245, -0.29]) fixed.add('glow', new THREE.TorusGeometry(0.036, 0.0068, 8, 24), [0, 0.03, z], PULSE);
  fixed.add('steel', new THREE.CylinderGeometry(0.056, 0.03, 0.03, 20, 1, true).rotateX(-Math.PI / 2), [0, 0.03, -0.357], '#2b2f35');
  fixed.add('glow', ellipsoid(0.022, 0.022, 0.012, 12), [0, 0.03, -0.35], '#bff6ff');
  fixed.box('polymer', [0.031, 0.08, 0.031], [0, -0.042, -0.176], POLYMER);
  fixed.box('steel', [0.05, 0.05, 0.012], [0, 0.03, 0.036], '#3a4048');
  pistolGrip(fixed, 0.031);
  sights(fixed, 'emp', 0.012, 0.011);
  grasp(fixed, { side: 1, at: [0, -0.012, 0.014], half: 0.0155, depth: 0.023, index: 'trigger', elbow: [0.12, -0.26, 0.5], sleeve });
  grasp(fixed, { side: -1, at: [0, -0.028, -0.176], half: 0.0155, depth: 0.0155, index: 'closed', elbow: [-0.32, -0.27, 0.3], sleeve });
  return { fixed, moving };
}

const BUILDERS: Record<Firearm, (sleeve: string) => Built> = { pistol, smg, emp };

/** The burst at the muzzle: a star of flame seen end on, bright at its heart and gone at its points. */
function flashStar(): THREE.BufferGeometry {
  const points = 7;
  const positions: number[] = [];
  const colors: number[] = [];
  const put = (x: number, y: number, z: number, glow: number): void => {
    positions.push(x, y, z);
    colors.push(glow, glow, glow);
  };
  for (let k = 0; k < points * 2; k += 1) {
    const [a, b] = [(k / (points * 2)) * Math.PI * 2, ((k + 1) / (points * 2)) * Math.PI * 2];
    const [ra, rb] = [k % 2 === 0 ? 1 : 0.42, k % 2 === 0 ? 0.42 : 1];
    put(0, 0, 0, 1);
    put(Math.cos(a) * ra, Math.sin(a) * ra, 0, 0);
    put(Math.cos(b) * rb, Math.sin(b) * rb, 0, 0);
  }
  // Seen from the side it is a tongue along the barrel: two blades crossed on its line.
  for (const turn of [0, Math.PI / 2]) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (const side of [-1, 1]) {
      put(0, 0, 0.1, 1);
      put(c * 0.36 * side, s * 0.36 * side, -0.5, 0.25);
      put(0, 0, -1.9, 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

export interface ViewState {
  /** Is the picture taken from the eyes of someone on foot? */
  shown: boolean;
  gear: GearId;
  look: Look;
  aiming: boolean;
  sinceShotS: number;
  speedMs: number;
  distanceM: number;
  timeS: number;
  reloading: number;
  rounds: number;
  /** 0..1 */
  night: number;
}

const CASINGS = 5;

export class ViewModel {
  /** Hangs from the camera. */
  readonly group = new THREE.Group();
  /** Lights the street for the length of a shot. It is always there, dark, so no shader is rebuilt when it fires. */
  readonly lamp = new THREE.PointLight('#ffd9a0', 0, 14, 1.6);
  private readonly held = new THREE.Group();
  private readonly materials: Record<string, THREE.Material> = {
    skin: patched(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56 }), { key: 'porto-hand-skin', uniforms: {}, fragment: [['#include <opaque_fragment>', HAND_SKIN]] }),
    cloth: patched(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }), { key: 'porto-hand-cloth', uniforms: {}, fragment: [['#include <opaque_fragment>', HAND_CLOTH]] }),
    steel: patched(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.6 }), { key: 'porto-gun-steel', uniforms: {}, fragment: [['#include <opaque_fragment>', GUN_SHEEN]] }),
    polymer: patched(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 }), { key: 'porto-gun-polymer', uniforms: {}, fragment: [['#include <opaque_fragment>', GUN_SHEEN]] }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  private readonly flash = new THREE.Mesh(flashStar(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false }));
  private readonly brass = new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.28, metalness: 1 });
  private readonly casings: { mesh: THREE.Mesh; ageS: number; odd: number; from: THREE.Vector3 }[] = [];
  private moving: THREE.Group | null = null;
  private built = '';
  private aim = 0;
  private lastShotS = Infinity;
  private shots = 0;

  constructor() {
    const shell = new THREE.CylinderGeometry(0.0048, 0.0048, 0.019, 8).rotateX(Math.PI / 2);
    for (let k = 0; k < CASINGS; k += 1) {
      const mesh = new THREE.Mesh(shell, this.brass);
      mesh.visible = false;
      this.casings.push({ mesh, ageS: Infinity, odd: 0, from: new THREE.Vector3() });
      this.group.add(mesh);
    }
    this.flash.visible = false;
    this.flash.renderOrder = 4;
    this.held.add(this.flash, this.lamp);
    this.group.add(this.held);
    this.group.visible = false;
  }

  /** How far the weapon has come up to the eye: 0 at the hip, 1 on the sights. */
  get raised(): number {
    return this.aim;
  }

  update(state: ViewState, dt: number): void {
    const { gear, look } = state;
    if (!state.shown || gear === 'unarmed') {
      this.group.visible = false;
      this.lamp.intensity = 0;
      this.aim = 0;
      return;
    }
    this.group.visible = true;
    const sleeve = look.topColor ?? getOutfit(look.outfit).top;
    const key = `${gear}/${sleeve}`;
    if (key !== this.built) {
      this.built = key;
      this.build(gear, sleeve);
    }
    this.aim = dt > 0 ? damp(this.aim, state.aiming ? 1 : 0, 13, dt) : state.aiming ? 1 : 0;
    const pose = handsPose({ gear, aim: this.aim, sinceShotS: state.sinceShotS, speedMs: state.speedMs, distanceM: state.distanceM, timeS: state.timeS, reloading: state.reloading, rounds: state.rounds });
    this.held.position.set(...pose.at);
    this.held.rotation.set(pose.turn[0], pose.turn[1], pose.turn[2], 'YXZ');
    if (this.moving) this.moving.position.z = pose.slideM;

    const hold = HOLDS[gear];
    const pulse = gear === 'emp';
    // A new shot: the clock since the last one has just gone back to nothing.
    if (state.sinceShotS < this.lastShotS && state.sinceShotS < 0.2) {
      this.shots += 1;
      if (hold.port) this.eject(hold.port);
    }
    this.lastShotS = state.sinceShotS;
    this.flash.visible = pose.flash > 0;
    if (this.flash.visible) {
      // No two alike: each turns about the barrel and is a little longer or shorter than the last.
      const odd = ((this.shots * 0.6180339887) % 1 + 1) % 1;
      const size = (pulse ? 0.085 : gear === 'smg' ? 0.05 : 0.06) * (0.8 + odd * 0.5) * (0.55 + pose.flash * 0.45);
      this.flash.position.set(hold.muzzle[0], hold.muzzle[1], hold.muzzle[2] - 0.012);
      this.flash.rotation.z = odd * Math.PI * 2;
      this.flash.scale.set(size, size, size * (0.75 + odd * 0.5));
      (this.flash.material as THREE.MeshBasicMaterial).color.set(pulse ? '#7fe9ff' : '#ffd08a');
    }
    this.lamp.position.set(hold.muzzle[0], hold.muzzle[1] + 0.03, hold.muzzle[2] - 0.25);
    this.lamp.color.set(pulse ? '#7fe9ff' : '#ffd9a0');
    // By day a muzzle flash barely shows on a wall; after dark it is the brightest thing in the street.
    this.lamp.intensity = pose.flash * (pulse ? 26 : 14) * (0.35 + state.night * 0.65);
    (this.materials.glow as THREE.MeshBasicMaterial).color.setScalar(pulse ? 0.75 + 0.25 * Math.sin(state.timeS * 9) + pose.flash : 1);

    for (const casing of this.casings) {
      casing.ageS += dt;
      const flight = casingAt(casing.ageS, casing.odd);
      casing.mesh.visible = flight !== null;
      if (!flight) continue;
      casing.mesh.position.set(casing.from.x + flight.offset[0], casing.from.y + flight.offset[1], casing.from.z + flight.offset[2]);
      casing.mesh.rotation.set(flight.spin, flight.spin * 0.7, 0);
    }
  }

  private eject(port: Vec3): void {
    const casing = this.casings[this.shots % CASINGS];
    if (!casing) return;
    this.held.updateMatrix();
    casing.from.set(...port).applyMatrix4(this.held.matrix);
    casing.ageS = 0;
    casing.odd = ((this.shots * 0.7548776662) % 1 + 1) % 1;
  }

  private build(gear: Firearm, sleeve: string): void {
    for (const child of [...this.held.children]) {
      if (child === this.flash || child === this.lamp) continue;
      // The materials are the next weapon's too: only the shapes go.
      child.traverse((node) => (node as Partial<THREE.Mesh>).geometry?.dispose());
      child.removeFromParent();
    }
    const { fixed, moving } = BUILDERS[gear](sleeve);
    this.moving = moving.build(this.materials);
    const body = fixed.build(this.materials);
    for (const mesh of [...body.children, ...this.moving.children]) {
      // Close enough to the lens that its own shadow would fall across the whole street: it takes shade and casts none.
      mesh.receiveShadow = true;
      mesh.castShadow = false;
    }
    this.held.add(body, this.moving);
  }

  dispose(): void {
    disposeTree(this.held);
    for (const material of [...Object.values(this.materials), this.brass, this.flash.material as THREE.Material]) material.dispose();
    this.casings[0]?.mesh.geometry.dispose();
    this.group.clear();
  }
}
