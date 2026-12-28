import { describe, expect, it } from 'vitest';
import { BRIDGES, deckHeight, deckOver, keepOnDeck, rideSurface } from '../games/porto/bridges';
import { RideCameraRig, blendPose, dragDrone, eyeOf, type CameraPose, type Subject } from '../games/porto/cameraRig';
import { belowDeck } from '../games/porto/houses';
import { HeightPatch, levelled, type Ground, type LocalHouse, type LocalStreet, type Point } from '../games/porto/localTile';
import { BARE_EARTH_MARGIN, DEM_TILE_PX, DemLoader, LAND_FLOOR_M, bankCeiling, bareEarth, bilinear, decodeTerrarium, lngLatToDemPixel, sheerness, valleyCeiling } from '../games/porto/demLoader';
import { SHOULDER_M, gradeGround, gradeStreets } from '../games/porto/grading';
import {
  PORTO_BOUNDS,
  bearingBetween,
  bearingDelta,
  createScooter,
  kmh,
  metersBetween,
  offsetMeters,
  stepScooter,
  travel,
  trustedElevation,
  wrapBearing,
  type GeoScooterState,
  type GroundSampler,
  type Obstacles,
  type ScooterInput,
} from '../games/porto/geoPhysics';
import {
  DISCOVERY_RADIUS_M,
  PORTO_DESTINATIONS,
  PORTO_LANDMARKS,
  findDiscovery,
  getDistrictName,
  getPlace,
  restoreDiscoveries,
} from '../games/porto/landmarks';
import { ARMED_SPRINT_SPEED_MS, SPRINT_SPEED_MS, WALK_SPEED_MS, stepOnFoot, type WalkInput } from '../games/porto/onFoot';
import { grounded, makeBuilding, readTileTemplate, signedArea, tileAt } from '../games/porto/osmTiles';
import { nearestRoadSpot } from '../games/porto/roads';
import { LAMP_POST_M, NAME_POST_M, TRUNK_M, polesOf } from '../games/porto/streetFurniture';
import { PATH_LIFT_M, ROAD_LIFT_M, SIDEWALK_LIFT_M, SurfaceMap, liftAt } from '../games/porto/surfaceMap';
import type { LngLat, PortoLandmarkId, VehicleId } from '../games/porto/types';
import { VEHICLES, getVehicle } from '../games/porto/vehicles';
import { WallMap } from '../games/porto/walls';
import { PLACE_ENTRIES, inGreaterPorto, parseAddresses, searchAddresses, searchLocal, simplify, streetEntries, type SearchEntry } from '../games/porto/streetSearch';
import { WaterMap } from '../games/porto/water';
import { PORTO_LANDMARK_COUNT } from '../shared/types';

const HOME: LngLat = [-8.62, 41.15];
const IDLE: ScooterInput = { throttle: 0, brake: 0, steer: 0, boost: false, hop: false };
const FLAT: GroundSampler = () => 50;
const SCOOTER: Subject = { halfLengthM: getVehicle('scooter').halfLengthM, eyes: [0, 1.5, -0.4] };
/** Ground that climbs towards the north with the given rise over run. */
const northSlope =
  (grade: number): GroundSampler =>
  (_lng, lat) =>
    50 + (lat - HOME[1]) * 111_132 * grade;

function ride(
  from: GeoScooterState,
  input: Partial<ScooterInput>,
  seconds: number,
  ground: GroundSampler = FLAT,
  obstacles: Obstacles | null = null,
): GeoScooterState {
  let state = from;
  for (let i = 0; i < Math.round(seconds * 60); i += 1) state = stepScooter(state, { ...IDLE, ...input }, 1 / 60, ground, obstacles);
  return state;
}

const position = ({ lng, lat }: GeoScooterState): LngLat => [lng, lat];

describe('compass and GPS math', () => {
  it('travels north, east, south and west on the map', () => {
    expect(travel(HOME, 0, 100)[1]).toBeGreaterThan(HOME[1]);
    expect(travel(HOME, 90, 100)[0]).toBeGreaterThan(HOME[0]);
    expect(travel(HOME, 180, 100)[1]).toBeLessThan(HOME[1]);
    expect(travel(HOME, 270, 100)[0]).toBeLessThan(HOME[0]);
  });

  it('round-trips distance and bearing for every heading', () => {
    for (let bearing = 0; bearing < 360; bearing += 15) {
      const there = travel(HOME, bearing, 250);
      expect(metersBetween(HOME, there)).toBeCloseTo(250, 6);
      expect(bearingDelta(bearing, bearingBetween(HOME, there))).toBeCloseTo(0, 6);
    }
  });

  it('turns the short way round', () => {
    expect(bearingDelta(350, 10)).toBe(20);
    expect(bearingDelta(10, 350)).toBe(-20);
    expect(wrapBearing(-90)).toBe(270);
  });
});

