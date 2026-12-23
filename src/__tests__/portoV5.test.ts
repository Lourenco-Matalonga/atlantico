import { describe, expect, it } from 'vitest';
import { getGear } from '../games/porto/combat';
import {
  COBBLE_GRIP,
  MAX_FRAME_S,
  MAX_SLIP_DEG,
  bearingBetween,
  bearingDelta,
  createScooter,
  isFinitePose,
  metersBetween,
  offsetMeters,
  stepScooter,
  travel,
  type GeoScooterState,
  type Obstacles,
  type ScooterInput,
} from '../games/porto/geoPhysics';
import { SECOND_WIND, SPRINT_RECOVERY_S, SPRINT_SECONDS, SPRINT_SPEED_MS, WALK_SPEED_MS, nextStamina, stepOnFoot } from '../games/porto/onFoot';
import { BUST_FINE_EUR, PoliceForce, type Quarry } from '../games/porto/police';
import { RoadNetwork } from '../games/porto/roads';
import { BAIL_MS, FALL_SAFE_M, MAX_HEALTH, Sandbox, type SandboxEvent, type SandboxInput } from '../games/porto/sandbox';
import type { LngLat, VehicleId } from '../games/porto/types';
import { SMOKING_WEAR, batter, getVehicle, powerOf, type Vehicle } from '../games/porto/vehicles';
import { DEFAULT_LOOK } from '../games/porto/wardrobe';
import { positionOf, type World } from '../games/porto/world';

const HOME: LngLat = [-8.62, 41.15];
const DT = 1 / 60;
const IDLE: SandboxInput = { throttle: 0, brake: 0, steer: 0, boost: false, jump: false, handbrake: false, fire: false, aimBearing: null, viewBearing: 0 };
const COAST: ScooterInput = { throttle: 0, brake: 0, steer: 0, boost: false, hop: false };
const FLAT = (): number => 50;

/** The same dice on every run. */
function dice(seed = 7): () => number {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

/** Flat ground, no houses, and a street every 60 m. */
function gridCity(centre: LngLat = HOME, more: Partial<World> = {}): World {
  const roads = new RoadNetwork();
  const lines = Array.from({ length: 21 }, (_, i) => (i - 10) * 60);
  const street = (path: LngLat[]) => ({ path, kind: 'minor' as const, oneway: false, bridge: false, widthM: 8, speedMs: 9 });
  roads.add(lines.map((n) => street(lines.map((e) => offsetMeters(centre, e, n)))));
  roads.add(lines.map((e) => street(lines.map((n) => offsetMeters(centre, e, n)))));
  return { ground: FLAT, obstacles: (_from, to) => ({ at: to, kept: 1 }), sight: metersBetween, roads, random: dice(), ...more };
}

function newGame({ at = HOME, cashEur = 0, trafficSize = 0, elevationM = 50 } = {}): Sandbox {
  return new Sandbox({ start: createScooter(at, 0, elevationM), look: DEFAULT_LOOK, cashEur, trafficSize });
}

function play(game: Sandbox, world: World, seconds: number, input: Partial<SandboxInput> = {}, each: () => void = () => undefined): SandboxEvent[] {
  const events: SandboxEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    game.step(DT, { ...IDLE, ...input }, world);
    events.push(...game.drainEvents());
    each();
  }
  return events;
}

const types = (events: SandboxEvent[]): string[] => events.map(({ type }) => type);
let nextId = 70_000;
const newCar = (kind: VehicleId): Vehicle => ({ id: (nextId += 1), kind, paint: getVehicle(kind).paints[0]!, loaded: false, wear: 0 });

/** A wall along a line of latitude: nothing gets north of it. */
function wallNorthOf(lat: number): Obstacles {
  return (from, to) => {
    if (to[1] <= lat) return { at: to, kept: 1 };
    const share = from[1] >= lat ? 0 : (lat - from[1]) / (to[1] - from[1]);
    // Along the wall the rest of the way: that is what sliding is.
    return { at: [to[0], Math.min(from[1], lat) + (lat - Math.min(from[1], lat)) * 1], kept: Math.max(0, share), hit: { kind: 'wall', normal: [0, -1] } };
  };
}

// -- A3 --------------------------------------------------------------------------------------------------------------

