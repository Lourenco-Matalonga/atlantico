/** The player's articulated body, dressed in whatever the wardrobe says, plus still figures for other riders. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { arm, collar, ear, fist, hand, head, hoop, jacket, leg, neck, nose, panel, seat, shoe, shortHair, skirt, strap } from './anatomy';
import { stripes } from './decals';
import { clothMaterial } from './fabric';
import { BODY, STANDING as UPRIGHT, blendJoints, strideOver, walkPose, type Joints } from './gait';
import { clamp, damp } from './geoPhysics';
import { GeoBatch, disposeTree, ellipsoid } from './geometry';
import type { GearId, HeadgearId, Look } from './types';
import { getOutfit, type Outfit } from './wardrobe';

const SKIN = '#cf9b74';
const HAIR = '#33221a';

export type Stance = 'foot' | 'scooter' | 'superbike';

/** The joints of a walk, and what sitting on a machine adds. */
interface Pose extends Joints {
  /** Nodding forward, on top of the lean of the chest. */
  head: number;
  /** Knees apart. */
  legSpread: number;
}

const STANDING: Pose = { ...UPRIGHT, head: 0, legSpread: 0.03 };
/** Hands on the grips and feet on the boards of the two machines. */
const SEATED: Record<Exclude<Stance, 'foot'>, Pose> = {
  scooter: { ...STANDING, lean: 0.24, head: -0.2, thighs: [-1.38, -1.38], shins: [1.32, 1.32], feet: [0.06, 0.06], arms: [-0.85, -0.85], forearms: [-0.85, -0.85], spread: 0.28, legSpread: 0.13 },
  superbike: { ...STANDING, lean: 0.82, head: -0.62, thighs: [-1.12, -1.12], shins: [1.95, 1.95], feet: [-0.35, -0.35], arms: [-0.74, -0.74], forearms: [-1.61, -1.61], spread: 0.44, legSpread: 0.2 },
};
const JUMPING: Pose = { ...STANDING, lean: 0.15, thighs: [-0.9, 0.25], shins: [1.1, 0.7], feet: [0.3, 0.5], arms: [-0.9, 0.6], forearms: [-0.8, -0.8], spread: 0.35 };
/** Seconds to get from one kind of movement into another. */
const SETTLE_S = 0.2;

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
  /** Sights up and held there, both hands on the weapon. */
  aiming?: boolean;
}

const pairOf = (): readonly [left: THREE.Group, right: THREE.Group] => [new THREE.Group(), new THREE.Group()];
const SIDES = [
  { side: 0, s: 1 },
  { side: 1, s: -1 },
] as const;

export class CharacterMesh {
  readonly group = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private raised = 0;
  private braced = 0;
  private readonly arms = pairOf();
  private readonly forearms = pairOf();
  private readonly thighs = pairOf();
  private readonly shins = pairOf();
  private readonly feet = pairOf();
  /** Hanging loose, or closed round a grip; one of the two is on show. */
  private readonly palms = pairOf();
  private readonly fists = pairOf();
  private readonly grip = new THREE.Group();
  private readonly weapons = new Map<GearId, THREE.Group>();
  private readonly flash: THREE.Mesh;
  private worn = '';
  private pose: Pose = STANDING;
  /** What they were doing, how they stood when it changed, and how far they are into the new thing. */
  private doing = 'foot';
  private before: Pose = STANDING;
  private settled = 1;
  /** Strides walked, and the distance they were counted up to. */
  private stride = 0;
  private walkedM = 0;
  private ageS = 0;

  constructor(look: Look) {
    const { hips, torso, head } = this;
    hips.position.y = BODY.hipM;
    this.group.add(hips);
    hips.add(torso, ...this.thighs);
    torso.add(head, ...this.arms);
    head.position.y = BODY.neckM - BODY.hipM;
    for (const { side, s } of SIDES) {
      this.arms[side].position.set(s * BODY.shoulderWidthM, BODY.shoulderM - BODY.hipM, 0);
      this.arms[side].add(this.forearms[side]);
      this.forearms[side].position.y = -BODY.upperArmM;
      this.forearms[side].add(this.palms[side], this.fists[side]);
      this.palms[side].position.y = this.fists[side].position.y = -BODY.forearmM - 0.01;
      this.thighs[side].position.x = s * BODY.hipWidthM;
      this.thighs[side].add(this.shins[side]);
      this.shins[side].position.y = -BODY.thighM;
      this.shins[side].add(this.feet[side]);
      this.feet[side].position.y = -BODY.shinM;
    }
    this.grip.position.set(0, -BODY.forearmM - 0.055, 0.008);
    this.forearms[1].add(this.grip);
    this.flash = muzzleFlash();
    this.flash.visible = false;
    this.grip.add(this.flash);
    this.wear(look);
    this.apply(STANDING);
    this.hold(false, false);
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
    const gloves = outfit.id === 'biker' ? '#121316' : null;
    for (const { side, s } of SIDES) {
      dress(this.arms[side], sleeve(outfit, top, s));
      dress(this.forearms[side], cuff(outfit, top, s));
      dress(this.palms[side], handOf(hand(s, 10), gloves));
      dress(this.fists[side], handOf(fist(s), gloves));
      dress(this.thighs[side], thighClothes(outfit, s));
      dress(this.shins[side], shinClothes(outfit, s));
      dress(this.feet[side], footwear(outfit));
    }
  }

