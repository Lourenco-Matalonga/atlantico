/** Every surface in Porto is painted at runtime on a canvas — no image downloads. */
import * as THREE from 'three';
import type { ResolvedQuality } from '../../shared/types';
import { FACADE_STYLES } from './cityPlan';
import { createRng, pick, range, type Rng } from './random';

type Ctx = CanvasRenderingContext2D;

/** Share of a facade texture (in u) that is the street front; the rest is side wall. */
export const FACADE_FRONT_U = 0.74;

const AZULEJO_BLUE = '#1f4f9e';
const AZULEJO_MID = '#5b8fd0';
const AZULEJO_WHITE = '#f3f1e8';

export const SHOP_NAMES = ['PASTELARIA', 'CAFÉ', 'VINHO', 'AZULEJOS', 'LIVRARIA', 'MERCEARIA'] as const;

interface FacadePalette {
  wall: string;
  shade: string;
  shutter: string;
  door: string;
}

/** Terracotta, ochre, faded rose, cobalt, sage, warm cream. */
const PALETTES: readonly FacadePalette[] = [
  { wall: '#c9623c', shade: '#a94c2c', shutter: '#2f5d46', door: '#3b2218' },
  { wall: '#e2ab4a', shade: '#c18c33', shutter: '#7a2f22', door: '#2b4a3c' },
  { wall: '#dd9d8c', shade: '#bd7d6d', shutter: '#3d5f86', door: '#5a2622' },
  { wall: '#3d6fae', shade: '#2d5588', shutter: '#e9e2d0', door: '#6d2b20' },
  { wall: '#93a886', shade: '#75896a', shutter: '#4a2f22', door: '#33452f' },
  { wall: '#efe0bf', shade: '#d3c19a', shutter: '#1f6a5e', door: '#7a3b22' },
];

function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  return { canvas, ctx };
}

function speckle(ctx: Ctx, w: number, h: number, rng: Rng, count: number, alpha: number): void {
  for (let i = 0; i < count; i += 1) {
    ctx.fillStyle = rng() < 0.5 ? `rgba(40,28,18,${alpha * rng()})` : `rgba(255,250,235,${alpha * rng()})`;
    const r = range(rng, 0.6, 2.4);
    ctx.fillRect(rng() * w, rng() * h, r, r);
  }
}

