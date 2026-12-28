/** Everything that stands on Porto's pavements, modelled once and shared by every chunk: lamps, lights, trees, name posts, balconies. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { halo, paint } from './decals';
import { GeoBatch, ellipsoid } from './geometry';
import { patched } from './pbrMaterials';
import type { Aspect } from './signals';

const IRON = '#1d2422';
const STEEL = '#6f767a';

/** Leaves right in front of the camera thin out to nothing: it often rides through a crown, and one card would fill the view. */
const PARTING = `#include <clipping_planes_fragment>
{
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (smoothstep(2.4, 4.4, length(vViewPosition)) <= grain) discard;
}`;

/** Merge a batch that uses a single material into one geometry. */
function bake(batch: GeoBatch): THREE.BufferGeometry {
  const material = new THREE.MeshBasicMaterial();
  const mesh = batch.build({ part: material }).children[0] as THREE.Mesh;
  material.dispose();
  return mesh.geometry;
}

/** Height and reach of the light on each kind of lamp, metres. */
export const LAMP_HEADS = [
  { y: 4.15, out: 0 },
  { y: 8.7, out: 2.3 },
] as const;

/** Porto's green-black cast-iron lantern. */
function lanternPost(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.cylinder('part', [0.17, 0.21, 0.22], [0, 0.11, 0], IRON, 10);
  b.cylinder('part', [0.1, 0.16, 0.5], [0, 0.47, 0], IRON, 10);
  b.cylinder('part', [0.13, 0.13, 0.06], [0, 0.75, 0], IRON, 10);
  b.cylinder('part', [0.045, 0.07, 2.7], [0, 2.1, 0], IRON, 9);
  b.cylinder('part', [0.08, 0.08, 0.06], [0, 2.75, 0], IRON, 9);
  b.beam('part', [-0.3, 3.2, 0], [0.3, 3.2, 0], 0.03, IRON);
  b.cylinder('part', [0.12, 0.05, 0.3], [0, 3.55, 0], IRON, 8);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) b.beam('part', [x * 0.1, 3.7, z * 0.1], [x * 0.19, 4.36, z * 0.19], 0.022, IRON);
  b.cylinder('part', [0.12, 0.31, 0.2], [0, 4.46, 0], IRON, 4, [0, Math.PI / 4, 0]);
  b.cylinder('part', [0.02, 0.1, 0.2], [0, 4.66, 0], IRON, 8);
  return bake(b);
}

function lanternGlass(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.25, 0.14, 0.62, 4, 1).rotateY(Math.PI / 4).translate(0, 4.04, 0);
}

function avenuePost(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.cylinder('part', [0.12, 0.14, 0.8], [0, 0.4, 0], '#4a5054', 10);
  b.cylinder('part', [0.055, 0.1, 8.2], [0, 4.5, 0], '#5b6165', 10);
  b.beam('part', [0, 8.5, 0], [0, 8.85, 1.7], 0.07, '#5b6165');
  b.box('part', [0.26, 0.1, 0.8], [0, 8.86, 2.1], '#4a5054');
  return bake(b);
}

function avenueGlass(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(0.2, 0.03, 0.64).translate(0, 8.8, 2.12);
}

/** A pole with a three-lamp head at eye height for the first in line. The arm is separate. */
function signalPole(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.cylinder('part', [0.055, 0.065, 3.4], [0, 1.7, 0], STEEL, 10);
  b.cylinder('part', [0.12, 0.14, 0.18], [0, 0.09, 0], STEEL, 10);
  signalHead(b, 2.45, 0, 0.16);
  return bake(b);
}

/** One metre of arm towards the road, stretched to the width of it. */
function signalArm(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.beam('part', [0, 5.55, 0], [-1, 5.75, 0], 0.09, STEEL);
  return bake(b);
}

function signalMast(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.cylinder('part', [0.075, 0.1, 5.7], [0, 2.85, 0], STEEL, 10);
  return bake(b);
}

function hangingHead(): THREE.BufferGeometry {
  const b = new GeoBatch();
  signalHead(b, 4.75, 0, 0.1);
  b.beam('part', [0, 5.7, 0], [0, 5.4, 0.1], 0.05, STEEL);
  return bake(b);
}