describe('scooter', () => {
  it('moves along its bearing in real metres', () => {
    for (const bearing of [0, 90, 215]) {
      const start = createScooter(HOME, bearing, 50);
      const end = ride(start, { throttle: 1 }, 5);
      expect(end.distanceM).toBeGreaterThan(20);
      expect(metersBetween(HOME, position(end))).toBeCloseTo(end.distanceM, 3);
      expect(Math.abs(bearingDelta(bearing, bearingBetween(HOME, position(end))))).toBeLessThan(0.01);
    }
  });

  it('tops out at 62 km/h, 85 with boost, and falls back when boost ends', () => {
    const cruising = ride(createScooter(HOME, 0, 50), { throttle: 1 }, 30);
    expect(kmh(cruising.speedMs)).toBeGreaterThan(59);
    expect(kmh(cruising.speedMs)).toBeLessThanOrEqual(62.01);
    const boosted = ride(cruising, { throttle: 1, boost: true }, 20);
    expect(kmh(boosted.speedMs)).toBeGreaterThan(81);
    expect(kmh(boosted.speedMs)).toBeLessThanOrEqual(85.01);
    expect(kmh(ride(boosted, { throttle: 1 }, 10).speedMs)).toBeLessThan(63);
  });

  it('brakes to a stop well before it would coast to one, then reverses', () => {
    const fast = ride(createScooter(HOME, 0, 50), { throttle: 1 }, 10);
    const braked = ride(fast, { brake: 1 }, 1);
    expect(braked.speedMs).toBeLessThan(ride(fast, {}, 1).speedMs - 5);
    const reversing = ride(braked, { brake: 1 }, 4);
    expect(reversing.speedMs).toBeLessThan(-1);
    expect(kmh(reversing.speedMs)).toBeLessThan(15);
  });

  it('is slowed by climbs and sped up by descents', () => {
    const start = createScooter(HOME, 0, 50);
    const flat = ride(start, { throttle: 1 }, 6).speedMs;
    expect(ride(start, { throttle: 1 }, 6, northSlope(0.15)).speedMs).toBeLessThan(flat - 1);
    expect(ride(start, { throttle: 1 }, 6, northSlope(-0.15)).speedMs).toBeGreaterThan(flat + 0.5);
  });

  it('follows the road surface and holds itself on a hill', () => {
    const slope = northSlope(0.1);
    const end = ride(createScooter(HOME, 0, 50), { throttle: 1 }, 6, slope);
    expect(end.grade).toBeCloseTo(0.1, 2);
    expect(Math.abs(end.elevationM - slope(end.lng, end.lat, 0)!)).toBeLessThan(0.1);
    expect(ride(createScooter(HOME, 0, 50), {}, 5, slope).distanceM).toBeLessThan(0.01);
  });

  it('keeps its height while terrain is still loading', () => {
    const end = ride(createScooter(HOME, 0, 80), { throttle: 1 }, 3, () => null);
    expect(end.elevationM).toBe(80);
    expect(trustedElevation(0, 80)).toBeNull();
    expect(trustedElevation(0, 3)).toBe(0);
  });

  it('leans into the corner and turns clockwise to the right', () => {
    const moving = ride(createScooter(HOME, 90, 50), { throttle: 1 }, 4);
    const right = ride(moving, { throttle: 1, steer: 1 }, 0.7);
    const left = ride(moving, { throttle: 1, steer: -1 }, 0.7);
    expect(bearingDelta(90, right.bearingDeg)).toBeGreaterThan(15);
    expect(bearingDelta(90, left.bearingDeg)).toBeLessThan(-15);
    expect(right.lean).toBeGreaterThan(0.15);
    expect(left.lean).toBeCloseTo(-right.lean, 6);
    expect(Math.abs(ride(right, { throttle: 1 }, 2).lean)).toBeLessThan(0.01);
  });

  it('does not turn on the spot', () => {
    expect(ride(createScooter(HOME, 90, 50), { steer: 1 }, 2).bearingDeg).toBeCloseTo(90, 6);
  });

  it('hops and lands', () => {
    const start = createScooter(HOME, 0, 50);
    const up = stepScooter(start, { ...IDLE, hop: true }, 0.1, FLAT);
    expect(up.hopHeight).toBeGreaterThan(0.1);
    expect(ride(up, {}, 1).hopHeight).toBe(0);
  });

  it('rides the same distance at 30 and 144 frames per second', () => {
    const at = (fps: number): GeoScooterState => {
      let state = createScooter(HOME, 30, 50);
      for (let i = 0; i < fps * 5; i += 1) state = stepScooter(state, { ...IDLE, throttle: 1, steer: 0.3 }, 1 / fps, FLAT);
      return state;
    };
    expect(metersBetween(position(at(30)), position(at(144)))).toBeLessThan(1.5);
  });

  it('eases to a halt inside the edge of greater Porto on all four sides', () => {
    const { west, east, south, north } = PORTO_BOUNDS;
    const edges: [LngLat, number][] = [
      [[west + 0.004, 41.15], 270],
      [[east - 0.004, 41.15], 90],
      [[-8.62, south + 0.003], 180],
      [[-8.62, north - 0.003], 0],
    ];
    for (const [at, bearing] of edges) {
      const end = ride(createScooter(at, bearing, 50), { throttle: 1, boost: true }, 90);
      expect(end.lng).toBeGreaterThanOrEqual(west);
      expect(end.lng).toBeLessThanOrEqual(east);
      expect(end.lat).toBeGreaterThanOrEqual(south);
      expect(end.lat).toBeLessThanOrEqual(north);
      expect(kmh(end.speedMs)).toBeLessThan(15);
    }
  });
});

describe('buildings in the way', () => {
  /** A 20 × 20 m house whose south wall is 30 m north of HOME. */
  const box = (heightM: number, minHeightM = 0) =>
    makeBuilding([[offsetMeters(HOME, -10, 30), offsetMeters(HOME, -10, 50), offsetMeters(HOME, 10, 50), offsetMeters(HOME, 10, 30)]], heightM, minHeightM);
  const wallsOf = (...buildings: ReturnType<typeof box>[]): WallMap => {
    const walls = new WallMap();
    walls.add(buildings);
    return walls;
  };
  const solid = (walls: WallMap): Obstacles => (from, to) => walls.slide(from, to, 0);
  const northOf = (state: GeoScooterState): number => (state.lat - HOME[1]) * 111_132;

  it('winds every outline the same way, with courtyards reversed', () => {
    const outer: LngLat[] = [offsetMeters(HOME, 0, 0), offsetMeters(HOME, 0, 20), offsetMeters(HOME, 20, 20), offsetMeters(HOME, 20, 0)];
    const hole: LngLat[] = [offsetMeters(HOME, 5, 5), offsetMeters(HOME, 15, 5), offsetMeters(HOME, 15, 15), offsetMeters(HOME, 5, 15)];
    const { rings } = makeBuilding([outer, hole], 10);
    expect(signedArea(rings[0]!)).toBeCloseTo(800, 3);
    expect(signedArea(rings[1]!)).toBeCloseTo(-200, 3);
  });

  it('builds the cathedral and small annexes in granite, houses in colour', () => {
    const square = (at: LngLat, size: number) =>
      makeBuilding([[at, offsetMeters(at, size, 0), offsetMeters(at, size, size), offsetMeters(at, 0, size)]], 12).finish;
    expect(square(HOME, 12)).toBe('house');
    expect(square(HOME, 3)).toBe('blank-stone');
    expect(square(getPlace('se-porto').at, 12)).toBe('stone');
  });

  it('stops a head-on ride at the wall', () => {
    const end = ride(createScooter(HOME, 0, 50), { throttle: 1 }, 8, FLAT, solid(wallsOf(box(12))));
    expect(northOf(end)).toBeGreaterThan(28);
    expect(northOf(end)).toBeLessThan(30);
    expect(kmh(end.speedMs)).toBeLessThan(5);
  });

  it('slides along a wall met at a shallow angle and turns with it', () => {
    const start = createScooter(offsetMeters(HOME, -9, 29), 70, 50);
    const end = ride(start, { throttle: 1 }, 2, FLAT, solid(wallsOf(box(12))));
    expect(northOf(end)).toBeLessThan(30);
    expect(end.distanceM).toBeGreaterThan(5);
    expect(end.bearingDeg).toBeGreaterThan(75);
  });

  it('never traps a scooter that is already inside', () => {
    const end = ride(createScooter(offsetMeters(HOME, 0, 40), 0, 50), { throttle: 1 }, 5, FLAT, solid(wallsOf(box(12))));
    expect(northOf(end)).toBeGreaterThan(52);
  });

  it('lets the scooter under arcades and over roofs below a bridge', () => {
    const kept = (walls: WallMap, aboveGroundM: number): number => walls.slide(HOME, travel(HOME, 0, 40), aboveGroundM).kept;
    expect(kept(wallsOf(box(12)), 0)).toBeLessThan(1);
    expect(kept(wallsOf(box(12)), 50)).toBe(1);
    expect(kept(wallsOf(box(12, 4)), 0)).toBe(1);
  });

  it('brings a tower whose stem the map left out down to its podium, and leaves passages open', () => {
    const [podium, tower, arcade] = [box(15), box(41, 25), box(12, 4)];
    expect(grounded([podium, tower]).map(({ minHeightM }) => minHeightM)).toEqual([0, 15]);
    expect(grounded([tower])[0]!.minHeightM).toBe(0);
    expect(grounded([podium, arcade])[1]).toBe(arcade);
  });

  it('measures how far the camera can see', () => {
    const far = travel(HOME, 0, 60);
    expect(wallsOf(box(12)).clearView(HOME, far, 1.6, 6)).toBeCloseTo(30, 1);
    expect(wallsOf(box(3)).clearView(HOME, far, 5, 20)).toBeCloseTo(60, 6);
    expect(new WallMap().clearView(HOME, far, 1.6, 6)).toBeCloseTo(60, 6);
  });

  it('pulls the chase camera in front of a wall behind the scooter', () => {
    const walls = wallsOf(box(12));
    // Ride away from the house, 4 m in front of it.
    const state = createScooter(offsetMeters(HOME, 0, 26), 180, 50);
    const distance = (withWalls: boolean): number => {
      const rig = new RideCameraRig();
      rig.snap(state, 'chase');
      let pose = rig.follow(state, 'chase', 1 / 60, SCOOTER, () => 50);
      for (let i = 0; i < 120; i += 1) {
        pose = rig.follow(state, 'chase', 1 / 60, SCOOTER, () => 50, withWalls ? (...args) => walls.clearView(...args) : null);
      }
      return pose.distanceM;
    };
    expect(distance(false)).toBeCloseTo(6.6, 1);
    expect(distance(true)).toBeLessThan(5);
    expect(distance(true)).toBeGreaterThanOrEqual(3.4);
  });

  it('addresses the vector tile that holds a point and rejects a malformed tile index', () => {
    expect(tileAt([-8.61, 41.1455])).toEqual({ x: 7800, y: 6134 });
    expect(readTileTemplate({ tiles: ['https://example.org/{z}/{x}/{y}.pbf'] })).toContain('{z}');
    expect(() => readTileTemplate({ tiles: [] })).toThrow();
    expect(() => readTileTemplate(null)).toThrow();
  });
});

