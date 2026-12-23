/** The Douro and the Atlantic as places nobody can drive or walk into. Bridges pass overhead. */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, type SlideResult } from './geoPhysics';
import type { LngLat } from './types';
import { WallMap } from './walls';

/** Taller than any hop, lower than the lowest bridge deck. */
const SHORE_HEIGHT_M = 4;

interface Body {
  rings: readonly (readonly LngLat[])[];
  west: number;
  east: number;
  south: number;
  north: number;
}

/** Twice the signed area; positive runs counter-clockwise. */
function turn(ring: readonly LngLat[]): number {
  return ring.reduce((sum, a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    return sum + (a[0] - ring[0]![0]) * (b[1] - ring[0]![1]) - (b[0] - ring[0]![0]) * (a[1] - ring[0]![1]);
  }, 0);
}

/** Is a point inside a polygon with holes (even-odd)? */
export function insideRings(rings: readonly (readonly LngLat[])[], [lng, lat]: LngLat): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const a = ring[i]!;
      const b = ring[j]!;
      if (a[1] > lat !== b[1] > lat && lng < ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
  }
  return inside;
}

export class WaterMap {
  private readonly bodies = new Map<string, Body[]>();
  private readonly shore = new WallMap();

  /** @param polygons each an outline followed by its islands */
  set(key: string, polygons: readonly (readonly (readonly LngLat[])[])[]): void {
    this.delete(key);
    // Water on the left of every edge, whichever way the map drew it.
    const wound = polygons.map((rings) => rings.map((ring, i) => (turn(ring) > 0 === (i === 0) ? ring : [...ring].reverse())));
    this.bodies.set(
      key,
      wound.map((rings) => {
        const lngs = rings[0]!.map((p) => p[0]);
        const lats = rings[0]!.map((p) => p[1]);
        return { rings, west: Math.min(...lngs), east: Math.max(...lngs), south: Math.min(...lats), north: Math.max(...lats) };
      }),
    );
    this.shore.add(wound.map((rings) => ({ rings, heightM: SHORE_HEIGHT_M, minHeightM: 0 })), key);
  }

  delete(key: string): void {
    if (this.bodies.delete(key)) this.shore.remove(key);
  }

  /** The outline of every piece of water that reaches into a box, for whoever wants to draw it. */
  *outlines(west: number, south: number, east: number, north: number): Iterable<readonly LngLat[]> {
    for (const bodies of this.bodies.values()) {
      for (const body of bodies) if (body.east >= west && body.west <= east && body.north >= south && body.south <= north) yield body.rings[0]!;
    }
  }

  contains(at: LngLat): boolean {
    for (const bodies of this.bodies.values()) {
      for (const { rings, west, east, south, north } of bodies) {
        if (at[0] >= west && at[0] <= east && at[1] >= south && at[1] <= north && insideRings(rings, at)) return true;
      }
    }
    return false;
  }

  /** Slide a body along the shore instead of into the water. */
  slide(from: LngLat, to: LngLat, aboveGroundM: number, radiusM?: number): SlideResult {
    const past = this.shore.slide(from, to, aboveGroundM, radiusM);
    return past.hit ? { ...past, hit: { ...past.hit, kind: 'water' } } : past;
  }

  /** Nearest dry spot within reach, or null: for anyone set down in the river. */
  ashore(at: LngLat, maxM: number): LngLat | null {
    if (!this.contains(at)) return at;
    for (let reach = 6; reach <= maxM; reach += 6) {
      for (let k = 0; k < 16; k += 1) {
        const angle = (k / 16) * Math.PI * 2;
        const spot: LngLat = [at[0] + (Math.cos(angle) * reach) / METERS_PER_DEG_LNG, at[1] + (Math.sin(angle) * reach) / METERS_PER_DEG_LAT];
        if (!this.contains(spot)) return spot;
      }
    }
    return null;
  }
}
