/**
 * Every surface of the city, painted pixel by pixel: façade bays, paving, clay tiles, grass.
 * Pure number crunching with no canvas, so it runs in a worker and needs no downloads.
 */
import { LAYER_COUNT, SHOP_LAYERS, STYLES, STYLE_LAYERS, STYLE_SPECS, type FacadeStyle } from './facadeStyles';
import { rgb, type Rgb } from './meshSink';

/** Two stacks of square layers: colour (with a mask), and normal.xy + roughness + a second mask. */
export interface TextureStack {
  size: number;
  layers: number;
  /** Façades: alpha = how far the house's paint tints this pixel. Ground: alpha = roughness. */
  color: Uint8Array<ArrayBuffer>;
  /** Façades: normal x, normal y, roughness, glass. Ground: normal x, normal y, height, unused. */
  detail: Uint8Array<ArrayBuffer>;
}

export interface CityTextures {
  facades: TextureStack;
  ground: TextureStack;
}

/** Layers of the ground stack and how many metres one copy covers. */
export const GROUND_LAYERS = { asphalt: 0, setts: 1, calcada: 2, slabs: 3, granite: 4, grass: 5, sand: 6, earth: 7, clay: 8, gravel: 9 } as const;
export const GROUND_TILE_M = [3.2, 1.8, 1.2, 1.6, 2, 3, 3, 4, 1.76, 2.4] as const;

export function paintCity(facadeSize: number, groundSize: number): CityTextures {
  return { facades: paintFacades(facadeSize), ground: paintGround(groundSize) };
}

export function textureBuffers({ facades, ground }: CityTextures): ArrayBuffer[] {
  return [facades, ground].flatMap(({ color, detail }) => [color.buffer, detail.buffer]);
}

// ------------------------------------------------------------------------------ noise

function hash(x: number, y: number, salt: number): number {
  let h = Math.imul(x, 374_761_393) ^ Math.imul(y, 668_265_263) ^ Math.imul(salt, 974_634_777);
  h = Math.imul(h ^ (h >>> 13), 1_274_126_177);
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296;
}

const mod = (value: number, period: number): number => ((value % period) + period) % period;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (value: number): number => (value < 0 ? 0 : value > 1 ? 1 : value);
const smooth = (from: number, to: number, value: number): number => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Value noise that repeats every `period` cells; u and v in 0..1 across the texture. */
function noise(u: number, v: number, period: number, salt: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const at = (i: number, j: number): number => hash(mod(x0 + i, period), mod(y0 + j, period), salt);
  return mix(mix(at(0, 0), at(1, 0), sx), mix(at(0, 1), at(1, 1), sx), sy);
}

function fbm(u: number, v: number, period: number, salt: number, octaves = 4): number {
  let sum = 0;
  let weight = 0.5;
  let total = 0;
  for (let o = 0; o < octaves; o += 1) {
    sum += noise(u, v, period << o, salt + o) * weight;
    total += weight;
    weight *= 0.5;
  }
  return sum / total;
}

/** Distance to the nearest and second nearest seed of a jittered grid: stones and their joints. */
function stones(u: number, v: number, period: number, salt: number, jitter: number): { gap: number; id: number } {
  const x = u * period;
  const y = v * period;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let near = 9;
  let next = 9;
  let id = 0;
  for (let j = -1; j <= 1; j += 1) {
    for (let i = -1; i <= 1; i += 1) {
      const gx = mod(cx + i, period);
      const gy = mod(cy + j, period);
      const px = cx + i + 0.5 + (hash(gx, gy, salt) - 0.5) * jitter;
      const py = cy + j + 0.5 + (hash(gx, gy, salt + 1) - 0.5) * jitter;
      // Between square and round, as hand-cut stone is.
      const d = Math.max(Math.abs(x - px), Math.abs(y - py)) * 0.7 + Math.hypot(x - px, y - py) * 0.3;
      if (d < near) {
        next = near;
        near = d;
        id = hash(gx, gy, salt + 2);
      } else if (d < next) next = d;
    }
  }
  return { gap: next - near, id };
}

// ------------------------------------------------------------------------------ painter

/** What one pixel is made of. */
interface Matter {
  color: Rgb;
  tint?: number;
  rough?: number;
  glass?: number;
}

/** A relief being built up in metres: x to the right, y up from the floor. */
class Relief {
  private readonly rgb: Float32Array;
  private readonly tint: Float32Array;
  private readonly rough: Float32Array;
  private readonly glass: Float32Array;
  readonly height: Float32Array;

  constructor(
    readonly size: number,
    readonly widthM: number,
    readonly heightM: number,
  ) {
    const n = size * size;
    this.rgb = new Float32Array(n * 3);
    this.tint = new Float32Array(n);
    this.rough = new Float32Array(n).fill(0.9);
    this.glass = new Float32Array(n);
    this.height = new Float32Array(n);
  }

  /** Visit every pixel inside a box, in metres. */
  private each(x0: number, y0: number, x1: number, y1: number, visit: (at: number, x: number, y: number) => void): void {
    const { size, widthM, heightM } = this;
    const i1 = Math.min(size, Math.round((x1 / widthM) * size));
    const j1 = Math.min(size, Math.round((y1 / heightM) * size));
    for (let j = Math.max(0, Math.round((y0 / heightM) * size)); j < j1; j += 1) {
      for (let i = Math.max(0, Math.round((x0 / widthM) * size)); i < i1; i += 1) visit(j * size + i, ((i + 0.5) / size) * widthM, ((j + 0.5) / size) * heightM);
    }
  }

