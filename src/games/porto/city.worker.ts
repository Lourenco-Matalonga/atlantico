/** The city's workshop: downloads, decodes and builds away from the main thread. */
import { blockBuffers, buildBlock, buildChunk, chunkBuffers, describeSignal, prepareTile, type PreparedTile } from './chunkBuilder';
import { BLOCK_PATCH, CHUNK_PATCH, TILE_PATCH, type CityJobs, type JobName, type Request } from './cityProtocol';
import { gradeStreets, type Profile } from './grading';
import { BLOCKS, CHUNKS, HeightPatch, PATCH_MARGIN, bridgePins, levelled, localStreets, tileFrame, toLocalTile } from './localTile';
import { DEM_TILE_PX } from './demLoader';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from './geoPhysics';
import { buffersOf } from './meshSink';
import { decodeTile, type CityTile, type TileId } from './osmTiles';
import { paintCity, textureBuffers } from './pbrTextures';
import type { Street } from './roads';
import { paintSigns } from './signPainter';
import { findJunctions } from './streetSurface';

/** A footpath this wide is a street without cars, where people stroll. */
const PROMENADE_M = 5;

/** A request nobody answers is a failed one: given up, and asked again by the stream. */
const GIVE_UP_MS = 25_000;

const tiles = new Map<string, PreparedTile>();
const rawStreets = new Map<string, CityTile['streets']>();
const profiles = new Map<string, Profile[]>();
const keyOf = ({ x, y }: TileId): string => `${x}/${y}`;

function tileFor(id: TileId): PreparedTile {
  const tile = tiles.get(keyOf(id));
  if (!tile) throw new Error(`Tile ${keyOf(id)} is not here`);
  return tile;
}

type Handlers = { [K in JobName]: (ask: CityJobs[K]['ask']) => Promise<[CityJobs[K]['answer'], Transferable[]]> | [CityJobs[K]['answer'], Transferable[]] };

const handlers: Handlers = {
  async tile({ id, url }) {
    const response = await fetch(url, { signal: AbortSignal.timeout(GIVE_UP_MS) });
    // Even open sea has a tile here. One that is missing is a map that failed, and must never pass for a Porto without streets.
    if (!response.ok) throw new Error(`HTTP ${response.status} for map tile ${keyOf(id)}`);
    const city = decodeTile(await response.arrayBuffer(), id);
    const tile = prepareTile(toLocalTile(id, city));
    tiles.set(keyOf(id), tile);
    rawStreets.set(keyOf(id), city.streets);
    const onFoot = city.paths.map(({ path, widthM }): Street => ({ path, widthM, kind: 'minor', oneway: false, bridge: false, speedMs: 1.3 }));
    const walks = onFoot.filter(({ widthM }) => widthM >= PROMENADE_M);
    const footways = [...onFoot.filter(({ widthM }) => widthM < PROMENADE_M), ...city.streets.filter(({ kind }) => kind === 'service')];
    return [{ streets: city.streets, walks, footways, names: city.names, water: city.water.map(({ rings }) => rings), signals: tile.signalled.map((junction) => describeSignal(tile, junction)) }, []];
  },
  grade({ id, heights }) {
    const tile = tileFor(id);
    const natural = HeightPatch.forTile(tile, heights, TILE_PATCH, -PATCH_MARGIN, -PATCH_MARGIN);
    const raw = rawStreets.get(keyOf(id));
    if (raw) {
      const { origin } = tileFrame(id);
      const groundAt = (lng: number, lat: number): number => natural.at((lng - origin[0]) * METERS_PER_DEG_LNG, (origin[1] - lat) * METERS_PER_DEG_LAT);
      const streets = localStreets(id, raw, groundAt);
      const updated: PreparedTile = { ...tile, streets, junctions: findJunctions(streets) };
      tiles.set(keyOf(id), updated);
      rawStreets.delete(keyOf(id));
      profiles.set(keyOf(id), gradeStreets(levelled(updated), natural, { x0: 0, z0: 0, x1: updated.widthM, z1: updated.depthM }, bridgePins(id)));
      return [null, []];
    }
    profiles.set(keyOf(id), gradeStreets(levelled(tile), natural, { x0: 0, z0: 0, x1: tile.widthM, z1: tile.depthM }, bridgePins(id)));
    return [null, []];
  },
  chunk({ id, cx, cz, heights, options }) {
    const tile = tileFor(id);
    const graded = profiles.get(keyOf(id));
    if (!graded) throw new Error(`Tile ${keyOf(id)} has not been graded`);
    const side = DEM_TILE_PX / CHUNKS;
    const chunk = buildChunk(tile, cx, cz, HeightPatch.forTile(tile, heights, CHUNK_PATCH, cx * side - PATCH_MARGIN, cz * side - PATCH_MARGIN), graded, options);
    const sheet = paintSigns(chunk.signs);
    return [{ ...chunk, signs: [], sheet }, [...chunkBuffers(chunk), ...(sheet ? [sheet.image, ...buffersOf(sheet.mesh)] : [])]];
  },
  block({ id, bx, bz, heights, coverSize }) {
    const tile = tileFor(id);
    const side = DEM_TILE_PX / BLOCKS;
    const block = buildBlock(tile, bx, bz, HeightPatch.forTile(tile, heights, BLOCK_PATCH, bx * side - PATCH_MARGIN, bz * side - PATCH_MARGIN), coverSize);
    return [block, blockBuffers(block)];
  },
  drop({ id }) {
    tiles.delete(keyOf(id));
    rawStreets.delete(keyOf(id));
    profiles.delete(keyOf(id));
    return [null, []];
  },
  textures({ facades, ground }) {
    const textures = paintCity(facades, ground);
    return [textures, textureBuffers(textures)];
  },
};

addEventListener('message', ({ data }: MessageEvent<Request>) => {
  const { seq, job, ask } = data;
  void (async () => {
    try {
      const [answer, buffers] = await (handlers[job] as (ask: unknown) => ReturnType<Handlers[JobName]>)(ask);
      postMessage({ seq, answer }, { transfer: buffers });
    } catch (error) {
      postMessage({ seq, error: error instanceof Error ? error.message : String(error) });
    }
  })();
});
