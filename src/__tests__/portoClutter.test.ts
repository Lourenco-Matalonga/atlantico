/** What stands on the pavements besides lamps and trees: bollards, bins, pillar boxes, café tables, and washing overhead. */
import { describe, expect, it } from 'vitest';
import { buildChunk, hangLaundry, prepareTile } from '../games/porto/chunkBuilder';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, metersBetween } from '../games/porto/geoPhysics';
import { gradeStreets } from '../games/porto/grading';
import { CHUNKS, levelled, tileFrame, toLocalTile, type Ground } from '../games/porto/localTile';
import { ROAD_SPECS, emptyTile, isOldTown, type CityTile } from '../games/porto/osmTiles';
import type { RoadKind, Street } from '../games/porto/roads';
import { CLUTTER, CLUTTER_BODY, CLUTTER_ROW, polesOf } from '../games/porto/streetFurniture';
import type { LngLat } from '../games/porto/types';

/** The tile the Ribeira and the cathedral hill lie in. */
const ID = { x: 7799, y: 6134 };
const { origin, widthM } = tileFrame(ID);
/** Rua das Flores, give or take: the middle of the old town. */
const HERE: LngLat = [-8.6142, 41.1432];
const FLAT: Ground = { at: () => 30, normal: () => [0, 1, 0] };
const shift = ([lng, lat]: LngLat, eastM: number, northM: number): LngLat => [lng + eastM / METERS_PER_DEG_LNG, lat + northM / METERS_PER_DEG_LAT];
const street = (kind: RoadKind, from: LngLat, to: LngLat): Street => ({ path: [from, to], kind, oneway: false, bridge: false, widthM: ROAD_SPECS[kind].widthM, speedMs: 8 });

/** A wide street running east, three old lanes running north off it, a pedestrian street, and three places that serve. */
const CITY: CityTile = {
  ...emptyTile(),
  streets: [
    street('primary', shift(HERE, -100, 0), shift(HERE, 100, 0)),
    street('minor', shift(HERE, -70, 12), shift(HERE, -70, 100)),
    street('minor', shift(HERE, -20, 12), shift(HERE, -20, 100)),
    street('tertiary', shift(HERE, 40, 12), shift(HERE, 40, 100)),
    street('minor', shift(HERE, 80, 12), shift(HERE, 80, 100)),
  ],
  paths: [{ path: [shift(HERE, -90, -40), shift(HERE, 90, -40)], widthM: 5.5, steps: false }],
  shops: [
    { at: shift(HERE, -40, 11), name: 'Café Progresso', kind: 'cafe' },
    { at: shift(HERE, 10, -45.5), name: 'Pastelaria Flor', kind: 'bakery' },
    { at: shift(HERE, 60, 11), name: 'Farmácia Central', kind: 'pharmacy' },
  ],
};
const tile = prepareTile(toLocalTile(ID, CITY));
const profiles = gradeStreets(levelled(tile), FLAT, { x0: 0, z0: 0, x1: tile.widthM, z1: tile.depthM });
const local = ([lng, lat]: LngLat): [number, number] => [(lng - origin[0]) * METERS_PER_DEG_LNG, (origin[1] - lat) * METERS_PER_DEG_LAT];
const side = widthM / CHUNKS;
const [hx, hz] = local(HERE);
/** Every chunk the little town touches, built as the worker builds it. */
const chunks = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => buildChunk(tile, Math.floor(hx / side) + dx, Math.floor(hz / side) + dz, FLAT, profiles, { cells: 64, coverSize: 64 })));
const rows = chunks.flatMap(({ clutter }) => Array.from({ length: clutter.length / CLUTTER_ROW }, (_, i) => Array.from(clutter.subarray(i * CLUTTER_ROW, (i + 1) * CLUTTER_ROW)) as [number, number, number, number, number, number]));
const of = (kind: number): typeof rows => rows.filter((row) => row[4] === kind);
const fromStreet = (x: number, z: number, line: number): number => Math.abs(line === 0 ? z - hz : x - (hx + line));

