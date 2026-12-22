/** The player's articulated body, dressed in whatever the wardrobe says, plus still figures for other riders. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { stripes } from './decals';
import { clamp, damp } from './geoPhysics';
import { GeoBatch, capsule, disposeTree, ellipsoid } from './geometry';
import type { GearId, HeadgearId, Look } from './types';
import { getOutfit, type Outfit } from './wardrobe';

const SKIN = '#d9a47c';
const HAIR = '#33221a';

/** Joint positions relative to their parent, metres, for someone 1.76 m tall facing +z. Their left is +x. */
const HIP_M = 0.92;
const SHOULDER: THREE.Vector3Tuple = [0.2, 0.44, 0];
const UPPER_ARM_M = 0.27;
const THIGH_M = 0.44;

export type Stance = 'foot' | 'scooter' | 'superbike';

/** Joint angles in radians about x; negative swings a limb forward. */
interface Pose {
  torso: number;
  head: number;
  thighs: readonly [left: number, right: number];
  shins: readonly [left: number, right: number];
  arms: readonly [left: number, right: number];
  forearms: readonly [left: number, right: number];
  /** Arms and legs held away from the body. */
  armSpread: number;
  legSpread: number;
  hipLift: number;
}

const STANDING: Pose = { torso: 0, head: 0, thighs: [0, 0], shins: [0, 0], arms: [0.05, 0.05], forearms: [-0.15, -0.15], armSpread: 0.09, legSpread: 0.03, hipLift: 0 };
const SEATED: Record<Exclude<Stance, 'foot'>, Pose> = {
  scooter: { torso: 0.12, head: -0.08, thighs: [-1.38, -1.38], shins: [1.32, 1.32], arms: [-0.85, -0.85], forearms: [-0.5, -0.5], armSpread: 0.2, legSpread: 0.13, hipLift: 0 },
  superbike: { torso: 0.82, head: -0.62, thighs: [-1.12, -1.12], shins: [1.95, 1.95], arms: [-1.42, -1.42], forearms: [-0.3, -0.3], armSpread: 0.16, legSpread: 0.2, hipLift: 0 },
};

export interface CharacterMotion {
  stance: Stance;
  speedMs: number;
  distanceM: number;
  /** Height above the road in a jump. */
  airM: number;
  gear: GearId;
  /** Seconds since the trigger was pulled. */
  sinceShotS: number;
  /** Where the shot went, radians clockwise from straight ahead. */
  aim: number;
  /** Handlebar position, -1..1. */
  steer: number;
}

export class CharacterMesh {
  readonly group = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly arms = [new THREE.Group(), new THREE.Group()] as const;
  private readonly forearms = [new THREE.Group(), new THREE.Group()] as const;
  private readonly thighs = [new THREE.Group(), new THREE.Group()] as const;
  private readonly shins = [new THREE.Group(), new THREE.Group()] as const;
  private readonly hand = new THREE.Group();
  private readonly weapons = new Map<GearId, THREE.Group>();
  private readonly flash: THREE.Mesh;
  private worn = '';
  private pose: Pose = STANDING;

