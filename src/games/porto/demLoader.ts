/**
 * Porto and Gaia's real hills: AWS Terrarium elevation tiles, decoded, stripped of their buildings and cached.
 *
 * The source is a radar picture of the city from above: it sees roofs, not streets, so every dense
 * block is a plateau and every courtyard a pit. What people drive on is the ground beneath. Heights
 * live on a lattice of tile-pixel corners about 7 m apart; streets are then graded on top of it
 * (see `grading.ts`), and the meshes and the wheels both read the result.
 */
import { levelAtAbutments } from './bridges';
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
/** A request nobody answers is a failed one: given up, and asked again. */
const GIVE_UP_MS = 20_000;
const NORMAL_STEP_M = 6;
/** The filter works on the game's own thread, so it takes turns with the picture. */
const WORK_MS = 6;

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

/** Where a position on that lattice is on the map. */
export function demPixelToLngLat(x: number, y: number): LngLat {
  return [(x / WORLD_PX) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / WORLD_PX))) * 180) / Math.PI];
}

interface DemTile {
  /** Raw heights at pixel centres. */
  pixels: Float32Array;
  usedAt: number;
}

export type FetchPixels = (x: number, y: number, signal: AbortSignal) => Promise<Float32Array>;

// ------------------------------------------------------------------------------ bare earth

/** One pixel at Porto's latitude, metres. */
const PIXEL_M = 7.19;
/** Anything that rises and falls again within this reach either way is a building, not a hill. */
const ROOF_REACH_PX = 5;
/** Then a wide Gaussian: radar noise and the patchwork of blocks go, the valleys stay. */
const SIGMA_M = 62;
const SIGMA_PX = SIGMA_M / PIXEL_M;
const BLUR_PX = Math.ceil(SIGMA_PX * 3);
/** Pixels the filter reads beyond the square it answers for. */
export const BARE_EARTH_MARGIN = ROOF_REACH_PX * 2 + BLUR_PX;

/** The river and the sea read as 2–2.6 m in this data. */
const WET_M = 2.9;
/** The radar smears the bank over the water: the true quayside begins this far in from the water it sees. */
const QUAY_REACH_M = 45;
const QUAY_M = 5;

/** The waterside streets climb gently for this far; then come the cliffs. */
const BANK_M = 40;
/** East of the upper bridge no low town lies between the river road and the cliff: Fontainhas looks straight down on it. */
const SHEER_BANK_M = 5;
const SHEER_CLIFF_GRADE = 3;
const [LOW_TOWN_LNG, SHEER_LNG] = [-8.6112, -8.6096];

/** How sheer the banks are at a longitude: 0 in the low town, 1 below the cliffs. */
export function sheerness(lng: number): number {
  return clamp((lng - LOW_TOWN_LNG) / (SHEER_LNG - LOW_TOWN_LNG), 0, 1);
}
const BANK_GRADE = 0.2;
const CLIFF_GRADE = 1.2;

/**
 * The highest ground believable this far from the water. Porto stands on cliffs, and any blur wide
 * enough to flatten its roofs also spills those cliffs over the quays at their feet. This keeps the
 * waterfront down at the water, and the slope the blur made of the cliff behind the streets there.
 */
export function bankCeiling(fromWaterM: number, sheer = 0): number {
  const inland = Math.max(0, fromWaterM - QUAY_REACH_M);
  const bankM = BANK_M + (SHEER_BANK_M - BANK_M) * sheer;
  return QUAY_M + BANK_GRADE * Math.min(bankM, inland) + (CLIFF_GRADE + (SHEER_CLIFF_GRADE - CLIFF_GRADE) * sheer) * Math.max(0, inland - bankM);
}

/**
 * The floor of the buried Rio da Vila, up from Praça da Ribeira by Rua de São João and Mouzinho da Silveira.
 * Its houses stand wall to wall across the whole valley, so the radar never saw the bottom of it and has
 * those streets twenty metres up. Heights as the streets climb them, to where the data is right again.
 */
const VALLEY: readonly (readonly [lng: number, lat: number, levelM: number])[] = [
  [-8.61295, 41.1406, 6.5],
  [-8.61316, 41.14091, 8.5],
  [-8.61344, 41.14142, 16],
  [-8.61415, 41.14274, 31],
  [-8.61316, 41.14352, 47],
  [-8.61252, 41.14397, 56],
  [-8.61191, 41.14442, 64],
];
/** Level this far either side of the floor, then gently up as far as the side streets go, then the hills. */
const VALLEY_FLOOR_M = 10;
const VALLEY_SIDE_M = 70;
const VALLEY_REACH_M = 160;

