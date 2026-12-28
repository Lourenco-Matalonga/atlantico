/**
 * Five buildings nobody would mistake for another city's, modelled from their real footprints and proportions:
 * the clock tower and granite crown of the Câmara Municipal, the Felgueiras lighthouse on its mole, the Pérgola da Foz,
 * the Castelo do Queijo and the Casa da Música. Each stands on the plot the map gives it.
 */
import * as THREE from 'three';
import { GeoBatch } from './geometry';
import { metersBetween } from './geoPhysics';
import { CAMARA_FRONT, CAMARA_ROOF_M, CAMARA_TOWER_M, FAROL, FAROL_SHORE, FAROL_TOWER_M, MUSICA, MUSICA_RING, MUSICA_ROOF_M, PERGOLA_LINE, QUEIJO_RING, QUEIJO_WALL_M, getHero, heroLocal, type HeroId } from './heroSites';
import type { LngLat } from './types';

type Vec3 = readonly [number, number, number];
type Flat = readonly [x: number, z: number];

const GRANITE = '#b9ae9b';
const GRANITE_LIGHT = '#d4cab6';
const GRANITE_DARK = '#7d7567';
const COPPER = '#5f8a7b';
const IRON = '#2b2e31';
const OCHRE = '#dcb65c';
const OCHRE_LIGHT = '#ecd088';
const CONCRETE = '#e8e6df';
const CONCRETE_SHADE = '#cfcdc6';

export interface HeroModel {
  id: HeroId;
  group: THREE.Group;
  at: LngLat;
  bearingDeg: number;
  /** What moves or glows: asked for every frame the model is in view. @param night 0..1 */
  tick?(timeS: number, night: number): void;
}