describe('landmarks', () => {
  it('has eight unique landmarks and four bonus destinations, all inside greater Porto', () => {
    expect(PORTO_LANDMARKS).toHaveLength(PORTO_LANDMARK_COUNT);
    expect(PORTO_DESTINATIONS).toHaveLength(4);
    const places = [...PORTO_LANDMARKS, ...PORTO_DESTINATIONS];
    expect(new Set(places.map((place) => place.id)).size).toBe(12);
    for (const { at, spawn } of places) {
      for (const [lng, lat] of [at, spawn]) {
        expect(lng).toBeGreaterThan(PORTO_BOUNDS.west);
        expect(lng).toBeLessThan(PORTO_BOUNDS.east);
        expect(lat).toBeGreaterThan(PORTO_BOUNDS.south);
        expect(lat).toBeLessThan(PORTO_BOUNDS.north);
      }
      expect(metersBetween(at, spawn)).toBeLessThan(200);
    }
  });

  it('finds a landmark only within range, and only once', () => {
    const { at } = getPlace('clerigos');
    const none = new Set<PortoLandmarkId>();
    expect(findDiscovery(at, none)).toBe('clerigos');
    expect(findDiscovery(travel(at, 250, DISCOVERY_RADIUS_M - 1), none)).toBe('clerigos');
    expect(findDiscovery(travel(at, 250, DISCOVERY_RADIUS_M + 1), none)).toBeNull();
    expect(findDiscovery(at, new Set<PortoLandmarkId>(['clerigos']))).toBeNull();
  });

  it('carries progress over from the first release', () => {
    expect(restoreDiscoveries(['dom-luis-lower', 'dom-luis-upper', 'ribeira', 'nonsense'])).toEqual(['dom-luis', 'ribeira']);
  });

  it('names the neighbourhood around the city', () => {
    const at = (id: Parameters<typeof getPlace>[0]): string => getDistrictName(...getPlace(id).at);
    expect(at('ribeira')).toBe('Ribeira');
    expect(at('se-porto')).toBe('Sé');
    expect(at('sao-bento')).toBe('Baixa / Aliados');
    expect(at('gaia-cellars')).toBe('Vila Nova de Gaia');
    expect(at('foz-douro')).toBe('Foz do Douro');
    expect(at('casa-da-musica')).toBe('Boavista');
    expect(at('matosinhos')).toBe('Matosinhos');
    expect(at('dragao')).toBe('Campanhã');
  });
});

describe('bridges', () => {
  const [domLuis] = BRIDGES;
  const middle: LngLat = [-8.60942, 41.13988];

  it('carries the upper deck high over the river and the lower deck near it', () => {
    const [upper, lower] = domLuis!.decks;
    expect(deckHeight(upper!, ...middle)).toBeCloseTo(67, 0);
    expect(deckHeight(lower!, ...middle)).toBeCloseTo(9, 0);
    expect(deckHeight(upper!, -8.6131, 41.1406)).toBeNull();
  });

  it('knows which houses it passes over', () => {
    const square = (at: LngLat, half: number): LngLat[] => [offsetMeters(at, -half, -half), offsetMeters(at, half, -half), offsetMeters(at, half, half), offsetMeters(at, -half, half)];
    const underUpperDeck: LngLat = [-8.60993, 41.1415];
    expect(deckOver(square(underUpperDeck, 5))).toBeCloseTo(67.4, 1);
    expect(deckOver(square(underUpperDeck, 40))).toBeCloseTo(67.4, 1);
    expect(deckOver(square(HOME, 5))).toBeNull();
  });

  it('keeps houses below the deck and off the road', () => {
    const ring: LngLat[] = [HOME, offsetMeters(HOME, 8, 0), offsetMeters(HOME, 8, 8)];
    const ground = (metres: number): HeightPatch => new HeightPatch(new Float32Array(4).fill(metres), 1, 0, 0, 1, 1);
    const house = (deckM: number | null): LocalHouse => ({ rings: [[[0, 0], [8, 0], [8, 8]]], center: [5, 3], deckM, source: makeBuilding([ring], 20) });
    expect(belowDeck(house(null), ground(60))!.source.heightM).toBe(20);
    expect(belowDeck(house(67), ground(30))!.source.heightM).toBe(20);
    expect(belowDeck(house(67), ground(50))!.source.heightM).toBeCloseTo(11, 6);
    expect(belowDeck(house(67), ground(66))).toBeNull();
  });

  it('keeps the scooter on the deck it came from', () => {
    expect(rideSurface(...middle, 67, 0)).toBeCloseTo(67, 0);
    expect(rideSurface(...middle, 9, 0)).toBeCloseTo(9, 0);
    expect(rideSurface(...HOME, 67, 71)).toBe(71);
  });

  it('has railings on the deck and none for those passing below', () => {
    const [upper] = domLuis!.decks;
    const over = travel(middle, 76, 12);
    const held = keepOnDeck(middle, over, 67)!;
    expect(held.kept).toBeLessThan(0.5);
    expect(deckHeight({ ...upper!, widthM: upper!.widthM - 2 }, ...held.at)).not.toBeNull();
    expect(keepOnDeck(middle, over, 30)).toBeNull();
    expect(keepOnDeck(HOME, over, 67)).toBeNull();
  });
});

describe('dropping in from the drone', () => {
  const street: LngLat[] = [offsetMeters(HOME, 0, -100), offsetMeters(HOME, 0, 100)];

  it('lands on the nearest street, facing the way the camera looks', () => {
    const spot = nearestRoadSpot(offsetMeters(HOME, 25, 10), 170, [street], 90)!;
    expect(metersBetween(spot.at, offsetMeters(HOME, 0, 10))).toBeLessThan(0.01);
    expect(spot.bearingDeg).toBeCloseTo(180, 6);
  });

  it('gives up when no street is near', () => {
    expect(nearestRoadSpot(offsetMeters(HOME, 200, 0), 0, [street], 90)).toBeNull();
  });
});

