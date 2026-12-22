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
}

export const GEAR: readonly Gear[] = [
  { id: 'unarmed', name: 'Unarmed', short: 'Hands', intervalS: 0, rangeM: 0, spreadDeg: 0, heat: 0, damage: 0, stunS: 0 },
  { id: 'pistol', name: '9mm Pistol', short: '9mm', intervalS: 0.32, rangeM: 95, spreadDeg: 0.5, heat: 0.34, damage: 1, stunS: 0 },
  { id: 'smg', name: 'Compact SMG', short: 'SMG', intervalS: 0.085, rangeM: 70, spreadDeg: 2.6, heat: 0.12, damage: 0.4, stunS: 0 },
  { id: 'emp', name: 'EMP Blaster', short: 'EMP', intervalS: 1.1, rangeM: 110, spreadDeg: 0, heat: 0.5, damage: 0, stunS: 6 },
];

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
 */
export function fireShot(
  gear: Gear,
  from: LngLat,
  bearingDeg: number,
  targets: readonly ShotTarget[],
  assist: AimAssist,
  clearM: (to: LngLat) => number,
  random: () => number,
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
  aim = wrapBearing(aim + (random() - 0.5) * 2 * gear.spreadDeg);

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
