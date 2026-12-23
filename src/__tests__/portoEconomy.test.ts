import { describe, expect, it } from 'vitest';
import { BRIDGES, offUpperDecks, type BridgeDeck } from '../games/porto/bridges';
import { contextActions } from '../games/porto/contextActions';
import { GARAGE_EUR, GARAGE_SECONDS, NOTHING, OUTFIT_PRICES, VEHICLE_PRICES, VEST_ARMOR, VEST_EUR, callTerms, repairBill, restoreHoldings, type Holdings, type Home, type SavedHoldings } from '../games/porto/economy';
import { bearingBetween, createScooter, metersBetween, offsetMeters, travel } from '../games/porto/geoPhysics';
import { mapNote } from '../games/porto/Guidance';
import { HintDesk, type HintId } from '../games/porto/hints';
import { FIRST_JOB, JOB_REACH_M, JobDesk, type JobView } from '../games/porto/jobs';
import { START } from '../games/porto/landmarks';
import { BUST_FINE_EUR } from '../games/porto/police';
import { RoadNetwork, type Street } from '../games/porto/roads';
import { Sandbox, type SandboxEvent, type SandboxInput } from '../games/porto/sandbox';
import type { LngLat, PortoHudSnapshot, VehicleId } from '../games/porto/types';
import { DEFAULT_LOOK, OUTFITS } from '../games/porto/wardrobe';
import { MARK_EVERY_M, remainder, trailAlong, wayAlong } from '../games/porto/wayfinding';
import { positionOf, type World } from '../games/porto/world';
import { DEFAULT_PROGRESS, sanitizeProgress } from '../shared/storage';

const HOME: LngLat = [-8.62, 41.15];
const DT = 1 / 60;
const IDLE: SandboxInput = { throttle: 0, brake: 0, steer: 0, boost: false, jump: false, handbrake: false, fire: false, aimBearing: null, viewBearing: 0 };

function dice(seed = 7): () => number {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

/** Flat ground, no houses, and a street every 60 m. */
function gridCity(): World {
  const roads = new RoadNetwork();
  const lines = Array.from({ length: 41 }, (_, i) => (i - 20) * 60);
  const street = (path: LngLat[]) => ({ path, kind: 'minor' as const, oneway: false, bridge: false, widthM: 8, speedMs: 9 });
  roads.add(lines.map((n) => street(lines.map((e) => offsetMeters(HOME, e, n)))));
  roads.add(lines.map((e) => street(lines.map((n) => offsetMeters(HOME, e, n)))));
  return { ground: () => 50, obstacles: (_from, to) => ({ at: to, kept: 1 }), sight: metersBetween, roads, random: dice() };
}

const newGame = (more: { cashEur?: number; holdings?: Holdings; deliveries?: number } = {}): Sandbox =>
  new Sandbox({ start: createScooter(HOME, 0, 50), look: DEFAULT_LOOK, cashEur: 0, trafficSize: 0, ...more });

function play(game: Sandbox, world: World, seconds: number, input: Partial<SandboxInput> = {}): SandboxEvent[] {
  const events: SandboxEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    game.step(DT, { ...IDLE, ...input }, world);
    events.push(...game.drainEvents());
  }
  return events;
}

const of = <T extends SandboxEvent['type']>(events: SandboxEvent[], type: T): Extract<SandboxEvent, { type: T }>[] => events.filter((event): event is Extract<SandboxEvent, { type: T }> => event.type === type);

const HOUSE: Home = { at: HOME, street: 'Rua Direita', detail: 'Bonfim, Porto' };

