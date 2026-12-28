/** OpenStreetMap footprints raised into Porto houses: façades with floors and bays, clay roofs, cornices, balconies, awnings and signs. */
import { GROUND, SHOP_BAYS, STYLES, STYLE_SPECS, hasBalcony, styleOf, type FacadeStyle } from './facadeStyles';
import { inRect, type Ground, type LocalHouse, type LocalTile, type Point, type Rect } from './localTile';
import { MeshSink, pushBox, rgb, type Rgb } from './meshSink';
import type { ShopKind } from './osmTiles';
import type { StreetField } from './streetSurface';
import { SIDEWALK_LIFT_M } from './surfaceMap';
import { SHOP_LIGHT, shopLightsAlong } from './streetLights';

/** Lettering for the main thread to paint: `yaw` turns the face from +z. */
export interface SignSpec {
  text: string;
  look: ShopKind | 'street';
  at: readonly [number, number, number];
  yaw: number;
  width: number;
  height: number;
}

export interface HouseSinks {
  walls: MeshSink;
  roofs: MeshSink;
  /** Cornices, chimneys, awnings, parapets: plain coloured parts. */
  trim: MeshSink;
  /** x, y, z, yaw, width per balcony. */
  balconies: number[];
  /** x, y, z per lit shop window: where its light falls from after dark, a step out from the glass. */
  glows: number[];
  signs: SignSpec[];
}

export function houseSinks(): HouseSinks {
  return {
    // Bay and floor coordinates; then [style, seed, floors, ground floor]; then the paint.
    walls: new MeshSink({ bay: { size: 2, kind: 'float' }, facade: { size: 4, kind: 'byte' }, tint: { size: 4, kind: 'byte' } }),
    roofs: new MeshSink({ slope: { size: 2, kind: 'float' }, roof: { size: 4, kind: 'byte' } }),
    trim: new MeshSink({ color: { size: 3, kind: 'byte' } }),
    balconies: [],
    glows: [],
    signs: [],
  };
}

const EAVES_M = 0.32;
/** Foundations reach this far below the lowest corner of the house. */
const FOUNDATION_M = 2;
const PARAPET_M = 0.9;
const GRANITE: Rgb = rgb('#b9b1a2');
const LIME: Rgb = rgb('#ece6d8');

interface Wall {
  a: Point;
  b: Point;
  length: number;
  /** Outward. */
  normal: Point;
  /** Built against the neighbour. */
  party: boolean;
  /** Looks onto a street or square. */
  street: boolean;
  groundM: number;
}

export interface HouseContext {
  tile: LocalTile;
  rect: Rect;
  field: StreetField;
  height: Ground;
  /** Skyline copies leave out everything too small to see from afar. */
  detailed: boolean;
}

export function buildHouse(house: LocalHouse, { field, height, detailed, tile }: HouseContext, out: HouseSinks): void {
  const { source, rings } = house;
  const style = styleOf(source);
  const spec = STYLE_SPECS[style];
  const seedByte = Math.floor(source.seed * 256) & 255;
  const tint = spec.tints[Math.floor(source.seed * 991) % spec.tints.length]!;
  const outer = rings[0]!;
  const grounds = outer.map(([x, z]) => height.at(x, z));
  let lowestGround = Math.min(...grounds);
  for (let i = 0; i < outer.length; i += 1) {
    const a = outer[i]!;
    const b = outer[(i + 1) % outer.length]!;
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5);
    for (let k = 1; k < steps; k += 1) {
      const t = k / steps;
      const g = height.at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      if (g < lowestGround) lowestGround = g;
    }
  }
  const base = (lowestGround + Math.max(...grounds)) / 2;
  const eaves = base + source.heightM;
  const underside = source.minHeightM > 0 ? base + source.minHeightM : null;
  const footing = Math.min(eaves, lowestGround) - FOUNDATION_M;
  const flat = spec.roof === 'flat' || source.finish === 'blank-stone' || source.areaM2 > 1600;

  const walls = rings.map((ring) => ring.map((a, i): Wall => {
    const b = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const normal: Point = [-(b[1] - a[1]) / (length || 1), (b[0] - a[0]) / (length || 1)];
    const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const beyond = (metres: number): Point => [mid[0] + normal[0] * metres, mid[1] + normal[1] * metres];
    const party = detailed ? field.read(field.indoors, beyond(1.1), 0) === 1 : false;
    const near = Math.min(field.read(field.walk, beyond(2.2), 9), field.read(field.walk, beyond(4), 9), field.read(field.path, beyond(1.6), 9));
    // On a hill the ground floor starts from the higher end, so no door is ever half buried.
    const along = (t: number): number => height.at(a[0] + (b[0] - a[0]) * t + normal[0] * 0.8, a[1] + (b[1] - a[1]) * t + normal[1] * 0.8);
    return { a, b, length, normal, party, street: detailed && !party && near < 0.6, groundM: Math.max(along(0), along(0.5), along(1)) + (near < 0.6 ? SIDEWALK_LIFT_M : 0) };
  }));

  const top = flat && source.finish === 'house' ? eaves + PARAPET_M : eaves;
  for (const wall of walls.flat()) raiseWall(wall, { style, seedByte, tint, top: flat ? top : eaves, eaves, underside, footing, house, detailed }, tile, out);

  if (flat) flatRoof(rings, walls, eaves, top, out, detailed, seedByte, tint);
  else tiledRoof(rings, walls[0]!, eaves, out, detailed, seedByte, tint);
}