  update(m: CharacterMotion, dt: number): void {
    this.ageS += dt;
    const doing = m.stance === 'foot' && m.airM > 0.05 ? 'air' : m.stance;
    if (doing !== this.doing) {
      this.doing = doing;
      this.before = this.pose;
      this.settled = 0;
    }
    this.settled = Math.min(1, this.settled + dt / SETTLE_S);
    const target = doing === 'air' ? JUMPING : m.stance === 'foot' ? this.walking(m) : steered(SEATED[m.stance], m.steer);
    // Only a change of movement is eased: once walking, the feet keep exact time with the ground.
    this.pose = this.settled < 1 ? blend(this.before, target, this.settled * this.settled * (3 - 2 * this.settled)) : target;
    this.apply(this.pose);

    const armed = m.gear !== 'unarmed';
    for (const [id, mesh] of this.weapons) mesh.visible = id === m.gear;
    if (armed && !this.weapons.has(m.gear)) {
      const mesh = buildWeapon(m.gear);
      this.weapons.set(m.gear, mesh);
      this.grip.add(mesh);
    }

    const sighted = m.aiming === true && armed;
    const aiming = sighted || m.sinceShotS < 0.7;
    const riding = m.stance !== 'foot';
    const running = !riding && !sighted && Math.abs(m.speedMs) > 3;
    // The weapon comes up and goes down again over a few frames; it never jumps between the two.
    this.raised = dt > 0 ? damp(this.raised, aiming ? 1 : 0, 16, dt) : aiming ? 1 : 0;
    this.braced = dt > 0 ? damp(this.braced, sighted && !riding ? 1 : 0, 12, dt) : sighted && !riding ? 1 : 0;
    this.hold(riding || running || (aiming && !armed) || this.braced > 0.5, riding || running || armed || aiming);
    if (aiming || (armed && !riding)) {
      const lowered = 0.5 * (1 - this.raised);
      // On foot the whole body has already turned; in the saddle only the arm and shoulders can.
      const turn = riding ? clamp(-m.aim, -2.4, 2.4) : 0;
      // Each shot throws the muzzle up and the shoulder back; both settle before the next.
      const kick = armed ? Math.max(0, 1 - m.sinceShotS * 9) : 0;
      this.torso.rotation.y = turn * 0.3 - this.braced * 0.38;
      this.torso.rotation.x -= kick * 0.025;
      const [left, right] = this.arms;
      const punch = !armed ? Math.max(0, 1 - m.sinceShotS * 4) : 0;
      right.rotation.set(-Math.PI / 2 + lowered - this.torso.rotation.x - (armed ? 0 : 0.1) - kick * 0.13, turn * 0.7 + this.braced * 0.34, 0, 'YXZ');
      this.forearms[1].rotation.x = armed ? -0.05 - this.braced * 0.12 : -1.5 * (1 - punch);
      if (this.braced > 0.01) {
        // The other hand comes across to the weapon: a square, two-handed hold with the shoulders turned into it.
        const across = this.braced;
        left.rotation.set(mix(left.rotation.x, -Math.PI / 2 + 0.2 - this.torso.rotation.x - kick * 0.1, across), mix(left.rotation.y, -0.62, across), mix(left.rotation.z, 0, across), 'YXZ');
        this.forearms[0].rotation.x = mix(this.forearms[0].rotation.x, m.gear === 'pistol' ? -0.42 : -0.72, across);
        this.head.rotation.y = mix(this.head.rotation.y, 0.3, across);
      }
    }
    this.flash.visible = armed && m.sinceShotS < 0.05;
    if (this.flash.visible) {
      // No two alike: each shot turns the burst about the barrel and makes it a little longer or shorter.
      const shot = Math.abs(Math.sin(m.distanceM * 12.9898 + m.sinceShotS * 78.233 + this.raised * 37.7)) * 43758.5453;
      const odd = shot - Math.floor(shot);
      this.flash.position.set(0, MUZZLE_M[m.gear], 0.045);
      this.flash.rotation.y = odd * Math.PI;
      const size = m.gear === 'emp' ? 1.5 : m.gear === 'smg' ? 0.85 : 1;
      this.flash.scale.set(size, size * (0.75 + odd * 0.6), size);
      (this.flash.material as THREE.MeshBasicMaterial).color.set(m.gear === 'emp' ? '#7fe9ff' : '#ffffff');
    }
  }