/** Lamps are stacked red, amber, green, 0.3 m apart, facing +z. */
function signalHead(b: GeoBatch, bottom: number, x: number, z: number): void {
  b.box('part', [0.34, 1.02, 0.2], [x, bottom + 0.5, z], '#17191b');
  b.box('part', [0.5, 1.2, 0.02], [x, bottom + 0.5, z - 0.02], '#17191b');
  for (const y of [0.2, 0.5, 0.8]) b.add('part', new THREE.CylinderGeometry(0.135, 0.135, 0.17, 12, 1, true, Math.PI * 0.5, Math.PI).rotateX(Math.PI / 2), [x, bottom + y, z + 0.16], '#17191b');
}

/** Offsets of the two sets of lenses: on the pole and on the arm. */
export const SIGNAL_LENSES = { pole: { bottom: 2.45, z: 0.27 }, arm: { bottom: 4.75, z: 0.21 } } as const;

function namePost(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.cylinder('part', [0.03, 0.035, 3], [0, 1.5, 0], '#3c4246', 8);
  b.box('part', [1.41, 0.48, 0.07], [0, 2.72, 0], '#e8e6df');
  return bake(b);
}

/**
 * A stone slab on brackets, one metre wide, standing off the wall towards +z.
 * @param lean a phone draws thousands of these: the slab and its rail, without the brackets
 */
function balcony(lean: boolean): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.box('part', [1.04, 0.12, 0.62], [0, 0, 0.31], '#b5ac9b');
  if (!lean) for (const x of [-0.36, 0.36]) b.box('part', [0.09, 0.2, 0.34], [x, -0.15, 0.17], '#a69d8c');
  b.box('part', [1.05, 0.04, 0.045], [0, 1.03, 0.585], IRON);
  return bake(b);
}

/** Its railing: a front and two returns, with the ironwork painted on. */
function balconyRailing(): THREE.BufferGeometry {
  const returned = (side: number): THREE.BufferGeometry => {
    const panel = new THREE.PlaneGeometry(0.58, 1);
    const uv = panel.getAttribute('uv');
    for (let i = 0; i < 4; i += 1) uv.setX(i, uv.getX(i) * 0.5);
    return panel.rotateY(Math.PI / 2).translate(side * 0.515, 0.55, 0.3);
  };
  const panels = [new THREE.PlaneGeometry(1.03, 1).translate(0, 0.55, 0.585), returned(-1), returned(1)];
  const railing = mergeGeometries(panels);
  for (const panel of panels) panel.dispose();
  return railing;
}

/** Uprights, rails, and scrolls between them. */
function wroughtIron(): THREE.Texture {
  const texture = paint(256, 256, (ctx) => {
    ctx.fillStyle = 'rgba(29,36,34,0.004)';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = ctx.fillStyle = IRON;
    for (const [y, thick] of [[0, 11], [44, 6], [196, 6], [244, 9]] as const) ctx.fillRect(0, y, 256, thick);
    for (let k = 0; k <= 8; k += 1) ctx.fillRect(Math.min(251, k * 32 - (k === 0 ? 0 : 2.5)), 0, 5, 256);
    ctx.lineWidth = 3.4;
    for (let k = 0; k < 8; k += 1) {
      const x = 16 + k * 32;
      ctx.beginPath();
      ctx.arc(x, 27, 11, 0, Math.PI * 2);
      ctx.moveTo(x + 12, 222);
      ctx.ellipse(x, 222, 12, 17, 0, 0, Math.PI * 2);
      // Two scrolls curling away from each other in the middle.
      for (const s of [-1, 1]) {
        ctx.moveTo(x, 120 + s * 60);
        ctx.quadraticCurveTo(x + s * 15, 120 + s * 44, x + s * 9, 120 + s * 22);
        ctx.quadraticCurveTo(x + s * 2, 120 + s * 14, x, 120);
      }
      ctx.stroke();
    }
  });
  texture.anisotropy = 8;
  return texture;
}

