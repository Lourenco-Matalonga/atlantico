/**
 * Streams the city around the player: real OpenStreetMap tiles and terrain in, streets, walls,
 * water and names for the game, and built geometry for the scene, nearest first.
 */
import { cellOf, chunkRect, type BlockData, type ChunkData, type ChunkOptions } from './chunkBuilder';
import { BLOCK_PATCH, CHUNK_PATCH, TILE_PATCH, type TileSummary } from './cityProtocol';
import type { CityWorker } from './cityWorker';
import { bridgeFeet, offUpperDecks, smallSpans } from './bridges';
import { DEM_TILE_PX, type DemLoader } from './demLoader';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from './geoPhysics';
import { BLOCKS, CHUNKS, PATCH_MARGIN, nearestOnLine, tileFrame, type Point, type Rect } from './localTile';
import { DATA_ZOOM, readTileTemplate, tileAt, type NamedStreet, type TileId } from './osmTiles';
import { RoadNetwork } from './roads';
import type { SignSheet } from './signPainter';
import { SignalMap } from './signals';
import { CrossingMap, crossingsOf, polesOf } from './streetFurniture';
import { wordsOf } from './streetWords';
import { SurfaceMap } from './surfaceMap';
import type { LngLat, MapStatus } from './types';
import { WallMap } from './walls';
import { WaterMap } from './water';

const TILE_JSON = 'https://tiles.openfreemap.org/planet';
/** The release to use when the index itself is down. */
const FALLBACK_TEMPLATE = 'https://tiles.openfreemap.org/planet/20261220_080001_pt/{z}/{x}/{y}.pbf';
const RETRY_MS = 5000;
/** The index is a small file: this long without it, and the release known to work is used. */
const INDEX_MS = 8000;
/** No answer for this long while a request is out counts as no connection. Building what has arrived may take longer, and does not. */
const STALL_MS = 20_000;

/**
 * What the intro tells the player about the map. "Can't reach the map" is said only when the map really cannot be reached:
 * a request failed, or one has gone unanswered. A slow machine still building what it was sent is loading, however long it takes.
 */
export function nextMapStatus(now: MapStatus, { ready, failing, stalled }: { ready: boolean; failing: boolean; stalled: boolean }): MapStatus {
  if (failing || stalled) return 'offline';
  if (ready) return 'ready';
  // Once there is a city to stand on, a quiet moment between two tiles is not news.
  return now === 'ready' ? 'ready' : 'loading';
}
/** Tiles this close feed the streets that traffic, police and pedestrians use. */
const STREETS_M = 700;
/** Old streets are dropped once this many tiles' worth have piled up. */
const MAX_STREET_TILES = 6;
/** Chunks linger this far past their welcome, so turning round costs nothing. */
const LINGER_M = 130;
/** The worker is kept this many jobs ahead. */
const MAX_JOBS = 2;
const NAME_REACH_M = 16;

export interface StreamBudget {
  /** How far street-level detail reaches, metres. */
  detailM: number;
  /** How far the skyline reaches. */
  skylineM: number;
  chunk: ChunkOptions;
  blockCover: number;
}

/** Where built pieces go. Local metres start at `origin`, x east and z south. */
export interface CitySink {
  addChunk(key: string, origin: LngLat, cell: readonly [number, number], chunk: ChunkData & { sheet: SignSheet | null }): void;
  removeChunk(key: string): void;
  addBlock(key: string, origin: LngLat, block: BlockData): void;
  removeBlock(key: string): void;
}

interface Tile {
  id: TileId;
  origin: LngLat;
  widthM: number;
  depthM: number;
  summary: TileSummary | null;
  loading: boolean;
  retryAt: number;
  /** Its streets have been levelled in the worker, so its chunks can be built. */
  graded: 'no' | 'asked' | 'yes';
}

interface Piece {
  key: string;
  tile: Tile;
  distance: number;
  x: number;
  z: number;
}

type State = 'building' | 'built';

