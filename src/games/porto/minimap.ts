/** The radar in the corner: where the city lands on a round dial that turns with the view. Numbers only; the canvas draws them. */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, clamp } from './geoPhysics';
import type { RoadKind } from './roads';
import type { LngLat } from './types';

const DEG = Math.PI / 180;

/** Metres from the middle of the dial to its rim, standing still and flat out. */
export const RADAR_NEAR_M = 150;
export const RADAR_FAR_M = 340;
/** The dial starts to widen above this speed and is all the way out at the other. */
export const RADAR_WIDENS_KMH = 80;
export const RADAR_WIDEST_KMH = 190;

export interface RadarView {
  /** What the dial is centred on. */
  at: LngLat;
  /** Compass bearing at the top of the dial. */
  headingDeg: number;
  /** Metres from centre to rim. */
  rangeM: number;
  /** Pixels from centre to rim. */
  radiusPx: number;
}

export interface RadarPoint {
  /** Pixels right of and below the centre. */
  x: number;
  y: number;
}

/** How much city the dial shows: more of it once there is less time to read it. */
export function radarRange(speedKmh: number): number {
  const fast = clamp((Math.abs(speedKmh) - RADAR_WIDENS_KMH) / (RADAR_WIDEST_KMH - RADAR_WIDENS_KMH), 0, 1);
  // Eased, so the map does not lurch at the threshold.
  return RADAR_NEAR_M + (RADAR_FAR_M - RADAR_NEAR_M) * fast * fast * (3 - 2 * fast);
}

/** A point of the city on the dial. Ahead is up; it may land far outside the rim. */
export function project({ at, headingDeg, rangeM, radiusPx }: RadarView, [lng, lat]: LngLat): RadarPoint {
  const east = (lng - at[0]) * METERS_PER_DEG_LNG;
  const north = (lat - at[1]) * METERS_PER_DEG_LAT;
  const turn = headingDeg * DEG;
  const scale = radiusPx / rangeM;
  return { x: (east * Math.cos(turn) - north * Math.sin(turn)) * scale, y: -(east * Math.sin(turn) + north * Math.cos(turn)) * scale };
}

/** Something worth knowing about even when it is off the map: held at the rim, in its direction. */
export function clampToRim(view: RadarView, point: LngLat, insetPx = 0): RadarPoint & { clamped: boolean } {
  const { x, y } = project(view, point);
  const reach = Math.max(0, view.radiusPx - insetPx);
  const distance = Math.hypot(x, y);
  if (distance <= reach) return { x, y, clamped: false };
  return { x: (x / distance) * reach, y: (y / distance) * reach, clamped: true };
}

/** Where north is on the rim. */
export function northMark({ headingDeg, radiusPx }: Pick<RadarView, 'headingDeg' | 'radiusPx'>, insetPx = 0): RadarPoint {
  const turn = headingDeg * DEG;
  const reach = radiusPx - insetPx;
  return { x: -Math.sin(turn) * reach, y: -Math.cos(turn) * reach };
}

/** How far the player's arrow is turned from straight up, radians clockwise: the view may look elsewhere than the wheels point. */
export function arrowTurn(view: Pick<RadarView, 'headingDeg'>, facingDeg: number): number {
  return ((((facingDeg - view.headingDeg) % 360) + 540) % 360 - 180) * DEG;
}

/** Police blips blink red and blue, twice a second each. */
export function blipTone(timeS: number, index = 0): 'red' | 'blue' {
  return Math.floor(timeS * 4 + index) % 2 === 0 ? 'red' : 'blue';
}

export interface RoadStroke {
  /** Pixels, at any zoom: a map is read, not measured. */
  widthPx: number;
  /** 0..1 from the faintest lane to the brightest avenue. */
  tone: number;
  /** Drawn last, over the small streets. */
  rank: number;
}

const STROKES: Record<RoadKind, RoadStroke> = {
  motorway: { widthPx: 4.2, tone: 1, rank: 3 },
  trunk: { widthPx: 4, tone: 1, rank: 3 },
  primary: { widthPx: 3.4, tone: 0.92, rank: 2 },
  secondary: { widthPx: 2.9, tone: 0.82, rank: 2 },
  tertiary: { widthPx: 2.4, tone: 0.72, rank: 1 },
  minor: { widthPx: 1.8, tone: 0.56, rank: 0 },
  service: { widthPx: 1.1, tone: 0.4, rank: 0 },
};

export function roadStroke(kind: RoadKind): RoadStroke {
  return STROKES[kind];
}

/** Radius of the search ring on the dial, pixels. */
export function ringRadius({ rangeM, radiusPx }: Pick<RadarView, 'rangeM' | 'radiusPx'>, metres: number): number {
  return (Math.max(0, metres) / rangeM) * radiusPx;
}
