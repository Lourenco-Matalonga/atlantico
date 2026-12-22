/**
 * Surfer, tow board, safety jet-ski and rope. Local axes: +x nose, +y up, +z the
 * right-hand rail. Poses are drawn for a right (wall on +z) and mirrored through
 * `facing` for a left, so the surfer always rides chest to the wall.
 */
import * as THREE from 'three';
import { ARM, LEG, SoftTube, TRUNK, VEST, aim, footGeometry, handGeometry, headGeometry } from './figure';
import { KIT, createBoardTexture, createKitTexture } from './gear';
import { disposeTree } from './meshKit';
import { boardFittings, boardShell, deckY, skiGeometry } from './watercraft';

type V3 = readonly [number, number, number];

interface Pose {
  hip: V3;
  chest: V3;
  frontHand: V3;
  backHand: V3;
  /** Which way the shoulders and the hips look: 0 = at the wall, π/2 = at the nose. */
  shoulders: number;
  hips: number;
}

const POSES = {
  // The open wall: loose knees, arms low and wide.
  stand: { hip: [-0.08, 0.68, -0.13], chest: [0.05, 1.11, 0.03], frontHand: [0.58, 0.98, 0.26], backHand: [-0.6, 1.0, -0.06], shoulders: 0.72, hips: 0.4 },
  // Hanging off the rope, weight on the back foot.
  tow: { hip: [-0.22, 0.62, -0.12], chest: [-0.32, 1.08, -0.05], frontHand: [0.2, 0.98, 0.05], backHand: [0.18, 0.95, -0.05], shoulders: 1.2, hips: 0.75 },
  // The barrel: folded over the knees, one hand on the rail, the other feeling for the exit.
  tuck: { hip: [-0.22, 0.38, -0.2], chest: [0.12, 0.66, 0.05], frontHand: [0.62, 0.66, 0.3], backHand: [-0.12, 0.13, -0.27], shoulders: 1.0, hips: 0.5 },
  // Bottom turn: driving through the toes, trailing hand drawing a line on the wall.
  carveUp: { hip: [-0.14, 0.44, 0.04], chest: [0.1, 0.76, 0.36], frontHand: [0.6, 0.92, 0.6], backHand: [-0.42, 0.2, 0.88], shoulders: 1.15, hips: 0.35 },
  // Down the face: sitting on the heels, shoulders wound ahead of the board.
  carveDown: { hip: [-0.12, 0.46, -0.34], chest: [0.12, 0.88, -0.32], frontHand: [0.6, 1.02, -0.52], backHand: [-0.44, 0.44, -0.86], shoulders: 1.62, hips: 0.8 },
  cheer: { hip: [-0.03, 0.78, -0.05], chest: [0.02, 1.26, 0.0], frontHand: [0.36, 1.84, 0.26], backHand: [-0.34, 1.86, -0.24], shoulders: 0.7, hips: 0.4 },
} satisfies Record<string, Pose>;

/** Everything a pose places, blended every frame. */
type Joint = 'hip' | 'chest' | 'frontHand' | 'backHand';

const FRONT_X = 0.4;
const BACK_X = -0.42;
const THIGH = 0.45;
const SHIN = 0.43;
const UPPER_ARM = 0.3;
const FOREARM = 0.27;
/** Hip to the base of the neck. */
const SPINE = 0.56;
const ANKLE = 0.1;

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

const scratchA = new THREE.Vector3();
const scratchB = new THREE.Vector3();

/** Two-bone IK: places the middle joint, bending toward `pole`. Clamps `end` to the reach. */
export function bend(root: THREE.Vector3, end: THREE.Vector3, upper: number, lower: number, pole: THREE.Vector3, out: THREE.Vector3): void {
  scratchA.subVectors(end, root);
  const reach = THREE.MathUtils.clamp(scratchA.length(), Math.abs(upper - lower) + 0.02, (upper + lower) * 0.992);
  if (scratchA.lengthSq() < 1e-10) scratchA.set(0, -1, 0);
  scratchA.normalize();
  end.copy(root).addScaledVector(scratchA, reach);
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const off = Math.sqrt(Math.max(upper * upper - along * along, 0));
  scratchB.copy(pole).addScaledVector(scratchA, -pole.dot(scratchA));
  if (scratchB.lengthSq() < 1e-10) scratchB.set(scratchA.y, -scratchA.x, 0);
  scratchB.normalize();
  out.copy(root).addScaledVector(scratchA, along).addScaledVector(scratchB, off);
}