describe('what things cost', () => {
  it('lets everybody drive everything once for nothing, and only asks for money after that', () => {
    const world = gridCity();
    const game = newGame({ cashEur: 100 });
    for (const kind of ['supercar', 'police', 'armored', 'superbike'] as const) {
      expect(callTerms(kind, game.holdings)).toEqual({ terms: 'trial', feeEur: 0 });
      expect(game.summon(kind)).toBe(true);
      expect(game.car?.kind).toBe(kind);
      play(game, world, 0.1);
    }
    expect(game.cashEur).toBe(100);
    game.drainEvents();
    expect(game.summon('supercar')).toBe(false);
    expect(of(game.drainEvents(), 'refused')).toEqual([{ type: 'refused', why: 'cash', priceEur: VEHICLE_PRICES.supercar.callEur }]);
    game.cashEur = 500;
    expect(game.summon('supercar')).toBe(true);
    expect(game.cashEur).toBe(500 - VEHICLE_PRICES.supercar.callEur);
  });

  it('never leaves anybody without a scooter that runs', () => {
    const game = newGame();
    game.car!.wear = 1;
    expect(game.summon('scooter')).toBe(true);
    expect(game.car).toMatchObject({ kind: 'scooter', wear: 0 });
    expect(game.cashEur).toBe(0);
  });

  it('sells a vehicle for good: it comes free, as it was left', () => {
    const world = gridCity();
    const game = newGame({ cashEur: 4_000 });
    expect(game.buyVehicle('taxi')).toBe(true);
    expect(game.cashEur).toBe(500);
    expect(game.buyVehicle('taxi')).toBe(true);
    expect(game.cashEur).toBe(500);
    game.summon('taxi');
    game.car!.wear = 0.5;
    game.summon('scooter');
    play(game, world, 0.1);
    game.summon('taxi');
    expect(game.car).toMatchObject({ kind: 'taxi', wear: 0.5 });
    // Mending it is what the next bit of money is for.
    expect(game.repairEur).toBe(repairBill('taxi', 0.5));
    expect(game.repair()).toBe(true);
    expect(game.car!.wear).toBe(0);
    expect(game.cashEur).toBe(500 - repairBill('taxi', 0.5));
  });

  it('bills damage, not scratches, and dearer cars more', () => {
    expect(repairBill('scooter', 0.02)).toBe(0);
    expect(repairBill('scooter', 1)).toBe(90);
    expect(repairBill('supercar', 1)).toBeGreaterThan(repairBill('taxi', 1));
  });

  it('keeps prices within reach of a first evening: a few deliveries for clothes, one bank for a car', () => {
    const perJob = FIRST_JOB.payEur + FIRST_JOB.tipEur;
    expect(Math.min(...Object.values(OUTFIT_PRICES).filter((eur) => eur > 0)) / perJob).toBeLessThanOrEqual(2);
    expect(VEHICLE_PRICES.taxi.buyEur / perJob).toBeLessThan(10);
    expect(VEHICLE_PRICES.superbike.buyEur).toBeLessThan(15_000);
    expect(GARAGE_EUR).toBeLessThanOrEqual(15_000);
  });

  it('shows clothes in the mirror for nothing, and hands them over for money', () => {
    const game = newGame({ cashEur: 500 });
    const suit = { ...DEFAULT_LOOK, outfit: 'heist' as const };
    game.tryOn(suit);
    expect(game.look).toEqual(suit);
    expect(game.buyOutfit('heist')).toBe(false);
    expect(game.buyOutfit('surfer')).toBe(true);
    expect(game.holdings.outfits).toEqual(['ribeira', 'surfer']);
    expect(game.cashEur).toBe(500 - OUTFIT_PRICES.surfer);
  });

  it('sells a vest that stops bullets, once', () => {
    const game = newGame({ cashEur: 2_000 });
    expect(game.buyVest()).toBe(true);
    expect(game.armor).toBe(VEST_ARMOR);
    game.buyVest();
    expect(game.cashEur).toBe(2_000 - VEST_EUR);
  });
});

