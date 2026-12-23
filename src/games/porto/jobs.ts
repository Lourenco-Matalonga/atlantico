/** Courier work: pick something up, take it across town before it gets cold. The honest way to make money, and the first thing there is to do. */
import { clamp, metersBetween } from './geoPhysics';
import type { RoadNetwork, SegmentSpot } from './roads';
import type { LngLat } from './types';

export interface Job {
  cargo: string;
  from: LngLat;
  to: LngLat;
  toName: string;
  payEur: number;
  /** On top, in full, when it arrives within `parS`; it shrinks from then on and is gone at twice that. */
  tipEur: number;
  parS: number;
}

export type JobStage = 'pickup' | 'delivery';

export type JobEvent = { type: 'jobPicked'; cargo: string; toName: string } | { type: 'jobDone'; payEur: number; tipEur: number; seconds: number; count: number };

/** Lunch for the cellar workers across the river: every newcomer's first job, over the lower deck of the bridge. */
export const FIRST_JOB: Job = { cargo: 'Hot francesinha', from: [-8.60669, 41.14151], to: [-8.61295, 41.13781], toName: 'the Port cellars', payEur: 300, tipEur: 100, parS: 130 };

export const JOB_REACH_M = 13;
/** Slow enough to hand something over. */
export const HANDOVER_MS = 8;
const CARGO = ['Hot francesinha', 'Box of pastéis de nata', 'Case of port wine', 'Flowers from Bolhão', 'Bag of bifanas', 'Hand-painted azulejos', 'Tins of sardines', 'Concert tickets', 'Fresh pão de ló', 'Sheet music'] as const;
/** A breather between one delivery and the next offer, seconds. */
const REST_S = 9;
const RETRY_S = 1.5;
/** An offer this far behind is not worth going back for, and a customer this far off has eaten something else. */
const FORGOTTEN_M = 700;
const TOO_FAR_M = 2_600;
/** Streets are not straight, but a way three times as long as the crow flies is no way at all. */
const DETOUR = 2.4;
const PAY_BASE_EUR = 60;
const PAY_PER_M = 0.22;
/** What an easy ride manages between the lights. */
const EASY_MS = 7.5;

export interface JobView {
  at: LngLat;
  speedMs: number;
  /** Not wanted and not robbing anybody. */
  free: boolean;
  roads: RoadNetwork;
  nameOf: (at: LngLat) => string | null;
  random: () => number;
}

export class JobDesk {
  job: Job | null = null;
  stage: JobStage = 'pickup';
  /** Seconds since it was picked up. */
  clockS = 0;
  private restS = REST_S;
  /** What was carried last: nobody orders the same thing twice running. */
  private last: string = FIRST_JOB.cargo;
  private events: JobEvent[] = [];

  /** @param done deliveries already made, in this life or an earlier one */
  constructor(public done: number) {
    if (done > 0) return;
    this.job = FIRST_JOB;
    this.stage = 'delivery';
  }

  /** Where to go now. */
  get target(): LngLat | null {
    return this.job && (this.stage === 'pickup' ? this.job.from : this.job.to);
  }

  /** The tip as it stands. */
  get tipEur(): number {
    if (!this.job) return 0;
    return Math.round((this.job.tipEur * clamp(2 - this.clockS / this.job.parS, 0, 1)) / 5) * 5;
  }

  drainEvents(): JobEvent[] {
    const { events } = this;
    this.events = [];
    return events;
  }

  step(dt: number, view: JobView): void {
    const { at, speedMs, free } = view;
    const { job, target } = this;
    if (!job || !target) {
      if (!free) return;
      this.restS -= dt;
      if (this.restS > 0) return;
      this.restS = RETRY_S;
      this.job = this.offer(view);
      this.stage = 'pickup';
      this.clockS = 0;
      return;
    }
    const distance = metersBetween(at, target);
    if (distance > (this.stage === 'pickup' ? FORGOTTEN_M : TOO_FAR_M)) {
      this.drop();
      return;
    }
    if (this.stage === 'delivery') this.clockS += dt;
    // Nobody signs for anything with a siren coming up the street.
    if (!free || distance > JOB_REACH_M || Math.abs(speedMs) > HANDOVER_MS) return;
    if (this.stage === 'pickup') {
      this.stage = 'delivery';
      this.clockS = 0;
      this.events.push({ type: 'jobPicked', cargo: job.cargo, toName: job.toName });
      return;
    }
    this.done += 1;
    this.events.push({ type: 'jobDone', payEur: job.payEur, tipEur: this.tipEur, seconds: this.clockS, count: this.done });
    this.drop();
  }

  /** Forget the job: another one comes along. */
  drop(): void {
    this.job = null;
    this.stage = 'pickup';
    this.clockS = 0;
    this.restS = REST_S;
  }

  /** Something to fetch round the corner, to be taken a few streets further. Null when the streets here do not allow it yet. */
  private offer({ at, roads, nameOf, random }: JobView): Job | null {
    const usable = ({ segment }: SegmentSpot): boolean => !segment.bridge && segment.lengthM > 14 && segment.kind !== 'motorway' && segment.kind !== 'trunk' && segment.widthM >= 5;
    const from = roads.randomSpot(at, 90, 330, random, usable)?.at;
    const to = from && roads.randomSpot(from, 420, 1_250, random, usable)?.at;
    if (!from || !to) return null;
    const metres = wayLength(roads.route(from, to, 0));
    if (metres === null || metres > metersBetween(from, to) * DETOUR || wayLength(roads.route(at, from, 0)) === null) return null;
    const payEur = Math.round((PAY_BASE_EUR + metres * PAY_PER_M) / 5) * 5;
    const goods = CARGO.filter((cargo) => cargo !== this.last);
    this.last = goods[Math.floor(random() * goods.length)]!;
    return { cargo: this.last, from, to, toName: nameOf(to) ?? 'the customer', payEur, tipEur: Math.round((payEur * 0.4) / 5) * 5, parS: Math.round(12 + metres / EASY_MS) };
  }
}

function wayLength(way: readonly LngLat[] | null): number | null {
  return way && way.reduce((sum, point, i) => (i === 0 ? 0 : sum + metersBetween(way[i - 1]!, point)), 0);
}
