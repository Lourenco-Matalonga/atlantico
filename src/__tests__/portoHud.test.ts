import { describe, expect, it } from 'vitest';
import { DoubleSide, Vector3 } from 'three';
import { bearingDelta, createScooter, metersBetween, offsetMeters, shownKmh, travel } from '../games/porto/geoPhysics';
import {
  RADAR_FAR_M,
  RADAR_NEAR_M,
  RADAR_WIDENS_KMH,
  RADAR_WIDEST_KMH,
  arrowTurn,
  blipTone,
  clampToRim,
  northMark,
  project,
  radarRange,
  ringRadius,
  roadStroke,
  type RadarView,
} from '../games/porto/minimap';
import { Skidmarks } from '../games/porto/effects';
import { namedStreetAt, nextMapStatus } from '../games/porto/osmTileStream';
import { Sandbox } from '../games/porto/sandbox';
import { SEARCH_LIMIT, dedupeHits, searchLocal, simplify, type SearchEntry, type SearchHit } from '../games/porto/streetSearch';
import type { LngLat, MapStatus } from '../games/porto/types';
import { WallMap, type Pole } from '../games/porto/walls';
import { DEFAULT_LOOK } from '../games/porto/wardrobe';
import { positionOf } from '../games/porto/world';

const HOME: LngLat = [-8.6146, 41.1432];

