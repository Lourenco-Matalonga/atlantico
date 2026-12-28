/** What the canyon buoy reports as a wave comes in: one line of real forecast talk, true to the wave behind it. */
import type { BuoyReport, SwellPreset, WaveSide } from './types';
import { SWELL_CONFIGS, waveCharacter } from './waveMath';

/** Seconds the report stays up. */
export const BUOY_SECONDS = 2.5;

/** Winter groundswell off Nazaré runs between west and north-west, longer the bigger it is. */
const FROM = ['WNW', 'NW', 'WNW', 'W', 'WNW', 'NW'] as const;
const PERIOD: Record<SwellPreset, number> = { classic15: 14, nazare22: 17, giant30: 19 };
const PEAK: Record<SwellPreset, string> = { classic15: 'Inside Peak', nazare22: 'Canyon Peak', giant30: 'Canyon Giant' };

/** The kind of wall `seed` stands up as, named from the side it is going to be ridden on. */
function call(seed: number, side: WaveSide): string {
  const wave = waveCharacter(seed);
  const hand = side === 'left' ? 'Left' : 'Right';
  if (wave.slab > 0.5) return `${wave.height > 1 ? 'Heavy' : 'Hollow'} ${hand} Slab`;
  if (wave.bowl > 0.78) return `${wave.bowlAt < 0.5 ? 'Early' : 'Late'} ${hand} Bowl`;
  if (wave.hollow > 1.08) return `Long ${hand} Tube`;
  if (wave.slab < -0.55) return `Rolling ${hand} Wall`;
  if (wave.height > 1) return `Solid ${hand} Set`;
  return `${wave.wind > 1.1 ? 'Combed' : 'Clean'} ${hand} Wall`;
}

export function buoyReport(swell: SwellPreset, seed: number, side: WaveSide): BuoyReport {
  const wave = waveCharacter(seed);
  const from = FROM[Math.floor(Math.abs(wave.bank) * 97) % FROM.length] ?? 'WNW';
  const period = PERIOD[swell] + Math.round(1.6 * (wave.hollow - 1) / 0.15);
  return {
    swell: `${from} ${Math.min(Math.max(period, 12), 21)}s`,
    size: `${(SWELL_CONFIGS[swell].faceHeight * wave.height).toFixed(1)}m ${PEAK[swell]}`,
    call: call(seed, side),
  };
}