/** The highest ground believable beside that valley; Infinity away from it. */
export function valleyCeiling(lng: number, lat: number): number {
  let lowest = Infinity;
  for (let i = 1; i < VALLEY.length; i += 1) {
    const [a, b] = [VALLEY[i - 1]!, VALLEY[i]!];
    const [dx, dy] = [(b[0] - a[0]) * METERS_PER_DEG_LNG, (b[1] - a[1]) * METERS_PER_DEG_LAT];
    const [px, py] = [(lng - a[0]) * METERS_PER_DEG_LNG, (lat - a[1]) * METERS_PER_DEG_LAT];
    const t = clamp((px * dx + py * dy) / (dx * dx + dy * dy), 0, 1);
    const off = Math.hypot(px - dx * t, py - dy * t);
    if (off > VALLEY_REACH_M) continue;
    const side = Math.max(0, off - VALLEY_FLOOR_M);
    lowest = Math.min(lowest, a[2] + (b[2] - a[2]) * t + BANK_GRADE * Math.min(side, VALLEY_SIDE_M) + CLIFF_GRADE * Math.max(0, side - VALLEY_SIDE_M));
  }
  return lowest;
}

/** The lower of two heights, with the corner between them rounded off. */
function gentleMin(a: number, b: number, softness: number): number {
  const near = Math.max(0, softness - Math.abs(a - b)) / softness;
  return Math.min(a, b) - near * near * softness * 0.25;
}

/** Squared distance in pixels from each middle corner to the nearest water, Infinity when none is in the square. */
function toWater(raw: Float32Array, side: number, across: number): Float64Array {
  const down = new Float64Array(side * across).fill(Infinity);
  const out = new Float64Array(across * across).fill(Infinity);
  for (let x = 0; x < side; x += 1) {
    for (let y = 0; y < side; y += 1) {
      if (raw[y * side + x]! >= WET_M) continue;
      for (let j = 0; j < across; j += 1) down[j * side + x] = Math.min(down[j * side + x]!, (BARE_EARTH_MARGIN + j - y - 0.5) ** 2);
    }
  }
  for (let j = 0; j < across; j += 1) {
    for (let x = 0; x < side; x += 1) {
      const fall = down[j * side + x]!;
      if (fall === Infinity) continue;
      for (let i = 0; i < across; i += 1) out[j * across + i] = Math.min(out[j * across + i]!, fall + (BARE_EARTH_MARGIN + i - x - 0.5) ** 2);
    }
  }
  return out;
}

/** Half of a symmetric kernel for corners, which lie half a pixel off the centres on either side. */
const BLUR = ((): Float64Array => {
  const half = Float64Array.from({ length: BLUR_PX }, (_, k) => Math.exp(-((k + 0.5) ** 2) / (2 * SIGMA_PX ** 2)));
  const total = half.reduce((sum, w) => sum + w, 0) * 2;
  return half.map((w) => w / total);
})();

/** Running lowest (or highest) value along one axis of a square, `reach` either way. */
function extreme(values: Float32Array, side: number, reach: number, step: number, line: number, pick: (a: number, b: number) => number): Float32Array {
  const out = new Float32Array(values.length);
  for (let j = 0; j < side; j += 1) {
    for (let i = 0; i < side; i += 1) {
      const at = j * line + i * step;
      let best = values[at]!;
      for (let k = Math.max(-reach, -i); k <= Math.min(reach, side - 1 - i); k += 1) best = pick(best, values[at + k * step]!);
      out[at] = best;
    }
  }
  return out;
}

/**
 * The ground under a square of rooftops.
 *
 * A morphological opening (lowest within reach, then highest of those) slices off everything
 * narrower than a city block and leaves a plain slope exactly as it was; the Gaussian after it
 * melts what steps remain.
 *
 * @param raw heights at pixel centres, `(size + 2 × BARE_EARTH_MARGIN)²`
 * @param sheerAt how sheer the banks are, by column of corners
 * @returns heights at the `(size + 1)²` pixel corners in the middle
 */