describe('a street of one’s own', () => {
  it('asks whoever looked an address up whether they live there, and remembers', () => {
    const game = newGame();
    expect(game.deal()).toBeNull();
    game.visit(HOUSE);
    expect(game.deal()).toEqual({ kind: 'settle', street: 'Rua Direita', priceEur: 0 });
    game.drainEvents();
    expect(game.takeDeal()).toBe(true);
    expect(game.holdings.home).toEqual(HOUSE);
    expect(of(game.drainEvents(), 'settled')).toHaveLength(1);
    expect(game.deal()).toBeNull();
  });

  it('sells the garage at the door, which mends, heals and hides', () => {
    const world = gridCity();
    const game = newGame({ cashEur: GARAGE_EUR + 1_000, holdings: { ...NOTHING, home: HOUSE } });
    expect(game.deal()).toMatchObject({ kind: 'garage', priceEur: GARAGE_EUR });
    expect(game.takeDeal()).toBe(true);
    game.car!.wear = 0.8;
    game.wanted.raise(2, HOME);
    // Round the corner, out of everybody's sight.
    world.sight = () => 0;
    const events = play(game, world, GARAGE_SECONDS + 0.2);
    expect(of(events, 'garaged')).toEqual([{ type: 'garaged', stars: 2 }]);
    expect(game.wanted.stars).toBe(0);
    expect(game.car!.wear).toBe(0);
    expect(game.cashEur).toBe(1_000);
  });

  it('leaves the garage behind when the player moves house', () => {
    const game = newGame({ holdings: { ...NOTHING, home: HOUSE, garage: true } });
    game.settle({ ...HOUSE, at: travel(HOME, 90, 900), street: 'Rua Nova' });
    expect(game.holdings).toMatchObject({ garage: false, home: { street: 'Rua Nova' } });
  });

  it('offers to mend a wreck on the spot, but only to who can pay and has stopped', () => {
    const game = newGame({ cashEur: 200 });
    game.car!.wear = 0.7;
    expect(game.deal()).toMatchObject({ kind: 'repair', priceEur: repairBill('scooter', 0.7) });
    game.pose = { ...game.pose, speedMs: 9 };
    expect(game.deal()).toBeNull();
    game.pose = { ...game.pose, speedMs: 0 };
    game.cashEur = 0;
    expect(game.deal()).toBeNull();
  });
});

describe('ways out that are no longer ways out', () => {
  const chased = (more: Parameters<typeof newGame>[0] = {}): Sandbox => {
    const game = newGame({ cashEur: 50_000, ...more });
    game.wanted.raise(2, HOME);
    return game;
  };

  it('travels, delivers and sells to nobody the police are after', () => {
    const game = chased({ holdings: { ...NOTHING, vehicles: ['scooter', 'supercar'], home: HOUSE } });
    expect(game.mayTravel()).toBe(false);
    for (const kind of ['scooter', 'supercar', 'taxi'] as const) expect(game.summon(kind)).toBe(false);
    expect(game.buyVehicle('taxi')).toBe(false);
    expect(game.buyVest()).toBe(false);
    expect(game.buyGarage()).toBe(false);
    expect(game.cashEur).toBe(50_000);
    expect(of(game.drainEvents(), 'refused').every(({ why }) => why === 'wanted')).toBe(true);
  });

  it('nor to anybody still carrying the loot', () => {
    const game = newGame({ cashEur: 1_000 });
    game.hotEur = 5_000;
    expect(game.mayTravel()).toBe(false);
    game.hotEur = 0;
    expect(game.mayTravel()).toBe(true);
  });

  it('charges for dying more than for being caught, so that nobody dies to get away', () => {
    const cost = (end: 'busted' | 'wasted'): number => {
      const world = gridCity();
      const game = chased();
      game.hotEur = 9_000;
      // The way out that used to be free: at the end of one's strength, out of a moving vehicle.
      if (end === 'wasted') {
        game.health = 1;
        game.pose = { ...game.pose, speedMs: 24 };
      }
      game.toggleVehicle(world);
      // The arrest: an officer's car beside somebody who stands still.
      if (end === 'busted') game.police.recruit({ id: 1, kind: 'police', paint: '#fff', loaded: false, wear: 0 }, createScooter(travel(HOME, 90, 4), 0, 50));
      const events = play(game, world, 8);
      expect([...of(events, end)]).toHaveLength(1);
      expect(game.hotEur).toBe(0);
      expect(game.wanted.stars).toBe(0);
      return 50_000 - game.cashEur;
    };
    const [caught, dead] = [cost('busted'), cost('wasted')];
    expect(caught).toBe(2 * BUST_FINE_EUR);
    expect(dead).toBeGreaterThan(caught);
  });

  it('is not fooled by a look in the mirror', () => {
    const game = chased();
    game.tryOn({ ...DEFAULT_LOOK, outfit: 'heist' });
    expect(game.wanted.stars).toBe(2);
    game.tryOn(DEFAULT_LOOK);
    game.wear(DEFAULT_LOOK);
    expect(game.wanted.stars).toBe(2);
    game.wear({ ...DEFAULT_LOOK, outfit: 'heist' });
    expect(game.wanted.stars).toBeLessThan(2);
  });
});

