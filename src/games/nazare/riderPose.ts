/**
 * What a surfer's body does about what the wave is doing: where they look, how the board sits on
 * its rail, where the trailing hand meets the wall, and how a body tumbles when it all goes wrong.
 * Numbers in, numbers out, so every one of them can be tested without a renderer.
 */
import * as THREE from 'three';
import { climbOf } from './surfPhysics';
import type { SurfState } from './types';
import { clamp, mix, smoothstep } from './waveMath';

/** Where the eyes go. `yaw` is measured from the nose of the board, + toward the wall; `pitch` + is up. */
export interface Gaze {
  yaw: number;
  pitch: number;
}

/** Furthest the eyes can leave the nose of the board on either side, neck and shoulders together. */
const LOOK_AT_WALL = 1.5;
const LOOK_AWAY = -2.1;

/**
 * Surfers look where they are about to go. Everything is worked out as a bearing on the wave
 * (0 = down the line, + = up the wall, -π = back at the foam by way of the beach) and only then
 * turned into the frame of a board that may be pointing anywhere.
 */
export function gazeOf(ride: SurfState): Gaze {
  if (ride.phase === 'tow') return { yaw: 0.3 * Math.abs(ride.towAim), pitch: -0.12 * smoothstep(3, 6, ride.t) };
  const dir = ride.direction;
  if (dir === 0 || ride.phase === 'wipeout') return { yaw: 0, pitch: -0.25 };
  const climb = climbOf(ride.heading, dir);
  const { faceU, barrelDepth } = ride.wave;
  const intoWall = clamp((ride.carveG * dir) / 2.5, 0, 1);

  let bearing = 0;
  let pitch = mix(0, -0.3, smoothstep(0.2, 1, -climb));
  // Off the bottom: pick the spot on the lip before the board comes round.
  const hunting = Math.max(intoWall, 0.8 * ride.turnLoad) * smoothstep(0.3, 0.7, faceU);
  bearing = mix(bearing, 1.05, hunting);
  pitch = mix(pitch, 0.6, hunting);
  // Climbing at the lip: eyes already going over the leading shoulder to where the board will land.
  const top = (1 - smoothstep(0.1, 0.35, faceU)) * smoothstep(0.15, 0.6, climb);
  bearing = mix(bearing, -0.7, top);
  pitch = mix(pitch, -0.35, top);
  // A cutback is steered by staring at the foam it is going to hit.
  const back = smoothstep(0.3, 1, ride.cutbackSwing);
  bearing = mix(bearing, -Math.PI, back);
  pitch = mix(pitch, 0.05, back);
  // In the tube there is only one thing to look at.
  const tube = ride.inBarrel ? smoothstep(0.1, 0.6, barrelDepth) : 0;
  bearing = mix(bearing, 0, tube);
  pitch = mix(pitch, 0.06, tube);
  if (ride.lipPlay !== 'none') {
    bearing = mix(bearing, -0.35, 0.8);
    pitch = -0.45;
  }
  return { yaw: clamp(bearing - climb, LOOK_AWAY, LOOK_AT_WALL), pitch };
}

/**
 * Shares a look between shoulders and neck. Both angles run from the wall (0) to the nose (π/2),
 * like the poses. The shoulders follow the eyes, and the neck does the rest up to what a neck can do.
 */
export const NECK = 1.25;
export function turnHead(gaze: number, shoulders: number, follow: number): { shoulders: number; head: number } {
  let turned = shoulders + (gaze - shoulders) * follow;
  // Beyond the neck's reach the torso has to come along.
  turned = clamp(turned, gaze - NECK, gaze + NECK);
  return { shoulders: turned, head: gaze };
}

export interface RailSet {
  /** Roll of the board, radians: + = right rail down. */
  edge: number;
  /** Lean of the body over it. */
  incline: number;
  /** Metres the board is pressed into the water: the inside rail buries, the outside one stays dry. */
  dig: number;
  /** Nose lifted by weight on the back foot, radians. */
  stomp: number;
}

/**
 * A board carving at `g` has to lean until the turn holds it up: tan(angle) = g.
 * `fallAway` 0..1: turning down a steep wall the slope has already done part of the leaning, so the
 * board tips less and the hips stay back up the wall over it, or the surfer would be lying on the water.
 */
