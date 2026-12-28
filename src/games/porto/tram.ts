/**
 * Eléctrico 22: the yellow-and-wood heritage tram on its loop of the Baixa, from Carmo down Rua dos Clérigos, across
 * Praça da Liberdade, up 31 de Janeiro to Batalha and back by Passos Manuel. The track is the one mapped in the street
 * tiles, so the car runs on the rails drawn in the road. It keeps to its timetable whoever is in the way, but it does brake.
 */
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, bearingBetween, clamp, metersBetween, travel, type GeoScooterState } from './geoPhysics';
import type { LngLat, VehicleId } from './types';
import { getVehicle, type Contact } from './vehicles';

/** The loop, clockwise on the map, closed: the last point runs on into the first. */
export const TRAM_22: readonly LngLat[] = [
  [-8.616028, 41.14723], [-8.616098, 41.147177], [-8.61613, 41.147133], [-8.616355, 41.14601], [-8.616339, 41.145945], [-8.616312, 41.145913], [-8.616259, 41.145869],
  [-8.616189, 41.145828], [-8.616012, 41.145743], [-8.615862, 41.145687], [-8.615786, 41.145667], [-8.61533, 41.145578], [-8.615035, 41.145566], [-8.614515, 41.145586],
  [-8.614381, 41.145606], [-8.614279, 41.145626], [-8.613512, 41.145828], [-8.613415, 41.145848], [-8.611645, 41.146022], [-8.611001, 41.146034], [-8.610304, 41.146075],
  [-8.607193, 41.146123], [-8.607091, 41.146236], [-8.60686, 41.146911], [-8.606871, 41.146988], [-8.606892, 41.147024], [-8.606946, 41.147064], [-8.607016, 41.147089],
  [-8.609253, 41.147545], [-8.611109, 41.147892], [-8.612106, 41.147973], [-8.612187, 41.148014], [-8.612294, 41.148115], [-8.612342, 41.148139], [-8.612916, 41.148288],
  [-8.614118, 41.148385], [-8.614209, 41.148389], [-8.614279, 41.148377], [-8.614354, 41.148349], [-8.614408, 41.1483], [-8.614547, 41.147876], [-8.614644, 41.147695],
  [-8.614971, 41.147287], [-8.615014, 41.147242], [-8.615046, 41.147222], [-8.6151, 41.147206], [-8.615245, 41.147194], [-8.615899, 41.147258], [-8.615969, 41.14725],
];

/** Where it waits for passengers. */
export const TRAM_STOPS: readonly { name: string; at: LngLat }[] = [
  { name: 'Carmo', at: [-8.61613, 41.147133] },
  { name: 'Clérigos', at: [-8.614381, 41.145606] },
  { name: 'Praça da Liberdade', at: [-8.611645, 41.146022] },
  { name: 'Batalha', at: [-8.607193, 41.146123] },
  { name: 'Aliados', at: [-8.611109, 41.147892] },
];

/** A Brill 28 of 1928: eight and a half metres of varnished wood on a single truck. */
export const TRAM_BODY = { halfLengthM: 4.25, halfWidthM: 1.12, heightM: 3.25, truckM: 1.6, massKg: 9_500 } as const;
const CRUISE_MS = 6.4;
const ACCEL = 0.9;
const BRAKE = 1.6;
const HARD_BRAKE = 3.6;
const DWELL_S = 7;
const STOP_REACH_M = 1.2;
/** Something on the rails this close ahead stops it. */
const LOOK_M = 16;
const HALT_M = 5.5;
/** The bell again, at somebody who will not move. */
const BELL_EVERY_S = 2.6;

export interface TramPose {
  at: LngLat;
  bearingDeg: number;
}

/** The track as one measured line that closes on itself. */
export class TramLine {
  readonly lengthM: number;
  private readonly marks: number[] = [0];

  constructor(readonly path: readonly LngLat[]) {
    for (let i = 0; i < path.length; i += 1) this.marks.push(this.marks[i]! + metersBetween(path[i]!, path[(i + 1) % path.length]!));
    this.lengthM = this.marks[path.length]!;
  }