describe('a frame of no length, or of far too much', () => {
  const ODD_FRAMES = [0, -0, -1, Number.NaN, Number.NEGATIVE_INFINITY, 1e-12, 1e-9, 1e-6, 1e-4, 0.5, 5, 1e6, Number.POSITIVE_INFINITY];

  it('leaves a vehicle exactly where it was when no time has passed', () => {
    const before: GeoScooterState = { ...createScooter(HOME, 37, 50), speedMs: 14, steer: 0.4, slipDeg: 9 };
    for (const dt of [0, -0, -1, Number.NaN, Number.NEGATIVE_INFINITY]) {
      expect(stepScooter(before, { ...COAST, throttle: 1, steer: 1 }, dt, FLAT)).toEqual({ ...before, impact: null });
      expect(stepOnFoot(before, { moveX: 1, moveY: 1, viewBearing: 0, sprint: true, jump: true, armed: false }, dt, FLAT)).toEqual(before);
    }
  });

  it('keeps every number of the pose finite for any frame length, any input and any vehicle', () => {
    const roll = dice(11);
    const kinds: VehicleId[] = ['scooter', 'taxi', 'supercar', 'superbike', 'armored', 'police'];
    for (let i = 0; i < 400; i += 1) {
      const { handling } = getVehicle(kinds[i % kinds.length]!);
      const dt = ODD_FRAMES[i % ODD_FRAMES.length]!;
      const start: GeoScooterState = { ...createScooter(HOME, roll() * 360, 50), speedMs: (roll() - 0.3) * 70, steer: roll() * 2 - 1, slipDeg: (roll() - 0.5) * 100, hopHeight: roll() > 0.7 ? roll() * 5 : 0 };
      const input: ScooterInput = { throttle: roll(), brake: roll() > 0.6 ? roll() : 0, steer: roll() * 2 - 1, boost: roll() > 0.5, hop: roll() > 0.8, handbrake: roll() > 0.6, grip: roll() > 0.5 ? COBBLE_GRIP : 1, power: roll() };
      // Ground that sometimes is not there at all, as at the edge of the loaded city.
      const ground = roll() > 0.8 ? () => null : (lng: number): number => 50 + Math.sin(lng * 9000) * 3;
      const next = stepScooter(start, input, dt, ground, null, handling);
      expect(isFinitePose(next), `dt ${String(dt)} case ${String(i)}`).toBe(true);
      // However long the frame claims to have been, nothing covers more ground than the longest frame allows.
      expect(metersBetween(positionOf(start), positionOf(next))).toBeLessThan((Math.abs(start.speedMs) + 30) * MAX_FRAME_S + 1);
      const walked = stepOnFoot(start, { moveX: roll() * 2 - 1, moveY: roll() * 2 - 1, viewBearing: roll() * 360, sprint: roll() > 0.5, jump: roll() > 0.5, armed: roll() > 0.5, aim: roll() > 0.5 }, dt, ground);
      expect(isFinitePose(walked), `on foot, dt ${String(dt)} case ${String(i)}`).toBe(true);
    }
  });

  it('carries the whole game through such frames unharmed', () => {
    const world = gridCity();
    const game = newGame({ trafficSize: 6 });
    play(game, world, 2, { throttle: 1 });
    game.wanted.raise(3, HOME);
    for (const dt of ODD_FRAMES) {
      const before = { ...game.pose };
      game.step(dt, { ...IDLE, throttle: 1, steer: 0.5, fire: true }, world);
      expect(isFinitePose(game.pose), `dt ${String(dt)}`).toBe(true);
      if (!(dt > 0)) expect(positionOf(game.pose)).toEqual(positionOf(before));
      for (const { pose } of [...game.traffic.vehicles, ...game.police.cruisers]) expect(isFinitePose(pose), `others, dt ${String(dt)}`).toBe(true);
      const hud = game.hud();
      for (const value of [hud.cashEur, hud.hotEur, hud.health, hud.stamina, hud.escape, hud.carHealth ?? 0]) expect(Number.isFinite(value)).toBe(true);
    }
  });
});

// -- A4 --------------------------------------------------------------------------------------------------------------

