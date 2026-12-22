/**
 * The Douro's road bridges. Elevation tiles only know the river below, so each deck is
 * modelled as a straight line between its real abutments and ridden above the water.
 */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, clamp } from './geoPhysics';
import type { LngLat } from './types';

export interface BridgeDeck {
  /** North and south abutments. */
  from: LngLat;
  to: LngLat;
  /** Road height above sea level at each end. */
  fromM: number;
  toM: number;
  widthM: number;
}

export interface Bridge {
  name: string;
  style: 'iron' | 'concrete';
  /** Highest deck first. */
  decks: readonly BridgeDeck[];
  /** The arch under the top deck: where it springs, as fractions of the span, and from what height. */
  arch: { start: number; end: number; springM: number } | null;
  /** Distance between piers outside the arch. */
  pierSpacingM: number;
}

export const BRIDGES: readonly Bridge[] = [
  {
    name: 'Ponte Dom Luís I',
    style: 'iron',
    decks: [
      { from: [-8.61009, 41.14201], to: [-8.60875, 41.13775], fromM: 68, toM: 66, widthM: 9 },
      { from: [-8.6097, 41.14079], to: [-8.60916, 41.13902], fromM: 10, toM: 8, widthM: 8 },
    ],
    arch: { start: 0.3, end: 0.69, springM: 8 },
    pierSpacingM: 32,
  },
  {
    name: 'Ponte do Infante',
    style: 'concrete',
    decks: [{ from: [-8.60209, 41.14298], to: [-8.60127, 41.13914], fromM: 65, toM: 66, widthM: 20 }],
    arch: { start: 0.18, end: 0.82, springM: 26 },
    pierSpacingM: 36,
  },
  {
    name: 'Ponte da Arrábida',
    style: 'concrete',
    decks: [{ from: [-8.64107, 41.15049], to: [-8.63977, 41.14481], fromM: 66, toM: 67, widthM: 27 }],
    arch: { start: 0.316, end: 0.737, springM: 12 },
    pierSpacingM: 24,
  },
  {
    name: 'Ponte do Freixo',
    style: 'concrete',
    decks: [{ from: [-8.58103, 41.14519], to: [-8.58066, 41.13785], fromM: 24, toM: 14, widthM: 36 }],
    arch: null,
    pierSpacingM: 90,
  },
];

const DECKS = BRIDGES.flatMap((bridge) => bridge.decks);

/** Deck height under a point, or null when the point is not over this deck. */
export function deckHeight(deck: BridgeDeck, lng: number, lat: number): number | null {
  const ex = (deck.to[0] - deck.from[0]) * METERS_PER_DEG_LNG;
  const ey = (deck.to[1] - deck.from[1]) * METERS_PER_DEG_LAT;
  const px = (lng - deck.from[0]) * METERS_PER_DEG_LNG;
  const py = (lat - deck.from[1]) * METERS_PER_DEG_LAT;
  const length = Math.hypot(ex, ey);
  const along = (px * ex + py * ey) / length;
  if (along < 0 || along > length) return null;
  if (Math.abs(px * ey - py * ex) / length > deck.widthM / 2 + 1) return null;
  return deck.fromM + (deck.toM - deck.fromM) * clamp(along / length, 0, 1);
}

/** How far above the scooter a deck may be and still be ridden onto rather than passed under. */
const STEP_UP_M = 7;

/**
 * The surface a scooter at `nearElevationM` is riding: a bridge deck if one is within
 * reach, otherwise the ground. Riding along the quay passes underneath.
 */
export function rideSurface(lng: number, lat: number, nearElevationM: number, groundM: number | null): number | null {
  let surface = groundM;
  for (const deck of DECKS) {
    const height = deckHeight(deck, lng, lat);
    if (height === null || height > nearElevationM + STEP_UP_M) continue;
    if (surface === null || height > surface) surface = height;
  }
  return surface;
}