export function bareEarth(raw: Float32Array, size: number, sheerAt: (column: number) => number = () => 0): Float32Array {
  const side = size + 2 * BARE_EARTH_MARGIN;
  // The sea floor and the river bed are not ground anyone stands on, and must not drag the quays down.
  let ground: Float32Array = raw.map((height) => Math.max(LAND_FLOOR_M, height));
  for (const pick of [Math.min, Math.max]) {
    ground = extreme(ground, side, ROOF_REACH_PX, 1, side, pick);
    ground = extreme(ground, side, ROOF_REACH_PX, side, 1, pick);
  }
  const across = size + 1;
  const rows = new Float64Array(side * across);
  for (let y = 0; y < side; y += 1) {
    for (let i = 0; i < across; i += 1) {
      const at = y * side + BARE_EARTH_MARGIN + i;
      let sum = 0;
      for (let k = 0; k < BLUR_PX; k += 1) sum += BLUR[k]! * (ground[at + k]! + ground[at - 1 - k]!);
      rows[y * across + i] = sum;
    }
  }
  const water = toWater(raw, side, across);
  const out = new Float32Array(across * across);
  for (let j = 0; j < across; j += 1) {
    for (let i = 0; i < across; i += 1) {
      const at = (BARE_EARTH_MARGIN + j) * across + i;
      let sum = 0;
      for (let k = 0; k < BLUR_PX; k += 1) sum += BLUR[k]! * (rows[at + k * across]! + rows[at - (1 + k) * across]!);
      out[j * across + i] = Math.max(LAND_FLOOR_M, gentleMin(sum, bankCeiling(Math.sqrt(water[j * across + i]!) * PIXEL_M, sheerAt(i)), 6));
    }
  }
  return out;
}

/** The lattice is filtered in squares this size, as they are asked for. */
const SQUARE = 64;

interface Square {
  /** `(SQUARE + 1)²` corners. */
  corners: Float32Array;
  /** Every tile the filter reads had arrived; until then the edges are guesses. */
  final: boolean;
  /** Tile count when an unfinished square was last worked out. */
  tiles: number;
}

export class DemLoader {
  private readonly tiles = new Map<string, DemTile>();
  private readonly squares = new Map<string, Square>();
  private readonly pending = new Map<string, number>();
  private readonly abort = new AbortController();
  private clock = 0;
  private failedAt = 0;
  private arrivals = 0;
  private restUntil = 0;

  /**
   * @param fetchPixels swapped out in tests
   * @param onLoad called when another tile has arrived
   */
  constructor(
    private readonly fetchPixels: FetchPixels = fetchTerrarium,
    private readonly onLoad: () => void = () => undefined,
  ) {}

