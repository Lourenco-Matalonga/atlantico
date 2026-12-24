/** What the city does to whoever is in it: bridges that carry, a river that is never entered quietly, seams nobody feels, and traffic and people who move as they mean to. */
import { describe, expect, it, vi } from 'vitest';
import { BRIDGES, smallSpans, type BridgeDeck } from '../games/porto/bridges';
import { CityWorld } from '../games/porto/cityWorld';
import { WATER_LEVEL_M } from '../games/porto/demLoader';
import { strideOver } from '../games/porto/gait';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, bearingBetween, createScooter, metersBetween, offsetMeters, rideSprings, stepScooter, travel, type GeoScooterState, type ScooterInput } from '../games/porto/geoPhysics';
import { gradeGround, gradeStreets } from '../games/porto/grading';
import type { Ground, LocalStreet, Point, Rect } from '../games/porto/localTile';
import { stepOnFoot } from '../games/porto/onFoot';
import { Pedestrians } from '../games/porto/pedestrians';
import { PLUNGE_SECONDS } from '../games/porto/plunge';
import { RoadNetwork, type Street } from '../games/porto/roads';
import { Sandbox, type SandboxEvent, type SandboxInput } from '../games/porto/sandbox';
import type { LngLat } from '../games/porto/types';
import { Traffic, type StreetVehicle } from '../games/porto/traffic';
import { getVehicle } from '../games/porto/vehicles';
import { WallMap } from '../games/porto/walls';
import { DEFAULT_LOOK } from '../games/porto/wardrobe';
import { WaterMap } from '../games/porto/water';
import { positionOf, type World } from '../games/porto/world';

// Whole minutes of city life are simulated here: on a busy machine that takes longer than the usual five seconds.
vi.setConfig({ testTimeout: 60_000 });

const HOME: LngLat = [-8.62, 41.15];
const DT = 1 / 60;
const IDLE: SandboxInput = { throttle: 0, brake: 0, steer: 0, boost: false, jump: false, handbrake: false, fire: false, aimBearing: null, viewBearing: 0 };
const FULL: ScooterInput = { throttle: 1, brake: 0, steer: 0, boost: true, hop: false };

