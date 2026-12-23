import { metersBetween } from './geoPhysics';
import type { LngLat, PortoDestinationId, PortoLandmarkId, PortoPlace, PortoPlaceId } from './types';

/**
 * The eight discoverable places. Length must equal `PORTO_LANDMARK_COUNT`.
 * Spawns sit on real OpenStreetMap streets; elevations come from the terrain tiles.
 */
export const PORTO_LANDMARKS: readonly PortoPlace<PortoLandmarkId>[] = [
  {
    id: 'ribeira',
    name: 'Cais da Ribeira',
    subtitle: 'UNESCO riverfront quay',
    at: [-8.6131, 41.1406],
    // On the open quay west of the square: the arcades on the left, the river on the right, the bridge dead ahead.
    spawn: [-8.6133, 41.14035],
    spawnBearing: 85,
    elevationM: 5.03,
  },
  {
    id: 'dom-luis',
    name: 'Ponte Dom Luís I',
    subtitle: 'Double-deck iron arch over the Douro',
    at: [-8.6095, 41.14],
    spawn: [-8.60964, 41.14058],
    spawnBearing: 166.6,
    elevationM: 67.4,
  },
  {
    id: 'se-porto',
    name: 'Sé do Porto',
    subtitle: 'Twin-tower fortress cathedral',
    at: [-8.6111, 41.1428],
    spawn: [-8.61218, 41.14284],
    spawnBearing: 88,
    elevationM: 67,
  },
  {
    id: 'sao-bento',
    name: 'São Bento & Aliados',
    subtitle: 'Azulejo station and grand avenue',
    at: [-8.6108, 41.1456],
    spawn: [-8.61087, 41.14561],
    spawnBearing: 7,
    elevationM: 66,
  },
  {
    id: 'clerigos',
    name: 'Torre dos Clérigos',
    subtitle: 'Baroque granite bell tower',
    at: [-8.6146, 41.1458],
    spawn: [-8.61464, 41.14583],
    spawnBearing: 65,
    elevationM: 89,
  },
  {
    id: 'livraria-lello',
    name: 'Livraria Lello',
    subtitle: 'Neo-Gothic bookshop, open since 1906',
    at: [-8.6148, 41.1468],
    spawn: [-8.61461, 41.14674],
    spawnBearing: 203,
    elevationM: 91,
  },
  {
    id: 'gaia-cellars',
    name: 'Caves de Gaia',
    subtitle: 'Port wine lodges on the south bank',
    at: [-8.6142, 41.1376],
    spawn: [-8.61419, 41.13758],
    spawnBearing: 73,
    elevationM: 5,
  },
  {
    id: 'foz-douro',
    name: 'Foz do Douro & Farol',
    subtitle: 'Felgueiras lighthouse, where river meets ocean',
    at: [-8.6773, 41.1467],
    spawn: [-8.67613, 41.14686],
    spawnBearing: 250,
    elevationM: 1,
  },
];

/** Bonus fast-travel stops, not part of the discovery count. */
export const PORTO_DESTINATIONS: readonly PortoPlace<PortoDestinationId>[] = [
  {
    id: 'casa-da-musica',
    name: 'Casa da Música',
    subtitle: 'Koolhaas concert hall, Boavista',
    at: [-8.6307, 41.1589],
    spawn: [-8.63046, 41.1588],
    spawnBearing: 209,
    elevationM: 84,
  },
  {
    id: 'parque-da-cidade',
    name: 'Parque da Cidade',
    subtitle: 'City park that runs down to the sea',
    at: [-8.6788, 41.1684],
    spawn: [-8.67879, 41.16843],
    spawnBearing: 282,
    elevationM: 21,
  },
  {
    id: 'matosinhos',
    name: 'Matosinhos Beach',
    subtitle: 'Surf, sand and grilled fish',
    at: [-8.6908, 41.1765],
    spawn: [-8.6908, 41.17648],
    spawnBearing: 264,
    elevationM: 6,
  },
  {
    id: 'dragao',
    name: 'Estádio do Dragão',
    subtitle: 'Home of FC Porto',
    at: [-8.5839, 41.1618],
    spawn: [-8.58558, 41.16077],
    spawnBearing: 50,
    elevationM: 123,
  },
];

/** Where everybody starts: at the wheel on the riverside avenue, in the right-hand lane, with the great bridge ahead. */
export const START: { at: LngLat; bearingDeg: number; elevationM: number } = { at: [-8.6067, 41.14153], bearingDeg: 250, elevationM: 5.05 };

/** Passing this close to a landmark counts as finding it. */
export const DISCOVERY_RADIUS_M = 65;

