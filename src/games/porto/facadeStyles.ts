/** Porto's façade families: the numbers shared by the geometry, the texture painter and the shader. */
import type { Building } from './osmTiles';
import { rgb, type Rgb } from './meshSink';

/** Order matters: the shader counts in it. */
export const STYLES = ['azulejo', 'plaster', 'tiled', 'granite', 'modern', 'lodge', 'suburb'] as const;
export type FacadeStyle = (typeof STYLES)[number];

/** Texture layers each style brings, in this order. */
export const STYLE_LAYERS = ['window', 'balcony', 'door', 'groundWindow'] as const;
export const SHOP_LAYERS = 6;
/** A shop is this many bays of a ground floor: each has its own front, its own awning and its own goods. */
export const SHOP_BAYS = 2;
/** After every style's layers come the shopfronts, then these. */
export const COMMON = { shop: STYLES.length * STYLE_LAYERS.length, blank: STYLES.length * STYLE_LAYERS.length + SHOP_LAYERS, plinth: STYLES.length * STYLE_LAYERS.length + SHOP_LAYERS + 1 } as const;
export const LAYER_COUNT = COMMON.plinth + 1;

/** What stands on the ground floor. */
export const GROUND = { home: 0, shop: 1, blank: 2 } as const;

export interface StyleSpec {
  bayM: number;
  floorM: number;
  /** Clay tiles, or flat behind a parapet. */
  roof: 'tile' | 'flat';
  tints: readonly Rgb[];
}

/** Sun, rain and soot: no wall in Porto keeps more than this much of the colour it was painted. */
const MOST_COLOUR = 0.44;
const WEATHERED = 0.94;

/** A paint colour as it looks after forty Atlantic winters: as light as it was, less of a colour. */
export function weathered(paint: Rgb): Rgb {
  const [r, g, b] = paint;
  const most = Math.max(r, g, b);
  const colour = most === 0 ? 0 : (most - Math.min(r, g, b)) / most;
  const keep = colour > MOST_COLOUR ? MOST_COLOUR / colour : 1;
  const grey = 0.299 * r + 0.587 * g + 0.114 * b;
  const fade = (channel: number): number => (grey + (channel - grey) * keep) * WEATHERED;
  return [fade(r), fade(g), fade(b)];
}

const tints = (...hex: string[]): readonly Rgb[] => hex.map((paint) => weathered(rgb(paint)));

export const STYLE_SPECS: Record<FacadeStyle, StyleSpec> = {
  azulejo: { bayM: 2.35, floorM: 3.3, roof: 'tile', tints: tints('#ffffff', '#f2f6fb', '#e8eff8') },
  plaster: { bayM: 2.35, floorM: 3.3, roof: 'tile', tints: tints('#d9a24a', '#c9643f', '#e2c27e', '#b54f3a', '#d98f7a', '#a9b48c', '#efe6d2', '#e7d3a9', '#8fa9bd', '#c98a4c') },
  tiled: { bayM: 2.35, floorM: 3.3, roof: 'tile', tints: tints('#6f9a7c', '#c9a13f', '#9a5b3c', '#4f7fae', '#8c9f6a', '#b5764a', '#d9d2bd') },
  granite: { bayM: 2.9, floorM: 3.8, roof: 'tile', tints: tints('#d8d0c0', '#cfc6b4', '#e0d9ca', '#c9c1b2') },
  modern: { bayM: 3.4, floorM: 3.1, roof: 'flat', tints: tints('#e9e4da', '#d8cfc0', '#c8b49c', '#dcdcd8', '#b9a28a', '#f1eee8') },
  lodge: { bayM: 4.6, floorM: 5, roof: 'tile', tints: tints('#f6f2e8', '#efe9da', '#f3e8d0') },
  suburb: { bayM: 2.9, floorM: 3.1, roof: 'tile', tints: tints('#efe9dc', '#e6d3b0', '#d9b48a', '#e9ddd0', '#cdd3d0', '#e2b9a0', '#f4f1ea') },
};

export function styleOf({ archetype, seed, finish }: Building): FacadeStyle {
  if (finish !== 'house') return 'granite';
  const roll = (seed * 17.37) % 1;
  switch (archetype) {
    case 'historic':
      return roll < 0.26 ? 'azulejo' : roll < 0.5 ? 'tiled' : roll < 0.9 ? 'plaster' : 'granite';
    case 'granite':
      return 'granite';
    case 'modern':
      return 'modern';
    case 'cellar':
      return 'lodge';
    case 'suburb':
      return roll < 0.74 ? 'suburb' : roll < 0.88 ? 'plaster' : 'tiled';
  }
}

/** French doors with an iron balcony on this floor? The shader asks the same question. */
export function hasBalcony(style: FacadeStyle, floor: number, seedByte: number): boolean {
  if (style === 'azulejo' || style === 'plaster' || style === 'tiled') return floor === 1 ? seedByte % 4 !== 0 : floor === 2 && seedByte % 4 === 1;
  return style === 'granite' ? floor === 1 || floor === 3 : style === 'modern' && floor > 0 && seedByte % 2 === 0;
}

export const BALCONY_GLSL = /* glsl */ `
bool hasBalcony(float style, float level, float seed) {
  if (style < 2.5) return level == 1.0 ? mod(seed, 4.0) != 0.0 : level == 2.0 && mod(seed, 4.0) == 1.0;
  if (style < 3.5) return level == 1.0 || level == 3.0;
  return style < 4.5 && level > 0.0 && mod(seed, 2.0) == 0.0;
}`;
