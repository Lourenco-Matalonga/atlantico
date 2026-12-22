import { describe, expect, it } from 'vitest';
import { buildCityPlan, footprintClearance, footprintsOverlap } from '../games/porto/cityPlan';
import { DELIVERY_ROUTE, PORTO_LANDMARKS, getLandmark } from '../games/porto/landmarks';
import {
  ColliderIndex,
  PHYSICS_STEP,
  SCOOTER,
  createScooterState,
  gradeAlong,
  resolveBox,
  stepScooter,
} from '../games/porto/physics';
import {
  BRIDGE,
  ROADS,
  WORLD_BOUNDS,
  districtAt,
  findRideSpot,
  getRoadClearance,
  isRoadOrPlaza,
  sampleGroundHeight,
  sampleRideSurface,
} from '../games/porto/terrain';
import type { ColliderBox, ScooterInput, ScooterState } from '../games/porto/types';
import { PORTO_LANDMARK_COUNT } from '../shared/types';

const EAST = Math.PI / 2;
const NORTH = Math.PI;
const IDLE: ScooterInput = { throttle: 0, brake: 0, steer: 0, boost: false, hop: false };

function ride(
  state: ScooterState,
  input: Partial<ScooterInput>,
  seconds: number,
  colliders: readonly ColliderBox[] = [],
  watch?: (state: ScooterState) => void,
): ScooterState {
  let next = state;
  for (let i = 0; i < Math.round(seconds / PHYSICS_STEP); i += 1) {
    next = stepScooter(next, { ...IDLE, ...input }, PHYSICS_STEP, colliders);
    watch?.(next);
  }
  return next;
}

/** On the flat Ribeira quay, facing along the river. */
const onQuay = (x = -120, heading = EAST): ScooterState => createScooterState({ x, z: -52, heading, deck: 'ground' });

describe('Porto terrain', () => {
  it('keeps the Douro at sea level and the quays just above it', () => {
    for (const x of [-120, -40, 60]) {
      for (const z of [-41, 0, 41]) expect(sampleGroundHeight(x, z)).toBe(0);
      expect(sampleGroundHeight(x, -53)).toBeCloseTo(2.2, 1);
      expect(sampleGroundHeight(x, 55)).toBeCloseTo(2.2, 1);
    }
  });

  it('terraces the hills in the right order', () => {
    const se = sampleGroundHeight(18, -72);
    const bento = sampleGroundHeight(-15, -125);
    const clerigos = sampleGroundHeight(-85, -115);
    const lello = sampleGroundHeight(-65, -145);
    const serra = sampleGroundHeight(0, 78);
    expect(se).toBeGreaterThan(32);
    expect(bento).toBeGreaterThan(20);
    expect(bento).toBeLessThan(25);
    expect(lello).toBeGreaterThan(bento);
    expect(clerigos).toBeGreaterThan(lello);
    expect(serra).toBeGreaterThan(32);
  });

  it('grades every street gently enough to ride, without steps', () => {
    for (const road of ROADS) {
      road.points.forEach((point, i) => {
        expect(Math.abs(sampleGroundHeight(point.x, point.z) - point.y), road.id).toBeLessThan(0.35);
        const previous = road.points[i - 1];
        if (!previous) return;
        expect(Math.abs(point.y - previous.y) / (point.s - previous.s), road.id).toBeLessThan(0.32);
      });
    }
  });

  it('is deterministic', () => {
    expect(sampleGroundHeight(-33.3, -97.1)).toBe(sampleGroundHeight(-33.3, -97.1));
    expect(buildCityPlan().houses).toEqual(buildCityPlan().houses);
  });

  it('knows which space must stay open', () => {
    expect(isRoadOrPlaza(-40, -53)).toBe(true); // quay
    expect(isRoadOrPlaza(0, 0)).toBe(true); // bridge
    expect(isRoadOrPlaza(-15, -125)).toBe(true); // São Bento
    expect(getRoadClearance(-120, -110)).toBeGreaterThan(5); // back gardens
  });

  it('names neighbourhoods', () => {
    expect(districtAt(-40, -53, 'ground')).toBe('Cais da Ribeira');
    expect(districtAt(0, 0, 'upper_bridge')).toBe('Ponte Dom Luís I');
    expect(districtAt(-52, 54, 'ground')).toBe('Cais de Gaia');
  });
});

