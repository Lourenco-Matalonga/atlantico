/**
 * The open-world game in the city: who the player is, what they drive, carry, steal
 * and owe the police. Pure: it asks the city questions through `World` and reports what
 * happened as events, which the engine turns into pictures and sound.
 */
import { BLOOM_HOLD_S, BLOOM_RECOVERY, fireShot, fullMagazines, getGear, nextGear, spreadOf, type ShotTarget } from './combat';
import { COBBLE_GRIP, bearingBetween, bearingDelta, clamp, createScooter, metersBetween, offsetMeters, stepScooter, travel, wrapBearing, type GeoScooterState, type Handling, type Obstruction } from './geoPhysics';
import { GARAGE_EUR, GARAGE_REACH_M, GARAGE_SECONDS, NOTHING, OUTFIT_PRICES, VEHICLE_PRICES, VEST_ARMOR, VEST_EUR, callTerms, repairBill, type Holdings, type Home } from './economy';
import { HeistDesk, type HeistOffer } from './heists';
import { HANDOVER_MS, JOB_REACH_M, JobDesk, type JobEvent } from './jobs';
import { SECOND_WIND, SPRINT_SPEED_MS, nextStamina, stepOnFoot } from './onFoot';
import { RaceDesk, type RaceEvent, type RaceId } from './races';
import { OVER_THE_EDGE, PLUNGE_MS, stepPlunge, type Plunge } from './plunge';
import { BUST_FINE_EUR, PoliceForce, Wanted, cruisersFor, hitCruiser, shunt, type Cruiser, type PoliceShot } from './police';
import { along, type RoadSegment } from './roads';
import { Traffic, hitStreetVehicle, type StreetVehicle } from './traffic';
import { TRAM_BODY, Tram, tramContact } from './tram';
import type { GearId, LngLat, Look, OutfitId, SandboxHud, VehicleId } from './types';
import { SMOKING_WEAR, batter, distanceToVehicle, findContact, getVehicle, powerOf, reachableVehicle, stepIn, stepOut, type Vehicle } from './vehicles';
import { disguiseRelief, getOutfit } from './wardrobe';
import { AMMO_EUR, EMPTY_WORKSHOP, getRespray, tunePrice, tunedHandling, tuningOf, TUNE_PARTS, type ResprayId, type TunePart, type Workshop } from './workshop';
import { NO_KNOCK, applyKnock, isKnocked, metresTo, movedTo, positionOf, type Knock, type World } from './world';

const DEG = Math.PI / 180;
/** What throws sparks when a car is dragged along it. */
const WALL_LIKE: ReadonlySet<Obstruction> = new Set<Obstruction>(['wall', 'railing', 'pier']);
/** Height of a gun barrel above the road. */
const MUZZLE_M = 1.38;
/** Armoured vans are robbed rolling up, not at full tilt. */
const ROB_VAN_SPEED_MS = 15;
/** The player is held for a moment before being let go somewhere nearby. */
const BUST_HOLD_S = 2.8;
/** How long the arm stays up after a shot. */
export const AIM_SECONDS = 0.7;
const PERSON_KG = 85;
/** Nobody moves further than this between two looks at who is touching whom. */
const PLAYER_STEP_S = 1 / 60;
const CITY_STEP_S = 1 / 30;
/** Cars give back this much of a blow on top of sharing it out. */
const BOUNCE = 0.3;
/** Slower than this, a bumper only nudges people aside. */
const KNOCK_DOWN_MS = 2.4;
/** Panels rubbing together this fast throw sparks, this often. */
const SCRAPE_MS = 2.5;
const SCRAPE_EVERY_S = 0.09;
/** A person hit by a car slides no faster than this. */
const THROWN_MS = 5;
/** A gunshot is heard this far off; a silenced bolt and a scuffle only by whoever is near enough to see. */
export const HEARD_M = 70;
const SEEN_M = 28;
/** Out of a door faster than this is a bail-out: the player goes down and slides, and above the second speed it hurts. */
export const BAIL_MS = 4;
const BAIL_HURTS_MS = 9;
/** Drops shorter than this are landed on one's feet. */
export const FALL_SAFE_M = 4;
const FALL_HURT_PER_M = 9;
/** A hard landing shakes a car loose from this height. */
const CAR_DROP_SAFE_M = 2.2;
export const MAX_HEALTH = 100;
/** Left alone and not wanted, wounds close: after this long, this fast. */
const HEAL_AFTER_S = 5;
const HEAL_PER_S = 4;
/** What a vest takes of a bullet. */
const VEST_SHARE = 0.65;
/** The clinic's bill for being carried in. The fine for the stars comes on top: a stretcher is no way out of an arrest. */
export const HOSPITAL_FEE_EUR = 250;
/** The harbour crane's bill for lifting a vehicle out of the river, and what the water does to it. */
export const TOW_FEE_EUR = 40;
const SOAKED_WEAR = 0.15;
/** The river costs some health, and never the last of it. */
const DUNKED_HURT = 10;
/** Fished out, the player stands on the nearest street that is not itself over the water. */
const ASHORE_M = 260;
/** Still in front of the address they looked up. */
const VISIT_M = 70;
/** A vehicle this battered is worth offering to mend. */
const WORTH_MENDING = 0.35;
/** One ram's worth of momentum, in newton-seconds, is one star. */
const RAM_STAR_NS = 32_000;
/** What a crash or somebody knocked down adds during a chase, against what it does out of the blue; and how far bad driving alone can take it. */
const CHASE_HEAT = 0.4;
const RECKLESS_STARS = 3;
/** A bullet into a moving vehicle takes a tyre out this often. */
const TYRE_SHARE = 0.2;
/** With the police after them the player may be put back on the street only from a standstill, and only this often. */
const UNSTICK_EVERY_S = 30;
const STANDING_S = 2;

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
  /** Held on foot with a weapon out: down the sights, over the shoulder. */
  aim?: boolean;
  /** Pressed this frame: a fresh magazine. */
  reload?: boolean;
  /** Where a mouse click aimed; null = where the camera looks. */
  aimBearing: number | null;
  viewBearing: number;
}

export type SandboxEvent =
  | { type: 'shot'; gear: GearId; from: LngLat; to: LngLat; fromM: number; toM: number; hit: 'vehicle' | 'wall' | null }
  /** The police shooting back. */
  | { type: 'policeShot'; from: LngLat; to: LngLat; fromM: number; toM: number; hit: boolean }
  | { type: 'reload'; gear: GearId }
  | { type: 'stalled'; at: LngLat; elevationM: number; emp: boolean }
  /** A tyre shot out. */
  | { type: 'tyre'; at: LngLat; elevationM: number }
  | { type: 'impact'; with: 'vehicle' | Obstruction; at: LngLat; elevationM: number; strength: number }
  /** Panels grinding along each other, or a bike along the road. */
  | { type: 'scrape'; at: LngLat; elevationM: number; against?: 'wall' }
  /** Somebody was knocked over. */
  | { type: 'struck'; at: LngLat; elevationM: number; strength: number }
  | { type: 'honk'; distanceM: number }
  | { type: 'entered' }
  | { type: 'exited' }
  /** Out of the door at speed. */
  | { type: 'bailed'; speedMs: number }
  /** Back on the ground after a drop. */
  | { type: 'landed'; dropM: number }
  | { type: 'hurt'; amount: number; cause: 'fall' | 'shot' | 'crash' | 'bail' }
  | { type: 'robbing'; silent: boolean }
  /** An EMP bolt put a vault's alarm out. */
  | { type: 'jammed'; name: string }
  /** The loot is in the bag, and hot until the police give up. */
  | { type: 'robbed'; amountEur: number }
  /** The loot is safe. */
  | { type: 'banked'; amountEur: number }
  | { type: 'busted'; fineEur: number; lostEur: number; stars: number }
  /** Carried off to the clinic. */
  | { type: 'wasted'; feeEur: number; lostEur: number }
  /** Through the surface of the river. */
  | { type: 'splash'; at: LngLat; elevationM: number; strength: number }
  /** Out of the river again, on a street, in the same vehicle. */
  | { type: 'fishedOut'; feeEur: number }
  | { type: 'escaped' }
  | { type: 'disguised'; stars: number }
  /** Something was asked for that cannot be had now. */
  | { type: 'refused'; why: 'wanted' | 'cash' | 'moving'; priceEur: number }
  /** A vehicle came when called: whose it is, and what that cost. */
  | { type: 'called'; vehicle: VehicleId; terms: 'own' | 'trial' | 'hire'; feeEur: number }
  | { type: 'bought'; what: string; priceEur: number }
  | { type: 'repaired'; feeEur: number }
  /** Into the player's own garage: patched up, and out of sight. */
  | { type: 'garaged'; stars: number }
  | { type: 'settled'; street: string }
  /** What the player owns changed; save it. */
  | { type: 'holdings'; holdings: Holdings }
  /** The workshop fitted something, or a race was won faster than ever; save it. */
  | { type: 'workshop'; workshop: Workshop }
  | { type: 'tuned'; part: TunePart; name: string; stage: number; priceEur: number }
  | { type: 'resprayed'; name: string; priceEur: number }
  | { type: 'restocked'; priceEur: number }
  /** Eléctrico 22 rang its gong. */
  | { type: 'tramBell'; distanceM: number }
  | RaceEvent
  | JobEvent
  /** The balance changed; save it. */
  | { type: 'cash'; totalEur: number }
  /** The player was put somewhere else. */
  | { type: 'moved' };

