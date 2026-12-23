/**
 * Bodies made of soft tubes. A `SoftTube` is a sleeve of skin round a bent bone using
 * parallel-transport framing so seams NEVER twist or corkscrew across the torso or limbs.
 * Also the parts that never bend: helmeted head, gloved hand and surf boot.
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
 * Skin over two bones using parallel-transport framing so UV seams stay cleanly aligned
 * along the spine/limb without corkscrewing across the torso or vest.
 */
export class SoftTube {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private readonly position: THREE.BufferAttribute;
  private readonly normal: THREE.BufferAttribute;
  private readonly rows: number;
  private readonly shape: Float32Array;
  private readonly spinePts: Float32Array;
  private readonly tangents: Float32Array;
  private readonly transported: Float32Array;
  private readonly point = new THREE.Vector3();
  private readonly ahead = new THREE.Vector3();
  private readonly tangent = new THREE.Vector3();
  private readonly prevTan = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly face = new THREE.Vector3();
  private readonly endTarget = new THREE.Vector3();
  private readonly rot = new THREE.Quaternion();

  /** `bend` = share of the length the joint spreads over; `atlas` = [u0, v0, u1, v1] on the kit map. */
  constructor(
    rings: readonly Ring[],
    rows: number,
    atlas: readonly [number, number, number, number],
    material: THREE.Material,
    private readonly bend = 0.16,
  ) {
    this.rows = rows;
    this.shape = new Float32Array((rows + 1) * 3);
    this.spinePts = new Float32Array((rows + 1) * 3);
    this.tangents = new Float32Array((rows + 1) * 3);
    this.transported = new Float32Array((rows + 1) * 3);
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
    this.mesh.frustumCulled = false;
  }

