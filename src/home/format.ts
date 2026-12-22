/** Display helpers for saved progress. Zero / missing values render as an em dash. */

export const EMPTY_VALUE = '—';

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

function isPositive(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/** One decimal below 100, whole numbers with separators above: `7.4`, `1,204`. */
export function formatDecimal(value: number | null | undefined): string {
  if (!isPositive(value)) return EMPTY_VALUE;
  if (value < 0.05) return '0.1';
  return value < 100 ? value.toFixed(1) : integer.format(Math.round(value));
}

export function formatScore(value: number | null | undefined): string {
  return isPositive(value) && Math.round(value) > 0 ? integer.format(Math.round(value)) : EMPTY_VALUE;
}

/** `95` → `1:35`. */
export function formatClock(seconds: number | null | undefined): string {
  if (!isPositive(seconds)) return EMPTY_VALUE;
  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}
