/**
 * The open-world game on top of the map: who the player is, what they drive, carry, steal
 * and owe the police. Pure: it asks the city questions through `World` and reports what
 * happened as events, which the engine turns into pictures and sound.
 */
import { fireShot, getGear, nextGear, type ShotTarget } from './combat';
import { bearingBetween, bearingDelta, clamp, createScooter, metersBetween, offsetMeters, stepScooter, travel, type GeoScooterState } from './geoPhysics';
import { HeistDesk, type HeistOffer } from './heists';
import { SPRINT_SPEED_MS, stepOnFoot } from './onFoot';
import { BUST_FINE_EUR, PoliceForce, Wanted, cruisersFor, hitCruiser, type Cruiser } from './police';
import { Traffic, hitStreetVehicle, type StreetVehicle } from './traffic';
import type { GearId, LngLat, Look, SandboxHud, VehicleId } from './types';
import { distanceToVehicle, findContact, getVehicle, reachableVehicle, stepIn, stepOut, type Vehicle } from './vehicles';
import { disguiseRelief } from './wardrobe';
import { positionOf, type World } from './world';

const DEG = Math.PI / 180;
/** Height of a gun barrel above the road, drawn metres. */
const MUZZLE_M = 1.75;
/** Places are robbed standing still or rolling up, not at full tilt. */
const ROB_SPEED_MS = 6;
const ROB_VAN_SPEED_MS = 15;
/** The player is held for a moment before being let go somewhere nearby. */
const BUST_HOLD_S = 1.2;
/** How long the arm stays up after a shot. */
export const AIM_SECONDS = 0.7;
const PERSON_KG = 85;

export interface SandboxInput {
  /** Driving: gas and brake. On foot: away from and towards the camera. 0..1 */
  throttle: number;
  brake: number;
  /** Driving: steer. On foot: sideways. -1..1 */
  steer: number;
  /** Boost, or sprint. */
  boost: boolean;
  /** Pressed this frame: jump on foot, kerb hop on two wheels. */
  jump: boolean;
  /** Held in a car: slides the tail out. Two-wheelers have hopped instead. */
  handbrake: boolean;
  fire: boolean;
  /** Where a mouse click aimed; null = where the camera looks. */
  aimBearing: number | null;
  viewBearing: number;
}

export type SandboxEvent =
  | { type: 'shot'; gear: GearId; from: LngLat; to: LngLat; fromM: number; toM: number; hit: 'vehicle' | 'wall' | null }
  | { type: 'stalled'; at: LngLat; elevationM: number; emp: boolean }
  | { type: 'impact'; at: LngLat; elevationM: number; strength: number }
  | { type: 'honk'; distanceM: number }
  | { type: 'entered' }
  | { type: 'exited' }
  | { type: 'robbing' }
  | { type: 'robbed'; amountEur: number }
  | { type: 'busted'; fineEur: number }
  | { type: 'escaped' }
  | { type: 'disguised'; stars: number }
  /** The balance changed; save it. */
  | { type: 'cash'; totalEur: number }
  /** The player was put somewhere else. */
  | { type: 'moved' };

export interface SandboxOptions {
  start: GeoScooterState;
  look: Look;
  cashEur: number;
  /** Vehicles in the streets around the player. */
  trafficSize: number;
}

/** One solid thing in a collision. */
interface Body {
  kind: VehicleId | null;
  /** Where it is now; earlier contacts in the same step may have moved it. */
  pose(): Readonly<GeoScooterState>;
  massKg: number;
  /** Velocity, metres per second east and north. */
  velocity: readonly [number, number];
  /** Move it and change its velocity, metres and metres per second east and north. */
  react(move: readonly [number, number], kick: readonly [number, number], spin: number): void;
}

export class Sandbox {
  /** The player's body on foot, or the vehicle around them. */
  pose: GeoScooterState;
  /** What the player is driving; null on foot. */
  car: Vehicle | null;
  look: Look;
  gear: GearId = 'unarmed';
  cashEur: number;
  /** Seconds since the trigger was last pulled, and where that shot went. */
  sinceShotS = Infinity;
  aimedAt = 0;
  readonly traffic: Traffic;
  readonly police: PoliceForce;
  readonly wanted = new Wanted();
  readonly heists = new HeistDesk();

