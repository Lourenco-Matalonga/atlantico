/**
 * What a garage of one's own does besides hiding a car: performance tuning, metallic resprays, and a locker of ammunition.
 * Everything here belongs to a vehicle the player owns, and is kept with the save, in a box of its own beside the shared one.
 */
import type { Handling } from './geoPhysics';
import { isRaceId, type Bests } from './races';
import type { VehicleId } from './types';

export type TunePart = 'engine' | 'brakes';
/** Stages fitted, 0 = as it left the factory. */
export interface Tuning {
  engine: number;
  brakes: number;
}

export const STOCK: Tuning = { engine: 0, brakes: 0 };
export const TUNE_STAGES = 3;

export const TUNE_PARTS: readonly { id: TunePart; name: string; detail: string }[] = [
  { id: 'engine', name: 'Engine & Turbo', detail: 'More top speed, harder launch' },
  { id: 'brakes', name: 'Brakes & Grip', detail: 'Later braking, quicker turn-in, less slide' },
];

/** What each stage costs on a scooter; dearer machines pay more for the same spanner. */
const STAGE_EUR: readonly number[] = [1_200, 2_600, 5_200];
const WORK_FACTOR: Readonly<Record<VehicleId, number>> = { scooter: 0.5, taxi: 0.8, superbike: 1, armored: 1.2, police: 1.2, supercar: 1.6 };

/** The price of the next stage of a part, to the next ten euros; null when there is none left to fit. */
export function tunePrice(kind: VehicleId, part: TunePart, tuning: Tuning): number | null {
  const base = STAGE_EUR[tuning[part]];
  return base === undefined ? null : Math.round((base * WORK_FACTOR[kind]) / 10) * 10;
}

/** Each engine stage: this much more speed and shove. Each brake stage: this much more stopping and turning. */
const ENGINE_SPEED = 0.06;
const ENGINE_ACCEL = 0.11;
const BRAKE_STOP = 0.12;
const BRAKE_TURN = 0.05;
const BRAKE_SLIDE = 0.12;

/** How a vehicle handles with the parts fitted to it. A stock one handles exactly as before. */
export function tunedHandling(handling: Handling, { engine, brakes }: Tuning): Handling {
  if (engine === 0 && brakes === 0) return handling;
  return {
    ...handling,
    topSpeedMs: handling.topSpeedMs * (1 + ENGINE_SPEED * engine),
    boostSpeedMs: handling.boostSpeedMs * (1 + ENGINE_SPEED * engine),
    driveAccel: handling.driveAccel * (1 + ENGINE_ACCEL * engine),
    boostAccel: handling.boostAccel * (1 + ENGINE_ACCEL * engine),
    brakeDecel: handling.brakeDecel * (1 + BRAKE_STOP * brakes),
    yawRate: handling.yawRate * (1 + BRAKE_TURN * brakes),
    driftDeg: handling.driftDeg * (1 - BRAKE_SLIDE * brakes),
  };
}

export type ResprayId = 'midnight-azulejo' | 'port-oxblood' | 'douro-gold' | 'stealth-matte' | 'championship-white';
export type PaintFinish = 'metallic' | 'matte' | 'pearl';

export interface Respray {
  id: ResprayId;
  name: string;
  paint: string;
  finish: PaintFinish;
  priceEur: number;
}

export const RESPRAYS: readonly Respray[] = [
  { id: 'midnight-azulejo', name: 'Midnight Azulejo', paint: '#0f2f7a', finish: 'metallic', priceEur: 1_800 },
  { id: 'port-oxblood', name: 'Port Oxblood', paint: '#5b0f1c', finish: 'metallic', priceEur: 1_800 },
  { id: 'douro-gold', name: 'Douro Gold', paint: '#b98a2c', finish: 'metallic', priceEur: 2_400 },
  { id: 'stealth-matte', name: 'Stealth Matte', paint: '#1b1d20', finish: 'matte', priceEur: 2_200 },
  { id: 'championship-white', name: 'Championship White', paint: '#f1efe6', finish: 'pearl', priceEur: 1_500 },
];

export function getRespray(id: ResprayId): Respray {
  const found = RESPRAYS.find((respray) => respray.id === id);
  if (!found) throw new Error(`Unknown respray: ${id}`);
  return found;
}

/** How a body colour is lacquered: the named resprays know, and everything else left the factory metallic. */
export function finishOf(paint: string): PaintFinish {
  return RESPRAYS.find((respray) => respray.paint === paint.toLowerCase())?.finish ?? 'metallic';
}

/** Every magazine full again. */
export const AMMO_EUR = 180;

/** Everything the workshop has done, and the times to beat. Saved. */
export interface Workshop {
  tuning: Partial<Record<VehicleId, Tuning>>;
  resprays: Partial<Record<VehicleId, ResprayId>>;
  bests: Bests;
}

export const EMPTY_WORKSHOP: Workshop = { tuning: {}, resprays: {}, bests: {} };

export function tuningOf({ tuning }: Pick<Workshop, 'tuning'>, kind: VehicleId): Tuning {
  return tuning[kind] ?? STOCK;
}

const VEHICLE_IDS: readonly VehicleId[] = ['scooter', 'supercar', 'taxi', 'superbike', 'armored', 'police'];
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const stage = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? Math.min(TUNE_STAGES, Math.max(0, Math.floor(value))) : 0);

/** Whatever was saved, as far as this version understands it: unknown vehicles, colours and races are dropped, and stages kept within what exists. */
export function restoreWorkshop(saved: unknown): Workshop {
  if (!isRecord(saved)) return EMPTY_WORKSHOP;
  const tuning: Workshop['tuning'] = {};
  const resprays: Workshop['resprays'] = {};
  const bests: Bests = {};
  for (const kind of VEHICLE_IDS) {
    const fitted = isRecord(saved.tuning) ? saved.tuning[kind] : null;
    if (isRecord(fitted)) {
      const parts: Tuning = { engine: stage(fitted.engine), brakes: stage(fitted.brakes) };
      if (parts.engine > 0 || parts.brakes > 0) tuning[kind] = parts;
    }
    const colour = isRecord(saved.resprays) ? saved.resprays[kind] : null;
    const known = RESPRAYS.find(({ id }) => id === colour);
    if (known) resprays[kind] = known.id;
  }
  if (isRecord(saved.bests)) {
    for (const [id, best] of Object.entries(saved.bests)) {
      if (!isRaceId(id) || !isRecord(best)) continue;
      const { timeS, splits } = best;
      if (typeof timeS !== 'number' || !Number.isFinite(timeS) || timeS <= 0) continue;
      bests[id] = { timeS, splits: Array.isArray(splits) ? splits.filter((split): split is number => typeof split === 'number' && Number.isFinite(split)) : [] };
    }
  }
  return { tuning, resprays, bests };
}

const STORE_KEY = 'atlantico.porto.workshop.v1';

/** Read the workshop's box. Private browsing and a full disk both mean an empty one. */
export function loadWorkshop(): Workshop {
  try {
    if (typeof localStorage === 'undefined') return EMPTY_WORKSHOP;
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? restoreWorkshop(JSON.parse(raw)) : EMPTY_WORKSHOP;
  } catch {
    return EMPTY_WORKSHOP;
  }
}

export function saveWorkshop(workshop: Workshop): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(workshop));
  } catch {
    // Nowhere to keep it: the session goes on with what is in memory.
  }
}
