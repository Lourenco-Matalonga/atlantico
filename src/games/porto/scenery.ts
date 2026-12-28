/**
 * What stands around Porto that no house builder puts there: rabelos moored off the quays, gulls over the river and
 * the lighthouse, terraced vineyards, pines, cypresses and olives on the hill of Gaia, the names of the Port lodges on
 * their roofs, palms along the sea front of Foz, and the surf of the Atlantic rolling in on its beaches.
 *
 * Everything is placed from `sceneryData`, in metres east, up and south of `SCENERY_ORIGIN`.
 */
import * as THREE from 'three';
import { paint } from './decals';
import { WATER_LEVEL_M } from './demLoader';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from './geoPhysics';
import { GeoBatch, ellipsoid, loft } from './geometry';
import { patched } from './pbrMaterials';
import { BERTHS, COAST, HILLSIDE, LODGE_SIGNS, PALMS } from './sceneryData';
import type { LngLat } from './types';

type Vec3 = readonly [number, number, number];

/** The Ribeira quay: every piece of scenery is counted in metres from here. */
export const SCENERY_ORIGIN: LngLat = [-8.6131, 41.1402];
/** Scenery is drawn in pieces this wide, and a piece further off than `SEEN_M` is not drawn at all. */
const CELL_M = 600;
const SEEN_M = 2600;
/** How far out the surf is drawn, and how far apart its lines of breakers roll in. */
export const SURF_M = { reach: 260, breakers: 110, apart: 26 } as const;
/** A jump this wide between two points of the shore is a harbour mole, not a beach: the surf stops there. */
const SHORE_GAP_M = 90;
/** Trees stand this deep in the ground, so a hill a little lower than the map says never shows their roots. */
const ROOT_M = 1.2;

export type PlantKind = 'pine' | 'cypress' | 'olive' | 'palm' | 'terrace';

export interface Planted {
  kind: PlantKind;
  at: LngLat;
  /** Height of the ground there above the sea, as the terrain had it when the scenery was baked. */
  heightM: number;
  /** Compass bearing its front faces. */
  bearingDeg: number;
  scale: number;
}