  private events: SandboxEvent[] = [];
  private ids = 0;
  /** Vehicles the player has driven; getting back in is not another crime. */
  private readonly owned = new Set<number>();
  private cooldownS = 0;
  private impactS = 0;
  private heldS = 0;

  constructor({ start, look, cashEur, trafficSize }: SandboxOptions) {
    const nextId = (): number => (this.ids += 1);
    this.traffic = new Traffic(trafficSize, nextId);
    this.police = new PoliceForce(nextId);
    this.pose = start;
    this.look = look;
    this.cashEur = cashEur;
    this.car = this.newCar('scooter');
  }

  get onFoot(): boolean {
    return this.car === null;
  }

  /** Under arrest: nothing the player does matters for a moment. */
  get isHeld(): boolean {
    return this.heldS > 0;
  }

  drainEvents(): SandboxEvent[] {
    const { events } = this;
    this.events = [];
    return events;
  }

  // ---------------------------------------------------------------------- actions

  /** E: out of the vehicle, or into the nearest one. */
  toggleVehicle(world: World): void {
    if (this.isHeld) return;
    if (this.car) {
      const { car, pose } = this;
      this.traffic.park(car, pose);
      this.pose = stepOut(car.kind, pose, world.obstacles);
      this.car = null;
      this.events.push({ type: 'exited' });
      return;
    }
    const found = this.reachable();
    if (!found) return;
    const { source, car, pose } = found;
    if (this.isTheft(found)) this.wanted.raise(getVehicle(car.kind).hijackStars);
    if ('lane' in source) {
      if (source.occupied) this.traffic.eject(stepOut(car.kind, pose, world.obstacles), positionOf(this.pose));
      this.traffic.remove(source);
    } else {
      this.police.remove(source);
    }
    this.owned.add(car.id);
    this.pose = stepIn(this.pose, pose);
    this.car = car;
    this.events.push({ type: 'entered' });
  }

  /** Quick call: a vehicle of the player's choice, right here. */
  summon(kind: VehicleId): void {
    if (this.isHeld) return;
    this.pose = { ...this.pose, speedMs: this.car ? this.pose.speedMs : 0, lean: 0, slipDeg: 0, hopHeight: 0, hopVel: 0 };
    this.car = this.newCar(kind);
    this.events.push({ type: 'entered' });
  }

  selectGear(id: GearId): void {
    this.gear = id;
    this.sinceShotS = Infinity;
  }

  cycleGear(): void {
    this.selectGear(nextGear(this.gear));
  }

  /** Change clothes. Out of sight of the police, a new outfit sheds stars. */
  wear(look: Look): void {
    const relief = disguiseRelief(this.look, look, this.wanted.stars, this.police.nearest(positionOf(this.pose)).anyM);
    this.look = look;
    const dropped = this.wanted.disguise(relief);
    if (dropped > 0) this.events.push({ type: 'disguised', stars: dropped });
  }

  /** G: start robbing whatever is in reach. */
  rob(): void {
    const offer = this.offer();
    if (!offer || this.heists.active || this.isHeld) return;
    this.heists.start(offer);
    this.events.push({ type: 'robbing' });
  }

  /** Straighten the player out on a street close by, with everyone else where they are. */
  nudgeTo(pose: GeoScooterState): void {
    this.pose = { ...pose, distanceM: this.pose.distanceM };
  }

  /** Put the player down somewhere else, still in the same vehicle or on the same feet. The stars come along. */
  moveTo(pose: GeoScooterState): void {
    this.nudgeTo(pose);
    this.traffic.reset();
    this.police.reset();
    this.heists.cancel();
  }

  // -------------------------------------------------------------------- simulation

  /** Only the city moves: used while the player looks down from the drone. */
  stepAmbient(dt: number, world: World): void {
    this.traffic.step(dt, { world, focus: this.pose, focusRadiusM: this.halfWidth(), viewBearing: null });
  }

