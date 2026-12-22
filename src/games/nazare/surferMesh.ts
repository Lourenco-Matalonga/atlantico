/**
 * Surfer, tow board, safety jet-ski and rope. Local axes: +x nose, +y up, +z the
 * right-hand rail. Poses are drawn for a right (wall on +z) and mirrored through
 * `facing` for a left, so the surfer always rides chest to the wall.
 */
import * as THREE from 'three';
import { disposeTree, fuse, painted } from './meshKit';

type V3 = readonly [number, number, number];

interface Pose {
  hip: V3;
  chest: V3;
  frontHand: V3;
  backHand: V3;
}

const POSES = {
  stand: { hip: [-0.04, 0.8, -0.08], chest: [0.07, 1.3, 0.0], frontHand: [0.8, 1.12, 0.12], backHand: [-0.72, 1.14, 0.02] },
  tow: { hip: [-0.24, 0.74, -0.1], chest: [-0.22, 1.24, -0.02], frontHand: [0.36, 1.12, 0.12], backHand: [0.34, 1.1, -0.06] },
  tuck: { hip: [-0.14, 0.42, -0.18], chest: [0.16, 0.76, 0.05], frontHand: [0.82, 0.62, 0.22], backHand: [-0.5, 0.52, 0.4] },
  // Up the face: weight through the toes, leading hand reaching for the wall.
  carveUp: { hip: [-0.06, 0.58, 0.02], chest: [0.14, 0.97, 0.32], frontHand: [0.66, 0.6, 0.78], backHand: [-0.62, 1.42, 0.1] },
  // Down the face: sitting on the heels, trailing hand near the water.
  carveDown: { hip: [-0.08, 0.56, -0.32], chest: [0.1, 1.0, -0.36], frontHand: [0.74, 1.3, -0.16], backHand: [-0.46, 0.62, -0.84] },
  cheer: { hip: [-0.02, 0.84, -0.04], chest: [0.02, 1.36, 0], frontHand: [0.3, 1.84, 0.42], backHand: [-0.3, 1.86, -0.5] },
} satisfies Record<string, Pose>;

const FRONT_FOOT = new THREE.Vector3(0.4, 0.13, 0.02);
const BACK_FOOT = new THREE.Vector3(-0.42, 0.13, -0.02);
const THIGH = 0.45;
const SHIN = 0.47;
const UPPER_ARM = 0.31;
const FOREARM = 0.33;

export interface SurferMotion {
  /** -1 = hard on the left rail, +1 = hard on the right one. */
  lean: number;
  /** Which side the wall is on: +1 right, -1 left, and everything between while turning round. */
  facing: number;
  crouch: number;
  towing: number;
  cheering: number;
  /** 0 = riding, 1 = rag doll. */
  tumble: number;
  clock: number;
}

/** Capsule stretched between two joints every frame. */
class Limb {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private readonly span = new THREE.Vector3();

  constructor(radius: number, length: number, material: THREE.Material) {
    this.mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 10), material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  set(a: THREE.Vector3, b: THREE.Vector3): void {
    this.span.subVectors(b, a);
    this.mesh.position.addVectors(a, b).multiplyScalar(0.5);
    this.mesh.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.span.normalize());
  }
}

