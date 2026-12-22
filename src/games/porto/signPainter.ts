/** Paints every sign of a chunk onto one sheet: blue-and-white street plates and shop lettering. Runs in the worker. */
import type { SignSpec } from './houses';
import { MeshSink, type MeshData } from './meshSink';

export interface SignSheet {
  image: ImageBitmap;
  mesh: MeshData;
}

const WIDTH = 1024;
const MAX_HEIGHT = 2048;
const PLATE_PX = 200;
const SHOP_PX = 92;

const SHOP_LOOKS: Record<Exclude<SignSpec['look'], 'street'>, readonly { ground: string; ink: string; font: string }[]> = {
  cafe: [{ ground: '#123c32', ink: '#f3e6c6', font: 'italic 700 1em Georgia, serif' }, { ground: '#efe3cb', ink: '#5b2b1a', font: '700 1em Georgia, serif' }],
  bakery: [{ ground: '#f0d9a8', ink: '#6b3310', font: '700 1em Georgia, serif' }],
  restaurant: [{ ground: '#5a1f1c', ink: '#f4e2bd', font: '700 1em Georgia, serif' }, { ground: '#1b2a3c', ink: '#f2ede0', font: '600 1em Arial, sans-serif' }],
  bank: [{ ground: '#0f4c8a', ink: '#ffffff', font: '700 1em Arial, sans-serif' }, { ground: '#a3182a', ink: '#ffffff', font: '700 1em Arial, sans-serif' }],
  pharmacy: [{ ground: '#0c7a43', ink: '#ffffff', font: '700 1em Arial, sans-serif' }],
  hotel: [{ ground: '#20242a', ink: '#e4c582', font: '600 1em Georgia, serif' }],
  shop: [{ ground: '#efece4', ink: '#22262b', font: '700 1em Arial, sans-serif' }, { ground: '#23272c', ink: '#f4f2ec', font: '600 1em Arial, sans-serif' }, { ground: '#19636b', ink: '#fbf6e8', font: '700 1em Arial, sans-serif' }],
};

interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
  spec: SignSpec;
}

export function paintSigns(signs: readonly SignSpec[]): SignSheet | null {
  if (signs.length === 0) return null;
  // The same street is named at every corner: paint each plate once.
  const cells = new Map<string, Cell>();
  const keyOf = ({ text, look, width }: SignSpec): string => `${look}/${text}/${width.toFixed(2)}`;
  let [x, y, row] = [0, 0, 0];
  for (const spec of signs) {
    const key = keyOf(spec);
    if (cells.has(key)) continue;
    const scale = spec.look === 'street' ? PLATE_PX : SHOP_PX;
    const w = Math.min(WIDTH, Math.ceil(spec.width * scale));
    const h = Math.ceil(spec.height * scale);
    if (x + w > WIDTH) [x, y, row] = [0, y + row + 2, 0];
    if (y + h > MAX_HEIGHT) break;
    cells.set(key, { x, y, w, h, spec });
    x += w + 2;
    row = Math.max(row, h);
  }
  const height = Math.min(MAX_HEIGHT, Math.ceil((y + row) / 4) * 4);
  const canvas = new OffscreenCanvas(WIDTH, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  for (const cell of cells.values()) {
    if (cell.spec.look === 'street') plate(ctx, cell);
    else fascia(ctx, cell);
  }

  const mesh = new MeshSink({ uv: { size: 2, kind: 'float' } });
  for (const spec of signs) {
    const cell = cells.get(keyOf(spec));
    if (!cell) continue;
    const { at, yaw, width, height: tall } = spec;
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    const corner = (u: number, v: number): number =>
      mesh.vertex(at[0] + (u - 0.5) * width * cos, at[1] + (v - 0.5) * tall, at[2] - (u - 0.5) * width * sin, sin, 0, cos, (cell.x + u * cell.w) / WIDTH, (cell.y + (1 - v) * cell.h) / height);
    mesh.quad(corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1));
  }
  const data = mesh.build();
  return data && { image: canvas.transferToImageBitmap(), mesh: data };
}

type Ctx = OffscreenCanvasRenderingContext2D;

/** Porto's enamelled plates: white on cobalt with a white rule. */
function plate(ctx: Ctx, { x, y, w, h, spec }: Cell): void {
  ctx.fillStyle = '#1b4796';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#f5f5f0';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  ctx.fillStyle = '#f7f7f2';
  const words = spec.text.split(' ');
  // Two lines when the name is long: "Rua de" over "Santa Catarina".
  let cut = words.length;
  if (spec.text.length > 15 && words.length > 1) {
    const lengthOf = (list: string[]): number => list.join(' ').length;
    cut = 1;
    for (let k = 1; k < words.length; k += 1) if (Math.max(lengthOf(words.slice(0, k)), lengthOf(words.slice(k))) < Math.max(lengthOf(words.slice(0, cut)), lengthOf(words.slice(cut)))) cut = k;
  }
  const lines = [words.slice(0, cut), words.slice(cut)].map((line) => line.join(' ')).filter(Boolean);
  lines.forEach((line, k) => write(ctx, line, x + w / 2, y + (h * (k + 0.5 + (lines.length === 1 ? 0 : (k ? -0.06 : 0.12)))) / lines.length, w - 26, lines.length === 1 ? h * 0.42 : h * 0.34, '700 1em Arial, sans-serif'));
}

function fascia(ctx: Ctx, { x, y, w, h, spec }: Cell): void {
  if (spec.look === 'street') return;
  const looks = SHOP_LOOKS[spec.look];
  const { ground, ink, font } = looks[spec.text.length % looks.length]!;
  ctx.fillStyle = ground;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, 2);
  ctx.fillStyle = ink;
  write(ctx, spec.text, x + w / 2, y + h * 0.53, w - 16, h * 0.56, font);
}

/** Centred text, shrunk until it fits. */
function write(ctx: Ctx, text: string, x: number, y: number, maxWidth: number, size: number, font: string): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font.replace('1em', `${Math.round(size)}px`);
  const wide = ctx.measureText(text).width;
  if (wide > maxWidth) ctx.font = font.replace('1em', `${Math.max(8, Math.floor((size * maxWidth) / wide))}px`);
  ctx.fillText(text, x, y, maxWidth);
}
