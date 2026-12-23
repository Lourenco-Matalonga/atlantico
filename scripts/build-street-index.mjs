/**
 * Lists every named street of Greater Porto, with its town, its parish and the house numbers the map knows, for the
 * game's search box. Run by hand when the map has moved on, on any OpenStreetMap extract that covers the bounds below
 * (for instance the city extract "Porto" from download.bbbike.org):
 *
 *   node scripts/build-street-index.mjs path/to/porto.osm.pbf
 *
 * Source: © OpenStreetMap contributors (ODbL).
 */
import { writeFile } from 'node:fs/promises';
import { readOsm } from './osm-pbf.mjs';
import { simplify, wordsOf } from '../src/games/porto/streetWords.ts';

const [, , source] = process.argv;
if (!source) throw new Error('Usage: node scripts/build-street-index.mjs <extract.osm.pbf>');
const OUT = new URL('../src/games/porto/streetIndex.json', import.meta.url);
const BOUNDS = { west: -8.75, east: -8.5, south: 41.08, north: 41.22 };
/** Pieces of one street are at most this far apart: across a square, a junction or a missing tag. */
const GAP_M = 350;
/** A house belongs to a street this near. */
const HOUSE_M = 160;
/** A corner of a street poking into the next town does not make it a street of that town. */
const SLIVER_M = 90;
const NOT_STREETS = new Set(['proposed', 'construction', 'platform', 'corridor', 'raceway', 'elevator', 'bus_stop', 'rest_area', 'services', 'cycleway']);
const DRIVABLE = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const GRAND = { primary: 5, secondary: 4, trunk: 4, tertiary: 3, pedestrian: 3, residential: 2, unclassified: 2, living_street: 2, motorway: 1 };
/** How far around its name on the map people still say they live in a place, metres. */
const AREA_M = { city: 3200, town: 2600, suburb: 1700, village: 1700, quarter: 900, neighbourhood: 750, hamlet: 900, locality: 700 };

const LNG_M = 111_320 * Math.cos((41.15 * Math.PI) / 180);
const LAT_M = 111_132;
const metres = (a, b) => Math.hypot((a[0] - b[0]) * LNG_M, (a[1] - b[1]) * LAT_M);
const inBounds = ([x, y], pad = 0) => x > BOUNDS.west - pad && x < BOUNDS.east + pad && y > BOUNDS.south - pad && y < BOUNDS.north + pad;
const round = (value) => Number(value.toFixed(5));

const nodes = new Map();
const ways = new Map();
const roads = [];
const houses = [];
const houseWays = [];
const places = [];
const borders = [];
await readOsm(source, {
  node(id, lng, lat, tags) {
    if (!inBounds([lng, lat], 0.35)) return;
    nodes.set(id, [lng, lat]);
    if (!tags || !inBounds([lng, lat])) return;
    if (tags['addr:housenumber'] && tags['addr:street']) houses.push({ at: [lng, lat], street: tags['addr:street'], number: tags['addr:housenumber'] });
    if (tags.name && AREA_M[tags.place]) places.push({ name: tags.name, at: [lng, lat], reach: AREA_M[tags.place], kind: tags.place });
  },
  way(id, refs, tags) {
    ways.set(id, refs);
    if (tags.highway && tags.name && !NOT_STREETS.has(tags.highway) && !/^(?:Nó d|T[uú]nel\s)/.test(tags.name)) roads.push({ refs, tags });
    if (tags['addr:housenumber'] && tags['addr:street']) houseWays.push({ refs, tags });
  },
  relation(id, members, tags) {
    if (tags.boundary === 'administrative' && (tags.admin_level === '7' || tags.admin_level === '8')) borders.push({ level: Number(tags.admin_level), name: tags.name, ways: members.filter(({ type, role }) => type === 'way' && role !== 'label').map((member) => member.id) });
  },
});
const lineOf = (refs) => refs.map((ref) => nodes.get(ref)).filter(Boolean);
for (const { refs, tags } of houseWays) {
  const line = lineOf(refs);
  if (line.length === 0) continue;
  const at = [0, 1].map((k) => line.reduce((sum, p) => sum + p[k], 0) / line.length);
  if (inBounds(at)) houses.push({ at, street: tags['addr:street'], number: tags['addr:housenumber'] });
}

// --------------------------------------------------------------------- towns and parishes
const areas = borders.map(({ level, name, ways: ids }) => {
  const sides = ids.flatMap((id) => {
    const line = lineOf(ways.get(id) ?? []);
    return line.slice(1).map((p, i) => [line[i], p]);
  });
  const box = sides.reduce((b, [p]) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
  const has = ([x, y]) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3] && sides.reduce((odd, [p, q]) => (p[1] > y !== q[1] > y && x < p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]) ? !odd : odd), false);
  return { level, name, has };
});
const townAt = (at) => areas.find((a) => a.level === 7 && a.has(at))?.name ?? null;
const parishAt = (at) => areas.find((a) => a.level === 8 && a.has(at))?.name ?? null;
/** "Aldoar, Foz do Douro e Nevogilde" were three parishes until 2013, and still are to the people who live there. */
const partsOf = (parish) => parish.replace(/\s*\(.*?\)/g, '').split(/, | e (?=[A-ZÁÉÍÓÚ])/);

