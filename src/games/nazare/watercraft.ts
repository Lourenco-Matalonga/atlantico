/** Shapes that float: the big-wave gun and the rescue ski with its sled and driver. +x nose, +y up. */
import * as THREE from 'three';
import { ARM, LEG, TRUNK, VEST, footGeometry, frozenTube, handGeometry, headGeometry, loft, moved } from './figure';
import { fuse, painted, type Place } from './meshKit';

const TAIL = -1.42;
const NOSE = 1.78;

/** Half-width of the plan shape from tail (0) to nose (1): a pin tail, wide point ahead of centre, a long drawn nose. */
const PLAN: readonly (readonly [number, number])[] = [
  [0, 0.006],
  [0.03, 0.05],
  [0.1, 0.112],
  [0.22, 0.182],
  [0.38, 0.238],
  [0.54, 0.256],
  [0.68, 0.24],
  [0.8, 0.192],
  [0.9, 0.122],
  [0.96, 0.066],
  [0.99, 0.028],
  [1, 0.004],
];

function planHalf(s: number): number {
  let k = 0;
  while (k < PLAN.length - 2 && PLAN[k + 1]![0] < s) k += 1;
  // Catmull-Rom through the plan points keeps the outline one fair curve.
  const p0 = PLAN[Math.max(k - 1, 0)]!;
  const p1 = PLAN[k]!;
  const p2 = PLAN[k + 1]!;
  const p3 = PLAN[Math.min(k + 2, PLAN.length - 1)]!;
  const span = p2[0] - p1[0];
  const t = (s - p1[0]) / span;
  const m1 = ((p2[1] - p0[1]) / Math.max(p2[0] - p0[0], 1e-6)) * span;
  const m2 = ((p3[1] - p1[1]) / Math.max(p3[0] - p1[0], 1e-6)) * span;
  const t2 = t * t;
  const t3 = t2 * t;
  return Math.max((2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[1] + (t3 - t2) * m2, 0.003);
}

/** Height of the stringer: flat under the feet, a long lift to the nose, a kick in the tail. */
function rocker(s: number): number {
  return 0.33 * Math.max((s - 0.46) / 0.54, 0) ** 2.5 + 0.075 * Math.max((0.36 - s) / 0.36, 0) ** 2;
}

function foil(s: number): number {
  return 0.046 * Math.min(1, (Math.max(s, 0) / 0.2) ** 0.6 * 0.72 + 0.28) * Math.min(1, ((1 - s) / 0.34) ** 0.7 * 0.8 + 0.2);
}

/** Point on the skin; `a` 0..π over the deck, π..2π under the hull. */
function skin(s: number, a: number, out: THREE.Vector3): THREE.Vector3 {
  const c = Math.cos(a);
  const up = Math.sin(a);
  const half = planHalf(s);
  const thick = foil(s);
  const across = Math.sign(c) * Math.abs(c) ** 0.62;
  // Domed deck; a flatter bottom with a shallow concave between the feet.
  const y = up >= 0 ? up ** 0.85 * thick : -((-up) ** 0.55) * thick * 0.72 + 0.006 * (1 - across * across) * Math.sin(Math.PI * s);
  return out.set(TAIL + (NOSE - TAIL) * s, 0.05 + rocker(s) + y, across * half);
}

/** Glassed shell with the deck art on the upper half of the map and the hull art on the lower. */
export function boardShell(): THREE.BufferGeometry {
  const length = 64;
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
      // Crowd the rings into the two points.
      const s = 0.5 - 0.5 * Math.cos((Math.PI * j) / length);
      for (let i = 0; i <= around; i += 1) {
        const t = from + (Math.PI * i) / around;
        skin(s, t, p);
        du.subVectors(skin(Math.min(s + 0.004, 1), t, a), skin(Math.max(s - 0.004, 0), t, b));
        dv.subVectors(skin(s, t + 0.03, a), skin(s, t - 0.03, b));
        du.cross(dv);
        if (du.lengthSq() < 1e-16) du.set(j === 0 ? -1 : 1, 0, 0);
        // +x along, then deck-ward from the starboard rail: outward is the other way round.
        du.normalize().multiplyScalar(1);
        const outward = du.y * Math.sin(t) + du.z * Math.cos(t);
        if (outward < 0) du.negate();
        positions.push(p.x, p.y, p.z);
        normals.push(du.x, du.y, du.z);
        uvs.push(s, (deck ? 0.75 : 0.25) + (p.z / 0.27) * 0.25);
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

/** Deck height at `x` metres from the middle of the board. */
export function deckY(x: number): number {
  const s = (x - TAIL) / (NOSE - TAIL);
  return 0.05 + rocker(s) + foil(s);
}

function fin(x: number, z: number, size: number, toe: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.075, 0);
  shape.bezierCurveTo(0.05, -0.05, 0.005, -0.12, -0.075, -0.155);
  shape.bezierCurveTo(-0.05, -0.1, -0.05, -0.04, -0.055, 0);
  shape.closePath();
  const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 10 });
  blade.translate(0, 0, -0.001);
  const s = (x - TAIL) / (NOSE - TAIL);
  return painted(blade, '#1c2a38', { at: [x, 0.05 + rocker(s) - foil(s) * 0.55, z], turn: [z * -0.9, toe, 0], scale: [size, size, 1.2] });
}

