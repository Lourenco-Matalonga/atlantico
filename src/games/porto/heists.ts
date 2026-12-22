/** Five places worth robbing, and the armoured vans that drive between them. */
import { clamp, metersBetween } from './geoPhysics';
import type { HeistId, LngLat } from './types';

export interface HeistTarget {
  id: HeistId;
  name: string;
  /** The ring in the street outside, clear of the walls so it can be seen and driven into. */
  at: LngLat;
  payoutEur: number;
  /** Wanted stars once the vault is open. */
  stars: number;
}

export const HEISTS: readonly HeistTarget[] = [
  { id: 'banco-aliados', name: 'Banco dos Aliados', at: [-8.6108, 41.1481], payoutEur: 15_000, stars: 3 },
  { id: 'ourivesaria-catarina', name: 'Ourivesaria Santa Catarina', at: [-8.605981, 41.1494], payoutEur: 8_500, stars: 2 },
  { id: 'caves-tesouro', name: 'Caves do Tesouro', at: [-8.6145, 41.1377], payoutEur: 12_000, stars: 2 },
  { id: 'cofre-sao-bento', name: 'Cofre de São Bento', at: [-8.6107, 41.1456], payoutEur: 6_500, stars: 2 },
  { id: 'foz-marina', name: 'Foz Marina Vault', at: [-8.674309, 41.14863], payoutEur: 10_000, stars: 2 },
];

export const VAN_PAYOUT_EUR = 5_000;
export const VAN_STARS = 2;
export const HEIST_RANGE_M = 18;
/** From the flank of an armoured van. */
export const VAN_RANGE_M = 6;
export const HEIST_SECONDS = 2.2;
export const HEIST_COOLDOWN_S = 45;

/** What is being robbed: a fixed target, or a van by its vehicle id. */
export type HeistRef = { place: HeistId } | { van: number };

export function sameTarget(a: HeistRef, b: HeistRef): boolean {
  return 'place' in a ? 'place' in b && a.place === b.place : 'van' in b && a.van === b.van;
}

export function getHeist(id: HeistId): HeistTarget {
  const found = HEISTS.find((heist) => heist.id === id);
  if (!found) throw new Error(`Unknown heist: ${id}`);
  return found;
}

export interface HeistOffer {
  ref: HeistRef;
  name: string;
  amountEur: number;
  stars: number;
}

/** Keeps the cooldowns and the robbery under way. */
export class HeistDesk {
  private readonly readyAt = new Map<HeistId, number>();
  private clock = 0;
  private run: { offer: HeistOffer; time: number } | null = null;

  isReady(id: HeistId): boolean {
    return this.clock >= (this.readyAt.get(id) ?? 0);
  }

  /** 0..1 through the robbery under way; 0 when there is none. */
  get progress(): number {
    return this.run ? clamp(this.run.time / HEIST_SECONDS, 0, 1) : 0;
  }

  get active(): HeistOffer | null {
    return this.run?.offer ?? null;
  }

  /** What can be robbed from here right now. A van alongside beats a building nearby. */
  offerAt(at: LngLat, van: { id: number; distanceM: number } | null): HeistOffer | null {
    if (van && van.distanceM <= VAN_RANGE_M) return { ref: { van: van.id }, name: 'Armored Van', amountEur: VAN_PAYOUT_EUR, stars: VAN_STARS };
    for (const { id, name, at: vault, payoutEur, stars } of HEISTS) {
      if (this.isReady(id) && metersBetween(at, vault) <= HEIST_RANGE_M) return { ref: { place: id }, name, amountEur: payoutEur, stars };
    }
    return null;
  }

  start(offer: HeistOffer): void {
    this.run ??= { offer, time: 0 };
  }

  /** Advance the robbery. Leaving calls it off. Returns the offer in the step that finishes it. */
  step(dt: number, inReach: HeistOffer | null): HeistOffer | null {
    this.clock += dt;
    const { run } = this;
    if (!run) return null;
    if (!inReach || !sameTarget(inReach.ref, run.offer.ref)) {
      this.run = null;
      return null;
    }
    run.time += dt;
    if (run.time < HEIST_SECONDS) return null;
    this.run = null;
    if ('place' in run.offer.ref) this.readyAt.set(run.offer.ref.place, this.clock + HEIST_COOLDOWN_S);
    return run.offer;
  }

  cancel(): void {
    this.run = null;
  }
}
