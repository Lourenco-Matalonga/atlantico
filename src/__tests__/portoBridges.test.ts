/** Every Douro bridge, driven end to end over ground built the way the game builds it: no ledge, no step, no way underneath. */
import { describe, expect, it, vi } from 'vitest';
import { ABUTMENT_ZONE_M, BRIDGES, abutmentPin, alongDeck, deckCeiling, deckFloor, deckHeight, keepOffDeck, keepOnDeck, levelAtAbutments, rideSurface, type BridgeDeck } from '../games/porto/bridges';
import { DEM_TILE_PX, DemLoader, demPixelToLngLat, lngLatToDemPixel } from '../games/porto/demLoader';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, bearingBetween, createScooter, kmh, metersBetween, stepScooter, travel, type GroundSampler, type Obstacles } from '../games/porto/geoPhysics';
import { gradeGround, gradeStreets } from '../games/porto/grading';
import { bridgeCeiling, bridgeFloor, bridgePins, localStreets, tileFrame, type Ground } from '../games/porto/localTile';
import { tileAt } from '../games/porto/osmTiles';
import type { Street } from '../games/porto/roads';
import { ROAD_LIFT_M } from '../games/porto/surfaceMap';
import type { LngLat } from '../games/porto/types';
import { getVehicle } from '../games/porto/vehicles';

// Whole minutes of city life are simulated here: on a busy machine that takes longer than the usual five seconds.
vi.setConfig({ testTimeout: 60_000 });

/** How far past each abutment the walk goes. */
const APPROACH_M = 150;
/** The most the road may rise or fall between two paces half a metre apart, and at the join itself. */
const STEP_M = 0.2;
const JOIN_M = 0.15;

const point = (deck: BridgeDeck, alongM: number): LngLat => travel(deck.from, bearingBetween(deck.from, deck.to), alongM);
const lengthOf = (deck: BridgeDeck): number => metersBetween(deck.from, deck.to);

/**
 * A river valley as the radar sees it around one deck: water under the middle of the span, banks that
 * climb away from it, and a plateau behind each abutment that is not at the deck's height. Lumpy, as hills are.
 */
function valleyFor(deck: BridgeDeck, plateauM: (endM: number) => number): DemLoader {
  const length = lengthOf(deck);
  const axis = bearingBetween(deck.from, deck.to);
  const [ex, ey] = [Math.sin((axis * Math.PI) / 180), Math.cos((axis * Math.PI) / 180)];
  const riverHalfM = Math.min(110, length * 0.22);
  const height = ([lng, lat]: LngLat): number => {
    const east = (lng - deck.from[0]) * METERS_PER_DEG_LNG;
    const north = (lat - deck.from[1]) * METERS_PER_DEG_LAT;
    const along = east * ex + north * ey;
    const fromRiver = Math.abs(along - length / 2) - riverHalfM;
    if (fromRiver < 0) return 2.2;
    const top = plateauM(along < length / 2 ? deck.fromM : deck.toM);
    const bank = length / 2 - riverHalfM;
    const lumps = Math.sin(east / 23) * 1.1 + Math.cos(north / 31) * 0.9;
    return Math.max(3, Math.min(top, 3 + (top - 3) * (fromRiver / bank) ** 1.4) + lumps);
  };
  const dem = new DemLoader(() => new Promise(() => undefined));
  const [px, py] = lngLatToDemPixel(point(deck, length / 2));
  const [tx, ty] = [Math.floor(px / DEM_TILE_PX), Math.floor(py / DEM_TILE_PX)];
  for (const dx of [-1, 0, 1]) {
    for (const dy of [-1, 0, 1]) {
      const pixels = Float32Array.from({ length: DEM_TILE_PX ** 2 }, (_, k) => height(demPixelToLngLat((tx + dx) * DEM_TILE_PX + (k % DEM_TILE_PX) + 0.5, (ty + dy) * DEM_TILE_PX + Math.floor(k / DEM_TILE_PX) + 0.5)));
      dem.insert(tx + dx, ty + dy, pixels);
    }
  }
  return dem;
}