// ------------------------------------------------------------------------ streets
/** Every bit of a named street: its line, its town and its parish. */
const pieces = [];
for (const { refs, tags } of roads) {
  const line = lineOf(refs).filter((p) => inBounds(p));
  if (line.length < 2) continue;
  const middle = line[line.length >> 1];
  const town = townAt(middle);
  if (!town) continue;
  let length = 0;
  for (let i = 1; i < line.length; i += 1) length += metres(line[i - 1], line[i]);
  pieces.push({ name: tags.name.trim(), key: wordsOf(tags.name).join(' '), other: [tags.alt_name, tags.old_name, tags.short_name, tags.official_name, tags.loc_name].flatMap((names) => (names ? names.split(';') : [])).map((name) => name.trim()), line, length, town, parish: parishAt(middle), kind: tags.highway.replace('_link', '') , drivable: DRIVABLE.has(tags.highway) });
}
const near = (a, b, reach) => a.line.some((p) => b.line.some((q) => metres(p, q) < reach));
/** Pieces of one name grouped into streets. */
function joined(list) {
  const groups = [];
  for (const piece of list) {
    const homes = groups.filter((group) => group.some((other) => near(piece, other, GAP_M)));
    const home = [piece, ...homes.flat()];
    for (const old of homes) groups.splice(groups.indexOf(old), 1);
    groups.push(home);
  }
  return groups;
}
const byName = new Map();
for (const piece of pieces) byName.set(piece.key, [...(byName.get(piece.key) ?? []), piece]);
const total = (list) => list.reduce((sum, { length }) => sum + length, 0);
const streets = [];
for (const list of byName.values()) {
  for (const whole of joined(list)) {
    const towns = Map.groupBy(whole, ({ town }) => town);
    // One street along a town line is a street of both towns, unless only its tip crosses.
    const [main] = [...towns].sort((a, b) => total(b[1]) - total(a[1]))[0];
    for (const [town, part] of [...towns]) {
      if (town === main || total(part) >= SLIVER_M) continue;
      towns.get(main).push(...part);
      towns.delete(town);
    }
    for (const [town, part] of towns) streets.push({ town, part });
  }
}

