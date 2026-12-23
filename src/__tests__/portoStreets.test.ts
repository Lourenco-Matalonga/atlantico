import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { arriveOnStreet, type ArrivalCity } from '../games/porto/arrival';
import { bearingDelta, metersBetween, offsetMeters } from '../games/porto/geoPhysics';
import type { NamedStreet } from '../games/porto/osmTiles';
import { RoadNetwork, type Street } from '../games/porto/roads';
import { houseNote } from '../games/porto/StreetSearch';
import { Geocoder, buildFinder, findStreets, simplify, type SearchHit, type StreetIndexData } from '../games/porto/streetSearch';
import type { LngLat } from '../games/porto/types';

const finder = buildFinder(JSON.parse(readFileSync(new URL('../games/porto/streetIndex.json', import.meta.url), 'utf8')) as StreetIndexData);
const find = (query: string) => findStreets(finder, query);
const first = (query: string): SearchHit | undefined => find(query).hits[0];
const labels = (query: string): string[] => find(query).hits.map(({ name, detail }) => `${name}, ${detail}`);

/** The same street, however its little words are written. */
const plain = (name: string): string => simplify(name).replace(/\b(?:d[aeo]s?|e)\b/g, '').replace(/\s+/g, ' ').trim();

interface HeldOut {
  q: string;
  street: string;
  town: string;
  kind: string;
  /** The number asked for, and where the map has that door. */
  door?: string;
  at?: LngLat;
}

/**
 * Queries drawn from OpenStreetMap itself and from how people write addresses, by a script that never saw the finder, and
 * put away before it was tuned. They measure it: when one of them fails, the finder is what may change, on other examples.
 */
const HELD_OUT = JSON.parse(readFileSync(new URL('./fixtures/portoStreetQueries.json', import.meta.url), 'utf8')) as HeldOut[];

describe('find my street: the held-out queries', () => {
  const lands = ({ q, street, town, door, at }: HeldOut): boolean => {
    const { hits, namesakes } = find(q);
    const place = town === 'Vila Nova de Gaia' ? 'Gaia' : town;
    const right = (hit: SearchHit): boolean => hit.street === true && plain(hit.name) === plain(street) && hit.detail.endsWith(place);
    // Of several streets of one name the player picks; it then has to be on the list.
    const hit = namesakes > 1 ? hits.find(right) : hits[0];
    if (!hit || !right(hit)) return false;
    if (door === undefined) return true;
    return String(hit.house?.number) === door && (at === undefined || metersBetween(hit.at, at) < 60);
  };

  it('is a fair sample: all four towns, every way of writing, and doors', () => {
    expect(HELD_OUT.length).toBeGreaterThanOrEqual(60);
    expect(new Set(HELD_OUT.map(({ kind }) => kind))).toEqual(new Set(['plain', 'noaccent', 'abbr', 'typo', 'number', 'townNo', 'townComma', 'usage', 'postcode']));
    for (const town of ['Porto', 'Vila Nova de Gaia', 'Matosinhos']) expect(HELD_OUT.filter((row) => row.town === town).length).toBeGreaterThan(10);
  });

  it('puts at least 95 in 100 on the right street in the right town', () => {
    const missed = HELD_OUT.filter((row) => !lands(row)).map(({ q }) => q);
    expect(missed.length, `missed: ${missed.join(' | ')}`).toBeLessThanOrEqual(HELD_OUT.length * 0.05);
  });
});

