/**
 * The streamed city as something to stand on and run into: what is underfoot, what is in the way, and where the river is.
 * The engine, the tests and the benchmarks all ask this one, so what is measured is what is played.
 */
import { keepOffDeck, keepOnDeck, onAnyDeck, rideSurface } from './bridges';
import type { DemLoader } from './demLoader';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, trustedElevation, type GroundSampler, type Obstacles, type SlideResult } from './geoPhysics';
import { slidePastPosts } from './heroSites';
import type { CityStream } from './osmTileStream';
import { ROAD_SPECS } from './osmTiles';
import type { SegmentSpot } from './roads';
import { ROAD_LIFT_M } from './surfaceMap';
import type { LngLat } from './types';

/** Whoever is this close to the middle of a street beside a bridge deck is on a slip lane, and merges onto it. */
const SLIP_LANE_M = 4;
/** And no slip lane lies further below its deck than this: a street down the bank beside a bridge is not one. */
const SLIP_LIP_M = 0.3;
/** No street over the water is wider than this from its middle to its railing. */
const SPAN_REACH_M = 12;
/** Whoever is a little over the railing already is eased back, not flung. */
const EASE_BACK_M = 0.08;
/** Higher than this above the river bed there is still air under one's feet. */
const AFLOAT_M = 3;

/** Ground that rises more than this for every metre is a rock face or a retaining wall: nobody walks or drives up it. */
const SCARP_GRADE = 0.9;
/** Rises are measured over this far, so that a kerb is none. */
const SCARP_STEP_M = 1.2;
/** Unless a street or steps climb it: Porto has a few that nearly do. This far past their edge still counts. */
const BESIDE_STREET_M = 0.6;
const WIDEST_WAY_M = 11;

type City = Pick<CityStream, 'surface' | 'walls' | 'water' | 'roads' | 'spans'> & Partial<Pick<CityStream, 'walks' | 'footways'>>;

export class CityWorld {
  constructor(
    private readonly city: City,
    private readonly dem: Pick<DemLoader, 'sampleElevation'>,
  ) {}

  /** The ground as it is drawn, or the bare hillside where nothing has been built yet. */
  readonly surfaceAt = ([lng, lat]: LngLat): number | null => this.city.surface.at(lng, lat) ?? this.dem.sampleElevation(lng, lat);

  /** What wheels and feet stand on: graded streets, kerbs, pavements, open ground and bridge decks. Everyone asks here. */
  readonly ground: GroundSampler = (lng, lat, nearElevationM) => {
    const built = this.city.surface.at(lng, lat);
    if (built !== null) return rideSurface(lng, lat, nearElevationM, built);
    const bare = trustedElevation(this.dem.sampleElevation(lng, lat), nearElevationM);
    return rideSurface(lng, lat, nearElevationM, bare === null ? null : bare + ROAD_LIFT_M);
  };

  /** Height above the ground, for passing over a wall or under a bridge. */
  aboveGround(at: LngLat, elevationM: number): number {
    return Math.max(0, elevationM - (this.surfaceAt(at) ?? elevationM));
  }

  /** Houses, trees, posts, railings and the river block the way, unless one is above them. So do the hero buildings no map calls a house. */
  readonly obstacles: Obstacles = (from, to, elevationM, clearanceM) => {
    const free = this.throughCity(from, to, elevationM, clearanceM);
    const post = slidePastPosts(from, free.at, clearanceM);
    return post ? { ...free, at: post.at, kept: free.kept * post.kept, hit: free.hit ?? { kind: 'wall', normal: post.normal } } : free;
  };

  private readonly throughCity: Obstacles = (from, to, elevationM, clearanceM) => {
    const railed = keepOnDeck(from, to, elevationM, clearanceM);
    if (railed) return railed;
    // The railings turn away whoever comes at a deck from the side. A street that runs level beside one is its slip lane, and merges.
    const barred = keepOffDeck(from, to, elevationM, clearanceM);
    const kerb = barred && (barred.lipM > SLIP_LIP_M || !this.city.roads.nearest(from, SLIP_LANE_M)) ? barred : null;
    const above = this.aboveGround(from, elevationM);
    const scarp = above < SCARP_STEP_M ? this.belowScarp(from, kerb?.at ?? to) : null;
    const slid = this.city.walls.slide(from, scarp?.at ?? kerb?.at ?? to, above, clearanceM);
    const past: SlideResult = scarp ? { ...slid, kept: slid.kept * scarp.kept, hit: slid.hit ?? scarp.hit } : slid;
    const held = (free: SlideResult): SlideResult => (kerb ? { ...free, kept: free.kept * kerb.kept, hit: free.hit ?? kerb.hit } : free);
    // Onto the end of a great bridge, at its own height: the deck takes over from the shore.
    if (onAnyDeck(past.at, elevationM)) return held(past);
    // Streets on small bridges and quayside viaducts carry whoever is on them across, as far as their railings. A bridge
    // somewhere overhead, or a street beside this one, carries nobody: everywhere else the shore is the end of the road.
    const span = this.city.spans.nearest(past.at, SPAN_REACH_M);
    if (span) {
      const edge = railingOf(span, clearanceM);
      if (span.distanceM <= edge) return held(past);
      const start = this.city.spans.nearest(from, SPAN_REACH_M);
      if (start && start.distanceM <= railingOf(start, 0) && this.city.water.contains(past.at)) return held(alongSpan(span, from, past, Math.max(edge, start.distanceM - EASE_BACK_M)));
    }
    const dry = this.city.water.slide(from, past.at, above, clearanceM);
    return held(dry.kept < past.kept ? dry : { ...past, at: dry.at });
  };

