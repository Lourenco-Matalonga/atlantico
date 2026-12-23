/**
 * Carriageways, kerbs, pavements and markings as one clean surface.
 *
 * Every street is stamped into a grid of signed distances (about a metre apart), then the grid is
 * cut along the zero lines. However streets meet, the junction comes out as one sheet of asphalt
 * with rounded kerbs: no overlapping ribbons, no pavement running across the road.
 */
import type { GradedGround } from './grading';
import { boundsOf, inRect, overlaps, type Ground, type LocalStreet, type LocalTile, type Point, type Rect } from './localTile';
import { MeshSink } from './meshSink';
import { PATH_LIFT_M, ROAD_LIFT_M, SIDEWALK_LIFT_M, type SurfaceGrid } from './surfaceMap';

/** Above the asphalt. */
const PAINT_LIFT_M = 0.014;
const FAR = 99;
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
/** How far from a wall its shadowed corner reaches. */
const CORNER_M = 3;

/** What a surface vertex belongs to, as the street shader reads it. */
export const SURFACE = { road: 0, sidewalk: 1, path: 2, kerb: 3 } as const;

export interface Junction {
  at: Point;
  /** From the centre to where the crossings start. */
  radiusM: number;
  arms: Arm[];
}

export interface Arm {
  street: LocalStreet;
  /** Index of the junction in the street's points, and which way the arm leaves it. */
  index: number;
  step: 1 | -1;
  direction: Point;
}

const RANK: Record<LocalStreet['kind'], number> = { motorway: 6, trunk: 5, primary: 4, secondary: 3, tertiary: 2, minor: 1, service: 0 };

export const rankOf = (street: LocalStreet): number => RANK[street.kind];

/** Where streets meet. Tiles store shared corners on slightly different grids, so near is near enough. */
export function findJunctions(streets: readonly LocalStreet[]): Junction[] {
  const cells = new Map<string, { at: Point; arms: Arm[] }[]>();
  const nodes: { at: Point; arms: Arm[] }[] = [];
  const nodeAt = (at: Point): { at: Point; arms: Arm[] } => {
    const cx = Math.floor(at[0] / 2);
    const cz = Math.floor(at[1] / 2);
    for (let x = cx - 1; x <= cx + 1; x += 1) for (let z = cz - 1; z <= cz + 1; z += 1) for (const node of cells.get(`${x}/${z}`) ?? []) if (Math.hypot(node.at[0] - at[0], node.at[1] - at[1]) < 1.2) return node;
    const node = { at, arms: [] };
    const key = `${cx}/${cz}`;
    const cell = cells.get(key);
    if (cell) cell.push(node);
    else cells.set(key, [node]);
    nodes.push(node);
    return node;
  };
  for (const street of streets) {
    if (street.kind === 'motorway') continue;
    const { points } = street;
    points.forEach((at, index) => {
      const node = nodeAt(at);
      for (const step of [1, -1] as const) {
        const next = points[index + step];
        if (!next) continue;
        const length = Math.hypot(next[0] - at[0], next[1] - at[1]);
        if (length < 0.05) continue;
        node.arms.push({ street, index, step, direction: [(next[0] - at[0]) / length, (next[1] - at[1]) / length] });
      }
    });
  }
  return nodes
    .filter(({ arms }) => arms.filter(({ street }) => rankOf(street) > 0).length >= 3)
    .map(({ at, arms }) => ({ at, arms, radiusM: Math.max(...arms.map(({ street }) => street.halfM)) + 0.6 }));
}

/** Follow an arm away from its junction. Null past the end of the street. */
export function alongArm({ street, index, step }: Arm, metres: number): { at: Point; direction: Point } | null {
  let left = metres;
  for (let i = index; ; i += step) {
    const a = street.points[i];
    const b = street.points[i + step];
    if (!a || !b) return null;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.01) continue;
    const direction: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    if (left <= length) return { at: [a[0] + direction[0] * left, a[1] + direction[1] * left], direction };
    left -= length;
  }
}

/** Points spaced evenly along a line, each with the direction there. */
export function* walkLine(points: readonly Point[], everyM: number, startM = 0): Generator<{ at: Point; direction: Point; metres: number }> {
  let next = startM;
  let travelled = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.01) continue;
    const direction: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    while (next <= travelled + length) {
      const t = next - travelled;
      yield { at: [a[0] + direction[0] * t, a[1] + direction[1] * t], direction, metres: next };
      next += everyM;
    }
    travelled += length;
  }
}

