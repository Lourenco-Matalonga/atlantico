/**
 * Bodies made of soft tubes. A `SoftTube` is a sleeve of skin round a bent bone: give it
 * three joints and it rebuilds itself with a rounded knee or elbow, so nothing on the
 * surfer is a stack of cylinders. Also the parts that never bend: heads, hands and feet.
 */
import * as THREE from 'three';
import { fuse, painted, type Place } from './meshKit';

/** One ring of a sleeve: [along 0..1, half-width, half-depth to the front, half-depth to the back]. */
export type Ring = readonly [number, number, number, number];

const AROUND = 22;
const UP = new THREE.Vector3(0, 1, 0);

function ringAt(rings: readonly Ring[], f: number, out: [number, number, number]): void {
  let k = 0;
  while (k < rings.length - 2 && rings[k + 1]![0] < f) k += 1;
  const a = rings[k]!;
  const b = rings[k + 1]!;
  const t = THREE.MathUtils.smoothstep(f, a[0], b[0]);
  for (let i = 0; i < 3; i += 1) out[i] = a[i + 1]! + (b[i + 1]! - a[i + 1]!) * t;
}

/**
 * Skin over two bones. `front` says which way the kneecap (or the inside of the elbow) looks,
 * at either end, so forearms and torsos can twist.
 */
export class SoftTube {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private readonly position: THREE.BufferAttribute;
  private readonly normal: THREE.BufferAttribute;
  private readonly rows: number;
  private readonly shape: Float32Array;
  private readonly point = new THREE.Vector3();
  private readonly ahead = new THREE.Vector3();
  private readonly tangent = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly face = new THREE.Vector3();

  /** `bend` = share of the length the joint spreads over; `atlas` = [u0, v0, u1, v1] on the kit map. */
  constructor(rings: readonly Ring[], rows: number, atlas: readonly [number, number, number, number], material: THREE.Material, private readonly bend = 0.16) {
    this.rows = rows;
    this.shape = new Float32Array((rows + 1) * 3);
    const stride = AROUND + 1;
    const count = (rows + 1) * stride;
    const uv = new Float32Array(count * 2);
    const index: number[] = [];
    const size: [number, number, number] = [0, 0, 0];
    for (let j = 0; j <= rows; j += 1) {
      ringAt(rings, j / rows, size);
      this.shape.set(size, j * 3);
      for (let i = 0; i <= AROUND; i += 1) {
        uv[(j * stride + i) * 2] = atlas[0] + ((atlas[2] - atlas[0]) * i) / AROUND;
        uv[(j * stride + i) * 2 + 1] = atlas[1] + ((atlas[3] - atlas[1]) * j) / rows;
        if (j === rows || i === AROUND) continue;
        const a = j * stride + i;
        index.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
      }
    }
    const geometry = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('normal', this.normal);
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    // The surfer is always in frame, and the sleeve moves under its bounds.
    this.mesh.frustumCulled = false;
  }

  /** Position along a -> b -> c with the corner at `b` rounded off. */
  private spine(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, corner: number, f: number, out: THREE.Vector3): void {
    const lo = corner - this.bend;
    const hi = corner + this.bend;
    if (f <= lo) out.lerpVectors(a, b, f / corner);
    else if (f >= hi) out.lerpVectors(b, c, (f - corner) / (1 - corner));
    else {
      // Quadratic Bézier from one straight to the other, pulled back out toward the joint.
      const t = (f - lo) / (hi - lo);
      const ka = lo / corner;
      const kc = (hi - corner) / (1 - corner);
      const wa = (1 - t) * (1 - t);
      const wb = 2 * t * (1 - t);
      const wc = t * t;
      out.set(
        wa * (a.x + (b.x - a.x) * ka) + wb * b.x + wc * (b.x + (c.x - b.x) * kc),
        wa * (a.y + (b.y - a.y) * ka) + wb * b.y + wc * (b.y + (c.y - b.y) * kc),
        wa * (a.z + (b.z - a.z) * ka) + wb * b.z + wc * (b.z + (c.z - b.z) * kc),
      );
    }
  }