/** One hand-painted tile: corner quarter-circles, a cross of petals and a star. */
function paintAzulejo(ctx: Ctx, x: number, y: number, size: number, variant: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.rect(0, 0, size, size);
  ctx.clip();
  ctx.fillStyle = AZULEJO_WHITE;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = AZULEJO_BLUE;
  ctx.fillStyle = variant % 2 === 0 ? AZULEJO_MID : AZULEJO_BLUE;
  ctx.lineWidth = Math.max(1, size * 0.06);
  for (const [cx, cy] of [
    [0, 0],
    [size, 0],
    [0, size],
    [size, size],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = AZULEJO_BLUE;
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.2, size * 0.085, size * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e2b04a';
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintAzulejoField(ctx: Ctx, x: number, y: number, w: number, h: number, tile: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  let row = 0;
  for (let ty = y; ty < y + h; ty += tile, row += 1) {
    let col = 0;
    for (let tx = x; tx < x + w; tx += tile, col += 1) paintAzulejo(ctx, tx, ty, tile + 0.5, row + col);
  }
  ctx.restore();
}

function granite(ctx: Ctx, x: number, y: number, w: number, h: number, rng: Rng, course: number): void {
  ctx.fillStyle = '#a39a8b';
  ctx.fillRect(x, y, w, h);
  let row = 0;
  for (let ty = y; ty < y + h; ty += course, row += 1) {
    for (let tx = x - (row % 2) * course * 0.9; tx < x + w; ) {
      const bw = course * range(rng, 1.4, 2.3);
      const tone = Math.floor(range(rng, 132, 178));
      const left = Math.max(x, tx);
      const right = Math.min(x + w, tx + bw);
      if (right > left) {
        ctx.fillStyle = `rgb(${tone + 6},${tone},${tone - 13})`;
        ctx.fillRect(left, ty, right - left - 1, Math.min(course, y + h - ty) - 1);
      }
      tx += bw;
    }
  }
}

interface Glow {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

/**
 * A townhouse front (left) and its plain side wall (right). `glows` collects the
 * panes that light up at dusk.
 */
function paintFacade(ctx: Ctx, w: number, h: number, style: number, rng: Rng): Glow[] {
  const palette = PALETTES[Math.floor(style / 2) % PALETTES.length]!;
  const balconyHouse = style % 2 === 1;
  const floors = balconyHouse ? 3 : 4;
  const bays = balconyHouse ? 2 : 3;
  const front = Math.round(w * FACADE_FRONT_U);
  const floorH = h / floors;
  const glows: Glow[] = [];

  // Plaster, faded unevenly by the Atlantic.
  const wash = ctx.createLinearGradient(0, 0, 0, h);
  wash.addColorStop(0, palette.shade);
  wash.addColorStop(0.14, palette.wall);
  wash.addColorStop(1, palette.wall);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);
  // Two of the balcony houses wear tiles instead of plaster, as half of Porto does.
  if (style === 3 || style === 7 || style === 11) {
    paintAzulejoField(ctx, 0, h * 0.05, front, h - floorH - h * 0.05, front / 14);
    ctx.fillStyle = 'rgba(255,244,220,0.12)';
    ctx.fillRect(0, 0, front, h);
  }
  for (let i = 0; i < 26; i += 1) {
    const sx = rng() * w;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(60,36,20,${range(rng, 0.05, 0.16)})`);
    g.addColorStop(range(rng, 0.2, 0.9), 'rgba(60,36,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 0, range(rng, 2, w * 0.035), h);
  }
  speckle(ctx, w, h, rng, 900, 0.1);

  // Granite quoins, cornice and string courses.
  const quoin = w * 0.026;
  granite(ctx, 0, 0, quoin, h, rng, h / 34);
  granite(ctx, front - quoin, 0, quoin, h, rng, h / 34);
  ctx.fillStyle = '#c9bda7';
  ctx.fillRect(0, 0, front, h * 0.022);
  ctx.fillStyle = 'rgba(40,24,14,0.35)';
  ctx.fillRect(0, h * 0.022, front, h * 0.008);

  const bayW = (front - quoin * 2) / bays;
  for (let floor = 0; floor < floors - 1; floor += 1) {
    const top = floor * floorH;
    ctx.fillStyle = 'rgba(255,248,230,0.4)';
    ctx.fillRect(quoin, top + floorH - 3, front - quoin * 2, 3);
    for (let bay = 0; bay < bays; bay += 1) {
      const ww = bayW * (balconyHouse ? 0.44 : 0.46);
      const wh = floorH * (balconyHouse ? 0.7 : 0.62);
      const wx = quoin + bay * bayW + (bayW - ww) / 2;
      const wy = top + floorH * (balconyHouse ? 0.2 : 0.2);
      // Granite surround
      ctx.fillStyle = '#d8cdb8';
      ctx.fillRect(wx - ww * 0.14, wy - ww * 0.16, ww * 1.28, wh + ww * 0.28);
      // Glass
      const glass = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      glass.addColorStop(0, '#5d7486');
      glass.addColorStop(0.45, '#2c3d4a');
      glass.addColorStop(1, '#1c2932');
      ctx.fillStyle = glass;
      ctx.fillRect(wx, wy, ww, wh);
      if (rng() < 0.4) {
        ctx.fillStyle = 'rgba(245,238,220,0.72)';
        ctx.fillRect(wx, wy, ww * range(rng, 0.2, 0.45), wh);
      }
      glows.push({ x: wx, y: wy, w: ww, h: wh, color: pick(rng, ['#ffc46b', '#ffb04d', '#ffd998']) });
      // Sash bars
      ctx.strokeStyle = '#f4eedd';
      ctx.lineWidth = Math.max(1.5, w * 0.005);
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy);
      ctx.lineTo(wx + ww / 2, wy + wh);
      for (const f of [0.33, 0.66]) {
        ctx.moveTo(wx, wy + wh * f);
        ctx.lineTo(wx + ww, wy + wh * f);
      }
      ctx.stroke();
      // Louvred shutters
      if (!balconyHouse || rng() < 0.35) {
        const sw = ww * 0.42;
        for (const sx of [wx - sw - ww * 0.12, wx + ww + ww * 0.12]) {
          ctx.fillStyle = palette.shutter;
          ctx.fillRect(sx, wy, sw, wh);
          ctx.fillStyle = 'rgba(0,0,0,0.24)';
          for (let ly = wy + 4; ly < wy + wh - 2; ly += h * 0.0085) ctx.fillRect(sx + 2, ly, sw - 4, 1.4);
        }
      }
      // Wrought-iron balcony with geraniums
      if (balconyHouse || (floor === floors - 2 && bay !== 1)) {
        const by = wy + wh * 0.64;
        const bx = wx - ww * 0.3;
        const bw = ww * 1.6;
        ctx.strokeStyle = '#15181a';
        ctx.lineWidth = Math.max(1.4, w * 0.004);
        ctx.beginPath();
        for (let k = 0; k <= 9; k += 1) {
          ctx.moveTo(bx + (bw * k) / 9, by);
          ctx.lineTo(bx + (bw * k) / 9, wy + wh + 2);
        }
        ctx.stroke();
        ctx.fillStyle = '#15181a';
        ctx.fillRect(bx, by - 2, bw, 3.4);
        ctx.fillStyle = '#b9ad98';
        ctx.fillRect(bx - 3, wy + wh, bw + 6, h * 0.011);
        if (rng() < 0.6) {
          for (let k = 0; k < 12; k += 1) {
            ctx.fillStyle = pick(rng, ['#d23c3c', '#e86a8a', '#3f7a3b', '#4f8f45']);
            ctx.beginPath();
            ctx.arc(bx + rng() * bw, by + range(rng, -4, 5), range(rng, 2, 4.4) * (w / 512), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }

  // Granite ground floor: shop window, arch and door.
  const gy = h - floorH;
  granite(ctx, 0, gy, front, floorH, rng, floorH / 9);
  const signH = floorH * 0.17;
  const name = SHOP_NAMES[(style * 5 + 1) % SHOP_NAMES.length]!;
  ctx.fillStyle = palette.door;
  ctx.fillRect(quoin, gy + floorH * 0.05, front - quoin * 2, signH);
  ctx.strokeStyle = '#d9b25c';
  ctx.lineWidth = 2;
  ctx.strokeRect(quoin + 4, gy + floorH * 0.05 + 4, front - quoin * 2 - 8, signH - 8);
  ctx.fillStyle = '#f6e2ad';
  ctx.font = `700 ${Math.round(signH * 0.62)}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, front / 2, gy + floorH * 0.05 + signH * 0.54, front * 0.8);

  const openTop = gy + floorH * 0.3;
  const openH = floorH * 0.7;
  const doorW = front * 0.2;
  const shopW = front * 0.5;
  const shopX = front * 0.08;
  ctx.fillStyle = '#2a1d16';
  ctx.fillRect(shopX - 5, openTop - 5, shopW + 10, openH);
  const pane = ctx.createLinearGradient(0, openTop, 0, h);
  pane.addColorStop(0, '#8a7350');
  pane.addColorStop(1, '#3d3226');
  ctx.fillStyle = pane;
  ctx.fillRect(shopX, openTop, shopW, openH * 0.76);
  glows.push({ x: shopX, y: openTop, w: shopW, h: openH * 0.76, color: '#ffc974' });
  for (let k = 0; k < 16; k += 1) {
    ctx.fillStyle = pick(rng, ['#e8c27a', '#7b2433', '#f0e6cf', '#3f6aa8', '#c98b3d']);
    const size = range(rng, 6, 15) * (w / 512);
    ctx.fillRect(shopX + 6 + rng() * (shopW - 24), openTop + openH * 0.72 - size, size, size);
  }
  ctx.fillStyle = palette.door;
  ctx.fillRect(shopX, openTop + openH * 0.76, shopW, openH * 0.24);
  ctx.fillStyle = '#1b1410';
  ctx.fillRect(shopX + shopW * 0.49, openTop, shopW * 0.02 + 1, openH);
  const doorX = front * 0.7;
  ctx.fillStyle = '#ddd2bd';
  ctx.fillRect(doorX - 6, openTop - 8, doorW + 12, openH + 8);
  ctx.fillStyle = palette.shutter;
  ctx.fillRect(doorX, openTop, doorW, openH);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(doorX + doorW * 0.12, openTop + openH * 0.4, doorW * 0.32, openH * 0.5);
  ctx.fillRect(doorX + doorW * 0.56, openTop + openH * 0.4, doorW * 0.32, openH * 0.5);
  ctx.fillStyle = '#c4d2d8';
  ctx.fillRect(doorX + doorW * 0.12, openTop + openH * 0.07, doorW * 0.76, openH * 0.2);
  glows.push({ x: doorX + doorW * 0.12, y: openTop + openH * 0.07, w: doorW * 0.76, h: openH * 0.2, color: '#ffd894' });

  // Side wall: weathered plaster over a granite plinth, two small windows.
  const sx0 = front;
  const sw = w - front;
  ctx.fillStyle = 'rgba(70,48,30,0.14)';
  ctx.fillRect(sx0, 0, sw, h);
  granite(ctx, sx0, h - floorH * 0.35, sw, floorH * 0.35, rng, floorH / 9);
  for (let floor = 0; floor < floors - 1; floor += 1) {
    const wx = sx0 + sw * 0.36;
    const wy = floor * floorH + floorH * 0.3;
    ctx.fillStyle = '#d8cdb8';
    ctx.fillRect(wx - 3, wy - 3, sw * 0.28 + 6, floorH * 0.42 + 6);
    ctx.fillStyle = '#293844';
    ctx.fillRect(wx, wy, sw * 0.28, floorH * 0.42);
    glows.push({ x: wx, y: wy, w: sw * 0.28, h: floorH * 0.42, color: '#ffbe62' });
  }
  return glows;
}

/** Wavy black-and-white calçada portuguesa: stones cut to follow the curve, as the calceteiros lay them. */
function paintCalcada(ctx: Ctx, x: number, y: number, w: number, h: number, cell: number, waves: number, rng: Rng): void {
  const stones = (low: number, high: number): void => {
    for (let ty = y; ty < y + h; ty += cell) {
      for (let tx = x; tx < x + w; tx += cell) {
        const tone = range(rng, low, high);
        ctx.fillStyle = `rgb(${tone},${tone * 0.97},${tone * 0.9})`;
        ctx.fillRect(tx + 0.5, ty + 0.5, cell - 1, cell - 1);
      }
    }
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  stones(196, 228);
  // Dark bands, tileable in both directions.
  const steps = 96;
  const edge = (offset: number, step: number): number => x + ((offset - 0.32 * Math.sin((step / steps) * Math.PI * 2)) / waves) * w;
  ctx.beginPath();
  for (let band = -1; band <= Math.ceil(waves) + 1; band += 1) {
    ctx.moveTo(edge(band, 0), y);
    for (let i = 1; i <= steps; i += 1) ctx.lineTo(edge(band, i), y + (i / steps) * h);
    for (let i = steps; i >= 0; i -= 1) ctx.lineTo(edge(band + 0.36, i), y + (i / steps) * h);
    ctx.closePath();
  }
  ctx.clip();
  ctx.fillStyle = '#37342f';
  ctx.fillRect(x, y, w, h);
  stones(66, 92);
  ctx.restore();
}

function paintSetts(ctx: Ctx, x: number, y: number, w: number, h: number, cell: number, rng: Rng): void {
  ctx.fillStyle = '#5e574d';
  ctx.fillRect(x, y, w, h);
  let row = 0;
  for (let ty = y; ty < y + h - 0.5; ty += cell, row += 1) {
    for (let tx = x - (row % 2) * cell * 0.5; tx < x + w; tx += cell) {
      const tone = range(rng, 118, 160);
      ctx.fillStyle = `rgb(${tone + 5},${tone},${tone - 10})`;
      const left = Math.max(x, tx + 0.8);
      const right = Math.min(x + w, tx + cell - 0.8);
      if (right > left) ctx.fillRect(left, ty + 0.8, right - left, cell - 1.6);
    }
  }
}

/** Full street cross-section: u runs pavement → kerb → carriageway → kerb → pavement. */
function paintStreet(ctx: Ctx, size: number, kind: 'cobble' | 'asphalt', tramTracks: boolean, rng: Rng): void {
  const pavement = size * 0.17;
  const kerb = size * 0.018;
  const lane = size - 2 * (pavement + kerb);
  if (kind === 'cobble') paintSetts(ctx, pavement + kerb, 0, lane, size, size / 52, rng);
  else {
    ctx.fillStyle = '#5b5c5f';
    ctx.fillRect(pavement, 0, size - pavement * 2, size);
    speckle(ctx, size, size, rng, 3200, 0.22);
    ctx.fillStyle = 'rgba(244,238,220,0.86)';
    ctx.fillRect(size / 2 - size * 0.008, size * 0.12, size * 0.016, size * 0.42);
  }
  // Tyre-polished centre lines
  ctx.fillStyle = 'rgba(30,24,20,0.12)';
  ctx.fillRect(size * 0.3, 0, size * 0.11, size);
  ctx.fillRect(size * 0.59, 0, size * 0.11, size);
  if (tramTracks) {
    for (const u of [0.43, 0.57]) {
      ctx.fillStyle = '#3a3733';
      ctx.fillRect(size * u - size * 0.011, 0, size * 0.022, size);
      ctx.fillStyle = '#c3c4c2';
      ctx.fillRect(size * u - size * 0.005, 0, size * 0.01, size);
    }
  }
  paintCalcada(ctx, 0, 0, pavement, size, size / 104, 1.6, rng);
  paintCalcada(ctx, size - pavement, 0, pavement, size, size / 104, 1.6, rng);
  ctx.fillStyle = '#d6cdbb';
  ctx.fillRect(pavement, 0, kerb, size);
  ctx.fillRect(size - pavement - kerb, 0, kerb, size);
}

function paintRoof(ctx: Ctx, size: number, rng: Rng): void {
  ctx.fillStyle = '#8c3f22';
  ctx.fillRect(0, 0, size, size);
  const cols = 14;
  const rows = 10;
  const cw = size / cols;
  const rh = size / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const heat = range(rng, 0.82, 1.14);
      const g = ctx.createLinearGradient(c * cw, 0, (c + 1) * cw, 0);
      g.addColorStop(0, `rgb(${138 * heat},${60 * heat},${32 * heat})`);
      g.addColorStop(0.5, `rgb(${216 * heat},${112 * heat},${66 * heat})`);
      g.addColorStop(1, `rgb(${126 * heat},${52 * heat},${28 * heat})`);
      ctx.fillStyle = g;
      ctx.fillRect(c * cw, r * rh, cw, rh - 2);
    }
    ctx.fillStyle = 'rgba(48,16,6,0.42)';
    ctx.fillRect(0, (r + 1) * rh - 3, size, 3);
  }
  speckle(ctx, size, size, rng, 500, 0.16);
}

/** Tileable ripple normals from a sum of periodic waves. */
function paintRiverNormals(size: number): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = createRng(4242);
  const waves = Array.from({ length: 22 }, () => ({
    kx: Math.round(range(rng, -7, 7)),
    ky: Math.round(range(rng, 2, 11)),
    phase: rng() * Math.PI * 2,
    amp: range(rng, 0.3, 1),
  }));
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let value = 0;
      for (const wave of waves) {
        const angle = ((wave.kx * x + wave.ky * y) / size) * Math.PI * 2 + wave.phase;
        value += (wave.amp * (1 - Math.abs(Math.sin(angle)))) / Math.hypot(wave.kx, wave.ky);
      }
      height[y * size + x] = value;
    }
  }
  const image = ctx.createImageData(size, size);
  const at = (x: number, y: number): number => height[((y + size) % size) * size + ((x + size) % size)] ?? 0;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * size * 0.022;
      const ny = (at(x, y - 1) - at(x, y + 1)) * size * 0.022;
      const inv = 1 / Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      image.data[i] = (nx * inv * 0.5 + 0.5) * 255;
      image.data[i + 1] = (ny * inv * 0.5 + 0.5) * 255;
      image.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export interface FacadeTexture {
  map: THREE.Texture;
  glow: THREE.Texture;
}