/** The road as the game lays it: the map's street along the bridge and beyond, cut at the deck, graded into the hill. */
function built(deck: BridgeDeck, plateauM: (endM: number) => number, onAxis = true, dentM: (at: LngLat) => number = () => 0): { ground: GroundSampler; bare: (at: LngLat) => number; under: (at: LngLat) => number } {
  const dem = valleyFor(deck, plateauM);
  const length = lengthOf(deck);
  const id = tileAt(point(deck, length / 2));
  const { origin } = tileFrame(id);
  const local = ([lng, lat]: LngLat): [number, number] => [(lng - origin[0]) * METERS_PER_DEG_LNG, (origin[1] - lat) * METERS_PER_DEG_LAT];
  const bare = (at: LngLat): number => dem.sampleElevation(...at)!;
  // `dentM` is what the verges of a street nearby have taken out of the ground, for the builders to make good.
  const natural: Ground = { at: (x, z) => bare([origin[0] + x / METERS_PER_DEG_LNG, origin[1] - z / METERS_PER_DEG_LAT]) - dentM([origin[0] + x / METERS_PER_DEG_LNG, origin[1] - z / METERS_PER_DEG_LAT]), normal: () => [0, 1, 0] };

  // One street the length of the bridge and 150 m beyond each end, as the map draws it, with a cross street behind each abutment.
  const axis = bearingBetween(deck.from, deck.to);
  const pieces = Math.ceil((length + 2 * APPROACH_M + 40) / 35);
  const path = Array.from({ length: pieces + 1 }, (_, i): LngLat => point(deck, -APPROACH_M - 20 + ((length + 2 * APPROACH_M + 40) * i) / pieces));
  const cross = (alongM: number): Street => ({ path: [travel(point(deck, alongM), axis + 90, 80), point(deck, alongM), travel(point(deck, alongM), axis - 90, 80)], kind: 'minor', oneway: false, bridge: false, widthM: 6, speedMs: 8 });
  // Not every deck has a street of the map running onto it: the cars of Avenida da República turn off before Dom Luís I, and leave a square.
  // And where the cars turn off they go down the bank beside the bridge, a lane's width from its railings.
  const down = (endM: number, outwards: number, side: number): Street => ({ path: [60, 30, 12, 0, -14, -30, -45].map((out) => travel(point(deck, endM + outwards * out), axis + side * 90, deck.widthM / 2 + 3.5)), kind: 'minor', oneway: false, bridge: false, widthM: 6, speedMs: 8 });
  const raw: Street[] = [...(onAxis ? [{ path, kind: 'secondary' as const, oneway: false, bridge: true, widthM: deck.widthM, speedMs: 14 }] : [down(0, -1, 1), down(length, 1, -1)]), cross(-32), cross(length + 32)];
  const streets = localStreets(id, raw, (lng, lat) => bare([lng, lat]));

  const corners = [point(deck, -APPROACH_M - 30), point(deck, length + APPROACH_M + 30)].map(local);
  const rect = { x0: Math.min(corners[0]![0], corners[1]![0]) - 90, z0: Math.min(corners[0]![1], corners[1]![1]) - 90, x1: Math.max(corners[0]![0], corners[1]![0]) + 90, z1: Math.max(corners[0]![1], corners[1]![1]) + 90 };
  const profiles = gradeStreets(streets, natural, { x0: rect.x0 - 400, z0: rect.z0 - 400, x1: rect.x1 + 400, z1: rect.z1 + 400 }, bridgePins(id));
  const cells = Math.ceil(Math.max(rect.x1 - rect.x0, rect.z1 - rect.z0) / 1.5);
  const graded = gradeGround(streets, profiles, rect, cells, natural, bridgeCeiling(id), bridgeFloor(id));
  return { bare, under: (at) => graded.at(...local(at)) + ROAD_LIFT_M, ground: (lng, lat, near) => rideSurface(lng, lat, near, graded.at(...local([lng, lat])) + ROAD_LIFT_M) };
}

/**
 * Every deck, and how far along its own line there is ground to walk on. The lower deck of Dom Luís I comes off
 * the quays: a stone's throw further along its line stand the cliff and the abutment of the deck above.
 */