/** Pavement between two carriageways narrower than this is no pavement. */
const SLIVER_M = 3;
/** Setts give way to asphalt over this many grid cells either side of the seam; the shader draws a sharper one inside it. */
const BLEND_CELLS = 1.5;
const KERB_CLEAR_CELLS = 1.5;

/** Signed distances around a chunk, sampled on its grid. */
export class StreetField {
  /** To the kerb: negative on the carriageway. */
  readonly road: Float32Array;
  /** To the outer edge of the pavement. */
  readonly walk: Float32Array;
  /** To the edge of a footpath. */
  readonly path: Float32Array;
  /** Metres from the centre line of the street underfoot, signed. */
  readonly lateral: Float32Array;
  /** 1 on setts, 0 on asphalt, and in between within `BLEND_CELLS` of where one meets the other. */
  readonly cobbled: Float32Array;
  /** To the nearest wall, up to `CORNER_M`. */
  readonly wall: Float32Array;
  readonly indoors: Uint8Array;
  private readonly owner: Int16Array;
  /** To the kerb of the nearest asphalt street, and of the nearest cobbled one. */
  private readonly tarred: Float32Array;
  private readonly setted: Float32Array;
  /** Which way the nearest street lies, and the kerb distance left once slivers between it and another street are closed. */
  private readonly toward: Float32Array;
  private readonly gap: Float32Array;
  readonly stepX: number;
  readonly stepZ: number;

  constructor(
    readonly cells: number,
    readonly rect: Rect,
  ) {
    const count = (cells + 1) ** 2;
    this.road = new Float32Array(count).fill(FAR);
    this.walk = new Float32Array(count).fill(FAR);
    this.path = new Float32Array(count).fill(FAR);
    this.lateral = new Float32Array(count);
    this.wall = new Float32Array(count).fill(CORNER_M);
    this.cobbled = new Float32Array(count);
    this.tarred = new Float32Array(count).fill(FAR);
    this.setted = new Float32Array(count).fill(FAR);
    this.toward = new Float32Array(count * 2);
    this.gap = new Float32Array(count).fill(FAR);
    this.indoors = new Uint8Array(count);
    this.owner = new Int16Array(count).fill(-1);
    this.stepX = (rect.x1 - rect.x0) / cells;
    this.stepZ = (rect.z1 - rect.z0) / cells;
  }