  constructor(look: Look) {
    const { hips, torso, head } = this;
    hips.position.y = HIP_M;
    this.group.add(hips);
    hips.add(torso, ...this.thighs);
    torso.add(head, ...this.arms);
    head.position.set(0, 0.53, 0);
    for (const side of [0, 1] as const) {
      const s = side === 0 ? 1 : -1;
      this.arms[side].position.set(s * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
      this.arms[side].add(this.forearms[side]);
      this.forearms[side].position.y = -UPPER_ARM_M;
      this.thighs[side].position.set(s * 0.095, 0, 0);
      this.thighs[side].add(this.shins[side]);
      this.shins[side].position.y = -THIGH_M;
    }
    this.hand.position.set(0, -0.27, 0.02);
    this.forearms[1].add(this.hand);
    this.flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: '#ffe9a8', toneMapped: false }));
    this.flash.visible = false;
    this.hand.add(this.flash);
    this.wear(look);
    this.apply(STANDING);
  }

  /** Rebuild the clothes. Cheap enough to do on every click in the wardrobe. */
  wear(look: Look): void {
    const key = JSON.stringify(look);
    if (key === this.worn) return;
    this.worn = key;
    const outfit = getOutfit(look.outfit);
    const top = look.topColor ?? outfit.top;
    const materials = clothMaterials(outfit, top);

    const dress = (bone: THREE.Group, batch: GeoBatch): void => {
      // Only this bone's own: the ones further down the limb are dressed separately.
      const old = bone.children.find((child) => child.name === 'clothes');
      if (old) {
        bone.remove(old);
        disposeTree(old);
      }
      const clothes = batch.build(materials);
      clothes.name = 'clothes';
      for (const part of clothes.children) part.castShadow = part.receiveShadow = true;
      bone.add(clothes);
    };
    dress(this.torso, torsoClothes(outfit, top));
    dress(this.head, headClothes(look.headgear, top, outfit));
    for (const side of [0, 1] as const) {
      dress(this.arms[side], sleeve(outfit, top));
      dress(this.forearms[side], cuff(outfit, top));
      dress(this.thighs[side], thighClothes(outfit, side === 0 ? 1 : -1));
      dress(this.shins[side], shinClothes(outfit, side === 0 ? 1 : -1));
    }
  }

  update(m: CharacterMotion, dt: number): void {
    const target = m.stance === 'foot' ? strideAt(m) : steered(SEATED[m.stance], m.steer);
    // Legs keep exact time with the ground; everything else eases between moves.
    this.pose = blend(this.pose, target, m.stance === 'foot' ? 1 - Math.exp(-22 * dt) : 1 - Math.exp(-14 * dt));
    this.apply(this.pose);

    const armed = m.gear !== 'unarmed';
    for (const [id, mesh] of this.weapons) mesh.visible = id === m.gear;
    if (armed && !this.weapons.has(m.gear)) {
      const mesh = buildWeapon(m.gear);
      this.weapons.set(m.gear, mesh);
      this.hand.add(mesh);
    }

    const aiming = m.sinceShotS < 0.7;
    this.torso.rotation.y = 0;
    if (aiming || (armed && m.stance === 'foot')) {
      const lowered = aiming ? 0 : 0.5;
      // On foot the whole body has already turned; in the saddle only the arm and shoulders can.
      const turn = m.stance === 'foot' ? 0 : clamp(-m.aim, -2.4, 2.4);
      this.torso.rotation.y = turn * 0.3;
      const [, right] = this.arms;
      const punch = !armed ? Math.max(0, 1 - m.sinceShotS * 4) : 0;
      right.rotation.set(-Math.PI / 2 + lowered - this.torso.rotation.x - (armed ? 0 : 0.1), turn * 0.7, 0, 'YXZ');
      this.forearms[1].rotation.x = armed ? -0.05 : -1.5 * (1 - punch);
    }
    this.flash.visible = armed && m.sinceShotS < 0.05;
    if (this.flash.visible) {
      this.flash.position.set(0, m.gear === 'pistol' ? -0.24 : -0.4, 0.05);
      this.flash.scale.setScalar(m.gear === 'emp' ? 1.7 : 0.8 + (m.distanceM % 0.4));
    }
  }

  private apply(pose: Pose): void {
    this.hips.position.y = HIP_M + pose.hipLift;
    this.torso.rotation.x = pose.torso;
    this.head.rotation.x = pose.head;
    for (const side of [0, 1] as const) {
      const s = side === 0 ? 1 : -1;
      this.arms[side].rotation.set(pose.arms[side], 0, s * pose.armSpread, 'YXZ');
      this.forearms[side].rotation.x = pose.forearms[side];
      this.thighs[side].rotation.set(pose.thighs[side], 0, s * pose.legSpread);
      this.shins[side].rotation.x = pose.shins[side];
    }
  }

  /** Strike a pose at once. */
  freeze(stance: Exclude<Stance, 'foot'>): void {
    this.apply(SEATED[stance]);
  }
}