describe('saves', () => {
  const saved: SavedHoldings = { vehicles: [], tried: [], outfits: null, home: null, garage: false };

  it('lets players from before prices keep every outfit they could wear', () => {
    const old = sanitizeProgress({ porto: { discoveredLandmarks: ['ribeira'], totalDistanceKm: 12.4, cashEur: 7_300, outfit: 'neon', headgear: 'cap' } }).porto;
    expect(old).toMatchObject({ cashEur: 7_300, outfit: 'neon', outfits: null, vehicles: [], home: null, deliveries: 0, hints: [] });
    expect(restoreHoldings({ ...saved, outfits: old.outfits }, 'neon', true).outfits).toHaveLength(OUTFITS.length);
    expect(restoreHoldings(saved, 'ribeira', false)).toEqual(NOTHING);
  });

  it('brings a home, a garage and what was bought through a reload', () => {
    const porto = { ...DEFAULT_PROGRESS.porto, vehicles: ['scooter', 'taxi'], triedVehicles: ['supercar'], outfits: ['ribeira', 'biker'], home: { at: [-8.62, 41.15] as [number, number], street: 'Rua Direita', detail: 'Bonfim, Porto' }, garage: true, deliveries: 4, hints: ['drive'] };
    const back = sanitizeProgress(JSON.parse(JSON.stringify({ ...DEFAULT_PROGRESS, porto }))).porto;
    expect(back).toEqual(porto);
    expect(restoreHoldings({ vehicles: back.vehicles, tried: back.triedVehicles, outfits: back.outfits, home: back.home, garage: back.garage }, 'ribeira', true)).toEqual({ vehicles: ['scooter', 'taxi'], tried: ['supercar'], outfits: ['ribeira', 'biker'], home: HOUSE, garage: true });
  });

  it('survives nonsense: no home, no garage, no vehicles that do not exist', () => {
    const { porto } = sanitizeProgress({ porto: { vehicles: ['tank', 7, null], home: { at: ['x', 2], street: 'Rua' }, garage: true, outfits: 'all', deliveries: -3, hints: [{}] } });
    expect(porto).toMatchObject({ home: null, garage: false, outfits: null, deliveries: 0, hints: [] });
    expect(restoreHoldings({ vehicles: porto.vehicles, tried: ['ufo'], outfits: ['cape'], home: null, garage: true }, 'heist', false)).toEqual({ vehicles: ['scooter'], tried: [], outfits: ['ribeira', 'heist'], home: null, garage: false });
  });
});

