/**
 * "Find my street": reads an address the way people type one (no accents, abbreviations, slips of the finger, the town
 * with or without a comma, a house number anywhere) and lists the streets it can mean, each with its town.
 */
import { metersBetween } from './geoPhysics';
import { isNumber, readings, simplify, slips, soundOf, startsDate, TITLES, TYPES, wordsOf } from './streetWords';
import type { LngLat, PortoPlaceId } from './types';

export interface SearchEntry {
  name: string;
  at: LngLat;
  /** Set for landmarks and fast-travel stops, which have a prepared arrival. */
  place: PortoPlaceId | null;
}

/** The house number asked for: at its door, between neighbours whose doors are known, or not on the map. */
export interface House {
  number: number;
  known: 'door' | 'near' | 'no';
}

export interface SearchHit extends SearchEntry {
  /** Neighbourhood and town, or postal address. */
  detail: string;
  /** A real street, to be reached by its own name; a neighbourhood or a shop is not. */
  street?: boolean;
  house?: House;
}

/** One street of the prepared index, or a place known some other way. */
export interface FinderEntry extends SearchEntry {
  detail: string;
  street: boolean;
  /** Position in the list of towns, or -1. */
  town: number;
  /** Positions in the list of areas this street is in. */
  areas: readonly number[];
  /** 0..99: how likely anyone means this one: its length and rank. */
  size: number;
  /** Other names on the signs, now or once. */
  others: readonly string[];
  /** Doors as [number, steps east, steps north] in hundred-thousandths of a degree from `at`, by number. */
  doors: readonly number[];
}

export interface Area {
  name: string;
  town: number;
  at: LngLat;
  reachM: number;
}

export interface Finding {
  hits: SearchHit[];
  /** This many streets share the name typed, and nothing typed says which: the player chooses. */
  namesakes: number;
}

/** Costs of the ways a word can miss, in "wrong words". Tuned on the development queries only. */
const COST = { typing: 0.06, start: 0.3, sound: 0.25, slip: 0.5, slipSound: 0.6, slipTyping: 0.68, twoSlips: 0.95, type: 0.8, noType: 0.3, title: 0.4, letter: 0.2, stray: 1.6, date: 2, restType: 0.12, restTitle: 0.15, rest: 0.3, joined: 0.55 } as const;
/** Rows this much worse than the best one are noise. */
const NOISE = 0.75;
/** The great avenues are called "rua" by half the town: they stay on the list. */
const GRAND_SIZE = 70;
const GRAND_NOISE = 0.95;
const WRONG_TOWN = 1.2;
const WRONG_AREA = 0.6;
/** Taking the last words of a name for a place, when nothing but their sound says so. */
const GUESSED_TOWN = 0.05;
const GUESSED_AREA = 0.12;
/** The name exactly as typed, "de" and all, comes before one that only differs in that. */
const TO_THE_LETTER = 4;
/** Areas this wide are known by half their name: Foz (do Douro), (São Pedro da) Afurada. */
const WIDE_M = 1_200;
const CENTRE: LngLat = [-8.6109, 41.1478];
/** At most this many streets of one name are listed: all of them, in practice. */
const MOST_NAMESAKES = 24;
/** Between two known doors no further apart than this, a number in between can be placed. */
const BETWEEN_M = 260;
/** Porto counts its house numbers in metres: a door this close in number is close on foot. */
const NEXT_DOOR = 14;
const STEP = 1e-5;
const REMEMBERED = 24;

const TOWN_NAMES: Readonly<Record<string, string>> = { gaia: 'Vila Nova de Gaia', 'v n gaia': 'Vila Nova de Gaia', vng: 'Vila Nova de Gaia', 'vila gaia': 'Vila Nova de Gaia', 'vn gaia': 'Vila Nova de Gaia', oporto: 'Porto' };

interface Alias {
  entry: number;
  words: Int32Array;
  joined: string;
}

/** Something one can be in: a town, or every area of one name ("São Pedro" is five of them). */
interface Place {
  words: readonly string[];
  town: number;
  areas: number[];
}

interface Reading {
  words: string[];
  within: Place[];
  /** What reading it this way takes for granted. */
  guess: number;
  /** The last word is still being typed. */
  open: boolean;
}

export class StreetFinder {
  private readonly vocabulary: string[] = [];
  private readonly sounds: string[] = [];
  private readonly ids = new Map<string, number>();
  private readonly aliases: Alias[] = [];
  private readonly places: Place[] = [];
  private readonly tables = new Map<string, Float32Array>();

