/** What money buys in Porto: vehicles, repairs, a vest, clothes, and a garage on one's own street. */
import type { LngLat, OutfitId, VehicleId } from './types';
import { OUTFITS } from './wardrobe';

/** `buy`: it is yours, and comes when called. `call`: what the second drive costs without buying; the first one is on the house. */
export const VEHICLE_PRICES: Readonly<Record<VehicleId, { buyEur: number; callEur: number; repairEur: number }>> = {
  scooter: { buyEur: 0, callEur: 0, repairEur: 90 },
  taxi: { buyEur: 3_500, callEur: 80, repairEur: 160 },
  superbike: { buyEur: 8_000, callEur: 180, repairEur: 240 },
  armored: { buyEur: 12_000, callEur: 260, repairEur: 320 },
  police: { buyEur: 15_000, callEur: 320, repairEur: 300 },
  supercar: { buyEur: 25_000, callEur: 450, repairEur: 400 },
};

/** The first outfit is what everybody arrives in. Hats and colours are free. */
export const OUTFIT_PRICES: Readonly<Record<OutfitId, number>> = { ribeira: 0, surfer: 400, 'porto-kit': 600, biker: 1_200, heist: 1_800, neon: 2_500 };
export const VEST_EUR = 600;
export const VEST_ARMOR = 50;
export const GARAGE_EUR = 10_000;
/** This near its door, standing still, the garage takes whoever owns it in. */
export const GARAGE_REACH_M = 14;
export const GARAGE_SECONDS = 1.5;
/** Dents too small to bill. */
const SCRATCH = 0.03;

export interface Home {
  at: LngLat;
  street: string;
  detail: string;
}

/** Everything the player owns besides money. Saved. */
export interface Holdings {
  vehicles: readonly VehicleId[];
  /** Vehicles driven once for free. */
  tried: readonly VehicleId[];
  outfits: readonly OutfitId[];
  home: Home | null;
  /** The garage at home has been bought. */
  garage: boolean;
}

export const NOTHING: Holdings = { vehicles: ['scooter'], tried: [], outfits: ['ribeira'], home: null, garage: false };

/** The bill for putting a vehicle right, to the next ten euros. Nothing for scratches. */
export function repairBill(kind: VehicleId, wear: number): number {
  return wear <= SCRATCH ? 0 : Math.ceil((VEHICLE_PRICES[kind].repairEur * wear) / 10) * 10;
}

export type CallTerms = 'own' | 'trial' | 'hire';

/** On what terms a vehicle comes when called, and what that costs. */
export function callTerms(kind: VehicleId, { vehicles, tried }: Pick<Holdings, 'vehicles' | 'tried'>): { terms: CallTerms; feeEur: number } {
  if (kind === 'scooter' || vehicles.includes(kind)) return { terms: 'own', feeEur: 0 };
  if (!tried.includes(kind)) return { terms: 'trial', feeEur: 0 };
  return { terms: 'hire', feeEur: VEHICLE_PRICES[kind].callEur };
}

const isVehicle = (id: string): id is VehicleId => id in VEHICLE_PRICES;
const isOutfit = (id: string): id is OutfitId => id in OUTFIT_PRICES;

/** The saved form: ids this version does not know are dropped, and what everybody has is always there. */
export interface SavedHoldings {
  vehicles: readonly string[];
  tried: readonly string[];
  /** Null in a save from before clothes had a price: then they were all free, and they stay so. */
  outfits: readonly string[] | null;
  home: { at: readonly number[]; street: string; detail: string } | null;
  garage: boolean;
}

export function restoreHoldings({ vehicles, tried, outfits, home, garage }: SavedHoldings, wearing: OutfitId, returning: boolean): Holdings {
  const place = home && home.at.length === 2 && home.at.every(Number.isFinite) ? { at: [home.at[0]!, home.at[1]!] as LngLat, street: home.street, detail: home.detail } : null;
  const closet = outfits === null ? (returning ? OUTFITS.map(({ id }) => id) : []) : outfits.filter(isOutfit);
  return {
    vehicles: [...new Set<VehicleId>(['scooter', ...vehicles.filter(isVehicle)])],
    tried: [...new Set(tried.filter(isVehicle))],
    // Nobody is undressed by an update.
    outfits: [...new Set<OutfitId>(['ribeira', wearing, ...closet])],
    home: place,
    garage: garage && place !== null,
  };
}
