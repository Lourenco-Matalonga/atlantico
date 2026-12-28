/** Light in the street after dark: which lanterns and shop windows get the few real lights, and where a shop's light falls from. */
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildChunk, prepareTile } from '../games/porto/chunkBuilder';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from '../games/porto/geoPhysics';
import { gradeStreets } from '../games/porto/grading';
import { CHUNKS, levelled, tileFrame, toLocalTile, type Ground } from '../games/porto/localTile';
import { ROAD_SPECS, emptyTile, type CityTile } from '../games/porto/osmTiles';
import { LIGHT_FROM_M, SHOP_LIGHT, STREET_LIGHT, lightNearest, shopLightsAlong, type StreetLight } from '../games/porto/streetLights';
import type { LngLat } from '../games/porto/types';

const source = (distance: number, shop = false): StreetLight => ({ x: distance, y: 4, z: 0, distance, shop });
const anySource = fc.record({ distance: fc.double({ min: 0, max: 70, noNaN: true }), shop: fc.boolean() }).map(({ distance, shop }) => source(distance, shop));

describe('the few real lights of a street', () => {
  it('go to the nearest sources, nearest first, and to none beyond reach', () => {
    const lit = lightNearest([source(30), source(4), source(60), source(12, true), source(20)], 3);
    expect(lit.map(({ source: { distance } }) => distance)).toEqual([4, 12, 20]);
    expect(lightNearest([source(LIGHT_FROM_M + 1), source(90)], 3)).toHaveLength(0);
    expect(lightNearest([], 5)).toHaveLength(0);
  });

  it('burn in full close by, with nothing else waiting for a light', () => {
    for (const { level } of lightNearest([source(3), source(9, true), source(15)], 5)) expect(level).toBe(1);
  });

  it('fade in as a source is approached', () => {
    const levels = [LIGHT_FROM_M, 42, 38, 34, 30].map((distance) => lightNearest([source(distance)], 2)[0]!.level);
    expect(levels[0]).toBe(0);
    expect(levels.at(-1)).toBe(1);
    for (let k = 1; k < levels.length; k += 1) expect(levels[k]!).toBeGreaterThan(levels[k - 1]!);
  });

  it('have faded out of a source before a nearer one takes its light', () => {
    // Six in a row of shops, five lights: the fifth is all but out, with the sixth a hand's breadth behind it.
    const row = [2, 5, 8, 11, 14, 14.1].map((distance) => source(distance, true));
    const lit = lightNearest(row, 5);
    expect(lit).toHaveLength(5);
    expect(lit[0]!.level).toBe(1);
    expect(lit[4]!.level).toBeLessThan(0.01);
  });

  it('never jump: a step by the player changes no source’s light by more than a little', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(anySource, fc.double({ min: -0.05, max: 0.05, noNaN: true })), { maxLength: 24 }), fc.integer({ min: 1, max: 5 }), (moving, count) => {
        const before = moving.map(([light]) => light);
        const after = moving.map(([light, step]) => ({ ...light, distance: Math.max(0, light.distance + step) }));
        const levels = (sources: readonly StreetLight[]): number[] => {
          const lit = lightNearest(sources, count);
          return sources.map((one) => lit.find((entry) => entry.source === one)?.level ?? 0);
        };
        const [was, is] = [levels(before), levels(after)];
        for (let k = 0; k < was.length; k += 1) expect(Math.abs(was[k]! - is[k]!)).toBeLessThan(0.05);
      }),
    );
  });

  it('are never more than there are lights, and never brighter than full', () => {
    fc.assert(
      fc.property(fc.array(anySource, { maxLength: 30 }), fc.integer({ min: 0, max: 5 }), (sources, count) => {
        const lit = lightNearest(sources, count);
        expect(lit.length).toBeLessThanOrEqual(count);
        for (const { source: { distance }, level } of lit) {
          expect(level).toBeGreaterThanOrEqual(0);
          expect(level).toBeLessThanOrEqual(1);
          expect(distance).toBeLessThanOrEqual(LIGHT_FROM_M);
        }
        for (let k = 1; k < lit.length; k += 1) expect(lit[k]!.source.distance).toBeGreaterThanOrEqual(lit[k - 1]!.source.distance);
      }),
    );
  });

  it('make a shop window softer and shorter of reach than a lantern', () => {
    expect(STREET_LIGHT.shop.strength).toBeLessThan(STREET_LIGHT.lamp.strength);
    expect(STREET_LIGHT.shop.reachM).toBeLessThan(STREET_LIGHT.lamp.reachM);
  });
});

