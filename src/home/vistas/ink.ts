/** Drawing helpers for the card art. Pure and seeded, so a scene never reshuffles between renders. */

export type Point = readonly [number, number];

/** Small deterministic PRNG, 0..1. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (value: number): string => String(Math.round(value * 10) / 10);

/** A smooth curve through the points (Catmull-Rom as cubic Béziers). `join` carries on from an open path. */
export function through(points: readonly Point[], join = false): string {
  let d = '';
  for (let i = 0; i < points.length; i += 1) {
    const [x, y] = points[i]!;
    if (i === 0) {
      d = `${join ? 'L' : 'M'}${n(x)} ${n(y)}`;
      continue;
    }
    const [px, py] = points[i - 1]!;
    const [ax, ay] = points[Math.max(0, i - 2)]!;
    const [bx, by] = points[Math.min(points.length - 1, i + 1)]!;
    d += `C${n(px + (x - ax) / 6)} ${n(py + (y - ay) / 6)} ${n(x - (bx - px) / 6)} ${n(y - (by - py) / 6)} ${n(x)} ${n(y)}`;
  }
  return d;
}

/** Straight-edged outline through the points, closed. */
export function shape(points: readonly Point[]): string {
  return `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;
}

/** Height of a left-to-right polyline at `x`, eased between its points. */
export function heightAt(points: readonly Point[], x: number): number {
  const first = points[0]!;
  if (x <= first[0]) return first[1];
  for (let i = 1; i < points.length; i += 1) {
    const [x1, y1] = points[i]!;
    if (x > x1) continue;
    const [x0, y0] = points[i - 1]!;
    const t = (x - x0) / (x1 - x0);
    return y0 + (y1 - y0) * t * t * (3 - 2 * t);
  }
  return points[points.length - 1]![1];
}