describe('police cruisers the player can see', () => {
  const quarry = (more: Partial<Quarry> = {}): Quarry => ({ pose: createScooter(HOME, 0, 50), topSpeedMs: 20, stars: 3, viewBearing: 0, onFoot: false, seen: true, lastSeen: HOME, ...more });
  const offAxis = (q: Quarry, at: LngLat): number => Math.abs(bearingDelta(q.viewBearing ?? 0, bearingBetween(positionOf(q.pose), at)));

  it('never appear, vanish or jump inside the view: they arrive from behind and drive every metre', () => {
    // Open ground: nothing hides anything, so the only place nobody is looking is behind the camera.
    const world = gridCity();
    const force = new PoliceForce(() => (nextId += 1));
    const q = quarry();
    const known = new Map<number, LngLat>();
    let arrivals = 0;
    for (let i = 0; i < 90 * 60; i += 1) {
      // The player looks slowly round, as players do.
      q.viewBearing = (i * DT * 14) % 360;
      const before = new Map(force.cruisers.map((c) => [c.car.id, positionOf(c.pose)] as const));
      force.step(DT, q, world);
      const now = new Set(force.cruisers.map((c) => c.car.id));
      for (const c of force.cruisers) {
        const at = positionOf(c.pose);
        const was = known.get(c.car.id);
        if (!was) {
          arrivals += 1;
          expect(metersBetween(positionOf(q.pose), at), 'arrived too close').toBeGreaterThan(34);
          expect(offAxis(q, at), 'arrived in view').toBeGreaterThan(66);
        } else {
          expect(metersBetween(was, at), 'jumped').toBeLessThan(1.6);
        }
        known.set(c.car.id, at);
      }
      for (const [id, at] of before) {
        if (now.has(id)) continue;
        // Whatever left the books left them where nobody was looking.
        expect(offAxis(q, at) > 66 || metersBetween(positionOf(q.pose), at) > 34, 'vanished in view').toBe(true);
        expect(offAxis(q, at), 'vanished in view').toBeGreaterThan(66);
      }
    }
    expect(arrivals).toBeGreaterThanOrEqual(3);
  });

  it('send nobody at all while every street around is in plain view', () => {
    const world = gridCity();
    const force = new PoliceForce(() => (nextId += 1));
    // A drone's eye: no direction is behind the camera.
    const everywhere = { ...world, sight: metersBetween };
    const q = quarry({ viewBearing: 0 });
    const original = PoliceForce.prototype as unknown as { inView: (...args: unknown[]) => boolean };
    const inView = original.inView;
    original.inView = () => true;
    try {
      for (let i = 0; i < 20 * 60; i += 1) force.step(DT, q, everywhere);
    } finally {
      original.inView = inView;
    }
    expect(force.cruisers).toHaveLength(0);
  });

  it('back out and turn when they are wedged against a wall, instead of being put somewhere else', () => {
    // A cruiser nose-on to a wall, with the player on the other side of it.
    const wallLat = offsetMeters(HOME, 0, 30)[1];
    const blocked = wallNorthOf(wallLat);
    const world = gridCity(HOME, { obstacles: blocked, roads: new RoadNetwork() });
    const force = new PoliceForce(() => (nextId += 1));
    const cruiser = force.recruit(newCar('police'), createScooter(offsetMeters(HOME, 0, 26), 0, 50));
    const q = quarry({ pose: createScooter(offsetMeters(HOME, 0, 90), 0, 50), stars: 1, viewBearing: 180 });
    let last = positionOf(cruiser.pose);
    let reversed = 0;
    let furthestBack = 0;
    for (let i = 0; i < 14 * 60; i += 1) {
      force.step(DT, q, world);
      if (!force.cruisers.includes(cruiser)) break;
      const at = positionOf(cruiser.pose);
      expect(metersBetween(last, at), 'relocated').toBeLessThan(1.2);
      last = at;
      if (cruiser.pose.speedMs < -0.5) reversed += 1;
      furthestBack = Math.max(furthestBack, metersBetween(at, offsetMeters(HOME, 0, 30)));
    }
    // It is in full view of the player the whole time, so it is still there, and it has really reversed.
    expect(force.cruisers).toContain(cruiser);
    expect(reversed).toBeGreaterThan(20);
    expect(furthestBack).toBeGreaterThan(5);
  });
});

// -- A9 --------------------------------------------------------------------------------------------------------------

