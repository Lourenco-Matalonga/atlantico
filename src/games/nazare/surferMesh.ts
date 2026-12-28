/**
 * Surfer, the tow boards of the quiver with their leash, matte-black rescue jet-ski and rope.
 * Local axes: +x nose, +y up, +z the right-hand rail. Poses are drawn for a right
 * (wall on +z) and mirrored through `facing` for a left, so the surfer always rides
 * chest to the wall.
 */
import * as THREE from 'three';
import { ARM, LEG, SKIN, SoftTube, TRUNK, VEST, aim, footGeometry, handGeometry, headGeometry, visorGeometry } from './figure';
import { KIT, createBoardTexture, createKitRelief, createKitTexture } from './gear';
import { Leash } from './leash';
import { disposeTree, skyLit, type SkyLight } from './meshKit';
import { QUIVER, type BoardId, type BoardShape } from './quiver';
import { Ragdoll, turnHead, type Gaze, type RagJoint, type RailSet } from './riderPose';
import { boardFittings, boardShell, deckY, leashPlug, skiGeometry } from './watercraft';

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
  // Open wall: athletic low stance, arms balanced wide.
  stand: { hip: [-0.06, 0.67, -0.12], chest: [0.05, 1.1, 0.03], frontHand: [0.56, 0.97, 0.27], backHand: [-0.56, 0.99, -0.14], shoulders: 0.72, hips: 0.4 },
  // Hanging off the tow rope, weight braced on the back foot.
  tow: { hip: [-0.18, 0.61, -0.11], chest: [-0.28, 1.07, -0.05], frontHand: [0.22, 0.98, 0.06], backHand: [0.2, 0.95, -0.06], shoulders: 1.2, hips: 0.75 },
  // Grab-rail barrel tuck: folded compact over knees, outside hand securely on the outside rail (clear of hip/groin!).
  tuck: { hip: [-0.18, 0.39, -0.18], chest: [0.1, 0.66, 0.04], frontHand: [0.58, 0.66, 0.28], backHand: [-0.16, 0.22, -0.31], shoulders: 1.0, hips: 0.52 },
  // Bottom turn: driving through the toes, trailing hand skimming the glassy wall.
  carveUp: { hip: [-0.12, 0.44, 0.04], chest: [0.09, 0.76, 0.34], frontHand: [0.58, 0.92, 0.56], backHand: [-0.42, 0.24, 0.82], shoulders: 1.15, hips: 0.38 },
  // Down the face / cutback: sitting on heels, shoulders wound smoothly into the carve.
  carveDown: { hip: [-0.1, 0.46, -0.32], chest: [0.1, 0.87, -0.3], frontHand: [0.56, 1.0, -0.48], backHand: [-0.46, 0.48, -0.8], shoulders: 1.48, hips: 0.82 },
  // Off the lip: knees tucked under chest, arms wide for balance.
  fly: { hip: [-0.08, 0.45, -0.1], chest: [0.1, 0.82, 0.04], frontHand: [0.62, 1.05, 0.3], backHand: [-0.58, 1.18, -0.16], shoulders: 1.05, hips: 0.55 },
  cheer: { hip: [-0.03, 0.77, -0.05], chest: [0.02, 1.25, 0.0], frontHand: [0.34, 1.82, 0.26], backHand: [-0.34, 1.84, -0.24], shoulders: 0.7, hips: 0.4 },
} satisfies Record<string, Pose>;

type Joint = 'hip' | 'chest' | 'frontHand' | 'backHand';

/** Where the straps are screwed down, the same on every board. */
const FRONT_X = 0.28;
const BACK_X = -0.34;
const THIGH = 0.45;
const SHIN = 0.43;
const UPPER_ARM = 0.3;
const FOREARM = 0.27;
const SPINE = 0.56;
const ANKLE = 0.1;

export interface SurferMotion {
  lean: number;
  facing: number;
  crouch: number;
  towing: number;
  cheering: number;
  gaze: Gaze;
  rail: RailSet;
  g: number;
  drive: number;
  stroke: number;
  drag: number;
  wall: THREE.Vector3;
  aloft: number;
  shade: number;
  tumble: number;
  afloat: number;
  clock: number;
  dt: number;
}

/** Cold North Atlantic light filtered through the barrel lip. */
const TUBE_LIGHT = new THREE.Color(0.46, 0.66, 0.64);
const GLOSS = 0.42;
/** The visor throws nearly all of the sky back. */
const MIRROR = 0.8;
const FOOT_TURN = new THREE.Euler();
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
const ELBOW_POLE_BACK: V3 = [-0.32, -0.78, -0.22];

