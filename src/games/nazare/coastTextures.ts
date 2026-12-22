/** Painted-once surface maps for the coast: layered rock and dressed limestone masonry. */
import * as THREE from 'three';
import { createRandom } from './noiseTexture';

export interface SurfaceMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

type Rgb = readonly [number, number, number];

interface Painting {
  size: number;
  /** 0..1 relief; the normal map is its slope. */
  relief: Float32Array;
  /** sRGB bytes. */
  albedo: Uint8ClampedArray;
  /** 0..1 */
  rough: Float32Array;
  /** How steep one unit of relief is, in texels. */
  depth: number;
}

function smooth(lo: number, hi: number, v: number): number {
  const t = Math.min(Math.max((v - lo) / (hi - lo), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Tileable value noise with its own cell count each way, 0..1. */
function field(size: number, cellsX: number, cellsY: number, octaves: number, random: () => number): Float32Array {
  const out = new Float32Array(size * size);
  let weight = 1;
  let total = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    const cx = cellsX * 2 ** octave;
    const cy = cellsY * 2 ** octave;
    if (cx > size / 2 || cy > size / 2) break;
    const grid = Float32Array.from({ length: cx * cy }, random);
    for (let y = 0; y < size; y += 1) {
      const gy = (y / size) * cy;
      const yi = Math.floor(gy);
      const fy = gy - yi;
      const sy = fy * fy * (3 - 2 * fy);
      const row = yi * cx;
      const next = ((yi + 1) % cy) * cx;
      for (let x = 0; x < size; x += 1) {
        const gx = (x / size) * cx;
        const xi = Math.floor(gx);
        const fx = gx - xi;
        const sx = fx * fx * (3 - 2 * fx);
        const xn = (xi + 1) % cx;
        const top = grid[row + xi]! * (1 - sx) + grid[row + xn]! * sx;
        const low = grid[next + xi]! * (1 - sx) + grid[next + xn]! * sx;
        out[y * size + x]! += weight * (top * (1 - sy) + low * sy);
      }
    }
    total += weight;
    weight *= 0.55;
  }
  return out.map((v) => v / total);
}

function shadeInto(out: Uint8ClampedArray, i: number, color: Rgb, light: number): void {
  out[i * 4] = color[0] * light;
  out[i * 4 + 1] = color[1] * light;
  out[i * 4 + 2] = color[2] * light;
  out[i * 4 + 3] = 255;
}

function blendRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Beds of hard and soft rock, split by joints and pitted by salt. */
function paintRock(size: number): Painting {
  const random = createRandom(4711);
  const warp = field(size, 3, 2, 3, random);
  const grain = field(size, 10, 26, 5, random);
  const lumps = field(size, 7, 7, 5, random);
  const pits = field(size, 40, 40, 2, random);
  const joints = field(size, 9, 4, 3, random);
  const stain = field(size, 14, 3, 3, random);
  const dust = field(size, 48, 64, 3, random);

  // Beds of uneven thickness that close on themselves at the edge of the tile.
  const beds: { from: number; hard: number; tint: number }[] = [];
  for (let at = 0; at < 1; at += 0.022 + random() ** 2 * 0.085) beds.push({ from: at, hard: random(), tint: random() });
  const bedOf = new Uint8Array(size * 2);
  for (let k = 0, b = 0; k < bedOf.length; k += 1) {
    while (b < beds.length - 1 && beds[b + 1]!.from <= k / bedOf.length) b += 1;
    bedOf[k] = b;
  }

  const relief = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const albedo = new Uint8ClampedArray(size * size * 4);
  const tones: readonly Rgb[] = [
    [186, 168, 142],
    [160, 142, 120],
    [204, 190, 164],
    [138, 126, 114],
    [174, 156, 132],
  ];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      let v = y / size + (warp[i]! - 0.5) * 0.11 + (grain[i]! - 0.5) * 0.012;
      v -= Math.floor(v);
      const b = bedOf[Math.floor(v * bedOf.length)]!;
      const bed = beds[b]!;
      const end = b + 1 < beds.length ? beds[b + 1]!.from : 1;
      const inside = Math.min(v - bed.from, end - v) * size;
      // Seams open and heal along their length instead of ruling a line across the cliff.
      const seam = (1 - smooth(0.2, 5.5, inside + 5 * lumps[i]!)) * smooth(0.3, 0.62, stain[i]! + 0.25 * bed.hard);
      // Vertical joints only cross the hard beds.
      const crack = (1 - smooth(0.012, 0.05, Math.abs(joints[i]! - 0.42 - 0.16 * bed.hard))) * smooth(0.35, 0.7, bed.hard);
      const h = 0.44 * bed.hard + 0.3 * lumps[i]! + 0.26 * grain[i]! - 0.34 * seam - 0.32 * crack - 0.2 * smooth(0.62, 0.8, pits[i]!);
      relief[i] = h;
      const tone = blendRgb(tones[Math.floor(bed.tint * tones.length)]!, [128, 118, 108], smooth(0.5, 0.78, stain[i]!) * 0.75);
      const light = (0.5 + 0.78 * (h - 0.05) + 0.34 * (dust[i]! - 0.5)) * (1 - 0.3 * seam) * (1 - 0.34 * crack);
      shadeInto(albedo, i, tone, light);
      rough[i] = 0.78 + 0.2 * lumps[i]!;
    }
  }
  return { size, relief, albedo, rough, depth: size / 46 };
}