describe('the light of a shop front', () => {
  it('falls from about every six metres of glass, evenly, and from one place at least', () => {
    expect(shopLightsAlong(2)).toEqual([1]);
    expect(shopLightsAlong(12)).toEqual([3, 9]);
    fc.assert(
      fc.property(fc.double({ min: 0.5, max: 80, noNaN: true }), (lengthM) => {
        const along = shopLightsAlong(lengthM);
        expect(along.length).toBeGreaterThanOrEqual(1);
        expect(Math.abs(along.length - lengthM / SHOP_LIGHT.everyM)).toBeLessThanOrEqual(1);
        for (const at of along) {
          expect(at).toBeGreaterThan(0);
          expect(at).toBeLessThan(lengthM);
        }
        // Evenly: the same gap between any two neighbours, and half of it at either end.
        const gap = lengthM / along.length;
        along.forEach((at, k) => expect(at).toBeCloseTo((k + 0.5) * gap, 6));
      }),
    );
  });

  it('is built with the house: over the pavement in front of a shop, a step out from the glass, and nowhere else', () => {
    const ID = { x: 7799, y: 6134 };
    const { origin, widthM } = tileFrame(ID);
    const HERE: LngLat = [-8.6142, 41.1432];
    const FLAT: Ground = { at: () => 30, normal: () => [0, 1, 0] };
    const shift = ([lng, lat]: LngLat, eastM: number, northM: number): LngLat => [lng + eastM / METERS_PER_DEG_LNG, lat + northM / METERS_PER_DEG_LAT];
    const local = ([lng, lat]: LngLat): [number, number] => [(lng - origin[0]) * METERS_PER_DEG_LNG, (origin[1] - lat) * METERS_PER_DEG_LAT];
    const road = { path: [shift(HERE, -100, 0), shift(HERE, 100, 0)], kind: 'primary' as const, oneway: false, bridge: false, widthM: ROAD_SPECS.primary.widthM, speedMs: 8 };
    const kerbs = toLocalTile(ID, { ...emptyTile(), streets: [road] }).streets[0]!;
    // A house twenty metres long with its front on the edge of the pavement, north of the street, and a café in it.
    const frontM = kerbs.halfM + kerbs.sidewalkM;
    const plot = (rings: readonly (readonly [number, number])[]): LngLat[] => rings.map(([east, north]) => shift(HERE, east, north));
    const house = { rings: [plot([[-10, frontM], [10, frontM], [10, frontM + 12], [-10, frontM + 12]])], heightM: 12, minHeightM: 0, center: shift(HERE, 0, frontM + 6), areaM2: 240, seed: 0.3, finish: 'house' as const, archetype: 'historic' as const };
    const city: CityTile = { ...emptyTile(), streets: [road], buildings: [house], shops: [{ at: shift(HERE, 0, frontM + 2), name: 'Café Progresso', kind: 'cafe' }] };
    const tile = prepareTile(toLocalTile(ID, city));
    const profiles = gradeStreets(levelled(tile), FLAT, { x0: 0, z0: 0, x1: tile.widthM, z1: tile.depthM });
    const side = widthM / CHUNKS;
    const [hx, hz] = local(HERE);
    const chunks = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => buildChunk(tile, Math.floor(hx / side) + dx, Math.floor(hz / side) + dz, FLAT, profiles, { cells: 64, coverSize: 64 })));
    const glows = chunks.flatMap(({ glows: rows }) => Array.from({ length: rows.length / 3 }, (_, k) => [rows[k * 3]!, rows[k * 3 + 1]!, rows[k * 3 + 2]!] as const));
    expect(glows).toHaveLength(shopLightsAlong(20).length);
    for (const [x, y, z] of glows) {
      // South of the front wall by a step, which is out over the pavement; within the wall's length; above a head.
      expect(hz - frontM - z).toBeCloseTo(-SHOP_LIGHT.outM, 1);
      expect(Math.abs(x - hx)).toBeLessThan(10);
      expect(y - 30).toBeGreaterThan(1.7);
      expect(y - 30).toBeLessThan(SHOP_LIGHT.highM + 0.4);
    }
    // The same town without the café and with a blind wall has no light to throw.
    const dark = prepareTile(toLocalTile(ID, { ...city, shops: [], buildings: [{ ...house, finish: 'blank-stone' }] }));
    const darkChunks = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => buildChunk(dark, Math.floor(hx / side) + dx, Math.floor(hz / side) + dz, FLAT, gradeStreets(levelled(dark), FLAT, { x0: 0, z0: 0, x1: dark.widthM, z1: dark.depthM }), { cells: 64, coverSize: 64 })));
    expect(darkChunks.reduce((sum, { glows: rows }) => sum + rows.length, 0)).toBe(0);
  });
});