interface WallJob {
  style: FacadeStyle;
  seedByte: number;
  tint: Rgb;
  top: number;
  eaves: number;
  underside: number | null;
  footing: number;
  house: LocalHouse;
  detailed: boolean;
}

function raiseWall(wall: Wall, job: WallJob, tile: LocalTile, out: HouseSinks): void {
  const { a, b, length, normal, party, street, groundM } = wall;
  const { style, seedByte, tint, top, eaves, underside, footing, house, detailed } = job;
  if (length < 0.08) return;
  const { bayM, floorM } = STYLE_SPECS[style];
  const { source } = house;
  const blank = party || source.finish === 'blank-stone' || length < bayM * 0.55;
  const tall = Math.max(1, eaves - groundM);
  const floors = Math.max(1, Math.round(tall / floorM));
  const storey = tall / floors;
  const bays = Math.max(1, Math.round(length / bayM));

  const shops = detailed && street ? tile.shops.filter(({ at }) => isBehind(at, wall)) : [];
  const busy = street && tall > 5 && source.finish === 'house' && style !== 'lodge' && style !== 'suburb';
  const shop = !blank && (shops.length > 0 || (busy && seedByte % 5 < (style === 'modern' ? 2 : 3)));
  const ground = blank ? GROUND.blank : shop ? GROUND.shop : GROUND.home;

  const low = underside ?? footing;
  const v = (y: number): number => (y - groundM) / storey;
  const [nx, nz] = normal;
  const corner = ([x, z]: Point, y: number, u: number): number =>
    out.walls.vertex(x, y, z, nx, 0, nz, u, v(y), STYLES.indexOf(style), seedByte, Math.min(255, floors), ground, ...tint, blank ? 255 : 0);
  out.walls.quad(corner(a, low, 0), corner(b, low, bays), corner(b, top, bays), corner(a, top, 0));
  if (!detailed || blank) return;

  const yaw = Math.atan2(nx, nz);
  const at = (along: number, y: number, off: number): readonly [number, number, number] => [a[0] + ((b[0] - a[0]) * along) / length + nx * off, y, a[1] + ((b[1] - a[1]) * along) / length + nz * off];
  const bay = length / bays;
  if (style !== 'lodge') {
    // A string course over the ground floor, and iron balconies where the French doors are.
    if (street && floors > 1) pushBox(out.trim, at(length / 2, groundM + storey - 0.02, 0.05), [length, 0.16, 0.16], yaw, style === 'modern' ? tint : GRANITE);
    for (let level = 1; level < floors; level += 1) {
      if (!hasBalcony(style, level, seedByte) || (!street && style !== 'modern')) continue;
      for (let k = 0; k < bays; k += 1) out.balconies.push(...at((k + 0.5) * bay, groundM + level * storey, 0), yaw, bay * (style === 'modern' ? 0.96 : 0.78));
    }
  }
  if (!shop) return;
  dressShop(wall, shops.map(({ source: s }) => s), groundM + storey, bays, bay, seedByte, at, yaw, out);
  for (const along of shopLightsAlong(length)) out.glows.push(...at(along, groundM + Math.min(storey - 0.4, SHOP_LIGHT.highM), SHOP_LIGHT.outM));
}