/** Triangles with a face normal each: stone cut flat, never rounded off. */
function facets(triangles: readonly (readonly [Vec3, Vec3, Vec3])[]): THREE.BufferGeometry {
  const position = new Float32Array(triangles.length * 9);
  const normal = new Float32Array(triangles.length * 9);
  const [ab, ac, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  triangles.forEach(([a, b, c], i) => {
    position.set([...a, ...b, ...c], i * 9);
    ab.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    ac.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    n.crossVectors(ab, ac).normalize();
    for (let k = 0; k < 3; k += 1) n.toArray(normal, i * 9 + k * 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(triangles.length * 6), 2));
  return geometry;
}

/** The two triangles of a four-cornered face, turned so that it looks away from `inside`. */
function quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, inside: Vec3): (readonly [Vec3, Vec3, Vec3])[] {
  const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
  const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const outward = nx * (a[0] - inside[0]) + ny * (a[1] - inside[1]) + nz * (a[2] - inside[2]) >= 0;
  return outward ? [[a, b, c], [a, c, d]] : [[a, c, b], [a, d, c]];
}

/** A ring pushed out from its middle (or pulled in), and moved aside. */
function scaled(ring: readonly Flat[], factor: number, [dx, dz]: Flat = [0, 0]): Flat[] {
  const cx = ring.reduce((sum, [x]) => sum + x, 0) / ring.length;
  const cz = ring.reduce((sum, [, z]) => sum + z, 0) / ring.length;
  return ring.map(([x, z]) => [cx + (x - cx) * factor + dx, cz + (z - cz) * factor + dz]);
}

/** Walls between two rings of the same number of corners, one above the other. */
function skin(lower: readonly Flat[], y0: number, upper: readonly Flat[], y1: number): (readonly [Vec3, Vec3, Vec3])[] {
  const cx = lower.reduce((sum, [x]) => sum + x, 0) / lower.length;
  const cz = lower.reduce((sum, [, z]) => sum + z, 0) / lower.length;
  const inside: Vec3 = [cx, (y0 + y1) / 2, cz];
  return lower.flatMap((from, i) => {
    const to = lower[(i + 1) % lower.length]!;
    const [fromUp, toUp] = [upper[i]!, upper[(i + 1) % upper.length]!];
    return quad([from[0], y0, from[1]], [to[0], y0, to[1]], [toUp[0], y1, toUp[1]], [fromUp[0], y1, fromUp[1]], inside);
  });
}

/** A fan of triangles from a middle point out to a ring of corners, looking up. */
function fan(middle: Vec3, ring: readonly Vec3[]): (readonly [Vec3, Vec3, Vec3])[] {
  return ring.map((from, i) => {
    const to = ring[(i + 1) % ring.length]!;
    const up = (from[2] - middle[2]) * (to[0] - middle[0]) - (from[0] - middle[0]) * (to[2] - middle[2]) >= 0;
    return up ? ([middle, from, to] as const) : ([middle, to, from] as const);
  });
}

/** A flat lid on a ring, looking up. */
function lid(ring: readonly Flat[], y: number): (readonly [Vec3, Vec3, Vec3])[] {
  const cx = ring.reduce((sum, [x]) => sum + x, 0) / ring.length;
  const cz = ring.reduce((sum, [, z]) => sum + z, 0) / ring.length;
  return fan([cx, y, cz], ring.map(([x, z]) => [x, y, z] as const));
}

/** A pediment: a triangle this wide and high, this deep, standing on its long side and looking along +z. */
function gable(width: number, height: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape([new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0), new THREE.Vector2(0, height)]);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

/** A square block with cut corners, standing on `y0`. */
function prism(half: number, cut: number, height: number): THREE.BufferGeometry {
  const c = half - cut;
  const shape = new THREE.Shape(([[c, -half], [half, -c], [half, c], [c, half], [-c, half], [-half, c], [-half, -c], [-c, -half]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

function block(b: GeoBatch, half: number, cut: number, y0: number, y1: number, color = GRANITE, material = 'stone'): void {
  b.add(material, prism(half, cut, y1 - y0), [0, y0, 0], color);
}

function cornice(b: GeoBatch, half: number, cut: number, y: number, reach: number): void {
  block(b, half + reach * 0.4, cut, y, y + 0.4, GRANITE_LIGHT);
  block(b, half + reach * 0.75, cut, y + 0.4, y + 0.8, GRANITE_LIGHT);
  block(b, half + reach, cut, y + 0.8, y + 1.2, GRANITE_LIGHT);
}

/** A stone rail on turned balusters between two points. */
function rail(b: GeoBatch, from: Vec3, to: Vec3, color: string, heightM = 1, everyM = 0.42, material = 'stone'): void {
  const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const lift = (p: Vec3, h: number): Vec3 => [p[0], p[1] + h, p[2]];
  b.beam(material, lift(from, heightM), lift(to, heightM), 0.16, color, 0.26);
  b.beam(material, lift(from, 0.08), lift(to, 0.08), 0.16, color, 0.26);
  const count = Math.max(1, Math.round(length / everyM));
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    b.cylinder(material, [0.055, 0.085, heightM - 0.16], [from[0] + (to[0] - from[0]) * t, from[1] + heightM / 2 + 0.04, from[2] + (to[2] - from[2]) * t], color, 6);
  }
}

function urn(b: GeoBatch, [x, y, z]: Vec3, scale: number, color = GRANITE_LIGHT): void {
  b.box('stone', [0.5 * scale, 0.5 * scale, 0.5 * scale], [x, y + 0.25 * scale, z], color);
  b.add('stone', new THREE.SphereGeometry(0.34 * scale, 9, 7).scale(1, 1.25, 1), [x, y + 0.9 * scale, z], color);
  b.add('stone', new THREE.ConeGeometry(0.17 * scale, 0.7 * scale, 7), [x, y + 1.6 * scale, z], color);
}

const HOUR = (Math.PI * 2) / 12;

/**
 * The Paços do Concelho's tower, seventy metres of granite over the head of the Avenida, and the crown of its south front:
 * balustrade, urns and the pediment with the city's arms. The hands of its four clocks tell the time of the machine's own clock.
 */
function camara(): HeroModel {
  const site = getHero('camara');
  const b = new GeoBatch();
  const base = CAMARA_ROOF_M;
  // The shaft above the roofs: a square tower with chamfered corners, pilasters at each, and one tall light per face.
  block(b, 5.6, 0.7, 0, base + 1, GRANITE);
  block(b, 5.2, 0.7, base + 1, 46, GRANITE);
  cornice(b, 5.2, 0.7, 46, 0.9);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    b.box('stone', [0.95, 46 - base, 0.3], [sx * 3.9, (46 + base) / 2, sz * 5.28], GRANITE_LIGHT);
    b.box('stone', [0.3, 46 - base, 0.95], [sx * 5.28, (46 + base) / 2, sz * 3.9], GRANITE_LIGHT);
  }
  for (const turn of [0, 1, 2, 3]) {
    const angle = (turn * Math.PI) / 2;
    const out = (d: number, y: number, aside = 0): Vec3 => [Math.sin(angle) * d + Math.cos(angle) * aside, y, Math.cos(angle) * d - Math.sin(angle) * aside];
    const face: Vec3 = [0, angle, 0];
    // A tall round-headed window in a moulded frame.
    b.add('stone', new THREE.BoxGeometry(2.6, 8.6, 0.3), out(5.26, 38.4), GRANITE_LIGHT, face);
    b.add('dark', new THREE.BoxGeometry(1.7, 7.4, 0.36), out(5.3, 38.2), '#15130f', face);
    b.add('dark', new THREE.CylinderGeometry(0.85, 0.85, 0.36, 18, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), out(5.3, 41.9), '#15130f', face);
    b.add('stone', new THREE.BoxGeometry(3.2, 0.34, 0.7), out(5.4, 33.9), GRANITE_LIGHT, face);
    // The clock stage: a white dial two storeys high in a granite ring, hours marked in bronze.
    b.add('stone', new THREE.BoxGeometry(6.6, 7.4, 0.34), out(4.72, 51.2), GRANITE_LIGHT, face);
    b.add('clock', new THREE.CylinderGeometry(2.7, 2.7, 0.3, 40).rotateX(Math.PI / 2), out(4.86, 51.2), '#ffffff', face);
    b.add('stone', new THREE.TorusGeometry(2.86, 0.24, 8, 40), out(4.96, 51.2), GRANITE_LIGHT, face);
    for (let hour = 0; hour < 12; hour += 1) {
      const [dx, dy] = [Math.sin(hour * HOUR) * 2.28, Math.cos(hour * HOUR) * 2.28];
      b.add('metal', new THREE.BoxGeometry(hour % 3 === 0 ? 0.22 : 0.12, hour % 3 === 0 ? 0.62 : 0.4, 0.08), out(5.04, 51.2 + dy, dx), '#3a2f1c', [0, angle, -hour * HOUR]);
    }
    // The belfry: three round arches a side between coupled columns.
    for (const aside of [-2.1, 0, 2.1]) {
      b.add('dark', new THREE.BoxGeometry(1.25, 4.2, 0.4), out(3.62, 59.4, aside), '#14120e', face);
      b.add('dark', new THREE.CylinderGeometry(0.625, 0.625, 0.4, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), out(3.62, 61.5, aside), '#14120e', face);
    }
    for (const aside of [-3.2, -1.05, 1.05, 3.2]) b.cylinder('stone', [0.26, 0.3, 5.4], out(3.86, 59.9, aside), GRANITE_LIGHT, 10);
    rail(b, out(5.9, 56.2, -5.9), out(5.9, 56.2, 5.9), GRANITE_LIGHT, 1.05, 0.5);
    urn(b, out(5.9, 56.2, 5.9), 1.5);
  }
  block(b, 4.7, 0.7, 47.2, 55, GRANITE);
  cornice(b, 4.7, 0.7, 55, 1.25);
  block(b, 3.6, 0.6, 56.2, 62.8, GRANITE);
  cornice(b, 3.6, 0.6, 62.8, 0.8);
  // The copper cap: a four-sided dome that pinches into a lantern, a ball and the vane.
  const dome = [[3.7, 0], [3.5, 1.1], [2.7, 2.4], [1.5, 3.3], [0.95, 3.7], [0.95, 4.9], [1.2, 5.1], [0.5, 5.8], [0.16, 6.5]].map(([x, y]) => new THREE.Vector2(x, y));
  b.add('copper', new THREE.LatheGeometry(dome, 4).rotateY(Math.PI / 4), [0, 64, 0], COPPER);
  b.add('copper', new THREE.SphereGeometry(0.42, 12, 8), [0, CAMARA_TOWER_M + 0.6, 0], '#b48a3c');
  b.cylinder('metal', [0.05, 0.08, 2.4], [0, CAMARA_TOWER_M + 1.9, 0], IRON, 6);

  // The crown of the south front, either side of the tower: the avenue sees these against the sky.
  const [west, east] = CAMARA_FRONT.map((corner) => heroLocal(corner, site.at));
  const along = Math.hypot(east![0] - west![0], east![1] - west![1]) / 2;
  const front = 4.4;
  for (const side of [-1, 1]) {
    const [from, to] = [side * 6.4, side * along];
    rail(b, [from, base, front], [to, base, front], GRANITE_LIGHT, 1.1, 0.5);
    for (let k = 0; k <= 4; k += 1) urn(b, [from + ((to - from) * k) / 4, base + 1.1, front], 1.15);
    // The end pavilion: an attic storey with its own pediment.
    b.box('stone', [7.4, 3.6, 3], [side * (along - 3.7), base + 1.8, front - 1.4], GRANITE);
    b.add('stone', gable(8.2, 1.9, 3.3), [side * (along - 3.7), base + 3.6, front - 1.4], GRANITE_LIGHT);
  }
  // Over the door under the tower: the broken pediment with the arms of the city.
  b.box('stone', [11.2, 0.7, 1.5], [0, base + 0.35, front + 0.5], GRANITE_LIGHT);
  b.add('stone', new THREE.CylinderGeometry(1.35, 1.35, 0.5, 20).rotateX(Math.PI / 2), [0, base + 2.2, front + 0.9], GRANITE_LIGHT);
  b.add('metal', new THREE.CylinderGeometry(0.95, 0.95, 0.56, 20).rotateX(Math.PI / 2), [0, base + 2.2, front + 0.94], '#2d4f8c');
  for (const side of [-1, 1]) b.beam('stone', [side * 5.6, base + 0.8, front + 0.9], [side * 1.5, base + 2.9, front + 0.9], 0.5, GRANITE_LIGHT, 0.6);

  const materials = heroMaterials();
  const group = b.build(materials);
  // Hands for each of the four dials, turned by the tick.
  const hands: { hour: THREE.Mesh; minute: THREE.Mesh }[] = [];
  const handMaterial = new THREE.MeshStandardMaterial({ color: '#1b1814', roughness: 0.5, metalness: 0.4 });
  for (const turn of [0, 1, 2, 3]) {
    const angle = (turn * Math.PI) / 2;
    const dial = new THREE.Group();
    dial.position.set(Math.sin(angle) * 5.06, 51.2, Math.cos(angle) * 5.06);
    dial.rotation.y = angle;
    const hour = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 0.06).translate(0, 0.62, 0), handMaterial);
    const minute = new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.25, 0.06).translate(0, 0.98, 0.04), handMaterial);
    dial.add(hour, minute);
    group.add(dial);
    hands.push({ hour, minute });
  }
  const glow = materials.clock as THREE.MeshStandardMaterial;
  return {
    id: 'camara',
    group,
    at: site.at,
    bearingDeg: site.bearingDeg,
    tick(_timeS, night) {
      const now = new Date();
      const minutes = now.getMinutes() + now.getSeconds() / 60;
      for (const { hour, minute } of hands) {
        hour.rotation.z = -((now.getHours() % 12) + minutes / 60) * HOUR;
        minute.rotation.z = -(minutes / 60) * Math.PI * 2;
      }
      // Lit from behind after dark, as it is.
      glow.emissiveIntensity = night * 1.5;
    },
  };
}