const KNEE_POLE_FRONT: V3 = [0.35, 0.3, 0.88];
const KNEE_POLE_BACK: V3 = [0.5, 0.2, 0.84];
const ELBOW_POLE_FRONT: V3 = [-0.1, -0.85, 0.15];
const ELBOW_POLE_BACK: V3 = [-0.3, -0.8, -0.1];

interface Arm {
  sleeve: SoftTube;
  hand: THREE.Mesh;
}
interface Leg {
  sleeve: SoftTube;
  foot: THREE.Mesh;
}

export class SurferMesh {
  /** Positioned and oriented by the engine: +x along the track, +y off the water. */
  readonly group = new THREE.Group();
  /** World position of the tow handle after `update`. */
  readonly hands = new THREE.Vector3();

  private readonly roll = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly board = new THREE.Group();
  private readonly glass: THREE.MeshPhysicalMaterial;
  private readonly suit: THREE.MeshStandardMaterial;
  private readonly paint: THREE.MeshStandardMaterial;
  private readonly art: readonly THREE.Texture[];
  private readonly trunk: SoftTube;
  private readonly vest: SoftTube;
  private readonly head: THREE.Mesh;
  private readonly arms: Record<'front' | 'back', Arm>;
  private readonly legs: Record<'front' | 'back', Leg>;

  private readonly hip = new THREE.Vector3();
  private readonly chest = new THREE.Vector3();
  private readonly frontHand = new THREE.Vector3();
  private readonly backHand = new THREE.Vector3();
  private readonly neck = new THREE.Vector3();
  private readonly waist = new THREE.Vector3();
  private readonly mid = new THREE.Vector3();
  private readonly end = new THREE.Vector3();
  private readonly root = new THREE.Vector3();
  private readonly spine = new THREE.Vector3();
  private readonly shoulderFront = new THREE.Vector3();
  private readonly hipFront = new THREE.Vector3();
  private readonly shoulderSide = new THREE.Vector3();
  private readonly hipSide = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();
  private readonly bone = new THREE.Vector3();
  private facing = 1;

