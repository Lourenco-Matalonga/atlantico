/** Porto Vice — domain types shared by the pure simulation, the 3D city and the HUD. */
import type { RaceHud } from './races';

/** `[longitude, latitude]` in degrees (GeoJSON order). */
export type LngLat = readonly [lng: number, lat: number];

export type LightingMood = 'golden' | 'noon' | 'dusk' | 'night';
export type RideCamera = 'chase' | 'fpv' | 'wide';
/** `intro` = opening orbit, `ride` = in the city on foot or at a wheel, `drone` = free flight. */
export type PortoPhase = 'intro' | 'ride' | 'drone';
/** `offline` = no map tiles arrived; the page keeps retrying. */
export type MapStatus = 'loading' | 'ready' | 'offline';

export type PortoLandmarkId =
  | 'ribeira'
  | 'dom-luis'
  | 'se-porto'
  | 'sao-bento'
  | 'clerigos'
  | 'livraria-lello'
  | 'gaia-cellars'
  | 'foz-douro';

export type PortoDestinationId = 'casa-da-musica' | 'parque-da-cidade' | 'matosinhos' | 'dragao';
export type PortoPlaceId = PortoLandmarkId | PortoDestinationId;

export interface PortoPlace<Id extends PortoPlaceId = PortoPlaceId> {
  id: Id;
  name: string;
  subtitle: string;
  /** Where the place is. */
  at: LngLat;
  /** Nearest rideable street, where fast travel puts the player. */
  spawn: LngLat;
  /** Compass bearing the player faces after fast travel. */
  spawnBearing: number;
  /** Ground height at the spawn, used until the terrain there has streamed in. */
  elevationM: number;
}

// ------------------------------------------------------------------------ sandbox


export type PlayerMode = 'foot' | 'drive';
export type VehicleId = 'scooter' | 'supercar' | 'taxi' | 'superbike' | 'armored' | 'police';
export type OutfitId = 'ribeira' | 'heist' | 'porto-kit' | 'surfer' | 'biker' | 'neon';
export type HeadgearId = 'none' | 'cap' | 'helmet' | 'shades' | 'mask';
export type GearId = 'unarmed' | 'pistol' | 'smg' | 'emp';
export type HeistId = 'banco-aliados' | 'ourivesaria-catarina' | 'caves-tesouro' | 'cofre-sao-bento' | 'foz-marina';

/** What the player wears. `topColor` null = the outfit's own colour. */
export interface Look {
  outfit: OutfitId;
  topColor: string | null;
  headgear: HeadgearId;
}

/** Everything the corner HUD shows about the sandbox. */
export interface SandboxHud {
  mode: PlayerMode;
  /** The vehicle under the player, or null on foot. */
  vehicle: VehicleId | null;
  /** Money in the bank. */
  cashEur: number;
  /** Loot still on the player: lost if caught, banked once the police give up. */
  hotEur: number;
  /** 0..5 */
  stars: number;
  /** The police have eyes on the player right now; otherwise they are searching. */
  sighted: boolean;
  /** They have been called and are not here yet. */
  called: boolean;
  /** 0..1: how close the player is to shaking the police off. */
  escape: number;
  /** 0..1: how close the police are to an arrest. */
  pinned: number;
  gear: GearId;
  /** Rounds left in the magazine, and what a full one holds: both 0 for bare hands. */
  rounds: number;
  magazine: number;
  /** 0..1 through a reload; 0 when the weapon is ready. */
  reloading: number;
  /** Looking down the sights. */
  aiming: boolean;
  /** 0..1: how far the crosshair has opened. */
  bloom: number;
  /** 0..100 */
  health: number;
  armor: number;
  /** 0..1: breath left for sprinting. */
  stamina: number;
  /** 0..1 of the vehicle under the player; null on foot. */
  carHealth: number | null;
  /** A vehicle within reach, while on foot. */
  enter: { vehicle: VehicleId; steal: boolean } | null;
  /** A robbery within reach or under way (`progress` 0..1). `needs` says what is missing to start it. */
  rob: { name: string; amountEur: number; progress: number; silent: boolean; van: boolean; needs: 'foot' | null } | null;
  job: JobHud | null;
  /** Deliveries made, ever. */
  deliveries: number;
  /** The bill for the dents in the vehicle under the player; 0 when there are none worth mentioning. */
  repairEur: number;
  /** One thing that can be settled right here with one press. */
  deal: { kind: 'settle' | 'garage' | 'repair' | 'race'; street: string | null; priceEur: number } | null;
  /** The race on the grid or under way. */
  race: RaceHud | null;
  /** The vehicle under the player is their own: the workshop will take it in. */
  ownsRide: boolean;
}

/** The delivery under way, or the one waiting to be fetched. */
export interface JobHud {
  cargo: string;
  stage: 'pickup' | 'delivery';
  toName: string;
  /** To the nearest ten. */
  distanceM: number;
  payEur: number;
  tipEur: number;
  /** There, but too fast to hand anything over. */
  tooFast: boolean;
}

export interface PortoHudSnapshot extends SandboxHud {
  phase: PortoPhase;
  camera: RideCamera;
  mood: LightingMood;
  status: MapStatus;
  speedKmh: number;
  elevationM: number;
  district: string;
  /** Real name of the street underfoot, once known. */
  street: string | null;
  /** Everything stands still until there is ground to stand on. */
  held: boolean;
  /** Haze over the view: there is no street behind it yet. */
  veiled: boolean;
  boosting: boolean;
  discovered: readonly PortoLandmarkId[];
}