/** Something to settle with one press: make this street home, buy the garage there, or have the vehicle mended. */
export interface Deal {
  kind: 'settle' | 'garage' | 'repair' | 'race';
  /** The race on whose grid the player has stopped. */
  race?: RaceId;
  street: string | null;
  priceEur: number;
}

export interface SandboxOptions {
  start: GeoScooterState;
  look: Look;
  cashEur: number;
  /** Vehicles in the streets around the player. */
  trafficSize: number;
  /** What is theirs already, from the save. */
  holdings?: Holdings;
  /** Deliveries made before; a newcomer starts with their first one in the top box. Left out: no courier work at all. */
  deliveries?: number;
  /** Parts fitted, colours sprayed and race times set before. */
  workshop?: Workshop;
  /** Eléctrico 22 runs its loop of the Baixa. */
  tram?: boolean;
}

/** One solid thing in a collision. */
interface Body {
  kind: VehicleId | null;
  /** Where it is now; earlier contacts in the same step may have moved it. */
  pose(): Readonly<GeoScooterState>;
  massKg: number;
  /** Velocity, metres per second east and north. */
  velocity(): Vector;
  /** Push it aside, metres east and north. Returns how much of that the walls around it allowed, 0..1. */
  shift(move: Vector): number;
  /** Change its velocity, metres per second east and north, and set it turning, degrees per second. */
  kick(change: Vector, spin: number): void;
}

type Vector = readonly [east: number, north: number];

export class Sandbox {
  /** The player's body on foot, or the vehicle around them. */
  pose: GeoScooterState;
  /** What the player is driving; null on foot. */
  car: Vehicle | null;
  look: Look;
  gear: GearId = 'unarmed';
  /** Money in the bank, and loot still on the player. */
  cashEur: number;
  hotEur = 0;
  health = MAX_HEALTH;
  armor = 0;
  /** 0..1 */
  stamina = 1;
  /** Seconds since the trigger was last pulled, and where that shot went. */
  sinceShotS = Infinity;
  aimedAt = 0;
  /** Down the sights. */
  aiming = false;
  /** 0..1: how far recent shots have opened the crosshair. */
  bloom = 0;
  /** Seconds left of going head over heels after a bail-out. */
  tumbleS = 0;
  readonly traffic: Traffic;
  readonly police: PoliceForce;
  readonly wanted = new Wanted();
  readonly heists = new HeistDesk();
  readonly jobs: JobDesk | null;
  readonly races: RaceDesk;
  readonly tram: Tram | null;
  /** Height of the rails under the tram; null where the city has not been built yet. */
  tramM: number | null = null;
  holdings: Holdings;
  workshop: Workshop;

  private events: SandboxEvent[] = [];
  private ids = 0;
  /** Vehicles the player has driven; getting back in is not another crime, and nobody drives off in them to arrest the player. */
  private readonly owned = new Set<number>();
  /** The vehicles that are the player's to call, as they were left. */
  private readonly mine = new Map<VehicleId, Vehicle>();
  /** What the player had on before the mirror. */
  private worn: Look | null = null;
  /** The address the player has just looked up and been taken to. */
  private visiting: Home | null = null;
  private garageS = 0;
  private standingS = 0;
  private unstickS = 0;
  private readonly rounds = fullMagazines();
  private reloadS = 0;
  private cooldownS = 0;
  private impactS = 0;
  private scrapeS = 0;
  private heldS = 0;
  /** On the way into the river, and where it began. */
  private plunge: (Plunge & { from: LngLat; levelM: number }) | null = null;
  private calmS = 0;
  private winded = false;
  private airPeakM = 0;
  private seen = false;
  /** Sideways slide and spin left over from a collision. */
  private knock: Knock = NO_KNOCK;

  constructor({ start, look, cashEur, trafficSize, holdings = NOTHING, deliveries, workshop = EMPTY_WORKSHOP, tram = false }: SandboxOptions) {
    const nextId = (): number => (this.ids += 1);
    this.traffic = new Traffic(trafficSize, nextId);
    this.police = new PoliceForce(nextId);
    this.pose = start;
    this.look = look;
    this.cashEur = cashEur;
    this.holdings = holdings;
    this.jobs = deliveries === undefined ? null : new JobDesk(deliveries);
    this.workshop = workshop;
    this.races = new RaceDesk(workshop.bests);
    // Half a loop away from Carmo, so it comes into view rather than standing in it.
    this.tram = tram ? new Tram(undefined, 880) : null;
    this.car = this.ownCar('scooter');
  }

  get onFoot(): boolean {
    return this.car === null;
  }

  /** Under arrest, on a stretcher or in the river: nothing the player does matters for a moment. */
  get isHeld(): boolean {
    return this.heldS > 0 || this.plunge !== null;
  }

  /** In the river, or on the way down to it. */
  get inRiver(): boolean {
    return this.plunge !== null;
  }

  /** 0..1 through a change of magazine; 0 when the weapon is ready. */
  get reloading(): number {
    const { reloadS } = getGear(this.gear);
    return this.reloadS > 0 && reloadS > 0 ? clamp(1 - this.reloadS / reloadS, 0.01, 1) : 0;
  }