  /** Visit grid points within `reach` of a segment, with their distance and side. */
  private stamp([ax, az]: Point, [bx, bz]: Point, reach: number, visit: (node: number, distance: number, side: number, east: number, south: number) => void): void {
    const { rect, stepX, stepZ, cells } = this;
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx) - reach - rect.x0) / stepX));
    const i1 = Math.min(cells, Math.floor((Math.max(ax, bx) + reach - rect.x0) / stepX));
    const j0 = Math.max(0, Math.ceil((Math.min(az, bz) - reach - rect.z0) / stepZ));
    const j1 = Math.min(cells, Math.floor((Math.max(az, bz) + reach - rect.z0) / stepZ));
    const dx = bx - ax;
    const dz = bz - az;
    const lengthSq = dx * dx + dz * dz;
    if (lengthSq < 1e-6) return;
    const length = Math.sqrt(lengthSq);
    for (let j = j0; j <= j1; j += 1) {
      const z = rect.z0 + j * stepZ - az;
      for (let i = i0; i <= i1; i += 1) {
        const x = rect.x0 + i * stepX - ax;
        const t = Math.min(1, Math.max(0, (x * dx + z * dz) / lengthSq));
        const distance = Math.hypot(x - dx * t, z - dz * t);
        if (distance <= reach) visit(j * (cells + 1) + i, distance, (z * dx - x * dz) / length, dx * t - x, dz * t - z);
      }
    }
  }

  addStreet(street: LocalStreet, id: number): void {
    const { points, halfM, sidewalkM, cobbled } = street;
    const reach = halfM + sidewalkM + 2.5 * Math.max(this.stepX, this.stepZ);
    for (let i = 1; i < points.length; i += 1) {
      this.stamp(points[i - 1]!, points[i]!, reach, (node, distance, side, east, south) => {
        const kerb = distance - halfM;
        this.walk[node] = Math.min(this.walk[node]!, kerb - sidewalkM);
        const same = cobbled ? this.setted : this.tarred;
        const nearest = kerb < same[node]!;
        if (nearest) same[node] = kerb;
        const known = this.road[node]!;
        const [dx, dz] = [this.toward[node * 2]!, this.toward[node * 2 + 1]!];
        if (known > 0 && kerb > 0) {
          // Fully closed between streets that face each other, only rounded off at a corner, and left alone along one street.
          const facing = clamp(0.5 - (dx * east + dz * south) / Math.max(1e-6, Math.hypot(dx, dz) * distance), 0, 1);
          this.gap[node] = Math.min(this.gap[node]!, known + kerb - SLIVER_M * facing);
        }
        if (kerb < known) {
          this.road[node] = kerb;
          this.toward[node * 2] = east;
          this.toward[node * 2 + 1] = south;
        }
        // Where a cobbled lane runs into an asphalt street, the asphalt carries on through.
        if (cobbled ? kerb < known && this.tarred[node]! >= 0 : nearest && (kerb < 0 || kerb < known)) {
          this.lateral[node] = side;
          this.owner[node] = id;
        }
      });
    }
  }

  /**
   * Call once every street is in. Closes slivers of pavement between two carriageways, and says what
   * each point is paved with: an even slope across the seam, so that it is cut clean and not in steps.
   */
  pave(): void {
    const blend = 2 * BLEND_CELLS * Math.max(this.stepX, this.stepZ);
    for (let node = 0; node < this.cobbled.length; node += 1) {
      this.road[node] = Math.min(this.road[node]!, this.gap[node]!);
      const setted = this.setted[node]!;
      if (setted < FAR) this.cobbled[node] = clamp(0.5 + (this.tarred[node]! - Math.max(0, setted)) / blend, 0, 1);
    }
  }

  addPath(points: readonly Point[], halfM: number, old: boolean): void {
    for (let i = 1; i < points.length; i += 1) {
      this.stamp(points[i - 1]!, points[i]!, halfM + 2.5 * this.stepX, (node, distance) => {
        if (distance - halfM >= this.path[node]!) return;
        this.path[node] = distance - halfM;
        // Clear of the kerb, or its setts would be drawn out over the asphalt as far as the next grid point.
        if (old && this.road[node]! > KERB_CLEAR_CELLS * this.stepX) this.cobbled[node] = 1;
      });
    }
  }

  addWalls(rings: readonly (readonly Point[])[]): void {
    for (const ring of rings) {
      ring.forEach((a, i) => this.stamp(a, ring[(i + 1) % ring.length]!, CORNER_M, (node, distance) => {
        this.wall[node] = Math.min(this.wall[node]!, distance);
      }));
    }
    // Even-odd along each grid row.
    const { rect, stepX, stepZ, cells } = this;
    const box = boundsOf(rings[0]!);
    const j1 = Math.min(cells, Math.floor((box.z1 - rect.z0) / stepZ));
    for (let j = Math.max(0, Math.ceil((box.z0 - rect.z0) / stepZ)); j <= j1; j += 1) {
      const z = rect.z0 + j * stepZ;
      const crossings: number[] = [];
      for (const ring of rings) {
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length]!;
          if (a[1] <= z !== b[1] <= z) crossings.push(a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]));
        });
      }
      crossings.sort((p, q) => p - q);
      for (let k = 1; k < crossings.length; k += 2) {
        const to = Math.min(cells, Math.floor((crossings[k]! - rect.x0) / stepX));
        for (let i = Math.max(0, Math.ceil((crossings[k - 1]! - rect.x0) / stepX)); i <= to; i += 1) this.indoors[j * (cells + 1) + i] = 1;
      }
    }
  }

  private node([x, z]: Point): number {
    const i = Math.round((x - this.rect.x0) / this.stepX);
    const j = Math.round((z - this.rect.z0) / this.stepZ);
    return i < 0 || j < 0 || i > this.cells || j > this.cells ? -1 : j * (this.cells + 1) + i;
  }

  /** Value of one of the fields at the grid point nearest to a place; `outside` beyond the chunk. */
  read(field: ArrayLike<number>, at: Point, outside: number): number {
    const node = this.node(at);
    return node < 0 ? outside : field[node]!;
  }

  ownerOf(node: number): number {
    return this.owner[node]!;
  }

  /** What the wheels need to know: this grid with the heights it is laid on. */
  underfoot(ground: GradedGround): SurfaceGrid {
    const centimetres = (field: Float32Array): Int16Array => Int16Array.from(field, (metres) => Math.round(metres * 100));
    return { cells: this.cells, ground: ground.sheet(), road: centimetres(this.road), walk: centimetres(this.walk), path: centimetres(this.path) };
  }
}

