/** The buildings you came to see, modelled by hand. */
import * as THREE from 'three';
import type { ResolvedQuality } from '../../shared/types';
import { CABLE_CAR, MONUMENTS } from './cityPlan';
import { GeoBatch } from './geometry';
import {
  BRIDGE,
  CLERIGOS_HEIGHT,
  LELLO_HEIGHT,
  QUAY_HEIGHT,
  SAO_BENTO_HEIGHT,
  SE_HEIGHT,
  WORLD_BOUNDS,
  sampleGroundHeight,
} from './terrain';
import type { PortoTextures } from './textures';
import type { NightGlow } from './worldTown';
import { ribbon } from './worldGround';

type Vec3 = [number, number, number];

const IRON = '#59636a';
const IRON_DARK = '#454e55';
const STONE = '#e2d8c6';
const STONE_LIGHT = '#f4ecdc';
const GLASS = '#26343f';

function site(id: string): { x: number; z: number } {
  const place = MONUMENTS[id];
  if (!place) throw new Error(`No site reserved for ${id}`);
  return place;
}

/** Row of merlons along a wall top. */
function battlements(b: GeoBatch, x1: number, x2: number, y: number, z: number, alongZ = false): void {
  const n = Math.max(2, Math.round(Math.abs(x2 - x1) / 1.3));
  for (let i = 0; i <= n; i += 1) {
    const t = x1 + ((x2 - x1) * i) / n;
    b.box('granite', [0.62, 0.95, 0.62], alongZ ? [z, y + 0.47, t] : [t, y + 0.47, z], STONE);
  }
}

// ------------------------------------------------------------- Ponte Dom Luís I