  /** Rounds left in the weapon in hand. */
  get roundsLeft(): number {
    return this.rounds[this.gear];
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
      this.leave(world);
      return;
    }
    if (this.tumbleS > 0) return;
    const found = this.reachable();
    if (!found) return;
    const { source, car, pose } = found;
    if (this.isTheft(found)) this.wanted.raise(getVehicle(car.kind).hijackStars, positionOf(this.pose));
    if ('lane' in source) {
      if (source.occupied) this.traffic.eject(stepOut(car.kind, pose, world.obstacles), positionOf(this.pose));
      this.traffic.remove(source);
    } else {
      this.police.remove(source);
    }
    this.owned.add(car.id);
    this.pose = stepIn(this.pose, { ...pose, lean: 'lane' in source && source.dropped !== 0 ? 0 : pose.lean });
    this.car = car;
    this.knock = NO_KNOCK;
    this.aiming = false;
    this.events.push({ type: 'entered' });
  }

  /** Out of the door. The vehicle keeps whatever speed it had, and so, for a painful moment, does the player. */
  private leave(world: World): void {
    const { car, pose } = this;
    if (!car) return;
    const speed = pose.speedMs;
    this.traffic.park(car, pose);
    this.pose = stepOut(car.kind, pose, world.obstacles);
    this.car = null;
    this.knock = NO_KNOCK;
    this.events.push({ type: 'exited' });
    if (Math.abs(speed) <= BAIL_MS) return;
    const heading = pose.bearingDeg * DEG;
    this.knock = { east: Math.sin(heading) * speed * 0.8, north: Math.cos(heading) * speed * 0.8, spin: 0 };
    this.tumbleS = clamp(Math.abs(speed) / 9, 0.5, 1.8);
    this.events.push({ type: 'bailed', speedMs: Math.abs(speed) });
    this.hurt((Math.abs(speed) - BAIL_HURTS_MS) * 2.2, 'bail');
  }

  /**
   * Quick call: a vehicle of the player's choice, right here. The player's own comes as they left it; any other is theirs
   * for one free drive, and for a fee after that. Nobody delivers into a police chase.
   */
  summon(kind: VehicleId): boolean {
    if (this.isHeld) return false;
    const { terms, feeEur } = callTerms(kind, this.holdings);
    if (!this.allowed(feeEur)) return false;
    this.pay(feeEur);
    if (terms === 'trial') this.hold({ tried: [...this.holdings.tried, kind] });
    const car = terms === 'own' ? this.ownCar(kind) : this.newCar(kind);
    // There is always a scooter that runs, however broke the player is.
    if (kind === 'scooter') car.wear = 0;
    // One's own car is not in two places at once.
    for (const parked of [...this.traffic.vehicles]) if (parked.car === car) this.traffic.remove(parked);
    this.pose = { ...this.pose, speedMs: this.car ? this.pose.speedMs : 0, lean: 0, slipDeg: 0, hopHeight: 0, hopVel: 0 };
    this.car = car;
    this.tumbleS = 0;
    this.aiming = false;
    this.events.push({ type: 'entered' }, { type: 'called', vehicle: kind, terms, feeEur });
    return true;
  }

  // -- money

  /** Nothing is for sale while the police are after the player. @returns whether it can be had now, and says why not */
  private allowed(priceEur: number): boolean {
    const why = this.wanted.stars > 0 || this.hotEur > 0 ? 'wanted' : priceEur > this.cashEur ? 'cash' : null;
    if (why) this.events.push({ type: 'refused', why, priceEur });
    return why === null;
  }

  private pay(priceEur: number): void {
    if (priceEur === 0) return;
    this.cashEur -= priceEur;
    this.events.push({ type: 'cash', totalEur: this.cashEur });
  }

  private hold(change: Partial<Holdings>): void {
    this.holdings = { ...this.holdings, ...change };
    this.events.push({ type: 'holdings', holdings: this.holdings });
  }

  private buy(what: string, priceEur: number, change: Partial<Holdings>): boolean {
    if (!this.allowed(priceEur)) return false;
    this.pay(priceEur);
    this.events.push({ type: 'bought', what, priceEur });
    this.hold(change);
    return true;
  }

  buyVehicle(kind: VehicleId): boolean {
    if (this.holdings.vehicles.includes(kind)) return true;
    if (!this.buy(getVehicle(kind).name, VEHICLE_PRICES[kind].buyEur, { vehicles: [...this.holdings.vehicles, kind] })) return false;
    // Bought at the wheel of one, on trial or for hire: that is the very car they have paid for.
    if (this.car?.kind === kind) this.mine.set(kind, this.car);
    return true;
  }

  buyOutfit(id: OutfitId): boolean {
    if (this.holdings.outfits.includes(id)) return true;
    return this.buy(getOutfit(id).name, OUTFIT_PRICES[id], { outfits: [...this.holdings.outfits, id] });
  }

  buyVest(): boolean {
    if (this.armor >= VEST_ARMOR) return true;
    if (!this.buy('Body armour', VEST_EUR, {})) return false;
    this.armor = VEST_ARMOR;
    return true;
  }

  // -- the workshop

  /** Is the vehicle under the player one of their own, to be worked on? */
  get ownsRide(): boolean {
    return this.car !== null && this.mine.get(this.car.kind) === this.car;
  }

  private kept(change: Partial<Workshop>): void {
    this.workshop = { ...this.workshop, ...change };
    this.events.push({ type: 'workshop', workshop: this.workshop });
  }

  /** The next stage of a part, on the player's own vehicle and at a standstill. */
  tune(part: TunePart): boolean {
    const { car } = this;
    if (!car || !this.ownsRide || this.isHeld) return false;
    const fitted = tuningOf(this.workshop, car.kind);
    const priceEur = tunePrice(car.kind, part, fitted);
    if (priceEur === null) return false;
    if (Math.abs(this.pose.speedMs) > 1) {
      this.events.push({ type: 'refused', why: 'moving', priceEur });
      return false;
    }
    if (!this.allowed(priceEur)) return false;
    this.pay(priceEur);
    const stage = fitted[part] + 1;
    this.kept({ tuning: { ...this.workshop.tuning, [car.kind]: { ...fitted, [part]: stage } } });
    this.events.push({ type: 'tuned', part, name: TUNE_PARTS.find(({ id }) => id === part)!.name, stage, priceEur });
    return true;
  }

  /** A new coat on the player's own vehicle. It is the same car, dents and all, in another colour. */
  respray(id: ResprayId): boolean {
    const { car } = this;
    if (!car || !this.ownsRide || this.isHeld) return false;
    const { name, paint, priceEur } = getRespray(id);
    if (this.workshop.resprays[car.kind] === id) return true;
    if (Math.abs(this.pose.speedMs) > 1) {
      this.events.push({ type: 'refused', why: 'moving', priceEur });
      return false;
    }
    if (!this.allowed(priceEur)) return false;
    this.pay(priceEur);
    // The renderer keeps one mesh per vehicle: a car in a new colour is a new one to it.
    const painted: Vehicle = { ...car, id: (this.ids += 1), paint };
    this.owned.add(painted.id);
    this.mine.set(car.kind, painted);
    this.car = painted;
    this.kept({ resprays: { ...this.workshop.resprays, [car.kind]: id } });
    this.events.push({ type: 'resprayed', name, priceEur });
    return true;
  }

  /** Every magazine full again. */
  restock(): boolean {
    const full = fullMagazines();
    if ((Object.keys(full) as GearId[]).every((id) => this.rounds[id] >= full[id])) return true;
    if (!this.allowed(AMMO_EUR)) return false;
    this.pay(AMMO_EUR);
    Object.assign(this.rounds, full);
    this.reloadS = 0;
    this.events.push({ type: 'restocked', priceEur: AMMO_EUR });
    return true;
  }

  // -- races

  /** Onto the grid. Races are driven: on foot there is nothing to start. */
  startRace(id: RaceId): boolean {
    if (this.isHeld || !this.car) return false;
    this.races.arm(id);
    this.pose = { ...this.pose, speedMs: 0, slipDeg: 0 };
    return true;
  }

  quitRace(): boolean {
    return this.races.quit();
  }

  private stepRaces(dt: number): void {
    const { races } = this;
    if (races.active) races.step(dt, { at: positionOf(this.pose), elevationM: this.pose.elevationM, driving: this.car !== null, held: this.isHeld });
    for (const event of races.drainEvents()) {
      this.events.push(event);
      if (event.type !== 'raceWon') continue;
      this.cashEur += event.prizeEur;
      this.events.push({ type: 'cash', totalEur: this.cashEur });
      if (event.record) this.kept({ bests: races.bests });
    }
  }

  /** Where the player lives. Moving house costs nothing; the garage stays behind. */
  settle(home: Home): void {
    const { home: before, garage } = this.holdings;
    this.hold({ home, garage: garage && before !== null && metersBetween(before.at, home.at) < GARAGE_REACH_M });
    this.events.push({ type: 'settled', street: home.street });
  }

  buyGarage(): boolean {
    const { home, garage } = this.holdings;
    if (!home || garage) return garage;
    return this.buy(`Garage, ${home.street}`, GARAGE_EUR, { garage: true });
  }

  /** The player looked this address up and is standing in front of it: it may well be theirs. */
  visit(home: Home | null): void {
    this.visiting = home;
  }

  /** What could be settled here and now with one press. */
  deal(): Deal | null {
    if (this.wanted.stars > 0 || this.hotEur > 0 || this.isHeld) return null;
    const { home, garage } = this.holdings;
    const { visiting, repairEur, car } = this;
    const here = positionOf(this.pose);
    if (visiting && metersBetween(here, visiting.at) < VISIT_M && (!home || metersBetween(home.at, visiting.at) > GARAGE_REACH_M)) return { kind: 'settle', street: visiting.street, priceEur: 0 };
    if (Math.abs(this.pose.speedMs) > 1) return null;
    const grid = car && !this.races.active ? RaceDesk.gridAt(here) : null;
    if (grid) return { kind: 'race', street: grid.name, priceEur: 0, race: grid.id };
    if (home && !garage && this.cashEur >= GARAGE_EUR && metersBetween(here, home.at) < GARAGE_REACH_M * 2) return { kind: 'garage', street: home.street, priceEur: GARAGE_EUR };
    if (car && car.wear > WORTH_MENDING && repairEur <= this.cashEur) return { kind: 'repair', street: null, priceEur: repairEur };
    return null;
  }

  takeDeal(): boolean {
    const deal = this.deal();
    if (!deal) return false;
    if (deal.kind === 'garage') return this.buyGarage();
    if (deal.kind === 'repair') return this.repair();
    if (deal.kind === 'race') return deal.race !== undefined && this.startRace(deal.race);
    this.settle(this.visiting!);
    this.visiting = null;
    return true;
  }

  get repairEur(): number {
    return this.car ? repairBill(this.car.kind, this.car.wear) : 0;
  }

  /** The mobile mechanic: wherever the player has stopped, for a price. */
  repair(): boolean {
    const { car, repairEur } = this;
    if (!car || repairEur === 0) return false;
    if (Math.abs(this.pose.speedMs) > 1) {
      this.events.push({ type: 'refused', why: 'moving', priceEur: repairEur });
      return false;
    }
    if (!this.allowed(repairEur)) return false;
    this.pay(repairEur);
    car.wear = 0;
    this.events.push({ type: 'repaired', feeEur: repairEur });
    return true;
  }

  /** Home is where nobody asks questions: whoever stops at their own garage unseen drives out of it clean. */
  private stepGarage(dt: number): void {
    const { home, garage } = this.holdings;
    const { stars } = this.wanted;
    const busy = garage && home !== null && Math.abs(this.pose.speedMs) < 0.8 && !this.seen && metersBetween(positionOf(this.pose), home.at) < GARAGE_REACH_M && (stars > 0 || this.repairEur > 0 || this.health < MAX_HEALTH);
    this.garageS = busy ? this.garageS + dt : 0;
    if (this.garageS < GARAGE_SECONDS) return;
    this.garageS = 0;
    if (this.car) this.car.wear = 0;
    this.health = MAX_HEALTH;
    this.wanted.clear();
    this.events.push({ type: 'garaged', stars });
  }

  /** Courier work goes on around everything else, except the police. */
  private stepJobs(dt: number, world: World): void {
    const { jobs } = this;
    if (!jobs) return;
    jobs.step(dt, { at: positionOf(this.pose), speedMs: this.pose.speedMs, free: this.wanted.stars === 0 && this.heists.active === null, roads: world.roads, nameOf: (at) => world.streetName?.(at) ?? null, random: () => world.random() });
    for (const event of jobs.drainEvents()) {
      this.events.push(event);
      if (event.type !== 'jobDone') continue;
      this.cashEur += event.payEur + event.tipEur;
      this.events.push({ type: 'cash', totalEur: this.cashEur });
    }
  }

  /** Stuck in a courtyard: may the player be put back on the street? With the police after them, only from a standstill and not twice in a row. */
  unstick(): boolean {
    if (this.isHeld) return false;
    if (this.wanted.stars > 0 && (this.standingS < STANDING_S || this.unstickS > 0)) {
      this.events.push({ type: 'refused', why: 'moving', priceEur: 0 });
      return false;
    }
    this.unstickS = UNSTICK_EVERY_S;
    return true;
  }

  /** Fast travel waits until nobody is looking for the player: distance has to be driven. */
  mayTravel(): boolean {
    return !this.isHeld && this.allowed(0);
  }

  selectGear(id: GearId): void {
    this.gear = id;
    this.sinceShotS = Infinity;
    this.reloadS = 0;
    this.bloom = 0;
  }

  cycleGear(): void {
    this.selectGear(nextGear(this.gear));
  }

  /** R: a fresh magazine, unless this one is full. */
  reload(): void {
    const gear = getGear(this.gear);
    if (gear.magazine === 0 || this.reloadS > 0 || this.rounds[gear.id] >= gear.magazine) return;
    this.reloadS = gear.reloadS;
    this.events.push({ type: 'reload', gear: gear.id });
  }

  /** In front of the mirror: seen, not worn yet. It fools nobody until `wear`. */
  tryOn(look: Look): void {
    this.worn ??= this.look;
    this.look = look;
  }

  /** Change clothes. Out of sight of the police, a new outfit sheds stars. */
  wear(look: Look): void {
    const relief = disguiseRelief(this.worn ?? this.look, look, this.wanted.stars, this.police.nearest(positionOf(this.pose), this.pose.elevationM).anyM);
    this.worn = null;
    this.look = look;
    const dropped = this.wanted.disguise(relief);
    if (dropped > 0) this.events.push({ type: 'disguised', stars: dropped });
  }

  /** G: start on whatever is in reach. A vault with its alarm working rings at once. */
  rob(): void {
    const offer = this.offer();
    if (!offer || offer.needs !== null || this.heists.active || this.isHeld) return;
    this.heists.start(offer);
    this.events.push({ type: 'robbing', silent: offer.silent });
    if ('place' in offer.ref && !offer.silent) this.wanted.raise(offer.stars, positionOf(this.pose));
  }

  /** Straighten the player out on a street close by, with everyone else where they are. */
  nudgeTo(pose: GeoScooterState): void {
    this.knock = NO_KNOCK;
    this.airPeakM = 0;
    this.plunge = null;
    this.pose = { ...pose, distanceM: this.pose.distanceM };
  }

  /** Put the player down somewhere else, still in the same vehicle or on the same feet. The stars come along. */
  moveTo(pose: GeoScooterState): void {
    this.nudgeTo(pose);
    this.traffic.reset();
    this.police.reset();
    this.heists.cancel();
    this.tumbleS = 0;
  }

  /** Put the player down on their own two feet: on a street no car may enter. Whatever they were driving waits where cars can go. */
  arriveOnFoot(pose: GeoScooterState, park: GeoScooterState | null): void {
    const { car } = this;
    this.moveTo({ ...pose, speedMs: 0, lean: 0, slipDeg: 0, steer: 0 });
    this.car = null;
    this.aiming = false;
    if (car && park) this.traffic.park(car, { ...park, speedMs: 0 });
  }

  // -------------------------------------------------------------------- simulation

  /** Only the city moves: used while the player looks down from the drone. */
  stepAmbient(dt: number, world: World): void {
    if (!(dt > 0)) return;
    this.traffic.step(dt, { world, focus: this.pose, focusRadiusM: this.halfWidth(), viewBearing: null });
  }

  step(dt: number, input: SandboxInput, world: World): void {
    // A frame of no length changes nothing, and must not be divided by.
    if (!(dt > 0)) return;
    if (this.isHeld) this.stepRaces(dt);
    if (this.heldS > 0) {
      this.heldS -= dt;
      if (this.heldS <= 0) this.release(world);
      return;
    }
    if (this.plunge) {
      this.sink(dt, world);
      return;
    }
    const rounds = Math.max(1, Math.ceil(dt / CITY_STEP_S - 1e-9));
    for (let i = 0; i < rounds && !this.isHeld; i += 1) this.stepStreet(dt / rounds, i === 0 ? input : { ...input, jump: false }, world);
    if (this.isHeld) return;
    this.shoot(dt, input, world);
    this.stepHeists(dt);
    this.stepJobs(dt, world);
    this.stepRaces(dt);
    this.stepGarage(dt);
    this.heal(dt);
    this.standingS = Math.abs(this.pose.speedMs) < 0.8 ? this.standingS + dt : 0;
    this.unstickS = Math.max(0, this.unstickS - dt);

    const at = positionOf(this.pose);
    const { stars } = this.wanted;
    const { anyM, arrestM } = this.police.nearest(at, this.pose.elevationM);
    const outcome = this.wanted.step(dt, { nearestM: anyM, arrestM, seen: this.seen, grabbed: this.onFoot && this.police.foot.grabs(this.pose), sceneM: this.wanted.lastSeen ? this.police.nearestTo(this.wanted.lastSeen) : anyM, speedMs: this.pose.speedMs, onFoot: this.onFoot, at });
    if (outcome === 'escaped') this.events.push({ type: 'escaped' });
    else if (outcome === 'busted') this.bust(stars);
    // Nobody is looking for it any more: the loot is the player's.
    if (this.wanted.stars === 0 && this.hotEur > 0 && this.heldS === 0) this.bank();
  }

  hud(): SandboxHud {
    const reach = this.car || this.tumbleS > 0 ? null : this.reachable();
    const { active, progress } = this.heists;
    const offer = active ?? this.offer();
    const gear = getGear(this.gear);
    return {
      mode: this.car ? 'drive' : 'foot',
      vehicle: this.car?.kind ?? null,
      cashEur: this.cashEur,
      hotEur: this.hotEur,
      stars: this.wanted.stars,
      sighted: this.wanted.sighted,
      called: this.wanted.called,
      escape: Math.round(this.wanted.escape * 20) / 20,
      pinned: Math.round(this.wanted.pinned * 20) / 20,
      gear: this.gear,
      rounds: this.rounds[this.gear],
      magazine: gear.magazine,
      reloading: Math.ceil(this.reloading * 20) / 20,
      aiming: this.aiming,
      bloom: Math.round(this.bloom * 10) / 10,
      health: Math.ceil(this.health),
      armor: Math.ceil(this.armor),
      stamina: Math.round(this.stamina * 20) / 20,
      carHealth: this.car ? Math.round((1 - this.car.wear) * 20) / 20 : null,
      enter: reach ? { vehicle: reach.car.kind, steal: this.isTheft(reach) } : null,
      rob: offer ? { name: offer.name, amountEur: offer.amountEur, progress: Math.round(progress * 100) / 100, silent: offer.silent, van: 'van' in offer.ref, needs: offer.needs } : null,
      job: this.jobHud(),
      deliveries: this.jobs?.done ?? 0,
      repairEur: this.repairEur,
      deal: this.deal(),
      race: this.races.hud(positionOf(this.pose)),
      ownsRide: this.ownsRide,
    };
  }

  private jobHud(): SandboxHud['job'] {
    const { jobs } = this;
    if (!jobs?.job || !jobs.target || this.wanted.stars > 0) return null;
    const { cargo, toName, payEur } = jobs.job;
    const distance = metersBetween(positionOf(this.pose), jobs.target);
    return { cargo, stage: jobs.stage, toName, distanceM: Math.round(distance / 10) * 10, payEur, tipEur: jobs.tipEur, tooFast: distance < JOB_REACH_M && Math.abs(this.pose.speedMs) > HANDOVER_MS };
  }

  /** 0..1: how near the closest wailing cruiser is. */
  sirenLevel(): number {
    if (this.wanted.stars === 0) return 0;
    const here = positionOf(this.pose);
    let nearest = Infinity;
    for (const { pose, stunS } of this.police.cruisers) if (stunS === 0) nearest = Math.min(nearest, metersBetween(here, positionOf(pose)));
    return clamp(1 - nearest / 170, 0, 1);
  }

  // --------------------------------------------------------------------- internals

  /** Everything that moves, in strides short enough that nobody passes through anybody. */
  private stepStreet(dt: number, input: SandboxInput, world: World): void {
    const rounds = Math.max(1, Math.ceil(dt / PLAYER_STEP_S - 1e-9));
    for (let i = 0; i < rounds; i += 1) {
      this.movePlayer(dt / rounds, i === 0 ? input : { ...input, jump: false }, world);
      if (this.plunge) return;
      if (i < rounds - 1) this.collide(dt / rounds, world);
    }
    const { honks, crashes } = this.traffic.step(dt, { world, focus: this.pose, focusRadiusM: this.halfWidth(), viewBearing: input.viewBearing });
    const here = positionOf(this.pose);
    for (const at of honks) this.events.push({ type: 'honk', distanceM: metersBetween(here, at) });
    for (const { at, elevationM, impact } of crashes) this.events.push({ type: 'impact', with: impact.kind, at, elevationM, strength: clamp(impact.speedMs / 16, 0.15, 1) });
    this.grind(dt);
    this.stepTram(dt, world);
    this.stepPolice(dt, input, world);
    this.collide(dt / rounds, world);
  }

  /** The player's own, dents and all. */
  private ownCar(kind: VehicleId): Vehicle {
    const known = this.mine.get(kind);
    if (known) return known;
    const sprayed = this.workshop.resprays[kind];
    const car = this.newCar(kind, sprayed ? getRespray(sprayed).paint : undefined);
    this.mine.set(kind, car);
    return car;
  }

  private newCar(kind: VehicleId, paint: string = getVehicle(kind).paints[0]!): Vehicle {
    const car: Vehicle = { id: (this.ids += 1), kind, paint, loaded: false, wear: 0 };
    this.owned.add(car.id);
    return car;
  }

  /** How the vehicle under the player handles: their own with whatever the workshop fitted, anybody else's as it comes. */
  private handling(car: Vehicle): Handling {
    const { handling } = getVehicle(car.kind);
    return this.mine.get(car.kind) === car ? tunedHandling(handling, tuningOf(this.workshop, car.kind)) : handling;
  }

  /** The tram keeps its timetable; whatever stands on the rails is rung at, waited for, and shouldered aside if it comes too close. */
  private stepTram(dt: number, world: World): void {
    const { tram } = this;
    if (!tram) return;
    const here = positionOf(this.pose);
    const before = tram.pose;
    const level = world.ground(before.at[0], before.at[1], this.tramM ?? this.pose.elevationM);
    this.tramM = level;
    let blockedM: number | null = null;
    if (level !== null && metersBetween(here, before.at) < 80) {
      const consider = (at: LngLat, halfWidthM: number, elevationM: number): void => {
        if (Math.abs(elevationM - level) > 4) return;
        const gap = tram.sees(at, halfWidthM);
        if (gap !== null) blockedM = Math.min(blockedM ?? Infinity, gap);
      };
      consider(here, this.halfWidth(), this.pose.elevationM);
      for (const { car, pose } of this.traffic.vehicles) consider(positionOf(pose), getVehicle(car.kind).halfWidthM, pose.elevationM);
      for (const { car, pose } of this.police.cruisers) consider(positionOf(pose), getVehicle(car.kind).halfWidthM, pose.elevationM);
    }
    tram.step(dt, blockedM);
    for (const { at } of tram.drainEvents()) this.events.push({ type: 'tramBell', distanceM: metersBetween(here, at) });
    if (level === null || Math.abs(this.pose.elevationM + this.pose.hopHeight - level) > 3) return;
    const pose = tram.pose;
    const contact = tramContact(pose, this.car?.kind ?? null, this.pose);
    if (!contact) return;
    const [east, north] = [Math.sin(contact.bearingDeg * DEG), Math.cos(contact.bearingDeg * DEG)];
    const player = this.playerBody(world);
    player.shift([east * (contact.overlapM + 0.02), north * (contact.overlapM + 0.02)]);
    const [ve, vn] = player.velocity();
    const [te, tn] = [Math.sin(pose.bearingDeg * DEG) * tram.speedMs, Math.cos(pose.bearingDeg * DEG) * tram.speedMs];
    // Nine tonnes of tram do not notice: the player takes all of the blow.
    const closingMs = -((ve - te) * east + (vn - tn) * north);
    if (closingMs <= 0) return;
    player.kick([east * closingMs * 1.2, north * closingMs * 1.2], 0);
    const rubbingMs = Math.abs((ve - te) * north - (vn - tn) * east);
    const { elevationM } = this.pose;
    const at = offsetMeters(here, -east * this.halfWidth(), -north * this.halfWidth());
    if (this.car && rubbingMs > SCRAPE_MS && this.scrapeS === 0) {
      this.scrapeS = SCRAPE_EVERY_S;
      this.events.push({ type: 'scrape', at, elevationM, against: 'wall' });
    }
    if (closingMs < 3 || this.impactS > 0) return;
    this.impactS = 0.3;
    const strength = clamp(closingMs / 18, 0.15, 1);
    this.events.push({ type: 'impact', with: 'vehicle', at, elevationM, strength });
    if (!this.car) {
      this.hurt((closingMs - 4) * 4.5, 'crash');
      return;
    }
    batter(this.car, strength * strength * 0.14 * clamp(TRAM_BODY.massKg / player.massKg, 0.35, 1.6));
    if (getVehicle(this.car.kind).open) this.hurt((strength - 0.35) * 36, 'crash');
  }

  private halfWidth(): number {
    return this.car ? getVehicle(this.car.kind).halfWidthM : 0.4;
  }

  private topSpeed(): number {
    return this.car ? this.handling(this.car).boostSpeedMs : SPRINT_SPEED_MS;
  }

  private movePlayer(dt: number, input: SandboxInput, world: World): void {
    const { throttle, brake, steer, boost, jump, viewBearing } = input;
    const { car } = this;
    const spec = car && getVehicle(car.kind);
    this.tumbleS = Math.max(0, this.tumbleS - dt);
    if (spec && car) {
      const grip = world.cobbled?.(positionOf(this.pose)) ? COBBLE_GRIP : 1;
      // On the lights: the engine may rev, the wheels may not turn.
      const held = this.races.holding;
      const drive = held ? { throttle: 0, brake: 0, boost: false } : { throttle, brake, boost };
      this.pose = stepScooter(this.pose, { ...drive, steer, hop: jump, handbrake: input.handbrake && !spec.open, grip, power: powerOf(car) }, dt, world.ground, world.obstacles, this.handling(car));
      if (held) this.pose = { ...this.pose, speedMs: 0 };
      this.stamina = nextStamina(this.stamina, false, dt);
    } else {
      const down = this.tumbleS > 0;
      const armed = this.gear !== 'unarmed';
      const aim = !down && armed && input.aim === true;
      const pushing = Math.hypot(steer, throttle - brake) > 0.1;
      if (this.winded && this.stamina >= SECOND_WIND) this.winded = false;
      const sprint = boost && !aim && !down && !this.winded;
      this.stamina = nextStamina(this.stamina, sprint && pushing && this.pose.hopHeight === 0, dt);
      if (this.stamina === 0) this.winded = true;
      this.pose = stepOnFoot(
        this.pose,
        down ? { moveX: 0, moveY: 0, viewBearing, sprint: false, jump: false, armed } : { moveX: steer, moveY: throttle - brake, viewBearing, sprint, jump, armed, aim },
        dt,
        world.ground,
        world.obstacles,
      );
    }
    if (isKnocked(this.knock)) {
      const slid = applyKnock(this.pose, this.knock, dt, world, spec?.handling.clearanceM ?? 0.45);
      this.pose = slid.pose;
      this.knock = slid.knock;
    }
    const { impact } = this.pose;
    // Over the edge at speed, or in the water by whatever other way: into the river, and never quietly.
    if ((impact?.kind === 'water' && (!car || impact.speedMs > PLUNGE_MS)) || (this.pose.hopHeight === 0 && world.afloat?.(positionOf(this.pose), this.pose.elevationM))) {
      this.goUnder(impact?.speedMs ?? 0, impact?.normal ?? null);
      return;
    }
    this.fall();
    // Bodywork dragged along stone or iron at speed: a shower of sparks, and no more than that.
    if (car && impact && WALL_LIKE.has(impact.kind) && Math.abs(this.pose.speedMs) > SCRAPE_MS && this.scrapeS === 0) {
      this.scrapeS = SCRAPE_EVERY_S;
      const side = (spec?.halfWidthM ?? 0) + 0.1;
      this.events.push({ type: 'scrape', at: offsetMeters(positionOf(this.pose), -impact.normal[0] * side, -impact.normal[1] * side), elevationM: this.pose.elevationM, against: 'wall' });
    }
    if (!impact || this.impactS > 0) return;
    this.impactS = 0.3;
    const { kind, speedMs, normal } = impact;
    const reach = (spec?.halfWidthM ?? 0) + 0.2;
    const at = offsetMeters(positionOf(this.pose), -normal[0] * reach, -normal[1] * reach);
    const strength = clamp(speedMs / 16, 0.15, 1);
    this.events.push({ type: 'impact', with: kind, at, elevationM: this.pose.elevationM, strength });
    if (!car || !spec) return;
    batter(car, strength * strength * 0.16);
    // Nothing between a rider and the wall; a car's own crumple zone takes the first of it.
    this.hurt(spec.open ? (strength - 0.3) * 42 : (strength - 0.62) * 34, 'crash');
  }

  /** Over the edge: the run-up carries on, the road does not. */
  private goUnder(intoMs: number, normal: readonly [number, number] | null): void {
    // The blow against the coping was never struck: what went into it goes over it.
    const speedMs = Math.max(this.pose.speedMs, intoMs);
    const heading = normal && Math.cos((this.pose.bearingDeg - Math.atan2(-normal[0], -normal[1]) / DEG) * DEG) < 0.2 ? Math.atan2(-normal[0], -normal[1]) / DEG : this.pose.bearingDeg;
    this.plunge = { ...OVER_THE_EDGE, from: positionOf(this.pose), levelM: this.pose.elevationM };
    this.pose = { ...this.pose, elevationM: this.pose.elevationM + this.pose.hopHeight, hopHeight: 0, hopVel: 0, speedMs: Math.max(speedMs, 3), bearingDeg: wrapBearing(heading), slipDeg: 0, lean: 0 };
    this.knock = NO_KNOCK;
    this.airPeakM = 0;
    this.aiming = false;
    this.heists.cancel();
  }

  private sink(dt: number, world: World): void {
    const { plunge } = this;
    if (!plunge) return;
    const next = stepPlunge(this.pose, plunge, dt);
    this.pose = next.pose;
    this.plunge = { ...plunge, ...next.plunge };
    if (next.splash) this.events.push({ type: 'splash', at: positionOf(this.pose), elevationM: this.pose.elevationM, strength: clamp((this.car ? 0.45 : 0.2) - next.plunge.riseMs / 18, 0.3, 1) });
    // The city does not stop for it, and nor do the police: they are waiting on the bank.
    this.traffic.step(dt, { world, focus: this.pose, focusRadiusM: this.halfWidth(), viewBearing: null });
    if (next.done) this.fishOut(world, plunge.from, plunge.levelM);
  }

  /** Back on the nearest street, in the same vehicle, with a small bill. Whatever was in the bag stays there, and so do the stars. */
  private fishOut(world: World, from: LngLat, levelM: number): void {
    const spot = nearestDryStreet(world, from);
    const at = spot?.at ?? from;
    this.nudgeTo(createScooter(at, spot ? spot.bearingDeg : this.pose.bearingDeg + 180, world.ground(at[0], at[1], levelM) ?? levelM));
    this.stamina = 1;
    this.winded = false;
    this.health = Math.max(Math.min(this.health, DUNKED_HURT), this.health - DUNKED_HURT);
    this.calmS = 0;
    const feeEur = this.car ? Math.min(this.cashEur, TOW_FEE_EUR) : 0;
    if (this.car) batter(this.car, Math.min(SOAKED_WEAR, Math.max(0, SMOKING_WEAR - this.car.wear)));
    this.events.push({ type: 'fishedOut', feeEur }, { type: 'moved' });
    if (feeEur === 0) return;
    this.cashEur -= feeEur;
    this.events.push({ type: 'cash', totalEur: this.cashEur });
  }

  /** Up in the air is tracked, and coming down from high enough is paid for. */
  private fall(): void {
    const { hopHeight } = this.pose;
    if (hopHeight > 0) {
      this.airPeakM = Math.max(this.airPeakM, hopHeight);
      return;
    }
    const dropM = this.airPeakM;
    this.airPeakM = 0;
    if (dropM < 1.2) return;
    this.events.push({ type: 'landed', dropM });
    if (this.car) {
      batter(this.car, Math.max(0, dropM - CAR_DROP_SAFE_M) * 0.045);
      this.hurt((dropM - FALL_SAFE_M * 1.5) * 3, 'fall');
    } else {
      this.hurt((dropM - FALL_SAFE_M) * FALL_HURT_PER_M, 'fall');
    }
  }

  private hurt(amount: number, cause: Extract<SandboxEvent, { type: 'hurt' }>['cause']): void {
    if (!(amount > 0) || this.heldS > 0) return;
    let left = amount;
    if (cause === 'shot' && this.armor > 0) {
      const taken = Math.min(this.armor, left * VEST_SHARE);
      this.armor -= taken;
      left -= taken;
    }
    this.health = Math.max(0, this.health - left);
    this.calmS = 0;
    this.events.push({ type: 'hurt', amount: Math.round(amount), cause });
    if (this.health === 0) this.waste();
  }

  private heal(dt: number): void {
    this.calmS += dt;
    if (this.wanted.stars === 0 && this.calmS > HEAL_AFTER_S) this.health = Math.min(MAX_HEALTH, this.health + HEAL_PER_S * dt);
  }

  /** A bike on its side, or a car shoved sideways, grinds along the road. */
  private grind(dt: number): void {
    this.scrapeS = Math.max(0, this.scrapeS - dt);
    if (this.scrapeS > 0) return;
    for (const { pose, dropped, lane } of this.traffic.vehicles) {
      if (lane || dropped === 0 || Math.abs(pose.speedMs) < SCRAPE_MS) continue;
      this.scrapeS = SCRAPE_EVERY_S;
      this.events.push({ type: 'scrape', at: positionOf(pose), elevationM: pose.elevationM });
      return;
    }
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

  /** Is there anybody to see or hear what the player does here? A crime nobody knows of costs nothing. */
  private witnessed(world: World, withinM: number, heard: boolean): boolean {
    const here = positionOf(this.pose);
    if (this.police.sees(here, this.pose.elevationM, world)) return true;
    for (const { pose, occupied } of this.traffic.vehicles) {
      if (!occupied || Math.abs(pose.elevationM - this.pose.elevationM) > 12) continue;
      const at = positionOf(pose);
      const distance = metersBetween(here, at);
      if (distance <= withinM && (heard || world.sight(here, at) >= distance - 2)) return true;
    }
    return world.witness?.(here, withinM) ?? false;
  }

  // -- police

  private stepPolice(dt: number, { viewBearing }: SandboxInput, world: World): void {
    const { stars } = this.wanted;
    const { cruisers } = this.police;
    if (stars === 0) {
      // Case closed: back to patrol.
      for (const { car, pose } of cruisers) this.traffic.merge(car, pose, world);
      this.police.reset();
      this.traffic.alongside = [];
      this.seen = false;
      return;
    }
    const here = positionOf(this.pose);
    if (cruisers.filter((c) => c.role !== 'block').length < cruisersFor(stars)) {
      // A patrol car with a crew in it. The one the player has just climbed out of has no crew, and stays where it is.
      const patrol = this.traffic.vehicles.find(({ car, occupied, stunS, pose }) => car.kind === 'police' && occupied && stunS === 0 && !this.owned.has(car.id) && metersBetween(here, positionOf(pose)) < 200);
      if (patrol) {
        this.traffic.remove(patrol);
        this.police.recruit(patrol.car, patrol.pose);
      }
    }
    this.seen = this.police.sees(here, this.pose.elevationM, world);
    this.traffic.alongside = this.police.foot.officers;
    const shots = this.police.step(dt, { pose: this.pose, topSpeedMs: this.topSpeed(), stars, viewBearing, onFoot: this.onFoot, seen: this.seen, lastSeen: this.wanted.lastSeen }, world);
    for (const shot of shots) this.shotAt(shot, world);
  }

  /** A bullet from a cruiser's window: it finds the player less often the further off and the faster they are. */
  private shotAt({ from, fromM, distanceM }: PoliceShot, world: World): void {
    const here = positionOf(this.pose);
    const chance = clamp(0.6 - distanceM / 110 - Math.abs(this.pose.speedMs) / 55, 0.06, 0.55);
    const hit = world.random() < chance;
    const to = hit ? here : travel(here, world.random() * 360, 1.4 + world.random() * 2.6);
    this.events.push({ type: 'policeShot', from, to, fromM, toM: this.pose.elevationM + this.pose.hopHeight + (this.car ? 0.9 : 1.2), hit });
    if (!hit) return;
    if (!this.car) {
      this.hurt(11, 'shot');
      return;
    }
    batter(this.car, 0.04);
    if (getVehicle(this.car.kind).open || world.random() < 0.3) this.hurt(6, 'shot');
  }

  private bust(stars: number): void {
    const fineEur = Math.min(this.cashEur, BUST_FINE_EUR * Math.max(1, stars));
    const lostEur = this.hotEur;
    this.cashEur -= fineEur;
    this.hotEur = 0;
    this.heldS = BUST_HOLD_S;
    this.pose = { ...this.pose, speedMs: 0 };
    this.heists.cancel();
    this.events.push({ type: 'busted', fineEur, lostEur, stars }, { type: 'cash', totalEur: this.cashEur });
  }

  /** Down and out: whatever was in the bag is gone, and the clinic's bill comes with the police's. It never pays to be carried out of a chase. */
  private waste(): void {
    const feeEur = Math.min(this.cashEur, HOSPITAL_FEE_EUR + BUST_FINE_EUR * this.wanted.stars);
    const lostEur = this.hotEur;
    this.cashEur -= feeEur;
    this.hotEur = 0;
    this.heldS = BUST_HOLD_S;
    this.pose = { ...this.pose, speedMs: 0 };
    this.knock = NO_KNOCK;
    this.heists.cancel();
    this.wanted.clear();
    this.events.push({ type: 'wasted', feeEur, lostEur }, { type: 'cash', totalEur: this.cashEur });
  }

  private bank(): void {
    const amountEur = this.hotEur;
    this.cashEur += amountEur;
    this.hotEur = 0;
    this.events.push({ type: 'banked', amountEur }, { type: 'cash', totalEur: this.cashEur });
  }

  /** Out again a street or two away, on a fresh scooter. */
  private release(world: World): void {
    this.heldS = 0;
    const here = positionOf(this.pose);
    const spot = world.roads.randomSpot(here, 45, 130, () => world.random(), ({ segment }) => !segment.bridge);
    const at = spot?.at ?? here;
    const elevationM = world.ground(at[0], at[1], this.pose.elevationM) ?? this.pose.elevationM;
    this.moveTo(createScooter(at, spot?.segment.bearingDeg ?? this.pose.bearingDeg, elevationM));
    this.car = this.ownCar('scooter');
    this.car.wear = 0;
    this.gear = 'unarmed';
    this.aiming = false;
    this.reloadS = 0;
    this.health = this.health === 0 ? MAX_HEALTH : Math.max(this.health, 60);
    this.stamina = 1;
    this.winded = false;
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
    return this.heists.offerAt(at, van, this.onFoot && this.tumbleS === 0);
  }

  private stepHeists(dt: number): void {
    const target = this.heists.active?.ref;
    const van = target && 'van' in target ? this.traffic.vehicles.find(({ car }) => car.id === target.van) : undefined;
    // The crew pulls over with their hands up.
    if (van) van.haltS = Math.max(van.haltS, 3);
    const done = this.heists.step(dt, target ? this.offer() : null);
    if (!done) return;
    const here = positionOf(this.pose);
    if ('van' in done.ref) {
      if (van) van.car.loaded = false;
      else if (this.car) this.car.loaded = false;
      // The crew radios it in, and leaves its vests behind.
      this.wanted.raise(done.stars, here);
      this.armor = Math.max(this.armor, VEST_ARMOR);
    } else if (done.silent) {
      // Nobody heard a thing, but an open vault does not stay unnoticed.
      this.wanted.raise(done.stars, here);
    }
    // In the bag, not in the bank: it is the player's once nobody is looking for it.
    this.hotEur += done.amountEur;
    this.events.push({ type: 'robbed', amountEur: done.amountEur });
  }

  // -- combat

  private shoot(dt: number, input: SandboxInput, world: World): void {
    this.cooldownS = Math.max(0, this.cooldownS - dt);
    this.sinceShotS += dt;
    if (this.sinceShotS > BLOOM_HOLD_S) this.bloom = Math.max(0, this.bloom - BLOOM_RECOVERY * dt);
    const gear = getGear(this.gear);
    this.aiming = input.aim === true && !this.car && gear.rangeM > 0 && this.tumbleS === 0;
    // Sights up: the body follows the eye, shot or no shot.
    if (this.aiming) this.aimedAt = input.aimBearing ?? input.viewBearing;
    if (this.reloadS > 0) {
      this.reloadS = Math.max(0, this.reloadS - dt);
      if (this.reloadS === 0) this.rounds[gear.id] = gear.magazine;
    }
    if (input.reload) this.reload();
    if (!input.fire || this.cooldownS > 0 || this.tumbleS > 0) return;
    const line = input.aimBearing ?? input.viewBearing;
    if (gear.rangeM === 0) {
      this.sinceShotS = 0;
      this.aimedAt = line;
      this.cooldownS = 0.45;
      return;
    }
    if (this.reloadS > 0) return;
    if (this.rounds[gear.id] <= 0) {
      this.reload();
      return;
    }
    this.sinceShotS = 0;
    this.aimedAt = line;
    this.cooldownS = gear.intervalS;

    const from = positionOf(this.pose);
    const street = this.traffic.vehicles;
    const { cruisers } = this.police;
    const target = ({ car, pose }: StreetVehicle | Cruiser, police: boolean): ShotTarget => ({ id: car.id, at: positionOf(pose), radiusM: getVehicle(car.kind).halfWidthM + 0.35, police });
    const level = ({ pose }: StreetVehicle | Cruiser): boolean => Math.abs(pose.elevationM - this.pose.elevationM) < 14;
    const targets = [...street.filter(level).map((v) => target(v, false)), ...cruisers.filter(level).map((c) => target(c, true))];
    // A click or the sights say exactly where. From the hip the shot bends to the police; from a moving car the shooter looks right round for them.
    const exact = input.aimBearing !== null || this.aiming;
    const assist = exact ? { policeDeg: this.aiming ? 7 : 12, othersDeg: this.aiming ? 5 : 8 } : this.car ? { policeDeg: 180, othersDeg: 12 } : { policeDeg: 55, othersDeg: 10 };
    const spread = spreadOf(gear, this.bloom, this.aiming, this.car ? 0 : this.pose.speedMs);
    const shot = fireShot(gear, from, line, targets, assist, (to) => world.sight(from, to), () => world.random(), spread);
    this.aimedAt = shot.bearingDeg;
    this.rounds[gear.id] -= 1;
    this.bloom = Math.min(1, this.bloom + gear.bloom);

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
    if (struck) batter(struck.car, gear.damage * 0.07);
    if (struck && stalled) this.events.push({ type: 'stalled', at: positionOf(struck.pose), elevationM: struck.pose.elevationM, emp: gear.stunS > 0 });
    else if (struck && gear.damage > 0 && Math.abs(struck.pose.speedMs) > 2 && world.random() < TYRE_SHARE) {
      // A tyre gone: a cruiser limps on, anyone else pulls over.
      if (cruiser) cruiser.slowS = Math.max(cruiser.slowS, 9);
      else if (civilian) civilian.haltS = Math.max(civilian.haltS, 5);
      this.events.push({ type: 'tyre', at: positionOf(struck.pose), elevationM: struck.pose.elevationM });
    }
    if (gear.stunS > 0) {
      const vault = this.heists.jam(shot.to) ?? this.heists.jam(from);
      if (vault) this.events.push({ type: 'jammed', name: vault.name });
    }
    if (this.rounds[gear.id] === 0) this.reload();

    // A shot nobody heard is nobody's business. The first one that is heard brings the police; the rest add up.
    const known = cruiser !== undefined || civilian?.occupied === true || this.witnessed(world, gear.stunS > 0 ? SEEN_M : HEARD_M, gear.stunS === 0);
    if (!known) return;
    if (this.wanted.stars === 0) this.wanted.raise(1, from);
    else this.wanted.addHeat(gear.heat * (cruiser ? 1.5 : 1), from);
  }

  // -- collisions

  private collide(dt: number, world: World): void {
    this.impactS = Math.max(0, this.impactS - dt);
    const player = this.playerBody(world);
    const cruisers = this.police.cruisers.map((c) => ({ cruiser: c, body: cruiserBody(c, world) }));
    const street = this.traffic.vehicles.map((vehicle) => ({ vehicle, body: streetBody(vehicle, world) }));
    street.forEach(({ vehicle, body }, i) => {
      this.meet(player, body, vehicle.car, vehicle);
      for (const cruiser of cruisers) bounce(cruiser.body, body);
      // Traffic keeps out of its own way until somebody shoves it, or nobody is driving it.
      if (isKnocked(vehicle.knock) || (!vehicle.lane && Math.abs(vehicle.pose.speedMs) > 1)) for (const other of street.slice(0, i)) bounce(body, other.body);
    });
    cruisers.forEach(({ cruiser, body }, i) => {
      const blowMs = this.meet(player, body, cruiser.car, null);
      if (blowMs > 0 && shunt(cruiser, blowMs, player.massKg)) this.events.push({ type: 'stalled', at: positionOf(cruiser.pose), elevationM: cruiser.pose.elevationM, emp: false });
      for (const other of cruisers.slice(i + 1)) bounce(body, other.body);
    });
    this.runOver(world);
  }

  /** The player against one vehicle: what the blow does, how it looks and what it costs. @returns how hard it was, m/s; 0 for a touch */
  private meet(player: Body, other: Body, otherCar: Vehicle, civilian: StreetVehicle | null): number {
    const met = bounce(player, other);
    if (!met) return 0;
    const { closingMs, rubbingMs, ownMs, at } = met;
    const { elevationM } = this.pose;
    if (this.car && rubbingMs > SCRAPE_MS && this.scrapeS === 0) {
      this.scrapeS = SCRAPE_EVERY_S;
      this.events.push({ type: 'scrape', at, elevationM });
    }
    if (closingMs < 3 || this.impactS > 0) return 0;
    this.impactS = 0.3;
    const strength = clamp(closingMs / 18, 0.15, 1);
    this.events.push({ type: 'impact', with: 'vehicle', at, elevationM, strength });
    batter(otherCar, strength * strength * 0.2);
    if (!this.car) {
      // On foot and hit by a car: that is going to hurt.
      this.hurt((closingMs - 4) * 4.5, 'crash');
      return closingMs;
    }
    batter(this.car, strength * strength * 0.14 * clamp(other.massKg / player.massKg, 0.35, 1.6));
    if (getVehicle(this.car.kind).open) this.hurt((strength - 0.35) * 36, 'crash');
    // Ramming is paid for by weight: the momentum the player drove into somebody else, if there is somebody in there to mind.
    const crewed = civilian ? civilian.occupied : true;
    if (crewed && closingMs > 5 && ownMs > closingMs * 0.45 && this.wanted.stars < RECKLESS_STARS) {
      const blowNs = (closingMs * player.massKg * other.massKg) / (player.massKg + other.massKg);
      // With the police already on their tail nobody drives clean, and a bump is not another crime.
      this.wanted.addHeat(clamp(blowNs / RAM_STAR_NS, 0.1, 1.25) * (this.wanted.stars > 0 ? CHASE_HEAT : civilian ? 1 : 1.5), positionOf(this.pose));
    }
    if (civilian?.occupied && civilian.honkS === 0) {
      civilian.honkS = 3;
      this.events.push({ type: 'honk', distanceM: 4 });
    }
    return closingMs;
  }

  /** People in front of a moving bumper go down, and the police hear about it. */
  private runOver(world: World): void {
    if (this.car && Math.abs(this.pose.speedMs) > KNOCK_DOWN_MS) {
      const { halfLengthM, halfWidthM } = getVehicle(this.car.kind);
      const officer = this.police.foot.dodge(this.pose, halfLengthM, halfWidthM, world);
      if (officer) {
        this.events.push({ type: 'struck', at: positionOf(officer.pose), elevationM: officer.pose.elevationM, strength: 0.4 });
        this.wanted.raise(1, positionOf(this.pose));
      }
    }
    if (!world.strike) return;
    if (this.car && Math.abs(this.pose.speedMs) > KNOCK_DOWN_MS) {
      for (const { at, elevationM } of world.strike(this.car.kind, this.pose)) {
        this.events.push({ type: 'struck', at, elevationM, strength: clamp(Math.abs(this.pose.speedMs) / 16, 0.2, 1) });
        if (this.wanted.stars === 0) this.wanted.raise(1, positionOf(this.pose));
        else if (this.wanted.stars < RECKLESS_STARS) this.wanted.addHeat(CHASE_HEAT, positionOf(this.pose));
        const kept = 1 - PERSON_KG / (PERSON_KG + getVehicle(this.car.kind).massKg);
        this.pose = { ...this.pose, speedMs: this.pose.speedMs * kept };
      }
    }
    for (const { car, pose } of this.police.cruisers) if (Math.abs(pose.speedMs) > KNOCK_DOWN_MS) world.strike(car.kind, pose);
  }

  private playerBody(world: World): Body {
    return {
      kind: this.car?.kind ?? null,
      pose: () => this.pose,
      massKg: this.car ? getVehicle(this.car.kind).massKg : PERSON_KG,
      velocity: () => velocityOf(this.pose, this.knock),
      shift: (move) => {
        const past = shifted(this.pose, move, this.car?.kind ?? null, world);
        this.pose = past.pose;
        return past.share;
      },
      kick: ([east, north], spin) => {
        const { knock } = this;
        if (!this.car) {
          const limit = Math.min(1, THROWN_MS / Math.max(1e-6, Math.hypot(knock.east + east, knock.north + north)));
          this.knock = { east: (knock.east + east) * limit, north: (knock.north + north) * limit, spin: 0 };
          return;
        }
        // What acts along the wheels changes the speed; the rest shoves the car sideways.
        const [ahead, aside] = split(this.pose, [east, north]);
        this.pose = { ...this.pose, speedMs: this.pose.speedMs + ahead };
        this.knock = { east: knock.east + aside[0], north: knock.north + aside[1], spin: clamp(knock.spin + spin * 0.6, -150, 150) };
      },
    };
  }
}

