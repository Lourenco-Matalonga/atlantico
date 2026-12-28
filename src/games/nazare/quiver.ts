/**
 * The three boards on the ski: what each one does to the water, and what it looks like.
 *
 * The hull numbers are all relative to the tow gun, which is the board the waves were tuned on: on it
 * every one of them is neutral. None of them knows left from right, and none is simply better than
 * another: what a board gives in one place it takes back somewhere else.
 */

export type BoardId = 'gun' | 'pin' | 'twin';

/** Relative to the tow gun: 1 = the same, except `tube`, which is 0 on it. */
export interface Hull {
  /** How tightly a buried rail turns it, and how quickly it rolls onto that rail. */
  readonly turn: number;
  readonly roll: number;
  /** How firmly the fins hold it on its own line, and how much the ribs in the wall knock it off. */
  readonly track: number;
  readonly chatter: number;
  readonly drag: number;
  /** Speed that comes back out of a pump and a bottom turn. */
  readonly drive: number;
  /** Height off the lip, and how quickly it comes round in the air. */
  readonly pop: number;
  /** What a hit off the lip is worth. */
  readonly bite: number;
  /** 0..1: how much of the drag, the lift and the squeeze of the tube it shrugs off, and how clean it looks in there. */
  readonly tube: number;
}

/** Everything the board builder and the painter need. Lengths in metres, colours in hex. */
export interface BoardShape {
  readonly length: number;
  /** Half the width at the widest point. */
  readonly beam: number;
  /** Where along the board that is, 0 = tail, 1 = nose. */
  readonly wideAt: number;
  /** Half-width a hand's breadth up from the tail, as a share of `beam`: a pin or a wide swallow. */
  readonly tail: number;
  /** Same distance down from the nose. */
  readonly nose: number;
  /** Depth of the notch in a swallow tail, metres. 0 = a pin. */
  readonly swallow: number;
  readonly rocker: number;
  readonly fins: 'thruster' | 'quad' | 'twin';
  /** Resin tint of the rails and nose, a darker pool of the same tint, the deck, and the hull below. */
  readonly tint: string;
  readonly tintDeep: string;
  readonly deck: string;
  readonly hull: string;
  /** Carbon down the middle: a hairline, a wide band, or twin rails. */
  readonly stringer: 'hairline' | 'band' | 'rails';
}

export interface BoardSpec {
  readonly id: BoardId;
  readonly size: string;
  readonly name: string;
  /** One word for the pill. */
  readonly short: string;
  readonly role: string;
  readonly blurb: string;
  /** What the picker shows, 0..5. */
  readonly stats: { readonly drive: number; readonly tube: number; readonly carve: number };
  readonly hull: Hull;
  readonly shape: BoardShape;
}

export const QUIVER: Record<BoardId, BoardSpec> = {
  gun: {
    id: 'gun',
    size: `6'2"`,
    name: 'Carbon Tow Gun',
    short: 'Gun',
    role: 'Balanced',
    blurb: 'Down-the-line drive and a rail that holds. Goes anywhere on the wave.',
    stats: { drive: 5, tube: 3, carve: 3 },
    hull: { turn: 1, roll: 1, track: 1, chatter: 1, drag: 1, drive: 1, pop: 1, bite: 1, tube: 0 },
    shape: { length: 1.88, beam: 0.226, wideAt: 0.56, tail: 0.46, nose: 0.45, swallow: 0, rocker: 1, fins: 'thruster', tint: '#e4501e', tintDeep: '#9c2a0c', deck: '#e6e4de', hull: '#e4501e', stringer: 'hairline' },
  },
  pin: {
    id: 'pin',
    size: `6'6"`,
    name: 'Canyon Tube Pin',
    short: 'Pin',
    role: 'Barrel',
    blurb: 'Long, drawn and dead steady. Sits deep in the tube where the others get shaken out.',
    stats: { drive: 4, tube: 5, carve: 2 },
    hull: { turn: 0.93, roll: 0.92, track: 1.06, chatter: 0.6, drag: 0.99, drive: 0.95, pop: 0.84, bite: 0.9, tube: 0.6 },
    shape: { length: 1.98, beam: 0.216, wideAt: 0.6, tail: 0.33, nose: 0.4, swallow: 0, rocker: 1.12, fins: 'quad', tint: '#0f6f78', tintDeep: '#06343f', deck: '#d9e4e1', hull: '#0f6f78', stringer: 'band' },
  },
  twin: {
    id: 'twin',
    size: `5'10"`,
    name: 'Praia Slab Twin',
    short: 'Twin',
    role: 'Carve & air',
    blurb: 'Short, wide and loose. Turns on itself, hits the lip hard and flies off it.',
    stats: { drive: 3, tube: 2, carve: 5 },
    hull: { turn: 1.12, roll: 1.16, track: 0.96, chatter: 1.1, drag: 1.02, drive: 1, pop: 1.3, bite: 1.18, tube: 0 },
    shape: { length: 1.78, beam: 0.24, wideAt: 0.53, tail: 0.62, nose: 0.5, swallow: 0.075, rocker: 0.88, fins: 'twin', tint: '#e2a91f', tintDeep: '#8f5b08', deck: '#eee6d2', hull: '#20262f', stringer: 'rails' },
  },
};

export const BOARD_ORDER: readonly BoardId[] = ['gun', 'pin', 'twin'];

export const isBoardId = (value: unknown): value is BoardId => value === 'gun' || value === 'pin' || value === 'twin';

// ------------------------------------------------------------------------ outline

/** A hand's breadth, metres: how far in from either end the widths in `BoardShape` are taken. */
const HAND = 0.105;

/** Fullness of one end: 0 at the tip, 1 at the wide point, `share` a hand's breadth in. */
function fullness(s: number, hand: number, share: number, tip: number): number {
  const curve = Math.log(1 - (share - tip) / (1 - tip)) / Math.log(1 - hand);
  return tip + (1 - tip) * (1 - (1 - s) ** curve);
}

/** Half the width of the board `t` of the way from tail to nose, metres. The mesh, its paint and the picker all use this one. */
export function halfWidth(shape: BoardShape, t: number): number {
  const hand = HAND / shape.length;
  if (t <= shape.wideAt) return shape.beam * fullness(Math.max(t, 0) / shape.wideAt, hand / shape.wideAt, shape.tail, shape.swallow > 0 ? 0.42 : 0.07);
  const ahead = 1 - shape.wideAt;
  return shape.beam * fullness(Math.max(1 - t, 0) / ahead, hand / ahead, shape.nose, 0.02);
}