/** Walking and running, driven by the distance covered so feet never skate. */
function strideAt({ speedMs, distanceM, airM }: CharacterMotion): Pose {
  if (airM > 0.05) return { ...STANDING, torso: 0.15, thighs: [-0.9, 0.25], shins: [1.1, 0.7], arms: [-0.9, 0.6], forearms: [-0.8, -0.8], armSpread: 0.35 };
  const speed = Math.abs(speedMs);
  if (speed < 0.15) return STANDING;
  const run = clamp((speed - 2.5) / 4, 0, 1);
  // A step covers more ground at a run.
  const phase = (distanceM / (1.5 + run * 2.1)) * Math.PI * 2;
  const swing = 0.42 + run * 0.52;
  const lift = 0.55 + run * 0.95;
  const leg = (offset: number): readonly [number, number] => {
    const p = phase + offset;
    return [-Math.sin(p) * swing - run * 0.18, 0.08 + Math.max(0, Math.cos(p)) * lift];
  };
  const [leftThigh, leftShin] = leg(0);
  const [rightThigh, rightShin] = leg(Math.PI);
  const arm = Math.sin(phase) * (0.4 + run * 0.65);
  return {
    torso: 0.04 + run * 0.2,
    head: -run * 0.12,
    thighs: [leftThigh, rightThigh],
    shins: [leftShin, rightShin],
    arms: [arm, -arm],
    forearms: [-0.25 - run * 1.15, -0.25 - run * 1.15],
    armSpread: 0.1 + run * 0.06,
    legSpread: 0.02,
    hipLift: Math.abs(Math.cos(phase)) * (0.02 + run * 0.05) - 0.03 * run,
  };
}

function steered(seat: Pose, steer: number): Pose {
  const [left, right] = seat.arms;
  // Turning right pushes the left bar away and pulls the right one in.
  return { ...seat, arms: [left - steer * 0.16, right + steer * 0.16] };
}

function blend(from: Pose, to: Pose, t: number): Pose {
  const mix = (a: number, b: number): number => a + (b - a) * t;
  const both = (a: readonly [number, number], b: readonly [number, number]) => [mix(a[0], b[0]), mix(a[1], b[1])] as const;
  return {
    torso: mix(from.torso, to.torso),
    head: mix(from.head, to.head),
    thighs: both(from.thighs, to.thighs),
    shins: both(from.shins, to.shins),
    arms: both(from.arms, to.arms),
    forearms: both(from.forearms, to.forearms),
    armSpread: mix(from.armSpread, to.armSpread),
    legSpread: mix(from.legSpread, to.legSpread),
    hipLift: mix(from.hipLift, to.hipLift),
  };
}

// ----------------------------------------------------------------------------- clothes

function clothMaterials(outfit: Outfit, top: string): Record<string, THREE.Material> {
  return {
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 }),
    gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.15 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    ...(outfit.id === 'porto-kit' ? { jersey: new THREE.MeshStandardMaterial({ map: stripes(top, outfit.trim, 9), roughness: 0.7 }) } : {}),
  };
}

