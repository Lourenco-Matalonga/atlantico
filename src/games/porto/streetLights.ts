/**
 * Light in the street after dark. Every lantern and every lit shop window glows, but only a handful of real lights can
 * burn at once: they go to whatever is nearest the player, and move on as the player does.
 */

/** A lantern's head or a shop's window, in metres from the player's piece of ground. */
export interface StreetLight {
  x: number;
  y: number;
  z: number;
  /** How far it is from the player, metres. */
  distance: number;
  /** A shop window throws a softer, whiter light than a sodium lantern, and not as far. */
  shop: boolean;
}

/** What each kind throws: its colour, its strength at full night, and how far it carries. */
export const STREET_LIGHT = {
  lamp: { color: '#ffad62', strength: 34, reachM: 21 },
  shop: { color: '#ffcf9a', strength: 5.5, reachM: 12 },
} as const;

/** Sources further off than this get no light, and one coming into it fades in over the last stretch. */
export const LIGHT_FROM_M = 46;
const FADE_IN_M = 14;
/** A source this much nearer than the first one left dark burns in full. */
const HANDOVER_M = 5;
/** Light falls out of a shop window every so many metres of glass, from over the door and a step out into the street. */
export const SHOP_LIGHT = { everyM: 6, highM: 2.2, outM: 1 } as const;

const smoothstep = (x: number, from: number, to: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * Which sources get one of the `count` real lights, nearest first, and how bright each burns: 0..1.
 * A source fades in as it is approached. One about to lose its light to a nearer one has already faded out by then, so
 * no light is ever seen to jump from one lamp to the next, however many there are in the street.
 */
export function lightNearest(sources: readonly StreetLight[], count: number): { source: StreetLight; level: number }[] {
  const near = sources.filter(({ distance }) => distance <= LIGHT_FROM_M).sort((a, b) => a.distance - b.distance);
  const firstDark = near[count]?.distance ?? Infinity;
  return near.slice(0, count).map((source) => ({
    source,
    level: smoothstep(LIGHT_FROM_M - source.distance, 0, FADE_IN_M) * smoothstep(firstDark - source.distance, 0, HANDOVER_M),
  }));
}

/** Where the light of a shop front of this length falls from: metres along the wall from its first corner. */
export function shopLightsAlong(lengthM: number): number[] {
  const count = Math.max(1, Math.round(lengthM / SHOP_LIGHT.everyM));
  return Array.from({ length: count }, (_, k) => ((k + 0.5) * lengthM) / count);
}
