/** What a built chunk puts in the way of wheels and in the path of feet: trunks, posts and zebra crossings. Pure. */
import type { ChunkData } from './chunkBuilder';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, metersBetween, wrapBearing } from './geoPhysics';
import type { LngLat } from './types';
import type { Pole, PoleKind } from './walls';

/** How stout each thing is where a bumper meets it. */
export const TRUNK_M = 0.48;
export const LAMP_POST_M = 0.24;
export const NAME_POST_M = 0.16;

/** Every tree, lamp post, traffic light and name post of a chunk, as pillars to run into. */
export function polesOf({ trees, lamps, signals, posts }: Pick<ChunkData, 'trees' | 'lamps' | 'signals' | 'posts'>, origin: LngLat): Pole[] {
  const poles: Pole[] = [];
  const stand = (rows: Float32Array, size: number, kind: PoleKind, radiusM: number, heightAt: (row: number) => number): void => {
    for (let row = 0; row < rows.length; row += size) poles.push({ at: place(origin, rows[row]!, rows[row + 2]!), radiusM, heightM: heightAt(row), kind });
  };
  stand(trees, 6, 'tree', TRUNK_M, (row) => trees[row + 3]!);
  stand(lamps, 5, 'lamp', LAMP_POST_M, (row) => (lamps[row + 4] === 1 ? 8.8 : 4.6));
  stand(signals, 7, 'signal', LAMP_POST_M, () => 5.7);
  stand(posts, 4, 'post', NAME_POST_M, () => 3);
  return poles;
}

/** A zebra crossing over a street. */
export interface Crossing {
  at: LngLat;
  /** Which way the street runs. */
  streetDeg: number;
  /** From the middle to either kerb. */
  halfM: number;
}

export function crossingsOf({ zebras }: Pick<ChunkData, 'zebras'>, origin: LngLat): Crossing[] {
  const out: Crossing[] = [];
  for (let row = 0; row < zebras.length; row += 5) {
    const [x, z, dx, dz, halfM] = zebras.subarray(row, row + 5) as unknown as [number, number, number, number, number];
    out.push({ at: place(origin, x, z), streetDeg: wrapBearing((Math.atan2(dx, -dz) * 180) / Math.PI), halfM });
  }
  return out;
}

/** The crossings of every chunk that stands. */
export class CrossingMap {
  private readonly chunks = new Map<string, readonly Crossing[]>();

  set(key: string, crossings: readonly Crossing[]): void {
    this.chunks.set(key, crossings);
  }

  delete(key: string): void {
    this.chunks.delete(key);
  }

  near(at: LngLat, withinM: number): Crossing | null {
    let best: Crossing | null = null;
    let distance = withinM;
    for (const crossings of this.chunks.values()) {
      for (const crossing of crossings) {
        const metres = metersBetween(crossing.at, at);
        if (metres >= distance) continue;
        best = crossing;
        distance = metres;
      }
    }
    return best;
  }
}

function place([lng, lat]: LngLat, x: number, z: number): LngLat {
  return [lng + x / METERS_PER_DEG_LNG, lat - z / METERS_PER_DEG_LAT];
}