describe('the rules of an arrest', () => {
  it('needs the cruiser on the same level as the player, not on the quay under the bridge', () => {
    // Two floors: a deck at 107 m for whoever is already up there, the quay at 50 m for everybody else.
    const twoFloors = gridCity(HOME, { ground: (_lng, _lat, near) => (near > 80 ? 107 : 50), roads: new RoadNetwork() });
    const game = newGame({ cashEur: 2000, elevationM: 107 });
    game.toggleVehicle(twoFloors);
    game.traffic.reset();
    game.wanted.raise(1, HOME);
    game.police.recruit(newCar('police'), createScooter(travel(HOME, 90, 5), 0, 50));
    let pinned = 0;
    const events = play(game, twoFloors, 8, {}, () => (pinned = Math.max(pinned, game.wanted.pinned)));
    expect(types(events)).not.toContain('busted');
    expect(pinned).toBe(0);
    expect(game.cashEur).toBe(2000);
  });

  it('is made on foot as well as at the wheel, and running is the only way out of it', () => {
    const world = gridCity(HOME, { roads: new RoadNetwork() });
    const standing = newGame({ cashEur: 2000 });
    standing.toggleVehicle(world);
    standing.traffic.reset();
    standing.wanted.raise(1, HOME);
    standing.police.recruit(newCar('police'), createScooter(travel(HOME, 90, 5), 0, 50));
    expect(play(standing, world, 6)).toContainEqual({ type: 'busted', fineEur: BUST_FINE_EUR, lostEur: 0, stars: 1 });

    const running = newGame({ cashEur: 2000 });
    running.toggleVehicle(world);
    running.traffic.reset();
    running.wanted.raise(1, HOME);
    const cruiser = running.police.recruit(newCar('police'), createScooter(travel(HOME, 90, 5), 0, 50));
    cruiser.stunS = 60;
    // A stalled cruiser arrests nobody, however close; and a sprint is too fast for handcuffs anyway.
    expect(types(play(running, world, 4, { throttle: 1, boost: true }))).not.toContain('busted');
  });

  it('never turns the cruiser the player has just climbed out of into the first one on their tail', () => {
    const world = gridCity();
    const game = newGame();
    game.toggleVehicle(world);
    game.traffic.reset();
    const stolen = newCar('police');
    game.traffic.merge(stolen, createScooter(travel(HOME, 90, getVehicle('police').halfWidthM + 1.5), 0, 50), world);
    game.traffic.vehicles[0]!.occupied = true;
    game.toggleVehicle(world);
    expect(game.car).toBe(stolen);
    expect(game.wanted.stars).toBeGreaterThan(0);
    play(game, world, 2, { throttle: 1 });
    game.toggleVehicle(world);
    expect(game.onFoot).toBe(true);
    let recruited = false;
    play(game, world, 6, {}, () => (recruited ||= game.police.cruisers.some(({ car }) => car === stolen)));
    expect(recruited).toBe(false);
    // It is still standing where it was left, for the player to take again.
    expect(game.traffic.vehicles.some(({ car }) => car === stolen)).toBe(true);
  });
});

// -- A10 -------------------------------------------------------------------------------------------------------------

describe('traffic', () => {
  it('points where it is going: no car slides sideways along its lane', () => {
    const world = gridCity();
    const game = newGame({ trafficSize: 14 });
    const last = new Map<number, LngLat>();
    let worst = 0;
    let measured = 0;
    play(game, world, 75, {}, () => {
      for (const { car, pose, lane } of game.traffic.vehicles) {
        const at = positionOf(pose);
        const was = last.get(car.id);
        last.set(car.id, at);
        if (!was || !lane || pose.speedMs < 2.5) continue;
        const moved = metersBetween(was, at);
        if (moved < 0.02 || moved > 2) continue;
        measured += 1;
        worst = Math.max(worst, Math.abs(bearingDelta(pose.bearingDeg + pose.slipDeg, bearingBetween(was, at))));
      }
    });
    expect(measured).toBeGreaterThan(5000);
    expect(worst).toBeLessThan(20);
  });
});

// -- A11 -------------------------------------------------------------------------------------------------------------