  step(dt: number, input: SandboxInput, world: World): void {
    if (this.heldS > 0) {
      this.heldS -= dt;
      if (this.heldS <= 0) this.release(world);
      return;
    }
    this.movePlayer(dt, input, world);
    const { honks } = this.traffic.step(dt, { world, focus: this.pose, focusRadiusM: this.halfWidth(), viewBearing: input.viewBearing });
    const here = positionOf(this.pose);
    for (const at of honks) this.events.push({ type: 'honk', distanceM: metersBetween(here, at) });
    this.stepPolice(dt, input, world);
    this.collide(dt, world);
    this.shoot(dt, input, world);
    this.stepHeists(dt);

    const { anyM, activeM } = this.police.nearest(positionOf(this.pose));
    const outcome = this.wanted.step(dt, anyM, activeM, this.pose.speedMs);
    if (outcome === 'escaped') this.events.push({ type: 'escaped' });
    else if (outcome === 'busted') this.bust();
  }

  hud(): SandboxHud {
    const reach = this.car ? null : this.reachable();
    const { active, progress } = this.heists;
    const offer = active ?? this.offer();
    return {
      mode: this.car ? 'drive' : 'foot',
      vehicle: this.car?.kind ?? null,
      cashEur: this.cashEur,
      stars: this.wanted.stars,
      escape: Math.round(this.wanted.escape * 20) / 20,
      pinned: Math.round(this.wanted.pinned * 20) / 20,
      gear: this.gear,
      enter: reach ? { vehicle: reach.car.kind, steal: this.isTheft(reach) } : null,
      rob: offer ? { name: offer.name, amountEur: offer.amountEur, progress: Math.round(progress * 100) / 100 } : null,
    };
  }

  /** 0..1: how near the closest wailing cruiser is. */
  sirenLevel(): number {
    if (this.wanted.stars === 0) return 0;
    const { activeM } = this.police.nearest(positionOf(this.pose));
    return clamp(1 - activeM / 170, 0, 1);
  }

  // --------------------------------------------------------------------- internals

  private newCar(kind: VehicleId): Vehicle {
    const car: Vehicle = { id: (this.ids += 1), kind, paint: getVehicle(kind).paints[0]!, loaded: false };
    this.owned.add(car.id);
    return car;
  }

  private halfWidth(): number {
    return this.car ? getVehicle(this.car.kind).halfWidthM : 0.5;
  }

  private topSpeed(): number {
    return this.car ? getVehicle(this.car.kind).handling.boostSpeedMs : SPRINT_SPEED_MS;
  }

  private movePlayer(dt: number, input: SandboxInput, world: World): void {
    const { throttle, brake, steer, boost, jump, viewBearing } = input;
    const spec = this.car && getVehicle(this.car.kind);
    this.pose = spec
      ? stepScooter(this.pose, { throttle, brake, steer, boost, hop: jump, handbrake: input.handbrake && !spec.open }, dt, world.ground, world.obstacles, spec.handling)
      : stepOnFoot(this.pose, { moveX: steer, moveY: throttle - brake, viewBearing, sprint: boost, jump, armed: this.gear !== 'unarmed' }, dt, world.ground, world.obstacles);
  }

  private reachable(): { car: Vehicle; pose: GeoScooterState; source: StreetVehicle | Cruiser } | null {
    const wrap = <T extends StreetVehicle | Cruiser>(source: T) => ({ car: source.car, pose: source.pose, source });
    // Nobody pulls an officer out of a moving patrol car.
    const cruisers = this.police.cruisers.filter((c) => c.stunS > 0 || Math.abs(c.pose.speedMs) < 3);
    return reachableVehicle(positionOf(this.pose), this.pose.elevationM, [...this.traffic.vehicles.map(wrap), ...cruisers.map(wrap)]);
  }

  private isTheft({ car, source }: { car: Vehicle; source: StreetVehicle | Cruiser }): boolean {
    if (this.owned.has(car.id)) return false;
    return !('lane' in source) || source.occupied || car.kind === 'police';
  }

