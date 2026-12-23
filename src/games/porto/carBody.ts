/**
 * Car bodywork as one skin. A body is a run of cross-sections, each with a sill, a waist, a shoulder, a glasshouse
 * leaning in above it and a crowned top; the skin is drawn through them. Everything that is let into a real body
 * (wheel arches, glass, lamps, grilles, the gaps round doors and lids) is then cut out of that same skin along an
 * exact line, so panels, glass and lamps lie flush and nothing is stuck on.
 */
import * as THREE from 'three';
import type { GeoBatch } from './geometry';

/**
 * One cross-section, looking along the car. Metres; half-widths from the middle.
 * `floor` underside · `sill` half-width where the side meets it · `wide` the widest point, at height `waist` ·
 * `belt` the shoulder under the glass, `shoulder` wide · `cabin` the foot of the glasshouse · `rail` the height of
 * the roof's edge (the same as `belt` where there is no cabin), `railWide` wide · `crown` how far the middle of the
 * top stands above its edge.
 */
export type Frame = readonly [z: number, floor: number, sill: number, wide: number, waist: number, belt: number, shoulder: number, cabin: number, rail: number, railWide: number, crown: number];

/** Which part of the section a point of the skin is on. */
export const SKIN = { under: 0, side: 1, ledge: 2, cabin: 3, top: 4, end: 5 } as const;

/** Where a point of the skin is, for deciding what it is made of: positive means "in". */
export type Region = (x: number, y: number, z: number, skin: number) => number;