  private put(at: number, { color, tint = 0, rough = 0.85, glass = 0 }: Matter, shade: number): void {
    for (let k = 0; k < 3; k += 1) this.rgb[at * 3 + k] = color[k]! * shade;
    this.tint[at] = tint;
    this.rough[at] = rough;
    this.glass[at] = glass;
  }

  /** The bare wall. `paint` returns a shade, or a shade with its own matter. */
  fill(matter: Matter, paint: (u: number, v: number, x: number, y: number) => { shade: number; heightM?: number; matter?: Matter }): void {
    this.each(0, 0, this.widthM, this.heightM, (at, x, y) => {
      const { shade, heightM = 0, matter: own } = paint(x / this.widthM, y / this.heightM, x, y);
      this.put(at, own ?? matter, shade);
      this.height[at] = heightM;
    });
  }

  /** A flat slab set at a height above (or below) the wall; `arch` rounds off its top. */
  slab(x0: number, y0: number, x1: number, y1: number, heightM: number, matter: Matter, options: { arch?: number; grain?: number; bevel?: number } = {}): void {
    const { arch = 0, grain = 0.06, bevel = 0 } = options;
    const middle = (x0 + x1) / 2;
    const half = (x1 - x0) / 2;
    this.each(x0, y0, x1, y1, (at, x, y) => {
      if (arch > 0 && y > y1 - arch && ((x - middle) / half) ** 2 + ((y - y1 + arch) / arch) ** 2 > 1) return;
      const u = x / this.widthM;
      const v = y / this.heightM;
      const edge = Math.min(x - x0, x1 - x, y - y0, y1 - y);
      this.put(at, matter, 1 - grain / 2 + grain * fbm(u, v, 24, 31, 3));
      this.height[at] = heightM - (bevel > 0 ? Math.max(0, bevel - edge) * 0.6 : 0);
    });
  }

  /** Darken a wall below or beside something, as rain and soot do. */
  stain(x0: number, y0: number, x1: number, y1: number, strength: number, salt: number): void {
    this.each(x0, y0, x1, y1, (at, x, y) => {
      const fall = smooth(y0, y1, y);
      const streak = noise(x / this.widthM, 0.5, 40, salt) * 0.7 + 0.3;
      const shade = 1 - strength * fall * streak * smooth(0, 0.08, x - x0) * smooth(0, 0.08, x1 - x);
      for (let k = 0; k < 3; k += 1) this.rgb[at * 3 + k]! *= shade;
    });
  }

  write(stack: TextureStack, layer: number): void {
    const { size, height } = this;
    const { color, detail } = stack;
    const base = layer * size * size * 4;
    const pxX = this.widthM / size;
    const pxY = this.heightM / size;
    const soft = blurred(height, size, Math.max(2, Math.round(size * 0.022)));
    const wrap = (j: number, i: number): number => height[Math.min(size - 1, Math.max(0, j)) * size + mod(i, size)]!;
    for (let j = 0; j < size; j += 1) {
      for (let i = 0; i < size; i += 1) {
        const at = j * size + i;
        const out = base + at * 4;
        // Corners and recesses gather shadow.
        const shade = 1 - clamp01((soft[at]! - height[at]!) * 5.5) * 0.62;
        for (let k = 0; k < 3; k += 1) color[out + k] = Math.min(255, this.rgb[at * 3 + k]! * shade);
        color[out + 3] = this.tint[at]! * 255;
        const nx = clampSlope((wrap(j, i - 1) - wrap(j, i + 1)) / (2 * pxX));
        const ny = clampSlope((wrap(j - 1, i) - wrap(j + 1, i)) / (2 * pxY));
        const length = Math.hypot(nx, ny, 1);
        detail[out] = (nx / length) * 127.5 + 127.5;
        detail[out + 1] = (ny / length) * 127.5 + 127.5;
        detail[out + 2] = this.rough[at]! * 255;
        detail[out + 3] = this.glass[at]! * 255;
      }
    }
  }
}

const clampSlope = (slope: number): number => Math.max(-1.6, Math.min(1.6, slope));

/** Box blur, wrapped sideways and clamped at top and bottom. */
function blurred(source: Float32Array, size: number, radius: number): Float32Array {
  const pass = (from: Float32Array, step: (line: number, k: number) => number): Float32Array => {
    const out = new Float32Array(from.length);
    for (let line = 0; line < size; line += 1) {
      let sum = 0;
      for (let k = -radius; k <= radius; k += 1) sum += from[step(line, k)]!;
      for (let k = 0; k < size; k += 1) {
        out[step(line, k)] = sum / (2 * radius + 1);
        sum += from[step(line, k + radius + 1)]! - from[step(line, k - radius)]!;
      }
    }
    return out;
  };
  const across = pass(source, (line, k) => line * size + mod(k, size));
  return pass(across, (line, k) => Math.min(size - 1, Math.max(0, k)) * size + line);
}

function emptyStack(size: number, layers: number): TextureStack {
  return { size, layers, color: new Uint8Array(size * size * layers * 4), detail: new Uint8Array(size * size * layers * 4) };
}

// ------------------------------------------------------------------------------ façades

const WHITE = rgb('#ffffff');
const STONE: Matter = { color: rgb('#a89f8f'), rough: 0.82 };
const PALE_STONE: Matter = { color: rgb('#c2baaa'), rough: 0.8 };
const GLASS: Matter = { color: rgb('#11181d'), rough: 0.05, glass: 1 };
const WHITE_FRAME: Matter = { color: rgb('#e9e6de'), rough: 0.45 };
const GREEN_FRAME: Matter = { color: rgb('#1f4a3a'), rough: 0.4 };
const OXBLOOD: Matter = { color: rgb('#5b2420'), rough: 0.42 };
const TIMBER: Matter = { color: rgb('#5a3a22'), rough: 0.5 };
const ALUMINIUM: Matter = { color: rgb('#3a3f44'), rough: 0.35 };
const SHUTTER: Matter = { color: rgb('#d8d4c8'), rough: 0.6 };
const IRON: Matter = { color: rgb('#191b1d'), rough: 0.5 };

