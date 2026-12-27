/** What one press can do right here, right now, most pressing first. The keyboard shows them all; a phone has one button for the first. */
import type { PortoHudSnapshot } from './types';
import { getVehicle } from './vehicles';

export type ContextId = 'rob' | 'enter' | 'deal' | 'reload' | 'exit';

export interface ContextAction {
  id: ContextId;
  /** On the prompt, in full. */
  text: string;
  /** On the button, in a word. */
  short: string;
  key: string;
  tone: 'gold' | 'plain';
  priceEur: number | null;
}

/** Slower than this one gets out; faster, one bails out, which nobody should do by touching the wrong spot. */
const GET_OUT_KMH = 20;

const euros = (amount: number): string => `€${amount.toLocaleString('en-GB')}`;

export function contextActions(hud: PortoHudSnapshot): ContextAction[] {
  const { rob, enter, deal, magazine, rounds, reloading, mode, speedKmh } = hud;
  const out: ContextAction[] = [];
  if (rob && rob.needs === null) out.push({ id: 'rob', text: `${rob.progress > 0 ? 'Cracking' : rob.van ? 'Rob the cash van' : rob.silent ? 'Crack quietly' : 'Crack vault'} ${euros(rob.amountEur)}`, short: rob.progress > 0 ? 'Hold on' : rob.van ? 'Rob' : 'Crack', key: 'G', tone: 'gold', priceEur: null });
  if (enter) out.push({ id: 'enter', text: `${enter.steal ? 'Steal' : 'Enter'} ${getVehicle(enter.vehicle).short}`, short: enter.steal ? 'Steal' : 'Get in', key: 'E', tone: 'plain', priceEur: null });
  if (deal) {
    const [text, short] = deal.kind === 'settle' ? ['I live here', 'Home'] : deal.kind === 'garage' ? ['Buy this garage', 'Garage'] : deal.kind === 'race' ? [`Race: ${deal.street ?? 'start'}`, 'Race'] : ['Mend it', 'Mend'];
    out.push({ id: 'deal', text, short, key: 'Y', tone: 'gold', priceEur: deal.priceEur || null });
  }
  if (magazine > 0 && reloading === 0 && rounds <= magazine / 4) out.push({ id: 'reload', text: 'Reload', short: 'Reload', key: 'R', tone: 'plain', priceEur: null });
  if (mode === 'drive' && speedKmh < GET_OUT_KMH) out.push({ id: 'exit', text: 'Get out', short: 'Get out', key: 'E', tone: 'plain', priceEur: null });
  return out;
}
