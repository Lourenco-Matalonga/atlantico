/** What a built chunk puts in the way of wheels and in the path of feet: trunks, posts and zebra crossings. Pure. */
import type { ChunkData } from './chunkBuilder';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, metersBetween, wrapBearing } from './geoPhysics';
import type { LngLat } from './types';
import type { Pole, PoleKind } from './walls';

/** How stout each thing is where a bumper meets it. */
export const TRUNK_M = 0.48;
export const LAMP_POST_M = 0.24;
export const NAME_POST_M = 0.16;

/** The small things on a pavement, by the number a chunk gives each: granite bollards, litter bins, pillar boxes, café tables, and washing on a balcony. */
export const CLUTTER = { bollard: 0, bin: 1, postbox: 2, table: 3, laundry: 4 } as const;
/** x, y, z, yaw, kind, and a 0..1 that picks its colour. */
export const CLUTTER_ROW = 6;
/** How stout each is where a bumper meets it, and how tall. Washing hangs out of reach of anything. */
export const CLUTTER_BODY: Readonly<Record<number, { radiusM: number; heightM: number }>> = {
  [CLUTTER.bollard]: { radiusM: 0.17, heightM: 0.85 },
  [CLUTTER.bin]: { radiusM: 0.26, heightM: 1.05 },
  [CLUTTER.postbox]: { radiusM: 0.24, heightM: 1.4 },
  [CLUTTER.table]: { radiusM: 0.5, heightM: 0.78 },
};

/** Every tree, lamp post, traffic light, name post, bollard, bin and café table of a chunk, as pillars to run into. */
export function polesOf({ trees, lamps, signals, posts, clutter }: Pick<ChunkData, 'trees' | 'lamps' | 'signals' | 'posts'> & Partial<Pick<ChunkData, 'clutter'>>, origin: LngLat): Pole[] {
  const poles: Pole[] = [];
  const stand = (rows: Float32Array, size: number, kind: PoleKind, radiusM: number, heightAt: (row: number) => number): void => {
    for (let row = 0; row < rows.length; row += size) poles.push({ at: place(origin, rows[row]!, rows[row + 2]!), radiusM, heightM: heightAt(row), kind });
  };
  stand(trees, 6, 'tree', TRUNK_M, (row) => trees[row + 3]!);
  stand(lamps, 5, 'lamp', LAMP_POST_M, (row) => (lamps[row + 4] === 1 ? 8.8 : 4.6));
  stand(signals, 7, 'signal', LAMP_POST_M, () => 5.7);
  stand(posts, 4, 'post', NAME_POST_M, () => 3);
  for (let row = 0; clutter && row < clutter.length; row += CLUTTER_ROW) {
    const body = CLUTTER_BODY[clutter[row + 4]!];
    if (body) poles.push({ at: place(origin, clutter[row]!, clutter[row + 2]!), radiusM: body.radiusM, heightM: body.heightM, kind: 'post' });
  }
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
