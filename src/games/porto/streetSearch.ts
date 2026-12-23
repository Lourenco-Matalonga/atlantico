/** "Find my street": instant matches among the city's own names, and OpenStreetMap's geocoder for exact addresses. */
import { PORTO_BOUNDS, metersBetween } from './geoPhysics';
import { PORTO_DESTINATIONS, PORTO_LANDMARKS, getDistrictName } from './landmarks';
import type { NamedStreet } from './osmTiles';
import indexUrl from './streetIndex.json?url';
import type { LngLat, PortoPlaceId } from './types';

export interface SearchEntry {
  name: string;
  at: LngLat;
  /** Set for landmarks and fast-travel stops, which have a prepared arrival. */
  place: PortoPlaceId | null;
}

export interface SearchHit extends SearchEntry {
  /** Neighbourhood or postal address. */
  detail: string;
}

export const SEARCH_LIMIT = 6;
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
/** Hits closer together than this under one name are the same street. */
const SAME_M = 350;

const SHORT_FORMS: Readonly<Record<string, string>> = { r: 'rua', av: 'avenida', ave: 'avenida', tv: 'travessa', trav: 'travessa', lg: 'largo', pc: 'praca', pca: 'praca', prc: 'praca', al: 'alameda', dr: 'doutor', eng: 'engenheiro', sta: 'santa', sto: 'santo' };

/** Lower case, no accents, no punctuation, the usual Portuguese abbreviations written out. */
export function simplify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => SHORT_FORMS[word] ?? word)
    .join(' ');
}

/** Little words people leave out: "Rua Santa Catarina" is Rua de Santa Catarina. */
const LITTLE = /^(d[aeo]s?|e|n[ao]s?)$/;
const CENTRE: LngLat = [-8.6109, 41.1478];

/** The street in "Rua das Flores 123, 2º": what the local names can match. */
function streetWords(query: string): string[] {
  return simplify(query.split(',')[0]!)
    .split(' ')
    .filter((word, i) => word !== '' && !LITTLE.test(word) && (i === 0 || !/^\d+$/.test(word)));
}

/** A name's words are worked out once: the whole index is read again at every letter typed. */
const WORDS = new WeakMap<SearchEntry, readonly string[]>();

function wordsOf(entry: SearchEntry): readonly string[] {
  let words = WORDS.get(entry);
  if (!words) {
    words = simplify(entry.name)
      .split(' ')
      .filter((word) => !LITTLE.test(word));
    WORDS.set(entry, words);
  }
  return words;
}

/** Best matches first: every word typed must start a word of the name. */
export function searchLocal(query: string, entries: Iterable<SearchEntry>, limit = SEARCH_LIMIT): SearchHit[] {
  const wanted = streetWords(query);
  if (wanted.join('').length < 2) return [];
  const phrase = wanted.join(' ');
  const scored: { entry: SearchEntry; score: number }[] = [];
  for (const entry of entries) {
    const words = wordsOf(entry);
    if (!wanted.every((word) => words.some((w) => w.startsWith(word)))) continue;
    const name = words.join(' ');
    const score = (name === phrase ? 100 : name.startsWith(phrase) ? 40 : name.includes(` ${phrase}`) ? 30 : 0) + (entry.place ? 25 : 0) - words.length - Math.min(9, metersBetween(entry.at, CENTRE) / 1000);
    scored.push({ entry, score });
  }
  scored.sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name, 'pt'));
  // "Ru" is two thirds of the city: only the rows that will be shown are worked out in full.
  return dedupeHits(
    (function* rows(): Generator<SearchHit> {
      for (const { entry } of scored) yield { ...entry, detail: getDistrictName(...entry.at) };
    })(),
    limit,
  );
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

/** Ask OpenStreetMap's Nominatim, once, for an exact address. Rejects when offline or aborted. */
export async function searchAddresses(query: string, signal: AbortSignal, fetcher: typeof fetch = fetch): Promise<SearchHit[]> {
  const { west, east, south, north } = PORTO_BOUNDS;
  const params = new URLSearchParams({ format: 'json', viewbox: `${west},${north},${east},${south}`, bounded: '1', limit: String(SEARCH_LIMIT), q: query });
  const response = await fetcher(`${NOMINATIM}?${params}`, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return parseAddresses(await response.json());
}

/** The landmarks and fast-travel stops, always known. */
export const PLACE_ENTRIES: readonly SearchEntry[] = [...PORTO_LANDMARKS, ...PORTO_DESTINATIONS].map(({ id, name, at }) => ({ name, at, place: id }));

export function streetEntries(streets: Iterable<NamedStreet>): SearchEntry[] {
  return Array.from(streets, ({ name, path }) => ({ name, at: path[Math.floor(path.length / 2)]!, place: null }));
}

/** Every named street of Greater Porto, prepared by `scripts/build-street-index.mjs`. */
export async function loadStreetIndex(): Promise<SearchEntry[]> {
  const response = await fetch(indexUrl);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const rows = (await response.json()) as [name: string, lng: number, lat: number][];
  return rows.map(([name, lng, lat]) => ({ name, at: [lng, lat], place: null }));
}