/** The same dice on every run. */
function dice(seed = 11): () => number {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

const view = (headingDeg = 0, rangeM = 150, radiusPx = 90): RadarView => ({ at: HOME, headingDeg, rangeM, radiusPx });

describe('the radar: where the city lands on the dial', () => {
  it('puts the player in the middle and what is ahead straight up, whichever way the view faces', () => {
    const roll = dice();
    for (let i = 0; i < 300; i += 1) {
      const heading = roll() * 720 - 360;
      const metres = 5 + roll() * 140;
      const radar = view(heading);
      const centre = project(radar, HOME);
      expect(Math.hypot(centre.x, centre.y)).toBeCloseTo(0, 6);
      const ahead = project(radar, travel(HOME, heading, metres));
      expect(ahead.x).toBeCloseTo(0, 1);
      expect(ahead.y).toBeCloseTo(-(metres / 150) * 90, 1);
      const right = project(radar, travel(HOME, heading + 90, metres));
      expect(right.x).toBeCloseTo((metres / 150) * 90, 1);
      expect(right.y).toBeCloseTo(0, 1);
    }
  });

  it('keeps distances true: metres on the street are the same share of the dial in every direction', () => {
    const roll = dice(3);
    for (let i = 0; i < 300; i += 1) {
      const radar = view(roll() * 360, 150 + roll() * 190, 40 + roll() * 60);
      const point = offsetMeters(HOME, (roll() - 0.5) * 500, (roll() - 0.5) * 500);
      const { x, y } = project(radar, point);
      expect(Math.hypot(x, y)).toBeCloseTo((metersBetween(HOME, point) / radar.rangeM) * radar.radiusPx, 0);
    }
  });

  it('holds anything beyond the rim on the rim, in its own direction, and leaves the rest alone', () => {
    const roll = dice(5);
    for (let i = 0; i < 400; i += 1) {
      const radar = view(roll() * 360, 150, 90);
      const inset = roll() * 12;
      const bearing = roll() * 360;
      const metres = roll() * 900;
      const point = travel(HOME, bearing, metres);
      const raw = project(radar, point);
      const held = clampToRim(radar, point, inset);
      const reach = 90 - inset;
      expect(Number.isFinite(held.x) && Number.isFinite(held.y)).toBe(true);
      expect(Math.hypot(held.x, held.y)).toBeLessThanOrEqual(reach + 1e-6);
      if (Math.hypot(raw.x, raw.y) <= reach) {
        expect(held.clamped).toBe(false);
        expect(held.x).toBeCloseTo(raw.x, 9);
        expect(held.y).toBeCloseTo(raw.y, 9);
      } else {
        expect(held.clamped).toBe(true);
        expect(Math.hypot(held.x, held.y)).toBeCloseTo(reach, 6);
        // Same direction: the two are parallel and point the same way.
        expect(held.x * raw.y - held.y * raw.x).toBeCloseTo(0, 3);
        expect(held.x * raw.x + held.y * raw.y).toBeGreaterThan(0);
      }
    }
  });

  it('does not lose a blip that sits exactly on the player', () => {
    const held = clampToRim(view(40), HOME, 8);
    expect(held).toEqual({ x: expect.closeTo(0, 9), y: expect.closeTo(0, 9), clamped: false });
  });

  it('shows the same patch of city up to 80 km/h, then widens steadily and stops', () => {
    for (let kmh = 0; kmh <= RADAR_WIDENS_KMH; kmh += 5) expect(radarRange(kmh)).toBe(RADAR_NEAR_M);
    let before = radarRange(RADAR_WIDENS_KMH);
    for (let kmh = RADAR_WIDENS_KMH + 1; kmh <= RADAR_WIDEST_KMH; kmh += 1) {
      const now = radarRange(kmh);
      expect(now).toBeGreaterThanOrEqual(before);
      // No lurch: never more than a few metres of map per km/h.
      expect(now - before).toBeLessThan(4);
      before = now;
    }
    expect(radarRange(RADAR_WIDENS_KMH + 20)).toBeGreaterThan(RADAR_NEAR_M);
    expect(radarRange(RADAR_WIDEST_KMH)).toBeCloseTo(RADAR_FAR_M, 6);
    expect(radarRange(400)).toBeCloseTo(RADAR_FAR_M, 6);
    // Reversing fast is still going fast.
    expect(radarRange(-140)).toBe(radarRange(140));
  });

  it('marks north at the top when the view faces north, and on the left when it faces east', () => {
    expect(northMark({ headingDeg: 0, radiusPx: 90 })).toEqual({ x: expect.closeTo(0, 6), y: expect.closeTo(-90, 6) });
    expect(northMark({ headingDeg: 90, radiusPx: 90 }, 10)).toEqual({ x: expect.closeTo(-80, 6), y: expect.closeTo(0, 6) });
    const roll = dice(9);
    for (let i = 0; i < 100; i += 1) {
      const heading = roll() * 360;
      const mark = northMark({ headingDeg: heading, radiusPx: 90 });
      const north = project(view(heading), travel(HOME, 0, 150));
      expect(mark.x).toBeCloseTo(north.x, 0);
      expect(mark.y).toBeCloseTo(north.y, 0);
    }
  });

  it('turns the arrow by how far the nose is from the view, the short way round', () => {
    expect(arrowTurn({ headingDeg: 30 }, 30)).toBeCloseTo(0, 9);
    expect(arrowTurn({ headingDeg: 350 }, 10)).toBeCloseTo((20 * Math.PI) / 180, 9);
    expect(arrowTurn({ headingDeg: 10 }, 350)).toBeCloseTo((-20 * Math.PI) / 180, 9);
    expect(Math.abs(arrowTurn({ headingDeg: 0 }, 180))).toBeCloseTo(Math.PI, 9);
  });

  it('blinks neighbouring police blips in opposite colours, and draws avenues over lanes', () => {
    for (let i = 0; i < 60; i += 1) expect(blipTone(i * 0.05 + 0.013, 0)).not.toBe(blipTone(i * 0.05 + 0.013, 1));
    expect(new Set([0, 0.26, 0.51, 0.76].map((t) => blipTone(t))).size).toBe(2);
    expect(roadStroke('primary').widthPx).toBeGreaterThan(roadStroke('minor').widthPx);
    expect(roadStroke('motorway').rank).toBeGreaterThan(roadStroke('service').rank);
    expect(roadStroke('service').tone).toBeLessThan(roadStroke('tertiary').tone);
    expect(ringRadius({ rangeM: 150, radiusPx: 90 }, 75)).toBeCloseTo(45, 9);
    expect(ringRadius({ rangeM: 150, radiusPx: 90 }, -5)).toBe(0);
  });
});

describe('the speed on the screen', () => {
  it('is one number wherever it is shown: whole km/h, never negative', () => {
    expect(shownKmh(0)).toBe(0);
    expect(shownKmh(27.7)).toBe(100);
    expect(shownKmh(-5)).toBe(18);
    const roll = dice(2);
    for (let i = 0; i < 200; i += 1) {
      const speed = (roll() - 0.3) * 90;
      expect(Number.isInteger(shownKmh(speed))).toBe(true);
      expect(shownKmh(speed)).toBe(Math.round(Math.abs(speed) * 3.6));
    }
  });
});

describe('rubber on the road', () => {
  const START: LngLat = [-8.65, 41.1613];

  it('lays a ribbon that is drawn from above, whichever way the tyre was going', () => {
    for (const bearing of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const marks = new Skidmarks();
      let at = START;
      for (let i = 0; i < 14; i += 1) {
        marks.step();
        marks.lay(7, at, 60, 1);
        at = travel(at, bearing, 0.5);
      }
      const position = marks.mesh.geometry.getAttribute('position');
      const shade = marks.mesh.geometry.getAttribute('color');
      const index = marks.mesh.geometry.getIndex()!;
      let drawn = 0;
      for (let t = 0; t < index.count; t += 3) {
        const [a, b, c] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)].map((i) => new Vector3().fromBufferAttribute(position, i));
        const normal = b!.clone().sub(a!).cross(c!.clone().sub(a!));
        if (normal.length() < 1e-6) continue;
        drawn += 1;
        // Flat on the road, a few centimetres up, and not culled when looked at from above.
        expect(Math.abs(normal.clone().normalize().y)).toBeGreaterThan(0.99);
        expect(marks.mesh.material.side === DoubleSide || normal.y > 0).toBe(true);
        expect(a!.y).toBeGreaterThan(60);
        expect(a!.y).toBeLessThan(60.08);
      }
      expect(drawn).toBeGreaterThan(8);
      const alphas = Array.from({ length: 4 * 6 }, (_, i) => shade.getW(i + 8));
      expect(Math.min(...alphas)).toBeGreaterThan(0.5);
    }
  });

  it('starts a new ribbon after a tyre has lifted, instead of drawing a line across the gap', () => {
    const marks = new Skidmarks();
    let at = START;
    for (let i = 0; i < 6; i += 1) {
      marks.step();
      marks.lay(1, at, 60, 1);
      at = travel(at, 90, 0.5);
    }
    // Airborne, or gripping again, for a while; then sliding somewhere else.
    for (let i = 0; i < 5; i += 1) marks.step();
    at = travel(at, 90, 1.8);
    for (let i = 0; i < 6; i += 1) {
      marks.step();
      marks.lay(1, at, 60, 1);
      at = travel(at, 90, 0.5);
    }
    const position = marks.mesh.geometry.getAttribute('position');
    const longest = Math.max(...Array.from({ length: 12 }, (_, quad) => new Vector3().fromBufferAttribute(position, quad * 4).distanceTo(new Vector3().fromBufferAttribute(position, quad * 4 + 2))));
    expect(longest).toBeLessThan(1.2);
  });
});