/** A stable 0..1 for a place and a purpose. */
function dice(a: number, b: number, salt: number): number {
  const n = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

const east = (lng: number): number => (lng - SCENERY_ORIGIN[0]) * METERS_PER_DEG_LNG;
const south = (lat: number): number => (SCENERY_ORIGIN[1] - lat) * METERS_PER_DEG_LAT;

/** A terrace is fourteen metres of wall: one is only built where the hill is clear that far about, and no steeper than a wall can hold. */
/**
 * The names on the lodge roofs are read from the other bank, four hundred metres off: letters the height of a storey.
 * They look north, so the sun is never on them; whitewash stays white in the shade, and after dark they are lit.
 */
export const ROOF_SIGN = { tallM: 3.3, perLetterM: 1.8, shadeGlow: 0.3, litGlow: 0.62 } as const;

export function roofSignGlow(night: number): number {
  return ROOF_SIGN.shadeGlow + (ROOF_SIGN.litGlow - ROOF_SIGN.shadeGlow) * Math.min(1, Math.max(0, night));
}

export const TERRACE = { roomM: 9, gentlest: 0.1, steepest: 0.4 } as const;

/** What grows where: the same every time. */
export function plantings(): Planted[] {
  const planted: Planted[] = [];
  HILLSIDE.forEach(([lng, lat, heightM, downhillDeg, slope, roomM], i) => {
    const roll = dice(i, 1, 1);
    const down = (downhillDeg * Math.PI) / 180;
    /** A place near the spot, and the ground there: the hill falls towards `downhillDeg`. */
    const near = (aheadM: number, rightM: number): Pick<Planted, 'at' | 'heightM'> => {
      const [dx, dn] = [Math.sin(down) * aheadM + Math.cos(down) * rightM, Math.cos(down) * aheadM - Math.sin(down) * rightM];
      return { at: [lng + dx / METERS_PER_DEG_LNG, lat + dn / METERS_PER_DEG_LAT], heightM: heightM - slope * aheadM };
    };
    if (slope >= TERRACE.gentlest && slope <= TERRACE.steepest && roomM >= TERRACE.roomM && roll < 0.62) {
      // A walled terrace of vines looks down the hill, often with an olive at the end of its rows.
      planted.push({ kind: 'terrace', ...near(0, 0), bearingDeg: downhillDeg, scale: 1 });
      if (dice(i, 2, 2) < 0.55) planted.push({ kind: 'olive', ...near(-5.5, (dice(i, 2, 3) - 0.5) * 9), bearingDeg: roll * 360, scale: 0.85 + dice(i, 3, 3) * 0.3 });
      return;
    }
    // One spot in three is left to the grass.
    if (roll > 0.68) return;
    const sort = dice(i, 11, 11);
    const kinds: PlantKind[] = sort < 0.5 ? ['pine', 'olive', 'pine'] : sort < 0.74 ? ['cypress', 'cypress', 'cypress'] : ['olive', 'olive', 'pine'];
    const count = 1 + Math.floor(dice(i, 4, 4) * 1.9);
    // A crown may lean over a wall; a trunk never stands in one.
    const reachM = Math.min(4.5, roomM - 1.6);
    for (let k = 0; k < count; k += 1) {
      const turn = dice(i, k, 5) * Math.PI * 2;
      const reach = (0.25 + dice(i, k, 6) * 0.75) * reachM;
      planted.push({ kind: kinds[k % kinds.length]!, ...near(Math.cos(turn) * reach, Math.sin(turn) * reach), bearingDeg: dice(i, k, 7) * 360, scale: 0.8 + dice(i, k, 8) * 0.45 });
    }
  });
  PALMS.forEach(([lng, lat, heightM], i) => planted.push({ kind: 'palm', at: [lng, lat], heightM, bearingDeg: dice(i, 9, 9) * 360, scale: 0.82 + dice(i, 10, 10) * 0.42 }));
  return planted;
}

// ------------------------------------------------------------------------------ models

/** Merge a batch that uses a single material into one geometry. */
function single(batch: GeoBatch): THREE.BufferGeometry {
  const material = new THREE.MeshBasicMaterial();
  const mesh = batch.build({ part: material }).children[0] as THREE.Mesh;
  material.dispose();
  return mesh.geometry;
}

/** A skin over rows of points: each row runs across, the rows follow one another along. */
function sheet(rows: readonly (readonly Vec3[])[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const [a, b] = [rows[i - 1]!, rows[i]!];
    for (let j = 1; j < a.length; j += 1) positions.push(...a[j - 1]!, ...b[j - 1]!, ...b[j]!, ...a[j - 1]!, ...b[j]!, ...a[j]!);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  return geometry;
}

const BARK = '#5b4636';
const UP = new THREE.Vector3(0, 1, 0);

/** A trunk or a bough: a tapering tube from one point to another, open at both ends, which are always buried or in leaf. */
function limb(from: Vec3, to: Vec3, radiusFrom: number, radiusTo: number, sides: number): THREE.BufferGeometry {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const along = b.clone().sub(a);
  const geometry = new THREE.CylinderGeometry(radiusTo, radiusFrom, along.length(), sides, 1, true);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, along.normalize()));
  return geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** A stone pine: a bare trunk and a flat, wide crown. A whole hillside of them is drawn at once, so each is a few hundred triangles. */
export function pine(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.add('part', limb([0, -ROOT_M, 0], [0.25, 6.6, 0.1], 0.24, 0.15, 6), [0, 0, 0], BARK);
  b.add('part', limb([0.2, 5.2, 0.1], [-1.2, 7, 0.7], 0.11, 0.07, 4), [0, 0, 0], BARK);
  b.add('part', limb([0.2, 5.4, 0.1], [1.4, 7.3, -0.6], 0.11, 0.07, 4), [0, 0, 0], BARK);
  b.add('part', ellipsoid(3.3, 1.15, 3.1, 8), [0.3, 7.6, 0.1], '#2f4a2b');
  b.add('part', ellipsoid(2.1, 0.85, 2, 7), [-1.3, 7.15, 0.9], '#38552f');
  b.add('part', ellipsoid(2, 0.8, 1.9, 7), [1.5, 7.75, -0.7], '#294226');
  return single(b);
}

/** A cypress: a dark spindle. */
export function cypress(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.add('part', limb([0, -ROOT_M, 0], [0, 1.6, 0], 0.18, 0.14, 5), [0, 0, 0], BARK);
  b.add('part', ellipsoid(0.85, 4.1, 0.85, 7), [0, 4.6, 0], '#22382a');
  b.add('part', ellipsoid(0.46, 1.7, 0.46, 6), [0.05, 8.1, 0], '#1c3024');
  return single(b);
}

/** An olive: a short twisted trunk under a silver-green head. */
export function olive(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.add('part', limb([0, -ROOT_M, 0], [0.18, 1.2, 0.05], 0.26, 0.2, 6), [0, 0, 0], '#6b5d4c');
  b.add('part', limb([0.18, 1.1, 0.05], [-0.35, 2.6, 0.2], 0.15, 0.1, 4), [0, 0, 0], '#6b5d4c');
  b.add('part', limb([0.18, 1.1, 0.05], [0.7, 2.5, -0.25], 0.14, 0.1, 4), [0, 0, 0], '#6b5d4c');
  b.add('part', ellipsoid(1.5, 1.1, 1.4, 7), [-0.4, 3.1, 0.2], '#6f7f5c');
  b.add('part', ellipsoid(1.3, 0.95, 1.3, 7), [0.9, 3, -0.3], '#7d8c68');
  b.add('part', ellipsoid(1.1, 0.8, 1.1, 6), [0.2, 3.8, 0.1], '#5f7050');
  return single(b);
}

/** A Canary palm: a stout ringed trunk and a head of arching fronds. */
export function palm(): THREE.BufferGeometry {
  const b = new GeoBatch();
  const HEAD = 7.2;
  b.add('part', limb([0, -ROOT_M, 0], [0, HEAD + 0.2, 0], 0.4, 0.33, 8), [0, 0, 0], '#6a5a48');
  // The scars of old fronds, ring upon ring.
  for (let ring = 0; ring < 4; ring += 1) b.add('part', limb([0, 1 + ring * 1.7, 0], [0, 1.24 + ring * 1.7, 0], 0.44, 0.42, 8), [0, 0, 0], '#57493a');
  b.add('part', ellipsoid(0.62, 0.8, 0.62, 7), [0, HEAD + 0.15, 0], '#8a6a3c');
  const FRONDS = 14;
  for (let k = 0; k < FRONDS; k += 1) {
    const turn = (k / FRONDS) * Math.PI * 2 + (k % 2) * 0.2;
    // Every other frond stands up; the rest hang.
    const [lift, droop, reach] = k % 2 === 0 ? [2.1, 2.3, 3.5] : [0.9, 3.4, 3.9];
    const rows: Vec3[][] = [];
    for (let s = 0; s <= 4; s += 1) {
      const t = s / 4;
      const [out, y] = [0.25 + reach * t, HEAD + 0.5 + lift * Math.sin(t * Math.PI * 0.6) - droop * t * t];
      const wide = 0.66 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.1));
      const at = (side: number, sag: number): Vec3 => [Math.cos(turn) * out - Math.sin(turn) * side * wide, y - sag, Math.sin(turn) * out + Math.cos(turn) * side * wide];
      // Folded along its rib, like a roof.
      rows.push([at(-1, 0.22), at(0, 0), at(1, 0.22)]);
    }
    b.add('part', sheet(rows), [0, 0, 0], k % 4 === 1 ? '#4a6a30' : k % 2 === 0 ? '#3c5c2a' : '#35522a');
  }
  return single(b);
}

