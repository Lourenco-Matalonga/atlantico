/**
 * The Douro's road bridges. Elevation tiles only know the river below, so each deck is
 * modelled as a straight line between its real abutments and ridden above the water.
 */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, bearingBetween, metersBetween, travel, type SlideResult } from './geoPhysics';
import type { LngLat } from './types';
import { WallMap, type Pole, type Solid } from './walls';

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
  /** Shares of the span where a street runs underneath, so no column may stand there. */
  streetsBelow: readonly number[];
}

export const BRIDGES: readonly Bridge[] = [
  {
    name: 'Ponte Dom Luís I',
    style: 'iron',
    decks: [
      { from: [-8.610079, 41.141975], to: [-8.608758, 41.137776], fromM: 67.4, toM: 67.4, widthM: 9 },
      { from: [-8.609711, 41.140825], to: [-8.609139, 41.13895], fromM: 10, toM: 8, widthM: 8 },
    ],
    arch: { start: 0.3, end: 0.677, springM: 8 },
    pierSpacingM: 32,
    streetsBelow: [0.267, 0.733],
  },
  {
    name: 'Ponte do Infante',
    style: 'concrete',
    decks: [{ from: [-8.602094, 41.142998], to: [-8.601276, 41.139167], fromM: 65, toM: 66, widthM: 20 }],
    arch: { start: 0.18, end: 0.82, springM: 26 },
    pierSpacingM: 36,
    streetsBelow: [],
  },
  {
    name: 'Ponte da Arrábida',
    style: 'concrete',
    decks: [{ from: [-8.64107, 41.15049], to: [-8.63977, 41.14481], fromM: 66, toM: 67, widthM: 27 }],
    arch: { start: 0.316, end: 0.737, springM: 12 },
    pierSpacingM: 24,
    streetsBelow: [0.075, 0.225, 0.898],
  },
  {
    name: 'Ponte do Freixo',
    style: 'concrete',
    decks: [{ from: [-8.581034, 41.145262], to: [-8.580658, 41.137805], fromM: 24, toM: 14, widthM: 36 }],
    arch: null,
    pierSpacingM: 90,
    streetsBelow: [0.217],
  },
];

const DECKS = BRIDGES.flatMap((bridge) => bridge.decks);

const LAMP_EVERY_M = 27;
/** Lamp standards line the railings this far in from the edge. */
const LAMP_INSET_M = 0.42;

/** Where the lamps of a deck stand, on alternate sides: share of its length, and which side (+1 = east). */
export function deckLamps(deck: BridgeDeck): { t: number; side: 1 | -1; asideM: number }[] {
  const count = Math.floor(metersBetween(deck.from, deck.to) / LAMP_EVERY_M);
  return Array.from({ length: count }, (_, i) => ({ t: (i + 0.5) / count, side: i % 2 === 0 ? 1 : -1, asideM: deck.widthM / 2 - LAMP_INSET_M }));
}

/** Shares of the span where a pair of columns stands, and whether they reach the ground or rest on the arch. */
export function pierSpots({ arch, decks, pierSpacingM, streetsBelow }: Bridge): { t: number; onArch: boolean }[] {
  const deck = decks[0]!;
  const spacing = pierSpacingM / metersBetween(deck.from, deck.to);
  const spots: { t: number; onArch: boolean }[] = [];
  for (let t = spacing; t < 1 - spacing * 0.5; t += spacing) {
    if (streetsBelow.every((street) => Math.abs(street - t) > spacing / 2)) spots.push({ t, onArch: arch !== null && t > arch.start - spacing * 0.3 && t < arch.end + spacing * 0.3 });
  }
  return spots;
}

/** Columns and towers under the top deck, across from its middle: metres. */
export const PIERS = {
  iron: { asideShare: 0.42, sizeM: 1.1 },
  concrete: { asideShare: 0.3, sizeM: 2.4 },
} as const;
/** The masonry feet of an iron arch: half-width, half-length, and how far they stand outside the ribs. */
export const TOWER_FOOT = { halfWidthM: 2.5, halfLengthM: 6.5, outM: 1.5, spread: 1.5 } as const;

