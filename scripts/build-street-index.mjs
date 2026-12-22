/**
 * Lists every named street of Greater Porto for the game's search box.
 * Run by hand when the map has moved on: `node scripts/build-street-index.mjs`.
 * Source: OpenFreeMap vector tiles, © OpenStreetMap contributors (ODbL).
 */
import { writeFile } from 'node:fs/promises';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

const BOUNDS = { west: -8.75, east: -8.5, south: 41.08, north: 41.22 };
const ZOOM = 14;
const OUT = new URL('../src/games/porto/streetIndex.json', import.meta.url);
/** Two streets with one name are two streets when they are further apart than this. */
const SAME_STREET_M = 1200;
const SKIP = new Set(['ferry', 'aerialway', 'rail', 'transit']);

const n = 2 ** ZOOM;
const tileX = (lng) => Math.floor(((lng + 180) / 360) * n);
const tileY = (lat) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
const metres = (a, b) => Math.hypot((a[0] - b[0]) * 83_826, (a[1] - b[1]) * 111_132);

const { tiles } = await (await fetch('https://tiles.openfreemap.org/planet')).json();
const jobs = [];
for (let x = tileX(BOUNDS.west); x <= tileX(BOUNDS.east); x += 1) for (let y = tileY(BOUNDS.north); y <= tileY(BOUNDS.south); y += 1) jobs.push([x, y]);

/** name → groups of points that belong together */
const streets = new Map();
async function read([x, y]) {
  const response = await fetch(tiles[0].replace('{z}', ZOOM).replace('{x}', x).replace('{y}', y));
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${x}/${y}`);
  const data = new Uint8Array(await response.arrayBuffer());
  const layer = data.length > 0 ? new VectorTile(new PbfReader(data)).layers.transportation_name : undefined;
  for (let i = 0; i < (layer?.length ?? 0); i += 1) {
    const feature = layer.feature(i);
    const { name, class: kind } = feature.properties;
    if (feature.type !== 2 || typeof name !== 'string' || SKIP.has(kind)) continue;
    for (const line of feature.loadGeometry()) {
      const { x: px, y: py } = line[Math.floor(line.length / 2)];
      const lng = ((x + px / layer.extent) / n) * 360 - 180;
      const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + py / layer.extent)) / n))) * 180) / Math.PI;
      if (lng < BOUNDS.west || lng > BOUNDS.east || lat < BOUNDS.south || lat > BOUNDS.north) continue;
      const groups = streets.get(name) ?? [];
      streets.set(name, groups);
      const home = groups.find((points) => points.some((p) => metres(p, [lng, lat]) < SAME_STREET_M));
      if (home) home.push([lng, lat]);
      else groups.push([[lng, lat]]);
    }
  }
}
await Promise.all(Array.from({ length: 4 }, async () => { for (let job = jobs.pop(); job; job = jobs.pop()) await read(job); }));

const rows = [...streets].flatMap(([name, groups]) => groups.map((points) => {
  // The piece nearest the middle: always on the street itself.
  const middle = [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
  const [lng, lat] = points.reduce((a, b) => (metres(b, middle) < metres(a, middle) ? b : a));
  return [name, Number(lng.toFixed(5)), Number(lat.toFixed(5))];
}));
rows.sort((a, b) => a[0].localeCompare(b[0], 'pt') || a[1] - b[1]);
await writeFile(OUT, `[\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]\n`);
console.log(`${rows.length} streets`);