interface Arm {
  sleeve: SoftTube;
  hand: THREE.Mesh;
}
interface Leg {
  sleeve: SoftTube;
  foot: THREE.Mesh;
}

export class SurferMesh {
  readonly group = new THREE.Group();
  readonly hands = new THREE.Vector3();
  readonly fingertips = new THREE.Vector3();
  readonly backShoulder = new THREE.Vector3();
  /** Hangs in the world and not on the surfer: whoever adds `group` to a scene adds `leash.mesh` too. */
  readonly leash: Leash;

  private readonly roll = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly board = new THREE.Group();
  private readonly glass: Partial<Record<BoardId, THREE.MeshPhysicalMaterial>> = {};
  private readonly suit: THREE.MeshPhysicalMaterial;
  private readonly paint: THREE.MeshStandardMaterial;
  private readonly visor: THREE.MeshPhysicalMaterial;
  /** The kit map and every board painted so far. */
  private readonly art: THREE.Texture[];
  private readonly anisotropy: number;
  /** Boards are built the first time somebody stands on them. */
  private readonly rack = new Map<BoardId, THREE.Group>();
  private riding: BoardId | null = null;
  private shape: BoardShape = QUIVER.gun.shape;
  private readonly cuff = new THREE.Vector3();
  private readonly plug = new THREE.Vector3();
  private readonly trunk: SoftTube;
  private readonly vest: SoftTube;
  private readonly head: THREE.Mesh;
  private readonly doll = new Ragdoll();
  private fallen = 0;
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
  private readonly tilt = new THREE.Matrix4();
  private readonly basis = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly plumb = new THREE.Vector3();
  private readonly ankles = { front: new THREE.Vector3(), back: new THREE.Vector3() };
  private readonly eyes = { yaw: 0, pitch: 0 };
  private held = 0;
  private facing = 1;