function torsoClothes(outfit: Outfit, top: string): GeoBatch {
  const b = new GeoBatch();
  const fabric = outfit.id === 'porto-kit' ? 'jersey' : outfit.id === 'biker' ? 'gloss' : 'cloth';
  const tint = fabric === 'jersey' ? '#ffffff' : top;
  // Chest and waist, wider than deep.
  b.add(fabric, new THREE.CapsuleGeometry(0.165, 0.24, 5, 20).scale(1.12, 1, 0.74), [0, 0.27, 0], tint);
  b.add(fabric, ellipsoid(0.215, 0.085, 0.115), [0, 0.43, -0.005], tint);
  b.add('cloth', new THREE.CylinderGeometry(0.155, 0.15, 0.13, 16).scale(1.08, 1, 0.76), [0, 0, 0], outfit.legs);
  b.add('cloth', capsule([0, 0.46, 0], [0, 0.56, 0.01], 0.052), [0, 0, 0], SKIN);
  switch (outfit.id) {
    case 'ribeira':
      // Open zip over a cream tee, ribbed hem.
      b.box('cloth', [0.07, 0.36, 0.02], [0, 0.28, 0.12], outfit.trim);
      b.box('gloss', [0.012, 0.36, 0.012], [0.04, 0.28, 0.13], '#c9ccd0');
      b.add('cloth', new THREE.CylinderGeometry(0.172, 0.168, 0.05, 18).scale(1.1, 1, 0.76), [0, 0.075, 0], '#8c3a20');
      b.add('cloth', new THREE.TorusGeometry(0.075, 0.024, 6, 14).rotateX(Math.PI / 2), [0, 0.48, 0], '#8c3a20');
      break;
    case 'heist':
      b.add('cloth', new THREE.CircleGeometry(0.1, 3).scale(0.8, 1.9, 1), [0, 0.35, 0.128], '#fbfbf8', [0, 0, -Math.PI / 2]);
      b.box('cloth', [0.034, 0.24, 0.012], [0, 0.3, 0.134], outfit.trim);
      b.box('cloth', [0.045, 0.035, 0.02], [0, 0.44, 0.128], outfit.trim);
      for (const s of [-1, 1]) b.add('gloss', new THREE.BoxGeometry(0.045, 0.27, 0.012), [s * 0.062, 0.33, 0.128], '#121318', [0, 0, s * 0.28]);
      b.box('cloth', [0.05, 0.02, 0.012], [0.1, 0.37, 0.12], '#fbfbf8');
      b.add('cloth', new THREE.CylinderGeometry(0.185, 0.2, 0.12, 18, 1, true).scale(1.06, 1, 0.76), [0, 0.03, 0], top);
      break;
    case 'porto-kit':
      b.add('cloth', new THREE.TorusGeometry(0.07, 0.018, 6, 14).rotateX(Math.PI / 2), [0, 0.485, 0], top);
      b.box('cloth', [0.13, 0.13, 0.012], [0, 0.3, -0.125], top);
      b.box('cloth', [0.03, 0.09, 0.014], [0, 0.3, -0.13], '#ffffff');
      break;
    case 'surfer':
      b.add('cloth', ellipsoid(0.125, 0.09, 0.08), [0, 0.46, -0.1], top);
      b.add('cloth', new THREE.TorusGeometry(0.085, 0.026, 6, 16).rotateX(Math.PI / 2 - 0.25), [0, 0.475, 0], top);
      b.box('cloth', [0.2, 0.09, 0.02], [0, 0.17, 0.118], shade(top, 0.86));
      for (const s of [-1, 1]) b.box('cloth', [0.009, 0.13, 0.009], [s * 0.035, 0.38, 0.13], outfit.trim);
      break;
    case 'biker':
      b.add('cloth', new THREE.BoxGeometry(0.014, 0.34, 0.014), [0.045, 0.28, 0.125], '#c9ccd0', [0, 0, 0.18]);
      for (const s of [-1, 1]) {
        b.add('cloth', new THREE.BoxGeometry(0.03, 0.3, 0.02), [s * 0.115, 0.28, 0.1], outfit.trim, [0, 0, s * -0.1]);
        b.add('cloth', new THREE.BoxGeometry(0.03, 0.3, 0.02), [s * 0.1, 0.28, -0.115], outfit.trim, [0, 0, s * -0.2]);
      }
      b.add('gloss', new THREE.TorusGeometry(0.075, 0.022, 6, 14).rotateX(Math.PI / 2), [0, 0.485, 0], top);
      break;
    case 'neon':
      for (const y of [0.18, 0.33]) b.add('glow', new THREE.TorusGeometry(0.168, 0.009, 5, 26).rotateX(Math.PI / 2).scale(1.13, 1, 0.78), [0, y, 0], y < 0.2 ? '#ffc64a' : outfit.trim);
      b.box('glow', [0.01, 0.34, 0.01], [0, 0.29, 0.13], outfit.trim);
      for (const s of [-1, 1]) b.add('glow', new THREE.BoxGeometry(0.014, 0.24, 0.012), [s * 0.05, 0.3, -0.125], '#ffc64a', [0, 0, s * 0.5]);
      b.add('cloth', new THREE.TorusGeometry(0.075, 0.026, 6, 14).rotateX(Math.PI / 2), [0, 0.49, 0], top);
      break;
  }
  return b;
}