describe('the pavements of a little town', () => {
  it('is in the old town, as the test means it to be', () => {
    expect(isOldTown(HERE)).toBe(true);
    expect(tile.streets.filter(({ cobbled }) => cobbled).length).toBe(4);
  });

  it('stands granite bollards along the kerb of an old lane, a stride apart', () => {
    const bollards = of(CLUTTER.bollard);
    expect(bollards.length).toBeGreaterThan(8);
    for (const [x, y, z] of bollards) {
      const lane = [-70, -20, 40, 80].map((line) => ({ line, off: fromStreet(x, z, line) })).sort((a, b) => a.off - b.off)[0]!;
      const halfM = ROAD_SPECS[lane.line === 40 ? 'tertiary' : 'minor'].widthM / 2;
      // On the pavement, hard by the kerb.
      expect(lane.off).toBeGreaterThan(halfM + 0.15);
      expect(lane.off).toBeLessThan(halfM + 0.45);
      expect(y).toBeGreaterThan(30);
      expect(y).toBeLessThan(30.3);
    }
    // All the bollards of a lane are on one side of it.
    for (const line of [-70, -20, 40, 80]) {
      const sides = new Set(bollards.filter(([x, , z]) => fromStreet(x, z, line) < 6).map(([x]) => Math.sign(x - (hx + line))));
      expect(sides.size).toBeLessThanOrEqual(1);
    }
  });

  it('puts a litter bin on a pavement wide enough to walk past it, never in the road', () => {
    const bins = of(CLUTTER.bin);
    expect(bins.length).toBeGreaterThan(2);
    for (const [x, , z] of bins) {
      const off = Math.min(fromStreet(x, z, 0) - ROAD_SPECS.primary.widthM / 2, ...[-70, -20, 80].map((line) => fromStreet(x, z, line) - ROAD_SPECS.minor.widthM / 2), fromStreet(x, z, 40) - ROAD_SPECS.tertiary.widthM / 2);
      expect(off).toBeGreaterThan(0.3);
      expect(off).toBeLessThan(1);
    }
  });

  it('sets café tables out in front of a café and a pastelaria, and none in front of a chemist', () => {
    const tables = of(CLUTTER.table);
    expect(tables.length).toBeGreaterThanOrEqual(4);
    const door = (name: string): [number, number] => local(CITY.shops.find((shop) => shop.name === name)!.at);
    const near = (name: string): number => tables.filter(([x, , z]) => Math.hypot(x - door(name)[0], z - door(name)[1]) < 12).length;
    expect(near('Café Progresso')).toBeGreaterThanOrEqual(2);
    expect(near('Pastelaria Flor')).toBeGreaterThanOrEqual(2);
    expect(near('Farmácia Central')).toBe(0);
    for (const [x, , z] of tables) {
      // On the pavement of the wide street, clear of its kerb; or on the pedestrian street.
      const onPavement = fromStreet(x, z, 0) > ROAD_SPECS.primary.widthM / 2 + 0.9 && fromStreet(x, z, 0) < ROAD_SPECS.primary.widthM / 2 + ROAD_SPECS.primary.sidewalkM;
      const onWalk = Math.abs(z - (hz + 40)) < 2.75;
      expect(onPavement || onWalk).toBe(true);
    }
    // No two tables stand in each other's chairs.
    tables.forEach((a, i) => tables.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeGreaterThan(2)));
  });

  it('lays every piece of it once, in the chunk it stands in', () => {
    const seen = new Set(rows.map(([x, , z, , kind]) => `${kind}:${x.toFixed(2)}:${z.toFixed(2)}`));
    expect(seen.size).toBe(rows.length);
  });

  it('is in the way of a bumper: every bollard, bin and table is a pillar to run into', () => {
    for (const chunk of chunks) {
      const solid = Array.from({ length: chunk.clutter.length / CLUTTER_ROW }, (_, i) => chunk.clutter[i * CLUTTER_ROW + 4]!).filter((kind) => kind in CLUTTER_BODY).length;
      const before = polesOf({ ...chunk, clutter: new Float32Array() }, origin).length;
      const poles = polesOf(chunk, origin);
      expect(poles.length - before).toBe(solid);
    }
    const poles = polesOf({ trees: new Float32Array(), lamps: new Float32Array(), signals: new Float32Array(), posts: new Float32Array(), clutter: new Float32Array([hx, 30, hz, 0, CLUTTER.postbox, 0.5, hx + 5, 30, hz, 0, CLUTTER.laundry, 0.5]) }, origin);
    expect(poles.length).toBe(1);
    expect(metersBetween(poles[0]!.at, HERE)).toBeLessThan(0.05);
    expect(poles[0]!.radiusM).toBe(CLUTTER_BODY[CLUTTER.postbox]!.radiusM);
  });
});

describe('washing', () => {
  /** A balcony every two metres along a wall, on four floors. */
  const balconies = (at: LngLat): number[] => {
    const [x, z] = local(at);
    return Array.from({ length: 200 }, (_, i) => [x + (i % 50) * 2, 30 + 3.2 + Math.floor(i / 50) * 3.1, z, 0, 1.2]).flat();
  };

  it('hangs from one balcony in five of the old town, and from none on the first floor', () => {
    const lines = hangLaundry(balconies(HERE), tile, FLAT);
    const count = lines.length / CLUTTER_ROW;
    expect(count).toBeGreaterThan(12);
    expect(count).toBeLessThan(50);
    for (let row = 0; row < lines.length; row += CLUTTER_ROW) {
      expect(lines[row + 1]! - 30).toBeGreaterThan(4.5);
      expect(lines[row + 4]).toBe(CLUTTER.laundry);
      expect(lines[row + 5]).toBeGreaterThanOrEqual(0);
      expect(lines[row + 5]).toBeLessThan(1);
    }
    expect(hangLaundry(balconies(HERE), tile, FLAT)).toEqual(lines);
  });

  it('hangs nowhere outside the old town', () => {
    // Boavista: wide, modern, and too proud for it.
    const boavista: LngLat = [-8.632, 41.1445];
    expect(isOldTown(boavista)).toBe(false);
    expect(hangLaundry(balconies(boavista), tile, FLAT)).toEqual([]);
  });
});