/** Owns every texture of one world; `dispose()` frees them all. */
export class PortoTextures {
  private readonly cache = new Map<string, THREE.Texture>();
  private readonly anisotropy: number;
  private readonly scale: number;

  constructor(quality: ResolvedQuality, maxAnisotropy: number) {
    this.anisotropy = Math.min(maxAnisotropy, quality.tier === 'high' ? 8 : quality.tier === 'medium' ? 4 : 2);
    this.scale = quality.tier === 'low' ? 0.5 : 1;
  }

  facade(style: number): FacadeTexture {
    const index = style % FACADE_STYLES;
    const w = 512 * this.scale;
    const h = 1024 * this.scale;
    let glows: Glow[] | null = null;
    const map = this.cached(`facade-${index}`, () => {
      const { canvas, ctx } = makeCanvas(w, h);
      glows = paintFacade(ctx, w, h, index, createRng(100 + index * 17));
      return canvas;
    });
    const glow = this.cached(`facade-glow-${index}`, () => {
      const { canvas, ctx } = makeCanvas(w / 4, h / 4);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      const rng = createRng(900 + index);
      for (const g of glows ?? []) {
        if (rng() > 0.62) continue;
        ctx.globalAlpha = range(rng, 0.55, 1);
        ctx.fillStyle = g.color;
        ctx.fillRect(g.x / 4, g.y / 4, g.w / 4, g.h / 4);
      }
      return canvas;
    });
    return { map, glow };
  }

