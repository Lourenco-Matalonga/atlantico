/**
 * ATLÂNTICO — shared contracts between the app shell and the two game engines.
 * Game builders: `GameComponentProps` is the only surface you need from the shell.
 */

export type GameId = 'home' | 'porto' | 'nazare';

/** A route that is an actual playable game. */
export type PlayableGameId = Exclude<GameId, 'home'>;

/** What the player picks. `auto` is resolved per device in `quality.ts`. */
export type QualityTier = 'auto' | 'high' | 'performance';

/** Concrete renderer budget derived from a `QualityTier` for this device. */
export interface ResolvedQuality {
  tier: 'high' | 'medium' | 'low';
  /** Upper bound for `renderer.setPixelRatio(Math.min(devicePixelRatio, maxDpr))`. */
  maxDpr: number;
  shadows: boolean;
  shadowMapSize: number;
  /** Multiply every particle count / spawn rate by this (0.45 – 1.0). */
  particleScale: number;
  /** Segments per side for the ocean / wave mesh. */
  oceanSegments: number;
  antialias: boolean;
}

export interface PortoProgress {
  discoveredLandmarks: string[];
  bestDeliveryTimeSec: number | null;
  totalDistanceKm: number;
  /** Loot in the sandbox, whole euros. */
  cashEur: number;
  /** Wardrobe choices; the game replaces ids it does not know. */
  outfit: string;
  /** `#rrggbb`, or null for the outfit's own colour. */
  topColor: string | null;
  headgear: string;
  /** Vehicles bought, and driven once for free. */
  vehicles: string[];
  triedVehicles: string[];
  /** Outfits bought. Null in a save from before they had a price. */
  outfits: string[] | null;
  /** The player's own street, and whether its garage is theirs. */
  home: { at: [lng: number, lat: number]; street: string; detail: string } | null;
  garage: boolean;
  /** Deliveries made. */
  deliveries: number;
  /** Hints that have done their work. */
  hints: string[];
}

export interface NazareProgress {
  biggestWaveM: number;
  bestScore: number;
  longestBarrelSec: number;
  wavesRidden: number;
}

export interface SavedSettings {
  quality: QualityTier;
  muted: boolean;
}

export interface SavedProgress {
  porto: PortoProgress;
  nazare: NazareProgress;
  settings: SavedSettings;
}

export interface GameComponentProps {
  quality: ResolvedQuality;
  qualityTier: QualityTier;
  onChangeQuality: (q: QualityTier) => void;
  muted: boolean;
  onToggleMute: () => void;
  onGoHome: () => void;
  onSwitchGame: (game: PlayableGameId) => void;
  progress: SavedProgress;
  /**
   * Functional update. The shell persists to localStorage (debounced), so it is
   * safe to call on milestones — but do not call it every frame.
   */
  onUpdateProgress: (updater: (prev: SavedProgress) => SavedProgress) => void;
}

/** Number of discoverable Porto landmarks shown on the homepage (`X / 8`). */
export const PORTO_LANDMARK_COUNT = 8;
