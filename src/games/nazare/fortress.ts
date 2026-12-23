/**
 * Historically accurate Forte de São Miguel Arcanjo (1577), squat rust-red Farol da Nazaré (1903),
 * and the cliff-top town of Sítio, in headland units.
 */
import * as THREE from 'three';
import { fuse, painted, type Place } from './meshKit';
import { FORT_Y, headlandHalf, plateauAt, smooth } from './terrain';

type P2 = readonly [number, number];

const MASONRY_TILE = 11;
/** Authentic low, heavy Portuguese coastal star-fort ramparts. */
export const WALL_TOP = 9.6;
/** Walls root deep down into the basalt cliff face. */
const WALL_FOOT = -10;

/**
 * Lay dressed masonry UVs over flat walls in any direction, and bake ambient occlusion
 * at the cliff foot, under the cordon ledge, and inside the terrace parapet.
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

/** Surface of revolution with crisp architectural bands: [radius, height, colour]. */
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

// ------------------------------------------------------------------------ Forte de São Miguel Arcanjo

/** Angular polygonal star-fort bastion plan pointing seaward over Praia do Norte. */
const TRACE: readonly P2[] = [
  [-17.5, -78],
  [-20.5, -62],
  [-17.5, -52],
  [-17.5, -36],
  [-19.5, -24],
  [-12.5, -11],
  [-4.2, -3.5],
  [4.2, -3.5],
  [12.5, -11],
  [19.5, -24],
  [17.5, -36],
  [17.5, -52],
  [20.5, -62],
  [17.5, -78],
];

/** Two authentic seaward corner stone lookouts (guaritas). */
const SENTRIES = [4, 9] as const;
const HEART: P2 = [0, -40];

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
  const stoneMain = '#b9b09f';
  const stoneTrim = '#a69d8c';
  const stoneCap = '#9c9282';
  const plaster = '#c4baa8';

  // Heavy battered salt-weathered stone scarp rising from the dark basalt cliff, capped by a simple stone cordon & continuous parapet.
  const levels: readonly P2[] = [
    [WALL_FOOT, 1.24],
    [1.8, 1.1],
    [7.2, 1.018],
    [7.55, 1.036],
    [8.05, 1.042],
    [8.45, 1.028],
    [8.7, 1.0],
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
    // Authentic continuous low masonry parapet wall with bevelled coping stone (no cartoon medieval crenellations).
    const run = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const bearing = Math.atan2(-(to[1] - from[1]), to[0] - from[0]);
    const [px, pz] = outOf([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], 0.962);
    parts.push(box(run * 0.99, 1.35, 1.15, stoneTrim, { at: [px, deckY + 0.65, pz], turn: [0, bearing, 0] }));
    parts.push(box(run * 1.0, 0.24, 1.35, stoneCap, { at: [px, deckY + 1.4, pz], turn: [0, bearing, 0] }));
  }

  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  walls.computeVertexNormals();
  parts.push(painted(walls, stoneMain));

  // Paved stone terrace deck.
  const deck = new THREE.Shape(TRACE.map(([x, z]) => new THREE.Vector2(x, -z)));
  parts.push(painted(new THREE.ShapeGeometry(deck), '#989083', { at: [0, deckY - 0.08, 0], turn: [-Math.PI / 2, 0, 0] }));

  // Two understated weathered stone sentry lookouts at the bastion flanks.
  for (const corner of SENTRIES) {
    const [x, z] = outOf(TRACE[corner]!, 1.02);
    parts.push(
      ...turned(
        [
          [0.3, -2.6, stoneTrim],
          [0.85, -1.6, stoneTrim],
          [1.22, -0.5, stoneMain],
          [1.2, 2.0, stoneMain],
          [1.42, 2.2, stoneCap],
          [1.25, 2.85, stoneCap],
          [0.62, 3.35, stoneCap],
          [0, 3.6, stoneCap],
        ],
        12,
        [x, deckY + 0.3, z],
      ),
    );
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * Math.PI * 2 + 0.4;
      parts.push(box(0.14, 0.85, 0.28, '#171412', { at: [x + Math.cos(a) * 1.22, deckY + 1.35, z + Math.sin(a) * 1.22], turn: [0, -a, 0] }));
    }
  }

  // Arched portal gate & weathered stone buttresses along the flanks.
  for (const side of [-1, 1]) {
    const x = side * 18.6;
    const turn: Place['turn'] = [0, 0, side * 0.03];
    parts.push(box(2.2, 6.8, 7.6, stoneTrim, { at: [x, FORT_Y + 3.2, -46], turn }));
    parts.push(box(2.6, 0.55, 8.4, stoneCap, { at: [x, FORT_Y + 6.8, -46], turn }));
    const face = x + side * 1.15;
    parts.push(box(0.16, 3.5, 3.2, '#14110e', { at: [face, FORT_Y + 1.6, -46] }));
    parts.push(painted(new THREE.CylinderGeometry(1.6, 1.6, 0.16, 18, 1, false, 0, Math.PI), '#14110e', { at: [face, FORT_Y + 3.35, -46], turn: [Math.PI / 2, 0, Math.PI / 2] }));
    for (const z of [-31, -59, -69]) {
      parts.push(box(0.95, 1.0, 1.35, stoneCap, { at: [side * 18.6, FORT_Y + 5.0, z] }));
      parts.push(box(1.1, 0.62, 0.88, '#14110e', { at: [side * 18.7, FORT_Y + 5.0, z] }));
    }
  }

  // Authentic low whitewashed/stone garrison & keeper's house tucked behind the seaward terrace.
  parts.push(box(17.5, 4.8, 25, plaster, { at: [0, deckY + 2.3, -55] }));
  parts.push(box(18.6, 0.5, 26.2, stoneCap, { at: [0, deckY + 4.85, -55] }));
  // Weathered low-pitched terracotta tile roof (painted on masonry so it stays dark weathered clay-ochre).
  parts.push(painted(gable(18.8, 2.6, 26.4), '#7a4532', { at: [0, deckY + 5.1, -55] }));
  // Deeply recessed shuttered windows facing the Atlantic.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k += 1) {
      const z = -46 - k * 5.2;
      parts.push(box(0.28, 1.9, 1.45, stoneCap, { at: [side * 8.8, deckY + 2.6, z] }));
      parts.push(box(0.34, 1.4, 0.95, '#191817', { at: [side * 8.82, deckY + 2.6, z] }));
    }
  }
  // Low stone upper entrance block behind the garrison.
  parts.push(box(7.2, 3.0, 8.8, stoneTrim, { at: [0, deckY + 6.4, -62] }));

  return dress(fuse(parts), (x, y, z) => {
    const h = y - FORT_Y;
    const underCordon = 0.4 * smooth(5.8, 7.6, h) * (1 - smooth(7.65, 7.85, h));
    const foot = 0.48 * (1 - smooth(WALL_FOOT, 3.5, h));
    const inside = Math.hypot(x / 18.5, (z + 40) / 38) < 0.9 && h > WALL_TOP - 0.5 ? 0.22 * (1 - smooth(WALL_TOP, WALL_TOP + 2.5, h)) : 0;
    return 1 - Math.max(underCordon, foot, inside);
  });
}