export class CityStream {
  readonly roads = new RoadNetwork();
  readonly walks = new RoadNetwork();
  readonly footways = new RoadNetwork();
  /** Streets on small bridges, which carry whoever is on them over the water. */
  readonly spans = new RoadNetwork();
  readonly walls = new WallMap();
  readonly water = new WaterMap();
  readonly signals = new SignalMap();
  readonly crossings = new CrossingMap();
  /** Everything underfoot that has been built. */
  readonly surface = new SurfaceMap();

  private readonly tiles = new Map<string, Tile>();
  private readonly chunks = new Map<string, State>();
  private readonly blocks = new Map<string, State>();
  private readonly streetTiles = new Set<string>();
  private template: Promise<string> | null = null;
  private jobs = 0;
  private disposed = false;
  private failedAt = 0;
  /** When the oldest request still out was sent, and when the map last answered at all. */
  private askedAt = 0;
  private answeredAt = 0;
  /** Heights are being worked out a little every frame: worth coming back at once. */
  private waiting = false;

  constructor(
    private readonly worker: CityWorker,
    private readonly dem: DemLoader,
    private readonly budget: StreamBudget,
    private readonly sink: CitySink,
  ) {
    const { piers, towers } = bridgeFeet();
    this.walls.add(towers, 'bridges');
    this.walls.addPoles(piers, 'bridges');
  }

  /** There is more to do before anything can be built; update again next frame. */
  get isWaiting(): boolean {
    return this.waiting;
  }

  /** Something to stand on has been built. */
  get isReady(): boolean {
    for (const state of this.chunks.values()) if (state === 'built') return true;
    return false;
  }

  /** The last attempt to reach the map failed, nothing has worked since, and it is still being tried: what nobody needs any more is not missing. */
  get isFailing(): boolean {
    return this.failedAt > 0 && (this.askedAt > 0 || performance.now() - this.failedAt < RETRY_MS * 1.5);
  }

  /** A request has been out for a long time and nothing has come back since: the line is dead, whatever the browser says. */
  get isStalled(): boolean {
    return this.askedAt > 0 && performance.now() - Math.max(this.askedAt, this.answeredAt) > STALL_MS;
  }

  /** Everything within `radiusM` is on screen. */
  isBuilt(at: LngLat, radiusM: number): boolean {
    const wanted = this.piecesAround(at, CHUNKS, radiusM);
    return wanted.length > 0 && wanted.every(({ key }) => this.chunks.get(key) === 'built');
  }

  /** @param detail false from high above, where street furniture is not worth building */
  update(focus: LngLat, detail: boolean): void {
    const { detailM, skylineM } = this.budget;
    this.waiting = false;
    this.loadTiles(focus, Math.max(detailM, skylineM));
    this.feedStreets(focus);
    this.evict(focus);

    const chunks = detail ? this.piecesAround(focus, CHUNKS, detailM).filter(({ key }) => !this.chunks.has(key)) : [];
    const blocks = this.piecesAround(focus, BLOCKS, skylineM).filter(({ key }) => !this.blocks.has(key));
    // The street first, then the view, then the rest of the neighbourhood.
    const queue = [...chunks.filter(({ distance }) => distance < 120).map((piece) => ({ piece, detail: true })), ...blocks.slice(0, 1).map((piece) => ({ piece, detail: false })), ...chunks.filter(({ distance }) => distance >= 120).map((piece) => ({ piece, detail: true })), ...blocks.slice(1).map((piece) => ({ piece, detail: false }))];
    for (const job of queue) {
      if (this.jobs >= MAX_JOBS) break;
      if (job.detail) this.buildChunk(job.piece);
      else this.buildBlock(job.piece);
    }
  }

