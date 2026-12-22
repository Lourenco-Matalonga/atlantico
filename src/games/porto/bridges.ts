/**
 * The Douro's road bridges. Elevation tiles only know the river below, so each deck is
 * modelled as a straight line between its real abutments and ridden above the water.
 */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, metersBetween } from './geoPhysics';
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
      { from: [-8.610079, 41.141975], to: [-8.608758, 41.137776], fromM: 67.4, toM: 67.4, widthM: 9 },
      { from: [-8.609711, 41.140825], to: [-8.609139, 41.13895], fromM: 10, toM: 8, widthM: 8 },
    ],
    arch: { start: 0.3, end: 0.69, springM: 8 },
    pierSpacingM: 32,
  },
  {
    name: 'Ponte do Infante',
    style: 'concrete',
    decks: [{ from: [-8.602094, 41.142998], to: [-8.601276, 41.139167], fromM: 65, toM: 66, widthM: 20 }],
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
    decks: [{ from: [-8.581034, 41.145262], to: [-8.580658, 41.137805], fromM: 24, toM: 14, widthM: 36 }],
    arch: null,
    pierSpacingM: 90,
  },
];

const DECKS = BRIDGES.flatMap((bridge) => bridge.decks);

/** Metres along a deck from its north end, and to the left of its middle. */
function onDeck({ from, to }: BridgeDeck, lng: number, lat: number): { along: number; aside: number; length: number } {
  const ex = (to[0] - from[0]) * METERS_PER_DEG_LNG;
  const ey = (to[1] - from[1]) * METERS_PER_DEG_LAT;
  const px = (lng - from[0]) * METERS_PER_DEG_LNG;
  const py = (lat - from[1]) * METERS_PER_DEG_LAT;
  const length = Math.hypot(ex, ey);
  return { along: (px * ex + py * ey) / length, aside: (ex * py - ey * px) / length, length };
}

/** Deck height under a point, or null when the point is not over this deck. */
export function deckHeight(deck: BridgeDeck, lng: number, lat: number): number | null {
  const { along, aside, length } = onDeck(deck, lng, lat);
  if (along < 0 || along > length || Math.abs(aside) > deck.widthM / 2 + 1) return null;
  return deck.fromM + (deck.toM - deck.fromM) * (along / length);
}

/** The lowest deck over any part of an outline, or null when it stands clear of every bridge. */
export function deckOver(ring: readonly LngLat[]): number | null {
  let lowest: number | null = null;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const steps = Math.ceil(metersBetween(a, b) / 3) || 1;
    for (let k = 0; k < steps; k += 1) {
      const t = k / steps;
      for (const deck of DECKS) {
        const height = deckHeight(deck, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
        if (height !== null && (lowest === null || height < lowest)) lowest = height;
      }
    }
  });
  return lowest;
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

/** How close to a deck's height one must be to be on it. */
const ON_DECK_M = 2.5;

/** The railings: a move that would go over the side of the deck underneath slides along it. Null when not on a deck. */
export function keepOnDeck(from: LngLat, to: LngLat, elevationM: number, clearanceM = 0.5): { at: LngLat; kept: number } | null {
  for (const deck of DECKS) {
    const height = deckHeight(deck, ...from);
    if (height === null || Math.abs(height - elevationM) > ON_DECK_M) continue;
    const { along, aside, length } = onDeck(deck, ...to);
    const edge = deck.widthM / 2 - Math.max(0.5, clearanceM);
    if (along < 0 || along > length || Math.abs(aside) <= edge) return { at: to, kept: 1 };
    const back = (aside - Math.sign(aside) * edge) / length;
    const ex = (deck.to[0] - deck.from[0]) * METERS_PER_DEG_LNG;
    const ey = (deck.to[1] - deck.from[1]) * METERS_PER_DEG_LAT;
    const at: LngLat = [to[0] + (ey * back) / METERS_PER_DEG_LNG, to[1] - (ex * back) / METERS_PER_DEG_LAT];
    const wanted = Math.hypot((to[0] - from[0]) * METERS_PER_DEG_LNG, (to[1] - from[1]) * METERS_PER_DEG_LAT);
    const moved = Math.hypot((at[0] - from[0]) * METERS_PER_DEG_LNG, (at[1] - from[1]) * METERS_PER_DEG_LAT);
    return { at, kept: wanted < 1e-6 ? 1 : Math.min(1, moved / wanted) };
  }
  return null;
}