describe('camera', () => {
  const pose: CameraPose = { lng: HOME[0], lat: HOME[1], altitudeM: 50, distanceM: 20, pitch: 74, bearing: 350 };

  it('blends between poses, crossing north the short way', () => {
    const to: CameraPose = { ...pose, bearing: 20, distanceM: 80 };
    expect(blendPose(pose, to, 0, 1).distanceM).toBeCloseTo(20, 6);
    const half = blendPose(pose, to, 0.5, 0);
    expect(half.bearing).toBeCloseTo(5, 6);
    expect(half.distanceM).toBeCloseTo(40, 6);
    expect(blendPose(pose, to, 1, 1).distanceM).toBeCloseTo(80, 6);
  });

  it('sits behind the scooter and rises over a hill at its back', () => {
    const rig = new RideCameraRig();
    const state = createScooter(HOME, 45, 50);
    rig.snap(state, 'chase');
    const flat = rig.follow(state, 'chase', 1 / 60, SCOOTER, () => 50);
    expect(flat.bearing).toBeCloseTo(45, 6);
    let blocked = flat;
    for (let i = 0; i < 60; i += 1) blocked = rig.follow(state, 'chase', 1 / 60, SCOOTER, () => 54);
    expect(blocked.pitch).toBeLessThan(flat.pitch - 5);
    expect(eyeOf(blocked).altitudeM).toBeGreaterThan(54);
  });

  it('looks through the rider\'s own eyes, which hop and lean with the machine', () => {
    const rig = new RideCameraRig();
    const state = { ...createScooter(HOME, 90, 50), hopHeight: 0.5, lean: 0.4 };
    rig.snap(state, 'fpv');
    const pose = rig.follow(state, 'fpv', 1 / 60, SCOOTER, () => 50);
    const eye = eyeOf(pose);
    expect(eye.altitudeM).toBeCloseTo(50.5 + 1.5 * Math.cos(0.4), 3);
    // Heading east, leaning right puts the head to the south.
    expect((HOME[1] - eye.at[1]) * 111_132).toBeCloseTo(1.5 * Math.sin(0.4), 1);
    expect(pose.bearing).toBeCloseTo(90, 6);
    expect(pose.roll).toBeGreaterThan(0.2);
  });

  it('drags the ground along with the finger, whichever way the drone faces', () => {
    const over: CameraPose = { ...pose, distanceM: 400, pitch: 30, bearing: 90 };
    const pulledRight = dragDrone(over, 100, 0, 800, 52);
    // Facing east, pulling the city to the right moves the view north.
    expect(pulledRight.lat).toBeGreaterThan(HOME[1]);
    expect(pulledRight.lng).toBeCloseTo(HOME[0], 9);
    expect(metersBetween(HOME, [pulledRight.lng, pulledRight.lat])).toBeCloseTo((2 * 400 * Math.tan((26 * Math.PI) / 180) * 100) / 800, 3);
  });
});

describe('vehicle profiles', () => {
  const drive = (id: VehicleId, input: Partial<ScooterInput>, seconds: number, from = createScooter(HOME, 0, 50)): GeoScooterState => {
    const { handling } = getVehicle(id);
    let state = from;
    for (let i = 0; i < seconds * 60; i += 1) state = stepScooter(state, { ...IDLE, ...input }, 1 / 60, FLAT, null, handling);
    return state;
  };

  it.each([
    ['scooter', 64, 86],
    ['supercar', 135, 170],
    ['taxi', 105, 124],
    ['superbike', 150, 182],
    ['armored', 92, 104],
    ['police', 128, 155],
  ] as const)('%s tops out near %i km/h, and %i with boost', (id, top, boost) => {
    expect(Math.abs(kmh(drive(id, { throttle: 1 }, 40).speedMs) - top)).toBeLessThan(5);
    expect(Math.abs(kmh(drive(id, { throttle: 1, boost: true }, 40).speedMs) - boost)).toBeLessThan(6);
  });

  it('covers every vehicle in the garage', () => {
    expect(VEHICLES.map(({ id }) => id).sort()).toEqual(['armored', 'police', 'scooter', 'superbike', 'supercar', 'taxi']);
  });

  it.each(VEHICLES.map(({ id }) => id))('%s brakes to a stop, reverses and turns both ways', (id) => {
    const rolling = drive(id, { throttle: 1 }, 6);
    let state = rolling;
    let seconds = 0;
    while (state.speedMs > 0.2 && seconds < 10) {
      state = drive(id, { brake: 1 }, 0.1, state);
      seconds += 0.1;
    }
    expect(seconds).toBeLessThan(5);
    expect(drive(id, { brake: 1 }, 3, state).speedMs).toBeLessThan(-0.5);
    const right = bearingDelta(0, drive(id, { throttle: 0.5, steer: 1 }, 1.2).bearingDeg);
    const left = bearingDelta(0, drive(id, { throttle: 0.5, steer: -1 }, 1.2).bearingDeg);
    expect(right).toBeGreaterThan(5);
    expect(left).toBeCloseTo(-right, 3);
  });

  it('leans the superbike into corners and rolls cars out of them', () => {
    expect(drive('superbike', { throttle: 1, steer: 1 }, 2).lean * drive('supercar', { throttle: 1, steer: 1 }, 2).lean).toBeLessThan(0);
  });

  it('launches the superbike ahead of the armored van', () => {
    expect(drive('superbike', { throttle: 1 }, 3).distanceM).toBeGreaterThan(drive('armored', { throttle: 1 }, 3).distanceM * 1.5);
  });
});

describe('on foot', () => {
  const STILL: WalkInput = { moveX: 0, moveY: 0, viewBearing: 0, sprint: false, jump: false, armed: false };
  const walk = (input: Partial<WalkInput>, seconds: number, obstacles: Obstacles | null = null, from = createScooter(HOME, 0, 50)): GeoScooterState => {
    let state = from;
    for (let i = 0; i < Math.round(seconds * 60); i += 1) state = stepOnFoot(state, { ...STILL, ...input, jump: input.jump === true && i === 0 }, 1 / 60, FLAT, obstacles);
    return state;
  };

  it('walks, sprints, and sprints a little slower with a weapon out', () => {
    expect(walk({ moveY: 1 }, 2).speedMs).toBeCloseTo(WALK_SPEED_MS, 1);
    expect(walk({ moveY: 1, sprint: true }, 2).speedMs).toBeCloseTo(SPRINT_SPEED_MS, 1);
    expect(walk({ moveY: 1, sprint: true, armed: true }, 2).speedMs).toBeCloseTo(ARMED_SPRINT_SPEED_MS, 1);
    expect(walk({}, 1, null, walk({ moveY: 1, sprint: true }, 2)).speedMs).toBe(0);
  });

  it('moves relative to the camera', () => {
    const east = walk({ moveX: 1 }, 3);
    expect(Math.abs(bearingDelta(bearingBetween(HOME, position(east)), 90))).toBeLessThan(12);
    const towards = walk({ moveY: -1, viewBearing: 90 }, 3);
    expect(Math.abs(bearingDelta(towards.bearingDeg, 270))).toBeLessThan(2);
  });

  it('jumps once and lands', () => {
    expect(walk({ jump: true }, 0.25).hopHeight).toBeGreaterThan(0.4);
    expect(walk({ jump: true }, 2).hopHeight).toBe(0);
  });

  it('slides along a house instead of walking through it', () => {
    const walls = new WallMap();
    const corners = ([[-20, 5], [20, 5], [20, 15], [-20, 15]] as const).map(([e, n]) => offsetMeters(HOME, e, n));
    const house = makeBuilding([corners], 10, 0);
    if (!house) throw new Error('test house rejected');
    walls.add([house]);
    const slide: Obstacles = (from, to, above, clearanceM) => walls.slide(from, to, above - 50, clearanceM);
    const end = walk({ moveX: 1, moveY: 1, sprint: true }, 2, slide);
    const north = (end.lat - HOME[1]) * 111_132;
    expect(north).toBeLessThan(5);
    expect(north).toBeGreaterThan(3);
    expect(end.lng).toBeGreaterThan(HOME[0] + 0.00002);
  });
});

