/** Escadas: steps where a walk is too steep for a ramp, and nowhere else. */
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { tileFrame, toLocalTile, type Ground } from '../games/porto/localTile';
import { MeshSink } from '../games/porto/meshSink';
import { emptyTile } from '../games/porto/osmTiles';
import { KERB_M, RISER_M, STEEP, STEPPED, TREAD_M, buildStairs, treadsOf, type Tread, type Walk } from '../games/porto/stairs';

/** A hill that climbs towards the south at one slope everywhere. */
const hill = (slope: number): Ground => ({ at: (_x, z) => 40 + z * slope, normal: () => [0, 1, 0] });
/** Flat, then a bank, then flat again. */
const bank: Ground = { at: (_x, z) => 10 + Math.min(12, Math.max(0, (z - 30) * 0.4)), normal: () => [0, 1, 0] };
const lane = (lengthM: number, steps = false, halfM = 1.3): Walk => ({ points: [[50, 10], [50, 10 + lengthM]], halfM, steps });
const trim = (): MeshSink => new MeshSink({ color: { size: 3, kind: 'byte' } });
const EVERYWHERE = { x0: -1e6, z0: -1e6, x1: 1e6, z1: 1e6 };
const depth = ({ from, to }: Tread): number => to.alongM - from.alongM;

describe('where steps are laid', () => {
  it('lays none on the flat, nor on a lane one can walk up', () => {
    expect(treadsOf(lane(60), hill(0))).toEqual([]);
    expect(treadsOf(lane(60), hill(STEEP - 0.02))).toEqual([]);
    expect(treadsOf(lane(60, true), hill(STEPPED - 0.02))).toEqual([]);
  });

  it('lays a flight on a lane steeper than one in five, whatever the map calls it', () => {
    expect(treadsOf(lane(60), hill(0.3)).length).toBeGreaterThan(80);
  });

  it('lays steps on what the map calls steps as soon as they climb', () => {
    const treads = treadsOf(lane(60, true), hill(0.1));
    expect(treads.length).toBeGreaterThan(30);
    // Gentle steps are long ones.
    expect(depth(treads[3]!)).toBeGreaterThan(1.2);
  });

  it('steps only the bank of a lane that is flat at either end', () => {
    const treads = treadsOf(lane(80), bank);
    expect(treads.length).toBeGreaterThan(40);
    // The bank lies from z = 30 to z = 60: the lane starts at z = 10.
    expect(treads[0]!.from.alongM).toBeGreaterThan(17);
    expect(treads.at(-1)!.to.alongM).toBeLessThan(53);
    expect(treads[0]!.ends).toEqual([true, false]);
    expect(treads.at(-1)!.ends).toEqual([false, true]);
  });

  it('leaves a walk too short to hold a flight alone', () => {
    expect(treadsOf(lane(1.2), hill(0.5))).toEqual([]);
    expect(treadsOf({ points: [[0, 0]], halfM: 1, steps: true }, hill(0.5))).toEqual([]);
  });
});

describe('a flight', () => {
  const ground = hill(0.34);
  const treads = treadsOf(lane(40), ground);

  it('rises a step at a time, each tread deep enough for a foot', () => {
    for (let i = 1; i < treads.length; i += 1) {
      expect(treads[i]!.topM - treads[i - 1]!.topM, `step ${i}`).toBeGreaterThan(0.05);
      expect(treads[i]!.topM - treads[i - 1]!.topM, `step ${i}`).toBeLessThan(RISER_M + 0.03);
    }
    for (const tread of treads.slice(0, -1)) {
      expect(depth(tread)).toBeGreaterThanOrEqual(TREAD_M.least - 1e-9);
      expect(depth(tread)).toBeLessThanOrEqual(TREAD_M.most + 1e-9);
    }
  });

  it('is laid without a gap, from its foot to its head', () => {
    for (let i = 1; i < treads.length; i += 1) expect(treads[i]!.from.alongM).toBeCloseTo(treads[i - 1]!.to.alongM, 9);
    expect(treads.at(-1)!.to.alongM - treads[0]!.from.alongM).toBeGreaterThan(38);
  });

  it('never lets the hill show through a tread, nor stands a tread more than a riser off it', () => {
    for (const { from, to, topM } of treads) {
      for (const { at } of [from, to]) {
        expect(topM).toBeGreaterThan(ground.at(at[0], at[1]));
        expect(topM - ground.at(at[0], at[1])).toBeLessThan(RISER_M + 0.05);
      }
    }
  });

  it('has kerbs standing above the tread they flank and the one beside it', () => {
    treads.forEach(({ topM, kerbM }, i) => {
      expect(kerbM[0]).toBeGreaterThanOrEqual(topM + KERB_M.high - 1e-9);
      expect(kerbM[1]).toBeGreaterThanOrEqual(topM + KERB_M.high - 1e-9);
      if (i > 0) expect(kerbM[0]).toBeCloseTo(treads[i - 1]!.kerbM[1], 9);
    });
  });

  it('knows which way is up, whichever way the walk was drawn', () => {
    expect(treads.every(({ climbs }) => climbs)).toBe(true);
    const back = treadsOf({ points: [[50, 50], [50, 10]], halfM: 1.3, steps: false }, ground);
    expect(back.length).toBe(treads.length);
    expect(back.every(({ climbs }) => !climbs)).toBe(true);
  });

  it('keeps every step within a stride’s rise on any hill a street is built on', () => {
    fc.assert(
      fc.property(fc.double({ min: STEEP + 0.01, max: 0.55, noNaN: true }), fc.double({ min: 8, max: 70, noNaN: true }), fc.double({ min: 0.9, max: 2.75, noNaN: true }), (slope, lengthM, halfM) => {
        const flight = treadsOf(lane(lengthM, false, halfM), hill(slope));
        expect(flight.length).toBeGreaterThan(2);
        for (let i = 1; i < flight.length; i += 1) {
          const rise = flight[i]!.topM - flight[i - 1]!.topM;
          expect(rise).toBeGreaterThan(0);
          expect(rise).toBeLessThanOrEqual(Math.max(RISER_M, TREAD_M.least * slope) * 1.5 + 0.01);
        }
        // The whole flight climbs what the hill does.
        const climbed = flight.at(-1)!.topM - flight[0]!.topM;
        const run = flight.at(-1)!.from.alongM - flight[0]!.from.alongM;
        expect(climbed).toBeCloseTo(run * slope, 0);
      }),
      { numRuns: 60 },
    );
  });
});

