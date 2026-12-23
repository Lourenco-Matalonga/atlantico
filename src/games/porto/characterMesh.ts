/**
 * The player: a modelled figure in whichever outfit the wardrobe says, with headgear and whatever is in their hand,
 * walking, running, jumping, riding and shooting on the same skeleton as everybody else.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FigureBatch, STYLE } from './figureBatch';
import { BODY, STANDING as UPRIGHT, blendJoints, strideOver, walkPose, type Joints, type Legs } from './gait';
import { clamp, damp } from './geoPhysics';
import { GeoBatch, disposeTree, ellipsoid } from './geometry';
import { People, pointOf, type Figure } from './people';
import { BONE, rigPose, type RigPose, type Skeleton } from './rig';
import type { GearId, HeadgearId, Look, OutfitId } from './types';
import { getOutfit, type Outfit } from './wardrobe';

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
/** Feet on the boards of the two machines; the hands go to the grips wherever those are. */
const SEATED: Record<Exclude<Stance, 'foot'>, Pose> = {
  scooter: { ...STANDING, lean: 0.2, head: -0.16, thighs: [-1.4, -1.4], shins: [1.36, 1.36], feet: [0.04, 0.04], arms: [-0.85, -0.85], forearms: [-0.85, -0.85], spread: 0.28, legSpread: 0.13 },
  superbike: { ...STANDING, lean: 0.8, head: -0.62, thighs: [-1.12, -1.12], shins: [1.95, 1.95], feet: [-0.35, -0.35], arms: [-0.74, -0.74], forearms: [-1.2, -1.2], spread: 0.44, legSpread: 0.2 },
};
/** Where the left hand holds the bars: to the side of, above and ahead of the hips. The right hand mirrors it. */
export const GRIPS: Record<Exclude<Stance, 'foot'>, readonly [number, number, number]> = { scooter: [0.27, 0.3, 0.56], superbike: [0.27, 0.13, 0.6] };
const JUMPING: Pose = { ...STANDING, lean: 0.15, thighs: [-0.9, 0.25], shins: [1.1, 0.7], feet: [0.3, 0.5], arms: [-0.9, 0.6], forearms: [-0.8, -0.8], spread: 0.35 };
/** Seconds to get from one kind of movement into another. */
const SETTLE_S = 0.2;
const STYLES: Partial<Record<OutfitId, number>> = { 'porto-kit': STYLE.stripes, neon: STYLE.neon, biker: STYLE.leather };
/** Trainers come white; these outfits have them another colour. */
const SHOE_DYES: Partial<Record<OutfitId, string>> = { neon: '#ffc64a', surfer: '#f0e4cc' };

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

const IDLE: CharacterMotion = { stance: 'foot', speedMs: 0, distanceM: 0, airM: 0, gear: 'unarmed', sinceShotS: Infinity, aim: 0, steer: 0 };
const IDENTITY = new THREE.Quaternion();
const ONE = new THREE.Matrix4();

/** Somebody in the saddle with their hands on the bars. */
export function seatedPose(stance: Exclude<Stance, 'foot'>, steer: number, skeleton: Skeleton): RigPose {
  const seat = SEATED[stance];
  const pose = rigPose(seat, seat.head, seat.legSpread);
  const [x, y, z] = GRIPS[stance];
  // Turning right pushes the left bar away and pulls the right one in.
  const hand = (s: 1 | -1): NonNullable<RigPose['arms'][0]['reach']> => ({ to: new THREE.Vector3(s * x, skeleton.legs.hipM + y, z + s * steer * 0.07), elbow: new THREE.Vector3(s * 0.7, -1, -0.45), share: 1 });
  return { ...pose, arms: [{ ...pose.arms[0], reach: hand(1) }, { ...pose.arms[1], reach: hand(-1) }] };
}

export class CharacterMesh {
  readonly group = new THREE.Group();
  private body: { figure: Figure; batch: FigureBatch; outfit: OutfitId } | null = null;
  private readonly headgear = new THREE.Group();
  /** In the right hand: the weapon and the flash at its muzzle. */
  private readonly grip = new THREE.Group();
  private readonly held = new THREE.Group();
  private readonly weapons = new Map<GearId, THREE.Group>();
  private readonly flash: THREE.Mesh;
  private raised = 0;
  private braced = 0;
  private seated = 0;
  private look: Look;
  private worn = '';
  private hatted = '';
  private pose: Pose = STANDING;
  private motion: CharacterMotion = IDLE;
  /** What they were doing, how they stood when it changed, and how far they are into the new thing. */
  private doing = 'foot';
  private before: Pose = STANDING;
  private settled = 1;
  /** Strides walked, and the distance they were counted up to. */
  private stride = 0;
  private walkedM = 0;
  private ageS = 0;
  private gone = false;
  private readonly palm = new THREE.Vector3();
  private readonly crown = new THREE.Vector3();