describe('terrain', () => {
  const px = (r: number, g: number, b: number): number[] => [r, g, b, 255];
  const at = (i: number, j: number): LngLat => {
    // Invert the projection by bisection, so the test does not repeat the formula under test.
    let [west, east, north, south] = [-9, -8, 41.5, 40.8];
    for (let k = 0; k < 60; k += 1) {
      const middle: LngLat = [(west + east) / 2, (north + south) / 2];
      const [x, y] = lngLatToDemPixel(middle);
      if (x < i) west = middle[0];
      else east = middle[0];
      if (y < j) north = middle[1];
      else south = middle[1];
    }
    return [(west + east) / 2, (north + south) / 2];
  };
  const [tx, ty] = lngLatToDemPixel(HOME).map((v) => Math.floor(v / DEM_TILE_PX)) as [number, number];
  const filled = (height: (i: number, j: number) => number): Float32Array => Float32Array.from({ length: DEM_TILE_PX ** 2 }, (_, k) => height(k % DEM_TILE_PX, Math.floor(k / DEM_TILE_PX)));

  it('decodes Terrarium colours into metres', () => {
    const heights = decodeTerrarium([...px(128, 0, 0), ...px(128, 80, 128), ...px(127, 246, 0), ...px(0, 0, 0)]);
    expect([...heights]).toEqual([0, 80.5, -10, -32768]);
  });

  it('interpolates between four samples and stops at the edges', () => {
    const grid = [0, 10, 20, 30];
    expect(bilinear(grid, 2, 2, 0.5, 0.5)).toBe(15);
    expect(bilinear(grid, 2, 2, 1, 0)).toBe(10);
    expect(bilinear(grid, 2, 2, 0.25, 1)).toBe(22.5);
    expect(bilinear(grid, 2, 2, -4, 9)).toBe(20);
  });

  it('is a slope where the data is a slope, everywhere inside the tile', () => {
    const dem = new DemLoader(() => new Promise(() => undefined));
    dem.insert(tx, ty, filled((i) => 20 + i * 0.5));
    for (const [i, j] of [[40, 40], [40.25, 90.5], [180.75, 13.1]] as const) {
      // Pixel centres sit half a pixel past their corners.
      expect(dem.sampleElevation(...at(tx * DEM_TILE_PX + i, ty * DEM_TILE_PX + j))).toBeCloseTo(20 + (i - 0.5) * 0.5, 2);
    }
    const [east, up, north] = dem.sampleNormal(...at(tx * DEM_TILE_PX + 100, ty * DEM_TILE_PX + 100));
    expect(east).toBeLessThan(-0.04);
    expect(up).toBeGreaterThan(0.99);
    expect(north).toBeCloseTo(0, 6);
  });

  it('never dips below the quays, however noisy the sea floor is', () => {
    const dem = new DemLoader(() => new Promise(() => undefined));
    dem.insert(tx, ty, filled((i, j) => ((i + j) % 2 === 0 ? -14 : 2)));
    for (let k = 10; k < 240; k += 23) expect(dem.sampleElevation(...at(tx * DEM_TILE_PX + k, ty * DEM_TILE_PX + k))).toBeCloseTo(LAND_FLOOR_M, 5);
  });

  it('slices off 20 m rooftops and keeps the valley they stand in', () => {
    const size = 48;
    const side = size + 2 * BARE_EARTH_MARGIN;
    /** A valley 60 m deep across the square, with sides as steep as Porto's: 8 %. */
    const valley = (x: number, y: number): number => 40 + Math.abs(x - side / 2) * 0.575 + y * 0.1;
    const smoothest = bareEarth(Float32Array.from({ length: side * side }, (_, k) => valley((k % side) + 0.5, Math.floor(k / side) + 0.5)), size);
    // City blocks 45 m across with 15 m streets between them, and a lone 20 m spike in every other street.
    const roof = (x: number, y: number): boolean => (x % 8 < 6 && y % 8 < 6) || (x % 16 === 7 && y % 16 === 7);
    const raw = Float32Array.from({ length: side * side }, (_, k) => valley((k % side) + 0.5, Math.floor(k / side) + 0.5) + (roof(k % side, Math.floor(k / side)) ? 20 : 0));
    const earth = bareEarth(raw, size);
    let [off, roughest] = [0, 0];
    const at = (i: number, j: number): number => earth[j * (size + 1) + i]!;
    for (let j = 0; j <= size; j += 1) {
      for (let i = 0; i <= size; i += 1) {
        off = Math.max(off, Math.abs(at(i, j) - smoothest[j * (size + 1) + i]!));
        if (i > 0) roughest = Math.max(roughest, Math.abs(at(i, j) - at(i - 1, j)) / 7.19);
      }
    }
    // Of 20 m of roofs less than half a metre is left, and no slope is steeper than the valley's own.
    expect(off).toBeLessThan(0.5);
    expect(roughest).toBeLessThan(0.085);
    // The valley itself: still there, and still as deep. Only its sharp bottom is rounded.
    const [bottom, rim] = [at(size / 2, size / 2), at(size, size / 2)];
    expect(rim - bottom).toBeGreaterThan(size / 2 * 0.575 * 0.6);
    expect(at(size, 4) - at(size - 8, 4)).toBeCloseTo(8 * 0.575, 0);
  });

  it('runs on across the seams between tiles', () => {
    const dem = new DemLoader(() => new Promise(() => undefined));
    const hill = (i: number, j: number): number => 60 + 25 * Math.sin(i / 60) * Math.cos(j / 75);
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) dem.insert(tx + dx, ty + dy, filled((i, j) => hill(i + dx * DEM_TILE_PX, j + dy * DEM_TILE_PX) + ((i + j) % 9 === 0 ? 14 : 0)));
    const height = (i: number, j: number): number => dem.sampleElevation(...at(tx * DEM_TILE_PX + i, ty * DEM_TILE_PX + j))!;
    for (const j of [20, 128, 236]) expect(Math.abs(height(-0.01, j) - height(0.01, j))).toBeLessThan(0.02);
  });

  it('answers null in flight, asks for each tile once, and then knows', async () => {
    const asked: string[] = [];
    let arrived = 0;
    const dem = new DemLoader(
      (x, y) => {
        asked.push(`${x}/${y}`);
        return Promise.resolve(filled(() => 73));
      },
      () => (arrived += 1),
    );
    const spot = at(tx * DEM_TILE_PX + 128, ty * DEM_TILE_PX + 128);
    expect(dem.sampleElevation(...spot)).toBeNull();
    expect(dem.sampleElevation(...spot)).toBeNull();
    expect(dem.sampleNormal(...spot)).toEqual([0, 1, 0]);
    await Promise.resolve();
    await Promise.resolve();
    expect(dem.sampleElevation(...spot)).toBeCloseTo(73, 6);
    expect(asked).toEqual([`${tx}/${ty}`]);
    expect(arrived).toBe(1);
  });
});

