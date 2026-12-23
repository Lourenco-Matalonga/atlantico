/**
 * A skeleton for the modelled people: twenty bones posed from the same joint angles the walk gives, written out as
 * skinning matrices. Bones have no rest rotation, so every turn here is in the figure's own space: +x is its left,
 * +y up, +z the way it faces.
 */
import * as THREE from 'three';
import type { Joints, Legs } from './gait';

export const BONE = { pelvis: 0, spine1: 1, spine2: 2, spine3: 3, neck: 4, head: 5, clavicleL: 6, upperarmL: 7, lowerarmL: 8, handL: 9, clavicleR: 10, upperarmR: 11, lowerarmR: 12, handR: 13, thighL: 14, calfL: 15, footL: 16, thighR: 17, calfR: 18, footR: 19 } as const;
export const BONE_COUNT = 20;
/** Floats per bone: three rows of a 3 × 4 matrix. */
export const BONE_FLOATS = 12;

export interface BoneRest {
  name: string;
  parent: number;
  head: readonly [number, number, number];
  tail: readonly [number, number, number];
}

export interface ArmPose {
  /** About the left-right axis; negative swings the arm forwards. */
  swing: number;
  /** About the upright axis: the arm carried across the chest or out to the side. */
  yaw: number;
  /** Held away from the body. */
  spread: number;
  /** How far the elbow is bent: 0 straight. */
  bend: number;
  /** The forearm turned about itself, towards palm-down. */
  roll: number;
  /** Somewhere the wrist is to be instead, in the figure's own space, and how far it has gone over to that: 0..1. */
  reach?: { to: THREE.Vector3; elbow: THREE.Vector3; share: number };
}

export interface RigPose {
  /** The pelvis: up from standing, and to the left. */
  rise: number;
  sway: number;
  lean: number;
  twist: number;
  /** The head on top of the chest: nodding forward and turned to the left. */
  nod: number;
  turn: number;
  thighs: readonly [number, number];
  shins: readonly [number, number];
  feet: readonly [number, number];
  legSpread: number;
  arms: readonly [ArmPose, ArmPose];
}