  /** On foot: strides counted from the ground actually covered, and breath while standing. */
  private walking({ speedMs, distanceM }: CharacterMotion): Pose {
    const speed = Math.abs(speedMs);
    const stepM = Math.abs(distanceM - this.walkedM);
    this.walkedM = distanceM;
    if (stepM < 3) this.stride += strideOver(stepM, speed);
    const joints = walkPose(this.stride, speed);
    const breath = Math.sin(this.ageS * 1.7) * 0.008;
    return { ...joints, lean: joints.lean + breath, head: -joints.lean * 0.7, legSpread: STANDING.legSpread * (1 - clamp(speed, 0, 1)) };
  }

  private hold(left: boolean, right: boolean): void {
    [left, right].forEach((closed, side) => {
      this.fists[side]!.visible = closed;
      this.palms[side]!.visible = !closed;
    });
  }

  private apply(pose: Pose): void {
    this.hips.position.set(pose.sway, BODY.hipM + pose.rise, 0);
    this.torso.rotation.set(pose.lean, pose.twist, 0);
    // The shoulders turn with each stride; the eyes stay on the way ahead.
    this.head.rotation.set(pose.head, -pose.twist * 0.85, 0);
    for (const { side, s } of SIDES) {
      this.arms[side].rotation.set(pose.arms[side], 0, s * pose.spread, 'YXZ');
      this.forearms[side].rotation.x = pose.forearms[side];
      // The feet stay where they are while the hips sway over them.
      this.thighs[side].rotation.set(pose.thighs[side], 0, s * pose.legSpread - pose.sway / (BODY.thighM + BODY.shinM));
      this.shins[side].rotation.x = pose.shins[side];
      this.feet[side].rotation.x = pose.feet[side];
    }
  }

  /** Strike a pose at once. */
  freeze(stance: Exclude<Stance, 'foot'>): void {
    this.apply(SEATED[stance]);
    this.hold(true, true);
  }
}

function steered(seat: Pose, steer: number): Pose {
  const [left, right] = seat.arms;
  // Turning right pushes the left bar away and pulls the right one in.
  return { ...seat, arms: [left - steer * 0.16, right + steer * 0.16] };
}

function blend(from: Pose, to: Pose, t: number): Pose {
  return { ...blendJoints(from, to, t), head: from.head + (to.head - from.head) * t, legSpread: from.legSpread + (to.legSpread - from.legSpread) * t };
}

// ----------------------------------------------------------------------------- clothes

type At = readonly [number, number, number];
const HERE: At = [0, 0, 0];

function clothMaterials(outfit: Outfit, top: string): Record<string, THREE.Material> {
  return {
    cloth: clothMaterial(),
    skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.12 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    ...(outfit.id === 'porto-kit' ? { jersey: new THREE.MeshStandardMaterial({ map: stripes(top, outfit.trim, 9), roughness: 0.7 }) } : {}),
  };
}