/** Cobalt tile motifs on white glaze, one quarter mirrored into a full repeat of two by two tiles. */
function azulejo(x: number, y: number): { shade: number; heightM: number; matter: Matter } {
  const TILE = 0.147;
  const tx = x / TILE;
  const ty = y / TILE;
  const u = tx - Math.floor(tx);
  const v = ty - Math.floor(ty);
  const id = hash(Math.floor(tx), Math.floor(ty), 77);
  const joint = Math.min(u, 1 - u, v, 1 - v);
  // Mirrored in pairs, so four tiles make one flower.
  const a = Math.floor(tx) % 2 === 0 ? u : 1 - u;
  const b = Math.floor(ty) % 2 === 0 ? v : 1 - v;
  const r = Math.hypot(1 - a, 1 - b);
  const angle = Math.atan2(1 - b, 1 - a);
  const petal = 0.52 + 0.2 * Math.cos(angle * 8);
  const cobalt = Math.max(
    smooth(0.05, 0.02, Math.abs(r - petal)),
    smooth(0.2, 0.16, r),
    smooth(0.06, 0.03, Math.abs(Math.hypot(a, b) - 0.34)),
    smooth(0.12, 0.08, Math.hypot(a, b)),
    0.55 * smooth(0.05, 0.03, Math.abs(a - b)) * smooth(0.5, 0.7, r) * smooth(0.95, 0.8, r),
  );
  const color: Rgb = [mix(232, 38, cobalt), mix(236, 78, cobalt), mix(238, 158, cobalt)];
  const grout = smooth(0.035, 0.012, joint);
  return { shade: (0.93 + id * 0.07) * (1 - grout * 0.28), heightM: -0.004 * grout, matter: { color, tint: 0.7, rough: 0.24 + grout * 0.5 } };
}

/** Plain glazed tiles with a raised diamond. */
function relief(x: number, y: number): { shade: number; heightM: number } {
  const TILE = 0.147;
  const tx = x / TILE;
  const ty = y / TILE;
  const u = tx - Math.floor(tx) - 0.5;
  const v = ty - Math.floor(ty) - 0.5;
  const grout = smooth(0.46, 0.49, Math.max(Math.abs(u), Math.abs(v)));
  const diamond = Math.max(0, 0.42 - Math.abs(u) - Math.abs(v));
  const id = hash(Math.floor(tx), Math.floor(ty), 78);
  return { shade: (0.86 + id * 0.16) * (1 - grout * 0.4), heightM: diamond * 0.035 - grout * 0.004 };
}

function ashlar(x: number, y: number, widthM: number, courseM: number): { shade: number; heightM: number } {
  const row = Math.floor(y / courseM);
  const blockM = widthM / 3;
  const sx = x / blockM + (row % 2) * 0.5;
  const u = (sx - Math.floor(sx)) * blockM;
  const v = y - row * courseM;
  const joint = Math.min(u, blockM - u, v, courseM - v);
  const id = hash(mod(Math.floor(sx), 3), row, 41);
  const line = smooth(0.016, 0.005, joint);
  return { shade: (0.86 + id * 0.18) * (1 - line * 0.45), heightM: -0.02 * line };
}

function wall(style: FacadeStyle, size: number): Relief {
  const { bayM, floorM } = STYLE_SPECS[style];
  const r = new Relief(size, bayM, floorM);
  const speck = (u: number, v: number): number => fbm(u, v, 48, 5, 3);
  switch (style) {
    case 'azulejo':
      r.fill({ color: WHITE }, (_u, _v, x, y) => azulejo(x, y));
      break;
    case 'tiled':
      r.fill({ color: WHITE, tint: 1, rough: 0.3 }, (_u, _v, x, y) => relief(x, y));
      break;
    case 'granite':
      r.fill({ color: rgb('#efece4'), tint: 1, rough: 0.82 }, (u, v, x, y) => {
        const { shade, heightM } = ashlar(x, y, bayM, floorM / 9);
        return { shade: shade * (0.86 + 0.24 * speck(u, v)), heightM };
      });
      break;
    case 'modern':
      r.fill({ color: rgb('#f4f3ef'), tint: 1, rough: 0.78 }, (u, v, _x, y) => {
        const joint = smooth(0.012, 0.004, Math.abs(y - 0.02));
        return { shade: (0.95 + 0.08 * speck(u, v)) * (1 - joint * 0.4), heightM: -joint * 0.01 };
      });
      break;
    case 'plaster':
    case 'lodge':
    case 'suburb':
      r.fill({ color: rgb('#fbf9f4'), tint: 1, rough: 0.92 }, (u, v) => {
        const patchy = fbm(u, v, 5, 12, 4);
        return { shade: 0.86 + 0.16 * patchy + 0.05 * speck(u, v), heightM: speck(u, v) * 0.004 };
      });
      break;
  }
  return r;
}