  // -- police

  private stepPolice(dt: number, { viewBearing }: SandboxInput, world: World): void {
    const { stars } = this.wanted;
    const { cruisers } = this.police;
    if (stars === 0) {
      // Case closed: back to patrol.
      for (const { car, pose } of cruisers) this.traffic.merge(car, pose, world);
      this.police.reset();
      return;
    }
    if (cruisers.length < cruisersFor(stars)) {
      const here = positionOf(this.pose);
      const patrol = this.traffic.vehicles.find(({ car, occupied, stunS, pose }) => car.kind === 'police' && occupied && stunS === 0 && metersBetween(here, positionOf(pose)) < 200);
      if (patrol) {
        this.traffic.remove(patrol);
        this.police.recruit(patrol.car, patrol.pose);
      }
    }
    this.police.step(dt, { pose: this.pose, topSpeedMs: this.topSpeed(), stars, viewBearing }, world);
  }

  private bust(): void {
    const fineEur = Math.min(this.cashEur, BUST_FINE_EUR);
    this.cashEur -= fineEur;
    this.heldS = BUST_HOLD_S;
    this.pose = { ...this.pose, speedMs: 0 };
    this.heists.cancel();
    this.events.push({ type: 'busted', fineEur }, { type: 'cash', totalEur: this.cashEur });
  }

  /** Out again a street or two away, on a fresh scooter. */
  private release(world: World): void {
    const here = positionOf(this.pose);
    const spot = world.roads.randomSpot(here, 45, 130, () => world.random(), ({ segment }) => !segment.bridge);
    const at = spot?.at ?? here;
    const elevationM = world.ground(at[0], at[1], this.pose.elevationM) ?? this.pose.elevationM;
    this.moveTo(createScooter(at, spot?.segment.bearingDeg ?? this.pose.bearingDeg, elevationM));
    this.car = this.newCar('scooter');
    this.gear = 'unarmed';
    this.events.push({ type: 'moved' });
  }

  // -- heists

  private offer(): HeistOffer | null {
    const at = positionOf(this.pose);
    const speed = Math.abs(this.pose.speedMs);
    const activeRef = this.heists.active?.ref;
    let van: { id: number; distanceM: number } | null = null;
    if (speed < ROB_VAN_SPEED_MS && (!activeRef || 'van' in activeRef)) {
      if (this.car?.loaded && (!activeRef || ('van' in activeRef && activeRef.van === this.car.id))) {
        van = { id: this.car.id, distanceM: 0 };
      }
      for (const { car, pose } of this.traffic.vehicles) {
        if (!car.loaded || Math.abs(pose.elevationM - this.pose.elevationM) > 4) continue;
        if (activeRef && 'van' in activeRef && activeRef.van !== car.id) continue;
        const distanceM = Math.max(0, distanceToVehicle(at, car.kind, pose) - this.halfWidth());
        if (!van || distanceM < van.distanceM) van = { id: car.id, distanceM };
      }
    }
    const offer = this.heists.offerAt(at, van);
    return offer && 'place' in offer.ref && speed > ROB_SPEED_MS ? null : offer;
  }

  private stepHeists(dt: number): void {
    const target = this.heists.active?.ref;
    const van = target && 'van' in target ? this.traffic.vehicles.find(({ car }) => car.id === target.van) : undefined;
    // The crew pulls over with their hands up.
    if (van) van.haltS = Math.max(van.haltS, 3);
    const done = this.heists.step(dt, target ? this.offer() : null);
    if (!done) return;
    if (van) van.car.loaded = false;
    else if ('van' in done.ref && this.car) this.car.loaded = false;
    this.cashEur += done.amountEur;
    this.wanted.raise(done.stars);
    this.events.push({ type: 'robbed', amountEur: done.amountEur }, { type: 'cash', totalEur: this.cashEur });
  }

  // -- combat