describe('arriving at a street asked for by name', () => {
  const CORNER: LngLat = [-8.61354, 41.144];
  // Rua das Flores runs north-north-east past the corner; the alley leaves it to the south-east from the very same point.
  const flores = { name: 'Rua das Flores', path: [travel(CORNER, 205, 120), travel(CORNER, 205, 2), travel(CORNER, 25, 140)] };
  const alley = { name: 'Rua da Ponte Nova', path: [CORNER, travel(CORNER, 152, 60)] };

  it('finds the street asked for at the corner of another, and which way it runs', () => {
    const found = namedStreetAt([alley, flores], CORNER, 'rua das flores', 30);
    expect(found?.name).toBe('Rua das Flores');
    expect(found!.distanceM).toBeLessThan(3);
    expect(Math.abs(bearingDelta(found!.bearingDeg, 25))).toBeLessThan(1.5);
  });

  it('does not find it from further off than asked, nor a street of another name', () => {
    expect(namedStreetAt([alley, flores], travel(CORNER, 115, 60), 'Rua das Flores', 30)).toBeNull();
    expect(namedStreetAt([alley], CORNER, 'Rua das Flores', 30)).toBeNull();
  });

  it('reads the bearing of any straight street within a degree, whichever way it points', () => {
    const roll = dice(31);
    for (let run = 0; run < 60; run += 1) {
      const bearing = roll() * 360;
      const from = offsetMeters(CORNER, (roll() - 0.5) * 20, (roll() - 0.5) * 20);
      const found = namedStreetAt([{ name: 'Rua Direita', path: [from, travel(from, bearing, 200)] }], travel(from, bearing, 80), 'Rua Direita', 30);
      expect(Math.abs(bearingDelta(found!.bearingDeg, bearing))).toBeLessThan(1);
    }
  });
});

