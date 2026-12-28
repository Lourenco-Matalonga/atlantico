/** Shapes that float: the three tow boards of the quiver and the matte-black Yamaha FX rescue ski + sled. +x nose, +y up. */
import * as THREE from 'three';
import { ARM, LEG, TRUNK, VEST, footGeometry, frozenTube, handGeometry, headGeometry, loft, moved, visorGeometry } from './figure';
import { fuse, painted, type Place } from './meshKit';
import { QUIVER, halfWidth, type BoardShape } from './quiver';

/** The surfer stands a little behind the middle of the board, whichever board it is. */
const AHEAD = 0.02;
const GUN = QUIVER.gun.shape;

const tailX = (shape: BoardShape): number => AHEAD - shape.length / 2;
/** Metres from the middle of the board to how far along it that is, 0 = tail, 1 = nose. */
const alongOf = (shape: BoardShape, x: number): number => THREE.MathUtils.clamp((x - tailX(shape)) / shape.length, 0, 1);

/** Realistic tow-board rocker: fast flat entry under the feet, clean nose flip, subtle tail kick. */
function rocker(shape: BoardShape, s: number): number {
  return shape.rocker * (0.19 * Math.max((s - 0.5) / 0.5, 0) ** 2.4 + 0.052 * Math.max((0.35 - s) / 0.35, 0) ** 2);
}

function foil(s: number): number {
  return 0.036 * Math.min(1, (Math.max(s, 0) / 0.2) ** 0.6 * 0.72 + 0.28) * Math.min(1, ((1 - s) / 0.34) ** 0.7 * 0.8 + 0.2);
}

/** How far the tail is notched forward here: all of it on the centre line, nothing at the two tips. */
const notch = (shape: BoardShape, s: number, across: number): number => shape.swallow * (1 - Math.abs(across)) * Math.max(1 - s / 0.1, 0) ** 1.4;

/** Point on the skin; `a` 0..π over the deck, π..2π under the hull. */
function skin(shape: BoardShape, s: number, a: number, out: THREE.Vector3): THREE.Vector3 {
  const c = Math.cos(a);
  const up = Math.sin(a);
  const half = Math.max(halfWidth(shape, s), 0.003);
  const thick = foil(s);
  const across = Math.sign(c) * Math.abs(c) ** 0.62;
  const y = up >= 0 ? up ** 0.85 * thick : -((-up) ** 0.55) * thick * 0.72 + 0.005 * (1 - across * across) * Math.sin(Math.PI * s);
  return out.set(tailX(shape) + shape.length * s + notch(shape, s, across), 0.04 + rocker(shape, s) + y, across * half);
}

/** Half the width of the board the paint is laid out for, metres: every deck fits inside it. */
export const PAINT_HALF = 0.25;

