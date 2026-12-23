/**
 * Set down on the street that was asked for: on that street and no other, at the house if there is one, looking along it,
 * in the right-hand lane at the wheel and on the pavement on foot.
 */
import { bearingDelta, createScooter, metersBetween, travel, type GeoScooterState, type GroundSampler, type Obstacles } from './geoPhysics';
import { namedStreetAt, type NamedSpot } from './osmTileStream';
import { ROAD_SPECS, type NamedStreet } from './osmTiles';
import type { RoadNetwork, SegmentSpot } from './roads';
import type { LngLat } from './types';

export interface ArrivalCity {
  names: Iterable<NamedStreet>;
  roads: RoadNetwork;
  walks: RoadNetwork;
  ground: GroundSampler;
  obstacles: Obstacles;
}

export interface StreetArrival {
  pose: GeoScooterState;
  onFoot: boolean;
  /** The nearest place cars may go, for whatever the player was driving. Null when they still are, or were not. */
  park: GeoScooterState | null;
  street: string;
}

/** A house stands this far from its street at most; the index puts a street's middle on the street itself. */
const REACH_M = 180;
/** Carriageway and name are drawn from the same line, give or take what the tile's grid rounds away. */
const SAME_LINE_M = 7;
const SAME_WAY_DEG = 32;
/** Keep off the junction: corners belong to two streets. */
const OFF_CORNER_M = 9;
const LOOK_AHEAD_M = [12, 28, 48] as const;
const PARK_REACH_M = 90;
const BODY_M = 0.35;
const CAR_M = 1;

/**
 * @param door where the house is, or the middle of the street
 * @param driving whether there is a vehicle to bring along
 * @returns null when no street of that name passes here
 */
export function arriveOnStreet(city: ArrivalCity, name: string, door: LngLat, driving: boolean, nearElevationM: number): StreetArrival | null {
  const names = [...city.names];
  const street = namedStreetAt(names, door, name, REACH_M);
  if (!street) return null;
  const facing = openEnd(names, street);
  const spot = offCorner(names, city.roads, street, facing);
  const road = along(city.roads, spot, street.bearingDeg);
  const walk = road ? null : along(city.walks, spot, street.bearingDeg);
  const height = (at: LngLat): number => city.ground(at[0], at[1], nearElevationM) ?? nearElevationM;

  if (driving && !walk) {
    if (!road) return { pose: createScooter(spot, facing, height(spot)), onFoot: false, park: null, street: street.name };
    const { segment } = road;
    const way = segment.oneway ? segment.bearingDeg : closerTo(segment.bearingDeg, facing);
    // People drive on the right here.
    const at = segment.oneway || segment.widthM < 5.4 ? road.at : clear(city, road.at, way + 90, segment.widthM / 4, height(road.at), CAR_M);
    return { pose: createScooter(at, way, height(at)), onFoot: false, park: null, street: street.name };
  }
  const nearest = driving ? city.roads.nearest(spot, PARK_REACH_M) : null;
  const park = nearest ? createScooter(nearest.at, nearest.segment.bearingDeg, height(nearest.at)) : null;
  const at = road ? pavement(city, names, street.name, road, door, facing, height) : spot;
  return { pose: createScooter(at, facing, height(at)), onFoot: true, park, street: street.name };
}

/** The way along the street in which more of it lies ahead. */
function openEnd(names: readonly NamedStreet[], { at, bearingDeg, name }: NamedSpot): number {
  const ahead = (bearing: number): number => LOOK_AHEAD_M.filter((metres) => namedStreetAt(names, travel(at, bearing, metres), name, 9)).length;
  const back = (bearingDeg + 180) % 360;
  return ahead(back) > ahead(bearingDeg) ? back : bearingDeg;
}

/** A few steps up the street from a crossing, if there is one right here. */
function offCorner(names: readonly NamedStreet[], roads: RoadNetwork, street: NamedSpot, facing: number): LngLat {
  const crossing = [...roads.near(street.at, OFF_CORNER_M)].some((segment) => Math.abs(sideways(segment.bearingDeg, street.bearingDeg)) > SAME_WAY_DEG && roads.spotOn(segment, street.at).distanceM < OFF_CORNER_M);
  if (!crossing) return street.at;
  return namedStreetAt(names, travel(street.at, facing, OFF_CORNER_M), street.name, 6)?.at ?? street.at;
}

/** The carriageway or footway that is the street itself, not one that meets it here. */
function along(network: RoadNetwork, at: LngLat, bearingDeg: number): SegmentSpot | null {
  let best: SegmentSpot | null = null;
  for (const segment of network.near(at, SAME_LINE_M)) {
    if (Math.abs(sideways(segment.bearingDeg, bearingDeg)) > SAME_WAY_DEG) continue;
    const spot = network.spotOn(segment, at);
    if (spot.distanceM < (best?.distanceM ?? SAME_LINE_M)) best = spot;
  }
  return best;
}

/** Where a tree, a parked skip or a house leaves no room, a few steps up or down the street usually do. */
const STEPS_M = [0, 4, -4, 8, -8, 13, -13, 20, -20] as const;
/** Room to walk off in, not a wall in the face. */
const FREE_AHEAD_M = 3;

/** On the pavement, on the side the house is on; on the other when something stands there. */
function pavement(city: ArrivalCity, names: readonly NamedStreet[], name: string, road: SegmentSpot, door: LngLat, facing: number, height: (at: LngLat) => number): LngLat {
  const right = metersBetween(travel(road.at, facing + 90, 4), door) <= metersBetween(travel(road.at, facing - 90, 4), door) ? 90 : -90;
  let fallback: LngLat | null = null;
  for (const step of STEPS_M) {
    const up = step === 0 ? road.at : namedStreetAt(names, travel(road.at, facing, step), name, 3)?.at;
    const here = up && (step === 0 ? road : along(city.roads, up, road.segment.bearingDeg));
    if (!here) continue;
    const { at, segment } = here;
    const { sidewalkM } = ROAD_SPECS[segment.kind];
    const outM = segment.widthM / 2 + (sidewalkM > 0 ? sidewalkM * 0.5 : -0.6);
    for (const side of [right, -right]) {
      const spot = clear(city, at, facing + side, outM, height(at), BODY_M);
      fallback ??= spot;
      // The far side of one carriageway may be the middle of the next.
      if ([...city.roads.near(spot, 9)].some((other) => city.roads.spotOn(other, spot).distanceM < other.widthM / 2 - 0.7)) continue;
      if (metersBetween(spot, at) > outM - 0.35 && metersBetween(spot, clear(city, spot, facing, FREE_AHEAD_M, height(spot), BODY_M)) > FREE_AHEAD_M - 0.4) return spot;
    }
  }
  return fallback ?? road.at;
}

/** As far that way as there is room for a body this wide. */
function clear(city: ArrivalCity, from: LngLat, bearing: number, metres: number, height: number, halfM: number): LngLat {
  let at = from;
  for (let gone = 0.3; gone <= metres; gone += 0.3) {
    const next = travel(from, bearing, gone);
    const moved = city.obstacles(at, next, height, halfM);
    if (moved.hit || moved.kept < 0.9) return at;
    at = next;
  }
  return at;
}

/** A bearing or its opposite, whichever is nearer to another. */
function closerTo(bearing: number, wanted: number): number {
  return Math.abs(bearingDelta(bearing, wanted)) <= 90 ? bearing : (bearing + 180) % 360;
}

/** How far two lines are from parallel, degrees, whichever way each is drawn. */
function sideways(a: number, b: number): number {
  return bearingDelta(closerTo(a, b), b);
}
