import { Mesh } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { droneMoved } from '../games/porto/cameraRig';
import { CharacterMesh } from '../games/porto/characterMesh';
import { GEAR, fireShot, getGear, nextGear } from '../games/porto/combat';
import { createScooter, metersBetween, offsetMeters, travel } from '../games/porto/geoPhysics';
import { BODY, FALL, STANDING, stepLength, strideOver, tumblePose, walkPose } from '../games/porto/gait';
import { HEISTS, HEIST_COOLDOWN_S, HEIST_SECONDS, HeistDesk, VAN_PAYOUT_EUR, VAN_SECONDS, VAN_STARS, VAULT_REACH_M, getHeist } from '../games/porto/heists';
import { BUST_FINE_EUR, BUST_SECONDS, CALL_SECONDS, ESCAPE_SECONDS, GRAB_SECONDS, HIDING_RATE, MAX_STARS, PoliceForce, SEARCH_RADIUS_M, Wanted, cruisersFor, hitCruiser, searchSeconds, type Quarry, type Sighting } from '../games/porto/police';
import { KERB_M, Pedestrians } from '../games/porto/pedestrians';
import { RoadNetwork } from '../games/porto/roads';
import { Sandbox, type SandboxEvent, type SandboxInput } from '../games/porto/sandbox';
import { aspectFor, type SignalJunction } from '../games/porto/signals';
import type { Crossing } from '../games/porto/streetFurniture';
import type { LngLat, VehicleId } from '../games/porto/types';
import { clearOfVehicle, findContact, getVehicle, reachableVehicle, stepOut, type Vehicle } from '../games/porto/vehicles';
import { DEFAULT_LOOK, OUTFITS, disguiseRelief, wearOutfit } from '../games/porto/wardrobe';
import { positionOf, type World } from '../games/porto/world';