interface Faces {
  material: string;
  color: string;
  index: number[];
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export class CarBody {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly skin: number[] = [];
  private readonly faces = new Map<string, Faces>();
  private readonly frames: readonly Frame[];
  private readonly detail: number;

  /**
   * @param detail 1 for a car seen close, less for one down the street
   * @param bulge how far the nose and tail round out beyond the last sections
   */
  constructor(frames: readonly Frame[], { detail = 1, material = 'paint', color = '#ffffff', bulge = 0.05 }: { detail?: number; material?: string; color?: string; bulge?: number } = {}) {
    this.frames = [...frames].sort((a, b) => b[0] - a[0]);
    this.detail = detail;
    const first = this.frames[0]![0];
    const last = this.frames.at(-1)![0];
    const slices = Math.max(8, Math.round(((first - last) / 0.042) * detail));
    const rings: number[][] = [];
    const ring = (points: readonly (readonly [number, number, number])[], z: number, squeeze = 1, tag?: number): number[] => {
      // Round the half-section and back: the middle of the underside, up the left, over the top, down the right.
      const middle = (points[0]![1] + points.at(-1)![1]) / 2;
      const ids: number[] = [];
      const put = ([x, y, part]: readonly [number, number, number], side: number): void => {
        ids.push(this.position.length / 3);
        this.position.push(side * x * squeeze, middle + (y - middle) * squeeze, z);
        this.normal.push(0, 0, 0);
        this.skin.push(tag ?? part);
      };
      for (let j = 0; j < points.length; j += 1) put(points[j]!, 1);
      for (let j = points.length - 2; j >= 1; j -= 1) put(points[j]!, -1);
      return ids;
    };
    // The nose and the tail are closed by a few rings drawn in towards a point.
    const CAP = [[0.4, 0.94], [0.75, 0.78], [0.94, 0.5], [1, 0.02]] as const;
    const nose = section(this.at(first), detail);
    for (let k = CAP.length - 1; k >= 0; k -= 1) rings.push(ring(nose, first + bulge * CAP[k]![0], CAP[k]![1], SKIN.end));
    for (let i = 0; i <= slices; i += 1) {
      const z = lerp(first, last, i / slices);
      rings.push(ring(section(this.at(z), detail), z));
    }
    const tail = section(this.at(last), detail);
    for (const [out, squeeze] of CAP) rings.push(ring(tail, last - bulge * out, squeeze, SKIN.end));

    const index: number[] = [];
    for (let i = 0; i + 1 < rings.length; i += 1) {
      const [a, b] = [rings[i]!, rings[i + 1]!];
      for (let k = 0; k < a.length; k += 1) {
        const n = (k + 1) % a.length;
        index.push(a[k]!, b[k]!, a[n]!, a[n]!, b[k]!, b[n]!);
      }
    }
    // Close the two ends.
    for (const [end, flip] of [[rings[0]!, false], [rings.at(-1)!, true]] as const) {
      for (let k = 1; k + 1 < end.length; k += 1) index.push(end[0]!, flip ? end[k + 1]! : end[k]!, flip ? end[k]! : end[k + 1]!);
    }
    this.faces.set(`${material}|${color}`, { material, color, index: this.sound(index) });
    this.smooth(index);
  }

  /** The section at any point along the car, the given ones joined by smooth curves. */
  at(z: number): Frame {
    const { frames } = this;
    let i = 0;
    while (i + 2 < frames.length && frames[i + 1]![0] > z) i += 1;
    const [p0, p1, p2, p3] = [frames[Math.max(0, i - 1)]!, frames[i]!, frames[i + 1]!, frames[Math.min(frames.length - 1, i + 2)]!];
    const span = p2[0] - p1[0];
    const t = span === 0 ? 0 : Math.min(1, Math.max(0, (z - p1[0]) / span));
    const out = [z];
    for (let k = 1; k < 11; k += 1) {
      // A curve through the sections that never swings beyond the two it is between.
      const slope = (a: Frame, b: Frame): number => (a === b ? 0 : (b[k]! - a[k]!) / (b[0] - a[0]));
      const [before, here, after] = [slope(p0, p1), slope(p1, p2), slope(p2, p3)];
      const m1 = before * here <= 0 ? 0 : (before + here) / 2;
      const m2 = here * after <= 0 ? 0 : (here + after) / 2;
      const [t2, t3] = [t * t, t * t * t];
      const value = (2 * t3 - 3 * t2 + 1) * p1[k]! + (t3 - 2 * t2 + t) * span * m1 + (-2 * t3 + 3 * t2) * p2[k]! + (t3 - t2) * span * m2;
      out.push(Math.min(Math.max(value, Math.min(p1[k]!, p2[k]!)), Math.max(p1[k]!, p2[k]!)));
    }
    return out as unknown as Frame;
  }

  /** How far out the side of the body is at a height: where a handle, a mirror or a badge goes. */
  sideAt(z: number, y: number): number {
    const [, floor, sill, wide, waist, belt, shoulder, cabin, rail, railWide] = this.at(z);
    if (y <= waist) return lerp(sill, wide, Math.sin((Math.min(1, Math.max(0, (y - floor) / (waist - floor))) * Math.PI) / 2));
    if (y <= belt) return wide - (wide - shoulder) * ((y - waist) / (belt - waist)) ** 2.2;
    return lerp(cabin, railWide, Math.min(1, (y - belt) / Math.max(1e-3, rail - belt)));
  }

  /** The height of the top at a distance from the middle: where a roof sign or a wiper lies. */
  topAt(z: number, x = 0): number {
    const [, , , , , , , , rail, railWide, crown] = this.at(z);
    return rail + crown * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(x) / railWide) ** 2.4));
  }

  /**
   * Whatever of `from` lies in a region becomes `to` (in `color`), or is taken away altogether: faces across the
   * edge are divided exactly along it.
   * @param grain for a small or curved shape, how fine the skin is made along its edge first, metres
   * @param sink how deep the region is let into the body, metres: a grille or a lamp sits in a recess
   */
  cut(from: string, to: string | null, region: Region, color = '#ffffff', { grain = 0, sink = 0 }: { grain?: number; sink?: number } = {}): this {
    if (grain > 0) this.refine(from, region, grain / Math.min(1, Math.max(0.5, this.detail)));
    const inside = new Map<number, number>();
    const depth = (v: number): number => {
      let d = inside.get(v);
      if (d === undefined) {
        d = region(this.position[v * 3]!, this.position[v * 3 + 1]!, this.position[v * 3 + 2]!, this.skin[v]!);
        inside.set(v, d);
      }
      return d;
    };
    const cuts = new Map<number, number>();
    const total = (): number => this.position.length / 3;
    const split = (a: number, b: number): number => {
      const key = a < b ? a * 1e6 + b : b * 1e6 + a;
      const made = cuts.get(key);
      if (made !== undefined) return made;
      const [da, db] = [depth(a), depth(b)];
      let t = da / (da - db);
      const at = (k: number, share: number): number => lerp(this.position[a * 3 + k]!, this.position[b * 3 + k]!, share);
      // The region need not be straight between the two: step towards where it really crosses.
      let [lo, hi, dl, dh] = [0, 1, da, db];
      for (let round = 0; round < 7; round += 1) {
        const d = region(at(0, t), at(1, t), at(2, t), da > 0 ? this.skin[b]! : this.skin[a]!);
        if (d > 0 === da > 0) [lo, dl] = [t, d];
        else [hi, dh] = [t, d];
        // Halfway every other time: a straight guess creeps where the edge of the region is curved or sudden.
        t = round % 2 === 1 || dl === dh ? (lo + hi) / 2 : lo + ((hi - lo) * dl) / (dl - dh);
      }
      const id = total();
      this.position.push(at(0, t), at(1, t), at(2, t));
      for (let k = 0; k < 3; k += 1) this.normal.push(lerp(this.normal[a * 3 + k]!, this.normal[b * 3 + k]!, t));
      this.skin.push(da > 0 ? this.skin[b]! : this.skin[a]!);
      inside.set(id, 0);
      cuts.set(key, id);
      return id;
    };
    const taken: number[] = [];
    for (const faces of [...this.faces.values()]) {
      if (faces.material !== from) continue;
      const kept: number[] = [];
      for (let i = 0; i < faces.index.length; i += 3) {
        const tri = [faces.index[i]!, faces.index[i + 1]!, faces.index[i + 2]!];
        const ins = tri.map((v) => depth(v) > 0);
        const count = ins.filter(Boolean).length;
        if (count === 0) kept.push(...tri);
        else if (count === 3) taken.push(...tri);
        else {
          const [inRing, outRing]: [number[], number[]] = [[], []];
          for (let k = 0; k < 3; k += 1) {
            const [a, b] = [tri[k]!, tri[(k + 1) % 3]!];
            (ins[k] ? inRing : outRing).push(a);
            if (ins[k] !== ins[(k + 1) % 3]) {
              const mid = split(a, b);
              inRing.push(mid);
              outRing.push(mid);
            }
          }
          for (let k = 1; k + 1 < inRing.length; k += 1) taken.push(inRing[0]!, inRing[k]!, inRing[k + 1]!);
          for (let k = 1; k + 1 < outRing.length; k += 1) kept.push(outRing[0]!, outRing[k]!, outRing[k + 1]!);
        }
      }
      faces.index = kept;
    }
    if (sink > 0 && taken.length > 0) {
      // Pushed in along the skin's own direction, no further than its distance from the edge: a pocket with sloping walls.
      const moved = new Set<number>();
      for (const v of taken) {
        const d = depth(v);
        if (d <= 0 || moved.has(v)) continue;
        moved.add(v);
        for (let k = 0; k < 3; k += 1) this.position[v * 3 + k] = this.position[v * 3 + k]! - this.normal[v * 3 + k]! * Math.min(d, sink);
      }
      this.smooth(taken, moved);
    }
    if (to !== null && taken.length > 0) {
      const key = `${to}|${color}`;
      const faces = this.faces.get(key) ?? { material: to, color, index: [] };
      faces.index.push(...taken);
      this.faces.set(key, faces);
    }
    return this;
  }

  /** A gap between two panels: a line of the skin `widthM` across, gone dark. */
  seam(from: string, line: Region, widthM = 0.01): this {
    return this.cut(from, 'seam', (x, y, z, skin) => widthM / 2 - Math.abs(line(x, y, z, skin)), '#050506');
  }

  /** Hand the skin over, a mesh for each material it has come to be made of. */
  into(batch: GeoBatch): void {
    for (const { material, color, index } of this.faces.values()) {
      if (index.length === 0) continue;
      const remap = new Map<number, number>();
      const [position, normal]: [number[], number[]] = [[], []];
      const own = index.map((v) => {
        let id = remap.get(v);
        if (id === undefined) {
          id = remap.size;
          remap.set(v, id);
          position.push(this.position[v * 3]!, this.position[v * 3 + 1]!, this.position[v * 3 + 2]!);
          normal.push(this.normal[v * 3]!, this.normal[v * 3 + 1]!, this.normal[v * 3 + 2]!);
        }
        return id;
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
      geometry.setIndex(own);
      batch.add(material, geometry, [0, 0, 0], color);
    }
  }

  /**
   * Finer skin wherever the edge of a region runs. An edge is halved by what its own two ends say, so the faces on
   * both sides of it agree and the skin stays whole.
   */
  private refine(from: string, region: Region, grain: number): void {
    for (let pass = 0; pass < 6; pass += 1) {
      const depths = new Map<number, number>();
      const depth = (v: number): number => {
        let d = depths.get(v);
        if (d === undefined) {
          d = region(this.position[v * 3]!, this.position[v * 3 + 1]!, this.position[v * 3 + 2]!, this.skin[v]!);
          depths.set(v, d);
        }
        return d;
      };
      const key = (a: number, b: number): number => (a < b ? a * 1e6 + b : b * 1e6 + a);
      const long = new Set<number>();
      for (const faces of this.faces.values()) {
        if (faces.material !== from) continue;
        for (let i = 0; i < faces.index.length; i += 3) {
          for (let k = 0; k < 3; k += 1) {
            const [a, b] = [faces.index[i + k]!, faces.index[i + ((k + 1) % 3)]!];
            const length = Math.hypot(this.position[a * 3]! - this.position[b * 3]!, this.position[a * 3 + 1]! - this.position[b * 3 + 1]!, this.position[a * 3 + 2]! - this.position[b * 3 + 2]!);
            // The edge of the region crosses it, or passes so close that it may cut the corner of a face.
            const [da, db] = [depth(a), depth(b)];
            if (length > grain && (da > 0 !== db > 0 || Math.min(Math.abs(da), Math.abs(db)) < length * 0.3)) long.add(key(a, b));
          }
        }
      }
      if (long.size === 0) return;
      const halves = new Map<number, number>();
      const half = (a: number, b: number): number => {
        const at = key(a, b);
        let id = halves.get(at);
        if (id === undefined) {
          id = this.position.length / 3;
          const normal = [0, 1, 2].map((k) => this.normal[a * 3 + k]! + this.normal[b * 3 + k]!);
          const length = Math.hypot(normal[0]!, normal[1]!, normal[2]!) || 1;
          for (let k = 0; k < 3; k += 1) {
            this.position.push((this.position[a * 3 + k]! + this.position[b * 3 + k]!) / 2);
            this.normal.push(normal[k]! / length);
          }
          this.skin.push(Math.max(this.skin[a]!, this.skin[b]!));
          halves.set(at, id);
        }
        return id;
      };
      for (const faces of this.faces.values()) {
        const next: number[] = [];
        for (let i = 0; i < faces.index.length; i += 3) {
          const tri = [faces.index[i]!, faces.index[i + 1]!, faces.index[i + 2]!];
          const cut = [0, 1, 2].filter((k) => long.has(key(tri[k]!, tri[(k + 1) % 3]!)));
          if (cut.length === 0) next.push(...tri);
          else if (cut.length === 3) {
            const [ab, bc, ca] = [half(tri[0]!, tri[1]!), half(tri[1]!, tri[2]!), half(tri[2]!, tri[0]!)];
            next.push(tri[0]!, ab, ca, ab, tri[1]!, bc, ca, bc, tri[2]!, ab, bc, ca);
          } else {
            // Turned so that the first edge is one to halve.
            const turn = cut.length === 2 && cut[0] === 0 && cut[1] === 2 ? 2 : cut[0]!;
            const [a, b, c] = [tri[turn]!, tri[(turn + 1) % 3]!, tri[(turn + 2) % 3]!];
            const ab = half(a, b);
            if (cut.length === 1) next.push(a, ab, c, ab, b, c);
            else {
              const bc = half(b, c);
              next.push(ab, b, bc, a, ab, bc, a, bc, c);
            }
          }
        }
        faces.index = next;
      }
    }
  }

  /** Faces with no area (where the glasshouse has no height, say) are left out. */
  private sound(index: number[]): number[] {
    const out: number[] = [];
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < index.length; i += 3) {
      a.fromArray(this.position, index[i]! * 3);
      b.fromArray(this.position, index[i + 1]! * 3);
      c.fromArray(this.position, index[i + 2]! * 3);
      if (b.sub(a).cross(c.sub(a)).lengthSq() > 1e-14) out.push(index[i]!, index[i + 1]!, index[i + 2]!);
    }
    return out;
  }

  /** Each corner faces the way the faces round it do. With `only`, just those corners are turned afresh. */
  private smooth(index: readonly number[], only?: ReadonlySet<number>): void {
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    if (only) for (const v of only) this.normal[v * 3] = this.normal[v * 3 + 1] = this.normal[v * 3 + 2] = 0;
    for (let i = 0; i < index.length; i += 3) {
      const tri = [index[i]!, index[i + 1]!, index[i + 2]!];
      a.fromArray(this.position, tri[0]! * 3);
      b.fromArray(this.position, tri[1]! * 3).sub(a);
      c.fromArray(this.position, tri[2]! * 3).sub(a);
      b.cross(c);
      for (const v of tri) {
        if (only && !only.has(v)) continue;
        this.normal[v * 3] = this.normal[v * 3]! + b.x;
        this.normal[v * 3 + 1] = this.normal[v * 3 + 1]! + b.y;
        this.normal[v * 3 + 2] = this.normal[v * 3 + 2]! + b.z;
      }
    }
    for (let v = 0; v < this.normal.length; v += 3) {
      if (only && !only.has(v / 3)) continue;
      const length = Math.hypot(this.normal[v]!, this.normal[v + 1]!, this.normal[v + 2]!) || 1;
      this.normal[v] = this.normal[v]! / length;
      this.normal[v + 1] = this.normal[v + 1]! / length;
      this.normal[v + 2] = this.normal[v + 2]! / length;
    }
  }
}