  /** Position along a -> b -> c with the corner at `b` rounded off. */
  private spine(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, corner: number, f: number, out: THREE.Vector3): void {
    const lo = corner - this.bend;
    const hi = corner + this.bend;
    if (f <= lo) out.lerpVectors(a, b, f / corner);
    else if (f >= hi) out.lerpVectors(b, c, (f - corner) / (1 - corner));
    else {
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
    const { point, ahead, tangent, prevTan, side, face, endTarget, rot, shape, spinePts, tangents, transported, rows } = this;
    const upper = a.distanceTo(b);
    const totalLen = Math.max(upper + b.distanceTo(c), 1e-5);
    const corner = THREE.MathUtils.clamp(upper / totalLen, 0.2, 0.8);

    // Pass 1: evaluate spine points, tangents, and rotation-minimizing parallel-transport frame.
    for (let j = 0; j <= rows; j += 1) {
      const f = j / rows;
      this.spine(a, b, c, corner, f, point);
      this.spine(a, b, c, corner, Math.min(f + 0.02, 1), ahead);
      this.spine(a, b, c, corner, Math.max(f - 0.02, 0), tangent);
      tangent.subVectors(ahead, tangent);
      if (tangent.lengthSq() < 1e-10) tangent.set(0, 1, 0);
      else tangent.normalize();
      spinePts[j * 3] = point.x;
      spinePts[j * 3 + 1] = point.y;
      spinePts[j * 3 + 2] = point.z;
      tangents[j * 3] = tangent.x;
      tangents[j * 3 + 1] = tangent.y;
      tangents[j * 3 + 2] = tangent.z;

      if (j === 0) {
        face.copy(frontA).addScaledVector(tangent, -frontA.dot(tangent));
        if (face.lengthSq() < 1e-8) {
          face.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
          if (face.lengthSq() < 1e-8) face.set(1, 0, 0).addScaledVector(tangent, -tangent.x);
        }
        face.normalize();
      } else {
        rot.setFromUnitVectors(prevTan, tangent);
        face.applyQuaternion(rot);
        face.addScaledVector(tangent, -face.dot(tangent));
        if (face.lengthSq() > 1e-10) face.normalize();
      }
      prevTan.copy(tangent);
      transported[j * 3] = face.x;
      transported[j * 3 + 1] = face.y;
      transported[j * 3 + 2] = face.z;
    }

    // Compute smooth, bounded twist from transported end frame to frontC (prevents corkscrew seams).
    endTarget.copy(frontC).addScaledVector(prevTan, -frontC.dot(prevTan));
    let twistAngle = 0;
    if (endTarget.lengthSq() > 1e-8) {
      endTarget.normalize();
      side.crossVectors(prevTan, face);
      const cosA = THREE.MathUtils.clamp(face.dot(endTarget), -1, 1);
      const sinA = side.dot(endTarget);
      twistAngle = THREE.MathUtils.clamp(Math.atan2(sinA, cosA), -0.62, 0.62);
    }

    // Pass 2: build rings around the parallel-transported + smoothly twisted frame.
    const position = this.position.array as Float32Array;
    const normal = this.normal.array as Float32Array;
    let k = 0;
    for (let j = 0; j <= rows; j += 1) {
      const f = j / rows;
      point.set(spinePts[j * 3]!, spinePts[j * 3 + 1]!, spinePts[j * 3 + 2]!);
      tangent.set(tangents[j * 3]!, tangents[j * 3 + 1]!, tangents[j * 3 + 2]!);
      face.set(transported[j * 3]!, transported[j * 3 + 1]!, transported[j * 3 + 2]!);
      side.crossVectors(tangent, face);
      if (Math.abs(twistAngle) > 1e-4) {
        const theta = twistAngle * THREE.MathUtils.smoothstep(f, 0.08, 0.92);
        const ct = Math.cos(theta);
        const st = Math.sin(theta);
        const fx = face.x * ct + side.x * st;
        const fy = face.y * ct + side.y * st;
        const fz = face.z * ct + side.z * st;
        face.set(fx, fy, fz).normalize();
        side.crossVectors(tangent, face);
      }

      const wide = shape[j * 3]!;
      const fore = shape[j * 3 + 1]!;
      const aft = shape[j * 3 + 2]!;
      const lower = Math.max(j - 1, 0);
      const upperRow = Math.min(j + 1, rows);
      const grow = ((shape[upperRow * 3]! - shape[lower * 3]!) * rows) / Math.max((upperRow - lower) * totalLen, 1e-5);
      for (let i = 0; i <= AROUND; i += 1) {
        // The seam runs cleanly straight down the spine/back centerline.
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

/** Hip to ankle: athletic winter wetsuit legs. */
export const LEG: readonly Ring[] = [
  [0, 0.02, 0.02, 0.02],
  [0.03, 0.08, 0.076, 0.104],
  [0.09, 0.096, 0.094, 0.132],
  [0.17, 0.098, 0.104, 0.112],
  [0.28, 0.088, 0.1, 0.084],
  [0.41, 0.068, 0.077, 0.062],
  [0.47, 0.061, 0.073, 0.055],
  [0.53, 0.059, 0.064, 0.056],
  [0.6, 0.061, 0.055, 0.076],
  [0.69, 0.064, 0.054, 0.086],
  [0.79, 0.053, 0.049, 0.066],
  [0.9, 0.041, 0.042, 0.046],
  [1, 0.042, 0.045, 0.049],
];

/** Shoulder to wrist: deltoid, biceps/triceps, streamlined forearm in 5/4mm neoprene. */
export const ARM: readonly Ring[] = [
  [0, 0.02, 0.02, 0.02],
  [0.04, 0.053, 0.054, 0.054],
  [0.12, 0.069, 0.067, 0.066],
  [0.26, 0.055, 0.063, 0.06],
  [0.42, 0.044, 0.046, 0.05],
  [0.5, 0.043, 0.041, 0.046],
  [0.59, 0.05, 0.046, 0.045],
  [0.76, 0.038, 0.036, 0.035],
  [0.93, 0.028, 0.023, 0.023],
  [1, 0.03, 0.023, 0.023],
];

/** Crotch to the base of the neck. */
export const TRUNK: readonly Ring[] = [
  [0, 0.02, 0.02, 0.02],
  [0.04, 0.096, 0.082, 0.08],
  [0.11, 0.146, 0.105, 0.11],
  [0.22, 0.155, 0.105, 0.114],
  [0.4, 0.136, 0.099, 0.099],
  [0.58, 0.156, 0.116, 0.108],
  [0.74, 0.184, 0.128, 0.12],
  [0.86, 0.176, 0.106, 0.11],
  [0.94, 0.106, 0.075, 0.08],
  [1, 0.062, 0.062, 0.062],
];

/** Low-profile stealth CO2 inflation vest: fitted snug over the ribs. */
export const VEST: readonly Ring[] = [
  [0, 0.146, 0.11, 0.114],
  [0.08, 0.162, 0.124, 0.126],
  [0.32, 0.16, 0.126, 0.125],
  [0.62, 0.186, 0.139, 0.135],
  [0.84, 0.188, 0.132, 0.132],
  [0.94, 0.156, 0.106, 0.114],
  [1, 0.114, 0.084, 0.094],
];

/** Vertex-coloured loft for parts that never bend. */
export function loft(sections: readonly { at: readonly [number, number, number]; wide: number; tall: number; color: string; square?: number }[], around: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const tint = new THREE.Color();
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

export const SKIN = '#ba8562';
const BROW = '#2a1d14';

const HOOD = '#14181d';
const TRIM = '#20262d';

/** Radii of the helmet shell: across, up, along. */
const SHELL = [0.119, 0.13, 0.138] as const;

/** How far down the shell comes on this side of the head, radians from the crown: clear of the brow, over the ears, low at the nape. */
function shellEdge(round: number): number {
  const front = Math.cos(round);
  return 1.86 - 0.62 * Math.max(front, 0) ** 1.5 + 0.14 * Math.max(-front, 0);
}

/** `round` 0 = the face, π/2 = the wearer's left ear; `down` 0 = the crown, 1 = the rim. */
function onShell(round: number, down: number, swell = 1): THREE.Vector3 {
  const a = down * shellEdge(round);
  const out = Math.sin(a);
  // Fuller at the back than at the brow, as a skull is.
  const back = 1 + 0.07 * Math.max(-Math.cos(round), 0) * out;
  return new THREE.Vector3(Math.sin(round) * out * SHELL[0], Math.cos(a) * SHELL[1], Math.cos(round) * out * SHELL[2] * back).multiplyScalar(swell);
}

/** The hard shell with its racing stripe over the top, front to back. */
function shellGeometry(shell: string, stripe: string): THREE.BufferGeometry {
  const around = 40;
  const rows = 14;
  const dome = new THREE.PlaneGeometry(1, 1, around, rows);
  const pos = dome.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const at = onShell((pos.getX(i) + 0.5) * Math.PI * 2, 0.5 - pos.getY(i));
    pos.setXYZ(i, at.x, at.y, at.z);
  }
  dome.computeVertexNormals();
  const solid = painted(dome, shell);
  // Faceted normals along the seam and at the pole would catch the light: a shell knows its own normals.
  const at = solid.getAttribute('position');
  const normal = solid.getAttribute('normal');
  const color = solid.getAttribute('color');
  const n = new THREE.Vector3();
  const tint = new THREE.Color(stripe);
  for (let i = 0; i < at.count; i += 1) {
    n.set(at.getX(i) / SHELL[0] ** 2, at.getY(i) / SHELL[1] ** 2, at.getZ(i) / SHELL[2] ** 2).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  for (let i = 0; i < at.count; i += 3) {
    const middle = Math.abs(at.getX(i) + at.getX(i + 1) + at.getX(i + 2)) / 3;
    if (middle > 0.027) continue;
    for (let k = i; k < i + 3; k += 1) color.setXYZ(k, tint.r, tint.g, tint.b);
  }
  return solid;
}

/**
 * A big-wave helmet over a winter hood: hard two-tone shell, dark rim, ear pads and vents, with the face
 * and the strap below it. Even as a dozen pixels it is a person with a helmet on, not a ball.
 * Origin at the base of the skull, +y up, +z out of the face.
 */
export function headGeometry(shell: string, stripe: string): THREE.BufferGeometry {
  const skull = new THREE.SphereGeometry(1, 24, 20);
  const pos = skull.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const jaw = 1 - 0.3 * Math.max(-y, 0) ** 1.4;
    const front = z > 0 ? 0.9 + 0.09 * Math.max(-y, 0) : 1.04 - 0.18 * Math.max(-y, 0);
    const chin = z > 0 ? 0.12 * Math.exp(-(((y + 0.82) / 0.2) ** 2)) : 0;
    const brow = z > 0.4 ? 0.045 * Math.exp(-(((y - 0.18) / 0.12) ** 2)) : 0;
    const socket = z > 0.4 ? -0.09 * Math.exp(-(((Math.abs(x) - 0.34) / 0.16) ** 2) - ((y - 0.02) / 0.12) ** 2) : 0;
    pos.setXYZ(i, x * 0.092 * jaw, y * 0.124, (z * front + chin + brow + socket) * 0.106);
  }
  skull.computeVertexNormals();

  // Neoprene from the crown down to the collar, open at the face.
  const hood = new THREE.SphereGeometry(1, 26, 20);
  const cloth = hood.getAttribute('position');
  for (let i = 0; i < cloth.count; i += 1) {
    const x = cloth.getX(i);
    const y = cloth.getY(i);
    const z = cloth.getZ(i);
    const face = z > 0.52 && y > -0.45 && y < 0.56 && Math.abs(x) < 0.62 ? 0.72 : 1;
    cloth.setXYZ(i, x * 0.101 * (1 - 0.2 * Math.max(-y, 0)), y * 0.13, z * 0.114 * (z < -0.2 ? 1.04 : 1) * face);
  }
  hood.computeVertexNormals();

  const helmet: Place = { at: [0, 0.128, -0.004], turn: [-0.06, 0, 0] };
  const rim = new THREE.CatmullRomCurve3(Array.from({ length: 28 }, (_, i) => onShell((i / 28) * Math.PI * 2, 1, 1.004)), true);
  const vent = (round: number, down: number): THREE.BufferGeometry => {
    const at = onShell(round, down, 0.992);
    const slot = new THREE.Object3D();
    slot.position.copy(at);
    slot.lookAt(at.clone().multiplyScalar(2));
    slot.scale.set(0.8, 1.7, 0.35);
    slot.updateMatrix();
    return new THREE.SphereGeometry(0.0115, 10, 8).applyMatrix4(slot.matrix);
  };
  const over = [
    shellGeometry(shell, stripe),
    painted(new THREE.TubeGeometry(rim, 64, 0.0075, 7, true), TRIM),
    ...[0.62, 1.12, 2.1, 2.55].flatMap((round) => [painted(vent(round, 0.52), TRIM), painted(vent(-round, 0.52), TRIM)]),
    ...[-1, 1].map((s) => painted(new THREE.CylinderGeometry(0.03, 0.034, 0.016, 18), TRIM, { at: [s * 0.111, -0.022, 0], turn: [0, 0, (s * Math.PI) / 2] })),
    // A stub of a peak, enough to give the head a front.
    painted(new THREE.SphereGeometry(0.112, 20, 5, Math.PI * 0.2, Math.PI * 0.6, 1.02, 0.24), TRIM, { at: [0, -0.02, 0.022], scale: [0.92, 1, 1.24] }),
  ].map((part) => moved(part, helmet));

  return fuse([
    painted(skull, SKIN, { at: [0, 0.11, 0.014] }),
    painted(new THREE.ConeGeometry(0.015, 0.044, 8), SKIN, { at: [0, 0.103, 0.117], turn: [-0.35, 0, 0], scale: [0.85, 1, 1] }),
    painted(new THREE.SphereGeometry(0.018, 10, 8), '#9b5c4c', { at: [0, 0.058, 0.106], scale: [1.2, 0.38, 0.45] }),
    ...[-1, 1].flatMap((s) => [
      painted(new THREE.SphereGeometry(0.011, 10, 8), '#ebe6de', { at: [s * 0.032, 0.114, 0.099] }),
      painted(new THREE.SphereGeometry(0.0068, 8, 6), '#1b140f', { at: [s * 0.032, 0.114, 0.107] }),
      painted(new THREE.CapsuleGeometry(0.0046, 0.028, 3, 6), BROW, { at: [s * 0.033, 0.133, 0.106], turn: [0, 0, Math.PI / 2 - s * 0.12] }),
      // Straps from in front of the ears to under the chin.
      painted(new THREE.CapsuleGeometry(0.006, 0.09, 3, 6), TRIM, { at: [s * 0.068, 0.035, 0.05], turn: [0.35, 0, s * -0.5] }),
    ]),
    painted(hood, HOOD, { at: [0, 0.112, -0.004] }),
    painted(new THREE.TorusGeometry(0.078, 0.01, 8, 28), HOOD, { at: [0, 0.1, 0.07], scale: [0.92, 1.12, 0.7] }),
    painted(new THREE.CylinderGeometry(0.066, 0.078, 0.135, 18), HOOD, { at: [0, -0.01, -0.008] }),
    ...over,
  ]);
}

/**
 * Streamlined sculpted 3mm neoprene gloved hand.
 * Origin at the wrist, fingers along +y, palm toward +z, thumb toward +x.
 */
export function handGeometry(color: string, curl: number): THREE.BufferGeometry {
  const palm = loft(
    [
      { at: [0, 0.0, 0], wide: 0.029, tall: 0.021, color, square: 0.85 },
      { at: [0.022, 0, 0], wide: 0.035, tall: 0.019, color, square: 0.82 },
      { at: [0.056, 0, 0.002], wide: 0.04, tall: 0.016, color, square: 0.8 },
      { at: [0.088, 0, 0.004], wide: 0.038, tall: 0.013, color, square: 0.82 },
    ],
    14,
  );
  // Turn loft (+x) to run along +y with flat palm toward +z.
  const sculptedPalm = moved(palm, { turn: [0, 0, Math.PI / 2] });
  const parts: THREE.BufferGeometry[] = [
    sculptedPalm,
    // Tapered thumb hugging closer to the palm.
    painted(new THREE.CapsuleGeometry(0.009, 0.032, 4, 8), color, { at: [0.036, 0.048, 0.012], turn: [0.24, 0, -0.46], scale: [0.95, 1, 0.88] }),
    painted(new THREE.CapsuleGeometry(0.0072, 0.02, 4, 8), color, { at: [0.051, 0.074, 0.02], turn: [0.4, 0, -0.25], scale: [0.9, 1, 0.85] }),
  ];
  // Sleek, closely aligned fingers (no bloated splayed sausages).
  const digits = [
    [0.024, 0.033, 0.018],
    [0.0085, 0.039, 0.006],
    [-0.0075, 0.036, -0.008],
    [-0.022, 0.027, -0.022],
  ] as const;
  for (const [x, length, splay] of digits) {
    const first = curl * 0.52;
    const kx = x + Math.sin(-splay) * -length * 0.25;
    parts.push(
      painted(new THREE.CapsuleGeometry(0.0072, length * 0.78, 4, 8), color, {
        at: [kx, 0.088 + (length / 2) * Math.cos(first), 0.004 + (length / 2) * Math.sin(first)],
        turn: [first, 0, -splay],
        scale: [0.95, 1, 0.86],
      }),
    );
    const y = 0.09 + length * Math.cos(first);
    const z = 0.004 + length * Math.sin(first);
    parts.push(
      painted(new THREE.CapsuleGeometry(0.0058, length * 0.68, 4, 8), color, {
        at: [kx + splay * length * 0.35, y + (length / 2) * Math.cos(curl * 1.35), z + (length / 2) * Math.sin(curl * 1.35)],
        turn: [curl * 1.35, 0, -splay],
        scale: [0.92, 1, 0.84],
      }),
    );
  }
  return fuse(parts);
}

/** Neoprene boot. Origin at the sole under the ankle, toes toward +z. */
export function footGeometry(color: string, sole: string): THREE.BufferGeometry {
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