describe('momentum', () => {
  it('stays with a vehicle the rider lets go of, and with the rider', () => {
    const world = gridCity(HOME, { roads: new RoadNetwork() });
    const game = newGame();
    play(game, world, 6, { throttle: 1, boost: true });
    const speed = game.pose.speedMs;
    expect(speed).toBeGreaterThan(BAIL_MS + 6);
    const vespa = game.car!;
    const from = positionOf(game.pose);
    game.toggleVehicle(world);
    const events = game.drainEvents();
    expect(types(events)).toEqual(expect.arrayContaining(['exited', 'bailed']));
    const parked = game.traffic.vehicles.find(({ car }) => car === vespa)!;
    // Still doing what it was doing, on its side.
    expect(parked.pose.speedMs).toBeCloseTo(speed, 5);
    expect(parked.dropped).not.toBe(0);
    expect(game.tumbleS).toBeGreaterThan(0);
    play(game, world, 0.6);
    expect(metersBetween(from, positionOf(parked.pose))).toBeGreaterThan(speed * 0.3);
    expect(metersBetween(from, positionOf(game.pose))).toBeGreaterThan(2);
    // The player went the way they were going, not sideways or back.
    expect(Math.abs(bearingDelta(0, bearingBetween(from, positionOf(game.pose))))).toBeLessThan(35);
    expect(parked.pose.speedMs).toBeLessThan(speed);
    expect(parked.pose.speedMs).toBeGreaterThan(0);
    play(game, world, 12);
    expect(parked.pose.speedMs).toBe(0);
    expect(game.tumbleS).toBe(0);
    // Stepping off a standing scooter is none of that.
    game.summon('scooter');
    play(game, world, 0.5);
    game.drainEvents();
    game.toggleVehicle(world);
    expect(types(game.drainEvents())).toEqual(['exited']);
    expect(game.tumbleS).toBe(0);
  });

  it('is not turned along a wall the scooter hits nose-first', () => {
    const wall = wallNorthOf(offsetMeters(HOME, 0, 8)[1]);
    for (const heading of [0, 12, -25, 40]) {
      let pose: GeoScooterState = { ...createScooter(HOME, heading, 50), speedMs: 11 };
      let hit = false;
      for (let i = 0; i < 90 && !hit; i += 1) {
        pose = stepScooter(pose, { ...COAST, throttle: 1 }, DT, FLAT, wall);
        hit = pose.impact !== null;
      }
      expect(hit, `heading ${String(heading)}`).toBe(true);
      // It stopped against the wall, facing the way it came: nothing spun it parallel.
      expect(Math.abs(bearingDelta(heading, pose.bearingDeg)), `heading ${String(heading)}`).toBeLessThan(4);
    }
  });

  it('makes a ram cost by the weight behind it, and nothing at all when the player is the one who got hit', () => {
    const heatOf = (kind: VehicleId): number => {
      const world = gridCity(HOME, { roads: new RoadNetwork() });
      const game = newGame();
      game.summon(kind);
      game.traffic.reset();
      const taxi = newCar('taxi');
      game.traffic.merge(taxi, createScooter(travel(HOME, 0, 16), 0, 50), world);
      game.traffic.vehicles[0]!.occupied = true;
      // The same speed for all three: what differs is what is behind it.
      game.nudgeTo({ ...game.pose, speedMs: 12 });
      play(game, world, 2.5, { throttle: 0.4 });
      return game.wanted.trouble;
    };
    const scooter = heatOf('scooter');
    const supercar = heatOf('supercar');
    const armored = heatOf('armored');
    expect(scooter).toBeGreaterThan(0);
    expect(supercar).toBeGreaterThan(scooter);
    expect(armored).toBeGreaterThanOrEqual(supercar);

    // Standing still and run into from behind: not the player's doing.
    const world = gridCity(HOME, { roads: new RoadNetwork() });
    const game = newGame();
    game.summon('taxi');
    game.traffic.reset();
    game.traffic.merge(newCar('taxi'), { ...createScooter(travel(HOME, 180, 14), 0, 50), speedMs: 12 }, world);
    const striker = game.traffic.vehicles[0]!;
    striker.occupied = true;
    striker.lane = null;
    const events = play(game, world, 2.5);
    expect(types(events)).toContain('impact');
    expect(game.wanted.trouble).toBe(0);
  });
});

// -- driving ---------------------------------------------------------------------------------------------------------

