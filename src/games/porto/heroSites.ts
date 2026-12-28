/**
 * Where Porto's hero buildings stand, as plain numbers: their real coordinates, the footprints the map gives them and
 * the few measurements their models are built from. The worker that raises houses reads this to leave their plots empty,
 * the scene to stand the models on them, and the tests to check that both mean the same place.
 */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, metersBetween } from './geoPhysics';
import type { LngLat } from './types';

export type HeroId = 'camara' | 'farol' | 'pergola' | 'queijo' | 'casa-da-musica';

export interface HeroSite {
  id: HeroId;
  name: string;
  /** Where the model's own zero stands. */
  at: LngLat;
  /** Which way its front faces; 180 leaves the model in plain metres east and south. */
  bearingDeg: number;
  /**
   * Houses of the map that the model replaces: any whose middle lies within `withinM` of `around` and whose plot is
   * no larger than `maxAreaM2`. They keep their walls for whoever runs into them, and lose the generic façade.
   */
  replaces: { around: LngLat; withinM: number; maxAreaM2: number } | null;
}

/** The tower of the Câmara Municipal: the map draws it as a box of its own, in the middle of the south front. */
export const CAMARA_TOWER: LngLat = [-8.610708, 41.149893];
/** The south front of the town hall, west end to east end, along which the granite crown runs. */
export const CAMARA_FRONT: readonly [LngLat, LngLat] = [[-8.611012, 41.149876], [-8.610422, 41.149807]];
export const CAMARA_ROOF_M = 30;
export const CAMARA_TOWER_M = 70;

/** The lantern of the Farolim de Felgueiras, and the shore end of the mole it stands at the tip of. */
export const FAROL: LngLat = [-8.6773, 41.146733];
export const FAROL_SHORE: LngLat = [-8.67575, 41.14745];
export const FAROL_TOWER_M = 10;

/** The seaward edge of the promenade above Praia do Molhe that the pergola follows, south to north. */
export const PERGOLA_LINE: readonly LngLat[] = [[-8.679693, 41.153713], [-8.679805, 41.153854], [-8.679897, 41.154004], [-8.68002, 41.154246]];

/** The walls of the Forte de São Francisco Xavier, as the map has them. */
export const QUEIJO_RING: readonly LngLat[] = [
  [-8.690105, 41.168713], [-8.690116, 41.168701], [-8.690169, 41.168503], [-8.69018, 41.168487], [-8.689917, 41.168293], [-8.689874, 41.168466],
  [-8.689933, 41.168487], [-8.689831, 41.168636], [-8.689778, 41.168616], [-8.689622, 41.168741], [-8.689923, 41.168802],
];
export const QUEIJO: LngLat = [-8.68995, 41.168586];
export const QUEIJO_WALL_M = 9.5;

/** The plot of the Casa da Música. */
export const MUSICA_RING: readonly LngLat[] = [
  [-8.631145, 41.158629], [-8.63063, 41.158576], [-8.63049, 41.158596], [-8.630297, 41.158782], [-8.630485, 41.159085], [-8.630952, 41.159178], [-8.631118, 41.159024], [-8.631252, 41.158734],
];
export const MUSICA: LngLat = [-8.630796, 41.158825];
export const MUSICA_ROOF_M = 38;

export const HERO_SITES: readonly HeroSite[] = [
  { id: 'camara', name: 'Câmara Municipal do Porto', at: CAMARA_TOWER, bearingDeg: 188.9, replaces: { around: CAMARA_TOWER, withinM: 9, maxAreaM2: 320 } },
  { id: 'farol', name: 'Farolim de Felgueiras', at: FAROL, bearingDeg: 238.5, replaces: null },
  { id: 'pergola', name: 'Pérgola da Foz', at: PERGOLA_LINE[0]!, bearingDeg: 180, replaces: null },
  { id: 'queijo', name: 'Castelo do Queijo', at: QUEIJO, bearingDeg: 180, replaces: { around: QUEIJO, withinM: 28, maxAreaM2: 2_400 } },
  { id: 'casa-da-musica', name: 'Casa da Música', at: MUSICA, bearingDeg: 180, replaces: { around: MUSICA, withinM: 34, maxAreaM2: 6_000 } },
];

export function getHero(id: HeroId): HeroSite {
  const site = HERO_SITES.find((hero) => hero.id === id);
  if (!site) throw new Error(`Unknown hero building: ${id}`);
  return site;
}

/** Does a hero model stand where this house of the map would? @param middle the centre of its plot */
export function isHeroPlot(middle: LngLat, areaM2: number): boolean {
  return HERO_SITES.some(({ replaces }) => replaces !== null && areaM2 <= replaces.maxAreaM2 && metersBetween(replaces.around, middle) <= replaces.withinM);
}

/** A point of the map in a model's own metres: east and south of its zero. */
export function heroLocal([lng, lat]: LngLat, [zeroLng, zeroLat]: LngLat): readonly [x: number, z: number] {
  return [(lng - zeroLng) * METERS_PER_DEG_LNG, (zeroLat - lat) * METERS_PER_DEG_LAT];
}

/** Things no map says are solid: round, and this wide. Nobody walks through the lighthouse. */
export const HERO_POSTS: readonly { at: LngLat; radiusM: number }[] = [{ at: FAROL, radiusM: 2.5 }];

/**
 * Keep a move out of the round things above: one that would end inside is stopped at the rim, sliding round it.
 * @returns where the move ends and what share of it was kept, or null when nothing was in the way
 */
export function slidePastPosts(from: LngLat, to: LngLat, clearanceM = 0.4): { at: LngLat; kept: number; normal: readonly [number, number] } | null {
  for (const { at, radiusM } of HERO_POSTS) {
    const reach = radiusM + clearanceM;
    const [east, north] = [(to[0] - at[0]) * METERS_PER_DEG_LNG, (to[1] - at[1]) * METERS_PER_DEG_LAT];
    const off = Math.hypot(east, north);
    if (off >= reach) continue;
    // Aimed at its very middle, one is turned back the way one came; with nowhere to have come from, north will do.
    const [backEast, backNorth] = [(from[0] - at[0]) * METERS_PER_DEG_LNG, (from[1] - at[1]) * METERS_PER_DEG_LAT];
    const back = Math.hypot(backEast, backNorth);
    const [ux, uy] = off >= 1e-6 ? [east / off, north / off] : back >= 1e-6 ? [backEast / back, backNorth / back] : [0, 1];
    const out: LngLat = [at[0] + (ux * reach) / METERS_PER_DEG_LNG, at[1] + (uy * reach) / METERS_PER_DEG_LAT];
    const wanted = metersBetween(from, to);
    return { at: out, kept: wanted < 1e-6 ? 1 : Math.min(1, metersBetween(from, out) / wanted), normal: [ux, uy] };
  }
  return null;
}
