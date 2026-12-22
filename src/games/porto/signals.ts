/** Traffic lights: where they stand and what they show. A pure function of time, so lamps and drivers always agree. */
import { bearingDelta, metersBetween } from './geoPhysics';
import type { LngLat } from './types';

export interface SignalJunction {
  at: LngLat;
  /** Compass bearing of the street that gets the first green. */
  axisDeg: number;
  seed: number;
}

export type Aspect = 'green' | 'amber' | 'red';

const GREEN_S = 13;
const AMBER_S = 2.6;
const CLEAR_S = 1.8;
const HALF_S = GREEN_S + AMBER_S + CLEAR_S;

/** What someone driving along `headingDeg` sees at a junction. */
export function aspectFor({ axisDeg, seed }: SignalJunction, headingDeg: number, timeS: number): Aspect {
  const off = Math.abs(bearingDelta(axisDeg, headingDeg));
  const main = off < 45 || off > 135;
  const t = (timeS + seed * 2 * HALF_S + (main ? 0 : HALF_S)) % (2 * HALF_S);
  return t < GREEN_S ? 'green' : t < GREEN_S + AMBER_S ? 'amber' : 'red';
}

/** Every signalled junction around the player. */
export class SignalMap {
  private readonly tiles = new Map<string, readonly SignalJunction[]>();

  set(key: string, junctions: readonly SignalJunction[]): void {
    this.tiles.set(key, junctions);
  }

  delete(key: string): void {
    this.tiles.delete(key);
  }

  near(at: LngLat, withinM: number): SignalJunction | null {
    let best: SignalJunction | null = null;
    let distance = withinM;
    for (const junctions of this.tiles.values()) {
      for (const junction of junctions) {
        const d = metersBetween(junction.at, at);
        if (d >= distance) continue;
        best = junction;
        distance = d;
      }
    }
    return best;
  }
}