/** Panes behind glazing bars, set back into the wall. */
function glazing(r: Relief, x0: number, y0: number, x1: number, y1: number, frame: Matter, columns: number, rows: number, options: { arch?: number; deepM?: number; barM?: number } = {}): void {
  const { arch = 0, deepM = 0.14, barM = 0.045 } = options;
  r.slab(x0, y0, x1, y1, -deepM + 0.03, frame, { arch, grain: 0.04 });
  const rim = barM * 1.35;
  const w = (x1 - x0 - 2 * rim + barM) / columns;
  const h = (y1 - y0 - 2 * rim + barM) / rows;
  for (let c = 0; c < columns; c += 1) {
    for (let k = 0; k < rows; k += 1) {
      const top = k === rows - 1;
      const px = x0 + rim + c * w;
      const py = y0 + rim + k * h;
      if (top && arch > 0) {
        r.slab(px, py, px + w - barM, py + h - barM - arch * 0.45, -deepM, GLASS, { grain: 0 });
      } else r.slab(px, py, px + w - barM, py + h - barM, -deepM, GLASS, { grain: 0 });
    }
  }
}

/** Cut-stone frame around an opening. */
function surround(r: Relief, x0: number, y0: number, x1: number, y1: number, wide: number, matter: Matter, options: { arch?: number; sill?: boolean } = {}): void {
  const { arch = 0, sill = false } = options;
  r.slab(x0 - wide, y0, x1 + wide, y1 + wide, 0.035, matter, { arch: arch ? arch + wide : 0, grain: 0.16, bevel: 0.03 });
  if (sill) r.slab(x0 - wide - 0.06, y0 - 0.14, x1 + wide + 0.06, y0, 0.09, matter, { grain: 0.16 });
}

type Paint = (r: Relief, w: number, h: number) => void;