/** Around the hip joints. Everything sewn on lies on the jacket itself. */
function torsoClothes(outfit: Outfit, top: string): GeoBatch {
  const b = new GeoBatch();
  const fabric = outfit.id === 'porto-kit' ? 'jersey' : outfit.id === 'biker' ? 'gloss' : 'cloth';
  b.add(fabric, jacket(24), HERE, fabric === 'jersey' ? '#ffffff' : top);
  b.add('cloth', seat(20), HERE, outfit.legs);
  const dark = shade(top, 0.62);
  /** An open front: the edges of a V down to where it closes. */
  const vee = (toM: number, widthM: number, off?: number): THREE.BufferGeometry =>
    panel(Array.from({ length: 9 }, (_, i) => [0.555 + (toM - 0.555) * (i / 8), -widthM * (1 - (i / 8) ** 1.4) - 0.001, widthM * (1 - (i / 8) ** 1.4) + 0.001] as const), 1, off);
  const down = (x: number, fromM: number, toM: number, widthM: number, side: 1 | -1 = 1, toX = x): THREE.BufferGeometry =>
    strap(Array.from({ length: 8 }, (_, i) => [x + (toX - x) * (i / 7), fromM + (toM - fromM) * (i / 7), side] as const), widthM);
  switch (outfit.id) {
    case 'ribeira':
      // Zipped half-way over a cream tee, ribbed collar and hem.
      b.add('cloth', vee(0.36, 0.05), HERE, outfit.trim);
      b.add('gloss', down(0, 0.36, -0.03, 0.009), HERE, '#c9ccd0');
      b.add('cloth', collar(18, 0.004), HERE, '#8c3a20');
      b.add('cloth', hoop(-0.015, -0.064, 0.005, 24), HERE, '#8c3a20');
      for (const s of [-1, 1]) b.add('cloth', down(s * 0.09, 0.13, 0.05, 0.012, 1, s * 0.125), HERE, dark);
      break;
    case 'heist': {
      b.add('cloth', skirt(0.15, -0.13, 0.157, 0.2, 24), HERE, top);
      b.add('cloth', vee(0.2, 0.062), HERE, '#f4f3ee');
      b.add('cloth', panel([[0.53, -0.012, 0.012], [0.44, -0.017, 0.017], [0.33, -0.02, 0.02], [0.235, -0.02, 0.02], [0.215, -0.004, 0.004]], 1, 0.009), HERE, outfit.trim);
      b.add('cloth', panel([[0.545, -0.02, 0.02], [0.515, -0.013, 0.013]], 1, 0.013), HERE, outfit.trim);
      for (const s of [-1, 1]) {
        const edge = (i: number): number => 0.062 * (1 - (i / 8) ** 1.4);
        b.add('gloss', panel(Array.from({ length: 9 }, (_, i) => [0.555 - 0.355 * (i / 8), s * edge(i), s * (edge(i) + 0.004 + 0.036 * Math.sin(Math.min(1, (i + 2) / 5) * Math.PI * 0.5) * (1 - (i / 8) ** 4))] as const), 1, 0.007), HERE, '#121318');
      }
      b.add('cloth', panel([[0.385, 0.085, 0.13], [0.362, 0.085, 0.13]]), HERE, '#f4f3ee');
      b.add('cloth', collar(18, -0.005), HERE, '#f4f3ee');
      break;
    }
    case 'porto-kit':
      b.add('cloth', collar(18), HERE, top);
      b.add('cloth', panel([[0.44, -0.08, 0.08], [0.36, -0.08, 0.08], [0.2, -0.075, 0.075]], -1), HERE, top);
      b.add('cloth', down(0, 0.42, 0.22, 0.03, -1), HERE, '#ffffff');
      break;
    case 'surfer':
      // The hood lies on the shoulders.
      b.add('cloth', ellipsoid(0.115, 0.075, 0.07).rotateX(0.35), [0, 0.5, -0.095], top);
      b.add('cloth', collar(18, 0.014), HERE, top);
      b.add('cloth', panel([[0.16, -0.075, 0.075], [0.1, -0.105, 0.105], [0.03, -0.11, 0.11]], 1, 0.007), HERE, shade(top, 0.86));
      b.add('cloth', hoop(-0.02, -0.064, 0.004, 24), HERE, shade(top, 0.86));
      for (const s of [-1, 1]) b.add('cloth', down(s * 0.035, 0.52, 0.37, 0.009), HERE, outfit.trim);
      break;
    case 'biker':
      b.add('cloth', down(0.055, 0.51, -0.04, 0.012, 1, 0.0), HERE, '#c9ccd0');
      for (const s of [-1, 1]) {
        b.add('cloth', down(s * 0.12, 0.48, 0.02, 0.024, 1, s * 0.1), HERE, outfit.trim);
        b.add('cloth', down(s * 0.12, 0.48, 0.02, 0.024, -1, s * 0.075), HERE, outfit.trim);
      }
      b.add('gloss', collar(18, 0.003), HERE, top);
      break;
    case 'neon':
      for (const y of [0.13, 0.33]) b.add('glow', hoop(y, y - 0.018, 0.004, 26), HERE, y < 0.2 ? '#ffc64a' : outfit.trim);
      b.add('glow', down(0, 0.5, -0.04, 0.01), HERE, outfit.trim);
      for (const s of [-1, 1]) b.add('glow', down(s * 0.1, 0.47, 0.37, 0.014, -1, 0), HERE, '#ffc64a');
      b.add('cloth', collar(18, 0.004), HERE, top);
      break;
  }
  return b;
}

