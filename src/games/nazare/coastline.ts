/** Praia do Norte: the Sítio headland, Fort of São Miguel Arcanjo, the Farol and the beach. */
import * as THREE from 'three';
import type { ResolvedQuality } from '../../shared/types';
import { ENV_GLSL, type EnvUniforms } from './atmosphere';
import { Facets, disposeTree, fuse, painted } from './meshKit';
import { createRandom } from './noiseTexture';
import { SHORE_Z } from './waterShader';

/**
 * Seaward tip of the headland and how much larger than life it is built. The group's
 * origin is the headland: the lineup lies toward +x, open beach beyond that.
 */
const TIP_Z = -172;
const SCALE = 1.55;
const FORT_Y = 38;
const INLAND = 470;

type Ring = THREE.Vector2[];

function smooth(lo: number, hi: number, v: number): number {
  return THREE.MathUtils.smoothstep(v, lo, hi);
}

/** Top of the headland: low at the fort, climbing to the town of Sítio. */
function plateau(z: number): number {
  return FORT_Y + 48 * smooth(95, 330, -z);
}

/** Outline of the promontory seen from above, counter-clockwise from the inland north side. */
function headlandOutline(random: () => number): Ring {
  const ring: Ring = [];
  const half = (inland: number): number => 21 + 26 * smooth(40, 170, inland) + 62 * smooth(150, 430, inland);
  const steps = 34;
  for (let i = 0; i <= steps; i += 1) {
    const inland = INLAND * (1 - i / steps) ** 1.25;
    ring.push(new THREE.Vector2(-half(inland) - random() * 7, -inland - 12));
  }
  for (let i = 1; i < 8; i += 1) {
    const a = Math.PI * (1 - i / 8);
    ring.push(new THREE.Vector2(Math.cos(a) * 21, -12 + Math.sin(a) * 15 + random() * 3));
  }
  for (let i = 0; i <= 18; i += 1) {
    const inland = INLAND * (i / 18) ** 1.25;
    ring.push(new THREE.Vector2(half(inland) + random() * 7, -inland - 12));
  }
  return ring;
}

function outward(ring: Ring, i: number): THREE.Vector2 {
  const a = ring[Math.max(i - 1, 0)]!;
  const b = ring[Math.min(i + 1, ring.length - 1)]!;
  return new THREE.Vector2(a.y - b.y, b.x - a.x).normalize();
}

function buildCliff(ring: Ring, random: () => number): THREE.BufferGeometry {
  const facets = new Facets();
  const levels = 15;
  const ledge = Array.from({ length: levels + 1 }, () => random() * 4.5);
  const strata = Array.from({ length: levels + 1 }, (_, j) => {
    const f = j / levels;
    const base = new THREE.Color('#17191e').lerp(new THREE.Color('#5a4c40'), smooth(0.15, 0.95, f));
    if (j % 4 === 2) base.lerp(new THREE.Color('#a58a62'), 0.42);
    if (j % 5 === 3) base.lerp(new THREE.Color('#2a2624'), 0.6);
    return base;
  });
  const grid: THREE.Vector3[][] = [];
  for (let j = 0; j <= levels; j += 1) {
    const f = j / levels;
    const row = ring.map((p, i) => {
      const n = outward(ring, i);
      const talus = 20 * (1 - f) ** 1.7;
      const gully = 5.5 * Math.sin(i * 1.7) * Math.sin(i * 0.63 + 1) * (1 - f * 0.7);
      const push = f === 1 ? 0 : talus + (ledge[j] ?? 0) + gully + (random() - 0.5) * 5.5;
      const top = plateau(p.y + 12);
      const y = -7 + (top + 7) * f + (f > 0 && f < 1 ? (random() - 0.5) * 2.6 : 0);
      return new THREE.Vector3(p.x + n.x * push, y, p.y + n.y * push);
    });
    grid.push(row);
  }
  const color = new THREE.Color();
  for (let j = 0; j < levels; j += 1) {
    const low = grid[j]!;
    const high = grid[j + 1]!;
    for (let i = 0; i < ring.length - 1; i += 1) {
      color.copy(strata[j]!).multiplyScalar(0.72 + random() * 0.56);
      facets.quad(low[i]!, low[i + 1]!, high[i + 1]!, high[i]!, color);
    }
  }
  // Wind-bitten scrub on top, laid as ribs between the two sides.
  const rim = grid[levels]!;
  const scrub = [new THREE.Color('#6f6b3f'), new THREE.Color('#8b7a4e'), new THREE.Color('#56603c')];
  for (let i = 0; i < Math.floor(rim.length / 2) - 1; i += 1) {
    const a = rim[i]!;
    const b = rim[i + 1]!;
    const c = rim[rim.length - 2 - i]!;
    const d = rim[rim.length - 1 - i]!;
    facets.quad(a, b, c, d, scrub[i % 3]!);
  }
  return facets.build();
}