function boardGeometry(): THREE.BufferGeometry {
  const sections = 30;
  const around = 10;
  const tail = -1.4;
  const nose = 1.72;
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const yellow = new THREE.Color('#ffc814');
  const orange = new THREE.Color('#ff5a12');
  const white = new THREE.Color('#fff7e4');
  const tint = new THREE.Color();
  for (let i = 0; i <= sections; i += 1) {
    const s = i / sections;
    const x = tail + (nose - tail) * s;
    // A gun: pin tail, widest just behind the middle, long drawn-out nose.
    const half = 0.262 * Math.min(1, Math.pow(Math.sin(Math.PI * Math.min(Math.max(s * 0.93 + 0.035, 0), 1)), 0.72)) * (1 - 0.28 * Math.max(s - 0.62, 0) / 0.38);
    const rocker = 0.34 * Math.max(s - 0.55, 0) ** 2 + 0.24 * Math.max(0.16 - s, 0) ** 1.4;
    const thick = 0.052 * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(Math.max(s, 0.03), 0.97)));
    for (let k = 0; k <= around; k += 1) {
      const a = (k / around) * Math.PI * 2;
      const side = Math.cos(a);
      positions.push(x, 0.045 + rocker + Math.sin(a) * thick, Math.sign(side) * Math.abs(side) ** 0.7 * half);
      const deck = Math.sin(a) > -0.1;
      const rail = Math.abs(side) > 0.86;
      tint.copy(deck ? yellow : white);
      if (s > 0.8 || s < 0.07) tint.copy(orange);
      else if (rail || (deck && Math.abs(side) < 0.2)) tint.copy(s > 0.1 ? orange : white);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  const stride = around + 1;
  for (let i = 0; i < sections; i += 1) {
    for (let k = 0; k < around; k += 1) {
      const a = i * stride + k;
      index.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
    }
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shell.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shell.setIndex(index);
  shell.computeVertexNormals();
  const solid = shell.toNonIndexed();
  shell.dispose();

  const fin = (z: number): THREE.BufferGeometry =>
    painted(new THREE.ConeGeometry(0.09, 0.26, 4), '#22303c', { at: [-1.02, -0.11, z], turn: [Math.PI, 0, 0.35], scale: [1.1, 1, 0.16] });
  const strap = (x: number): THREE.BufferGeometry =>
    painted(new THREE.TorusGeometry(0.135, 0.022, 5, 12, Math.PI), '#1b1f26', { at: [x, 0.1, 0], turn: [0, 0.35, 0], scale: [1, 0.82, 1.6] });
  return fuse([
    solid,
    fin(0.13),
    fin(-0.13),
    strap(FRONT_FOOT.x),
    strap(BACK_FOOT.x),
    painted(new THREE.BoxGeometry(0.52, 0.018, 0.3), '#2a2f38', { at: [-0.5, 0.1, 0] }),
    painted(new THREE.BoxGeometry(0.5, 0.012, 0.3), '#f4ead2', { at: [0.42, 0.1, 0] }),
  ]);
}

function torsoGeometry(): THREE.BufferGeometry {
  // Origin at the hips, +y to the neck, +z out of the chest.
  return fuse([
    painted(new THREE.CapsuleGeometry(0.155, 0.2, 5, 14), '#15181f', { at: [0, 0.08, 0], scale: [1.05, 1, 0.8] }),
    // Inflatable vest, collar and reflective tape.
    painted(new THREE.CapsuleGeometry(0.2, 0.22, 6, 16), '#ff5f1f', { at: [0, 0.38, 0], scale: [1.05, 1, 0.82] }),
    painted(new THREE.CylinderGeometry(0.217, 0.213, 0.05, 18), '#f2f6d8', { at: [0, 0.3, 0], scale: [1, 1, 0.83] }),
    painted(new THREE.CylinderGeometry(0.213, 0.217, 0.05, 18), '#f2f6d8', { at: [0, 0.44, 0], scale: [1, 1, 0.83] }),
    painted(new THREE.BoxGeometry(0.035, 0.36, 0.02), '#1b1f26', { at: [0, 0.38, 0.167] }),
    painted(new THREE.TorusGeometry(0.1, 0.045, 7, 14), '#e14a10', { at: [0, 0.59, -0.01], turn: [Math.PI / 2, 0, 0] }),
    painted(new THREE.SphereGeometry(0.105, 10, 8), '#1f4fb0', { at: [0.215, 0.5, 0] }),
    painted(new THREE.SphereGeometry(0.105, 10, 8), '#1f4fb0', { at: [-0.215, 0.5, 0] }),
  ]);
}

function headGeometry(): THREE.BufferGeometry {
  return fuse([
    painted(new THREE.SphereGeometry(0.118, 16, 12), '#c98f68', { scale: [0.92, 1.12, 1] }),
    painted(new THREE.SphereGeometry(0.133, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), '#14171d', { at: [0, 0.012, -0.014], turn: [-0.42, 0, 0], scale: [0.95, 1.1, 1.02] }),
    painted(new THREE.BoxGeometry(0.03, 0.05, 0.04), '#b97f59', { at: [0, -0.01, 0.12] }),
    painted(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 10), '#14171d', { at: [0, -0.14, -0.01] }),
  ]);
}

