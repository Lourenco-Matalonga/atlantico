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
  [0.41, 0.068, 0.079, 0.062],
  [0.47, 0.062, 0.079, 0.055],
  [0.53, 0.06, 0.07, 0.056],
  [0.6, 0.061, 0.055, 0.076],
  [0.69, 0.064, 0.054, 0.086],
  [0.79, 0.053, 0.049, 0.066],
  [0.9, 0.041, 0.042, 0.046],
  [1, 0.042, 0.045, 0.049],
];

/** Shoulder to wrist: deltoid, biceps/triceps, streamlined forearm in 5/4mm neoprene. */
export const ARM: readonly Ring[] = [
  [0, 0.02, 0.02, 0.02],
  [0.04, 0.05, 0.052, 0.052],
  [0.13, 0.064, 0.063, 0.062],
  [0.27, 0.055, 0.061, 0.058],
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
  [0, 0.143, 0.107, 0.112],
  [0.08, 0.157, 0.118, 0.12],
  [0.32, 0.152, 0.117, 0.116],
  [0.62, 0.177, 0.129, 0.127],
  [0.84, 0.182, 0.123, 0.125],
  [0.94, 0.152, 0.099, 0.109],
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

export const SKIN = '#b18469';
const HOOD = '#14181d';
const TRIM = '#1b2027';

type Row = readonly [height: number, wide: number, front: number, back: number];

/** Chin to crown, metres above the base of the skull: half-width, and depth to the face and to the back of the head. */
const SKULL: readonly Row[] = [
  [-0.012, 0.012, 0.05, 0.0],
  [-0.004, 0.033, 0.076, 0.012],
  [0.01, 0.045, 0.087, 0.032],
  [0.026, 0.053, 0.086, 0.05],
  [0.04, 0.0585, 0.0885, 0.062],
  [0.052, 0.0625, 0.0855, 0.07],
  [0.072, 0.0675, 0.0865, 0.079],
  [0.098, 0.0725, 0.0875, 0.089],
  [0.12, 0.0735, 0.083, 0.095],
  [0.142, 0.0745, 0.0895, 0.098],
  [0.172, 0.0735, 0.087, 0.099],
  [0.202, 0.065, 0.072, 0.089],
  [0.224, 0.046, 0.05, 0.064],
  [0.237, 0.016, 0.018, 0.024],
];

/** `round` 0 = the face, π/2 = the wearer's left ear. */
function onSkull(round: number, height: number, swell: number, out: THREE.Vector3): THREE.Vector3 {
  let k = 0;
  while (k < SKULL.length - 2 && SKULL[k + 1]![0] < height) k += 1;
  const a = SKULL[k]!;
  const b = SKULL[k + 1]!;
  const t = THREE.MathUtils.smoothstep(height, a[0], b[0]);
  const at = (i: 1 | 2 | 3): number => a[i] + (b[i] - a[i]) * t + swell;
  const s = Math.sin(round);
  const c = Math.cos(round);
  // Squarer than an ellipse: a head has temples and a jaw, and a flat side for the ear.
  return out.set(Math.sign(s) * Math.abs(s) ** 0.86 * at(1), height, Math.sign(c) * Math.abs(c) ** 0.9 * (c > 0 ? at(2) : at(3)));
}

/** A sheet over the head, `across` columns by `down` rows; `at` runs 0..1 both ways. Counter-clockwise from outside. */
function sheet(across: number, down: number, at: (u: number, v: number, out: THREE.Vector3) => THREE.Vector3): THREE.BufferGeometry {
  const grid = new THREE.PlaneGeometry(1, 1, across, down);
  const pos = grid.getAttribute('position');
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    at(pos.getX(i) + 0.5, 0.5 - pos.getY(i), p);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  grid.computeVertexNormals();
  return grid;
}

/** The opening of the hood: how far round from the nose the face shows, at each height. */
function faceEdge(height: number): number {
  const t = THREE.MathUtils.clamp((height - 0.004) / 0.156, 0, 1);
  return 0.2 + 0.78 * Math.sin(Math.PI * Math.min(0.18 + 0.72 * t, 1)) ** 0.7;
}

/** Middle of the helmet over the base of the skull, and its half-sizes: across, up, to the brow, to the back. */
const CROWN = 0.128;
const SHELL = { wide: 0.095, tall: 0.127, front: 0.113, back: 0.121 } as const;
const SQUARE = 2.45;
/** Furthest the shell reaches down the side of the head, radians from the top. */
const SIDE = 1.22;

/** `tilt`: over to one ear, `run`: front (+) to back (−) over the crown. */
function onHelmet(tilt: number, run: number, swell: number, out: THREE.Vector3): THREE.Vector3 {
  const x = Math.sin(tilt);
  const y = Math.cos(tilt) * Math.cos(run);
  const z = Math.cos(tilt) * Math.sin(run);
  const deep = z > 0 ? SHELL.front : SHELL.back;
  const r = (Math.abs(x / SHELL.wide) ** SQUARE + Math.abs(y / SHELL.tall) ** SQUARE + Math.abs(z / deep) ** SQUARE) ** (-1 / SQUARE);
  return out.set(x * r, y * r, z * r).multiplyScalar(swell);
}

/** Level across the brow, down in front of the ears and lowest at the nape. */
const brim = (tilt: number): number => 1.2 + 0.5 * THREE.MathUtils.smoothstep(Math.abs(tilt), 0.5, 1.15);
const nape = (tilt: number): number => -1.98 + 0.12 * THREE.MathUtils.smoothstep(Math.abs(tilt), 0.3, 1.1);

/** A lengthwise panel of the shell between two tilts. Panels meet edge to edge, so the paint lines are as sharp as masking tape. */
function panel(from: number, to: number, color: string, columns: number, swell = 1): THREE.BufferGeometry {
  return painted(
    sheet(columns, 26, (u, v, out) => {
      const tilt = from + (to - from) * u;
      return onHelmet(tilt, nape(tilt) + (brim(tilt) - nape(tilt)) * v, swell, out);
    }),
    color,
  );
}

/** The visor: a wrap of smoked polycarbonate from the brim to the bridge of the nose. Same frame as `headGeometry`. */
export function visorGeometry(): THREE.BufferGeometry {
  return moved(
    sheet(24, 8, (u, v, out) => {
      const round = (u - 0.5) * 2 * 1.32;
      const wing = Math.abs(u - 0.5) * 2;
      // Cut low over the cheeks, up at the nose and back into the temples.
      const low = -0.034 - 0.016 * Math.exp(-(((wing - 0.42) / 0.26) ** 2)) + 0.03 * wing ** 4;
      const height = 0.052 + (low - 0.052) * v;
      const bulge = 1 + 0.02 * Math.sin(Math.PI * v);
      return out.set(Math.sin(round) * 0.0975 * bulge, height, 0.004 + Math.cos(round) * 0.1185 * bulge - 0.016 * v * v);
    }),
    HELMET,
  );
}

const HELMET: Place = { at: [0, CROWN, 0], turn: [-0.05, 0, 0] };

/**
 * A big-wave surfer from the neck up: a close-cut helmet with ear guards, vents and a stub of a peak over a
 * winter hood, and the lower half of a face under the visor (`visorGeometry`, which wants a material of its own).
 * Origin at the base of the skull, +y up, +z out of the face.
 */
export function headGeometry(shell: string, stripe: string): THREE.BufferGeometry {
  const spot = new THREE.Vector3();
  const face = sheet(18, 26, (u, v, out) => {
    const height = 0.165 - 0.175 * v;
    onSkull((u - 0.5) * 2.2 * faceEdge(height), height, 0, out);
    // Cheekbones, the hollow under them, and the groove either side of the mouth.
    const side = Math.abs(out.x);
    out.z += 0.004 * Math.exp(-(((side - 0.044) / 0.016) ** 2) - ((height - 0.088) / 0.014) ** 2);
    out.z -= 0.005 * Math.exp(-(((side - 0.05) / 0.016) ** 2) - ((height - 0.052) / 0.018) ** 2);
    out.z += 0.0045 * Math.exp(-((out.x / 0.02) ** 2) - ((height - 0.008) / 0.01) ** 2);
    return out;
  });
  const hood = sheet(40, 26, (u, v, out) => {
    const height = 0.19 - 0.196 * v;
    const edge = faceEdge(height);
    return onSkull(edge + (Math.PI * 2 - 2 * edge) * u, height, 0.0055, out);
  });
  const lining = new THREE.CatmullRomCurve3(
    [-1, 1].flatMap((side) =>
      Array.from({ length: 12 }, (_, i) => {
        const height = side < 0 ? 0.15 - (i / 12) * 0.15 : (i / 12) * 0.15;
        return onSkull(side * faceEdge(height), height, 0.0035, new THREE.Vector3());
      }),
    ),
    true,
  );
  const rim = new THREE.CatmullRomCurve3(
    [1, -1].flatMap((end) =>
      Array.from({ length: 15 }, (_, i) => {
        const tilt = end * (SIDE - (2 * SIDE * i) / 14);
        return onHelmet(tilt, end > 0 ? brim(tilt) : nape(tilt), 1.004, new THREE.Vector3());
      }),
    ),
    true,
  );
  const slot = (tilt: number, run: number): THREE.BufferGeometry => {
    onHelmet(tilt, run, 0.99, spot);
    const place = new THREE.Object3D();
    place.position.copy(spot);
    place.up.set(0, 0, 1);
    place.lookAt(spot.clone().multiplyScalar(2));
    place.scale.set(0.62, 1, 0.3);
    place.updateMatrix();
    return new THREE.CapsuleGeometry(0.0095, 0.026, 4, 10).applyMatrix4(place.matrix);
  };
  const helmet = [
    panel(-0.21, 0.21, stripe, 8),
    ...[-1, 1].flatMap((s) => {
      const flank = (a: number, b: number, color: string, columns: number, swell?: number): THREE.BufferGeometry =>
        s > 0 ? panel(a, b, color, columns, swell) : panel(-b, -a, color, columns, swell);
      return [
        flank(0.21, 0.25, TRIM, 1),
        flank(0.25, 0.86, shell, 12),
        // Dark from the temples down, so from any distance it is a cap on a head and not a ball on a neck.
        flank(0.86, SIDE, TRIM, 8),
        painted(slot(s * 0.5, 0.62), TRIM),
        painted(slot(s * 0.5, -0.1), TRIM),
        painted(slot(s * 0.5, -0.82), TRIM),
        // Ear guard: a hard cup with a drain ring in it.
        painted(new THREE.SphereGeometry(0.043, 18, 12), TRIM, { at: [s * 0.083, -0.022, -0.004], scale: [0.36, 1.18, 0.98] }),
        painted(new THREE.TorusGeometry(0.017, 0.0035, 6, 18), '#39414c', { at: [s * 0.0985, -0.02, -0.004], turn: [0, Math.PI / 2, 0], scale: [1, 1, 1] }),
      ];
    }),
    painted(new THREE.TubeGeometry(rim, 72, 0.0052, 7, true), TRIM),
    // A finger's width of peak: enough to give the head a front.
    painted(
      sheet(20, 3, (u, v, out) => {
        const tilt = (0.5 - u) * 1.5;
        onHelmet(tilt, brim(tilt) - 0.03, 1.003, out);
        out.z += 0.027 * (1 - v) * Math.cos(tilt * 1.35);
        out.y -= 0.004 * (1 - v);
        return out;
      }),
      TRIM,
    ),
    painted(
      sheet(20, 3, (u, v, out) => {
        const tilt = (u - 0.5) * 1.5;
        onHelmet(tilt, brim(tilt) - 0.03, 1.003, out);
        out.z += 0.027 * (1 - v) * Math.cos(tilt * 1.35);
        out.y -= 0.004 * (1 - v) + 0.005;
        return out;
      }),
      '#0d1014',
    ),
  ].map((part) => moved(part, HELMET));

  return fuse([
    painted(face, SKIN),
    // Nose, nostrils, lips: the only parts of a face anybody sees under a visor.
    painted(
      sheet(10, 12, (u, v, out) => {
        const a = (u - 0.5) * Math.PI;
        // Down the bridge to the tip, then back in under it.
        const under = THREE.MathUtils.smoothstep(v, 0.82, 1);
        const wide = 0.0062 + 0.0088 * THREE.MathUtils.smoothstep(v, 0.35, 0.85) - 0.004 * under;
        const tall = (0.0035 + 0.0215 * Math.min(v / 0.82, 1) ** 1.25) * (1 - 0.85 * under);
        return out.set(Math.sin(a) * wide, 0.122 - 0.05 * v, 0.0815 + Math.cos(a) ** 0.8 * tall);
      }),
      SKIN,
    ),
    painted(new THREE.CapsuleGeometry(0.0014, 0.032, 3, 8), '#6e4236', { at: [0, 0.0452, 0.0876], turn: [0, 0, Math.PI / 2], scale: [1, 1, 1.2] }),
    painted(new THREE.SphereGeometry(0.0125, 14, 8), '#a06c5b', { at: [0, 0.0405, 0.0835], scale: [1.15, 0.3, 0.46] }),
    painted(new THREE.SphereGeometry(0.0125, 14, 8), '#a87661', { at: [0, 0.0493, 0.0835], scale: [1.2, 0.26, 0.42] }),
    painted(hood, HOOD),
    painted(new THREE.TubeGeometry(lining, 60, 0.0036, 6, true), '#232a33'),
    // The neck of the suit, up under the jaw.
    painted(new THREE.CylinderGeometry(0.056, 0.074, 0.12, 24), HOOD, { at: [0, -0.024, -0.01], turn: [0.1, 0, 0] }),
    ...[-1, 1].map((s) => painted(new THREE.CapsuleGeometry(0.0052, 0.082, 3, 8), '#2b323c', { at: [s * 0.0585, 0.044, 0.044], turn: [0.55, 0, s * -0.3], scale: [0.6, 1, 1.5] })),
    painted(new THREE.TorusGeometry(0.047, 0.005, 6, 18, Math.PI), '#2b323c', { at: [0, 0.006, 0.05], turn: [Math.PI / 2 + 0.25, 0, 0], scale: [1, 0.86, 1.5] }),
    ...helmet,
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

/** Neoprene boot. Origin at the sole under the ankle, toes toward +z. `cuff`: colour of the leash strap, on the ankle that wears one. */
export function footGeometry(color: string, sole: string, cuff?: string): THREE.BufferGeometry {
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
      painted(new THREE.CylinderGeometry(0.0445, 0.043, 0.07, 18), color, { at: [-0.018, 0.09, 0] }),
      // Instep strap and its buckle, and the bead where the sole is glued on.
      painted(new THREE.TorusGeometry(0.049, 0.006, 6, 20, Math.PI), '#2d3642', { at: [0.018, 0.05, 0], turn: [Math.PI / 2 + 1.05, 0, -Math.PI / 2], scale: [1, 0.92, 2] }),
      ...(cuff
        ? [
            painted(new THREE.CylinderGeometry(0.0485, 0.0475, 0.04, 20, 1, true), '#20262e', { at: [-0.018, 0.108, 0] }),
            painted(new THREE.CylinderGeometry(0.0495, 0.049, 0.013, 20, 1, true), cuff, { at: [-0.018, 0.108, 0] }),
            // The rail saver and the swivel the cord is tied to, behind the heel.
            painted(new THREE.BoxGeometry(0.03, 0.022, 0.017), '#14181e', { at: [-0.073, 0.106, 0] }),
            painted(new THREE.SphereGeometry(0.0085, 10, 8), '#aeb8c2', { at: [-0.09, 0.106, 0] }),
          ]
        : []),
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
