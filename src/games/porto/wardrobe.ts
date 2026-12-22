/** Outfits, colours and headgear, and how a change of clothes throws the police off. */
import type { HeadgearId, Look, OutfitId } from './types';

export interface Outfit {
  id: OutfitId;
  name: string;
  blurb: string;
  /** Jacket or jersey, trim, legs and shoes. */
  top: string;
  trim: string;
  legs: string;
  shoes: string;
  /** Bare shins. */
  shorts: boolean;
  /** What the outfit comes with; the player can change it. */
  headgear: HeadgearId;
}

export const OUTFITS: readonly Outfit[] = [
  { id: 'ribeira', name: 'Ribeira Streetwear', blurb: 'Terracotta jacket, dark jeans, white sneakers', top: '#c8542f', trim: '#f3e6cf', legs: '#26344a', shoes: '#f5f3ee', shorts: false, headgear: 'none' },
  { id: 'heist', name: 'Aliados Heist Suit', blurb: 'Charcoal tuxedo, white shirt, gold tie', top: '#2b2e36', trim: '#e0b04a', legs: '#24272e', shoes: '#101114', shorts: false, headgear: 'shades' },
  { id: 'porto-kit', name: 'Azul e Branco Kit', blurb: 'Blue-and-white striped jersey and shorts', top: '#1f56c4', trim: '#f6f8fb', legs: '#1b3f96', shoes: '#f6f8fb', shorts: true, headgear: 'none' },
  { id: 'surfer', name: 'Foz Surfer', blurb: 'Seafoam hoodie, warm sand shorts', top: '#5cc9b4', trim: '#f4efe2', legs: '#d9b98a', shoes: '#f0e4cc', shorts: true, headgear: 'cap' },
  { id: 'biker', name: 'Biker Leather', blurb: 'Matte black jacket, crimson trim, visor helmet', top: '#1b1c20', trim: '#c4202f', legs: '#202126', shoes: '#0f1012', shorts: false, headgear: 'helmet' },
  { id: 'neon', name: 'Neon Night', blurb: 'Obsidian jacket with glowing cyan and gold stripes', top: '#14161f', trim: '#33e6ff', legs: '#171923', shoes: '#ffc64a', shorts: false, headgear: 'none' },
];

export const HEADGEAR: readonly { id: HeadgearId; name: string }[] = [
  { id: 'none', name: 'None' },
  { id: 'cap', name: 'Cap' },
  { id: 'helmet', name: 'Helmet' },
  { id: 'shades', name: 'Shades' },
  { id: 'mask', name: 'Heist Mask' },
];

export const TOP_COLORS: readonly { name: string; value: string }[] = [
  { name: 'Azulejo blue', value: '#2563c9' },
  { name: 'Terracotta', value: '#c8542f' },
  { name: 'Port wine', value: '#7a1f35' },
  { name: 'Seafoam', value: '#5cc9b4' },
  { name: 'Lemon', value: '#f0c23b' },
  { name: 'Porcelain', value: '#f1ede2' },
  { name: 'Olive', value: '#5d6b3a' },
  { name: 'Ink', value: '#1b1f2a' },
];

export const DEFAULT_LOOK: Look = { outfit: 'ribeira', topColor: null, headgear: 'none' };

export function getOutfit(id: OutfitId): Outfit {
  const found = OUTFITS.find((outfit) => outfit.id === id);
  if (!found) throw new Error(`Unknown outfit: ${id}`);
  return found;
}

/** Put on a complete outfit: its own colour and headgear. */
export function wearOutfit(id: OutfitId): Look {
  return { outfit: id, topColor: null, headgear: getOutfit(id).headgear };
}

/** A saved look, with anything unknown replaced by the default. */
export function restoreLook(saved: { outfit: string; topColor: string | null; headgear: string }): Look {
  const { topColor } = saved;
  return {
    outfit: OUTFITS.find((o) => o.id === saved.outfit)?.id ?? DEFAULT_LOOK.outfit,
    topColor: topColor !== null && /^#[0-9a-f]{6}$/i.test(topColor) ? topColor : null,
    headgear: HEADGEAR.find((h) => h.id === saved.headgear)?.id ?? DEFAULT_LOOK.headgear,
  };
}

/** Police closer than this see the change happen, so it fools nobody. */
export const DISGUISE_SIGHT_M = 75;
const CLEAN_GETAWAY_M = 150;

/**
 * Stars shed by changing outfit: two when the police are nowhere near, one when they are
 * just out of sight, none in front of them.
 */
export function disguiseRelief(before: Look, after: Look, stars: number, nearestPoliceM: number): number {
  if (before.outfit === after.outfit || stars === 0 || nearestPoliceM <= DISGUISE_SIGHT_M) return 0;
  return Math.min(stars, nearestPoliceM > CLEAN_GETAWAY_M ? 2 : 1);
}