const scratchA = new THREE.Vector3();
const scratchB = new THREE.Vector3();

/** Two-bone IK: places the middle joint, bending toward `pole`. Clamps `end` to the reach. */
function bend(root: THREE.Vector3, end: THREE.Vector3, upper: number, lower: number, pole: THREE.Vector3, out: THREE.Vector3): void {
  scratchA.subVectors(end, root);
  const reach = Math.min(scratchA.length(), (upper + lower) * 0.998);
  scratchA.normalize();
  end.copy(root).addScaledVector(scratchA, reach);
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const off = Math.sqrt(Math.max(upper * upper - along * along, 0));
  scratchB.copy(pole).addScaledVector(scratchA, -pole.dot(scratchA)).normalize();
  out.copy(root).addScaledVector(scratchA, along).addScaledVector(scratchB, off);
}

const KNEE_POLE_FRONT: V3 = [0.45, 0.25, 0.85];
const KNEE_POLE_BACK: V3 = [0.1, 0.25, 0.95];
const ELBOW_POLE_FRONT: V3 = [0.1, -0.9, 0.35];
const ELBOW_POLE_BACK: V3 = [-0.35, -0.85, 0.2];

export class SurferMesh {
  /** Positioned and oriented by the engine: +x along the track, +y off the water. */
  readonly group = new THREE.Group();
  /** World position of the tow handle after `update`. */
  readonly hands = new THREE.Vector3();

  private readonly roll = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly board: THREE.Mesh;
  private readonly torso: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly limbs: Record<'thighF' | 'shinF' | 'thighB' | 'shinB' | 'armF' | 'foreF' | 'armB' | 'foreB' | 'footF' | 'footB', Limb>;

  private readonly hip = new THREE.Vector3();
  private readonly chest = new THREE.Vector3();
  private readonly frontHand = new THREE.Vector3();
  private readonly backHand = new THREE.Vector3();
  private readonly mid = new THREE.Vector3();
  private readonly end = new THREE.Vector3();
  private readonly root = new THREE.Vector3();
  private readonly axisX = new THREE.Vector3();
  private readonly axisY = new THREE.Vector3();
  private readonly axisZ = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();
  private readonly target = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();
  private facing = 1;

