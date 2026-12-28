/**
 * Rua de Sobre-o-Douro on its ledge: levelled along its own line, on the real ground of the place, with Rua da
 * Restauração beside it left exactly where it was.
 */
import { readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bilinear } from '../games/porto/demLoader';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from '../games/porto/geoPhysics';
import { gradeStreets, type Pin, type Profile } from '../games/porto/grading';
import { LEDGES, ON_LEDGE_M, SOBRE_O_DOURO, ledgeLength, ledgePin, nearestOnLedge } from '../games/porto/ledges';
import { streetPins, tileFrame, type Ground, type LocalStreet, type Point } from '../games/porto/localTile';
import type { RoadKind } from '../games/porto/roads';

interface Fixture {
  origin: [number, number];
  stepM: [number, number];
  first: [number, number];
  across: number;
  heights: number[];
  streets: { name: string; kind: RoadKind; halfM: number; sidewalkM: number; cobbled: boolean; line: [number, number][] }[];
}

const FIXTURE = JSON.parse(readFileSync(new URL('./fixtures/portoSobreDouro.json', import.meta.url), 'utf8')) as Fixture;
/** The tile the fixture was cut from: its north edge is the seam the lane runs beside. */
const TILE = { x: 7799, y: 6134 };
const { origin, widthM, depthM } = tileFrame(TILE);
const local = ([lng, lat]: readonly [number, number]): Point => [(lng - origin[0]) * METERS_PER_DEG_LNG, (origin[1] - lat) * METERS_PER_DEG_LAT];

/** The bare ground of the place, as the terrain lattice has it. */
const BARE: Ground = {
  at(x, z) {
    const { stepM, first, across, heights } = FIXTURE;
    return bilinear(heights, across, heights.length / across, x / stepM[0] - first[0], z / stepM[1] - first[1]);
  },
  normal: () => [0, 1, 0],
};

const STREETS: LocalStreet[] = FIXTURE.streets.map(({ kind, halfM, sidewalkM, cobbled, line }) => ({ points: line.map(local), kind, halfM, sidewalkM, oneway: false, cobbled }));
const street = (name: string): number => {
  const index = FIXTURE.streets.findIndex((entry) => entry.name === name);
  if (index < 0) throw new Error(`The fixture has no ${name}`);
  return index;
};
const LANE = street('Rua de Sobre-o-Douro');
const ROAD = street('Rua da Restauração');
const BOUNDS = { x0: 0, z0: 0, x1: widthM, z1: depthM };
const grade = (pin?: Pin): Profile[] => gradeStreets(STREETS, BARE, BOUNDS, pin);
const BEFORE = grade();
const AFTER = grade(streetPins(TILE));

/** The steepest climb between two neighbouring points of a street, as a ratio. */
function steepest({ points, levels }: Profile): { grade: number; atM: number } {
  let worst = { grade: 0, atM: 0 };
  let travelled = 0;
  for (let i = 1; i < points.length; i += 1) {
    const run = Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]);
    travelled += run;
    const climb = Math.abs(levels[i]! - levels[i - 1]!) / run;
    if (run > 1 && climb > worst.grade) worst = { grade: climb, atM: travelled };
  }
  return worst;
}

describe('the fixture', () => {
  it('is the real place: the lane beside the seam of its tile, the road a kerb’s width north of it', () => {
    expect(FIXTURE.origin[0]).toBeCloseTo(origin[0], 9);
    expect(FIXTURE.origin[1]).toBeCloseTo(origin[1], 9);
    const lane = STREETS[LANE]!.points;
    // It runs within the band beside the seam where streets are left on the bare ground.
    expect(Math.min(...lane.map(([, z]) => z))).toBeLessThan(18);
    expect(Math.min(...lane.map(([, z]) => z))).toBeGreaterThan(0);
    // The fixture's line is the ledge's own.
    FIXTURE.streets[LANE]!.line.forEach(([lng, lat], i) => {
      expect(lng).toBeCloseTo(SOBRE_O_DOURO.line[i]![0], 5);
      expect(lat).toBeCloseTo(SOBRE_O_DOURO.line[i]![1], 5);
    });
    const [from, to] = STREETS[ROAD]!.points as [Point, Point];
    expect(Math.hypot(to[0] - from[0], to[1] - from[1])).toBeGreaterThan(200);
    // Somewhere along it the two are no further apart than their kerbs and a pavement.
    const apart = Math.min(...lane.map(([x, z]) => Math.abs((to[0] - from[0]) * (from[1] - z) - (from[0] - x) * (to[1] - from[1])) / Math.hypot(to[0] - from[0], to[1] - from[1])));
    expect(apart).toBeLessThan(16);
  });
});