  private shoot(dt: number, input: SandboxInput, world: World): void {
    this.cooldownS = Math.max(0, this.cooldownS - dt);
    this.sinceShotS += dt;
    if (!input.fire || this.cooldownS > 0) return;
    const gear = getGear(this.gear);
    const line = input.aimBearing ?? input.viewBearing;
    this.sinceShotS = 0;
    this.aimedAt = line;
    this.cooldownS = gear.intervalS || 0.45;
    if (gear.rangeM === 0) return;

    const from = positionOf(this.pose);
    const street = this.traffic.vehicles;
    const { cruisers } = this.police;
    const target = ({ car, pose }: StreetVehicle | Cruiser, police: boolean): ShotTarget => ({ id: car.id, at: positionOf(pose), radiusM: getVehicle(car.kind).halfWidthM + 0.35, police });
    const level = ({ pose }: StreetVehicle | Cruiser): boolean => Math.abs(pose.elevationM - this.pose.elevationM) < 14;
    const targets = [...street.filter(level).map((v) => target(v, false)), ...cruisers.filter(level).map((c) => target(c, true))];
    // A click says exactly where. From a moving car, the shooter looks round for the police.
    const assist = input.aimBearing !== null ? { policeDeg: 12, othersDeg: 8 } : this.car ? { policeDeg: 180, othersDeg: 12 } : { policeDeg: 55, othersDeg: 10 };
    const shot = fireShot(gear, from, line, targets, assist, (to) => world.sight(from, to), () => world.random());
    this.aimedAt = shot.bearingDeg;

    const id = shot.hit !== null && shot.hit !== 'wall' ? shot.hit.vehicle : null;
    const cruiser = cruisers.find(({ car }) => car.id === id);
    const civilian = street.find(({ car }) => car.id === id);
    const struck = cruiser ?? civilian;
    const fromM = this.pose.elevationM + this.pose.hopHeight + MUZZLE_M;
    this.events.push({
      type: 'shot',
      gear: gear.id,
      from: travel(from, shot.bearingDeg, Math.min(shot.distanceM * 0.5, this.halfWidth() + 0.5)),
      to: shot.to,
      fromM,
      toM: struck ? struck.pose.elevationM + 1.1 : fromM,
      hit: struck ? 'vehicle' : shot.hit === 'wall' ? 'wall' : null,
    });
    const stalled = cruiser ? hitCruiser(cruiser, gear.damage, gear.stunS) : civilian ? hitStreetVehicle(civilian, gear.damage, gear.stunS) : false;
    if (struck && stalled) this.events.push({ type: 'stalled', at: positionOf(struck.pose), elevationM: struck.pose.elevationM, emp: gear.stunS > 0 });

    // The first shot in public brings the police; the rest add up.
    if (this.wanted.stars === 0) this.wanted.raise(1);
    else this.wanted.addHeat(gear.heat);
  }

  // -- collisions

  private collide(dt: number, world: World): void {
    this.impactS = Math.max(0, this.impactS - dt);
    const player = this.playerBody(world);
    const cruisers = this.police.cruisers.map((c) => cruiserBody(c, world));
    const street = this.traffic.vehicles.map((v) => ({ vehicle: v, body: streetBody(v, world) }));
    for (const { vehicle, body } of street) {
      const closing = bounce(player, body);
      if (closing > 0 && this.car) this.crash(body, closing, vehicle.occupied);
      for (const cruiser of cruisers) bounce(cruiser, body);
    }
    cruisers.forEach((cruiser, i) => {
      const closing = bounce(player, cruiser);
      if (closing > 0 && this.car) this.crash(cruiser, closing, true);
      for (const other of cruisers.slice(i + 1)) bounce(cruiser, other);
    });
  }

  private crash(other: Body, closing: number, offence: boolean): void {
    if (closing < 3 || this.impactS > 0) return;
    this.impactS = 0.3;
    const from = positionOf(this.pose);
    const to = positionOf(other.pose());
    const at = travel(from, bearingBetween(from, to), metersBetween(from, to) / 2);
    this.events.push({ type: 'impact', at, elevationM: this.pose.elevationM, strength: clamp(closing / 18, 0.15, 1) });
    if (offence && closing > 7) this.wanted.addHeat(0.35);
  }