describe('street search: one row per street', () => {
  const FLORES: LngLat = [-8.6146, 41.1432];
  const row = (name: string, at: LngLat, extra: Partial<Pick<SearchHit, 'detail' | 'place'>> = {}): SearchHit => ({ name, at, place: null, detail: 'Porto', ...extra });

  it('shows a street the map cut into pieces once', () => {
    const pieces: SearchEntry[] = [0, 60, 130, 190].map((metres) => ({ name: 'Rua das Flores', at: travel(FLORES, 10, metres), place: null }));
    const hits = searchLocal('rua das flores', pieces);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.name).toBe('Rua das Flores');
  });

  it('folds the geocoder’s copy into the local one, however it is spelled', () => {
    const hits = dedupeHits([row('Rua das Flores', FLORES), row('R. das Flores', travel(FLORES, 0, 80), { detail: 'Rua das Flores, Sé, Porto' }), row('RUA DAS FLORES', travel(FLORES, 180, 40))]);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.at).toEqual(FLORES);
  });

  it('keeps streets of the same name in different parts of town apart', () => {
    const gaia: LngLat = [-8.615, 41.128];
    const hits = dedupeHits([row('Rua das Flores', FLORES), row('Rua das Flores', gaia)]);
    expect(hits).toHaveLength(2);
  });

  it('keeps the row with a prepared arrival, in the place of the one it replaces', () => {
    const hits = dedupeHits([row('Rua das Flores', FLORES), row('Rua de Santa Catarina', [-8.606, 41.149]), row('Rua das Flores', travel(FLORES, 0, 30), { place: 'ribeira' })]);
    expect(hits.map(({ name }) => name)).toEqual(['Rua das Flores', 'Rua de Santa Catarina']);
    expect(hits[0]!.place).toBe('ribeira');
  });

  it('never returns two rows with one name and one neighbourhood, whatever comes in', () => {
    const roll = dice(21);
    const names = ['Rua das Flores', 'Rua de Cedofeita', 'Avenida dos Aliados', 'R. das Flores', 'rua de cedofeita'];
    for (let run = 0; run < 40; run += 1) {
      const rows = Array.from({ length: 30 }, () => row(names[Math.floor(roll() * names.length)]!, offsetMeters(FLORES, (roll() - 0.5) * 200, (roll() - 0.5) * 200)));
      const hits = dedupeHits(rows);
      expect(hits.length).toBeLessThanOrEqual(3);
      expect(dedupeHits(hits)).toEqual(hits);
    }
  });

  it('answers "ru" over every street of the city at once: typing two letters must not stall the page', () => {
    const roll = dice(5);
    const city: SearchEntry[] = Array.from({ length: 9000 }, (_, i) => ({ name: `Rua ${i % 4200} de Maio`, at: offsetMeters(FLORES, (roll() - 0.5) * 9000, (roll() - 0.5) * 9000), place: null }));
    const started = performance.now();
    const hits = searchLocal('ru', city);
    // Comparing every row with every other took minutes here; one pass takes a few hundredths of a second.
    expect(performance.now() - started).toBeLessThan(2000);
    expect(hits).toHaveLength(SEARCH_LIMIT);
    expect(new Set(hits.map(({ name, detail }) => `${simplify(name)}|${detail}`)).size).toBe(hits.length);
  });

  it('stopping at a limit keeps the same streets in the same order as going through them all', () => {
    const roll = dice(8);
    const names = ['Rua das Flores', 'Rua de Cedofeita', 'Avenida dos Aliados', 'R. das Flores', 'Travessa de Cedofeita', 'Largo de São Domingos', 'Rua do Almada'];
    for (let run = 0; run < 60; run += 1) {
      const rows = Array.from({ length: 50 }, () => row(names[Math.floor(roll() * names.length)]!, offsetMeters(FLORES, (roll() - 0.5) * 2600, (roll() - 0.5) * 2600), roll() < 0.1 ? { place: 'ribeira' } : {}));
      const limit = 1 + Math.floor(roll() * 6);
      const some = dedupeHits(rows, limit);
      expect(some.length).toBeLessThanOrEqual(limit);
      expect(some.map(({ name }) => simplify(name))).toEqual(dedupeHits(rows).slice(0, limit).map(({ name }) => simplify(name)));
    }
  });
});