export function fieldFor(tile: LocalTile, rect: Rect, cells: number): StreetField {
  const field = new StreetField(cells, rect);
  tile.streets.forEach((street, id) => {
    if (overlaps(boundsOf(street.points), rect, 16)) field.addStreet(street, id);
  });
  field.pave();
  for (const { points, halfM, old } of tile.paths) if (overlaps(boundsOf(points), rect, 6)) field.addPath(points, halfM, old);
  for (const { rings, source } of tile.houses) if (source.minHeightM < 2.4 && overlaps(boundsOf(rings[0]!), rect, CORNER_M)) field.addWalls(rings);
  return field;
}

// ------------------------------------------------------------------------------ quilt

/** What to do with a square of grid cells: leave it out, draw it as one piece, or look at its quarters. */
export type Patchwork = 'skip' | 'whole' | 'split';

/**
 * A grid drawn with as few faces as its shape allows: big squares where it is plain, single cells
 * where it is not. Every piece follows its neighbours' corners along its edges, so nothing opens
 * between a big one and a small one.
 *
 * @param block largest piece, in cells; a power of two that divides `cells`
 */
export function quilt(cells: number, block: number, judge: (i: number, j: number, size: number) => Patchwork): { pieces: [i: number, j: number, size: number][]; outline(i: number, j: number, size: number): [i: number, j: number][] } {
  const side = cells + 1;
  const pieces: [number, number, number][] = [];
  const corners = new Uint8Array(side * side);
  const visit = (i: number, j: number, size: number): void => {
    const verdict = judge(i, j, size);
    if (verdict === 'skip') return;
    if (verdict === 'split' && size > 1) {
      const half = size / 2;
      for (const [a, b] of [[0, 0], [half, 0], [0, half], [half, half]] as const) visit(i + a, j + b, half);
      return;
    }
    pieces.push([i, j, size]);
    for (const [a, b] of [[0, 0], [size, 0], [0, size], [size, size]] as const) corners[(j + b) * side + i + a] = 1;
  };
  for (let j = 0; j < cells; j += block) for (let i = 0; i < cells; i += block) visit(i, j, block);
  // The chunk next door cuts its own pieces; along the seam every point is a corner for both.
  for (let k = 0; k <= cells; k += 1) for (const node of [k, cells * side + k, k * side, k * side + cells]) corners[node] = 1;

  return {
    pieces,
    /** Counter-clockwise from above, where z points down the page. */
    outline(i, j, size) {
      const out: [number, number][] = [];
      const step = (a: number, b: number, k: number): void => {
        if (k === 0 || corners[b * side + a]) out.push([a, b]);
      };
      for (let k = 0; k < size; k += 1) step(i, j + k, k);
      for (let k = 0; k < size; k += 1) step(i + k, j + size, k);
      for (let k = 0; k < size; k += 1) step(i + size, j + size - k, k);
      for (let k = 0; k < size; k += 1) step(i + size - k, j, k);
      return out;
    },
  };
}

/** Does one flat piece lie within `toleranceM` of the ground everywhere under it? */
function isFlat(ground: GradedGround, i: number, j: number, size: number, toleranceM: number): boolean {
  const [a, b, c, d] = [ground.node(i, j), ground.node(i + size, j), ground.node(i, j + size), ground.node(i + size, j + size)];
  for (let y = 0; y <= size; y += 1) {
    for (let x = 0; x <= size; x += 1) {
      const [u, v] = [x / size, y / size];
      if (Math.abs((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v - ground.node(i + x, j + y)) > toleranceM) return false;
    }
  }
  return true;
}

/** Fill an outline from its middle, or straight across when there is nothing on its edges. */
function fill<T>(outline: readonly T[], middle: () => number, vertex: (corner: T) => number, sink: MeshSink): void {
  const ring = outline.map(vertex);
  if (ring.length === 4) {
    sink.quad(ring[0]!, ring[1]!, ring[2]!, ring[3]!);
    return;
  }
  const hub = middle();
  ring.forEach((a, k) => sink.triangle(hub, a, ring[(k + 1) % ring.length]!));
}

// ------------------------------------------------------------------------------ surface

/** Columns of a polygon corner while it is being cut. */
const X = 0;
const Z = 1;
const ROAD = 2;
const WALK = 3;
const PATH = 4;
const LATERAL = 5;
const COBBLE = 6;
const WALL = 7;
type Corner = number[];

/** Keep the part of a polygon where `sign × column` is negative. */
function cut(polygon: readonly Corner[], column: number, sign: 1 | -1): Corner[] {
  const out: Corner[] = [];
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    const fa = a[column]! * sign;
    const fb = b[column]! * sign;
    if (fa <= 0) out.push(a);
    if (fa < 0 !== fb < 0 && fa !== 0 && fb !== 0) {
      const t = fa / (fa - fb);
      const mid = a.map((value, k) => value + (b[k]! - value) * t);
      mid[column] = 0;
      out.push(mid);
    }
  }
  return out.length >= 3 ? out : [];
}