/** The nearest street with dry land under it, and the way along it that leads away from the water. */
function nearestDryStreet({ roads, afloat }: World, from: LngLat): { at: LngLat; bearingDeg: number } | null {
  for (const reach of [40, 110, ASHORE_M]) {
    let best: { at: LngLat; segment: RoadSegment; distanceM: number } | null = null;
    for (const segment of roads.near(from, reach)) {
      if (segment.bridge || segment.lengthM < 6) continue;
      for (const t of [0.25, 0.5, 0.75]) {
        const at = along(segment, t);
        const distanceM = metersBetween(from, at);
        if (distanceM < Math.min(reach, best?.distanceM ?? Infinity) && !afloat?.(at, 0)) best = { at, segment, distanceM };
      }
    }
    if (!best) continue;
    const { at, segment } = best;
    const away = Math.abs(bearingDelta(segment.bearingDeg, bearingBetween(from, at))) <= 90 || segment.oneway;
    return { at, bearingDeg: wrapBearing(segment.bearingDeg + (away ? 0 : 180)) };
  }
  return null;
}

function velocityOf(pose: Readonly<GeoScooterState>, knock: { east: number; north: number }): Vector {
  const heading = pose.bearingDeg * DEG;
  return [Math.sin(heading) * pose.speedMs + knock.east, Math.cos(heading) * pose.speedMs + knock.north];
}

