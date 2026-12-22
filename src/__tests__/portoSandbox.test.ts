import { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { droneMoved } from '../games/porto/cameraRig';
import { CharacterMesh } from '../games/porto/characterMesh';
import { GEAR, fireShot, getGear, nextGear } from '../games/porto/combat';
import { createScooter, metersBetween, offsetMeters, travel } from '../games/porto/geoPhysics';
import { HEISTS, HEIST_COOLDOWN_S, HEIST_SECONDS, HeistDesk, VAN_PAYOUT_EUR, VAN_STARS, getHeist } from '../games/porto/heists';
import { BUST_FINE_EUR, BUST_SECONDS, ESCAPE_SECONDS, MAX_STARS, PoliceForce, Wanted, cruisersFor, hitCruiser } from '../games/porto/police';
import { Pedestrians } from '../games/porto/pedestrians';
import { RoadNetwork } from '../games/porto/roads';
import { Sandbox, type SandboxEvent, type SandboxInput } from '../games/porto/sandbox';
import { aspectFor, type SignalJunction } from '../games/porto/signals';
import type { LngLat, VehicleId } from '../games/porto/types';
import { clearOfVehicle, findContact, getVehicle, reachableVehicle, stepOut, type Vehicle } from '../games/porto/vehicles';
import { DEFAULT_LOOK, OUTFITS, disguiseRelief, wearOutfit } from '../games/porto/wardrobe';
import { positionOf, type World } from '../games/porto/world';

const HOME: LngLat = [-8.62, 41.15];
const DT = 1 / 60;
const IDLE: SandboxInput = { throttle: 0, brake: 0, steer: 0, boost: false, jump: false, handbrake: false, fire: false, aimBearing: null, viewBearing: 0 };

/** The same dice on every run. */
function dice(seed = 7): () => number {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

/** Flat ground, no houses, and a street every 60 m. */
function gridCity(centre: LngLat = HOME): World {
  const roads = new RoadNetwork();
  const lines = Array.from({ length: 21 }, (_, i) => (i - 10) * 60);
  const street = (path: LngLat[]) => ({ path, kind: 'minor' as const, oneway: false, bridge: false, widthM: 8, speedMs: 9 });
  roads.add(lines.map((n) => street(lines.map((e) => offsetMeters(centre, e, n)))));
  roads.add(lines.map((e) => street(lines.map((n) => offsetMeters(centre, e, n)))));
  return { ground: () => 50, obstacles: (_from, to) => ({ at: to, kept: 1 }), sight: metersBetween, roads, random: dice() };
}

function newGame({ at = HOME, cashEur = 0, trafficSize = 0 } = {}): Sandbox {
  return new Sandbox({ start: createScooter(at, 0, 50), look: DEFAULT_LOOK, cashEur, trafficSize });
}

function play(game: Sandbox, world: World, seconds: number, input: Partial<SandboxInput> = {}): SandboxEvent[] {
  const events: SandboxEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    game.step(DT, { ...IDLE, ...input }, world);
    events.push(...game.drainEvents());
  }
  return events;
}

const types = (events: SandboxEvent[]): string[] => events.map(({ type }) => type);
let nextId = 9000;
const newCar = (kind: VehicleId): Vehicle => ({ id: (nextId += 1), kind, paint: getVehicle(kind).paints[0]!, loaded: kind === 'armored' });

/** A vehicle with a driver, 2 m to the player's right. */
function carBeside(game: Sandbox, world: World, kind: VehicleId): Vehicle {
  const car = newCar(kind);
  game.traffic.merge(car, createScooter(travel(positionOf(game.pose), 90, getVehicle(kind).halfWidthM + 1.5), 0, 50), world);
  const vehicle = game.traffic.vehicles.find((v) => v.car === car)!;
  vehicle.occupied = true;
  return car;
}

describe('getting in and out', () => {
  it('leaves the scooter standing and gets back on without breaking the law', () => {
    const world = gridCity();
    const game = newGame();
    const vespa = game.car;
    game.toggleVehicle(world);
    expect(game.onFoot).toBe(true);
    expect(game.hud()).toMatchObject({ mode: 'foot', vehicle: null, enter: { vehicle: 'scooter', steal: false } });
    game.toggleVehicle(world);
    expect(game.car).toBe(vespa);
    expect(game.wanted.stars).toBe(0);
    expect(types(game.drainEvents())).toEqual(['exited', 'entered']);
  });

  it('does nothing when no vehicle is within reach', () => {
    const world = gridCity();
    const game = newGame();
    game.toggleVehicle(world);
    game.traffic.reset();
    game.toggleVehicle(world);
    expect(game.onFoot).toBe(true);
    expect(game.hud().enter).toBeNull();
  });

  it.each([
    ['taxi', 1],
    ['supercar', 1],
    ['superbike', 1],
    ['armored', 2],
    ['police', 2],
  ] as const)('stealing a %s with its driver inside costs %i star(s)', (kind, stars) => {
    const world = gridCity();
    const game = newGame();
    game.toggleVehicle(world);
    game.traffic.reset();
    const car = carBeside(game, world, kind);
    expect(game.hud().enter).toEqual({ vehicle: kind, steal: true });
    game.toggleVehicle(world);
    expect(game.car).toBe(car);
    expect(game.wanted.stars).toBe(stars);
    expect(game.traffic.fleers).toHaveLength(1);
    expect(game.traffic.vehicles).toHaveLength(0);
  });

  it('keeps the odometer running through every change of vehicle', () => {
    const world = gridCity();
    const game = newGame();
    play(game, world, 3, { throttle: 1 });
    const ridden = game.pose.distanceM;
    expect(ridden).toBeGreaterThan(10);
    game.toggleVehicle(world);
    expect(game.pose.distanceM).toBe(ridden);
    game.toggleVehicle(world);
    expect(game.pose.distanceM).toBe(ridden);
    game.summon('supercar');
    expect(game.pose.distanceM).toBe(ridden);
    expect(game.car?.kind).toBe('supercar');
  });

  it('steps out on the side that is not walled in', () => {
    const pose = createScooter(HOME, 0, 50);
    const wallOnTheLeft: World['obstacles'] = (from, to) => (to[0] < from[0] ? { at: from, kept: 0 } : { at: to, kept: 1 });
    expect(stepOut('taxi', pose, wallOnTheLeft).lng).toBeGreaterThan(HOME[0]);
  });

  it('ignores a vehicle on the bridge overhead', () => {
    const above = { car: newCar('taxi'), pose: createScooter(HOME, 0, 60) };
    expect(reachableVehicle(HOME, 50, [above])).toBeNull();
    expect(reachableVehicle(HOME, 60, [above])).toBe(above);
  });
});

describe('traffic', () => {
  it('fills the streets with a full, mixed fleet that keeps moving', () => {
    const world = gridCity();
    const game = newGame({ trafficSize: 14 });
    play(game, world, 8);
    const { vehicles } = game.traffic;
    expect(vehicles.length).toBeGreaterThanOrEqual(12);
    expect(new Set(vehicles.map(({ car }) => car.kind)).size).toBe(6);
    expect(vehicles.filter(({ pose }) => pose.speedMs > 1).length).toBeGreaterThan(5);
    for (const { pose, occupied, car } of vehicles) {
      const nearest = world.roads.nearest(positionOf(pose), 30);
      expect(nearest).not.toBeNull();
      if (occupied) expect(nearest!.distanceM, car.kind).toBeLessThan(6);
    }
  });

  it('stops behind a player who blocks the lane', () => {
    const world = gridCity();
    const game = newGame();
    const taxi = newCar('taxi');
    game.traffic.merge(taxi, createScooter(travel(HOME, 180, 40), 0, 50), world);
    const v = game.traffic.vehicles[0]!;
    // Stand in the right-hand lane, where the taxi drives.
    game.pose = createScooter(travel(HOME, 90, 2), 0, 50);
    play(game, world, 8);
    expect(v.pose.speedMs).toBeLessThan(1);
    expect(findContact('scooter', game.pose, 'taxi', v.pose)).toBeNull();
  });

  it('shoves cars out of the way, and the heavier vehicle wins', () => {
    const push = (kind: VehicleId): number => {
      const world = gridCity();
      const game = newGame();
      game.summon(kind);
      const parked = game.traffic.park(newCar('taxi'), createScooter(travel(HOME, 0, 12), 90, 50));
      const from = positionOf(parked.pose);
      const events = play(game, world, 3, { throttle: 1 });
      expect(types(events)).toContain('impact');
      return metersBetween(from, positionOf(parked.pose));
    };
    expect(push('armored')).toBeGreaterThan(push('scooter') * 2);
  });
});

describe('wardrobe', () => {
  it('sheds two stars far from the police, one just out of sight, none in front of them', () => {
    const heist = wearOutfit('heist');
    expect(disguiseRelief(DEFAULT_LOOK, heist, 4, Infinity)).toBe(2);
    expect(disguiseRelief(DEFAULT_LOOK, heist, 4, 100)).toBe(1);
    expect(disguiseRelief(DEFAULT_LOOK, heist, 4, 60)).toBe(0);
    expect(disguiseRelief(DEFAULT_LOOK, heist, 1, Infinity)).toBe(1);
    expect(disguiseRelief(DEFAULT_LOOK, { ...DEFAULT_LOOK, topColor: '#1b1f2a' }, 4, Infinity)).toBe(0);
  });

  it('cannot be used to click every star away', () => {
    const game = newGame();
    game.wanted.raise(5);
    for (const { id } of OUTFITS) game.wear(wearOutfit(id));
    expect(game.wanted.stars).toBe(3);
    expect(game.drainEvents()).toEqual([{ type: 'disguised', stars: 2 }]);
    // A new crime makes the new clothes known too.
    game.wanted.raise(1);
    game.wear(DEFAULT_LOOK);
    expect(game.wanted.stars).toBe(2);
  });
});

describe('heists', () => {
  const bank = getHeist('banco-aliados');

  it('offers a target only from inside its ring', () => {
    const desk = new HeistDesk();
    expect(desk.offerAt(travel(bank.at, 90, 12), null)).toMatchObject({ amountEur: 15_000, stars: 3 });
    expect(desk.offerAt(travel(bank.at, 90, 25), null)).toBeNull();
    expect(HEISTS.map(({ payoutEur }) => payoutEur)).toEqual([15_000, 8_500, 12_000, 6_500, 10_000]);
  });

  it('pays out, raises the alarm and cools down', () => {
    const world = gridCity(bank.at);
    const game = newGame({ at: bank.at, cashEur: 100 });
    expect(game.hud().rob).toEqual({ name: bank.name, amountEur: 15_000, progress: 0 });
    game.rob();
    play(game, world, HEIST_SECONDS / 2);
    expect(game.hud().rob?.progress).toBeCloseTo(0.5, 1);
    expect(game.cashEur).toBe(100);
    const events = play(game, world, HEIST_SECONDS / 2 + 0.1);
    expect(events).toContainEqual({ type: 'robbed', amountEur: 15_000 });
    expect(events).toContainEqual({ type: 'cash', totalEur: 15_100 });
    expect(game.wanted.stars).toBe(3);
    expect(game.hud().rob).toBeNull();
    expect(game.heists.isReady('banco-aliados')).toBe(false);
    game.heists.step(HEIST_COOLDOWN_S, null);
    expect(game.heists.isReady('banco-aliados')).toBe(true);
  });

  it('is called off by leaving the ring', () => {
    const world = gridCity(bank.at);
    const game = newGame({ at: bank.at });
    game.rob();
    play(game, world, 1);
    game.nudgeTo(createScooter(travel(bank.at, 0, 60), 0, 50));
    play(game, world, 3);
    expect(game.cashEur).toBe(0);
    expect(game.wanted.stars).toBe(0);
    expect(game.heists.active).toBeNull();
  });

  it('robs an armored van once, wherever it is', () => {
    const world = gridCity();
    const game = newGame();
    const van = carBeside(game, world, 'armored');
    expect(game.hud().rob).toMatchObject({ amountEur: VAN_PAYOUT_EUR });
    game.rob();
    play(game, world, HEIST_SECONDS + 0.1);
    expect(game.cashEur).toBe(VAN_PAYOUT_EUR);
    expect(game.wanted.stars).toBe(VAN_STARS);
    expect(van.loaded).toBe(false);
    expect(game.hud().rob).toBeNull();
  });
});

describe('combat', () => {
  const open = (to: LngLat): number => metersBetween(HOME, to);
  const target = (bearing: number, metres: number, police = false) => ({ id: bearing + metres, at: travel(HOME, bearing, metres), radiusM: 1.4, police });
  const NO_ASSIST = { policeDeg: 0, othersDeg: 0 };

  it('cycles through four slots', () => {
    expect(GEAR.map(({ id }) => id)).toEqual(['unarmed', 'pistol', 'smg', 'emp']);
    expect(GEAR.map(({ id }) => nextGear(id))).toEqual(['pistol', 'smg', 'emp', 'unarmed']);
  });

  it('hits the first thing in line, and nothing behind a wall', () => {
    const near = target(0, 30);
    const far = target(0, 50);
    expect(fireShot(getGear('emp'), HOME, 0, [far, near], NO_ASSIST, open, () => 0.5).hit).toEqual({ vehicle: near.id });
    const shot = fireShot(getGear('emp'), HOME, 0, [near], NO_ASSIST, () => 20, () => 0.5);
    expect(shot.hit).toBe('wall');
    expect(shot.distanceM).toBe(20);
  });

  it('bends aim towards the police before anyone else', () => {
    const cruiser = target(15, 60, true);
    const shot = fireShot(getGear('pistol'), HOME, 0, [target(3, 30), cruiser], { policeDeg: 20, othersDeg: 10 }, open, () => 0.5);
    expect(shot.hit).toEqual({ vehicle: cruiser.id });
  });

  it('brings a star with the first shot and more with a long burst', () => {
    const world = gridCity();
    const game = newGame();
    play(game, world, 1, { fire: true });
    expect(game.wanted.stars).toBe(0);
    play(game, world, 0.5);
    game.selectGear('smg');
    const first = play(game, world, DT, { fire: true });
    expect(types(first)).toEqual(['shot']);
    expect(game.wanted.stars).toBe(1);
    play(game, world, 1, { fire: true });
    expect(game.wanted.stars).toBeGreaterThan(1);
  });

  it('stuns a cruiser for six seconds with the EMP, and stalls one with enough bullets', () => {
    const shot = { stunS: 0, damage: 0, slowS: 0 };
    expect(hitCruiser(shot, 0, getGear('emp').stunS)).toBe(true);
    expect(shot.stunS).toBe(6);
    const riddled = { stunS: 0, damage: 0, slowS: 0 };
    expect([1, 2, 3, 4].map(() => hitCruiser(riddled, 1, 0))).toEqual([false, false, false, true]);
    expect(riddled.stunS).toBeGreaterThan(0);
  });
});

describe('police', () => {
  it('sends one to four cruisers', () => {
    expect([0, 1, 2, 3, 4, 5].map(cruisersFor)).toEqual([0, 1, 2, 3, 4, 4]);
  });

  it('adds up small offences and never passes five stars', () => {
    const wanted = new Wanted();
    wanted.addHeat(0.5);
    expect(wanted.stars).toBe(0);
    wanted.addHeat(0.5);
    expect(wanted.stars).toBe(1);
    wanted.raise(9);
    expect(wanted.stars).toBe(MAX_STARS);
  });

  it('gives up after ten seconds beyond 200 m, and starts over when one gets closer', () => {
    const wanted = new Wanted();
    wanted.raise(3);
    expect(wanted.step(ESCAPE_SECONDS - 1, 250, 250, 20)).toBeNull();
    expect(wanted.escape).toBeCloseTo(0.9);
    wanted.step(0.1, 150, 150, 20);
    expect(wanted.escape).toBe(0);
    expect(wanted.step(ESCAPE_SECONDS, 201, 201, 20)).toBe('escaped');
    expect(wanted.stars).toBe(0);
  });

  it('needs a slow player and a working cruiser close by to make an arrest', () => {
    const pinnedFor = (activeM: number, speedMs: number): string | null => {
      const wanted = new Wanted();
      wanted.raise(1);
      return wanted.step(BUST_SECONDS, 5, activeM, speedMs);
    };
    expect(pinnedFor(5, 0)).toBe('busted');
    expect(pinnedFor(5, 5)).toBeNull();
    expect(pinnedFor(12, 0)).toBeNull();
    // The one next to the player is stunned.
    expect(pinnedFor(Infinity, 0)).toBeNull();
  });

  it('hunts the player down along the streets', () => {
    const world = gridCity();
    const force = new PoliceForce(() => (nextId += 1));
    const quarry = { pose: createScooter(HOME, 0, 50), topSpeedMs: 20, stars: 2, viewBearing: 0 };
    let closest = Infinity;
    for (let i = 0; i < 40 * 60; i += 1) {
      force.step(DT, quarry, world);
      closest = Math.min(closest, force.nearest(HOME).activeM);
    }
    expect(force.cruisers).toHaveLength(2);
    expect(closest).toBeLessThan(8);
    for (const { pose } of force.cruisers) expect(Number.isFinite(pose.lng + pose.lat + pose.speedMs)).toBe(true);
  });

  it('leaves a stunned cruiser standing', () => {
    const world = gridCity();
    const force = new PoliceForce(() => (nextId += 1));
    force.recruit(newCar('police'), createScooter(travel(HOME, 0, 60), 180, 50));
    const cruiser = force.cruisers[0]!;
    const quarry = { pose: createScooter(HOME, 0, 50), topSpeedMs: 20, stars: 1, viewBearing: 0 };
    hitCruiser(cruiser, 0, 6);
    for (let i = 0; i < 5 * 60; i += 1) force.step(DT, quarry, world);
    expect(metersBetween(HOME, positionOf(cruiser.pose))).toBeCloseTo(60, 0);
    expect(force.nearest(HOME)).toMatchObject({ activeM: Infinity });
    for (let i = 0; i < 5 * 60; i += 1) force.step(DT, quarry, world);
    expect(metersBetween(HOME, positionOf(cruiser.pose))).toBeLessThan(40);
  });

  it('fines, clears the stars and lets the player go nearby on a scooter', () => {
    const world = gridCity();
    const game = newGame({ cashEur: 2000 });
    game.summon('supercar');
    game.wanted.raise(2);
    const events = play(game, world, 60);
    expect(events).toContainEqual({ type: 'busted', fineEur: BUST_FINE_EUR });
    expect(game.cashEur).toBe(2000 - BUST_FINE_EUR);
    expect(game.wanted.stars).toBe(0);
    expect(game.police.cruisers).toHaveLength(0);
    expect(game.car?.kind).toBe('scooter');
    const moved = metersBetween(HOME, positionOf(game.pose));
    expect(moved).toBeGreaterThan(40);
    expect(moved).toBeLessThan(135);
  });

  it('never fines a player into debt', () => {
    const world = gridCity();
    const game = newGame({ cashEur: 120 });
    game.wanted.raise(1);
    expect(play(game, world, 60)).toContainEqual({ type: 'busted', fineEur: 120 });
    expect(game.cashEur).toBe(0);
  });

  it('can be outrun', () => {
    const world = gridCity();
    const game = newGame();
    game.summon('supercar');
    game.wanted.raise(1);
    expect(types(play(game, world, 60, { throttle: 1, boost: true }))).toContain('escaped');
  });
});

describe('character', () => {
  // The kit's stripes are painted on a canvas, which only browsers have.
  const drawable = OUTFITS.filter(({ id }) => id !== 'porto-kit');

  it('takes the old outfit off before putting the next one on', () => {
    const countMeshes = (character: CharacterMesh): number => {
      let meshes = 0;
      character.group.traverse((node) => (meshes += node instanceof Mesh ? 1 : 0));
      return meshes;
    };
    const model = new CharacterMesh(DEFAULT_LOOK);
    for (const { id } of [...drawable, ...drawable]) {
      model.wear(wearOutfit(id));
      expect(countMeshes(model), id).toBe(countMeshes(new CharacterMesh(wearOutfit(id))));
    }
  });
});

describe('fitting room', () => {
  it('sees a van that stands between the camera and the player', () => {
    const van = createScooter(travel(HOME, 0, 5), 90, 50);
    expect(clearOfVehicle(HOME, travel(HOME, 0, 9), 'armored', van)).toBeLessThan(4);
    expect(clearOfVehicle(HOME, travel(HOME, 180, 9), 'armored', van)).toBeCloseTo(9, 3);
  });
});

describe('the drone', () => {
  it('counts as looking around until it has moved 25 m', () => {
    expect(droneMoved(HOME, HOME)).toBe(false);
    expect(droneMoved(HOME, travel(HOME, 40, 24))).toBe(false);
    expect(droneMoved(HOME, travel(HOME, 40, 26))).toBe(true);
    expect(droneMoved(null, HOME)).toBe(true);
  });

  it('leaves the police, the traffic and the heists as they were when it comes back to the same spot', () => {
    const world = gridCity();
    const game = newGame({ trafficSize: 6 });
    play(game, world, 6, { throttle: 0.5 });
    game.wanted.raise(3);
    play(game, world, 3, { throttle: 0.4 });
    const before = {
      stars: game.wanted.stars,
      cash: game.cashEur,
      player: positionOf(game.pose),
      cruisers: [...game.police.cruisers],
      cars: game.traffic.vehicles.map(({ car }) => car.id),
      ready: HEISTS.map(({ id }) => game.heists.isReady(id)),
      gear: game.gear,
    };
    expect(before.cruisers.length).toBeGreaterThan(0);
    // Up for two seconds and straight back down: the city lives on, nobody is reset.
    for (let i = 0; i < 2 / DT; i += 1) game.stepAmbient(DT, world);
    expect(positionOf(game.pose)).toEqual(before.player);
    expect(droneMoved(before.player, positionOf(game.pose))).toBe(false);
    expect(game.wanted.stars).toBe(before.stars);
    expect(game.cashEur).toBe(before.cash);
    expect(game.gear).toBe(before.gear);
    expect(game.police.cruisers).toEqual(expect.arrayContaining(before.cruisers));
    expect(game.traffic.vehicles.map(({ car }) => car.id)).toEqual(expect.arrayContaining(before.cars));
    expect(HEISTS.map(({ id }) => game.heists.isReady(id))).toEqual(before.ready);
  });
});

describe('traffic lights', () => {
  const junction: SignalJunction = { at: HOME, axisDeg: 20, seed: 0.3 };

  it('never give both streets the way, and every street gets its turn', () => {
    const seen = new Set<string>();
    for (let t = 0; t < 80; t += 0.25) {
      const main = aspectFor(junction, 20, t);
      const cross = aspectFor(junction, 110, t);
      expect(main === 'red' || cross === 'red').toBe(true);
      expect(aspectFor(junction, 200, t)).toBe(main);
      seen.add(`${main}/${cross}`);
    }
    expect([...seen].sort()).toEqual(['amber/red', 'green/red', 'red/amber', 'red/green', 'red/red']);
  });

  it('hold drivers who have reached the line', () => {
    const world: World = { ...gridCity(), redLight: () => 1 };
    const game = newGame({ at: offsetMeters(HOME, 25, 25), trafficSize: 6 });
    play(game, world, 12);
    const speeds = game.traffic.vehicles.filter(({ occupied }) => occupied).map(({ pose }) => Math.abs(pose.speedMs));
    expect(speeds.length).toBeGreaterThan(0);
    expect(Math.max(...speeds)).toBeLessThan(1.5);
  });
});

describe('people on the pavements', () => {
  const crowdAround = (seconds: number) => {
    const world = gridCity();
    const crowd = new Pedestrians(20);
    const focus = createScooter(HOME, 0, 50);
    const step = (n: number): void => {
      for (let i = 0; i < n / DT; i += 1) crowd.step(DT, { world, focus, driving: true, viewBearing: 0 });
    };
    step(seconds);
    return { crowd, world, step };
  };

  it('fill the streets and keep to the pavement', () => {
    const { crowd, world } = crowdAround(12);
    expect(crowd.walkers).toHaveLength(20);
    const onRoad = crowd.walkers.filter(({ at }) => world.roads.nearest(at, 20)!.distanceM < 3.6);
    // Someone is always crossing at a corner.
    expect(onRoad.length).toBeLessThan(5);
  });

  it('run from gunfire and calm down again', () => {
    const { crowd, step } = crowdAround(4);
    const away = (): number => crowd.walkers.filter(({ fearS }) => fearS > 0).length;
    const [walker] = crowd.walkers;
    const from = metersBetween(walker!.at, HOME);
    crowd.scatter(HOME, 500);
    expect(away()).toBe(crowd.walkers.length);
    step(2);
    expect(walker!.speedMs).toBeGreaterThan(3);
    expect(metersBetween(walker!.at, HOME)).toBeGreaterThan(from + 3);
    step(9);
    expect(away()).toBe(0);
  });

  it('step back from a horn, but only close by', () => {
    const { crowd } = crowdAround(4);
    const [walker] = crowd.walkers;
    crowd.honk(travel(walker!.at, 0, 300));
    expect(walker!.dodgeS).toBe(0);
    crowd.honk(travel(walker!.at, 0, 5));
    expect(walker!.dodgeS).toBeGreaterThan(1);
  });
});