// ------------------------------------------------------------------ Farol da Nazaré (authentic squat solid rust-red tower)

const RUST_RED = '#8f291f';
const RUST_DARK = '#701e16';
const IRON = '#242322';
const STONE_BASE = '#8b8375';

/** Positioned right on the seaward bastion prow of Forte de São Miguel Arcanjo. */
export const TOWER_AT: readonly [number, number, number] = [0, FORT_Y + WALL_TOP - 0.1, -9.8];
/** Authentic squat cylindrical tower (~5.4 headland units = ~8.4m real height!). */
const TOWER = 5.4;
/** Height of the rotating lantern lens above the foot of the tower. */
export const LAMP_HEIGHT = 1.0 + TOWER + 1.85;

export function buildLighthouse(): THREE.BufferGeometry {
  const at = TOWER_AT;
  const [x, y, z] = at;
  const foot = 1.0;
  const top = foot + TOWER;
  const parts: THREE.BufferGeometry[] = [];

  // Compact weathered stone plinth anchoring the red cylinder into the seaward bastion corner.
  parts.push(
    ...turned(
      [
        [3.35, -0.35, STONE_BASE],
        [3.25, 0.35, STONE_BASE],
        [2.95, 0.45, STONE_BASE],
        [2.9, foot, STONE_BASE],
        [2.45, foot + 0.05, RUST_DARK],
      ],
      16,
      at,
    ),
  );

  // Solid, salt-weathered dark rust-red cylindrical shaft (ZERO candy-cane white stripes!).
  const radius = (f: number): number => 2.08 + 0.32 * (1 - f) ** 1.4;
  const shaft: [number, number, string][] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i += 1) {
    const f = i / steps;
    // Subtle recessed iron-plate rings every quarter height, all in solid weathered oxblood/rust-red.
    const band = i % 3 === 0 ? RUST_DARK : RUST_RED;
    const proud = i % 3 === 0 ? 0.035 : 0;
    shaft.push([radius(f) + proud, foot + TOWER * f, band]);
  }
  parts.push(...turned(shaft, 32, at));

  // Small dark recessed service door facing landward + two narrow porthole slit windows.
  parts.push(box(1.1, 2.0, 0.35, RUST_DARK, { at: [x, y + foot + 1.0, z - 2.3] }));
  parts.push(box(0.72, 1.65, 0.42, '#181716', { at: [x, y + foot + 0.9, z - 2.34] }));
  for (const side of [-1, 1]) {
    const a = side > 0 ? 0.45 : Math.PI - 0.45;
    const r = radius(0.55);
    parts.push(box(0.28, 0.95, 0.58, IRON, { at: [x + Math.cos(a) * r, y + foot + TOWER * 0.55, z + Math.sin(a) * r], turn: [0, -a, 0] }));
    parts.push(box(0.34, 0.68, 0.34, '#14171c', { at: [x + Math.cos(a) * r, y + foot + TOWER * 0.55, z + Math.sin(a) * r], turn: [0, -a, 0] }));
  }

  // Dark wrought-iron gallery deck & crisp open railing.
  parts.push(
    ...turned(
      [
        [2.08, top - 0.35, RUST_DARK],
        [2.32, top - 0.12, IRON],
        [2.95, top, IRON],
        [3.02, top + 0.22, IRON],
        [1.72, top + 0.24, '#454341'],
      ],
      32,
      at,
    ),
  );
  const deck = y + top + 0.22;
  const posts = 18;
  for (let k = 0; k < posts; k += 1) {
    const a = (k / posts) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    parts.push(painted(new THREE.CylinderGeometry(0.04, 0.048, 1.05, 6), IRON, { at: [x + cx * 2.86, deck + 0.52, z + cz * 2.86] }));
  }
  for (const h of [0.35, 0.72, 1.05]) {
    parts.push(painted(new THREE.TorusGeometry(2.86, h > 0.9 ? 0.055 : 0.032, 5, 34), IRON, { at: [x, deck + h, z], turn: [Math.PI / 2, 0, 0] }));
  }

  // Compact dark-iron lantern room: murette, vertical glazing astragals, rust-red cupola dome & weathervane.
  parts.push(
    ...turned(
      [
        [1.68, top + 0.24, RUST_DARK],
        [1.68, top + 0.92, IRON],
        [1.76, top + 0.96, IRON],
        [1.52, top + 1.0, IRON],
      ],
      24,
      at,
    ),
  );
  const astragals = 10;
  for (let k = 0; k < astragals; k += 1) {
    const a = (k / astragals) * Math.PI * 2;
    parts.push(painted(new THREE.CylinderGeometry(0.036, 0.036, 2.05, 5), IRON, { at: [x + Math.cos(a) * 1.56, y + top + 1.95, z + Math.sin(a) * 1.56] }));
  }
  parts.push(painted(new THREE.TorusGeometry(1.56, 0.038, 5, 28), IRON, { at: [x, y + top + 1.95, z], turn: [Math.PI / 2, 0, 0] }));
  parts.push(
    ...turned(
      [
        [1.56, top + 2.95, IRON],
        [1.88, top + 3.0, RUST_DARK],
        [1.86, top + 3.18, RUST_RED],
        [1.58, top + 3.62, RUST_RED],
        [1.05, top + 4.02, RUST_RED],
        [0.42, top + 4.28, IRON],
        [0.34, top + 4.62, IRON],
        [0.44, top + 4.78, IRON],
        [0.08, top + 5.05, IRON],
        [0.04, top + 6.4, IRON],
      ],
      24,
      at,
    ),
  );
  parts.push(box(1.1, 0.08, 0.08, IRON, { at: [x, y + top + 5.75, z] }));

  return withShade(fuse(parts), (_x, height) => 1 - 0.28 * smooth(top - 1.5, top - 0.2, height - y) * (1 - smooth(top - 0.05, top + 0.1, height - y)));
}