  constructor(
    look: Look,
    private readonly people: People = new People(),
  ) {
    this.look = look;
    this.flash = muzzleFlash();
    this.flash.visible = false;
    // The grip of a weapon lies in the palm; its barrel runs above the hand.
    this.held.position.set(0, 0.012, 0.046);
    this.held.add(this.flash);
    this.grip.add(this.held);
    this.grip.visible = this.headgear.visible = false;
    this.group.add(this.headgear, this.grip);
    this.wear(look);
  }

  /** How high the hips are when standing: what puts them on a saddle. */
  get hipM(): number {
    return this.legs.hipM;
  }

  private get legs(): Legs {
    return this.body?.figure.skeleton.legs ?? BODY;
  }

  /** Change clothes. The new outfit is on as soon as it has been fetched; until then the old one stays. */
  wear(look: Look): void {
    const key = JSON.stringify(look);
    if (key === this.worn) return;
    this.worn = key;
    this.look = look;
    if (this.body?.outfit === look.outfit) {
      this.dress();
      return;
    }
    const { outfit } = look;
    void this.people
      .load(`player-${outfit}`)
      .then((figure) => {
        // Changed their mind since, or left.
        if (this.gone || this.look.outfit !== outfit || this.body?.outfit === outfit) return;
        this.body?.batch.dispose();
        const batch = new FigureBatch(figure.near, figure.sheet, 1);
        batch.mesh.setMatrixAt(0, ONE);
        this.body = { figure, batch, outfit };
        this.group.add(batch.mesh);
        const { r } = figure.hands;
        this.palm.copy(pointOf(r.wrist)).lerp(pointOf(r.middle), 0.72);
        this.dress();
        this.draw();
      })
      .catch(() => undefined);
  }

  private dress(): void {
    const { body, look } = this;
    if (!body) return;
    const outfit = getOutfit(look.outfit);
    const top = look.topColor ?? outfit.top;
    const { head } = body.figure;
    // Under a cap the hair shows only below its rim; inside a helmet, not at all.
    const hatM = look.headgear === 'cap' ? head.topM - 0.07 : look.headgear === 'helmet' ? 0.01 : 0;
    body.batch.dress(0, { top, bottom: outfit.legs, trim: outfit.trim, hair: HAIR, shoes: SHOE_DYES[outfit.id] ?? '#ffffff', style: STYLES[outfit.id] ?? STYLE.plain, hatM, hatAtM: (head.frontM + head.backM) / 2 });
    const hat = `${look.headgear}/${top}/${outfit.id}`;
    if (hat === this.hatted) return;
    this.hatted = hat;
    for (const child of [...this.headgear.children]) {
      this.headgear.remove(child);
      disposeTree(child);
    }
    const made = headgearFor(look.headgear, top, outfit, head);
    if (made) this.headgear.add(made);
    this.crown.set(0, head.eyes[1], head.eyes[2]);
  }

  update(m: CharacterMotion, dt: number): void {
    this.ageS += dt;
    this.motion = m;
    const doing = m.stance === 'foot' && m.airM > 0.05 ? 'air' : m.stance;
    if (doing !== this.doing) {
      this.doing = doing;
      this.before = this.pose;
      this.settled = 0;
    }
    this.settled = Math.min(1, this.settled + dt / SETTLE_S);
    const target = doing === 'air' ? JUMPING : m.stance === 'foot' ? this.walking(m) : SEATED[m.stance];
    // Only a change of movement is eased: once walking, the feet keep exact time with the ground.
    this.pose = this.settled < 1 ? blend(this.before, target, this.settled * this.settled * (3 - 2 * this.settled)) : target;

    const armed = m.gear !== 'unarmed';
    for (const [id, mesh] of this.weapons) mesh.visible = id === m.gear;
    if (armed && !this.weapons.has(m.gear)) {
      const mesh = buildWeapon(m.gear);
      this.weapons.set(m.gear, mesh);
      this.held.add(mesh);
    }
    const sighted = m.aiming === true && armed;
    const aiming = sighted || m.sinceShotS < 0.7;
    const riding = m.stance !== 'foot';
    const ease = (now: number, to: number, rate: number): number => (dt > 0 ? damp(now, to, rate, dt) : to);
    // The weapon comes up and goes down again over a few frames; it never jumps between the two.
    this.raised = ease(this.raised, aiming ? 1 : 0, 16);
    this.braced = ease(this.braced, sighted && !riding ? 1 : 0, 12);
    this.seated = ease(this.seated, riding ? 1 : 0, 14);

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
    this.draw();
  }