function sleeve(outfit: Outfit, top: string): GeoBatch {
  const b = new GeoBatch();
  const short = outfit.id === 'porto-kit';
  const fabric = outfit.id === 'biker' ? 'gloss' : 'cloth';
  b.add(fabric, capsule([0, 0, 0], [0, short ? -0.12 : -UPPER_ARM_M, 0], 0.062), [0, 0, 0], top);
  if (short) {
    b.add('cloth', capsule([0, -0.1, 0], [0, -UPPER_ARM_M, 0], 0.045), [0, 0, 0], SKIN);
    b.cylinder('cloth', [0.066, 0.066, 0.025], [0, -0.15, 0], outfit.trim, 12);
  }
  if (outfit.id === 'neon') b.add('glow', new THREE.TorusGeometry(0.064, 0.008, 5, 16).rotateX(Math.PI / 2), [0, -0.14, 0], outfit.trim);
  if (outfit.id === 'biker') b.add('cloth', new THREE.TorusGeometry(0.064, 0.012, 5, 16).rotateX(Math.PI / 2), [0, -0.12, 0], outfit.trim);
  return b;
}

function cuff(outfit: Outfit, top: string): GeoBatch {
  const b = new GeoBatch();
  const bare = outfit.id === 'porto-kit';
  const fabric = outfit.id === 'biker' ? 'gloss' : 'cloth';
  b.add(bare ? 'cloth' : fabric, capsule([0, 0, 0], [0, -0.2, 0], bare ? 0.041 : 0.05), [0, 0, 0], bare ? SKIN : top);
  if (outfit.id === 'heist') b.cylinder('cloth', [0.047, 0.047, 0.03], [0, -0.225, 0], '#fbfbf8', 12);
  if (outfit.id === 'neon') b.add('glow', new THREE.TorusGeometry(0.052, 0.008, 5, 16).rotateX(Math.PI / 2), [0, -0.17, 0], '#ffc64a');
  b.add('cloth', ellipsoid(0.042, 0.06, 0.036, 10), [0, -0.27, 0.005], outfit.id === 'biker' ? '#121316' : SKIN);
  return b;
}

function thighClothes(outfit: Outfit, side: number): GeoBatch {
  const b = new GeoBatch();
  if (outfit.shorts) {
    b.add('cloth', new THREE.CylinderGeometry(0.092, 0.105, 0.3, 14), [0, -0.15, 0], outfit.legs);
    b.add('cloth', capsule([0, -0.25, 0], [0, -THIGH_M, 0], 0.058), [0, 0, 0], SKIN);
    b.box('cloth', [0.012, 0.26, 0.05], [side * 0.098, -0.16, 0], outfit.trim);
  } else {
    b.add('cloth', capsule([0, -0.02, 0], [0, -THIGH_M, 0], 0.078), [0, 0, 0], outfit.legs);
  }
  if (outfit.id === 'neon') b.box('glow', [0.01, 0.34, 0.014], [side * 0.079, -0.22, 0], outfit.trim);
  return b;
}