/** Compact Fresnel optic prism rings inside the lantern glass. */
export function buildFresnel(): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [];
  const rings = 7;
  for (let i = 0; i < rings; i += 1) {
    const f = i / (rings - 1);
    const bulge = 0.44 + 0.48 * Math.sin(Math.PI * (0.12 + 0.76 * f));
    const y = -0.88 + 1.76 * f;
    profile.push(new THREE.Vector2(bulge * 0.86, y - 0.09), new THREE.Vector2(bulge, y), new THREE.Vector2(bulge * 0.9, y + 0.09));
  }
  const lens = new THREE.LatheGeometry(profile, 20);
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

// ------------------------------------------------------------------------ Sítio town above the cliff

const ROOFS = ['#8a442b', '#7b3c26', '#944e32', '#6f3622'];
const LIMEWASH = ['#dbd5c7', '#e2dcd0', '#d1cab9', '#cfc7b5', '#c8beaa'];
const TRIM = ['#3b5169', '#8a7648', '#5e666a', '#48596b', '#763b2b'];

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
  const place = (lx: number, ly: number, lz: number): Place => ({ at: [x + lx * cos + lz * sin, y + ly, z - lx * sin + lz * cos], turn: [0, turn, 0] });
  const trim = pick(TRIM);
  const parts = [
    box(w, h, d, pick(LIMEWASH), place(0, h / 2, 0)),
    box(w + 0.08, 0.9, d + 0.08, trim, place(0, 0.7, 0)),
    painted(gable(w + 1, 1.5 + random() * 0.9, d + 1), pick(ROOFS), place(0, h, 0)),
    box(0.8, 1.8, 0.8, '#d6cfc0', place(w * 0.24, h + 1.2, d * 0.2)),
  ];
  for (let floor = 0; floor < floors; floor += 1) {
    const at = 1.9 + floor * 2.7;
    for (const lx of [-w * 0.25, w * 0.25]) {
      for (const front of [-1, 1]) {
        parts.push(box(1.05, 1.5, 0.12, floor === 0 && lx < 0 ? trim : '#23282f', place(lx, at, front * (d / 2 + 0.03))));
      }
    }
    for (const lz of [-d * 0.27, d * 0.27]) {
      for (const front of [-1, 1]) parts.push(box(0.12, 1.5, 1.05, '#23282f', place(front * (w / 2 + 0.03), at, lz)));
    }
  }
  return parts;
}