  /** Strike a pose at once. */
  freeze(stance: Exclude<Stance, 'foot'>): void {
    this.pose = SEATED[stance];
    this.motion = { ...IDLE, stance };
    this.seated = 1;
    this.draw();
  }

  dispose(): void {
    this.gone = true;
    this.body?.batch.dispose();
    this.body = null;
    disposeTree(this.headgear);
    disposeTree(this.grip);
  }

  /** On foot: strides counted from the ground actually covered, and breath while standing. */
  private walking({ speedMs, distanceM }: CharacterMotion): Pose {
    const speed = Math.abs(speedMs);
    const stepM = Math.abs(distanceM - this.walkedM);
    this.walkedM = distanceM;
    if (stepM < 3) this.stride += strideOver(stepM, speed);
    const joints = walkPose(this.stride, speed, this.legs);
    const breath = Math.sin(this.ageS * 1.7) * 0.008;
    return { ...joints, lean: joints.lean + breath, head: -joints.lean * 0.7, legSpread: STANDING.legSpread * (1 - clamp(speed, 0, 1)) };
  }

  /** Bones, and then everything that hangs from them. */
  private draw(): void {
    const { body, motion: m, pose } = this;
    this.grip.visible = this.headgear.visible = body !== null;
    if (!body) return;
    const { skeleton } = body.figure;
    const armed = m.gear !== 'unarmed';
    const riding = m.stance !== 'foot';
    const running = !riding && Math.abs(m.speedMs) > 3;
    const rig = rigPose(pose, pose.head, pose.legSpread);
    let [left, right] = rig.arms;
    let { twist, lean, turn } = rig;

    if (this.seated > 0.01 && riding) {
      const bars = seatedPose(m.stance as Exclude<Stance, 'foot'>, m.steer, skeleton).arms;
      left = { ...left, reach: { ...bars[0].reach!, share: this.seated } };
      right = { ...right, reach: { ...bars[1].reach!, share: this.seated } };
    }
    if (armed && !riding) {
      // Carried low beside the thigh, muzzle to the ground a pace ahead: the arm swings less for the weight in it.
      const carry = (1 - this.raised) * (running ? 0.35 : 1);
      right = { ...right, swing: mix(right.swing, right.swing * 0.3 - 0.1, carry), bend: mix(right.bend, 0.42, carry), spread: mix(right.spread, 0.1, carry), roll: 0 };
    }
    if (this.raised > 0.01) {
      const up = this.raised;
      // On foot the whole body has already turned; in the saddle only the arm and shoulders can.
      const round = riding ? clamp(-m.aim, -2.4, 2.4) : 0;
      // Each shot throws the muzzle up and the shoulder back; both settle before the next.
      const kick = armed ? Math.max(0, 1 - m.sinceShotS * 9) : 0;
      const punch = !armed ? Math.max(0, 1 - m.sinceShotS * 4) : 0;
      twist = mix(twist, round * 0.3 - this.braced * 0.38, up);
      lean -= kick * 0.025 * up;
      right = {
        swing: mix(right.swing, -Math.PI / 2 - lean - (armed ? 0 : 0.1) - kick * 0.13, up),
        yaw: mix(right.yaw, round * 0.7 + this.braced * 0.34, up),
        spread: mix(right.spread, 0.02, up),
        bend: mix(right.bend, armed ? 0.06 + this.braced * 0.14 : 1.5 * (1 - punch), up),
        roll: 0,
        ...(right.reach ? { reach: { ...right.reach, share: right.reach.share * (1 - up) } } : {}),
      };
      turn = mix(turn, 0.3 * this.braced, up);
    }
    const posed: RigPose = { ...rig, twist, lean, turn, arms: [left, right] };
    skeleton.pose(posed, body.batch.poses, 0);
    if (this.braced > 0.01) {
      // The other hand comes across to the weapon: a square, two-handed hold with the shoulders turned into it.
      const support = skeleton.carry(BONE.handR, this.palm, new THREE.Vector3()).add(new THREE.Vector3(0.035, -0.045, m.gear === 'pistol' ? -0.005 : 0.2));
      const hold = { to: support, elbow: new THREE.Vector3(0.6, -1, 0.1), share: this.braced };
      skeleton.pose({ ...posed, arms: [{ ...left, reach: hold }, right] }, body.batch.poses, 0);
    }
    body.batch.show(1);
    skeleton.attach(BONE.head, this.headgear, this.crown, IDENTITY);
    skeleton.attach(BONE.handR, this.grip, this.palm, skeleton.held[1]);
  }
}