describe('“Can’t reach the map of Porto”', () => {
  const calm = { ready: false, failing: false, stalled: false };

  it('is never shown just because time has passed', () => {
    let status: MapStatus = 'loading';
    // Ten minutes of slow loading at sixty frames a second: nothing failed, nothing stalled.
    for (let frame = 0; frame < 36_000; frame += 1) {
      status = nextMapStatus(status, calm);
      expect(status).toBe('loading');
    }
    status = nextMapStatus(status, { ...calm, ready: true });
    expect(status).toBe('ready');
  });

  it('is shown when a tile fails or the line goes dead, and goes away when the map answers again', () => {
    expect(nextMapStatus('loading', { ...calm, failing: true })).toBe('offline');
    expect(nextMapStatus('loading', { ...calm, stalled: true })).toBe('offline');
    expect(nextMapStatus('ready', { ready: true, failing: true, stalled: false })).toBe('offline');
    expect(nextMapStatus('offline', { ...calm, ready: true })).toBe('ready');
    expect(nextMapStatus('offline', calm)).toBe('loading');
  });

  it('does not go back to “loading” once there is a city to stand in', () => {
    expect(nextMapStatus('ready', calm)).toBe('ready');
  });
});

describe('the chase camera and what stands in the street', () => {
  const tree = (at: LngLat, heightM = 8): Pole => ({ at, radiusM: 0.25, heightM, kind: 'tree' });
  const lamp = (at: LngLat): Pole => ({ at, radiusM: 0.12, heightM: 6, kind: 'lamp' });
  const map = (...poles: Pole[]): WallMap => {
    const walls = new WallMap();
    walls.addPoles(poles, 'test');
    return walls;
  };

  it('sees the whole way down an empty street', () => {
    expect(map().clearOfPoles(HOME, travel(HOME, 200, 7), 1.4, 3)).toBeCloseTo(7, 3);
  });

  it('stops short of a tree’s crown instead of sitting in the leaves', () => {
    // The camera would sit 7 m behind and 4.5 m up; a tree 6 m behind has its leaves right there.
    const walls = map(tree(travel(HOME, 180, 6)));
    const clear = walls.clearOfPoles(HOME, travel(HOME, 180, 7), 1.4, 4.5);
    expect(clear).toBeLessThan(4.5);
    expect(clear).toBeGreaterThanOrEqual(0);
  });

  it('looks under a crown that is well above the line of sight', () => {
    // A tall plane tree: leaves start at 7 m, the camera stays below 3 m.
    const walls = map(tree(travel(HOME, 180, 3.5), 19));
    expect(walls.clearOfPoles(HOME, travel(HOME, 180, 7), 1.4, 2.6)).toBeCloseTo(7, 3);
  });

  it('never ends up inside a trunk or a lamp post, but looks past one half way along', () => {
    const end = travel(HOME, 180, 7);
    expect(map(lamp(end)).clearOfPoles(HOME, end, 1.4, 3)).toBeLessThan(6.6);
    expect(map(lamp(travel(HOME, 180, 3))).clearOfPoles(HOME, end, 1.4, 3)).toBeCloseTo(7, 3);
    // A post beside the line, out of reach of it, changes nothing.
    expect(map(lamp(offsetMeters(end, 3, 0))).clearOfPoles(HOME, end, 1.4, 3)).toBeCloseTo(7, 3);
  });

  it('leaves the eye outside every crown and clear of every stem, wherever the trees are', () => {
    const roll = dice(17);
    for (let run = 0; run < 300; run += 1) {
      const poles = Array.from({ length: 6 }, () => (roll() < 0.6 ? tree(offsetMeters(HOME, (roll() - 0.5) * 16, (roll() - 0.5) * 16), 5 + roll() * 9) : lamp(offsetMeters(HOME, (roll() - 0.5) * 16, (roll() - 0.5) * 16))));
      const walls = map(...poles);
      const bearing = roll() * 360;
      const reach = 4 + roll() * 6;
      const eyeHeight = 2 + roll() * 3;
      const clear = walls.clearOfPoles(HOME, travel(HOME, bearing, reach), 1.4, eyeHeight);
      expect(clear).toBeGreaterThanOrEqual(0);
      expect(clear).toBeLessThanOrEqual(reach + 1e-6);
      // Where the eye ends up: not in any leaves.
      const eye = travel(HOME, bearing, clear);
      const height = 1.4 + ((eyeHeight - 1.4) * clear) / reach;
      for (const pole of poles) {
        if (pole.kind !== 'tree') continue;
        const inside = metersBetween(eye, pole.at) < pole.heightM * 0.36 - 0.05 && height > pole.heightM * 0.38 + 0.5 && height < pole.heightM * 1.02 - 0.5;
        // Starting inside a crown cannot be helped; anything else must come out in the open.
        if (clear > 0.01) expect(inside).toBe(false);
      }
    }
  });
});

