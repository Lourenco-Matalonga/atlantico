/** Turns decoded map data into everything one piece of the city needs: ground, streets, houses, planting and street furniture. Pure; runs in the worker. */
import { WATER_LEVEL_M } from './demLoader';
import { CoverageMap } from './coverage';
import { bearingBetween } from './geoPhysics';
import { gradeGround, type Profile } from './grading';
import { isHeroPlot } from './heroSites';
import { belongsTo, belowDeck, buildHouse, houseSinks, triangulate, type HouseContext, type SignSpec } from './houses';
import { BLOCKS, CHUNKS, boundsOf, bridgeCeiling, bridgeFloor, inRect, levelled, nearestOnLine, overlaps, type Ground, type LocalTile, type Point, type Rect } from './localTile';
import { MeshSink, buffersOf, rgb, type MeshData } from './meshSink';
import { isOldTown, seedAt } from './osmTiles';
import type { SignalJunction } from './signals';
import { buildSeaWall, seaWallSolids } from './seaWall';
import { buildStairs } from './stairs';
import { CLUTTER } from './streetFurniture';
import { StreetField, alongArm, buildPaint, buildSurface, buildTerrain, fieldFor, findJunctions, rankOf, walkLine, type Arm, type Junction } from './streetSurface';
import { SIDEWALK_LIFT_M, gridBuffers, type SurfaceGrid } from './surfaceMap';
import type { Solid } from './walls';

/** Layers of the ground cover map. */
export const COVER = { grass: 0, sand: 1, water: 2, paved: 3 } as const;
/** Half-strength paving is plain granite slabs; full strength is a patterned square. */
const SLABS = 128;
/** How far back from the water's edge a quay is paved where the map says nothing. */
const QUAY_M = 9;
/** Between a pavement and the houses behind it, nobody leaves bare earth. */
const FORECOURT_M = 6;
const PATH_VERGE_M = 8;
/** A name plate stands this far back from every kerb: a van swinging round the corner needs the room. */
const POST_KERB_M = 0.7;

export interface ChunkData {
  terrain: MeshData | null;
  /** RGBA cover map over the chunk; see `COVER`. */
  cover: Uint8Array<ArrayBuffer>;
  coverSize: number;
  surface: MeshData | null;
  paint: MeshData | null;
  walls: MeshData | null;
  roofs: MeshData | null;
  trim: MeshData | null;
  ponds: MeshData | null;
  /** x, y, z, yaw, width */
  balconies: Float32Array;
  /** Lit shop windows: x, y, z of where each throws its light from after dark */
  glows: Float32Array;
  /** x, y, z, height, yaw, species */
  trees: Float32Array;
  /** x, y, z, yaw, model (0 = cast-iron lantern, 1 = tall avenue light) */
  lamps: Float32Array;
  /** x, y, z, yaw, reach of the arm over the road, compass heading of the traffic it speaks to, junction index */
  signals: Float32Array;
  junctions: SignalJunction[];
  signs: SignSpec[];
  /** Name-plate posts: x, y, z, yaw */
  posts: Float32Array;
  /** Bollards, bins, pillar boxes, café tables and washing lines: x, y, z, yaw, kind (see `CLUTTER`), tone */
  clutter: Float32Array;
  /** Zebra crossings: x, z, direction of the street (x, z), half its width */
  zebras: Float32Array;
  solids: Solid[];
  /** The ground underfoot, for wheels and shoes. */
  underfoot: SurfaceGrid;
}

export interface BlockData {
  terrain: MeshData | null;
  cover: Uint8Array<ArrayBuffer>;
  coverSize: number;
  walls: MeshData | null;
  roofs: MeshData | null;
}

export interface PreparedTile extends LocalTile {
  junctions: Junction[];
  signalled: Junction[];
}

export interface ChunkOptions {
  /** Street grid cells along the chunk's side; a multiple of 16. */
  cells: number;
  coverSize: number;
}

export function prepareTile(tile: LocalTile): PreparedTile {
  const junctions = findJunctions(tile.streets);
  const signalled: Junction[] = [];
  const weight = (j: Junction): number => j.arms.reduce((sum, { street }) => sum + rankOf(street), 0);
  const worthy = junctions.filter((j) => j.arms.filter(({ street }) => rankOf(street) >= 2).length >= 3);
  for (const junction of worthy.sort((a, b) => weight(b) - weight(a))) {
    if (signalled.every((other) => Math.hypot(other.at[0] - junction.at[0], other.at[1] - junction.at[1]) > 34)) signalled.push(junction);
  }
  return { ...tile, junctions, signalled };
}