describe('the river', () => {
  const ring = (points: readonly (readonly [number, number])[]): LngLat[] => points.map(([e, n]) => offsetMeters(HOME, e, n));
  /** Water 200 m wide from 20 m north of HOME, with a 20 m island in it. */
  const river = (reversed = false): WaterMap => {
    const outline = ring([[-300, 20], [300, 20], [300, 220], [-300, 220]]);
    const island = ring([[-10, 100], [10, 100], [10, 120], [-10, 120]]);
    const water = new WaterMap();
    water.set('river', [[reversed ? [...outline].reverse() : outline, island]]);
    return water;
  };
  const north = ([, lat]: LngLat): number => (lat - HOME[1]) * 111_132;

  it('knows water from land and from the islands in it', () => {
    const water = river();
    expect(water.contains(offsetMeters(HOME, 0, 60))).toBe(true);
    expect(water.contains(HOME)).toBe(false);
    expect(water.contains(offsetMeters(HOME, 0, 110))).toBe(false);
    water.delete('river');
    expect(water.contains(offsetMeters(HOME, 0, 60))).toBe(false);
  });

  it.each([false, true])('stops everyone at the quay (outline drawn backwards: %s)', (reversed) => {
    const water = river(reversed);
    const quay: Obstacles = (from, to, _elevationM, clearanceM) => water.slide(from, to, 0, clearanceM);
    const ridden = ride(createScooter(HOME, 0, 5), { throttle: 1, boost: true }, 6, () => 5, quay);
    expect(north(position(ridden))).toBeGreaterThan(17);
    expect(north(position(ridden))).toBeLessThan(20);
    // Met at an angle, the shore turns the ride along it.
    const along = ride(createScooter(HOME, 60, 5), { throttle: 1 }, 6, () => 5, quay);
    expect(north(position(along))).toBeLessThan(20);
    expect((along.lng - HOME[0]) * 83_000).toBeGreaterThan(30);
  });

  it('lets a bridge pass overhead', () => {
    expect(river().slide(HOME, offsetMeters(HOME, 0, 60), 0).kept).toBeLessThan(1);
    expect(river().slide(HOME, offsetMeters(HOME, 0, 60), 9).kept).toBe(1);
  });

  it('brings anyone set down in the water ashore', () => {
    const water = river();
    const spot = water.ashore(offsetMeters(HOME, 60, 40), 200)!;
    expect(water.contains(spot)).toBe(false);
    expect(metersBetween(spot, offsetMeters(HOME, 60, 40))).toBeLessThan(30);
    expect(water.ashore(HOME, 200)).toBe(HOME);
    expect(water.ashore(offsetMeters(HOME, 150, 120), 30)).toBeNull();
  });
});

describe('find my street', () => {
  const street = (name: string, at: LngLat = HOME): SearchEntry => ({ name, at, place: null });
  const streets = [street('Rua de Santa Catarina'), street('Rua das Flores'), street('Travessa das Flores'), street('Avenida da Boavista'), street('Rua do Doutor António Granjo'), street('Praça da República')];
  const names = (query: string, entries: Iterable<SearchEntry> = streets): string[] => searchLocal(query, entries).map(({ name }) => name);

  it('ignores accents, case, abbreviations and house numbers', () => {
    expect(simplify('  R. do Dr. ANTÓNIO  Granjo ')).toBe('rua do doutor antonio granjo');
    expect(names('praca republica')).toEqual(['Praça da República']);
    expect(names('Av. Boavista 1277, Porto')).toEqual(['Avenida da Boavista']);
    expect(names('r dr antonio')).toEqual(['Rua do Doutor António Granjo']);
  });

  it('puts the closest name first and asks for two letters', () => {
    expect(names('rua das flores')).toEqual(['Rua das Flores']);
    expect(names('flores')).toHaveLength(2);
    expect(names('f')).toEqual([]);
    expect(names('oxford street')).toEqual([]);
    expect(searchLocal('ribeira', [...streets, street('Rua da Ribeira Velha'), ...PLACE_ENTRIES])[0]!.place).toBe('ribeira');
  });

  it('prefers the street in the middle of town among namesakes, little words or not', () => {
    const far = street('Rua Santa Catarina', offsetMeters(HOME, -6000, 4000));
    expect(searchLocal('rua sta catarina', [far, ...streets]).map(({ name }) => name)).toEqual(['Rua de Santa Catarina', 'Rua Santa Catarina']);
  });

  it('lists one street once, and namesakes across town separately', () => {
    const pieces = [HOME, offsetMeters(HOME, 90, 0), offsetMeters(HOME, 0, 3000)].map((at) => street('Rua Nova', at));
    expect(names('rua nova', pieces)).toHaveLength(2);
    expect(names('rua', Array.from({ length: 40 }, (_, i) => street(`Rua ${i} de Maio`)))).toHaveLength(6);
  });

  it('places a loaded street at the middle of its line', () => {
    const path = [HOME, offsetMeters(HOME, 50, 0), offsetMeters(HOME, 100, 0)];
    expect(streetEntries([{ name: 'Rua X', path }])[0]).toEqual({ name: 'Rua X', at: path[1], place: null });
  });

  it('accepts addresses inside Greater Porto only', () => {
    expect(inGreaterPorto(HOME)).toBe(true);
    expect(inGreaterPorto([-9.14, 38.72])).toBe(false);
    const rows = [
      { lon: '-8.6149', lat: '41.1431', display_name: '123, Rua das Flores, Baixa, Porto, 4050-265, Portugal' },
      { lon: '-9.14', lat: '38.72', display_name: 'Rua das Flores, Lisboa, Portugal' },
      { lon: 'x', lat: '41.1', display_name: 'Broken' },
      { lon: '-8.61', lat: '41.15' },
      null,
    ];
    expect(parseAddresses(rows)).toEqual([{ name: 'Rua das Flores 123', detail: 'Baixa, Porto, 4050-265', at: [-8.6149, 41.1431], place: null }]);
    expect(parseAddresses({ error: 'busy' })).toEqual([]);
  });

  it('asks the geocoder for Greater Porto only, and reports failures', async () => {
    let asked = '';
    const reply = (body: string, status = 200): typeof fetch => (input) => {
      asked = String(input);
      return Promise.resolve(new Response(body, { status }));
    };
    const { signal } = new AbortController();
    await expect(searchAddresses('Rua das Flores 1 & 2', signal, reply('[]'))).resolves.toEqual([]);
    const { searchParams } = new URL(asked);
    expect(searchParams.get('q')).toBe('Rua das Flores 1 & 2');
    expect(searchParams.get('bounded')).toBe('1');
    const [west, north, east, south] = searchParams.get('viewbox')!.split(',').map(Number);
    expect([west, south]).toEqual([PORTO_BOUNDS.west, PORTO_BOUNDS.south]);
    expect([east, north]).toEqual([PORTO_BOUNDS.east, PORTO_BOUNDS.north]);
    await expect(searchAddresses('x', signal, reply('', 503))).rejects.toThrow('503');
  });
});