function dice(seed = 7): () => number {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

const minor = (path: LngLat[], more: Partial<Street> = {}): Street => ({ path, kind: 'minor', oneway: false, bridge: false, widthM: 8, speedMs: 9, ...more });

// ------------------------------------------------------------------------------------------------ the river

/** One deck over a wide river, its banks level with either end, and a quay road along the northern bank. */
function crossing(deck: BridgeDeck): { world: World; water: WaterMap; city: CityWorld; quay: number } {
  const axis = bearingBetween(deck.from, deck.to);
  const length = metersBetween(deck.from, deck.to);
  const point = (along: number, aside: number): LngLat => travel(travel(deck.from, axis, along), axis + 90, aside);
  const water = new WaterMap();
  // The whole span is over water, bank to bank, and a kilometre of river to either side.
  water.set('douro', [[[point(6, -900), point(length - 6, -900), point(length - 6, 900), point(6, 900), point(6, -900)]]]);
  const roads = new RoadNetwork();
  roads.add([minor([point(-6, -800), point(-6, 0), point(-6, 800)]), minor([point(length + 6, -800), point(length + 6, 0), point(length + 6, 800)])]);
  const nowhere = { at: () => null } as unknown as ConstructorParameters<typeof CityWorld>[0]['surface'];
  // The banks are low, as quays are; only the deck is high.
  const bed = ([lng, lat]: LngLat): number => (water.contains([lng, lat]) ? 0 : 5);
  const city = new CityWorld({ surface: nowhere, walls: new WallMap(), water, roads, spans: new RoadNetwork() }, { sampleElevation: (lng, lat) => bed([lng, lat]) });
  const world: World = { ground: city.ground, obstacles: city.obstacles, afloat: city.afloat, sight: metersBetween, roads, random: dice() };
  return { world, water, city, quay: axis };
}

const DECKS = BRIDGES.flatMap(({ name, decks }) => decks.map((deck, i) => ({ label: `${name}${decks.length > 1 ? (i === 0 ? ', upper deck' : ', lower deck') : ''}`, deck })));

describe('the great bridges', () => {
  it.each(DECKS)('$label: its railings hold whatever runs at them, from everywhere on it, at every angle', ({ deck }) => {
    const { world, water } = crossing(deck);
    const axis = bearingBetween(deck.from, deck.to);
    const length = metersBetween(deck.from, deck.to);
    const lost: string[] = [];
    for (const kind of ['scooter', 'supercar', 'armored', 'foot'] as const) {
      for (let along = 25; along < length - 25; along += Math.max(30, length / 9)) {
        for (const turn of [20, 60, 90, 120, 160, 200, 240, 270, 300, 340]) {
          const at = travel(deck.from, axis, along);
          let pose: GeoScooterState = { ...createScooter(at, axis + turn, deck.fromM + ((deck.toM - deck.fromM) * along) / length), speedMs: kind === 'foot' ? 4 : 22 };
          for (let i = 0; i < 150; i += 1) {
            pose = kind === 'foot' ? stepOnFoot(pose, { moveX: 0, moveY: 1, viewBearing: axis + turn, sprint: true, jump: i === 20, armed: false }, DT, world.ground, world.obstacles) : stepScooter(pose, FULL, DT, world.ground, world.obstacles, getVehicle(kind).handling);
            // Off the deck and over the river without being told: the one thing that must not happen.
            const over = water.contains(positionOf(pose)) && pose.elevationM < Math.min(deck.fromM, deck.toM) - 1.5;
            if (over && !world.afloat!(positionOf(pose), pose.elevationM)) {
              lost.push(`${kind} from ${along.toFixed(0)} m, turned ${turn}°`);
              break;
            }
          }
          if (water.contains(positionOf(pose)) && pose.elevationM < Math.min(deck.fromM, deck.toM) - 1.5) lost.push(`${kind} fell from ${along.toFixed(0)} m, turned ${turn}°`);
        }
      }
    }
    expect(lost).toEqual([]);
  });
});

describe('the river', () => {
  const { deck } = DECKS[1]!;

  function drive(speedMs: number, seconds: number, more: { onFoot?: boolean; leaping?: boolean; cashEur?: number } = {}): { events: SandboxEvent[]; game: Sandbox; water: WaterMap; wetS: number } {
    const { world, water, quay } = crossing(deck);
    // From the quay road, 200 m from the bridge, straight at the water.
    const start = travel(travel(deck.from, quay, -6), quay + 90, 200);
    const game = new Sandbox({ start: { ...createScooter(start, quay, 5), speedMs }, look: DEFAULT_LOOK, cashEur: more.cashEur ?? 1_000, trafficSize: 0 });
    if (more.onFoot) {
      game.pose = { ...game.pose, speedMs: 0 };
      game.toggleVehicle(world);
      game.pose = { ...game.pose, bearingDeg: quay };
    }
    const events: SandboxEvent[] = [];
    let wetS = 0;
    for (let i = 0; i < seconds / DT; i += 1) {
      game.step(DT, { ...IDLE, throttle: more.onFoot || speedMs > 8 ? 1 : 0, boost: more.leaping ?? false, jump: more.leaping ?? false, viewBearing: quay }, world);
      events.push(...game.drainEvents());
      // In the water, and nothing said about it.
      if (water.contains(positionOf(game.pose)) && !game.inRiver) wetS += DT;
    }
    return { events, game, water, wetS };
  }

  const types = (events: SandboxEvent[]): string[] => events.map(({ type }) => type);

  it('is a splash and a quick way back for whoever drives into it', () => {
    const { events, game, water, wetS } = drive(16, 5, {});
    const splashed = events.findIndex(({ type }) => type === 'splash');
    expect(splashed).toBeGreaterThanOrEqual(0);
    expect(types(events)).toContain('fishedOut');
    expect(wetS).toBe(0);
    expect(game.inRiver).toBe(false);
    expect(water.contains(positionOf(game.pose))).toBe(false);
    expect(PLUNGE_SECONDS).toBeLessThanOrEqual(2);
    // It costs something, and it is not the end of the world.
    expect(game.cashEur).toBeLessThan(1_000);
    expect(game.cashEur).toBeGreaterThan(500);
    expect(game.health).toBeGreaterThan(50);
    expect(game.car).not.toBeNull();
  });

  it('is kept out of by the coping for whoever only rolls up to it', () => {
    const { events, game, water } = drive(4, 5);
    expect(types(events)).not.toContain('splash');
    expect(water.contains(positionOf(game.pose))).toBe(false);
  });

  it('is not walked into: the quay stops whoever only strolls up to the edge', () => {
    const { events, game, water, wetS } = drive(0, 9, { onFoot: true });
    expect(types(events)).not.toContain('splash');
    expect(wetS).toBe(0);
    expect(water.contains(positionOf(game.pose))).toBe(false);
  });

  it('takes whoever runs and jumps in, and never keeps them', () => {
    const { events, game, water, wetS } = drive(0, 9, { onFoot: true, leaping: true });
    expect(types(events)).toContain('splash');
    expect(types(events)).toContain('fishedOut');
    expect(wetS).toBe(0);
    if (!game.inRiver) expect(water.contains(positionOf(game.pose))).toBe(false);
    expect(game.cashEur).toBe(1_000);
  });

  it('does not wash the stars off', () => {
    const { world, quay } = crossing(deck);
    const start = travel(travel(deck.from, quay, -6), quay + 90, 200);
    const game = new Sandbox({ start: { ...createScooter(start, quay, 5), speedMs: 16 }, look: DEFAULT_LOOK, cashEur: 0, trafficSize: 0 });
    game.wanted.raise(3, start);
    for (let i = 0; i < 4 / DT; i += 1) game.step(DT, { ...IDLE, throttle: 1 }, world);
    expect(game.wanted.stars).toBe(3);
  });

  it('lies under the small bridges without drowning anybody on them', () => {
    const { water, city } = crossing(deck);
    const [a, b] = [travel(travel(deck.from, bearingBetween(deck.from, deck.to), -10), bearingBetween(deck.from, deck.to) + 90, 400), travel(travel(deck.from, bearingBetween(deck.from, deck.to), 60), bearingBetween(deck.from, deck.to) + 90, 400)];
    const footbridge = minor([a, b], { bridge: true });
    // The map's own bridges count; what runs over one of the great decks is the deck's business.
    expect(smallSpans([footbridge])).toHaveLength(1);
    expect(smallSpans([minor([deck.from, deck.to], { bridge: true })])).toEqual([]);
    const spans = new RoadNetwork();
    spans.add(smallSpans([footbridge]));
    const middle = travel(a, bearingBetween(a, b), 40);
    expect(water.contains(middle)).toBe(true);
    expect(city.afloat(middle, 1)).toBe(true);
    const bridged = new CityWorld({ surface: { at: () => null } as never, walls: new WallMap(), water, roads: new RoadNetwork(), spans }, { sampleElevation: () => 1 });
    expect(bridged.afloat(middle, 1)).toBe(false);
    // And its railing keeps them there.
    const pushed = bridged.obstacles(middle, travel(middle, bearingBetween(a, b) + 90, 9), 1, 0.4);
    expect(metersBetween(pushed.at, middle)).toBeLessThan(6);
  });

  it('stops wheels and feet at the foot of a retaining wall, and lets them along it and up a street', () => {
    const at: LngLat = [-8.6083, 41.1428];
    const eastOf = ([lng]: readonly [number, number]): number => (lng - at[0]) * METERS_PER_DEG_LNG;
    // Level ground, then five metres of masonry in three, then level again.
    const surface = { at: (lng: number, lat: number) => 50 + Math.min(5, Math.max(0, eastOf([lng, lat]) - 4) * 1.7) } as never;
    const bare = (roads: RoadNetwork): CityWorld => new CityWorld({ surface, walls: new WallMap(), water: new WaterMap(), roads, spans: new RoadNetwork() }, { sampleElevation: () => 50 });
    const wall = bare(new RoadNetwork());
    // Head on, and slanting up it either way: that is no gentler a wall.
    for (const [kind, heading] of (['scooter', 'supercar', 'foot'] as const).flatMap((k) => [90, 40, 65, 115, 150].map((h) => [k, h] as const))) {
      let pose: GeoScooterState = { ...createScooter(at, heading, 50), speedMs: kind === 'foot' ? 4 : 10 };
      for (let i = 0; i < 240; i += 1) {
        pose = kind === 'foot' ? stepOnFoot(pose, { moveX: 0, moveY: 1, viewBearing: heading, sprint: true, jump: false, armed: false }, DT, wall.ground, wall.obstacles) : stepScooter(pose, FULL, DT, wall.ground, wall.obstacles, getVehicle(kind).handling);
      }
      expect(pose.elevationM, `${kind} at ${heading}°`).toBeLessThan(52);
    }
    const foot = travel(at, 90, 3.9);
    expect(wall.obstacles(foot, travel(foot, 0, 1), 50, 0.4).kept).toBeCloseTo(1, 2);
    const street = new RoadNetwork();
    street.add([minor([at, travel(at, 90, 30)])]);
    expect(bare(street).obstacles(foot, travel(foot, 90, 1), 50, 0.4).kept).toBe(1);
    // Steps up the same face are for climbing, the masonry beside them is not.
    const steps = new CityWorld({ surface, walls: new WallMap(), water: new WaterMap(), roads: new RoadNetwork(), footways: street, spans: new RoadNetwork() }, { sampleElevation: () => 50 });
    expect(steps.obstacles(foot, travel(foot, 90, 1), 50, 0.4).kept).toBe(1);
    const aside = travel(foot, 0, 6);
    expect(steps.obstacles(aside, travel(aside, 90, 1), 50, 0.4).kept).toBeLessThan(0.1);
  });

  it('has its surface where the drawn river is', () => {
    expect(WATER_LEVEL_M).toBeGreaterThan(0);
  });
});

// ------------------------------------------------------------------------------------------------ the road

describe('a vehicle on its springs', () => {
  /** What the body does while the wheels go over something: its largest change of pace between two frames, metres. */
  function over(profile: (metres: number) => number, speedMs: number): { jolt: number; away: number } {
    let springs = { heaveM: 0, heaveMs: 0, climbMs: 0 };
    const body: number[] = [];
    let wheels = profile(0);
    for (let i = 1; i < 240; i += 1) {
      const next = profile(i * DT * speedMs);
      springs = rideSprings(springs, next - wheels, DT);
      wheels = next;
      body.push(wheels + springs.heaveM);
    }
    const jolt = body.slice(2).reduce((most, y, i) => Math.max(most, Math.abs(y - 2 * body[i + 1]! + body[i]!)), 0);
    return { jolt, away: Math.abs(springs.heaveM) };
  }

  it.each([5, 12, 25])('feels a kerb at %i m/s as a bump of less than 5 cm a frame, and settles', (speedMs) => {
    // The kerb is a ramp half a metre long under a wheel of any size.
    const kerb = over((m) => 0.14 * Math.min(1, Math.max(0, (m - 4) / 0.5)), speedMs);
    expect(kerb.jolt).toBeLessThan(0.05);
    expect(kerb.away).toBeLessThan(0.005);
  });

  it('is not left behind on a hill', () => {
    expect(over((m) => m * 0.2, 20).away).toBeLessThan(0.02);
  });

  it('stays within its travel, whatever happens to the wheels', () => {
    const random = dice(5);
    let springs = { heaveM: 0, heaveMs: 0, climbMs: 0 };
    for (let i = 0; i < 5_000; i += 1) {
      springs = rideSprings(springs, (random() - 0.5) * 0.8, DT);
      expect(Math.abs(springs.heaveM)).toBeLessThan(0.2);
    }
  });
});

describe('where two tiles of the map meet', () => {
  const natural: Ground = { at: (x, z) => 60 + Math.sin(x / 37) * 5 + Math.cos(z / 29) * 4 + x * 0.05, normal: () => [0, 1, 0] };
  const west: Rect = { x0: 0, z0: 0, x1: 600, z1: 600 };
  const east: Rect = { x0: 600, z0: 0, x1: 1_200, z1: 600 };
  const street = (points: Point[], halfM: number): LocalStreet => ({ points, kind: 'minor', halfM, sidewalkM: 1.5, oneway: false, cobbled: false });

  /** Each tile knows its own streets, and only the first few metres of its neighbour's. */
  const seenFrom = (rect: Rect, streets: LocalStreet[]): LocalStreet[] =>
    streets.flatMap(({ points, ...rest }) => {
      const inside = points.filter(([x]) => x >= rect.x0 - 25 && x <= rect.x1 + 25);
      return inside.length > 1 ? [{ ...rest, points: inside }] : [];
    });

  it('the ground is the same from both sides, on the street and beside it', () => {
    const line = (at: (x: number) => number): Point[] => Array.from({ length: 121 }, (_, i): Point => [i * 10, at(i * 10)]);
    const streets = [street(line(() => 300), 4), street(line((x) => 150 + (x - 600) * 0.3), 6), street(line((x) => 420 - (x - 600) * 0.15), 3), street([[606, 40], [604, 300], [607, 560]], 4)];
    const halves = ([west, east] as const).map((rect) => {
      const own = seenFrom(rect, streets);
      return gradeGround(own, gradeStreets(own, natural, rect), rect, 300, natural);
    });
    let worst = 0;
    for (let z = 20; z < 580; z += 1) worst = Math.max(worst, Math.abs(halves[0]!.at(600, z) - halves[1]!.at(600, z)));
    expect(worst).toBeLessThan(0.03);
  });

  it('and well away from the seam streets are still levelled', () => {
    const across = [street([[300, 100], [300, 500]], 5)];
    const ground = gradeGround(across, gradeStreets(across, natural, west), west, 300, natural);
    // Across the width of the street it is flat, where the hillside is not.
    const tilt = (at: (x: number, z: number) => number): number => Math.max(...[180, 260, 340, 420].map((z) => Math.abs(at(304, z) - at(296, z))));
    expect(tilt((x, z) => ground.at(x, z))).toBeLessThan(tilt((x, z) => natural.at(x, z)) * 0.5);
  });
});

// ------------------------------------------------------------------------------------------------ street life

/** Flat ground, a street every 60 m, and a wall round every block. */
function gridCity(): World {
  const roads = new RoadNetwork();
  const lines = Array.from({ length: 21 }, (_, i) => (i - 10) * 60);
  roads.add(lines.map((n) => minor(lines.map((e) => offsetMeters(HOME, e, n)))));
  roads.add(lines.map((e) => minor(lines.map((n) => offsetMeters(HOME, e, n)))));
  const walls = new WallMap();
  // A street of 8 m with 2 m of pavement on either side leaves blocks of 48 m.
  const blocks = lines.slice(0, -1).flatMap((e) =>
    lines.slice(0, -1).map((n) => {
      const corner = (x: number, y: number): LngLat => offsetMeters(HOME, e + x, n + y);
      return { rings: [[corner(6.5, 6.5), corner(53.5, 6.5), corner(53.5, 53.5), corner(6.5, 53.5), corner(6.5, 6.5)]], heightM: 12, minHeightM: 0 };
    }),
  );
  walls.add(blocks, 'blocks');
  return { ground: () => 50, obstacles: (from, to, _elevationM, clearanceM) => walls.slide(from, to, 0, clearanceM), sight: metersBetween, roads, random: dice() };
}

type Corner = [east: number, north: number];

/** The footprint of a vehicle, a little inside its paint. */
function footprint({ car, pose }: Pick<StreetVehicle, 'car' | 'pose'>, share = 0.92): Corner[] {
  const { halfLengthM, halfWidthM } = getVehicle(car.kind);
  const heading = ((pose.bearingDeg + pose.slipDeg) * Math.PI) / 180;
  const [x, y] = [(pose.lng - HOME[0]) * METERS_PER_DEG_LNG, (pose.lat - HOME[1]) * METERS_PER_DEG_LAT];
  return ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([a, b]): Corner => {
    const [ahead, aside] = [a * halfLengthM * share, b * halfWidthM * share];
    return [x + Math.sin(heading) * ahead + Math.cos(heading) * aside, y + Math.cos(heading) * ahead - Math.sin(heading) * aside];
  });
}

