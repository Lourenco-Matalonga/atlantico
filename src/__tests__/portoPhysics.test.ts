import { describe, expect, it } from 'vitest';
import { BRIDGES, deckHeight, rideSurface } from '../games/porto/bridges';
import { makeBuilding, signedArea, tileAt } from '../games/porto/buildingTiles';
import { RideCameraRig, blendPose, distanceForZoom, zoomForDistance, type CameraPose } from '../games/porto/cameraRig';
import { readTileTemplate } from '../games/porto/cityBlocks';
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
import { nearestRoadSpot } from '../games/porto/roads';
import type { LngLat, PortoLandmarkId, VehicleId } from '../games/porto/types';
import { VEHICLES, getVehicle } from '../games/porto/vehicles';
import { WallMap } from '../games/porto/walls';
import { PORTO_LANDMARK_COUNT } from '../shared/types';

const HOME: LngLat = [-8.62, 41.15];
const IDLE: ScooterInput = { throttle: 0, brake: 0, steer: 0, boost: false, hop: false };
const FLAT: GroundSampler = () => 50;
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

  it('measures how far the camera can see', () => {
    const far = travel(HOME, 0, 60);
    expect(wallsOf(box(12)).clearView(HOME, far, 1.6, 6)).toBeCloseTo(30, 1);
    expect(wallsOf(box(3)).clearView(HOME, far, 5, 20)).toBeCloseTo(60, 6);
    expect(new WallMap().clearView(HOME, far, 1.6, 6)).toBeCloseTo(60, 6);
  });

  it('pulls the chase camera in front of a wall behind the scooter', () => {
    const walls = wallsOf(box(12));
    // Ride away from the house, 8 m in front of it.
    const state = createScooter(offsetMeters(HOME, 0, 22), 180, 50);
    const distance = (withWalls: boolean): number => {
      const rig = new RideCameraRig();
      rig.snap(state, 'chase');
      let pose = rig.follow(state, 'chase', 1 / 60, 1, () => 50);
      for (let i = 0; i < 120; i += 1) {
        pose = rig.follow(state, 'chase', 1 / 60, 1, () => 50, withWalls ? (...args) => walls.clearView(...args) : null);
      }
      return pose.distanceM;
    };
    expect(distance(false)).toBeCloseTo(20, 1);
    expect(distance(true)).toBeLessThan(13);
    expect(distance(true)).toBeGreaterThanOrEqual(7);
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

  it('keeps the scooter on the deck it came from', () => {
    expect(rideSurface(...middle, 67, 0)).toBeCloseTo(67, 0);
    expect(rideSurface(...middle, 9, 0)).toBeCloseTo(9, 0);
    expect(rideSurface(...HOME, 67, 71)).toBe(71);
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

  it('converts eye distance to map zoom and back', () => {
    for (const distance of [8, 27, 135, 900]) {
      expect(distanceForZoom(zoomForDistance(distance, 41.15, 800, 50), 41.15, 800, 50)).toBeCloseTo(distance, 6);
    }
    expect(zoomForDistance(20, 41.15, 800, 50) - zoomForDistance(40, 41.15, 800, 50)).toBeCloseTo(1, 9);
  });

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
    const flat = rig.follow(state, 'chase', 1 / 60, 1.25, () => 62.5);
    expect(flat.bearing).toBeCloseTo(45, 6);
    let blocked = flat;
    for (let i = 0; i < 60; i += 1) blocked = rig.follow(state, 'chase', 1 / 60, 1.25, () => 72);
    expect(blocked.pitch).toBeLessThan(flat.pitch - 5);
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
