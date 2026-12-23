/** Officers on foot. A cruiser cannot follow into an alley, so whoever rides in it gets out and runs. */
import { bearingBetween, bearingDelta, clamp, createScooter, metersBetween, travel, type GeoScooterState } from './geoPhysics';
import type { LngLat } from './types';
import { getVehicle } from './vehicles';
import { wayAlong } from './wayfinding';
import { positionOf, type World } from './world';

/** A hand on the shoulder: this near, on the same level, and it is only a matter of a moment. */
export const GRAB_M = 1.7;
const GRAB_HEIGHT_M = 2.5;
/** Close enough to lay hands on somebody without standing in their shoes. */
const ARM_M = 0.8;
/** Faster than anybody jogs, slower than anybody sprints: a fresh runner gets away, one who is out of breath does not. */
const OFFICER_MS = 6;
const OFFICER_MS_PER_STAR = 0.25;
/** In full kit nobody keeps that up for ever. */
const FRESH_S = 26;
const TIRED = 0.78;
/** They give up the chase on foot this far from their car, or this long after losing sight. */
const LEASH_M = 130;
const LOST_S = 5;
const EYES_M = 55;
/** Out of the way of a bumper: this far, and winded for this long. */
const DIVE_M = 1.2;
const DIVE_S = 2.6;
/** Kept apart from everybody else's numbers. */
const FIRST_ID = 6_000_001;
const ID_STEP = 6;
/** Is this number, among people on foot, somebody in uniform? */
export const isOfficer = (id: number): boolean => id >= FIRST_ID;

export interface Officer {
  id: number;
  pose: GeoScooterState;
  /** The car they came in, and go back to. */
  carId: number;
  runS: number;
  lostS: number;
  /** Getting up again. */
  downS: number;
  path: LngLat[] | null;
  routeS: number;
  /** Feeling along a wall: which way, and for how long. */
  aside: number;
  asideS: number;
  returning: boolean;
}

export interface FootChase {
  player: Readonly<GeoScooterState>;
  playerOnFoot: boolean;
  /** Somebody in uniform sees the player. */
  seen: boolean;
  stars: number;
}

export class FootPatrol {
  readonly officers: Officer[] = [];
  private issued = 0;

  reset(): void {
    this.officers.length = 0;
  }

  isOut(carId: number): boolean {
    return this.officers.some((officer) => officer.carId === carId);
  }

  /** Out of the passenger door, on the side the player is on. */
  deploy(carId: number, car: Readonly<GeoScooterState>, player: LngLat, world: World): Officer {
    const at = positionOf(car);
    const side = bearingDelta(car.bearingDeg, bearingBetween(at, player)) >= 0 ? 90 : -90;
    const door = world.obstacles(at, travel(at, car.bearingDeg + side, getVehicle('police').halfWidthM + 0.5), car.elevationM, 0.3).at;
    this.issued += 1;
    const officer: Officer = {
      id: FIRST_ID + this.issued * ID_STEP,
      pose: createScooter(door, bearingBetween(door, player), world.ground(door[0], door[1], car.elevationM) ?? car.elevationM),
      carId,
      runS: 0,
      lostS: 0,
      downS: 0,
      path: null,
      routeS: 0,
      aside: 1,
      asideS: 0,
      returning: false,
    };
    this.officers.push(officer);
    return officer;
  }

  /** Is anybody close enough to lay a hand on the player? */
  grabs({ lng, lat, elevationM, hopHeight }: Readonly<GeoScooterState>): boolean {
    return this.officers.some(({ pose, downS }) => downS === 0 && Math.abs(pose.elevationM - elevationM - hopHeight) < GRAB_HEIGHT_M && metersBetween(positionOf(pose), [lng, lat]) < GRAB_M);
  }

  sees(at: LngLat, elevationM: number, world: Pick<World, 'sight'>): boolean {
    return this.officers.some(({ pose, downS }) => {
      const distance = metersBetween(positionOf(pose), at);
      return downS === 0 && distance < EYES_M && Math.abs(pose.elevationM - elevationM) < 12 && world.sight(positionOf(pose), at) >= distance - 1.5;
    });
  }