/** A walled vineyard terrace: +z looks down the hill. */
export function terrace(): THREE.BufferGeometry {
  const b = new GeoBatch();
  const [WIDE, DEEP, TOP, FOOT] = [14, 7, 1.4, -2.8];
  const [WALL, COPING] = ['#8d8474', '#a89f8c'];
  const wall = (size: Vec3, at: Vec3): void => {
    b.box('part', size, at, WALL);
    b.box('part', [size[0] + 0.08, 0.12, size[2] + 0.08], [at[0], TOP + 0.06, at[2]], COPING);
  };
  wall([WIDE, TOP - FOOT, 0.6], [0, (TOP + FOOT) / 2, DEEP / 2]);
  wall([WIDE, TOP - FOOT, 0.6], [0, (TOP + FOOT) / 2, -DEEP / 2]);
  wall([0.6, TOP - FOOT, DEEP], [-WIDE / 2 + 0.3, (TOP + FOOT) / 2, 0]);
  wall([0.6, TOP - FOOT, DEEP], [WIDE / 2 - 0.3, (TOP + FOOT) / 2, 0]);
  b.box('part', [WIDE - 1, 0.3, DEEP - 1], [0, TOP - 0.2, 0], '#6a5a40');
  // Rows of vines on wires.
  for (let row = 0; row < 4; row += 1) {
    const z = 2.3 - row * 1.5;
    b.box('part', [WIDE - 1.8, 0.85, 0.42], [0, TOP + 0.55, z], row % 2 ? '#4f6a2c' : '#587433');
    for (const x of [-WIDE / 2 + 0.9, 0, WIDE / 2 - 0.9]) b.box('part', [0.08, 1.2, 0.08], [x, TOP + 0.55, z], '#5a4632');
  }
  return single(b);
}