  /** The point this far round the loop, from the first one. */
  at(distanceM: number): LngLat {
    const { path, marks, lengthM } = this;
    const along = ((distanceM % lengthM) + lengthM) % lengthM;
    let low = 0;
    let high = path.length;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (marks[middle]! <= along) low = middle;
      else high = middle;
    }
    const [from, to] = [path[low]!, path[(low + 1) % path.length]!];
    const span = marks[low + 1]! - marks[low]!;
    const t = span > 0 ? (along - marks[low]!) / span : 0;
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  }

  /** A car standing on its truck: the middle of the body, and the way it points. */
  pose(distanceM: number, truckM: number = TRAM_BODY.truckM): TramPose {
    const [rear, front] = [this.at(distanceM - truckM), this.at(distanceM + truckM)];
    return { at: [(rear[0] + front[0]) / 2, (rear[1] + front[1]) / 2], bearingDeg: bearingBetween(rear, front) };
  }

  /** How far round the loop the nearest point of the track to `at` is, and how far off it lies. */
  nearest(at: LngLat): { alongM: number; offM: number } {
    const { path, marks } = this;
    let best = { alongM: 0, offM: Infinity };
    for (let i = 0; i < path.length; i += 1) {
      const [a, b] = [path[i]!, path[(i + 1) % path.length]!];
      const span = marks[i + 1]! - marks[i]!;
      if (span === 0) continue;
      const heading = bearingBetween(a, b);
      const toward = metersBetween(a, at) * Math.cos(((bearingBetween(a, at) - heading) * Math.PI) / 180);
      const along = clamp(toward, 0, span);
      const offM = metersBetween(travel(a, heading, along), at);
      if (offM < best.offM) best = { alongM: marks[i]! + along, offM };
    }
    return best;
  }

  /** Metres ahead round the loop from one mark to another. */
  ahead(fromM: number, toM: number): number {
    return (((toM - fromM) % this.lengthM) + this.lengthM) % this.lengthM;
  }
}

export const LINE_22 = new TramLine(TRAM_22);

export type TramEvent = { type: 'tramBell'; at: LngLat };

/** One tram on a line. */
export class Tram {
  /** Of its middle, round the loop. */
  distanceM: number;
  speedMs = 0;
  /** Seconds left at a stop. */
  dwellS = 0;
  private bellS = 0;
  private readonly stopsM: readonly number[];
  private nextStop: number;
  private events: TramEvent[] = [];

  constructor(
    readonly line: TramLine = LINE_22,
    startM = 0,
    stops: readonly { at: LngLat }[] = TRAM_STOPS,
  ) {
    this.distanceM = startM;
    this.stopsM = stops.map(({ at }) => line.nearest(at).alongM).sort((a, b) => a - b);
    this.nextStop = this.stopsM.findIndex((mark) => line.ahead(startM, mark) > STOP_REACH_M && mark >= startM % line.lengthM);
    if (this.nextStop < 0) this.nextStop = 0;
  }

  get pose(): TramPose {
    return this.line.pose(this.distanceM);
  }

  drainEvents(): TramEvent[] {
    const { events } = this;
    this.events = [];
    return events;
  }

  /** How far ahead on the rails a body is, if it is on them within sight; null otherwise. */
  sees(at: LngLat, halfWidthM: number): number | null {
    const { alongM, offM } = this.line.nearest(at);
    if (offM > TRAM_BODY.halfWidthM + halfWidthM + 0.3) return null;
    const gap = this.line.ahead(this.distanceM, alongM) - TRAM_BODY.halfLengthM;
    return gap > -1 && gap < LOOK_M ? Math.max(0, gap) : null;
  }

  /** @param blockedM metres of clear rail ahead of the cab before something stands on it; null = clear */
  step(dt: number, blockedM: number | null): void {
    if (!(dt > 0)) return;
    this.bellS = Math.max(0, this.bellS - dt);
    if (this.dwellS > 0) {
      this.dwellS -= dt;
      this.speedMs = 0;
      // Two strokes of the gong, and off.
      if (this.dwellS <= 0) this.ring();
      return;
    }
    const round = this.stopsM.length > 0 ? this.line.ahead(this.distanceM, this.stopsM[this.nextStop]!) : Infinity;
    // A hair past the mark is at it, not a whole lap short of it.
    const toStop = round > this.line.lengthM - STOP_REACH_M ? 0 : round;
    // Fast enough to get there, slow enough to stop there.
    let wanted = Math.min(CRUISE_MS, Math.sqrt(2 * BRAKE * Math.max(0, toStop - 0.3)));
    let brake = BRAKE;
    if (blockedM !== null) {
      wanted = Math.min(wanted, blockedM <= HALT_M ? 0 : Math.sqrt(2 * BRAKE * (blockedM - HALT_M)));
      brake = HARD_BRAKE;
      if (this.bellS === 0) this.ring();
    }
    this.speedMs = wanted > this.speedMs ? Math.min(wanted, this.speedMs + ACCEL * dt) : Math.max(wanted, this.speedMs - brake * dt);
    const move = Math.min(this.speedMs * dt, Math.max(0, toStop));
    this.distanceM = (this.distanceM + move) % this.line.lengthM;
    if (toStop - move <= STOP_REACH_M && this.speedMs < 0.3 && blockedM === null) {
      this.dwellS = DWELL_S;
      this.speedMs = 0;
      this.nextStop = (this.nextStop + 1) % this.stopsM.length;
    }
  }