const TOWNS = ['Porto', 'Vila Nova de Gaia', 'Matosinhos', 'Gondomar', 'Maia', 'Valongo'];
const regions = [];
const areaIndex = new Map();
/** Areas with a name of their own on the map, so that "nearest" means something. */
const onMap = new Set();
function areaOf(name, town, at, reach) {
  const key = `${name}|${town}`;
  if (!areaIndex.has(key)) {
    areaIndex.set(key, regions.length);
    regions.push([name, TOWNS.indexOf(town), round(at[0]), round(at[1]), reach]);
  }
  return areaIndex.get(key);
}
for (const { name, at, reach } of places) {
  const town = townAt(at);
  if (town && TOWNS.includes(town) && name !== town && simplify(name) !== '') onMap.add(areaOf(name, town, at, reach));
}
/** The old parishes inside each new one, as places: at their own name on the map where there is one. */
const parishParts = new Map();
const middleOf = (points) => [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
for (const [parish, list] of Map.groupBy(pieces, ({ parish }) => parish)) {
  if (!parish) continue;
  const { town } = list[0];
  if (!TOWNS.includes(town)) continue;
  parishParts.set(parish, partsOf(parish).map((name) => areaOf(name === 'Cidade da Maia' ? 'Maia centro' : name, town, middleOf(list.map(({ line }) => line[0])), 1200)));
}

const rows = [];
for (const { town, part } of streets) {
  if (!TOWNS.includes(town)) continue;
  const names = [...Map.groupBy(part, ({ name }) => name)].sort((a, b) => total(b[1]) - total(a[1])).map(([name]) => name);
  const [name] = names;
  const cars = part.filter(({ drivable, kind }) => drivable && kind !== 'service');
  const standing = cars.length > 0 ? cars : part;
  // The middle of the street, by the metre, and always on it.
  let weight = 0;
  const sum = [0, 0];
  for (const { line } of standing) for (let i = 1; i < line.length; i += 1) {
    const w = metres(line[i - 1], line[i]);
    weight += w;
    for (const k of [0, 1]) sum[k] += ((line[i - 1][k] + line[i][k]) / 2) * w;
  }
  const middle = weight > 0 ? sum.map((s) => s / weight) : standing[0].line[0];
  let at = null;
  for (const { line } of standing) for (let i = 1; i < line.length; i += 1) {
    const [a, b] = [line[i - 1], line[i]];
    const dx = (b[0] - a[0]) * LNG_M;
    const dy = (b[1] - a[1]) * LAT_M;
    const t = Math.min(1, Math.max(0, ((middle[0] - a[0]) * LNG_M * dx + (middle[1] - a[1]) * LAT_M * dy) / (dx * dx + dy * dy || 1)));
    const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (!at || metres(p, middle) < metres(at, middle)) at = p;
  }
  const length = total(part);
  const parishes = [...Map.groupBy(part, ({ parish }) => parish)].filter(([parish, list]) => parish && parishParts.has(parish) && (total(list) > 150 || total(list) > length * 0.15)).sort((a, b) => total(b[1]) - total(a[1]));
  const home = parishes.flatMap(([parish]) => parishParts.get(parish));
  // Of the old parishes that make up the new one, the nearest names the street.
  const first = parishes.length > 0 ? parishParts.get(parishes[0][0]) : [];
  const pinned = first.filter((i) => onMap.has(i));
  const label = (pinned.length > 0 ? pinned : first.slice(0, 1)).reduce((best, i) => (best === null || metres(at, regions[i].slice(2, 4)) < metres(at, regions[best].slice(2, 4)) ? i : best), null);
  const key = wordsOf(name).join(' ');
  const others = [...new Set([...names.slice(1), ...part.flatMap(({ other }) => other)])].filter((other, i, all) => wordsOf(other).join(' ') !== key && all.findIndex((o) => wordsOf(o).join(' ') === wordsOf(other).join(' ')) === i);
  const grand = Math.max(...part.map(({ kind }) => GRAND[kind] ?? 0));
  rows.push({ name, at, town: TOWNS.indexOf(town), label, home: home.filter((i) => i !== label), size: Math.min(99, Math.round(grand * 6 + Math.sqrt(length) * 0.9)), others, part, numbers: new Map() });
}

// Namesakes in one parish are told apart by the nearest neighbourhood.
for (const twins of Map.groupBy(rows, ({ name, town, label }) => `${simplify(name)}|${town}|${label}`).values()) {
  if (twins.length < 2) continue;
  for (const row of twins) {
    const close = regions.map((region, i) => ({ i, d: metres(row.at, region.slice(2, 4)), region })).filter(({ region, d, i }) => region[1] === row.town && region[4] <= 900 && d < 1500 && i !== row.label).sort((a, b) => a.d - b.d)[0];
    if (close) row.near = close.i;
  }
}

// ------------------------------------------------------------------------- house numbers
const toLine = (at, line) => {
  let best = Infinity;
  for (let i = 1; i < line.length; i += 1) {
    const [a, b] = [line[i - 1], line[i]];
    const dx = (b[0] - a[0]) * LNG_M;
    const dy = (b[1] - a[1]) * LAT_M;
    const px = (at[0] - a[0]) * LNG_M;
    const py = (at[1] - a[1]) * LAT_M;
    const t = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(px - dx * t, py - dy * t));
  }
  return best;
};
const named = new Map();
for (const row of rows) for (const name of [row.name, ...row.others]) {
  const key = wordsOf(name).join(' ');
  named.set(key, [...(named.get(key) ?? []), row]);
}
let placed = 0;
let homeless = 0;
for (const { at, street, number } of houses) {
  const found = (named.get(wordsOf(street).join(' ')) ?? []).map((row) => ({ row, d: Math.min(...row.part.map(({ line }) => toLine(at, line))) })).sort((a, b) => a.d - b.d)[0];
  const numbers = [...number.matchAll(/\d+/g)].map(([digits]) => Number(digits)).filter((n) => n > 0 && n < 9999);
  if (!found || found.d > HOUSE_M || numbers.length === 0) {
    homeless += 1;
    continue;
  }
  placed += 1;
  // "80,84" is two doors; "9-65" and "123, 2º" are one address with its first number at the door.
  for (const n of /^[\d;, /]+$/.test(number) ? numbers : numbers.slice(0, 1)) if (!found.row.numbers.has(n)) found.row.numbers.set(n, at);
}

rows.sort((a, b) => a.name.localeCompare(b.name, 'pt') || a.at[0] - b.at[0]);
/** Doors as offsets from the street's own point in steps of a hundred-thousandth of a degree, about a metre. */
const doors = ({ at, numbers }) => [...numbers].sort((a, b) => a[0] - b[0]).flatMap(([n, p]) => [n, Math.round((p[0] - round(at[0])) * 1e5), Math.round((p[1] - round(at[1])) * 1e5)]);
const lines = rows.map((row) => {
  const cells = [row.name, round(row.at[0]), round(row.at[1]), row.town, row.label ?? -1, row.near ?? -1, row.size, row.home, row.others, doors(row)];
  while (Array.isArray(cells.at(-1)) && cells.at(-1).length === 0) cells.pop();
  return JSON.stringify(cells);
});
await writeFile(OUT, `{"towns":${JSON.stringify(TOWNS)},\n"areas":[\n${regions.map((region) => JSON.stringify(region)).join(',\n')}\n],\n"streets":[\n${lines.join(',\n')}\n]}\n`);
console.log(`${rows.length} streets, ${regions.length} areas, ${placed} houses placed, ${homeless} without a street on the map`);