  azulejo(): THREE.Texture {
    return this.tiled('azulejo', 256, (ctx, size) => paintAzulejoField(ctx, 0, 0, size, size, size / 4));
  }

  /** Blue-on-white narrative panel, as in the São Bento hall. */
  azulejoPanel(): THREE.Texture {
    return this.cached('azulejo-panel', () => {
      const { canvas, ctx } = makeCanvas(1024 * this.scale, 256 * this.scale);
      const { width: w, height: h } = canvas;
      const rng = createRng(77);
      ctx.fillStyle = '#eef0ec';
      ctx.fillRect(0, 0, w, h);
      paintAzulejoField(ctx, 0, 0, w, h * 0.14, h * 0.14);
      paintAzulejoField(ctx, 0, h * 0.86, w, h * 0.14, h * 0.14);
      for (let layer = 0; layer < 3; layer += 1) {
        ctx.fillStyle = `rgba(31,79,158,${0.18 + layer * 0.16})`;
        ctx.beginPath();
        ctx.moveTo(0, h * 0.86);
        for (let x = 0; x <= w; x += w / 40) {
          ctx.lineTo(x, h * (0.42 + layer * 0.13) + Math.sin(x * 0.012 + layer * 2) * h * 0.07);
        }
        ctx.lineTo(w, h * 0.86);
        ctx.fill();
      }
      // Riders, sails and spires.
      ctx.fillStyle = 'rgba(24,60,128,0.85)';
      for (let i = 0; i < 26; i += 1) {
        const x = (i + 0.5) * (w / 26) + range(rng, -6, 6);
        const s = h * range(rng, 0.05, 0.085);
        const y = h * range(rng, 0.68, 0.82);
        ctx.beginPath();
        ctx.ellipse(x, y, s, s * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - s * 0.1, y - s * 1.1, s * 0.34, s);
        ctx.fillRect(x - s * 0.8, y, s * 0.13, s * 0.8);
        ctx.fillRect(x + s * 0.6, y, s * 0.13, s * 0.8);
      }
      ctx.strokeStyle = 'rgba(31,79,158,0.18)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += h / 9) ctx.strokeRect(x, 0, h / 9, h);
      return canvas;
    });
  }