/** A point on a deck's line: a share of the way along, and metres to the east of it. */
function besideDeck({ from, to }: BridgeDeck, t: number, asideM: number): LngLat {
  return travel([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], bearingBetween(from, to) - 90, asideM);
}

/** What stands on the ground beneath the bridges and stops whoever drives into it. */
export function bridgeFeet(): { piers: Pole[]; towers: Solid[] } {
  const piers: Pole[] = [];
  const towers: Solid[] = [];
  for (const bridge of BRIDGES) {
    const deck = bridge.decks[0]!;
    const { asideShare, sizeM } = PIERS[bridge.style];
    for (const { t, onArch } of pierSpots(bridge)) {
      if (!onArch) for (const side of [-1, 1]) piers.push({ at: besideDeck(deck, t, side * deck.widthM * asideShare), radiusM: sizeM * 0.6, heightM: 40, kind: 'pier' });
    }
    if (!bridge.arch || bridge.style !== 'iron') continue;
    const along = TOWER_FOOT.halfLengthM / metersBetween(deck.from, deck.to);
    for (const t of [bridge.arch.start, bridge.arch.end]) {
      for (const side of [-1, 1]) {
        const middle = side * (deck.widthM * asideShare * TOWER_FOOT.spread + TOWER_FOOT.outM);
        const [near, far] = [middle - TOWER_FOOT.halfWidthM, middle + TOWER_FOOT.halfWidthM];
        // North-east, north-west, south-west, south-east: counter-clockwise on the map.
        towers.push({ rings: [[besideDeck(deck, t - along, far), besideDeck(deck, t - along, near), besideDeck(deck, t + along, near), besideDeck(deck, t + along, far)]], heightM: 4, minHeightM: 0 });
      }
    }
  }
  return { piers, towers };
}

/** The lamp standards of each deck; those overhead or underfoot must not count, so every deck has its own. */
const LAMPS = new Map(
  DECKS.map((deck) => {
    const lamps = new WallMap();
    lamps.addPoles(deckLamps(deck).map(({ t, side, asideM }) => ({ at: besideDeck(deck, t, side * asideM), radiusM: 0.2, heightM: 5, kind: 'lamp' })));
    return [deck, lamps];
  }),
);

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

/** How far inland, to either side and back beneath the span the ground is made to meet a deck. */
const APPROACH_M = 140;
const FLANK_M = 80;
const UNDER_M = 40;

/**
 * The ground levelled to meet the bridges. An elevation model knows nothing of abutments: left alone,
 * the deck ends in mid-air or the hillside swallows it. The ground eases to each deck's end height as
 * it nears it, from far off on the landward side and only at the last moment beneath the span.
 */
export function levelAtAbutments(lng: number, lat: number, groundM: number): number {
  let ground = groundM;
  for (const deck of DECKS) {
    const { along, aside, length } = onDeck(deck, lng, lat);
    const wide = Math.max(0, Math.abs(aside) - deck.widthM / 2) / FLANK_M;
    if (wide >= 1) continue;
    for (const [out, heightM] of [[-along, deck.fromM], [along - length, deck.toM]] as const) {
      const reach = Math.hypot(out / (out > 0 ? APPROACH_M : UNDER_M), wide);
      if (reach < 1) ground += (heightM - ground) * (1 - reach * reach * (3 - 2 * reach));
    }
  }
  // Nothing may stand up through a deck, whatever the radar thought it saw there.
  const deckM = deckOverhead(lng, lat, 6);
  return deckM === null ? ground : Math.min(ground, deckM - 0.4);
}

