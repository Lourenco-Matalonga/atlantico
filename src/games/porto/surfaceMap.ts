/** The ground as it is drawn, for whatever stands or rolls on it: graded streets, kerbs, pavements and open terrain. */
import { bilinear } from './demLoader';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from './geoPhysics';
import type { Rect } from './localTile';
import type { LngLat } from './types';

/** Heights above the graded ground. */
export const ROAD_LIFT_M = 0.05;
export const PATH_LIFT_M = 0.08;
export const SIDEWALK_LIFT_M = 0.19;
/** A tyre or a foot climbs a kerb over this distance; a step in the data would be a jolt. */
const KERB_RAMP_M = 0.25;

/** How far the paving stands above the ground, from the signed distances to the kerb, the pavement's edge and a path's edge. */
export function liftAt(roadM: number, walkM: number, pathM: number): number {
  if (roadM <= 0) return ROAD_LIFT_M;
  const paving = ROAD_LIFT_M + (SIDEWALK_LIFT_M - ROAD_LIFT_M) * Math.min(1, (roadM - Math.max(0, walkM)) / KERB_RAMP_M);
  if (walkM <= 0) return paving;
  return Math.max(paving * Math.max(0, 1 - walkM / KERB_RAMP_M), pathM <= 0 ? PATH_LIFT_M : 0);
}

/** One chunk of it, on its street grid. */
export interface SurfaceGrid {
  /** Grid squares along the chunk's side. */
  cells: number;
  /** `(cells + 1)²` graded heights, metres. */
  ground: Float32Array;
  /** Signed distances on the same grid, centimetres: to the kerb, to the pavement's outer edge, to the edge of a footpath. */
  road: Int16Array;
  walk: Int16Array;
  path: Int16Array;
}

export const gridBuffers = ({ ground, road, walk, path }: SurfaceGrid): ArrayBuffer[] => [ground, road, walk, path].map((a) => a.buffer as ArrayBuffer);

interface Placed extends SurfaceGrid {
  west: number;
  north: number;
  perDegLng: number;
  perDegLat: number;
}

export class SurfaceMap {
  private readonly grids = new Map<string, Placed>();
  /** Whoever asked last will ask again from the same place. */
  private last: Placed | null = null;

  /** @param rect where the grid lies, in metres east and south of `origin` */
  set(key: string, origin: LngLat, rect: Rect, grid: SurfaceGrid): void {
    this.grids.set(key, {
      ...grid,
      west: origin[0] + rect.x0 / METERS_PER_DEG_LNG,
      north: origin[1] - rect.z0 / METERS_PER_DEG_LAT,
      perDegLng: (METERS_PER_DEG_LNG * grid.cells) / (rect.x1 - rect.x0),
      perDegLat: (METERS_PER_DEG_LAT * grid.cells) / (rect.z1 - rect.z0),
    });
  }

  delete(key: string): void {
    this.grids.delete(key);
    this.last = null;
  }

  /** Height of whatever is underfoot, or null where nothing has been built. */
  at(lng: number, lat: number): number | null {
    const grid = this.last && holds(this.last, lng, lat) ? this.last : this.find(lng, lat);
    if (!grid) return null;
    this.last = grid;
    const x = (lng - grid.west) * grid.perDegLng;
    const y = (grid.north - lat) * grid.perDegLat;
    const side = grid.cells + 1;
    const read = (field: ArrayLike<number>): number => bilinear(field, side, side, x, y);
    return read(grid.ground) + liftAt(read(grid.road) / 100, read(grid.walk) / 100, read(grid.path) / 100);
  }

  private find(lng: number, lat: number): Placed | null {
    for (const grid of this.grids.values()) if (holds(grid, lng, lat)) return grid;
    return null;
  }
}

function holds({ west, north, perDegLng, perDegLat, cells }: Placed, lng: number, lat: number): boolean {
  const x = (lng - west) * perDegLng;
  const y = (north - lat) * perDegLat;
  return x >= 0 && y >= 0 && x <= cells && y <= cells;
}