/** Everything screwed or glued to the board: pads, straps, fins, plug. */
export function boardFittings(front: number, back: number): THREE.BufferGeometry {
  const strap = (x: number): THREE.BufferGeometry[] => {
    const y = deckY(x);
    const parts: THREE.BufferGeometry[] = [];
    // A padded webbing arch across the foot, built as short links so it can taper.
    const links = 9;
    for (let k = 0; k < links; k += 1) {
      const a = (Math.PI * (k + 0.5)) / links;
      const pad = Math.sin(a);
      parts.push(painted(new THREE.CapsuleGeometry(0.012 + 0.007 * pad, 0.038, 3, 8), k % 4 === 0 ? '#e8551c' : '#14171c', {
        at: [x + 0.1 * Math.cos(a), y + 0.108 * Math.sin(a) - 0.004, 0.03 * Math.cos(a)],
        turn: [0, 0.29, a],
        scale: [0.75, 1, 2.3],
      }));
    }
    return parts;
  };
  const pad = (x: number, length: number, wide: number, color: string): THREE.BufferGeometry[] =>
    Array.from({ length: 7 }, (_, k) => {
      const at = x + (k / 6 - 0.5) * length;
      return painted(new THREE.BoxGeometry(length / 7.7, 0.012, wide * 2 * Math.min(1, planHalf((at - TAIL) / (NOSE - TAIL)) / 0.21)), color, { at: [at, deckY(at) - 0.003, 0], turn: [0, 0, Math.atan((deckY(at + 0.02) - deckY(at - 0.02)) / 0.04)] });
    });
  return fuse([
    ...pad(back - 0.02, 0.5, 0.15, '#20242b'),
    ...pad(front, 0.42, 0.15, '#20242b'),
    painted(new THREE.BoxGeometry(0.05, 0.035, 0.24), '#171a20', { at: [back - 0.3, deckY(back - 0.3) + 0.014, 0], turn: [0, 0, -0.35] }),
    ...strap(front),
    ...strap(back),
    fin(-0.86, 0.125, 0.92, -0.06),
    fin(-0.86, -0.125, 0.92, 0.06),
    fin(-1.14, 0, 0.98, 0),
    painted(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 12), '#101216', { at: [-1.24, deckY(-1.24), 0] }),
  ]);
}

// ------------------------------------------------------------------- jet-ski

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
/** Half section: [out from the centreline, up from keel (0) to sheer (1)], and the paint below each point. */
const HALF: readonly (readonly [number, number, string])[] = [
  [0, 0, '#f3f4f2'],
  [0.17, 0.16, '#f3f4f2'],
  [0.4, 0.34, '#f3f4f2'],
  [0.43, 0.42, '#14171c'],
  [0.545, 0.56, '#14171c'],
  [0.555, 0.66, '#d3202a'],
  [0.52, 0.86, '#d3202a'],
  [0.44, 1, '#f3f4f2'],
  [0.33, 1.02, '#2a2e35'],
  [0.31, 0.72, '#2a2e35'],
  [0, 0.72, '#2a2e35'],
];

function hull(): THREE.BufferGeometry[] {
  const at = (frame: (typeof FRAMES)[number], [out, up]: P2, side: number): [number, number, number] => [frame[0], frame[2] + (frame[3] - frame[2]) * up, side * out * frame[1]];
  const parts: THREE.BufferGeometry[] = [];
  const curve = FRAMES.map((frame) => new THREE.Vector4(...frame));
  // Fair the frames: four stations between each pair, eased through their neighbours.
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
  // Transom.
  const stern = FRAMES[0]!;
  const outline = [...HALF.slice(0, 9).map(([o, u]) => at(stern, [o, u], 1)), ...HALF.slice(1, 9).reverse().map(([o, u]) => at(stern, [o, u], -1))];
  const transom = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([, y, z]) => new THREE.Vector2(z, y))));
  parts.push(painted(transom, '#d3202a', { at: [stern[0], 0, 0], turn: [0, -Math.PI / 2, 0] }));
  return parts;
}