  constructor(
    private readonly entries: readonly FinderEntry[],
    towns: readonly string[],
    private readonly areas: readonly Area[],
  ) {
    entries.forEach(({ name, others }, entry) => {
      for (const alias of [name, ...others]) {
        const words = wordsOf(alias);
        if (words.length > 0) this.aliases.push({ entry, words: Int32Array.from(words, (word) => this.idOf(word)), joined: words.join('') });
      }
    });
    towns.forEach((name, town) => {
      for (const spelling of [name, ...Object.keys(TOWN_NAMES).filter((short) => TOWN_NAMES[short] === name)]) this.places.push({ words: wordsOf(spelling), town, areas: [] });
    });
    const named = new Map<string, Place>();
    areas.forEach(({ name, reachM }, area) => {
      for (const spelling of new Set([name, ...halvesOf(name, reachM)])) {
        const words = wordsOf(spelling);
        const known = named.get(words.join(' '));
        if (known) known.areas.push(area);
        else named.set(words.join(' '), { words, town: -1, areas: [area] });
      }
    });
    this.places.push(...named.values());
  }

  find(query: string, limit: number): Finding {
    const readingsOf = this.read(query);
    if (readingsOf.every(({ words }) => words.join('').length < 2)) return { hits: [], namesakes: 0 };
    /** The best way each entry can be read into the query. */
    const best = new Map<number, { cost: number; house: number | null; whole: boolean }>();
    const keep = (entry: number, cost: number, house: number | null, whole: boolean): void => {
      const known = best.get(entry);
      if (!known || cost < known.cost) best.set(entry, { cost, house, whole });
    };
    for (const reading of readingsOf) this.match(reading, keep);
    const poor = Math.min(Infinity, ...Array.from(best.values(), ({ cost }) => cost)) > 1;
    for (const reading of readingsOf) this.matchJoined(reading, poor, keep);
    const typed = simplify(query);
    const rows = Array.from(best, ([index, found]) => {
      const entry = this.entries[index]!;
      return { entry, ...found, rank: found.cost * 100 - this.pull(entry) - (typed.startsWith(simplify(entry.name)) ? TO_THE_LETTER : 0) };
    });
    if (rows.length === 0) return { hits: [], namesakes: 0 };
    const least = rows.reduce((low, { cost }) => Math.min(low, cost), Infinity);
    const near = rows.filter(({ cost, entry }) => cost <= least + (entry.size >= GRAND_SIZE ? GRAND_NOISE : NOISE)).sort((a, b) => a.rank - b.rank || a.entry.name.localeCompare(b.entry.name, 'pt'));
    const top = near[0]!;
    const key = wordsOf(top.entry.name).join(' ');
    const same = near.filter(({ entry, cost }) => entry.street && cost <= top.cost + 0.1 && wordsOf(entry.name).join(' ') === key);
    // Everything of the same name is offered, however long the list gets: the right one may be the last.
    if (same.length < 2 || !top.whole) return { hits: near.slice(0, limit).map(({ entry, house }) => this.hit(entry, house)), namesakes: top.whole ? same.length : 0 };
    const twins = same.slice(0, MOST_NAMESAKES).map(({ entry, house }) => this.hit(entry, house));
    // A door number that only one of them has says which street is meant.
    const doors = twins.filter(({ house }) => house?.known === 'door');
    const meant = doors.length === 1 ? doors[0]! : null;
    const others = near.filter((row) => !same.includes(row)).slice(0, Math.max(0, limit - same.length));
    return { hits: [...(meant ? [meant, ...twins.filter((hit) => hit !== meant)] : twins), ...others.map(({ entry, house }) => this.hit(entry, house))], namesakes: meant ? 1 : same.length };
  }

  private idOf(word: string): number {
    let id = this.ids.get(word);
    if (id === undefined) {
      id = this.vocabulary.length;
      this.ids.set(word, id);
      this.vocabulary.push(word);
      this.sounds.push(soundOf(word));
    }
    return id;
  }

  /** What makes one of two equal matches the likelier: a prepared arrival, a grand street, the middle of town. */
  private pull({ place, size, at }: FinderEntry): number {
    return (place ? 25 : 0) + size * 0.25 - Math.min(9, metersBetween(at, CENTRE) / 1000);
  }

  // -------------------------------------------------------------------- reading the query