// Whole minutes of city life are simulated here: on a busy machine that takes longer than the usual five seconds.
vi.setConfig({ testTimeout: 60_000 });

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
const newCar = (kind: VehicleId): Vehicle => ({ id: (nextId += 1), kind, paint: getVehicle(kind).paints[0]!, loaded: kind === 'armored', wear: 0 });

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

  it.each(['scooter', 'supercar', 'armored'] as const)('never lets a %s through another car, however fast', (kind) => {
    const world = gridCity();
    const game = newGame();
    game.summon(kind);
    const { boostSpeedMs } = getVehicle(kind).handling;
    for (const turn of [0, 90, 200]) {
      game.traffic.reset();
      game.pose = { ...createScooter(HOME, 0, 50), speedMs: boostSpeedMs };
      const parked = game.traffic.park(newCar('taxi'), createScooter(travel(HOME, 0, 16), turn, 50));
      let deepest = 0;
      let slowest = Infinity;
      const events: SandboxEvent[] = [];
      for (let i = 0; i < 90; i += 1) {
        events.push(...play(game, world, DT, { throttle: 1, boost: true }));
        deepest = Math.max(deepest, findContact(kind, game.pose, 'taxi', parked.pose)?.overlapM ?? 0);
        slowest = Math.min(slowest, game.pose.speedMs);
      }
      expect(types(events)).toContain('impact');
      expect(deepest).toBeLessThan(0.05);
      expect(slowest).toBeLessThan(boostSpeedMs * (kind === 'armored' ? 0.85 : 0.6));
      expect(metersBetween(positionOf(parked.pose), travel(HOME, 0, 16))).toBeGreaterThan(0.5);
    }
  });

  it('loses speed to a car it runs into, and hears about it', () => {
    const world = gridCity();
    const game = newGame();
    game.summon('supercar');
    game.pose = { ...game.pose, speedMs: 25 };
    game.traffic.merge(newCar('taxi'), createScooter(travel(HOME, 0, 14), 0, 50), world);
    game.traffic.vehicles[0]!.occupied = true;
    const events = play(game, world, 0.8);
    expect(events).toContainEqual(expect.objectContaining({ type: 'impact', with: 'vehicle' }));
    expect(types(events)).toContain('honk');
    expect(game.pose.speedMs).toBeLessThan(18);
    expect(game.traffic.vehicles[0]!.pose.elevationM).toBeGreaterThanOrEqual(50);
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

  it('offers a target only from inside its ring, and the vault only to someone standing at its door', () => {
    const desk = new HeistDesk();
    expect(desk.offerAt(travel(bank.at, 90, 12), null)).toMatchObject({ amountEur: 15_000, stars: 3, needs: 'foot' });
    expect(desk.offerAt(travel(bank.at, 90, VAULT_REACH_M - 1), null)).toMatchObject({ amountEur: 15_000, needs: null, silent: false });
    // From the saddle it is only somewhere to pull up.
    expect(desk.offerAt(bank.at, null, false)).toMatchObject({ needs: 'foot' });
    expect(desk.offerAt(travel(bank.at, 90, 25), null)).toBeNull();
    expect(HEISTS.map(({ payoutEur }) => payoutEur)).toEqual([15_000, 8_500, 12_000, 6_500, 10_000]);
  });

  it('takes being there on foot, rings the alarm, fills the bag and cools down', () => {
    const world = gridCity(bank.at);
    const game = newGame({ at: bank.at, cashEur: 100 });
    // Pulled up outside on the scooter: nothing doing.
    expect(game.hud().rob).toMatchObject({ name: bank.name, needs: 'foot' });
    game.rob();
    expect(game.heists.active).toBeNull();
    expect(game.wanted.stars).toBe(0);
    game.toggleVehicle(world);
    expect(game.hud().rob).toEqual({ name: bank.name, amountEur: 15_000, progress: 0, silent: false, van: false, needs: null });
    game.rob();
    // The alarm goes the moment the drill bites.
    expect(game.wanted.stars).toBe(3);
    play(game, world, HEIST_SECONDS / 2);
    expect(game.hud().rob?.progress).toBeCloseTo(0.5, 1);
    expect(game.hotEur).toBe(0);
    const events = play(game, world, HEIST_SECONDS / 2 + 0.1);
    expect(events).toContainEqual({ type: 'robbed', amountEur: 15_000 });
    // In the bag, not in the bank.
    expect(types(events)).not.toContain('cash');
    expect(game.hud()).toMatchObject({ cashEur: 100, hotEur: 15_000 });
    expect(game.wanted.stars).toBe(3);
    expect(game.hud().rob).toBeNull();
    expect(game.heists.isReady('banco-aliados')).toBe(false);
    game.heists.step(HEIST_COOLDOWN_S, null);
    expect(game.heists.isReady('banco-aliados')).toBe(true);
  });

  it('is called off by leaving the door, with the alarm still ringing and nothing to show for it', () => {
    const world = gridCity(bank.at);
    const game = newGame({ at: bank.at });
    game.toggleVehicle(world);
    game.rob();
    play(game, world, 1);
    game.nudgeTo(createScooter(travel(bank.at, 0, 60), 0, 50));
    play(game, world, HEIST_SECONDS);
    expect(game.cashEur + game.hotEur).toBe(0);
    expect(game.wanted.stars).toBe(3);
    expect(game.heists.active).toBeNull();
  });

  it('opens in half the time and all but unnoticed once an EMP bolt has put the alarm out', () => {
    const world = gridCity(bank.at);
    const game = newGame({ at: bank.at });
    game.toggleVehicle(world);
    game.selectGear('emp');
    const events = play(game, world, DT, { fire: true });
    expect(events).toContainEqual({ type: 'jammed', name: bank.name });
    // Nobody in the street to see the bolt.
    expect(game.wanted.stars).toBe(0);
    expect(game.hud().rob).toMatchObject({ silent: true, needs: null });
    game.rob();
    expect(game.wanted.stars).toBe(0);
    play(game, world, HEIST_SECONDS * 0.6);
    expect(game.hotEur).toBe(15_000);
    expect(game.wanted.stars).toBe(1);
  });

  it('banks the loot once the police have given up, and loses all of it with a fine for every star when they have not', () => {
    const robbed = (): { game: Sandbox; world: World } => {
      const world = gridCity(bank.at);
      const game = newGame({ at: bank.at, cashEur: 5000 });
      game.toggleVehicle(world);
      game.rob();
      play(game, world, HEIST_SECONDS + 0.1);
      expect(game.hotEur).toBe(15_000);
      return { game, world };
    };
    // Got away: put down far from every cruiser, and left alone until they call it off.
    const away = robbed();
    away.game.moveTo(createScooter(travel(bank.at, 45, 500), 0, 50));
    away.game.police.reset();
    const escape = play(away.game, { ...away.world, roads: new RoadNetwork() }, searchSeconds(3) + 1);
    expect(types(escape)).toEqual(expect.arrayContaining(['escaped', 'banked', 'cash']));
    expect(escape).toContainEqual({ type: 'banked', amountEur: 15_000 });
    expect(away.game.hud()).toMatchObject({ cashEur: 20_000, hotEur: 0, stars: 0 });
    // Stood there and waited for them.
    const caught = robbed();
    const arrest = play(caught.game, caught.world, 60);
    expect(arrest).toContainEqual({ type: 'busted', fineEur: BUST_FINE_EUR * 3, lostEur: 15_000, stars: 3 });
    expect(caught.game.hud()).toMatchObject({ cashEur: 5000 - BUST_FINE_EUR * 3, hotEur: 0, stars: 0 });
  });

  it('robs an armored van once, wherever it is', () => {
    const world = gridCity();
    const game = newGame();
    const van = carBeside(game, world, 'armored');
    expect(game.hud().rob).toMatchObject({ amountEur: VAN_PAYOUT_EUR });
    game.rob();
    play(game, world, VAN_SECONDS + 0.1);
    expect(game.hud()).toMatchObject({ cashEur: 0, hotEur: VAN_PAYOUT_EUR, armor: 50 });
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

  it('brings a star with the first shot anybody hears, and more with a long burst', () => {
    const world = gridCity();
    const game = newGame();
    play(game, world, 1, { fire: true });
    expect(game.wanted.stars).toBe(0);
    play(game, world, 0.5);
    game.selectGear('smg');
    // An empty street: nobody to hear it, nobody to call it in.
    expect(types(play(game, world, DT, { fire: true }))).toEqual(['shot']);
    expect(game.wanted.stars).toBe(0);
    // A taxi with a driver round the corner changes that.
    game.traffic.merge(newCar('taxi'), createScooter(travel(HOME, 180, 40), 180, 50), world);
    game.traffic.vehicles[0]!.occupied = true;
    play(game, world, 0.2);
    expect(types(play(game, world, DT, { fire: true, viewBearing: 0 }))).toEqual(['shot']);
    expect(game.wanted.stars).toBe(1);
    play(game, world, 1, { fire: true });
    expect(game.wanted.stars).toBeGreaterThan(1);
  });

  it('empties its magazine, reloads by itself, and opens the crosshair while it fires', () => {
    const world = gridCity();
    const game = newGame();
    game.selectGear('pistol');
    const { magazine, intervalS, reloadS } = getGear('pistol');
    expect(game.hud()).toMatchObject({ rounds: magazine, magazine, reloading: 0, bloom: 0 });
    const emptying = play(game, world, magazine * intervalS + 0.1, { fire: true });
    expect(types(emptying).filter((type) => type === 'shot')).toHaveLength(magazine);
    expect(types(emptying)).toContain('reload');
    expect(game.hud().rounds).toBe(0);
    expect(game.hud().reloading).toBeGreaterThan(0);
    // The trigger does nothing while the magazine is out.
    expect(types(play(game, world, reloadS * 0.5, { fire: true }))).not.toContain('shot');
    play(game, world, reloadS * 0.5 + 0.1);
    expect(game.hud()).toMatchObject({ rounds: magazine, reloading: 0 });
    play(game, world, 2 * intervalS + 0.05, { fire: true });
    const open = game.bloom;
    expect(open).toBeGreaterThan(0.3);
    play(game, world, 1.5);
    expect(game.bloom).toBe(0);
    // Reloading a full magazine is nothing; reloading a short one tops it up.
    play(game, world, DT, { reload: true });
    expect(game.hud().reloading).toBeGreaterThan(0);
    game.selectGear('unarmed');
    expect(game.hud()).toMatchObject({ rounds: 0, magazine: 0, reloading: 0 });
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

  const sighting = (more: Partial<Sighting>): Sighting => ({ nearestM: 50, arrestM: 50, seen: true, speedMs: 20, onFoot: false, at: HOME, ...more });

  /** Wanted, and seen a moment ago: the police know who they are looking for and where. */
  const spotted = (stars: number): Wanted => {
    const wanted = new Wanted();
    wanted.raise(stars, HOME);
    wanted.step(0.1, sighting({ at: HOME }));
    return wanted;
  };

  it('gives up once nobody has seen the player for long enough, longer for every star, and starts over at a glimpse', () => {
    expect([1, 2, 3, 5].map(searchSeconds)).toEqual([ESCAPE_SECONDS, ESCAPE_SECONDS + 3, ESCAPE_SECONDS + 6, ESCAPE_SECONDS + 12]);
    const wanted = spotted(3);
    const away = travel(HOME, 0, 240);
    const hidden = sighting({ seen: false, at: away });
    expect(wanted.step(searchSeconds(3) * 0.9, hidden)).toBeNull();
    expect(wanted.escape).toBeCloseTo(0.9);
    expect(wanted.sighted).toBe(false);
    // They are still looking where they saw the player last, in a circle that has closed in.
    expect(wanted.lastSeen).toEqual(HOME);
    expect(wanted.searchRadiusM).toBeLessThan(60);
    wanted.step(0.1, sighting({ at: away }));
    expect(wanted.escape).toBe(0);
    expect(wanted.sighted).toBe(true);
    expect(wanted.lastSeen).toEqual(away);
    // Seen from further off than anybody can make a face out is not seen.
    expect(wanted.step(searchSeconds(3), sighting({ nearestM: 201, at: travel(HOME, 0, 480) }))).toBe('escaped');
    expect(wanted.stars).toBe(0);
  });

  it('is lost by leaving the circle, four times sooner than by sitting still inside it', () => {
    const [gone, hiding] = [spotted(2), spotted(2)];
    const steps = searchSeconds(2) * 10;
    for (let i = 0; i <= steps; i += 1) {
      gone.step(0.1, sighting({ seen: false, at: travel(HOME, 0, SEARCH_RADIUS_M + 40) }));
      hiding.step(0.1, sighting({ seen: false, at: travel(HOME, 0, 20), speedMs: 0 }));
    }
    expect(gone.stars).toBe(0);
    expect(hiding.stars).toBe(2);
    expect(hiding.escape).toBeCloseTo(HIDING_RATE, 1);
  });

  it('cannot be lost before anybody has come to look', () => {
    const wanted = new Wanted();
    wanted.raise(1, HOME);
    const gone = sighting({ seen: false, nearestM: 150, sceneM: 150, at: travel(HOME, 0, 400) });
    for (let t = 0; t < CALL_SECONDS - 1; t += 0.5) wanted.step(0.5, gone);
    expect(wanted.called).toBe(true);
    expect(wanted.escape).toBe(0);
    // Somebody reaches the scene and finds nobody there: now the search is on.
    wanted.step(0.5, { ...gone, sceneM: 20 });
    expect(wanted.called).toBe(false);
    wanted.step(5, gone);
    expect(wanted.escape).toBeGreaterThan(0.4);
  });

  it('is over fast once an officer on foot has a hand on the player', () => {
    const wanted = spotted(1);
    expect(wanted.step(GRAB_SECONDS * 0.8, sighting({ onFoot: true, speedMs: 6, grabbed: true }))).toBeNull();
    expect(wanted.pinned).toBeGreaterThan(0.7);
    expect(wanted.step(GRAB_SECONDS * 0.3, sighting({ onFoot: true, speedMs: 6, grabbed: true }))).toBe('busted');
  });

  it('needs a slow player and a working cruiser close by, on the same level, to make an arrest', () => {
    const pinnedFor = (more: Partial<Sighting>): string | null => {
      const wanted = new Wanted();
      wanted.raise(1);
      return wanted.step(BUST_SECONDS, sighting({ nearestM: 5, arrestM: 5, speedMs: 0, ...more }));
    };
    expect(pinnedFor({})).toBe('busted');
    expect(pinnedFor({ speedMs: 5 })).toBeNull();
    expect(pinnedFor({ arrestM: 12 })).toBeNull();
    // The one next to the player is stunned, or stands on the quay under the bridge the player is on.
    expect(pinnedFor({ arrestM: Infinity })).toBeNull();
    // On foot nobody strolls away from an arrest: it takes running.
    expect(pinnedFor({ onFoot: true, speedMs: 2.8 })).toBe('busted');
    expect(pinnedFor({ onFoot: true, speedMs: 7 })).toBeNull();
    expect(pinnedFor({ speedMs: 2.8 })).toBeNull();
  });

  const quarryAt = (more: Partial<Quarry> = {}): Quarry => ({ pose: createScooter(HOME, 0, 50), topSpeedMs: 20, stars: 2, viewBearing: 0, onFoot: false, seen: true, lastSeen: HOME, ...more });

  it('arrests nobody from a different level', () => {
    const force = new PoliceForce(() => (nextId += 1));
    force.recruit(newCar('police'), createScooter(travel(HOME, 90, 5), 0, 50));
    expect(force.nearest(HOME, 50)).toEqual({ anyM: expect.closeTo(5, 3), arrestM: expect.closeTo(5, 3) });
    // The player is on the upper deck, 57 m above the quay the cruiser stands on.
    expect(force.nearest(HOME, 107)).toEqual({ anyM: expect.closeTo(5, 3), arrestM: Infinity });
    expect(force.sees(HOME, 107, gridCity())).toBe(false);
    expect(force.sees(HOME, 50, gridCity())).toBe(true);
  });

  it('hunts the player down along the streets', () => {
    const world = gridCity();
    const force = new PoliceForce(() => (nextId += 1));
    const quarry = quarryAt();
    let closest = Infinity;
    for (let i = 0; i < 40 * 60; i += 1) {
      force.step(DT, quarry, world);
      closest = Math.min(closest, force.nearest(HOME, 50).arrestM);
    }
    expect(force.cruisers).toHaveLength(2);
    expect(closest).toBeLessThan(8);
    for (const { pose } of force.cruisers) expect(Number.isFinite(pose.lng + pose.lat + pose.speedMs)).toBe(true);
  });

  it('keeps coming through the streets for a player nobody can see, and does not pull up at every corner on the way', () => {
    // Houses everywhere: no cruiser has a line of sight, so each one follows its route to where the player was last seen.
    const world: World = { ...gridCity(), sight: () => 0 };
    for (const [east, north] of [[150, 130], [-170, 95], [40, -165]] as const) {
      const force = new PoliceForce(() => (nextId += 1));
      force.recruit(newCar('police'), createScooter(offsetMeters(HOME, east, north), 0, 50));
      const cruiser = force.cruisers[0]!;
      const quarry = quarryAt({ stars: 3, seen: false, lastSeen: HOME });
      let [standingS, longestStandS, closest] = [0, 0, Infinity];
      for (let i = 0; i < 30 * 60; i += 1) {
        force.step(DT, quarry, world);
        const away = metersBetween(HOME, positionOf(cruiser.pose));
        closest = Math.min(closest, away);
        // Standing about is for the last yards, not for a waypoint two streets off.
        standingS = away > 40 && Math.abs(cruiser.pose.speedMs) < 0.5 ? standingS + DT : 0;
        longestStandS = Math.max(longestStandS, standingS);
      }
      expect(closest, `from ${east} m east, ${north} m north`).toBeLessThan(30);
      expect(longestStandS).toBeLessThan(2.5);
    }
  });

  it('leaves a stunned cruiser standing', () => {
    const world = gridCity();
    const force = new PoliceForce(() => (nextId += 1));
    force.recruit(newCar('police'), createScooter(travel(HOME, 0, 60), 180, 50));
    const cruiser = force.cruisers[0]!;
    const quarry = quarryAt({ stars: 1 });
    hitCruiser(cruiser, 0, 6);
    for (let i = 0; i < 5 * 60; i += 1) force.step(DT, quarry, world);
    expect(metersBetween(HOME, positionOf(cruiser.pose))).toBeCloseTo(60, 0);
    expect(force.nearest(HOME, 50)).toMatchObject({ arrestM: Infinity });
    for (let i = 0; i < 5 * 60; i += 1) force.step(DT, quarry, world);
    expect(metersBetween(HOME, positionOf(cruiser.pose))).toBeLessThan(40);
  });

  it('fines, clears the stars and lets the player go nearby on a scooter', () => {
    const world = gridCity();
    const game = newGame({ cashEur: 2000 });
    game.summon('supercar');
    game.wanted.raise(2);
    const events = play(game, world, 60);
    expect(events).toContainEqual({ type: 'busted', fineEur: BUST_FINE_EUR * 2, lostEur: 0, stars: 2 });
    expect(game.cashEur).toBe(2000 - BUST_FINE_EUR * 2);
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
    expect(play(game, world, 60)).toContainEqual({ type: 'busted', fineEur: 120, lostEur: 0, stars: 1 });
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
  const ROAD_M = 4;
  const crowdAround = (seconds: number, { size = 20, crossings = false } = {}) => {
    const world: World = gridCity();
    if (crossings) {
      // A zebra over every street, 12 m short of the junction.
      const zebras: Crossing[] = [];
      for (let e = -120; e <= 120; e += 60) for (let n = -120; n <= 120; n += 60) zebras.push({ at: offsetMeters(HOME, e, n + 12), streetDeg: 0, halfM: ROAD_M }, { at: offsetMeters(HOME, e + 12, n), streetDeg: 90, halfM: ROAD_M });
      world.crossing = (at, withinM) => zebras.reduce<Crossing | null>((best, zebra) => (metersBetween(zebra.at, at) < (best ? metersBetween(best.at, at) : withinM) ? zebra : best), null);
    }
    const crowd = new Pedestrians(size);
    let focus = createScooter(HOME, 0, 50);
    const step = (n: number, look?: () => void, more: { car?: VehicleId; vehicles?: (typeof focus)[] } = {}): void => {
      for (let i = 0; i < Math.round(n / DT); i += 1) {
        crowd.step(DT, { world, focus, driving: true, viewBearing: 0, ...more });
        look?.();
      }
    };
    /** Metres from somebody to the nearest kerb. Negative = in the road. */
    const clear = (at: LngLat): number => world.roads.kerb(at, 30)?.clearM ?? 30;
    step(seconds);
    return { crowd, world, step, clear, drive: (pose: typeof focus) => (focus = pose) };
  };

  it('fill the streets and keep to the pavement for a whole minute, corners and all', () => {
    const { crowd, step, clear } = crowdAround(2);
    expect(crowd.walkers).toHaveLength(20);
    const corners = new Map(crowd.walkers.map(({ id, segment }) => [id, new Set([segment])]));
    let nearest = Infinity;
    step(60, () => {
      for (const { id, at, segment } of crowd.walkers) {
        nearest = Math.min(nearest, clear(at));
        corners.get(id)?.add(segment);
      }
    });
    expect(nearest).toBeGreaterThanOrEqual(KERB_M - 1e-3);
    expect(KERB_M).toBeGreaterThanOrEqual(0.4);
    // They did not just stand there: most of them turned a corner or two.
    expect([...corners.values()].filter((streets) => streets.size > 1).length).toBeGreaterThan(10);
    for (const { speedMs } of crowd.walkers) expect(speedMs).toBeLessThan(2.2);
  });

  it('run from gunfire along the pavement, not into the road, and calm down again', () => {
    const { crowd, step, clear } = crowdAround(4);
    const away = (): number => crowd.walkers.filter(({ fearS }) => fearS > 0).length;
    const before = new Map(crowd.walkers.map(({ id, at }) => [id, metersBetween(at, HOME)]));
    crowd.scatter(HOME, 500);
    expect(away()).toBe(crowd.walkers.length);
    let nearest = Infinity;
    step(2, () => (nearest = Math.min(nearest, ...crowd.walkers.map(({ at }) => clear(at)))));
    expect(nearest).toBeGreaterThanOrEqual(KERB_M - 1e-3);
    const gained = crowd.walkers.flatMap(({ id, at }) => (before.has(id) ? [metersBetween(at, HOME) - before.get(id)!] : [])).sort((a, b) => a - b);
    expect(gained[Math.floor(gained.length / 2)]).toBeGreaterThan(3);
    expect(crowd.walkers.filter(({ speedMs }) => speedMs > 3).length).toBeGreaterThan(crowd.walkers.length * 0.7);
    step(9);
    expect(away()).toBe(0);
  });

  it('step back from a horn, but only close by', () => {
    const { crowd, step, clear } = crowdAround(4);
    const [walker] = crowd.walkers;
    crowd.honk(travel(walker!.at, 0, 300));
    expect(walker!.dodgeS).toBe(0);
    crowd.honk(travel(walker!.at, 0, 5));
    expect(walker!.dodgeS).toBeGreaterThan(1);
    step(1.5, () => expect(clear(walker!.at)).toBeGreaterThanOrEqual(KERB_M - 1e-3));
  });

  it('leave each other room', () => {
    const { crowd, step } = crowdAround(3, { size: 40 });
    let [close, seen] = [0, 0];
    step(20, () => {
      crowd.walkers.forEach((a, i) => {
        for (const b of crowd.walkers.slice(i + 1)) {
          seen += 1;
          if (metersBetween(a.at, b.at) < 0.4) close += 1;
        }
      });
    });
    // Shoulders may brush for an instant on a corner; nobody walks through anybody.
    expect(close / seen).toBeLessThan(0.0005);
  });

  it('cross the road at zebras only', () => {
    const { crowd, world, step, clear } = crowdAround(2, { crossings: true, size: 40 });
    const over = new Set<number>();
    step(60, () => {
      for (const { id, at, traverse } of crowd.walkers) {
        if (clear(at) >= KERB_M - 1e-3) continue;
        over.add(id);
        expect(traverse?.over).toBe(true);
        // On the stripes, not beside them.
        const zebra = world.crossing!(at, 9)!;
        const [sin, cos] = [Math.sin((zebra.streetDeg * Math.PI) / 180), Math.cos((zebra.streetDeg * Math.PI) / 180)];
        const [east, north] = [(at[0] - zebra.at[0]) * 83_800, (at[1] - zebra.at[1]) * 111_132];
        expect(Math.abs(east * sin + north * cos)).toBeLessThan(2);
      }
    });
    expect(over.size).toBeGreaterThan(5);
  });

  it('wait at the kerb while a car is coming, and go once it has passed', () => {
    const { crowd, step, clear } = crowdAround(1, { crossings: true, size: 40 });
    const waiting = () => crowd.walkers.find(({ at, traverse }) => traverse && !traverse.over && metersBetween(at, traverse.near) < 0.5);
    for (let s = 0; s < 60 && !waiting(); s += DT) step(DT);
    const walker = waiting()!;
    const { crossing } = walker.traverse!;
    const coming = { ...createScooter(travel(crossing.at, crossing.streetDeg + 180, 12), crossing.streetDeg, 50), speedMs: 9 };
    // The car keeps coming from 12 m away for three seconds: nobody steps out in front of it.
    step(3, () => expect(clear(walker.at)).toBeGreaterThanOrEqual(KERB_M - 1e-3), { vehicles: [coming] });
    expect(walker.traverse?.over).toBe(false);
    step(1.5);
    expect(walker.traverse?.over).toBe(true);
    expect(clear(walker.at)).toBeLessThan(KERB_M);
  });

  it('are found by drivers only while they are in the road', () => {
    const { crowd } = crowdAround(1);
    const [walker] = crowd.walkers;
    const from = travel(walker!.at, 180, 8);
    expect(crowd.ahead(from, 0, 14)).toBeNull();
    crowd.strike('taxi', { ...createScooter(walker!.at, 0, 50), speedMs: 8 });
    expect(crowd.ahead(from, 0, 14)).toBeCloseTo(8, 1);
  });

  it('are rolled aside by the car that knocked them over, never driven through', () => {
    for (const [speed, brake] of [[6, 1], [14, 1], [14, 0], [30, 0]] as [number, number][]) {
      const { crowd, step, drive } = crowdAround(1);
      const [walker] = crowd.walkers;
      let car = { ...createScooter(travel(walker!.at, 180, 2.4), 0, 50), speedMs: speed };
      const { halfWidthM, halfLengthM } = getVehicle('supercar');
      drive(car);
      expect(crowd.strike('supercar', car)).toHaveLength(1);
      let inside = 0;
      step(FALL.lieS, () => {
        const speedMs = Math.max(0, car.speedMs - brake * 11 * DT);
        const [lng, lat] = travel(positionOf(car), 0, speedMs * DT);
        car = { ...car, lng, lat, speedMs };
        drive(car);
        const [aside, ahead] = [(walker!.at[0] - lng) * 83_800, (walker!.at[1] - lat) * 111_132];
        if (Math.abs(aside) < halfWidthM - 0.25 && Math.abs(ahead) < halfLengthM - 0.25) inside += 1;
      }, { car: 'supercar' });
      expect(inside * DT).toBeLessThan(0.05);
    }
  });

  it('go down when a car hits them, lie there, and get up again on the pavement', () => {
    const { crowd, world, step, clear } = crowdAround(1);
    const [walker] = crowd.walkers;
    const game = newGame({ at: travel(walker!.at, 180, 12) });
    game.summon('taxi');
    game.pose = { ...game.pose, speedMs: 12 };
    world.strike = (kind, pose) => crowd.strike(kind, pose);
    const at = walker!.at;
    const events = play(game, world, 1.1, { throttle: 0.4 });
    expect(types(events).filter((type) => type === 'struck')).toHaveLength(1);
    expect(game.wanted.stars).toBe(1);
    expect(walker!.fall).not.toBeNull();
    step(1);
    expect(metersBetween(walker!.at, at)).toBeGreaterThan(2);
    expect(tumblePose(walker!.fall!.ageS).tipped).toBe(1);
    step(FALL.upS);
    expect(walker!.fall).toBeNull();
    step(6);
    expect(clear(walker!.at)).toBeGreaterThanOrEqual(KERB_M - 1e-3);
    expect(walker!.speedMs).toBeGreaterThan(0.5);
  });
});

describe('the way people walk', () => {
  /** Hip, knee and ankle of one leg, ahead of the body and above the ground. */
  const leg = (cycle: number, speed: number, side: 0 | 1) => {
    const { rise, thighs, shins, feet } = walkPose(cycle, speed);
    const [thigh, shin] = [thighs[side], shins[side]];
    const hip = BODY.hipM + rise;
    const knee = [-Math.sin(thigh) * BODY.thighM, hip - Math.cos(thigh) * BODY.thighM] as const;
    const ankle = [knee[0] - Math.sin(thigh + shin) * BODY.shinM, knee[1] - Math.cos(thigh + shin) * BODY.shinM] as const;
    return { shin, ankle, pitch: thigh + shin + feet[side] };
  };

  it.each([0.9, 1.3, 1.5])('plants each foot where it lands at %f m/s, without skating', (speed) => {
    const strides = 200;
    const cycleM = 2 * stepLength(speed);
    let worst = 0;
    let planted = 0;
    let anchor: number | null = null;
    for (let i = 0; i <= strides; i += 1) {
      const cycle = i / strides;
      const { ankle, pitch } = leg(cycle, speed, 0);
      // Flat on the ground: from after the heel strike until the heel comes up.
      if (Math.abs(pitch) > 0.02 || ankle[1] > BODY.ankleM + 0.01) {
        anchor = null;
        continue;
      }
      planted += 1;
      const onStreet = ankle[0] + cycle * cycleM;
      anchor ??= onStreet;
      worst = Math.max(worst, Math.abs(onStreet - anchor));
    }
    expect(planted).toBeGreaterThan(strides * 0.2);
    expect(worst).toBeLessThan(0.02);
  });

  it('takes 0.72 m steps at an ordinary pace, whatever the frame rate', () => {
    expect(stepLength(1.3)).toBeCloseTo(0.72, 6);
    expect(strideOver(1.44, 1.3)).toBeCloseTo(1, 6);
    expect(strideOver(0.72, 1.3) * 2).toBeCloseTo(strideOver(1.44, 1.3), 9);
  });

  it.each([0.6, 1.3, 1.9, 4.6, 6])('bends knees backwards and elbows forwards at %f m/s, arm against leg', (speed) => {
    for (let c = 0; c < 1; c += 0.02) {
      const pose = walkPose(c, speed);
      for (const shin of pose.shins) expect(shin).toBeGreaterThan(0);
      for (const forearm of pose.forearms) expect(forearm).toBeLessThan(0);
      expect(pose.arms[0] + pose.arms[1]).toBeCloseTo(0.08, 1);
    }
    // Left heel lands: left leg forward, left arm back.
    const strike = walkPose(0, speed);
    expect(strike.thighs[0]).toBeLessThan(strike.thighs[1]);
    expect(strike.arms[0]).toBeGreaterThan(strike.arms[1]);
  });

  it('never puts a foot through the ground, and bounces a few centimetres', () => {
    let [low, high] = [Infinity, -Infinity];
    for (let c = 0; c < 1; c += 0.01) {
      for (const side of [0, 1] as const) expect(leg(c, 1.3, side).ankle[1]).toBeGreaterThan(BODY.ankleM - 0.03);
      const { rise } = walkPose(c, 1.3);
      [low, high] = [Math.min(low, rise), Math.max(high, rise)];
    }
    expect(high - low).toBeCloseTo(0.035, 2);
  });

  it('stands still when it stands still', () => {
    expect(walkPose(0.37, 0)).toBe(STANDING);
  });

  it('falls flat, lies, kneels and stands without a jump in between', () => {
    expect(tumblePose(0)).toMatchObject({ tipped: 0, hipM: BODY.hipM });
    expect(tumblePose(2)).toMatchObject({ tipped: 1 });
    expect(tumblePose(FALL.upS)).toMatchObject({ tipped: 0, hipM: BODY.hipM });
    for (let t = 0; t < FALL.upS; t += DT) {
      const [a, b] = [tumblePose(t), tumblePose(t + DT)];
      expect(Math.abs(a.hipM - b.hipM)).toBeLessThan(0.08);
      expect(Math.abs(a.tipped - b.tipped)).toBeLessThan(0.08);
      a.joints.thighs.forEach((thigh, i) => expect(Math.abs(thigh - b.joints.thighs[i]!)).toBeLessThan(0.2));
    }
  });
});
