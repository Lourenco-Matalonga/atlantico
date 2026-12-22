/**
 * Porto and Gaia's real hills: AWS Terrarium elevation tiles, decoded, smoothed and cached.
 *
 * Heights live on a lattice of tile-pixel corners about 7 m apart. The terrain mesh, the roads,
 * the houses and the wheels all read that one lattice, so nothing floats and nothing sinks.
 */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, clamp } from './geoPhysics';
import type { LngLat } from './types';

export const DEM_ZOOM = 14;
export const DEM_TILE_PX = 256;
const DEM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const WORLD_PX = 2 ** DEM_ZOOM * DEM_TILE_PX;

/** The Douro and the Atlantic at low tide. */
export const WATER_LEVEL_M = 0.4;
/** Quays and beaches stand clear of the water; the raw data has them awash. */
export const LAND_FLOOR_M = 1.6;

const MAX_TILES = 48;
const RETRY_MS = 6000;
const NORMAL_STEP_M = 6;

/** `(R × 256 + G + B / 256) − 32768` for every RGBA pixel. */
export function decodeTerrarium(rgba: ArrayLike<number>): Float32Array {
  const out = new Float32Array(rgba.length / 4);
  for (let i = 0; i < out.length; i += 1) out[i] = rgba[i * 4]! * 256 + rgba[i * 4 + 1]! + rgba[i * 4 + 2]! / 256 - 32768;
  return out;
}

/** Bilinear interpolation on a row-major grid, clamped to its edges. */
export function bilinear(values: ArrayLike<number>, width: number, height: number, x: number, y: number): number {
  const cx = clamp(x, 0, width - 1);
  const cy = clamp(y, 0, height - 1);
  const x0 = Math.min(Math.floor(cx), Math.max(0, width - 2));
  const y0 = Math.min(Math.floor(cy), Math.max(0, height - 2));
  const x1 = Math.min(x0 + 1, width - 1);
  const y1 = Math.min(y0 + 1, height - 1);
  const fx = cx - x0;
  const fy = cy - y0;
  const top = values[y0 * width + x0]! * (1 - fx) + values[y0 * width + x1]! * fx;
  const bottom = values[y1 * width + x0]! * (1 - fx) + values[y1 * width + x1]! * fx;
  return top * (1 - fy) + bottom * fy;
}

/** Position on the global pixel lattice; whole numbers are pixel corners. */
export function lngLatToDemPixel([lng, lat]: LngLat): readonly [x: number, y: number] {
  const phi = (lat * Math.PI) / 180;
  return [((lng + 180) / 360) * WORLD_PX, ((1 - Math.asinh(Math.tan(phi)) / Math.PI) / 2) * WORLD_PX];
}

interface DemTile {
  /** Raw heights at pixel centres. */
  pixels: Float32Array;
  /** Smoothed heights at pixel corners, 257 × 257, NaN until first asked for. */
  lattice: Float32Array;
  usedAt: number;
}

export type FetchPixels = (x: number, y: number, signal: AbortSignal) => Promise<Float32Array>;

const LATTICE = DEM_TILE_PX + 1;
/** Binomial weights over the four pixels either side of a corner: melts the data's stair-steps. */
const KERNEL = [0.125, 0.375, 0.375, 0.125] as const;

export class DemLoader {
  private readonly tiles = new Map<string, DemTile>();
  private readonly pending = new Map<string, number>();
  private readonly abort = new AbortController();
  private clock = 0;

  /**
   * @param fetchPixels swapped out in tests
   * @param onLoad called when another tile has arrived
   */
  constructor(
    private readonly fetchPixels: FetchPixels = fetchTerrarium,
    private readonly onLoad: () => void = () => undefined,
  ) {}

  /** Start loading the tile that holds a pixel, unless it is here or on its way. */
  private request(tx: number, ty: number): DemTile | null {
    const key = `${tx}/${ty}`;
    const tile = this.tiles.get(key);
    if (tile) {
      tile.usedAt = this.clock += 1;
      return tile;
    }
    if (performance.now() < (this.pending.get(key) ?? 0)) return null;
    this.pending.set(key, Infinity);
    this.fetchPixels(tx, ty, this.abort.signal).then(
      (pixels) => {
        if (this.abort.signal.aborted) return;
        this.pending.delete(key);
        this.insert(tx, ty, pixels);
        this.onLoad();
      },
      (error: unknown) => {
        if (this.abort.signal.aborted) return;
        console.warn('[porto] terrain:', error);
        this.pending.set(key, performance.now() + RETRY_MS);
      },
    );
    return null;
  }

