/** The granite wall between a beach and the promenade above it: where it stands, where it opens, and what it stops. */
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildChunk, prepareTile } from '../games/porto/chunkBuilder';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from '../games/porto/geoPhysics';
import { gradeStreets } from '../games/porto/grading';
import { CHUNKS, levelled, tileFrame, toLocalTile, type Ground, type LocalTile, type Point, type Rect } from '../games/porto/localTile';
import { MeshSink } from '../games/porto/meshSink';
import { emptyTile, type CityTile } from '../games/porto/osmTiles';
import { SEA_WALL, buildSeaWall, seaWallPieces, seaWallSolids, seaWallTop, type Seafront } from '../games/porto/seaWall';
import type { LngLat } from '../games/porto/types';
import { WallMap } from '../games/porto/walls';

type Shore = Pick<LocalTile, 'greens' | 'water'>;
const box = (x0: number, z0: number, x1: number, z1: number): Point[] => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
const EVERYWHERE: Rect = { x0: -1000, z0: -1000, x1: 1000, z1: 1000 };
const FLAT: Ground = { at: () => 5, normal: () => [0, 1, 0] };

/**
 * The sea to the west, a beach three hundred metres long and forty wide, the town to the east of it; a lawn comes down
 * to the sand for sixty metres. Further south a cove: sand behind a reef of rock twenty metres wide.
 */
const SHORE: Shore = {
  water: [
    { rings: [box(-200, 0, 0, 400)], open: true },
    { rings: [box(-200, 450, -20, 650)], open: true },
  ],
  greens: [
    { kind: 'sand', rings: [box(0, 50, 40, 350)] },
    { kind: 'grass', rings: [box(40, 200, 80, 260)] },
    { kind: 'sand', rings: [box(0, 500, 30, 600)] },
  ],
};
const mid = ({ from, to }: { from: Point; to: Point }): Point => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
const pieces = seaWallPieces(SHORE, EVERYWHERE);
const beach = pieces.filter((piece) => mid(piece)[1] < 400);
const front = beach.filter((piece) => Math.abs(mid(piece)[0] - 40) < 1e-6);

