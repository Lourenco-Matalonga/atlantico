/** Four gear slots and the arcade ballistics behind them: straight tracers, soft aim, sparks. */
import { bearingBetween, bearingDelta, metersBetween, travel, wrapBearing } from './geoPhysics';
import type { GearId, LngLat } from './types';

export interface Gear {
  id: GearId;
  name: string;
  short: string;
  /** Seconds between shots while the trigger is held; 0 = nothing to fire. */
  intervalS: number;
  rangeM: number;
  spreadDeg: number;
  /** Wanted heat per shot fired in public, in stars. */
  heat: number;
  /** Damage to a vehicle; at `STALL_DAMAGE` it breaks down for a while. */
  damage: number;
  /** Seconds a hit knocks a vehicle's electrics out. */
  stunS: number;
  /** Rounds in a full magazine, and seconds to change it. */
  magazine: number;
  reloadS: number;
  /** How much each shot opens the crosshair, 0..1, and how hard it kicks the muzzle up, degrees. */
  bloom: number;
  kickDeg: number;
}

export const GEAR: readonly Gear[] = [
  { id: 'unarmed', name: 'Unarmed', short: 'Hands', intervalS: 0, rangeM: 0, spreadDeg: 0, heat: 0, damage: 0, stunS: 0, magazine: 0, reloadS: 0, bloom: 0, kickDeg: 0 },
  { id: 'pistol', name: '9mm Pistol', short: '9mm', intervalS: 0.32, rangeM: 95, spreadDeg: 0.5, heat: 0.34, damage: 1, stunS: 0, magazine: 12, reloadS: 1.3, bloom: 0.26, kickDeg: 1.7 },
  { id: 'smg', name: 'Compact SMG', short: 'SMG', intervalS: 0.085, rangeM: 70, spreadDeg: 2.6, heat: 0.12, damage: 0.4, stunS: 0, magazine: 30, reloadS: 1.9, bloom: 0.11, kickDeg: 0.75 },
  { id: 'emp', name: 'EMP Blaster', short: 'EMP', intervalS: 1.1, rangeM: 110, spreadDeg: 0, heat: 0.5, damage: 0, stunS: 6, magazine: 3, reloadS: 2.6, bloom: 0.5, kickDeg: 2.6 },
];

/** The crosshair closes again this fast, per second. */
export const BLOOM_RECOVERY = 1.9;
/** How long the hand takes to settle before the crosshair starts closing again: a steady rate of fire keeps it open. */
export const BLOOM_HOLD_S = 0.28;
/** Down the sights the spread is this share of what it is from the hip. */
const AIMED_SPREAD = 0.4;

/** Every weapon with a full magazine. */
export function fullMagazines(): Record<GearId, number> {
  return Object.fromEntries(GEAR.map(({ id, magazine }) => [id, magazine])) as Record<GearId, number>;
}

/**
 * How far a shot may stray, degrees either side: tight down the sights, wide from the hip,
 * wider while the crosshair is still open from the last shots and wider again on the run.
 */
export function spreadOf(gear: Gear, bloom: number, aiming: boolean, speedMs: number): number {
  const base = Math.max(gear.spreadDeg, gear.rangeM > 0 && gear.stunS === 0 ? 0.35 : 0);
  return base * (aiming ? AIMED_SPREAD : 1) * (1 + bloom * 2.6) + Math.min(2.2, Math.abs(speedMs) * 0.18) * (gear.stunS > 0 ? 0 : aiming ? 0.4 : 1);
}

/** Damage at which a vehicle stalls, and for how long. */
export const STALL_DAMAGE = 4;
export const STALL_SECONDS = 5;

export function getGear(id: GearId): Gear {
  const found = GEAR.find((gear) => gear.id === id);
  if (!found) throw new Error(`Unknown gear: ${id}`);
  return found;
}

export function nextGear(id: GearId): GearId {
  return GEAR[(GEAR.findIndex((gear) => gear.id === id) + 1) % GEAR.length]!.id;
}

export interface ShotTarget {
  id: number;
  at: LngLat;
  /** Half its width as seen by a bullet. */
  radiusM: number;
  police: boolean;
}

export interface Shot {
  bearingDeg: number;
  distanceM: number;
  to: LngLat;
  /** What was hit: a vehicle, a wall, or nothing before the shot ran out of range. */
  hit: { vehicle: number } | 'wall' | null;
}

/** How far aim is pulled towards each kind of target, degrees either side of the line of fire. */
export interface AimAssist {
  policeDeg: number;
  othersDeg: number;
}

/**
 * Fire one shot. Aim bends towards the target closest to the line of fire, police first;
 * walls stop it wherever `clearM` says the view ends.
 *
 * @param spreadDeg how far it may stray either side; the weapon's own from the hip unless given
 */
export function fireShot(
  gear: Gear,
  from: LngLat,
  bearingDeg: number,
  targets: readonly ShotTarget[],
  assist: AimAssist,
  clearM: (to: LngLat) => number,
  random: () => number,
  spreadDeg: number = gear.spreadDeg,
): Shot {
  let aim = bearingDeg;
  let bestScore = Infinity;
  for (const { at, police } of targets) {
    const distance = metersBetween(from, at);
    if (distance > gear.rangeM || distance < 0.5) continue;
    const bearing = bearingBetween(from, at);
    const off = Math.abs(bearingDelta(bearingDeg, bearing));
    if (off > (police ? assist.policeDeg : assist.othersDeg)) continue;
    const score = off + distance * 0.5 + (police ? 0 : 400);
    if (score >= bestScore || clearM(at) < distance - 2.5) continue;
    aim = bearing;
    bestScore = score;
  }
  aim = wrapBearing(aim + (random() - 0.5) * 2 * spreadDeg);

  const end = travel(from, aim, gear.rangeM);
  const wallM = clearM(end);
  let distanceM = Math.min(wallM, gear.rangeM);
  let hit: Shot['hit'] = wallM < gear.rangeM ? 'wall' : null;
  for (const { id, at, radiusM } of targets) {
    const distance = metersBetween(from, at);
    const off = (bearingDelta(aim, bearingBetween(from, at)) * Math.PI) / 180;
    const forward = Math.cos(off) * distance;
    if (forward <= 0 || forward - radiusM >= distanceM || Math.abs(Math.sin(off) * distance) > radiusM) continue;
    distanceM = Math.max(0.5, forward - radiusM);
    hit = { vehicle: id };
  }
  return { bearingDeg: aim, distanceM, to: travel(from, aim, distanceM), hit };
}
