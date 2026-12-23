/** The six vehicles of the sandbox: how they handle, what they weigh, and getting in and out of them. */
import { CLASSIC_SCOOTER, METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, bearingBetween, createScooter, metersBetween, travel, wrapBearing, type GeoScooterState, type Handling, type Obstacles } from './geoPhysics';
import type { LngLat, VehicleId } from './types';

const DEG = Math.PI / 180;
const kph = (value: number): number => value / 3.6;

/** How the motor sounds; read by the sound engine. */
export type MotorVoice = 'scooter' | 'car' | 'sport' | 'bike' | 'truck';

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  /** For the dashboard and prompts, where every pixel hides some road. */
  short: string;
  blurb: string;
  handling: Handling;
  /** Riders sit out in the open, so their outfit shows. */
  open: boolean;
  massKg: number;
  /** Half the footprint on the road, metres. */
  halfLengthM: number;
  halfWidthM: number;
  /** Wanted stars for stealing one. */
  hijackStars: number;
  voice: MotorVoice;
  /** Body colours; the first is the signature one. */
  paints: readonly string[];
}

const CAR: Handling = {
  ...CLASSIC_SCOOTER,
  reverseSpeedMs: 5,
  turnRadiusM: 4.2,
  yawRate: 1.7,
  yawFalloff: 0.08,
  maxLean: -2.6 * DEG,
  hopSpeedMs: 0,
  driftDeg: 7,
  wheelRadiusM: 0.335,
  clearanceM: 1.05,
  reachM: 1.2,
  halfBaseM: 1.32,
  halfTrackM: 0.76,
};

export const VEHICLES: readonly VehicleSpec[] = [
  {
    id: 'scooter',
    name: 'Porto Vespa',
    short: 'Porto Vespa',
    blurb: 'Agile and light, made for the alleys',
    handling: { ...CLASSIC_SCOOTER, topSpeedMs: kph(64), boostSpeedMs: kph(86) },
    open: true,
    massKg: 190,
    halfLengthM: 0.98,
    halfWidthM: 0.4,
    hijackStars: 1,
    voice: 'scooter',
    paints: ['#22a7a0', '#d8432f', '#f0c23b', '#7fb7d9', '#f3efe2'],
  },
  {
    id: 'supercar',
    name: 'Atlantic GT Supercar',
    short: 'Atlantic GT',
    blurb: 'Low, loud and glued to the road until you drift it',
    handling: { ...CAR, topSpeedMs: kph(135), boostSpeedMs: kph(170), driveAccel: 10.5, boostAccel: 14, brakeDecel: 17, yawRate: 1.95, yawFalloff: 0.066, driftDeg: 13, maxLean: -1.6 * DEG },
    open: false,
    massKg: 1450,
    halfLengthM: 2.24,
    halfWidthM: 1.02,
    hijackStars: 1,
    voice: 'sport',
    paints: ['#e8491f', '#1668d8', '#f2b61c', '#e9edf0', '#1f8a5b'],
  },
  {
    id: 'taxi',
    name: 'Porto Classic Taxi',
    short: 'Classic Taxi',
    blurb: 'Black with the sea-green roof, always on duty',
    handling: { ...CAR, topSpeedMs: kph(105), boostSpeedMs: kph(124), driveAccel: 6.2, boostAccel: 8.4, brakeDecel: 12 },
    open: false,
    massKg: 1550,
    halfLengthM: 2.32,
    halfWidthM: 0.92,
    hijackStars: 1,
    voice: 'car',
    paints: ['#15171a'],
  },
  {
    id: 'superbike',
    name: 'Douro Superbike',
    short: 'Superbike',
    blurb: 'Knee-down lean and the quickest launch in town',
    handling: { ...CLASSIC_SCOOTER, topSpeedMs: kph(150), boostSpeedMs: kph(182), driveAccel: 11.5, boostAccel: 15, brakeDecel: 14, turnRadiusM: 2.8, yawRate: 1.9, yawFalloff: 0.07, maxLean: 50 * DEG, wheelRadiusM: 0.32 },
    open: true,
    massKg: 270,
    halfLengthM: 1.06,
    halfWidthM: 0.38,
    hijackStars: 1,
    voice: 'bike',
    paints: ['#1448b8', '#c81e2b', '#1c1e22', '#e8ecef'],
  },
  {
    id: 'armored',
    name: 'Banco Armored Cash Van',
    short: 'Cash Van',
    blurb: 'Five tonnes that move everyone else aside',
    handling: { ...CAR, topSpeedMs: kph(92), boostSpeedMs: kph(104), driveAccel: 4.2, boostAccel: 5.6, brakeDecel: 9.5, turnRadiusM: 5.6, yawRate: 1.35, driftDeg: 3, maxLean: -4 * DEG, wheelRadiusM: 0.425, clearanceM: 1.2, reachM: 1.7, halfBaseM: 1.7, halfTrackM: 0.88 },
    open: false,
    massKg: 5200,
    halfLengthM: 2.95,
    halfWidthM: 1.08,
    hijackStars: 2,
    voice: 'truck',
    paints: ['#2f4038'],
  },
  {
    id: 'police',
    name: 'PSP Polícia Cruiser',
    short: 'PSP Cruiser',
    blurb: 'White and cobalt, with lights and siren',
    handling: { ...CAR, topSpeedMs: kph(128), boostSpeedMs: kph(155), driveAccel: 8.6, boostAccel: 11.5, brakeDecel: 14, yawRate: 1.85, yawFalloff: 0.07, driftDeg: 9 },
    open: false,
    massKg: 1700,
    halfLengthM: 2.32,
    halfWidthM: 0.92,
    hijackStars: 2,
    voice: 'car',
    paints: ['#f4f6f8'],
  },
];

