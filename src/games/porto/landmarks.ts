import type { PortoLandmark, PortoLandmarkId } from './types';

const EAST = Math.PI / 2;
const WEST = -Math.PI / 2;
const NORTH = Math.PI;
const SOUTH = 0;

/** The eight discoverable places. Length must equal `PORTO_LANDMARK_COUNT`. */
export const PORTO_LANDMARKS: readonly PortoLandmark[] = [
  {
    id: 'ribeira',
    name: 'Cais da Ribeira',
    shortName: 'Ribeira',
    subtitle: 'UNESCO riverfront quay',
    district: 'Ribeira',
    fact: 'Merchants have unloaded boats on this quay since the Middle Ages, and the whole waterfront joined the UNESCO World Heritage list in 1996.',
    x: -40,
    z: -53,
    deck: 'ground',
    spawnHeading: EAST,
  },
  {
    id: 'dom-luis-lower',
    name: 'Ponte Dom Luís I — Lower Deck',
    shortName: 'Lower Deck',
    subtitle: 'River-level iron crossing',
    district: 'Rio Douro',
    fact: 'When the bridge opened in 1886 its 172-metre span was the longest iron arch in the world.',
    x: -2.5,
    z: 16,
    deck: 'lower_bridge',
    spawnHeading: SOUTH,
  },
  {
    id: 'dom-luis-upper',
    name: 'Ponte Dom Luís I — Upper Deck',
    shortName: 'Upper Deck',
    subtitle: 'Panoramic deck, 45 m above the Douro',
    district: 'Rio Douro',
    fact: 'Engineer Théophile Seyrig, once Gustave Eiffel’s partner, designed the double deck; Metro Line D has shared the top with walkers since 2005.',
    x: -3,
    z: -14,
    deck: 'upper_bridge',
    spawnHeading: SOUTH,
  },
  {
    id: 'se-porto',
    name: 'Sé do Porto',
    shortName: 'Sé',
    subtitle: 'Twin-tower fortress cathedral',
    district: 'Sé',
    fact: 'Begun in the 12th century, the cathedral hosted the 1387 wedding of King João I and Philippa of Lancaster.',
    x: 9,
    z: -81,
    deck: 'ground',
    spawnHeading: EAST,
  },
  {
    id: 'sao-bento',
    name: 'Estação de São Bento',
    shortName: 'São Bento',
    subtitle: 'Beaux-Arts station & azulejo hall',
    district: 'Baixa',
    fact: 'Jorge Colaço covered the entrance hall with about 20,000 azulejo tiles that tell the history of Portugal.',
    x: -12,
    z: -117,
    deck: 'ground',
    spawnHeading: 2.78, // towards the station front
  },
  {
    id: 'clerigos',
    name: 'Torre dos Clérigos',
    shortName: 'Clérigos',
    subtitle: 'Baroque granite bell tower',
    district: 'Vitória',
    fact: 'Nicolau Nasoni’s 75-metre tower was finished in 1763 and guided ships into the Douro long before there were radios.',
    x: -78,
    z: -116,
    deck: 'ground',
    spawnHeading: WEST,
  },
  {
    id: 'livraria-lello',
    name: 'Livraria Lello & Rua das Flores',
    shortName: 'Lello',
    subtitle: 'Neo-Gothic bookstore quarter',
    district: 'Carmelitas',
    fact: 'Open since 1906, Lello wraps a crimson forked staircase in carved plaster that is painted to look like wood.',
    x: -65,
    z: -139.5,
    deck: 'ground',
    spawnHeading: NORTH,
  },
  {
    id: 'gaia-cellars',
    name: 'Caves de Gaia',
    shortName: 'Caves de Gaia',
    subtitle: 'Port wine cellars & cable car quay',
    district: 'Vila Nova de Gaia',
    fact: 'Port is aged on this cooler, north-facing bank; barrels once came down from the Douro valley on flat-bottomed rabelo boats.',
    x: -52,
    z: 54,
    deck: 'ground',
    spawnHeading: EAST,
  },
];

export function getLandmark(id: PortoLandmarkId): PortoLandmark {
  const found = PORTO_LANDMARKS.find((landmark) => landmark.id === id);
  if (!found) throw new Error(`Unknown Porto landmark: ${id}`);
  return found;
}

export function isLandmarkId(value: string): value is PortoLandmarkId {
  return PORTO_LANDMARKS.some((landmark) => landmark.id === value);
}

/** Pastel de Nata Express: a fixed route, so best times are comparable. */
export const DELIVERY_START: PortoLandmarkId = 'ribeira';
export const DELIVERY_ROUTE: readonly PortoLandmarkId[] = [
  'sao-bento',
  'clerigos',
  'se-porto',
  'gaia-cellars',
];