/** A granite bollard, worn round at the top. */
function bollard(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.cylinder('part', [0.13, 0.16, 0.72], [0, 0.36, 0], '#a9a294', 10);
  b.cylinder('part', [0.15, 0.15, 0.05], [0, 0.6, 0], '#8f897c', 10);
  b.add('part', ellipsoid(0.14, 0.1, 0.14, 10), [0, 0.74, 0], '#b4ad9e');
  return bake(b);
}

/** The city's green cast-iron litter bin on its post. */
function litterBin(): THREE.BufferGeometry {
  const b = new GeoBatch();
  const GREEN = '#1f4a36';
  b.cylinder('part', [0.05, 0.07, 0.3], [0, 0.15, 0], '#16221d', 8);
  b.cylinder('part', [0.24, 0.2, 0.62], [0, 0.6, 0], GREEN, 12);
  b.cylinder('part', [0.255, 0.255, 0.05], [0, 0.9, 0], '#163a2a', 12);
  b.cylinder('part', [0.21, 0.21, 0.04], [0, 0.5, 0], '#2c624a', 12);
  b.add('part', ellipsoid(0.23, 0.09, 0.23, 10), [0, 0.98, 0], GREEN);
  return bake(b);
}

/** A red pillar box of the CTT: its slot looks towards +z. */
function pillarBox(): THREE.BufferGeometry {
  const b = new GeoBatch();
  const RED = '#b3231f';
  b.cylinder('part', [0.24, 0.26, 0.14], [0, 0.07, 0], '#1c1c1e', 12);
  b.cylinder('part', [0.22, 0.22, 1.05], [0, 0.66, 0], RED, 14);
  b.cylinder('part', [0.235, 0.235, 0.07], [0, 0.98, 0], '#efe9da', 14);
  b.cylinder('part', [0.26, 0.24, 0.07], [0, 1.2, 0], '#8f1a17', 14);
  b.add('part', ellipsoid(0.25, 0.14, 0.25, 12), [0, 1.24, 0], RED);
  b.box('part', [0.2, 0.035, 0.03], [0, 1.08, 0.215], '#15151a');
  return bake(b);
}

/** A round café table with two chairs drawn up to it, across x. */
function cafeTable(): THREE.BufferGeometry {
  const b = new GeoBatch();
  const [STEEL, TOP, CANE] = ['#8f9699', '#d9d4c8', '#b08a55'];
  b.cylinder('part', [0.36, 0.36, 0.03], [0, 0.74, 0], TOP, 14);
  b.cylinder('part', [0.03, 0.03, 0.7], [0, 0.38, 0], STEEL, 6);
  b.cylinder('part', [0.2, 0.22, 0.03], [0, 0.02, 0], STEEL, 10);
  for (const side of [-1, 1]) {
    const x = side * 0.68;
    b.box('part', [0.4, 0.035, 0.4], [x, 0.45, 0], CANE);
    b.box('part', [0.035, 0.42, 0.38], [x + side * 0.19, 0.68, 0], CANE);
    for (const dx of [-0.17, 0.17]) for (const dz of [-0.17, 0.17]) b.box('part', [0.03, 0.45, 0.03], [x + dx, 0.225, dz], STEEL);
  }
  return bake(b);
}

/** Its parasol: white, to be dyed whatever the café has chosen. */
function parasol(): THREE.BufferGeometry {
  const b = new GeoBatch();
  b.cylinder('part', [0.022, 0.022, 2.35], [0.32, 1.18, 0.32], '#d8d8d8', 6);
  b.cylinder('part', [0.06, 1.28, 0.42], [0.32, 2.36, 0.32], '#ffffff', 8);
  b.cylinder('part', [1.28, 1.28, 0.1], [0.32, 2.12, 0.32], '#f2f2f2', 8);
  return bake(b);
}