/** Is a map point just inside this wall? */
function isBehind([x, z]: Point, { a, b, length, normal }: Wall): boolean {
  const px = x - a[0];
  const pz = z - a[1];
  const depth = -(px * normal[0] + pz * normal[1]);
  const along = (px * (b[0] - a[0]) + pz * (b[1] - a[1])) / length;
  return depth > -2.5 && depth < 9 && along > 0 && along < length;
}

const AWNINGS: readonly (readonly [Rgb, Rgb])[] = [
  [rgb('#1d5b48'), rgb('#1d5b48')],
  [rgb('#a8322a'), rgb('#f0e8d8')],
  [rgb('#22477f'), rgb('#f0e8d8')],
  [rgb('#c8882c'), rgb('#f0e8d8')],
  [rgb('#5a2430'), rgb('#5a2430')],
  [rgb('#2c2f33'), rgb('#2c2f33')],
  [rgb('#d8cfb8'), rgb('#d8cfb8')],
  [rgb('#2f6b4f'), rgb('#f0e8d8')],
  [rgb('#7a8f9c'), rgb('#7a8f9c')],
];

type At = (along: number, y: number, off: number) => readonly [number, number, number];

function dressShop(wall: Wall, shops: readonly { name: string; kind: ShopKind }[], ceilingM: number, bays: number, bay: number, seedByte: number, at: At, yaw: number, out: HouseSinks): void {
  const { length, normal } = wall;
  const signY = ceilingM - 0.42;
  const units = Math.max(1, Math.min(shops.length || 1, Math.floor(length / 2.2)));
  for (let k = 0; k < units; k += 1) {
    const shop = shops[k];
    if (!shop) continue;
    const width = Math.min(length / units - 0.4, 0.9 + shop.name.length * 0.2, 5.2);
    if (width > 0.9) out.signs.push({ text: shop.name, look: shop.kind, at: at(((k + 0.5) * length) / units, signY, 0.17), yaw, width, height: 0.46 });
  }
  if (seedByte % 7 === 0 && shops.length === 0) return;
  const y0 = signY - 0.3;
  const [nx, nz] = normal;
  for (let k = 0; k < bays; k += 1) {
    // Each shop hangs out its own blind, or none: its own cloth, pulled out as far as its keeper likes.
    const roll = ((Math.floor(k / SHOP_BAYS) + 1) * 7919 + seedByte * 131) % 97;
    if (roll % 4 === 0) continue;
    const [plain, stripe] = AWNINGS[roll % AWNINGS.length]!;
    const reach = 0.85 + (roll % 5) * 0.12;
    const drop = 0.42 + (roll % 3) * 0.09;
    const slant = Math.hypot(reach, drop);
    const [upX, upY, upZ] = [(nx * drop) / slant, reach / slant, (nz * drop) / slant];
    const from = k * bay + 0.12;
    const strips = 6;
    const wide = (bay - 0.24) / strips;
    for (let s = 0; s < strips; s += 1) {
      const color = s % 2 ? stripe : plain;
      const p = (u: number, y: number, off: number, n: readonly [number, number, number]): number => out.trim.vertex(...at(from + u * wide, y, off), ...n, ...color);
      const up = [upX, upY, upZ] as const;
      const face = [nx, 0, nz] as const;
      const under = [-upX, -upY, -upZ] as const;
      out.trim.quad(p(s, y0 - drop, reach, up), p(s + 1, y0 - drop, reach, up), p(s + 1, y0, 0.06, up), p(s, y0, 0.06, up));
      out.trim.quad(p(s + 1, y0 - drop, reach, under), p(s, y0 - drop, reach, under), p(s, y0, 0.06, under), p(s + 1, y0, 0.06, under));
      out.trim.quad(p(s, y0 - drop - 0.22, reach, face), p(s + 1, y0 - drop - 0.22, reach, face), p(s + 1, y0 - drop, reach, face), p(s, y0 - drop, reach, face));
    }
  }
}

// ------------------------------------------------------------------------------ roofs

type RoofCover = 'tile' | 'gravel';

function pushRoof(sink: MeshSink, points: readonly (readonly [number, number, number])[], n: readonly [number, number, number], uv: (p: readonly [number, number, number]) => Point, cover: RoofCover, seedByte: number): number[] {
  return points.map((p) => sink.vertex(...p, ...n, ...uv(p), cover === 'tile' ? 0 : 1, seedByte, 0, 0));
}