  private playerBody(world: World): Body {
    const heading = this.pose.bearingDeg * DEG;
    const forward = [Math.sin(heading), Math.cos(heading)] as const;
    return {
      kind: this.car?.kind ?? null,
      pose: () => this.pose,
      massKg: this.car ? getVehicle(this.car.kind).massKg : PERSON_KG,
      velocity: [forward[0] * this.pose.speedMs, forward[1] * this.pose.speedMs],
      react: (move, kick) => {
        const from = positionOf(this.pose);
        const { at } = world.obstacles(from, offsetMeters(from, ...move), this.pose.elevationM);
        const speedMs = this.car ? this.pose.speedMs + kick[0] * forward[0] + kick[1] * forward[1] : this.pose.speedMs;
        this.pose = { ...this.pose, lng: at[0], lat: at[1], speedMs };
      },
    };
  }
}

function velocityOf(pose: Readonly<GeoScooterState>, knock: { east: number; north: number }): readonly [number, number] {
  const heading = pose.bearingDeg * DEG;
  return [Math.sin(heading) * pose.speedMs + knock.east, Math.cos(heading) * pose.speedMs + knock.north];
}

function streetBody(v: StreetVehicle, world: World): Body {
  return {
    kind: v.car.kind,
    pose: () => v.pose,
    massKg: getVehicle(v.car.kind).massKg,
    velocity: velocityOf(v.pose, v.knock),
    react: (move, kick, spin) => {
      const from = positionOf(v.pose);
      const { at, kept } = world.obstacles(from, offsetMeters(from, ...move), v.pose.elevationM);
      v.pose = { ...v.pose, lng: at[0], lat: at[1] };
      v.strayed = [v.strayed[0] + move[0] * kept, v.strayed[1] + move[1] * kept];
      v.knock = { east: v.knock.east + kick[0], north: v.knock.north + kick[1], spin: v.knock.spin + spin };
      if (Math.hypot(...kick) > 2.5) v.haltS = Math.max(v.haltS, 2.5);
    },
  };
}

function cruiserBody(c: Cruiser, world: World): Body {
  return {
    kind: c.car.kind,
    pose: () => c.pose,
    massKg: getVehicle(c.car.kind).massKg,
    velocity: velocityOf(c.pose, c.knock),
    react: (move, kick, spin) => {
      const from = positionOf(c.pose);
      const { at } = world.obstacles(from, offsetMeters(from, ...move), c.pose.elevationM);
      c.pose = { ...c.pose, lng: at[0], lat: at[1], speedMs: c.pose.speedMs * 0.9 };
      c.knock = { east: c.knock.east + kick[0], north: c.knock.north + kick[1], spin: c.knock.spin + spin };
    },
  };
}

/** Push two overlapping bodies apart and share their momentum. Returns how fast they met, 0 if they did not. */
function bounce(a: Body, b: Body): number {
  const contact = findContact(a.kind, a.pose(), b.kind, b.pose());
  if (!contact) return 0;
  const { bearingDeg, overlapM } = contact;
  const n = [Math.sin(bearingDeg * DEG), Math.cos(bearingDeg * DEG)] as const;
  const shareA = b.massKg / (a.massKg + b.massKg);
  const closing = (a.velocity[0] - b.velocity[0]) * n[0] + (a.velocity[1] - b.velocity[1]) * n[1];
  const impulse = Math.max(0, closing) * 1.2;
  // Struck off-centre, a body also turns.
  const lever = (from: Body, towards: number): number => Math.sin(bearingDelta(from.pose().bearingDeg, towards) * DEG);
  const push = (sign: number, share: number, turn: number) =>
    [
      [sign * n[0] * overlapM * share, sign * n[1] * overlapM * share],
      [sign * n[0] * impulse * share, sign * n[1] * impulse * share],
      clamp(turn * impulse * share * 7, -170, 170),
    ] as const;
  a.react(...push(-1, shareA, lever(a, bearingDeg)));
  b.react(...push(1, 1 - shareA, lever(b, bearingDeg + 180)));
  return Math.max(0, closing);
}