/** The four bays each style is built from, in `STYLE_LAYERS` order. */
function bays(style: FacadeStyle): readonly [Paint, Paint, Paint, Paint] {
  switch (style) {
    case 'azulejo':
    case 'plaster':
    case 'tiled': {
      const frame = style === 'tiled' ? GREEN_FRAME : WHITE_FRAME;
      const leaf = style === 'azulejo' ? GREEN_FRAME : style === 'plaster' ? OXBLOOD : TIMBER;
      return [
        (r, w) => {
          const [a, b] = [w / 2 - 0.52, w / 2 + 0.52];
          r.stain(a - 0.3, 0.15, b + 0.3, 0.85, style === 'plaster' ? 0.3 : 0.12, 3);
          surround(r, a, 0.95, b, 2.72, 0.16, STONE, { sill: true });
          glazing(r, a, 0.95, b, 2.72, frame, 2, 4);
        },
        (r, w) => {
          const [a, b] = [w / 2 - 0.56, w / 2 + 0.56];
          surround(r, a, 0.02, b, 2.75, 0.17, STONE);
          glazing(r, a, 0.62, b, 2.75, frame, 2, 4);
          for (const s of [0, 1]) r.slab(a + 0.05 + s * 0.53, 0.08, a + 0.54 + s * 0.53, 0.6, -0.1, frame, { bevel: 0.05 });
        },
        (r, w) => {
          const [a, b] = [w / 2 - 0.62, w / 2 + 0.62];
          surround(r, a, 0, b, 2.95, 0.24, STONE, { arch: 0.6 });
          r.slab(a, 0, b, 2.95, -0.16, leaf, { arch: 0.6, grain: 0.3 });
          glazing(r, a + 0.03, 2.3, b - 0.03, 2.9, leaf, 3, 1, { arch: 0.55, deepM: 0.17 });
          for (const s of [0, 1]) for (const [y0, y1] of [[0.18, 0.95], [1.08, 2.16]] as const) r.slab(a + 0.08 + s * 0.6, y0, a + 0.56 + s * 0.6, y1, -0.13, leaf, { bevel: 0.07, grain: 0.3 });
          r.slab(w / 2 - 0.012, 0, w / 2 + 0.012, 2.24, -0.185, IRON);
        },
        (r, w) => {
          const [a, b] = [w / 2 - 0.55, w / 2 + 0.55];
          surround(r, a, 0.75, b, 2.7, 0.2, STONE, { arch: 0.5, sill: true });
          glazing(r, a, 0.75, b, 2.7, frame, 2, 3, { arch: 0.45, deepM: 0.18 });
          for (let k = 0; k < 7; k += 1) r.slab(a + 0.08 + k * 0.155, 0.76, a + 0.1 + k * 0.155, 2.4, -0.03, IRON);
          for (const y of [1.1, 1.9]) r.slab(a, y, b, y + 0.028, -0.025, IRON);
        },
      ];
    }
    case 'granite': {
      const crown: Paint = (r, w) => {
        r.slab(w / 2 - 0.98, 3.12, w / 2 + 0.98, 3.26, 0.13, PALE_STONE);
        r.slab(w / 2 - 0.88, 3.26, w / 2 + 0.88, 3.34, 0.08, PALE_STONE);
        r.slab(w / 2 - 0.14, 2.85, w / 2 + 0.14, 3.2, 0.12, PALE_STONE, { bevel: 0.05 });
      };
      return [
        (r, w, h) => {
          surround(r, w / 2 - 0.66, 0.85, w / 2 + 0.66, 2.95, 0.2, PALE_STONE, { sill: true });
          glazing(r, w / 2 - 0.66, 0.85, w / 2 + 0.66, 2.95, WHITE_FRAME, 2, 3);
          crown(r, w, h);
        },
        (r, w, h) => {
          surround(r, w / 2 - 0.7, 0.02, w / 2 + 0.7, 2.95, 0.2, PALE_STONE);
          glazing(r, w / 2 - 0.7, 0.4, w / 2 + 0.7, 2.95, WHITE_FRAME, 2, 4);
          crown(r, w, h);
        },
        (r, w) => {
          surround(r, w / 2 - 0.85, 0, w / 2 + 0.85, 3.3, 0.3, PALE_STONE, { arch: 0.85 });
          r.slab(w / 2 - 0.85, 0, w / 2 + 0.85, 3.3, -0.2, GREEN_FRAME, { arch: 0.85, grain: 0.2 });
          glazing(r, w / 2 - 0.8, 2.4, w / 2 + 0.8, 3.24, GREEN_FRAME, 4, 1, { arch: 0.78, deepM: 0.2 });
          for (const s of [0, 1]) for (const [y0, y1] of [[0.2, 1], [1.15, 2.25]] as const) r.slab(w / 2 - 0.74 + s * 0.8, y0, w / 2 - 0.06 + s * 0.8, y1, -0.16, GREEN_FRAME, { bevel: 0.08 });
        },
        (r, w) => {
          surround(r, w / 2 - 0.78, 0.7, w / 2 + 0.78, 3.15, 0.28, PALE_STONE, { arch: 0.78, sill: true });
          glazing(r, w / 2 - 0.78, 0.7, w / 2 + 0.78, 3.15, GREEN_FRAME, 3, 3, { arch: 0.7, deepM: 0.22 });
        },
      ];
    }
    case 'modern':
      return [
        (r, w) => {
          r.slab(w / 2 - 1.34, 0.82, w / 2 + 1.34, 2.72, -0.06, SHUTTER, { grain: 0.03 });
          glazing(r, w / 2 - 1.3, 0.86, w / 2 + 1.3, 2.46, ALUMINIUM, 2, 1, { deepM: 0.2, barM: 0.06 });
          // The bottom slats of a half-lowered roller shutter.
          for (let y = 2.12; y < 2.68; y += 0.055) r.slab(w / 2 - 1.27, y, w / 2 + 1.27, y + 0.046, -0.13, SHUTTER, { bevel: 0.02 });
          r.slab(w / 2 - 1.4, 0.74, w / 2 + 1.4, 0.82, 0.05, PALE_STONE);
        },
        (r, w) => {
          glazing(r, w / 2 - 1.45, 0.03, w / 2 + 1.45, 2.5, ALUMINIUM, 3, 1, { deepM: 0.24, barM: 0.06 });
          for (let y = 2.34; y < 2.68; y += 0.055) r.slab(w / 2 - 1.42, y, w / 2 + 1.42, y + 0.046, -0.13, SHUTTER, { bevel: 0.02 });
        },
        (r, w) => {
          r.slab(0.12, 0, w - 0.12, 2.72, 0.02, { color: rgb('#8d8a84'), rough: 0.5 }, { grain: 0.12 });
          glazing(r, w / 2 - 1.2, 0.02, w / 2 + 1.2, 2.45, ALUMINIUM, 3, 1, { deepM: 0.25, barM: 0.07 });
        },
        (r, w) => {
          r.slab(0, 0, w, 0.5, 0.02, { color: rgb('#8d8a84'), rough: 0.6 }, { grain: 0.12 });
          glazing(r, w / 2 - 1.3, 0.9, w / 2 + 1.3, 2.3, ALUMINIUM, 3, 1, { deepM: 0.18, barM: 0.06 });
        },
      ];
    case 'lodge': {
      const high: Paint = (r, w) => {
        surround(r, w / 2 - 0.55, 2.6, w / 2 + 0.55, 3.9, 0.2, STONE, { arch: 0.5 });
        glazing(r, w / 2 - 0.55, 2.6, w / 2 + 0.55, 3.9, GREEN_FRAME, 2, 2, { arch: 0.45, deepM: 0.25 });
      };
      return [
        high,
        high,
        (r, w) => {
          surround(r, w / 2 - 1.25, 0, w / 2 + 1.25, 3.7, 0.34, STONE, { arch: 1.2 });
          r.slab(w / 2 - 1.25, 0, w / 2 + 1.25, 3.7, -0.2, OXBLOOD, { arch: 1.2, grain: 0.3 });
          for (let k = 0; k < 10; k += 1) r.slab(w / 2 - 1.2 + k * 0.245, 0.05, w / 2 - 0.99 + k * 0.245, 2.6, -0.17, OXBLOOD, { bevel: 0.02, grain: 0.35 });
          for (const y of [0.5, 2.1]) r.slab(w / 2 - 1.2, y, w / 2 + 1.2, y + 0.07, -0.14, IRON);
          r.slab(w / 2 - 0.02, 0, w / 2 + 0.02, 3.4, -0.24, IRON);
        },
        high,
      ];
    }
    case 'suburb': {
      const plain: Paint = (r, w) => {
        r.stain(w / 2 - 0.9, 0.2, w / 2 + 0.9, 0.95, 0.14, 9);
        r.slab(w / 2 - 0.84, 0.95, w / 2 + 0.84, 2.5, 0.02, { color: rgb('#efece4'), rough: 0.8 });
        r.slab(w / 2 - 0.9, 0.9, w / 2 + 0.9, 1.0, 0.08, PALE_STONE);
        glazing(r, w / 2 - 0.74, 1.02, w / 2 + 0.74, 2.4, WHITE_FRAME, 2, 1, { deepM: 0.16, barM: 0.06 });
        for (let y = 2.02; y < 2.38; y += 0.055) r.slab(w / 2 - 0.7, y, w / 2 + 0.7, y + 0.046, -0.09, SHUTTER, { bevel: 0.02 });
      };
      return [
        plain,
        plain,
        (r, w) => {
          r.slab(w / 2 - 0.62, 0, w / 2 + 0.62, 2.4, 0.02, PALE_STONE);
          r.slab(w / 2 - 0.5, 0, w / 2 + 0.5, 2.28, -0.12, TIMBER, { grain: 0.35 });
          for (const [y0, y1] of [[0.15, 0.95], [1.1, 2.1]] as const) r.slab(w / 2 - 0.38, y0, w / 2 + 0.38, y1, -0.1, TIMBER, { bevel: 0.06, grain: 0.35 });
        },
        plain,
      ];
    }
  }
}

