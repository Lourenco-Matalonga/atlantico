/** One tileable noise texture feeds every water, foam, cloud and mist shader. */
import * as THREE from 'three';

const SIZE = 256;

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
function fbmField(baseCells: number, octaves: number, random: () => number): Float32Array {
  const out = new Float32Array(SIZE * SIZE);
  let weight = 1;
  for (let octave = 0; octave < octaves; octave += 1) {
    const cells = baseCells * 2 ** octave;
    const grid = lattice(cells, random);
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        const i = y * SIZE + x;
        out[i] = (out[i] ?? 0) + weight * valueNoise(grid, cells, (x / SIZE) * cells, (y / SIZE) * cells);
      }
    }
    weight *= 0.52;
  }
  return normalize(out);
}

/** Thin bright walls between cells: the lace that foam leaves on the water. */
function laceField(cells: number, random: () => number): Float32Array {
  const px = lattice(cells, random);
  const py = lattice(cells, random);
  const out = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const gx = (x / SIZE) * cells;
      const gy = (y / SIZE) * cells;
      let first = 9;
      let second = 9;
      for (let oy = -1; oy <= 1; oy += 1) {
        for (let ox = -1; ox <= 1; ox += 1) {
          const cx = Math.floor(gx) + ox;
          const cy = Math.floor(gy) + oy;
          const k = ((cy + cells) % cells) * cells + ((cx + cells) % cells);
          const dist = Math.hypot(cx + (px[k] ?? 0) - gx, cy + (py[k] ?? 0) - gy);
          if (dist < first) {
            second = first;
            first = dist;
          } else if (dist < second) second = dist;
        }
      }
      out[y * SIZE + x] = 1 - Math.min((second - first) * 2.4, 1);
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

/** R: soft fbm · G, B: ripple slope (0.5 = flat) · A: foam lace. */
export function createNoiseTexture(anisotropy: number): THREE.DataTexture {
  const random = createRandom(1911);
  const soft = fbmField(4, 5, random);
  const ripple = fbmField(10, 4, random);
  const laceBig = laceField(12, random);
  const laceSmall = laceField(27, random);
  const data = new Uint8Array(SIZE * SIZE * 4);
  const wrap = (v: number): number => (v + SIZE) % SIZE;
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const i = y * SIZE + x;
      const dx = (ripple[y * SIZE + wrap(x + 1)] ?? 0) - (ripple[y * SIZE + wrap(x - 1)] ?? 0);
      const dy = (ripple[wrap(y + 1) * SIZE + x] ?? 0) - (ripple[wrap(y - 1) * SIZE + x] ?? 0);
      const lace = (laceBig[i] ?? 0) * 0.62 + (laceSmall[i] ?? 0) * 0.38;
      data[i * 4] = Math.round((soft[i] ?? 0) * 255);
      data[i * 4 + 1] = Math.round(Math.min(Math.max(0.5 + dx * 4, 0), 1) * 255);
      data[i * 4 + 2] = Math.round(Math.min(Math.max(0.5 + dy * 4, 0), 1) * 255);
      data[i * 4 + 3] = Math.round(lace * 255);
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}