export function getPlace(id: PortoPlaceId): PortoPlace {
  const found = [...PORTO_LANDMARKS, ...PORTO_DESTINATIONS].find((place) => place.id === id);
  if (!found) throw new Error(`Unknown Porto place: ${id}`);
  return found;
}

export function isLandmarkId(value: string): value is PortoLandmarkId {
  return PORTO_LANDMARKS.some((landmark) => landmark.id === value);
}

/**
 * Discoveries from saved progress. The first release split the bridge into two decks;
 * either one counts as the bridge today.
 */
export function restoreDiscoveries(saved: readonly string[]): PortoLandmarkId[] {
  const ids = saved.map((id) => (id.startsWith('dom-luis') ? 'dom-luis' : id));
  return [...new Set(ids.filter(isLandmarkId))];
}

/** Nearest landmark in range that has not been found yet. */
export function findDiscovery(at: LngLat, discovered: ReadonlySet<PortoLandmarkId>): PortoLandmarkId | null {
  let best: PortoLandmarkId | null = null;
  let bestDistance = DISCOVERY_RADIUS_M;
  for (const landmark of PORTO_LANDMARKS) {
    if (discovered.has(landmark.id)) continue;
    const distance = metersBetween(at, landmark.at);
    if (distance <= bestDistance) {
      best = landmark.id;
      bestDistance = distance;
    }
  }
  return best;
}

// ------------------------------------------------------------------ neighbourhoods

/** Mid-channel of the Douro from the ocean to Campanhã. South of it is Gaia. */
const DOURO: readonly LngLat[] = [
  [-8.75, 41.143],
  [-8.68, 41.1443],
  [-8.67, 41.1452],
  [-8.66, 41.1447],
  [-8.65, 41.1448],
  [-8.64, 41.1475],
  [-8.63, 41.1443],
  [-8.62, 41.1399],
  [-8.61, 41.1398],
  [-8.6, 41.1412],
  [-8.59, 41.1391],
  [-8.58, 41.1418],
  [-8.57, 41.1283],
  [-8.56, 41.124],
  [-8.55, 41.1223],
  [-8.54, 41.112],
  [-8.53, 41.102],
  [-8.5, 41.08],
];

/** Estrada da Circunvalação, Porto's border with Matosinhos. */
const CIRCUNVALACAO: readonly LngLat[] = [
  [-8.75, 41.1685],
  [-8.69, 41.1688],
  [-8.665, 41.1735],
  [-8.65, 41.1765],
  [-8.63, 41.1815],
  [-8.61, 41.1845],
  [-8.5, 41.2],
];

const DISTRICTS: readonly { name: string; at: LngLat; radiusM: number }[] = [
  { name: 'Ribeira', at: [-8.6118, 41.1406], radiusM: 330 },
  { name: 'Miragaia', at: [-8.6195, 41.1425], radiusM: 430 },
  { name: 'Sé', at: [-8.6108, 41.1432], radiusM: 260 },
  { name: 'Baixa / Aliados', at: [-8.6115, 41.1475], radiusM: 520 },
  { name: 'Massarelos', at: [-8.6285, 41.1478], radiusM: 620 },
  { name: 'Cedofeita', at: [-8.6205, 41.1535], radiusM: 760 },
  { name: 'Boavista', at: [-8.6335, 41.1585], radiusM: 1050 },
  { name: 'Foz do Douro', at: [-8.678, 41.1545], radiusM: 1500 },
  { name: 'Campanhã', at: [-8.583, 41.154], radiusM: 1500 },
];

function latitudeOn(line: readonly LngLat[], lng: number): number {
  for (let i = 1; i < line.length; i += 1) {
    const a = line[i - 1]!;
    const b = line[i]!;
    if (lng <= b[0]) return a[1] + ((b[1] - a[1]) * Math.max(0, lng - a[0])) / (b[0] - a[0]);
  }
  return line[line.length - 1]![1];
}

/** Is this Gaia's side of the river? */
export function isSouthBank([lng, lat]: LngLat): boolean {
  return lat < latitudeOn(DOURO, lng);
}

/** The neighbourhood at a point, for the quiet corner readout. */
export function getDistrictName(lng: number, lat: number): string {
  if (isSouthBank([lng, lat])) return 'Vila Nova de Gaia';
  if (lng < -8.6 && lat > latitudeOn(CIRCUNVALACAO, lng)) return 'Matosinhos';
  let best = 'Porto';
  let bestScore = 1;
  for (const { name, at, radiusM } of DISTRICTS) {
    const score = metersBetween([lng, lat], at) / radiusM;
    if (score < bestScore) {
      best = name;
      bestScore = score;
    }
  }
  return best;
}