/** A rabelo, the flat-bottomed boat that brought the wine down the Douro: +z is her bow. About twelve metres. */
export function rabelo(): THREE.BufferGeometry {
  const b = new GeoBatch();
  const TAR = '#2e2620';
  b.add('part', loft([[-6.2, 0.15, 0.9, 1.5], [-5.2, 0.8, 0.35, 1.25], [-3.5, 1.35, -0.1, 0.85], [0, 1.55, -0.2, 0.7], [3.2, 1.3, -0.1, 0.8], [5, 0.7, 0.3, 1.2], [6.3, 0.12, 1, 1.75]], 3, 14), [0, 0, 0], TAR);
  b.box('part', [2.5, 0.08, 8], [0, 0.72, 0], '#7a5f41');
  // Pipes of Port, lying across her in two rows.
  for (let i = 0; i < 5; i += 1) for (const x of [-0.62, 0.62]) b.cylinder('part', [0.4, 0.4, 1.1], [x, 1.16, -1.7 + i * 0.95], i % 2 ? '#6e4a2c' : '#7a5433', 9, [0, 0, Math.PI / 2]);
  b.cylinder('part', [0.07, 0.1, 8.2], [0, 4.8, 0.7], '#5a4632', 7);
  b.beam('part', [-2.9, 8.3, 0.7], [2.9, 8.3, 0.7], 0.12, '#5a4632');
  // One square sail, bellied by the wind off the sea.
  const sail: Vec3[][] = [];
  for (let i = 0; i <= 4; i += 1) {
    const row: Vec3[] = [];
    for (let j = 0; j <= 4; j += 1) row.push([-2.7 + j * 1.35, 8.2 - i * 1.3, 0.78 + Math.sin((i / 4) * Math.PI) * Math.sin((j / 4) * Math.PI) * 0.55]);
    sail.push(row);
  }
  b.add('part', sheet(sail), [0, 0, 0], '#e9e0c8');
  // The helmsman's bridge over the stern, and the long oar she is steered by.
  for (const x of [-0.7, 0.7]) for (const z of [-4.9, -3.5]) b.box('part', [0.09, 1.7, 0.09], [x, 1.9, z], '#5a4632');
  b.box('part', [1.7, 0.08, 1.7], [0, 2.75, -4.2], '#6b5138');
  b.beam('part', [0, 3.2, -3.4], [0, 0.1, -10.6], 0.12, '#4d3b2a');
  return single(b);
}

/** A herring gull on the wing: +z is ahead. Its wings are hinged in the shader. */
export function gull(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.add('part', ellipsoid(0.085, 0.08, 0.27, 7), [0, 0, 0], '#f1f1ec');
  b.add('part', ellipsoid(0.05, 0.05, 0.07, 6), [0, 0.02, 0.27], '#f6f6f2');
  for (const side of [-1, 1]) {
    const wing: Vec3[][] = [
      [[side * 0.05, 0.03, 0.12], [side * 0.05, 0.03, -0.12]],
      [[side * 0.4, 0.05, 0.1], [side * 0.4, 0.05, -0.14]],
      [[side * 0.74, 0.02, -0.02], [side * 0.7, 0.02, -0.16]],
    ];
    b.add('part', sheet(wing.slice(0, 2)), [0, 0, 0], '#c3c9ce');
    b.add('part', sheet(wing.slice(1)), [0, 0, 0], '#4a4e54');
  }
  return single(b);
}

// ------------------------------------------------------------------------------ gulls

export interface Flock {
  at: LngLat;
  /** Height of the middle of its circling above the sea. */
  heightM: number;
  birds: number;
}

/** Where gulls circle: over the river between the Ribeira and the bridge, over Gaia's quay, and round the lighthouse. */
export const FLOCKS: readonly Flock[] = [
  { at: [-8.6122, 41.1397], heightM: 34, birds: 9 },
  { at: [-8.6158, 41.1383], heightM: 28, birds: 6 },
  { at: [-8.6771, 41.1468], heightM: 30, birds: 8 },
  { at: [-8.6862, 41.1628], heightM: 26, birds: 6 },
];