  /** The street someone is on, or null. Where two meet, the one that was asked for by name is the one they are on. */
  streetName(at: LngLat, prefer: string | null = null): string | null {
    const asked = prefer === null ? null : namedStreetAt(this.names(), at, prefer, NAME_REACH_M);
    if (asked) return asked.name;
    let best: { name: string; distanceM: number } | null = null;
    for (const { summary, origin, widthM, depthM } of this.tiles.values()) {
      const here = local(origin, at);
      if (!summary || distanceTo({ x0: 0, z0: 0, x1: widthM, z1: depthM }, here) > 0) continue;
      for (const { name, path } of summary.names) {
        const near = nearestOnLine(path.map((p) => local(origin, p)), here);
        if (near && near.distanceM < (best?.distanceM ?? NAME_REACH_M)) best = { name, distanceM: near.distanceM };
      }
    }
    return best?.name ?? null;
  }

  /** Every named street in the tiles that are here. */
  *names(): Generator<NamedStreet> {
    for (const { summary } of this.tiles.values()) if (summary) yield* summary.names;
  }

  dispose(): void {
    this.disposed = true;
    for (const [key, state] of this.chunks) if (state === 'built') this.sink.removeChunk(key);
    for (const [key, state] of this.blocks) if (state === 'built') this.sink.removeBlock(key);
    this.chunks.clear();
    this.blocks.clear();
    this.tiles.clear();
  }

  // ------------------------------------------------------------------------ tiles

