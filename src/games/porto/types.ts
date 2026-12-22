/** Scooter Porto — domain types shared by the pure simulation, the 3D city and the HUD. */

/** `[longitude, latitude]` in degrees (GeoJSON order). */
export type LngLat = readonly [lng: number, lat: number];

export type LightingMood = 'golden' | 'noon' | 'dusk';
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
  cashEur: number;
  /** 0..5 */
  stars: number;
  /** 0..1: how close the player is to shaking the police off. */
  escape: number;
  /** 0..1: how close the police are to an arrest. */
  pinned: number;
  gear: GearId;
  /** A vehicle within reach, while on foot. */
  enter: { vehicle: VehicleId; steal: boolean } | null;
  /** A robbery within reach or under way (`progress` 0..1). */
  rob: { name: string; amountEur: number; progress: number } | null;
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
  boosting: boolean;
  discovered: readonly PortoLandmarkId[];
}