/** From the shoulder to the elbow. */
function sleeve(outfit: Outfit, top: string, s: number): GeoBatch {
  const b = new GeoBatch();
  const fabric = outfit.id === 'biker' ? 'gloss' : 'cloth';
  const band = (topM: number, bottomM: number, loose = 0.004): THREE.BufferGeometry => arm(s, 'sleeve', topM, bottomM, 16, loose);
  if (outfit.id === 'porto-kit') {
    b.add('cloth', arm(s, 'sleeve', 0.041, -0.17, 16, 0.003), HERE, top);
    b.add('cloth', band(-0.15, -0.172, 0.005), HERE, outfit.trim);
    b.add('skin', arm(s, 'bare', -0.09, -BODY.upperArmM, 14, 0, 'foot'), HERE, SKIN);
  } else {
    b.add(fabric, arm(s, 'sleeve', 0.041, -BODY.upperArmM, 16, 0, 'foot'), HERE, top);
  }
  if (outfit.id === 'neon') b.add('glow', band(-0.13, -0.145), HERE, outfit.trim);
  if (outfit.id === 'biker') b.add('cloth', band(-0.11, -0.135), HERE, outfit.trim);
  return b;
}

/** From the elbow to the wrist. */
function cuff(outfit: Outfit, top: string, s: number): GeoBatch {
  const b = new GeoBatch();
  const elbow: At = [0, BODY.upperArmM, 0];
  const at = (fromM: number, toM: number, loose: number): THREE.BufferGeometry => arm(s, 'sleeve', fromM, toM, 16, loose);
  if (outfit.id === 'porto-kit') b.add('skin', arm(s, 'bare', -BODY.upperArmM, -0.535, 14, 0, 'top'), elbow, SKIN);
  else b.add(outfit.id === 'biker' ? 'gloss' : 'cloth', arm(s, 'sleeve', -BODY.upperArmM, -0.515, 16, 0, 'top'), elbow, top);
  if (outfit.id === 'heist') b.add('cloth', at(-0.505, -0.53, -0.003), elbow, '#f4f3ee');
  if (outfit.id === 'ribeira') b.add('cloth', at(-0.485, -0.52, 0.002), elbow, '#8c3a20');
  if (outfit.id === 'neon') b.add('glow', at(-0.45, -0.465, 0.004), elbow, '#ffc64a');
  return b;
}

function handOf(pieces: readonly THREE.BufferGeometry[], glove: string | null): GeoBatch {
  const b = new GeoBatch();
  for (const piece of pieces) b.add('skin', piece, HERE, glove ?? SKIN);
  return b;
}

function thighClothes(outfit: Outfit, s: number): GeoBatch {
  const b = new GeoBatch();
  const loose = outfit.id === 'biker' || outfit.id === 'heist' ? -0.003 : 0;
  if (outfit.shorts) {
    b.add('cloth', leg('trouser', -0.03, -0.35, 18, 0.008), HERE, outfit.legs);
    b.add('skin', leg('bare', -0.1, -BODY.thighM, 16, 0, 'foot'), HERE, SKIN);
    b.box('cloth', [0.006, 0.26, 0.035], [s * 0.087, -0.2, 0], outfit.trim);
  } else {
    b.add('cloth', leg('trouser', 0.03, -BODY.thighM, 18, loose, 'foot'), HERE, outfit.legs);
  }
  if (outfit.id === 'neon') b.box('glow', [0.008, 0.3, 0.012], [s * 0.074, -0.24, 0], outfit.trim);
  return b;
}

function shinClothes(outfit: Outfit, s: number): GeoBatch {
  const b = new GeoBatch();
  const knee: At = [0, BODY.thighM, 0];
  const loose = outfit.id === 'biker' || outfit.id === 'heist' ? -0.003 : 0;
  if (outfit.shorts) b.add('skin', leg('bare', -BODY.thighM, -0.86, 16, 0, 'top'), knee, SKIN);
  else b.add('cloth', leg('trouser', -BODY.thighM, -0.83, 18, loose, 'top'), knee, outfit.legs);
  if (outfit.id === 'porto-kit') b.add('cloth', leg('bare', -0.55, -0.86, 16, 0.005), knee, outfit.trim);
  if (outfit.id === 'surfer') b.add('cloth', leg('bare', -0.78, -0.86, 16, 0.004), knee, '#f0ece2');
  if (outfit.id === 'biker') b.add('gloss', ellipsoid(0.036, 0.055, 0.02, 14), [0, -0.02, 0.052], outfit.trim);
  if (outfit.id === 'neon') b.box('glow', [0.008, 0.28, 0.012], [s * 0.057, -0.2, 0], outfit.trim);
  return b;
}

