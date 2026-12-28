/** Hero silhouettes at their real coordinates: the Clérigos bell tower, the crowns of the cathedral's towers, and the five of `heroLandmarks`. */
import * as THREE from 'three';
import { GeoBatch } from './geometry';
import { buildHeroes } from './heroLandmarks';
import type { LngLat } from './types';

const GRANITE = '#b9ae9b';
const LIGHT = '#d2c8b4';
const SHADE = '#5b554b';
const COPPER = '#6b7f74';

export interface PlacedLandmark {
  /** Metres around the foot of the building; +z faces its front. */
  group: THREE.Group;
  at: LngLat;
  /** Is the city it stands in there yet? */
  grounded: boolean;
  /** What moves or glows on it. @param night 0..1 */
  tick?(timeS: number, night: number): void;
}

export function buildLandmarks(stone: THREE.Material): PlacedLandmark[] {
  const parts: Record<string, THREE.Material> = {
    stone,
    dark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.7 }),
    clock: new THREE.MeshStandardMaterial({ color: '#f4efe0', roughness: 0.4 }),
  };
  const place = (batch: GeoBatch, at: LngLat, bearingDeg: number): PlacedLandmark => {
    const group = batch.build(parts);
    group.traverse((node) => {
      node.castShadow = true;
      node.receiveShadow = true;
    });
    group.rotation.y = Math.PI - (bearingDeg * Math.PI) / 180;
    return { group, at, grounded: false };
  };
  const heroes = buildHeroes().map(({ group, at, bearingDeg, tick }): PlacedLandmark => {
    group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      // The city's own granite, with its courses and rain streaks, wherever a model asks for stone.
      if (node.name === 'stone') {
        (node.material as THREE.Material).dispose();
        node.material = stone;
      }
      const solid = !(node.material as THREE.Material).transparent;
      node.castShadow = solid;
      node.receiveShadow = solid;
    });
    group.rotation.y = Math.PI - (bearingDeg * Math.PI) / 180;
    return { group, at, grounded: false, ...(tick ? { tick } : {}) };
  });
  return [place(clerigos(), [-8.614557, 41.145475], 249), place(cathedralCrown(), [-8.61156, 41.14272], 262), place(cathedralCrown(), [-8.61154, 41.14287], 262), ...heroes];
}

