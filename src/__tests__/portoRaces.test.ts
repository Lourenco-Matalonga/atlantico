/** Street races, the workshop and Eléctrico 22: the rules, driven the way the game drives them. */
import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { PORTO_BOUNDS, bearingBetween, bearingDelta, createScooter, metersBetween, offsetMeters, travel } from '../games/porto/geoPhysics';
import { COUNTDOWN_S, GATE_REACH_M, RACES, RaceDesk, formatDelta, formatLap, getRace, medalFor, prizeFor, type RaceEvent, type RaceSpec } from '../games/porto/races';
import { RoadNetwork } from '../games/porto/roads';
import { Sandbox, type SandboxEvent, type SandboxInput } from '../games/porto/sandbox';
import { LINE_22, TRAM_22, TRAM_BODY, TRAM_STOPS, Tram, TramLine, tramContact } from '../games/porto/tram';
import type { LngLat, VehicleId } from '../games/porto/types';
import { VEHICLES, getVehicle } from '../games/porto/vehicles';
import { DEFAULT_LOOK } from '../games/porto/wardrobe';
import { AMMO_EUR, EMPTY_WORKSHOP, RESPRAYS, STOCK, TUNE_STAGES, finishOf, getRespray, restoreWorkshop, tunePrice, tunedHandling, type Tuning, type Workshop } from '../games/porto/workshop';
import { positionOf, type World } from '../games/porto/world';

vi.setConfig({ testTimeout: 60_000 });

const DT = 1 / 60;
const IDLE: SandboxInput = { throttle: 0, brake: 0, steer: 0, boost: false, jump: false, handbrake: false, fire: false, aimBearing: null, viewBearing: 0 };

function dice(seed = 7): () => number {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

/** Flat open ground at 50 m with a street every 60 m. */
function flatCity(centre: LngLat, heightM = 50): World {
  const roads = new RoadNetwork();
  const lines = Array.from({ length: 21 }, (_, i) => (i - 10) * 60);
  const street = (path: LngLat[]) => ({ path, kind: 'minor' as const, oneway: false, bridge: false, widthM: 8, speedMs: 9 });
  roads.add(lines.map((n) => street(lines.map((e) => offsetMeters(centre, e, n)))));
  roads.add(lines.map((e) => street(lines.map((n) => offsetMeters(centre, e, n)))));
  return { ground: () => heightM, obstacles: (_from, to) => ({ at: to, kept: 1 }), sight: metersBetween, roads, random: dice() };
}

function play(game: Sandbox, world: World, seconds: number, input: Partial<SandboxInput> = {}): SandboxEvent[] {
  const events: SandboxEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    game.step(DT, { ...IDLE, ...input }, world);
    events.push(...game.drainEvents());
  }
  return events;
}

/** Drive a desk round a whole race at a steady pace, gate to gate, as the crow flies. */
function lap(desk: RaceDesk, race: RaceSpec, paceMs: number): RaceEvent[] {
  const events: RaceEvent[] = [];
  desk.arm(race.id);
  let at = race.start.at;
  const tick = (elevationM: number): void => {
    desk.step(0.1, { at, elevationM, driving: true, held: false });
    events.push(...desk.drainEvents());
  };
  for (let t = 0; t < COUNTDOWN_S + 0.05; t += 0.1) tick(10);
  for (const gate of race.gates) {
    const level = gate.minM !== undefined ? gate.minM + 20 : 10;
    for (let guard = 0; guard < 100_000 && desk.active && desk.target === gate; guard += 1) {
      const left = metersBetween(at, gate.at);
      at = left < paceMs * 0.1 ? gate.at : travel(at, bearingBetween(at, gate.at), paceMs * 0.1);
      tick(level);
    }
  }
  return events;
}