describe('Ponte Dom Luís I', () => {
  it('picks the deck from the rider’s height', () => {
    const lower = sampleRideSurface(0, 0, BRIDGE.lowerY);
    const upper = sampleRideSurface(0, 0, BRIDGE.upperY);
    expect(lower).toMatchObject({ deck: 'lower_bridge', height: 3.8 });
    expect(upper).toMatchObject({ deck: 'upper_bridge', height: 34.5 });
    // Under the approach span, down on the quay, there is only the quay.
    expect(sampleRideSurface(0, -60, 2.2).height).toBeCloseTo(2.2, 1);
    expect(sampleRideSurface(0, -60, 34.5).height).toBe(34.5);
  });

  it('is open water either side of the deck', () => {
    expect(sampleRideSurface(20, 0, 3.8)).toMatchObject({ surface: 'water', height: 0 });
  });

  it('meets the land without a step on both levels', () => {
    for (const [from, to, y] of [
      [-60, 60, BRIDGE.lowerY],
      [-80, 80, BRIDGE.upperY],
    ] as const) {
      let height = sampleRideSurface(0, from, y).height;
      for (let z = from; z <= to; z += 0.25) {
        const next = sampleRideSurface(0, z, height).height;
        expect(Math.abs(next - height), `z=${z}`).toBeLessThan(0.15);
        height = next;
      }
    }
  });

  it('carries a scooter from Porto to Gaia on each deck', () => {
    for (const [deck, z, y] of [
      ['ground', -57, 2.2],
      ['upper_bridge', -66, BRIDGE.upperY],
    ] as const) {
      const decks = new Set<string>();
      let end = createScooterState({ x: -2, z, heading: 0, deck });
      for (let i = 0; i < 120 * 14 && end.z < 57; i += 1) {
        end = stepScooter(end, { ...IDLE, throttle: 1 }, PHYSICS_STEP);
        decks.add(end.deck);
      }
      expect(end.z).toBeGreaterThanOrEqual(57);
      expect(end.y).toBeCloseTo(y, 0);
      expect(decks.has(deck === 'ground' ? 'lower_bridge' : 'upper_bridge')).toBe(true);
      expect(decks.has(deck === 'ground' ? 'upper_bridge' : 'lower_bridge')).toBe(false);
    }
  });

  it('keeps riders between the railings, even mid-hop', () => {
    for (const deck of ['lower_bridge', 'upper_bridge'] as const) {
      let state = createScooterState({ x: 0, z: -20, heading: 0.9, deck });
      for (let i = 0; i < 1200; i += 1) {
        state = stepScooter(state, { ...IDLE, throttle: 1, boost: true, hop: i % 50 === 0 }, PHYSICS_STEP);
        if (Math.abs(state.z) < 44) expect(Math.abs(state.x)).toBeLessThan(BRIDGE.halfWidth);
      }
      expect(state.recoveries).toBe(0);
    }
  });
});