describe('courier work', () => {
  const view = (at: LngLat, more: Partial<JobView> = {}): JobView => ({ at, speedMs: 0, free: true, roads: gridCity().roads, nameOf: () => 'Rua Direita', random: dice(), ...more });

  it('puts a newcomer on the way at once: lunch in the box, a few minutes from the start, over the bridge', () => {
    const desk = new JobDesk(0);
    expect(desk).toMatchObject({ job: FIRST_JOB, stage: 'delivery' });
    expect(metersBetween(START.at, FIRST_JOB.from)).toBeLessThan(40);
    const metres = metersBetween(START.at, FIRST_JOB.to);
    expect(metres).toBeGreaterThan(400);
    expect(metres).toBeLessThan(1_000);
    // The bridge is on the way: one bank to the other.
    expect(START.at[1]).toBeGreaterThan(41.1405);
    expect(FIRST_JOB.to[1]).toBeLessThan(41.139);
  });

  it('pays on arrival, with a tip that shrinks once it is late', () => {
    const [quick, late, cold] = [60, FIRST_JOB.parS * 1.5, FIRST_JOB.parS * 3].map((seconds) => {
      const desk = new JobDesk(0);
      desk.step(seconds, view(FIRST_JOB.from, { speedMs: 10 }));
      desk.step(DT, view(FIRST_JOB.to));
      const [done] = desk.drainEvents();
      if (done?.type !== 'jobDone') throw new Error('not delivered');
      expect(done.payEur).toBe(FIRST_JOB.payEur);
      return done.tipEur;
    });
    expect(quick).toBe(FIRST_JOB.tipEur);
    expect(late).toBeCloseTo(FIRST_JOB.tipEur / 2, -1);
    expect(cold).toBe(0);
  });

  it('hands nothing over at speed, or with the police about', () => {
    const desk = new JobDesk(0);
    desk.step(DT, view(FIRST_JOB.to, { speedMs: 15 }));
    desk.step(DT, view(FIRST_JOB.to, { free: false }));
    desk.step(DT, view(travel(FIRST_JOB.to, 0, JOB_REACH_M + 2)));
    expect(desk.drainEvents()).toEqual([]);
    desk.step(DT, view(FIRST_JOB.to));
    expect(desk.done).toBe(1);
  });

  it('always has another one, close by, and never the same cargo twice running', () => {
    const desk = new JobDesk(1);
    let last = FIRST_JOB.cargo;
    const random = dice(3);
    for (let i = 0; i < 25; i += 1) {
      for (let t = 0; t < 60 && !desk.job; t += 1) desk.step(1, view(HOME, { random }));
      const job = desk.job!;
      expect(job.cargo).not.toBe(last);
      last = job.cargo;
      expect(metersBetween(HOME, job.from)).toBeLessThan(400);
      expect(job.payEur).toBeGreaterThan(100);
      desk.step(DT, view(job.from));
      desk.step(DT, view(job.to));
    }
    expect(desk.done).toBe(26);
  });

  it('puts the money in the pocket', () => {
    const world = gridCity();
    const game = newGame({ deliveries: 0 });
    game.moveTo(createScooter(FIRST_JOB.to, 0, 50));
    const events = play(game, world, 0.1);
    expect(of(events, 'jobDone')).toHaveLength(1);
    expect(game.cashEur).toBe(FIRST_JOB.payEur + FIRST_JOB.tipEur);
  });
});

/** The readouts of somebody who has just been dropped into the game. */
function hudOf(change: Partial<PortoHudSnapshot> = {}): PortoHudSnapshot {
  const { hud } = { hud: newGame({ deliveries: 0 }).hud() };
  return { phase: 'ride', status: 'ready', held: false, speedKmh: 0, boosting: false, altitudeM: 5, street: null, district: 'Ribeira', camera: 'chase', mood: 'golden', ...hud, ...change } as PortoHudSnapshot;
}

