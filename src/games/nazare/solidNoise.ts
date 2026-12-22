/** Repeatable 3D noise for sculpting geometry on the CPU. */

function hash(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Smooth value noise, 0..1. */
export function noise3(x: number, y: number, z = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const w = fade(z - zi);
  const near = lerp(lerp(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), lerp(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v);
  const far = lerp(lerp(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), lerp(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v);
  return lerp(near, far, w);
}

/** Octaves of `noise3` around zero, roughly -1..1. */
export function fbm3(x: number, y: number, z: number, octaves: number): number {
  let sum = 0;
  let weight = 0.5;
  let total = 0;
  let scale = 1;
  for (let i = 0; i < octaves; i += 1) {
    sum += weight * (noise3(x * scale + i * 17.3, y * scale - i * 9.1, z * scale + i * 5.7) * 2 - 1);
    total += weight;
    weight *= 0.5;
    scale *= 2.03;
  }
  return sum / total;
}

/** Bedding planes: hard and soft layers with crisp edges. Returns 0..1. */
export function strata(height: number, thickness: number, seed: number): number {
  const at = height / thickness;
  const layer = Math.floor(at);
  const f = at - layer;
  const edge = Math.min(Math.max((f - 0.78) / 0.22, 0), 1);
  return lerp(hash(layer, seed, 7), hash(layer + 1, seed, 7), edge * edge * (3 - 2 * edge));
}
