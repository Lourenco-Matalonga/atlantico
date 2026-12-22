import { describe, expect, it } from 'vitest';
import { hashForRoute, parseRoute, titleForRoute } from './routes';

describe('parseRoute', () => {
  it('treats an empty or bare hash as home', () => {
    expect(parseRoute('')).toBe('home');
    expect(parseRoute('#')).toBe('home');
    expect(parseRoute('#/')).toBe('home');
  });

  it('resolves both games regardless of slashes, case and query noise', () => {
    expect(parseRoute('#/porto')).toBe('porto');
    expect(parseRoute('#porto')).toBe('porto');
    expect(parseRoute('#/Porto/')).toBe('porto');
    expect(parseRoute('#/nazare')).toBe('nazare');
    expect(parseRoute('#/nazare?utm=x')).toBe('nazare');
  });

  it('returns null for unknown routes and prototype keys', () => {
    expect(parseRoute('#/lisbon')).toBeNull();
    expect(parseRoute('#/porto/extra')).toBeNull();
    expect(parseRoute('#/constructor')).toBeNull();
    expect(parseRoute('#/__proto__')).toBeNull();
  });
});

describe('hashForRoute', () => {
  it('round-trips every route through parseRoute', () => {
    for (const route of ['home', 'porto', 'nazare'] as const) {
      expect(parseRoute(hashForRoute(route))).toBe(route);
    }
  });
});

describe('titleForRoute', () => {
  it('names the game first while playing', () => {
    expect(titleForRoute('porto')).toBe('Scooter Porto — ATLÂNTICO');
    expect(titleForRoute('nazare')).toBe('Surf Nazaré — ATLÂNTICO');
    expect(titleForRoute('home')).toContain('ATLÂNTICO');
  });
});