  /** The last height that was asked for did not come, none has since, and it is still wanted: it is asked for again by itself for as long as it is. */
  get isFailing(): boolean {
    return this.failedAt > 0 && (performance.now() - this.failedAt < RETRY_MS * 1.5 || [...this.pending.values()].includes(Infinity));
  }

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
        this.failedAt = 0;
        this.insert(tx, ty, pixels);
        this.onLoad();
      },
      (error: unknown) => {
        if (this.abort.signal.aborted) return;
        console.warn('[porto] terrain:', error);
        this.failedAt = performance.now();
        this.pending.set(key, this.failedAt + RETRY_MS);
      },
    );
    return null;
  }

  insert(tx: number, ty: number, pixels: Float32Array): void {
    if (this.tiles.size >= MAX_TILES) {
      const [oldest] = [...this.tiles].reduce((a, b) => (b[1].usedAt < a[1].usedAt ? b : a));
      this.tiles.delete(oldest);
      // Its finished squares stay true; there are just never more than the tiles could fill.
      if (this.squares.size > MAX_TILES * (DEM_TILE_PX / SQUARE) ** 2) this.squares.clear();
    }
    this.tiles.set(`${tx}/${ty}`, { pixels, usedAt: (this.clock += 1) });
    this.arrivals += 1;
  }

  /** The filtered square at a position counted in squares, or null while its own tile is in flight. */
  private square(sx: number, sy: number): Square | null {
    const key = `${sx}/${sy}`;
    const known = this.squares.get(key);
    if (known?.final) return known;
    const [left, top] = [sx * SQUARE, sy * SQUARE];
    if (!this.request(Math.floor(left / DEM_TILE_PX), Math.floor(top / DEM_TILE_PX))) return known ?? null;
    if (known?.tiles === this.arrivals) return known;

    const final = this.hasAround(left, top, SQUARE);
    const side = SQUARE + 2 * BARE_EARTH_MARGIN;
    const raw = new Float32Array(side * side);
    for (let j = 0; j < side; j += 1) for (let i = 0; i < side; i += 1) raw[j * side + i] = this.pixel(left - BARE_EARTH_MARGIN + i, top - BARE_EARTH_MARGIN + j, left, top);
    const corners = bareEarth(raw, SQUARE, (i) => sheerness(demPixelToLngLat(left + i, top)[0]));
    for (let j = 0; j <= SQUARE; j += 1) {
      for (let i = 0; i <= SQUARE; i += 1) {
        const at = j * (SQUARE + 1) + i;
        const here = demPixelToLngLat(left + i, top + j);
        corners[at] = levelAtAbutments(...here, gentleMin(corners[at]!, valleyCeiling(...here), 2));
      }
    }
    const square = { corners, final, tiles: this.arrivals };
    this.squares.set(key, square);
    return square;
  }

  /** Has every tile the filter reads for a square of lattice arrived? Asks for those that have not. */
  private hasAround(left: number, top: number, size: number, ask = false): boolean {
    let all = true;
    const tileOf = (pixel: number): number => Math.floor(pixel / DEM_TILE_PX);
    for (let tx = tileOf(left - BARE_EARTH_MARGIN); tx <= tileOf(left + size + BARE_EARTH_MARGIN - 1); tx += 1) {
      for (let ty = tileOf(top - BARE_EARTH_MARGIN); ty <= tileOf(top + size + BARE_EARTH_MARGIN - 1); ty += 1) {
        if (!(ask ? this.request(tx, ty) : this.tiles.has(`${tx}/${ty}`))) all = false;
      }
    }
    return all;
  }

  /** Height at a lattice corner, or null while its tile is in flight. */
  private corner(i: number, j: number): number | null {
    const [sx, sy] = [Math.floor(i / SQUARE), Math.floor(j / SQUARE)];
    return this.square(sx, sy)?.corners[(j - sy * SQUARE) * (SQUARE + 1) + (i - sx * SQUARE)] ?? null;
  }

  /** A raw height. Where the neighbour has not arrived, the slope at the edge of what has carries on. */
  private pixel(px: number, py: number, homePx: number, homePy: number): number {
    const tx = Math.floor(px / DEM_TILE_PX);
    const ty = Math.floor(py / DEM_TILE_PX);
    const tile = this.tiles.get(`${tx}/${ty}`);
    if (tile) return tile.pixels[(py - ty * DEM_TILE_PX) * DEM_TILE_PX + (px - tx * DEM_TILE_PX)]!;
    const [hx, hy] = [Math.floor(homePx / DEM_TILE_PX), Math.floor(homePy / DEM_TILE_PX)];
    const home = this.tiles.get(`${hx}/${hy}`)!;
    const x = px - hx * DEM_TILE_PX;
    const y = py - hy * DEM_TILE_PX;
    const [ex, ey] = [clamp(x, 0, DEM_TILE_PX - 1), clamp(y, 0, DEM_TILE_PX - 1)];
    const at = (a: number, b: number): number => home.pixels[clamp(b, 0, DEM_TILE_PX - 1) * DEM_TILE_PX + clamp(a, 0, DEM_TILE_PX - 1)]!;
    return 2 * at(ex, ey) - at(2 * ex - x, 2 * ey - y);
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
   * tile it touches, including the neighbours its filter reads, has arrived, and while a large one
   * is still being worked out a few milliseconds at a time: ask again next frame.
   */
  patch(i0: number, j0: number, size: number): Float32Array | null {
    const [left, top] = [Math.floor(i0 / SQUARE), Math.floor(j0 / SQUARE)];
    const [right, bottom] = [Math.floor((i0 + size) / SQUARE), Math.floor((j0 + size) / SQUARE)];
    if (!this.hasAround(left * SQUARE, top * SQUARE, (Math.max(right - left, bottom - top) + 1) * SQUARE, true)) return null;
    const started = performance.now();
    for (let sy = top; sy <= bottom; sy += 1) {
      for (let sx = left; sx <= right; sx += 1) {
        if (this.squares.get(`${sx}/${sy}`)?.final) continue;
        if (started < this.restUntil || performance.now() - started > WORK_MS) {
          this.restUntil = Math.max(this.restUntil, performance.now() + WORK_MS);
          return null;
        }
        this.square(sx, sy);
      }
    }
    const side = size + 1;
    const out = new Float32Array(side * side);
    for (let j = 0; j < side; j += 1) for (let i = 0; i < side; i += 1) out[j * side + i] = this.corner(i0 + i, j0 + j) ?? LAND_FLOOR_M;
    return out;
  }

  dispose(): void {
    this.abort.abort();
    this.tiles.clear();
    this.squares.clear();
    this.pending.clear();
  }
}

async function fetchTerrarium(x: number, y: number, signal: AbortSignal): Promise<Float32Array> {
  const response = await fetch(`${DEM_URL}/${DEM_ZOOM}/${x}/${y}.png`, { signal: 'any' in AbortSignal ? AbortSignal.any([signal, AbortSignal.timeout(GIVE_UP_MS)]) : signal });
  if (!response.ok) throw new Error(`HTTP ${response.status} for terrain ${x}/${y}`);
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const ctx = new OffscreenCanvas(DEM_TILE_PX, DEM_TILE_PX).getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('No 2D canvas for terrain decoding');
  ctx.drawImage(image, 0, 0);
  image.close();
  return decodeTerrarium(ctx.getImageData(0, 0, DEM_TILE_PX, DEM_TILE_PX).data);
}