export function railOf(carveG: number, lean: number, load: number, fallAway = 0): RailSet {
  const g = Math.abs(carveG);
  const balance = Math.atan(0.75 * g);
  const edge = (1 - 0.5 * fallAway) * clamp(0.3 * Math.abs(lean) + 0.62 * balance, 0, 1.02) * smoothstep(0, 0.12, Math.abs(lean) + 0.2 * g);
  const side = lean + 0.25 * carveG < 0 ? -1 : 1;
  const bite = clamp(g / 3.2, 0, 1);
  return {
    edge: side * edge,
    incline: side * edge * mix(0.62, -0.9, fallAway),
    dig: 0.035 * bite + 0.01 * load,
    stomp: 0.05 + 0.13 * Math.max(bite, load),
  };
}

export interface Touch {
  x: number;
  y: number;
  z: number;
  /** 0 = nothing but air, 1 = a flat palm on the water. */
  hold: number;
}

/**
 * Reaches from the shoulder toward (dx, dz) until the wall comes up to meet the hand.
 * `surface` is the height of the water; `reach` the length of the arm.
 */
export function touchWall(
  surface: (x: number, z: number) => number,
  shoulder: Readonly<{ x: number; y: number; z: number }>,
  dx: number,
  dz: number,
  reach: number,
): Touch {
  const length = Math.hypot(dx, dz);
  const ux = length > 1e-6 ? dx / length : 0;
  const uz = length > 1e-6 ? dz / length : 1;
  // The hand wants to skim a little below the shoulder.
  const ideal = shoulder.y - 0.3 * reach;
  let best: Touch = { x: shoulder.x + ux * reach * 0.8, y: shoulder.y - 0.5 * reach, z: shoulder.z + uz * reach * 0.8, hold: 0 };
  let closest = Infinity;
  for (let i = 3; i <= 14; i += 1) {
    const out = (i / 14) * reach;
    const x = shoulder.x + ux * out;
    const z = shoulder.z + uz * out;
    const y = surface(x, z);
    const arm = Math.hypot(out, y - shoulder.y);
    // Too far to touch counts as a miss, softly, so the hand never snaps on or off.
    const hold = 1 - smoothstep(0.96 * reach, 1.35 * reach, arm);
    const miss = Math.abs(y - ideal) + 2 * Math.max(arm - reach, 0);
    if (miss < closest) {
      closest = miss;
      best = { x, y, z, hold };
    }
  }
  return best;
}

// ------------------------------------------------------------------ the tumble

export const JOINTS = ['hip', 'chest', 'frontHand', 'backHand', 'frontFoot', 'backFoot'] as const;
export type RagJoint = (typeof JOINTS)[number];
export type Joints = Record<RagJoint, THREE.Vector3>;

const between = (a: THREE.Vector3, b: THREE.Vector3): Joints => ({
  hip: a.clone(),
  chest: b.clone(),
  frontHand: b.clone(),
  backHand: b.clone(),
  frontFoot: a.clone(),
  backFoot: a.clone(),
});

/** Treading water on the back foot of a very long day: head up, one arm in the air for the ski. */
const AFLOAT: Record<RagJoint, readonly [number, number, number]> = {
  hip: [-0.04, -0.62, -0.02],
  chest: [0.06, -0.2, 0.02],
  frontHand: [0.34, 0.5, 0.24],
  backHand: [-0.5, -0.12, 0.2],
  frontFoot: [0.16, -1.22, 0.16],
  backFoot: [-0.3, -1.26, -0.16],
};
/** Rope lengths of the body: [from, to, shortest, longest]. */
const ROPES: readonly (readonly [RagJoint, RagJoint, number, number])[] = [
  ['hip', 'chest', 0.42, 0.45],
  ['chest', 'frontHand', 0.16, 0.6],
  ['chest', 'backHand', 0.16, 0.6],
  ['hip', 'frontFoot', 0.3, 0.86],
  ['hip', 'backFoot', 0.3, 0.86],
  ['frontFoot', 'backFoot', 0.16, 1.2],
];
/** How much of a correction each end takes: the trunk is heavy, hands and feet are not. */
const LIGHTNESS: Record<RagJoint, number> = { hip: 0.35, chest: 0.4, frontHand: 1, backHand: 1, frontFoot: 0.9, backFoot: 0.9 };
const STEP = 1 / 90;

/**
 * Six points on ropes, thrown over the falls. Water drags on them, turbulence shoves them about, and
 * as the wave lets go they gather into a swimmer. Lengths are in the surfer's own metres.
 */