describe('a rear-wheel slide', () => {
  const { handling } = getVehicle('supercar');
  const drive = (pose: GeoScooterState, input: Partial<ScooterInput>, seconds: number, each: (pose: GeoScooterState) => void = () => undefined): GeoScooterState => {
    let next = pose;
    for (let i = 0; i < Math.round(seconds / DT); i += 1) {
      next = stepScooter(next, { ...COAST, ...input }, DT, FLAT, null, handling);
      each(next);
    }
    return next;
  };
  const atSpeed = (): GeoScooterState => ({ ...createScooter(HOME, 0, 50), speedMs: 27 });

  it('steps the tail out under the handbrake, and never further than a car can hang', () => {
    let widest = 0;
    const sliding = drive(atSpeed(), { steer: 1, handbrake: true }, 1.2, (pose) => (widest = Math.max(widest, Math.abs(pose.slipDeg))));
    expect(widest).toBeGreaterThan(14);
    expect(widest).toBeLessThanOrEqual(MAX_SLIP_DEG + 1e-6);
    // The nose points into the corner while the car still travels wide of it.
    expect(Math.sign(sliding.slipDeg)).toBe(1);
    // Without the handbrake the same corner is taken on rails, near enough.
    let gripped = 0;
    drive(atSpeed(), { steer: 1 }, 1.2, (pose) => (gripped = Math.max(gripped, Math.abs(pose.slipDeg))));
    expect(gripped).toBeLessThan(widest * 0.6);
  });

  it('is caught sooner with opposite lock than by waiting', () => {
    const sliding = drive(atSpeed(), { steer: 1, handbrake: true }, 0.9);
    const settle = (steer: number): number => {
      let frames = 0;
      let pose = sliding;
      while (Math.abs(pose.slipDeg) > 3 && frames < 600) {
        pose = stepScooter(pose, { ...COAST, steer: Math.abs(pose.slipDeg) > 3 ? steer : 0 }, DT, FLAT, null, handling);
        frames += 1;
      }
      return frames;
    };
    const countered = settle(-1);
    const waited = settle(0);
    const stillTurningIn = settle(1);
    expect(countered).toBeLessThan(waited);
    expect(waited).toBeLessThanOrEqual(stillTurningIn);
  });

  it('comes easier on wet cobbles, where the brakes do less as well', () => {
    const stop = (grip: number): number => {
      let pose = atSpeed();
      for (let i = 0; i < 1200 && pose.speedMs > 0.1; i += 1) pose = stepScooter(pose, { ...COAST, brake: 1, grip }, DT, FLAT, null, handling);
      return metersBetween(HOME, positionOf(pose));
    };
    expect(stop(COBBLE_GRIP)).toBeGreaterThan(stop(1) * 1.15);
    const slipOn = (grip: number): number => {
      let widest = 0;
      drive(atSpeed(), { steer: 1, handbrake: true, grip }, 0.8, (pose) => (widest = Math.max(widest, Math.abs(pose.slipDeg))));
      return widest;
    };
    expect(slipOn(COBBLE_GRIP)).toBeGreaterThanOrEqual(slipOn(1));
  });

  it('asks the world what the street is paved with', () => {
    const run = (cobbled: boolean): number => {
      const world = gridCity(HOME, { cobbled: () => cobbled, roads: new RoadNetwork() });
      const game = newGame();
      game.summon('supercar');
      game.nudgeTo({ ...game.pose, speedMs: 27 });
      play(game, world, 6, { brake: 1 });
      return metersBetween(HOME, positionOf(game.pose));
    };
    expect(run(true)).toBeGreaterThan(run(false) * 1.1);
  });

  it('loses power with a battered engine, down to a limp', () => {
    const car = newCar('supercar');
    expect(powerOf(car)).toBe(1);
    batter(car, SMOKING_WEAR + 0.1);
    expect(car.wear).toBeGreaterThan(SMOKING_WEAR);
    expect(powerOf(car)).toBeLessThan(1);
    batter(car, 5);
    expect(car.wear).toBe(1);
    expect(powerOf(car)).toBeGreaterThan(0.2);
    const fresh = drive(createScooter(HOME, 0, 50), { throttle: 1, power: 1 }, 5).speedMs;
    const limping = drive(createScooter(HOME, 0, 50), { throttle: 1, power: powerOf(car) }, 5).speedMs;
    expect(limping).toBeLessThan(fresh * 0.8);
  });
});