describe('the stone of a flight', () => {
  const ground = hill(0.3);
  const walk = lane(40);

  it('is laid once between two pieces of the city that share the flight', () => {
    const whole = trim();
    const laid = buildStairs([walk], EVERYWHERE, ground, whole);
    expect(laid).toBe(treadsOf(walk, ground).length);
    const [north, south] = [trim(), trim()];
    const a = buildStairs([walk], { x0: 0, z0: 0, x1: 100, z1: 30 }, ground, north);
    const b = buildStairs([walk], { x0: 0, z0: 30, x1: 100, z1: 100 }, ground, south);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(0);
    expect(a + b).toBe(laid);
    expect(north.build()!.index.length + south.build()!.index.length).toBe(whole.build()!.index.length);
  });

  it('lays nothing for a piece of the city the walk does not cross', () => {
    const sink = trim();
    expect(buildStairs([walk], { x0: 200, z0: 0, x1: 300, z1: 100 }, ground, sink)).toBe(0);
    expect(sink.build()).toBeNull();
  });

  it('stands on the hill: no stone hangs in the air or lies buried under it, and it keeps to its walk', () => {
    const sink = trim();
    buildStairs([walk], EVERYWHERE, ground, sink);
    const { position, normal, index } = sink.build()!;
    for (let i = 0; i < position.length; i += 3) {
      const [x, y, z] = [position[i]!, position[i + 1]!, position[i + 2]!];
      const off = y - ground.at(x, z);
      expect(off).toBeGreaterThan(-0.7);
      // The rail is the highest thing there.
      expect(off).toBeLessThan(1.6);
      expect(Math.abs(x - 50)).toBeLessThan(walk.halfM + KERB_M.wide + 1e-6);
    }
    // Every piece faces the way its normal says.
    for (let t = 0; t < index.length; t += 3) {
      const corner = (v: number): [number, number, number] => [position[v * 3]!, position[v * 3 + 1]!, position[v * 3 + 2]!];
      const [a, b, c] = [corner(index[t]!), corner(index[t + 1]!), corner(index[t + 2]!)];
      const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const];
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
      const n = [normal[index[t]! * 4]!, normal[index[t]! * 4 + 1]!, normal[index[t]! * 4 + 2]!];
      expect(cross[0] * n[0]! + cross[1] * n[1]! + cross[2] * n[2]!, `triangle ${t / 3}`).toBeGreaterThanOrEqual(-1e-6);
    }
  });

  it('is granite: pale treads, darker risers, iron for the rail', () => {
    const sink = trim();
    buildStairs([walk], EVERYWHERE, ground, sink);
    const colors = sink.build()!.attributes.color!.array;
    const seen = new Set<string>();
    for (let i = 0; i < colors.length; i += 3) seen.add(`${colors[i]},${colors[i + 1]},${colors[i + 2]}`);
    expect(seen.has('207,200,185')).toBe(true);
    expect(seen.has('129,123,112')).toBe(true);
    expect(seen.has('35,39,43')).toBe(true);
  });
});

describe('the map', () => {
  it('tells the city which of its paths are steps', () => {
    const id = { x: 7799, y: 6134 };
    const { origin } = tileFrame(id);
    const path = (dLat: number): [number, number][] => [[origin[0] + 0.001, origin[1] - dLat], [origin[0] + 0.0012, origin[1] - dLat - 0.0004]];
    const tile = toLocalTile(id, { ...emptyTile(), paths: [{ path: path(0.001), widthM: 2.6, steps: true }, { path: path(0.002), widthM: 2.2, steps: false }] });
    expect(tile.paths.map(({ steps }) => steps)).toEqual([true, false]);
    expect(tile.paths[0]!.halfM).toBeCloseTo(1.3, 9);
  });
});