describe('find my street: how people write', () => {
  it.each([
    ['r. sta catarina', 'Rua de Santa Catarina'],
    ['av boavista', 'Avenida da Boavista'],
    ['praca da batalha', 'Praça da Batalha'],
    ['rua miguel bonbarda', 'Rua de Miguel Bombarda'],
    ['trav cedofeita', 'Travessa de Cedofeita'],
    ['R. D. Manuel II', 'Rua de Dom Manuel II'],
  ])('%s', (query, street) => {
    expect(plain(first(query)?.name ?? '')).toBe(plain(street));
  });

  it('takes the town with a comma, without one, or first', () => {
    for (const query of ['avenida da república, gaia', 'avenida da republica gaia', 'gaia avenida da republica']) expect(first(query)).toMatchObject({ name: 'Avenida da República', detail: expect.stringMatching(/Gaia$/) as unknown });
    expect(first('avenida da república matosinhos')?.detail).toMatch(/Matosinhos$/);
  });

  it('offers streets of one name with their towns, and names no favourite', () => {
    const { hits, namesakes } = find('avenida da república');
    expect(namesakes).toBeGreaterThan(1);
    const same = hits.filter(({ name }) => plain(name) === 'avenida republica');
    expect(same).toHaveLength(namesakes);
    expect(new Set(same.map(({ detail }) => detail)).size).toBe(namesakes);
  });

  it('does not ask which one when only one of them has that door', () => {
    const { hits, namesakes } = find('rua de santa catarina 312');
    expect(namesakes).toBe(1);
    expect(hits[0]).toMatchObject({ detail: 'Santo Ildefonso, Porto', house: { number: 312, known: 'door' } });
    expect(find('rua de santa catarina').namesakes).toBeGreaterThan(1);
  });

  it('is honest about a door the map does not have', () => {
    const near = first('rua do almada 311')!;
    expect(near.name).toBe('Rua do Almada');
    if (near.house?.known === 'near') expect(houseNote(near)).toMatch(/between its neighbours/);
    const none = first('rua do almada 9999')!;
    expect(none.house?.known).toBe('no');
    expect(houseNote(none)).toMatch(/9999 isn’t on the map/);
  });

  it('makes nothing up for a bare postcode, but reads past one behind a street', () => {
    expect(find('4000-322 porto')).toEqual({ hits: [], namesakes: 0 });
    expect(find('4050-123').hits).toEqual([]);
    expect(first('rua das flores 4050-262 porto')?.name).toBe('Rua das Flores');
  });

  it('knows no tunnels: nobody can stand in one here', () => {
    expect(labels('túnel da ribeira').some((label) => /^t[uú]nel/i.test(label))).toBe(false);
  });

  it('answers every keystroke without holding up the typing', () => {
    const query = 'avenida marechal gomes da costa';
    find(query);
    const start = performance.now();
    for (let i = 2; i <= query.length; i += 1) find(query.slice(0, i));
    // Thirty questions; a busy machine is given ten times what a quiet one needs.
    expect((performance.now() - start) / query.length).toBeLessThan(200);
  });
});