  constructor(scale: number, anisotropy = 4) {
    const kit = createKitTexture(anisotropy);
    const deck = createBoardTexture(anisotropy);
    this.art = [kit, deck];
    // Polished glass over the art; wet rubber; and everything moulded or painted.
    this.glass = new THREE.MeshPhysicalMaterial({ map: deck, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.55 });
    this.suit = new THREE.MeshStandardMaterial({ map: kit, roughness: 0.42, envMapIntensity: 0.5 });
    this.paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, envMapIntensity: 0.5 });
    const made = (geometry: THREE.BufferGeometry, material: THREE.Material = this.paint): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };
    this.board.add(made(boardShell(), this.glass), made(boardFittings(FRONT_X, BACK_X)));
    this.trunk = new SoftTube(TRUNK, 26, KIT.trunk, this.suit, 0.3);
    this.vest = new SoftTube(VEST, 22, KIT.vest, this.suit, 0.3);
    this.head = made(headGeometry('#f4f1e6', '#ff4e0a'));
    const arm = (): Arm => ({ sleeve: new SoftTube(ARM, 24, KIT.arm, this.suit, 0.13), hand: made(handGeometry('#c48a63', 0.35)) });
    const leg = (): Leg => ({ sleeve: new SoftTube(LEG, 30, KIT.leg, this.suit, 0.12), foot: made(footGeometry('#14181f', '#39414d')) });
    this.arms = { front: arm(), back: arm() };
    this.legs = { front: leg(), back: leg() };
    this.body.add(this.trunk.mesh, this.vest.mesh, this.head);
    for (const { sleeve, hand } of Object.values(this.arms)) this.body.add(sleeve.mesh, hand);
    for (const { sleeve, foot } of Object.values(this.legs)) this.body.add(sleeve.mesh, foot);
    this.roll.add(this.board, this.body);
    this.group.add(this.roll);
    this.group.scale.setScalar(scale);
  }

  /** The panorama the gloss reflects. Owned by whoever painted it. */
  setSky(sky: THREE.Texture): void {
    for (const material of [this.glass, this.suit, this.paint]) material.envMap = sky;
  }

  /** First person: the lens sits where the surfer's head is, so only the board is drawn. */
  showBody(visible: boolean): void {
    this.body.visible = visible;
  }

  update(m: SurferMotion): void {
    const { stand, tow, tuck, carveUp, carveDown, cheer } = POSES;
    const carve = THREE.MathUtils.smoothstep(Math.abs(m.lean), 0.04, 0.85) * (1 - 0.45 * m.crouch * m.crouch);
    this.facing = m.facing;
    // Leaning toward the wall climbs it, whichever side the wall is on.
    const turned = m.lean * m.facing > 0 ? carveUp : carveDown;
    const riding = 1 - m.towing;
    const blend = (key: Joint, out: THREE.Vector3): void => {
      out.set(...stand[key]);
      out.lerp(this.target.set(...tuck[key]), m.crouch * riding);
      out.lerp(this.target.set(...turned[key]), carve * riding);
      out.lerp(this.target.set(...tow[key]), m.towing);
      out.lerp(this.target.set(...cheer[key]), m.cheering);
      out.z *= m.facing;
    };
    const wind = (key: 'shoulders' | 'hips'): number => {
      let a = THREE.MathUtils.lerp(stand[key], tuck[key], m.crouch * riding);
      a = THREE.MathUtils.lerp(a, turned[key], carve * riding);
      a = THREE.MathUtils.lerp(a, tow[key], m.towing);
      return THREE.MathUtils.lerp(a, cheer[key], m.cheering);
    };
    blend('hip', this.hip);
    blend('chest', this.chest);
    blend('frontHand', this.frontHand);
    blend('backHand', this.backHand);

    // Knees soak up the chop; hands never stay still.
    const buzz = Math.sin(m.clock * 13) * 0.01 + Math.sin(m.clock * 7.3) * 0.016;
    this.hip.y += buzz;
    this.chest.y += buzz * 0.5;
    // Arms play against each other for balance, and quieten as the body folds.
    const loose = (1 - 0.75 * m.crouch) * riding;
    const sway = Math.sin(m.clock * 2.1) * 0.6 + Math.sin(m.clock * 3.7 + 1) * 0.4;
    this.frontHand.y += (0.06 * sway + Math.sin(m.clock * 5.1) * 0.02) * loose;
    this.backHand.y += (-0.07 * sway + Math.sin(m.clock * 4.3 + 1) * 0.02) * loose;
    this.backHand.x += 0.05 * sway * loose;
    if (m.cheering > 0) {
      this.frontHand.x += Math.sin(m.clock * 8) * 0.1 * m.cheering;
      this.backHand.x -= Math.sin(m.clock * 8 + 0.6) * 0.1 * m.cheering;
      this.hip.y += Math.abs(Math.sin(m.clock * 4)) * 0.03 * m.cheering;
    }
    if (m.tumble > 0) {
      const flail = (phase: number, size: number): number => Math.sin(m.clock * 9 + phase) * size * m.tumble;
      this.frontHand.add(this.target.set(flail(0, 0.4), flail(1.4, 0.6), flail(2.2, 0.5)));
      this.backHand.add(this.target.set(flail(3, 0.4), flail(4.1, 0.6), flail(5, 0.5)));
    }

    // ---- trunk: hips and shoulders each look their own way, the spine winds between them
    const opened = (angle: number, out: THREE.Vector3): THREE.Vector3 => out.set(Math.sin(angle), 0, Math.cos(angle) * m.facing);
    this.spine.subVectors(this.chest, this.hip).normalize();
    opened(wind('hips'), this.hipFront);
    opened(wind('shoulders'), this.shoulderFront);
    for (const front of [this.hipFront, this.shoulderFront]) {
      front.addScaledVector(this.spine, -front.dot(this.spine));
      if (front.lengthSq() < 1e-6) front.set(0, 0, 1);
      front.normalize();
    }
    // Toward the front hand: the surfer's left on a right-hander, their right on a left-hander.
    this.shoulderSide.crossVectors(this.spine, this.shoulderFront).multiplyScalar(m.facing < 0 ? -1 : 1);
    this.hipSide.crossVectors(this.spine, this.hipFront).multiplyScalar(m.facing < 0 ? -1 : 1);
    this.neck.copy(this.hip).addScaledVector(this.spine, SPINE);
    // The back rounds as the body folds, and arches when it opens up.
    this.waist.lerpVectors(this.hip, this.neck, 0.5).addScaledVector(this.shoulderFront, 0.012 - 0.075 * m.crouch - 0.03 * carve);
    this.end.copy(this.hip).addScaledVector(this.spine, -0.095);
    this.trunk.set(this.end, this.waist, this.neck, this.hipFront, this.shoulderFront);
    this.root.lerpVectors(this.hip, this.waist, 0.42);
    this.end.lerpVectors(this.waist, this.neck, 0.9);
    this.vest.set(this.root, this.waist, this.end, this.hipFront, this.shoulderFront);

    this.poseArm(this.arms.front, 1, this.frontHand, ELBOW_POLE_FRONT, m);
    this.poseArm(this.arms.back, -1, this.backHand, ELBOW_POLE_BACK, m);

    // ---- head looks down the line, whatever the shoulders do
    this.head.position.copy(this.neck).addScaledVector(this.spine, 0.045);
    this.head.position.y += 0.02;
    this.pole.set(0.95, -0.04 + 0.14 * m.crouch + 0.25 * m.cheering, 0.2 * m.facing + 0.34 * m.lean).normalize();
    this.bone.set(0, 1, 0).lerp(this.spine, 0.35);
    aim(this.head, this.bone, this.pole);

    this.poseLeg(this.legs.front, FRONT_X, 0.082, KNEE_POLE_FRONT, 0.42);
    this.poseLeg(this.legs.back, BACK_X, -0.082, KNEE_POLE_BACK, 0.05);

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
    for (const texture of this.art) texture.dispose();
    this.group.removeFromParent();
  }

  private mirrored([x, y, z]: V3): THREE.Vector3 {
    return this.pole.set(x, y, z * this.facing).normalize();
  }

  private poseArm({ sleeve, hand }: Arm, side: number, wrist: THREE.Vector3, pole: V3, m: SurferMotion): void {
    this.root.copy(this.hip).addScaledVector(this.spine, SPINE * 0.845).addScaledVector(this.shoulderSide, 0.172 * side);
    this.end.copy(wrist);
    bend(this.root, this.end, UPPER_ARM, FOREARM, this.mirrored(pole), this.mid);
    wrist.copy(this.end);
    this.target.set(0, 1, 0).addScaledVector(this.shoulderFront, 0.4);
    sleeve.set(this.root, this.mid, this.end, this.shoulderFront, this.target);
    this.bone.subVectors(this.end, this.mid).normalize();
    hand.position.copy(this.end);
    // Palms ride flat over the water; on the rope and in the air they turn in.
    this.target.set(0, -1, 0).addScaledVector(this.shoulderFront, 0.9 * m.cheering + 0.2);
    aim(hand, this.bone, this.target);
    // Thumbs point at each other.
    hand.scale.x = side * this.facing > 0 ? -1 : 1;
  }

  private poseLeg({ sleeve, foot }: Leg, at: number, hipX: number, pole: V3, splay: number): void {
    const floor = deckY(at) + 0.004;
    this.root.copy(this.hip).addScaledVector(this.hipSide, hipX).addScaledVector(this.spine, 0.035);
    foot.position.set(at, floor, -0.055 * this.facing);
    foot.rotation.set(0, this.facing < 0 ? Math.PI - splay : splay, 0);
    this.end.set(at, floor + ANKLE, -0.05 * this.facing);
    bend(this.root, this.end, THIGH, SHIN, this.mirrored(pole), this.mid);
    this.target.set(Math.sin(splay), 0.1, Math.cos(splay) * this.facing);
    sleeve.set(this.root, this.mid, this.end, this.mirrored(pole), this.target);
  }
}