  private loadTiles(focus: LngLat, reachM: number): void {
    const home = tileAt(focus);
    const wanted: { tile: Tile; distance: number }[] = [];
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const id = { x: home.x + dx, y: home.y + dy };
        const key = `${id.x}/${id.y}`;
        let tile = this.tiles.get(key);
        if (!tile) {
          tile = { id, ...tileFrame(id), summary: null, loading: false, retryAt: 0, graded: 'no' };
          const distance = distanceTo({ x0: 0, z0: 0, x1: tile.widthM, z1: tile.depthM }, local(tile.origin, focus));
          if (distance > reachM) continue;
          this.tiles.set(key, tile);
        }
        wanted.push({ tile, distance: distanceTo({ x0: 0, z0: 0, x1: tile.widthM, z1: tile.depthM }, local(tile.origin, focus)) });
      }
    }
    wanted.sort((a, b) => a.distance - b.distance);
    let loading = [...this.tiles.values()].filter((tile) => tile.loading).length;
    for (const { tile } of wanted) {
      if (loading >= 2) break;
      if (tile.loading || tile.summary || performance.now() < tile.retryAt) continue;
      loading += 1;
      void this.load(tile);
    }
  }

  private async load(tile: Tile): Promise<void> {
    tile.loading = true;
    if (this.askedAt === 0) this.askedAt = performance.now();
    try {
      this.template ??= resolveTemplate();
      const url = (await this.template).replace('{z}', String(DATA_ZOOM)).replace('{x}', String(tile.id.x)).replace('{y}', String(tile.id.y));
      const summary = await this.worker.run('tile', { id: tile.id, url });
      if (this.disposed) return;
      tile.summary = summary;
      this.failedAt = 0;
      this.answeredAt = performance.now();
      const key = `${tile.id.x}/${tile.id.y}`;
      this.water.set(key, summary.water);
      this.signals.set(key, summary.signals);
    } catch (error) {
      if (this.disposed) return;
      console.warn('[porto] map tile:', error);
      this.failedAt = performance.now();
      tile.retryAt = this.failedAt + RETRY_MS;
      this.template = null;
    } finally {
      tile.loading = false;
      // The clock runs only while something is still out.
      this.askedAt = [...this.tiles.values()].some((other) => other.loading) ? performance.now() : 0;
    }
  }

  private feedStreets(focus: LngLat): void {
    const near = [...this.tiles].filter(([, { summary, origin, widthM, depthM }]) => summary && distanceTo({ x0: 0, z0: 0, x1: widthM, z1: depthM }, local(origin, focus)) < STREETS_M);
    const fresh = near.filter(([key]) => !this.streetTiles.has(key));
    if (fresh.length === 0) return;
    let adding = fresh;
    if (this.streetTiles.size + fresh.length > MAX_STREET_TILES) {
      this.roads.clear();
      this.walks.clear();
      this.footways.clear();
      this.spans.clear();
      this.streetTiles.clear();
      adding = near;
    }
    for (const [key, { summary }] of adding) {
      this.streetTiles.add(key);
      // Driveways and car parks are for the player, not for traffic.
      this.roads.add(offUpperDecks(summary!.streets.filter(({ kind }) => kind !== 'service')));
      this.walks.add(summary!.walks);
      this.footways.add(summary!.footways);
      this.spans.add(smallSpans(summary!.streets));
    }
  }

  private evict(focus: LngLat): void {
    const { detailM, skylineM } = this.budget;
    const keep = (pieces: Piece[]): Set<string> => new Set(pieces.map(({ key }) => key));
    const chunks = keep(this.piecesAround(focus, CHUNKS, detailM + LINGER_M));
    for (const [key, state] of this.chunks) {
      if (state === 'building' || chunks.has(key)) continue;
      this.chunks.delete(key);
      this.walls.remove(key);
      this.crossings.delete(key);
      this.surface.delete(key);
      this.sink.removeChunk(key);
    }
    const blocks = keep(this.piecesAround(focus, BLOCKS, skylineM + LINGER_M * 3));
    for (const [key, state] of this.blocks) {
      if (state === 'building' || blocks.has(key)) continue;
      this.blocks.delete(key);
      this.sink.removeBlock(key);
    }
    const home = tileAt(focus);
    for (const [key, tile] of this.tiles) {
      if (tile.loading || Math.max(Math.abs(tile.id.x - home.x), Math.abs(tile.id.y - home.y)) <= 1) continue;
      // A piece of it may still be on the bench.
      if ([...this.chunks, ...this.blocks].some(([piece, state]) => state === 'building' && piece.startsWith(`${key}/`)) || tile.graded === 'asked') continue;
      this.tiles.delete(key);
      this.water.delete(key);
      this.signals.delete(key);
      void this.worker.run('drop', { id: tile.id });
    }
  }

  // ----------------------------------------------------------------------- pieces

  /** Squares of the loaded tiles within a distance, nearest first. */
  private piecesAround(focus: LngLat, across: number, reachM: number): Piece[] {
    const out: Piece[] = [];
    for (const [key, tile] of this.tiles) {
      if (!tile.summary) continue;
      const here = local(tile.origin, focus);
      if (distanceTo({ x0: 0, z0: 0, x1: tile.widthM, z1: tile.depthM }, here) > reachM) continue;
      for (let x = 0; x < across; x += 1) {
        for (let z = 0; z < across; z += 1) {
          const distance = distanceTo(chunkRect(tile, x, z, across), here);
          if (distance <= reachM) out.push({ key: `${key}/${across}/${x}/${z}`, tile, distance, x, z });
        }
      }
    }
    return out.sort((a, b) => a.distance - b.distance);
  }

  private heights({ id }: Tile, x: number, z: number, across: number, size: number): Float32Array | null {
    const side = DEM_TILE_PX / across;
    const heights = this.dem.patch(id.x * DEM_TILE_PX + x * side - PATCH_MARGIN, id.y * DEM_TILE_PX + z * side - PATCH_MARGIN, size);
    if (!heights) this.waiting = true;
    return heights;
  }

  /** Level a tile's streets as one network, so neighbouring chunks agree about every one of them. */
  private grade(tile: Tile): void {
    if (tile.graded !== 'no') return;
    const heights = this.heights(tile, 0, 0, 1, TILE_PATCH);
    if (!heights) return;
    tile.graded = 'asked';
    this.jobs += 1;
    this.worker.run('grade', { id: tile.id, heights }, [heights.buffer]).then(
      () => {
        this.jobs -= 1;
        tile.graded = 'yes';
      },
      (error: unknown) => {
        this.jobs -= 1;
        tile.graded = 'no';
        if (!this.disposed) console.warn('[porto] streets:', error);
      },
    );
  }

  private buildChunk({ key, tile, x, z }: Piece): void {
    if (tile.graded !== 'yes') {
      this.grade(tile);
      return;
    }
    const heights = this.heights(tile, x, z, CHUNKS, CHUNK_PATCH);
    if (!heights) return;
    this.build(this.chunks, key, this.worker.run('chunk', { id: tile.id, cx: x, cz: z, heights, options: this.budget.chunk }, [heights.buffer]), (chunk) => {
      this.walls.add(chunk.solids, key);
      this.walls.addPoles(polesOf(chunk, tile.origin), key);
      this.crossings.set(key, crossingsOf(chunk, tile.origin));
      this.surface.set(key, tile.origin, chunkRect(tile, x, z), chunk.underfoot);
      this.sink.addChunk(key, tile.origin, cellOf(tile, x, z), chunk);
    });
  }

  private buildBlock({ key, tile, x, z }: Piece): void {
    const heights = this.heights(tile, x, z, BLOCKS, BLOCK_PATCH);
    if (!heights) return;
    this.build(this.blocks, key, this.worker.run('block', { id: tile.id, bx: x, bz: z, heights, coverSize: this.budget.blockCover }, [heights.buffer]), (block) => this.sink.addBlock(key, tile.origin, block));
  }

  private build<T>(states: Map<string, State>, key: string, job: Promise<T>, place: (piece: T) => void): void {
    states.set(key, 'building');
    this.jobs += 1;
    job.then(
      (piece) => {
        this.jobs -= 1;
        if (this.disposed) return;
        states.set(key, 'built');
        place(piece);
      },
      (error: unknown) => {
        this.jobs -= 1;
        if (this.disposed) return;
        // Leave it marked as built: a piece that cannot be made once will not be made by trying for ever.
        states.set(key, 'built');
        console.warn('[porto] city:', error);
      },
    );
  }
}