const DECKS = BRIDGES.flatMap((bridge) =>
  bridge.decks.map((deck, level) => ({ name: `${bridge.name}${bridge.decks.length > 1 ? (level === 0 ? ', upper deck' : ', lower deck') : ''}`, deck, approachM: level === 0 ? APPROACH_M : 60 })),
);
/** The hill behind an abutment, lower than the deck and higher than it: the road has to be filled up to one and cut down to the other. */
const HILLS = [
  { name: 'a hill that ends below the deck', plateauM: (endM: number): number => Math.max(4, endM - 9) },
  { name: 'a hill that stands above the deck', plateauM: (endM: number): number => endM + 7 },
] as const;

describe('bridge abutments', () => {
  for (const { name, deck, approachM } of DECKS) {
    for (const hill of HILLS) {
      it(`${name}: no step anywhere from ${approachM} m before it to ${approachM} m after, on ${hill.name}`, () => {
        const { ground } = built(deck, hill.plateauM);
        const length = lengthOf(deck);
        let previous = ground(...point(deck, -approachM), deck.fromM + 1)!;
        let worst = 0;
        for (let along = -approachM; along <= length + approachM; along += 0.5) {
          const at = point(deck, along);
          const here = ground(...at, previous)!;
          worst = Math.max(worst, Math.abs(here - previous));
          // Over the span the wheels are on the deck itself: never on what lies beneath it, nor on a road bed come up through it.
          if (along > 0.5 && along < length - 0.5) expect(here).toBeCloseTo(deckHeight(deck, ...at)!, 6);
          previous = here;
        }
        expect(worst).toBeLessThan(STEP_M);
        // The street arrives at each end at the deck's own height.
        for (const [along, endM] of [[-0.6, deck.fromM], [length + 0.6, deck.toM]] as const) {
          expect(Math.abs(ground(...point(deck, along), endM)! - endM)).toBeLessThan(JOIN_M);
        }
      });
    }
  }

  it.each(DECKS.flatMap((d) => HILLS.map((hill) => ({ ...d, hill, on: hill.name }))))('$name: open ground runs level onto each end, with no street to carry it there, on $on', ({ deck, hill }) => {
    const { ground, under } = built(deck, hill.plateauM, false);
    const length = lengthOf(deck);
    const axis = bearingBetween(deck.from, deck.to);
    for (const [end, endM, outwards] of [[0, deck.fromM, -1], [length, deck.toM, 1]] as const) {
      // Across the whole mouth, kerb to kerb, at a crawl: the last yards before a deck are where a slow car finds a ledge.
      for (const asideM of [-(deck.widthM / 2 - 0.6), -deck.widthM / 4, 0, deck.widthM / 4, deck.widthM / 2 - 0.6]) {
        const at = (out: number): LngLat => travel(point(deck, end + outwards * out), axis - 90, asideM);
        // From clear of the cross street behind the abutment, whose own banks are another matter.
        let previous = ground(...at(14), endM + 1)!;
        let worst = 0;
        for (let out = 14; out >= -3; out -= 0.25) {
          const here = ground(...at(out), previous)!;
          worst = Math.max(worst, Math.abs(here - previous));
          previous = here;
        }
        expect(worst, `${asideM} m off the middle`).toBeLessThan(STEP_M);
        // Beneath the deck the ground that is drawn stays under the road it carries, by a slab once clear of the abutment's lip.
        for (const inM of [0.2, 1, 2.5, 6, 11, 16, 30]) {
          const below = deckHeight(deck, ...at(-inM))! - (under(at(-inM)) - ROAD_LIFT_M);
          expect(below, `${inM} m under the end`).toBeGreaterThan(inM < 2.5 ? -0.001 : 0.1);
        }
        expect(previous).toBeCloseTo(endM + ((deck.toM - deck.fromM) * (end === 0 ? 3 : -3)) / length, 2);
        expect(Math.abs(ground(...at(0.4), endM)! - endM)).toBeLessThan(JOIN_M);
      }
    }
  });

  it.each(DECKS)('$name: the mouth is made good where the verge of a street beside it has hollowed the ground', ({ deck }) => {
    const length = lengthOf(deck);
    const axis = bearingBetween(deck.from, deck.to);
    // A hollow across the last yards before each end and on under the lip, deepest at the abutment and off the middle line:
    // half a metre, as at the Gaia end of Dom Luís I.
    const dent = (at: LngLat): number => {
      const { along, aside } = against(deck, at);
      const out = along < length / 2 ? -along : along - length;
      return out < -6 || out > 7 ? 0 : 0.55 * (1 - Math.max(0, out) / 7) * Math.min(1, 0.35 + Math.abs(aside) / (deck.widthM / 2));
    };
    const { ground } = built(deck, HILLS[0].plateauM, false, dent);
    for (const [end, endM, outwards] of [[0, deck.fromM, -1], [length, deck.toM, 1]] as const) {
      for (const asideM of [-(deck.widthM / 2 - 0.6), -deck.widthM / 4, 0, deck.widthM / 4, deck.widthM / 2 - 0.6]) {
        const at = (out: number): LngLat => travel(point(deck, end + outwards * out), axis - 90, asideM);
        let previous = ground(...at(14), endM + 1)!;
        let worst = 0;
        for (let out = 14; out >= -3; out -= 0.25) {
          const here = ground(...at(out), previous)!;
          worst = Math.max(worst, Math.abs(here - previous));
          previous = here;
        }
        expect(worst, `${asideM} m off the middle`).toBeLessThan(STEP_M);
        for (const out of [0.4, 2, 4]) expect(Math.abs(ground(...at(out), endM)! - endM), `${out} m before the end`).toBeLessThan(JOIN_M);
      }
    }
  });

  it('holds the mouth of every deck level, banks it off to the sides, and raises nothing anywhere else', () => {
    for (const { deck } of DECKS) {
      const length = lengthOf(deck);
      const axis = bearingBetween(deck.from, deck.to);
      for (const [end, endM, outwards] of [[0, deck.fromM, -1], [length, deck.toM, 1]] as const) {
        const at = (out: number, asideM: number): LngLat => travel(point(deck, end + outwards * out), axis - 90, asideM);
        for (const out of [0.2, 2.5, 5]) for (const asideM of [0, deck.widthM / 2 - 0.1, -(deck.widthM / 2 - 0.1)]) expect(deckFloor(...at(out, asideM))).toBeCloseTo(endM, 6);
        // Let down along the approach and off to either side, a slope and never a wall.
        expect(deckFloor(...at(9, 0))).toBeCloseTo(endM - 0.6, 2);
        expect(deckFloor(...at(2, deck.widthM / 2 + 1.5))).toBeCloseTo(endM - 1.5, 2);
        expect(deckFloor(...at(2, -deck.widthM / 2 - 1.5))).toBeCloseTo(endM - 1.5, 2);
        // On the deck, and beyond the mouth, it has nothing to say.
        // Under the lip it is the bed of the slab, for the last cell of the approach to slope down to; further in, nothing.
        expect(deckFloor(...at(-1, 0))).toBeLessThan(deckHeight(deck, ...at(-1, 0))! - 0.1);
        expect(deckFloor(...at(-1, 0))).toBeGreaterThan(deckHeight(deck, ...at(-1, 0))! - 0.2);
        expect(deckFloor(...at(-1, 0))).toBeLessThanOrEqual(deckCeiling(...at(-1, 0)) + 1e-9);
        expect(deckFloor(...at(-3.5, 0))).toBe(-Infinity);
        expect(deckFloor(...at(13, 0))).toBe(-Infinity);
        expect(deckFloor(...at(2, deck.widthM / 2 + 3.2))).toBe(-Infinity);
      }
    }
  });

  it('leaves no dip in the bare ground under the end of a deck, and never lets it stand through one', () => {
    for (const { deck } of DECKS) {
      const length = lengthOf(deck);
      for (const [end, endM] of [[0, deck.fromM], [length, deck.toM]] as const) {
        const outwards = end === 0 ? -1 : 1;
        for (const naturalM of [endM - 25, endM + 25]) {
          // Just landward of the abutment the ground is the deck's height to the centimetre.
          for (const out of [0.5, 8, 30]) expect(levelAtAbutments(...point(deck, end + outwards * out), naturalM)).toBeCloseTo(endM, 1);
          // Under the deck it never stands through the road it carries: level with it on the abutment, where the lattice
          // of the radar is too coarse to step down and the builders cut the bed themselves, and below it by a slab further in.
          for (const under of [0.5, 6, 20]) {
            const at = point(deck, end - outwards * under);
            const level = levelAtAbutments(...at, naturalM);
            expect(level).toBeLessThanOrEqual(deckHeight(deck, ...at)!);
            if (under > 12) expect(level).toBeLessThan(deckHeight(deck, ...at)! - 0.1);
            if (under < 10) expect(level).toBeGreaterThan(Math.min(endM, deckHeight(deck, ...at)!) - 0.01);
            // What the builders are held to has the slab's depth from the first pace, under the deck and a lane to either side.
            for (const asideM of [0, deck.widthM / 2 + 1.5, -deck.widthM / 2 - 1.5]) {
              const bed = travel(at, bearingBetween(deck.from, deck.to) - 90, asideM);
              expect(deckCeiling(...bed)).toBeLessThan(deckHeight(deck, ...at)! - 0.1);
            }
            // And out beside the girders the bed has come back up: no wall where the hollow ends.
            for (const side of [-1, 1]) {
              const rim = travel(at, bearingBetween(deck.from, deck.to) - 90, side * (deck.widthM / 2 + 5.95));
              expect(deckCeiling(...rim)).toBeGreaterThan(deckHeight(deck, ...at)! - 0.01);
            }
          }
        }
      }
    }
  });

  it('holds streets to the deck at the abutment, and lets go of them down the road and off to the side', () => {
    const { deck } = DECKS[0]!;
    const length = lengthOf(deck);
    expect(abutmentPin(...point(deck, -1))).toEqual({ levelM: deck.fromM, hold: 1 });
    expect(abutmentPin(...point(deck, length + 1))).toEqual({ levelM: deck.toM, hold: 1 });
    const far = abutmentPin(...point(deck, -ABUTMENT_ZONE_M + 6));
    expect(far!.hold).toBeGreaterThan(0);
    expect(far!.hold).toBeLessThan(0.2);
    expect(abutmentPin(...point(deck, -ABUTMENT_ZONE_M - 1))).toBeNull();
    // Streets under the span, and a block away to the side, are none of the bridge's business.
    expect(abutmentPin(...point(deck, length / 2))).toBeNull();
    expect(abutmentPin(...travel(point(deck, -10), bearingBetween(deck.from, deck.to) + 90, 60))).toBeNull();
  });
});