function shinClothes(outfit: Outfit, side: number): GeoBatch {
  const b = new GeoBatch();
  b.add('cloth', capsule([0, 0, 0], [0, -0.36, 0], outfit.shorts ? 0.046 : 0.062), [0, 0, 0], outfit.shorts ? SKIN : outfit.legs);
  if (outfit.id === 'porto-kit') b.add('cloth', new THREE.CylinderGeometry(0.056, 0.05, 0.24, 12), [0, -0.24, 0], outfit.trim);
  if (outfit.id === 'biker') b.box('gloss', [0.09, 0.13, 0.03], [0, -0.02, 0.055], outfit.trim);
  if (outfit.id === 'neon') b.box('glow', [0.01, 0.3, 0.014], [side * 0.063, -0.18, 0], outfit.trim);
  b.add(outfit.id === 'heist' || outfit.id === 'biker' ? 'gloss' : 'cloth', ellipsoid(0.052, 0.05, 0.125, 12), [0, -0.42, 0.045], outfit.shoes);
  b.box('cloth', [0.088, 0.025, 0.23], [0, -0.465, 0.045], outfit.id === 'neon' ? '#33e6ff' : outfit.shoes === '#f5f3ee' ? '#d9d5ca' : '#1a1b1e');
  return b;
}

/** Everything above the neck. The head's origin is where it meets the neck. */
function headClothes(headgear: HeadgearId, top: string, outfit: Outfit): GeoBatch {
  const b = new GeoBatch();
  b.add('cloth', ellipsoid(0.098, 0.125, 0.112), [0, 0.13, 0.012], SKIN);
  b.add('cloth', ellipsoid(0.017, 0.022, 0.024, 8), [0, 0.125, 0.122], SKIN);
  const hair = (): void => {
    b.add('cloth', new THREE.SphereGeometry(0.117, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.94, 1.12, 1.03), [0, 0.142, -0.008], HAIR, [-0.32, 0, 0]);
  };
  const eyes = (): void => {
    for (const s of [-1, 1]) b.add('cloth', ellipsoid(0.013, 0.013, 0.008, 8), [s * 0.037, 0.148, 0.114], '#1d1a18');
  };
  switch (headgear) {
    case 'none':
      hair();
      eyes();
      break;
    case 'cap':
      hair();
      eyes();
      b.add('cloth', new THREE.SphereGeometry(0.124, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.46), [0, 0.165, 0], top);
      b.add('cloth', new THREE.CylinderGeometry(0.098, 0.098, 0.014, 18, 1, false, -Math.PI / 2, Math.PI).scale(0.95, 1, 1.15), [0, 0.183, 0.075], shade(top, 0.75), [0.12, 0, 0]);
      b.add('cloth', ellipsoid(0.014, 0.01, 0.014, 8), [0, 0.292, 0], outfit.trim);
      break;
    case 'helmet':
      b.add('gloss', ellipsoid(0.148, 0.165, 0.168, 24), [0, 0.145, 0], outfit.id === 'biker' ? '#17181c' : top);
      b.add('gloss', new THREE.SphereGeometry(0.154, 22, 8, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.34, Math.PI * 0.26).scale(0.98, 1.08, 1.12), [0, 0.145, 0.002], '#27425c');
      b.box('gloss', [0.034, 0.012, 0.3], [0, 0.31, -0.01], outfit.trim);
      b.box('gloss', [0.15, 0.045, 0.05], [0, 0.03, 0.125], '#101114');
      break;
    case 'shades':
      hair();
      b.box('gloss', [0.078, 0.042, 0.016], [-0.045, 0.15, 0.115], '#0c0d10');
      b.box('gloss', [0.078, 0.042, 0.016], [0.045, 0.15, 0.115], '#0c0d10');
      b.box('gloss', [0.205, 0.012, 0.018], [0, 0.168, 0.11], '#d8a93f');
      for (const s of [-1, 1]) b.box('gloss', [0.008, 0.012, 0.12], [s * 0.099, 0.165, 0.055], '#d8a93f');
      break;
    case 'mask': {
      // Porcelain, painted like an azulejo.
      hair();
      b.add('gloss', new THREE.SphereGeometry(0.112, 20, 14, 0, Math.PI, 0, Math.PI).scale(0.98, 1.18, 1.2), [0, 0.128, 0.006], '#f7f4ec');
      for (const s of [-1, 1]) {
        b.add('cloth', ellipsoid(0.022, 0.012, 0.012, 10), [s * 0.04, 0.152, 0.131], '#10131a', [0, s * 0.3, s * 0.2]);
        b.add('gloss', new THREE.TorusGeometry(0.02, 0.005, 5, 14), [s * 0.055, 0.092, 0.122], '#1e64b7', [0, s * 0.5, 0]);
      }
      b.add('gloss', new THREE.OctahedronGeometry(0.02).scale(1, 1.5, 0.5), [0, 0.205, 0.126], '#1e64b7');
      b.box('gloss', [0.05, 0.006, 0.01], [0, 0.058, 0.125], '#1e64b7');
      break;
    }
  }
  return b;
}