function buildBridge(b: GeoBatch): void {
  b.at(0, 0, 0);
  const { lowerY, upperY, upperNorthZ, upperSouthZ, halfWidth } = BRIDGE;
  const ribX = halfWidth + 0.75;
  const PANELS = 22;
  const outer = (i: number): [number, number] => {
    const u = (i / PANELS) * 2 - 1;
    return [upperY - 1.9 - 27.2 * u * u, u * 44];
  };
  const inner = (i: number): [number, number] => {
    const u = (i / PANELS) * 2 - 1;
    return [upperY - 5 - 28 * u * u, u * 39.5];
  };

  for (const side of [-1, 1]) {
    const x = side * ribX;
    for (let i = 0; i <= PANELS; i += 1) {
      const [oy, oz] = outer(i);
      const [iy, iz] = inner(i);
      b.beam('iron', [x, oy, oz], [x, iy, iz], 0.3, IRON_DARK);
      if (i < PANELS) {
        const [oy2, oz2] = outer(i + 1);
        const [iy2, iz2] = inner(i + 1);
        b.beam('iron', [x, oy, oz], [x, oy2, oz2], 0.78, IRON);
        b.beam('iron', [x, iy, iz], [x, iy2, iz2], 0.7, IRON);
        b.beam('iron', [x, oy, oz], [x, iy2, iz2], 0.2, IRON_DARK);
        b.beam('iron', [x, iy, iz], [x, oy2, oz2], 0.2, IRON_DARK);
      }
      // The arch carries the top deck on columns and the bottom one on hangers.
      if (i % 2 === 0 && upperY - 3 - oy > 2) {
        for (const dz of [-0.45, 0.45]) b.beam('iron', [x, oy, oz + dz], [side * halfWidth, upperY - 2.4, oz + dz], 0.26, IRON);
        b.beam('iron', [x, oy + 1, oz - 0.45], [side * halfWidth, upperY - 3, oz + 0.45], 0.13, IRON_DARK);
      }
      if (iy > lowerY + 2.5) b.beam('iron', [x, iy, iz], [side * (halfWidth + 0.25), lowerY - 0.4, iz], 0.13, IRON_DARK);
    }
  }
  for (let i = 0; i <= PANELS; i += 1) {
    const [oy, oz] = outer(i);
    const [iy, iz] = inner(i);
    if (oy > lowerY + 6.5 && oy < upperY - 2) b.beam('iron', [-ribX, oy, oz], [ribX, oy, oz], 0.3, IRON_DARK);
    if (iy > lowerY + 6.5) b.beam('iron', [-ribX, iy, iz], [ribX, iy, iz], 0.26, IRON_DARK);
    if (i < PANELS && oy > lowerY + 9 && outer(i + 1)[0] > lowerY + 9) {
      const [oy2, oz2] = outer(i + 1);
      b.beam('iron', [-ribX, oy, oz], [ribX, oy2, oz2], 0.16, IRON_DARK);
    }
  }

  // Lattice girder under the upper deck.
  const bays = 40;
  const span = upperSouthZ - upperNorthZ;
  for (const x of [-halfWidth - 0.1, halfWidth + 0.1]) {
    b.box('iron', [0.34, 0.34, span], [x, upperY - 0.55, (upperNorthZ + upperSouthZ) / 2], IRON);
    b.box('iron', [0.34, 0.34, span], [x, upperY - 2.5, (upperNorthZ + upperSouthZ) / 2], IRON);
    b.box('iron', [0.09, 0.09, span], [x, upperY + 1.12, (upperNorthZ + upperSouthZ) / 2], IRON_DARK);
    b.box('iron', [0.05, 0.05, span], [x, upperY + 0.6, (upperNorthZ + upperSouthZ) / 2], IRON_DARK);
    for (let i = 0; i <= bays; i += 1) {
      const z = upperNorthZ + (span * i) / bays;
      b.box('iron', [0.18, 2, 0.18], [x, upperY - 1.5, z], IRON_DARK);
      b.box('iron', [0.09, 1.15, 0.09], [x, upperY + 0.57, z], IRON_DARK);
      if (i === bays) continue;
      const z2 = z + span / bays;
      b.beam('iron', [x, upperY - 0.6, z], [x, upperY - 2.4, z2], 0.12, IRON_DARK);
      b.beam('iron', [x, upperY - 2.4, z], [x, upperY - 0.6, z2], 0.12, IRON_DARK);
      b.box('iron', [0.05, 1.1, 0.05], [x, upperY + 0.55, z + span / bays / 2], IRON_DARK);
    }
  }
  b.box('iron', [halfWidth * 2, 0.5, span], [0, upperY - 0.3, (upperNorthZ + upperSouthZ) / 2], '#6d7276');
  b.box('iron', [halfWidth * 2, 0.55, 92], [0, lowerY - 0.32, 0], '#6d7276');
  for (const x of [-halfWidth - 0.05, halfWidth + 0.05]) {
    b.box('iron', [0.3, 0.9, 92], [x, lowerY - 0.35, 0], IRON);
    b.box('iron', [0.09, 0.09, 92], [x, lowerY + 1.12, 0], IRON_DARK);
    for (let z = -46; z <= 46; z += 2.3) b.box('iron', [0.07, 1.15, 0.07], [x, lowerY + 0.55, z], IRON_DARK);
  }

  // Masonry portals and springings.
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      b.box('granite', [3.4, 23, 5.2], [sx * 9.2, 7.5, sz * 47], STONE, 0, 5);
      b.box('granite', [4, 0.7, 5.8], [sx * 9.2, 19.2, sz * 47], STONE_LIGHT, 0, 5);
      b.box('granite', [2.4, 1.6, 4], [sx * 9.2, 20.2, sz * 47], STONE, 0, 5);
      b.box('granite', [5, 6, 7], [sx * 8.6, 0, sz * 43.5], '#cfc4b0', 0, 5);
      // Iron piers rising from the quays to the top deck.
      const x = sx * 6;
      const z = sz * 59.5;
      b.box('granite', [2, 1.6, 2], [x, QUAY_HEIGHT + 0.6, z], STONE);
      for (const [dx, dz] of [
        [-0.5, -0.5],
        [0.5, -0.5],
        [-0.5, 0.5],
        [0.5, 0.5],
      ] as const) {
        b.beam('iron', [x + dx * 1.4, QUAY_HEIGHT + 1, z + dz * 1.4], [x + dx, upperY - 2.4, z + dz], 0.24, IRON);
      }
      for (let y = 4; y < 31; y += 3) {
        for (const d of [-0.6, 0.6]) {
          b.beam('iron', [x - 0.6, y, z + d], [x + 0.6, y + 3, z + d], 0.11, IRON_DARK);
          b.beam('iron', [x + d, y + 3, z - 0.6], [x + d, y, z + 0.6], 0.11, IRON_DARK);
        }
      }
    }
    for (const y of [12, 21, 30]) b.beam('iron', [-6, y, sz * 59.5], [6, y, sz * 59.5], 0.4, IRON);
    // Cliff-top abutments (Muralha Fernandina on the Porto side).
    const [z, w, x] = sz < 0 ? [-66.4, 50, 10] : [68.5, 44, 2];
    b.box('granite', [w, 36.9, 3.4], [x, 15.95, z], '#d2c7b3', 0, 7);
    if (sz < 0) {
      battlements(b, x - w / 2 + 0.6, -8.6, 34.4, z);
      battlements(b, 8.6, x + w / 2 - 0.6, 34.4, z);
      b.box('granite', [5.5, 41, 5.5], [x + w / 2, 17.6, z], STONE, 0, 7);
      battlements(b, x + w / 2 - 2.4, x + w / 2 + 2.4, 38.1, z + 2.4);
      battlements(b, x + w / 2 - 2.4, x + w / 2 + 2.4, 38.1, z - 2.4);
    } else {
      for (const side of [-1, 1]) b.box('granite', [14, 1, 0.5], [side * 15.4 + (side < 0 ? 0 : 1.4), 34.9, z], STONE_LIGHT);
    }
  }
}