function blend(from: Pose, to: Pose, t: number): Pose {
  return { ...blendJoints(from, to, t), head: from.head + (to.head - from.head) * t, legSpread: from.legSpread + (to.legSpread - from.legSpread) * t };
}

// ----------------------------------------------------------------------------- headgear

/** A crash helmet about the middle of the head: shell, visor, a stripe over the crown and the chin bar. White where it takes its wearer's colour. */
export function helmetGeometry(shell = '#ffffff', stripe = '#d9d9d9'): THREE.BufferGeometry {
  const b = new GeoBatch();
  // Egg-shaped: fuller at the back of the skull, drawn in towards the chin.
  const egg = ellipsoid(0.118, 0.138, 0.146, 28);
  const at = egg.getAttribute('position');
  for (let i = 0; i < at.count; i += 1) {
    const low = Math.max(0, -at.getY(i) / 0.138);
    at.setXYZ(i, at.getX(i) * (1 - 0.16 * low * low), at.getY(i), at.getZ(i) * (1 - 0.1 * low) + 0.012 * low);
  }
  egg.computeVertexNormals();
  b.add('gloss', egg, [0, 0.006, 0], shell);
  // The visor: a smoked band from temple to temple, in a dark rubber surround.
  const band = (radius: number, from: number, sweep: number): THREE.BufferGeometry => new THREE.SphereGeometry(radius, 26, 8, Math.PI * (0.5 - from), Math.PI * from * 2, Math.PI * (0.5 - sweep * 0.5) - 0.1, Math.PI * sweep).scale(0.95, 1.1, 1.17);
  b.add('gloss', band(0.1265, 0.37, 0.25), [0, 0.006, 0.002], '#0b0d10');
  b.add('gloss', band(0.1285, 0.34, 0.2), [0, 0.006, 0.002], '#3d5670');
  b.add('gloss', ellipsoid(0.014, 0.14, 0.148, 20), [0, 0.008, -0.004], stripe);
  // The chin bar and its vents.
  b.add('gloss', ellipsoid(0.1, 0.056, 0.076, 18), [0, -0.076, 0.056], shell);
  for (const x of [-0.022, 0.022]) b.box('gloss', [0.026, 0.006, 0.008], [x, -0.076, 0.13], '#0b0d10');
  const built = b.build({ gloss: PLACEHOLDER });
  return (built.children[0] as THREE.Mesh).geometry;
}
const PLACEHOLDER = new THREE.MeshBasicMaterial();

/** Where a helmet's middle goes on a head, and how much bigger than the pattern it is: the same for the player and for whoever else rides. */
export function helmetFit({ eyes, halfWidthM, frontM, backM }: Figure['head']): { at: THREE.Vector3; scale: number } {
  return { at: new THREE.Vector3(0, eyes[1] - 0.002, (frontM + backM) / 2 - 0.008), scale: (halfWidthM + 0.04) / 0.118 };
}

/** A policeman's navy cap, cut for one head, with the wearer's eyes at the origin. */
export function policeCap(head: Figure['head']): THREE.BufferGeometry {
  const b = new GeoBatch();
  const brow = head.frontM - 0.03;
  const deep = (brow - head.backM) / 2;
  const midZ = (brow + head.backM) / 2 - head.eyes[2];
  capOn(b, { rim: head.topM - head.eyes[1] - 0.076, wide: head.halfWidthM, deep, midZ }, '#18223c', '#18223c');
  b.box('cloth', [0.05, 0.026, 0.008], [0, head.topM - head.eyes[1] - 0.036, midZ + deep + 0.006], '#e8e6df');
  return (b.build({ cloth: PLACEHOLDER }).children[0] as THREE.Mesh).geometry;
}