/** A line of washing hung out beyond a balcony's rail, which stands off the wall towards +z. */
function laundry(): THREE.BufferGeometry {
  const b = new GeoBatch();
  const LINE_Z = 0.74;
  for (const x of [-0.56, 0.56]) b.box('part', [0.025, 0.025, 0.2], [x, 0.98, LINE_Z - 0.08], IRON);
  b.box('part', [1.14, 0.012, 0.012], [0, 0.98, LINE_Z], '#d9d9d2');
  // A sheet, two shirts, a towel and a pair of trousers, each a little out of true.
  const cloths: [x: number, wide: number, drop: number, color: string][] = [[-0.4, 0.3, 0.78, '#f3efe6'], [-0.1, 0.2, 0.46, '#5f8fc4'], [0.1, 0.17, 0.42, '#c9463d'], [0.3, 0.19, 0.62, '#e8c66a'], [0.49, 0.13, 0.7, '#3d4c66']];
  cloths.forEach(([x, wide, drop, color], i) => b.add('part', new THREE.BoxGeometry(wide, drop, 0.012), [x, 0.98 - drop / 2, LINE_Z + (i % 2 ? 0.012 : -0.008)], color, [(i % 3) * 0.035 - 0.03, 0, 0]));
  return bake(b);
}

/** A length of trunk or branch, thicker at the foot. */
function limb(b: GeoBatch, from: THREE.Vector3, to: THREE.Vector3, footRadius: number, tipRadius: number, color: string): void {
  const along = to.clone().sub(from);
  const geometry = new THREE.CylinderGeometry(tipRadius, footRadius, along.length(), 6, 1, true);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize()));
  b.add('part', geometry, [(from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2], color);
}

/**
 * A tree one unit tall. The broad one forks into five boughs and a leader, each carrying its own clump of leaves, so the crown
 * has hollows and sky between its masses; the slim one is a single column. Leaves are clusters on cards, lit as if the whole
 * crown were one rounded shape and darkened towards its heart, where leaves shade each other.
 */
function tree(slim: boolean): { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry } {
  const b = new GeoBatch();
  const bark = slim ? '#62554a' : '#7c7264';
  const foot = slim ? '#4b4138' : '#5f574c';
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const centre = v(0, slim ? 0.58 : 0.68, 0);
  const reach = slim ? v(0.12, 0.4, 0.12) : v(0.33, 0.27, 0.33);
  /** Where a card goes, how big it is, and which way it faces. */
  const leaves: { at: THREE.Vector3; size: number; face: THREE.Vector3 }[] = [];

  if (slim) {
    limb(b, v(0, 0, 0), v(0, 0.04, 0), 0.04, 0.025, foot);
    limb(b, v(0, 0.04, 0), v(0.004, 0.62, 0), 0.025, 0.01, bark);
    const count = 36;
    for (let k = 0; k < count; k += 1) {
      const y = 1 - (2 * (k + 0.5)) / count;
      const ring = Math.sqrt(1 - y * y);
      const turn = k * 2.399963;
      const depth = 0.72 + ((k * 7) % 5) * 0.075;
      const out = v(Math.cos(turn) * ring, y, Math.sin(turn) * ring);
      leaves.push({ at: out.clone().multiply(reach).multiplyScalar(depth).add(centre), size: 0.2, face: out });
    }
  } else {
    // Roots, a bole with a lean in it, and the fork.
    limb(b, v(0, 0, 0), v(0, 0.045, 0), 0.064, 0.04, foot);
    limb(b, v(0, 0.045, 0), v(0.008, 0.22, 0.004), 0.04, 0.032, bark);
    const fork = v(-0.004, 0.4, 0);
    limb(b, v(0.008, 0.22, 0.004), fork, 0.032, 0.027, bark);
    const clump = (tip: THREE.Vector3, radius: number, cards: number, seed: number): void => {
      for (let k = 0; k < cards; k += 1) {
        const y = 1 - (2 * (k + 0.5)) / cards;
        const ring = Math.sqrt(1 - y * y);
        const turn = (k + seed) * 2.399963;
        const out = v(Math.cos(turn) * ring, y * 0.8, Math.sin(turn) * ring);
        leaves.push({ at: tip.clone().addScaledVector(out, radius * (0.7 + ((k + seed) % 3) * 0.15)), size: 0.25 + ((k + seed) % 3) * 0.03, face: out });
      }
    };
    const shoulder = v(0.012, 0.58, 0.008);
    const top = v(0.01, 0.78, -0.012);
    limb(b, fork, shoulder, 0.024, 0.016, bark);
    limb(b, shoulder, top, 0.016, 0.007, bark);
    clump(top, 0.13, 8, 0);
    for (let k = 0; k < 5; k += 1) {
      const turn = k * 1.2566 + 0.4;
      const far = 0.2 + (k % 2) * 0.03;
      const from = v(fork.x, 0.33 + (k % 3) * 0.035, fork.z);
      const elbow = v(Math.cos(turn) * far * 0.55, 0.47 + (k % 2) * 0.04, Math.sin(turn) * far * 0.55);
      const tip = v(Math.cos(turn + 0.25) * far, 0.61 + ((k * 2) % 3) * 0.05, Math.sin(turn + 0.25) * far);
      const twig = v(Math.cos(turn - 0.75) * far * 0.82, elbow.y + 0.08, Math.sin(turn - 0.75) * far * 0.82);
      limb(b, from, elbow, 0.021, 0.013, bark);
      limb(b, elbow, tip, 0.013, 0.005, bark);
      limb(b, elbow, twig, 0.009, 0.004, bark);
      clump(tip, 0.125, 7, k * 3 + 1);
      clump(twig, 0.095, 4, k * 5 + 2);
    }
  }

  const cards: THREE.BufferGeometry[] = [];
  leaves.forEach(({ at, size, face }, k) => {
    const card = new THREE.PlaneGeometry(size, size);
    const turned = new THREE.Quaternion().setFromUnitVectors(v(0, 0, 1), face.clone().add(v(Math.sin(k * 5.1) * 0.55, Math.cos(k * 3.7) * 0.45, Math.sin(k * 2.3) * 0.55)).normalize());
    card.applyQuaternion(turned).translate(at.x, at.y, at.z);
    // Lit as part of the whole crown, not as a flat card.
    const out = at.clone().sub(centre).divide(reach);
    const outer = Math.min(1, out.length());
    out.normalize();
    const normals = card.getAttribute('normal');
    const shade = new Float32Array(12);
    for (let i = 0; i < 4; i += 1) {
      normals.setXYZ(i, out.x, out.y * 0.8 + 0.35, out.z);
      // Darker underneath and inside, as if the leaves shaded each other.
      const light = 0.3 + 0.56 * outer * outer * (0.55 + 0.45 * Math.max(0, Math.min(1, 0.5 + 0.5 * out.y))) + 0.1 * ((k * 3) % 4) * 0.33;
      shade.set([light, light, light * 0.9], i * 3);
    }
    card.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    cards.push(card);
  });
  const crown = mergeGeometries(cards);
  for (const card of cards) card.dispose();
  return { trunk: bake(b), crown };
}