const SHOPS: readonly Paint[] = [
  // Painted timber front with a panelled base and small top lights
  (r, w, h) => {
    r.slab(0, 0, w, h, 0, STONE, { grain: 0.18 });
    r.slab(0.16, 0, w - 0.16, h - 0.3, -0.05, GREEN_FRAME);
    r.slab(0.12, h - 0.75, w - 0.12, h - 0.22, 0.06, GREEN_FRAME, { bevel: 0.03 });
    glazing(r, 0.24, 0.62, w - 0.24, 2.05, GREEN_FRAME, 2, 1, { deepM: 0.2, barM: 0.07 });
    glazing(r, 0.24, 2.08, w - 0.24, h - 0.8, GREEN_FRAME, 4, 1, { deepM: 0.2 });
    for (const s of [0, 1]) r.slab(0.32 + (s * (w - 0.5)) / 2, 0.14, 0.18 + ((s + 1) * (w - 0.5)) / 2, 0.52, -0.02, GREEN_FRAME, { bevel: 0.05 });
  },
  // Black steel and glass to the ground, with a door
  (r, w, h) => {
    r.slab(0, 0, w, h, 0, { color: rgb('#a9a296'), rough: 0.7 }, { grain: 0.14 });
    r.slab(0.1, h - 0.78, w - 0.1, h - 0.22, 0.05, { color: rgb('#1d1f22'), rough: 0.4 });
    glazing(r, 0.12, 0.1, w - 0.98, h - 0.82, IRON, 1, 1, { deepM: 0.16, barM: 0.05 });
    glazing(r, w - 0.96, 0.02, w - 0.12, 2.2, IRON, 1, 1, { deepM: 0.22, barM: 0.07 });
    glazing(r, w - 0.96, 2.22, w - 0.12, h - 0.82, IRON, 1, 1, { deepM: 0.22 });
    r.slab(w - 0.86, 0.95, w - 0.83, 1.35, -0.1, { color: rgb('#c9a45a'), rough: 0.3 });
  },
  // Granite arch over warm timber doors
  (r, w, h) => {
    r.slab(0, 0, w, h, 0, STONE, { grain: 0.2 });
    surround(r, w / 2 - 0.86, 0, w / 2 + 0.86, 2.62, 0.22, PALE_STONE, { arch: 0.7 });
    r.slab(w / 2 - 0.86, 0, w / 2 + 0.86, 2.62, -0.18, OXBLOOD, { arch: 0.7 });
    glazing(r, w / 2 - 0.8, 0.5, w / 2 + 0.8, 1.98, OXBLOOD, 2, 1, { deepM: 0.22, barM: 0.08 });
    glazing(r, w / 2 - 0.8, 2.0, w / 2 + 0.8, 2.58, OXBLOOD, 4, 1, { arch: 0.6, deepM: 0.22 });
    r.slab(0.1, h - 0.7, w - 0.1, h - 0.22, 0.04, { color: rgb('#efe6d2'), rough: 0.7 });
  },
  // A café: navy joinery over a riser of blue-and-white tiles, one wide pane and a fanlight
  (r, w, h) => {
    const navy: Matter = { color: rgb('#1e3554'), rough: 0.42 };
    r.slab(0, 0, w, h, 0, STONE, { grain: 0.18 });
    r.slab(0.1, 0, w - 0.1, h - 0.28, -0.04, navy);
    r.slab(0.1, h - 0.8, w - 0.1, h - 0.24, 0.05, navy, { bevel: 0.03 });
    r.slab(0.16, 0.06, w - 0.16, 0.7, -0.02, { color: rgb('#e9eef2'), rough: 0.22 }, { grain: 0.02 });
    for (let x = 0.16; x < w - 0.3; x += 0.18) for (let y = 0.06; y < 0.6; y += 0.18) r.slab(x + 0.03, y + 0.03, x + 0.15, y + 0.15, -0.015, { color: rgb((Math.round(x / 0.18) + Math.round(y / 0.18)) % 2 ? '#2f5f9a' : '#7fa3cc'), rough: 0.2 }, { grain: 0.02 });
    glazing(r, 0.2, 0.76, w - 0.2, 2.02, navy, 1, 1, { deepM: 0.2, barM: 0.06 });
    glazing(r, 0.2, 2.06, w - 0.2, h - 0.84, navy, 3, 1, { deepM: 0.2 });
  },
  // A new shop: pale render, one sheet of glass in a slim bronze frame, a glass door beside it
  (r, w, h) => {
    const bronze: Matter = { color: rgb('#4a3f33'), rough: 0.35 };
    r.slab(0, 0, w, h, 0, { color: rgb('#d8d2c4'), rough: 0.75 }, { grain: 0.1 });
    r.slab(0.08, h - 0.74, w - 0.08, h - 0.26, 0.04, { color: rgb('#ece7dc'), rough: 0.6 });
    glazing(r, 0.1, 0.3, w - 1.04, h - 0.8, bronze, 1, 1, { deepM: 0.14, barM: 0.035 });
    glazing(r, w - 1.0, 0.03, w - 0.1, h - 0.8, bronze, 1, 1, { deepM: 0.2, barM: 0.045 });
    r.slab(w - 0.92, 0.9, w - 0.895, 1.5, -0.12, { color: rgb('#b9b4a8'), rough: 0.25 });
    r.slab(0.1, 0.02, w - 1.04, 0.3, -0.03, { color: rgb('#8d877b'), rough: 0.7 }, { grain: 0.16 });
  },
  // An old grocer's: wine-red boards, a stall riser, two windows either side of a recessed door
  (r, w, h) => {
    const wine: Matter = { color: rgb('#6a1f24'), rough: 0.45 };
    r.slab(0, 0, w, h, 0, PALE_STONE, { grain: 0.2 });
    r.slab(0.12, 0, w - 0.12, h - 0.3, -0.04, wine);
    r.slab(0.08, h - 0.82, w - 0.08, h - 0.24, 0.06, wine, { bevel: 0.03 });
    for (const x of [0.2, w / 2 + 0.42]) {
      r.slab(x, 0.1, x + w / 2 - 0.62, 0.66, -0.01, wine, { bevel: 0.05 });
      glazing(r, x, 0.72, x + w / 2 - 0.62, h - 0.86, wine, 1, 2, { deepM: 0.18, barM: 0.06 });
    }
    r.slab(w / 2 - 0.4, 0, w / 2 + 0.4, 2.3, -0.3, { color: rgb('#2a1614'), rough: 0.6 });
    glazing(r, w / 2 - 0.34, 0.9, w / 2 + 0.34, 2.1, wine, 1, 1, { deepM: 0.34, barM: 0.07 });
    glazing(r, w / 2 - 0.4, 2.34, w / 2 + 0.4, h - 0.86, wine, 2, 1, { deepM: 0.2 });
  },
];