  insert(tx: number, ty: number, pixels: Float32Array): void {
    if (this.tiles.size >= MAX_TILES) {
      const [oldest] = [...this.tiles].reduce((a, b) => (b[1].usedAt < a[1].usedAt ? b : a));
      this.tiles.delete(oldest);
    }
    this.tiles.set(`${tx}/${ty}`, { pixels, lattice: new Float32Array(LATTICE * LATTICE).fill(NaN), usedAt: (this.clock += 1) });
    // Neighbours can now see across the shared edge.
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) this.tiles.get(`${tx + dx}/${ty + dy}`)?.lattice.fill(NaN);
  }

  /** Height at a lattice corner, or null while its tile is in flight. */
  private corner(i: number, j: number): number | null {
    const tx = Math.floor(i / DEM_TILE_PX);
    const ty = Math.floor(j / DEM_TILE_PX);
    const tile = this.request(tx, ty);
    if (!tile) return null;
    const at = (j - ty * DEM_TILE_PX) * LATTICE + (i - tx * DEM_TILE_PX);
    const known = tile.lattice[at]!;
    if (known === known) return known;
    let sum = 0;
    for (let b = 0; b < 4; b += 1) for (let a = 0; a < 4; a += 1) sum += KERNEL[a]! * KERNEL[b]! * this.pixel(tile, tx, ty, i - 2 + a, j - 2 + b);
    return (tile.lattice[at] = Math.max(LAND_FLOOR_M, sum));
  }

  private pixel(home: DemTile, homeX: number, homeY: number, px: number, py: number): number {
    const tx = Math.floor(px / DEM_TILE_PX);
    const ty = Math.floor(py / DEM_TILE_PX);
    const tile = tx === homeX && ty === homeY ? home : this.tiles.get(`${tx}/${ty}`);
    if (tile) return tile.pixels[(py - ty * DEM_TILE_PX) * DEM_TILE_PX + (px - tx * DEM_TILE_PX)]!;
    const x = clamp(px - homeX * DEM_TILE_PX, 0, DEM_TILE_PX - 1);
    const y = clamp(py - homeY * DEM_TILE_PX, 0, DEM_TILE_PX - 1);
    return home.pixels[y * DEM_TILE_PX + x]!;
  }

  /** Ground height in metres above the sea, or null while the tile there is in flight. */
  sampleElevation(lng: number, lat: number): number | null {
    const [x, y] = lngLatToDemPixel([lng, lat]);
    const i = Math.floor(x);
    const j = Math.floor(y);
    const a = this.corner(i, j);
    const b = this.corner(i + 1, j);
    const c = this.corner(i, j + 1);
    const d = this.corner(i + 1, j + 1);
    if (a === null || b === null || c === null || d === null) return a ?? b ?? c ?? d;
    const fx = x - i;
    const fy = y - j;
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }

  /** Upward surface normal as [east, up, north]; straight up while loading. */
  sampleNormal(lng: number, lat: number): readonly [number, number, number] {
    const dLng = NORMAL_STEP_M / METERS_PER_DEG_LNG;
    const dLat = NORMAL_STEP_M / METERS_PER_DEG_LAT;
    const [w, e, s, n] = [this.sampleElevation(lng - dLng, lat), this.sampleElevation(lng + dLng, lat), this.sampleElevation(lng, lat - dLat), this.sampleElevation(lng, lat + dLat)];
    if (w === null || e === null || s === null || n === null) return [0, 1, 0];
    const east = (w - e) / (2 * NORMAL_STEP_M);
    const north = (s - n) / (2 * NORMAL_STEP_M);
    const length = Math.hypot(east, 1, north);
    return [east / length, 1 / length, north / length];
  }

  /**
   * A square of lattice corners, `(size + 1)²`, for building geometry elsewhere. Null until every
   * tile it touches, including the neighbours its smoothing reads, has arrived.
   */
  patch(i0: number, j0: number, size: number): Float32Array | null {
    let ready = true;
    for (const i of [i0 - 2, i0 + size + 2]) {
      for (const j of [j0 - 2, j0 + size + 2]) if (!this.request(Math.floor(i / DEM_TILE_PX), Math.floor(j / DEM_TILE_PX))) ready = false;
    }
    if (!ready) return null;
    const side = size + 1;
    const out = new Float32Array(side * side);
    for (let j = 0; j < side; j += 1) for (let i = 0; i < side; i += 1) out[j * side + i] = this.corner(i0 + i, j0 + j) ?? LAND_FLOOR_M;
    return out;
  }

  dispose(): void {
    this.abort.abort();
    this.tiles.clear();
    this.pending.clear();
  }
}

async function fetchTerrarium(x: number, y: number, signal: AbortSignal): Promise<Float32Array> {
  const response = await fetch(`${DEM_URL}/${DEM_ZOOM}/${x}/${y}.png`, { signal });
  if (response.status === 403 || response.status === 404) return new Float32Array(DEM_TILE_PX ** 2);
  if (!response.ok) throw new Error(`HTTP ${response.status} for terrain ${x}/${y}`);
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const ctx = new OffscreenCanvas(DEM_TILE_PX, DEM_TILE_PX).getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('No 2D canvas for terrain decoding');
  ctx.drawImage(image, 0, 0);
  image.close();
  return decodeTerrarium(ctx.getImageData(0, 0, DEM_TILE_PX, DEM_TILE_PX).data);
}