  calcada(): THREE.Texture {
    return this.tiled('calcada', 1024, (ctx, size) => {
      paintCalcada(ctx, 0, 0, size, size, size / 96, 2, createRng(5));
      speckle(ctx, size, size, createRng(6), 1200, 0.1);
    });
  }

  setts(): THREE.Texture {
    return this.tiled('setts', 512, (ctx, size) => {
      paintSetts(ctx, 0, 0, size, size, size / 32, createRng(8));
      speckle(ctx, size, size, createRng(9), 1500, 0.14);
    });
  }

  street(kind: 'cobble' | 'asphalt', tramTracks: boolean): THREE.Texture {
    return this.tiled(`street-${kind}-${tramTracks}`, 1024, (ctx, size) =>
      paintStreet(ctx, size, kind, tramTracks, createRng(12)),
    );
  }

  roof(): THREE.Texture {
    return this.tiled('roof', 256, (ctx, size) => paintRoof(ctx, size, createRng(21)));
  }

  granite(): THREE.Texture {
    return this.tiled('granite', 512, (ctx, size) => {
      granite(ctx, 0, 0, size, size, createRng(31), size / 10);
      speckle(ctx, size, size, createRng(32), 3600, 0.24);
    });
  }

  /** Mottled ground cover, tinted per vertex. */
  hillside(): THREE.Texture {
    return this.tiled('hillside', 256, (ctx, size) => {
      const rng = createRng(41);
      ctx.fillStyle = '#d2d2d2';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 1500; i += 1) {
        const tone = Math.floor(range(rng, 160, 255));
        ctx.fillStyle = `rgba(${tone},${tone},${tone},0.35)`;
        const r = range(rng, 1, 7);
        ctx.fillRect(rng() * size, rng() * size, r, r);
      }
    });
  }

  riverNormals(): THREE.Texture {
    const texture = this.cached('river', () => paintRiverNormals(this.scale < 1 ? 128 : 256));
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
  }

  /** Striped café canvas. */
  stripes(color: string): THREE.Texture {
    return this.tiled(`stripes-${color}`, 128, (ctx, size) => {
      ctx.fillStyle = '#f7f0df';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = color;
      for (let i = 0; i < 4; i += 1) ctx.fillRect((i * size) / 4, 0, size / 8, size);
    });
  }

  /** Soft radial falloff for lamp halos, sun glints and contact shadows. */
  halo(): THREE.Texture {
    return this.cached('halo', () => {
      const { canvas, ctx } = makeCanvas(64, 64);
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      return canvas;
    });
  }

  sign(text: string, ink: string, background: string | null, aspect = 4): THREE.Texture {
    return this.cached(`sign-${text}-${ink}-${background ?? 'none'}`, () => {
      const h = 128;
      const { canvas, ctx } = makeCanvas(Math.round(h * aspect), h);
      if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, canvas.width, h);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 5;
        ctx.strokeRect(8, 8, canvas.width - 16, h - 16);
      }
      ctx.fillStyle = ink;
      ctx.font = `800 ${background ? 74 : 112}px Georgia, 'Times New Roman', serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width / 2, h / 2 + 5, canvas.width * 0.9);
      return canvas;
    });
  }

  dispose(): void {
    for (const texture of this.cache.values()) texture.dispose();
    this.cache.clear();
  }

  private tiled(key: string, size: number, paint: (ctx: Ctx, size: number) => void): THREE.Texture {
    const texture = this.cached(key, () => {
      const { canvas, ctx } = makeCanvas(size * this.scale, size * this.scale);
      paint(ctx, size * this.scale);
      return canvas;
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  private cached(key: string, paint: () => HTMLCanvasElement): THREE.Texture {
    const existing = this.cache.get(key);
    if (existing) return existing;
    const texture = new THREE.CanvasTexture(paint());
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.anisotropy;
    this.cache.set(key, texture);
    return texture;
  }
}