describe('hints', () => {
  const watch = (desk: HintDesk, seconds: number, hud: PortoHudSnapshot): { shown: (HintId | null)[]; learnt: string[] } => {
    const out = { shown: [] as (HintId | null)[], learnt: [] as string[] };
    for (let t = 0; t < seconds; t += 0.25) {
      const { hint, learnt } = desk.step(0.25, hud);
      if (out.shown.at(-1) !== (hint?.id ?? null)) out.shown.push(hint?.id ?? null);
      out.learnt.push(...learnt);
    }
    return out;
  };

  it('says how to drive until the player drives, then where to go, one thing at a time', () => {
    const desk = new HintDesk([]);
    expect(watch(desk, 6, hudOf()).shown).toEqual([null, 'drive']);
    const moving = watch(desk, 12, hudOf({ speedKmh: 28 }));
    expect(moving.learnt).toContain('drive');
    expect(moving.shown.filter(Boolean)).toEqual(['deliver']);
  });

  it('never comes back to what has been learnt, here or in the next visit', () => {
    const all: HintId[] = ['drive', 'walk', 'ride', 'boost', 'deliver', 'street', 'vault', 'called', 'escape'];
    const { shown } = watch(new HintDesk(all), 60, hudOf({ deliveries: 3 }));
    expect(shown).toEqual([null]);
  });

  it('invites to find one’s own street after the first delivery, and not at speed', () => {
    const desk = new HintDesk(['drive', 'boost', 'deliver']);
    expect(watch(desk, 6, hudOf({ deliveries: 1, job: null, speedKmh: 60 })).shown).toEqual([null]);
    expect(watch(desk, 6, hudOf({ deliveries: 1, job: null, speedKmh: 5 })).shown.at(-1)).toBe('street');
  });

  it('lets the police interrupt', () => {
    const desk = new HintDesk([]);
    watch(desk, 3, hudOf());
    expect(desk.step(0.25, hudOf({ stars: 1, called: true })).hint?.id).toBe('called');
    expect(desk.step(0.25, hudOf({ stars: 1, sighted: false, called: false })).hint?.id).toBe('escape');
  });

  it('talks to people on foot about being on foot', () => {
    const desk = new HintDesk([]);
    expect(watch(desk, 6, hudOf({ mode: 'foot', vehicle: null })).shown.at(-1)).toBe('walk');
    const after = watch(desk, 12, hudOf({ mode: 'foot', vehicle: null, speedKmh: 6 }));
    expect(after.shown).toContain('ride');
    expect(after.shown).not.toContain('deliver');
  });

  it('is short: a line, not a wall', () => {
    const seen = new Set<string>();
    const situations = [hudOf(), hudOf({ speedKmh: 40 }), hudOf({ deliveries: 2, job: null }), hudOf({ mode: 'foot', vehicle: null }), hudOf({ stars: 1, called: true }), hudOf({ stars: 1 })];
    for (const situation of situations) {
      const desk = new HintDesk([]);
      for (let t = 0; t < 120; t += 0.25) {
        const { hint } = desk.step(0.25, situation);
        if (hint) for (const line of [hint.text, hint.touchText]) seen.add(line);
      }
    }
    expect(seen.size).toBeGreaterThan(10);
    for (const line of seen) expect(line.length, line).toBeLessThanOrEqual(70);
  });
});

describe('the one button for the moment', () => {
  it('puts the most pressing thing first', () => {
    const rob = { name: 'Banco', amountEur: 15_000, progress: 0, silent: false, van: false, needs: null };
    const enter = { vehicle: 'taxi' as VehicleId, steal: true };
    expect(contextActions(hudOf({ rob, enter, mode: 'foot', vehicle: null })).map(({ id }) => id)).toEqual(['rob', 'enter']);
    expect(contextActions(hudOf({ mode: 'foot', vehicle: null }))).toEqual([]);
  });

  it('offers the door only to who has nearly stopped', () => {
    expect(contextActions(hudOf({ speedKmh: 4 })).map(({ id }) => id)).toEqual(['exit']);
    expect(contextActions(hudOf({ speedKmh: 45 }))).toEqual([]);
  });

  it('fits a word on a round button', () => {
    const rob = { name: 'Banco', amountEur: 15_000, progress: 0.4, silent: true, van: false, needs: null };
    const busy = hudOf({ rob, enter: { vehicle: 'police', steal: true }, deal: { kind: 'settle', street: 'Rua', priceEur: 0 }, magazine: 12, rounds: 1 });
    for (const { short } of contextActions(busy)) expect(short.length).toBeLessThanOrEqual(7);
  });
});

