/** Forte de São Miguel Arcanjo, the Farol da Nazaré and the town of Sítio, in headland units. */
import * as THREE from 'three';
import { fuse, painted, type Place } from './meshKit';
import { FORT_Y, headlandHalf, plateauAt, smooth } from './terrain';

type P2 = readonly [number, number];

/** One tile of the masonry map: sixteen courses of stone. */
const MASONRY_TILE = 11;
const WALL_TOP = 13;
/** Walls run down past the brow of the cliff, so the fort grows out of the rock. */
const WALL_FOOT = -9;

/**
 * Lay the masonry map over flat walls in any direction, and shade the stone: dark at the
 * foot, under ledges (faces that look down) and in the lee of the parapet.
 */
function dress(geometry: THREE.BufferGeometry, light: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = new Float32Array(position.count * 2);
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    // One bearing per triangle, or the stones would shear across it.
    const t = i - (i % 3);
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let k = 0; k < 3; k += 1) {
      nx += normal.getX(t + k);
      ny += normal.getY(t + k);
      nz += normal.getZ(t + k);
    }
    const flat = Math.hypot(nx, nz);
    const level = Math.abs(ny) > flat * 1.4;
    uv[i * 2] = (level ? x : (x * -nz + z * nx) / Math.max(flat, 1e-6)) / MASONRY_TILE;
    uv[i * 2 + 1] = (level ? z : y) / MASONRY_TILE;
    shade.set([light(x, y, z) * (ny < -0.5 * Math.hypot(nx, ny, nz) ? 0.45 : 1), 0, 0], i * 3);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('shade', new THREE.BufferAttribute(shade, 3));
  return geometry;
}

const box = (w: number, h: number, d: number, color: string, place: Place): THREE.BufferGeometry =>
  painted(new THREE.BoxGeometry(w, h, d), color, place);

/** Surface of revolution with crisp bands: `profile` is [radius, height, colour of the band above]. */
function turned(profile: readonly (readonly [number, number, string])[], sides: number, at: readonly [number, number, number]): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < profile.length - 1; i += 1) {
    const [r0, y0, color] = profile[i]!;
    const [r1, y1] = profile[i + 1]!;
    const band = new THREE.LatheGeometry([new THREE.Vector2(Math.max(r0, 0.001), y0), new THREE.Vector2(Math.max(r1, 0.001), y1)], sides);
    parts.push(painted(band, color, { at }));
  }
  return parts;
}

// ------------------------------------------------------------------------ fort

/** Trace of the ramparts, clockwise from the landward west corner, with its spear pointing out to sea. */
const TRACE: readonly P2[] = [
  [-18, -80],
  [-21.5, -66],
  [-18, -58],
  [-18, -40],
  [-20.5, -30],
  [-13, -13],
  [-4.5, -3],
  [4.5, -3],
  [13, -13],
  [20.5, -30],
  [18, -40],
  [18, -58],
  [21.5, -66],
  [18, -80],
];
/** Corners that carry a stone sentry box. */
const SENTRIES = [1, 4, 6, 7, 9, 12] as const;
const HEART: P2 = [0, -42];

function outOf([x, z]: P2, scale: number): P2 {
  return [HEART[0] + (x - HEART[0]) * scale, HEART[1] + (z - HEART[1]) * scale];
}