function buildFort(random: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stone = ['#c79a5c', '#b98c50', '#d3a86c', '#a97f49'];
  const pick = (): string => stone[Math.floor(random() * stone.length)] ?? '#c79a5c';

  // Battered walls: a long arrowhead of ramparts pointing out to sea.
  const plan: [number, number][] = [
    [-17, -74],
    [-19, -40],
    [-14, -14],
    [-6, -4],
    [6, -4],
    [14, -14],
    [19, -40],
    [17, -74],
  ];
  const facets = new Facets();
  const wallTop = 13;
  const courses = 5;
  const color = new THREE.Color();
  const at = ([x, z]: [number, number], level: number): THREE.Vector3 => {
    const f = level / courses;
    const batter = 1 + 0.17 * (1 - f);
    return new THREE.Vector3(x * batter, FORT_Y - 3 + (wallTop + 3) * f, -40 + (z + 40) * batter);
  };
  for (let i = 0; i < plan.length; i += 1) {
    const from = plan[i]!;
    const to = plan[(i + 1) % plan.length]!;
    const blocks = Math.max(Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 4), 1);
    const between = (k: number): [number, number] => [
      from[0] + ((to[0] - from[0]) * k) / blocks,
      from[1] + ((to[1] - from[1]) * k) / blocks,
    ];
    for (let k = 0; k < blocks; k += 1) {
      for (let level = 0; level < courses; level += 1) {
        color.set(pick()).multiplyScalar(0.72 + 0.28 * (level / courses) + random() * 0.12);
        facets.quad(at(between(k), level), at(between(k + 1), level), at(between(k + 1), level + 1), at(between(k), level + 1), color);
      }
      const [mx, mz] = between(k + 0.5);
      parts.push(painted(new THREE.BoxGeometry(2, 1.9, 2), pick(), { at: [mx * 0.985, FORT_Y + wallTop + 0.9, -40 + (mz + 40) * 0.985] }));
    }
  }
  parts.push(facets.build());
  const deck = new THREE.Shape(plan.map(([x, z]) => new THREE.Vector2(x, -z)));
  parts.push(painted(new THREE.ShapeGeometry(deck), '#a98a5e', { at: [0, FORT_Y + wallTop - 0.4, 0], turn: [-Math.PI / 2, 0, 0] }));

  // Gateway on the beach side: ochre surround, dark arch.
  for (const side of [-1, 1]) {
    const x = side * 20.2;
    parts.push(painted(new THREE.BoxGeometry(2.4, 11, 11), '#dcb680', { at: [x, FORT_Y + 4, -58] }));
    parts.push(painted(new THREE.BoxGeometry(2.8, 5.5, 5.4), '#20170f', { at: [x + side * 0.1, FORT_Y + 2, -58] }));
    parts.push(painted(new THREE.CylinderGeometry(2.7, 2.7, 2.8, 16), '#20170f', { at: [x + side * 0.1, FORT_Y + 4.7, -58], turn: [0, 0, Math.PI / 2] }));
    for (const z of [-32, -44]) {
      parts.push(painted(new THREE.BoxGeometry(1, 2.4, 1.4), '#2a2017', { at: [side * 19.6, FORT_Y + 6, z] }));
    }
  }
  // Keep and chapel inside the walls.
  parts.push(painted(new THREE.BoxGeometry(18, 8, 24), '#cfa468', { at: [0, FORT_Y + wallTop + 3, -56] }));
  parts.push(painted(new THREE.BoxGeometry(19.4, 1, 25.4), '#e0be8c', { at: [0, FORT_Y + wallTop + 7.4, -56] }));
  parts.push(painted(new THREE.CylinderGeometry(3, 3, 3.4, 4, 1), '#b4552f', { at: [0, FORT_Y + wallTop + 9.4, -62], turn: [0, Math.PI / 4, 0], scale: [1.4, 0.8, 1.8] }));
  return fuse(parts);
}

const LIGHT_AT = new THREE.Vector3(0, FORT_Y + 13, -24);
const TOWER = 17;