/** Fill a polygon (with courtyards) at one height, facing up. */
function cap(rings: readonly (readonly Point[])[], y: number, out: MeshSink, cover: RoofCover, seedByte: number): void {
  const points = rings.flat();
  const base = pushRoof(out, points.map(([x, z]) => [x, y, z] as const), [0, 1, 0], ([x, , z]) => [x, z], cover, seedByte);
  for (const [a, b, c] of triangulate(rings)) out.triangle(base[a]!, base[b]!, base[c]!);
}

function flatRoof(rings: Point[][], walls: Wall[][], eaves: number, top: number, out: HouseSinks, detailed: boolean, seedByte: number, tint: Rgb): void {
  cap(rings, eaves + (top > eaves ? 0.05 : 0), out.roofs, 'gravel', seedByte);
  if (top <= eaves || !detailed) return;
  // The parapet's inner face and coping.
  for (const [r, ring] of rings.entries()) {
    const inner = offsetRing(ring, walls[r]!.map(() => -0.24));
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length;
      const [b, ia, ib] = [ring[j]!, inner[i]!, inner[j]!];
      const [nx, nz] = walls[r]![i]!.normal;
      const p = ([x, z]: Point, y: number, n: readonly [number, number, number], c: Rgb): number => out.trim.vertex(x, y, z, ...n, ...c);
      out.trim.quad(p(a, top, [0, 1, 0], GRANITE), p(b, top, [0, 1, 0], GRANITE), p(ib, top, [0, 1, 0], GRANITE), p(ia, top, [0, 1, 0], GRANITE));
      out.trim.quad(p(ib, eaves, [-nx, 0, -nz], tint), p(ia, eaves, [-nx, 0, -nz], tint), p(ia, top, [-nx, 0, -nz], tint), p(ib, top, [-nx, 0, -nz], tint));
    });
  }
  // Lift housing and a few condensers.
  const [cx, cz] = middleOf(rings[0]!);
  if (rings.length > 1 || walls[0]!.reduce((sum, { length }) => sum + length, 0) < 44) return;
  const yaw = Math.atan2(walls[0]![0]!.normal[0], walls[0]![0]!.normal[1]);
  pushBox(out.trim, [cx, eaves + 1.35, cz], [3.4, 2.7, 4.2], yaw, tint);
  for (let k = 0; k < 2 + (seedByte % 3); k += 1) pushBox(out.trim, [cx + Math.cos(yaw) * (3 + k * 1.5), eaves + 0.5, cz - Math.sin(yaw) * (3 + k * 1.5)], [1, 0.9, 0.7], yaw, rgb('#c9ccce'));
}