export function buildFort(): THREE.BufferGeometry {
  const positions: number[] = [];
  const quad = (a: P2, ay: number, b: P2, by: number, c: P2, cy: number, d: P2, dy: number): void => {
    positions.push(a[0], ay, a[1], b[0], by, b[1], c[0], cy, c[1], a[0], ay, a[1], c[0], cy, c[1], d[0], dy, d[1]);
  };
  const parts: THREE.BufferGeometry[] = [];
  const deckY = FORT_Y + WALL_TOP;

  // Battered scarp in two slopes, a rounded cordon, then the parapet standing upright on it.
  const levels: readonly P2[] = [
    [WALL_FOOT, 1.24],
    [3.2, 1.085],
    [10.2, 1.012],
    [10.5, 1.032],
    [11.1, 1.04],
    [11.7, 1.03],
    [12, 1.0],
    [WALL_TOP, 1.0],
  ];
  for (let i = 0; i < TRACE.length; i += 1) {
    const from = TRACE[i]!;
    const to = TRACE[(i + 1) % TRACE.length]!;
    for (let l = 0; l < levels.length - 1; l += 1) {
      const [y0, s0] = levels[l]!;
      const [y1, s1] = levels[l + 1]!;
      quad(outOf(from, s0), FORT_Y + y0, outOf(to, s0), FORT_Y + y0, outOf(to, s1), FORT_Y + y1, outOf(from, s1), FORT_Y + y1);
    }
    // Merlons with sloping tops and splayed embrasures between them.
    const run = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const teeth = Math.max(Math.round(run / 3.3), 1);
    const bearing = Math.atan2(-(to[1] - from[1]), to[0] - from[0]);
    for (let k = 0; k < teeth; k += 1) {
      const f = (k + 0.5) / teeth;
      const [x, z] = outOf([from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f], 0.966);
      const wide = (run / teeth) * 0.66;
      parts.push(box(wide, 1.7, 1.25, '#fbf3e4', { at: [x, deckY + 0.85, z], turn: [0, bearing, 0] }));
      parts.push(box(wide + 0.16, 0.22, 1.5, '#f4e8cf', { at: [x, deckY + 1.78, z], turn: [0, bearing, 0] }));
    }
    const [sx, sz] = outOf([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], 0.955);
    parts.push(box(run * 0.97, 0.9, 0.9, '#efe4cd', { at: [sx, deckY + 0.3, sz], turn: [0, bearing, 0] }));
  }
  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  walls.computeVertexNormals();
  parts.push(painted(walls, '#fff8ec'));

  const deck = new THREE.Shape(TRACE.map(([x, z]) => new THREE.Vector2(x, -z)));
  parts.push(painted(new THREE.ShapeGeometry(deck), '#e6d9bd', { at: [0, deckY - 0.1, 0], turn: [-Math.PI / 2, 0, 0] }));

  // Guaritas: little round lookouts corbelled off the corners, each with a stone cap.
  for (const corner of SENTRIES) {
    const [x, z] = outOf(TRACE[corner]!, 1.035);
    const stone = '#fdf5e6';
    parts.push(
      ...turned(
        [
          [0.2, -4.2, stone],
          [0.75, -2.9, stone],
          [1.15, -1.7, stone],
          [1.65, -0.9, '#fbf0d8'],
          [1.72, -0.55, stone],
          [1.45, -0.4, stone],
          [1.42, 2.5, '#fbf0d8'],
          [1.78, 2.65, '#fbf0d8'],
          [1.78, 2.95, '#e8d6b6'],
          [1.35, 3.7, '#e8d6b6'],
          [0.6, 4.35, '#e8d6b6'],
          [0.16, 4.6, '#fbf0d8'],
          [0.3, 4.95, '#fbf0d8'],
          [0, 5.2, stone],
        ],
        12,
        [x, deckY + 0.4, z],
      ),
    );
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2 + 0.5;
      parts.push(box(0.16, 1.1, 0.36, '#1d1610', { at: [x + Math.cos(a) * 1.43, deckY + 1.7, z + Math.sin(a) * 1.43], turn: [0, -a, 0] }));
    }
  }

  // The gate: an ashlar frontispiece, a deep round arch, a cartouche and the ramp up to it.
  for (const side of [-1, 1]) {
    const x = side * 19.4;
    const turn: Place['turn'] = [0, 0, side * 0.03];
    parts.push(box(2.6, 9.4, 9.6, '#fff1d2', { at: [x, FORT_Y + 4.5, -49], turn }));
    parts.push(box(3.2, 0.7, 10.8, '#fff6df', { at: [x, FORT_Y + 9.4, -49], turn }));
    for (const dz of [-3.9, 3.9]) parts.push(box(3.1, 8.8, 1.2, '#fff6df', { at: [x, FORT_Y + 4.4, -49 + dz], turn }));
    const face = x + side * 1.36;
    parts.push(box(0.16, 4.6, 4, '#120d09', { at: [face, FORT_Y + 2.1, -49] }));
    parts.push(painted(new THREE.CylinderGeometry(2, 2, 0.16, 20, 1, false, 0, Math.PI), '#120d09', { at: [face, FORT_Y + 4.4, -49], turn: [Math.PI / 2, 0, Math.PI / 2] }));
    // Voussoirs round the arch.
    for (let k = 0; k <= 8; k += 1) {
      const a = (k / 8) * Math.PI;
      parts.push(box(0.5, 0.92, 0.72, k === 4 ? '#ffffff' : '#f6ead0', { at: [face, FORT_Y + 4.4 + Math.sin(a) * 2.4, -49 + Math.cos(a) * 2.4], turn: [Math.PI / 2 - a, 0, 0] }));
    }
    parts.push(box(0.5, 1.5, 1.9, '#fffaf0', { at: [face, FORT_Y + 8.1, -49] }));
    for (let k = 0; k < 5; k += 1) {
      parts.push(box(1.3, 0.5, 5.4 + k * 0.5, '#ece0c6', { at: [face + side * (0.6 + k * 1.1), FORT_Y - 0.4 - k * 0.5, -49] }));
    }
    // Gun ports and gutters along the curtain wall.
    for (const z of [-34, -62, -72]) {
      parts.push(box(1.1, 1.3, 1.7, '#fff1d2', { at: [side * 19.5, FORT_Y + 6.6, z] }));
      parts.push(box(1.3, 0.8, 1.1, '#120d09', { at: [side * 19.6, FORT_Y + 6.6, z] }));
    }
  }

  // Barracks and chapel over the casemates.
  parts.push(box(17, 6.5, 26, '#fff6e6', { at: [0, deckY + 3.1, -61] }));
  parts.push(box(18.4, 0.7, 27.4, '#fff3d6', { at: [0, deckY + 6.6, -61] }));
  parts.push(box(17.4, 1, 26.4, '#f0e4ca', { at: [0, deckY + 7.3, -61] }));
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k += 1) {
      const z = -51.5 - k * 4.7;
      parts.push(box(0.3, 2.3, 1.7, '#fff6df', { at: [side * 8.55, deckY + 3.6, z] }));
      parts.push(box(0.36, 1.7, 1.1, '#1a1512', { at: [side * 8.57, deckY + 3.6, z] }));
    }
  }
  parts.push(box(6.5, 4.2, 9, '#f8ecd4', { at: [0, deckY + 9.4, -64] }));

  return dress(fuse(parts), (x, y, z) => {
    const h = y - FORT_Y;
    const underCordon = 0.38 * smooth(8, 10.3, h) * (1 - smooth(10.35, 10.5, h));
    const foot = 0.42 * (1 - smooth(WALL_FOOT, 5, h));
    const inside = Math.hypot(x / 19, (z + 42) / 40) < 0.9 && h > WALL_TOP - 0.5 ? 0.24 * (1 - smooth(WALL_TOP, WALL_TOP + 3, h)) : 0;
    return 1 - Math.max(underCordon, foot, inside);
  });
}