describe('arriving on foot', () => {
  it('stands the player on the very spot, out of the vehicle, which is left parked on the street', () => {
    const game = new Sandbox({ start: createScooter(HOME, 0, 50), look: DEFAULT_LOOK, cashEur: 0, trafficSize: 0 });
    expect(game.onFoot).toBe(false);
    const spot = travel(HOME, 300, 800);
    const kerb = travel(spot, 90, 14);
    game.arriveOnFoot({ ...createScooter(spot, 45, 62), speedMs: 9 }, createScooter(kerb, 0, 61));
    expect(game.onFoot).toBe(true);
    expect(metersBetween(positionOf(game.pose), spot)).toBeLessThan(0.01);
    expect(game.pose.elevationM).toBeCloseTo(62, 6);
    expect(game.pose.speedMs).toBe(0);
    const parked = game.traffic.vehicles.filter((car) => metersBetween(positionOf(car.pose), kerb) < 0.5);
    expect(parked).toHaveLength(1);
    expect(parked[0]!.pose.speedMs).toBe(0);
  });

  it('works when the player was already walking, and when there is no street to leave anything on', () => {
    const game = new Sandbox({ start: createScooter(HOME, 0, 50), look: DEFAULT_LOOK, cashEur: 0, trafficSize: 0 });
    const spot = travel(HOME, 120, 300);
    game.arriveOnFoot(createScooter(spot, 0, 40), null);
    expect(game.onFoot).toBe(true);
    game.arriveOnFoot(createScooter(HOME, 0, 50), createScooter(spot, 0, 40));
    expect(game.onFoot).toBe(true);
    expect(metersBetween(positionOf(game.pose), HOME)).toBeLessThan(0.01);
  });
});
