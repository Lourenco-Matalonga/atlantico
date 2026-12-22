/**
 * Electric-Vespa kinematics. Pure and deterministic: same state + input + dt +
 * colliders always gives the same result, so the whole ride can be unit tested.
 */
import {
  BRIDGE,
  RIVER_HALF_WIDTH,
  WORLD_BOUNDS,
  clamp,
  sampleRideSurface,
} from './terrain';
import type { ColliderBox, DeckLevel, ScooterInput, ScooterState } from './types';

export const PHYSICS_STEP = 1 / 120;

export const SCOOTER = {
  /** Flat-ground top speed, m/s (≈ 50 km/h). */
  topSpeed: 14,
  /** ≈ 72 km/h with boost held. */
  boostTopSpeed: 20,
  reverseSpeed: 3.6,
  accel: 6.2,
  boostAccel: 9,
  brakeDecel: 13,
  reverseAccel: 3.2,
  gravity: 9.81,
  /** Snappier than real gravity so hops feel light. */
  airGravity: 14,
  hopSpeed: 4.4,
  wheelBase: 1.25,
  wheelRadius: 0.27,
  maxSteerAngle: 0.62,
  /** Cornering grip, m/s². */
  grip: 15,
  maxYawRate: 2.5,
  maxLean: 0.62,
  radius: 0.55,
} as const;

/** Steeper than this is a wall (up) or a parapet (down), not a road. */
const MAX_GRADE = 0.8;
const PROBE = 0.5;
const RAIL_MARGIN = 0.7;

export function kmh(speed: number): number {
  return Math.abs(speed) * 3.6;
}

export interface ScooterSpawn {
  x: number;
  z: number;
  heading: number;
  deck: DeckLevel;
}

export function createScooterState(spawn: ScooterSpawn): ScooterState {
  const ground = sampleRideSurface(spawn.x, spawn.z, spawn.deck === 'upper_bridge' ? BRIDGE.upperY : 0);
  return {
    x: spawn.x,
    y: ground.height,
    z: spawn.z,
    heading: spawn.heading,
    speed: 0,
    vy: 0,
    airborne: false,
    steer: 0,
    lean: 0,
    pitch: 0,
    slope: 0,
    suspension: 0,
    wheelSpin: 0,
    deck: ground.deck,
    surface: ground.surface,
    impact: 0,
    scraping: false,
    distance: 0,
    recoveries: 0,
    safeX: spawn.x,
    safeY: ground.height,
    safeZ: spawn.z,
    safeHeading: spawn.heading,
  };
}

/** Road grade (rise over run) along a heading. */
export function gradeAlong(x: number, z: number, y: number, heading: number): number {
  const reach = 0.7;
  const dx = Math.sin(heading) * reach;
  const dz = Math.cos(heading) * reach;
  const ahead = sampleRideSurface(x + dx, z + dz, y).height;
  const behind = sampleRideSurface(x - dx, z - dz, y).height;
  return clamp((ahead - behind) / (2 * reach), -MAX_GRADE, MAX_GRADE);
}