/** Courses of squared limestone, every block a little different, mortar washed back by the sea. */
function paintMasonry(size: number): Painting {
  const random = createRandom(1577);
  const lumps = field(size, 12, 12, 4, random);
  const speck = field(size, 60, 60, 2, random);
  const run = field(size, 18, 2, 3, random);
  const courses = 16;
  const perCourse = 7;
  const relief = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const albedo = new Uint8ClampedArray(size * size * 4);
  const stones: readonly Rgb[] = [
    [206, 192, 166],
    [192, 174, 144],
    [216, 204, 180],
    [178, 162, 138],
    [198, 178, 144],
  ];
  const joint = Array.from({ length: courses }, () => {
    const shift = random();
    const cuts = Array.from({ length: perCourse }, (_, k) => ((k + 0.28 * (random() - 0.5) + shift) % perCourse) / perCourse).sort((a, b) => a - b);
    return { cuts, looks: cuts.map(() => ({ stone: Math.floor(random() * stones.length), light: 0.88 + random() * 0.18, out: random() })) };
  });
  for (let y = 0; y < size; y += 1) {
    const cy = (y / size) * courses;
    const c = Math.floor(cy);
    const fy = Math.min(cy - c, 1 - (cy - c)) * (size / courses);
    const { cuts, looks } = joint[c]!;
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      const u = x / size;
      let k = cuts.findIndex((cut) => cut > u);
      if (k < 0) k = 0;
      const right = cuts[k]! < u ? cuts[k]! + 1 : cuts[k]!;
      const before = cuts[(k + cuts.length - 1) % cuts.length]!;
      const left = before > u ? before - 1 : before;
      const edge = Math.min(fy, (u - left) * size, (right - u) * size) + (lumps[i]! - 0.5) * 3;
      const body = smooth(0.4, 3.4, edge);
      const look = looks[k]!;
      const h = body * (0.55 + 0.25 * look.out) + 0.22 * lumps[i]! + 0.1 * speck[i]!;
      relief[i] = h;
      const soot = smooth(0.5, 0.8, run[i]!) * 0.34;
      const tone = blendRgb([158, 146, 124], stones[look.stone]!, body);
      shadeInto(albedo, i, tone, (0.72 + 0.3 * lumps[i]!) * look.light * (1 - soot) * (0.8 + 0.2 * body));
      rough[i] = 0.86 + 0.12 * lumps[i]! - 0.06 * body;
    }
  }
  return { size, relief, albedo, rough, depth: size / 100 };
}

const paintings = new Map<string, Painting>();

function canvasTexture(size: number, fill: (data: Uint8ClampedArray) => void, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('coastTextures: 2D canvas is unavailable');
  const image = context.createImageData(size, size);
  fill(image.data);
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = anisotropy;
  return texture;
}

function toMaps({ size, relief, albedo, rough, depth }: Painting, anisotropy: number): SurfaceMaps {
  const wrap = (v: number): number => (v + size) % size;
  const map = canvasTexture(size, (data) => data.set(albedo), anisotropy);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = canvasTexture(
    size,
    (data) => {
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          const i = y * size + x;
          const dx = (relief[y * size + wrap(x - 1)]! - relief[y * size + wrap(x + 1)]!) * depth;
          // Canvas rows run down while v runs up.
          const dy = (relief[wrap(y + 1) * size + x]! - relief[wrap(y - 1) * size + x]!) * depth;
          const length = Math.hypot(dx, dy, 1);
          data[i * 4] = (0.5 + (0.5 * dx) / length) * 255;
          data[i * 4 + 1] = (0.5 + (0.5 * dy) / length) * 255;
          data[i * 4 + 2] = (0.5 + 0.5 / length) * 255;
          data[i * 4 + 3] = 255;
        }
      }
    },
    anisotropy,
  );
  const roughnessMap = canvasTexture(
    size,
    (data) => {
      for (let i = 0; i < rough.length; i += 1) {
        data[i * 4] = 255;
        data[i * 4 + 1] = rough[i]! * 255;
        data[i * 4 + 2] = 0;
        data[i * 4 + 3] = 255;
      }
    },
    anisotropy,
  );
  return { map, normalMap, roughnessMap };
}

const PAINTERS = { rock: paintRock, masonry: paintMasonry } as const;

/** The pixels are kept between engine rebuilds; the textures belong to the caller. */
export function createSurfaceMaps(kind: keyof typeof PAINTERS, size: 256 | 512, anisotropy: number): SurfaceMaps {
  const key = `${kind}${size}`;
  const painting = paintings.get(key) ?? PAINTERS[kind](size);
  paintings.set(key, painting);
  return toMaps(painting, anisotropy);
}

export function disposeSurfaceMaps(maps: SurfaceMaps): void {
  maps.map.dispose();
  maps.normalMap.dispose();
  maps.roughnessMap.dispose();
}