describe('scooter kinematics', () => {
  it('accelerates to about 50 km/h, and well beyond with boost', () => {
    const cruise = ride(onQuay(), { throttle: 1 }, 9);
    const boosted = ride(onQuay(), { throttle: 1, boost: true }, 8);
    expect(cruise.speed).toBeGreaterThan(SCOOTER.topSpeed * 0.94);
    expect(cruise.speed).toBeLessThanOrEqual(SCOOTER.topSpeed + 0.01);
    expect(boosted.speed).toBeGreaterThan(cruise.speed + 4);
    expect(boosted.speed).toBeLessThanOrEqual(SCOOTER.boostTopSpeed + 0.01);
  });

  it('brakes to a stop, then reverses slowly', () => {
    const fast = ride(onQuay(), { throttle: 1 }, 5);
    const stopped = ride(fast, { brake: 1 }, 1.1);
    expect(stopped.speed).toBeLessThan(0.2);
    const reversing = ride(stopped, { brake: 1 }, 2);
    expect(reversing.speed).toBeLessThan(-2);
    expect(reversing.speed).toBeGreaterThanOrEqual(-SCOOTER.reverseSpeed * 1.4);
  });

  it('coasts to rest and stays parked on a hill', () => {
    expect(ride(ride(onQuay(), { throttle: 1 }, 2), {}, 14).speed).toBe(0);
    const road = ROADS.find((r) => r.id === 'clerigos')!;
    const mid = road.points[Math.floor(road.points.length / 2)]!;
    const parked = createScooterState({ x: mid.x, z: mid.z, heading: -EAST, deck: 'ground' });
    expect(gradeAlong(mid.x, mid.z, mid.y, -EAST)).toBeGreaterThan(0.15);
    expect(ride(parked, {}, 4).x).toBeCloseTo(mid.x, 3);
  });

  it('labours uphill and flies downhill', () => {
    const road = ROADS.find((r) => r.id === 'clerigos')!;
    const at = (fraction: number, direction: 1 | -1): ScooterState => {
      const i = Math.floor(road.points.length * fraction);
      const a = road.points[i]!;
      const b = road.points[i + 1]!;
      const heading = Math.atan2((b.x - a.x) * direction, (b.z - a.z) * direction);
      return createScooterState({ x: a.x, z: a.z, heading, deck: 'ground' });
    };
    const flat = ride(onQuay(), { throttle: 1 }, 1.6);
    const up = ride(at(0.35, 1), { throttle: 1 }, 1.6);
    const down = ride(at(0.65, -1), { throttle: 1 }, 1.6);
    expect(up.slope).toBeGreaterThan(0.1);
    expect(down.slope).toBeLessThan(-0.1);
    expect(up.speed).toBeLessThan(flat.speed - 1);
    expect(down.speed).toBeGreaterThan(flat.speed + 1);
  });

  it('steers right for positive input and leans into the corner', () => {
    const rolling = ride(onQuay(), { throttle: 1 }, 3);
    const right = ride(rolling, { throttle: 1, steer: 1 }, 0.5);
    const left = ride(rolling, { throttle: 1, steer: -1 }, 0.5);
    // Facing east, right is south (+z).
    expect(right.z).toBeGreaterThan(rolling.z);
    expect(left.z).toBeLessThan(rolling.z);
    expect(right.lean).toBeGreaterThan(0.25);
    expect(right.lean).toBeLessThanOrEqual(SCOOTER.maxLean);
    expect(left.lean).toBeCloseTo(-right.lean, 1);
  });

  it('cannot spin on the spot', () => {
    const start = onQuay();
    expect(ride(start, { steer: 1 }, 2).heading).toBeCloseTo(start.heading, 6);
  });

  it('squats under power, dives under braking and chatters on cobbles', () => {
    const launch = ride(onQuay(), { throttle: 1 }, 0.4);
    expect(launch.pitch).toBeGreaterThan(0.02);
    let chatter = 0;
    const fast = ride(launch, { throttle: 1 }, 4, [], (s) => (chatter = Math.max(chatter, Math.abs(s.suspension))));
    expect(chatter).toBeGreaterThan(0.002);
    expect(ride(fast, { brake: 1 }, 0.3).pitch).toBeLessThan(-0.04);
  });

  it('hops and lands back on its wheels', () => {
    const rolling = ride(onQuay(), { throttle: 1 }, 2);
    let state = stepScooter(rolling, { ...IDLE, hop: true }, PHYSICS_STEP);
    expect(state.airborne).toBe(true);
    let peak = 0;
    state = ride(state, {}, 1.2, [], (s) => (peak = Math.max(peak, s.y)));
    expect(peak - rolling.y).toBeGreaterThan(0.4);
    expect(state.airborne).toBe(false);
    expect(state.y).toBeCloseTo(rolling.y, 2);
  });

  it('gives the same ride for the same input', () => {
    const drive = (): ScooterState => ride(ride(onQuay(), { throttle: 1, steer: 0.2 }, 2), { steer: -0.7, throttle: 0.6 }, 2);
    expect(drive()).toEqual(drive());
  });
});