export function describeSignal(tile: LocalTile, junction: Junction): SignalJunction {
  const at = tile.toLngLat(junction.at);
  const main = junction.arms.reduce((a, b) => (rankOf(b.street) > rankOf(a.street) ? b : a));
  const towards = tile.toLngLat([junction.at[0] + main.direction[0] * 20, junction.at[1] + main.direction[1] * 20]);
  return { at, axisDeg: bearingBetween(at, towards), seed: seedAt(at) };
}

export function chunkRect({ widthM, depthM }: Pick<LocalTile, 'widthM' | 'depthM'>, cx: number, cz: number, across: number = CHUNKS): Rect {
  return { x0: (cx * widthM) / across, z0: (cz * depthM) / across, x1: ((cx + 1) * widthM) / across, z1: ((cz + 1) * depthM) / across };
}

/**
 * @param natural the bare ground, before any street was built on it
 * @param profiles the tile's streets and paths, levelled by `gradeStreets`
 */
export function buildChunk(tile: PreparedTile, cx: number, cz: number, natural: Ground, profiles: readonly Profile[], options: ChunkOptions): ChunkData {
  const rect = chunkRect(tile, cx, cz);
  const field = fieldFor(tile, rect, options.cells);
  const height = gradeGround(levelled(tile), profiles, rect, options.cells, natural, bridgeCeiling(tile.id), bridgeFloor(tile.id));
  const cover = coverFor(tile, rect, options.coverSize, false);

  const sinks = houseSinks();
  const context: HouseContext = { tile, rect, field, height, detailed: true };
  const houses = tile.houses.filter((house) => belongsTo(house, rect)).flatMap((house) => belowDeck(house, height) ?? []);
  // A hero building is modelled by hand: its plot keeps its walls for whoever runs into them, and gets no generic façade.
  for (const house of houses) if (!isHeroPlot(house.source.center, house.source.areaM2)) buildHouse(house, context, sinks);
  buildShore(tile, rect, height, cover, sinks.trim);
  buildStairs(tile.paths, rect, height, sinks.trim);
  const seaWall = buildSeaWall(tile, rect, height, sinks.trim);

  const furniture = furnish(tile, rect, field, height, cover, sinks.signs);
  const clutter = new Float32Array([...furniture.clutter, ...hangLaundry(sinks.balconies, tile, height)]);
  const { paint, zebras } = buildPaint(tile, tile.junctions, rect, height);
  return {
    terrain: buildTerrain(field, height).build(),
    cover: cover.data,
    coverSize: options.coverSize,
    surface: buildSurface(field, height).build(),
    paint: paint.build(),
    walls: sinks.walls.build(),
    roofs: sinks.roofs.build(),
    trim: sinks.trim.build(),
    ponds: buildPonds(tile, rect, height).build(),
    balconies: new Float32Array(sinks.balconies),
    glows: new Float32Array(sinks.glows),
    ...furniture,
    clutter,
    signs: sinks.signs,
    zebras: new Float32Array(zebras.flatMap(({ at, direction, halfM }) => [...at, ...direction, halfM])),
    underfoot: field.underfoot(height),
    solids: [...houses.map(({ source: { rings, heightM, minHeightM } }) => ({ rings, heightM, minHeightM })), ...seaWallSolids(tile, seaWall)],
  };
}

export function chunkBuffers(chunk: ChunkData): ArrayBuffer[] {
  const { terrain, surface, paint, walls, roofs, trim, ponds, cover, balconies, glows, trees, lamps, signals, posts, clutter, zebras, underfoot } = chunk;
  return [...[terrain, surface, paint, walls, roofs, trim, ponds].flatMap(buffersOf), ...[cover, balconies, glows, trees, lamps, signals, posts, clutter, zebras].map((a) => a.buffer as ArrayBuffer), ...gridBuffers(underfoot)];
}