/** A change of velocity as speed gained ahead, and what is left over to the side. */
function split(pose: Readonly<GeoScooterState>, [east, north]: Vector): [ahead: number, aside: Vector] {
  const [e, n] = [Math.sin(pose.bearingDeg * DEG), Math.cos(pose.bearingDeg * DEG)];
  const ahead = east * e + north * n;
  return [ahead, [east - ahead * e, north - ahead * n]];
}

function shifted(pose: GeoScooterState, move: Vector, kind: VehicleId | null, world: World): { pose: GeoScooterState; share: number } {
  const from = positionOf(pose);
  const { at } = world.obstacles(from, offsetMeters(from, ...move), pose.elevationM, kind ? getVehicle(kind).handling.clearanceM : undefined);
  const [east, north] = metresTo(from, at);
  const wanted = move[0] ** 2 + move[1] ** 2;
  return { pose: movedTo(pose, at, world.ground), share: wanted < 1e-9 ? 1 : clamp((east * move[0] + north * move[1]) / wanted, 0, 1) };
}

function streetBody(v: StreetVehicle, world: World): Body {
  return {
    kind: v.car.kind,
    pose: () => v.pose,
    massKg: getVehicle(v.car.kind).massKg,
    velocity: () => velocityOf(v.pose, v.knock),
    shift: (move) => {
      const past = shifted(v.pose, move, v.car.kind, world);
      v.pose = past.pose;
      return past.share;
    },
    kick: ([east, north], spin) => {
      // A blow against its own direction stops the car before it sends it backwards.
      const [ahead, aside] = split(v.pose, [east, north]);
      const lost = ahead < 0 ? Math.min(-ahead, Math.max(0, v.pose.speedMs)) : 0;
      const [e, n] = [Math.sin(v.pose.bearingDeg * DEG), Math.cos(v.pose.bearingDeg * DEG)];
      v.pose = { ...v.pose, speedMs: v.pose.speedMs - lost };
      v.knock = { east: v.knock.east + aside[0] + e * (ahead + lost), north: v.knock.north + aside[1] + n * (ahead + lost), spin: v.knock.spin + spin };
      if (Math.hypot(east, north) > 2.5) v.haltS = Math.max(v.haltS, 2.5);
    },
  };
}