describe('obstacles and limits', () => {
  const wall: ColliderBox = { x: -100, z: -52, halfX: 2, halfZ: 5, minY: 0, maxY: 12 };

  it('stops dead against a wall', () => {
    let impact = 0;
    const end = ride(onQuay(-118), { throttle: 1 }, 5, [wall], (s) => (impact = Math.max(impact, s.impact)));
    expect(end.x).toBeLessThanOrEqual(-102 - SCOOTER.radius + 0.01);
    expect(Math.abs(end.speed)).toBeLessThan(1.5);
    expect(impact).toBeGreaterThan(5);
  });

  it('slides along a wall it meets at an angle', () => {
    const longWall: ColliderBox = { x: -80, z: -60, halfX: 60, halfZ: 2, minY: 0, maxY: 12 };
    const start = createScooterState({ x: -118, z: -55, heading: EAST + 0.35, deck: 'ground' });
    const end = ride(start, { throttle: 1 }, 4, [longWall]);
    expect(end.z).toBeGreaterThanOrEqual(-58 + SCOOTER.radius - 0.01);
    expect(end.x).toBeGreaterThan(start.x + 20);
    expect(end.speed).toBeGreaterThan(6);
  });

  it('resolves rotated boxes along their own faces', () => {
    const box: ColliderBox = { x: 0, z: 0, halfX: 4, halfZ: 1, rotation: Math.PI / 4, minY: 0, maxY: 5 };
    const hit = resolveBox(0.4, 0.9, 1, 0.5, box);
    expect(hit).not.toBeNull();
    expect(Math.hypot(hit!.nx, hit!.nz)).toBeCloseTo(1, 6);
    expect(resolveBox(hit!.x, hit!.z, 1, 0.5, box) ?? hit).toMatchObject({ x: expect.closeTo(hit!.x, 6) });
    expect(resolveBox(0.4, 0.9, 9, 0.5, box)).toBeNull(); // rode over the top
  });

  it('indexes colliders without losing any near the rider', () => {
    const boxes = buildCityPlan().colliders;
    const index = new ColliderIndex(boxes);
    for (const [x, z] of [
      [-40, -60],
      [-60, -92],
      [20, -85],
      [-70, 70],
    ] as const) {
      const near = index.near(x, z);
      const touching = boxes.filter((b) => resolveBox(x, z, sampleRideSurface(x, z, 40).height, 1.4, b) !== null);
      for (const box of touching) expect(near).toContain(box);
    }
  });

  it('never leaves the map or ends up in the river by riding', () => {
    for (const heading of [0, EAST, NORTH, -EAST, 0.7, -2.4]) {
      let state = onQuay(-60, heading);
      for (let i = 0; i < 120 * 14; i += 1) {
        state = stepScooter(state, { ...IDLE, throttle: 1, boost: true, steer: Math.sin(i / 90) * 0.3 }, PHYSICS_STEP);
        expect(state.x).toBeGreaterThanOrEqual(WORLD_BOUNDS.minX);
        expect(state.x).toBeLessThanOrEqual(WORLD_BOUNDS.maxX);
        expect(state.z).toBeGreaterThanOrEqual(WORLD_BOUNDS.minZ);
        expect(state.z).toBeLessThanOrEqual(WORLD_BOUNDS.maxZ);
        expect(state.surface).not.toBe('water');
      }
      expect(state.recoveries).toBe(0);
    }
  });

  it('fishes a rider who jumps the quay edge back onto dry land', () => {
    let state = createScooterState({ x: -60, z: -56, heading: 0, deck: 'ground' });
    for (let i = 0; i < 480 && state.recoveries === 0; i += 1) {
      state = stepScooter(state, { ...IDLE, throttle: 1, boost: true, hop: state.z > -44.5 }, PHYSICS_STEP);
    }
    expect(state.recoveries).toBe(1);
    expect(state.speed).toBe(0);
    expect(state.y).toBeCloseTo(2.2, 1);
    expect(state.surface).toBe('cobble');
  });
});

describe('city plan', () => {
  const plan = buildCityPlan();

  it('has the eight landmarks the homepage promises, all rideable', () => {
    expect(PORTO_LANDMARKS).toHaveLength(PORTO_LANDMARK_COUNT);
    expect(new Set(PORTO_LANDMARKS.map((l) => l.id)).size).toBe(PORTO_LANDMARK_COUNT);
    for (const landmark of PORTO_LANDMARKS) {
      expect(isRoadOrPlaza(landmark.x, landmark.z), landmark.id).toBe(true);
      const spawn = createScooterState({ x: landmark.x, z: landmark.z, heading: landmark.spawnHeading, deck: landmark.deck });
      expect(spawn.deck, landmark.id).toBe(landmark.deck);
      const blocked = plan.colliders.some((box) => resolveBox(spawn.x, spawn.z, spawn.y, 1.2, box) !== null);
      expect(blocked, landmark.id).toBe(false);
      expect(ride(spawn, { throttle: 1 }, 0.8, plan.colliders).distance, landmark.id).toBeGreaterThan(1);
    }
    for (const id of DELIVERY_ROUTE) expect(getLandmark(id).deck).toBe('ground');
  });

  it('never builds on a street, plaza, quay or bridge', () => {
    expect(plan.houses.length).toBeGreaterThan(300);
    for (const building of [...plan.houses.filter((h) => !h.backdrop), ...plan.lodges]) {
      expect(footprintClearance(building)).toBeGreaterThan(0);
    }
  });

  it('never overlaps two buildings', () => {
    const all = [...plan.houses, ...plan.lodges];
    all.forEach((a, i) => {
      for (const b of all.slice(i + 1)) if (footprintsOverlap(a, b)) throw new Error(`overlap at ${a.x},${a.z}`);
    });
  });

  it('leaves every street clear from end to end', () => {
    const index = new ColliderIndex(plan.colliders);
    for (const road of ROADS) {
      for (const p of road.points) {
        const hit = index.near(p.x, p.z).find((box) => resolveBox(p.x, p.z, p.y, 1.5, box) !== null);
        expect(hit, `${road.id} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBeUndefined();
      }
    }
  });

  it('always finds somewhere to drop in from the drone', () => {
    for (let x = -160; x <= 130; x += 29) {
      for (let z = -190; z <= 140; z += 23) {
        const spot = findRideSpot(x, z, 0);
        const state = createScooterState(spot);
        expect(state.surface).not.toBe('water');
        expect(state.y).toBeCloseTo(spot.y, 1);
        expect(plan.colliders.some((box) => resolveBox(state.x, state.z, state.y, 0.5, box) !== null), `${x},${z}`).toBe(false);
      }
    }
  });
});