describe('gold arrows', () => {
  const route: LngLat[] = [HOME, offsetMeters(HOME, 0, 100), offsetMeters(HOME, 80, 100)];

  it('lie on the way, evenly, pointing along it, and stop short of the player', () => {
    const marks = trailAlong(route, HOME);
    expect(marks.length).toBeGreaterThan(5);
    for (const [i, mark] of marks.entries()) {
      expect(mark.aheadM).toBeGreaterThan(8);
      expect(remainder(route, mark.at).offM).toBeLessThan(0.1);
      if (i > 0) expect(mark.aheadM - marks[i - 1]!.aheadM).toBeCloseTo(MARK_EVERY_M, 3);
    }
    expect(marks[0]!.bearingDeg).toBeCloseTo(0, 0);
    expect(marks.at(-1)!.bearingDeg).toBeCloseTo(90, 0);
  });

  it('stay where they are while the player comes closer', () => {
    const before = trailAlong(route, offsetMeters(HOME, 1, 10));
    const after = trailAlong(route, offsetMeters(HOME, -2, 13));
    // All but one that has just come into range at the far end.
    for (const mark of after.slice(0, -1)) expect(Math.min(...before.map(({ at }) => metersBetween(at, mark.at)))).toBeLessThan(0.2);
  });

  it('say how far off the way the player has strayed', () => {
    expect(remainder(route, offsetMeters(HOME, 30, 40)).offM).toBeCloseTo(30, 0);
    expect(trailAlong([], HOME)).toEqual([]);
    expect(trailAlong(null, HOME)).toEqual([]);
  });
});

describe('the way off the upper deck', () => {
  const [upper, lower] = BRIDGES[0]!.decks as [BridgeDeck, BridgeDeck];
  const middle: LngLat = [(upper.from[0] + upper.to[0]) / 2, (upper.from[1] + upper.to[1]) / 2];
  const gaia = travel(upper.to, 170, 300);
  // The map knows the street over the lower deck, and one on from each end of the upper: nothing joins the storeys near the river.
  const roads = new RoadNetwork();
  const street = (...path: LngLat[]): Street => ({ path, kind: 'minor', oneway: false, bridge: false, widthM: 6, speedMs: 8 });
  roads.add([street(lower.from, lower.to), street(upper.to, travel(upper.to, 170, 150), gaia), street(upper.from, travel(upper.from, 350, 200))]);

  it('leads along it and off its end, not over the railing to the street underneath', () => {
    const way = wayAlong(roads, middle, upper.fromM, gaia, 170)!;
    expect(way[0]).toEqual(upper.to);
    expect(metersBetween(way[way.length - 1]!, gaia)).toBeLessThan(1);
  });

  it('starts where the deck ends: an avenue drawn on over it is cut back, and the streets below are left alone', () => {
    const into = travel(upper.to, bearingBetween(upper.to, upper.from), 40);
    const below = street(travel(into, 80, 60), travel(into, 260, 60));
    const [avenue, ...rest] = offUpperDecks([street(gaia, upper.to, into), below, { ...street(lower.from, lower.to), bridge: true }]);
    expect(metersBetween(avenue!.path[avenue!.path.length - 1]!, upper.to)).toBeLessThan(1);
    expect(rest.map(({ path }) => path)).toEqual([below.path, [lower.from, lower.to]]);
  });

  it('is the street itself for whoever is down on the lower deck', () => {
    expect(wayAlong(roads, middle, 9, lower.to, 170)).toEqual(roads.route(middle, lower.to, 170));
  });

  it('is straight ahead between two people who are both up there', () => {
    expect(wayAlong(roads, middle, upper.fromM, upper.from, 0, upper.fromM)).toEqual([upper.from]);
  });
});

describe('when the map does not come', () => {
  it('always says so, and says nothing when all is well', () => {
    expect(mapNote({ phase: 'ride', status: 'ready', held: false, veiled: false })).toBeNull();
    // A blank view at the start says what it is waiting for.
    expect(mapNote({ phase: 'intro', status: 'loading', held: false, veiled: true })).toMatch(/Loading Porto/);
    expect(mapNote({ phase: 'intro', status: 'ready', held: false, veiled: false })).toBeNull();
    for (const [phase, status, held] of [['intro', 'offline', false], ['ride', 'offline', false], ['ride', 'offline', true], ['ride', 'loading', true], ['ride', 'ready', true]] as const) expect(mapNote({ phase, status, held, veiled: held }), `${phase} ${status} ${held}`).toMatch(/map|streets/i);
  });
});

it('positions start on land beside the river', () => {
  expect(positionOf(createScooter(START.at, START.bearingDeg, START.elevationM))).toEqual(START.at);
});