function buildLighthouse(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const { x, y, z } = LIGHT_AT;
  parts.push(painted(new THREE.CylinderGeometry(5.6, 6.2, 3, 8), '#e9dfcd', { at: [x, y + 1.5, z] }));
  const bands = 6;
  for (let i = 0; i < bands; i += 1) {
    const r = (k: number): number => 3.9 - 0.95 * (k / bands);
    const h = TOWER / bands;
    parts.push(painted(new THREE.CylinderGeometry(r(i + 1), r(i), h, 20), i % 2 ? '#f6f1e6' : '#c8281e', { at: [x, y + 3 + h * (i + 0.5), z] }));
  }
  const top = y + 3 + TOWER;
  parts.push(painted(new THREE.CylinderGeometry(4.4, 3.4, 0.9, 20), '#c8281e', { at: [x, top + 0.4, z] }));
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    parts.push(painted(new THREE.CylinderGeometry(0.09, 0.09, 1.3, 5), '#c8281e', { at: [x + Math.cos(a) * 4.1, top + 1.5, z + Math.sin(a) * 4.1] }));
    if (i % 2) parts.push(painted(new THREE.BoxGeometry(0.22, 3.8, 0.22), '#a81f17', { at: [x + Math.cos(a) * 2.25, top + 2.7, z + Math.sin(a) * 2.25] }));
  }
  parts.push(painted(new THREE.TorusGeometry(4.1, 0.1, 5, 24), '#c8281e', { at: [x, top + 2.1, z], turn: [Math.PI / 2, 0, 0] }));
  parts.push(painted(new THREE.ConeGeometry(3.1, 2.6, 20), '#c8281e', { at: [x, top + 5.9, z] }));
  parts.push(painted(new THREE.SphereGeometry(0.55, 10, 8), '#a81f17', { at: [x, top + 7.5, z] }));
  parts.push(painted(new THREE.CylinderGeometry(0.08, 0.08, 3, 5), '#3a3a3a', { at: [x, top + 9, z] }));
  return fuse(parts);
}

function buildTown(random: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 74; i += 1) {
    const inland = 225 + random() * 235;
    const spread = 34 + 48 * smooth(220, 430, inland);
    const x = -spread + random() * spread * 1.5;
    const w = 7 + random() * 7;
    const d = 7 + random() * 7;
    const h = 5 + random() * 7;
    const y = plateau(-inland) - 1;
    const turn = (random() - 0.5) * 0.5;
    const wall = random() < 0.8 ? '#f4eee2' : '#e8cf9d';
    parts.push(painted(new THREE.BoxGeometry(w, h, d), wall, { at: [x, y + h / 2, -inland], turn: [0, turn, 0] }));
    parts.push(painted(new THREE.CylinderGeometry(0.5, 1, 1, 4, 1), '#b8532f', { at: [x, y + h + 1.1, -inland], turn: [0, turn + Math.PI / 4, 0], scale: [w * 0.78, 2.6, d * 0.78] }));
  }
  // Nossa Senhora da Nazaré: twin bell towers over the rooftops.
  const y = plateau(-300) - 1;
  parts.push(painted(new THREE.BoxGeometry(18, 15, 30), '#f7f2e8', { at: [-30, y + 7.5, -300] }));
  parts.push(painted(new THREE.CylinderGeometry(0.5, 1, 1, 4, 1), '#b8532f', { at: [-30, y + 17, -300], turn: [0, Math.PI / 4, 0], scale: [14, 5, 22] }));
  for (const side of [-1, 1]) {
    parts.push(painted(new THREE.BoxGeometry(5.5, 25, 5.5), '#f7f2e8', { at: [-30 + side * 8, y + 12.5, -284] }));
    parts.push(painted(new THREE.ConeGeometry(3.8, 9, 8), '#7e8b93', { at: [-30 + side * 8, y + 29, -284] }));
  }
  return fuse(parts);
}

/** Height up the bluff (0..1), metres set back from its foot, and the colour of that layer. */
const BLUFF_BANDS = [
  [0.12, 0, '#a88a5e'],
  [0.3, 9, '#8f6f4b'],
  [0.46, 14, '#b9935f'],
  [0.63, 22, '#80634a'],
  [0.82, 30, '#a7845a'],
  [1, 52, '#6e7446'],
] as const;