/** Largest square of asphalt drawn as one, and of open ground. */
const ROAD_BLOCK = 8;
const LAND_BLOCK = 16;
/** How far a flat piece may stray from the graded ground: less than a tyre would show. */
const ROAD_FLAT_M = 0.012;
const LAND_FLAT_M = 0.04;
/** The ground runs this far in under the pavement, and stops. Asphalt never lies on top of earth, so earth can never come through it. */
const TUCK_M = 0.25;

export function buildSurface(field: StreetField, ground: GradedGround): MeshSink {
  const sink = new MeshSink({ surface: { size: 4, kind: 'float' } });
  const { cells, rect, stepX, stepZ } = field;
  const side = cells + 1;

  const corner = (i: number, j: number): Corner => {
    const node = j * side + i;
    return [rect.x0 + i * stepX, rect.z0 + j * stepZ, field.road[node]!, field.walk[node]!, field.path[node]!, field.lateral[node]!, field.cobbled[node]!, field.wall[node]!];
  };
  const vertex = (c: Corner, kind: number, lift: number): number => {
    const [nx, ny, nz] = ground.normal(c[X]!, c[Z]!);
    const a = kind === SURFACE.path ? -c[PATH]! : c[ROAD]!;
    return sink.vertex(c[X]!, ground.at(c[X]!, c[Z]!) + lift, c[Z]!, nx, ny, nz, a, kind === SURFACE.road ? c[LATERAL]! : c[WALL]!, c[COBBLE]!, kind);
  };
  const emit = (polygon: readonly Corner[], kind: number, lift: number): void => {
    if (polygon.length < 3) return;
    const base = polygon.map((c) => vertex(c, kind, lift));
    for (let k = 2; k < base.length; k += 1) sink.triangle(base[0]!, base[k - 1]!, base[k]!);
  };
  /** Vertical faces where a polygon ends on a zero line. */
  const step = (polygon: readonly Corner[], column: number, top: number, bottom: number): void => {
    for (let k = 0; k < polygon.length; k += 1) {
      const a = polygon[k]!;
      const b = polygon[(k + 1) % polygon.length]!;
      if (Math.abs(a[column]!) > 1e-5 || Math.abs(b[column]!) > 1e-5) continue;
      const dx = b[X]! - a[X]!;
      const dz = b[Z]! - a[Z]!;
      const length = Math.hypot(dx, dz);
      if (length < 1e-4) continue;
      // The polygon is on the left of its edges, so the face looks right.
      const [nx, nz] = [-dz / length, dx / length];
      const at = (c: Corner, lift: number, v: number): number => sink.vertex(c[X]!, ground.at(c[X]!, c[Z]!) + lift, c[Z]!, nx, 0.15, nz, v, c[WALL]!, c[COBBLE]!, SURFACE.kerb);
      sink.quad(at(a, bottom, 0), at(b, bottom, 0), at(b, top, 1), at(a, top, 1));
    }
  };

  const { pieces, outline } = quilt(cells, ROAD_BLOCK, (i, j, size) => {
    let near = false;
    let asphalt = true;
    const owner = field.ownerOf(j * side + i);
    const paved = field.cobbled[j * side + i];
    for (let b = 0; b <= size; b += 1) {
      for (let a = 0; a <= size; a += 1) {
        const node = (j + b) * side + i + a;
        if (field.road[node]! < 1 || field.walk[node]! < 1 || field.path[node]! < 1) near = true;
        if (field.road[node]! > -0.05 || field.ownerOf(node) !== owner || field.cobbled[node] !== paved) asphalt = false;
      }
    }
    if (!near) return 'skip';
    return asphalt && isFlat(ground, i, j, size, ROAD_FLAT_M) ? 'whole' : 'split';
  });
  for (const [i, j, size] of pieces) {
    if (size > 1) {
      fill(outline(i, j, size), () => vertex(corner(i + size / 2, j + size / 2), SURFACE.road, ROAD_LIFT_M), ([a, b]) => vertex(corner(a, b), SURFACE.road, ROAD_LIFT_M), sink);
      continue;
    }
    const quad = [corner(i, j), corner(i, j + 1), corner(i + 1, j + 1), corner(i + 1, j)];
    if (quad.some((c) => c[ROAD]! < 0)) emit(cut(quad, ROAD, 1), SURFACE.road, ROAD_LIFT_M);
    if (quad.some((c) => c[WALK]! < 0) && quad.some((c) => c[ROAD]! > 0)) {
      const walk = cut(cut(quad, ROAD, -1), WALK, 1);
      emit(walk, SURFACE.sidewalk, SIDEWALK_LIFT_M);
      step(walk, ROAD, SIDEWALK_LIFT_M, ROAD_LIFT_M - 0.03);
      step(walk, WALK, SIDEWALK_LIFT_M, -0.25);
    }
    if (quad.some((c) => c[PATH]! < 0) && quad.some((c) => c[WALK]! > 0)) emit(cut(cut(quad, PATH, 1), WALK, -1), SURFACE.path, PATH_LIFT_M);
  }
  return sink;
}