function paintFacades(size: number): TextureStack {
  const stack = emptyStack(size, LAYER_COUNT);
  let layer = 0;
  for (const style of STYLES) {
    const { bayM, floorM } = STYLE_SPECS[style];
    const paints = bays(style);
    STYLE_LAYERS.forEach((_, k) => {
      const r = wall(style, size);
      paints[k]!(r, bayM, floorM);
      r.write(stack, layer);
      layer += 1;
    });
  }
  for (let k = 0; k < SHOP_LAYERS; k += 1) {
    const r = new Relief(size, 2.5, 3.3);
    SHOPS[k]!(r, 2.5, 3.3);
    r.write(stack, layer);
    layer += 1;
  }
  // Party walls: weathered render, nothing else.
  const blank = new Relief(size, 3, 3.2);
  blank.fill({ color: rgb('#f2eee4'), tint: 1, rough: 0.94 }, (u, v) => {
    const damp = fbm(u, v, 4, 61, 5);
    return { shade: 0.72 + damp * 0.34, heightM: fbm(u, v, 32, 62, 2) * 0.006 };
  });
  blank.write(stack, layer);
  // The granite base course every wall stands on.
  const plinth = new Relief(size, 2.4, 1.2);
  plinth.fill({ color: rgb('#9c9486'), rough: 0.86 }, (u, v, x, y) => {
    const { shade, heightM } = ashlar(x, y, 2.4, 0.4);
    return { shade: shade * (0.8 + 0.3 * fbm(u, v, 40, 63, 3)), heightM };
  });
  plinth.write(stack, layer + 1);
  return stack;
}

// ------------------------------------------------------------------------------ ground

interface Soil {
  color: Rgb;
  rough: number;
  heightM: number;
}