function bridgeDecks(textures: PortoTextures, shadows: boolean): THREE.Group {
  const group = new THREE.Group();
  const asphalt = new THREE.MeshLambertMaterial({ map: textures.street('asphalt', false) });
  const strip = (from: number, to: number, y: number): void => {
    const points = Array.from({ length: 13 }, (_, i) => {
      const z = from + ((to - from) * i) / 12;
      return { x: 0, y, z, s: z - from };
    });
    const mesh = new THREE.Mesh(ribbon(points, BRIDGE.halfWidth, 0.05, 0, 0.1), asphalt);
    mesh.receiveShadow = shadows;
    mesh.castShadow = shadows;
    group.add(mesh);
  };
  strip(-BRIDGE.lowerHalfLength, BRIDGE.lowerHalfLength, BRIDGE.lowerY);
  strip(BRIDGE.upperNorthZ, BRIDGE.upperSouthZ, BRIDGE.upperY);
  return group;
}

// ----------------------------------------------------------------- Sé do Porto

function buildCathedral(b: GeoBatch): void {
  const { x, z } = site('cathedral');
  b.at(x, SE_HEIGHT, z, -Math.PI / 2); // front looks west over the terrace
  b.box('granite', [9.4, 17.5, 18.5], [0, 8.6, 0], STONE);
  b.box('granite', [21.6, 9.5, 15], [0, 4.5, -1.4], STONE);
  b.add('roof', new THREE.CylinderGeometry(0.01, 5.6, 2.6, 4).rotateY(Math.PI / 4), [0, 18.7, -3], '#ffffff', [0, 0, 0], [1.1, 1, 1.6]);
  battlements(b, -4.4, 4.4, 17.3, 9.2);
  battlements(b, -9, 6, 9.2, 10.5, true);
  battlements(b, -9, 6, 9.2, -10.5, true);
  for (const side of [-1, 1]) {
    const tx = side * 7.6;
    b.box('granite', [6.6, 25, 7], [tx, 12.4, 5.9], STONE);
    b.box('granite', [7.2, 0.5, 7.6], [tx, 15.6, 5.9], STONE_LIGHT);
    b.box('granite', [7.3, 0.6, 7.7], [tx, 24.9, 5.9], STONE_LIGHT);
    for (const [dx, dz] of [
      [-2.7, 3.2],
      [2.7, 3.2],
      [-2.7, -3.2],
      [2.7, -3.2],
    ] as const) {
      b.box('granite', [1.3, 26.4, 1.1], [tx + dx, 13, 5.9 + dz], STONE_LIGHT);
      b.add('granite', new THREE.ConeGeometry(0.75, 1.7, 4), [tx + dx, 27, 5.9 + dz], STONE);
    }
    for (const y of [18.2]) {
      for (const dx of [-1.2, 1.2]) b.arch('paint', 1.5, 4.2, [tx + dx, y, 9.46], GLASS);
    }
    b.arch('paint', 1.2, 3, [tx, 9, 9.46], GLASS);
    for (const s of [-1, 1]) {
      b.box('paint', [0.05, 3.8, 1.4], [tx + s * 3.32, 20, 5.9], GLASS);
    }
    // Baroque cupolas
    b.box('granite', [4.4, 1.6, 4.4], [tx, 26, 5.9], STONE);
    b.add('granite', new THREE.SphereGeometry(2.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), [tx, 26.7, 5.9], '#cbbfa9', [0, 0, 0], [1, 1.05, 1]);
    b.cylinder('granite', [0.5, 0.6, 1.3], [tx, 29.5, 5.9], STONE, 8);
    b.add('granite', new THREE.ConeGeometry(0.6, 1.2, 8), [tx, 30.7, 5.9], STONE);
    b.box('iron', [0.12, 1.4, 0.12], [tx, 31.8, 5.9], '#2b2b2b');
    b.box('iron', [0.7, 0.12, 0.12], [tx, 32, 5.9], '#2b2b2b');
  }
  // Rose window in its deep Romanesque arch
  b.arch('granite', 7, 10, [0, 6.8, 9.3], '#c5b99f');
  b.add('paint', new THREE.CircleGeometry(2.35, 28), [0, 12, 9.4], '#1d3a66');
  b.add('granite', new THREE.TorusGeometry(2.45, 0.3, 6, 28), [0, 12, 9.42], STONE_LIGHT);
  b.add('granite', new THREE.TorusGeometry(0.75, 0.13, 5, 16), [0, 12, 9.46], STONE_LIGHT);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    b.beam('granite', [Math.sin(a) * 0.75, 12 + Math.cos(a) * 0.75, 9.46], [Math.sin(a) * 2.4, 12 + Math.cos(a) * 2.4, 9.46], 0.13, STONE_LIGHT);
  }
  // Baroque portal
  b.box('granite', [5.2, 6.6, 0.8], [0, 3.3, 9.5], STONE_LIGHT);
  b.arch('paint', 2.6, 4.6, [0, 0, 9.93], '#4a2a1c');
  b.add('granite', new THREE.CylinderGeometry(0.01, 3.1, 1.8, 3).rotateX(Math.PI / 2), [0, 7.1, 9.5], STONE_LIGHT, [0, 0, 0], [1, 1, 0.3]);
  for (const s of [-1, 1]) b.cylinder('granite', [0.28, 0.32, 5.6], [s * 1.95, 2.8, 10], STONE_LIGHT, 8);
  // Pelourinho, the twisted column on the terrace
  b.at(12, SE_HEIGHT, -87.5);
  for (let i = 0; i < 4; i += 1) b.cylinder('granite', [1.7 - i * 0.35, 1.8 - i * 0.35, 0.3], [0, 0.25 + i * 0.3, 0], STONE, 8);
  for (let i = 0; i < 14; i += 1) b.box('granite', [0.42, 0.38, 0.42], [0, 1.5 + i * 0.36, 0], STONE_LIGHT, i * 0.28);
  b.add('granite', new THREE.SphereGeometry(0.42, 8, 6), [0, 6.7, 0], STONE_LIGHT);
}