function driver(): THREE.BufferGeometry[] {
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const ahead = v(1, 0.1, 0);
  const suit = '#171b23';
  const hip = v(-0.5, 1.0, 0);
  const waist = v(-0.45, 1.27, 0);
  const neck = v(-0.24, 1.54, 0);
  const parts = [
    frozenTube(TRUNK, hip, waist, neck, ahead, suit),
    frozenTube(VEST, v(-0.485, 1.13, 0), v(-0.43, 1.31, 0), v(-0.262, 1.51, 0), ahead, '#c9f01e'),
    // Reflective tape round the vest.
    painted(new THREE.TorusGeometry(0.178, 0.014, 6, 28), '#eef2f4', { at: [-0.42, 1.31, 0], turn: [Math.PI / 2, 0.42, 0], scale: [0.84, 1.06, 1] }),
    moved(headGeometry('#d3202a', '#f3f4f2'), { at: [-0.19, 1.6, 0], turn: [0, Math.PI / 2, 0] }),
  ];
  for (const side of [-1, 1]) {
    const knee = v(-0.12, 0.98, side * 0.3);
    const ankle = v(-0.26, 0.56, side * 0.37);
    parts.push(frozenTube(LEG, v(-0.5, 0.98, side * 0.1), knee, ankle, v(1, 0.5, side * 0.3), suit));
    parts.push(moved(footGeometry('#101318', '#2d333c'), { at: [-0.25, 0.46, side * 0.37], turn: [0, Math.PI / 2, 0] }));
    const wrist = v(0.16, 1.27, side * 0.35);
    parts.push(frozenTube(ARM, v(-0.3, 1.47, side * 0.19), v(-0.12, 1.25, side * 0.36), wrist, v(0.3, 1, 0), suit));
    parts.push(moved(handGeometry('#22262e', 1.1), { at: [0.17, 1.275, side * 0.35], turn: [0, 0, -Math.PI / 2 - 0.1] }));
  }
  return parts;
}