function footwear(outfit: Outfit): GeoBatch {
  const b = new GeoBatch();
  const [upper, sole] = shoe(-BODY.ankleM, 18);
  b.add(outfit.id === 'heist' || outfit.id === 'biker' ? 'gloss' : 'cloth', upper, HERE, outfit.shoes);
  b.add('cloth', sole, HERE, outfit.id === 'neon' ? '#33e6ff' : outfit.shoes === '#f5f3ee' ? '#d9d5ca' : '#1a1b1e');
  return b;
}

/** Everything above the neck joint. */
function headClothes(headgear: HeadgearId, top: string, outfit: Outfit): GeoBatch {
  const b = new GeoBatch();
  b.add('skin', neck(16), HERE, SKIN);
  b.add('skin', head(24), HERE, SKIN);
  b.add('skin', nose(), HERE, SKIN);
  for (const s of [-1, 1]) b.add('skin', ear(s), HERE, SKIN);
  b.add('skin', ellipsoid(0.023, 0.0055, 0.006, 12), [0, 0.071, 0.0985], '#a8644f');
  /** `under` is how much of it a hat presses flat. */
  const hair = (under = 0): void => {
    b.add('cloth', shortHair(26).scale(1 - under, 1 - under * 1.3, 1 - under), HERE, HAIR);
  };
  const eyes = (): void => {
    for (const s of [-1, 1]) {
      b.add('skin', ellipsoid(0.0128, 0.0056, 0.004, 12), [s * 0.031, 0.147, 0.0885], '#cfc9c0', [0, s * 0.3, 0]);
      b.add('skin', ellipsoid(0.0054, 0.0054, 0.003, 10), [s * 0.031, 0.147, 0.0915], '#241812');
      b.add('cloth', ellipsoid(0.0165, 0.0028, 0.004, 10), [s * 0.0325, 0.1655, 0.0885], HAIR, [0, s * 0.35, s * -0.08]);
    }
  };
  switch (headgear) {
    case 'none':
      hair();
      eyes();
      break;
    case 'cap':
      hair(0.05);
      eyes();
      b.add('cloth', new THREE.SphereGeometry(1, 22, 9, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.0865, 0.1, 0.109), [0, 0.176, -0.003], top, [-0.09, 0, 0]);
      b.add('cloth', peak(), HERE, shade(top, 0.75));
      b.add('cloth', ellipsoid(0.009, 0.006, 0.009, 8), [0, 0.276, -0.012], outfit.trim);
      break;
    case 'helmet':
      b.add('gloss', ellipsoid(0.124, 0.152, 0.15, 28), [0, 0.146, 0], outfit.id === 'biker' ? '#17181c' : top);
      b.add('gloss', new THREE.SphereGeometry(0.129, 24, 8, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.34, Math.PI * 0.26).scale(0.98, 1.2, 1.2), [0, 0.146, 0.002], '#27425c');
      b.add('gloss', ellipsoid(0.016, 0.153, 0.151, 20), [0, 0.148, -0.004], outfit.trim);
      b.add('gloss', ellipsoid(0.085, 0.04, 0.05, 16), [0, 0.045, 0.098], '#101114');
      break;
    case 'shades':
      hair();
      for (const s of [-1, 1]) {
        b.add('gloss', new THREE.CylinderGeometry(1, 1, 1, 18).rotateX(Math.PI / 2).scale(0.027, 0.0205, 0.005), [s * 0.033, 0.145, 0.099], '#0c0d10', [0, s * 0.24, 0]);
        b.beam('gloss', [s * 0.058, 0.152, 0.093], [s * 0.079, 0.15, 0.002], 0.005, '#d8a93f');
        b.beam('gloss', [0, 0.153, 0.107], [s * 0.058, 0.158, 0.094], 0.005, '#d8a93f');
      }
      break;
    case 'mask': {
      // Porcelain, painted like an azulejo.
      hair();
      b.add('gloss', new THREE.SphereGeometry(1, 22, 14, 0, Math.PI, 0, Math.PI).scale(0.084, 0.128, 0.112), [0, 0.13, 0.004], '#f7f4ec');
      for (const s of [-1, 1]) {
        b.add('cloth', ellipsoid(0.018, 0.009, 0.008, 12), [s * 0.033, 0.15, 0.104], '#10131a', [0, s * 0.35, s * 0.2]);
        b.add('gloss', new THREE.TorusGeometry(0.016, 0.004, 6, 16), [s * 0.042, 0.095, 0.097], '#1e64b7', [0, s * 0.5, 0]);
      }
      b.add('gloss', new THREE.OctahedronGeometry(0.017).scale(1, 1.5, 0.4), [0, 0.2, 0.0985], '#1e64b7');
      b.box('gloss', [0.04, 0.005, 0.008], [0, 0.062, 0.1], '#1e64b7');
      break;
    }
  }
  return b;
}