/** The lowest deck over a point or within `marginM` to its side, or null. */
function deckOverhead(lng: number, lat: number, marginM: number): number | null {
  let lowest: number | null = null;
  for (const deck of DECKS) {
    const height = deckHeight({ ...deck, widthM: deck.widthM + 2 * marginM }, lng, lat);
    if (height !== null && (lowest === null || height < lowest)) lowest = height;
  }
  return lowest;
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

/** Slip lanes this close beside a deck are part of its approach. */
const BESIDE_M = 7;

/**
 * The stretch of a straight line that runs along the top of a deck, as fractions of the line, or null.
 * The map's bridges rarely begin where the modelled ones do, and a street must not dive under its own bridge.
 */
export function alongDeck(a: LngLat, b: LngLat, groundM?: (lng: number, lat: number) => number): readonly [from: number, to: number] | null {
  for (const deck of DECKS) {
    const p = onDeck(deck, ...a);
    const q = onDeck(deck, ...b);
    const run = q.along - p.along;
    if (Math.abs(run) < 3 * Math.abs(q.aside - p.aside) || Math.abs(run) < 0.5) continue;
    const [t0, t1] = [-p.along / run, (p.length - p.along) / run].sort((x, y) => x - y) as [number, number];
    const from = Math.max(0, t0);
    const to = Math.min(1, t1);
    if (from < to && Math.abs(p.aside + (q.aside - p.aside) * ((from + to) / 2)) < deck.widthM / 2 + BESIDE_M) {
      if (groundM) {
        const mid = (from + to) / 2;
        const lng = a[0] + (b[0] - a[0]) * mid;
        const lat = a[1] + (b[1] - a[1]) * mid;
        const along = p.along + run * mid;
        const deckM = deck.fromM + (deck.toM - deck.fromM) * (along / p.length);
        // Streets running along the valley floor far below a bridge deck must stay intact.
        if (Math.abs(groundM(lng, lat) - deckM) > 6) continue;
      }
      return [from, to];
    }
  }
  return null;
}

/** How far above the wheels a deck may be and still be ridden onto rather than passed under. The ground meets each end within a step. */
const STEP_UP_M = 2.2;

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

/** The railings and lamps: a move that would go over the side of the deck underneath slides along it. Null when not on a deck. */
export function keepOnDeck(from: LngLat, to: LngLat, elevationM: number, clearanceM = 0.5): SlideResult | null {
  for (const deck of DECKS) {
    const height = deckHeight(deck, ...from);
    if (height === null || Math.abs(height - elevationM) > ON_DECK_M) continue;
    const railed = alongRailing(deck, from, to, Math.max(0.5, clearanceM));
    const past = LAMPS.get(deck)!.slide(from, railed.at, 0, clearanceM);
    return past.kept < railed.kept ? past : { ...railed, at: past.at };
  }
  return null;
}

const EASE_IN_M = 0.08;

function alongRailing(deck: BridgeDeck, from: LngLat, to: LngLat, clearanceM: number): SlideResult {
  const { along, aside, length } = onDeck(deck, ...to);
  // Whoever comes on at the corner of a deck is eased in between its railings, not flung there.
  const edge = Math.max(deck.widthM / 2 - clearanceM, Math.abs(onDeck(deck, ...from).aside) - EASE_IN_M);
  if (along < 0 || along > length || Math.abs(aside) <= edge) return { at: to, kept: 1 };
  const over = aside - Math.sign(aside) * edge;
  const ex = ((deck.to[0] - deck.from[0]) * METERS_PER_DEG_LNG) / length;
  const ey = ((deck.to[1] - deck.from[1]) * METERS_PER_DEG_LAT) / length;
  const at: LngLat = [to[0] + (ey * over) / METERS_PER_DEG_LNG, to[1] - (ex * over) / METERS_PER_DEG_LAT];
  const wanted = Math.hypot((to[0] - from[0]) * METERS_PER_DEG_LNG, (to[1] - from[1]) * METERS_PER_DEG_LAT);
  const moved = Math.hypot((at[0] - from[0]) * METERS_PER_DEG_LNG, (at[1] - from[1]) * METERS_PER_DEG_LAT);
  const inwards = Math.sign(over);
  return { at, kept: wanted < 1e-6 ? 1 : Math.min(1, moved / wanted), hit: { kind: 'railing', normal: [ey * inwards, -ex * inwards] } };
}
