/** Anti-aliased polygon and line fills on small byte grids: what covers the ground, without a canvas. */
import type { Point, Rect } from './localTile';

const SUBSAMPLES = 4;

export class CoverageMap {
  readonly data: Uint8Array<ArrayBuffer>;

  /** @param channels interleaved layers per pixel */
  constructor(
    readonly size: number,
    private readonly rect: Rect,
    private readonly channels: number,
  ) {
    this.data = new Uint8Array(size * size * channels);
  }

  /** Even-odd fill: the first ring is the outline, the rest are holes. Never past `value`, never less than before. */
  fill(rings: readonly (readonly Point[])[], channel: number, value = 255): void {
    const { size, rect, channels, data } = this;
    const sx = size / (rect.x1 - rect.x0);
    const sz = size / (rect.z1 - rect.z0);
    const row = new Float32Array(size);
    const crossings: number[] = [];
    let top = Infinity;
    let bottom = -Infinity;
    for (const ring of rings) {
      for (const [, z] of ring) {
        top = Math.min(top, (z - rect.z0) * sz);
        bottom = Math.max(bottom, (z - rect.z0) * sz);
      }
    }
    for (let y = Math.max(0, Math.floor(top)); y < Math.min(size, Math.ceil(bottom)); y += 1) {
      row.fill(0);
      let touched = false;
      for (let k = 0; k < SUBSAMPLES; k += 1) {
        const line = y + (k + 0.5) / SUBSAMPLES;
        crossings.length = 0;
        for (const ring of rings) {
          for (let i = 0; i < ring.length; i += 1) {
            const a = ring[i]!;
            const b = ring[(i + 1) % ring.length]!;
            const az = (a[1] - rect.z0) * sz;
            const bz = (b[1] - rect.z0) * sz;
            if (az <= line === bz <= line) continue;
            crossings.push((a[0] - rect.x0 + ((b[0] - a[0]) * (line - az)) / (bz - az)) * sx);
          }
        }
        crossings.sort((p, q) => p - q);
        for (let i = 1; i < crossings.length; i += 2) {
          const from = Math.max(0, crossings[i - 1]!);
          const to = Math.min(size, crossings[i]!);
          if (to <= from) continue;
          touched = true;
          for (let x = Math.floor(from); x < Math.min(size, Math.ceil(to)); x += 1) row[x]! += (Math.min(to, x + 1) - Math.max(from, x)) / SUBSAMPLES;
        }
      }
      if (!touched) continue;
      for (let x = 0; x < size; x += 1) {
        if (row[x]! <= 0) continue;
        const at = (y * size + x) * channels + channel;
        // Neighbouring polygons share an edge: their halves of a pixel add up to a whole one.
        data[at] = Math.max(data[at]!, Math.min(value, data[at]! + Math.min(1, row[x]!) * value));
      }
    }
  }

  /** A line with a width, drawn segment by segment. */
  stroke(points: readonly Point[], halfM: number, channel: number, value = 255): void {
    for (let i = 1; i < points.length; i += 1) {
      const [ax, az] = points[i - 1]!;
      const [bx, bz] = points[i]!;
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 0.01) continue;
      const ux = ((bx - ax) / length) * halfM;
      const uz = ((bz - az) / length) * halfM;
      // Overlap the joints a little, so bends have no notches.
      const e = 0.4;
      this.fill([[[ax - ux * e - uz, az - uz * e + ux], [bx + ux * e - uz, bz + uz * e + ux], [bx + ux * e + uz, bz + uz * e - ux], [ax - ux * e + uz, az - uz * e - ux]]], channel, value);
    }
  }

  /** 0..1 at a point, 0 outside. */
  sample([x, z]: Point, channel: number): number {
    const { size, rect, channels, data } = this;
    const px = Math.floor(((x - rect.x0) / (rect.x1 - rect.x0)) * size);
    const pz = Math.floor(((z - rect.z0) / (rect.z1 - rect.z0)) * size);
    if (px < 0 || pz < 0 || px >= size || pz >= size) return 0;
    return data[(pz * size + px) * channels + channel]! / 255;
  }
}