/** The peak of a cap: a half-moon that curves down at the sides. */
function peak(): THREE.BufferGeometry {
  const moon = new THREE.CylinderGeometry(0.079, 0.079, 0.007, 24, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.15).rotateX(0.14).translate(0, 0.193, 0.082);
  const position = moon.getAttribute('position');
  for (let i = 0; i < position.count; i += 1) position.setY(i, position.getY(i) - position.getX(i) ** 2 * 4.5);
  moon.computeVertexNormals();
  return moon;
}

/**
 * The burst at the muzzle: a small star across the bore and two crossed tongues of flame along it, all of them only light added to
 * what is behind. A hand's length, as a real one is, so it reads as a flash and not as a thing held in front of the gun.
 */
function muzzleFlash(): THREE.Mesh {
  // Worked out point by point rather than painted on a canvas: a figure can be built where there is no page to paint on.
  const SIZE = 64;
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const dx = ((x + 0.5) / SIZE) * 2 - 1;
      const dy = ((y + 0.5) / SIZE) * 2 - 1;
      const r = Math.hypot(dx, dy);
      const core = Math.exp(-r * r * 16);
      const glow = Math.max(0, 1 - r) ** 2 * 0.3;
      // Six thin rays, every other one shorter.
      const turn = Math.atan2(dy, dx) - 0.31;
      const reach = Math.cos(turn * 3) > 0 ? 0.96 : 0.7;
      const ray = Math.abs(Math.cos(turn * 3)) ** 46 * Math.max(0, 1 - r / reach) * 0.85;
      const light = Math.min(1, core + glow + ray);
      const heat = Math.min(1, core * 1.6 + ray * 0.5);
      pixels.set([255 * light, 255 * light * (0.6 + 0.4 * heat), 255 * light * (0.22 + 0.78 * heat), 255], (y * SIZE + x) * 4);
    }
  }
  const burst = new THREE.DataTexture(pixels, SIZE, SIZE, THREE.RGBAFormat);
  burst.colorSpace = THREE.SRGBColorSpace;
  burst.magFilter = burst.minFilter = THREE.LinearFilter;
  burst.needsUpdate = true;
  const star = new THREE.PlaneGeometry(0.2, 0.2).rotateX(Math.PI / 2).translate(0, -0.015, 0);
  const tongue = new THREE.PlaneGeometry(0.1, 0.3).translate(0, -0.1, 0);
  const cross = tongue.clone().rotateY(Math.PI / 2);
  const geometry = mergeGeometries([star, tongue, cross]);
  for (const part of [star, tongue, cross]) part.dispose();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: burst, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false }));
  mesh.renderOrder = 5;
  return mesh;
}

/** How far down the forearm each muzzle is: where its flash goes. */
const MUZZLE_M: Record<GearId, number> = { unarmed: 0, pistol: -0.215, smg: -0.385, emp: -0.36 };

function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

/**
 * Weapons point down the forearm (-y), so a raised arm aims them; +z is the top of the gun and the grip hangs towards -z.
 * Built to be read at arm's length in first person: slides, sights, guards and magazines are separate parts.
 */