  /** Every way to take the words apart into a street and the places around it. */
  private read(query: string): Reading[] {
    const { segments, open } = clean(query);
    const within: Place[] = [];
    let street: string[] | null = null;
    let number: string | null = null;
    segments.forEach((segment, i) => {
      const words = dropPostcode(segment, (rest) => this.placeAt(rest, 0, rest.length, true) !== null);
      if (words.length === 0) return;
      const place = this.placeAt(words, 0, words.length, true);
      // "Gaia, Rua do Agro": the town may come first. One segment alone is always the thing looked for.
      if (place && (street !== null || (i === 0 && segments.length > 1))) within.push(place);
      else if (street === null) street = words;
      else if (isNumber(words[0]!)) {
        number ??= words[0]!;
        const rest = words.slice(1);
        const town = rest.length > 0 ? this.placeAt(rest, 0, rest.length, true) : null;
        if (town) within.push(town);
      } else {
        // "Rua do Agro, Canidelo Gaia": two places in one breath.
        for (let end = words.length; end > 0; ) {
          const found = this.tail(words, end, true);
          if (!found) break;
          within.push(found.place);
          end = found.from;
        }
      }
    });
    const base: string[] = [...(street ?? []), ...(number === null ? [] : [number])];
    const all: Reading[] = [{ words: base, within, guess: 0, open: open && segments.length === 1 }];
    // "Rua do Agro Gaia" without the comma, and "Gaia Rua do Agro".
    let end = (street ?? []).length;
    const inside = [...within];
    let guess = 0;
    for (let depth = 0; depth < 3; depth += 1) {
      const found = this.tail(base, end, false);
      if (!found || !base.slice(0, found.from).some((word) => !isNumber(word) && !TYPES.has(word))) break;
      inside.push(found.place);
      guess += found.place.town >= 0 ? GUESSED_TOWN : GUESSED_AREA;
      end = found.from;
      const words = dropPostcode(base.slice(0, end), () => false, true);
      all.push({ words: number === null ? words : [...words, number], within: [...inside], guess, open: false });
    }
    for (let to = Math.min(4, base.length - 2); to > 0; to -= 1) {
      const place = TYPES.has(base[to]!) ? this.placeAt(base, 0, to, false) : null;
      if (place) all.push({ words: base.slice(to), within: [...within, place], guess: GUESSED_TOWN, open: open && segments.length === 1 });
    }
    return all;
  }

  /** The longest place name that ends the words. */
  private tail(words: readonly string[], end: number, loose: boolean): { place: Place; from: number } | null {
    for (let from = Math.max(0, end - 5); from < end; from += 1) {
      const place = this.placeAt(words, from, end, loose);
      if (place) return { place, from };
    }
    return null;
  }

  /** @param loose behind a comma anything is a place first, so slips are forgiven there; elsewhere only for the towns. */
  private placeAt(words: readonly string[], from: number, to: number, loose: boolean): Place | null {
    const size = to - from;
    let best: { place: Place; cost: number } | null = null;
    for (const place of this.places) {
      if (place.words.length !== size) continue;
      const forgiving = loose || place.town >= 0;
      let cost = place.town >= 0 ? 0 : 0.01;
      for (let i = 0; i < size && cost < 1; i += 1) {
        const typed = words[from + i]!;
        const word = place.words[i]!;
        if (typed === word) continue;
        if (typed.length > 3 && forgiving && soundOf(typed) === soundOf(word)) cost += 0.2;
        else if (typed.length > 4 && forgiving && slips(typed, word, 1) <= 1) cost += 0.5;
        else cost = Infinity;
      }
      if (cost < (best?.cost ?? 1)) best = { place, cost };
    }
    return best?.place ?? null;
  }

  // --------------------------------------------------------------------------- matching