describe('the banks of the Douro', () => {
  it('are a cliff under Fontainhas and a low town at Ribeira', () => {
    const [fontainhas, ribeira] = [sheerness(-8.603), sheerness(-8.6131)];
    expect([fontainhas, ribeira]).toEqual([1, 0]);
    // The river road lies low under both; a hundred metres from the water one side is up on its cliff already.
    for (const sheer of [0, 1]) expect(bankCeiling(40, sheer)).toBeLessThan(6);
    expect(bankCeiling(85, ribeira)).toBeLessThan(15);
    expect(bankCeiling(85, fontainhas)).toBeGreaterThan(60);
  });

  it('let Rua de São João climb from the river to Largo de São Domingos without a wall in it', () => {
    const climb: [number, number][] = [[-8.61316, 41.14091], [-8.61344, 41.14142], [-8.61397, 41.1424], [-8.61415, 41.14274]];
    const levels = climb.map((at) => valleyCeiling(...at));
    levels.slice(1).forEach((level, i) => {
      const [a, b] = [climb[i]!, climb[i + 1]!];
      const run = Math.hypot((b[0] - a[0]) * 83_830, (b[1] - a[1]) * 111_132);
      expect(level).toBeGreaterThan(levels[i]!);
      expect((level - levels[i]!) / run).toBeLessThan(0.16);
    });
    expect(valleyCeiling(-8.6055, 41.147)).toBe(Infinity);
  });
});

describe('streets on a hillside', () => {
  /** Falls 18 % to the east and 9 % to the south, with roof-sized bumps left in it. */
  const hillside: Ground = { at: (x, z) => 90 - x * 0.18 - z * 0.09 + Math.sin(x / 9) * 0.8 + Math.cos(z / 11) * 0.8, normal: () => [0, 1, 0] };
  const street = (points: Point[], halfM = 4): LocalStreet => ({ points, kind: 'minor', halfM, sidewalkM: 2.4, oneway: false, cobbled: false });
  const rect = { x0: 0, z0: 0, x1: 200, z1: 200 };
  const graded = (streets: LocalStreet[]) => {
    const profiles = gradeStreets(streets, hillside, { x0: -500, z0: -500, x1: 700, z1: 700 });
    return { profiles, ground: gradeGround(streets, profiles, rect, 160, hillside) };
  };

  it('are level from wall to wall, though the hill is not', () => {
    const { ground } = graded([street([[100, -40], [100, 240]])]);
    for (let z = 10; z < 190; z += 7) {
      const across = [-6.2, -4, -2, 0, 2, 4, 6.2].map((x) => ground.at(100 + x, z));
      expect(Math.max(...across) - Math.min(...across)).toBeLessThan(0.06);
      // The same strip of bare hill drops by more than two metres.
      expect(hillside.at(93.8, z) - hillside.at(106.2, z)).toBeGreaterThan(1.4);
    }
  });

  it('climb evenly, without the bumps', () => {
    const { ground } = graded([street([[-40, 100], [240, 100]])]);
    const slopes = Array.from({ length: 34 }, (_, i) => (ground.at(16 + i * 5, 100) - ground.at(11 + i * 5, 100)) / 5);
    expect(Math.max(...slopes.map(Math.abs))).toBeLessThan(0.22);
    expect(Math.max(...slopes.slice(1).map((slope, i) => Math.abs(slope - slopes[i]!)))).toBeLessThan(0.05);
  });

  it('meet at one height', () => {
    const { profiles, ground } = graded([street([[-40, 100], [100, 100], [240, 100]]), street([[100, -40], [100, 100], [100, 240]], 3)]);
    const [along, down] = profiles.map(({ points, levels }) => levels[points.findIndex(([x, z]) => x === 100 && z === 100)]!);
    expect(along).toBe(down);
    // The four corners of the junction lie flatter than the hill they were cut from, for all that both streets climb.
    const spread = (surface: Ground): number => {
      const corners = [[96, 96], [104, 96], [96, 104], [104, 104]].map(([x, z]) => surface.at(x!, z!));
      return Math.max(...corners) - Math.min(...corners);
    };
    expect(spread(ground)).toBeLessThan(spread(hillside) * 0.6);
  });

  it('meet at one height where the map forgot to join them', () => {
    // A lane runs into the side of a steep street between two of its points, as at Largo do Actor Dias.
    const { profiles, ground } = graded([street([[-40, 100], [240, 100]], 3), street([[103, 101], [103, 240]], 3)]);
    const levelOn = (id: number, x: number, z: number): number => profiles[id]!.levels[profiles[id]!.points.findIndex((p) => p[0] === x && p[1] === z)]!;
    expect(levelOn(0, 103, 101)).toBe(levelOn(1, 103, 101));
    for (let z = 100; z < 130; z += 3) expect(Math.abs(ground.at(103, z + 3) - ground.at(103, z)) / 3).toBeLessThan(0.2);
  });

  it('take the lanes and steps of people on foot down with them', () => {
    const road = street([[-40, 100], [240, 100]], 3);
    const lines = levelled({ streets: [road], paths: [{ points: [[103, 101], [103, 240]], halfM: 2.75, old: true, steps: false }] });
    const ground = gradeGround(lines, gradeStreets(lines, hillside, { x0: -500, z0: -500, x1: 700, z1: 700 }), rect, 160, hillside);
    for (let z = 100; z < 180; z += 3) {
      expect(Math.abs(ground.at(103, z + 3) - ground.at(103, z)) / 3).toBeLessThan(0.2);
      if (z > 112) expect(Math.abs(ground.at(101, z) - ground.at(105, z))).toBeLessThan(0.15);
    }
  });

  it('do not fold where two of them run side by side', () => {
    // Two carriageways that overlap, one of which starts off well below the other.
    const steep: Ground = { at: (x, z) => 60 - x * 0.1 - z * 0.6, normal: () => [0, 1, 0] };
    const pair = [street([[-40, 98], [240, 98]], 3), street([[-40, 102.5], [240, 102.5]], 3)];
    const ground = gradeGround(pair, gradeStreets(pair, steep, { x0: -500, z0: -500, x1: 700, z1: 700 }), rect, 160, steep);
    for (let x = 20; x < 180; x += 20) expect(Math.abs(ground.at(x, 98) - ground.at(x, 102.5))).toBeLessThan(1);
  });

  it('give way to the open hill within the shoulder', () => {
    const { ground } = graded([street([[100, -40], [100, 240]])]);
    const edge = 100 + 4 + 2.4 + SHOULDER_M;
    expect(ground.at(edge + 2.5, 100)).toBeCloseTo(hillside.at(edge + 2.5, 100), 1);
  });

  it('carry kerbs and pavements that wheels and feet can read', () => {
    expect(liftAt(-2, -4, 9)).toBe(ROAD_LIFT_M);
    expect(liftAt(1, -1.4, 9)).toBeCloseTo(SIDEWALK_LIFT_M, 6);
    expect(liftAt(8, 5, -0.5)).toBe(PATH_LIFT_M);
    expect(liftAt(8, 5, 5)).toBe(0);
    // One field for both: a road 4 m either side of the middle of a 40 m square, pavement for 2 m past it.
    const cells = 40;
    const field = (value: (x: number) => number): Int16Array => Int16Array.from({ length: (cells + 1) ** 2 }, (_, k) => value(Math.abs((k % (cells + 1)) - 20)) * 100);
    const map = new SurfaceMap();
    map.set('a', HOME, { x0: 0, z0: 0, x1: 40, z1: 40 }, { cells, ground: new Float32Array((cells + 1) ** 2).fill(30), road: field((x) => x - 4), walk: field((x) => x - 6), path: field(() => 50) });
    const height = (x: number): number | null => map.at(...offsetMeters(HOME, x, -20));
    expect(height(20)).toBeCloseTo(30 + ROAD_LIFT_M, 4);
    expect(height(25)).toBeCloseTo(30 + SIDEWALK_LIFT_M, 4);
    expect(height(35)).toBeCloseTo(30, 4);
    expect(height(60)).toBeNull();
  });
});