describe('Rua de Sobre-o-Douro', () => {
  it('was a wall: on the bare ground it climbs one in two', () => {
    const { grade: worst } = steepest(BEFORE[LANE]!);
    expect(worst).toBeGreaterThan(0.45);
  });

  it('is a lane again: nowhere steeper than one in six', () => {
    const { grade: worst, atM } = steepest(AFTER[LANE]!);
    expect(worst, `steepest at ${atM.toFixed(0)} m`).toBeLessThan(0.17);
  });

  it('climbs steadily to its brow and comes steadily down, with no step and no pit', () => {
    const { levels } = AFTER[LANE]!;
    const brow = levels.indexOf(Math.max(...levels));
    expect(levels[brow]).toBeGreaterThan(24);
    expect(levels[brow]).toBeLessThan(28);
    // Past the first few metres, where it leaves the road, it never loses more than a hand's breadth on the way up…
    for (let i = 6; i <= brow; i += 1) expect(levels[i]! - levels[i - 1]!, `up, point ${i}`).toBeGreaterThan(-0.1);
    // …nor gains it on the way down.
    for (let i = brow + 1; i < levels.length; i += 1) expect(levels[i]! - levels[i - 1]!, `down, point ${i}`).toBeLessThan(0.1);
  });

  it('still starts on the road it leaves and ends on the lanes it meets', () => {
    const [before, after] = [BEFORE[LANE]!.levels, AFTER[LANE]!.levels];
    expect(Math.abs(after[0]! - before[0]!)).toBeLessThan(0.3);
    // Its far end settles with the lanes it meets there, a step or two lower now that nothing drags it up the wall.
    expect(Math.abs(after.at(-1)! - before.at(-1)!)).toBeLessThan(2.5);
    // The lanes that meet its far end share that end with it, as before.
    for (const name of ['steps down to Monchique', 'lane up to the Bandeirinha']) {
      const other = AFTER[street(name)]!;
      const end = AFTER[LANE]!.points.at(-1)!;
      const shared = other.points.findIndex(([x, z]) => Math.hypot(x - end[0], z - end[1]) < 1.2);
      expect(shared, name).toBeGreaterThanOrEqual(0);
      expect(other.levels[shared]).toBeCloseTo(after.at(-1)!, 3);
    }
  });

  it('cuts and fills no deeper than a street may', () => {
    const { points, levels } = AFTER[LANE]!;
    points.forEach(([x, z], i) => expect(Math.abs(levels[i]! - BARE.at(x, z)), `point ${i}`).toBeLessThan(14));
  });
});

describe('Rua da Restauração', () => {
  it('is where it was, to the centimetre, everywhere past the corner the lane leaves it at', () => {
    const [before, after] = [BEFORE[ROAD]!, AFTER[ROAD]!];
    expect(after.points).toEqual(before.points);
    const corner = STREETS[LANE]!.points[0]!;
    after.points.forEach(([x, z], i) => {
      const off = Math.hypot(x - corner[0], z - corner[1]);
      expect(Math.abs(after.levels[i]! - before.levels[i]!), `point ${i}, ${off.toFixed(0)} m from the corner`).toBeLessThan(off > 30 ? 0.01 : 0.15);
    });
  });

  it('is no steeper anywhere than it was', () => {
    expect(steepest(AFTER[ROAD]!).grade).toBeLessThanOrEqual(steepest(BEFORE[ROAD]!).grade + 1e-6);
  });

  it('has no point of its own on the ledge', () => {
    const [from, to] = FIXTURE.streets[ROAD]!.line as [[number, number], [number, number]];
    for (let t = 0.04; t <= 1; t += 0.01) expect(ledgePin(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t), `${(t * 100).toFixed(0)}% along`).toBeNull();
  });
});

describe('a ledge', () => {
  it('holds a point on its line to the height the line has there, fully along it and not at all at its ends', () => {
    const length = ledgeLength(SOBRE_O_DOURO);
    expect(length).toBeGreaterThan(240);
    expect(length).toBeLessThan(280);
    const [first, last] = [SOBRE_O_DOURO.line[0]!, SOBRE_O_DOURO.line.at(-1)!];
    expect(ledgePin(first[0], first[1])).toBeNull();
    expect(ledgePin(last[0], last[1])).toBeNull();
    const middle = SOBRE_O_DOURO.line[5]!;
    expect(ledgePin(middle[0], middle[1])).toEqual({ levelM: middle[2], hold: 1 });
    expect(nearestOnLedge(SOBRE_O_DOURO, middle[0], middle[1]).offM).toBeCloseTo(0, 6);
  });

  it('is nowhere steeper along its own line than one in six', () => {
    for (const { name, line } of LEDGES) {
      for (let i = 1; i < line.length; i += 1) {
        const run = Math.hypot((line[i]![0] - line[i - 1]![0]) * METERS_PER_DEG_LNG, (line[i]![1] - line[i - 1]![1]) * METERS_PER_DEG_LAT);
        expect(Math.abs(line[i]![2] - line[i - 1]![2]) / run, `${name}, piece ${i}`).toBeLessThan(0.165);
      }
    }
  });

  it('holds nothing off its line, and never by more than all or to a height the lane does not reach', () => {
    const heights = SOBRE_O_DOURO.line.map(([, , level]) => level);
    fc.assert(
      fc.property(fc.double({ min: -8.6275, max: -8.6225, noNaN: true }), fc.double({ min: 41.1442, max: 41.1462, noNaN: true }), (lng, lat) => {
        const pin = ledgePin(lng, lat);
        const { offM } = nearestOnLedge(SOBRE_O_DOURO, lng, lat);
        if (offM > ON_LEDGE_M) expect(pin).toBeNull();
        if (!pin) return;
        expect(pin.hold).toBeGreaterThan(0);
        expect(pin.hold).toBeLessThanOrEqual(1);
        expect(pin.levelM).toBeGreaterThanOrEqual(Math.min(...heights));
        expect(pin.levelM).toBeLessThanOrEqual(Math.max(...heights));
      }),
    );
  });

  it('means the same to both tiles that see it', () => {
    const north = { x: TILE.x, y: TILE.y - 1 };
    const [here, there] = [streetPins(TILE), streetPins(north)];
    const frame = tileFrame(north);
    for (const [lng, lat] of SOBRE_O_DOURO.line) {
      const mine = here(local([lng, lat]));
      const theirs = there([(lng - frame.origin[0]) * METERS_PER_DEG_LNG, (frame.origin[1] - lat) * METERS_PER_DEG_LAT]);
      if (mine === null) expect(theirs).toBeNull();
      else {
        expect(theirs?.levelM).toBeCloseTo(mine.levelM, 3);
        expect(theirs?.hold).toBeCloseTo(mine.hold, 3);
      }
    }
  });
});