  private match({ words, within, guess, open }: Reading, keep: (entry: number, cost: number, house: number | null, whole: boolean) => void): void {
    if (words.length === 0) return;
    const tables = words.map((word, i) => this.costs(word, open && i === words.length - 1));
    const content = words.filter((word) => !isNumber(word) && !TYPES.has(word)).length;
    const hasType = words.some((word) => TYPES.has(word));
    const strays = content >= 3 ? 1 : 0;
    const used: number[] = [];
    for (const { entry, words: name } of this.aliases) {
      let cost = guess;
      let missed = 0;
      let held = 0;
      let house: number | null = null;
      used.length = 0;
      for (let q = 0; q < words.length && missed <= strays; q += 1) {
        const table = tables[q]!;
        let least = Infinity;
        let at = -1;
        for (let i = 0; i < name.length; i += 1) {
          const c = table[name[i]!]!;
          if (c < least && !used.includes(i)) {
            least = c;
            at = i;
          }
        }
        if (at >= 0) {
          used.push(at);
          cost += least;
          if (!TYPES.has(words[q]!)) held += 1;
          continue;
        }
        const word = words[q]!;
        if (isNumber(word)) {
          if (startsDate(words.slice(q + 1))) cost += COST.date;
          else house ??= Number(word);
        } else if (TYPES.has(word)) cost += TYPES.has(this.vocabulary[name[0]!]!) ? COST.type : COST.noType;
        else if (TITLES.has(word)) cost += COST.title;
        else if (word.length === 1) cost += COST.letter;
        else {
          cost += COST.stray;
          missed += 1;
        }
      }
      if (missed > strays || (content > 0 && held === 0) || (content === 0 && used.length === 0) || cost > 0.95 + content * 0.45) continue;
      let whole = true;
      for (let i = 0; i < name.length; i += 1) {
        if (used.includes(i)) continue;
        const word = this.vocabulary[name[i]!]!;
        if (TYPES.has(word)) cost += hasType && i > 0 ? COST.rest : COST.restType;
        else {
          cost += TITLES.has(word) ? COST.restTitle : COST.rest;
          whole = false;
        }
      }
      keep(entry, cost + this.away(this.entries[entry]!, within), house, whole);
    }
  }

  /** "Boa vista" for Boavista, "Santana" for Sant'Ana: the letters are right and the gaps are not. */
  private matchJoined({ words, within }: Reading, loose: boolean, keep: (entry: number, cost: number, house: number | null, whole: boolean) => void): void {
    const letters = words.filter((word) => !isNumber(word));
    const typed = letters.join('');
    if (typed.length < 7 || (!loose && letters.length < 2)) return;
    const bare = letters.filter((word) => !TYPES.has(word)).join('');
    const most = !loose ? 0 : typed.length > 12 ? 2 : 1;
    const number = words.find(isNumber);
    for (const { entry, joined, words: name } of this.aliases) {
      const rest = TYPES.has(this.vocabulary[name[0]!]!) && letters.length > 0 && !TYPES.has(letters[0]!) ? Array.from(name.subarray(1), (id) => this.vocabulary[id]!).join('') : joined;
      const wrong = slips(rest === joined ? typed : bare, rest, most);
      if (wrong <= most) keep(entry, COST.joined + wrong * 0.4 + this.away(this.entries[entry]!, within), number === undefined ? null : Number(number), true);
    }
  }

  /** What each word of the vocabulary costs as a reading of a typed one. Words already typed are not worked out again at every letter. */
  private costs(typed: string, open: boolean): Float32Array {
    const key = open ? `${typed}…` : typed;
    let table = this.tables.get(key);
    if (!table) {
      if (this.tables.size >= REMEMBERED) this.tables.clear();
      table = this.compare(typed, open);
      this.tables.set(key, table);
    }
    return table;
  }

  private compare(typed: string, open: boolean): Float32Array {
    const table = new Float32Array(this.vocabulary.length).fill(Infinity);
    for (const word of readings(typed)) {
      const sound = soundOf(word);
      const letters = word.length;
      const number = isNumber(word);
      for (let id = 0; id < table.length; id += 1) {
        const known = this.vocabulary[id]!;
        let cost = Infinity;
        if (known === word) cost = 0;
        else if (number || isNumber(known)) cost = open && number && known.startsWith(word) ? COST.start : Infinity;
        else if (known.startsWith(word)) cost = open ? (letters > 2 ? COST.typing : COST.letter) : letters >= 3 || letters === 1 ? COST.start : Infinity;
        else if (letters >= 3 && this.sounds[id] === sound) cost = COST.sound;
        else if (letters >= 4 && (known.length >= 4 || TYPES.has(known))) {
          const wrong = slips(word, known, letters >= 7 ? 2 : 1);
          if (wrong === 1) cost = COST.slip;
          else if (slips(sound, this.sounds[id]!, 1) <= 1 && Math.min(sound.length, this.sounds[id]!.length) >= 4) cost = COST.slipSound;
          else if (wrong === 2 && letters >= 7) cost = COST.twoSlips;
          else if (open && letters >= 5 && known.length > letters && slips(word, known.slice(0, letters), 1) <= 1) cost = COST.slipTyping;
        }
        if (cost < table[id]!) table[id] = cost;
      }
    }
    return table;
  }

