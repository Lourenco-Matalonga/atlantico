/** "Find my street": the city's own list of streets, its places, and OpenStreetMap's geocoder for what neither knows. */
import { PORTO_BOUNDS, metersBetween } from './geoPhysics';
import { PORTO_DESTINATIONS, PORTO_LANDMARKS, getDistrictName } from './landmarks';
import type { NamedStreet } from './osmTiles';
import { halvesOf, StreetFinder, type Area, type Finding, type FinderEntry, type SearchEntry, type SearchHit } from './streetFinder';
import { simplify } from './streetWords';
import indexUrl from './streetIndex.json?url';
import type { LngLat } from './types';

export { simplify };
export type { SearchEntry, SearchHit };

export const SEARCH_LIMIT = 6;
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
/** The geocoder is run by volunteers and asks for no more than one question a second. */
const ASK_EVERY_MS = 1_200;
/** Hits closer together than this under one name are the same street. */
const SAME_M = 350;
/** Streets nobody has measured count as ordinary ones. */
const PLAIN_SIZE = 20;

/** Best matches first, among names with nothing known about them but where they are. */
export function searchLocal(query: string, entries: Iterable<SearchEntry>, limit = SEARCH_LIMIT): SearchHit[] {
  const list = [...entries].map((entry): FinderEntry => bareEntry(entry));
  return dedupeHits(new StreetFinder(list, [], []).find(query, Infinity).hits, limit);
}

function bareEntry({ name, at, place }: SearchEntry): FinderEntry {
  return { name, at, place, detail: getDistrictName(...at), street: place === null, town: -1, areas: [], size: PLAIN_SIZE, others: [], doors: [] };
}

/**
 * One row per street per neighbourhood, best first. A long street is cut into pieces by the map, each with a middle of its
 * own, and the geocoder knows it a third time: the list shows it once, and keeps the row that has a prepared arrival.
 * Linear in the rows given, whatever they are: every street of the city may be among them.
 * @param limit stop after this many streets; later rows can then only improve one already kept
 */
export function dedupeHits(hits: Iterable<SearchHit>, limit = Infinity): SearchHit[] {
  const kept: SearchHit[] = [];
  /** Where each name in each neighbourhood was put, and every place a name was put at all. */
  const slots = new Map<string, number>();
  const named = new Map<string, number[]>();
  let places = 0;
  for (const hit of hits) {
    // Nothing further down can change a full list in which every row already has its arrival.
    if (kept.length >= limit && places === kept.length) break;
    if (kept.length >= limit && !hit.place) continue;
    const name = simplify(hit.name);
    const key = `${name}|${simplify(getDistrictName(...hit.at))}`;
    const slot = slots.get(key) ?? named.get(name)?.find((i) => metersBetween(kept[i]!.at, hit.at) < SAME_M) ?? -1;
    if (slot < 0) {
      if (kept.length >= limit) continue;
      slots.set(key, kept.length);
      const same = named.get(name);
      if (same) same.push(kept.length);
      else named.set(name, [kept.length]);
      if (hit.place) places += 1;
      kept.push(hit);
    } else if (hit.place && !kept[slot]!.place) {
      kept[slot] = hit;
      places += 1;
    }
  }
  return kept;
}

export function inGreaterPorto([lng, lat]: LngLat): boolean {
  const { west, east, south, north } = PORTO_BOUNDS;
  return lng >= west && lng <= east && lat >= south && lat <= north;
}

/** The geocoder's answer, checked: only well-formed results inside Greater Porto survive. */
export function parseAddresses(json: unknown): SearchHit[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((row: unknown): SearchHit[] => {
    if (typeof row !== 'object' || row === null) return [];
    const { lon, lat, display_name: full } = row as Record<string, unknown>;
    const at: LngLat = [Number(lon), Number(lat)];
    if (typeof full !== 'string' || !inGreaterPorto(at)) return [];
    const parts = full.split(', ');
    // A house number comes first; read it together with its street.
    const lead = /^\d/.test(parts[0]!) && parts.length > 1 ? 2 : 1;
    return [{ name: lead === 2 ? `${parts[1]} ${parts[0]}` : parts[0]!, detail: parts.slice(lead, lead + 3).join(', '), at, place: null }];
  });
}