function cruiserBody(c: Cruiser, world: World): Body {
  return {
    kind: c.car.kind,
    pose: () => c.pose,
    massKg: getVehicle(c.car.kind).massKg,
    velocity: () => velocityOf(c.pose, c.knock),
    shift: (move) => {
      const past = shifted(c.pose, move, c.car.kind, world);
      c.pose = past.pose;
      return past.share;
    },
    kick: (change, spin) => {
      const [ahead, aside] = split(c.pose, change);
      c.pose = { ...c.pose, speedMs: c.pose.speedMs + ahead };
      c.knock = { east: c.knock.east + aside[0], north: c.knock.north + aside[1], spin: c.knock.spin + spin };
    },
  };
}

interface Meeting {
  /** How fast they ran into each other, and slid along each other. */
  closingMs: number;
  rubbingMs: number;
  /** How much of the closing speed was the first body's own doing. */
  ownMs: number;
  at: LngLat;
}

/** Push two overlapping bodies apart and share their momentum. Null when they do not touch. */
function bounce(a: Body, b: Body): Meeting | null {
  let met: Meeting | null = null;
  // One of them may stand against a wall: then the other has to give all the way.
  let [roomA, roomB] = [1, 1];
  for (let round = 0; round < 3; round += 1) {
    const contact = findContact(a.kind, a.pose(), b.kind, b.pose());
    if (!contact) break;
    const { bearingDeg, overlapM } = contact;
    const n: Vector = [Math.sin(bearingDeg * DEG), Math.cos(bearingDeg * DEG)];
    met ??= blow(a, b, n, bearingDeg);
    const weightA = b.massKg * roomA;
    const weightB = a.massKg * roomB;
    const shareA = weightA + weightB > 0 ? weightA / (weightA + weightB) : 1;
    const apart = overlapM + 0.005;
    if (shareA > 0) roomA = Math.min(roomA, a.shift([-n[0] * apart * shareA, -n[1] * apart * shareA]) > 0.6 ? 1 : 0);
    if (shareA < 1) roomB = Math.min(roomB, b.shift([n[0] * apart * (1 - shareA), n[1] * apart * (1 - shareA)]) > 0.6 ? 1 : 0);
  }
  return met;
}