/** A square block with cut corners, standing on `y0`. */
function prism(half: number, cut: number, height: number): THREE.BufferGeometry {
  const h = half;
  const c = h - cut;
  const shape = new THREE.Shape(([[c, -h], [h, -c], [h, c], [c, h], [-c, h], [-h, c], [-h, -c], [-c, -h]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

function block(b: GeoBatch, half: number, cut: number, y0: number, y1: number, color = GRANITE): void {
  b.add('stone', prism(half, cut, y1 - y0), [0, y0, 0], color);
}

/** Stepped mouldings, growing outwards and back. */
function cornice(b: GeoBatch, half: number, cut: number, y: number, reach: number): void {
  block(b, half + reach * 0.4, cut, y, y + 0.35, LIGHT);
  block(b, half + reach * 0.75, cut, y + 0.35, y + 0.7, LIGHT);
  block(b, half + reach, cut, y + 0.7, y + 1.05, LIGHT);
}

/** A stone rail on little pillars around a square terrace. */
function balustrade(b: GeoBatch, half: number, y: number): void {
  for (const turn of [0, 1, 2, 3]) {
    const angle = (turn * Math.PI) / 2;
    const at = (along: number, height: number): [number, number, number] => [Math.cos(angle) * half + Math.sin(angle) * along, height, Math.sin(angle) * half - Math.cos(angle) * along];
    b.beam('stone', at(-half, y + 1.05), at(half, y + 1.05), 0.2, LIGHT, 0.3);
    b.beam('stone', at(-half, y + 0.1), at(half, y + 0.1), 0.2, LIGHT, 0.3);
    const count = Math.round(half * 2.6);
    for (let i = 0; i <= count; i += 1) b.cylinder('stone', [0.07, 0.1, 0.85], at(-half + (i / count) * 2 * half, y + 0.58), LIGHT, 6);
    urn(b, at(half, y + 1.1), 1);
  }
}

function urn(b: GeoBatch, [x, y, z]: readonly [number, number, number], scale: number): void {
  b.box('stone', [0.5 * scale, 0.5 * scale, 0.5 * scale], [x, y + 0.2 * scale, z], LIGHT);
  b.add('stone', new THREE.SphereGeometry(0.34 * scale, 9, 7).scale(1, 1.25, 1), [x, y + 0.85 * scale, z], LIGHT);
  b.add('stone', new THREE.ConeGeometry(0.17 * scale, 0.7 * scale, 7), [x, y + 1.55 * scale, z], LIGHT);
}

/** An arched opening with a moulded frame on each of the four faces. */
function openings(b: GeoBatch, half: number, y: number, width: number, height: number): void {
  for (const turn of [0, 1, 2, 3]) {
    const angle = (turn * Math.PI) / 2;
    const out = (d: number, h: number): [number, number, number] => [Math.sin(angle) * d, h, Math.cos(angle) * d];
    const face: [number, number, number] = [0, angle, 0];
    b.add('stone', new THREE.BoxGeometry(width + 0.8, height + 0.5, 0.3), out(half + 0.06, y + height / 2), LIGHT, face);
    b.add('stone', new THREE.CylinderGeometry(width / 2 + 0.4, width / 2 + 0.4, 0.3, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), out(half + 0.06, y + height), LIGHT, face);
    b.add('dark', new THREE.BoxGeometry(width, height, 0.34), out(half + 0.1, y + height / 2), '#17140f', face);
    b.add('dark', new THREE.CylinderGeometry(width / 2, width / 2, 0.34, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), out(half + 0.1, y + height), '#17140f', face);
    b.add('stone', new THREE.BoxGeometry(width + 1.3, 0.28, 0.6), out(half + 0.16, y - 0.2), LIGHT, face);
  }
}

/** Seventy-five metres of Nasoni's baroque granite. */
function clerigos(): GeoBatch {
  const b = new GeoBatch();
  block(b, 4.6, 0.8, -4, 2.2, SHADE);
  block(b, 4.3, 0.9, 2.2, 15, GRANITE);
  cornice(b, 4.3, 0.9, 15, 0.7);
  block(b, 4.05, 0.9, 16, 27, GRANITE);
  cornice(b, 4.05, 0.9, 27, 0.6);
  block(b, 3.9, 0.9, 28, 41, GRANITE);
  cornice(b, 3.9, 0.9, 41, 1.25);
  balustrade(b, 4.7, 42.05);
  block(b, 3.35, 0.9, 42, 54, GRANITE);
  cornice(b, 3.35, 0.9, 54, 1.1);
  balustrade(b, 4, 55.05);
  block(b, 2.45, 0.85, 55, 63.4, GRANITE);
  cornice(b, 2.45, 0.85, 63.4, 0.7);
  // Corner pilasters run the whole height, as the shaft's only ornament.
  for (const [half, y0, y1] of [[4.3, 2.2, 15], [4.05, 16, 27], [3.9, 28, 41], [3.35, 42, 54]] as const) {
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      b.box('stone', [0.75, y1 - y0, 0.22], [sx * (half - 1.45), (y0 + y1) / 2, sz * (half + 0.05)], LIGHT);
      b.box('stone', [0.22, y1 - y0, 0.75], [sx * (half + 0.05), (y0 + y1) / 2, sz * (half - 1.45)], LIGHT);
    }
  }
  openings(b, 4.3, 5, 1.5, 3.4);
  openings(b, 4.05, 19.5, 1.3, 3.2);
  openings(b, 3.9, 32, 1.7, 4.6);
  openings(b, 3.35, 44.4, 2, 4.6);
  openings(b, 2.45, 57, 1.15, 3.2);
  for (const turn of [0, 1, 2, 3]) {
    const angle = (turn * Math.PI) / 2;
    const out = (d: number): [number, number, number] => [Math.sin(angle) * d, 52.2, Math.cos(angle) * d];
    b.add('clock', new THREE.CylinderGeometry(1.05, 1.05, 0.3, 28).rotateX(Math.PI / 2), out(3.5), '#ffffff', [0, angle, 0]);
    b.add('stone', new THREE.TorusGeometry(1.15, 0.14, 8, 30), out(3.6), LIGHT, [0, angle, 0]);
  }
  // The bulb, its lantern and the iron cross.
  const bulb = [[2.5, 0], [2.7, 0.7], [2.55, 1.8], [2, 3], [1.35, 3.9], [1, 4.5], [0.85, 4.9]].map(([x, y]) => new THREE.Vector2(x, y));
  b.add('stone', new THREE.LatheGeometry(bulb, 16), [0, 64.4, 0], LIGHT);
  b.cylinder('stone', [0.62, 0.75, 1.8], [0, 70, 0], GRANITE, 8);
  b.add('stone', new THREE.SphereGeometry(0.75, 12, 8), [0, 71.2, 0], LIGHT);
  b.cylinder('metal', [0.09, 0.12, 3.6], [0, 73.2, 0], '#3b3d3f', 6);
  b.box('metal', [1.3, 0.13, 0.13], [0, 74, 0], '#3b3d3f');
  return b;
}

/** The domes and pinnacles that finish each of the Sé's towers, above the map's plain blocks. */
function cathedralCrown(): GeoBatch {
  const b = new GeoBatch();
  const top = 31;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) urn(b, [sx * 4, top, sz * 4], 1.5);
  for (const turn of [0, 1, 2, 3]) {
    const angle = (turn * Math.PI) / 2;
    for (let i = -2; i <= 2; i += 1) {
      const along = i * 1.35;
      b.box('stone', [0.75, 1.1, 0.75], [Math.cos(angle) * 4 + Math.sin(angle) * along, top + 0.5, Math.sin(angle) * 4 - Math.cos(angle) * along], GRANITE);
    }
  }
  const dome = [[2.6, 0], [2.65, 0.6], [2.3, 1.7], [1.5, 2.7], [0.7, 3.3], [0.45, 3.5]].map(([x, y]) => new THREE.Vector2(x, y));
  b.add('stone', new THREE.LatheGeometry(dome, 16), [0, 36.9, 0], LIGHT);
  b.cylinder('stone', [0.35, 0.45, 1.2], [0, 40.9, 0], LIGHT, 8);
  b.add('metal', new THREE.SphereGeometry(0.4, 10, 8), [0, 41.7, 0], COPPER);
  b.cylinder('metal', [0.06, 0.08, 1.8], [0, 42.8, 0], '#3b3d3f', 6);
  b.box('metal', [0.8, 0.1, 0.1], [0, 43.1, 0], '#3b3d3f');
  return b;
}