  /** `sky` lights the rider from all round, so there is a person there against the light and not a cut-out. */
  constructor(scale: number, anisotropy = 4, private readonly sky?: SkyLight, board: BoardId = 'gun') {
    const kit = createKitTexture(anisotropy);
    const relief = createKitRelief();
    this.anisotropy = anisotropy;
    this.art = [kit, relief];
    this.leash = new Leash(sky);
    // Wet winter neoprene: matte cloth under a film of water that catches the sky, with its seams and pads in relief.
    this.suit = new THREE.MeshPhysicalMaterial({ map: kit, bumpMap: relief, bumpScale: 1.6, roughness: 0.56, clearcoat: 0.5, clearcoatRoughness: 0.34, envMapIntensity: GLOSS });
    this.paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, envMapIntensity: GLOSS * 0.85 });
    this.visor = new THREE.MeshPhysicalMaterial({ color: '#59666e', metalness: 0.9, roughness: 0.17, envMapIntensity: MIRROR, side: THREE.DoubleSide });
    if (sky) for (const material of [this.suit, this.paint, this.visor]) skyLit(material, sky);
    const made = (geometry: THREE.BufferGeometry, material?: THREE.Material): THREE.Mesh => this.made(geometry, material);
    this.setBoard(board);
    this.trunk = new SoftTube(TRUNK, 26, KIT.trunk, this.suit, 0.3);
    this.vest = new SoftTube(VEST, 22, KIT.vest, this.suit, 0.3);
    // A white impact helmet over the hood: the first thing the eye finds, and the face inside it.
    this.head = made(headGeometry('#f3f0e8', '#e0432a'));
    this.head.add(made(visorGeometry(), this.visor));
    // Bare hands, boots.
    const arm = (): Arm => ({ sleeve: new SoftTube(ARM, 24, KIT.arm, this.suit, 0.13), hand: made(handGeometry(SKIN, 0.36)) });
    const leg = (cuff?: string): Leg => ({ sleeve: new SoftTube(LEG, 30, KIT.leg, this.suit, 0.12), foot: made(footGeometry('#1b212a', '#39424f', cuff)) });
    this.arms = { front: arm(), back: arm() };
    // The leash is worn on the back ankle.
    this.legs = { front: leg(), back: leg('#e0432a') };
    this.body.add(this.trunk.mesh, this.vest.mesh, this.head);
    for (const { sleeve, hand } of Object.values(this.arms)) this.body.add(sleeve.mesh, hand);
    for (const { sleeve, foot } of Object.values(this.legs)) this.body.add(sleeve.mesh, foot);
    this.roll.add(this.board, this.body);
    this.group.add(this.roll);
    this.group.scale.setScalar(scale);
  }

  private made(geometry: THREE.BufferGeometry, material: THREE.Material = this.paint): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** Under their feet from the next frame on. */
  setBoard(id: BoardId): void {
    if (id === this.riding) return;
    this.riding = id;
    this.shape = QUIVER[id].shape;
    let board = this.rack.get(id);
    if (!board) {
      const art = createBoardTexture(this.anisotropy, this.shape);
      this.art.push(art);
      // Polished resin over tinted glass: the sun runs along a rail like a wire.
      const glass = new THREE.MeshPhysicalMaterial({ map: art, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.1, envMapIntensity: GLOSS, envMap: this.suit.envMap });
      if (this.sky) skyLit(glass, this.sky);
      this.glass[id] = glass;
      board = new THREE.Group();
      board.name = `board:${id}`;
      board.add(this.made(boardShell(this.shape), glass), this.made(boardFittings(FRONT_X, BACK_X, this.shape)));
      this.rack.set(id, board);
      this.board.add(board);
    }
    for (const [other, mesh] of this.rack) mesh.visible = other === id;
  }

  private get materials(): (THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial)[] {
    return [...Object.values(this.glass), this.suit, this.paint, this.visor];
  }

  setSky(sky: THREE.Texture): void {
    for (const material of this.materials) material.envMap = sky;
  }

  /** After `update`, once the group is where it belongs. `flow`: how the water runs past the surfer, metres a second. */
  trailLeash(flow: THREE.Vector3, surface: (x: number, z: number) => number, lens: THREE.Vector3, clock: number, dt: number): void {
    const { foot } = this.legs.back;
    foot.localToWorld(this.cuff.set(0, 0.1, -0.075));
    this.board.localToWorld(this.plug.set(...leashPlug(this.shape)));
    this.leash.update(this.cuff, this.plug, flow, surface, lens, clock, dt);
  }

  /** Push a hand outside a clearance capsule around the pelvis/trunk so IK never clips the hip/groin. */
  private clearTrunk(hand: THREE.Vector3, sideSign: number): void {
    scratchA.subVectors(this.chest, this.hip);
    const lenSq = Math.max(scratchA.lengthSq(), 1e-6);
    const t = THREE.MathUtils.clamp(scratchB.subVectors(hand, this.hip).dot(scratchA) / lenSq, -0.05, 1.05);
    scratchB.copy(this.hip).addScaledVector(scratchA, t);
    scratchA.subVectors(hand, scratchB);
    const minRadius = 0.22;
    const dist = scratchA.length();
    if (dist < minRadius) {
      if (dist < 1e-4) scratchA.set(-0.2, 0, sideSign * this.facing);
      scratchA.normalize();
      hand.copy(scratchB).addScaledVector(scratchA, minRadius);
    }
  }

  update(m: SurferMotion): void {
    for (const material of this.materials) {
      if (material === this.visor) continue;
      material.color.setRGB(1, 1, 1).lerp(TUBE_LIGHT, m.shade);
      material.envMapIntensity = GLOSS * (1 - 0.55 * m.shade);
    }
    this.visor.envMapIntensity = MIRROR * (1 - 0.6 * m.shade);
    const { stand, tow, tuck, carveUp, carveDown, cheer, fly } = POSES;
    const { smoothstep, lerp } = THREE.MathUtils;
    const carve = smoothstep(Math.abs(m.lean), 0.04, 0.85) * (1 - 0.45 * m.crouch * m.crouch);
    this.facing = m.facing;
    const gone = m.tumble;
    const ease = 1 - Math.exp(-7 * m.dt);
    this.eyes.yaw += (m.gaze.yaw - this.eyes.yaw) * ease;
    this.eyes.pitch += (m.gaze.pitch - this.eyes.pitch) * ease;
    this.held += (m.drag - this.held) * (1 - Math.exp(-9 * m.dt));
    this.seat(m);

    const turned = m.lean * m.facing > 0 ? carveUp : carveDown;
    const riding = 1 - m.towing;
    const mixed = <T>(pick: (pose: Pose) => T, into: (value: T, weight: number) => void): void => {
      into(pick(stand), 1);
      into(pick(tuck), m.crouch * riding);
      into(pick(turned), carve * riding);
      into(pick(fly), m.aloft * riding);
      into(pick(tow), m.towing);
      into(pick(cheer), m.cheering);
    };
    const blend = (key: Joint, out: THREE.Vector3): void => {
      mixed((pose) => pose[key], (at, weight) => out.lerp(this.target.set(...at), weight));
      out.z *= m.facing;
    };
    const wind = (key: 'shoulders' | 'hips'): number => {
      let angle = 0;
      mixed((pose) => pose[key], (at, weight) => (angle = lerp(angle, at, weight)));
      return angle;
    };
    blend('hip', this.hip);
    blend('chest', this.chest);
    blend('frontHand', this.frontHand);
    blend('backHand', this.backHand);

    const buzz = Math.sin(m.clock * 13) * 0.009 + Math.sin(m.clock * 7.3) * 0.014;
    this.hip.y += buzz;
    this.chest.y += buzz * 0.5;
    const loose = (1 - 0.75 * m.crouch) * riding;
    const sway = Math.sin(m.clock * 2.1) * 0.6 + Math.sin(m.clock * 3.7 + 1) * 0.4;
    this.frontHand.y += (0.055 * sway + Math.sin(m.clock * 5.1) * 0.018) * loose;
    this.backHand.y += (-0.065 * sway + Math.sin(m.clock * 4.3 + 1) * 0.018) * loose;
    this.backHand.x += 0.045 * sway * loose;

    const throwUp = Math.sin(m.stroke) * m.drive;
    this.hip.y += 0.07 * throwUp;
    this.hip.x -= 0.05 * Math.cos(m.stroke) * m.drive;
    this.chest.y += 0.09 * throwUp;
    this.chest.x += 0.08 * Math.cos(m.stroke) * m.drive;
    this.frontHand.y += 0.22 * throwUp;
    this.backHand.y += 0.18 * throwUp;
    this.hip.x -= 0.45 * m.rail.stomp * riding * (1 - m.crouch);

    if (m.cheering > 0) {
      this.frontHand.x += Math.sin(m.clock * 8) * 0.1 * m.cheering;
      this.backHand.x -= Math.sin(m.clock * 8 + 0.6) * 0.1 * m.cheering;
      this.hip.y += Math.abs(Math.sin(m.clock * 4)) * 0.03 * m.cheering;
    }

    this.group.updateWorldMatrix(true, false);
    this.plumb.set(0, 1, 0).applyQuaternion(this.turn.setFromRotationMatrix(this.basis.extractRotation(this.group.matrixWorld)).invert());
    const upright = (0.55 - 0.3 * Math.min(Math.abs(m.g) / 2.5, 1)) * riding * (1 - m.aloft);
    for (const joint of [this.hip, this.chest, this.frontHand]) {
      const lift = upright * Math.max(joint.y - 0.1, 0);
      joint.x += this.plumb.x * lift;
      joint.z += this.plumb.z * lift;
    }

    if (this.held > 0.01) {
      this.roll.updateWorldMatrix(true, false);
      this.roll.worldToLocal(this.target.copy(m.wall));
      this.backHand.lerp(this.target, this.held);
      this.chest.addScaledVector(this.pole.subVectors(this.target, this.chest).setX(0), 0.08 * this.held);
    }

    // Keep hands cleanly outside the hip/groin/trunk capsule (zero self-clipping!).
    if (gone < 0.1 && m.towing < 0.5) {
      this.clearTrunk(this.backHand, -1);
      this.clearTrunk(this.frontHand, 1);
    }

    this.ankles.front.set(FRONT_X, deckY(FRONT_X, this.shape) + ANKLE, -0.045 * m.facing).applyMatrix4(this.tilt);
    this.ankles.back.set(BACK_X, deckY(BACK_X, this.shape) + ANKLE, -0.045 * m.facing).applyMatrix4(this.tilt);
    if (gone > 0) this.fall(m);
    else this.fallen = 0;

    // ---- trunk & stealth vest (parallel-transported, zero diagonal corkscrew)
    const opened = (angle: number, out: THREE.Vector3): THREE.Vector3 => out.set(Math.sin(angle), 0, Math.cos(angle) * m.facing);
    const look = turnHead(Math.PI / 2 - this.eyes.yaw, wind('shoulders'), 0.42 * riding * (1 - gone));
    this.spine.subVectors(this.chest, this.hip).normalize();
    opened(wind('hips') + 0.35 * (look.shoulders - wind('shoulders')), this.hipFront);
    opened(look.shoulders, this.shoulderFront);
    for (const front of [this.hipFront, this.shoulderFront]) {
      front.addScaledVector(this.spine, -front.dot(this.spine));
      if (front.lengthSq() < 1e-6) front.set(0, 0, 1);
      front.normalize();
    }
    this.shoulderSide.crossVectors(this.spine, this.shoulderFront).multiplyScalar(m.facing < 0 ? -1 : 1);
    this.hipSide.crossVectors(this.spine, this.hipFront).multiplyScalar(m.facing < 0 ? -1 : 1);
    this.neck.copy(this.hip).addScaledVector(this.spine, SPINE);
    this.waist.lerpVectors(this.hip, this.neck, 0.5).addScaledVector(this.shoulderFront, 0.01 - 0.07 * m.crouch - 0.025 * carve);
    this.end.copy(this.hip).addScaledVector(this.spine, -0.095);
    this.trunk.set(this.end, this.waist, this.neck, this.hipFront, this.shoulderFront);
    this.root.lerpVectors(this.hip, this.waist, 0.42);
    this.end.lerpVectors(this.waist, this.neck, 0.9);
    this.vest.set(this.root, this.waist, this.end, this.hipFront, this.shoulderFront);

    this.poseArm(this.arms.front, 1, this.frontHand, ELBOW_POLE_FRONT, m);
    this.poseArm(this.arms.back, -1, this.backHand, ELBOW_POLE_BACK, m);

    // ---- helmeted head
    this.head.position.copy(this.neck).addScaledVector(this.spine, 0.018);
    this.head.position.y += 0.012 * (1 - gone);
    const level = Math.cos(this.eyes.pitch);
    this.pole.set(Math.sin(look.head) * level, Math.sin(this.eyes.pitch) + 0.25 * m.cheering, Math.cos(look.head) * level * m.facing).normalize();
    this.pole.lerp(this.shoulderFront, gone * (1 - 0.6 * m.afloat)).normalize();
    this.bone.set(0, 1, 0).lerp(this.spine, 0.35 + 0.6 * gone * (1 - m.afloat));
    this.bone.z -= Math.sin(m.rail.incline) * 0.3 * (1 - gone);
    aim(this.head, this.bone, this.pole);

    this.poseLeg(this.legs.front, 'front', FRONT_X, 0.08, KNEE_POLE_FRONT, 0.42, gone);
    this.poseLeg(this.legs.back, 'back', BACK_X, -0.08, KNEE_POLE_BACK, 0.05, gone);

    this.group.updateMatrixWorld(true);
    this.hands.addVectors(this.frontHand, this.backHand).multiplyScalar(0.5);
    this.body.localToWorld(this.hands);
    this.arms.back.hand.localToWorld(this.fingertips.set(0, 0.14, 0));
    this.body.localToWorld(this.backShoulder.copy(this.hip).addScaledVector(this.spine, SPINE * 0.845).addScaledVector(this.shoulderSide, -0.172));
  }

  private seat(m: SurferMotion): void {
    const hold = 1 - m.tumble;
    const air = 1 - m.aloft;
    const { edge, incline, dig, stomp } = m.rail;
    this.roll.rotation.x = incline * hold;
    this.roll.position.y = -dig * hold * air;
    this.board.rotation.set((edge - incline) * hold, 0, (stomp * air + 0.22 * m.aloft + 0.05 * Math.cos(m.stroke) * m.drive) * hold);
    this.board.position.set(0, -Math.sin(this.board.rotation.z) * 0.24, 0);
    this.board.updateMatrix();
    this.tilt.copy(this.board.matrix);
  }

  private fall(m: SurferMotion): void {
    const limbs: Record<RagJoint, THREE.Vector3> = {
      hip: this.hip,
      chest: this.chest,
      frontHand: this.frontHand,
      backHand: this.backHand,
      frontFoot: this.ankles.front,
      backFoot: this.ankles.back,
    };
    const side = m.facing < 0 ? -1 : 1;
    if (this.fallen === 0) this.doll.start(limbs, side);
    this.fallen += m.dt;
    this.doll.step(m.dt, m.afloat);
    for (const [joint, at] of Object.entries(limbs)) at.lerp(this.doll.at[joint as RagJoint], THREE.MathUtils.smoothstep(m.tumble, 0, 0.35));
    const t = this.fallen;
    const spent = 1 - Math.exp(-1.15 * t);
    const bob = m.afloat;
    this.board.position.set(-1.9 * spent, 0.85 * Math.sin(Math.PI * Math.min(t / 1.6, 1)) - 0.1 * bob + 0.05 * bob * Math.sin(1.9 * t), -1.25 * side * spent);
    this.board.rotation.set(
      Math.PI * 4 * spent * side + 0.09 * bob * Math.sin(1.6 * t),
      (0.7 + Math.PI * 2 * spent) * side * Math.min(t, 1),
      -Math.PI * 2 * spent + 0.05 * bob * Math.sin(2.1 * t + 1),
    );
  }

  dispose(): void {
    disposeTree(this.group);
    this.leash.dispose();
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
    this.target.set(0, -1, 0).addScaledVector(this.shoulderFront, 0.9 * m.cheering + 0.2);
    aim(hand, this.bone, this.target);
    hand.scale.x = side * this.facing > 0 ? -1 : 1;
  }

  private poseLeg({ sleeve, foot }: Leg, which: 'front' | 'back', at: number, hipX: number, pole: V3, splay: number, gone: number): void {
    this.root.copy(this.hip).addScaledVector(this.hipSide, hipX).addScaledVector(this.spine, 0.035);
    this.end.copy(this.ankles[which]);
    bend(this.root, this.end, THIGH, SHIN, this.mirrored(pole), this.mid);
    foot.position.set(at, deckY(at, this.shape) + 0.004, -0.048 * this.facing).applyMatrix4(this.tilt);
    foot.quaternion.setFromEuler(FOOT_TURN.set(0, this.facing < 0 ? Math.PI - splay : splay, 0)).premultiply(this.board.quaternion);
    if (gone > 0) {
      this.bone.subVectors(this.mid, this.end).normalize();
      this.target.crossVectors(this.bone, this.hipSide).addScaledVector(this.bone, -1.1);
      aim(foot, this.bone, this.target);
      foot.position.copy(this.end).addScaledVector(this.bone, -ANKLE);
    }
    this.target.set(Math.sin(splay), 0.1, Math.cos(splay) * this.facing);
    sleeve.set(this.root, this.mid, this.end, this.mirrored(pole), this.target);
  }
}