/** Santuário de Nossa Senhora da Nazaré on the high plateau of Sítio. */
function sanctuary(x: number, z: number): THREE.BufferGeometry[] {
  const y = plateauAt(x, z) - 0.5;
  const at = (lx: number, ly: number, lz: number): Place => ({ at: [x + lx, y + ly, z + lz] });
  const white = '#ded8ca';
  const stone = '#b5a892';
  const parts = [
    box(17, 14, 34, white, at(0, 7, -17)),
    painted(gable(18.4, 5, 35), '#834129', at(0, 14, -17)),
    box(17.4, 0.7, 1.2, stone, at(0, 14, 0.2)),
    painted(gable(13, 5.5, 1.2), white, at(0, 14.3, 0.2)),
    box(3.4, 5.6, 0.5, stone, at(0, 2.8, 0.4)),
    box(2.4, 4.8, 0.6, '#2d221b', at(0, 2.4, 0.45)),
    box(2.6, 3, 0.5, stone, at(0, 9.8, 0.3)),
    box(1.8, 2.3, 0.6, '#23282f', at(0, 9.8, 0.35)),
    box(26, 1, 8, stone, at(0, 0, 4)),
    box(30, 1, 11, stone, at(0, -0.8, 5)),
    ...turned([[5, 14, white], [5, 18, stone], [5.3, 18.3, '#8e9496'], [4.4, 20.6, '#8e9496'], [2.6, 22.4, '#8e9496'], [0.8, 23.2, stone], [0.7, 24.6, stone], [0, 25.4, stone]], 12, [x, y, z - 26]),
  ];
  for (const side of [-1, 1]) {
    const tx = side * 11;
    parts.push(box(6, 20, 6, white, at(tx, 10, -2)));
    parts.push(box(6.7, 0.7, 6.7, stone, at(tx, 14, -2)));
    parts.push(box(6.8, 0.8, 6.8, stone, at(tx, 20, -2)));
    for (const edge of [-1, 1]) {
      parts.push(box(0.5, 20, 0.5, stone, at(tx + edge * 2.95, 10, 1)));
      parts.push(box(0.2, 3.2, 1.7, '#23282f', at(tx + edge * 3, 17, -2)));
    }
    parts.push(box(1.7, 3.2, 0.2, '#23282f', at(tx, 17, 1.02)));
    parts.push(...turned([[3.1, 20.4, white], [2.7, 21.4, '#9ea4a6'], [3, 22.6, '#9ea4a6'], [2.5, 24.4, '#9ea4a6'], [1.3, 26, '#9ea4a6'], [0.6, 27.6, '#9ea4a6'], [0.2, 30, stone], [0.05, 32, stone]], 8, [x + tx, y, z - 2]));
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