  set(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, frontA: THREE.Vector3, frontC: THREE.Vector3): void {
    const { point, ahead, tangent, side, face, shape, rows } = this;
    const upper = a.distanceTo(b);
    const corner = THREE.MathUtils.clamp(upper / Math.max(upper + b.distanceTo(c), 1e-5), 0.2, 0.8);
    const position = this.position.array as Float32Array;
    const normal = this.normal.array as Float32Array;
    let k = 0;
    for (let j = 0; j <= rows; j += 1) {
      const f = j / rows;
      this.spine(a, b, c, corner, f, point);
      this.spine(a, b, c, corner, Math.min(f + 0.02, 1), ahead);
      this.spine(a, b, c, corner, Math.max(f - 0.02, 0), tangent);
      tangent.subVectors(ahead, tangent).normalize();
      face.lerpVectors(frontA, frontC, THREE.MathUtils.smoothstep(f, 0.1, 0.9));
      face.addScaledVector(tangent, -face.dot(tangent));
      if (face.lengthSq() < 1e-8) face.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
      face.normalize();
      side.crossVectors(tangent, face);
      const wide = shape[j * 3]!;
      const fore = shape[j * 3 + 1]!;
      const aft = shape[j * 3 + 2]!;
      const lower = Math.max(j - 1, 0);
      const upperRow = Math.min(j + 1, rows);
      const grow = ((shape[upperRow * 3]! - shape[lower * 3]!) * rows) / Math.max((upperRow - lower) * (upper + b.distanceTo(c)), 1e-5);
      for (let i = 0; i <= AROUND; i += 1) {
        // The seam of the sleeve runs down the back.
        const angle = (i / AROUND) * Math.PI * 2 + Math.PI;
        const s = Math.sin(angle);
        const o = Math.cos(angle);
        const deep = o > 0 ? fore : aft;
        position[k] = point.x + side.x * s * wide + face.x * o * deep;
        position[k + 1] = point.y + side.y * s * wide + face.y * o * deep;
        position[k + 2] = point.z + side.z * s * wide + face.z * o * deep;
        const ns = s / Math.max(wide, 1e-3);
        const no = o / Math.max(deep, 1e-3);
        const n = 1 / Math.max(Math.hypot(ns, no), 1e-5);
        const nx = side.x * ns * n + face.x * no * n - tangent.x * grow;
        const ny = side.y * ns * n + face.y * no * n - tangent.y * grow;
        const nz = side.z * ns * n + face.z * no * n - tangent.z * grow;
        const l = 1 / Math.max(Math.hypot(nx, ny, nz), 1e-5);
        normal[k] = nx * l;
        normal[k + 1] = ny * l;
        normal[k + 2] = nz * l;
        k += 3;
      }
    }
    this.position.needsUpdate = true;
    this.normal.needsUpdate = true;
  }
}

// -------------------------------------------------------------------- anatomy

/** Hip to ankle: glute, quad, the knee, a calf that sits high and behind. */
export const LEG: readonly Ring[] = [
  [0, 0.02, 0.02, 0.02],
  [0.03, 0.082, 0.078, 0.108],
  [0.09, 0.1, 0.098, 0.138],
  [0.17, 0.101, 0.108, 0.116],
  [0.28, 0.091, 0.104, 0.086],
  [0.41, 0.071, 0.08, 0.064],
  [0.47, 0.063, 0.076, 0.056],
  [0.53, 0.061, 0.066, 0.058],
  [0.6, 0.063, 0.056, 0.079],
  [0.69, 0.066, 0.055, 0.09],
  [0.79, 0.055, 0.05, 0.068],
  [0.9, 0.042, 0.043, 0.047],
  [1, 0.043, 0.046, 0.05],
];

/** Shoulder to wrist: deltoid, biceps and triceps, forearm. */
export const ARM: readonly Ring[] = [
  [0, 0.02, 0.02, 0.02],
  [0.04, 0.054, 0.056, 0.056],
  [0.12, 0.071, 0.069, 0.068],
  [0.26, 0.056, 0.065, 0.062],
  [0.42, 0.045, 0.047, 0.052],
  [0.5, 0.044, 0.042, 0.048],
  [0.59, 0.052, 0.048, 0.047],
  [0.76, 0.039, 0.038, 0.037],
  [0.93, 0.029, 0.024, 0.024],
  [1, 0.031, 0.024, 0.024],
];

