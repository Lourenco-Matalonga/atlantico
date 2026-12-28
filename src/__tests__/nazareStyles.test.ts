/** The stylesheet and the markup that uses it: one owner for every class, and no class without the other half. */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DIR = new URL('../games/nazare/', import.meta.url);
const read = (name: string): string => readFileSync(new URL(name, DIR), 'utf8');
const css = read('nazare.css').replace(/\/\*[\s\S]*?\*\//g, '');
const markup = readdirSync(DIR).filter((name) => name.endsWith('.tsx')).map(read).join('\n');

/** Selectors of the rules that stand outside any @media, @keyframes and the like. */
function baseSelectors(): string[] {
  const found: string[] = [];
  let depth = 0;
  let head = '';
  for (const char of css) {
    if (char === '{') {
      if (depth === 0 && !head.trim().startsWith('@')) found.push(...head.split(',').map((part) => part.trim().replace(/\s+/g, ' ')));
      depth += 1;
      head = '';
    } else if (char === '}') {
      depth -= 1;
      head = '';
    } else head += depth === 0 || head ? char : '';
  }
  return found;
}

describe('nazare.css', () => {
  it('describes each thing in one place, so two parts of the screen never share a name', () => {
    const own = baseSelectors().filter((selector) => /^\.nz-[a-z0-9_-]+$/.test(selector));
    expect(own.length).toBeGreaterThan(40);
    expect(own.filter((selector, i) => own.indexOf(selector) !== i)).toEqual([]);
  });

  it('has styles for every class on the page, and no leftovers', () => {
    const styled = new Set([...css.matchAll(/\.(nz-[a-z0-9_-]+)/g)].map(([, name]) => name!));
    const names = new Set([...css.matchAll(/@keyframes\s+(nz-[a-z0-9-]+)/g)].map(([, name]) => name!));
    const used = new Set([...markup.matchAll(/\b(nz-[a-z0-9_-]*[a-z0-9])\b/g)].map(([, name]) => name!).filter((name) => !names.has(name) || styled.has(name)));
    expect([...styled].filter((name) => !used.has(name))).toEqual([]);
    expect([...used].filter((name) => !styled.has(name))).toEqual([]);
  });
});
