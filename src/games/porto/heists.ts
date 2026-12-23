/** Five places worth robbing, and the armoured vans that drive between them. */
import { clamp, metersBetween } from './geoPhysics';
import type { HeistId, LngLat } from './types';

export interface HeistTarget {
  id: HeistId;
  name: string;
  /** The vault door, on the pavement outside: where one has to stand to crack it. */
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
/** From this far off a vault is somewhere to go; from this close, on foot, it can be cracked. */
export const HEIST_RANGE_M = 18;
export const VAULT_REACH_M = 7;
/** From the flank of an armoured van. */
export const VAN_RANGE_M = 6;
/** Drilling a vault with its alarm ringing, and working on one whose alarm an EMP bolt has put out. */
export const HEIST_SECONDS = 5;
export const HEIST_SILENT_SECONDS = 2.6;
export const VAN_SECONDS = 2.2;
/** An emptied vault is worth coming back to after this long; the other four are not empty yet. */
export const HEIST_COOLDOWN_S = 240;
/** An EMP bolt that lands this close to a vault knocks its alarm out, for this long. */
export const ALARM_REACH_M = 14;
export const ALARM_SILENCE_S = 40;
/** A vault opened in silence is noticed by somebody in the end. */
export const SILENT_STARS = 1;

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
  /** Wanted stars for it: with the alarm out, far fewer. */
  stars: number;
  /** How long the job takes. */
  seconds: number;
  /** The alarm is out: nobody hears a thing until the vault is found open. */
  silent: boolean;
  /** Close enough to see, not to do: it takes being on foot at the door. */
  needs: 'foot' | null;
}

/** Keeps the cooldowns, the alarms and the robbery under way. */
export class HeistDesk {
  private readonly readyAt = new Map<HeistId, number>();
  private readonly quietUntil = new Map<HeistId, number>();
  private clock = 0;
  private run: { offer: HeistOffer; time: number } | null = null;

  isReady(id: HeistId): boolean {
    return this.clock >= (this.readyAt.get(id) ?? 0);
  }

  /** Has an EMP bolt put this vault's alarm out for now? */
  isSilenced(id: HeistId): boolean {
    return this.clock < (this.quietUntil.get(id) ?? 0);
  }

  /** An EMP bolt landed at `at`: the alarm of any vault within reach goes dark. Returns the vault, if there was one. */
  jam(at: LngLat): HeistTarget | null {
    const vault = HEISTS.find((heist) => metersBetween(at, heist.at) <= ALARM_REACH_M) ?? null;
    if (vault) this.quietUntil.set(vault.id, this.clock + ALARM_SILENCE_S);
    return vault;
  }

  /** 0..1 through the robbery under way; 0 when there is none. */
  get progress(): number {
    return this.run ? clamp(this.run.time / this.run.offer.seconds, 0, 1) : 0;
  }

  get active(): HeistOffer | null {
    return this.run?.offer ?? null;
  }

  /**
   * What can be robbed from here right now. A van alongside beats a building nearby.
   *
   * @param onFoot vaults are cracked by hand, standing at the door
   */
  offerAt(at: LngLat, van: { id: number; distanceM: number } | null, onFoot = true): HeistOffer | null {
    if (van && van.distanceM <= VAN_RANGE_M) return { ref: { van: van.id }, name: 'Armored Van', amountEur: VAN_PAYOUT_EUR, stars: VAN_STARS, seconds: VAN_SECONDS, silent: false, needs: null };
    for (const { id, name, at: vault, payoutEur, stars } of HEISTS) {
      const distance = metersBetween(at, vault);
      if (!this.isReady(id) || distance > HEIST_RANGE_M) continue;
      const silent = this.isSilenced(id);
      return { ref: { place: id }, name, amountEur: payoutEur, stars: silent ? SILENT_STARS : stars, seconds: silent ? HEIST_SILENT_SECONDS : HEIST_SECONDS, silent, needs: onFoot && distance <= VAULT_REACH_M ? null : 'foot' };
    }
    return null;
  }

  start(offer: HeistOffer): void {
    if (offer.needs === null) this.run ??= { offer, time: 0 };
  }

  /** Advance the robbery. Leaving calls it off. Returns the offer in the step that finishes it. */
  step(dt: number, inReach: HeistOffer | null): HeistOffer | null {
    this.clock += dt;
    const { run } = this;
    if (!run) return null;
    if (!inReach || inReach.needs !== null || !sameTarget(inReach.ref, run.offer.ref)) {
      this.run = null;
      return null;
    }
    run.time += dt;
    if (run.time < run.offer.seconds) return null;
    this.run = null;
    if ('place' in run.offer.ref) this.readyAt.set(run.offer.ref.place, this.clock + HEIST_COOLDOWN_S);
    return run.offer;
  }

  cancel(): void {
    this.run = null;
  }
}