  /** A move up a rock face loses its climb and slides along the foot of it. Null when there is none. */
  private belowScarp(from: LngLat, to: LngLat): SlideResult | null {
    const { surface } = this.city;
    const [east, north] = [(to[0] - from[0]) * METERS_PER_DEG_LNG, (to[1] - from[1]) * METERS_PER_DEG_LAT];
    const wanted = Math.hypot(east, north);
    const here = surface.at(from[0], from[1]);
    if (here === null || wanted < 1e-6) return null;
    const step = SCARP_STEP_M;
    const [aheadX, aheadY] = [(east / wanted) * step, (north / wanted) * step];
    const levelAt = (dx: number, dy: number): number => surface.at(from[0] + dx / METERS_PER_DEG_LNG, from[1] + dy / METERS_PER_DEG_LAT) ?? here;
    if (levelAt(aheadX, aheadY) <= here) return null;
    // How steep the face itself is, not the line taken up it: a slanting run at a wall is still a run at a wall.
    let [gx, gy] = [0, 0];
    for (const [x, y] of [[0, 0], [aheadX, aheadY]] as const) {
      const [sx, sy] = [(levelAt(x + step / 2, y) - levelAt(x - step / 2, y)) / step, (levelAt(x, y + step / 2) - levelAt(x, y - step / 2)) / step];
      if (Math.hypot(sx, sy) > Math.hypot(gx, gy)) [gx, gy] = [sx, sy];
    }
    const steep = Math.hypot(gx, gy);
    if (steep < SCARP_GRADE || onAnyDeck(from, here)) return null;
    if (this.onWay(from) && this.onWay([from[0] + aheadX / METERS_PER_DEG_LNG, from[1] + aheadY / METERS_PER_DEG_LAT])) return null;
    const [ux, uy] = [gx / steep, gy / steep];
    const climb = Math.max(0, east * ux + north * uy);
    const [alongX, alongY] = [east - climb * ux, north - climb * uy];
    return { at: [from[0] + alongX / METERS_PER_DEG_LNG, from[1] + alongY / METERS_PER_DEG_LAT], kept: Math.hypot(alongX, alongY) / wanted, hit: { kind: 'wall', normal: [-ux, -uy] } };
  }

  /** On a street, its pavement, or a way for people on foot. */
  private onWay(at: LngLat): boolean {
    const { roads, walks, footways } = this.city;
    return [roads, walks, footways].some((ways, i) => {
      const spot = ways?.nearest(at, WIDEST_WAY_M);
      return spot !== null && spot !== undefined && spot.distanceM < spot.segment.widthM / 2 + (i === 0 ? ROAD_SPECS[spot.segment.kind].sidewalkM : 0) + BESIDE_STREET_M;
    });
  }

  /** Is whoever is here in the river, or about to be? Nobody is on a bridge, however far below it they are looking from. */
  readonly afloat = (at: LngLat, elevationM: number): boolean => {
    if (!this.city.water.contains(at) || this.aboveGround(at, elevationM) > AFLOAT_M || onAnyDeck(at, elevationM)) return false;
    const span = this.city.spans.nearest(at, SPAN_REACH_M);
    return !span || span.distanceM > railingOf(span, 0) + 0.2;
  };
}

/** From the middle of a street over water to as near its railing as a body this wide gets. */
function railingOf({ segment }: SegmentSpot, clearanceM = 0.5): number {
  return Math.max(0.5, segment.widthM / 2 + ROAD_SPECS[segment.kind].sidewalkM - clearanceM);
}

/** A move that would go over the side of a small bridge slides along its railing. */
function alongSpan(span: SegmentSpot, from: LngLat, past: SlideResult, edgeM: number): SlideResult {
  const [east, north] = [(past.at[0] - span.at[0]) * METERS_PER_DEG_LNG, (past.at[1] - span.at[1]) * METERS_PER_DEG_LAT];
  const out = Math.hypot(east, north);
  if (out <= edgeM || out < 1e-6) return past;
  const at: LngLat = [span.at[0] + ((east / out) * edgeM) / METERS_PER_DEG_LNG, span.at[1] + ((north / out) * edgeM) / METERS_PER_DEG_LAT];
  const wanted = Math.hypot((past.at[0] - from[0]) * METERS_PER_DEG_LNG, (past.at[1] - from[1]) * METERS_PER_DEG_LAT);
  const moved = Math.hypot((at[0] - from[0]) * METERS_PER_DEG_LNG, (at[1] - from[1]) * METERS_PER_DEG_LAT);
  return { at, kept: wanted < 1e-6 ? past.kept : past.kept * Math.min(1, moved / wanted), hit: { kind: 'railing', normal: [-east / out, -north / out] } };
}