// ------------------------------------------------------------------ lighthouse

const RED = '#c3261b';
const WHITE = '#f7f2e6';
const IRON = '#8f1d15';

/** Foot of the tower. */
export const TOWER_AT: readonly [number, number, number] = [0, FORT_Y + WALL_TOP - 0.2, -24];
const TOWER = 18;
/** Height of the lamp above the foot of the tower. */
export const LAMP_HEIGHT = 3.2 + TOWER + 3.4;

export function buildLighthouse(): THREE.BufferGeometry {
  const at = TOWER_AT;
  const [x, y, z] = at;
  const foot = 3.2;
  const top = foot + TOWER;
  const parts: THREE.BufferGeometry[] = [];
  parts.push(...turned([[6.6, -0.4, '#d9ccb2'], [6.4, 0.5, WHITE], [5.6, 0.6, WHITE], [5.2, 2.8, '#d9ccb2'], [5.7, 2.95, '#d9ccb2'], [5.7, foot, WHITE], [4, foot + 0.05, WHITE]], 8, at));

  // The shaft swells at the foot (entasis) and every band is a course proud of the next.
  const bands = 7;
  const radius = (f: number): number => 3.02 + 1.05 * (1 - f) ** 1.7;
  const shaft: [number, number, string][] = [];
  for (let i = 0; i < bands; i += 1) {
    const color = i % 2 ? WHITE : RED;
    const proud = i % 2 ? 0 : 0.055;
    for (let k = 0; k < 4; k += 1) {
      const f = (i + k / 4) / bands;
      if (k === 0) shaft.push([radius(f) + proud, foot + TOWER * f, color]);
      else shaft.push([radius(f) + proud, foot + TOWER * f, color]);
    }
    shaft.push([radius((i + 1) / bands) + proud, foot + (TOWER * (i + 1)) / bands - 0.001, color]);
  }
  parts.push(...turned(shaft, 36, at));

  // Door and the stair windows that climb the shaft.
  parts.push(box(1.7, 3, 0.5, '#d9ccb2', { at: [x, y + 1.7, z + 5.25] }));
  parts.push(box(1.1, 2.4, 0.6, '#23201d', { at: [x, y + 1.5, z + 5.28] }));
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k += 1) {
      const f = 0.2 + k * 0.28;
      const a = side > 0 ? 0.35 : Math.PI - 0.35;
      const r = radius(f);
      parts.push(box(0.4, 1.5, 0.95, '#e5dcc8', { at: [x + Math.cos(a) * r, y + foot + TOWER * f, z + Math.sin(a) * r], turn: [0, -a, 0] }));
      parts.push(box(0.5, 1.1, 0.55, '#1c2126', { at: [x + Math.cos(a) * r, y + foot + TOWER * f, z + Math.sin(a) * r], turn: [0, -a, 0] }));
    }
  }

  // Corbelled gallery with its iron balustrade.
  parts.push(...turned([[3.05, top - 0.9, WHITE], [3.4, top - 0.5, WHITE], [4.25, top - 0.05, RED], [4.6, top, RED], [4.6, top + 0.35, '#7d776c'], [2.4, top + 0.36, '#7d776c']], 36, at));
  const deck = y + top + 0.35;
  const posts = 20;
  for (let k = 0; k < posts; k += 1) {
    const a = (k / posts) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    parts.push(painted(new THREE.CylinderGeometry(0.055, 0.07, 1.5, 6), IRON, { at: [x + cx * 4.4, deck + 0.75, z + cz * 4.4] }));
    parts.push(painted(new THREE.SphereGeometry(0.11, 6, 5), IRON, { at: [x + cx * 4.4, deck + 1.55, z + cz * 4.4] }));
    if (k % 2) parts.push(box(0.8, 0.5, 0.18, WHITE, { at: [x + cx * 3.75, y + top - 0.42, z + cz * 3.75], turn: [0, -a, 0] }));
  }
  for (const h of [0.45, 0.95, 1.45]) parts.push(painted(new THREE.TorusGeometry(4.4, h > 1.2 ? 0.075 : 0.04, 5, 40), IRON, { at: [x, deck + h, z], turn: [Math.PI / 2, 0, 0] }));

  // Lantern room: murette, astragals, cupola, vent and vane.
  parts.push(...turned([[2.35, top + 0.35, RED], [2.35, top + 1.5, IRON], [2.5, top + 1.55, IRON], [2.5, top + 1.72, IRON], [2, top + 1.73, IRON]], 28, at));
  const astragals = 10;
  for (let k = 0; k < astragals; k += 1) {
    const a = (k / astragals) * Math.PI * 2;
    for (const lean of [-1, 1]) {
      parts.push(painted(new THREE.CylinderGeometry(0.05, 0.05, 3.45, 5), IRON, { at: [x + Math.cos(a) * 2.24, y + top + 3.4, z + Math.sin(a) * 2.24], turn: [lean * 0.21 * Math.sin(a + Math.PI / 2), 0, -lean * 0.21 * Math.cos(a + Math.PI / 2)] }));
    }
  }
  parts.push(painted(new THREE.TorusGeometry(2.24, 0.05, 5, 32), IRON, { at: [x, y + top + 3.4, z], turn: [Math.PI / 2, 0, 0] }));
  parts.push(
    ...turned(
      [
        [2.2, top + 5.05, IRON],
        [2.75, top + 5.1, RED],
        [2.75, top + 5.35, RED],
        [2.35, top + 5.95, RED],
        [1.65, top + 6.55, RED],
        [0.75, top + 6.95, IRON],
        [0.5, top + 7.0, IRON],
        [0.5, top + 7.4, IRON],
        [0.72, top + 7.6, IRON],
        [0.6, top + 7.95, IRON],
        [0.1, top + 8.2, IRON],
        [0.05, top + 11.4, IRON],
      ],
      24,
      at,
    ),
  );
  parts.push(box(1.7, 0.1, 0.1, IRON, { at: [x, y + top + 9.8, z] }));
  parts.push(box(0.5, 0.5, 0.05, IRON, { at: [x + 0.8, y + top + 9.8, z] }));
  return withShade(fuse(parts), (_x, height) => 1 - 0.3 * smooth(top - 2.4, top - 0.4, height - y) * (1 - smooth(top - 0.1, top, height - y)));
}