/** Half a cross-section from the middle of the underside to the middle of the top, as points and the part each is on. */
function section([, floor, sill, wide, waist, belt, shoulder, cabin, rail, railWide, crown]: Frame, detail: number): [number, number, number][] {
  const points: [number, number, number][] = [];
  const steps = (n: number): number => Math.max(2, Math.round(n * detail));
  points.push([0, floor, SKIN.under], [sill * 0.55, floor, SKIN.under]);
  // Out from under the sill to the widest point, then in a little to the shoulder.
  const low = steps(5);
  for (let i = 0; i <= low; i += 1) {
    const t = ((i / low) * Math.PI) / 2;
    points.push([lerp(sill, wide, Math.sin(t)), lerp(floor, waist, 1 - Math.cos(t)), SKIN.side]);
  }
  const high = steps(6);
  for (let i = 1; i <= high; i += 1) {
    const s = i / high;
    points.push([wide - (wide - shoulder) * s ** 2.2, lerp(waist, belt, s), SKIN.side]);
  }
  // The ledge the glass stands on, and the glass leaning in to the roof.
  const tall = Math.max(0, rail - belt);
  const foot = Math.min(cabin, shoulder);
  const lift = Math.min(0.014, (shoulder - foot) * 0.4, tall * 0.5);
  points.push([foot, belt + lift, SKIN.ledge]);
  const glass = steps(5);
  for (let i = 1; i <= glass; i += 1) {
    const s = i / glass;
    points.push([lerp(foot, railWide, s) + Math.sin(Math.PI * s) * tall * 0.018, lerp(belt + lift, Math.max(rail, belt + lift), s), SKIN.cabin]);
  }
  // Over the top: a soft edge, then nearly flat to the middle.
  const over = steps(9);
  const edge = Math.max(rail, belt + lift);
  for (let i = 1; i <= over; i += 1) {
    const x = railWide * (1 - (i / over) ** 1.25);
    points.push([x, edge + crown * Math.sqrt(Math.max(0, 1 - (x / railWide) ** 2.4)), SKIN.top]);
  }
  return points;
}

/** Inside a box with rounded corners in a plane: positive inside, in metres from the edge. */
export function within(u: number, v: number, u0: number, u1: number, v0: number, v1: number, radius = 0): number {
  const [du, dv] = [Math.min(u - u0, u1 - u), Math.min(v - v0, v1 - v)];
  if (radius > 0 && du < radius && dv < radius) return radius - Math.hypot(radius - du, radius - dv);
  return Math.min(du, dv);
}
