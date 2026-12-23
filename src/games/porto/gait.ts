/**
 * How people move: a walk and a run built from where the feet are, the way legs really work. A planted foot stays
 * exactly where it landed while the body travels over it; hips, knees and ankles follow from that. Pure, and shared
 * by the player and everyone on the pavements.
 *
 * Angles are radians about the body's left-right axis: negative swings a limb forwards, so a knee only ever bends to
 * a positive angle and an elbow to a negative one. People face +z and their left is +x.
 */
import { clamp } from './geoPhysics';

/** Someone 1.76 m tall: joint heights and bone lengths, metres. */
export const BODY = { hipM: 0.93, thighM: 0.44, shinM: 0.42, ankleM: 0.075, hipWidthM: 0.092, shoulderWidthM: 0.186, shoulderM: 1.41, upperArmM: 0.285, forearmM: 0.25, neckM: 1.5 } as const;

/** The legs a walk is worked out for: everyone's own, so that whatever their build their feet stay planted. */
export interface Legs {
  /** Height of the hip joint when standing straight. */
  hipM: number;
  thighM: number;
  shinM: number;
  /** Height of the ankle joint above the sole. */
  ankleM: number;
}

export interface Joints {
  /** How far the pelvis moves from where it is when standing: up, and to the left. */
  rise: number;
  sway: number;
  /** Chest: leaning forward, and turned to the right (left shoulder back). */
  lean: number;
  twist: number;
  thighs: [left: number, right: number];
  /** Relative to the thigh. */
  shins: [left: number, right: number];
  /** Relative to the shin; positive points the toes down. */
  feet: [left: number, right: number];
  arms: [left: number, right: number];
  /** Relative to the upper arm. */
  forearms: [left: number, right: number];
  /** Arms held away from the body. */
  spread: number;
}

const TAU = Math.PI * 2;
/** Heel and ball of the foot, from under the ankle. */
const HEEL_M = -0.055;
const BALL_M = 0.13;
const STEP_M = 0.72;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (t: number): number => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

/** 0 = walking, 1 = running. */
const running = (speedMs: number): number => ease((speedMs - 2) / 1.8);

/** Distance between one footfall and the next. */
export function stepLength(speedMs: number): number {
  const walk = STEP_M * Math.sqrt(clamp(speedMs / 1.3, 0.3, 1.5));
  return mix(walk, clamp(0.55 + speedMs * 0.165, 0.9, 1.95), running(speedMs));
}

/** How far through the walk cycle (two steps) a distance carries someone. */
export function strideOver(metres: number, speedMs: number): number {
  return metres / (2 * stepLength(speedMs));
}

/** Where an ankle is, ahead of the hip and above the ground, and how far the foot points down. */
interface Footfall {
  ahead: number;
  up: number;
  pitch: number;
}

/** One foot at a share of the cycle, counted from when its heel lands. */
function footAt(cycle: number, speedMs: number, { ankleM }: Legs): Footfall & { planted: boolean } {
  const run = running(speedMs);
  const stance = mix(0.62, 0.34, run);
  const travel = 2 * stepLength(speedMs) * stance;
  const landing = Math.min(mix(0.37, 0.34, run), travel * 0.5);
  /** Standing on it: the ground carries it back at exactly the speed of the body. */
  const planted = (share: number): Footfall => {
    const flat = landing - travel * share;
    const toeUp = mix(0.32, 0.08, run) * (1 - ease(share / 0.16));
    const heelUp = mix(0.95, 1.05, run) * ease((share - 0.55) / 0.45);
    if (heelUp > 0) return { ahead: flat + BALL_M - BALL_M * Math.cos(heelUp) + ankleM * Math.sin(heelUp), up: ankleM * Math.cos(heelUp) + BALL_M * Math.sin(heelUp), pitch: heelUp };
    return { ahead: flat + HEEL_M - HEEL_M * Math.cos(toeUp) - ankleM * Math.sin(toeUp), up: ankleM * Math.cos(toeUp) - HEEL_M * Math.sin(toeUp), pitch: -toeUp };
  };
  if (cycle < stance) return { ...planted(cycle / stance), planted: true };
  const share = (cycle - stance) / (1 - stance);
  const off = planted(1);
  const on = planted(0);
  const forward = ease(share);
  const lift = Math.sin(Math.PI * Math.min(1, share * 1.12) ** 0.8) * mix(0.07, 0.3, run);
  return { ahead: mix(off.ahead, on.ahead, forward), up: mix(off.up, on.up, share) + Math.max(0, lift), pitch: mix(off.pitch, on.pitch, ease(share * 1.5)), planted: false };
}

/** Bend a leg so that its ankle is where the foot needs it. The knee always points forwards. */
function legTo(ahead: number, down: number, { thighM: a, shinM: b }: Legs): { thigh: number; shin: number } {
  const reach = clamp(Math.hypot(ahead, down), 0.3, (a + b) * 0.9985);
  const knee = Math.PI - Math.acos(clamp((a * a + b * b - reach * reach) / (2 * a * b), -1, 1));
  const inner = Math.acos(clamp((a * a + reach * reach - b * b) / (2 * a * reach), -1, 1));
  return { thigh: -Math.atan2(ahead, down) - inner, shin: knee };
}