  /** What it costs a street not to be where the player said it is. */
  private away({ town, areas, at }: FinderEntry, within: readonly Place[]): number {
    let cost = 0;
    for (const place of within) {
      if (place.town >= 0) {
        if (town !== place.town) cost += WRONG_TOWN;
        continue;
      }
      // Several places can share a name, and people are generous about where theirs ends.
      const inside = place.areas.some((i) => areas.includes(i) || metersBetween(this.areas[i]!.at, at) <= this.areas[i]!.reachM);
      if (!inside) cost += WRONG_AREA;
    }
    return cost;
  }

  // ----------------------------------------------------------------------------- results

  private hit(entry: FinderEntry, number: number | null): SearchHit {
    const { name, at, place, detail, street } = entry;
    if (number === null || !street) return { name, at, place, detail, street };
    const found = doorOf(entry, number);
    return { name, at: found?.at ?? at, place, detail, street, house: { number, known: found?.known ?? 'no' } };
  }
}

/** "Foz" and "Douro" of Foz do Douro. Small neighbourhoods go by their full name only. */
export function halvesOf(name: string, reachM: number): string[] {
  const halves = reachM < WIDE_M ? [] : name.split(/ d[aeo]s? /);
  return halves.length > 1 ? halves : [];
}

/** Where a house number is on its street: at its own door, or between the neighbours'. Null when the map cannot say. */
export function doorOf({ at, doors }: Pick<FinderEntry, 'at' | 'doors'>, number: number): { at: LngLat; known: 'door' | 'near' } | null {
  const spot = (i: number): LngLat => [at[0] + doors[i + 1]! * STEP, at[1] + doors[i + 2]! * STEP];
  let below = -1;
  let above = -1;
  for (let i = 0; i < doors.length; i += 3) {
    const known = doors[i]!;
    if (known === number) return { at: spot(i), known: 'door' };
    // Even numbers are across the road from odd ones.
    if ((known - number) % 2 !== 0) continue;
    if (known < number) below = i;
    else if (above < 0) above = i;
  }
  if (below >= 0 && above >= 0) {
    const [a, b] = [spot(below), spot(above)];
    if (metersBetween(a, b) <= BETWEEN_M) {
      const t = (number - doors[below]!) / (doors[above]! - doors[below]!);
      return { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], known: 'near' };
    }
  }
  let next = -1;
  for (let i = 0; i < doors.length; i += 3) if (Math.abs(doors[i]! - number) <= NEXT_DOOR && (next < 0 || Math.abs(doors[i]! - number) < Math.abs(doors[next]! - number))) next = i;
  return next < 0 ? null : { at: spot(next), known: 'near' };
}

/** Commas kept as segments; floors, letters behind house numbers, "nº" and the country dropped. */
function clean(query: string): { segments: string[][]; open: boolean } {
  const text = query
    .toLowerCase()
    .replace(/\b\d{4}\s*-\s*\d{3}\b/g, ' ')
    .replace(/\bportugal\b/g, ' ')
    .replace(/\br\s*\/\s*c\b/g, ' ')
    .replace(/\bs\s*\/\s*n\b/g, ' ')
    .replace(/(^|[\s,])(?:n\s*\.?\s*[ºo°]\.?|nr\.?|n[uú]mero|porta)\s*(?=\d)/g, '$1 ')
    .replace(/\b\d{1,2}\s*\.?\s*[ºªo°a]?\s*(?:andar|esq(?:uerdo)?|dto|dt|direito|frente|fte|tr[aá]s)\b\.?/g, ' ')
    .replace(/(\d+[\s,]+)\d{1,2}\s*\.?\s*[ºª°](?![\s]*de\b)/g, '$1 ')
    .replace(/(\d)\s*-?\s*[a-z]\b(?!\s*\.)/g, '$1 ')
    .replace(/[ºª°]/g, ' ');
  return { segments: text.split(/[,;\n]+/).map((part) => wordsOf(part)).filter((words) => words.length > 0), open: /[\p{L}\d]$/u.test(query) };
}

/** "4000 Porto": four digits in front of a town are its post office, not a door. */
function dropPostcode(words: readonly string[], isPlace: (rest: readonly string[]) => boolean, atEnd = false): string[] {
  const i = words.findIndex((word, k) => /^4\d{3}$/.test(word) && (atEnd ? k === words.length - 1 && words.slice(0, k).some(isNumber) : k < words.length - 1 && isPlace(words.slice(k + 1))));
  return i < 0 ? [...words] : words.filter((_, k) => k !== i);
}