export interface GullPose {
  /** Metres east, up and south of the middle of the flock. */
  position: Vec3;
  /** Which way it flies, radians from +z towards +x; and how far it leans into its turn. */
  headingRad: number;
  bankRad: number;
}

/** A gull wheels on a circle of its own, rising and sinking on the wind as it goes round. */
export function gullAt(bird: number, flock: number, timeS: number): GullPose {
  const radius = 9 + dice(bird, flock, 11) * 30;
  const way = dice(bird, flock, 12) < 0.5 ? -1 : 1;
  const speed = 7.5 + dice(bird, flock, 13) * 3;
  const turn = dice(bird, flock, 14) * Math.PI * 2 + (way * speed * timeS) / radius;
  const y = (dice(bird, flock, 15) - 0.5) * 16 + Math.sin(timeS * 0.21 + bird * 1.9) * 2.6;
  return {
    position: [Math.sin(turn) * radius, y, Math.cos(turn) * radius],
    headingRad: turn + (way * Math.PI) / 2,
    bankRad: -way * Math.min(0.6, (speed * speed) / (radius * 9.8)),
  };
}

// ------------------------------------------------------------------------------ surf

export interface SurfRun {
  /** The shore, south to north, in metres from `SCENERY_ORIGIN`: east, south, and how sandy it is. */
  shore: readonly (readonly [x: number, z: number, sandy: number])[];
}

/** The shore as unbroken runs of beach and rock: a harbour mole or a river mouth ends one and starts the next. */
export function surfRuns(): SurfRun[] {
  const runs: SurfRun[] = [];
  let run: [number, number, number][] = [];
  const close = (): void => {
    // Rocks and groynes notch the shore; the swell does not follow every one of them.
    const smooth = run.map(([x, z, sandy], i): [number, number, number] => [(run[Math.max(0, i - 1)]![0] + x * 2 + run[Math.min(run.length - 1, i + 1)]![0]) / 4, z, sandy]);
    if (run.length >= 3) runs.push({ shore: smooth });
    run = [];
  };
  for (const [lng, lat, sandy] of COAST) {
    const [x, z] = [east(lng), south(lat)];
    const last = run.at(-1);
    if (last && Math.abs(x - last[0]) > SHORE_GAP_M) close();
    run.push([x, z, sandy]);
  }
  close();
  return runs;
}

/** How far across the surf each line of its ribbon lies from the shore: a little way up the beach, then out to sea. */
const SURF_LINES_M = [-7, 12, 42, SURF_M.breakers, SURF_M.reach] as const;

/**
 * A ribbon of water along a run of shore: `uv` is metres along it and metres out to sea, `shore` how sandy the beach is and
 * how many metres it is to the nearer end of the run, where the surf dies away in the lee of a mole.
 */