/** Wind in the leaves: the whole crown leans a little and each clump shivers on its own. Heights are in tree units. */
const SWAY = /* glsl */ `#include <begin_vertex>
{
  #ifdef USE_INSTANCING
    float where = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
  #else
    float where = 0.0;
  #endif
  float aloft = smoothstep(0.3, 1.0, position.y);
  float lean = sin(uTime * 0.9 + where) * 0.6 + sin(uTime * 2.3 + where * 1.7) * 0.4;
  float shiver = sin(uTime * 4.1 + where + position.x * 23.0 + position.z * 17.0);
  transformed.xz += (vec2(0.014, 0.009) * lean + vec2(0.004, -0.005) * shiver) * aloft;
  transformed.y += 0.003 * shiver * aloft;
}`;

function leafTexture(base: readonly [number, number, number]): THREE.Texture {
  const texture = paint(256, 256, (ctx) => {
    let seed = 7;
    const random = (): number => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
    // Pale edges would show as a halo in the mipmaps, so fill the empty part with leaf colour first.
    ctx.fillStyle = `rgba(${base.join(',')},0.004)`;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 230; i += 1) {
      const r = Math.sqrt(random()) * 104;
      const a = random() * Math.PI * 2;
      const tone = 0.62 + random() * 0.72;
      ctx.save();
      ctx.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
      ctx.rotate(random() * Math.PI * 2);
      ctx.fillStyle = `rgb(${base.map((c) => Math.min(255, Math.round(c * tone))).join(',')})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13 + random() * 6, 5.5 + random() * 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export const LENS_COLORS: Record<Aspect, { on: THREE.Color; off: THREE.Color; slot: number }> = {
  green: { on: new THREE.Color(0.1, 3.4, 1.5), off: new THREE.Color(0.01, 0.05, 0.03), slot: 0 },
  amber: { on: new THREE.Color(4, 1.7, 0.12), off: new THREE.Color(0.07, 0.035, 0.005), slot: 1 },
  red: { on: new THREE.Color(4, 0.16, 0.08), off: new THREE.Color(0.08, 0.008, 0.006), slot: 2 },
};

/** Shared models and materials. One set per engine. */
export class PropKit {
  readonly lanternPost = lanternPost();
  readonly lanternGlass = lanternGlass();
  readonly avenuePost = avenuePost();
  readonly avenueGlass = avenueGlass();
  readonly signalPole = signalPole();
  readonly signalMast = signalMast();
  readonly signalArm = signalArm();
  readonly hangingHead = hangingHead();
  readonly lens = new THREE.CircleGeometry(0.115, 16);
  readonly namePost = namePost();
  readonly balcony: THREE.BufferGeometry;
  readonly balconyRailing = balconyRailing();
  readonly pool = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  readonly bollard = bollard();
  readonly litterBin = litterBin();
  readonly pillarBox = pillarBox();
  readonly cafeTable = cafeTable();
  readonly parasol = parasol();
  readonly laundry = laundry();
  readonly trees = [tree(false), tree(true)] as const;

  readonly metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.25 });
  /** Stone, cane and cloth: nothing that shines. */
  readonly matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
  readonly glow = new THREE.MeshStandardMaterial({ color: '#e9dcc0', emissive: '#ffb45e', emissiveIntensity: 0, roughness: 0.3 });
  readonly lensLight = new THREE.MeshBasicMaterial();
  /** Blended rather than cut out, so the bars thin out with distance instead of vanishing. */
  readonly wrought = new THREE.MeshStandardMaterial({ map: wroughtIron(), roughness: 0.5, metalness: 0.3, transparent: true, alphaTest: 0.06, side: THREE.DoubleSide });
  readonly bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  readonly leaves: readonly THREE.MeshStandardMaterial[];
  /** Warm light on the pavement under a lamp, and the bloom around it. */
  readonly poolLight = new THREE.MeshBasicMaterial({ map: halo(0.42), color: '#ff9f45', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 });
  readonly haloLight = new THREE.PointsMaterial({ map: halo(0.12), color: '#ffa855', size: 2.6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });

  private readonly wind = { uTime: { value: 0 } };

  constructor(lean = false) {
    this.balcony = balcony(lean);
    // Deep summer greens: plane trees and holm oaks, not a lawn.
    this.leaves = ([[72, 94, 40], [46, 70, 40]] as const).map((green) =>
      patched(new THREE.MeshStandardMaterial({ map: leafTexture(green), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82 }), {
        key: 'porto-leaves',
        uniforms: this.wind,
        vertex: [
          ['#include <common>', '#include <common>\nuniform float uTime;'],
          ['#include <begin_vertex>', SWAY],
        ],
        fragment: [['#include <clipping_planes_fragment>', PARTING]],
      }),
    );
  }

  /** Wind moves the leaves. */
  tick(timeS: number): void {
    this.wind.uTime.value = timeS % 4096;
  }

  setNight(night: number): void {
    this.glow.emissiveIntensity = night * 4.2;
    this.poolLight.opacity = night * 0.34;
    this.haloLight.opacity = night * 0.42;
  }

  dispose(): void {
    const { lanternPost: a, lanternGlass: b, avenuePost: c, avenueGlass: d, signalPole: e, signalMast: f, signalArm: g, hangingHead: h, lens, namePost: i, balcony: j, balconyRailing: k, pool, trees } = this;
    for (const geometry of [a, b, c, d, e, f, g, h, lens, i, j, k, pool, this.bollard, this.litterBin, this.pillarBox, this.cafeTable, this.parasol, this.laundry, ...trees.flatMap(({ trunk, crown }) => [trunk, crown])]) geometry.dispose();
    for (const material of [this.metal, this.matte, this.glow, this.lensLight, this.wrought, this.bark, ...this.leaves, this.poolLight, this.haloLight]) {
      if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
      material.dispose();
    }
  }
}