export function skiGeometry(): THREE.BufferGeometry {
  const red = '#d3202a';
  const white = '#f3f4f2';
  const dark = '#14171c';
  const grey = '#2a2e35';
  const box = (w: number, h: number, d: number, color: string, place: Place): THREE.BufferGeometry => painted(new THREE.BoxGeometry(w, h, d), color, place);
  const tube = (r: number, l: number, color: string, place: Place): THREE.BufferGeometry => painted(new THREE.CapsuleGeometry(r, l, 4, 10), color, place);
  const parts: THREE.BufferGeometry[] = [
    ...hull(),
    // Hood: sweeps up from the bow to the dash.
    loft(
      [
        { at: [1.74, 0.79, 0], wide: 0.03, tall: 0.02, color: red, square: 0.8 },
        { at: [1.55, 0.79, 0], wide: 0.13, tall: 0.06, color: red, square: 0.8 },
        { at: [1.25, 0.79, 0], wide: 0.25, tall: 0.13, color: red, square: 0.8 },
        { at: [0.9, 0.79, 0], wide: 0.32, tall: 0.23, color: red, square: 0.8 },
        { at: [0.62, 0.8, 0], wide: 0.31, tall: 0.31, color: red, square: 0.8 },
        { at: [0.42, 0.8, 0], wide: 0.26, tall: 0.36, color: white, square: 0.85 },
        { at: [0.26, 0.76, 0], wide: 0.2, tall: 0.33, color: white, square: 0.9 },
        { at: [0.16, 0.7, 0], wide: 0.17, tall: 0.24, color: dark, square: 0.9 },
      ],
      22,
    ),
    // Smoked windscreen and instrument pod.
    loft(
      [
        { at: [0.74, 1.08, 0], wide: 0.13, tall: 0.02, color: '#20262e' },
        { at: [0.6, 1.17, 0], wide: 0.19, tall: 0.05, color: '#20262e' },
        { at: [0.48, 1.21, 0], wide: 0.17, tall: 0.05, color: '#20262e' },
        { at: [0.42, 1.19, 0], wide: 0.1, tall: 0.02, color: '#20262e' },
      ],
      18,
    ),
    box(0.02, 0.07, 0.16, '#86d6e8', { at: [0.41, 1.2, 0], turn: [0, 0, 0.5] }),
    // Seat: a sprung saddle for the driver and a step for the pick-up.
    loft(
      [
        { at: [-1.4, 0.68, 0], wide: 0.13, tall: 0.1, color: dark, square: 0.75 },
        { at: [-1.3, 0.73, 0], wide: 0.19, tall: 0.19, color: dark, square: 0.75 },
        { at: [-0.96, 0.75, 0], wide: 0.21, tall: 0.21, color: dark, square: 0.75 },
        { at: [-0.8, 0.74, 0], wide: 0.2, tall: 0.18, color: red, square: 0.75 },
        { at: [-0.74, 0.72, 0], wide: 0.2, tall: 0.15, color: grey, square: 0.75 },
        { at: [-0.4, 0.71, 0], wide: 0.18, tall: 0.16, color: grey, square: 0.75 },
        { at: [-0.05, 0.73, 0], wide: 0.15, tall: 0.19, color: grey, square: 0.75 },
        { at: [0.22, 0.76, 0], wide: 0.13, tall: 0.24, color: dark, square: 0.8 },
      ],
      20,
    ),
    // Steering column, swept bars, grips, mirrors.
    tube(0.045, 0.24, dark, { at: [0.32, 1.14, 0], turn: [0, 0, 0.55] }),
    ...[-1, 1].flatMap((side) => [
      tube(0.02, 0.22, grey, { at: [0.26, 1.27, side * 0.14], turn: [side * 1.35, 0, 0.15] }),
      tube(0.029, 0.12, dark, { at: [0.22, 1.28, side * 0.35], turn: [side * 1.52, side * 0.18, 0] }),
      tube(0.014, 0.12, dark, { at: [0.72, 1.04, side * 0.33], turn: [side * 0.9, 0, 0] }),
      painted(new THREE.SphereGeometry(0.075, 14, 10), red, { at: [0.72, 1.1, side * 0.42], scale: [0.55, 0.7, 1.15] }),
      // Headlight, air scoop and side stripe.
      painted(new THREE.SphereGeometry(0.06, 12, 8), '#eaf6ff', { at: [1.34, 0.83, side * 0.17], turn: [0, side * -0.5, 0.3], scale: [1.5, 0.42, 0.6] }),
      box(0.34, 0.05, 0.02, dark, { at: [0.72, 0.9, side * 0.325], turn: [0, side * -0.06, 0.25] }),
      box(0.95, 0.06, 0.012, white, { at: [-0.7, 0.36, side * 0.565], turn: [side * 0.1, 0, 0.02] }),
      box(1.5, 0.03, 0.17, '#4a515c', { at: [-0.6, 0.38, side * 0.24] }),
    ]),
    // Stern: jet nozzle, boarding step, tow eye and grab rail.
    painted(new THREE.CylinderGeometry(0.1, 0.075, 0.22, 16, 1, true), '#8a939c', { at: [-1.7, 0.18, 0], turn: [0, 0, Math.PI / 2] }),
    box(0.3, 0.05, 0.75, dark, { at: [-1.62, 0.42, 0] }),
    painted(new THREE.TorusGeometry(0.17, 0.022, 8, 18, Math.PI), '#c9d0d6', { at: [-1.42, 0.8, 0], turn: [0, Math.PI / 2, 0] }),
    tube(0.03, 0.2, '#c9d0d6', { at: [-1.55, 0.6, 0] }),
    // Rescue sled: a stiff inflated mat with fat side tubes and handles all along them.
    loft(
      [
        { at: [-1.68, 0.26, 0], wide: 0.26, tall: 0.04, color: '#1d5fc0', square: 0.5 },
        { at: [-1.78, 0.27, 0], wide: 0.4, tall: 0.062, color: '#ffc21a', square: 0.5 },
        { at: [-2.0, 0.27, 0], wide: 0.46, tall: 0.066, color: '#ffc21a', square: 0.5 },
        { at: [-2.9, 0.28, 0], wide: 0.46, tall: 0.066, color: '#ffc21a', square: 0.5 },
        { at: [-3.06, 0.29, 0], wide: 0.42, tall: 0.06, color: '#ffc21a', square: 0.5 },
        { at: [-3.12, 0.3, 0], wide: 0.34, tall: 0.03, color: '#1d5fc0', square: 0.5 },
      ],
      24,
    ),
    ...[-1, 1].flatMap((side) => [
      tube(0.085, 1.18, '#1d5fc0', { at: [-2.4, 0.33, side * 0.46], turn: [0, 0, Math.PI / 2] }),
      ...[-2.8, -2.45, -2.1].map((x) => painted(new THREE.TorusGeometry(0.075, 0.014, 6, 12, Math.PI), dark, { at: [x, 0.4, side * 0.46] })),
    ]),
    ...[-2.75, -2.45, -2.15].map((x) => box(0.04, 0.012, 0.76, '#e09a08', { at: [x, 0.34, 0] })),
    ...driver(),
  ];
  return fuse(parts);
}