/** Houses this small vanish into their neighbours on the skyline. */
const SKYLINE_MIN_M2 = 32;
const BLOCK_CHUNKS = CHUNKS / BLOCKS;
const BLOCK_TERRAIN = 8;

/** A quarter of a tile as seen from a distance: simple houses on coarse ground with the streets painted on. */
export function buildBlock(tile: PreparedTile, bx: number, bz: number, height: Ground, coverSize: number): BlockData {
  const rect = chunkRect(tile, bx, bz, BLOCKS);
  const cover = coverFor(tile, rect, coverSize, true);
  const sinks = houseSinks();
  const context: HouseContext = { tile, rect, field: new StreetField(1, rect), height, detailed: false };
  const wallCells: number[] = [];
  const roofCells: number[] = [];
  const terrain = new MeshSink({ uv: { size: 2, kind: 'float' }, cell: { size: 4, kind: 'byte' } });
  for (let j = 0; j < BLOCK_CHUNKS; j += 1) {
    for (let i = 0; i < BLOCK_CHUNKS; i += 1) {
      const [cx, cz] = [bx * BLOCK_CHUNKS + i, bz * BLOCK_CHUNKS + j];
      const cell = cellOf(tile, cx, cz);
      const part = chunkRect(tile, cx, cz);
      distantGround(terrain, part, rect, height, BLOCK_TERRAIN, cell);
      for (const house of tile.houses) {
        if (house.source.areaM2 < SKYLINE_MIN_M2 || !belongsTo(house, part) || isHeroPlot(house.source.center, house.source.areaM2)) continue;
        const [w, r] = [sinks.walls.count, sinks.roofs.count];
        const kept = belowDeck(house, height);
        if (kept) buildHouse(kept, context, sinks);
        for (let k = w; k < sinks.walls.count; k += 1) wallCells.push(...cell, 0, 0);
        for (let k = r; k < sinks.roofs.count; k += 1) roofCells.push(...cell, 0, 0);
      }
    }
  }
  const withCells = (data: MeshData | null, cells: number[]): MeshData | null => data && { ...data, attributes: { ...data.attributes, cell: { size: 4, array: new Uint8Array(cells) } } };
  return { terrain: terrain.build(), cover: cover.data, coverSize, walls: withCells(sinks.walls.build(), wallCells), roofs: withCells(sinks.roofs.build(), roofCells) };
}

export function blockBuffers(block: BlockData): ArrayBuffer[] {
  return [...[block.terrain, block.walls, block.roofs].flatMap(buffersOf), block.cover.buffer as ArrayBuffer];
}

/** Address of a chunk in the 64 × 64 map of chunks that are shown in full. */
export function cellOf({ id }: Pick<LocalTile, 'id'>, cx: number, cz: number): readonly [number, number] {
  return [(id.x % 8) * CHUNKS + cx, (id.y % 8) * CHUNKS + cz];
}

// ------------------------------------------------------------------------------ ground

function coverFor(tile: PreparedTile, rect: Rect, size: number, painted: boolean): CoverageMap {
  const cover = new CoverageMap(size, rect, 4);
  const near = (rings: readonly (readonly Point[])[]): boolean => overlaps(boundsOf(rings[0]!), rect);
  for (const { kind, rings } of tile.greens) if (near(rings)) cover.fill(rings, kind === 'sand' ? COVER.sand : COVER.grass);
  for (const { rings, open } of tile.water) {
    if (near(rings)) cover.fill(rings, COVER.water);
    // A quay is paved to its edge: land by the river that the map gives no surface is stone, not bare earth.
    if (open && overlaps(boundsOf(rings[0]!), rect, QUAY_M)) for (const ring of rings) cover.stroke([...ring, ring[0]!], QUAY_M, COVER.paved, SLABS);
  }
  for (const rings of tile.plazas) if (near(rings)) cover.fill(rings, COVER.paved);
  if (!painted) for (const { points, halfM } of tile.paths) if (overlaps(boundsOf(points), rect, 16)) cover.stroke(points, halfM + PATH_VERGE_M, COVER.paved, SLABS);
  for (const { points, halfM, sidewalkM } of tile.streets) {
    if (!overlaps(boundsOf(points), rect, 16)) continue;
    if (painted) cover.stroke(points, halfM + sidewalkM * 0.5, COVER.paved);
    else if (sidewalkM > 0) cover.stroke(points, halfM + sidewalkM + FORECOURT_M, COVER.paved, SLABS);
  }
  return cover;
}