describe('the geocoder’s manners', () => {
  const answer = (name: string): Response => new Response(JSON.stringify([{ lon: '-8.61', lat: '41.15', display_name: `${name}, Porto` }]));
  const open = new AbortController().signal;

  it('asks a question once, however often and however it is written', async () => {
    const fetcher = vi.fn(async () => answer('Rua Nova'));
    const desk = new Geocoder(fetcher as unknown as typeof fetch, () => 0, async () => undefined);
    const [a] = await desk.ask('Café Majestic', open);
    await desk.ask('cafe majestic', open);
    expect(a?.name).toBe('Rua Nova');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('leaves more than a second between two questions', async () => {
    let clock = 0;
    const askedAt: number[] = [];
    const fetcher = vi.fn(async () => {
      askedAt.push(clock);
      return answer('Rua Nova');
    });
    const desk = new Geocoder(fetcher as unknown as typeof fetch, () => clock, async (ms) => void (clock += ms));
    for (const query of ['um', 'dois', 'três']) await desk.ask(query, open);
    expect(askedAt).toHaveLength(3);
    for (let i = 1; i < askedAt.length; i += 1) expect(askedAt[i]! - askedAt[i - 1]!).toBeGreaterThan(1_000);
  });

  it('does not remember a failure as an answer', async () => {
    const fetcher = vi.fn<() => Promise<Response>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(answer('Rua Nova'));
    const desk = new Geocoder(fetcher as unknown as typeof fetch, () => 0, async () => undefined);
    await expect(desk.ask('rua nova', open)).rejects.toThrow('offline');
    await expect(desk.ask('rua nova', open)).resolves.toHaveLength(1);
  });

  it('says nothing about who is asking', async () => {
    const fetcher = vi.fn(async (..._args: unknown[]) => answer('Rua Nova'));
    await new Geocoder(fetcher as unknown as typeof fetch, () => 0, async () => undefined).ask('rua nova', open);
    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(new URL(url).searchParams.get('email')).toBeNull();
    expect(init.headers).toBeUndefined();
  });
});

describe('arriving on the street that was asked for', () => {
  const HOME: LngLat = [-8.62, 41.15];
  const at = (east: number, north: number): LngLat => offsetMeters(HOME, east, north);
  const street = (path: LngLat[], more: Partial<Street> = {}): Street => ({ path, kind: 'minor', oneway: false, bridge: false, widthM: 8, speedMs: 9, ...more });

  /** Rua Direita runs east through the middle, Rua Nova crosses it at its western end, and a lane runs beside it. */
  function city(kind: 'road' | 'steps' = 'road'): ArrivalCity {
    const roads = new RoadNetwork();
    const walks = new RoadNetwork();
    const direita = [at(-150, 0), at(0, 0), at(150, 0)];
    (kind === 'road' ? roads : walks).add([street(direita, kind === 'road' ? {} : { widthM: 3 })]);
    roads.add([street([at(-150, -120), at(-150, 120)]), street([at(-150, 24), at(150, 24)])]);
    const names: NamedStreet[] = [
      { name: 'Rua Direita', path: direita },
      { name: 'Rua Nova', path: [at(-150, -120), at(-150, 120)] },
      { name: 'Rua do Meio', path: [at(-150, 24), at(150, 24)] },
    ];
    return { names, roads, walks, ground: () => 50, obstacles: (_from, to) => ({ at: to, kept: 1 }) };
  }

  const north = (spot: LngLat): number => (spot[1] - HOME[1]) * 111_132;

  it('stands at the house, on its side of the street, on the pavement, looking along it', () => {
    // The door is nearer to the lane behind than to its own street.
    const arrival = arriveOnStreet(city(), 'Rua Direita', at(60, 13), false, 50)!;
    expect(arrival).toMatchObject({ onFoot: true, street: 'Rua Direita' });
    const { lng, lat, bearingDeg } = arrival.pose;
    expect(metersBetween([lng, lat], at(60, 0))).toBeLessThan(9);
    expect(north([lng, lat])).toBeGreaterThan(4);
    expect(Math.abs(Math.sin((bearingDelta(90, bearingDeg) * Math.PI) / 180))).toBeLessThan(0.05);
  });

  it('keeps right at the wheel', () => {
    const { pose, onFoot } = arriveOnStreet(city(), 'Rua Direita', at(20, 0), true, 50)!;
    expect(onFoot).toBe(false);
    const east = Math.cos((bearingDelta(90, pose.bearingDeg) * Math.PI) / 180) > 0;
    // Going east the right-hand lane is the southern one.
    expect(north([pose.lng, pose.lat]) * (east ? -1 : 1)).toBeGreaterThan(1);
  });

  it('sets a driver down on foot where cars do not go, with the car on the nearest road', () => {
    const arrival = arriveOnStreet(city('steps'), 'Rua Direita', at(40, 0), true, 50)!;
    expect(arrival.onFoot).toBe(true);
    expect(arrival.park).not.toBeNull();
    expect(Math.abs(north([arrival.park!.lng, arrival.park!.lat]) - 24)).toBeLessThan(1);
  });

  it('looks up the longer part of the street, and stands clear of the corner', () => {
    const { pose } = arriveOnStreet(city(), 'Rua Direita', at(-150, 0), false, 50)!;
    expect(Math.abs(bearingDelta(pose.bearingDeg, 90))).toBeLessThan(3);
    expect(metersBetween([pose.lng, pose.lat], at(-150, 0))).toBeGreaterThan(7);
  });

  it('says so when no street of that name passes here', () => {
    expect(arriveOnStreet(city(), 'Rua Torta', at(0, 0), false, 50)).toBeNull();
  });
});