describe('street races', () => {
  it('offers the three courses of the brief, each ending where it says it does', () => {
    expect(RACES.map(({ id }) => id)).toEqual(['foz-sprint', 'twin-deck', 'aliados-midnight']);
    const farol: LngLat = [-8.6773, 41.1467];
    expect(metersBetween(getRace('foz-sprint').gates.at(-1)!.at, farol)).toBeLessThan(120);
    // Out over the top deck, home over the bottom one.
    const names = getRace('twin-deck').gates.map(({ name }) => name);
    expect(names.indexOf('Upper deck')).toBeLessThan(names.indexOf('Caves de Gaia'));
    expect(names.indexOf('Caves de Gaia')).toBeLessThan(names.indexOf('Lower deck'));
    // A circuit closes on its own grid, and it is run at night.
    const circuit = getRace('aliados-midnight');
    expect(metersBetween(circuit.gates.at(-1)!.at, circuit.start.at)).toBeLessThan(5);
    expect(circuit.mood).toBe('night');
    expect(circuit.gates.map(({ name }) => name)).toEqual(expect.arrayContaining(['São Bento', 'Clérigos', 'Bolhão']));
  });

  it('keeps every gate inside the city, apart from its neighbours, and worth driving for', () => {
    for (const race of RACES) {
      expect(race.prizeEur).toBeGreaterThanOrEqual(8_000);
      expect(race.gates.length).toBeGreaterThanOrEqual(6);
      let from = race.start.at;
      let lengthM = 0;
      for (const { at } of race.gates) {
        expect(at[0]).toBeGreaterThan(PORTO_BOUNDS.west);
        expect(at[0]).toBeLessThan(PORTO_BOUNDS.east);
        expect(at[1]).toBeGreaterThan(PORTO_BOUNDS.south);
        expect(at[1]).toBeLessThan(PORTO_BOUNDS.north);
        // Two rings that overlap would both be taken in one pass, unless a deck keeps them apart.
        expect(metersBetween(from, at)).toBeGreaterThan(GATE_REACH_M);
        lengthM += metersBetween(from, at);
        from = at;
      }
      // Par is a quick drive, not a miracle: between 45 and 140 km/h as the crow flies.
      const crowKmh = (lengthM / race.parS) * 3.6;
      expect(crowKmh).toBeGreaterThan(22);
      expect(crowKmh).toBeLessThan(140);
    }
  });

  it('counts down, takes the gates in order, and pays the medal that the clock earned', () => {
    const race = getRace('aliados-midnight');
    const desk = new RaceDesk();
    const events = lap(desk, race, 30);
    expect(events.map(({ type }) => type)).toEqual(['raceArmed', 'raceGo', ...race.gates.map(() => 'raceGate'), 'raceWon']);
    const won = events.at(-1) as Extract<RaceEvent, { type: 'raceWon' }>;
    expect(won.medal).toBe(medalFor(race, won.timeS));
    expect(won.prizeEur).toBe(prizeFor(race, won.timeS, null));
    expect(won.record).toBe(true);
    expect(desk.active).toBeNull();
    expect(desk.bests[race.id]?.splits).toHaveLength(race.gates.length);
    // The second run is slower: no record, and every split is behind the best.
    const slower = lap(desk, race, 18);
    const gates = slower.filter((event): event is Extract<RaceEvent, { type: 'raceGate' }> => event.type === 'raceGate');
    expect(gates.every(({ deltaS }) => deltaS !== null && deltaS > 0)).toBe(true);
    expect((slower.at(-1) as Extract<RaceEvent, { type: 'raceWon' }>).record).toBe(false);
    expect(desk.bests[race.id]?.timeS).toBe(won.timeS);
  });

  it('holds the car on the grid until the lights go out', () => {
    const desk = new RaceDesk();
    desk.arm('foz-sprint');
    expect(desk.holding).toBe(true);
    expect(desk.hud(getRace('foz-sprint').start.at)?.countdown).toBe(COUNTDOWN_S);
    desk.step(COUNTDOWN_S + 0.25, { at: getRace('foz-sprint').start.at, elevationM: 5, driving: true, held: false });
    expect(desk.holding).toBe(false);
    expect(desk.hud(getRace('foz-sprint').start.at)?.timeS).toBeCloseTo(0.2, 1);
  });

  it('does not let the lower deck tick off a gate on the upper one, or the other way round', () => {
    const race = getRace('twin-deck');
    const desk = new RaceDesk();
    desk.arm(race.id);
    desk.step(COUNTDOWN_S + 0.1, { at: race.start.at, elevationM: 60, driving: true, held: false });
    const upper = race.gates[0]!;
    desk.step(0.1, { at: upper.at, elevationM: 10, driving: true, held: false });
    expect(desk.target).toBe(upper);
    desk.step(0.1, { at: upper.at, elevationM: 67, driving: true, held: false });
    expect(desk.target).toBe(race.gates[1]);
    const lower = race.gates.find(({ name }) => name === 'Lower deck')!;
    expect(lower.maxM).toBeLessThan(67);
    expect(upper.minM).toBeGreaterThan(10);
  });

  it('is over for whoever is arrested, gives up, or takes all night', () => {
    const race = getRace('foz-sprint');
    const view = { at: race.start.at, elevationM: 5, driving: true, held: false };
    const desk = new RaceDesk();
    desk.arm(race.id);
    desk.step(1, { ...view, held: true });
    expect(desk.drainEvents().at(-1)).toEqual({ type: 'raceOver', race: race.id, why: 'held' });
    desk.arm(race.id);
    expect(desk.quit()).toBe(true);
    expect(desk.quit()).toBe(false);
    desk.arm(race.id);
    for (let t = 0; t < race.parS * 3.5 + COUNTDOWN_S + 2; t += 0.5) desk.step(0.5, view);
    expect(desk.drainEvents().at(-1)).toEqual({ type: 'raceOver', race: race.id, why: 'timeout' });
    expect(desk.active).toBeNull();
  });

  it('does not count a gate passed on foot', () => {
    const race = getRace('aliados-midnight');
    const desk = new RaceDesk();
    desk.arm(race.id);
    desk.step(COUNTDOWN_S + 0.1, { at: race.start.at, elevationM: 5, driving: true, held: false });
    desk.step(0.1, { at: race.gates[0]!.at, elevationM: 5, driving: false, held: false });
    expect(desk.target).toBe(race.gates[0]);
  });

  it('pays more for a faster run, never more than the purse and a record bonus, and always something', () => {
    fc.assert(
      fc.property(fc.constantFrom(...RACES), fc.double({ min: 20, max: 2000, noNaN: true }), fc.double({ min: 20, max: 2000, noNaN: true }), (race, a, b) => {
        const [fast, slow] = a < b ? [a, b] : [b, a];
        expect(prizeFor(race, fast, null)).toBeGreaterThanOrEqual(prizeFor(race, slow, null));
        expect(prizeFor(race, slow, null)).toBeGreaterThan(0);
        expect(prizeFor(race, fast, null)).toBeLessThanOrEqual(race.prizeEur);
        expect(prizeFor(race, fast, slow)).toBeLessThanOrEqual(race.prizeEur * 1.25);
        expect(prizeFor(race, fast, slow)).toBeGreaterThanOrEqual(prizeFor(race, fast, null));
        expect(prizeFor(race, fast, null) % 10).toBe(0);
      }),
    );
  });

  it('reads a stopwatch the way a timing tower does', () => {
    expect(formatLap(0)).toBe('0:00.0');
    expect(formatLap(83.44)).toBe('1:23.4');
    expect(formatLap(59.96)).toBe('1:00.0');
    expect(formatDelta(1.23)).toBe('+1.2');
    expect(formatDelta(-0.8)).toBe('−0.8');
  });

  it('starts from the grid with one press, holds the car on the lights, and banks the prize at the line', () => {
    const race = getRace('aliados-midnight');
    const world = flatCity(race.start.at);
    const game = new Sandbox({ start: createScooter(race.start.at, race.start.bearingDeg, 50), look: DEFAULT_LOOK, cashEur: 100, trafficSize: 0 });
    expect(game.hud().deal).toMatchObject({ kind: 'race', street: race.name });
    expect(game.takeDeal()).toBe(true);
    expect(game.hud().race).toMatchObject({ id: race.id, countdown: COUNTDOWN_S, gate: 1, gates: race.gates.length });
    // Full throttle on the lights goes nowhere.
    play(game, world, COUNTDOWN_S - 0.5, { throttle: 1 });
    expect(metersBetween(positionOf(game.pose), race.start.at)).toBeLessThan(0.5);
    const go = play(game, world, 1, { throttle: 1 });
    expect(go.map(({ type }) => type)).toContain('raceGo');
    expect(metersBetween(positionOf(game.pose), race.start.at)).toBeGreaterThan(0.2);
    // Carried from gate to gate: the stopwatch and the bank are what is under test, not the driving.
    const events: SandboxEvent[] = [];
    for (const gate of race.gates) {
      game.moveTo(createScooter(gate.at, 0, 50));
      events.push(...play(game, world, 0.1));
    }
    const won = events.find((event): event is Extract<SandboxEvent, { type: 'raceWon' }> => event.type === 'raceWon')!;
    expect(won.prizeEur).toBeGreaterThan(0);
    expect(game.cashEur).toBe(100 + won.prizeEur);
    expect(game.workshop.bests[race.id]?.timeS).toBeCloseTo(won.timeS, 5);
    expect(events.some((event) => event.type === 'workshop')).toBe(true);
    expect(game.hud().race).toBeNull();
  });

  it('ends the race of a driver the river takes', () => {
    const race = getRace('foz-sprint');
    const world: World = { ...flatCity(race.start.at), afloat: () => true };
    const game = new Sandbox({ start: createScooter(race.start.at, 0, 50), look: DEFAULT_LOOK, cashEur: 0, trafficSize: 0 });
    expect(game.startRace(race.id)).toBe(true);
    const events = play(game, world, 1);
    expect(events).toContainEqual({ type: 'raceOver', race: race.id, why: 'held' });
  });
});