/** Ask OpenStreetMap's Nominatim, once, for an exact address. Rejects when offline or aborted. See `Geocoder` for the manners. */
export async function searchAddresses(query: string, signal: AbortSignal, fetcher: typeof fetch = fetch): Promise<SearchHit[]> {
  const { west, east, south, north } = PORTO_BOUNDS;
  const params = new URLSearchParams({ format: 'json', viewbox: `${west},${north},${east},${south}`, bounded: '1', limit: String(SEARCH_LIMIT), q: query });
  const response = await fetcher(`${NOMINATIM}?${params}`, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return parseAddresses(await response.json());
}

/**
 * The geocoder with manners: asked only when the player asks, once per question, never twice within a second.
 * https://operations.osmfoundation.org/policies/nominatim/
 */
export class Geocoder {
  private readonly answers = new Map<string, Promise<SearchHit[]>>();
  private nextAt = 0;

  constructor(
    private readonly fetcher: typeof fetch = (...args) => fetch(...args),
    private readonly now: () => number = () => Date.now(),
    private readonly wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  ) {}

  ask(query: string, signal: AbortSignal): Promise<SearchHit[]> {
    const key = simplify(query);
    const known = this.answers.get(key);
    if (known) return known;
    const answer = this.request(query, signal);
    this.answers.set(key, answer);
    // A failure is not an answer: the next try asks again.
    answer.catch(() => this.answers.delete(key));
    return answer;
  }

  private async request(query: string, signal: AbortSignal): Promise<SearchHit[]> {
    const pause = this.nextAt - this.now();
    this.nextAt = Math.max(this.now(), this.nextAt) + ASK_EVERY_MS;
    if (pause > 0) await this.wait(pause);
    signal.throwIfAborted();
    return searchAddresses(query, signal, this.fetcher);
  }
}

/** The landmarks and fast-travel stops, always known. */
export const PLACE_ENTRIES: readonly SearchEntry[] = [...PORTO_LANDMARKS, ...PORTO_DESTINATIONS].map(({ id, name, at }) => ({ name, at, place: id }));

export function streetEntries(streets: Iterable<NamedStreet>): SearchEntry[] {
  return Array.from(streets, ({ name, path }) => ({ name, at: path[Math.floor(path.length / 2)]!, place: null }));
}

/** `[name, lng, lat, town, area, nearer area, size, other areas, other names, doors]`, empty lists at the end left out. */
type StreetRow = [name: string, lng: number, lat: number, town: number, area: number, near: number, size: number, within?: number[], others?: string[], doors?: number[]];

export interface StreetIndexData {
  towns: string[];
  areas: [name: string, town: number, lng: number, lat: number, reachM: number][];
  streets: StreetRow[];
}

/** People say Gaia. */
export function shortTown(town: string): string {
  return town === 'Vila Nova de Gaia' ? 'Gaia' : town;
}

/** Everything that can be looked for: streets, neighbourhoods and the places with a prepared arrival. */
export function buildFinder({ towns, areas, streets }: StreetIndexData): StreetFinder {
  const known = areas.map(([name, town, lng, lat, reachM]): Area => ({ name, town, at: [lng, lat], reachM }));
  const entries = streets.map(([name, lng, lat, town, area, near, size, within = [], others = [], doors = []]): FinderEntry => {
    const parts = [known[near]?.name, known[area]?.name, shortTown(towns[town]!)].filter((part, i, all): part is string => part !== undefined && all.indexOf(part) === i);
    return { name, at: [lng, lat], place: null, detail: parts.join(', '), street: true, town, areas: [area, near, ...within].filter((i) => i >= 0), size, others, doors };
  });
  const parts = known.map(({ name, town, at, reachM }, i): FinderEntry => ({ name, at, place: null, detail: `Neighbourhood in ${shortTown(towns[town]!)}`, street: false, town, areas: [i], size: 12, others: halvesOf(name, reachM).slice(0, 1), doors: [] }));
  const places = PLACE_ENTRIES.map((entry): FinderEntry => ({ ...bareEntry(entry), size: 40 }));
  return new StreetFinder([...places, ...entries, ...parts], towns, known);
}

/** A postcode with at most a town after it: no street was named. */
const BARE_POSTCODE = /^\d{4}\s*-\s*\d{3}(?:[\s,]+(?:porto|(?:vila nova de )?gaia|matosinhos|maia|gondomar|valongo))?$/i;

/** The streets of a finding, and places that are the same spot under the same name only once. */
export function findStreets(finder: StreetFinder, query: string): Finding {
  // The list has no postcodes. Better to say so, and offer to ask, than to guess from the town's name.
  if (BARE_POSTCODE.test(query.trim())) return { hits: [], namesakes: 0 };
  const { hits, namesakes } = finder.find(query, SEARCH_LIMIT);
  const kept: SearchHit[] = [];
  for (const hit of hits) if (hit.street || !kept.some((other) => simplify(other.name) === simplify(hit.name) && metersBetween(other.at, hit.at) < SAME_M)) kept.push(hit);
  return { hits: kept, namesakes };
}

/** Every named street of Greater Porto, prepared by `scripts/build-street-index.mjs`. */
export async function loadStreetIndex(): Promise<StreetFinder> {
  const response = await fetch(indexUrl);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return buildFinder((await response.json()) as StreetIndexData);
}