/** Rings of glass prisms round the lamp: the lens itself is what glows. */
export function buildFresnel(): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [];
  const rings = 9;
  for (let i = 0; i < rings; i += 1) {
    const f = i / (rings - 1);
    const bulge = 0.62 + 0.72 * Math.sin(Math.PI * (0.12 + 0.76 * f));
    const y = -1.45 + 2.9 * f;
    profile.push(new THREE.Vector2(bulge * 0.86, y - 0.13), new THREE.Vector2(bulge, y), new THREE.Vector2(bulge * 0.9, y + 0.13));
  }
  const lens = new THREE.LatheGeometry(profile, 24);
  lens.normalizeNormals();
  return lens;
}

function withShade(geometry: THREE.BufferGeometry, light: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const shade = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) shade[i * 3] = light(position.getX(i), position.getY(i), position.getZ(i));
  geometry.setAttribute('shade', new THREE.BufferAttribute(shade, 3));
  return geometry;
}

// ------------------------------------------------------------------------ town

const ROOFS = ['#b0532f', '#bd6138', '#a24a2a', '#c4703f'];
const LIMEWASH = ['#f7f3ea', '#fbf8f1', '#f2ecdf', '#f7f3ea', '#efe0bd'];
const TRIM = ['#2f66a8', '#e0b23c', '#7d8a8f', '#2f66a8', '#a5402b'];