// ------------------------------------------------------------------ São Bento

function buildStation(b: GeoBatch): void {
  const { x, z } = site('station');
  b.at(x, SAO_BENTO_HEIGHT, z);
  b.box('granite', [28, 11, 15], [0, 5.4, 0], STONE);
  b.box('granite', [28.8, 0.7, 15.8], [0, 11.1, 0], STONE_LIGHT);
  for (const sx of [-1, 1]) {
    b.box('granite', [7, 13, 16.4], [sx * 11, 6.4, 0], STONE);
    b.box('granite', [7.7, 0.7, 17], [sx * 11, 13, 0], STONE_LIGHT);
    b.add('slate', new THREE.CylinderGeometry(2.6, 5, 4.4, 4).rotateY(Math.PI / 4), [sx * 11, 15.5, 0], '#5a6470', [0, 0, 0], [0.95, 1, 1.9]);
    b.add('granite', new THREE.ConeGeometry(0.4, 1.6, 6), [sx * 11, 18.4, 3.4], STONE_LIGHT);
    b.arch('glass', 3, 5.2, [sx * 11, 5.6, 8.26], '#ffffff');
    b.arch('paint', 2.4, 3.8, [sx * 11, 0.1, 8.26], '#4a3020');
    for (const dx of [-3, 3]) b.box('granite', [0.75, 12.6, 0.4], [sx * 11 + dx, 6.3, 8.3], STONE_LIGHT);
  }
  b.add('slate', new THREE.CylinderGeometry(3.2, 5.2, 3.6, 4).rotateY(Math.PI / 4), [0, 13.2, 0], '#5a6470', [0, 0, 0], [2.05, 1, 1.5]);
  // The hall's tiles, brought out into the sun
  b.add('panel', new THREE.PlaneGeometry(14.6, 2.7), [0, 8.9, 7.56]);
  for (let i = -2; i <= 2; i += 1) {
    b.arch('glass', 2, 6.2, [i * 2.9, 0.6, 7.55]);
    b.box('granite', [0.5, 10.8, 0.4], [i * 2.9 + 1.45, 5.4, 7.6], STONE_LIGHT);
    b.box('granite', [0.5, 10.8, 0.4], [i * 2.9 - 1.45, 5.4, 7.6], STONE_LIGHT);
  }
  // Clock and pediment
  b.box('granite', [4.2, 3.4, 1], [0, 13, 7.2], STONE_LIGHT);
  b.add('granite', new THREE.CylinderGeometry(0.01, 2.9, 1.5, 3).rotateX(Math.PI / 2), [0, 15.1, 7.2], STONE_LIGHT, [0, 0, 0], [1, 1, 0.45]);
  b.add('paint', new THREE.CircleGeometry(1.15, 24), [0, 13, 7.74], '#f7f2e4');
  b.beam('paint', [0, 13, 7.78], [0.5, 13.5, 7.78], 0.09, '#1b1b1b');
  b.beam('paint', [0, 13, 7.78], [-0.1, 13.95, 7.78], 0.07, '#1b1b1b');
  for (let i = 0; i < 3; i += 1) b.box('granite', [18 - i, 0.24, 1.6 - i * 0.45], [0, 0.12 + i * 0.22, 8.1], STONE);
}