  /** @param carAt where an officer's own car is now, or null when it is gone */
  step(dt: number, chase: FootChase, carAt: (carId: number) => LngLat | null, unseen: (at: LngLat) => boolean, world: World): void {
    const player = positionOf(chase.player);
    for (const officer of [...this.officers]) {
      officer.downS = Math.max(0, officer.downS - dt);
      officer.runS += dt;
      const at = positionOf(officer.pose);
      const home = carAt(officer.carId);
      officer.lostS = chase.seen ? 0 : officer.lostS + dt;
      const far = home !== null && metersBetween(home, at) > LEASH_M;
      officer.returning = !chase.playerOnFoot || far || officer.lostS > LOST_S || chase.stars === 0;
      const goal = officer.returning ? home : player;
      if (goal === null || (officer.returning && metersBetween(goal, at) < 2.6)) {
        // Back in the car, or walking off round a corner when there is none left.
        if (goal !== null || unseen(at)) this.officers.splice(this.officers.indexOf(officer), 1);
        else officer.pose = { ...officer.pose, speedMs: 0 };
        continue;
      }
      if (officer.downS > 0) {
        officer.pose = { ...officer.pose, speedMs: 0 };
        continue;
      }
      this.run(officer, dt, goal, chase.stars, world);
    }
  }

  /** Nobody stands still for a bumper: whoever is in front of one jumps aside, and takes a moment to get up. */
  dodge(vehicle: Readonly<GeoScooterState>, halfLengthM: number, halfWidthM: number, world: World): Officer | null {
    const at = positionOf(vehicle);
    for (const officer of this.officers) {
      const here = positionOf(officer.pose);
      const distance = metersBetween(at, here);
      if (officer.downS > 0 || distance > halfLengthM + 1.5 || Math.abs(officer.pose.elevationM - vehicle.elevationM) > 2) continue;
      const off = (bearingDelta(vehicle.bearingDeg, bearingBetween(at, here)) * Math.PI) / 180;
      const [ahead, aside] = [Math.cos(off) * distance, Math.sin(off) * distance];
      if (Math.abs(ahead) > halfLengthM + 0.5 || Math.abs(aside) > halfWidthM + 0.4) continue;
      const clear = world.obstacles(here, travel(here, vehicle.bearingDeg + (aside >= 0 ? 90 : -90), halfWidthM + DIVE_M - Math.abs(aside)), officer.pose.elevationM, 0.3).at;
      officer.pose = { ...officer.pose, lng: clear[0], lat: clear[1], speedMs: 0 };
      officer.downS = DIVE_S;
      return officer;
    }
    return null;
  }

  private run(officer: Officer, dt: number, goal: LngLat, stars: number, world: World): void {
    const at = positionOf(officer.pose);
    const { elevationM } = officer.pose;
    officer.routeS -= dt;
    if (officer.routeS <= 0) {
      officer.routeS = 0.7;
      const span = metersBetween(at, goal);
      officer.path = world.sight(at, goal) >= span - 1.2 ? null : wayAlong(world.roads, at, elevationM, goal, officer.pose.bearingDeg, elevationM);
    }
    const { path } = officer;
    while (path && path.length > 1 && metersBetween(at, path[0]!) < 3) path.shift();
    const to = path?.[0] ?? goal;
    officer.asideS = Math.max(0, officer.asideS - dt);
    const heading = bearingBetween(at, to) + (officer.asideS > 0 ? officer.aside * 62 : 0);
    const pace = (OFFICER_MS + OFFICER_MS_PER_STAR * (stars - 1)) * (officer.runS > FRESH_S ? TIRED : 1) * (officer.returning ? 0.85 : 1);
    const stride = Math.min(pace * dt, Math.max(0, metersBetween(at, to) - (to === goal && !officer.returning ? ARM_M : 0)));
    const moved = world.obstacles(at, travel(at, heading, stride), elevationM, 0.35);
    // Into a wall: feel along it, and the other way the next time.
    if (moved.kept < 0.35 && officer.asideS === 0) {
      officer.asideS = 0.8;
      officer.aside = -officer.aside;
    }
    const gone = metersBetween(at, moved.at);
    const turn = clamp(bearingDelta(officer.pose.bearingDeg, heading), -540 * dt, 540 * dt);
    officer.pose = {
      ...officer.pose,
      lng: moved.at[0],
      lat: moved.at[1],
      bearingDeg: (officer.pose.bearingDeg + turn + 360) % 360,
      elevationM: world.ground(moved.at[0], moved.at[1], elevationM) ?? elevationM,
      speedMs: dt > 0 ? gone / dt : 0,
      distanceM: officer.pose.distanceM + gone,
    };
  }
}