const BY_ID = new Map<VehicleId, VehicleSpec>(VEHICLES.map((spec) => [spec.id, spec]));

export function getVehicle(id: VehicleId): VehicleSpec {
  const spec = BY_ID.get(id);
  if (!spec) throw new Error(`Unknown vehicle: ${id}`);
  return spec;
}

/** One particular vehicle in the city. It keeps its identity through every change of driver. */
export interface Vehicle {
  /** Unique per vehicle; the renderer keeps one mesh for each. */
  readonly id: number;
  readonly kind: VehicleId;
  readonly paint: string;
  /** An armoured van still carrying its cash. */
  loaded: boolean;
  /** How battered it is, 0..1: from showroom to a wreck that barely runs. */
  wear: number;
}

/** Past this much wear the motor smokes; a wreck has this share of its power left. */
export const SMOKING_WEAR = 0.65;
const WRECK_POWER = 0.3;

/** Share of its power a motor still has. */
export function powerOf({ wear }: Pick<Vehicle, 'wear'>): number {
  return wear >= 1 ? WRECK_POWER : wear > SMOKING_WEAR ? 1 - ((wear - SMOKING_WEAR) / (1 - SMOKING_WEAR)) * 0.35 : 1;
}

/** Bodywork takes a blow: `amount` of its life, 0..1. */
export function batter(car: Vehicle, amount: number): void {
  car.wear = Math.min(1, Math.max(0, car.wear + amount));
}

/** How far a hand reaches for a door, measured from the vehicle's flank. */
const REACH_M = 3;

/** Distance from a point to the side of a vehicle, 0 when touching or inside. */
export function distanceToVehicle(at: LngLat, kind: VehicleId, pose: Readonly<GeoScooterState>): number {
  const { halfLengthM, halfWidthM } = getVehicle(kind);
  const centre: LngLat = [pose.lng, pose.lat];
  const distance = metersBetween(centre, at);
  const angle = (bearingBetween(centre, at) - pose.bearingDeg) * DEG;
  const along = Math.max(0, Math.abs(Math.cos(angle) * distance) - halfLengthM);
  const across = Math.max(0, Math.abs(Math.sin(angle) * distance) - halfWidthM);
  return Math.hypot(along, across);
}

/** Metres from one point towards another before a vehicle gets in the way, capped at their distance. */
export function clearOfVehicle(from: LngLat, to: LngLat, kind: VehicleId, pose: Readonly<GeoScooterState>): number {
  const total = metersBetween(from, to);
  const bearing = bearingBetween(from, to);
  for (let metres = 0; metres < total; metres += 0.4) if (distanceToVehicle(travel(from, bearing, metres), kind, pose) === 0) return metres;
  return total;
}

/** The closest vehicle within arm's reach, or null. */
export function reachableVehicle<T extends { car: Vehicle; pose: Readonly<GeoScooterState> }>(at: LngLat, elevationM: number, candidates: Iterable<T>): T | null {
  let best: T | null = null;
  let bestDistance = REACH_M;
  for (const candidate of candidates) {
    const { car, pose } = candidate;
    // One on the bridge overhead does not count.
    if (Math.abs(pose.elevationM - elevationM) > 4) continue;
    const distance = distanceToVehicle(at, car.kind, pose);
    if (distance > bestDistance) continue;
    best = candidate;
    bestDistance = distance;
  }
  return best;
}

