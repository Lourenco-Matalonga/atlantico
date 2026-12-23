/**
 * Bodies and clothes as lofted skins, in the proportions of an adult 1.76 m tall: about seven and a half heads,
 * shoulders that slope, a waist narrower than the chest, knees half-way down the leg. Every shape is given around
 * its own joint; people face +z and their left is +x.
 */
import * as THREE from 'three';

/** A cross-section: height, half its width, how far it reaches forwards and back, and how far its middle is forward. */
export type Ring = readonly [y: number, half: number, front: number, back: number, ahead?: number];

/** A smooth closed skin over a stack of rings, given from the top down. `square` 2 is round, more is boxier. */
export function skin(rings: readonly Ring[], around: number, square = 2.25): THREE.BufferGeometry {
  const bend = (v: number): number => Math.sign(v) * Math.abs(v) ** (2 / square);
  return stack(rings.length, around, (row, angle) => {
    const [y, half, front, back, ahead = 0] = rings[row]!;
    const s = bend(Math.sin(angle));
    return [half * bend(Math.cos(angle)), y, ahead + s * (s > 0 ? front : back)];
  });
}

/** Rows of points joined into a skin and closed at both ends; rows run downwards. `uv` is how far round, and the height in metres. */
function stack(rows: number, around: number, at: (row: number, angle: number) => readonly [number, number, number]): THREE.BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let i = 0; i < around; i += 1) {
      const [x, y, z] = at(row, (i / around) * Math.PI * 2);
      position.push(x, y, z);
      uv.push(i / around, y);
    }
  }
  for (let row = 1; row < rows; row += 1) {
    for (let i = 0; i < around; i += 1) {
      const [a, b] = [(row - 1) * around + i, (row - 1) * around + ((i + 1) % around)];
      index.push(a, b, a + around, b, b + around, a + around);
    }
  }
  // The ends have corners of their own, or the skin would be shaded as if it curled over them.
  for (const row of [0, rows - 1]) {
    const rim = position.length / 3;
    const sum = [0, 0, 0];
    for (let i = 0; i < around; i += 1) {
      const point = position.slice((row * around + i) * 3, (row * around + i) * 3 + 3);
      point.forEach((value, k) => (sum[k]! += value / around));
      position.push(...point);
      uv.push(i / around, point[1]!);
    }
    position.push(...sum);
    uv.push(0.5, sum[1]!);
    for (let i = 0; i < around; i += 1) {
      const [a, b] = [rim + i, rim + ((i + 1) % around)];
      index.push(...(row === 0 ? [rim + around, b, a] : [rim + around, a, b]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** A ring between those of a table, smoothly. */
function ringAt(rings: readonly Ring[], y: number): { half: number; front: number; back: number; ahead: number } {
  let k = 1;
  while (k < rings.length - 1 && rings[k]![0] > y) k += 1;
  const [a, b] = [rings[k - 1]!, rings[k]!];
  const t = Math.min(1, Math.max(0, (a[0] - y) / (a[0] - b[0] || 1)));
  return { half: mix(a[1], b[1], t), front: mix(a[2], b[2], t), back: mix(a[3], b[3], t), ahead: mix(a[4] ?? 0, b[4] ?? 0, t) };
}

// ------------------------------------------------------------------------------ head

/** The head above the neck joint: 0.235 m from chin to crown, narrower than it is deep. */
const HEAD: readonly Ring[] = [
  [0.262, 0.004, 0.006, 0.006, -0.002],
  [0.2595, 0.02, 0.025, 0.029, -0.002],
  [0.251, 0.0385, 0.047, 0.056, -0.001],
  [0.234, 0.0555, 0.0685, 0.079, 0.001],
  [0.209, 0.0685, 0.084, 0.095, 0.002],
  [0.18, 0.0745, 0.092, 0.1, 0.003],
  [0.158, 0.0755, 0.0925, 0.099, 0.004],
  [0.14, 0.0745, 0.0905, 0.095, 0.005],
  [0.12, 0.073, 0.091, 0.086, 0.007],
  [0.1, 0.0705, 0.0915, 0.073, 0.009],
  [0.08, 0.066, 0.0905, 0.059, 0.011],
  [0.062, 0.0605, 0.0885, 0.047, 0.013],
  [0.045, 0.052, 0.0845, 0.036, 0.016],
  [0.032, 0.0415, 0.074, 0.026, 0.019],
  [0.026, 0.024, 0.05, 0.018, 0.022],
];

export function head(around = 18): THREE.BufferGeometry {
  return skin(HEAD, around, 2.12);
}

/** Bridge, tip and wings: a small wedge standing out of the face. */
export function nose(): THREE.BufferGeometry {
  return skin([[0.142, 0.0055, 0.006, 0.01, 0.09], [0.125, 0.0065, 0.011, 0.01, 0.093], [0.11, 0.009, 0.0175, 0.012, 0.095], [0.1, 0.0125, 0.018, 0.012, 0.094], [0.094, 0.009, 0.009, 0.01, 0.094]], 6, 2);
}

export function ear(side: number): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, 7, 6).scale(0.009, 0.029, 0.017).rotateY(side * 0.35).translate(side * 0.0755, 0.122, -0.006);
}

export function neck(around = 12): THREE.BufferGeometry {
  return skin([[0.07, 0.049, 0.046, 0.05, 0.004], [0.02, 0.05, 0.049, 0.052, -0.002], [-0.03, 0.055, 0.053, 0.058, -0.008], [-0.075, 0.072, 0.058, 0.066, -0.012]], around, 2);
}

/** How far down hair hangs at an angle round the head: 0 at the left ear, a quarter turn at the face. */
type Hairline = (angle: number) => number;

/** Hair as a shell over the skull, from its line to the crown. `thick` is how far it stands off, by height share. */
function hairShell(line: Hairline, thick: (share: number, angle: number) => number, around: number, rows = 8): THREE.BufferGeometry {
  return stack(rows, around, (row, angle) => {
    const share = row / (rows - 1);
    const top = 0.2625;
    // Rows crowd together over the crown, where the skull curves most.
    const y = mix(top, line(angle), 1 - Math.cos((share * Math.PI) / 2) ** 1.15);
    const { half, front, back, ahead } = ringAt(HEAD, Math.max(y, 0.03));
    const off = thick(share, angle);
    const s = Math.sin(angle);
    const crown = share < 0.02 ? 0 : 1;
    return [crown * (half + off) * Math.cos(angle), y + (1 - share) * off * 0.9, ahead + crown * s * (s > 0 ? front + off : back + off)];
  });
}

const facing = (angle: number): number => Math.max(0, Math.sin(angle));
const behind = (angle: number): number => Math.max(0, -Math.sin(angle));

/** Cropped at the neck and over the ears, with a parting's worth of height on top. */
export function shortHair(around = 18): THREE.BufferGeometry {
  return hairShell((a) => 0.137 + facing(a) ** 0.6 * 0.072 - behind(a) * 0.077 + Math.sin(a * 7) * 0.004, (share, a) => (1 - share ** 3) * (0.014 + facing(a) * 0.005) + 0.0022, around);
}

/** To the shoulders, tucked behind the face. */
export function longHair(around = 18): THREE.BufferGeometry {
  return hairShell((a) => 0.03 + facing(a) ** 0.55 * 0.185 - behind(a) * 0.1, (share, a) => 0.013 + share * (0.012 + behind(a) * 0.02) - facing(a) ** 0.6 * share ** 3 * 0.023, around, 10);
}

/** A flat cap: a soft crown sloping forward to a short peak. */
export function flatCap(around = 18): THREE.BufferGeometry {
  const cap = skin([[0.274, 0.014, 0.014, 0.03, -0.022], [0.269, 0.05, 0.042, 0.066, -0.014], [0.255, 0.075, 0.074, 0.092, -0.006], [0.234, 0.087, 0.1, 0.107, 0], [0.214, 0.088, 0.122, 0.109, 0.003], [0.205, 0.083, 0.133, 0.105, 0.003], [0.202, 0.074, 0.122, 0.095, 0.003]], around, 2.1);
  const position = cap.getAttribute('position');
  for (let i = 0; i < position.count; i += 1) position.setY(i, position.getY(i) - Math.max(0, position.getZ(i) - 0.05) * 0.28);
  cap.computeVertexNormals();
  return cap;
}

// ----------------------------------------------------------------------------- trunk

/** Around the waist, 0 being the height of the hip joints. */
const JACKET: readonly Ring[] = [
  [0.572, 0.056, 0.05, 0.056, -0.014],
  [0.562, 0.074, 0.056, 0.064, -0.014],
  [0.547, 0.1, 0.064, 0.072, -0.013],
  [0.527, 0.136, 0.074, 0.082, -0.012],
  [0.5, 0.166, 0.087, 0.092, -0.01],
  [0.46, 0.18, 0.102, 0.102, -0.007],
  [0.4, 0.181, 0.115, 0.11, -0.003],
  [0.33, 0.175, 0.12, 0.108, 0],
  [0.25, 0.162, 0.113, 0.098, 0.002],
  [0.18, 0.154, 0.106, 0.095, 0.003],
  [0.1, 0.159, 0.108, 0.106, 0.002],
  [0.02, 0.174, 0.117, 0.126, 0],
  [-0.06, 0.186, 0.129, 0.138, 0],
  [-0.066, 0.178, 0.121, 0.13, 0],
];

/** Necklines dip at the front: how much lower a point of the collar is than its ring. */
const dip = (y: number, z: number): number => Math.min(1, Math.max(0, (y - 0.49) / 0.06)) * (z + 0.03) * 0.42;

function neckline(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i += 1) position.setY(i, position.getY(i) - dip(position.getY(i), position.getZ(i)));
  geometry.computeVertexNormals();
  return geometry;
}

/** From hem to collar. `slack` lets a loose garment stand off the body, metres. */
export function jacket(around = 18, slack = 0): THREE.BufferGeometry {
  return neckline(skin(JACKET.map(([y, half, front, back, ahead]) => [y, half + slack, front + slack, back + slack, ahead] as const), around, 2.3));
}

/** The seat of a pair of trousers, between the jacket and the legs. */
export function seat(around = 16): THREE.BufferGeometry {
  return skin([[0.1, 0.146, 0.096, 0.094], [0.02, 0.158, 0.101, 0.112], [-0.05, 0.163, 0.101, 0.117], [-0.1, 0.148, 0.09, 0.1]], around, 2.3);
}

/** The skirt of a coat, or a skirt, down to a hem. */
export function skirt(topM: number, hemM: number, topHalf: number, hemHalf: number, around = 18): THREE.BufferGeometry {
  const rows = 6;
  return skin(
    Array.from({ length: rows }, (_, i) => {
      const t = i / (rows - 1);
      const half = mix(topHalf, hemHalf, t ** 0.8);
      return [mix(topM, hemM, t), half, half * mix(0.7, 0.73, t), half * mix(0.64, 0.8, t ** 0.4)] as const;
    }),
    around,
    2.2,
  );
}

/** A turned-down collar around the neck, lower at the throat. */
export function collar(around = 14, slack = 0): THREE.BufferGeometry {
  return neckline(skin(loosen([[0.588, 0.056, 0.05, 0.058, -0.013], [0.591, 0.061, 0.055, 0.063, -0.013], [0.586, 0.066, 0.06, 0.068, -0.013], [0.557, 0.085, 0.072, 0.08, -0.013], [0.552, 0.078, 0.064, 0.072, -0.013]], slack), around, 2.1));
}

/** A hoop of cloth over the jacket between two heights: a ribbed hem, a stripe. */
export function hoop(topM: number, bottomM: number, slack = 0.004, around = 20): THREE.BufferGeometry {
  return neckline(skin(loosen(cut(JACKET, topM, bottomM), slack), around, 2.3));
}

/** Where a point on the front (1) or back (-1) of the jacket is, standing off it by `off`. */
function onJacket(x: number, y: number, side: 1 | -1, off: number): THREE.Vector3 {
  const { half, front, back, ahead } = ringAt(JACKET, y);
  const share = Math.min(0.98, Math.abs(x) / (half + 0.01));
  const z = ahead + side * ((side > 0 ? front : back) * (1 - share ** 2.3) ** (1 / 2.3) + off);
  return new THREE.Vector3(x, y - dip(y, z), z);
}

/** The left and right limits of a panel at one height. */
type Edge = readonly [y: number, fromX: number, toX: number];

/** A piece of cloth lying on the front (1) or back (-1) of the jacket, given by its left and right edges going down. */
export function panel(outline: readonly Edge[], side: 1 | -1 = 1, off = 0.004): THREE.BufferGeometry {
  const across = 6;
  const position: number[] = [];
  const index: number[] = [];
  // Rows close enough together to follow the chest.
  const edges = outline.flatMap((edge, i): Edge[] => {
    const next = outline[i + 1];
    if (!next) return [edge];
    const rows = Math.ceil((edge[0] - next[0]) / 0.02);
    return Array.from({ length: rows }, (_, row) => [mix(edge[0], next[0], row / rows), mix(edge[1], next[1], row / rows), mix(edge[2], next[2], row / rows)]);
  });
  edges.forEach(([y, from, to], row) => {
    for (let i = 0; i <= across; i += 1) position.push(...onJacket(mix(from, to, i / across), y, side, off).toArray());
    if (row === 0) return;
    for (let i = 0; i < across; i += 1) {
      const [a, b] = [(row - 1) * (across + 1) + i, row * (across + 1) + i];
      index.push(...(side * Math.sign(edges[0]![2] - edges[0]![1]) > 0 ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]));
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(position.flatMap((v, i) => (i % 3 === 0 ? [0] : i % 3 === 1 ? [v] : [])), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// ----------------------------------------------------------------------------- limbs

/** Shoulder to wrist, bent nowhere: whoever poses it bends it at the elbow. `loose` adds cloth, metres. */
const SLEEVE: readonly Ring[] = [
  [0.041, 0.012, 0.016, 0.016, -0.006],
  [0.037, 0.028, 0.032, 0.033, -0.006],
  [0.022, 0.044, 0.048, 0.049, -0.005],
  [-0.004, 0.0535, 0.0555, 0.056, -0.004],
  [-0.04, 0.0555, 0.0575, 0.0575, -0.002],
  [-0.09, 0.052, 0.0555, 0.055],
  [-0.17, 0.0475, 0.0505, 0.05],
  [-0.24, 0.0445, 0.047, 0.047],
  [-0.285, 0.044, 0.045, 0.048],
  [-0.33, 0.0435, 0.046, 0.045],
  [-0.4, 0.041, 0.043, 0.0425],
  [-0.47, 0.037, 0.0385, 0.0385],
  [-0.51, 0.036, 0.0375, 0.0375],
  [-0.515, 0.03, 0.031, 0.031],
];

const BARE_ARM: readonly Ring[] = [
  [-0.09, 0.043, 0.046, 0.046],
  [-0.17, 0.0405, 0.044, 0.043],
  [-0.24, 0.037, 0.039, 0.039],
  [-0.285, 0.0365, 0.037, 0.04],
  [-0.33, 0.037, 0.039, 0.038],
  [-0.4, 0.033, 0.036, 0.035],
  [-0.47, 0.027, 0.03, 0.029],
  [-0.535, 0.024, 0.03, 0.028],
];

/** Hip to ankle. */
const TROUSER_LEG: readonly Ring[] = [
  [0.03, 0.05, 0.06, 0.07],
  [0.0, 0.066, 0.082, 0.078],
  [-0.06, 0.074, 0.089, 0.087],
  [-0.14, 0.0765, 0.088, 0.092],
  [-0.24, 0.072, 0.081, 0.081],
  [-0.34, 0.065, 0.073, 0.071],
  [-0.41, 0.061, 0.068, 0.065],
  [-0.45, 0.0595, 0.067, 0.064],
  [-0.5, 0.0585, 0.063, 0.066],
  [-0.58, 0.0575, 0.06, 0.068],
  [-0.68, 0.054, 0.058, 0.062],
  [-0.78, 0.0525, 0.058, 0.06],
  [-0.825, 0.054, 0.061, 0.063],
  [-0.83, 0.045, 0.05, 0.052],
];

const BARE_LEG: readonly Ring[] = [
  [-0.02, 0.074, 0.084, 0.09],
  [-0.14, 0.071, 0.08, 0.083],
  [-0.24, 0.064, 0.073, 0.072],
  [-0.34, 0.055, 0.063, 0.06],
  [-0.41, 0.05, 0.057, 0.053],
  [-0.45, 0.049, 0.056, 0.05],
  [-0.5, 0.047, 0.05, 0.053],
  [-0.56, 0.0475, 0.047, 0.06],
  [-0.64, 0.043, 0.042, 0.055],
  [-0.74, 0.033, 0.034, 0.038],
  [-0.81, 0.029, 0.034, 0.034],
  [-0.86, 0.031, 0.036, 0.038],
];

const loosen = (rings: readonly Ring[], loose: number): Ring[] => rings.map(([y, half, front, back, ahead]) => [y, half + loose, front + loose, back + loose, ahead]);

/** Which ends of a piece are rounded off, to turn inside the next one at a joint. */
type Joint = 'none' | 'top' | 'foot';

/** The part of a limb between two heights, closed where it is cut. */
function cut(rings: readonly Ring[], fromM: number, toM: number, joint: Joint = 'none'): Ring[] {
  const at = (y: number, shrink = 1, off = 0): Ring => {
    const { half, front, back, ahead } = ringAt(rings, y);
    return [y + off * half, half * shrink, front * shrink, back * shrink, ahead];
  };
  // The last row is the cut itself once more, so that the ball does not bend the shading of the limb.
  const ball = [[0.05, 1], [0.5, 0.87], [0.87, 0.5], [1, 0]] as const;
  return [
    ...(joint === 'top' ? ball.map(([shrink, off]) => at(fromM, shrink, off)) : []),
    at(fromM),
    ...rings.filter(([y]) => y < fromM - 0.012 && y > toM + 0.012),
    at(toM),
    ...(joint === 'foot' ? [...ball].reverse().map(([shrink, off]) => at(toM, shrink, -off)) : []),
  ];
}

/** A stretch of sleeve or bare arm, measured down from the shoulder; its cap leans in to meet the slope of the neck. */
export function arm(side: number, kind: 'sleeve' | 'bare', fromM: number, toM: number, around = 12, loose = 0, joint: Joint = 'none'): THREE.BufferGeometry {
  const geometry = skin(loosen(cut(kind === 'sleeve' ? SLEEVE : BARE_ARM, fromM, toM, joint), loose), around, 2);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i += 1) position.setX(i, position.getX(i) - side * Math.max(0, position.getY(i) + 0.05) * 0.5);
  geometry.computeVertexNormals();
  return geometry;
}

/** A stretch of trouser leg or bare leg, measured down from the hip. */
export function leg(kind: 'trouser' | 'bare', fromM: number, toM: number, around = 14, loose = 0, joint: Joint = 'none'): THREE.BufferGeometry {
  return skin(loosen(cut(kind === 'trouser' ? TROUSER_LEG : BARE_LEG, fromM, toM, joint), loose), around, 2.1);
}

/** A relaxed hand below the wrist, 0.18 m long, palm towards the thigh. */
export function hand(side: number, around = 9): THREE.BufferGeometry[] {
  const palm = skin(
    [
      [0.05, 0.02, 0.0265, 0.0255],
      [0.015, 0.0205, 0.028, 0.027],
      [-0.01, 0.0195, 0.034, 0.031, 0.003],
      [-0.045, 0.0185, 0.041, 0.036, 0.004],
      [-0.08, 0.0165, 0.04, 0.036, 0.006],
      [-0.115, 0.0145, 0.034, 0.031, 0.009],
      [-0.145, 0.012, 0.026, 0.024, 0.012],
      [-0.165, 0.007, 0.014, 0.014, 0.014],
    ],
    around,
    2.6,
  );
  // Fingers curl a little towards the palm.
  bendAway(palm, -0.07, -side * 1.6);
  const thumb = skin([[0.012, 0.009, 0.01, 0.01], [-0.02, 0.0105, 0.011, 0.011], [-0.05, 0.009, 0.0095, 0.0095], [-0.066, 0.0045, 0.005, 0.005]], 6, 2).rotateX(-0.45).rotateZ(side * -0.12).translate(-side * 0.008, -0.022, 0.034);
  return [palm, thumb];
}

/** A closed hand, round whatever it holds. */
export function fist(side: number, around = 10): THREE.BufferGeometry[] {
  const palm = skin([[0.05, 0.02, 0.0265, 0.0255], [0.01, 0.021, 0.029, 0.028], [-0.02, 0.025, 0.037, 0.034], [-0.05, 0.029, 0.041, 0.038], [-0.082, 0.028, 0.038, 0.036], [-0.1, 0.017, 0.026, 0.025]], around, 2.8);
  const thumb = skin([[0.02, 0.01, 0.011, 0.011], [-0.012, 0.0115, 0.012, 0.012], [-0.04, 0.0095, 0.01, 0.01], [-0.052, 0.005, 0.005, 0.005]], 6, 2).rotateX(-0.5).rotateZ(side * -0.5).translate(-side * 0.014, -0.022, 0.034);
  return [palm, thumb];
}

function bendAway(geometry: THREE.BufferGeometry, belowM: number, rate: number): void {
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i += 1) {
    const under = Math.max(0, belowM - position.getY(i));
    position.setX(i, position.getX(i) + rate * under * under * 1.6);
  }
  geometry.computeVertexNormals();
}

/** A shoe around the ankle joint: 0.28 m from heel to toe, on a sole. Upper first, then the sole. */
export function shoe(groundM: number, around = 14): [upper: THREE.BufferGeometry, sole: THREE.BufferGeometry] {
  const along = (rings: readonly Ring[]): THREE.BufferGeometry => skin(rings, around, 2.5);
  const upper = along([
    [0.035, 0.033, 0.037, 0.04, -0.004],
    [0.01, 0.0375, 0.05, 0.05, -0.006],
    [-0.012, 0.04, 0.095, 0.057, -0.006],
    [-0.03, 0.043, 0.15, 0.063, -0.004],
    [groundM + 0.02, 0.046, 0.182, 0.066, 0],
    [groundM + 0.012, 0.0455, 0.184, 0.066, 0],
  ]);
  const sole = along([
    [groundM + 0.022, 0.047, 0.187, 0.069, 0],
    [groundM + 0.006, 0.0485, 0.189, 0.071, 0],
    [groundM, 0.046, 0.18, 0.068, 0],
  ]);
  for (const geometry of [upper, sole]) taperToe(geometry);
  return [upper, sole];
}

/** Narrower at the heel and round at the toe, seen from above. */
function taperToe(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i += 1) {
    const z = position.getZ(i);
    const width = z > 0.09 ? 1.06 - ((z - 0.09) / 0.1) ** 2 * 0.3 : z < 0 ? 0.86 : mix(0.86, 1.06, z / 0.09);
    position.setX(i, position.getX(i) * width);
  }
  geometry.computeVertexNormals();
}

// ------------------------------------------------------------------------------ bags

/** On the back, straps not included; around the hip joints like the jacket. */
export function backpack(): THREE.BufferGeometry {
  return skin([[0.47, 0.06, 0.03, 0.035, -0.15], [0.455, 0.11, 0.05, 0.06, -0.15], [0.4, 0.132, 0.055, 0.075, -0.152], [0.25, 0.138, 0.055, 0.09, -0.155], [0.13, 0.134, 0.052, 0.088, -0.153], [0.09, 0.11, 0.04, 0.06, -0.15]], 14, 3.4);
}

/** A band laid over the jacket through points given as (across, height, front or back). */
export function strap(points: readonly (readonly [x: number, y: number, side: 1 | -1])[], widthM: number): THREE.BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const laid = points.map(([x, y, side]) => onJacket(x, y, side, 0.008));
  laid.forEach((at, i) => {
    const along = laid[Math.min(i + 1, laid.length - 1)]!.clone().sub(laid[Math.max(i - 1, 0)]!);
    const out = new THREE.Vector3(at.x * 0.6, 0, at.z).normalize();
    const across = along.cross(out).normalize().multiplyScalar(widthM / 2);
    position.push(...at.clone().add(across).toArray(), ...at.clone().sub(across).toArray());
    if (i > 0) for (const [a, b, c] of [[0, 1, 2], [1, 3, 2]] as const) index.push(i * 2 - 2 + a, i * 2 - 2 + b, i * 2 - 2 + c, i * 2 - 2 + a, i * 2 - 2 + c, i * 2 - 2 + b);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(position.flatMap((v, i) => (i % 3 === 0 ? [0] : i % 3 === 1 ? [v] : [])), 2));
  geometry.setIndex(index);
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** From one shoulder across the chest to the other hip and up the back again. */
export function crossStrap(): THREE.BufferGeometry {
  const line = (side: 1 | -1): (readonly [number, number, 1 | -1])[] => Array.from({ length: 9 }, (_, i) => [mix(0.1, -0.16, i / 8), mix(0.545, 0.02, i / 8), side] as const);
  return strap([...line(1).reverse(), ...line(-1)], 0.032);
}

/** The two straps of a backpack, down the front of the shoulders. */
export function shoulderStraps(): THREE.BufferGeometry[] {
  return [1, -1].map((s) => strap(Array.from({ length: 7 }, (_, i) => [s * mix(0.09, 0.125, i / 6), mix(0.545, 0.2, i / 6), 1] as const), 0.04));
}

/** A soft bag against the right hip, around the hip joints like the jacket. */
export function sideBag(): THREE.BufferGeometry {
  return skin([[0.075, 0.02, 0.1, 0.1], [0.065, 0.035, 0.125, 0.125], [-0.02, 0.045, 0.14, 0.14], [-0.1, 0.045, 0.135, 0.135], [-0.13, 0.03, 0.11, 0.11]], 12, 3).translate(-0.222, 0, -0.01);
}