  constructor(scale: number) {
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.02 });
    const suit = new THREE.MeshStandardMaterial({ color: '#14171e', roughness: 0.38 });
    const cobalt = new THREE.MeshStandardMaterial({ color: '#1f4fb0', roughness: 0.4 });
    const skin = new THREE.MeshStandardMaterial({ color: '#c98f68', roughness: 0.6 });
    this.board = new THREE.Mesh(boardGeometry(), paint);
    this.torso = new THREE.Mesh(torsoGeometry(), paint);
    this.head = new THREE.Mesh(headGeometry(), paint);
    for (const mesh of [this.board, this.torso, this.head]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    this.limbs = {
      thighF: new Limb(0.088, 0.3, suit),
      shinF: new Limb(0.064, 0.36, cobalt),
      thighB: new Limb(0.088, 0.3, suit),
      shinB: new Limb(0.064, 0.36, cobalt),
      armF: new Limb(0.056, 0.22, cobalt),
      foreF: new Limb(0.045, 0.26, suit),
      armB: new Limb(0.056, 0.22, cobalt),
      foreB: new Limb(0.045, 0.26, suit),
      footF: new Limb(0.047, 0.15, skin),
      footB: new Limb(0.047, 0.15, skin),
    };
    this.body.add(this.torso, this.head, ...Object.values(this.limbs).map((limb) => limb.mesh));
    this.roll.add(this.board, this.body);
    this.group.add(this.roll);
    this.group.scale.setScalar(scale);
  }

  /** First person: the lens sits where the surfer's head is, so only the board is drawn. */
  showBody(visible: boolean): void {
    this.body.visible = visible;
  }

  update(m: SurferMotion): void {
    const { stand, tow, tuck, carveUp, carveDown, cheer } = POSES;
    const carve = Math.min(Math.abs(m.lean), 1) * (1 - 0.55 * m.crouch);
    this.facing = m.facing;
    // Leaning toward the wall climbs it, whichever side the wall is on.
    const turned = m.lean * m.facing > 0 ? carveUp : carveDown;
    const blend = (key: keyof Pose, out: THREE.Vector3): void => {
      out.set(...stand[key]);
      out.lerp(this.target.set(...tuck[key]), m.crouch * (1 - m.towing));
      out.lerp(this.target.set(...turned[key]), carve * (1 - m.towing));
      out.lerp(this.target.set(...tow[key]), m.towing);
      out.lerp(this.target.set(...cheer[key]), m.cheering);
      out.z *= m.facing;
    };
    blend('hip', this.hip);
    blend('chest', this.chest);
    blend('frontHand', this.frontHand);
    blend('backHand', this.backHand);

    // Knees soak up the chop; hands never stay still.
    const buzz = Math.sin(m.clock * 13) * 0.012 + Math.sin(m.clock * 7.3) * 0.018;
    this.hip.y += buzz;
    this.chest.y += buzz * 0.6;
    this.frontHand.y += Math.sin(m.clock * 5.1) * 0.035;
    this.backHand.y += Math.sin(m.clock * 4.3 + 1) * 0.045;
    if (m.cheering > 0) this.frontHand.x += Math.sin(m.clock * 9) * 0.12 * m.cheering;
    if (m.tumble > 0) {
      const flail = (phase: number, size: number): number => Math.sin(m.clock * 9 + phase) * size * m.tumble;
      this.frontHand.add(this.target.set(flail(0, 0.4), flail(1.4, 0.6), flail(2.2, 0.5)));
      this.backHand.add(this.target.set(flail(3, 0.4), flail(4.1, 0.6), flail(5, 0.5)));
    }

    // ---- torso: up the spine, opened toward the nose
    this.axisY.subVectors(this.chest, this.hip).normalize();
    this.axisZ.set(0.55 - 0.3 * m.towing, 0, 0.85 * m.facing).normalize();
    this.axisZ.addScaledVector(this.axisY, -this.axisZ.dot(this.axisY)).normalize();
    this.axisX.crossVectors(this.axisY, this.axisZ);
    this.torso.position.copy(this.hip);
    this.torso.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.axisX, this.axisY, this.axisZ));

    // Shoulders follow the torso; the front shoulder is the one nearer the nose, which
    // is the surfer's left on a right-hander and their right on a left-hander.
    const shoulder = (side: number, out: THREE.Vector3): THREE.Vector3 =>
      out.copy(this.hip).addScaledVector(this.axisY, 0.5).addScaledVector(this.axisX, 0.225 * side * m.facing);

    this.arm('armF', 'foreF', shoulder(1, this.root), this.frontHand, ELBOW_POLE_FRONT);
    this.arm('armB', 'foreB', shoulder(-1, this.root), this.backHand, ELBOW_POLE_BACK);

    // ---- head looks down the line
    this.head.position.copy(this.hip).addScaledVector(this.axisY, 0.76);
    this.head.position.x += 0.03;
    this.axisZ.set(0.95, -0.05 + 0.1 * m.crouch, 0.22 * m.facing + 0.3 * m.lean).normalize();
    this.axisY.set(0, 1, 0).addScaledVector(this.axisZ, -this.axisZ.y).normalize();
    this.axisX.crossVectors(this.axisY, this.axisZ);
    this.head.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.axisX, this.axisY, this.axisZ));

    this.leg('thighF', 'shinF', 'footF', FRONT_FOOT, 0.09, KNEE_POLE_FRONT);
    this.leg('thighB', 'shinB', 'footB', BACK_FOOT, -0.09, KNEE_POLE_BACK);

    // ---- whole-body attitude
    const t = m.tumble;
    this.roll.rotation.set(m.lean * 0.62 * (1 - t), 0, 0.05 * m.crouch);
    this.body.position.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    this.board.position.set(0, 0, 0);
    this.board.rotation.set(0, 0, 0);
    if (t > 0) {
      const c = m.clock;
      this.body.position.set(Math.sin(c * 1.9) * 0.5 * t, (0.35 + Math.sin(c * 3.1) * 0.5) * t, Math.cos(c * 2.3) * 0.5 * t);
      this.body.rotation.set(c * 3.4 * t, c * 1.3 * t, c * 2.6 * t);
      // The leash holds: the board cartwheels a few metres away.
      this.board.position.set((-1.8 + Math.sin(c * 1.4)) * t, (1.1 + Math.sin(c * 2.2) * 0.8) * t, (1.5 + Math.cos(c * 1.7)) * t);
      this.board.rotation.set(c * 2.2 * t, c * 1.6 * t, c * 3.7 * t);
    }
    this.group.updateMatrixWorld(true);
    this.hands.addVectors(this.frontHand, this.backHand).multiplyScalar(0.5);
    this.body.localToWorld(this.hands);
  }

  dispose(): void {
    disposeTree(this.group);
    this.group.removeFromParent();
  }

  private mirrored([x, y, z]: V3): THREE.Vector3 {
    return this.pole.set(x, y, z * this.facing).normalize();
  }

  private arm(upper: 'armF' | 'armB', lower: 'foreF' | 'foreB', root: THREE.Vector3, hand: THREE.Vector3, pole: V3): void {
    this.end.copy(hand);
    bend(root, this.end, UPPER_ARM, FOREARM, this.mirrored(pole), this.mid);
    hand.copy(this.end);
    this.limbs[upper].set(root, this.mid);
    this.limbs[lower].set(this.mid, this.end);
  }

  private leg(thigh: 'thighF' | 'thighB', shin: 'shinF' | 'shinB', foot: 'footF' | 'footB', at: THREE.Vector3, hipX: number, pole: V3): void {
    this.root.copy(this.hip);
    this.root.x += hipX;
    this.end.copy(at);
    this.end.y += 0.06;
    bend(this.root, this.end, THIGH, SHIN, this.mirrored(pole), this.mid);
    this.limbs[thigh].set(this.root, this.mid);
    this.limbs[shin].set(this.mid, this.end);
    // Feet lie across the board, toes toward the wave.
    this.mid.copy(at).add(this.target.set(-0.03, 0, -0.08 * this.facing));
    this.end.copy(at).add(this.target.set(0.05, 0, 0.14 * this.facing));
    this.limbs[foot].set(this.mid, this.end);
  }
}