/** Open ground on the same grid as the streets, cut away beneath them. */
export function buildTerrain(field: StreetField, ground: GradedGround): MeshSink {
  const sink = new MeshSink({ uv: { size: 2, kind: 'float' } });
  const { cells, rect, stepX, stepZ } = field;
  const side = cells + 1;
  const vertex = (x: number, z: number): number => sink.vertex(x, ground.at(x, z), z, ...ground.normal(x, z), (x - rect.x0) / (rect.x1 - rect.x0), (z - rect.z0) / (rect.z1 - rect.z0));
  const shared = new Map<number, number>();
  const node = (i: number, j: number): number => {
    const key = j * side + i;
    let known = shared.get(key);
    if (known === undefined) shared.set(key, (known = vertex(rect.x0 + i * stepX, rect.z0 + j * stepZ)));
    return known;
  };
  const past = (i: number, j: number): number => field.walk[j * side + i]! + TUCK_M;

  const { pieces, outline } = quilt(cells, LAND_BLOCK, (i, j, size) => {
    let covered = true;
    let open = true;
    for (let b = 0; b <= size; b += 1) {
      for (let a = 0; a <= size; a += 1) {
        if (past(i + a, j + b) < 0) open = false;
        else covered = false;
      }
    }
    if (covered) return 'skip';
    return open && isFlat(ground, i, j, size, LAND_FLAT_M) ? 'whole' : 'split';
  });
  for (const [i, j, size] of pieces) {
    const corners = outline(i, j, size);
    if (corners.every(([a, b]) => past(a, b) >= 0)) {
      fill(corners, () => node(i + size / 2, j + size / 2), ([a, b]) => node(a, b), sink);
      continue;
    }
    const kept = cut(corners.map(([a, b]) => [rect.x0 + a * stepX, rect.z0 + b * stepZ, past(a, b)]), 2, -1).map((c) => vertex(c[0]!, c[1]!));
    for (let k = 2; k < kept.length; k += 1) sink.triangle(kept[0]!, kept[k - 1]!, kept[k]!);
  }
  return sink;
}

// ------------------------------------------------------------------------------ paint

/** A zebra crossing: its middle, the direction of the street it crosses, and how far either way the kerbs are. */
export interface Zebra {
  at: Point;
  direction: Point;
  halfM: number;
}