/** Beach, dunes and the bluffs that run north, plus the far coast to the south. */
function buildShore(random: () => number): THREE.BufferGeometry {
  const facets = new Facets();
  const from = -2600;
  const to = 2600;
  const columns = 260;
  const profile = (x: number): [number, number, THREE.Color][] => {
    const wobble = 26 * Math.sin(x * 0.0042) + 9 * Math.sin(x * 0.019);
    // The plateau of Sítio: the headland grows out of the same high ground.
    const sitio = smooth(-620, -60, x);
    const south = smooth(260, 900, x);
    // Past the open beach the coast climbs again into a long line of sandstone cliffs.
    const cliffs = smooth(420, 1050, x) * (0.75 + 0.25 * Math.sin(x * 0.0067));
    const bluff = 34 + 16 * Math.sin(x * 0.0031 + 1.2) + 9 * Math.sin(x * 0.013) + 84 * sitio + 62 * cliffs;
    const edge = SHORE_Z + wobble + 60 * south;
    return [
      [edge + 26, -2.5, new THREE.Color('#94795a')],
      [edge - 6, 1.2, new THREE.Color('#a98a63')],
      [edge - 40, 4.2, new THREE.Color('#e2c597')],
      [edge - 130, 9, new THREE.Color('#e8d2a6')],
      [edge - 172, 15 + 5 * Math.sin(x * 0.05), new THREE.Color('#c2ae7e')],
      // The bluff: gullied, banded sandstone rather than one clean slope.
      ...BLUFF_BANDS.map(([rise, back, color], k): [number, number, THREE.Color] => {
        const gully = 14 * Math.sin(x * 0.029 + k * 0.22) * Math.sin(x * 0.0117 + 1.3) + 5 * Math.sin(x * 0.071 + k * 0.4);
        const lift = 0.05 * bluff * Math.sin(x * 0.047 + k * 2.3);
        return [edge - 188 - back - gully, 14 + bluff * rise + (rise < 1 ? lift : 0), new THREE.Color(color)];
      }),
      [edge - 620, 22 + bluff * 1.16, new THREE.Color('#4f6442')],
    ];
  };
  const tone = new THREE.Color();
  for (let i = 0; i < columns; i += 1) {
    const x0 = from + ((to - from) * i) / columns;
    const x1 = from + ((to - from) * (i + 1)) / columns;
    const a = profile(x0);
    const b = profile(x1);
    for (let k = 0; k < a.length - 1; k += 1) {
      const [az, ay, color] = a[k]!;
      const [bz, by] = b[k]!;
      const [az2, ay2, far] = a[k + 1]!;
      const [bz2, by2] = b[k + 1]!;
      tone.copy(color).lerp(far, 0.5).multiplyScalar(k < 3 ? 0.98 + random() * 0.04 : 0.92 + random() * 0.14);
      facets.quad(new THREE.Vector3(x0, ay, az), new THREE.Vector3(x1, by, bz), new THREE.Vector3(x1, by2, bz2), new THREE.Vector3(x0, ay2, az2), tone);
    }
  }
  return facets.build();
}

const SURF_VERTEX = /* glsl */ `
attribute float edge;
varying float vEdge;
varying vec3 vWorld;
void main() {
  vEdge = edge;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const SURF_FRAGMENT = /* glsl */ `