// ------------------------------------------------------------------- rescue jet-ski

const ROPE_LINKS = 26;
/** Nearer than this many metres the rope gets no thicker on screen. */
const ROPE_FAR = 8;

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

  constructor(scale: number, sky?: SkyLight) {
    this.paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.58, clearcoat: 0.16, clearcoatRoughness: 0.38, envMapIntensity: 0.48 });
    if (sky) skyLit(this.paint, sky);
    const mesh = new THREE.Mesh(skiGeometry(), this.paint);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.group.scale.setScalar(scale);
    // Braided marine tow line (salt-weathered tan poly — not neon lemon).
    this.rope = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.017, 0.017, 1, 7),
      new THREE.MeshStandardMaterial({ color: '#b8a468', roughness: 0.78 }),
      ROPE_LINKS,
    );
    this.rope.frustumCulled = false;
  }

  setSky(sky: THREE.Texture): void {
    this.paint.envMap = sky;
  }

  /** Hang the tow line cleanly from the elevated stern tow pylon (clears the rescue sled completely!). */
  drawRope(end: THREE.Vector3, sag: number, whip: number, clock: number, lens: THREE.Vector3): void {
    this.group.updateMatrixWorld(true);
    // Elevated brushed-steel stern pylon eye (y = 1.12 sits well above the y = 0.35 sled deck).
    this.group.localToWorld(this.hitch.set(-1.54, 1.12, 0));
    const point = (f: number, out: THREE.Vector3): THREE.Vector3 => {
      out.lerpVectors(this.hitch, end, f);
      // Keep the first ~30% elevated above the rescue sled before dipping into the natural catenary sag.
      const clearSled = Math.exp(-(((f - 0.14) / 0.12) ** 2)) * 0.18;
      const catenary = Math.sin(Math.PI * f) * sag * THREE.MathUtils.smoothstep(f, 0.12, 0.45);
      out.y += clearSled - catenary;
      const snake = whip * f * Math.sin(f * 9 - clock * 15);
      out.y += snake * 0.75;
      out.z += snake;
      return out;
    };
    point(0, this.from);
    for (let i = 0; i < ROPE_LINKS; i += 1) {
      point((i + 1) / ROPE_LINKS, this.to);
      this.span.subVectors(this.to, this.from);
      // A line whipping past the lens is a blur nobody sees, not a pipe across the picture.
      const near = Math.min(this.from.distanceTo(lens), this.to.distanceTo(lens));
      this.stretch.x = this.stretch.z = Math.min(near / ROPE_FAR, 1) * THREE.MathUtils.smoothstep(near, 1.2, 3.2);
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
