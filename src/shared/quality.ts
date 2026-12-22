import type { QualityTier, ResolvedQuality } from './types';

/**
 * True on phones / tablets (coarse primary pointer or a touch digitiser with no
 * fine pointer). Safe in SSR / locked-down browsers: never throws.
 */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  try {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    if (coarse) return true;
    const fine = window.matchMedia?.('(any-pointer: fine)').matches ?? false;
    const touchPoints = navigator.maxTouchPoints ?? 0;
    // Touch laptops report touch points *and* a fine pointer: treat as desktop.
    return touchPoints > 0 && !fine;
  } catch {
    return false;
  }
}

interface DeviceHints {
  mobile: boolean;
  cores: number;
  memoryGb: number | null;
}

function readDeviceHints(): DeviceHints {
  const mobile = isTouchDevice();
  if (typeof navigator === 'undefined') return { mobile, cores: 4, memoryGb: null };
  const cores =
    typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency > 0
      ? navigator.hardwareConcurrency
      : 4;
  // `deviceMemory` is Chromium-only and capped at 8.
  const rawMemory = (navigator as Navigator & { deviceMemory?: unknown }).deviceMemory;
  const memoryGb = typeof rawMemory === 'number' && rawMemory > 0 ? rawMemory : null;
  return { mobile, cores, memoryGb };
}

type ConcreteTier = ResolvedQuality['tier'];

function pickAutoTier({ mobile, cores, memoryGb }: DeviceHints): ConcreteTier {
  if (mobile) {
    // Phones: never auto-select "high". Weak / memory-starved devices drop to low.
    const weak = cores <= 4 || (memoryGb !== null && memoryGb <= 3);
    return weak ? 'low' : 'medium';
  }
  if (cores <= 2 || (memoryGb !== null && memoryGb <= 2)) return 'low';
  if (cores >= 6 && (memoryGb === null || memoryGb >= 8)) return 'high';
  return 'medium';
}

const BASE: Record<ConcreteTier, Omit<ResolvedQuality, 'tier'>> = {
  high: {
    maxDpr: 2,
    shadows: true,
    shadowMapSize: 2048,
    particleScale: 1,
    oceanSegments: 200,
    antialias: true,
  },
  medium: {
    maxDpr: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    particleScale: 0.75,
    oceanSegments: 144,
    antialias: true,
  },
  low: {
    maxDpr: 1.5,
    shadows: true,
    shadowMapSize: 512,
    particleScale: 0.45,
    oceanSegments: 96,
    antialias: false,
  },
};

/**
 * Turn the player's choice into a concrete render budget for this device.
 *
 * - Desktop "high" is razor sharp (DPR 2, 2048 shadows, full particles).
 * - Phones are always capped at DPR 1.5 and 1024 shadows — a 3x phone screen at
 *   native DPR pushes 4x the fragments for no visible gain at arm's length.
 * - "performance" on a phone drops shadows and MSAA entirely to hold 60fps.
 */
export function resolveQuality(tier: QualityTier): ResolvedQuality {
  const hints = readDeviceHints();
  const concrete: ConcreteTier =
    tier === 'high' ? 'high' : tier === 'performance' ? 'low' : pickAutoTier(hints);
  const base = BASE[concrete];

  if (!hints.mobile) return { tier: concrete, ...base };

  return {
    tier: concrete,
    ...base,
    maxDpr: concrete === 'low' ? 1.25 : Math.min(base.maxDpr, 1.5),
    shadows: concrete !== 'low',
    shadowMapSize: Math.min(base.shadowMapSize, 1024),
    // MSAA on tile-based mobile GPUs is only affordable on the top tier.
    antialias: concrete === 'high',
  };
}

export const QUALITY_ORDER: readonly QualityTier[] = ['auto', 'high', 'performance'];

export const QUALITY_LABELS: Record<QualityTier, { short: string; long: string }> = {
  auto: { short: 'Auto', long: 'Auto — tuned for this device' },
  high: { short: 'High', long: 'High — sharpest image, full effects' },
  performance: { short: 'Perf', long: 'Performance — smoothest frame rate' },
};

/** Auto → High → Perf → Auto. */
export function nextQualityTier(tier: QualityTier): QualityTier {
  const index = QUALITY_ORDER.indexOf(tier);
  return QUALITY_ORDER[(index + 1) % QUALITY_ORDER.length] ?? 'auto';
}
