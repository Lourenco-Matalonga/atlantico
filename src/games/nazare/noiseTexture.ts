/** One tileable noise texture feeds every water, foam, cloud and mist shader. */
import * as THREE from 'three';

/** 512 keeps foam lace and ripples crisp under the lens; phones on a budget get by with 256. */
type NoiseSize = 256 | 512;

/** Small deterministic PRNG (mulberry32). */
export function createRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lattice(cells: number, random: () => number): Float32Array {
  return Float32Array.from({ length: cells * cells }, random);
}

function valueNoise(grid: Float32Array, cells: number, x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const at = (cx: number, cy: number): number => grid[(cy % cells) * cells + (cx % cells)] ?? 0;
  const top = at(xi, yi) * (1 - sx) + at(xi + 1, yi) * sx;
  const bottom = at(xi, yi + 1) * (1 - sx) + at(xi + 1, yi + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

/** Sum of octaves over the whole tile, normalised to 0..1. */
function fbmField(size: number, baseCells: number, octaves: number, random: () => number): Float32Array {
  const out = new Float32Array(size * size);
  let weight = 1;
  for (let octave = 0; octave < octaves; octave += 1) {
    const cells = baseCells * 2 ** octave;
    const grid = lattice(cells, random);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const i = y * size + x;
        out[i] = (out[i] ?? 0) + weight * valueNoise(grid, cells, (x / size) * cells, (y / size) * cells);
      }
    }
    weight *= 0.52;
  }
  return normalize(out);
}

/** Thin bright walls between cells: the lace that foam leaves on the water. */
function laceField(size: number, cells: number, random: () => number): Float32Array {
  const px = lattice(cells, random);
  const py = lattice(cells, random);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const gx = (x / size) * cells;
      const gy = (y / size) * cells;
      let first = 81;
      let second = 81;
      for (let oy = -1; oy <= 1; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          const cx = Math.floor(gx) + ox;
          const cy = Math.floor(gy) + oy;
          const k = ((cy + cells) % cells) * cells + ((cx + cells) % cells);
          const dx = cx + (px[k] ?? 0) - gx;
          const dy = cy + (py[k] ?? 0) - gy;
          const d2 = dx * dx + dy * dy;
          if (d2 < first) {
            second = first;
            first = d2;
          } else if (d2 < second) second = d2;
        }
      }
      out[y * size + x] = 1 - Math.min((Math.sqrt(second) - Math.sqrt(first)) * 2.4, 1);
    }
  }
  return out;
}

function normalize(field: Float32Array): Float32Array {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of field) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return field.map((v) => (v - lo) / (hi - lo));
}

const cachedBytes = new Map<NoiseSize, Uint8Array>();

function buildNoiseBytes(size: NoiseSize): Uint8Array {
  const existing = cachedBytes.get(size);
  if (existing) return existing;
  const random = createRandom(1911);
  const soft = fbmField(size, 4, 6, random);
  const ripple = fbmField(size, 10, 5, random);
  const laceBig = laceField(size, 12, random);
  const laceSmall = laceField(size, 27, random);
  const data = new Uint8Array(size * size * 4);
  // A finer grid takes smaller steps: keep the slopes equally steep.
  const gain = size / 64;
  const wrap = (v: number): number => (v + size) % size;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      const dx = (ripple[y * size + wrap(x + 1)] ?? 0) - (ripple[y * size + wrap(x - 1)] ?? 0);
      const dy = (ripple[wrap(y + 1) * size + x] ?? 0) - (ripple[wrap(y - 1) * size + x] ?? 0);
      const lace = (laceBig[i] ?? 0) * 0.62 + (laceSmall[i] ?? 0) * 0.38;
      data[i * 4] = Math.round((soft[i] ?? 0) * 255);
      data[i * 4 + 1] = Math.round(Math.min(Math.max(0.5 + dx * gain, 0), 1) * 255);
      data[i * 4 + 2] = Math.round(Math.min(Math.max(0.5 + dy * gain, 0), 1) * 255);
      data[i * 4 + 3] = Math.round(lace * 255);
    }
  }
  cachedBytes.set(size, data);
  return data;
}

/** R: soft fbm · G, B: ripple slope (0.5 = flat) · A: foam lace. */
export function createNoiseTexture(anisotropy: number, size: NoiseSize): THREE.DataTexture {
  const data = buildNoiseBytes(size);
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}