/** The exchange of momentum in a contact, along the line between the two: the heavier body keeps more of its way. */
function blow(a: Body, b: Body, n: Vector, bearingDeg: number): Meeting {
  const [va, vb] = [a.velocity(), b.velocity()];
  const between: Vector = [va[0] - vb[0], va[1] - vb[1]];
  const closing = between[0] * n[0] + between[1] * n[1];
  const from = positionOf(a.pose());
  const at = travel(from, bearingBetween(from, positionOf(b.pose())), metersBetween(from, positionOf(b.pose())) / 2);
  const meeting: Meeting = { closingMs: Math.max(0, closing), rubbingMs: Math.abs(between[0] * n[1] - between[1] * n[0]), ownMs: va[0] * n[0] + va[1] * n[1], at };
  if (closing <= 0) return meeting;
  const impulse = closing * (1 + BOUNCE);
  const shareA = b.massKg / (a.massKg + b.massKg);
  // Struck off-centre, a body also turns.
  const lever = (body: Body, towards: number): number => Math.sin(bearingDelta(body.pose().bearingDeg, towards) * DEG);
  const [turnA, turnB] = [lever(a, bearingDeg), lever(b, bearingDeg + 180)];
  const spin = (turn: number, share: number): number => clamp(turn * impulse * share * 8, -190, 190);
  a.kick([-n[0] * impulse * shareA, -n[1] * impulse * shareA], spin(turnA, shareA));
  b.kick([n[0] * impulse * (1 - shareA), n[1] * impulse * (1 - shareA)], spin(turnB, 1 - shareA));
  return meeting;
}
