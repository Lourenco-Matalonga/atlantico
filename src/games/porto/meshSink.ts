/** Plain vertex buffers, filled in a worker and handed to the GPU without copying. */

type Channel = { size: number; kind: 'float' | 'byte' };

export interface MeshData {
  position: Float32Array;
  /** Four signed bytes a vertex; the last is padding. */
  normal: Int8Array;
  index: Uint32Array;
  attributes: Record<string, { array: Float32Array | Uint8Array; size: number }>;
}

export class MeshSink {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly index: number[] = [];
  private readonly extra: number[][];
  private readonly names: string[];

  /** @param channels extra attributes; `byte` ones hold whole numbers 0..255 */
  constructor(private readonly channels: Readonly<Record<string, Channel>> = {}) {
    this.names = Object.keys(channels);
    this.extra = this.names.map(() => []);
  }

  get count(): number {
    return this.position.length / 3;
  }

  /** Extra values follow in the order the channels were declared. Returns the vertex index. */
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, ...values: number[]): number {
    this.position.push(x, y, z);
    this.normal.push(nx * 127, ny * 127, nz * 127, 0);
    let at = 0;
    for (let c = 0; c < this.names.length; c += 1) {
      const { size } = this.channels[this.names[c]!]!;
      for (let k = 0; k < size; k += 1) this.extra[c]!.push(values[at + k] ?? 0);
      at += size;
    }
    return this.count - 1;
  }

  triangle(a: number, b: number, c: number): void {
    this.index.push(a, b, c);
  }

  /** Corners counter-clockwise as seen from the front. */
  quad(a: number, b: number, c: number, d: number): void {
    this.index.push(a, b, c, a, c, d);
  }

  /** Null when nothing was drawn. */
  build(): MeshData | null {
    if (this.index.length === 0) return null;
    const attributes: MeshData['attributes'] = {};
    this.names.forEach((name, c) => {
      const { size, kind } = this.channels[name]!;
      attributes[name] = { size, array: kind === 'float' ? new Float32Array(this.extra[c]!) : new Uint8Array(this.extra[c]!) };
    });
    return { position: new Float32Array(this.position), normal: new Int8Array(this.normal), index: new Uint32Array(this.index), attributes };
  }
}

export function buffersOf(data: MeshData | null): ArrayBuffer[] {
  if (!data) return [];
  return [data.position.buffer, data.normal.buffer, data.index.buffer, ...Object.values(data.attributes).map(({ array }) => array.buffer)] as ArrayBuffer[];
}

/** A flat-shaded box with a colour, turned about the vertical. `sink` must carry one 3-byte `color` channel. */
export function pushBox(sink: MeshSink, [cx, cy, cz]: readonly [number, number, number], [w, h, d]: readonly [number, number, number], yaw: number, [r, g, b]: Rgb): void {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const corner = (sx: number, sy: number, sz: number, nx: number, ny: number, nz: number): number => {
    const lx = (sx * w) / 2;
    const lz = (sz * d) / 2;
    return sink.vertex(cx + lx * cos + lz * sin, cy + (sy * h) / 2, cz - lx * sin + lz * cos, nx * cos + nz * sin, ny, -nx * sin + nz * cos, r, g, b);
  };
  for (const s of [-1, 1]) {
    sink.quad(corner(-s, -1, s, 0, 0, s), corner(s, -1, s, 0, 0, s), corner(s, 1, s, 0, 0, s), corner(-s, 1, s, 0, 0, s));
    sink.quad(corner(s, -1, s, s, 0, 0), corner(s, -1, -s, s, 0, 0), corner(s, 1, -s, s, 0, 0), corner(s, 1, s, s, 0, 0));
  }
  sink.quad(corner(-1, 1, 1, 0, 1, 0), corner(1, 1, 1, 0, 1, 0), corner(1, 1, -1, 0, 1, 0), corner(-1, 1, -1, 0, 1, 0));
}

export type Rgb = readonly [r: number, g: number, b: number];

/** `#rrggbb` as bytes. */
export function rgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