describe('where the sea wall stands', () => {
  it('runs along the town side of the beach, its back to the houses', () => {
    expect(front.length).toBeGreaterThan(40);
    for (const piece of front) {
      expect(piece.town[0]).toBeCloseTo(1, 9);
      expect(piece.town[1]).toBeCloseTo(0, 9);
      const length = Math.hypot(piece.to[0] - piece.from[0], piece.to[1] - piece.from[1]);
      expect(length).toBeGreaterThan(SEA_WALL.pieceM * 0.7);
      expect(length).toBeLessThan(SEA_WALL.pieceM * 1.4);
    }
  });

  it('never stands in the surf: the water side of the beach is open', () => {
    expect(beach.filter((piece) => mid(piece)[0] < 1).length).toBe(0);
  });

  it('leaves the lawn to run down to the sand', () => {
    for (const piece of front) expect(mid(piece)[1] <= 200 || mid(piece)[1] >= 260).toBe(true);
    expect(front.some((piece) => mid(piece)[1] < 200)).toBe(true);
    expect(front.some((piece) => mid(piece)[1] > 260)).toBe(true);
  });

  it('closes the beach at both ends, where the town comes round it', () => {
    expect(beach.filter((piece) => Math.abs(mid(piece)[1] - 50) < 1e-6 && piece.town[1] < -0.99).length).toBeGreaterThan(5);
    expect(beach.filter((piece) => Math.abs(mid(piece)[1] - 350) < 1e-6 && piece.town[1] > 0.99).length).toBeGreaterThan(5);
  });

  it('walls no reef: rock with the sea just behind it is the foreshore, not the town', () => {
    const cove = pieces.filter((piece) => mid(piece)[1] > 400);
    expect(cove.length).toBeGreaterThan(20);
    for (const piece of cove) expect(mid(piece)[0]).toBeGreaterThan(1);
  });

  it('opens for a path that goes down to the sand, as wide as the path, and for nothing that only runs along it', () => {
    const count = (paths: Seafront['paths']): number => seaWallPieces({ ...SHORE, paths }, EVERYWHERE).filter((piece) => Math.abs(mid(piece)[0] - 40) < 1e-6 && mid(piece)[1] < 200).length;
    const whole = count([]);
    // A promenade two metres behind the wall, the whole length of it.
    expect(count([{ points: [[42, 0], [42, 400]], halfM: 2 }])).toBe(whole);
    const narrow = count([{ points: [[80, 120], [10, 120]], halfM: 1 }]);
    const wide = count([{ points: [[80, 120], [10, 120]], halfM: 5 }]);
    expect(narrow).toBeLessThan(whole);
    expect(whole - narrow).toBeLessThanOrEqual(2);
    expect(wide).toBeLessThan(narrow);
    expect(whole - wide).toBeLessThanOrEqual(4);
    // A street is a way too.
    expect(seaWallPieces({ ...SHORE, streets: [{ points: [[80, 120], [10, 120]], halfM: 3 }] }, EVERYWHERE).length).toBeLessThan(pieces.length);
  });

  it('walls no sandpit: sand the sea never reaches is not a beach', () => {
    const park: Shore = { water: [{ rings: [box(-200, 0, 0, 400)], open: true }, { rings: [box(300, 300, 330, 330)], open: false }], greens: [{ kind: 'sand', rings: [box(200, 100, 260, 160)] }, { kind: 'sand', rings: [box(330, 300, 360, 330)] }] };
    expect(seaWallPieces(park, EVERYWHERE)).toEqual([]);
  });

  it('opens every so often for the steps down to the sand, and knows where it stops', () => {
    const south = front.filter((piece) => mid(piece)[1] > 260).sort((a, b) => mid(a)[1] - mid(b)[1]);
    let gaps = 0;
    for (let i = 1; i < south.length; i += 1) {
      const step = mid(south[i]!)[1] - mid(south[i - 1]!)[1];
      if (step > SEA_WALL.pieceM * 1.5) {
        gaps += 1;
        // One length is missing, no more.
        expect(step).toBeLessThan(SEA_WALL.pieceM * 2.6);
        expect([south[i - 1]!.ends, south[i]!.ends].flat().filter(Boolean).length).toBeGreaterThanOrEqual(2);
      } else {
        const joined = south[i - 1]!.ends.concat(south[i]!.ends);
        expect(joined.filter(Boolean).length).toBeLessThanOrEqual(2);
      }
    }
    expect(gaps).toBeGreaterThanOrEqual(1);
    expect(gaps).toBeLessThanOrEqual(Math.ceil(south.length / (SEA_WALL.gapEvery - 1)));
  });

  it('is shared out between the pieces of the city without a length built twice or left out', () => {
    const quarters: Rect[] = [];
    for (let x = -1000; x < 1000; x += 37) quarters.push({ x0: x, z0: -1000, x1: x + 37, z1: 211 }, { x0: x, z0: 211, x1: x + 37, z1: 1000 });
    const shared = quarters.flatMap((rect) => seaWallPieces(SHORE, rect));
    expect(shared.length).toBe(pieces.length);
    expect(new Set(shared.map((piece) => mid(piece).join('/'))).size).toBe(pieces.length);
  });

  it('follows any beach round its own edge, facing away from the sand, wherever the sea lies', () => {
    fc.assert(
      fc.property(fc.double({ min: 12, max: 90, noNaN: true }), fc.double({ min: 20, max: 320, noNaN: true }), fc.double({ min: -300, max: 300, noNaN: true }), fc.double({ min: -300, max: 300, noNaN: true }), fc.boolean(), (wide, long, x, z, seaWest) => {
        const sand = box(x, z, x + wide, z + long);
        const shore: Shore = { greens: [{ kind: 'sand', rings: [sand] }], water: [{ rings: [seaWest ? box(x - 500, z - 500, x, z + long + 500) : box(x + wide, z - 500, x + wide + 500, z + long + 500)], open: true }] };
        const found = seaWallPieces(shore, EVERYWHERE);
        expect(found.length).toBeGreaterThan(0);
        for (const piece of found) {
          const [mx, mz] = mid(piece);
          // On the outline of the beach.
          expect(Math.min(Math.abs(mx - x), Math.abs(mx - x - wide), Math.abs(mz - z), Math.abs(mz - z - long))).toBeLessThan(1e-6);
          expect(Math.hypot(...piece.town)).toBeCloseTo(1, 9);
          // A stride towards the town leaves the sand, and never ends in the sea.
          const [tx, tz] = [mx + piece.town[0] * 2, mz + piece.town[1] * 2];
          expect(tx > x && tx < x + wide && tz > z && tz < z + long).toBe(false);
          expect(seaWest ? tx < x : tx > x + wide).toBe(false);
        }
      }),
      { numRuns: 60 },
    );
  });
});