const GROUND_PAINTS: readonly ((u: number, v: number) => Soil)[] = [
  // Asphalt: dark binder, pale chippings, a few hairline cracks
  (u, v) => {
    const chips = noise(u, v, 256, 1) * 0.6 + noise(u, v, 128, 2) * 0.4;
    const patch = fbm(u, v, 4, 3, 4);
    const crack = smooth(0.012, 0.003, Math.abs(fbm(u, v, 6, 8, 4) - 0.5)) * smooth(0.5, 0.62, noise(u, v, 3, 9));
    const tone = 66 + 26 * patch + 44 * smooth(0.62, 0.95, chips) - 16 * smooth(0.4, 0.1, chips) - 26 * crack;
    return { color: [tone, tone * 0.985, tone * 0.965], rough: 0.86 - 0.12 * smooth(0.6, 0.9, chips), heightM: chips * 0.004 - crack * 0.006 };
  },
  // Granite setts, ten centimetres across and worn round
  (u, v) => {
    const row = Math.floor(v * 16);
    const { gap, id } = stones(u + (row % 2) / 32, v, 16, 11, 0.24);
    const face = smooth(0.02, 0.22, gap);
    const grain = fbm(u, v, 64, 14, 2);
    const tone = mix(52, 122 + id * 52, face) * (0.84 + grain * 0.3);
    return { color: [tone * 1.02, tone * 0.985, tone * 0.93], rough: mix(0.95, 0.62, face), heightM: smooth(0, 0.42, gap) * 0.018 };
  },
  // Calçada: hand-set limestone cubes
  (u, v) => {
    const { gap, id } = stones(u, v, 20, 21, 0.46);
    const face = smooth(0.03, 0.16, gap);
    const tone = mix(118, 196 + id * 40, face) * (0.92 + 0.12 * fbm(u, v, 80, 22, 2));
    return { color: [tone, tone * 0.975, tone * 0.915], rough: mix(0.95, 0.58, face), heightM: smooth(0, 0.3, gap) * 0.006 };
  },
  // Cement paving squares
  (u, v) => {
    const x = u * 4 - Math.floor(u * 4);
    const y = v * 4 - Math.floor(v * 4);
    const joint = smooth(0.03, 0.012, Math.min(x, 1 - x, y, 1 - y));
    const id = hash(Math.floor(u * 4), Math.floor(v * 4), 24);
    const tone = (150 + id * 22 + 26 * fbm(u, v, 48, 25, 3)) * (1 - joint * 0.34);
    return { color: [tone, tone * 0.975, tone * 0.93], rough: 0.88, heightM: -joint * 0.005 + noise(u, v, 128, 26) * 0.001 };
  },
  // Dressed granite: kerbs, copings, steps
  (u, v) => {
    const speck = noise(u, v, 200, 31) * 0.5 + noise(u, v, 100, 32) * 0.5;
    const joint = smooth(0.012, 0.004, Math.abs(u * 2 - Math.round(u * 2)) / 2);
    const tone = (138 + 70 * (speck - 0.35) + 22 * fbm(u, v, 6, 33, 3)) * (1 - joint * 0.4);
    return { color: [tone, tone * 0.98, tone * 0.945], rough: 0.76, heightM: speck * 0.002 - joint * 0.006 };
  },
  // Lawn
  (u, v) => {
    const blade = noise(u, v, 200, 41) * 0.5 + noise(u, v * 0.999, 90, 42) * 0.5;
    const patch = fbm(u, v, 5, 43, 4);
    const shade = 0.55 + blade * 0.6;
    return { color: [mix(74, 116, patch) * shade, mix(104, 128, patch) * shade, mix(42, 58, patch) * shade], rough: 0.95, heightM: blade * 0.02 };
  },
  // Beach
  (u, v) => {
    const ripple = Math.sin((v * 10 + fbm(u, v, 4, 51, 3) * 1.6) * Math.PI * 2) * 0.5 + 0.5;
    const grain = noise(u, v, 256, 52);
    const tone = 0.9 + ripple * 0.06 + grain * 0.1;
    return { color: [214 * tone, 190 * tone, 148 * tone], rough: 0.96, heightM: ripple * 0.01 + grain * 0.002 };
  },
  // Yards and empty lots
  (u, v) => {
    const patch = fbm(u, v, 5, 55, 5);
    const pebble = noise(u, v, 160, 56);
    const tone = 0.76 + pebble * 0.3;
    return { color: [mix(118, 150, patch) * tone, mix(112, 136, patch) * tone, mix(92, 118, patch) * tone], rough: 0.96, heightM: pebble * 0.008 };
  },
  // Clay roof: rounded columns of overlapping tiles, eight across and four up
  (u, v) => {
    const column = u * 8 - Math.floor(u * 8);
    const row = v * 4 - Math.floor(v * 4);
    const id = hash(Math.floor(u * 8), Math.floor(v * 4), 65);
    const arch = Math.sqrt(Math.max(0, 1 - (Math.abs(column - 0.5) / 0.36) ** 2));
    const lap = smooth(0.0, 0.07, row);
    const moss = smooth(0.62, 0.8, fbm(u, v, 5, 66, 4));
    const tone = (0.62 + 0.42 * arch) * (0.78 + id * 0.34) * mix(0.5, 1, lap) * (0.9 + 0.16 * noise(u, v, 90, 67));
    return { color: [mix(190, 128, moss) * tone, mix(98, 104, moss) * tone, mix(66, 72, moss) * tone], rough: 0.86, heightM: arch * 0.055 + (1 - row) * 0.03 };
  },
  // Flat roofs
  (u, v) => {
    const pebble = noise(u, v, 128, 71) * 0.6 + noise(u, v, 64, 72) * 0.4;
    const tone = 0.7 + pebble * 0.45 + 0.14 * (fbm(u, v, 3, 73, 4) - 0.5);
    return { color: [152 * tone, 148 * tone, 140 * tone], rough: 0.95, heightM: pebble * 0.012 };
  },
];

function paintGround(size: number): TextureStack {
  const layers = GROUND_PAINTS.length;
  const stack = emptyStack(size, layers);
  const height = new Float32Array(size * size);
  GROUND_PAINTS.forEach((paint, layer) => {
    const base = layer * size * size * 4;
    let low = Infinity;
    let high = -Infinity;
    for (let j = 0; j < size; j += 1) {
      for (let i = 0; i < size; i += 1) {
        const { color, rough, heightM } = paint((i + 0.5) / size, (j + 0.5) / size);
        const at = j * size + i;
        for (let k = 0; k < 3; k += 1) stack.color[base + at * 4 + k] = Math.max(0, Math.min(255, color[k]!));
        stack.color[base + at * 4 + 3] = rough * 255;
        height[at] = heightM;
        low = Math.min(low, heightM);
        high = Math.max(high, heightM);
      }
    }
    const px = GROUND_TILE_M[layer]! / size;
    for (let j = 0; j < size; j += 1) {
      for (let i = 0; i < size; i += 1) {
        const at = j * size + i;
        const nx = clampSlope((height[j * size + mod(i - 1, size)]! - height[j * size + mod(i + 1, size)]!) / (2 * px));
        const ny = clampSlope((height[mod(j - 1, size) * size + i]! - height[mod(j + 1, size) * size + i]!) / (2 * px));
        const length = Math.hypot(nx, ny, 1);
        const out = base + at * 4;
        stack.detail[out] = (nx / length) * 127.5 + 127.5;
        stack.detail[out + 1] = (ny / length) * 127.5 + 127.5;
        stack.detail[out + 2] = ((height[at]! - low) / Math.max(1e-6, high - low)) * 255;
        stack.detail[out + 3] = 255;
      }
    }
  });
  return stack;
}