// ------------------------------------------------------------- Torre dos Clérigos

function buildClerigos(b: GeoBatch): void {
  const { x, z } = site('clerigosTower');
  b.at(x, CLERIGOS_HEIGHT, z, Math.PI / 2); // front looks east, down the street
  const tier = (size: number, y: number, height: number, arches: number): void => {
    b.box('granite', [size, height, size], [0, y + height / 2, 0], STONE);
    b.box('granite', [size + 1, 0.55, size + 1], [0, y + height, 0], STONE_LIGHT);
    b.box('granite', [size + 0.5, 0.35, size + 0.5], [0, y + height - 0.6, 0], STONE_LIGHT);
    const h = size / 2;
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      b.box('granite', [0.95, height, 0.95], [dx * (h - 0.25), y + height / 2, dz * (h - 0.25)], STONE_LIGHT);
      b.cylinder('granite', [0.14, 0.3, 0.7], [dx * h, y + height + 0.6, dz * h], STONE_LIGHT, 6);
      b.add('granite', new THREE.SphereGeometry(0.34, 7, 5), [dx * h, y + height + 1.15, dz * h], STONE);
    }
    for (let face = 0; face < 4; face += 1) {
      const angle = (face * Math.PI) / 2;
      const turn = new THREE.Matrix4().makeRotationY(angle);
      const put = (width: number, tall: number, px: number, py: number, pz: number, key: string, color: string): void => {
        const p = new THREE.Vector3(px, py, pz).applyMatrix4(turn);
        b.add(key, new THREE.ShapeGeometry(archOutline(width, tall)), [p.x, p.y, p.z], color, [0, angle, 0]);
      };
      for (let a = 0; a < arches; a += 1) {
        const offset = (a - (arches - 1) / 2) * 1.9;
        put(1.75, height * 0.56, offset, y + height * 0.2, h + 0.03, 'granite', STONE_LIGHT);
        put(1.25, height * 0.5, offset, y + height * 0.22, h + 0.06, 'paint', '#1a1512');
      }
    }
  };
  b.box('granite', [9, 1.4, 9], [0, 0.4, 0], '#c8bca6');
  tier(7.8, 0.6, 14.4, 1);
  tier(6.9, 15, 11, 1);
  tier(6.1, 26, 10.4, 2);
  tier(4.9, 36.4, 6, 1);
  // Clock face over the street
  b.add('paint', new THREE.CircleGeometry(1.2, 22), [0, 23.6, 3.52], '#f5efdf');
  b.beam('paint', [0, 23.6, 3.56], [0.55, 24, 3.56], 0.1, '#1b1b1b');
  b.beam('paint', [0, 23.6, 3.56], [-0.2, 24.5, 3.56], 0.08, '#1b1b1b');
  b.cylinder('granite', [1.7, 2.1, 2.6], [0, 43.9, 0], STONE, 8);
  b.add('granite', new THREE.SphereGeometry(1.95, 14, 9), [0, 46, 0], '#cfc3ad', [0, 0, 0], [1, 1.15, 1]);
  b.cylinder('granite', [0.12, 0.75, 3.6], [0, 49.4, 0], STONE_LIGHT, 8);
  b.add('granite', new THREE.SphereGeometry(0.42, 8, 6), [0, 51.2, 0], '#d8b45a');
  b.box('iron', [0.16, 1.9, 0.16], [0, 52.4, 0], '#24282b');
  b.box('iron', [1.05, 0.16, 0.16], [0, 52.7, 0], '#24282b');

  const nave = site('clerigosNave');
  b.at(nave.x, CLERIGOS_HEIGHT, nave.z, Math.PI / 2);
  b.box('granite', [11.6, 13, 16.6], [0, 6, 0], STONE);
  b.box('granite', [12.4, 0.6, 17.4], [0, 12.6, 0], STONE_LIGHT);
  b.add('roof', new THREE.CylinderGeometry(0.01, 8.4, 3.4, 4).rotateY(Math.PI / 4), [0, 14.5, 0], '#ffffff', [0, 0, 0], [1, 1, 1.45]);
  for (const s of [-1, 1]) {
    for (const dz of [-5, 0, 5]) b.box('paint', [0.06, 4.2, 1.6], [s * 5.83, 7, dz], GLASS);
  }
}