/** Weapons point down the forearm (-y), so a raised arm aims them. */
export function buildWeapon(gear: GearId): THREE.Group {
  const b = new GeoBatch();
  const steel = '#2a2d33';
  if (gear === 'pistol') {
    b.box('gloss', [0.032, 0.2, 0.045], [0, -0.09, 0.035], steel);
    b.box('gloss', [0.03, 0.05, 0.11], [0, 0, 0.0], '#17181b');
  } else if (gear === 'smg') {
    b.box('gloss', [0.045, 0.3, 0.07], [0, -0.1, 0.04], steel);
    b.cylinder('gloss', [0.014, 0.014, 0.12], [0, -0.31, 0.05], '#17181b', 8);
    b.box('gloss', [0.03, 0.05, 0.2], [0, -0.12, -0.06], '#17181b');
    b.box('gloss', [0.03, 0.05, 0.11], [0, 0.0, 0.0], '#17181b');
  } else {
    b.cylinder('gloss', [0.05, 0.042, 0.3], [0, -0.12, 0.04], '#e8ecf0', 14);
    for (const y of [-0.05, -0.14, -0.23]) b.add('glow', new THREE.TorusGeometry(0.054, 0.01, 6, 18).rotateX(Math.PI / 2), [0, y, 0.04], '#47e4ff');
    b.add('glow', ellipsoid(0.034, 0.034, 0.034, 10), [0, -0.29, 0.04], '#ffd76a');
    b.box('gloss', [0.03, 0.05, 0.11], [0, 0.0, 0.0], '#17181b');
  }
  return b.build({
    gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.4 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  });
}

function shade(color: string, factor: number): string {
  return `#${new THREE.Color(color).multiplyScalar(factor).getHexString()}`;
}

/** Someone else on a two-wheeler: the same figure, frozen into a single mesh. */
export function bakeRider(look: Look, stance: Exclude<Stance, 'foot'>): THREE.BufferGeometry {
  const figure = new CharacterMesh(look);
  figure.freeze(stance);
  figure.group.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  figure.group.traverse((node) => {
    if (node instanceof THREE.Mesh && node.name !== '' && node.geometry.getAttribute('color')) parts.push(node.geometry.clone().applyMatrix4(node.matrixWorld));
  });
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  disposeTree(figure.group);
  return merged;
}

/** Eased turn of the whole figure, so it wheels round instead of snapping. */
export function easeAngle(current: number, target: number, rate: number, dt: number): number {
  const turn = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return damp(0, turn, rate, dt) + current;
}