/** Skyline ground: `sink` takes uv and a cell. It lies a little low, so it never shows through the street-level kind. */
function distantGround(sink: MeshSink, part: Rect, whole: Rect, height: Ground, cells: number, cell: readonly number[]): void {
  const start = sink.count;
  for (let j = 0; j <= cells; j += 1) {
    for (let i = 0; i <= cells; i += 1) {
      const x = part.x0 + ((part.x1 - part.x0) * i) / cells;
      const z = part.z0 + ((part.z1 - part.z0) * j) / cells;
      const [nx, ny, nz] = height.normal(x, z);
      sink.vertex(x, height.at(x, z) - 0.35, z, nx, ny, nz, (x - whole.x0) / (whole.x1 - whole.x0), (z - whole.z0) / (whole.z1 - whole.z0), ...cell);
    }
  }
  const at = (i: number, j: number): number => start + j * (cells + 1) + i;
  for (let j = 0; j < cells; j += 1) for (let i = 0; i < cells; i += 1) sink.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
}

/** How far behind the water's edge to look for what the bank is made of. */
const INLAND_M = [5, 2.5, 1.5] as const;

/** Quay walls where the city meets the river, sloping banks where nature does. */
function buildShore(tile: LocalTile, rect: Rect, height: Ground, cover: CoverageMap, trim: MeshSink): void {
  const STONE = rgb('#8f8878');
  const COPING = rgb('#c4bba9');
  const SAND = rgb('#cdb78c');
  const EARTH = rgb('#6d6a4c');
  for (const { rings, open } of tile.water) {
    if (!open || !overlaps(boundsOf(rings[0]!), rect)) continue;
    for (const ring of rings) {
      // Outlines run with the water on their right, seen from above: walked backwards it is on the left, and so looks the wall.
      ring.forEach((b, i) => {
        const a = ring[(i + 1) % ring.length]!;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const pieces = Math.max(1, Math.ceil(length / 6));
        if (length < 0.05) return;
        const [nx, nz] = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
        for (let k = 0; k < pieces; k += 1) {
          const p: Point = [a[0] + ((b[0] - a[0]) * k) / pieces, a[1] + ((b[1] - a[1]) * k) / pieces];
          const q: Point = [a[0] + ((b[0] - a[0]) * (k + 1)) / pieces, a[1] + ((b[1] - a[1]) * (k + 1)) / pieces];
          const mid: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          if (!inRect(rect, mid)) continue;
          // On a mole five metres in may be the water on its other side: look nearer then.
          const land = INLAND_M.map((inM): Point => [mid[0] - nx * inM, mid[1] - nz * inM]).find((at) => cover.sample(at, COVER.water) <= 0.5);
          // Two pieces of one river share this edge.
          if (!land) continue;
          const soft = cover.sample(land, COVER.sand) > 0.4 ? SAND : cover.sample(land, COVER.grass) > 0.6 ? EARTH : null;
          const lean = soft ? 7 : 0;
          const top = (at: Point): number => height.at(at[0], at[1]) + (soft ? 0.02 : 0.16);
          const v = (at: Point, out: number, y: number, n: readonly [number, number, number], c: readonly [number, number, number]): number => trim.vertex(at[0] + nx * out, y, at[1] + nz * out, ...n, ...c);
          const face = soft ? ([nx * 0.4, 0.9, nz * 0.4] as const) : ([nx, 0, nz] as const);
          const color = soft ?? STONE;
          trim.quad(v(q, 0.3 + lean, -1.2, face, color), v(p, 0.3 + lean, -1.2, face, color), v(p, 0.3, top(p), face, color), v(q, 0.3, top(q), face, color));
          const flat = [0, 1, 0] as const;
          const lip = soft ?? COPING;
          trim.quad(v(q, 0.3, top(q), flat, lip), v(p, 0.3, top(p), flat, lip), v(p, -0.6, top(p), flat, lip), v(q, -0.6, top(q), flat, lip));
        }
      });
    }
  }
}