export class Ragdoll {
  readonly at = between(new THREE.Vector3(), new THREE.Vector3(0, 0.44, 0));
  private readonly was = between(new THREE.Vector3(), new THREE.Vector3(0, 0.44, 0));
  private readonly centre = new THREE.Vector3();
  private readonly arm = new THREE.Vector3();
  private readonly push = new THREE.Vector3();
  private readonly spin = new THREE.Vector3();
  private rest = 0;
  private time = 0;

  /** Takes over from whatever pose the surfer was in, still moving. `side` = the way the lip throws them. */
  start(from: Readonly<Record<RagJoint, THREE.Vector3>>, side: number): void {
    for (const joint of JOINTS) {
      this.at[joint].copy(from[joint]);
      this.was[joint].copy(from[joint]);
    }
    // Head first over the nose and rolling down the wall.
    this.spin.set(-4.5 * side, 1.6 * side, -7.5);
    this.time = 0;
    this.rest = 0;
  }

  /** `calm` 0 = in the washing machine, 1 = floating. */
  step(dt: number, calm: number): void {
    this.rest = Math.min(this.rest + dt, 0.1);
    while (this.rest >= STEP) {
      this.rest -= STEP;
      this.tick(calm);
    }
  }

  private tick(calm: number): void {
    const { at, was, centre, arm, push, spin } = this;
    this.time += STEP;
    const t = this.time;
    centre.set(0, 0, 0);
    for (const joint of JOINTS) centre.addScaledVector(at[joint], 1 / JOINTS.length);
    spin.multiplyScalar(Math.exp(-(0.9 + 3 * calm) * STEP));
    const rough = (1 - calm) * (9 + 16 * Math.exp(-1.2 * t));
    const glide = Math.exp(-(2.4 + 2.2 * calm) * STEP);
    for (const [i, joint] of JOINTS.entries()) {
      const p = at[joint];
      const q = was[joint];
      arm.subVectors(p, centre);
      // Turbulence: each limb in its own eddy, never in step with the next.
      push.set(
        Math.sin(5.1 * t + 1.7 * i) + 0.6 * Math.sin(9.7 * t + 2.9 * i),
        Math.sin(4.3 * t + 2.3 * i + 1) + 0.6 * Math.sin(8.3 * t + 1.1 * i),
        Math.sin(4.7 * t + 3.1 * i + 2) + 0.6 * Math.sin(10.1 * t + 0.7 * i),
      ).multiplyScalar(rough);
      // The roll of the wave carries every part round the middle of the body.
      push.x += (spin.y * arm.z - spin.z * arm.y) * 14 * (1 - calm);
      push.y += (spin.z * arm.x - spin.x * arm.z) * 14 * (1 - calm);
      push.z += (spin.x * arm.y - spin.y * arm.x) * 14 * (1 - calm);
      const home = AFLOAT[joint];
      const scull = calm * 0.16;
      const pull = 3 + 30 * calm;
      const stray = calm > 0 ? 1 : 0.4;
      push.x += (home[0] * calm + scull * Math.sin(2.3 * t + 2.1 * i) - p.x) * pull * stray;
      push.y += (home[1] * calm + (joint === 'frontHand' ? scull : 0.5 * scull) * Math.sin(3.1 * t + 1.3 * i) - p.y) * pull * stray;
      push.z += (home[2] * calm + scull * Math.cos(2.7 * t + 1.9 * i) - p.z) * pull * stray;
      const vx = (p.x - q.x) * glide + push.x * STEP * STEP;
      const vy = (p.y - q.y) * glide + push.y * STEP * STEP;
      const vz = (p.z - q.z) * glide + push.z * STEP * STEP;
      q.copy(p);
      p.set(p.x + vx, p.y + vy, p.z + vz);
    }
    for (let pass = 0; pass < 6; pass += 1) {
      for (const [from, to, shortest, longest] of ROPES) {
        arm.subVectors(at[to], at[from]);
        const length = arm.length();
        if (length < 1e-6) {
          at[to].y += shortest;
          continue;
        }
        const wanted = clamp(length, shortest, longest);
        const share = LIGHTNESS[from] + LIGHTNESS[to];
        arm.multiplyScalar((wanted - length) / length / share);
        at[to].addScaledVector(arm, LIGHTNESS[to]);
        at[from].addScaledVector(arm, -LIGHTNESS[from]);
      }
    }
  }
}