function archOutline(width: number, height: number): THREE.Shape {
  const r = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(r, 0);
  shape.lineTo(r, height - r);
  shape.absarc(0, height - r, r, 0, Math.PI, false);
  shape.closePath();
  return shape;
}

// ----------------------------------------------------------------- Livraria Lello

function buildLello(b: GeoBatch): void {
  const { x, z } = site('lello');
  const white = '#f8f4ea';
  const trim = '#e3dbc8';
  b.at(x, LELLO_HEIGHT, z);
  b.box('paint', [12.6, 13.4, 10.6], [0, 6.5, 0], white);
  b.box('paint', [13, 0.5, 11], [0, 13.3, 0], trim);
  // Entrance: one vast flattened arch with a mullioned window above
  b.arch('paint', 9.6, 6, [0, 0.1, 5.34], trim, true);
  b.arch('glass', 8.8, 5.5, [0, 0.1, 5.38], '#ffffff', true);
  for (const dx of [-2.2, 2.2]) b.box('paint', [0.26, 3.9, 0.3], [dx, 1.95, 5.42], '#8c2b22');
  b.box('paint', [6.3, 0.22, 0.3], [0, 3.2, 5.42], '#8c2b22');
  b.box('paint', [1.9, 3, 0.26], [0, 1.5, 5.42], '#a4332a');
  for (const [dx, w, h] of [
    [0, 3.6, 5.2],
    [-2.7, 1.5, 4],
    [2.7, 1.5, 4],
  ] as const) {
    b.arch('paint', w + 0.6, h + 0.5, [dx, 7.1, 5.33], trim, true);
    b.arch('glass', w, h, [dx, 7.3, 5.37], '#ffffff', true);
  }
  for (const dx of [-0.6, 0.6]) b.box('paint', [0.16, 3.9, 0.2], [dx, 9.2, 5.42], white);
  // Painted figures of Art and Science
  b.box('azulejo', [1.25, 3.8, 0.08], [-4.95, 9.3, 5.36], '#ffffff', 0, 1.3);
  b.box('azulejo', [1.25, 3.8, 0.08], [4.95, 9.3, 5.36], '#ffffff', 0, 1.3);
  b.box('paint', [6.6, 1.1, 0.14], [0, 6.45, 5.38], '#7a2119');
  b.add('sign-lello', new THREE.PlaneGeometry(6.4, 0.95), [0, 6.45, 5.47]);
  // Pinnacles and open parapet
  for (const dx of [-6.1, -3.6, -1.2, 1.2, 3.6, 6.1]) {
    const tall = Math.abs(dx) > 5 ? 3 : Math.abs(dx) > 3 ? 2 : 2.6;
    b.box('paint', [0.55, tall, 0.55], [dx, 13.4 + tall / 2, 5], white);
    b.add('paint', new THREE.ConeGeometry(0.46, 1.7, 4).rotateY(Math.PI / 4), [dx, 14.2 + tall, 5], trim);
    // The outer pair reach the pavement, the next stop above the entrance arch, and
    // the middle two are pinnacles only: the great window sits below them.
    if (Math.abs(dx) > 5) b.box('paint', [0.5, 13, 0.36], [dx, 6.5, 5.32], trim);
    else if (Math.abs(dx) > 3) b.box('paint', [0.5, 6.4, 0.36], [dx, 9.8, 5.32], white);
  }
  for (let dx = -5.4; dx <= 5.4; dx += 0.9) b.arch('paint', 0.7, 1.1, [dx, 13.5, 5.2], trim, true);
}