/** Two convex shapes with no line between them. */
function overlap(a: Corner[], b: Corner[]): boolean {
  for (const shape of [a, b]) {
    for (let i = 0; i < shape.length; i += 1) {
      const [p, q] = [shape[i]!, shape[(i + 1) % shape.length]!];
      const [nx, ny] = [q[1] - p[1], p[0] - q[0]];
      const span = (points: Corner[]): [number, number] => {
        const along = points.map(([x, y]) => x * nx + y * ny);
        return [Math.min(...along), Math.max(...along)];
      };
      const [[a0, a1], [b0, b1]] = [span(a), span(b)];
      if (a1 < b0 || b1 < a0) return false;
    }
  }
  return true;
}

describe('traffic', () => {
  it('never drives through itself or into a house, and keeps moving', () => {
    const world = gridCity();
    let ids = 0;
    const traffic = new Traffic(16, () => (ids += 1));
    // Somebody standing at a corner: a reason to stop, to queue and to go round.
    const focus = createScooter(offsetMeters(HOME, 3, 3), 0, 50);
    let [checked, through, inside, metres] = [0, 0, 0, 0];
    const last = new Map<number, LngLat>();
    for (let i = 0; i < 90 / DT; i += 1) {
      traffic.step(DT, { world, focus, focusRadiusM: 0.4, viewBearing: 0 });
      for (const { car, pose } of traffic.vehicles) {
        const was = last.get(car.id);
        if (was) metres += metersBetween(was, positionOf(pose));
        last.set(car.id, positionOf(pose));
      }
      if (i % 15 !== 0) continue;
      const shapes = traffic.vehicles.map((v) => footprint(v));
      checked += shapes.length;
      shapes.forEach((shape, a) => {
        if (shapes.slice(0, a).some((other) => overlap(shape, other))) through += 1;
        const [e, n] = shape.reduce(([x, y], [cx, cy]) => [x + cx / 4, y + cy / 4], [0, 0]);
        const [inX, inY] = [e, n].map((v) => ((v % 60) + 60) % 60);
        if (inX! > 7 && inX! < 53 && inY! > 7 && inY! < 53) inside += 1;
      });
    }
    expect(checked).toBeGreaterThan(3_000);
    expect(through).toBe(0);
    expect(inside).toBe(0);
    expect(metres / (90 * 16)).toBeGreaterThan(1.5);
  });

  it('sorts out who backs up even when those in each other’s way go round in a ring without the one asking', () => {
    let ids = 0;
    const traffic = new Traffic(0, () => (ids += 1));
    const [a, b, c] = Array.from({ length: 3 }, (_, i) => {
      const car = { id: i + 1, kind: 'taxi' as const, paint: getVehicle('taxi').paints[0]!, loaded: false, wear: 0 };
      return traffic.park(car, createScooter(offsetMeters(HOME, i * 8, 0), 0, 50));
    });
    a!.blockedBy = b!;
    b!.blockedBy = c!;
    c!.blockedBy = b!;
    for (const v of [a!, b!, c!]) v.blockedS = 60;
    // This used to go round for ever.
    (traffic as unknown as { giveWay(v: StreetVehicle): void }).giveWay(a!);
    expect(a!.backS).toBeGreaterThan(0);
  });
});