${ENV_GLSL}
varying float vEdge;
varying vec3 vWorld;
void main() {
  float slow = texture2D(uNoise, vWorld.xz * 0.006 + uClock * 0.006).r;
  float lace = texture2D(uNoise, vWorld.xz * 0.021 - uClock * 0.011).a;
  float surge = 0.5 + 0.5 * sin(uClock * 0.55 + slow * 7.0);
  float reach = mix(0.7, 1.05, surge);
  float a = smoothstep(reach, reach - 0.5, vEdge) * smoothstep(0.35, 0.8, lace * 0.5 + slow * 0.6 + (1.0 - vEdge) * 0.35);
  vec3 color = mix(uZenith, uHorizon, 0.6) * 0.6 + uSunColor * 0.16 + 0.12;
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a * 0.95);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Whitewater breaking around the foot of the cliff. */
function buildCliffSurf(ring: Ring): THREE.BufferGeometry {
  const positions: number[] = [];
  const edges: number[] = [];
  const index: number[] = [];
  ring.forEach((p, i) => {
    const n = outward(ring, i);
    for (const [push, edge, y] of [
      [14, 0, 2.4],
      [66, 1, 0.9],
    ] as const) {
      positions.push(p.x + n.x * push, y, p.y + n.y * push);
      edges.push(edge);
    }
    if (i < ring.length - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('edge', new THREE.Float32BufferAttribute(edges, 1));
  geometry.setIndex(index);
  return geometry;
}

const MIST_VERTEX = /* glsl */ `
attribute vec4 puff;
varying vec2 vUv;
varying float vSeed;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vSeed = puff.w * 0.137;
  vec4 center = modelMatrix * vec4(puff.xyz, 1.0);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 w = center.xyz + right * position.x * puff.w * 2.1 + vec3(0.0, position.y * puff.w, 0.0);
  vWorld = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const MIST_FRAGMENT = /* glsl */ `
${ENV_GLSL}
varying vec2 vUv;
varying float vSeed;
varying vec3 vWorld;
void main() {
  vec2 c = vUv * 2.0 - 1.0;
  float mask = smoothstep(1.0, 0.15, length(c * vec2(1.0, 1.05)));
  float n = texture2D(uNoise, vUv * vec2(0.42, 0.24) + vec2(uClock * 0.008 + vSeed, vSeed * 1.7 - uClock * 0.003)).r;
  float a = mask * smoothstep(0.25, 0.85, n) * (0.34 + 0.3 * uCloud);
  vec3 color = mix(uHorizon, vec3(1.0), 0.35) * 0.9;
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function buildMist(random: () => number, count: number): THREE.InstancedBufferGeometry {
  const plane = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  const puffs = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const inland = (i / count) ** 1.3 * INLAND;
    puffs.set([-34 - random() * 30 - 60 * smooth(150, 430, inland), 7 + random() * 9, 6 - inland, 34 + random() * 34], i * 4);
  }
  geometry.setAttribute('puff', new THREE.InstancedBufferAttribute(puffs, 4));
  geometry.instanceCount = count;
  return geometry;
}

/** Fades from warm light to nothing along its length (additive, so black is invisible). */
function buildBeam(): THREE.BufferGeometry {
  const length = 300;
  const cone = new THREE.ConeGeometry(11, length, 20, 12, true);
  cone.translate(0, -length / 2, 0);
  cone.rotateZ(Math.PI / 2);
  const pos = cone.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const f = Math.max(1 - Math.abs(pos.getX(i)) / length, 0) ** 3;
    colors.set([f, f * 0.82, f * 0.5], i * 3);
  }
  cone.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return cone;
}

interface Fan {
  x: number;
  y: number;
  z: number;
  phase: number;
  pace: number;
}

export class Coastline {
  readonly group = new THREE.Group();
  private readonly headland = new THREE.Group();
  private readonly beams = new THREE.Group();
  private readonly beamMaterial: THREE.MeshBasicMaterial;
  private readonly lamp: THREE.MeshBasicMaterial;
  private readonly crowd: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly fans: Fan[] = [];
  private readonly flag: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  private readonly matrix = new THREE.Matrix4();

  constructor(quality: ResolvedQuality, env: EnvUniforms) {
    const random = createRandom(1577);
    const ring = headlandOutline(random);
    const rock = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const built = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

    const cliff = new THREE.Mesh(buildCliff(ring, random), rock);
    // The outline runs clockwise when seen from above, so draw both sides of the rock.
    rock.side = THREE.DoubleSide;
    const fort = new THREE.Mesh(fuse([buildFort(random), buildLighthouse(), buildTown(random)]), built);
    const surf = new THREE.Mesh(
      buildCliffSurf(ring),
      new THREE.ShaderMaterial({
        vertexShader: SURF_VERTEX,
        fragmentShader: SURF_FRAGMENT,
        uniforms: { ...env },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    surf.renderOrder = 1;
    const mist = new THREE.Mesh(
      buildMist(random, quality.tier === 'low' ? 7 : 14),
      new THREE.ShaderMaterial({
        vertexShader: MIST_VERTEX,
        fragmentShader: MIST_FRAGMENT,
        uniforms: { ...env },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mist.frustumCulled = false;
    mist.renderOrder = 1;

    // ---- lantern
    const lanternY = LIGHT_AT.y + 3 + TOWER + 2.7;
    this.lamp = new THREE.MeshBasicMaterial({ color: '#ffe2a0' });
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 3.4, 14), this.lamp);
    lantern.position.set(LIGHT_AT.x, lanternY, LIGHT_AT.z);
    this.beamMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const beam = new THREE.Mesh(buildBeam(), this.beamMaterial);
    beam.renderOrder = 1;
    const twin = beam.clone();
    twin.rotation.y = Math.PI;
    this.beams.add(beam, twin);
    this.beams.position.copy(lantern.position);

    // ---- the crowd on the walls
    const body = fuse([
      painted(new THREE.CapsuleGeometry(0.42, 0.95, 3, 7), '#ffffff', { at: [0, 0.95, 0] }),
      painted(new THREE.SphereGeometry(0.27, 7, 6), '#d9a47c', { at: [0, 1.98, 0] }),
      painted(new THREE.BoxGeometry(0.16, 0.95, 0.16), '#ffffff', { at: [-0.5, 1.9, 0], turn: [0, 0, 0.4] }),
      painted(new THREE.BoxGeometry(0.16, 0.95, 0.16), '#ffffff', { at: [0.5, 1.9, 0], turn: [0, 0, -0.4] }),
    ]);
    const count = Math.round(120 * quality.particleScale);
    this.crowd = new THREE.InstancedMesh(body, new THREE.MeshLambertMaterial({ vertexColors: true }), count);
    this.crowd.frustumCulled = false;
    const jackets = ['#e4572e', '#f5bd60', '#1e64b7', '#22c4a8', '#f7f4ec', '#d62246', '#2b2d42', '#ffd23f'];
    const tint = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      const onWall = i < count * 0.72;
      const along = random();
      const z = onWall ? -10 - along * 62 : -84 - along * 90;
      const wall = z > -40 ? 8 + 11 * smooth(4, 36, -z) : 18.5;
      const x = onWall ? -(wall - 2.6 - random() * 1.6) : -15 - random() * 12;
      const y = onWall ? FORT_Y + 14.4 : plateau(z) + 0.2;
      this.fans.push({ x, y, z, phase: random() * 6.28, pace: 3 + random() * 4 });
      this.crowd.setColorAt(i, tint.set(jackets[Math.floor(random() * jackets.length)] ?? '#ffffff'));
    }

    // ---- flag over the keep
    const pole = new THREE.Mesh(fuse([painted(new THREE.CylinderGeometry(0.14, 0.14, 12, 6), '#d8d8d8')]), built);
    pole.position.set(0, FORT_Y + 27, -48);
    const cloth = new THREE.PlaneGeometry(7.5, 5, 10, 1);
    cloth.translate(3.75, 0, 0);
    const clothColors: number[] = [];
    const clothPos = cloth.getAttribute('position');
    for (let i = 0; i < clothPos.count; i += 1) {
      tint.set(clothPos.getX(i) < 3.1 ? '#0a6b32' : '#d0121f').toArray(clothColors, i * 3);
    }
    cloth.setAttribute('color', new THREE.Float32BufferAttribute(clothColors, 3));
    this.flag = new THREE.Mesh(cloth, built);
    this.flag.position.set(0, FORT_Y + 30.4, -48);
    this.flag.rotation.y = -2.3;

    this.headland.add(cliff, fort, surf, mist, lantern, this.beams, this.crowd, pole, this.flag);
    // Built with its busy side toward -x: mirrored, so the fort and the crowd face the lineup.
    this.headland.scale.set(-SCALE, SCALE, SCALE);
    this.headland.position.set(0, 0, TIP_Z);
    const shore = new THREE.Mesh(buildShore(random), rock);
    this.group.add(this.headland, shore);
  }

  /** `beam` 0..1: how visible the light is in this weather. */
  update(x: number, clock: number, beam: number): void {
    this.group.position.x = x;
    this.beams.rotation.y = clock * 0.42;
    this.beamMaterial.opacity = 0.05 + 0.2 * beam;
    this.fans.forEach((fan, i) => {
      const hop = Math.max(Math.sin(clock * fan.pace + fan.phase), 0) * 0.55;
      this.crowd.setMatrixAt(i, this.matrix.makeRotationY(fan.phase).setPosition(fan.x, fan.y + hop, fan.z));
    });
    this.crowd.instanceMatrix.needsUpdate = true;
    const cloth = this.flag.geometry.getAttribute('position');
    for (let i = 0; i < cloth.count; i += 1) {
      const along = cloth.getX(i);
      cloth.setZ(i, Math.sin(along * 1.1 - clock * 7) * 0.11 * along);
    }
    cloth.needsUpdate = true;
  }

  dispose(): void {
    disposeTree(this.group);
    this.group.removeFromParent();
  }
}