function tiledRoof(rings: Point[][], walls: Wall[], eaves: number, out: HouseSinks, detailed: boolean, seedByte: number, tint: Rgb): void {
  const outer = rings[0]!;
  const reach = walls.map((wall) => (wall.party || !detailed ? 0 : EAVES_M));
  const ledge = detailed ? offsetRing(outer, reach) : outer;
  if (detailed) {
    // Cornice: a splay out from the wall, then a thin fascia with the gutter.
    outer.forEach((a, i) => {
      if (reach[i] === 0) return;
      const j = (i + 1) % outer.length;
      const [nx, nz] = walls[i]!.normal;
      const p = ([x, z]: Point, y: number, ny: number): number => out.trim.vertex(x, y, z, nx * (1 - Math.abs(ny)), ny, nz * (1 - Math.abs(ny)), ...LIME);
      const [b, la, lb] = [outer[j]!, ledge[i]!, ledge[j]!];
      out.trim.quad(p(a, eaves - 0.42, -0.4), p(b, eaves - 0.42, -0.4), p(lb, eaves - 0.08, -0.4), p(la, eaves - 0.08, -0.4));
      out.trim.quad(p(la, eaves - 0.08, 0), p(lb, eaves - 0.08, 0), p(lb, eaves + 0.06, 0), p(la, eaves + 0.06, 0));
    });
  }
  if (rings.length > 1) {
    cap([ledge, ...rings.slice(1)], eaves + 0.06, out.roofs, 'tile', seedByte);
    return;
  }

  // Shrink the outline towards its ridge. Party walls stay put, which makes gables.
  let ring = ledge.map((p) => p);
  let moving = walls.map((wall) => !wall.party);
  if (!moving.some(Boolean)) moving = walls.map(() => true);
  let y = eaves + 0.06;
  const pitch = 0.52;
  let climbed = 0;
  for (let round = 0; round < 8 && ring.length >= 3; round += 1) {
    const step = Math.min(shrinkLimit(ring, moving), 6.2 - climbed);
    if (!(step > 0.05)) break;
    const next = offsetRing(ring, moving.map((m) => (m ? -step : 0)));
    if (!isSound(ring, next)) break;
    const rise = step * pitch;
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length;
      const b = ring[j]!;
      const [ta, tb] = [next[i]!, next[j]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 0.02) return;
      const dir: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const [ox, oz] = [-dir[1], dir[0]];
      const corners = [[a[0], y, a[1]], [b[0], y, b[1]], [tb[0], y + rise, tb[1]], [ta[0], y + rise, ta[1]]] as const;
      if (!moving[i]) {
        const p = ([x, h, z]: readonly [number, number, number]): number => out.trim.vertex(x, h, z, ox, 0, oz, ...tint);
        const [c0, c1, c2, c3] = corners;
        out.trim.quad(p(c0), p(c1), p(c2), p(c3));
        return;
      }
      const s = Math.hypot(1, pitch);
      const uv = ([x, h, z]: readonly [number, number, number]): Point => [(x - a[0]) * dir[0] + (z - a[1]) * dir[1], ((h - eaves) / pitch) * s];
      const [p0, p1, p2, p3] = pushRoof(out.roofs, corners, [(ox * pitch) / s, 1 / s, (oz * pitch) / s], uv, 'tile', seedByte) as [number, number, number, number];
      out.roofs.quad(p0, p1, p2, p3);
    });
    y += rise;
    climbed += step;
    // Edges that have shrunk away drop out, and the rest climb on.
    const keep = next.map((p, i) => {
      const q = next[(i + 1) % next.length]!;
      return Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.06;
    });
    ring = next.filter((_, i) => keep[i]);
    moving = moving.filter((_, i) => keep[i]);
    if (!moving.some(Boolean)) break;
  }
  if (ring.length >= 3 && Math.abs(areaOf(ring)) > 0.4) cap([ring], y, out.roofs, 'tile', seedByte);

  if (detailed && seedByte % 3 !== 0 && walls.length < 12) {
    const from = outer[seedByte % outer.length]!;
    const [mx, mz] = middleOf(outer);
    const [x, z] = [from[0] + (mx - from[0]) * 0.45, from[1] + (mz - from[1]) * 0.45];
    pushBox(out.trim, [x, eaves + 1.5, z], [0.62, 3, 0.9], Math.atan2(walls[0]!.normal[0], walls[0]!.normal[1]), tint);
    pushBox(out.trim, [x, eaves + 3.06, z], [0.78, 0.14, 1.06], Math.atan2(walls[0]!.normal[0], walls[0]!.normal[1]), rgb('#a9563a'));
  }
}

// ------------------------------------------------------------------------------ outlines

function middleOf(ring: readonly Point[]): Point {
  return [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
}

/** Twice the signed area. */
function areaOf(ring: readonly Point[]): number {
  return ring.reduce((sum, a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    return sum + a[0] * b[1] - b[0] * a[1];
  }, 0);
}

/** Move every edge outwards by its own distance and meet the neighbours again. */
export function offsetRing(ring: readonly Point[], distances: readonly number[]): Point[] {
  const n = ring.length;
  return ring.map((p, i) => {
    const before = (i + n - 1) % n;
    const [a, b] = [ring[before]!, ring[(i + 1) % n]!];
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
    const l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const n1: Point = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1];
    const n2: Point = [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2];
    const [d1, d2] = [distances[before]!, distances[i]!];
    const cross = n1[0] * n2[1] - n1[1] * n2[0];
    // Nearly straight: slide along the shared normal.
    if (Math.abs(cross) < 0.12) return [p[0] + ((n1[0] + n2[0]) / 2) * ((d1 + d2) / 2), p[1] + ((n1[1] + n2[1]) / 2) * ((d1 + d2) / 2)];
    return [p[0] + (d1 * n2[1] - d2 * n1[1]) / cross, p[1] + (d2 * n1[0] - d1 * n2[0]) / cross];
  });
}