// ------------------------------------------------------------------- jet-ski

const ROPE_LINKS = 18;

export class JetSki {
  readonly group = new THREE.Group();
  readonly rope: THREE.InstancedMesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private readonly paint: THREE.MeshPhysicalMaterial;
  private readonly hitch = new THREE.Vector3();
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly middle = new THREE.Vector3();
  private readonly span = new THREE.Vector3();
  private readonly stretch = new THREE.Vector3(1, 1, 1);
  private readonly turn = new THREE.Quaternion();
  private readonly matrix = new THREE.Matrix4();

  constructor(scale: number) {
    this.paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.7 });
    const mesh = new THREE.Mesh(skiGeometry(), this.paint);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.group.scale.setScalar(scale);
    this.rope = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.02, 0.02, 1, 7),
      new THREE.MeshStandardMaterial({ color: '#ffd84a', roughness: 0.7 }),
      ROPE_LINKS,
    );
    this.rope.frustumCulled = false;
  }

  /** The panorama the paint reflects. Owned by whoever painted it. */
  setSky(sky: THREE.Texture): void {
    this.paint.envMap = sky;
  }

  /** Hang the rope from the sled to `end` with `sag` metres of slack. */
  drawRope(end: THREE.Vector3, sag: number, whip: number, clock: number): void {
    this.group.updateMatrixWorld(true);
    this.group.localToWorld(this.hitch.set(-1.56, 0.72, 0));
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