// ----------------------------------------------------------------------------- Gaia

function buildGaia(b: GeoBatch): void {
  // Mosteiro da Serra do Pilar: the round church above the bridge.
  const m = site('monastery');
  const y = BRIDGE.upperY;
  b.at(m.x, y, m.z);
  b.cylinder('paint', [8.3, 8.3, 12], [0, 5.8, 0], '#f3ecdc', 32);
  b.cylinder('granite', [8.8, 8.8, 0.8], [0, 11.9, 0], STONE_LIGHT, 32);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    b.box('granite', [0.9, 12, 0.5], [Math.sin(a) * 8.35, 5.9, Math.cos(a) * 8.35], STONE, a);
    const w = a + Math.PI / 12;
    b.box('paint', [1.3, 3, 0.12], [Math.sin(w) * 8.2, 7.4, Math.cos(w) * 8.2], GLASS, w);
    b.cylinder('granite', [0.1, 0.28, 1.2], [Math.sin(a) * 8.4, 12.8, Math.cos(a) * 8.4], STONE_LIGHT, 6);
  }
  b.add('roof', new THREE.SphereGeometry(7.6, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), [0, 12.2, 0], '#ffffff', [0, 0, 0], [1, 0.82, 1]);
  b.cylinder('paint', [1.4, 1.5, 2.6], [0, 19.2, 0], '#f3ecdc', 10);
  b.add('roof', new THREE.ConeGeometry(1.8, 1.7, 10), [0, 21.3, 0]);
  b.box('iron', [0.14, 1.8, 0.14], [0, 22.9, 0], '#24282b');
  b.box('iron', [0.9, 0.14, 0.14], [0, 23.2, 0], '#24282b');

  // Cable car: stations, pylon and ropes
  const { base, pylon, top } = CABLE_CAR;
  b.at(0, 0, 0);
  b.box('paint', [8, 5, 6], [base.x, QUAY_HEIGHT + 2.5, base.z], '#e9e4d8');
  b.box('paint', [9, 0.5, 7], [base.x, QUAY_HEIGHT + 8, base.z], '#c8452f');
  for (const dx of [-3.4, 3.4]) for (const dz of [-2.4, 2.4]) b.box('iron', [0.3, 3, 0.3], [base.x + dx, QUAY_HEIGHT + 6.4, base.z + dz], IRON);
  const topY = sampleGroundHeight(top.x, top.z);
  b.box('paint', [6, top.y - topY - 1.6, 8], [top.x, (top.y + topY - 1.6) / 2, top.z], '#e9e4d8');
  b.box('paint', [7, 0.5, 9], [top.x, top.y + 1.7, top.z], '#c8452f');
  for (const dx of [-2.6, 2.6]) for (const dz of [-3.4, 3.4]) b.box('iron', [0.3, 3.4, 0.3], [top.x + dx, top.y, top.z + dz], IRON);
  const footY = sampleGroundHeight(pylon.x, pylon.z);
  b.beam('iron', [pylon.x, footY - 1, pylon.z], [pylon.x, pylon.y + 0.6, pylon.z], 0.9, '#c9cdce');
  b.box('iron', [0.7, 0.5, 5], [pylon.x, pylon.y + 0.5, pylon.z], '#c9cdce');
  for (const lane of [-1.7, 1.7]) {
    const legs: [Vec3, Vec3][] = [
      [
        [base.x, base.y, base.z + lane],
        [pylon.x, pylon.y, pylon.z + lane],
      ],
      [
        [pylon.x, pylon.y, pylon.z + lane],
        [top.x, top.y, top.z + lane],
      ],
    ];
    for (const [from, to] of legs) b.beam('iron', from, to, 0.07, '#22282c');
  }
}