// ------------------------------------------------------------------- jet-ski

function skiGeometry(): THREE.BufferGeometry {
  const red = '#d8262c';
  const white = '#f5f3ee';
  const dark = '#1a1d23';
  const hull = new THREE.SphereGeometry(1, 20, 12);
  const pos = hull.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    // Pinch the bow and flatten the keel of an ellipsoid into a planing hull.
    const x = pos.getX(i);
    const bow = Math.max(x, 0);
    pos.setXYZ(i, x * 1.7, pos.getY(i) * (pos.getY(i) < 0 ? 0.3 : 0.42) + 0.34 + bow * bow * 0.22, pos.getZ(i) * 0.58 * (1 - 0.5 * bow * bow));
  }
  hull.computeVertexNormals();
  return fuse([
    painted(hull, white),
    painted(new THREE.BoxGeometry(2.3, 0.12, 1.2), red, { at: [-0.35, 0.44, 0] }),
    painted(new THREE.CapsuleGeometry(0.2, 1.05, 4, 10), dark, { at: [-0.55, 0.82, 0], turn: [0, 0, Math.PI / 2], scale: [1, 1, 1.1] }),
    painted(new THREE.BoxGeometry(0.75, 0.42, 0.56), red, { at: [0.5, 0.86, 0], turn: [0, 0, -0.5] }),
    painted(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), dark, { at: [0.3, 1.14, 0], turn: [0, 0, 0.5] }),
    painted(new THREE.CylinderGeometry(0.035, 0.035, 0.86, 6), dark, { at: [0.18, 1.32, 0], turn: [Math.PI / 2, 0, 0] }),
    // Rescue sled on the stern.
    painted(new THREE.BoxGeometry(1.35, 0.13, 1.05), '#ffc814', { at: [-2.15, 0.26, 0] }),
    painted(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 6), dark, { at: [-2.15, 0.42, 0.42], turn: [0, 0, Math.PI / 2] }),
    painted(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 6), dark, { at: [-2.15, 0.42, -0.42], turn: [0, 0, Math.PI / 2] }),
    // Driver.
    painted(new THREE.CapsuleGeometry(0.17, 0.32, 5, 12), dark, { at: [-0.42, 1.22, 0], turn: [0, 0, -0.18] }),
    painted(new THREE.CapsuleGeometry(0.21, 0.24, 5, 12), '#c6f135', { at: [-0.34, 1.5, 0], turn: [0, 0, -0.22], scale: [0.85, 1, 1.05] }),
    painted(new THREE.SphereGeometry(0.16, 14, 10), red, { at: [-0.22, 1.96, 0] }),
    painted(new THREE.BoxGeometry(0.1, 0.07, 0.2), dark, { at: [-0.08, 1.96, 0] }),
    ...[-1, 1].flatMap((side) => [
      painted(new THREE.CapsuleGeometry(0.055, 0.5, 3, 8), dark, { at: [0, 1.5, side * 0.3], turn: [side * 0.12, 0, 1.12] }),
      painted(new THREE.CapsuleGeometry(0.09, 0.5, 3, 8), dark, { at: [-0.2, 0.92, side * 0.33], turn: [side * 0.3, 0, 1.25] }),
      painted(new THREE.CapsuleGeometry(0.07, 0.42, 3, 8), dark, { at: [0.02, 0.66, side * 0.4], turn: [0, 0, -0.2] }),
    ]),
  ]);
}