describe('a supercar onto Ponte Dom Luís I from Avenida da República', () => {
  const { deck } = DECKS[0]!;
  const length = lengthOf(deck);
  const north = bearingBetween(deck.to, deck.from);
  const { handling } = getVehicle('supercar');

  it.each(HILLS)('crosses the upper deck flat out without a jolt, and never ends up beneath it, on $name', ({ plateauM }) => {
    const { ground } = built(deck, plateauM);
    const railings: Obstacles = (from, to, elevationM, clearanceM) => keepOnDeck(from, to, elevationM, clearanceM) ?? { at: to, kept: 1 };
    const start = point(deck, length + APPROACH_M - 5);
    let car = createScooter(start, north, ground(...start, 1e4)!);
    let [jolt, air, fastest, lowest] = [0, 0, 0, Infinity];
    for (let frame = 0; frame < 14 * 60; frame += 1) {
      const before = car.elevationM + car.hopHeight;
      car = stepScooter(car, { throttle: 1, brake: 0, steer: 0, boost: true, hop: false }, 1 / 60, ground, railings, handling);
      const alongM = length - metersBetween(deck.to, [car.lng, car.lat]) * Math.sign(Math.cos(((bearingBetween(deck.to, [car.lng, car.lat]) - north) * Math.PI) / 180));
      jolt = Math.max(jolt, Math.abs(car.elevationM + car.hopHeight - before));
      air = Math.max(air, car.hopHeight);
      fastest = Math.max(fastest, kmh(car.speedMs));
      if (alongM > 1 && alongM < length - 1) lowest = Math.min(lowest, car.elevationM - deckHeight(deck, car.lng, car.lat)!);
      if (alongM < length / 2) break;
    }
    // Past the middle of the river, on the deck, at speed.
    expect(metersBetween([car.lng, car.lat], point(deck, length / 2))).toBeLessThan(12);
    expect(fastest).toBeGreaterThan(140);
    expect(lowest).toBeGreaterThan(-0.05);
    expect(car.elevationM).toBeCloseTo(deck.fromM, 1);
    expect(air).toBeLessThan(0.05);
    // At 47 m/s a frame covers 0.8 m: a third of a metre of height in one would be a kerb, not a road.
    expect(jolt).toBeLessThan(0.3);
  });
});