  private ring(): void {
    this.bellS = BELL_EVERY_S;
    this.events.push({ type: 'tramBell', at: this.pose.at });
  }
}

/**
 * Where a body touches the tram, if it does: the car is a row of circles along its length, like every other vehicle here,
 * so things slide off its corners instead of catching on them. The bearing points from the tram to the body.
 */
export function tramContact(tram: TramPose, kind: VehicleId | null, body: Readonly<GeoScooterState>): Contact | null {
  const at: LngLat = [body.lng, body.lat];
  if (metersBetween(tram.at, at) > TRAM_BODY.halfLengthM + 6) return null;
  const { halfLengthM, halfWidthM } = kind ? getVehicle(kind) : { halfLengthM: 0.45, halfWidthM: 0.45 };
  const reach = Math.max(0, halfLengthM - halfWidthM);
  const theirs = reach > 0.3 ? [-1, 0, 1].map((side) => travel(at, body.bearingDeg, side * reach)) : [at];
  const spine = TRAM_BODY.halfLengthM - TRAM_BODY.halfWidthM;
  let best: Contact | null = null;
  for (let i = -3; i <= 3; i += 1) {
    const mine = travel(tram.at, tram.bearingDeg, (i / 3) * spine);
    for (const point of theirs) {
      const overlapM = TRAM_BODY.halfWidthM + halfWidthM - metersBetween(mine, point);
      if (overlapM > (best?.overlapM ?? 0)) best = { overlapM, bearingDeg: bearingBetween(mine, point) };
    }
  }
  return best;
}

/** A camera keeps this far off the tram's panels: more than its own near plane. */
export const TRAM_VIEW_MARGIN_M = 0.4;

/**
 * Metres from one point towards another before the line runs into the tram's body: the whole way when it does not, or
 * when it passes over the roof. A camera that follows somebody riding beside the tram stops short of its side instead of
 * sitting among the seats. Heights are above the rails under the tram.
 */
export function clearOfTram(tram: TramPose, from: LngLat, to: LngLat, fromHeightM: number, toHeightM: number): number {
  const total = metersBetween(from, to);
  if (total < 1e-6) return total;
  const turn = (tram.bearingDeg * Math.PI) / 180;
  /** Along the car and across it, from its middle. */
  const within = ([lng, lat]: LngLat): [along: number, across: number] => {
    const [east, north] = [(lng - tram.at[0]) * METERS_PER_DEG_LNG, (lat - tram.at[1]) * METERS_PER_DEG_LAT];
    return [east * Math.sin(turn) + north * Math.cos(turn), east * Math.cos(turn) - north * Math.sin(turn)];
  };
  const [start, end] = [within(from), within(to)];
  const half = [TRAM_BODY.halfLengthM + TRAM_VIEW_MARGIN_M, TRAM_BODY.halfWidthM + TRAM_VIEW_MARGIN_M];
  // The part of the line, as fractions of it, that lies inside the car's outline.
  let [enter, leave] = [0, 1];
  for (const axis of [0, 1] as const) {
    const run = end[axis] - start[axis];
    if (Math.abs(run) < 1e-9) {
      if (Math.abs(start[axis]) >= half[axis]!) return total;
      continue;
    }
    const [a, b] = [(-half[axis]! - start[axis]) / run, (half[axis]! - start[axis]) / run];
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
    if (enter >= leave) return total;
  }
  const heightAt = (fraction: number): number => fromHeightM + (toHeightM - fromHeightM) * fraction;
  // Over the roof all the way across: the tram is under the line, not in it.
  if (Math.min(heightAt(enter), heightAt(leave)) > TRAM_BODY.heightM + TRAM_VIEW_MARGIN_M) return total;
  return total * enter;
}