const ROPE_LINKS = 18;

export class JetSki {
  readonly group = new THREE.Group();
  readonly rope: THREE.InstancedMesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private readonly hitch = new THREE.Vector3();
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly middle = new THREE.Vector3();
  private readonly span = new THREE.Vector3();
  private readonly stretch = new THREE.Vector3(1, 1, 1);
  private readonly turn = new THREE.Quaternion();
  private readonly matrix = new THREE.Matrix4();

  constructor(scale: number) {
    const mesh = new THREE.Mesh(skiGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }));
    mesh.castShadow = true;
    this.group.add(mesh);
    this.group.scale.setScalar(scale);
    this.rope = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.045, 0.045, 1, 6),
      new THREE.MeshStandardMaterial({ color: '#ffd84a', roughness: 0.7 }),
      ROPE_LINKS,
    );
    this.rope.frustumCulled = false;
  }

  /** Hang the rope from the sled to `end` with `sag` metres of slack. */
  drawRope(end: THREE.Vector3, sag: number, whip: number, clock: number): void {
    this.group.updateMatrixWorld(true);
    this.group.localToWorld(this.hitch.set(-2.7, 0.55, 0));
    const point = (f: number, out: THREE.Vector3): THREE.Vector3 => {
      out.lerpVectors(this.hitch, end, f);
      out.y -= Math.sin(Math.PI * f) * sag;
      const snake = whip * f * Math.sin(f * 9 - clock * 15);
      out.y += snake * 0.8;
      out.z += snake;
      return out;
    };
    point(0, this.from);
    for (let i = 0; i < ROPE_LINKS; i += 1) {
      point((i + 1) / ROPE_LINKS, this.to);
      this.span.subVectors(this.to, this.from);
      this.stretch.y = this.span.length() * 1.03;
      this.turn.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.span.normalize());
      this.middle.addVectors(this.from, this.to).multiplyScalar(0.5);
      this.rope.setMatrixAt(i, this.matrix.compose(this.middle, this.turn, this.stretch));
      this.from.copy(this.to);
    }
    this.rope.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    disposeTree(this.group);
    disposeTree(this.rope);
    this.group.removeFromParent();
    this.rope.removeFromParent();
  }
}