/** Glassed shell with the deck art on the upper half of the map and the hull art on the lower. */
export function boardShell(shape: BoardShape = GUN): THREE.BufferGeometry {
  const length = 60;
  const around = 28;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const p = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  for (const deck of [true, false]) {
    const from = deck ? 0 : Math.PI;
    const base = positions.length / 3;
    for (let j = 0; j <= length; j += 1) {
      const s = 0.5 - 0.5 * Math.cos((Math.PI * j) / length);
      for (let i = 0; i <= around; i += 1) {
        const t = from + (Math.PI * i) / around;
        skin(shape, s, t, p);
        du.subVectors(skin(shape, Math.min(s + 0.004, 1), t, a), skin(shape, Math.max(s - 0.004, 0), t, b));
        dv.subVectors(skin(shape, s, t + 0.03, a), skin(shape, s, t - 0.03, b));
        du.cross(dv);
        if (du.lengthSq() < 1e-16) du.set(j === 0 ? -1 : 1, 0, 0);
        du.normalize();
        const outward = du.y * Math.sin(t) + du.z * Math.cos(t);
        if (outward < 0) du.negate();
        positions.push(p.x, p.y, p.z);
        normals.push(du.x, du.y, du.z);
        uvs.push(s, (deck ? 0.75 : 0.25) + (p.z / PAINT_HALF) * 0.25);
        if (j === length || i === around) continue;
        const k = base + j * (around + 1) + i;
        index.push(k, k + around + 1, k + 1, k + 1, k + around + 1, k + around + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

/** Deck height at `x` metres from the middle of the board, on the centre line. */
export function deckY(x: number, shape: BoardShape = GUN): number {
  const s = alongOf(shape, x);
  return 0.04 + rocker(shape, s) + foil(s);
}

/** Deck height `z` metres off that line. */
function deckAt(shape: BoardShape, x: number, z: number): number {
  const s = alongOf(shape, x);
  const c = Math.min(Math.abs(z) / Math.max(halfWidth(shape, s), 0.003), 1) ** (1 / 0.62);
  return 0.04 + rocker(shape, s) + Math.sqrt(1 - c * c) ** 0.85 * foil(s);
}

/** Where the leash is tied on: the plug in the deck a hand's breadth from the tail. */
export function leashPlug(shape: BoardShape = GUN): readonly [number, number, number] {
  const x = tailX(shape) + 0.1 + shape.swallow;
  return [x, deckY(x, shape), 0];
}

function fin(shape: BoardShape, x: number, z: number, size: number, toe: number): THREE.BufferGeometry {
  const outline = new THREE.Shape();
  outline.moveTo(0.068, 0);
  outline.bezierCurveTo(0.044, -0.046, 0.004, -0.105, -0.066, -0.138);
  outline.bezierCurveTo(-0.044, -0.09, -0.044, -0.036, -0.048, 0);
  outline.closePath();
  const blade = new THREE.ExtrudeGeometry(outline, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0035, bevelSize: 0.0035, bevelSegments: 2, curveSegments: 10 });
  blade.translate(0, 0, -0.001);
  const s = alongOf(shape, x);
  return painted(blade, '#141920', { at: [x, 0.04 + rocker(shape, s) - foil(s) * 0.55, z], turn: [z * -0.9, toe, 0], scale: [size, size, 1.15] });
}

/** Each set-up steers its own way: three to hold, four to drive up a hollow wall, two big ones to let go. */
function finsOf(shape: BoardShape): THREE.BufferGeometry[] {
  const tail = tailX(shape);
  const rail = (ahead: number, share: number): number => halfWidth(shape, ahead / shape.length) * share;
  const pair = (ahead: number, share: number, size: number, toe: number): THREE.BufferGeometry[] =>
    [-1, 1].map((side) => fin(shape, tail + ahead, side * rail(ahead, share), size, side * -toe));
  if (shape.fins === 'twin') return pair(0.3, 0.7, 1.12, 0.05);
  if (shape.fins === 'quad') return [...pair(0.36, 0.72, 0.86, 0.06), ...pair(0.19, 0.56, 0.74, 0.03)];
  return [...pair(0.36, 0.72, 0.88, 0.06), fin(shape, tail + 0.18, 0, 0.94, 0)];
}

/**
 * A strip of webbing that goes over the instep from one side of the foot to the other: flat underneath,
 * padded on top, with the hem of the cover showing along both edges.
 */
function footStrap(shape: BoardShape, x: number): THREE.BufferGeometry[] {
  const SPAN = 0.094;
  const TALL = 0.098;
  const steps = 22;
  // Across the strap: outer face from hem to hem, then back along the inside.
  const profile = [
    [-0.031, 0], [-0.029, 0.007], [-0.02, 0.0115], [0, 0.013], [0.02, 0.0115], [0.029, 0.007], [0.031, 0], [0.02, -0.002], [-0.02, -0.002],
  ] as const;
  const arch = (f: number): { x: number; y: number; nx: number; ny: number; z: number } => {
    const a = Math.PI * f;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // Broad shoulders and a flat top: it is held up by a boot, not by itself.
    return { x: -SPAN * Math.sign(c) * Math.abs(c) ** 0.8, y: TALL * s ** 0.72, nx: -c, ny: 0.35 + s, z: 0 };
  };
  const bands: readonly (readonly [number, number, string])[] = [
    [0, 1, '#4d5866'],
    [1, 5, '#1d232b'],
    [5, 6, '#4d5866'],
    [6, 9, '#12161b'],
  ];
  const at = (f: number, k: number): [number, number, number] => {
    const spot = arch(f);
    const [z, out] = profile[k % profile.length]!;
    const n = Math.hypot(spot.nx, spot.ny);
    // Pinched in where it is screwed down.
    const flat = 0.62 + 0.38 * Math.sin(Math.PI * f) ** 0.5;
    return [x + spot.x + (spot.nx / n) * out, deckAt(shape, x + spot.x, z) + spot.y - 0.006 + (spot.ny / n) * out, z * flat];
  };
  const parts = bands.map(([from, to, color]) => {
    const positions: number[] = [];
    const index: number[] = [];
    const wide = to - from + 1;
    for (let j = 0; j <= steps; j += 1) {
      for (let k = from; k <= to; k += 1) {
        positions.push(...at(j / steps, k));
        if (j === steps || k === to) continue;
        const a = j * wide + (k - from);
        index.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
      }
    }
    const strip = new THREE.BufferGeometry();
    strip.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    strip.setIndex(index);
    strip.computeVertexNormals();
    return painted(strip, color);
  });
  for (const side of [-1, 1]) {
    // Anchor plate and its two screws.
    const plate = x + side * (SPAN + 0.004);
    parts.push(painted(new THREE.BoxGeometry(0.03, 0.008, 0.044), '#0d1014', { at: [plate, deckAt(shape, plate, 0) + 0.004, 0] }));
    for (const z of [-0.013, 0.013]) parts.push(painted(new THREE.CylinderGeometry(0.0042, 0.0042, 0.004, 8), '#8d97a3', { at: [plate + side * 0.004, deckAt(shape, plate, z) + 0.0095, z] }));
  }
  return parts;
}

/** Grooved traction pad, moulded to the deck: `from`..`to` along the board, as wide as the board allows. */
function tractionPad(shape: BoardShape, from: number, to: number, wide: number): THREE.BufferGeometry[] {
  const rows = Math.max(Math.round((to - from) / 0.021), 2);
  const across = 14;
  const edge = (x: number): number => Math.min(wide, halfWidth(shape, alongOf(shape, x)) - 0.045) * (1 - 0.16 * Math.abs((2 * (x - from)) / (to - from) - 1) ** 5);
  const parts: THREE.BufferGeometry[] = [];
  for (const [color, groove] of [['#262d36', 0], ['#14181e', 1]] as const) {
    const positions: number[] = [];
    const index: number[] = [];
    for (let j = 0; j < rows; j += 1) {
      const step = (to - from) / rows;
      const x0 = from + step * (j + (groove ? 0.74 : 0));
      const x1 = from + step * (j + (groove ? 1 : 0.74));
      const base = positions.length / 3;
      for (const x of [x0, x1]) {
        for (let i = 0; i <= across; i += 1) {
          const z = ((2 * i) / across - 1) * edge(x);
          const hem = i === 0 || i === across ? 0.0008 : groove ? 0.0042 : 0.0075;
          positions.push(x, deckAt(shape, x, z) + hem, z);
        }
      }
      for (let i = 0; i < across; i += 1) {
        const a = base + i;
        const b = a + across + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const sheet = new THREE.BufferGeometry();
    sheet.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    sheet.setIndex(index);
    sheet.computeVertexNormals();
    parts.push(painted(sheet, color));
  }
  return parts;
}

/** Everything screwed or glued to the tow board: grooved pads, foot straps, tail kick, fins, leash plug. */
export function boardFittings(front: number, back: number, shape: BoardShape = GUN): THREE.BufferGeometry {
  const kick = Math.max(back - 0.24, tailX(shape) + 0.17 + shape.swallow);
  const plug = leashPlug(shape);
  return fuse([
    ...tractionPad(shape, kick + 0.02, back + 0.16, 0.15),
    ...tractionPad(shape, front - 0.17, front + 0.17, 0.15),
    // Tail kick: a wedge for the back foot to push against.
    painted(new THREE.CylinderGeometry(0.026, 0.026, 2 * Math.min(halfWidth(shape, alongOf(shape, kick)) - 0.05, 0.13), 3), '#14181e', {
      at: [kick, deckY(kick, shape) + 0.007, 0],
      turn: [Math.PI / 2, 0, 0.35],
      scale: [1.15, 1, 0.8],
    }),
    ...footStrap(shape, front),
    ...footStrap(shape, back),
    ...finsOf(shape),
    painted(new THREE.CylinderGeometry(0.017, 0.017, 0.006, 16), '#0d1015', { at: [plug[0], plug[1] + 0.001, 0] }),
    painted(new THREE.TorusGeometry(0.0085, 0.0028, 6, 12, Math.PI), '#aeb8c2', { at: [plug[0], plug[1] + 0.003, 0] }),
  ]);
}

// ------------------------------------------------------------------- rescue jet-ski (Yamaha FX Cruiser)

type P2 = readonly [number, number];

/** [x, width, keel height, sheer height] of each frame, stern to bow. */
const FRAMES: readonly (readonly [number, number, number, number])[] = [
  [-1.62, 0.9, 0.12, 0.44],
  [-1.5, 0.97, 0.08, 0.46],
  [-1, 1.02, 0.05, 0.47],
  [-0.4, 1.03, 0.04, 0.49],
  [0.2, 1.0, 0.05, 0.53],
  [0.7, 0.9, 0.09, 0.6],
  [1.1, 0.73, 0.17, 0.67],
  [1.42, 0.5, 0.29, 0.74],
  [1.66, 0.25, 0.43, 0.79],
  [1.78, 0.05, 0.58, 0.8],
];

/** Stealth matte-black / charcoal Nazaré rescue hull with muted crimson rescue accent line. */
const HALF: readonly (readonly [number, number, string])[] = [
  [0, 0, '#10141a'],
  [0.17, 0.16, '#14181f'],
  [0.4, 0.34, '#181d25'],
  [0.43, 0.42, '#0f1218'],
  [0.545, 0.56, '#1c212b'],
  [0.555, 0.66, '#7e1e24'],
  [0.52, 0.86, '#1c222c'],
  [0.44, 1, '#252c36'],
  [0.33, 1.02, '#161b22'],
  [0.31, 0.72, '#161b22'],
  [0, 0.72, '#14181f'],
];

function hull(): THREE.BufferGeometry[] {
  const at = (frame: (typeof FRAMES)[number], [out, up]: P2, side: number): [number, number, number] => [frame[0], frame[2] + (frame[3] - frame[2]) * up, side * out * frame[1]];
  const parts: THREE.BufferGeometry[] = [];
  const curve = FRAMES.map((frame) => new THREE.Vector4(...frame));
  const stations: [number, number, number, number][] = [];
  for (let k = 0; k < curve.length - 1; k += 1) {
    for (let i = 0; i < 4; i += 1) {
      const t = i / 4;
      const [p0, p1, p2, p3] = [curve[Math.max(k - 1, 0)]!, curve[k]!, curve[k + 1]!, curve[Math.min(k + 2, curve.length - 1)]!];
      const mixed = (['x', 'y', 'z', 'w'] as const).map((axis) => {
        const [a, b, c, d] = [p0[axis], p1[axis], p2[axis], p3[axis]];
        return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
      }) as [number, number, number, number];
      stations.push(mixed);
    }
  }
  stations.push([...FRAMES[FRAMES.length - 1]!]);
  for (const side of [-1, 1]) {
    for (let k = 0; k < HALF.length - 1; k += 1) {
      const low = HALF[k]!;
      const high = HALF[k + 1]!;
      const positions: number[] = [];
      const index: number[] = [];
      stations.forEach((frame, j) => {
        positions.push(...at(frame, [low[0], low[1]], side), ...at(frame, [high[0], high[1]], side));
        if (j === stations.length - 1) return;
        const a = j * 2;
        if (side > 0) index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        else index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      });
      const strip = new THREE.BufferGeometry();
      strip.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      strip.setIndex(index);
      strip.computeVertexNormals();
      parts.push(painted(strip, high[2]));
    }
  }
  const stern = FRAMES[0]!;
  const outline = [...HALF.slice(0, 9).map(([o, u]) => at(stern, [o, u], 1)), ...HALF.slice(1, 9).reverse().map(([o, u]) => at(stern, [o, u], -1))];
  const transom = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([, y, z]) => new THREE.Vector2(z, y))));
  parts.push(painted(transom, '#171c24', { at: [stern[0], 0, 0], turn: [0, -Math.PI / 2, 0] }));
  return parts;
}

/** Nazaré water-safety driver in matte dark winter wetsuit + muted crimson rescue PFD + charcoal hood/helmet. */
function driver(): THREE.BufferGeometry[] {
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const ahead = v(1, 0.1, 0);
  const suit = '#171c24';
  const hip = v(-0.5, 1.0, 0);
  const waist = v(-0.45, 1.27, 0);
  const neck = v(-0.24, 1.54, 0);
  const parts = [
    frozenTube(TRUNK, hip, waist, neck, ahead, suit),
    // Water-safety yellow: the driver must be as easy to find as the rider.
    frozenTube(VEST, v(-0.485, 1.13, 0), v(-0.43, 1.31, 0), v(-0.262, 1.51, 0), ahead, '#d9c22c'),
    // Subtle dark-slate harness strap across vest.
    painted(new THREE.TorusGeometry(0.172, 0.013, 6, 28), '#1c222b', { at: [-0.42, 1.31, 0], turn: [Math.PI / 2, 0.42, 0], scale: [0.84, 1.05, 1] }),
    ...[headGeometry('#e6c829', '#1c2229'), painted(visorGeometry(), '#0b0f14')].map((part) => moved(part, { at: [-0.19, 1.57, 0], turn: [0, Math.PI / 2, 0] })),
  ];
  for (const side of [-1, 1]) {
    const knee = v(-0.12, 0.98, side * 0.3);
    const ankle = v(-0.26, 0.56, side * 0.37);
    parts.push(frozenTube(LEG, v(-0.5, 0.98, side * 0.1), knee, ankle, v(1, 0.5, side * 0.3), suit));
    parts.push(moved(footGeometry('#101318', '#252b34'), { at: [-0.25, 0.46, side * 0.37], turn: [0, Math.PI / 2, 0] }));
    const wrist = v(0.16, 1.27, side * 0.35);
    parts.push(frozenTube(ARM, v(-0.3, 1.47, side * 0.19), v(-0.12, 1.25, side * 0.36), wrist, v(0.3, 1, 0), suit));
    parts.push(moved(handGeometry('#14181f', 1.05), { at: [0.17, 1.275, side * 0.35], turn: [0, 0, -Math.PI / 2 - 0.1] }));
  }
  return parts;
}

export function skiGeometry(): THREE.BufferGeometry {
  const crimson = '#b3261f';
  const matteBlack = '#13171e';
  const charcoal = '#1e242e';
  const gunmetal = '#2e3540';
  const steel = '#6c7682';
  const hypalon = '#2c323b';
  const box = (w: number, h: number, d: number, color: string, place: Place): THREE.BufferGeometry => painted(new THREE.BoxGeometry(w, h, d), color, place);
  const tube = (r: number, l: number, color: string, place: Place): THREE.BufferGeometry => painted(new THREE.CapsuleGeometry(r, l, 4, 10), color, place);

  const parts: THREE.BufferGeometry[] = [
    ...hull(),
    // Sleek matte-charcoal Yamaha FX bow cowl with subtle dark-crimson rescue trim.
    loft(
      [
        { at: [1.74, 0.79, 0], wide: 0.03, tall: 0.02, color: matteBlack, square: 0.8 },
        { at: [1.55, 0.79, 0], wide: 0.13, tall: 0.06, color: charcoal, square: 0.8 },
        { at: [1.25, 0.79, 0], wide: 0.25, tall: 0.13, color: charcoal, square: 0.8 },
        { at: [0.9, 0.79, 0], wide: 0.32, tall: 0.23, color: charcoal, square: 0.8 },
        { at: [0.62, 0.8, 0], wide: 0.31, tall: 0.31, color: matteBlack, square: 0.8 },
        { at: [0.42, 0.8, 0], wide: 0.26, tall: 0.36, color: gunmetal, square: 0.85 },
        { at: [0.26, 0.76, 0], wide: 0.2, tall: 0.33, color: matteBlack, square: 0.9 },
        { at: [0.16, 0.7, 0], wide: 0.17, tall: 0.24, color: matteBlack, square: 0.9 },
      ],
      22,
    ),
    // Smoked marine windscreen & muted cockpit dash.
    loft(
      [
        { at: [0.74, 1.08, 0], wide: 0.13, tall: 0.02, color: '#10141a' },
        { at: [0.6, 1.17, 0], wide: 0.19, tall: 0.05, color: '#10141a' },
        { at: [0.48, 1.21, 0], wide: 0.17, tall: 0.05, color: '#10141a' },
        { at: [0.42, 1.19, 0], wide: 0.1, tall: 0.02, color: '#10141a' },
      ],
      18,
    ),
    box(0.02, 0.07, 0.16, '#283642', { at: [0.41, 1.2, 0], turn: [0, 0, 0.5] }),
    // Two-tier dark neoprene touring/rescue saddle.
    loft(
      [
        { at: [-1.4, 0.68, 0], wide: 0.13, tall: 0.1, color: matteBlack, square: 0.75 },
        { at: [-1.3, 0.73, 0], wide: 0.19, tall: 0.19, color: matteBlack, square: 0.75 },
        { at: [-0.96, 0.75, 0], wide: 0.21, tall: 0.21, color: matteBlack, square: 0.75 },
        { at: [-0.8, 0.74, 0], wide: 0.2, tall: 0.18, color: crimson, square: 0.75 },
        { at: [-0.74, 0.72, 0], wide: 0.2, tall: 0.15, color: charcoal, square: 0.75 },
        { at: [-0.4, 0.71, 0], wide: 0.18, tall: 0.16, color: charcoal, square: 0.75 },
        { at: [-0.05, 0.73, 0], wide: 0.15, tall: 0.19, color: charcoal, square: 0.75 },
        { at: [0.22, 0.76, 0], wide: 0.13, tall: 0.24, color: matteBlack, square: 0.8 },
      ],
      20,
    ),
    // Steering column, swept bars, grips, mirrors & muted crimson rescue accents.
    tube(0.045, 0.24, matteBlack, { at: [0.32, 1.14, 0], turn: [0, 0, 0.55] }),
    ...[-1, 1].flatMap((side) => [
      tube(0.02, 0.22, gunmetal, { at: [0.26, 1.27, side * 0.14], turn: [side * 1.35, 0, 0.15] }),
      tube(0.029, 0.12, matteBlack, { at: [0.22, 1.28, side * 0.35], turn: [side * 1.52, side * 0.18, 0] }),
      tube(0.014, 0.12, matteBlack, { at: [0.72, 1.04, side * 0.33], turn: [side * 0.9, 0, 0] }),
      painted(new THREE.SphereGeometry(0.072, 14, 10), charcoal, { at: [0.72, 1.1, side * 0.42], scale: [0.55, 0.7, 1.15] }),
      // Muted marine running light, intake louver, restrained crimson rescue side stripe.
      painted(new THREE.SphereGeometry(0.052, 12, 8), '#4a5866', { at: [1.34, 0.83, side * 0.17], turn: [0, side * -0.5, 0.3], scale: [1.4, 0.38, 0.55] }),
      box(0.34, 0.05, 0.02, matteBlack, { at: [0.72, 0.9, side * 0.325], turn: [0, side * -0.06, 0.25] }),
      box(0.95, 0.045, 0.012, crimson, { at: [-0.68, 0.36, side * 0.565], turn: [side * 0.1, 0, 0.02] }),
      box(1.5, 0.03, 0.17, '#1a1f27', { at: [-0.6, 0.38, side * 0.24] }),
    ]),
    // Stern jet nozzle, boarding step, and elevated brushed-steel tow pylon (clears the rescue sled).
    painted(new THREE.CylinderGeometry(0.1, 0.075, 0.22, 16, 1, true), steel, { at: [-1.7, 0.18, 0], turn: [0, 0, Math.PI / 2] }),
    box(0.3, 0.05, 0.75, matteBlack, { at: [-1.62, 0.42, 0] }),
    painted(new THREE.TorusGeometry(0.17, 0.02, 8, 18, Math.PI), steel, { at: [-1.42, 0.8, 0], turn: [0, Math.PI / 2, 0] }),
    // Elevated stern tow pylon rising cleanly to y = 1.12 so the tow rope never clips the sled.
    tube(0.028, 0.56, steel, { at: [-1.54, 0.82, 0] }),
    painted(new THREE.TorusGeometry(0.055, 0.014, 6, 14), steel, { at: [-1.54, 1.12, 0], turn: [0, Math.PI / 2, 0] }),
    // Dark grey Hypalon big-wave rescue sled with matte-black pontoons & dark webbing handles.
    loft(
      [
        { at: [-1.68, 0.26, 0], wide: 0.26, tall: 0.04, color: matteBlack, square: 0.5 },
        { at: [-1.78, 0.27, 0], wide: 0.4, tall: 0.062, color: hypalon, square: 0.5 },
        { at: [-2.0, 0.27, 0], wide: 0.46, tall: 0.066, color: hypalon, square: 0.5 },
        { at: [-2.9, 0.28, 0], wide: 0.46, tall: 0.066, color: hypalon, square: 0.5 },
        { at: [-3.06, 0.29, 0], wide: 0.42, tall: 0.06, color: crimson, square: 0.5 },
        { at: [-3.12, 0.3, 0], wide: 0.34, tall: 0.03, color: matteBlack, square: 0.5 },
      ],
      24,
    ),
    ...[-1, 1].flatMap((side) => [
      tube(0.085, 1.18, matteBlack, { at: [-2.4, 0.33, side * 0.46], turn: [0, 0, Math.PI / 2] }),
      ...[-2.8, -2.45, -2.1].map((x) => painted(new THREE.TorusGeometry(0.072, 0.014, 6, 12, Math.PI), gunmetal, { at: [x, 0.4, side * 0.46] })),
    ]),
    ...[-2.75, -2.45, -2.15].map((x) => box(0.035, 0.012, 0.76, '#1a1f27', { at: [x, 0.34, 0] })),
    ...driver(),
  ];
  return fuse(parts);
}