/** Centre lines, lane lines, stop lines and zebra crossings. */
export function buildPaint(tile: LocalTile, junctions: readonly Junction[], rect: Rect, height: Ground): { paint: MeshSink; zebras: Zebra[] } {
  const sink = new MeshSink();
  /** A strip centred on `at`, `length` along the direction and `width` across. */
  const strip = (at: Point, [dx, dz]: Point, length: number, width: number): void => {
    if (!inRect(rect, at)) return;
    const pieces = Math.max(1, Math.round(length / 2.5));
    let last: [number, number] | null = null;
    for (let k = 0; k <= pieces; k += 1) {
      const along = (k / pieces - 0.5) * length;
      const pair = [-width / 2, width / 2].map((across) => {
        const x = at[0] + dx * along - dz * across;
        const z = at[1] + dz * along + dx * across;
        return sink.vertex(x, height.at(x, z) + ROAD_LIFT_M + PAINT_LIFT_M, z, 0, 1, 0);
      }) as [number, number];
      if (last) sink.quad(last[0], last[1], pair[1], pair[0]);
      last = pair;
    }
  };
  const nearJunction = (at: Point, margin: number): boolean => junctions.some((j) => Math.abs(j.at[0] - at[0]) < 30 && Math.hypot(j.at[0] - at[0], j.at[1] - at[1]) < j.radiusM + margin);

  for (const street of tile.streets) {
    const rank = rankOf(street);
    if (rank < 2 || street.cobbled || !overlaps(boundsOf(street.points), rect)) continue;
    const { halfM, oneway } = street;
    const lanes = Math.max(1, Math.round((halfM * 2) / 3.3));
    const offsets = oneway ? Array.from({ length: lanes - 1 }, (_, i) => (i + 1) * ((halfM * 2) / lanes) - halfM) : lanes >= 4 ? [-halfM / 2, 0, halfM / 2] : [0];
    for (const { at, direction } of walkLine(street.points, 6, 3)) {
      if (nearJunction(at, 6.5)) continue;
      for (const offset of offsets) strip([at[0] - direction[1] * offset, at[1] + direction[0] * offset], direction, 2.8, 0.13);
    }
    // Edge lines where there is no kerb to follow.
    if (rank >= 5) {
      for (const { at, direction } of walkLine(street.points, 5, 2.5)) {
        for (const side of [-1, 1]) strip([at[0] - direction[1] * side * (halfM - 0.45), at[1] + direction[0] * side * (halfM - 0.45)], direction, 5.02, 0.15);
      }
    }
  }

  /** Middles and half widths of the crossings so far: where streets meet at a sharp angle, one zebra serves both. */
  const zebras: Zebra[] = [];
  for (const junction of junctions) {
    if (!inRect({ x0: rect.x0 - 60, z0: rect.z0 - 60, x1: rect.x1 + 60, z1: rect.z1 + 60 }, junction.at) || !junction.arms.some(({ street }) => rankOf(street) >= 2)) continue;
    for (const arm of junction.arms) {
      const { street } = arm;
      if (rankOf(street) < 1 || rankOf(street) > 4 || street.cobbled) continue;
      const crossing = alongArm(arm, junction.radiusM + 2.6);
      if (!crossing || !alongArm(arm, junction.radiusM + 9) || junctions.some((other) => other !== junction && Math.hypot(other.at[0] - crossing.at[0], other.at[1] - crossing.at[1]) < other.radiusM + 3)) continue;
      const { at, direction } = crossing;
      if (zebras.some((other) => Math.hypot(other.at[0] - at[0], other.at[1] - at[1]) < (other.halfM + street.halfM) * 0.85)) continue;
      zebras.push({ at, direction, halfM: street.halfM });
      const across: Point = [-direction[1], direction[0]];
      const stripes = Math.floor((street.halfM * 2 - 0.5) / 1);
      for (let k = 0; k < stripes; k += 1) {
        const offset = (k - (stripes - 1) / 2) * 1;
        strip([at[0] + across[0] * offset, at[1] + across[1] * offset], direction, 3, 0.5);
      }
      // Traffic keeps right, so it arrives on the left of someone walking away.
      const stop = alongArm(arm, junction.radiusM + 5);
      const arrives = !street.oneway || arm.step === -1;
      if (!stop || !arrives) continue;
      const width = street.oneway ? street.halfM * 2 - 0.5 : street.halfM - 0.4;
      const offset = street.oneway ? 0 : -(width / 2 + 0.15);
      strip([stop.at[0] - stop.direction[1] * offset, stop.at[1] + stop.direction[0] * offset], [-stop.direction[1], stop.direction[0]], width, 0.35);
    }
  }
  return { paint: sink, zebras: zebras.filter(({ at }) => inRect(rect, at)) };
}
