/** A chase that can be won: how fast the police come by stars, that they tire, that they do not swarm, and what a crash is worth. */
import { describe, expect, it, vi } from 'vitest';
import { createScooter, metersBetween, offsetMeters, travel } from '../games/porto/geoPhysics';
import { PIT_STARS, PoliceForce, cruisersFor, shunt, type Quarry } from '../games/porto/police';
import { RoadNetwork, type Street } from '../games/porto/roads';
import type { LngLat } from '../games/porto/types';
import { getVehicle } from '../games/porto/vehicles';
import { positionOf, type World } from '../games/porto/world';

// Whole minutes of city life are simulated here: on a busy machine that takes longer than the usual five seconds.
vi.setConfig({ testTimeout: 60_000 });

const HOME: LngLat = [-8.62, 41.15];
const DT = 1 / 60;

function dice(seed = 7): () => number {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

/** One endless avenue due north, with a street across it every 100 m. */
function avenue(): World {
  const roads = new RoadNetwork();
  const street = (path: LngLat[]): Street => ({ path, kind: 'primary', oneway: false, bridge: false, widthM: 12, speedMs: 14 });
  const steps = Array.from({ length: 61 }, (_, i) => (i - 10) * 100);
  roads.add([street(steps.map((n) => offsetMeters(HOME, 0, n)))]);
  roads.add(steps.map((n) => street([-200, -100, 0, 100, 200].map((e) => offsetMeters(HOME, e, n)))));
  return { ground: () => 50, obstacles: (_from, to) => ({ at: to, kept: 1 }), sight: metersBetween, roads, random: dice() };
}

const quarryAt = (at: LngLat, speedMs: number, stars: number, more: Partial<Quarry> = {}): Quarry => ({ pose: { ...createScooter(at, 0, 50), speedMs }, topSpeedMs: 44, stars, viewBearing: 0, onFoot: false, seen: true, lastSeen: at, ...more });

let ids = 0;
const police = (): PoliceForce => new PoliceForce(() => (ids += 1));
const car = () => ({ id: (ids += 1), kind: 'police' as const, paint: getVehicle('police').paints[0]!, loaded: false, wear: 0 });

/** A player who keeps going north at one speed for a while. @returns how far behind the nearest one is, by the second */
function flee(stars: number, speedMs: number, seconds: number): number[] {
  const world = avenue();
  const force = police();
  force.recruit(car(), { ...createScooter(offsetMeters(HOME, 0, -30), 0, 50), speedMs });
  const gaps: number[] = [];
  for (let i = 0; i < seconds / DT; i += 1) {
    const at = travel(HOME, 0, i * DT * speedMs);
    force.step(DT, quarryAt(at, speedMs, stars), world);
    if (i % 60 === 0) gaps.push(Math.min(...force.cruisers.filter(({ pose }) => pose.lat < at[1]).map(({ pose }) => metersBetween(at, positionOf(pose)))));
  }
  return gaps;
}

describe('a chase', () => {
  it('is left behind at one star by whoever simply drives on', () => {
    expect(flee(1, 16, 30).at(-1)).toBeGreaterThan(100);
  });

  it('gets harder to shake with every star', () => {
    const after = [1, 2, 3, 4, 5].map((stars) => flee(stars, 18, 16).at(-1)!);
    for (let i = 1; i < after.length; i += 1) expect(after[i]).toBeLessThan(after[i - 1]! + 2);
    expect(after[0]! - after[4]!).toBeGreaterThan(50);
  });

  it('tires: whoever stays ahead long enough draws away at last', () => {
    const gaps = flee(5, 19, 145);
    expect(Math.max(...gaps.slice(20, 55))).toBeLessThan(40);
    expect(gaps.at(-1)).toBeGreaterThan(60);
  });

  it('is a string of cars around somebody who has stopped, not a scrum: one closes in, the rest leave room', () => {
    const world = avenue();
    const force = police();
    for (const n of [-60, -75, -90, -105]) force.recruit(car(), createScooter(offsetMeters(HOME, 0, n), 0, 50));
    for (let i = 0; i < 12 / DT; i += 1) force.step(DT, quarryAt(HOME, 0, 4), world);
    const apart = force.cruisers.map(({ pose }) => metersBetween(HOME, positionOf(pose))).sort((a, b) => a - b);
    expect(apart[0]).toBeLessThan(9.5);
    expect(apart[2]).toBeGreaterThan(13);
    expect(force.nearest(HOME, 50).arrestM).toBeLessThan(9.5);
  });

  it('gives whoever shakes a cruiser off a while before the next one comes', () => {
    const world = avenue();
    const force = police();
    const quarry = quarryAt(HOME, 10, 1, { seen: false });
    force.recruit(car(), createScooter(offsetMeters(HOME, 0, -80), 0, 50));
    for (let i = 0; i < 1 / DT; i += 1) force.step(DT, quarry, world);
    force.remove(force.cruisers[0]!);
    let waited = 0;
    while (force.cruisers.length === 0 && waited < 60) {
      force.step(DT, quarry, world);
      waited += DT;
    }
    expect(waited).toBeGreaterThan(10);
    expect(waited).toBeLessThan(25);
  });

  it('answers a new star at once', () => {
    const world = avenue();
    const force = police();
    for (let i = 0; i < 3 / DT; i += 1) force.step(DT, quarryAt(HOME, 10, 1), world);
    expect(force.cruisers).toHaveLength(1);
    for (let i = 0; i < 3 / DT; i += 1) force.step(DT, quarryAt(HOME, 10, 2), world);
    expect(force.cruisers).toHaveLength(2);
  });

  it('does not grow by the roadblocks that were got past', () => {
    const world = avenue();
    const force = police();
    let most = 0;
    for (let i = 0; i < 90 / DT; i += 1) {
      force.step(DT, quarryAt(travel(HOME, 0, i * DT * 20), 20, 3, { viewBearing: 0 }), world);
      most = Math.max(most, force.cruisers.filter(({ role }) => role !== 'block').length);
    }
    expect(most).toBeLessThanOrEqual(cruisersFor(3));
  });

  it('ends on foot with a hand on the shoulder, not with one body inside the other', () => {
    const world = avenue();
    const force = police();
    force.recruit(car(), createScooter(offsetMeters(HOME, 0, -25), 0, 50));
    let [grabbed, closest] = [false, Infinity];
    for (let i = 0; i < 30 / DT; i += 1) {
      force.step(DT, quarryAt(HOME, 0, 1, { onFoot: true }), world);
      closest = Math.min(closest, ...force.foot.officers.map(({ pose }) => metersBetween(HOME, positionOf(pose))));
      grabbed ||= force.foot.grabs(createScooter(HOME, 0, 50));
    }
    expect(grabbed).toBe(true);
    expect(closest).toBeGreaterThan(0.7);
  });

  it('costs the police as much as the player when metal meets metal, and more against something heavier', () => {
    const rams = (byKg: number): number => {
      const cruiser = { stunS: 0, damage: 0, slowS: 0 };
      let n = 1;
      while (!shunt(cruiser, 9, byKg) && n < 50) n += 1;
      expect(cruiser.slowS).toBeGreaterThan(1);
      return n;
    };
    expect(rams(getVehicle('armored').massKg)).toBeLessThan(rams(getVehicle('taxi').massKg));
    expect(rams(getVehicle('taxi').massKg)).toBeLessThan(12);
    expect(PIT_STARS).toBeGreaterThan(2);
  });
});