function approach(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** Can the front wheel go from here in this direction without hitting a cliff or a parapet? */
function passable(x: number, z: number, y: number, dirX: number, dirZ: number, travel: number, airborne: boolean): boolean {
  const run = travel + PROBE;
  const ahead = sampleRideSurface(x + dirX * run, z + dirZ * run, y);
  const rise = ahead.height - y;
  if (airborne) return rise < 0.7;
  if (ahead.surface === 'water') return false;
  return Math.abs(rise) <= MAX_GRADE * run + 0.12;
}

interface Contact {
  x: number;
  z: number;
  /** Wall normal, pointing at the rider. */
  nx: number;
  nz: number;
}

/** Push a circle out of an oriented box; null when they do not touch. */
export function resolveBox(x: number, z: number, y: number, radius: number, box: ColliderBox): Contact | null {
  if (y > box.maxY - 0.1 || y + 1.5 < box.minY) return null;
  const cos = Math.cos(box.rotation ?? 0);
  const sin = Math.sin(box.rotation ?? 0);
  const dx = x - box.x;
  const dz = z - box.z;
  // Into the box frame (inverse of three.js rotation.y).
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  const cx = clamp(lx, -box.halfX, box.halfX);
  const cz = clamp(lz, -box.halfZ, box.halfZ);
  let nx = lx - cx;
  let nz = lz - cz;
  const d = Math.hypot(nx, nz);
  let px: number;
  let pz: number;
  if (d > 1e-6) {
    if (d >= radius) return null;
    nx /= d;
    nz /= d;
    px = cx + nx * radius;
    pz = cz + nz * radius;
  } else {
    // Centre is inside: leave through the nearest face.
    const outX = box.halfX - Math.abs(lx);
    const outZ = box.halfZ - Math.abs(lz);
    if (outX < outZ) {
      nx = lx < 0 ? -1 : 1;
      nz = 0;
      px = nx * (box.halfX + radius);
      pz = lz;
    } else {
      nx = 0;
      nz = lz < 0 ? -1 : 1;
      px = lx;
      pz = nz * (box.halfZ + radius);
    }
  }
  return {
    x: box.x + px * cos + pz * sin,
    z: box.z - px * sin + pz * cos,
    nx: nx * cos + nz * sin,
    nz: -nx * sin + nz * cos,
  };
}

/** Turn the handlebars gently along a wall so the rider slides past instead of sticking. */
function alignAlong(heading: number, reversing: boolean, nx: number, nz: number, dt: number): number {
  const travel = reversing ? heading + Math.PI : heading;
  const dirX = Math.sin(travel);
  const dirZ = Math.cos(travel);
  const into = -(dirX * nx + dirZ * nz);
  if (into <= 0 || into > 0.94) return heading;
  const alongX = dirX + nx * into;
  const alongZ = dirZ + nz * into;
  const target = Math.atan2(alongX, alongZ) + (reversing ? Math.PI : 0);
  return heading + wrapAngle(target - heading) * (1 - Math.exp(-9 * dt));
}

export function stepScooter(
  prev: Readonly<ScooterState>,
  input: Readonly<ScooterInput>,
  dt: number,
  colliders: readonly ColliderBox[] = [],
): ScooterState {
  const s: ScooterState = { ...prev, impact: 0, scraping: false };
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);

  // ---- hop -------------------------------------------------------------------
  if (input.hop && !s.airborne) {
    s.airborne = true;
    s.vy = SCOOTER.hopSpeed + Math.max(0, s.speed * Math.sin(s.slope)) * 0.5;
  }

  // ---- drive, drag and gravity along the road ----------------------------------
  const grade = s.airborne ? 0 : gradeAlong(s.x, s.z, s.y, s.heading);
  const slope = Math.atan(grade);
  const before = s.speed;
  if (!s.airborne) {
    const boosting = input.boost && throttle > 0;
    const grass = s.surface === 'grass';
    const top = (boosting ? SCOOTER.boostTopSpeed : SCOOTER.topSpeed) * (grass ? 0.6 : 1);
    const accel = boosting ? SCOOTER.boostAccel : SCOOTER.accel;
    const pull = -SCOOTER.gravity * Math.sin(slope);

    let force = pull;
    if (throttle > 0) force += accel * throttle * (1 - s.speed / top);
    s.speed += force * dt;

    if (brake > 0) {
      if (s.speed > 0.15) s.speed = Math.max(0, s.speed - SCOOTER.brakeDecel * brake * dt);
      else if (throttle === 0) {
        s.speed = Math.max(-SCOOTER.reverseSpeed, s.speed - (SCOOTER.reverseAccel * brake + Math.max(0, pull)) * dt);
      }
    }
    if (throttle === 0) {
      const drag = (0.9 + 0.12 * Math.abs(s.speed) + (grass ? 1.5 : 0)) * dt;
      s.speed = Math.abs(s.speed) <= drag ? 0 : s.speed - Math.sign(s.speed) * drag;
      // Hill hold: a parked scooter stays parked, even on Rua dos Clérigos.
      if (brake === 0 && Math.abs(s.speed) < 0.35 && Math.abs(before) < 0.6) s.speed = 0;
    }
    s.speed = clamp(s.speed, -SCOOTER.reverseSpeed * 1.4, SCOOTER.boostTopSpeed * 1.25);
  }

  // ---- steering ------------------------------------------------------------------
  s.steer = approach(s.steer, clamp(input.steer, -1, 1), 9, dt);
  const v = s.speed;
  const pivot = (v * Math.tan(SCOOTER.maxSteerAngle)) / SCOOTER.wheelBase;
  const gripLimit = SCOOTER.grip / Math.max(Math.abs(v), 0.5);
  const maxYaw = Math.min(Math.abs(pivot), gripLimit, SCOOTER.maxYawRate) * Math.sign(v);
  const yawRate = s.steer * maxYaw * (s.airborne ? 0.35 : 1);
  s.heading = wrapAngle(s.heading - yawRate * dt);

  // ---- move, sliding along whatever is in the way ----------------------------------
  const travelSign = Math.sign(s.speed);
  const reversing = travelSign < 0;
  let dirX = Math.sin(s.heading) * travelSign;
  let dirZ = Math.cos(s.heading) * travelSign;
  let travel = Math.abs(s.speed) * Math.cos(slope) * dt;
  let x = s.x;
  let z = s.z;

  if (travel > 0) {
    if (!passable(x, z, s.y, dirX, dirZ, travel, s.airborne)) {
      // Cliff, quay edge or parapet: find the nearest direction that stays on the road.
      s.scraping = true;
      let found = false;
      for (let step = 1; step <= 8 && !found; step += 1) {
        for (const side of [1, -1]) {
          const angle = side * step * 0.19;
          const rx = dirX * Math.cos(angle) + dirZ * Math.sin(angle);
          const rz = dirZ * Math.cos(angle) - dirX * Math.sin(angle);
          if (!passable(x, z, s.y, rx, rz, travel, s.airborne)) continue;
          const into = Math.sin(Math.abs(angle));
          if (!prev.scraping) s.impact = Math.abs(v) * into;
          dirX = rx;
          dirZ = rz;
          travel *= Math.cos(angle);
          s.heading = wrapAngle(s.heading + angle * (1 - Math.exp(-9 * dt)));
          s.speed *= Math.exp(-dt * into * 5);
          found = true;
          break;
        }
      }
      if (!found) {
        if (!prev.scraping) s.impact = Math.abs(v);
        s.speed = -s.speed * 0.12;
        travel = 0;
      }
    }
    x += dirX * travel;
    z += dirZ * travel;
  }

  for (let pass = 0; pass < 2; pass += 1) {
    for (const box of colliders) {
      const hit = resolveBox(x, z, s.y, SCOOTER.radius, box);
      if (!hit) continue;
      x = hit.x;
      z = hit.z;
      const into = -(dirX * hit.nx + dirZ * hit.nz);
      if (into <= 0.02) continue;
      s.scraping = true;
      if (!prev.scraping && s.impact === 0) {
        s.impact = Math.abs(v) * into;
        s.speed *= 1 - into * 0.55;
      }
      if (into > 0.94) s.speed *= Math.exp(-dt * 30);
      else {
        s.heading = wrapAngle(alignAlong(s.heading, reversing, hit.nx, hit.nz, dt));
        s.speed *= Math.exp(-dt * into * 5);
      }
    }
  }

  // ---- hard limits: railings, quay edges, end of the map ------------------------------
  if (s.deck !== 'ground') {
    const limit = BRIDGE.halfWidth - RAIL_MARGIN;
    const onDeckSpan =
      s.deck === 'upper_bridge'
        ? z > BRIDGE.upperNorthZ + 2 && z < BRIDGE.upperSouthZ - 2
        : Math.abs(z) < BRIDGE.lowerHalfLength;
    if (onDeckSpan && Math.abs(x) > limit) {
      x = clamp(x, -limit, limit);
      s.scraping = true;
    }
  }
  const boundedX = clamp(x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
  const boundedZ = clamp(z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
  if (boundedX !== x || boundedZ !== z) {
    x = boundedX;
    z = boundedZ;
    s.speed *= Math.exp(-dt * 8);
    s.scraping = true;
  }

  const moved = Math.hypot(x - prev.x, z - prev.z);
  s.x = x;
  s.z = z;
  s.distance += Math.min(moved, 1);
  s.wheelSpin += (s.speed * dt) / SCOOTER.wheelRadius;

  // ---- vertical ----------------------------------------------------------------------
  const ground = sampleRideSurface(x, z, s.y);
  let landing = 0;
  if (s.airborne) {
    s.vy -= SCOOTER.airGravity * dt;
    s.y += s.vy * dt;
    if (ground.surface !== 'water' && s.y <= ground.height && s.vy <= 0) {
      landing = Math.min(-s.vy, 9);
      s.airborne = false;
      s.vy = 0;
      s.y = ground.height;
    }
  } else if (s.y - ground.height > 0.45) {
    s.airborne = true;
    s.vy = 0;
  } else {
    s.y = ground.height;
  }
  s.deck = ground.deck;
  s.surface = ground.surface;

  // ---- a swim in the Douro ends back on the quay ----------------------------------------
  const lost = !Number.isFinite(s.x + s.y + s.z + s.speed + s.heading);
  if (lost || (ground.surface === 'water' && s.y <= 0.25)) {
    const deck = prev.safeY >= BRIDGE.upperY - 1 ? 'upper_bridge' : 'ground';
    return {
      ...createScooterState({ x: prev.safeX, z: prev.safeZ, heading: prev.safeHeading, deck }),
      distance: lost ? prev.distance : s.distance,
      recoveries: prev.recoveries + 1,
    };
  }
  const clearOfWater = Math.abs(z) > RIVER_HALF_WIDTH + 3 || s.deck !== 'ground';
  if (!s.airborne && !s.scraping && clearOfWater && Math.abs(s.speed) > 1) {
    s.safeX = x;
    s.safeZ = z;
    s.safeY = s.y;
    s.safeHeading = s.heading;
  }

  // ---- body language ------------------------------------------------------------------------
  s.slope = approach(s.slope, s.airborne ? prev.slope * 0.6 : slope, 12, dt);
  const cornering = s.speed * s.steer * maxYaw;
  const leanTarget = clamp(Math.atan(cornering / (SCOOTER.gravity * 2)), -SCOOTER.maxLean, SCOOTER.maxLean);
  s.lean = approach(s.lean, leanTarget, 7, dt);
  const longitudinal = (s.speed - before) / dt + SCOOTER.gravity * Math.sin(slope);
  s.pitch = approach(s.pitch, clamp(longitudinal * 0.011, -0.13, 0.09), 8, dt);
  const chatter =
    s.airborne || s.surface !== 'cobble'
      ? 0
      : Math.sin(s.distance * 9.3) * Math.sin(s.distance * 4.1 + 1.7) * 0.014 * clamp(Math.abs(s.speed) / 9, 0, 1);
  s.suspension = approach(s.suspension, chatter, 30, dt) - landing * 0.016;

  return s;
}

/** Uniform grid over static obstacles so each physics step only tests what is close by. */
export class ColliderIndex {
  private readonly cells = new Map<number, ColliderBox[]>();
  private static readonly SIZE = 12;

  constructor(readonly boxes: readonly ColliderBox[]) {
    for (const box of boxes) {
      const reach = Math.hypot(box.halfX, box.halfZ) + 1.5;
      const x1 = this.cell(box.x + reach);
      const z1 = this.cell(box.z + reach);
      for (let cx = this.cell(box.x - reach); cx <= x1; cx += 1) {
        for (let cz = this.cell(box.z - reach); cz <= z1; cz += 1) {
          const key = this.key(cx, cz);
          const list = this.cells.get(key);
          if (list) list.push(box);
          else this.cells.set(key, [box]);
        }
      }
    }
  }

  near(x: number, z: number): readonly ColliderBox[] {
    return this.cells.get(this.key(this.cell(x), this.cell(z))) ?? EMPTY;
  }

  private cell(value: number): number {
    return Math.floor(value / ColliderIndex.SIZE);
  }

  private key(cx: number, cz: number): number {
    return (cx + 512) * 1024 + (cz + 512);
  }
}

const EMPTY: readonly ColliderBox[] = [];

/** Is a point inside any solid? Used by the chase camera to stay out of walls. */
export function pointInsideAny(x: number, y: number, z: number, boxes: readonly ColliderBox[], pad = 0): boolean {
  for (const box of boxes) {
    if (y > box.maxY || y < box.minY) continue;
    const cos = Math.cos(box.rotation ?? 0);
    const sin = Math.sin(box.rotation ?? 0);
    const dx = x - box.x;
    const dz = z - box.z;
    if (Math.abs(dx * cos - dz * sin) < box.halfX + pad && Math.abs(dx * sin + dz * cos) < box.halfZ + pad) return true;
  }
  return false;
}