describe('wheels on the ground', () => {
  /** 12 % downhill to the north with crests, dips and a camber: worse than any street in Porto. */
  const rough: GroundSampler = (lng, lat) => {
    const north = (lat - HOME[1]) * 111_132;
    const east = (lng - HOME[0]) * 83_800;
    return 200 - north * 0.12 + Math.sin(north / 14) * 0.9 + east * 0.06;
  };
  const wheelsOf = (id: VehicleId, state: GeoScooterState): number[] => {
    const { halfBaseM, halfTrackM } = getVehicle(id).handling;
    return [1, -1].flatMap((f) =>
      [1, -1].map((w) => {
        const spot = travel(travel(position(state), state.bearingDeg, f * halfBaseM), state.bearingDeg + 90, w * halfTrackM);
        return state.elevationM + f * halfBaseM * state.grade - w * halfTrackM * Math.tan(state.camber) - rough(...spot, 0)!;
      }),
    );
  };

  it.each(['supercar', 'superbike', 'armored', 'scooter'] as const)('hold a %s up at 170 km/h, uphill and down', (id) => {
    const { handling } = getVehicle(id);
    for (const bearing of [0, 180, 35]) {
      let state = createScooter(HOME, bearing, rough(...HOME, 0)!);
      let [below, gap] = [0, 0];
      state = { ...state, speedMs: 170 / 3.6 };
      for (let i = 0; i < 5 * 60; i += 1) {
        state = { ...stepScooter(state, { ...IDLE, throttle: 1, boost: true }, 1 / 60, rough, null, handling), speedMs: 170 / 3.6 };
        below = Math.min(below, state.elevationM - rough(...position(state), 0)!);
        // A moment to find its feet, then every wheel within a tyre's give of the asphalt.
        if (i > 20) gap = Math.max(gap, ...wheelsOf(id, state).map(Math.abs));
      }
      expect(below).toBeGreaterThanOrEqual(-1e-9);
      expect(gap).toBeLessThan(0.14);
    }
  });

  it('pitch and roll the body with the street', () => {
    const across: GroundSampler = (lng) => 50 - (lng - HOME[0]) * 83_800 * 0.1;
    const { handling } = getVehicle('taxi');
    let level = createScooter(HOME, 0, 50);
    for (let i = 0; i < 60; i += 1) level = stepScooter(level, IDLE, 1 / 60, across, null, handling);
    expect(level.camber).toBeCloseTo(Math.atan(0.1), 2);
    expect(level.grade).toBeCloseTo(0, 3);
  });

  it('stay above a surface that rises overnight', () => {
    const state = stepScooter(createScooter(HOME, 0, 40), IDLE, 1 / 60, FLAT);
    expect(state.elevationM).toBeGreaterThanOrEqual(50);
  });
});

describe('trees and posts', () => {
  const row = (...values: number[]): Float32Array => Float32Array.from(values);
  /** One of each, 40 m north of HOME and well apart. Chunks count metres east and south. */
  const poles = polesOf({ trees: row(0, 0, -40, 7, 1, 0), lamps: row(60, 0, -40, 0, 0), signals: row(120, 0, -40, 0, 0, 0, 0), posts: row(180, 0, -40, 0) }, HOME);
  const walls = new WallMap();
  walls.addPoles(poles, 'chunk');
  const solid: Obstacles = (from, to, _height, clearanceM) => walls.slide(from, to, 0, clearanceM);

  it('are as stout as they look', () => {
    expect(poles.map(({ kind, radiusM }) => [kind, radiusM])).toEqual([['tree', TRUNK_M], ['lamp', LAMP_POST_M], ['signal', LAMP_POST_M], ['post', NAME_POST_M]]);
    expect([TRUNK_M, LAMP_POST_M, NAME_POST_M]).toEqual([0.48, 0.24, 0.16]);
  });

  it.each(VEHICLES.map(({ id }) => id))('stop a %s dead at full speed', (id) => {
    const { handling } = getVehicle(id);
    for (const { at, kind, radiusM } of poles) {
      let state = { ...createScooter(travel(at, 180, 34), 0, 50), speedMs: handling.boostSpeedMs };
      let closest = Infinity;
      const crashes: GeoScooterState['impact'][] = [];
      for (let i = 0; i < 240; i += 1) {
        state = stepScooter(state, { ...IDLE, throttle: 1, boost: true }, 1 / 60, FLAT, solid, handling);
        // Bumper to bark: the nose is as solid as the middle.
        for (const ahead of [handling.reachM, 0, -handling.reachM]) closest = Math.min(closest, metersBetween(travel(position(state), state.bearingDeg, ahead), at));
        if (state.impact) crashes.push(state.impact);
      }
      expect(closest).toBeGreaterThan(radiusM + handling.clearanceM - 0.02);
      expect(crashes[0]).toMatchObject({ kind });
      expect(crashes[0]!.speedMs).toBeGreaterThan(handling.topSpeedMs * 0.8);
      // Thrown back the way it came.
      expect(crashes[0]!.normal[1]).toBeCloseTo(-1, 1);
    }
  });

  it('stop a car even in one enormous step', () => {
    const [tree] = poles;
    const { at, kept, hit } = walls.slide(HOME, travel(HOME, 0, 80), 0, 0.9);
    expect(metersBetween(HOME, at)).toBeLessThan(40 - TRUNK_M - 0.89);
    expect(kept).toBeLessThan(0.75);
    expect(hit!.kind).toBe(tree!.kind);
  });

  it('turn a glancing blow aside and let it run on', () => {
    const { handling } = getVehicle('taxi');
    let state = { ...createScooter(offsetMeters(HOME, 1.25, 20), 0, 50), speedMs: 14 };
    for (let i = 0; i < 150; i += 1) state = stepScooter(state, { ...IDLE, throttle: 1 }, 1 / 60, FLAT, solid, handling);
    const north = (state.lat - HOME[1]) * 111_132;
    const east = (state.lng - HOME[0]) * 83_800;
    expect(north).toBeGreaterThan(44);
    expect(east).toBeGreaterThan(TRUNK_M + handling.clearanceM - 0.02);
    expect(state.speedMs).toBeGreaterThan(4);
  });

  it('stop people as well, but not whoever flies over them', () => {
    expect(walls.slide(HOME, travel(HOME, 0, 80), 0, 0.32).kept).toBeLessThan(1);
    expect(walls.slide(HOME, travel(HOME, 0, 80), 12, 0.32).kept).toBe(1);
  });

  it('go when their chunk goes', () => {
    const map = new WallMap();
    map.addPoles(poles, 'chunk');
    map.remove('chunk');
    expect(map.slide(HOME, travel(HOME, 0, 80), 0, 0.9).kept).toBe(1);
  });
});