export function surfGeometry({ shore }: SurfRun): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const sandy: number[] = [];
  const index: number[] = [];
  let length = 0;
  for (let i = 1; i < shore.length; i += 1) length += Math.hypot(shore[i]![0] - shore[i - 1]![0], shore[i]![1] - shore[i - 1]![1]);
  let along = 0;
  shore.forEach(([x, z, sand], i) => {
    const [before, after] = [shore[Math.max(0, i - 1)]!, shore[Math.min(shore.length - 1, i + 1)]!];
    if (i > 0) along += Math.hypot(x - before[0], z - before[1]);
    // The shore runs north; the sea lies on its left hand.
    const [tx, tz] = [after[0] - before[0], after[1] - before[1]];
    const span = Math.hypot(tx, tz) || 1;
    let [nx, nz] = [tz / span, -tx / span];
    if (nx > 0) [nx, nz] = [-nx, -nz];
    // The open sea is to the west whichever way a cove turns: the ribbon leans that way and never folds over itself.
    const lean = Math.hypot(nx - 1, nz);
    [nx, nz] = [(nx - 1) / lean, nz / lean];
    for (const out of SURF_LINES_M) {
      positions.push(x + nx * out, WATER_LEVEL_M + 0.07, z + nz * out);
      uvs.push(along, out);
      sandy.push(sand, Math.min(along, length - along));
    }
    if (i === 0) return;
    const across = SURF_LINES_M.length;
    for (let j = 0; j < across - 1; j += 1) {
      const [a, b] = [(i - 1) * across + j, i * across + j];
      index.push(a, b, b + 1, a, b + 1, a + 1);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('shore', new THREE.Float32BufferAttribute(sandy, 2));
  geometry.setIndex(index);
  return geometry;
}

function surfMaterial(uniforms: { uTime: { value: number }; uFoam: { value: THREE.Color } }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    vertexShader: /* glsl */ `
      attribute vec2 shore;
      varying vec2 vUv; varying float vSandy; varying float vEnd; varying float vFar;
      void main() {
        vUv = uv; vSandy = shore.x; vEnd = shore.y;
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        vFar = -seen.z;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uFoam;
      varying vec2 vUv; varying float vSandy; varying float vEnd; varying float vFar;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      // Foam has no grain: a finer layer turned across the coarse one hides the squares either would show from the air.
      float froth(vec2 p) { return noise(p) * 0.6 + noise(mat2(0.8, -0.6, 0.6, 0.8) * p * 2.7 + 11.0) * 0.4; }
      void main() {
        float along = vUv.x, out_ = vUv.y;
        // Swell comes in from the open sea in long lines, never quite straight, a breaker every ${SURF_M.apart} metres.
        float bent = noise(vec2(along * 0.021, uTime * 0.04)) * 19.0 + noise(vec2(along * 0.09, 3.0)) * 5.0;
        float phase = (out_ + bent) / ${SURF_M.apart.toFixed(1)} + uTime * 0.17;
        float crest = fract(phase);
        float wave = floor(phase);
        // It breaks as the water shoals: a bright front, a lace of foam trailing behind it.
        float breaking = smoothstep(${SURF_M.breakers.toFixed(1)}, 34.0, out_);
        float front = smoothstep(0.8, 0.97, crest) * smoothstep(1.0, 0.985, crest);
        float lace = smoothstep(0.5, 0.0, crest) * 0.55 * froth(vec2(along * 0.5 + wave * 3.1, out_ * 0.45 - uTime * 0.5));
        float torn = smoothstep(0.22, 0.6, noise(vec2(along * 0.07 + wave * 7.3, uTime * 0.06 + wave)));
        float surf = (front * torn + lace) * breaking;
        // Out beyond the breakers the swell only shows as a glint on its back.
        float swell = smoothstep(0.86, 1.0, crest) * 0.16 * (1.0 - breaking) * smoothstep(${SURF_M.reach.toFixed(1)}, ${(SURF_M.reach * 0.7).toFixed(1)}, out_);
        // And where it meets the shore it runs up and slides back, white.
        float reach = 5.0 + 4.0 * sin(uTime * 0.55 + along * 0.045) + 3.0 * noise(vec2(along * 0.2, uTime * 0.3));
        float wash = smoothstep(reach + 9.0, reach - 2.0, out_) * (0.4 + 0.6 * froth(vec2(along * 0.6, out_ * 0.7 + uTime * 0.8)));
        float foam = clamp(surf + wash, 0.0, 1.0) * mix(0.7, 1.0, vSandy) + swell;
        // A mole shelters the water behind it: the surf dies away towards either end of its run.
        float sheltered = smoothstep(0.0, ${SURF_M.breakers.toFixed(1)}, vEnd + noise(vec2(out_ * 0.05, wave)) * 30.0 - 12.0);
        float alpha = foam * sheltered * smoothstep(-7.0, -2.0, out_) * smoothstep(2600.0, 1500.0, vFar);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uFoam, alpha * 0.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// ------------------------------------------------------------------------------ the scenery

interface Bed {
  mesh: THREE.InstancedMesh;
  /** Middle of the bed, metres from the origin. */
  middle: THREE.Vector3;
  plants: { planted: Planted; x: number; z: number; y: number }[];
}

const WHITE_NIGHT = new THREE.Color('#5d6b82');
const WHITE_DAY = new THREE.Color('#f7f9f6');

export class Scenery {
  /** Stands at `origin`, at the level of the sea. */
  readonly group = new THREE.Group();
  readonly origin = SCENERY_ORIGIN;
  readonly beds: Bed[] = [];
  readonly boats: THREE.InstancedMesh;
  readonly flocks: THREE.InstancedMesh[] = [];
  readonly surf: THREE.Mesh[] = [];
  readonly signs = new THREE.Group();

  private readonly solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
  private readonly uniforms = { uTime: { value: 0 }, uFoam: { value: new THREE.Color('#f7f9f6') } };
  private readonly feathers: THREE.MeshStandardMaterial;
  private readonly sea: THREE.ShaderMaterial;
  private readonly letters: THREE.MeshStandardMaterial[] = [];
  private readonly models: Record<PlantKind, THREE.BufferGeometry> = { pine: pine(), cypress: cypress(), olive: olive(), palm: palm(), terrace: terrace() };
  private readonly dummy = new THREE.Object3D();
  private readonly eye = new THREE.Vector3();
  private next = 0;

  constructor() {
    this.feathers = patched(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), {
      key: 'porto-gull',
      uniforms: this.uniforms,
      vertex: [
        ['#include <common>', '#include <common>\nuniform float uTime;'],
        // Wings beat from the shoulder, each bird in its own time, and rest between beats.
        ['#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat beat = sin(uTime * 6.5 + instanceMatrix[3].x * 0.7) * smoothstep(-0.2, 0.5, sin(uTime * 0.9 + instanceMatrix[3].z * 0.3));\ntransformed.y += abs(position.x) * (0.12 + beat * 0.42);\n#endif'],
      ],
    });
    this.sea = surfMaterial(this.uniforms);

    const cells = new Map<string, Bed['plants']>();
    for (const planted of plantings()) {
      const [x, z] = [east(planted.at[0]), south(planted.at[1])];
      const key = `${planted.kind}/${Math.floor(x / CELL_M)}/${Math.floor(z / CELL_M)}`;
      const plants = cells.get(key) ?? [];
      plants.push({ planted, x, z, y: planted.heightM });
      cells.set(key, plants);
    }
    for (const [key, plants] of cells) {
      const kind = key.split('/')[0] as PlantKind;
      const mesh = new THREE.InstancedMesh(this.models[kind], this.solid, plants.length);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const bed: Bed = { mesh, plants, middle: new THREE.Vector3() };
      plants.forEach((_, i) => this.plant(bed, i));
      mesh.computeBoundingSphere();
      bed.middle.copy(mesh.boundingSphere!.center);
      this.beds.push(bed);
      this.group.add(mesh);
    }

    this.boats = new THREE.InstancedMesh(rabelo(), this.solid, BERTHS.length);
    this.boats.castShadow = true;
    this.boats.frustumCulled = false;
    this.group.add(this.boats);

    const bird = gull();
    FLOCKS.forEach(({ birds }) => {
      const mesh = new THREE.InstancedMesh(bird, this.feathers, birds);
      mesh.frustumCulled = false;
      this.flocks.push(mesh);
      this.group.add(mesh);
    });

    for (const run of surfRuns()) {
      const mesh = new THREE.Mesh(surfGeometry(run), this.sea);
      mesh.renderOrder = 2;
      this.surf.push(mesh);
      this.group.add(mesh);
    }

    for (const lodge of LODGE_SIGNS) this.signs.add(this.roofSign(lodge));
    this.group.add(this.signs);
    this.update(0, 0, null, () => null);
  }

  /**
   * @param eye the camera, in the scene's own coordinates, or null to draw everything
   * @param groundAt the ground as the city has it now, where it is loaded: scenery settles onto it
   */
  update(timeS: number, night: number, eye: THREE.Vector3 | null, groundAt: (at: LngLat) => number | null): void {
    this.uniforms.uTime.value = timeS % 4096;
    this.uniforms.uFoam.value.copy(WHITE_DAY).lerp(WHITE_NIGHT, night);
    for (const material of this.letters) material.emissiveIntensity = roofSignGlow(night);
    if (eye) this.eye.copy(eye).sub(this.group.position);
    for (const bed of this.beds) bed.mesh.visible = !eye || bed.middle.distanceTo(this.eye) < SEEN_M + CELL_M;

    // A few plants a frame are asked where the ground really is, in turn.
    const all = this.beds.length;
    for (let k = 0; k < 6 && all > 0; k += 1) {
      const bed = this.beds[this.next % all]!;
      this.next += 1;
      if (!bed.mesh.visible) continue;
      let moved = false;
      bed.plants.forEach((plant, i) => {
        const ground = groundAt(plant.planted.at);
        if (ground === null || Math.abs(ground - plant.y) < 0.12) return;
        plant.y = ground;
        this.plant(bed, i);
        moved = true;
      });
      if (moved) bed.mesh.instanceMatrix.needsUpdate = true;
    }

    const { dummy } = this;
    BERTHS.forEach(([lng, lat, bearingDeg], i) => {
      // She lifts and rolls on what is left of the swell this far up the river.
      dummy.position.set(east(lng), WATER_LEVEL_M - 0.1 + Math.sin(timeS * 0.9 + i * 1.7) * 0.07, south(lat));
      dummy.rotation.set(Math.sin(timeS * 0.7 + i * 2.3) * 0.02, Math.PI - (bearingDeg * Math.PI) / 180, Math.sin(timeS * 1.1 + i) * 0.035, 'YXZ');
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.boats.setMatrixAt(i, dummy.matrix);
    });
    this.boats.instanceMatrix.needsUpdate = true;

    FLOCKS.forEach(({ at, heightM, birds }, f) => {
      const mesh = this.flocks[f]!;
      const [x, z] = [east(at[0]), south(at[1])];
      mesh.visible = !eye || Math.hypot(x - this.eye.x, z - this.eye.z) < 1400;
      if (!mesh.visible) return;
      for (let i = 0; i < birds; i += 1) {
        const { position, headingRad, bankRad } = gullAt(i, f, timeS);
        dummy.position.set(x + position[0], heightM + position[1], z + position[2]);
        dummy.rotation.set(0, headingRad, bankRad, 'YXZ');
        dummy.scale.setScalar(1.5);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  dispose(): void {
    for (const geometry of [...Object.values(this.models), this.boats.geometry, this.flocks[0]?.geometry, ...this.surf.map(({ geometry }) => geometry)]) geometry?.dispose();
    this.signs.traverse((node) => {
      if (node instanceof THREE.Mesh) (node.geometry as THREE.BufferGeometry).dispose();
    });
    for (const material of this.letters) {
      material.map?.dispose();
      material.dispose();
    }
    for (const mesh of [...this.beds.map(({ mesh }) => mesh), this.boats, ...this.flocks]) mesh.dispose();
    this.solid.dispose();
    this.feathers.dispose();
    this.sea.dispose();
    this.group.removeFromParent();
  }

  private plant(bed: Bed, i: number): void {
    const { planted, x, y, z } = bed.plants[i]!;
    const { dummy } = this;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, Math.PI - (planted.bearingDeg * Math.PI) / 180, 0);
    dummy.scale.setScalar(planted.scale);
    dummy.updateMatrix();
    bed.mesh.setMatrixAt(i, dummy.matrix);
  }

  /** Tall white letters on an iron frame, looking north over the river at the city. */
  private roofSign({ at, footM, lettersM, text }: (typeof LODGE_SIGNS)[number]): THREE.Group {
    const group = new THREE.Group();
    const [wide, tall] = [text.length * ROOF_SIGN.perLetterM, ROOF_SIGN.tallM];
    const b = new GeoBatch();
    const IRON = '#2a2d2f';
    const posts = Math.max(3, Math.round(wide / 3.2));
    for (let i = 0; i <= posts; i += 1) {
      const x = -wide / 2 + (wide * i) / posts;
      b.box('part', [0.12, lettersM + tall - footM, 0.12], [x, (lettersM + tall + footM) / 2, 0.3], IRON);
      b.beam('part', [x, footM, 1.9], [x, lettersM + tall * 0.6, 0.3], 0.08, IRON);
    }
    for (const y of [lettersM + 0.1, lettersM + tall - 0.1]) b.box('part', [wide, 0.1, 0.1], [0, y, 0.24], IRON);
    const frame = new THREE.Mesh(single(b), this.solid);
    frame.castShadow = true;
    group.add(frame);
    if (typeof document !== 'undefined') {
      const map = paint(1024, 160, (ctx) => {
        ctx.clearRect(0, 0, 1024, 160);
        ctx.fillStyle = '#f6f3ea';
        ctx.font = '900 132px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 512, 86, 1004);
      });
      map.anisotropy = 8;
      const material = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, roughness: 0.7, emissive: '#fff4dc', emissiveMap: map, emissiveIntensity: roofSignGlow(0) });
      this.letters.push(material);
      // North is −z: the letters are turned to face it.
      const face = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall).rotateY(Math.PI), material);
      face.position.set(0, lettersM + tall / 2, 0.16);
      group.add(face);
    }
    group.position.set(east(at[0]), 0, south(at[1]));
    return group;
  }
}