/** Where a point stands against a deck: metres along it from its first end, and to the side of its middle line. */
function against(deck: BridgeDeck, [lng, lat]: LngLat): { along: number; aside: number } {
  const ex = (deck.to[0] - deck.from[0]) * METERS_PER_DEG_LNG;
  const ey = (deck.to[1] - deck.from[1]) * METERS_PER_DEG_LAT;
  const px = (lng - deck.from[0]) * METERS_PER_DEG_LNG;
  const py = (lat - deck.from[1]) * METERS_PER_DEG_LAT;
  const length = Math.hypot(ex, ey);
  return { along: (px * ex + py * ey) / length, aside: (ex * py - ey * px) / length };
}

describe('the railings of a deck, from outside', () => {
  const beside = (deck: BridgeDeck, alongM: number, asideM: number): LngLat => travel(point(deck, alongM), bearingBetween(deck.from, deck.to) - 90, asideM);

  it.each(DECKS)('turn away whoever comes at $name from the side, at either end and from either flank', ({ deck }) => {
    const length = lengthOf(deck);
    const half = deck.widthM / 2 + 1;
    for (const alongM of [1, 6, 18, length - 18, length - 6, length - 1]) {
      for (const flank of [-1, 1]) {
        for (const [clearanceM, lipM, slant] of [[0.5, 0.15, 0], [0.9, 0.5, 0.6], [1.4, 2.1, -0.8], [0.3, 1.2, 0.3]] as const) {
          const from = beside(deck, alongM, flank * (half + clearanceM + 0.6));
          expect(deckHeight(deck, ...from)).toBeNull();
          const to = beside(deck, alongM + slant, flank * (half - 0.4));
          const levelM = deckHeight(deck, ...to)! - lipM;
          const held = keepOffDeck(from, to, levelM, clearanceM);
          expect(held, `${alongM} m along, ${lipM} m below`).not.toBeNull();
          const stood = against(deck, held!.at);
          // Kept outside by the body's own width, moved along the railing and not back, and told which way the iron pushed.
          expect(Math.abs(stood.aside)).toBeGreaterThanOrEqual(deck.widthM / 2 + Math.max(1.05, clearanceM) - 1e-6);
          expect(held!.lipM).toBeCloseTo(lipM, 6);
          expect(Math.sign(stood.aside)).toBe(flank);
          expect(stood.along).toBeCloseTo(alongM + slant, 3);
          expect(held!.kept).toBeLessThan(1);
          expect(held!.hit?.kind).toBe('railing');
          const outwards = travel(point(deck, alongM), bearingBetween(deck.from, deck.to) - 90, flank);
          const there = point(deck, alongM);
          const [nx, ny] = held!.hit!.normal;
          const [ox, oy] = [(outwards[0] - there[0]) * METERS_PER_DEG_LNG, (outwards[1] - there[1]) * METERS_PER_DEG_LAT];
          expect(nx * ox + ny * oy).toBeGreaterThan(0.99);
          // Nothing the deck would then lift: where they are left, no deck answers.
          expect(deckHeight(deck, ...held!.at)).toBeNull();
        }
      }
    }
  });

  it.each(DECKS)('leave the ends of $name open, and the way beneath it, and whoever is already on it', ({ deck }) => {
    const length = lengthOf(deck);
    const half = deck.widthM / 2 + 1;
    const deckM = (alongM: number): number => deck.fromM + ((deck.toM - deck.fromM) * alongM) / length;
    // Onto the deck through either mouth, straight or across its corner.
    expect(keepOffDeck(point(deck, -0.4), point(deck, 0.4), deckM(0) - 0.12, 0.9)).toBeNull();
    expect(keepOffDeck(point(deck, length + 0.4), point(deck, length - 0.4), deckM(length) - 0.12, 0.9)).toBeNull();
    expect(keepOffDeck(beside(deck, -0.3, half + 0.4), beside(deck, 0.3, half - 0.3), deckM(0) - 0.2, 0.5)).toBeNull();
    // Far enough below, one passes underneath: the quays, the river road, the valley.
    expect(keepOffDeck(beside(deck, length / 2, half + 2), beside(deck, length / 2, half - 1), deckM(length / 2) - 2.3, 0.9)).toBeNull();
    expect(keepOffDeck(beside(deck, 8, half + 2), beside(deck, 8, half - 1), deckM(8) - 40, 0.9)).toBeNull();
    expect(keepOffDeck(beside(deck, 40, half + 2), beside(deck, 40, half - 1), deckM(40) - 2.3, 0.9)).toBeNull();
    // Level with the deck or above it there is no edge to climb.
    expect(keepOffDeck(beside(deck, 8, half + 2), beside(deck, 8, half - 1), deckM(8) + 0.05, 0.9)).toBeNull();
    // Beside an abutment there is masonry where the valley has its air: the same drop that passes under the span is turned away at the ends.
    for (const alongM of [4, 14, 26, length - 26, length - 14, length - 4]) {
      for (const lipM of [2.4, 4, 5.8]) expect(keepOffDeck(beside(deck, alongM, half + 2), beside(deck, alongM, half - 1), deckM(alongM) - lipM, 0.9), `${alongM} m along, ${lipM} m below`).not.toBeNull();
      expect(keepOffDeck(beside(deck, alongM, half + 2), beside(deck, alongM, half - 1), deckM(alongM) - 6.5, 0.9)).toBeNull();
    }
    for (const lipM of [2.4, 4, 5.8]) expect(keepOffDeck(beside(deck, length / 2, half + 2), beside(deck, length / 2, half - 1), deckM(length / 2) - lipM, 0.9)).toBeNull();
    // Along the outside, away from it, and on it: none of the railing's business from this side.
    expect(keepOffDeck(beside(deck, 8, half + 3), beside(deck, 9, half + 3), deckM(8) - 0.5, 0.9)).toBeNull();
    expect(keepOffDeck(beside(deck, 8, half + 1.2), beside(deck, 8, half + 2.4), deckM(8) - 0.5, 0.9)).toBeNull();
    expect(keepOffDeck(point(deck, 8), beside(deck, 8, 1), deckM(8), 0.9)).toBeNull();
  });

  it.each([{ name: 'a bank below the deck', naturalM: -8 }, { name: 'a bank above the deck', naturalM: 8 }])('keep a supercar beside the Gaia end of Dom Luís I off the deck, with no lift through the ironwork, on $name', ({ naturalM }) => {
    const { deck } = DECKS[0]!;
    const length = lengthOf(deck);
    const axis = bearingBetween(deck.from, deck.to);
    const { handling } = getVehicle('supercar');
    // The square beside the abutment as the levelling leaves it and the builders cut it, and the deck above it.
    const ground: GroundSampler = (lng, lat, near) => rideSurface(lng, lat, near, Math.min(levelAtAbutments(lng, lat, deck.toM + naturalM), deckCeiling(lng, lat)));
    const drive = (obstacles: Obstacles, alongM: number, flank: number): { jolt: number; aside: number; onDeck: boolean } => {
      const start = beside(deck, alongM, flank * (deck.widthM / 2 + 4.5));
      // Aimed across the deck and a little along it, as a car that has run wide of the avenue comes back.
      let car = { ...createScooter(start, axis + flank * 115, ground(...start, 1e4)!), speedMs: 9 };
      let [jolt, onDeck] = [0, false];
      for (let frame = 0; frame < 150; frame += 1) {
        const before = car.elevationM + car.hopHeight;
        car = stepScooter(car, { throttle: 0.6, brake: 0, steer: 0, boost: false, hop: false }, 1 / 60, ground, obstacles, handling);
        jolt = Math.max(jolt, Math.abs(car.elevationM + car.hopHeight - before));
        // On it, not beneath it: further out over the bank the way under the span is open.
        onDeck ||= (deckHeight(deck, car.lng, car.lat) ?? Infinity) - car.elevationM < 0.5;
      }
      return { jolt, onDeck, aside: Math.abs(against(deck, [car.lng, car.lat]).aside) };
    };
    const open: Obstacles = (from, to, elevationM, clearanceM) => keepOnDeck(from, to, elevationM, clearanceM) ?? { at: to, kept: 1 };
    const railed: Obstacles = (from, to, elevationM, clearanceM) => keepOnDeck(from, to, elevationM, clearanceM) ?? keepOffDeck(from, to, elevationM, clearanceM) ?? { at: to, kept: 1 };
    let lifted = 0;
    for (const alongM of [length - 3, length - 7, length - 12, length - 20]) {
      for (const flank of [-1, 1]) {
        const kept = drive(railed, alongM, flank);
        expect(kept.onDeck, `${length - alongM} m in`).toBe(false);
        // Held beside the abutment it rides level; further out, where the bank has dropped away, it may run on down beneath the span.
        if (length - alongM < 10) {
          expect(kept.jolt).toBeLessThan(STEP_M);
          expect(kept.aside).toBeGreaterThan(deck.widthM / 2 + 1);
        }
        const loose = drive(open, alongM, flank);
        if (loose.onDeck) lifted = Math.max(lifted, loose.jolt);
      }
    }
    // What the railings are for: without them the deck picks the car up off the ground beside it, through the ironwork.
    expect(lifted).toBeGreaterThan(0.1);
  });
});