/**
 * A street by its name, where it passes a point: how far off it runs, and which way. An address asked for by its street is on
 * that street even when it stands at the corner of another, which is where the middle of a long street often is.
 */
export function namedStreetAt(names: Iterable<NamedStreet>, at: LngLat, name: string, reachM: number): NamedSpot | null {
  const wanted = nameKey(name);
  let best: NamedSpot | null = null;
  for (const street of names) {
    if (nameKey(street.name) !== wanted) continue;
    const near = nearestOnLine(
      street.path.map((p) => local(at, p)),
      [0, 0],
    );
    if (!near || near.distanceM >= (best?.distanceM ?? reachM)) continue;
    // East is +x and south is +z here, and a bearing is read clockwise from north.
    best = {
      name: street.name,
      distanceM: near.distanceM,
      bearingDeg: ((Math.atan2(near.direction[0], -near.direction[1]) * 180) / Math.PI + 360) % 360,
      at: [at[0] + near.at[0] / METERS_PER_DEG_LNG, at[1] - near.at[1] / METERS_PER_DEG_LAT],
    };
  }
  return best;
}

export interface NamedSpot {
  name: string;
  distanceM: number;
  /** Along the street, one way or the other. */
  bearingDeg: number;
  /** The nearest point of the street itself. */
  at: LngLat;
}

const KEYS = new Map<string, string>();

/** One street has one key, "Rua de Santa Catarina" on one tile and "Rua Santa Catarina" on the next. */
function nameKey(name: string): string {
  let key = KEYS.get(name);
  if (key === undefined) {
    key = wordsOf(name).join(' ');
    KEYS.set(name, key);
  }
  return key;
}

function local(origin: LngLat, [lng, lat]: LngLat): Point {
  return [(lng - origin[0]) * METERS_PER_DEG_LNG, (origin[1] - lat) * METERS_PER_DEG_LAT];
}

function distanceTo({ x0, z0, x1, z1 }: Rect, [x, z]: Point): number {
  return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
}

async function resolveTemplate(): Promise<string> {
  try {
    const response = await fetch(TILE_JSON, { signal: AbortSignal.timeout(INDEX_MS) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return readTileTemplate(await response.json());
  } catch (error) {
    console.warn('[porto] tile index:', error);
    return FALLBACK_TEMPLATE;
  }
}
