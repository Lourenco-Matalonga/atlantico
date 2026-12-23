import type { QualityTier, SavedProgress } from './types';

const STORAGE_KEY = 'atlantico.progress.v1';
const MAX_LANDMARKS = 64;

export const DEFAULT_PROGRESS: SavedProgress = {
  porto: { discoveredLandmarks: [], bestDeliveryTimeSec: null, totalDistanceKm: 0, cashEur: 0, outfit: 'ribeira', topColor: null, headgear: 'none', vehicles: [], triedVehicles: [], outfits: null, home: null, garage: false, deliveries: 0, hints: [] },
  nazare: { biggestWaveM: 0, bestScore: 0, longestBarrelSec: 0, wavesRidden: 0 },
  settings: { quality: 'auto', muted: false },
};

function cloneDefaults(): SavedProgress {
  return {
    porto: { ...DEFAULT_PROGRESS.porto, discoveredLandmarks: [], vehicles: [], triedVehicles: [], hints: [] },
    nazare: { ...DEFAULT_PROGRESS.nazare },
    settings: { ...DEFAULT_PROGRESS.settings },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Finite, non-negative number or the fallback. */
function nonNegative(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function shortString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 && value.length <= 24 ? value : fallback;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item === 'string' && item.length > 0 && item.length <= 80) seen.add(item);
    if (seen.size >= MAX_LANDMARKS) break;
  }
  return [...seen];
}

function text(value: unknown, longest: number): string {
  return typeof value === 'string' ? value.slice(0, longest) : '';
}

function savedHome(value: unknown): SavedProgress['porto']['home'] {
  if (!isRecord(value) || !Array.isArray(value.at) || value.at.length !== 2) return null;
  const [lng, lat] = value.at as unknown[];
  const street = text(value.street, 120);
  if (typeof lng !== 'number' || typeof lat !== 'number' || !Number.isFinite(lng) || !Number.isFinite(lat) || street === '') return null;
  return { at: [lng, lat], street, detail: text(value.detail, 120) };
}

function qualityTier(value: unknown): QualityTier {
  return value === 'high' || value === 'performance' || value === 'auto' ? value : 'auto';
}

/**
 * Merge anything (old schema, hand-edited JSON, partial object) onto the
 * defaults, keeping only well-typed fields. Always returns a complete object.
 */
export function sanitizeProgress(raw: unknown): SavedProgress {
  const out = cloneDefaults();
  if (!isRecord(raw)) return out;

  if (isRecord(raw.porto)) {
    const p = raw.porto;
    out.porto.discoveredLandmarks = stringList(p.discoveredLandmarks);
    const best = p.bestDeliveryTimeSec;
    out.porto.bestDeliveryTimeSec =
      typeof best === 'number' && Number.isFinite(best) && best > 0 ? best : null;
    out.porto.totalDistanceKm = nonNegative(p.totalDistanceKm, 0);
    // Added with the sandbox; saves from before it simply start with the defaults.
    out.porto.cashEur = Math.round(nonNegative(p.cashEur, 0));
    out.porto.outfit = shortString(p.outfit, DEFAULT_PROGRESS.porto.outfit);
    out.porto.topColor = typeof p.topColor === 'string' && /^#[0-9a-f]{6}$/i.test(p.topColor) ? p.topColor : null;
    out.porto.headgear = shortString(p.headgear, DEFAULT_PROGRESS.porto.headgear);
    // Added with prices, jobs and a home of one's own. A save without them owned every outfit, which null remembers.
    out.porto.vehicles = stringList(p.vehicles);
    out.porto.triedVehicles = stringList(p.triedVehicles);
    out.porto.outfits = Array.isArray(p.outfits) ? stringList(p.outfits) : null;
    out.porto.home = savedHome(p.home);
    out.porto.garage = p.garage === true && out.porto.home !== null;
    out.porto.deliveries = Math.round(nonNegative(p.deliveries, 0));
    out.porto.hints = stringList(p.hints);
  }

  if (isRecord(raw.nazare)) {
    const n = raw.nazare;
    out.nazare.biggestWaveM = nonNegative(n.biggestWaveM, 0);
    out.nazare.bestScore = Math.round(nonNegative(n.bestScore, 0));
    out.nazare.longestBarrelSec = nonNegative(n.longestBarrelSec, 0);
    out.nazare.wavesRidden = Math.round(nonNegative(n.wavesRidden, 0));
  }

  if (isRecord(raw.settings)) {
    out.settings.quality = qualityTier(raw.settings.quality);
    out.settings.muted = raw.settings.muted === true;
  }

  return out;
}

/** Never throws: private mode, disabled storage and corrupt JSON all yield defaults. */
export function loadProgress(): SavedProgress {
  try {
    if (typeof localStorage === 'undefined') return cloneDefaults();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return cloneDefaults();
    return sanitizeProgress(JSON.parse(raw) as unknown);
  } catch {
    return cloneDefaults();
  }
}

/** Never throws: quota errors and blocked storage are silently ignored. */
export function saveProgress(progress: SavedProgress): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeProgress(progress)));
  } catch {
    // Storage is a convenience, not a requirement — the session keeps working.
  }
}