// -- on foot ---------------------------------------------------------------------------------------------------------

describe('on foot', () => {
  it('runs out of breath, and has to get some back before sprinting again', () => {
    expect(nextStamina(1, true, SPRINT_SECONDS)).toBe(0);
    expect(nextStamina(0, false, SPRINT_RECOVERY_S)).toBe(1);
    expect(nextStamina(0.5, true, 0)).toBe(0.5);
    const world = gridCity(HOME, { roads: new RoadNetwork() });
    const game = newGame();
    game.toggleVehicle(world);
    game.traffic.reset();
    play(game, world, 2, { throttle: 1, boost: true });
    expect(game.pose.speedMs).toBeGreaterThan(SPRINT_SPEED_MS * 0.9);
    expect(game.hud().stamina).toBeLessThan(0.9);
    play(game, world, SPRINT_SECONDS - 1, { throttle: 1, boost: true });
    // Spent: the same keys now only walk.
    expect(game.hud().stamina).toBeLessThan(SECOND_WIND);
    expect(game.pose.speedMs).toBeLessThan(WALK_SPEED_MS + 0.4);
    play(game, world, SPRINT_RECOVERY_S, {});
    expect(game.hud().stamina).toBeGreaterThan(0.9);
    play(game, world, 1.5, { throttle: 1, boost: true });
    expect(game.pose.speedMs).toBeGreaterThan(SPRINT_SPEED_MS * 0.9);
  });

  /** A terrace this high north of HOME, and the street 50 m up south of it. */
  const terrace = (heightM: number): World =>
    gridCity(HOME, { ground: (_lng, lat, near) => (lat > HOME[1] && near > 50 + heightM - 1.5 ? 50 + heightM : 50), roads: new RoadNetwork() });
  const walkOff = (heightM: number): { events: SandboxEvent[]; game: Sandbox } => {
    const world = terrace(heightM);
    const game = new Sandbox({ start: createScooter(offsetMeters(HOME, 0, 6), 180, 50 + heightM), look: DEFAULT_LOOK, cashEur: 1000, trafficSize: 0 });
    game.toggleVehicle(world);
    game.traffic.reset();
    return { events: play(game, world, 9, { throttle: 1, viewBearing: 180 }), game };
  };

  it('steps off a low wall for nothing and pays for a real drop', () => {
    const low = walkOff(FALL_SAFE_M - 1.2);
    expect(low.game.pose.elevationM).toBeCloseTo(50, 1);
    expect(types(low.events)).not.toContain('hurt');
    expect(low.game.health).toBe(MAX_HEALTH);

    const high = walkOff(FALL_SAFE_M + 4);
    const landed = high.events.find((event): event is Extract<SandboxEvent, { type: 'landed' }> => event.type === 'landed');
    expect(landed?.dropM).toBeGreaterThan(FALL_SAFE_M + 3);
    expect(high.events).toContainEqual(expect.objectContaining({ type: 'hurt', cause: 'fall' }));
    expect(high.game.health).toBeLessThan(MAX_HEALTH - 20);
    expect(high.game.health).toBeGreaterThan(0);
  });

  it('does not walk away from the upper deck', () => {
    const { events, game } = walkOff(45);
    expect(types(events)).toContain('wasted');
    // Patched up and put back on the street, lighter by the hospital bill.
    expect(game.cashEur).toBeLessThan(1000);
  });

  it('aims over the shoulder: slower on the feet, tighter in the hand', () => {
    const world = gridCity(HOME, { roads: new RoadNetwork() });
    const game = newGame();
    game.toggleVehicle(world);
    game.traffic.reset();
    play(game, world, 0.3, { aim: true });
    // Nothing to aim.
    expect(game.hud().aiming).toBe(false);
    game.selectGear('smg');
    play(game, world, 1.5, { aim: true, throttle: 1, boost: true, viewBearing: 90 });
    expect(game.hud().aiming).toBe(true);
    expect(game.pose.speedMs).toBeLessThan(WALK_SPEED_MS);
    // Squared up to where the camera looks, whichever way the feet go.
    expect(Math.abs(bearingDelta(90, game.pose.bearingDeg))).toBeLessThan(8);
    expect(getGear('smg').magazine).toBe(30);
    play(game, world, 0.3);
    expect(game.hud().aiming).toBe(false);
  });
});