/** A pitched roof with eaves: ridge along local z. */
function gable(w: number, h: number, d: number): THREE.BufferGeometry {
  const a = w / 2;
  const b = d / 2;
  const v = [
    [-a, 0, b], [a, 0, b], [0, h, b], [a, 0, -b], [-a, 0, -b], [0, h, -b],
    [-a, 0, -b], [-a, 0, b], [0, h, b], [-a, 0, -b], [0, h, b], [0, h, -b],
    [a, 0, b], [a, 0, -b], [0, h, -b], [a, 0, b], [0, h, -b], [0, h, b],
  ].flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function house(x: number, z: number, random: () => number): THREE.BufferGeometry[] {
  const pick = (from: readonly string[]): string => from[Math.floor(random() * from.length)]!;
  const w = 6 + random() * 4.5;
  const d = 7 + random() * 6;
  const floors = random() < 0.45 ? 1 : random() < 0.75 ? 2 : 3;
  const h = 1 + floors * 2.7;
  const y = plateauAt(x, z) - 0.6;
  const turn = Math.round(random() * 2) * (Math.PI / 2) + (random() - 0.5) * 0.35;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  // Everything on a house is placed in its own frame, then swung round with it.
  const place = (lx: number, ly: number, lz: number): Place => ({ at: [x + lx * cos + lz * sin, y + ly, z - lx * sin + lz * cos], turn: [0, turn, 0] });
  const trim = pick(TRIM);
  const parts = [
    box(w, h, d, pick(LIMEWASH), place(0, h / 2, 0)),
    // The painted skirting every house here wears.
    box(w + 0.08, 0.9, d + 0.08, trim, place(0, 0.7, 0)),
    painted(gable(w + 1, 1.5 + random() * 0.9, d + 1), pick(ROOFS), place(0, h, 0)),
    box(0.8, 1.8, 0.8, '#f7f3ea', place(w * 0.24, h + 1.2, d * 0.2)),
  ];
  for (let floor = 0; floor < floors; floor += 1) {
    const at = 1.9 + floor * 2.7;
    for (const lx of [-w * 0.25, w * 0.25]) {
      for (const front of [-1, 1]) {
        parts.push(box(1.05, 1.5, 0.12, floor === 0 && lx < 0 ? trim : '#2a3038', place(lx, at, front * (d / 2 + 0.03))));
      }
    }
    for (const lz of [-d * 0.27, d * 0.27]) {
      for (const front of [-1, 1]) parts.push(box(0.12, 1.5, 1.05, '#2a3038', place(front * (w / 2 + 0.03), at, lz)));
    }
  }
  return parts;
}

/** Santuário de Nossa Senhora da Nazaré: baroque front between two bell towers. */
function sanctuary(x: number, z: number): THREE.BufferGeometry[] {
  const y = plateauAt(x, z) - 0.5;
  const at = (lx: number, ly: number, lz: number): Place => ({ at: [x + lx, y + ly, z + lz] });
  const white = '#fbf8f1';
  const stone = '#d8c7a4';
  const parts = [
    box(17, 14, 34, white, at(0, 7, -17)),
    painted(gable(18.4, 5, 35), '#b0532f', at(0, 14, -17)),
    box(17.4, 0.7, 1.2, stone, at(0, 14, 0.2)),
    painted(gable(13, 5.5, 1.2), white, at(0, 14.3, 0.2)),
    box(3.4, 5.6, 0.5, stone, at(0, 2.8, 0.4)),
    box(2.4, 4.8, 0.6, '#3a2a20', at(0, 2.4, 0.45)),
    box(2.6, 3, 0.5, stone, at(0, 9.8, 0.3)),
    box(1.8, 2.3, 0.6, '#2a3038', at(0, 9.8, 0.35)),
    box(26, 1, 8, stone, at(0, 0, 4)),
    box(30, 1, 11, stone, at(0, -0.8, 5)),
    // The dome over the crossing.
    ...turned([[5, 14, white], [5, 18, stone], [5.3, 18.3, '#b9c0c0'], [4.4, 20.6, '#b9c0c0'], [2.6, 22.4, '#b9c0c0'], [0.8, 23.2, stone], [0.7, 24.6, stone], [0, 25.4, stone]], 12, [x, y, z - 26]),
  ];
  for (const side of [-1, 1]) {
    const tx = side * 11;
    parts.push(box(6, 20, 6, white, at(tx, 10, -2)));
    parts.push(box(6.7, 0.7, 6.7, stone, at(tx, 14, -2)));
    parts.push(box(6.8, 0.8, 6.8, stone, at(tx, 20, -2)));
    for (const edge of [-1, 1]) {
      parts.push(box(0.5, 20, 0.5, stone, at(tx + edge * 2.95, 10, 1)));
      parts.push(box(0.2, 3.2, 1.7, '#2a3038', at(tx + edge * 3, 17, -2)));
    }
    parts.push(box(1.7, 3.2, 0.2, '#2a3038', at(tx, 17, 1.02)));
    parts.push(...turned([[3.1, 20.4, white], [2.7, 21.4, '#c8cfcf'], [3, 22.6, '#c8cfcf'], [2.5, 24.4, '#c8cfcf'], [1.3, 26, '#c8cfcf'], [0.6, 27.6, '#c8cfcf'], [0.2, 30, stone], [0.05, 32, stone]], 8, [x + tx, y, z - 2]));
    parts.push(box(1.2, 0.16, 0.16, stone, at(tx, 31.4, -2)));
  }
  return parts;
}

const CHURCH_AT: P2 = [-34, -262];

export function buildTown(random: () => number, houses: number): THREE.BufferGeometry {
  const parts = sanctuary(...CHURCH_AT);
  const taken: P2[] = [];
  for (let tries = 0; taken.length < houses && tries < houses * 14; tries += 1) {
    const inland = 205 + 235 * random() ** 1.15;
    const half = headlandHalf(inland - 12) - 13;
    // The town crowds the edge of the cliff that looks out over the surf.
    const x = -half + (half * 1.7) * random() ** 1.6;
    const z = -inland;
    const church = Math.abs(x - CHURCH_AT[0]) < 22 && z > CHURCH_AT[1] - 46 && z < CHURCH_AT[1] + 26;
    if (church || taken.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 11.5)) continue;
    taken.push([x, z]);
    parts.push(...house(x, z, random));
  }
  const base = new Map<string, number>();
  return withShade(fuse(parts), (x, y, z) => {
    const key = `${Math.round(x / 6)},${Math.round(z / 6)}`;
    const ground = base.get(key) ?? plateauAt(x, z);
    base.set(key, ground);
    return 0.68 + 0.32 * smooth(0, 5, y - ground);
  });
}
