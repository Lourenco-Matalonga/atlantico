/**
 * The Douro's road bridges. Elevation tiles only know the river below, so each deck is
 * modelled as a straight line between its real abutments and ridden above the water.
 */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, bearingBetween, metersBetween, travel, type SlideResult } from './geoPhysics';
import type { Street } from './roads';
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
      // From the kerb of the riverside avenue to where Largo Luís I leaves it: any longer and its railings would close those streets off.
      { from: [-8.609692, 41.140764], to: [-8.609181, 41.139087], fromM: 10, toM: 8, widthM: 8 },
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
    // The northern end stands where the slip road to Campo Alegre leaves the motorway: on land, as on the map.
    decks: [{ from: [-8.640985, 41.150118], to: [-8.63977, 41.14481], fromM: 66, toM: 67, widthM: 27 }],
    arch: { start: 0.268, end: 0.719, springM: 12 },
    pierSpacingM: 24,
    streetsBelow: [0.114, 0.164, 0.891],
  },
  {
    name: 'Ponte do Freixo',
    style: 'concrete',
    // The southern end stands before the slip roads from Gaia join, so that they do so on land.
    decks: [{ from: [-8.581034, 41.145262], to: [-8.580696, 41.138563], fromM: 24, toM: 15, widthM: 36 }],
    arch: null,
    pierSpacingM: 90,
    streetsBelow: [0.242, 0.894],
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
const APPROACH_M = 150;
const FLANK_M = 80;
const UNDER_M = 40;
/** The first stretch of every approach is as level as the deck it leads to: an abutment, not a ramp. */
const PLATEAU_M = 36;
/** The road bed runs on a little way under the end of a deck, this far below its top, and deeper further in. */
const BED_M = 0.12;
const CLEAR_M = 0.4;
const CLEAR_OVER_M = 12;
/** The bed is cut this far out beside a deck at its full depth, and no further than this at all. */
const CLEAR_FULL_M = 2;
const CLEAR_BESIDE_M = 6;

/**
 * The abutment itself: under the end of a deck the ground stands on at the deck's height this far in, as wide as
 * the deck and a lane or two to either side, before it falls away. The elevation lattice has a point every seven
 * metres; were the first of them beneath the span already down the bank, the last yards of the approach would sag to meet it.
 */
const ABUTMENT_M = 11;
const ABUTMENT_WING_M = 13;
const ABUTMENT_TAPER_M = 8;

const ease = (t: number): number => t * t * (3 - 2 * t);

/**
 * The ground levelled to meet the bridges. An elevation model knows nothing of abutments: left alone,
 * the deck ends in mid-air or the hillside swallows it. The ground is the deck's own height for the
 * first stretch of each approach and eases back to the hill from there; beneath the span it falls
 * away at once. Nowhere does it dip before a deck: whoever drives up to one drives onto it.
 */
export function levelAtAbutments(lng: number, lat: number, groundM: number): number {
  let [strongest, total, weighted] = [0, 0, 0];
  for (const deck of DECKS) {
    const { along, aside, length } = onDeck(deck, lng, lat);
    const besideM = Math.max(0, Math.abs(aside) - deck.widthM / 2);
    const wide = besideM / FLANK_M;
    if (wide >= 1) continue;
    const abutmentM = ABUTMENT_M * (1 - Math.min(1, Math.max(0, (besideM - ABUTMENT_WING_M) / ABUTMENT_TAPER_M)));
    for (const [out, heightM] of [[-along, deck.fromM], [along - length, deck.toM]] as const) {
      const reach = Math.hypot(out > 0 ? Math.max(0, out - PLATEAU_M) / (APPROACH_M - PLATEAU_M) : Math.max(0, -out - abutmentM) / UNDER_M, wide);
      if (reach >= 1) continue;
      const pull = 1 - ease(reach);
      // Where two decks both have a say, the one whose abutment this is has all of it: nothing argues with a pull of 1.
      const say = pull / (1 - pull + 1e-6);
      strongest = Math.max(strongest, pull);
      total += say;
      weighted += say * heightM;
    }
  }
  const ground = total > 0 ? groundM + (weighted / total - groundM) * strongest : groundM;
  // The lattice is too coarse to carry the drop of the slab at the abutment: it stays flush there, and whoever builds on it cuts the bed in.
  return Math.min(ground, deckCeiling(lng, lat, ABUTMENT_M));
}

/**
 * The highest the ground may stand under the decks at a point; Infinity out in the open. Nothing may come up
 * through a deck, whatever the radar thought it saw there and however the streets around were levelled.
 * `flushM` leaves the first stretch under each end level with the deck, for a lattice too coarse to step down there.
 */
export function deckCeiling(lng: number, lat: number, flushM = 0): number {
  let ceiling = Infinity;
  for (const deck of DECKS) {
    const { along, aside, length } = onDeck(deck, lng, lat);
    const besideM = Math.abs(aside) - deck.widthM / 2;
    if (along < 0 || along > length || besideM > CLEAR_BESIDE_M) continue;
    const inside = Math.min(along, length - along);
    const deckM = deck.fromM + (deck.toM - deck.fromM) * (along / length);
    // Out beside the girders the bed comes back up to the deck's height: a hollow under the bridge, not a trench with walls.
    const hollow = inside < flushM ? 0 : 1 - ease(Math.min(1, Math.max(0, (besideM - CLEAR_FULL_M) / (CLEAR_BESIDE_M - CLEAR_FULL_M))));
    ceiling = Math.min(ceiling, deckM - (BED_M + (CLEAR_M - BED_M) * ease(Math.min(1, inside / CLEAR_OVER_M))) * hollow);
  }
  return ceiling;
}

/** The mouth of a deck: level for the first strides before each end, then let down gently, and banked off to either side. */
const MOUTH_M = 12;
const MOUTH_LEVEL_M = 5;
const MOUTH_FALL = 0.15;
const MOUTH_BANK = 1;
const MOUTH_SIDE_M = 3;
const MOUTH_UNDER_M = 3;

/**
 * The lowest the ground may lie in the mouth of a deck and just under its lip; -Infinity anywhere else. A street that runs down the
 * bank beside a bridge takes its verges with it, and would hollow out the last yards before the abutment:
 * whoever came onto the deck off its middle line met a ledge there.
 */
export function deckFloor(lng: number, lat: number): number {
  let floor = -Infinity;
  for (const deck of DECKS) {
    const { along, aside, length } = onDeck(deck, lng, lat);
    for (const [out, levelM] of [[-along, deck.fromM], [along - length, deck.toM]] as const) {
      const besideM = Math.max(0, Math.abs(aside) - deck.widthM / 2);
      if (out < -MOUTH_UNDER_M || out > MOUTH_M || besideM > MOUTH_SIDE_M) continue;
      // Under the lip the bed itself is the floor: the last cell before the abutment slopes to whatever lies there.
      const topM = out < 0 ? deck.fromM + (deck.toM - deck.fromM) * (along / length) - BED_M - (CLEAR_M - BED_M) * ease(Math.min(1, -out / CLEAR_OVER_M)) : levelM;
      floor = Math.max(floor, topM - besideM * MOUTH_BANK - Math.max(0, out - MOUTH_LEVEL_M) * MOUTH_FALL);
    }
  }
  return floor;
}

/** Streets this close to the end of a deck are built to meet it, whatever the hill does. */
export const ABUTMENT_ZONE_M = 60;

/**
 * What a street is held to as it runs up to a bridge: the height of the deck's end, and how firmly,
 * from 1 on the abutment to nothing at the edge of its zone. Null away from every bridge.
 * Without it a steep approach is cut down by the road builders, and ends a storey below its own bridge.
 */
export function abutmentPin(lng: number, lat: number): { levelM: number; hold: number } | null {
  let best: { levelM: number; hold: number } | null = null;
  for (const deck of DECKS) {
    const { along, aside, length } = onDeck(deck, lng, lat);
    for (const [out, levelM] of [[-along, deck.fromM], [along - length, deck.toM]] as const) {
      // A little way onto the deck counts too: a street may end a stride past the abutment.
      if (out < -4 || out > ABUTMENT_ZONE_M) continue;
      const beside = Math.max(0, Math.abs(aside) - deck.widthM / 2 - BESIDE_M - Math.max(0, out) * 0.5);
      if (beside >= 12) continue;
      const far = Math.max(0, out - PLATEAU_M * 0.5) / (ABUTMENT_ZONE_M - PLATEAU_M * 0.5);
      const hold = (1 - ease(far)) * (1 - ease(beside / 12));
      if (hold > (best?.hold ?? 0)) best = { levelM, hold };
    }
  }
  return best;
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
/** A street the map does not call a bridge lies on the ground, unless the deck covers it: this close beside one it still has room to pass. */
const COVERED_M = 3;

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
    if (from < to && Math.abs(p.aside + (q.aside - p.aside) * ((from + to) / 2)) < deck.widthM / 2 + (groundM ? COVERED_M : BESIDE_M)) {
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

/** Is somebody at this height on one of the decks, rather than under it or beside it? */
export function onAnyDeck([lng, lat]: LngLat, elevationM: number): boolean {
  return DECKS.some((deck) => Math.abs((deckHeight(deck, lng, lat) ?? Infinity) - elevationM) <= ON_DECK_M);
}

/**
 * The upper deck of a two-storey bridge, when somebody is on it. The map has only the street on the storey below, so
 * whoever plans a way from up here has to get to one of its ends first.
 */
export function upperDeckUnder([lng, lat]: LngLat, elevationM: number): BridgeDeck | null {
  return BRIDGES.flatMap(({ decks }) => decks.slice(0, -1)).find((deck) => Math.abs((deckHeight(deck, lng, lat) ?? Infinity) - elevationM) <= ON_DECK_M) ?? null;
}

/** A street of a great bridge runs this near its deck's line, and this far past its ends. */
const DECK_STREET_M = 12;
const DECK_RUN_ON_M = 60;

/**
 * The pieces of these streets that cross on bridges of their own: footings the map knows and this file does not, like the
 * viaduct along the quay at Cais das Pedras. What runs over one of the decks above is left out: the deck carries that.
 */
export function smallSpans(streets: readonly Street[]): Street[] {
  return streets.flatMap((street) => {
    if (!street.bridge) return [];
    return street.path.slice(1).flatMap((b, i) => {
      const a = street.path[i]!;
      const middle: LngLat = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const known = DECKS.some((deck) => {
        const { along, aside, length } = onDeck(deck, ...middle);
        return along > -DECK_RUN_ON_M && along < length + DECK_RUN_ON_M && Math.abs(aside) < deck.widthM / 2 + DECK_STREET_M;
      });
      return known ? [] : [{ ...street, path: [a, b] }];
    });
  });
}

/** How far the avenues at either end of an upper deck run on over it on the map. */
const OVERRUN_M = 60;
/** Either carriageway of it: beside an abutment there is only the bank. */
const OVERRUN_ASIDE_M = 14;

/**
 * These streets with the avenues that lead onto an upper deck cut off where it begins. The map draws them on for a little
 * way, flat, straight across the streets on the bank below, and a route would turn off the bridge into those.
 */
export function offUpperDecks(streets: readonly Street[]): Street[] {
  const uppers = BRIDGES.flatMap(({ decks }) => decks.slice(0, -1));
  return streets.flatMap((street) => {
    if (street.bridge) return [street];
    const pieces: LngLat[][] = [[street.path[0]!]];
    street.path.slice(1).forEach((b, i) => {
      const a = street.path[i]!;
      const cut = uppers.map((deck) => overrun(deck, a, b)).find((found) => found !== null);
      if (!cut) {
        pieces[pieces.length - 1]!.push(b);
        return;
      }
      const at = (t: number): LngLat => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (cut[0] > 0) pieces[pieces.length - 1]!.push(at(cut[0]));
      pieces.push(cut[1] < 1 ? [at(cut[1]), b] : [b]);
    });
    return pieces.filter((path) => path.length > 1).map((path) => ({ ...street, path }));
  });
}

/** The share of a straight line that lies along the first or the last stretch of a deck. */
function overrun(deck: BridgeDeck, a: LngLat, b: LngLat): readonly [from: number, to: number] | null {
  const [p, q] = [onDeck(deck, ...a), onDeck(deck, ...b)];
  const run = q.along - p.along;
  if (Math.abs(run) < 3 * Math.abs(q.aside - p.aside) || Math.abs(run) < 0.5 || Math.abs(p.aside + q.aside) / 2 > OVERRUN_ASIDE_M) return null;
  for (const [near, far] of [[0, OVERRUN_M], [p.length - OVERRUN_M, p.length]] as const) {
    const [t0, t1] = [(near - p.along) / run, (far - p.along) / run].sort((x, y) => x - y) as [number, number];
    const [from, to] = [Math.max(0, t0), Math.min(1, t1)];
    if (to - from > 1e-6) return [from, to];
  }
  return null;
}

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

/** A deck edge standing this far above whoever is beside it is a wall to them, as far up as a deck is ridden onto. */
const LIP_M = 0.05;
/** The masonry of an abutment: its flanks are solid this far along the deck from each end, and this far down. */
const ABUTMENT_SIDES_M = 30;
const ABUTMENT_WALL_M = 6;

/**
 * The same railings from the outside: nobody comes onto a deck over its side, where the ground beside it
 * would otherwise lift them through the ironwork. Null when the move does not run into the side of a deck:
 * the ends are open, and far enough below one passes underneath. `lipM` is how far the deck stands above them.
 */
export function keepOffDeck(from: LngLat, to: LngLat, elevationM: number, clearanceM = 0.5): (SlideResult & { lipM: number }) | null {
  for (const deck of DECKS) {
    const p = onDeck(deck, ...from);
    const q = onDeck(deck, ...to);
    const half = deck.widthM / 2 + 1;
    // Clear of the strip in which the deck would take them up, and by their own width of its ironwork.
    const edge = deck.widthM / 2 + Math.max(1.05, clearanceM);
    if (Math.abs(p.aside) <= half || p.along < 0 || p.along > p.length) continue;
    if (Math.abs(q.aside) >= edge || q.along < 0 || q.along > q.length) continue;
    const lip = deck.fromM + (deck.toM - deck.fromM) * (q.along / q.length) - elevationM;
    // Out over the valley whoever is far enough below goes underneath. At either end there is no underneath:
    // the abutment stands there, and the ground beneath the deck comes up to meet it.
    const wallM = Math.min(q.along, q.length - q.along) < ABUTMENT_SIDES_M ? ABUTMENT_WALL_M : STEP_UP_M;
    if (lip < LIP_M || lip > wallM) continue;
    const out = Math.sign(p.aside);
    const back = out * edge - q.aside;
    const ex = ((deck.to[0] - deck.from[0]) * METERS_PER_DEG_LNG) / q.length;
    const ey = ((deck.to[1] - deck.from[1]) * METERS_PER_DEG_LAT) / q.length;
    const at: LngLat = [to[0] - (ey * back) / METERS_PER_DEG_LNG, to[1] + (ex * back) / METERS_PER_DEG_LAT];
    const wanted = Math.hypot((to[0] - from[0]) * METERS_PER_DEG_LNG, (to[1] - from[1]) * METERS_PER_DEG_LAT);
    const moved = Math.hypot((at[0] - from[0]) * METERS_PER_DEG_LNG, (at[1] - from[1]) * METERS_PER_DEG_LAT);
    return { at, kept: wanted < 1e-6 ? 1 : Math.min(1, moved / wanted), hit: { kind: 'railing', normal: [-ey * out, ex * out] }, lipM: lip };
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