/** How far the moving edges can close in before the first edge vanishes. */
function shrinkLimit(ring: readonly Point[], moving: readonly boolean[]): number {
  const probe = 0.01;
  const next = offsetRing(ring, moving.map((m) => (m ? -probe : 0)));
  let limit = Infinity;
  ring.forEach((a, i) => {
    const j = (i + 1) % ring.length;
    const b = ring[j]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const shorter = length - Math.hypot(next[j]![0] - next[i]![0], next[j]![1] - next[i]![1]);
    if (shorter > 1e-6) limit = Math.min(limit, (length / shorter) * probe);
  });
  return limit;
}

/** A shrunken outline is usable if it still winds the same way and no two of its edges cross. */
function isSound(before: readonly Point[], after: readonly Point[]): boolean {
  if (after.some(([x, z]) => !Number.isFinite(x) || !Number.isFinite(z))) return false;
  const area = areaOf(after);
  if (Math.sign(area) !== Math.sign(areaOf(before)) && Math.abs(area) > 0.3) return false;
  const n = after.length;
  if (n > 40) return false;
  const side = (a: Point, b: Point, c: Point): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [after[i]!, after[(i + 1) % n]!];
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue;
      const [c, d] = [after[j]!, after[(j + 1) % n]!];
      if (side(a, b, c) * side(a, b, d) < -1e-4 && side(c, d, a) * side(c, d, b) < -1e-4) return false;
    }
  }
  return true;
}

/** Ear clipping, with courtyards joined to the outline by a cut. Triangles index the rings laid end to end. */
export function triangulate(rings: readonly (readonly Point[])[]): [number, number, number][] {
  const points = rings.flat();
  let loop = rings[0]!.map((_, i) => i);
  let start = rings[0]!.length;
  for (const hole of rings.slice(1)) {
    const ids = hole.map((_, i) => start + i);
    start += hole.length;
    let best = { distance: Infinity, outer: 0, inner: 0 };
    loop.forEach((a, i) => ids.forEach((b, j) => {
      const distance = Math.hypot(points[a]![0] - points[b]![0], points[a]![1] - points[b]![1]);
      if (distance < best.distance) best = { distance, outer: i, inner: j };
    }));
    loop = [...loop.slice(0, best.outer + 1), ...ids.slice(best.inner), ...ids.slice(0, best.inner + 1), ...loop.slice(best.outer)];
  }
  const out: [number, number, number][] = [];
  // z points south, so counter-clockwise from above has negative area here.
  const turn = (a: Point, b: Point, c: Point): number => -((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let guard = loop.length * 2; loop.length > 3 && guard > 0; guard -= 1) {
    let clipped = false;
    for (let i = 0; i < loop.length; i += 1) {
      const [ia, ib, ic] = [loop[(i + loop.length - 1) % loop.length]!, loop[i]!, loop[(i + 1) % loop.length]!];
      const [a, b, c] = [points[ia]!, points[ib]!, points[ic]!];
      const area = turn(a, b, c);
      if (area < 0) continue;
      if (area > 1e-9 && loop.some((k) => k !== ia && k !== ib && k !== ic && turn(a, b, points[k]!) > 1e-9 && turn(b, c, points[k]!) > 1e-9 && turn(c, a, points[k]!) > 1e-9)) continue;
      out.push([ia, ib, ic]);
      loop = loop.filter((_, k) => k !== i);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  if (loop.length === 3) out.push([loop[0]!, loop[1]!, loop[2]!]);
  return out;
}

/** Room for the ironwork under a bridge deck and the roof below it. */
const UNDER_DECK_M = 6;
const LOWEST_HOUSE_M = 4;

/** Houses under a bridge stay under it: too tall ones are cut down, and what stands in the way of the road is left out. */
export function belowDeck(house: LocalHouse, height: Ground): LocalHouse | null {
  if (house.deckM === null) return house;
  const roomM = house.deckM - UNDER_DECK_M - Math.max(...house.rings[0]!.map(([x, z]) => height.at(x, z)));
  if (house.source.heightM <= roomM) return house;
  return roomM < LOWEST_HOUSE_M ? null : { ...house, source: { ...house.source, heightM: roomM } };
}

/** Does this building belong to the chunk? Each one is built exactly once. */
export function belongsTo(house: LocalHouse, rect: Rect): boolean {
  return inRect(rect, house.center);
}