/**
 * The Farolim de Felgueiras: a six-sided granite tower of 1886 with a red lantern, at the head of the mole that shelters
 * the river mouth. The model's zero is the tower's foot and +z looks out to sea along the mole, which runs back to the shore.
 */
function farol(): HeroModel {
  const site = getHero('farol');
  const b = new GeoBatch();
  const lengthM = metersBetween(FAROL, FAROL_SHORE);
  // The mole: a granite deck a hand above the map's ground, skirts down into the sea, and the storm wall along its north side.
  const half = 3.9;
  b.box('stone', [half * 2, 0.5, lengthM], [0, -0.18, -lengthM / 2], GRANITE);
  for (const side of [-1, 1]) b.add('stone', facets(quad([side * half, 0.07, 0], [side * half, 0.07, -lengthM], [side * (half + 1.5), -3.4, -lengthM], [side * (half + 1.5), -3.4, 0], [0, -1, -lengthM / 2])), [0, 0, 0], GRANITE_DARK);
  b.box('stone', [0.9, 1.35, lengthM - 7], [half - 0.45, 0.72, -(lengthM + 7) / 2], GRANITE_LIGHT);
  b.box('stone', [1.5, 0.22, lengthM - 7], [half - 0.45, 1.48, -(lengthM + 7) / 2], GRANITE);
  // The south side is open to the river behind an iron rail on posts.
  for (let z = -4; z > -lengthM; z -= 3.2) b.cylinder('metal', [0.05, 0.05, 1.05], [-half + 0.25, 0.6, z], IRON, 6);
  for (const y of [0.55, 1.08]) b.beam('metal', [-half + 0.25, y, -4], [-half + 0.25, y, -lengthM + 0.2], 0.05, IRON);
  for (let z = -9; z > -lengthM; z -= 14) b.cylinder('stone', [0.24, 0.3, 0.7], [-half + 1.1, 0.42, z], GRANITE_DARK, 8);
  // The round head the tower stands on, two steps up.
  b.cylinder('stone', [8.4, 9.6, 3.6], [0, -1.7, 1.2], GRANITE_DARK, 26);
  b.cylinder('stone', [7.6, 7.6, 0.36], [0, 0.18, 1.2], GRANITE, 26);
  b.cylinder('stone', [4.3, 4.3, 0.34], [0, 0.52, 0], GRANITE_LIGHT, 22);
  for (let k = 0; k < 20; k += 1) {
    const angle = Math.PI * 0.62 + (k / 19) * Math.PI * 1.76;
    b.cylinder('metal', [0.05, 0.05, 1.05], [Math.sin(angle) * 7.3, 0.88, 1.2 + Math.cos(angle) * 7.3], IRON, 6);
  }
  // The tower: six faces, a little narrower at the gallery than at the foot.
  const shaft = FAROL_TOWER_M - 2.6;
  b.add('stone', new THREE.CylinderGeometry(1.42, 1.86, shaft, 6, 1).rotateY(Math.PI / 6), [0, 0.69 + shaft / 2, 0], GRANITE_LIGHT);
  b.add('stone', new THREE.CylinderGeometry(2.0, 2.0, 0.5, 6).rotateY(Math.PI / 6), [0, 0.94, 0], GRANITE);
  for (let course = 1; course < 6; course += 1) b.add('stone', new THREE.CylinderGeometry(1.86 - course * 0.073 + 0.02, 1.86 - course * 0.073 + 0.03, 0.05, 6).rotateY(Math.PI / 6), [0, 0.69 + course * 1.23, 0], GRANITE_DARK);
  b.box('dark', [0.7, 1.7, 0.2], [0, 1.9, -1.72], '#3c2a1c');
  b.box('dark', [0.34, 0.7, 0.2], [0, 5.4, 1.52], '#14120e');
  // The gallery, its rail, and the lantern: red iron, glass all round, a domed cap and the ball of the vent.
  const gallery = 0.69 + shaft;
  b.add('stone', new THREE.CylinderGeometry(2.05, 1.5, 0.42, 6).rotateY(Math.PI / 6), [0, gallery + 0.2, 0], GRANITE);
  for (let k = 0; k < 12; k += 1) b.cylinder('metal', [0.035, 0.035, 0.9], [Math.sin((k / 12) * Math.PI * 2) * 1.92, gallery + 0.86, Math.cos((k / 12) * Math.PI * 2) * 1.92], '#8f1f17', 5);
  b.add('metal', new THREE.TorusGeometry(1.92, 0.04, 6, 24).rotateX(Math.PI / 2), [0, gallery + 1.3, 0], '#8f1f17');
  b.cylinder('lantern', [0.95, 1.0, 0.5], [0, gallery + 0.66, 0], '#b3251b', 12);
  b.cylinder('glass', [0.9, 0.9, 1.15], [0, gallery + 1.48, 0], '#ffe9b0', 12);
  for (let k = 0; k < 6; k += 1) b.cylinder('lantern', [0.04, 0.04, 1.15], [Math.sin((k / 6) * Math.PI * 2) * 0.92, gallery + 1.48, Math.cos((k / 6) * Math.PI * 2) * 0.92], '#8f1f17', 4);
  b.add('lantern', new THREE.SphereGeometry(1.04, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), [0, gallery + 2.05, 0], '#b3251b');
  b.add('lantern', new THREE.SphereGeometry(0.2, 8, 6), [0, gallery + 3.2, 0], '#8f1f17');
  // The keeper's store against its landward side: whitewash, a tile roof, a green door.
  b.box('plain', [3.6, 2.5, 2.9], [0, 1.94, -3.6], '#efe9dc');
  b.add('plain', new THREE.CylinderGeometry(0.01, 2.6, 1.0, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.82), [0, 3.7, -3.6], '#a9523a');
  b.box('dark', [0.9, 1.9, 0.12], [0, 1.64, -5.08], '#234a3a');

  const materials = heroMaterials();
  const group = b.build(materials);
  // The light: two beams of haze turning with the lens, a glow in the lantern, and after dark a lamp that reaches the mole.
  const lens = new THREE.Group();
  lens.position.y = gallery + 1.5;
  const beamShape = new THREE.CylinderGeometry(7, 0.35, 130, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 65.6);
  const reach = beamShape.getAttribute('position');
  const fade = new Float32Array(reach.count * 4);
  for (let i = 0; i < reach.count; i += 1) fade.set([1, 1, 1, reach.getZ(i) > 60 ? 0 : 1], i * 4);
  beamShape.setAttribute('color', new THREE.BufferAttribute(fade, 4));
  const beam = new THREE.MeshBasicMaterial({ color: '#fff1c8', vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
  for (const turn of [0, Math.PI]) {
    const ray = new THREE.Mesh(beamShape, beam);
    ray.rotation.y = turn;
    ray.renderOrder = 3;
    lens.add(ray);
  }
  const lamp = new THREE.PointLight('#ffd89a', 0, 60, 1.4);
  lens.add(lamp);
  group.add(lens);
  const glass = materials.glass as THREE.MeshStandardMaterial;
  return {
    id: 'farol',
    group,
    at: site.at,
    bearingDeg: site.bearingDeg,
    tick(timeS, night) {
      // Five seconds a turn: its real character is one flash every five.
      lens.rotation.y = (timeS * Math.PI * 2) / 10;
      beam.opacity = 0.03 + night * 0.2;
      glass.emissiveIntensity = 0.5 + night * 3.2;
      lamp.intensity = night * 46;
    },
  };
}

/** The Pérgola da Foz of the 1930s: two rows of ochre columns under a trellis of beams, a balustrade to the sea, above Praia do Molhe. */
function pergola(): HeroModel {
  const site = getHero('pergola');
  const b = new GeoBatch();
  const line = PERGOLA_LINE.map((point) => heroLocal(point, site.at));
  const [deep, columnM, bayM] = [3.1, 3.5, 3.4];
  for (let i = 0; i + 1 < line.length; i += 1) {
    const [from, to] = [line[i]!, line[i + 1]!];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [ux, uz] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    // Seaward is to the left of the way north: west.
    const [sx, sz] = [uz, -ux];
    const sea = sx < 0 ? 1 : -1;
    const at = (alongM: number, row: number, y: number): Vec3 => [from[0] + ux * alongM + sx * sea * (row * deep + 0.6), y, from[1] + uz * alongM + sz * sea * (row * deep + 0.6)];
    const bays = Math.max(1, Math.round(length / bayM));
    const step = length / bays;
    for (let k = 0; k <= bays; k += 1) {
      for (const row of [0, 1]) {
        // A square column on a plinth, with a cushion capital.
        b.add('ochre', new THREE.BoxGeometry(0.62, 0.34, 0.62), at(k * step, row, 0.17), OCHRE_LIGHT, [0, Math.atan2(ux, uz), 0]);
        b.add('ochre', new THREE.BoxGeometry(0.44, columnM - 0.6, 0.44), at(k * step, row, columnM / 2 + 0.04), OCHRE, [0, Math.atan2(ux, uz), 0]);
        b.add('ochre', new THREE.BoxGeometry(0.6, 0.22, 0.6), at(k * step, row, columnM - 0.12), OCHRE_LIGHT, [0, Math.atan2(ux, uz), 0]);
      }
      // A cross beam over each pair, its ends cut to a scroll.
      b.beam('ochre', at(k * step, -0.3, columnM + 0.36), at(k * step, 1.3, columnM + 0.36), 0.3, OCHRE, 0.22);
    }
    for (const row of [0, 1]) b.beam('ochre', at(-0.5, row, columnM + 0.12), at(length + 0.5, row, columnM + 0.12), 0.26, OCHRE_LIGHT, 0.3);
    // The trellis: light joists across, a hand apart, throwing barred shade on the walk.
    const joists = Math.round(length / 0.85);
    for (let k = 0; k <= joists; k += 1) b.beam('ochre', at((k / joists) * length, -0.22, columnM + 0.58), at((k / joists) * length, 1.22, columnM + 0.58), 0.12, OCHRE_LIGHT, 0.09);
    // The balustrade between the seaward columns.
    for (let k = 0; k < bays; k += 1) rail(b, at(k * step + 0.3, 1, 0), at((k + 1) * step - 0.3, 1, 0), OCHRE_LIGHT, 0.95, 0.3, 'ochre');
  }
  return { id: 'pergola', group: b.build(heroMaterials()), at: site.at, bearingDeg: site.bearingDeg };
}

/**
 * The Forte de São Francisco Xavier, the "cheese castle", on its rock at the end of the Avenida da Boavista: battered granite
 * walls on the plan the map gives, a parapet with embrasures, domed sentry boxes at the seaward corners, a gate and a flag.
 */
function queijo(): HeroModel {
  const site = getHero('queijo');
  const b = new GeoBatch();
  const ring = QUEIJO_RING.map((point) => heroLocal(point, site.at));
  const top = QUEIJO_WALL_M;
  // Walls that lean in as they rise, a cordon moulding, then the upright parapet.
  b.add('stone', facets(skin(scaled(ring, 1.09), -3, scaled(ring, 1), top - 1.5)), [0, 0, 0], GRANITE);
  b.add('stone', facets(skin(scaled(ring, 1.03), top - 1.5, scaled(ring, 1.03), top - 1.15)), [0, 0, 0], GRANITE_LIGHT);
  b.add('stone', facets(skin(scaled(ring, 1), top - 1.15, scaled(ring, 1), top)), [0, 0, 0], GRANITE);
  b.add('stone', facets(skin(scaled(ring, 0.93), top, scaled(ring, 0.93), top - 1.3)), [0, 0, 0], GRANITE_DARK);
  b.add('stone', facets(lid(scaled(ring, 0.93), top - 1.3)), [0, 0, 0], '#8f8876');
  // Merlons along every wall, with the embrasures between them.
  ring.forEach((from, i) => {
    const to = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.floor(length / 3.2);
    for (let k = 0; k < count; k += 1) {
      const t = (k + 0.5) / count;
      const [x, z] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
      b.add('stone', new THREE.BoxGeometry(1.9, 0.9, 0.9), [x * 0.975, top + 0.45, z * 0.975], GRANITE_LIGHT, [0, -Math.atan2(to[1] - from[1], to[0] - from[0]), 0]);
    }
  });
  // Guaritas: round sentry boxes corbelled out from the sharpest corners, each under a little stone dome.
  const corners = ring
    .map((corner, i) => {
      const [before, after] = [ring[(i + ring.length - 1) % ring.length]!, ring[(i + 1) % ring.length]!];
      const turn = Math.abs(Math.atan2(after[1] - corner[1], after[0] - corner[0]) - Math.atan2(corner[1] - before[1], corner[0] - before[0]));
      return { corner, sharp: Math.min(turn, Math.PI * 2 - turn), far: Math.hypot(corner[0], corner[1]) };
    })
    .filter(({ sharp, far }) => sharp > 0.9 && far > 14)
    .sort((a, b2) => b2.far - a.far)
    .slice(0, 5);
  for (const { corner } of corners) {
    const [x, z] = [corner[0] * 1.02, corner[1] * 1.02];
    b.add('stone', new THREE.CylinderGeometry(1.25, 0.5, 1.6, 10), [x, top - 1.9, z], GRANITE_LIGHT);
    b.cylinder('stone', [1.25, 1.25, 2.3], [x, top + 0.05, z], GRANITE, 10);
    b.add('stone', new THREE.SphereGeometry(1.36, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), [x, top + 1.2, z], GRANITE_LIGHT);
    b.add('stone', new THREE.SphereGeometry(0.22, 8, 6), [x, top + 2.66, z], GRANITE_LIGHT);
    b.box('dark', [0.3, 0.7, 2.6], [x, top + 0.3, z], '#14120e');
  }
  // The gate faces the land, east: a round arch under the arms of Portugal, across a stone bridge.
  const gateX = Math.max(...ring.map(([x]) => x)) * 0.62;
  const gateZ = ring.reduce((sum, [, z]) => sum + z, 0) / ring.length + 3;
  b.box('stone', [1.1, 6.4, 5.4], [gateX + 6.2, 2.2, gateZ], GRANITE_LIGHT);
  b.box('dark', [1.2, 3.4, 2.5], [gateX + 6.3, 1.2, gateZ], '#1a130c');
  b.add('dark', new THREE.CylinderGeometry(1.25, 1.25, 1.2, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).rotateY(Math.PI / 2), [gateX + 6.3, 2.9, gateZ], '#1a130c');
  b.box('stone', [0.5, 1.5, 1.5], [gateX + 6.95, 5.2, gateZ], '#c9bfa6');
  b.box('stone', [9, 0.6, 3.4], [gateX + 11.4, -0.5, gateZ], GRANITE);
  for (const side of [-1, 1]) b.box('stone', [9, 0.9, 0.35], [gateX + 11.4, 0.25, gateZ + side * 1.7], GRANITE_LIGHT);
  // The keep's roof inside the walls, and the flag over it.
  b.box('plain', [11, 2.6, 7.5], [-2, top - 0.1, 2], '#e9e2d2');
  b.add('plain', new THREE.CylinderGeometry(0.01, 6.9, 2.2, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.7), [-2, top + 2.3, 2], '#a9523a');
  b.cylinder('metal', [0.07, 0.09, 9], [-2, top + 7.4, 2], IRON, 6);
  b.box('flagGreen', [1.3, 2.1, 0.04], [-1.3, top + 10.7, 2], '#1f6b3a');
  b.box('flagRed', [2.0, 2.1, 0.04], [0.35, top + 10.7, 2], '#c2261c');
  b.add('flagRed', new THREE.SphereGeometry(0.42, 10, 8).scale(1, 1, 0.1), [-0.62, top + 10.7, 2.03], '#e8c441');
  return { id: 'queijo', group: b.build(heroMaterials()), at: site.at, bearingDeg: site.bearingDeg };
}

/**
 * Koolhaas's Casa da Música: a white concrete boulder with every face cut at a different angle, widest half-way up, its two
 * great halls shut at each end by walls of rippled glass. Built on the plot the map gives; the facets are its own.
 */
function casaDaMusica(): HeroModel {
  const site = getHero('casa-da-musica');
  const b = new GeoBatch();
  const plot = MUSICA_RING.map((point) => heroLocal(point, MUSICA));
  const top = MUSICA_ROOF_M;
  // Three sections: a foot that is cut well under, the widest girth at two fifths of the height, and a roof that slopes two ways.
  const foot = scaled(plot, 0.66, [3, -2]);
  const girth = scaled(plot, 1.0);
  const shoulder = scaled(plot, 0.9, [-2.5, 1.5]);
  const roof = scaled(plot, 0.74, [-4, 3]);
  const lift = (ring: readonly Flat[], y: number, tiltX: number, tiltZ: number): Vec3[] => ring.map(([x, z]) => [x, y + x * tiltX + z * tiltZ, z]);
  const band = (lower: Vec3[], upper: Vec3[]): (readonly [Vec3, Vec3, Vec3])[] => {
    const inside: Vec3 = [0, top / 2, 0];
    return lower.flatMap((from, i) => quad(from, lower[(i + 1) % lower.length]!, upper[(i + 1) % upper.length]!, upper[i]!, inside));
  };
  const rings = [lift(foot, -0.5, 0, 0), lift(girth, 14, 0.05, -0.03), lift(shoulder, 28, -0.04, 0.05), lift(roof, top - 2, 0.07, -0.05)];
  b.add('concrete', facets(band(rings[0]!, rings[1]!)), [0, 0, 0], CONCRETE_SHADE);
  b.add('concrete', facets(band(rings[1]!, rings[2]!)), [0, 0, 0], CONCRETE);
  b.add('concrete', facets(band(rings[2]!, rings[3]!)), [0, 0, 0], CONCRETE);
  const crown = rings[3]!;
  const middle: Vec3 = [crown.reduce((s, p) => s + p[0], 0) / crown.length, top, crown.reduce((s, p) => s + p[2], 0) / crown.length];
  b.add('concrete', facets(fan(middle, crown)), [0, 0, 0], '#dddbd4');
  // The halls' windows: the long axis of the plot runs west to east; each end is glazed from the girth to the shoulder.
  const xs = plot.map(([x]) => x);
  for (const [x, turn, wide, tall, y] of [[Math.max(...xs) - 7.5, Math.PI / 2, 22, 13, 20], [Math.min(...xs) + 6, -Math.PI / 2, 24, 12, 19.5]] as const) {
    b.add('hall', new THREE.PlaneGeometry(wide, tall), [x, y, 1], '#ffffff', [0, turn, 0]);
    // The rippled glass reads as upright flutes.
    for (let k = 0; k <= 22; k += 1) b.box('concrete', [0.16, tall, 0.16], [x + Math.sin(turn) * 0.08, y, 1 + (k / 22 - 0.5) * wide], '#f2f1ec');
  }
  // Smaller cuts in the skin: the terrace on the roof and the windows of the foyers.
  for (const [x, y, z, w, h, turn] of [[4, 30, Math.max(...plot.map(([, zz]) => zz)) * 0.72, 9, 5, 0], [-9, 9, Math.min(...plot.map(([, zz]) => zz)) * 0.8, 11, 4.5, Math.PI], [-12, 24, Math.max(...plot.map(([, zz]) => zz)) * 0.6, 6, 6, 0.3]] as const) {
    b.add('hall', new THREE.PlaneGeometry(w, h), [x, y, z], '#ffffff', [0, turn, 0]);
  }
  // The stair that runs up into its belly from the square, and the square itself: pale travertine that rises in a wave at the corners.
  const south = Math.max(...plot.map(([, z]) => z));
  for (let step = 0; step < 14; step += 1) b.box('concrete', [8.5, 0.3, 0.72], [3, 0.15 + step * 0.3, south * 0.62 + 12 - step * 0.72], '#d6d2c6');
  b.box('travertine', [86, 0.16, 74], [0, 0.03, 0], '#d9c9a8');
  const materials = heroMaterials();
  const hall = materials.hall as THREE.MeshStandardMaterial;
  return {
    id: 'casa-da-musica',
    group: b.build(materials),
    at: site.at,
    bearingDeg: site.bearingDeg,
    tick(_timeS, night) {
      // By day the glass is the sky's; by night the halls show through it, warm.
      hall.emissiveIntensity = 0.06 + night * 1.5;
    },
  };
}

/** One set of materials per model: each owns what its tick changes. The stone is the city's own, swapped in by the scene. */
function heroMaterials(): Record<string, THREE.Material> {
  return {
    stone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }),
    ochre: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
    concrete: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, flatShading: true }),
    travertine: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    dark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.7 }),
    copper: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, flatShading: true }),
    lantern: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.3 }),
    clock: new THREE.MeshStandardMaterial({ color: '#f6f1e2', roughness: 0.4, emissive: '#ffe9bd', emissiveIntensity: 0 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, transparent: true, opacity: 0.82, emissive: '#ffd27a', emissiveIntensity: 0.5 }),
    hall: new THREE.MeshStandardMaterial({ color: '#31485a', roughness: 0.12, metalness: 0.5, emissive: '#ffcf8a', emissiveIntensity: 0.06, side: THREE.DoubleSide }),
    flagGreen: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
    flagRed: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
  };
}

/** Every hero model, built once. */
export function buildHeroes(): HeroModel[] {
  return [camara(), farol(), pergola(), queijo(), casaDaMusica()];
}