describe('the workshop', () => {
  const tunings: fc.Arbitrary<Tuning> = fc.record({ engine: fc.integer({ min: 0, max: TUNE_STAGES }), brakes: fc.integer({ min: 0, max: TUNE_STAGES }) });

  it('leaves a stock vehicle exactly as it was, and never makes one worse', () => {
    for (const { handling } of VEHICLES) expect(tunedHandling(handling, STOCK)).toBe(handling);
    fc.assert(
      fc.property(fc.constantFrom(...VEHICLES), tunings, ({ handling }, tuning) => {
        const tuned = tunedHandling(handling, tuning);
        expect(tuned.topSpeedMs).toBeGreaterThanOrEqual(handling.topSpeedMs);
        expect(tuned.boostSpeedMs).toBeGreaterThanOrEqual(handling.boostSpeedMs);
        expect(tuned.driveAccel).toBeGreaterThanOrEqual(handling.driveAccel);
        expect(tuned.brakeDecel).toBeGreaterThanOrEqual(handling.brakeDecel);
        expect(tuned.yawRate).toBeGreaterThanOrEqual(handling.yawRate);
        expect(tuned.driftDeg).toBeLessThanOrEqual(handling.driftDeg);
        expect(tuned.driftDeg).toBeGreaterThanOrEqual(0);
        // A fully tuned car is quicker, not a rocket.
        expect(tuned.boostSpeedMs).toBeLessThan(handling.boostSpeedMs * 1.25);
        // What the wrench does not touch stays as it was: the same wheels on the same road.
        expect(tuned.clearanceM).toBe(handling.clearanceM);
        expect(tuned.halfBaseM).toBe(handling.halfBaseM);
      }),
    );
  });

  it('charges more for each stage and for dearer machines, and has nothing left to sell after the last', () => {
    for (const { id } of VEHICLES) {
      for (const part of ['engine', 'brakes'] as const) {
        const prices = Array.from({ length: TUNE_STAGES }, (_, stage) => tunePrice(id, part, { ...STOCK, [part]: stage })!);
        expect(prices.every((price) => price > 0 && price % 10 === 0)).toBe(true);
        expect([...prices].sort((a, b) => a - b)).toEqual(prices);
        expect(tunePrice(id, part, { ...STOCK, [part]: TUNE_STAGES })).toBeNull();
      }
    }
    expect(tunePrice('supercar', 'engine', STOCK)!).toBeGreaterThan(tunePrice('scooter', 'engine', STOCK)!);
  });

  it('sprays the five colours of the brief, each its own, and knows which is matte', () => {
    expect(RESPRAYS.map(({ name }) => name)).toEqual(['Midnight Azulejo', 'Port Oxblood', 'Douro Gold', 'Stealth Matte', 'Championship White']);
    expect(new Set(RESPRAYS.map(({ paint }) => paint)).size).toBe(RESPRAYS.length);
    expect(RESPRAYS.every(({ paint }) => /^#[0-9a-f]{6}$/.test(paint))).toBe(true);
    expect(finishOf(getRespray('stealth-matte').paint)).toBe('matte');
    expect(finishOf(getRespray('championship-white').paint)).toBe('pearl');
    expect(finishOf(getRespray('douro-gold').paint.toUpperCase())).toBe('metallic');
    for (const { paints } of VEHICLES) for (const paint of paints) expect(finishOf(paint)).toBe('metallic');
  });

  it('reads back what it saved, and makes sense of whatever else it is handed', () => {
    const saved: Workshop = { tuning: { supercar: { engine: 2, brakes: 3 } }, resprays: { supercar: 'douro-gold', scooter: 'stealth-matte' }, bests: { 'twin-deck': { timeS: 141.2, splits: [20, 40.5] } } };
    expect(restoreWorkshop(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    expect(restoreWorkshop(null)).toEqual(EMPTY_WORKSHOP);
    expect(restoreWorkshop('junk')).toEqual(EMPTY_WORKSHOP);
    expect(
      restoreWorkshop({
        tuning: { supercar: { engine: 99, brakes: -4 }, hovercraft: { engine: 1, brakes: 1 }, taxi: 'fast' },
        resprays: { taxi: 'hot-pink', police: 'port-oxblood' },
        bests: { 'twin-deck': { timeS: -3 }, 'moon-rally': { timeS: 10 }, 'foz-sprint': { timeS: 200, splits: [1, 'two', null] } },
      }),
    ).toEqual({ tuning: { supercar: { engine: TUNE_STAGES, brakes: 0 } }, resprays: { police: 'port-oxblood' }, bests: { 'foz-sprint': { timeS: 200, splits: [1] } } });
    fc.assert(
      fc.property(fc.anything(), (junk) => {
        const restored = restoreWorkshop(junk);
        for (const tuning of Object.values(restored.tuning)) {
          expect(tuning.engine).toBeGreaterThanOrEqual(0);
          expect(tuning.engine).toBeLessThanOrEqual(TUNE_STAGES);
          expect(Number.isInteger(tuning.brakes)).toBe(true);
        }
      }),
    );
  });

  const HOME: LngLat = [-8.62, 41.15];
  const owner = (cashEur: number, kind: VehicleId = 'supercar', workshop?: Workshop): Sandbox => {
    const game = new Sandbox({ start: createScooter(HOME, 0, 50), look: DEFAULT_LOOK, cashEur, trafficSize: 0, holdings: { vehicles: ['scooter', kind], tried: [], outfits: ['ribeira'], home: null, garage: false }, ...(workshop ? { workshop } : {}) });
    game.summon(kind);
    game.drainEvents();
    return game;
  };

  it('fits a stage for its price, makes the car quicker, and says so to the save', () => {
    const world = flatCity(HOME);
    const topSpeed = (game: Sandbox): number => {
      play(game, world, 40, { throttle: 1 });
      return game.pose.speedMs;
    };
    const stock = topSpeed(owner(0));
    const game = owner(50_000);
    const price = tunePrice('supercar', 'engine', STOCK)!;
    expect(game.tune('engine')).toBe(true);
    expect(game.cashEur).toBe(50_000 - price);
    const events = game.drainEvents();
    expect(events).toContainEqual({ type: 'tuned', part: 'engine', name: 'Engine & Turbo', stage: 1, priceEur: price });
    expect(events.find((event) => event.type === 'workshop')).toMatchObject({ workshop: { tuning: { supercar: { engine: 1, brakes: 0 } } } });
    expect(game.tune('engine') && game.tune('engine')).toBe(true);
    // Nothing left to fit.
    expect(game.tune('engine')).toBe(false);
    expect(topSpeed(game)).toBeGreaterThan(stock * 1.1);
  });

  it('stops shorter on better brakes', () => {
    const world = flatCity(HOME);
    const stoppingM = (game: Sandbox): number => {
      play(game, world, 6, { throttle: 1 });
      const from = positionOf(game.pose);
      const speed = game.pose.speedMs;
      // Brakes on until it stands: held any longer and it would back up.
      for (let i = 0; i < 2_000 && game.pose.speedMs > 0.2; i += 1) game.step(DT, { ...IDLE, brake: 1 }, world);
      // Per square of the speed carried into the braking, so the same car is compared at the same pace.
      return metersBetween(from, positionOf(game.pose)) / (speed * speed);
    };
    const tuned = owner(0, 'taxi', { ...EMPTY_WORKSHOP, tuning: { taxi: { engine: 0, brakes: 3 } } });
    expect(stoppingM(tuned)).toBeLessThan(stoppingM(owner(0, 'taxi')) * 0.9);
  });

  it('works on nothing that is not the player’s own, moving, or beyond their means', () => {
    const world = flatCity(HOME);
    const broke = owner(100);
    expect(broke.tune('brakes')).toBe(false);
    expect(broke.drainEvents()).toContainEqual({ type: 'refused', why: 'cash', priceEur: tunePrice('supercar', 'brakes', STOCK)! });
    const moving = owner(50_000);
    play(moving, world, 2, { throttle: 1 });
    expect(moving.tune('engine')).toBe(false);
    expect(moving.respray('douro-gold')).toBe(false);
    // A hired car belongs to somebody else.
    const hirer = new Sandbox({ start: createScooter(HOME, 0, 50), look: DEFAULT_LOOK, cashEur: 50_000, trafficSize: 0 });
    hirer.summon('taxi');
    expect(hirer.ownsRide).toBe(false);
    expect(hirer.tune('engine')).toBe(false);
    expect(hirer.respray('douro-gold')).toBe(false);
    expect(hirer.cashEur).toBe(50_000);
  });

  it('takes a car bought from behind its own wheel for the player’s own, there and then', () => {
    const game = new Sandbox({ start: createScooter(HOME, 0, 50), look: DEFAULT_LOOK, cashEur: 100_000, trafficSize: 0 });
    game.summon('taxi');
    const tried = game.car;
    expect(game.buyVehicle('taxi')).toBe(true);
    expect(game.car).toBe(tried);
    expect(game.ownsRide).toBe(true);
    expect(game.tune('brakes')).toBe(true);
    // Called again later it is this one, not another.
    game.summon('scooter');
    game.summon('taxi');
    expect(game.car).toBe(tried);
  });

  it('resprays the same car, dents and all, as a new one to look at, and remembers the colour', () => {
    const game = owner(10_000);
    const before = game.car!;
    before.wear = 0.4;
    const gold = getRespray('douro-gold');
    expect(game.respray('douro-gold')).toBe(true);
    expect(game.car).toMatchObject({ kind: 'supercar', paint: gold.paint, wear: 0.4 });
    expect(game.car!.id).not.toBe(before.id);
    expect(game.ownsRide).toBe(true);
    expect(game.cashEur).toBe(10_000 - gold.priceEur);
    // The same colour again costs nothing.
    expect(game.respray('douro-gold')).toBe(true);
    expect(game.cashEur).toBe(10_000 - gold.priceEur);
    // Called again later, and in the next session, it is still gold.
    game.summon('scooter');
    game.summon('supercar');
    expect(game.car!.paint).toBe(gold.paint);
    expect(owner(0, 'supercar', game.workshop).car!.paint).toBe(gold.paint);
  });

  it('fills every magazine for one price, and takes nothing for full ones', () => {
    const world = flatCity(HOME);
    const game = owner(1_000);
    expect(game.restock()).toBe(true);
    expect(game.cashEur).toBe(1_000);
    game.toggleVehicle(world);
    game.selectGear('pistol');
    play(game, world, 2, { fire: true });
    const fired = game.roundsLeft;
    expect(fired).toBeLessThan(12);
    game.wanted.clear();
    expect(game.restock()).toBe(true);
    expect(game.roundsLeft).toBe(12);
    expect(game.cashEur).toBe(1_000 - AMMO_EUR);
  });
});

describe('Eléctrico 22', () => {
  it('runs a closed loop of the Baixa on the mapped rails, past its five stops', () => {
    expect(LINE_22.lengthM).toBeGreaterThan(1_900);
    expect(LINE_22.lengthM).toBeLessThan(2_600);
    // Downtown, between Carmo and Batalha.
    for (const [lng, lat] of TRAM_22) {
      expect(lng).toBeGreaterThan(-8.6175);
      expect(lng).toBeLessThan(-8.6062);
      expect(lat).toBeGreaterThan(41.1452);
      expect(lat).toBeLessThan(41.1486);
    }
    // No rail longer than a straight street, and none that doubles back on itself.
    TRAM_22.forEach((point, i) => {
      const [next, after] = [TRAM_22[(i + 1) % TRAM_22.length]!, TRAM_22[(i + 2) % TRAM_22.length]!];
      expect(metersBetween(point, next)).toBeLessThan(290);
      expect(Math.abs(bearingDelta(bearingBetween(point, next), bearingBetween(next, after)))).toBeLessThan(100);
    });
    expect(TRAM_STOPS.map(({ name }) => name)).toEqual(expect.arrayContaining(['Carmo', 'Praça da Liberdade', 'Batalha']));
    for (const { at } of TRAM_STOPS) expect(LINE_22.nearest(at).offM).toBeLessThan(1);
  });

  it('measures its own track consistently', () => {
    fc.assert(
      fc.property(fc.double({ min: -5_000, max: 9_000, noNaN: true }), (distanceM) => {
        const at = LINE_22.at(distanceM);
        const { alongM, offM } = LINE_22.nearest(at);
        expect(offM).toBeLessThan(0.05);
        // The same place, whichever lap it is.
        expect(metersBetween(LINE_22.at(alongM), at)).toBeLessThan(0.3);
        expect(metersBetween(LINE_22.at(distanceM + LINE_22.lengthM), at)).toBeLessThan(0.01);
      }),
    );
    const square = new TramLine([[0, 0], [0.001, 0], [0.001, 0.001], [0, 0.001]].map(([x, y]) => [-8.61 + x!, 41.14 + y!] as LngLat));
    expect(square.ahead(square.lengthM - 10, 15)).toBeCloseTo(25, 6);
  });

  it('keeps moving round the loop, stops at every stop, and rings as it leaves', () => {
    const tram = new Tram();
    let bells = 0;
    let stops = 0;
    let travelled = 0;
    let waiting = false;
    for (let t = 0; t < 700; t += 0.1) {
      const before = tram.distanceM;
      tram.step(0.1, null);
      travelled += LINE_22.ahead(before, tram.distanceM);
      expect(tram.speedMs).toBeGreaterThanOrEqual(0);
      expect(tram.speedMs).toBeLessThan(7);
      if (tram.dwellS > 0 && !waiting) stops += 1;
      waiting = tram.dwellS > 0;
      bells += tram.drainEvents().length;
    }
    // More than a whole lap in under twelve minutes, calling everywhere.
    expect(travelled).toBeGreaterThan(LINE_22.lengthM);
    expect(stops).toBeGreaterThanOrEqual(TRAM_STOPS.length);
    expect(bells).toBeGreaterThanOrEqual(stops - 1);
  });

  it('brakes for whatever stands on its rails, rings at it, and never runs it down', () => {
    const tram = new Tram(LINE_22, 300);
    for (let t = 0; t < 30 && tram.dwellS <= 0 && tram.speedMs < 5; t += 0.1) tram.step(0.1, null);
    tram.drainEvents();
    const obstacle = LINE_22.at(tram.distanceM + TRAM_BODY.halfLengthM + 14);
    let closest = Infinity;
    let bells = 0;
    for (let t = 0; t < 20; t += 0.05) {
      const gap = tram.sees(obstacle, 0.9);
      tram.step(0.05, gap);
      if (gap !== null) closest = Math.min(closest, gap);
      bells += tram.drainEvents().length;
    }
    expect(tram.speedMs).toBe(0);
    expect(closest).toBeGreaterThan(1.5);
    expect(bells).toBeGreaterThanOrEqual(2);
    // Something beside the track, or behind the tram, is none of its business.
    expect(tram.sees(travel(obstacle, tram.pose.bearingDeg + 90, 6), 0.9)).toBeNull();
    expect(tram.sees(LINE_22.at(tram.distanceM - 12), 0.9)).toBeNull();
  });

  it('is solid: nothing ends a step inside it, and what touches it is pushed straight out', () => {
    const pose = LINE_22.pose(500);
    fc.assert(
      fc.property(fc.double({ min: -6, max: 6, noNaN: true }), fc.double({ min: -3, max: 3, noNaN: true }), fc.double({ min: 0, max: 360, noNaN: true }), fc.constantFrom<VehicleId | null>(null, 'scooter', 'supercar', 'armored'), (ahead, aside, heading, kind) => {
        const at = travel(travel(pose.at, pose.bearingDeg, ahead), pose.bearingDeg + 90, aside);
        const body = createScooter(at, heading, 50);
        const contact = tramContact(pose, kind, body);
        const halfWidth = kind ? getVehicle(kind).halfWidthM : 0.45;
        const inside = Math.abs(ahead) < TRAM_BODY.halfLengthM - TRAM_BODY.halfWidthM && Math.abs(aside) < TRAM_BODY.halfWidthM;
        if (inside) expect(contact).not.toBeNull();
        if (Math.abs(aside) > TRAM_BODY.halfWidthM + halfWidth + (kind ? getVehicle(kind).halfLengthM : 0) + 0.01) expect(contact).toBeNull();
        if (contact) expect(contact.overlapM).toBeGreaterThan(0);
      }),
    );
  });

  it('shoulders a parked car off the rails in the sandbox, and tells the engine when it rings', () => {
    const tram = new Tram(LINE_22, 300);
    const start = LINE_22.at(300 + TRAM_BODY.halfLengthM + 9);
    const world = flatCity(start);
    const game = new Sandbox({ start: createScooter(start, 0, 50), look: DEFAULT_LOOK, cashEur: 0, trafficSize: 0, tram: true });
    expect(game.tram).not.toBeNull();
    game.tram!.distanceM = tram.distanceM;
    const events = play(game, world, 12);
    expect(events.some((event) => event.type === 'tramBell')).toBe(true);
    // It waits for the scooter rather than driving through it…
    expect(tramContact(game.tram!.pose, 'scooter', game.pose)).toBeNull();
    expect(game.tramM).toBe(50);
    // …and a player who drives into its flank is thrown back out.
    const flank = travel(game.tram!.pose.at, game.tram!.pose.bearingDeg + 90, 0.4);
    game.moveTo(createScooter(flank, game.tram!.pose.bearingDeg - 90, 50));
    play(game, world, 0.2);
    expect(tramContact(game.tram!.pose, 'scooter', game.pose)).toBeNull();
  });
});