/** Crotch to the base of the neck. */
export const TRUNK: readonly Ring[] = [
  [0, 0.02, 0.02, 0.02],
  [0.04, 0.098, 0.083, 0.082],
  [0.11, 0.148, 0.106, 0.112],
  [0.22, 0.158, 0.106, 0.116],
  [0.4, 0.138, 0.1, 0.1],
  [0.58, 0.158, 0.118, 0.11],
  [0.74, 0.185, 0.13, 0.122],
  [0.86, 0.178, 0.108, 0.112],
  [0.94, 0.108, 0.076, 0.082],
  [1, 0.062, 0.062, 0.062],
];

/** Impact vest: foam panels over the ribs, open at the neck and the waist. */
export const VEST: readonly Ring[] = [
  [0, 0.15, 0.114, 0.12],
  [0.05, 0.173, 0.138, 0.142],
  [0.3, 0.171, 0.142, 0.14],
  [0.6, 0.2, 0.158, 0.152],
  [0.82, 0.203, 0.15, 0.15],
  [0.93, 0.178, 0.12, 0.132],
  [1, 0.12, 0.088, 0.1],
];

/** Vertex-coloured loft for parts that never bend. `centre` drifts the rings off the axis. */
export function loft(sections: readonly { at: readonly [number, number, number]; wide: number; tall: number; color: string; square?: number }[], around: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const tint = new THREE.Color();
  // Sections are ellipses (or squircles) across +x.
  for (const { at, wide, tall, color, square = 1 } of sections) {
    tint.set(color);
    for (let i = 0; i < around; i += 1) {
      const a = (i / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      positions.push(at[0], at[1] + Math.sign(s) * Math.abs(s) ** square * tall, at[2] + Math.sign(c) * Math.abs(c) ** square * wide);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  const last = sections.length - 1;
  for (let j = 0; j < last; j += 1) {
    for (let i = 0; i < around; i += 1) {
      const a = j * around + i;
      const b = j * around + ((i + 1) % around);
      index.push(a, a + around, b, b, a + around, b + around);
    }
  }
  for (const [ring, flip] of [[0, false], [last, true]] as const) {
    const { at, color } = sections[ring]!;
    const hub = positions.length / 3;
    positions.push(...at);
    tint.set(color);
    colors.push(tint.r, tint.g, tint.b);
    for (let i = 0; i < around; i += 1) {
      const a = ring * around + i;
      const b = ring * around + ((i + 1) % around);
      if (flip) index.push(hub, b, a);
      else index.push(hub, a, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const solid = geometry.toNonIndexed();
  geometry.dispose();
  // Paint stops at a line instead of bleeding into the next section.
  const paint = solid.getAttribute('color');
  for (let i = 0; i < last * around * 6; i += 1) {
    tint.set(sections[Math.floor(i / (around * 6))]!.color);
    paint.setXYZ(i, tint.r, tint.g, tint.b);
  }
  return solid;
}

/** Move a finished part without repainting it. */
export function moved(geometry: THREE.BufferGeometry, place: Place): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...(place.at ?? [0, 0, 0])),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...(place.turn ?? [0, 0, 0]))),
    new THREE.Vector3(...(place.scale ?? [1, 1, 1])),
  );
  return geometry.applyMatrix4(m);
}

const SKIN = '#c48a63';
const HAIR = '#2b1d13';

/** Origin at the base of the skull, +y up, +z out of the face. */
export function headGeometry(helmet: string, trim: string): THREE.BufferGeometry {
  const skull = new THREE.SphereGeometry(1, 28, 22);
  const pos = skull.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Narrow the jaw, flatten the face, push out chin and brow.
    const jaw = 1 - 0.3 * Math.max(-y, 0) ** 1.4;
    const front = z > 0 ? 0.9 + 0.1 * Math.max(-y, 0) : 1.06 - 0.2 * Math.max(-y, 0);
    const chin = z > 0 ? 0.13 * Math.exp(-(((y + 0.82) / 0.2) ** 2)) : 0;
    const brow = z > 0.4 ? 0.05 * Math.exp(-(((y - 0.18) / 0.12) ** 2)) : 0;
    const socket = z > 0.4 ? -0.1 * Math.exp(-(((Math.abs(x) - 0.34) / 0.16) ** 2) - ((y - 0.02) / 0.12) ** 2) : 0;
    pos.setXYZ(i, x * 0.094 * jaw, y * 0.128, (z * front + chin + brow + socket) * 0.108);
  }
  skull.computeVertexNormals();
  const shell = new THREE.SphereGeometry(0.128, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  return fuse([
    painted(skull, SKIN, { at: [0, 0.11, 0.012] }),
    // Nose, lips, ears, eyes: small, but they turn a ball into somebody.
    painted(new THREE.ConeGeometry(0.017, 0.05, 8), SKIN, { at: [0, 0.103, 0.118], turn: [-0.35, 0, 0], scale: [0.85, 1, 1] }),
    painted(new THREE.SphereGeometry(0.02, 10, 8), '#a8604e', { at: [0, 0.056, 0.106], scale: [1.25, 0.42, 0.5] }),
    ...[-1, 1].flatMap((s) => [
      painted(new THREE.SphereGeometry(0.0125, 10, 8), '#f4efe8', { at: [s * 0.033, 0.114, 0.1] }),
      painted(new THREE.SphereGeometry(0.0072, 8, 6), '#22170f', { at: [s * 0.033, 0.114, 0.109] }),
      painted(new THREE.CapsuleGeometry(0.005, 0.03, 3, 6), HAIR, { at: [s * 0.034, 0.135, 0.108], turn: [0, 0, Math.PI / 2 - s * 0.12] }),
    ]),
    // Hair wet against the neck.
    painted(new THREE.SphereGeometry(0.1, 16, 12), HAIR, { at: [0, 0.07, -0.035], scale: [0.94, 1.05, 0.86] }),
    // Helmet: shell, rolled rim, ear guards, vents, chin strap.
    painted(shell, helmet, { at: [0, 0.128, 0.0], turn: [-0.2, 0, 0], scale: [0.93, 1.02, 1.08] }),
    painted(new THREE.TorusGeometry(0.1235, 0.0085, 8, 36), trim, { at: [0, 0.107, -0.002], turn: [Math.PI / 2 - 0.2, 0, 0], scale: [0.945, 1.085, 1] }),
    ...[-1, 1].flatMap((s) => [
      painted(new THREE.SphereGeometry(0.05, 14, 10), helmet, { at: [s * 0.1, 0.075, -0.012], scale: [0.42, 1.12, 0.95] }),
      painted(new THREE.CapsuleGeometry(0.0055, 0.07, 3, 6), '#15181d', { at: [s * 0.071, 0.034, 0.03], turn: [0.7, 0, s * 0.5] }),
      painted(new THREE.CapsuleGeometry(0.007, 0.055, 3, 6), '#101216', { at: [s * 0.036, 0.246, 0.012], turn: [Math.PI / 2 - 0.15, 0, 0] }),
    ]),
    painted(new THREE.SphereGeometry(0.128, 24, 4, Math.PI * 1.5 - 0.17, 0.34, 0.12, 1.3), trim, { at: [0, 0.1295, 0], turn: [-0.2, 0, 0], scale: [0.94, 1.03, 1.09] }),
    painted(new THREE.CylinderGeometry(0.05, 0.062, 0.12, 14), '#14171d', { at: [0, -0.02, -0.008] }),
  ]);
}

/** Origin at the wrist, fingers along +y, palm toward +z, thumb toward +x. */
export function handGeometry(color: string, curl: number): THREE.BufferGeometry {
  const parts = [
    painted(new THREE.SphereGeometry(0.04, 14, 10), color, { at: [0, 0.046, 0], scale: [0.98, 1.3, 0.46] }),
    painted(new THREE.CapsuleGeometry(0.0115, 0.036, 4, 8), color, { at: [0.041, 0.05, 0.012], turn: [0.2, 0, -0.62] }),
  ];
  const digits = [
    [0.027, 0.034, 0.05],
    [0.0095, 0.04, 0.02],
    [-0.0085, 0.037, -0.02],
    [-0.0255, 0.028, -0.07],
  ] as const;
  for (const [x, length, splay] of digits) {
    const first = curl * 0.55;
    const kx = x + Math.sin(-splay) * -length * 0.4;
    parts.push(painted(new THREE.CapsuleGeometry(0.0098, length * 0.8, 4, 8), color, { at: [kx, 0.092 + (length / 2) * Math.cos(first), (length / 2) * Math.sin(first)], turn: [first, 0, -splay] }));
    const y = 0.094 + length * Math.cos(first);
    const z = length * Math.sin(first);
    parts.push(painted(new THREE.CapsuleGeometry(0.0088, length * 0.7, 4, 8), color, { at: [kx + splay * length * 0.6, y + (length / 2) * Math.cos(curl * 1.5), z + (length / 2) * Math.sin(curl * 1.5)], turn: [curl * 1.5, 0, -splay] }));
  }
  return fuse(parts);
}

/** Neoprene boot. Origin at the sole under the ankle, toes toward +z. */
export function footGeometry(color: string, sole: string): THREE.BufferGeometry {
  // Lofts run along +x: build it that way, then turn the toes to +z.
  const boot = loft(
    [
      { at: [-0.074, 0.036, 0], wide: 0.02, tall: 0.024, color },
      { at: [-0.062, 0.042, 0], wide: 0.034, tall: 0.041, color },
      { at: [-0.03, 0.052, 0], wide: 0.039, tall: 0.052, color },
      { at: [0.01, 0.052, 0], wide: 0.04, tall: 0.051, color },
      { at: [0.055, 0.038, 0], wide: 0.043, tall: 0.036, color },
      { at: [0.11, 0.028, 0.003], wide: 0.05, tall: 0.026, color },
      { at: [0.152, 0.023, 0.005], wide: 0.047, tall: 0.021, color },
      { at: [0.178, 0.02, 0.006], wide: 0.034, tall: 0.016, color },
      { at: [0.187, 0.018, 0.006], wide: 0.014, tall: 0.009, color },
    ],
    16,
  );
  return moved(
    fuse([
      boot,
      painted(new THREE.CylinderGeometry(0.043, 0.041, 0.075, 16), color, { at: [-0.018, 0.098, 0] }),
      painted(new THREE.CapsuleGeometry(0.043, 0.15, 3, 14), sole, { at: [0.055, 0.008, 0.002], turn: [0, 0, Math.PI / 2], scale: [1, 1, 1.04] }).scale(1, 0.24, 1),
    ]),
    { turn: [0, -Math.PI / 2, 0] },
  );
}

/** Freeze a posed sleeve into a painted part, for figures that are built once. */
export function frozenTube(rings: readonly Ring[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, front: THREE.Vector3, color: string): THREE.BufferGeometry {
  const material = new THREE.MeshBasicMaterial();
  const tube = new SoftTube(rings, 18, [0, 0, 1, 1], material);
  tube.set(a, b, c, front, front);
  material.dispose();
  return painted(tube.mesh.geometry, color);
}

/** Orientation that sends +y along `along` and +z toward `front`. */
export function aim(object: THREE.Object3D, along: THREE.Vector3, front: THREE.Vector3): void {
  AIM_Y.copy(along).normalize();
  AIM_Z.copy(front).addScaledVector(AIM_Y, -front.dot(AIM_Y));
  if (AIM_Z.lengthSq() < 1e-8) AIM_Z.copy(Math.abs(AIM_Y.y) < 0.9 ? UP : FORWARD).addScaledVector(AIM_Y, -(Math.abs(AIM_Y.y) < 0.9 ? AIM_Y.y : AIM_Y.x));
  AIM_Z.normalize();
  AIM_X.crossVectors(AIM_Y, AIM_Z);
  object.quaternion.setFromRotationMatrix(AIM_M.makeBasis(AIM_X, AIM_Y, AIM_Z));
}
const FORWARD = new THREE.Vector3(1, 0, 0);
const AIM_X = new THREE.Vector3();
const AIM_Y = new THREE.Vector3();
const AIM_Z = new THREE.Vector3();
const AIM_M = new THREE.Matrix4();