describe('the wall itself', () => {
  const build = (ground: Ground): { solids: ReturnType<typeof buildSeaWall>; position: Float32Array; normal: Int8Array; color: Uint8Array } => {
    const trim = new MeshSink({ color: { size: 3, kind: 'byte' } });
    const solids = buildSeaWall(SHORE, EVERYWHERE, ground, trim);
    const { position, normal, attributes } = trim.build()!;
    return { solids, position, normal, color: attributes.color!.array as Uint8Array };
  };

  it('stands breast high above the promenade, its piers a hand higher, its foot well into the sand', () => {
    const { position } = build(FLAT);
    let [top, bottom] = [-Infinity, Infinity];
    for (let i = 1; i < position.length; i += 3) [top, bottom] = [Math.max(top, position[i]!), Math.min(bottom, position[i]!)];
    expect(top).toBeGreaterThan(5 + SEA_WALL.highM);
    expect(top).toBeLessThan(5 + SEA_WALL.highM + 0.25);
    expect(bottom).toBeCloseTo(5 - SEA_WALL.footM, 5);
  });

  it('keeps to the edge of the beach: nothing of it strays a stride from the line it follows', () => {
    const { position } = build(FLAT);
    for (let i = 0; i < position.length; i += 3) {
      const [x, z] = [position[i]!, position[i + 2]!];
      const off = Math.min(...pieces.map(({ from, to }) => {
        const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
        const t = Math.max(0, Math.min(1, ((x - from[0]) * dx + (z - from[1]) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - from[0] - dx * t, z - from[1] - dz * t);
      }));
      expect(off).toBeLessThan(SEA_WALL.thickM + 0.45);
    }
  });

  it('faces every stone outwards, and caps the wall in a paler coping', () => {
    const { position, normal, color } = build(FLAT);
    const tones = new Set<string>();
    for (let v = 0; v < position.length / 3; v += 1) {
      // Four signed bytes a vertex.
      expect(Math.hypot(normal[v * 4]!, normal[v * 4 + 1]!, normal[v * 4 + 2]!) / 127).toBeCloseTo(1, 1);
      tones.add(`${color[v * 3]}/${color[v * 3 + 1]}/${color[v * 3 + 2]}`);
      // Whatever looks up is coping: pale.
      if (normal[v * 4 + 1]! > 114) expect(color[v * 3]!).toBeGreaterThan(180);
    }
    expect(tones.size).toBe(3);
  });

  it('climbs with the promenade where the sea front climbs', () => {
    const hill: Ground = { at: (_, z) => 3 + z * 0.04, normal: () => [0, 1, 0] };
    for (const { from, town } of front) expect(seaWallTop(hill, from, town)).toBeCloseTo(3 + from[1] * 0.04 + SEA_WALL.highM, 6);
    const { solids } = build(hill);
    expect(solids.length).toBe(pieces.length);
  });

  it('is a wall to whoever rides at it: one outline a length, as thick as the stone, counter-clockwise from above', () => {
    const { solids } = build(FLAT);
    expect(solids.length).toBe(pieces.length);
    for (const { ring, heightM } of solids) {
      expect(heightM).toBe(SEA_WALL.highM);
      expect(ring.length).toBe(4);
      // North is up and z runs south: counter-clockwise on the map is negative here.
      const area = ring.reduce((sum, [x, z], i) => sum + x * ring[(i + 1) % 4]![1] - ring[(i + 1) % 4]![0] * z, 0) / 2;
      expect(area).toBeLessThan(0);
      expect(-area).toBeGreaterThan(SEA_WALL.pieceM * 0.7 * SEA_WALL.thickM);
      expect(-area).toBeLessThan(SEA_WALL.pieceM * 1.4 * SEA_WALL.thickM);
    }
  });
});

describe('the sea wall in the city', () => {
  /** A tile on the ocean front of Foz. */
  const ID = { x: 7796, y: 6132 };
  const { origin, widthM, depthM } = tileFrame(ID);
  const at = (eastM: number, southM: number): LngLat => [origin[0] + eastM / METERS_PER_DEG_LNG, origin[1] - southM / METERS_PER_DEG_LAT];
  const ring = (x0: number, z0: number, x1: number, z1: number): LngLat[] => box(x0, z0, x1, z1).map(([x, z]) => at(x, z));
  const side = widthM / CHUNKS;
  /** In the middle of one chunk: the sea, forty metres of sand, then the promenade. */
  const [cx, cz] = [3, 3];
  const [x0, z0] = [cx * side + 40, cz * (depthM / CHUNKS) + 30];
  const CITY: CityTile = {
    ...emptyTile(),
    water: [{ rings: [ring(x0 - 400, z0 - 400, x0, z0 + 600)], open: true }],
    greens: [{ kind: 'sand', rings: [ring(x0, z0, x0 + 40, z0 + 150)] }],
  };
  const tile = prepareTile(toLocalTile(ID, CITY));
  const profiles = gradeStreets(levelled(tile), FLAT, { x0: 0, z0: 0, x1: tile.widthM, z1: tile.depthM });
  const chunk = buildChunk(tile, cx, cz, FLAT, profiles, { cells: 64, coverSize: 64 });
  const bare = buildChunk(prepareTile(toLocalTile(ID, { ...CITY, greens: [] })), cx, cz, FLAT, profiles, { cells: 64, coverSize: 64 });

  it('is built with the rest of the chunk, into the same stone trim', () => {
    const count = (data: typeof chunk.trim): number => (data ? data.position.length / 3 : 0);
    expect(chunk.solids.length).toBeGreaterThan(30);
    expect(bare.solids.length).toBe(0);
    expect(count(chunk.trim)).toBeGreaterThan(count(bare.trim) + chunk.solids.length * 20);
  });

  it('walls the quay where land meets open water, facing the water, on a narrow mole as on a broad bank', () => {
    const moleM = 4;
    // The way round the map's own tiles draw their water: clockwise, seen from above.
    const sea = (...corners: Parameters<typeof ring>): LngLat[] => ring(...corners).reverse();
    const mole: CityTile = { ...emptyTile(), water: [{ rings: [sea(x0 - 400, z0 - 400, x0, z0 + 600)], open: true }, { rings: [sea(x0 + moleM, z0 - 400, x0 + 400, z0 + 600)], open: true }] };
    const { trim } = buildChunk(prepareTile(toLocalTile(ID, mole)), cx, cz, FLAT, profiles, { cells: 64, coverSize: 256 });
    const facing = (east: number, x: number): number => {
      let found = 0;
      const { position, normal } = trim!;
      // Three floats of place and four bytes of normal a vertex.
      for (let v = 0; v < position.length / 3; v += 1) if (Math.sign(normal[v * 4]!) === east && normal[v * 4 + 1] === 0 && Math.abs(position[v * 3]! - x) < 0.5) found += 1;
      return found;
    };
    expect(facing(-1, x0)).toBeGreaterThan(40);
    expect(facing(1, x0 + moleM)).toBeGreaterThan(40);
    expect(facing(1, x0)).toBe(0);
    expect(facing(-1, x0 + moleM)).toBe(0);
  });

  it('gives the map its outlines in degrees, counter-clockwise', () => {
    const local = seaWallPieces(tile, { x0: 0, z0: 0, x1: tile.widthM, z1: tile.depthM });
    expect(chunk.solids.length).toBe(local.length);
    expect(seaWallSolids(tile, [{ ring: [[0, 0], [10, 0], [10, 10]], heightM: 1 }])[0]!.rings[0]![1]![0]).toBeCloseTo(origin[0] + 10 / METERS_PER_DEG_LNG, 9);
    for (const { rings, minHeightM } of chunk.solids) {
      expect(minHeightM).toBe(0);
      const [outline] = rings;
      const area = outline!.reduce((sum, [lng, lat], i) => sum + lng * outline![(i + 1) % outline!.length]![1] - outline![(i + 1) % outline!.length]![0] * lat, 0);
      expect(area).toBeGreaterThan(0);
    }
  });

  it('stops a scooter ridden at it from the promenade, and lets it through at the steps', () => {
    const walls = new WallMap();
    walls.add(chunk.solids, 'chunk');
    const local = seaWallPieces(tile, { x0: 0, z0: 0, x1: tile.widthM, z1: tile.depthM }).filter(({ town }) => town[0] > 0.99).sort((a, b) => mid(a)[1] - mid(b)[1]);
    const walled = mid(local[3]!);
    const through = walls.slide(at(walled[0] + 6, walled[1]), at(walled[0] - 6, walled[1]), 0.3);
    expect(through.kept).toBeLessThan(0.6);
    expect(through.hit).toBeDefined();
    // Over the top of it there is nothing in the way.
    expect(walls.slide(at(walled[0] + 6, walled[1]), at(walled[0] - 6, walled[1]), SEA_WALL.highM + 0.1).kept).toBe(1);
    const gap = local.findIndex((piece, i) => i > 0 && mid(piece)[1] - mid(local[i - 1]!)[1] > SEA_WALL.pieceM * 1.5);
    expect(gap).toBeGreaterThan(0);
    const open = (mid(local[gap]!)[1] + mid(local[gap - 1]!)[1]) / 2;
    expect(walls.slide(at(walled[0] + 6, open), at(walled[0] - 6, open), 0.3).kept).toBe(1);
  });
});