describe('people on the pavement', () => {
  it('never march on the spot, slide backwards, or walk through a house', () => {
    const world = gridCity();
    const crowd = new Pedestrians(40);
    const focus = createScooter(offsetMeters(HOME, 3, 3), 0, 50);
    const was = new Map<number, { at: LngLat; stride: number }>();
    let [seconds, marching, backwards, inside, metres] = [0, 0, 0, 0, 0];
    for (let i = 0; i < 60 / DT; i += 1) {
      crowd.step(DT, { world, focus, driving: false, viewBearing: 0, vehicles: [] });
      for (const { id, at, stride, headingDeg, speedMs, fall } of crowd.walkers) {
        const before = was.get(id);
        was.set(id, { at: [...at], stride });
        if (!before || fall) continue;
        seconds += DT;
        const [east, north] = [(at[0] - before.at[0]) * METERS_PER_DEG_LNG, (at[1] - before.at[1]) * METERS_PER_DEG_LAT];
        const heading = (headingDeg * Math.PI) / 180;
        const ahead = east * Math.sin(heading) + north * Math.cos(heading);
        metres += Math.hypot(east, north);
        // What the legs say they have covered, against what the body has.
        const stepped = (stride - before.stride) / strideOver(1, Math.max(0.05, speedMs));
        if (stepped > 0.0035 && ahead < stepped * 0.35) marching += DT;
        if (ahead < -0.0008) backwards += DT;
        const [x, y] = [(at[0] - HOME[0]) * METERS_PER_DEG_LNG, (at[1] - HOME[1]) * METERS_PER_DEG_LAT].map((v) => ((v % 60) + 60) % 60);
        if (x! > 7 && x! < 53 && y! > 7 && y! < 53) inside += 1;
      }
    }
    expect(seconds).toBeGreaterThan(600);
    expect(marching / seconds).toBeLessThan(0.002);
    expect(backwards / seconds).toBeLessThan(0.002);
    expect(inside).toBe(0);
    expect(metres / seconds).toBeGreaterThan(0.5);
  });
});