/** Someone who has just stepped out: beside the door on whichever side is free, facing forward. */
export function stepOut(kind: VehicleId, pose: Readonly<GeoScooterState>, obstacles: Obstacles): GeoScooterState {
  const aside = getVehicle(kind).halfWidthM + 0.8;
  const from: LngLat = [pose.lng, pose.lat];
  const sides = [-90, 90].map((side) => obstacles(from, travel(from, pose.bearingDeg + side, aside), pose.elevationM));
  const best = sides[0]!.kept >= sides[1]!.kept ? sides[0]! : sides[1]!;
  return { ...createScooter(best.at, pose.bearingDeg, pose.elevationM + pose.hopHeight), distanceM: pose.distanceM };
}

/** Taking the wheel: the vehicle's own position and motion, with the driver's odometer. */
export function stepIn(driver: Readonly<GeoScooterState>, pose: Readonly<GeoScooterState>): GeoScooterState {
  return { ...pose, steer: 0, bearingDeg: wrapBearing(pose.bearingDeg), distanceM: driver.distanceM };
}

/** Corners of the footprint, metres east and north of `origin`, grown by a margin all round. */
function footprint(origin: LngLat, kind: VehicleId, pose: Readonly<GeoScooterState>, marginM: number): (readonly [number, number])[] {
  const { halfLengthM, halfWidthM } = getVehicle(kind);
  const x = (pose.lng - origin[0]) * METERS_PER_DEG_LNG;
  const y = (pose.lat - origin[1]) * METERS_PER_DEG_LAT;
  const [sin, cos] = [Math.sin((pose.bearingDeg + pose.slipDeg) * DEG), Math.cos((pose.bearingDeg + pose.slipDeg) * DEG)];
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([l, w]) => {
    const [ahead, aside] = [l! * (halfLengthM + marginM), w! * (halfWidthM + marginM)];
    return [x + sin * ahead + cos * aside, y + cos * ahead - sin * aside] as const;
  });
}

/** How deep two vehicles stand in each other, metres, when their footprints are grown by `marginM`; 0 = clear of each other. */
export function footprintOverlap(aKind: VehicleId, a: Readonly<GeoScooterState>, bKind: VehicleId, b: Readonly<GeoScooterState>, marginM = 0): number {
  if (Math.abs(a.elevationM - b.elevationM) > 3) return 0;
  const origin: LngLat = [a.lng, a.lat];
  if (metersBetween(origin, [b.lng, b.lat]) > getVehicle(aKind).halfLengthM + getVehicle(bKind).halfLengthM + 2.5 + marginM) return 0;
  const [p, q] = [footprint(origin, aKind, a, marginM / 2), footprint(origin, bKind, b, marginM / 2)];
  let depth = Infinity;
  for (const deg of [a.bearingDeg + a.slipDeg, a.bearingDeg + a.slipDeg + 90, b.bearingDeg + b.slipDeg, b.bearingDeg + b.slipDeg + 90]) {
    const [nx, ny] = [Math.sin(deg * DEG), Math.cos(deg * DEG)];
    const span = (corners: typeof p): readonly [number, number] => {
      const along = corners.map(([x, y]) => x * nx + y * ny);
      return [Math.min(...along), Math.max(...along)];
    };
    const [[lowA, highA], [lowB, highB]] = [span(p), span(q)];
    depth = Math.min(depth, highA - lowB, highB - lowA);
    if (depth <= 0) return 0;
  }
  return depth;
}

export interface Contact {
  /** Compass bearing from the first body to the second. */
  bearingDeg: number;
  overlapM: number;
}

/** Bodies as one or two circles along their length: cheap, and round enough to slide off each other. */
function circles(kind: VehicleId | null, pose: Readonly<GeoScooterState>): { at: LngLat; r: number }[] {
  const at: LngLat = [pose.lng, pose.lat];
  if (kind === null) return [{ at, r: 0.45 }];
  const { halfLengthM, halfWidthM } = getVehicle(kind);
  const reach = halfLengthM - halfWidthM;
  if (halfWidthM < 0.6) return [{ at, r: halfWidthM + 0.2 }];
  return [-1, 0, 1].map((side) => ({ at: travel(at, pose.bearingDeg, side * reach), r: halfWidthM }));
}

/** Deepest overlap between two bodies (`null` kind = a person), or null when they are apart. */
export function findContact(aKind: VehicleId | null, a: Readonly<GeoScooterState>, bKind: VehicleId | null, b: Readonly<GeoScooterState>): Contact | null {
  if (metersBetween([a.lng, a.lat], [b.lng, b.lat]) > 9 || Math.abs(a.elevationM + a.hopHeight - b.elevationM) > 3) return null;
  let best: Contact | null = null;
  const others = circles(bKind, b);
  for (const p of circles(aKind, a)) {
    for (const q of others) {
      const overlapM = p.r + q.r - metersBetween(p.at, q.at);
      if (overlapM > (best?.overlapM ?? 0)) best = { overlapM, bearingDeg: bearingBetween(p.at, q.at) };
    }
  }
  return best;
}
