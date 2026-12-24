/** What the engine and its worker say to each other. */
import type { BlockData, ChunkData, ChunkOptions } from './chunkBuilder';
import type { NamedStreet, TileId } from './osmTiles';
import type { CityTextures } from './pbrTextures';
import type { Street } from './roads';
import type { SignSheet } from './signPainter';
import type { SignalJunction } from './signals';
import type { LngLat } from './types';

export interface CityJobs {
  /** Fetch and decode a tile. The worker keeps it for the chunks to come. */
  tile: { ask: { id: TileId; url: string }; answer: TileSummary };
  /** Level a tile's streets on its bare ground, before the first of its chunks. */
  grade: { ask: { id: TileId; heights: Float32Array }; answer: null };
  chunk: { ask: { id: TileId; cx: number; cz: number; heights: Float32Array; options: ChunkOptions }; answer: ChunkData & { sheet: SignSheet | null } };
  block: { ask: { id: TileId; bx: number; bz: number; heights: Float32Array; coverSize: number }; answer: BlockData };
  drop: { ask: { id: TileId }; answer: null };
  textures: { ask: { facades: number; ground: number }; answer: CityTextures };
}

export type JobName = keyof CityJobs;

/** What the game itself needs to know about a tile. */
export interface TileSummary {
  streets: Street[];
  /** Streets given over to people on foot. */
  walks: Street[];
  /** Everything else a person may go up: paths, steps, lanes and driveways. */
  footways: Street[];
  names: NamedStreet[];
  /** Rivers, lakes and the sea. */
  water: LngLat[][][];
  signals: SignalJunction[];
}

export type Request = { [K in JobName]: { seq: number; job: K; ask: CityJobs[K]['ask'] } }[JobName];
export type Reply = { seq: number; answer: unknown } | { seq: number; error: string };

/** Lattice squares along the side of a chunk's, a block's and a tile's height patch, margins included. */
export const CHUNK_PATCH = 44;
export const BLOCK_PATCH = 140;
export const TILE_PATCH = 268;