/** Over the hair, pulled down at the back. */
function capOn(b: GeoBatch, { rim, wide, deep, midZ }: { rim: number; wide: number; deep: number; midZ: number }, dye: string, button: string): void {
  b.add('cloth', new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(wide + 0.012, 0.102, deep + 0.02), [0, rim, midZ - 0.004], dye, [-0.13, 0, 0]);
  b.add('cloth', peak(wide + 0.004).translate(0, rim + 0.014, midZ + deep * 0.8), HERE, shade(dye, 0.75));
  b.add('cloth', ellipsoid(0.009, 0.006, 0.009, 8), [0, rim + 0.101, midZ - 0.018], button);
}

/** Made to measure, with the wearer's eyes at the origin. */
function headgearFor(headgear: HeadgearId, top: string, outfit: Outfit, head: Figure['head']): THREE.Group | null {
  if (headgear === 'none') return null;
  const [, eyeY, eyeZ] = head.eyes;
  const b = new GeoBatch();
  // The skull without the nose: how wide, how deep, and where its middle is.
  const brow = head.frontM - 0.03;
  const deep = (brow - head.backM) / 2;
  const midZ = (brow + head.backM) / 2 - eyeZ;
  const crown = head.topM - eyeY;
  const wide = head.halfWidthM;
  const gap = head.eyeGapM;
  switch (headgear) {
    case 'cap': {
      capOn(b, { rim: crown - 0.076, wide, deep, midZ }, top, outfit.trim);
      break;
    }
    case 'helmet': {
      const fit = helmetFit(head);
      const helmet = new THREE.Mesh(helmetGeometry(outfit.id === 'biker' ? '#17181c' : top, outfit.trim), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.12 }));
      helmet.position.set(0, fit.at.y - eyeY, fit.at.z - eyeZ);
      helmet.scale.setScalar(fit.scale);
      helmet.castShadow = true;
      return new THREE.Group().add(helmet);
    }
    case 'shades': {
      const glass = 0.021;
      for (const s of [-1, 1]) {
        b.add('gloss', new THREE.CylinderGeometry(1, 1, 1, 18).rotateX(Math.PI / 2).scale(0.027, 0.0205, 0.005), [s * gap, -0.003, glass], '#0c0d10', [0, s * 0.24, 0]);
        b.beam('gloss', [s * (gap + 0.026), 0.004, glass - 0.006], [s * (wide - 0.004), 0.002, midZ + 0.012], 0.005, '#d8a93f');
        b.beam('gloss', [0, 0.005, glass + 0.006], [s * (gap + 0.026), 0.008, glass - 0.005], 0.005, '#d8a93f');
      }
      break;
    }
    case 'mask': {
      // Porcelain, painted like an azulejo.
      const face = head.frontM - eyeZ + 0.004;
      b.add('gloss', new THREE.SphereGeometry(1, 24, 14, 0, Math.PI, 0, Math.PI).scale(wide * 0.98, 0.125, face - midZ * 0.4), [0, -0.022, midZ * 0.4], '#f7f4ec');
      for (const s of [-1, 1]) {
        b.add('cloth', ellipsoid(0.018, 0.009, 0.008, 12), [s * gap, 0.002, face * 0.8], '#10131a', [0, s * 0.35, s * 0.2]);
        b.add('gloss', new THREE.TorusGeometry(0.015, 0.004, 6, 16), [s * (gap + 0.012), -0.052, face * 0.72], '#1e64b7', [0, s * 0.5, 0]);
      }
      b.add('gloss', new THREE.OctahedronGeometry(0.016).scale(1, 1.5, 0.4), [0, 0.052, face * 0.83], '#1e64b7');
      b.box('gloss', [0.04, 0.005, 0.008], [0, -0.088, face * 0.8], '#1e64b7');
      break;
    }
  }
  const made = b.build({
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
    gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.14 }),
  });
  for (const part of made.children) part.castShadow = true;
  return made;
}
const HERE = [0, 0, 0] as const;

/** The peak of a cap: a half-moon that curves down at the sides, from its back edge at the origin. */
function peak(radiusM: number): THREE.BufferGeometry {
  const moon = new THREE.CylinderGeometry(radiusM, radiusM, 0.007, 24, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.05).rotateX(0.16);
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

/** Eased turn of the whole figure, so it wheels round instead of snapping. */
export function easeAngle(current: number, target: number, rate: number, dt: number): number {
  const turn = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return damp(0, turn, rate, dt) + current;
}