describe('the lane that goes down beside the Ponte do Infante', () => {
  // Passeio das Fontainhas: it leaves the square in front of the bridge and dives past its flank to the riverside.
  const top: LngLat = [-8.602332, 41.143057];
  const flank: LngLat = [-8.602252, 41.142891];

  it('is not mistaken for part of the bridge, as a slip lane on the deck would be', () => {
    expect(alongDeck(top, flank, () => 64)).toBeNull();
    const { from, to } = BRIDGES.find(({ name }) => name === 'Ponte do Infante')!.decks[0]!;
    expect(alongDeck(from, to, () => 64)).not.toBeNull();
  });

  it('comes down from the height of the deck as a ramp, where the bank beneath it falls like a cliff', () => {
    // The hill under it as the elevation model has it, every 6 m from the square down.
    const hill = [65, 65, 64.3, 64.1, 63.4, 58.6, 49.4, 39.8, 32.6, 29.7, 26.6, 23.5, 20.9, 18.8, 17.3, 16.4, 16];
    const bank = (x: number): number => {
      const i = Math.min(hill.length - 2, Math.max(0, Math.floor(x / 6)));
      return hill[i]! + (hill[i + 1]! - hill[i]!) * Math.min(1, Math.max(0, x / 6 - i));
    };
    const natural: Ground = { at: bank, normal: () => [0, 1, 0] };
    const lane = { points: [[0, 0], [160, 0]] as [number, number][], kind: 'minor' as const, halfM: 3.1, sidewalkM: 1, oneway: false, cobbled: false };
    const [profile] = gradeStreets([lane], natural, { x0: -500, z0: -500, x1: 700, z1: 500 }, ([x]) => (x <= 7 ? { levelM: 65, hold: 1 } : null));
    const { points, levels } = profile!;
    expect(levels[0]).toBeCloseTo(65, 3);
    const steepest = Math.max(...points.slice(1).map(([x], i) => Math.abs(levels[i + 1]! - levels[i]!) / (x - points[i]![0])));
    expect(steepest).toBeLessThan(0.6);
  });
});