export function buildWeapon(gear: GearId): THREE.Group {
  const b = new GeoBatch();
  const steel = '#24272c';
  const polymer = '#131417';
  const worn = '#3a3e45';
  /** A part given as length along the barrel, height and width, placed by how far forward and how high it is. */
  const part = (material: string, [long, high, wide]: readonly [number, number, number], forward: number, up: number, color: string, rake = 0): void => {
    b.add(material, new THREE.BoxGeometry(wide, long, high), [0, -forward, up], color, [rake, 0, 0]);
  };
  const tube = (material: string, radius: number, long: number, forward: number, up: number, color: string, sides = 12): void => {
    b.cylinder(material, [radius, radius, long], [0, -forward, up], color, sides);
  };
  /** Grip with a baseplate, raked back like a hand holds it, and the guard round the trigger. */
  const grip = (wide: number, long: number): void => {
    part('polymer', [0.048, long, wide], -0.012, -0.036, polymer, 0.22);
    part('gloss', [0.052, 0.008, wide + 0.004], -0.022, -0.036 - long / 2, steel, 0.22);
    part('polymer', [0.05, 0.005, 0.008], 0.048, -0.022, polymer);
    part('polymer', [0.005, 0.03, 0.008], 0.072, -0.008, polymer);
    part('gloss', [0.006, 0.02, 0.005], 0.04, -0.006, worn, -0.35);
  };

  if (gear === 'pistol') {
    // A service nine: steel slide over a polymer frame.
    part('gloss', [0.186, 0.028, 0.027], 0.086, 0.046, steel);
    part('gloss', [0.19, 0.004, 0.019], 0.086, 0.062, worn);
    for (let k = 0; k < 6; k += 1) part('polymer', [0.004, 0.022, 0.0285], -0.002 + k * 0.008, 0.046, '#0c0d0f');
    part('polymer', [0.034, 0.012, 0.0275], 0.11, 0.05, '#0a0a0b');
    tube('polymer', 0.0065, 0.012, 0.182, 0.047, '#050505');
    part('polymer', [0.15, 0.02, 0.026], 0.076, 0.024, polymer);
    part('polymer', [0.05, 0.007, 0.022], 0.135, 0.012, '#0c0d0f');
    part('gloss', [0.005, 0.007, 0.004], 0.172, 0.0655, '#d8d8d2');
    for (const x of [-0.007, 0.007]) b.box('gloss', [0.005, 0.006, 0.007], [x, 0.004, 0.0655], '#0c0d0f');
    grip(0.028, 0.095);
  } else if (gear === 'smg') {
    // A compact machine pistol: boxy receiver, stick magazine ahead of the guard, stub of a stock.
    part('gloss', [0.25, 0.056, 0.04], 0.1, 0.048, steel);
    part('polymer', [0.21, 0.008, 0.022], 0.1, 0.08, '#0c0d0f');
    for (let k = 0; k < 9; k += 1) part('gloss', [0.008, 0.005, 0.024], 0.012 + k * 0.022, 0.0855, worn);
    part('polymer', [0.11, 0.05, 0.046], 0.19, 0.044, polymer);
    for (let k = 0; k < 3; k += 1) part('polymer', [0.022, 0.012, 0.048], 0.158 + k * 0.03, 0.05, '#050505');
    tube('gloss', 0.017, 0.07, 0.275, 0.05, steel, 14);
    tube('gloss', 0.021, 0.036, 0.33, 0.05, worn, 14);
    tube('polymer', 0.009, 0.01, 0.35, 0.05, '#050505');
    part('polymer', [0.036, 0.16, 0.024], 0.125, -0.06, '#0e0f11', -0.12);
    part('gloss', [0.04, 0.008, 0.027], 0.135, -0.141, steel, -0.12);
    part('polymer', [0.03, 0.07, 0.028], 0.215, -0.012, polymer, -0.1);
    part('gloss', [0.012, 0.016, 0.006], 0.215, 0.097, steel);
    for (const x of [-0.009, 0.009]) b.box('gloss', [0.004, 0.01, 0.014], [x, 0.005, 0.094], steel);
    b.cylinder('gloss', [0.006, 0.006, 0.03], [0.03, -0.13, 0.062], worn, 8, [0, 0, Math.PI / 2]);
    part('gloss', [0.07, 0.036, 0.03], -0.05, 0.05, steel);
    part('polymer', [0.012, 0.07, 0.034], -0.088, 0.04, polymer);
    grip(0.03, 0.1);
  } else {
    // A pulse emitter: capacitor block and coils round a ceramic barrel, a dish at the mouth.
    part('gloss', [0.2, 0.064, 0.058], 0.085, 0.05, '#2b2f35');
    part('polymer', [0.13, 0.03, 0.05], 0.06, 0.094, '#16181b');
    for (let k = 0; k < 4; k += 1) part('glow', [0.018, 0.006, 0.03], 0.02 + k * 0.028, 0.111, '#47e4ff');
    tube('gloss', 0.03, 0.17, 0.25, 0.05, '#c9ced4', 16);
    for (const forward of [0.19, 0.235, 0.28]) b.add('glow', new THREE.TorusGeometry(0.036, 0.007, 6, 20).rotateX(Math.PI / 2), [0, -forward, 0.05], '#47e4ff');
    b.add('gloss', new THREE.CylinderGeometry(0.03, 0.056, 0.03, 18, 1, true), [0, -0.345, 0.05], '#2b2f35');
    b.add('glow', ellipsoid(0.022, 0.012, 0.022, 10), [0, -0.338, 0.05], '#bff6ff');
    part('polymer', [0.03, 0.07, 0.03], 0.19, -0.008, polymer, -0.1);
    part('gloss', [0.06, 0.03, 0.03], -0.04, 0.05, '#2b2f35');
    grip(0.03, 0.1);
  }
  const weapon = b.build({
    gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.72 }),
    polymer: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  });
  for (const mesh of weapon.children) mesh.castShadow = true;
  return weapon;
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
  figure.group.traverseVisible((node) => {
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