/** Arms and legs as the walk has them, the head keeping its eyes on the way ahead. */
export function rigPose(joints: Joints, nod: number, legSpread: number): RigPose {
  const arm = (side: 0 | 1): ArmPose => ({ swing: joints.arms[side], yaw: 0, spread: joints.spread, bend: -joints.forearms[side], roll: 0 });
  return { rise: joints.rise, sway: joints.sway, lean: joints.lean, twist: joints.twist, nod, turn: -joints.twist * 0.85, thighs: joints.thighs, shins: joints.shins, feet: joints.feet, legSpread, arms: [arm(0), arm(1)] };
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const DOWN = new THREE.Vector3(0, -1, 0);
const q = (): THREE.Quaternion => new THREE.Quaternion();
const v = (): THREE.Vector3 => new THREE.Vector3();
// Scratch, so that posing a crowd allocates nothing.
const [qa, qb, qc, qd, chest, leg] = [q(), q(), q(), q(), q(), q()];
const [va, vb, vc, vd, ve, vf] = [v(), v(), v(), v(), v(), v()];
const [ma, mb] = [new THREE.Matrix4(), new THREE.Matrix4()];

interface ArmRest {
  /** Brings the upper arm from where it was modelled to hanging straight down. */
  drop: THREE.Quaternion;
  /** The axis the elbow bends about once the arm hangs, and how far it is bent as modelled. */
  elbow: THREE.Vector3;
  bend: number;
  /** The forearm's own direction once the arm hangs. */
  forearm: THREE.Vector3;
  /** As modelled: which way the upper arm and the forearm run, the axis of the elbow between them, and how long they are. */
  upper: THREE.Vector3;
  lower: THREE.Vector3;
  hinge: THREE.Vector3;
  upperM: number;
  lowerM: number;
}

export class Skeleton {
  readonly heads: THREE.Vector3[];
  readonly parents: number[];
  /** What the walk needs to know to plant this figure's feet. */
  readonly legs: Legs;
  /** World rotation and position of every bone after the last `pose`. */
  readonly turns: THREE.Quaternion[] = Array.from({ length: BONE_COUNT }, q);
  readonly places: THREE.Vector3[] = Array.from({ length: BONE_COUNT }, v);
  private readonly thighFix: [THREE.Quaternion, THREE.Quaternion];
  private readonly calfFix: [THREE.Quaternion, THREE.Quaternion];
  private readonly arms: [ArmRest, ArmRest];
  /** How high the hip joints are over the pelvis bone. */
  private readonly hipOverPelvisM: number;

  constructor(bones: readonly BoneRest[]) {
    if (bones.length !== BONE_COUNT) throw new Error(`A figure needs ${BONE_COUNT} bones, not ${bones.length}`);
    this.heads = bones.map(({ head }) => new THREE.Vector3(...head));
    this.parents = bones.map(({ parent }) => parent);
    const { heads } = this;
    const along = (from: number, to: THREE.Vector3): THREE.Vector3 => to.clone().sub(heads[from]!).normalize();
    const ankle = (side: 0 | 1): THREE.Vector3 => heads[side === 0 ? BONE.footL : BONE.footR]!;
    const thighM = heads[BONE.thighL]!.distanceTo(heads[BONE.calfL]!);
    const shinM = heads[BONE.calfL]!.distanceTo(ankle(0));
    const ankleM = ankle(0).y;
    this.legs = { hipM: thighM + shinM + ankleM, thighM, shinM, ankleM };
    this.hipOverPelvisM = heads[BONE.thighL]!.y - heads[BONE.pelvis]!.y;
    const fix = (from: number, to: number): THREE.Quaternion => q().setFromUnitVectors(along(from, heads[to]!), DOWN);
    this.thighFix = [fix(BONE.thighL, BONE.calfL), fix(BONE.thighR, BONE.calfR)];
    this.calfFix = [fix(BONE.calfL, BONE.footL), fix(BONE.calfR, BONE.footR)];
    const arm = (upper: number, lower: number, hand: number): ArmRest => {
      const modelled = along(upper, heads[lower]!);
      const drop = q().setFromUnitVectors(modelled, DOWN);
      const forearm = along(lower, heads[hand]!).applyQuaternion(drop);
      const elbow = v().crossVectors(DOWN, forearm).normalize();
      const lowerDir = along(lower, heads[hand]!);
      return { drop, elbow, bend: DOWN.angleTo(forearm), forearm, upper: modelled, lower: lowerDir, hinge: v().crossVectors(modelled, lowerDir).normalize(), upperM: heads[upper]!.distanceTo(heads[lower]!), lowerM: heads[lower]!.distanceTo(heads[hand]!) };
    };
    this.arms = [arm(BONE.upperarmL, BONE.lowerarmL, BONE.handL), arm(BONE.upperarmR, BONE.lowerarmR, BONE.handR)];
    // A forearm hanging straight down: what is held in the hand is described as it lies then.
    this.held = this.arms.map((rest) => q().setFromAxisAngle(rest.elbow, -rest.bend).multiply(rest.drop).invert()) as [THREE.Quaternion, THREE.Quaternion];
  }

  /** Undoes the turn a forearm has when the arm hangs straight: `attach` something with it and it is placed as it would lie in a hanging hand. */
  readonly held: readonly [THREE.Quaternion, THREE.Quaternion];

  /** Pose the bones, and write their skinning matrices: `BONE_COUNT` × `BONE_FLOATS` numbers from `at`. */
  pose(p: RigPose, out: Float32Array, at: number): void {
    const { turns, places, heads, parents, legs } = this;
    // Trunk: the lean and the turn of the shoulders build up along the spine.
    const spine = (bone: number, share: number): void => {
      turns[bone]!.setFromAxisAngle(X, p.lean * share).multiply(qa.setFromAxisAngle(Y, p.twist * share));
    };
    turns[BONE.pelvis]!.identity();
    spine(BONE.spine1, 0.3);
    spine(BONE.spine2, 0.65);
    spine(BONE.spine3, 1);
    chest.copy(turns[BONE.spine3]!);
    turns[BONE.neck]!.copy(chest).multiply(qa.setFromAxisAngle(X, p.nod * 0.4)).multiply(qb.setFromAxisAngle(Y, p.turn * 0.4));
    turns[BONE.head]!.copy(chest).multiply(qa.setFromAxisAngle(X, p.nod)).multiply(qb.setFromAxisAngle(Y, p.turn));

    for (const side of [0, 1] as const) {
      const s = side === 0 ? 1 : -1;
      const [clavicle, upper, lower, hand] = side === 0 ? [BONE.clavicleL, BONE.upperarmL, BONE.lowerarmL, BONE.handL] : [BONE.clavicleR, BONE.upperarmR, BONE.lowerarmR, BONE.handR];
      const arm = p.arms[side];
      const rest = this.arms[side];
      // Shoulder: hang the arm, hold it out, swing it, carry it across.
      qa.setFromAxisAngle(Y, arm.yaw).multiply(qb.setFromAxisAngle(X, arm.swing)).multiply(qb.setFromAxisAngle(Z, s * arm.spread));
      qc.copy(chest).multiply(qa);
      turns[upper]!.copy(qc).multiply(rest.drop);
      // The collar bone gives a little to every lift of the arm.
      const lift = Math.max(0, -arm.swing - 0.9) * 0.18;
      turns[clavicle]!.copy(chest).multiply(qb.setFromAxisAngle(Z, s * lift));
      qd.setFromAxisAngle(rest.elbow, arm.bend - rest.bend);
      if (arm.roll !== 0) {
        // About the forearm as it lies once bent.
        va.copy(rest.forearm).applyQuaternion(qd);
        qd.premultiply(qb.setFromAxisAngle(va, -s * arm.roll));
      }
      turns[lower]!.copy(qc).multiply(qd).multiply(rest.drop);
      turns[hand]!.copy(turns[lower]!);

      const [thigh, calf, foot] = side === 0 ? [BONE.thighL, BONE.calfL, BONE.footL] : [BONE.thighR, BONE.calfR, BONE.footR];
      // The feet stay where they are while the hips sway over them.
      leg.setFromAxisAngle(X, p.thighs[side]).multiply(qa.setFromAxisAngle(Z, s * p.legSpread - p.sway / (legs.thighM + legs.shinM)));
      turns[thigh]!.copy(leg).multiply(this.thighFix[side]);
      leg.multiply(qa.setFromAxisAngle(X, p.shins[side]));
      turns[calf]!.copy(leg).multiply(this.calfFix[side]);
      turns[foot]!.copy(leg).multiply(qa.setFromAxisAngle(X, p.feet[side]));
    }

    // Hip joints at the height the walk asks for.
    places[BONE.pelvis]!.set(p.sway, legs.hipM + p.rise - this.hipOverPelvisM, heads[BONE.pelvis]!.z);
    for (let bone = 1; bone < BONE_COUNT; bone += 1) {
      const parent = parents[bone]!;
      places[bone]!.copy(heads[bone]!).sub(heads[parent]!).applyQuaternion(turns[parent]!).add(places[parent]!);
    }
    for (const side of [0, 1] as const) {
      const reach = p.arms[side].reach;
      if (reach && reach.share > 0) this.reach(side, reach.to, reach.elbow, reach.share);
    }
    for (let bone = 0; bone < BONE_COUNT; bone += 1) {
      const turn = turns[bone]!;
      // The matrix that takes a point modelled at rest to where the posed bone carries it.
      const { x, y, z, w } = turn;
      const [xx, yy, zz, xy, xz, yz, wx, wy, wz] = [x * x, y * y, z * z, x * y, x * z, y * z, w * x, w * y, w * z];
      const m = [1 - 2 * (yy + zz), 2 * (xy - wz), 2 * (xz + wy), 2 * (xy + wz), 1 - 2 * (xx + zz), 2 * (yz - wx), 2 * (xz - wy), 2 * (yz + wx), 1 - 2 * (xx + yy)] as const;
      const head = heads[bone]!;
      const place = places[bone]!;
      const o = at + bone * BONE_FLOATS;
      for (let row = 0; row < 3; row += 1) {
        const [a, b, c] = [m[row * 3]!, m[row * 3 + 1]!, m[row * 3 + 2]!];
        out[o + row * 4] = a;
        out[o + row * 4 + 1] = b;
        out[o + row * 4 + 2] = c;
        out[o + row * 4 + 3] = place.getComponent(row) - (a * head.x + b * head.y + c * head.z);
      }
    }
  }

  /** Bend an arm so that its wrist is at `to`, the elbow pointing towards `elbow`. */
  private reach(side: 0 | 1, to: THREE.Vector3, elbow: THREE.Vector3, share: number): void {
    const { turns, places, heads, parents } = this;
    const [upper, lower, hand] = side === 0 ? [BONE.upperarmL, BONE.lowerarmL, BONE.handL] : [BONE.upperarmR, BONE.lowerarmR, BONE.handR];
    const rest = this.arms[side];
    const shoulder = places[upper]!;
    const [a, b] = [rest.upperM, rest.lowerM];
    const line = va.copy(to).sub(shoulder);
    const far = Math.min(Math.max(line.length(), Math.abs(a - b) + 0.01), (a + b) * 0.998);
    line.normalize();
    // The elbow lies off the line from shoulder to wrist, on the side it is told to.
    const off = vb.copy(elbow).addScaledVector(line, -elbow.dot(line));
    if (off.lengthSq() < 1e-6) off.set(0, -1, 0).addScaledVector(line, line.y);
    off.normalize();
    const cos = (a * a + far * far - b * b) / (2 * a * far);
    const upperDir = vc.copy(line).multiplyScalar(cos).addScaledVector(off, Math.sqrt(Math.max(0, 1 - cos * cos)));
    const lowerDir = vd.copy(line).multiplyScalar(far).addScaledVector(upperDir, -a).normalize();
    // The upper arm takes its own direction and the axis of its elbow with it, so the joint folds the way it is made to.
    const hinge = ve.crossVectors(upperDir, lowerDir).normalize();
    const frame = (out: THREE.Matrix4, x: THREE.Vector3, z: THREE.Vector3): THREE.Matrix4 => out.makeBasis(x, vf.crossVectors(z, x), z);
    qa.setFromRotationMatrix(frame(ma, upperDir, hinge)).multiply(qb.setFromRotationMatrix(frame(mb, rest.upper, rest.hinge)).invert());
    qc.setFromUnitVectors(vf.copy(rest.lower).applyQuaternion(qa), lowerDir).multiply(qa);
    turns[upper]!.slerp(qa, share);
    turns[lower]!.slerp(qc, share);
    turns[hand]!.copy(turns[lower]!);
    for (const bone of [lower, hand]) {
      const parent = parents[bone]!;
      places[bone]!.copy(heads[bone]!).sub(heads[parent]!).applyQuaternion(turns[parent]!).add(places[parent]!);
    }
  }

  /** Where a point modelled at rest on a bone is now, in the figure's space. */
  carry(bone: number, rest: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(rest).sub(this.heads[bone]!).applyQuaternion(this.turns[bone]!).add(this.places[bone]!);
  }

  /** Put an object on a bone: `rest` is where it sits and how it is turned on the figure as modelled. */
  attach(bone: number, object: THREE.Object3D, rest: THREE.Vector3, turned: THREE.Quaternion): void {
    this.carry(bone, rest, object.position);
    object.quaternion.copy(this.turns[bone]!).multiply(turned);
  }
}

