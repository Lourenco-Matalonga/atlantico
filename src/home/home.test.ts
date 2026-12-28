import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PROGRESS } from '../shared/storage';
import { HomePage } from './HomePage';
import { heightAt, seeded, shape, through, type Point } from './vistas/ink';
import { NazareVista } from './vistas/NazareVista';
import { PortoVista } from './vistas/PortoVista';

const page = (progress = DEFAULT_PROGRESS): string =>
  renderToStaticMarkup(
    createElement(HomePage, { progress, qualityTier: 'high', onChangeQuality: () => undefined, muted: true, onToggleMute: () => undefined, onLaunch: () => undefined }),
  );
const text = (html: string): string => html.replace(/<[^>]+>/g, '\n').replace(/&amp;/g, '&');

describe('homepage', () => {
  it('names both games, and neither by its old name', () => {
    const titles = [...page().matchAll(/<h2[^>]*class="game-card__title"[^>]*>([^<]+)</g)].map(([, title]) => title);
    expect(titles).toEqual(['Porto Vice', 'Giants Nazaré']);
    expect(text(page())).not.toMatch(/Scooter Porto|Surf Nazaré/);
  });

  it('says what is in them', () => {
    const lines = text(page()).split('\n');
    for (const pill of ['Whole Real Porto to Ocean', '6 Vehicles, Races & Heists', '30m Canyon A-Frame', '3-Board Quiver & 3-Wave Heat']) expect(lines).toContain(pill);
  });

  it('gives each card one button and a labelled heading', () => {
    const cards = page().split('<article').slice(1);
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(card.match(/<button/g)).toHaveLength(1);
      const label = /aria-labelledby="([^"]+)"/.exec(card)?.[1];
      expect(card).toContain(`id="${label}"`);
      expect(card).toMatch(/role="img" aria-label="[^"]{20,}"/);
    }
  });

  it('offers to carry on only where there is something to carry on with', () => {
    expect(page()).not.toContain('Continue');
    const surfed = page({ ...DEFAULT_PROGRESS, nazare: { ...DEFAULT_PROGRESS.nazare, wavesRidden: 3, biggestWaveM: 22.4 } });
    expect(surfed.match(/Continue/g)).toHaveLength(1);
    expect(surfed.slice(surfed.indexOf('data-game="nazare"'))).toMatch(/Continue[\s\S]*22\.4/);
  });
});

describe.each([
  ['Nazaré', NazareVista],
  ['Porto', PortoVista],
])('%s card art', (_, Vista) => {
  const art = renderToStaticMarkup(createElement(Vista, { live: true }));

  it('is the same picture every time', () => {
    expect(renderToStaticMarkup(createElement(Vista, { live: true }))).toBe(art);
  });

  it('draws nothing broken', () => {
    expect(art).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('points only at paints, clips and filters it defines, once each', () => {
    const ids = [...art.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id!);
    expect(new Set(ids).size).toBe(ids.length);
    const used = new Set([...art.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g)].map(([, url, href]) => url ?? href!));
    expect([...used].filter((id) => !ids.includes(id))).toEqual([]);
    expect(ids.filter((id) => !used.has(id))).toEqual([]);
  });

  it('keeps its filters off the layer that moves, so a frame never re-runs one', () => {
    const [still, moving] = art.split('</svg>') as [string, string];
    expect(still).toContain('<filter');
    expect(still).not.toMatch(/class="vista__/);
    expect(moving).toMatch(/class="vista__/);
    expect(moving).not.toMatch(/filter/);
  });

  it('holds still when it is off screen', () => {
    expect(art).toContain('data-live=""');
    expect(renderToStaticMarkup(createElement(Vista, { live: false }))).not.toContain('data-live');
  });
});

describe('ink', () => {
  const points = fc
    .array(fc.tuple(fc.integer({ min: 1, max: 60 }), fc.integer({ min: -200, max: 400 })), { minLength: 2, maxLength: 12 })
    .map((steps) => {
      let x = 0;
      return steps.map(([dx, y]): Point => [(x += dx), y]);
    });

  it('runs a curve through every point it is given', () => {
    fc.assert(
      fc.property(points, (list) => {
        const ends = through(list).split(/[MC]/).slice(1).map((part) => part.split(' ').slice(-2).map(Number));
        expect(ends).toEqual(list.map(([x, y]) => [x, y]));
        expect(through(list, true).startsWith('L')).toBe(true);
        expect(shape(list).split('L')).toHaveLength(list.length);
      }),
    );
  });

  it('reads heights off an outline without ever leaving it', () => {
    fc.assert(
      fc.property(points, fc.double({ min: -50, max: 800, noNaN: true }), (list, x) => {
        const heights = list.map(([, y]) => y);
        const y = heightAt(list, x);
        expect(y).toBeGreaterThanOrEqual(Math.min(...heights) - 1e-9);
        expect(y).toBeLessThanOrEqual(Math.max(...heights) + 1e-9);
      }),
    );
    expect(heightAt([[0, 10], [10, 30]], 0)).toBe(10);
    expect(heightAt([[0, 10], [10, 30]], 10)).toBe(30);
  });

  it('deals the same numbers from the same seed, all in 0..1', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const a = seeded(seed);
        const b = seeded(seed);
        for (let i = 0; i < 20; i += 1) {
          const value = a();
          expect(value).toBe(b());
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThan(1);
        }
      }),
    );
  });
});