export const STANDING: Joints = { rise: 0, sway: 0, lean: 0, twist: 0, thighs: [-0.03, -0.03], shins: [0.06, 0.06], feet: [-0.03, -0.03], arms: [0.04, 0.04], forearms: [-0.3, -0.3], spread: 0.075 };

/** Somebody going at a speed, `cycle` strides into it (whole numbers are left heel strikes). */
export function walkPose(cycle: number, speedMs: number, legs: Legs = BODY): Joints {
  const moving = ease((speedMs - 0.05) / 0.55);
  if (moving === 0) return STANDING;
  const run = running(speedMs);
  const c = cycle - Math.floor(cycle);
  // The body is lowest while both feet are down and vaults over each leg in between.
  const crouch = mix(0.05, 0.085, run);
  const rise = -crouch + Math.abs(Math.sin(TAU * (c - 0.06))) * mix(0.035, 0.05, run);
  const hip = legs.hipM + rise;
  const pair = [c, (c + 0.5) % 1].map((at) => {
    const foot = footAt(at, speedMs, legs);
    const { thigh, shin } = legTo(foot.ahead, hip - foot.up, legs);
    return { thigh, shin, foot: foot.pitch - thigh - shin };
  }) as [{ thigh: number; shin: number; foot: number }, { thigh: number; shin: number; foot: number }];
  const swing = Math.cos(TAU * c);
  const reach = mix(0.4, 0.82, run) * clamp(speedMs / 1.2, 0.4, 1);
  // An elbow is never locked: it hangs a little bent, opens as the hand goes back and closes as it comes forward.
  const bend = (back: number): number => -mix(0.42 - back * 0.24, 1.5 - back * 0.25, run);
  const pose: Joints = {
    rise,
    sway: 0.02 * (1 - run) * Math.sin(TAU * (c - 0.06)),
    lean: mix(0.035, 0.2, run),
    twist: mix(0.1, 0.2, run) * swing,
    thighs: [pair[0].thigh, pair[1].thigh],
    shins: [pair[0].shin, pair[1].shin],
    feet: [pair[0].foot, pair[1].foot],
    // Each arm goes with the opposite leg.
    arms: [swing * reach + 0.04, -swing * reach + 0.04],
    forearms: [bend(swing), bend(-swing)],
    spread: mix(0.075, 0.13, run),
  };
  return moving === 1 ? pose : blendJoints(STANDING, pose, moving);
}

export function blendJoints(a: Joints, b: Joints, t: number): Joints {
  const pair = (p: readonly [number, number], q: readonly [number, number]): [number, number] => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
  return {
    rise: mix(a.rise, b.rise, t),
    sway: mix(a.sway, b.sway, t),
    lean: mix(a.lean, b.lean, t),
    twist: mix(a.twist, b.twist, t),
    thighs: pair(a.thighs, b.thighs),
    shins: pair(a.shins, b.shins),
    feet: pair(a.feet, b.feet),
    arms: pair(a.arms, b.arms),
    forearms: pair(a.forearms, b.forearms),
    spread: mix(a.spread, b.spread, t),
  };
}

// ------------------------------------------------------------------------- knocked over

/** Going down, lying there, getting up again: when each is over, seconds after the blow. */
export const FALL = { downS: 0.62, lieS: 3.1, upS: 4.7 } as const;

const FLAILING: Joints = { ...STANDING, lean: -0.15, thighs: [-0.75, 0.25], shins: [0.7, 0.9], feet: [0.4, 0.5], arms: [-1.9, -1.2], forearms: [-0.6, -0.9], spread: 0.7 };
const LYING: Joints = { ...STANDING, lean: 0.04, thighs: [-0.42, 0.02], shins: [0.75, 0.16], feet: [0.5, 0.6], arms: [-0.7, 0.25], forearms: [-1, -0.45], spread: 0.55 };
const KNEELING: Joints = { ...STANDING, lean: 0.7, thighs: [-1.75, -0.35], shins: [1.95, 1.75], feet: [-0.2, 0.4], arms: [-0.9, -0.5], forearms: [-0.5, -0.5], spread: 0.2 };

export interface Tumble {
  joints: Joints;
  /** The whole body tipped over: 0 upright, 1 flat on the ground. */
  tipped: number;
  /** Height of the pelvis above the ground. */
  hipM: number;
}

/** Somebody `ageS` seconds after being knocked over. */
export function tumblePose(ageS: number): Tumble {
  const lyingM = 0.15;
  if (ageS < FALL.downS) {
    const t = ageS / FALL.downS;
    const joints = t < 0.5 ? blendJoints(STANDING, FLAILING, ease(t * 2)) : blendJoints(FLAILING, LYING, ease(t * 2 - 1));
    return { joints, tipped: ease(t * 1.1), hipM: mix(BODY.hipM, lyingM, t * t) + Math.sin(Math.PI * t) * 0.22 };
  }
  if (ageS < FALL.lieS) return { joints: LYING, tipped: 1, hipM: lyingM };
  // Knees under the body first, then up.
  const t = clamp((ageS - FALL.lieS) / (FALL.upS - FALL.lieS), 0, 1);
  if (t < 0.5) {
    const k = ease(t * 2);
    return { joints: blendJoints(LYING, KNEELING, k), tipped: 1 - k, hipM: mix(lyingM, 0.5, k) };
  }
  const k = ease(t * 2 - 1);
  return { joints: blendJoints(KNEELING, STANDING, k), tipped: 0, hipM: mix(0.5, BODY.hipM, k) };
}
