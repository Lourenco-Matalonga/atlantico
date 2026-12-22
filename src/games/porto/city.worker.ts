/** The city's workshop: downloads, decodes and builds away from the main thread. */
import { blockBuffers, buildBlock, buildChunk, chunkBuffers, describeSignal, prepareTile, type PreparedTile } from './chunkBuilder';
import { BLOCK_PATCH, CHUNK_PATCH, type CityJobs, type JobName, type Request } from './cityProtocol';
import { BLOCKS, CHUNKS, HeightPatch, PATCH_MARGIN, toLocalTile } from './localTile';
import { DEM_TILE_PX } from './demLoader';
import { buffersOf } from './meshSink';
import { decodeTile, type TileId } from './osmTiles';
import { paintCity, textureBuffers } from './pbrTextures';
import { paintSigns } from './signPainter';

const tiles = new Map<string, PreparedTile>();
const keyOf = ({ x, y }: TileId): string => `${x}/${y}`;

function tileFor(id: TileId): PreparedTile {
  const tile = tiles.get(keyOf(id));
  if (!tile) throw new Error(`Tile ${keyOf(id)} is not here`);
  return tile;
}

type Handlers = { [K in JobName]: (ask: CityJobs[K]['ask']) => Promise<[CityJobs[K]['answer'], Transferable[]]> | [CityJobs[K]['answer'], Transferable[]] };

const handlers: Handlers = {
  async tile({ id, url }) {
    const response = await fetch(url);
    // Open sea and empty country have no tile at all.
    if (!response.ok && response.status !== 404 && response.status !== 204) throw new Error(`HTTP ${response.status} for map tile ${keyOf(id)}`);
    const city = decodeTile(response.ok ? await response.arrayBuffer() : new ArrayBuffer(0), id);
    const tile = prepareTile(toLocalTile(id, city));
    tiles.set(keyOf(id), tile);
    return [{ streets: city.streets, names: city.names, water: city.water.filter(({ open }) => open).map(({ rings }) => rings), signals: tile.signalled.map((junction) => describeSignal(tile, junction)) }, []];
  },
  chunk({ id, cx, cz, heights, options }) {
    const tile = tileFor(id);
    const side = DEM_TILE_PX / CHUNKS;
    const chunk = buildChunk(tile, cx, cz, HeightPatch.forTile(tile, heights, CHUNK_PATCH, cx * side - PATCH_MARGIN, cz * side - PATCH_MARGIN), options);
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
