import { describe, expect, it } from 'vitest';
import { EMPTY_VALUE, formatClock, formatDecimal, formatScore } from './format';

describe('formatDecimal', () => {
  it('shows an em dash for nothing-yet values', () => {
    for (const value of [0, -3, null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(formatDecimal(value)).toBe(EMPTY_VALUE);
    }
  });

  it('keeps one decimal below 100 and never rounds real progress down to zero', () => {
    expect(formatDecimal(7.44)).toBe('7.4');
    expect(formatDecimal(23.96)).toBe('24.0');
    expect(formatDecimal(0.01)).toBe('0.1');
  });

  it('switches to grouped whole numbers from 100', () => {
    expect(formatDecimal(100)).toBe('100');
    expect(formatDecimal(1204.6)).toBe('1,205');
  });
});

describe('formatScore', () => {
  it('groups thousands and hides zero', () => {
    expect(formatScore(48210)).toBe('48,210');
    expect(formatScore(0)).toBe(EMPTY_VALUE);
    expect(formatScore(0.2)).toBe(EMPTY_VALUE);
  });
});

describe('formatClock', () => {
  it('renders m:ss', () => {
    expect(formatClock(95)).toBe('1:35');
    expect(formatClock(59.6)).toBe('1:00');
    expect(formatClock(7)).toBe('0:07');
    expect(formatClock(null)).toBe(EMPTY_VALUE);
  });
});