function buildPonds(tile: LocalTile, rect: Rect, height: Ground): MeshSink {
  const sink = new MeshSink();
  for (const { rings, open } of tile.water) {
    const box = boundsOf(rings[0]!);
    if (open || !inRect(rect, [(box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2])) continue;
    const points = rings.flat();
    const level = Math.max(WATER_LEVEL_M, Math.min(...points.map(([x, z]) => height.at(x, z))) - 0.12);
    const start = points.map(([x, z]) => sink.vertex(x, level, z, 0, 1, 0));
    for (const [a, b, c] of triangulate(rings)) sink.triangle(start[a]!, start[b]!, start[c]!);
  }
  return sink;
}

// ------------------------------------------------------------------------------ furniture

const dice = ([x, z]: Point, salt: number): number => {
  const h = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43_758.5453;
  return h - Math.floor(h);
};

/** Washing hangs from one balcony in five of the old town, above the heads of the street. */
export function hangLaundry(balconies: readonly number[], tile: Pick<LocalTile, 'toLngLat'>, height: Ground): number[] {
  const lines: number[] = [];
  for (let row = 0; row < balconies.length; row += 5) {
    const [x, y, z, yaw] = [balconies[row]!, balconies[row + 1]!, balconies[row + 2]!, balconies[row + 3]!];
    if (dice([x, z + y], 21) > 0.2 || y - height.at(x, z) < 4.5 || !isOldTown(tile.toLngLat([x, z]))) continue;
    lines.push(x, y, z, yaw, CLUTTER.laundry, dice([x + y, z], 22));
  }
  return lines;
}

/** Where people sit outside: the trades that put tables on the pavement. */
const TERRACED: ReadonlySet<string> = new Set(['cafe', 'restaurant', 'bakery']);

function furnish(tile: PreparedTile, rect: Rect, field: StreetField, height: Ground, cover: CoverageMap, signs: SignSpec[]): Pick<ChunkData, 'trees' | 'lamps' | 'signals' | 'junctions' | 'posts'> & { clutter: number[] } {
  const trees: number[] = [];
  const clutter: number[] = [];
  const lamps: number[] = [];
  const signals: number[] = [];
  const posts: number[] = [];
  const junctions: SignalJunction[] = [];
  const nearJunction = (at: Point, margin: number): boolean => tile.junctions.some((j) => Math.hypot(j.at[0] - at[0], j.at[1] - at[1]) < j.radiusM + margin);
  /** On the pavement, clear of houses and of every carriageway. */
  const free = (at: Point, clearM: number, kerbM = 0.2): boolean => inRect(rect, at) && field.read(field.indoors, at, 1) === 0 && field.read(field.wall, at, 0) > clearM && field.read(field.road, at, 0) > kerbM;
  const beside = ({ at, direction }: { at: Point; direction: Point }, right: number): Point => [at[0] - direction[1] * right, at[1] + direction[0] * right];

  // Lamps and avenue trees
  for (const street of tile.streets) {
    const rank = rankOf(street);
    if (rank < 1 || rank > 5 || !overlaps(boundsOf(street.points), rect, 8)) continue;
    const { halfM, sidewalkM, points } = street;
    const tall = rank >= 3 && !street.cobbled ? 1 : 0;
    let side = 1;
    for (const spot of walkLine(points, tall ? 30 : 24, 9)) {
      side = -side;
      const at = beside(spot, side * (halfM + 0.45));
      if (!free(at, 0.6) || nearJunction(at, 1.5)) continue;
      const inwards: Point = [spot.direction[1] * side, -spot.direction[0] * side];
      lamps.push(at[0], height.at(...at) + SIDEWALK_LIFT_M, at[1], Math.atan2(inwards[0], inwards[1]), tall);
    }
    if (rank < 3 || sidewalkM < 2.3 || dice(points[0]!, 1) > 0.62) continue;
    for (const spot of walkLine(points, 10.5, 5)) {
      for (const s of [-1, 1]) {
        const at = beside(spot, s * (halfM + 1.15));
        if (!free(at, 2) || nearJunction(at, 5) || dice(at, 2) > 0.82) continue;
        trees.push(at[0], height.at(...at) + SIDEWALK_LIFT_M, at[1], 6.5 + dice(at, 3) * 3, dice(at, 4) * 6.28, 0);
      }
    }
  }

  // Bollards, litter bins and pillar boxes
  for (const street of tile.streets) {
    const rank = rankOf(street);
    if (rank < 1 || rank > 5 || !overlaps(boundsOf(street.points), rect, 8)) continue;
    const { halfM, sidewalkM, points, cobbled } = street;
    const stand = (at: Point, yaw: number, kind: number): void => void clutter.push(at[0], height.at(...at) + SIDEWALK_LIFT_M, at[1], yaw, kind, dice(at, 10));
    // Granite bollards keep wheels off the pavements of the old town.
    if (cobbled && sidewalkM >= 1.2 && dice(points[0]!, 11) < 0.55) {
      const side = dice(points[0]!, 12) < 0.5 ? -1 : 1;
      for (const spot of walkLine(points, 4.5, 3)) {
        const at = beside(spot, side * (halfM + 0.3));
        if (free(at, 0.5, 0.12) && !nearJunction(at, 2.5)) stand(at, 0, CLUTTER.bollard);
      }
    }
    if (sidewalkM < 1.6) continue;
    for (const spot of walkLine(points, 64, 21)) {
      const side = dice(spot.at, 13) < 0.5 ? -1 : 1;
      const at = beside(spot, side * (halfM + 0.6));
      if (free(at, 0.5) && !nearJunction(at, 3)) stand(at, Math.atan2(-spot.direction[1] * side, spot.direction[0] * side), CLUTTER.bin);
    }
    if (rank < 2 || sidewalkM < 2.3 || dice(points[0]!, 14) > 0.4) continue;
    for (const spot of walkLine(points, 380, 37)) {
      const at = beside(spot, halfM + 0.75);
      // Its slot faces whoever walks past on the pavement.
      if (free(at, 0.6) && !nearJunction(at, 4)) stand(at, Math.atan2(spot.direction[1], -spot.direction[0]), CLUTTER.postbox);
    }
  }

  // Café terraces: tables outside every place that serves, where the pavement has the room
  const walks = [...tile.streets.filter(({ sidewalkM }) => sidewalkM >= 2.6).map(({ points, halfM, sidewalkM }) => ({ points, edgeM: halfM + sidewalkM - 1, kerbM: 1 })), ...tile.paths.filter(({ halfM, steps }) => halfM >= 2.2 && !steps).map(({ points, halfM }) => ({ points, edgeM: halfM - 1.1, kerbM: 0 }))];
  for (const { at: door, source } of tile.shops) {
    if (!TERRACED.has(source.kind) || !inRect({ x0: rect.x0 - 26, z0: rect.z0 - 26, x1: rect.x1 + 26, z1: rect.z1 + 26 }, door)) continue;
    let best: { near: NonNullable<ReturnType<typeof nearestOnLine>>; edgeM: number; kerbM: number } | null = null;
    for (const { points, edgeM, kerbM } of walks) {
      if (!overlaps(boundsOf(points), { x0: door[0], z0: door[1], x1: door[0], z1: door[1] }, 24)) continue;
      const near = nearestOnLine(points, door);
      if (near && near.distanceM < 22 && (!best || near.distanceM < best.near.distanceM)) best = { near, edgeM, kerbM };
    }
    if (!best) continue;
    const { near, edgeM, kerbM } = best;
    const side = near.sideM >= 0 ? 1 : -1;
    for (const along of [-2.7, 0, 2.7]) {
      const on: Point = [near.at[0] + near.direction[0] * along, near.at[1] + near.direction[1] * along];
      const at = beside({ at: on, direction: near.direction }, side * edgeM);
      if (!free(at, 0.75, kerbM) || nearJunction(at, 2)) continue;
      clutter.push(at[0], height.at(...at) + (kerbM > 0 ? SIDEWALK_LIFT_M : 0.02), at[1], Math.atan2(near.direction[0], near.direction[1]) + dice(at, 15) * 0.5, CLUTTER.table, dice(door, 16));
    }
  }

  // Parks and woods
  for (const { kind, rings } of tile.greens) {
    if (kind === 'sand') continue;
    const box = boundsOf(rings[0]!);
    if (!overlaps(box, rect)) continue;
    const pitch = kind === 'wood' ? 6.5 : 10;
    for (let x = Math.ceil(Math.max(box.x0, rect.x0) / pitch) * pitch; x < Math.min(box.x1, rect.x1); x += pitch) {
      for (let z = Math.ceil(Math.max(box.z0, rect.z0) / pitch) * pitch; z < Math.min(box.z1, rect.z1); z += pitch) {
        const at: Point = [x + (dice([x, z], 5) - 0.5) * pitch * 0.9, z + (dice([x, z], 6) - 0.5) * pitch * 0.9];
        if (dice(at, 7) > (kind === 'wood' ? 0.86 : 0.42)) continue;
        if (!inRect(rect, at) || cover.sample(at, COVER.grass) < 0.7 || cover.sample(at, COVER.water) > 0 || cover.sample(at, COVER.paved) > 0.7) continue;
        if (field.read(field.walk, at, 9) < 0.8 || field.read(field.path, at, 9) < 0.7 || !free(at, 2.2)) continue;
        const roll = dice(at, 8);
        trees.push(at[0], height.at(...at) - 0.05, at[1], 5 + roll * 6, roll * 40, roll > (kind === 'wood' ? 0.45 : 0.8) ? 1 : 0);
      }
    }
  }

  // Traffic lights, one head for each way into the junction
  for (const junction of tile.signalled) {
    if (!inRect({ x0: rect.x0 - 25, z0: rect.z0 - 25, x1: rect.x1 + 25, z1: rect.z1 + 25 }, junction.at)) continue;
    const index = junctions.length;
    junctions.push(describeSignal(tile, junction));
    for (const arm of junction.arms) {
      const { street } = arm;
      if (rankOf(street) < 1 || (street.oneway && arm.step === 1)) continue;
      const stop = alongArm(arm, junction.radiusM + 4.6);
      if (!stop) continue;
      const at = beside(stop, -(street.halfM + 0.5));
      if (!free(at, 0.25)) continue;
      const here = tile.toLngLat(stop.at);
      const next = tile.toLngLat([stop.at[0] - stop.direction[0] * 10, stop.at[1] - stop.direction[1] * 10]);
      signals.push(at[0], height.at(...at) + SIDEWALK_LIFT_M, at[1], Math.atan2(stop.direction[0], stop.direction[1]), rankOf(street) >= 3 ? street.halfM * (street.oneway ? 1 : 0.6) : 0, bearingBetween(here, next), index);
    }
  }

  // Blue-and-white name plates
  for (const junction of tile.junctions) {
    const told = new Set<string>();
    if (!inRect({ x0: rect.x0 - 12, z0: rect.z0 - 12, x1: rect.x1 + 12, z1: rect.z1 + 12 }, junction.at)) continue;
    for (const arm of junction.arms) {
      const name = told.size < 2 ? nameAlong(tile, arm) : null;
      if (!name || told.has(name)) continue;
      const spot = alongArm(arm, junction.radiusM + 1.6);
      if (!spot) continue;
      const at = [1, -1].map((s) => beside(spot, s * (arm.street.halfM + 0.85))).find((p) => free(p, 0.3, POST_KERB_M));
      if (!at) continue;
      told.add(name);
      const y = height.at(...at) + SIDEWALK_LIFT_M;
      const yaw = Math.atan2(-spot.direction[1], spot.direction[0]);
      posts.push(at[0], y, at[1], yaw);
      for (const turn of [0, Math.PI]) {
        const face = yaw + turn;
        signs.push({ text: name, look: 'street', at: [at[0] + Math.sin(face) * 0.05, y + 2.72, at[1] + Math.cos(face) * 0.05], yaw: face, width: 1.35, height: 0.42 });
      }
    }
  }
  return { trees: new Float32Array(trees), lamps: new Float32Array(lamps), signals: new Float32Array(signals), posts: new Float32Array(posts), junctions, clutter };
}

function nameAlong(tile: LocalTile, arm: Arm): string | null {
  const spot = alongArm(arm, 9);
  if (!spot) return null;
  let best: { name: string; distance: number } | null = null;
  for (const { name, points } of tile.names) {
    const near = nearestOnLine(points, spot.at);
    if (!near || near.distanceM > 5 || (best && near.distanceM >= best.distance)) continue;
    if (Math.abs(near.direction[0] * spot.direction[0] + near.direction[1] * spot.direction[1]) > 0.85) best = { name, distance: near.distanceM };
  }
  return best?.name ?? null;
}