/** Big roof-top letters facing the river, lit at night. */
function hillSigns(textures: PortoTextures, glows: NightGlow[]): THREE.Group {
  const group = new THREE.Group();
  for (const [text, x, z, size] of [
    ['PORTO', -44, 104, 17],
    ['GAIA', -76, 102, 14],
    ['DOURO', -112, 103, 16],
  ] as const) {
    const texture = textures.sign(text, '#ffffff', null, 4);
    const material = new THREE.MeshLambertMaterial({
      map: texture,
      emissiveMap: texture,
      emissive: '#ffdf9e',
      emissiveIntensity: 0,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    });
    glows.push({ material, strength: 1.5 });
    const y = sampleGroundHeight(x, z) + 12.5;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size / 4), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = Math.PI;
    group.add(mesh);
    const legs = new GeoBatch().at(x, y, z);
    for (const dx of [-size * 0.36, 0, size * 0.36]) {
      legs.beam('iron', [dx, -size / 8 - 7, 1.4], [dx, size / 10, 0.12], 0.16, '#3a4247');
      legs.beam('iron', [dx, -size / 8 - 7, 0.12], [dx, size / 10, 0.12], 0.16, '#3a4247');
    }
    group.add(legs.build({ iron: new THREE.MeshLambertMaterial({ vertexColors: true }) }, false));
  }
  return group;
}

/** Ponte da Arrábida, a concrete rainbow in the haze towards the ocean. */
function buildArrabida(b: GeoBatch): void {
  b.at(-430, 0, 0);
  const n = 18;
  for (const x of [-5, 5]) {
    for (let i = 0; i < n; i += 1) {
      const u = (i / n) * 2 - 1;
      const v = ((i + 1) / n) * 2 - 1;
      b.beam('paint', [x, 38 - 34 * u * u, u * 52], [x, 38 - 34 * v * v, v * 52], 2.4, '#cfd2cf');
      if (i % 2 === 0) b.beam('paint', [x, 38 - 34 * u * u, u * 52], [x, 43, u * 52], 1, '#cfd2cf');
    }
  }
  b.box('paint', [16, 2.4, 260], [0, 44, 0], '#d9dbd7');
}

/** Striped works barriers where the rideable quays end, so the edge of the map is never a surprise. */
function buildQuayBarriers(b: GeoBatch): void {
  for (const x of [WORLD_BOUNDS.minX - 1.1, WORLD_BOUNDS.maxX + 1.1]) {
    for (const [from, to] of [
      [-63, -43.5],
      [43.5, 65],
    ] as const) {
      b.at(x, QUAY_HEIGHT, 0);
      const boards = Math.round((to - from) / 1.3);
      const width = (to - from) / boards;
      for (let i = 0; i < boards; i += 1) {
        const z = from + (i + 0.5) * width;
        b.box('paint', [0.09, 0.34, width], [0, 0.98, z], i % 2 === 0 ? '#c9372c' : '#f8f4ea');
        b.box('paint', [0.09, 0.2, width], [0, 0.48, z], i % 2 === 0 ? '#f8f4ea' : '#c9372c');
        if (i % 2 === 0) b.box('paint', [0.5, 1.2, 0.1], [0, 0.6, z], '#39424a');
      }
    }
  }
}

export function buildMonuments(textures: PortoTextures, quality: ResolvedQuality): { group: THREE.Group; glows: NightGlow[] } {
  const glows: NightGlow[] = [];
  const batch = new GeoBatch();
  buildBridge(batch);
  buildCathedral(batch);
  buildStation(batch);
  buildClerigos(batch);
  buildLello(batch);
  buildGaia(batch);
  buildArrabida(batch);
  buildQuayBarriers(batch);

  const glass = new THREE.MeshStandardMaterial({
    color: '#3d5668',
    roughness: 0.25,
    metalness: 0.35,
    emissive: '#ffbf66',
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });
  glows.push({ material: glass, strength: 0.85 });
  const panel = new THREE.MeshLambertMaterial({ map: textures.azulejoPanel(), emissiveMap: textures.azulejoPanel(), emissive: '#ffffff', emissiveIntensity: 0 });
  glows.push({ material: panel, strength: 0.4 });

  const group = batch.build(
    {
      granite: new THREE.MeshLambertMaterial({ map: textures.granite(), vertexColors: true, side: THREE.DoubleSide }),
      iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.35 }),
      paint: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      roof: new THREE.MeshLambertMaterial({ map: textures.roof() }),
      slate: new THREE.MeshLambertMaterial({ vertexColors: true }),
      azulejo: new THREE.MeshLambertMaterial({ map: textures.azulejo() }),
      'sign-lello': new THREE.MeshLambertMaterial({ map: textures.sign('LELLO & IRMÃO', '#7a2119', '#f5edd8', 6.5) }),
      glass,
      panel,
    },
    quality.shadows,
  );
  group.add(bridgeDecks(textures, quality.shadows), hillSigns(textures, glows));
  return { group, glows };
}
