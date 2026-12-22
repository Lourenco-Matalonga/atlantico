/** Houses, port lodges, trees, street lamps and cafés — all instanced. */
import * as THREE from 'three';
import type { ResolvedQuality } from '../../shared/types';
import { FACADE_STYLES, type CityPlan, type House, type Tree } from './cityPlan';
import { GeoBatch, dissolveNearCamera, gableRoof, hipRoof, tiledBox } from './geometry';
import { createRng, range } from './random';
import { QUAY_HEIGHT } from './terrain';
import { FACADE_FRONT_U, type PortoTextures } from './textures';

const UNIT = new THREE.Vector3(1, 1, 1);

/** Materials whose emissive strength follows the time of day. */
export interface NightGlow {
  material: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | THREE.PointsMaterial;
  /** Emissive intensity (or opacity for unlit materials) at full night. */
  strength: number;
}

class Instances {
  readonly mesh: THREE.InstancedMesh;
  private index = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly quaternion = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly color = new THREE.Color();

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, count: number, shadows: boolean) {
    this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(count, 1));
    this.mesh.count = count;
    this.mesh.castShadow = shadows;
    this.mesh.receiveShadow = shadows;
  }

  add(
    x: number,
    y: number,
    z: number,
    rotation = 0,
    scale: THREE.Vector3 | number = 1,
    tint?: THREE.ColorRepresentation | number[],
    tilt = 0,
  ): void {
    this.position.set(x, y, z);
    this.quaternion.setFromEuler(this.euler.set(tilt, rotation, 0, 'YXZ'));
    const s = typeof scale === 'number' ? UNIT.clone().multiplyScalar(scale) : scale;
    this.mesh.setMatrixAt(this.index, this.matrix.compose(this.position, this.quaternion, s));
    if (tint !== undefined) {
      if (Array.isArray(tint)) this.color.setRGB(tint[0] ?? 1, tint[1] ?? 1, tint[2] ?? 1);
      else this.color.set(tint);
      this.mesh.setColorAt(this.index, this.color);
    }
    this.index += 1;
  }

  done(): THREE.InstancedMesh {
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
    return this.mesh;
  }
}

/** Unit townhouse (base at y = 0): street front on ±z, side wall texture on ±x. */
function townhouseGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
  for (let face = 0; face < 6; face += 1) {
    const isFront = face >= 4;
    for (let i = 0; i < 4; i += 1) {
      const k = face * 4 + i;
      const u = uv.getX(k);
      if (isFront) uv.setX(k, u * FACADE_FRONT_U);
      else uv.setX(k, FACADE_FRONT_U + 0.005 + u * (1 - FACADE_FRONT_U - 0.01));
      if (face === 2 || face === 3) uv.setXY(k, FACADE_FRONT_U + 0.02, 0.985);
    }
  }
  return geometry;
}

function forward(rotation: number, distance: number): [number, number] {
  return [Math.sin(rotation) * distance, Math.cos(rotation) * distance];
}

function lampGeometry(): { post: THREE.BufferGeometry; bulb: THREE.BufferGeometry } {
  const post = new GeoBatch();
  const iron = '#2b3230';
  post.cylinder('m', [0.17, 0.24, 0.5], [0, 0.25, 0], iron, 8);
  post.cylinder('m', [0.05, 0.075, 3.4], [0, 2, 0], iron, 6);
  post.cylinder('m', [0.11, 0.06, 0.12], [0, 3.7, 0], iron, 6);
  post.box('m', [0.62, 0.05, 0.05], [0, 3.35, 0], iron);
  post.cylinder('m', [0.04, 0.24, 0.2], [0, 4.36, 0], iron, 4, [0, Math.PI / 4, 0]);
  for (const [x, z] of [
    [-0.12, -0.12],
    [0.12, -0.12],
    [-0.12, 0.12],
    [0.12, 0.12],
  ] as const) {
    post.beam('m', [x * 0.8, 3.75, z * 0.8], [x * 1.25, 4.28, z * 1.25], 0.025, iron);
  }
  const bulb = new THREE.CylinderGeometry(0.17, 0.1, 0.48, 4).rotateY(Math.PI / 4).translate(0, 4.02, 0);
  return { post: post.merge('m'), bulb };
}

function blob(batch: GeoBatch, radius: number, at: [number, number, number], squash: number, color: string, seed: number): void {
  const geometry = new THREE.IcosahedronGeometry(radius, 1);
  const p = geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = 1 + 0.14 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + y * 2.2 + seed);
    p.setXYZ(i, x * n, y * n * squash, z * n);
  }
  geometry.computeVertexNormals();
  batch.add('m', geometry, at, color);
}

function treeGeometry(kind: Tree['kind']): THREE.BufferGeometry {
  const batch = new GeoBatch();
  if (kind === 'jacaranda') {
    batch.beam('m', [0, -0.4, 0], [0.1, 1.9, 0], 0.24, '#5d4838');
    batch.beam('m', [0.1, 1.8, 0], [0.9, 3, 0.3], 0.14, '#5d4838');
    batch.beam('m', [0.1, 1.8, 0], [-0.8, 3, -0.3], 0.14, '#5d4838');
    blob(batch, 1.25, [0.85, 3.5, 0.3], 0.72, '#8d6bc9', 1);
    blob(batch, 1.3, [-0.8, 3.45, -0.4], 0.7, '#7a57bb', 2);
    blob(batch, 1.2, [0, 4.15, 0], 0.7, '#a586dc', 3);
    blob(batch, 0.9, [0.2, 3.3, -1], 0.7, '#7352b0', 4);
    blob(batch, 0.8, [-0.2, 3.2, 1.05], 0.7, '#9a78d3', 5);
  } else if (kind === 'pine') {
    batch.beam('m', [0, -0.6, 0], [0.25, 4.6, 0.1], 0.28, '#6b4a35');
    blob(batch, 1.9, [0.2, 5.3, 0], 0.42, '#4b6b3a', 1);
    blob(batch, 1.35, [1.2, 5.05, 0.6], 0.42, '#3f5f33', 2);
    blob(batch, 1.35, [-0.9, 5.1, -0.6], 0.42, '#567843', 3);
  } else if (kind === 'bush') {
    blob(batch, 0.95, [0, 0.35, 0], 0.72, '#5f7d3c', 1);
    blob(batch, 0.7, [0.75, 0.2, 0.3], 0.75, '#6f8c45', 2);
    blob(batch, 0.65, [-0.6, 0.25, -0.35], 0.75, '#54713a', 3);
  } else {
    let previous: [number, number, number] = [0, -0.3, 0];
    for (let i = 1; i <= 5; i += 1) {
      const next: [number, number, number] = [Math.sin(i * 0.35) * 0.32, i * 1.2 - 0.3, 0];
      batch.beam('m', previous, next, 0.3 - i * 0.022, i % 2 === 0 ? '#80684c' : '#74603f');
      previous = next;
    }
    for (let i = 0; i < 11; i += 1) {
      const angle = (i / 11) * Math.PI * 2;
      const lift = i % 2 === 0 ? 0.5 : 0.1;
      const mid: [number, number, number] = [previous[0] + Math.sin(angle) * 1.1, previous[1] + 0.4 + lift, Math.cos(angle) * 1.1];
      const tip: [number, number, number] = [previous[0] + Math.sin(angle) * 2.3, previous[1] - 0.55 + lift, Math.cos(angle) * 2.3];
      batch.beam('m', previous, mid, 0.06, '#5d8344', 0.42);
      batch.beam('m', mid, tip, 0.04, '#6f9a4e', 0.34);
    }
  }
  return batch.merge('m');
}

export interface Town {
  group: THREE.Group;
  glows: NightGlow[];
  /** Lantern positions, for the pool of real lights that follows the rider. */
  lampHeads: THREE.Vector3[];
}

export function buildTown(plan: CityPlan, textures: PortoTextures, quality: ResolvedQuality): Town {
  const group = new THREE.Group();
  const glows: NightGlow[] = [];
  const rng = createRng(77);
  const shadows = quality.shadows;
  const scale = new THREE.Vector3();

  // ---- houses, one draw call per façade ---------------------------------------
  const houseGeometry = townhouseGeometry();
  const byStyle = new Map<number, House[]>();
  for (const house of plan.houses) {
    const list = byStyle.get(house.style);
    if (list) list.push(house);
    else byStyle.set(house.style, [house]);
  }
  for (let style = 0; style < FACADE_STYLES; style += 1) {
    const houses = byStyle.get(style);
    if (!houses) continue;
    const { map, glow } = textures.facade(style);
    const material = new THREE.MeshLambertMaterial({ map, emissiveMap: glow, emissive: '#ffffff', emissiveIntensity: 0 });
    glows.push({ material, strength: 1.25 });
    const walls = new Instances(houseGeometry, material, houses.length, shadows);
    for (const h of houses) {
      const t = h.shade;
      walls.add(h.x, h.baseY, h.z, h.rotation, scale.set(h.halfX * 2, h.height, h.halfZ * 2), [t, t * 0.985, t * 0.96]);
    }
    group.add(walls.done());
  }

  const graniteMaterial = new THREE.MeshLambertMaterial({ map: textures.granite() });
  const roofMaterial = new THREE.MeshLambertMaterial({ map: textures.roof(), vertexColors: false });
  const footed = [...plan.houses, ...plan.lodges];
  const footings = new Instances(tiledBox(1, 1, 1, 0.5).translate(0, -0.5, 0), graniteMaterial, footed.length, shadows);
  for (const b of footed) {
    footings.add(b.x, b.baseY + 0.25, b.z, b.rotation, scale.set(b.halfX * 2 + 0.14, b.baseY - b.footY + 0.25, b.halfZ * 2 + 0.14), '#d8cfc0');
  }
  group.add(footings.done());

  const roofs = new Instances(hipRoof(0.45), roofMaterial, plan.houses.length, shadows);
  const chimneys = new Instances(new THREE.BoxGeometry(0.7, 1.7, 0.5), new THREE.MeshLambertMaterial(), plan.houses.length, shadows);
  for (const h of plan.houses) {
    const y = h.baseY + h.height;
    const warm = range(rng, 0.84, 1.12);
    roofs.add(h.x, y - 0.02, h.z, h.rotation, scale.set(h.halfX * 2 + 0.7, h.roofHeight, h.halfZ * 2 + 0.7), [warm, warm * 0.98, warm * 0.95]);
    const [cx, cz] = forward(h.rotation + Math.PI / 2, h.halfX * 0.5);
    chimneys.add(h.x + cx, y + h.roofHeight * 0.62, h.z + cz, h.rotation, 1, rng() < 0.5 ? '#e9dfca' : '#c98a62');
  }
  group.add(roofs.done(), chimneys.done());

  // ---- shop awnings and Ribeira laundry ----------------------------------------------
  if (quality.tier !== 'low') {
    const local = plan.houses.filter((h) => !h.backdrop && h.style % 2 === 0);
    ['#a9322c', '#2b5f94', '#2f6b4a'].forEach((color, k) => {
      const shops = local.filter((_, i) => i % 6 === k * 2);
      const awnings = new Instances(
        new THREE.BoxGeometry(1, 0.05, 1.5).translate(0, 0, 0.75),
        new THREE.MeshLambertMaterial({ map: textures.stripes(color) }),
        shops.length,
        shadows,
      );
      for (const h of shops) {
        const [fx, fz] = forward(h.rotation, h.halfZ);
        awnings.add(h.x + fx, h.baseY + h.height * 0.18, h.z + fz, h.rotation, scale.set(h.halfX * 1.35, 1, 0.8), undefined, 0.42);
      }
      group.add(awnings.done());
    });

    const waterfront = plan.houses.filter((h) => !h.backdrop && h.z > -74 && h.z < 0 && h.rotation === 0);
    const cloths: [number, number, number, string][] = [];
    for (const h of waterfront) {
      if (rng() < 0.45) continue;
      const floor = h.height * (rng() < 0.5 ? 0.46 : 0.71);
      for (let k = -2; k <= 2; k += 1) {
        const color = ['#f4f0e6', '#d9574a', '#5b8fd0', '#f0c65a', '#e9e4d6', '#6fa58a'][Math.floor(rng() * 6)]!;
        cloths.push([h.x + k * 0.55, h.baseY + floor + range(rng, -0.05, 0.05), h.z + h.halfZ + 0.45, color]);
      }
    }
    const laundry = new Instances(
      new THREE.PlaneGeometry(0.42, 0.7),
      new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
      cloths.length,
      false,
    );
    for (const [x, y, z, color] of cloths) laundry.add(x, y, z, 0, 1, color, 0.08);
    group.add(laundry.done());
  }

  // ---- port lodges ----------------------------------------------------------------------
  const lodgeWalls = new Instances(
    new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new THREE.MeshLambertMaterial({ color: '#f4efe2' }),
    plan.lodges.length,
    shadows,
  );
  const lodgeRoofs = new Instances(gableRoof(), roofMaterial, plan.lodges.length, shadows);
  const details = new GeoBatch();
  const signTexts = ['PORTO', 'GAIA', 'DOURO', 'CAVES', 'VINHO'];
  const signGroups = signTexts.map(() => new GeoBatch());
  for (const l of plan.lodges) {
    lodgeWalls.add(l.x, l.baseY, l.z, l.rotation, scale.set(l.halfX * 2, l.height, l.halfZ * 2));
    lodgeRoofs.add(l.x, l.baseY + l.height, l.z, l.rotation, scale.set(l.halfX * 2 + 0.5, 2.7, l.halfZ * 2 + 0.7));
    details.at(l.x, l.baseY, l.z, l.rotation);
    details.arch('paint', 2.6, 3.4, [0, 0, l.halfZ + 0.03], '#5c2a1e');
    details.box('paint', [l.halfX * 2 + 0.06, 0.7, 0.05], [0, 0.35, l.halfZ + 0.02], '#8d8375');
    for (const side of [-1, 1]) {
      details.arch('paint', 1.1, 1.8, [side * l.halfX * 0.62, 1.4, l.halfZ + 0.03], '#33424c');
      // Barrels stacked by the door
      if (l.z < 80) {
        for (let k = 0; k < 2; k += 1) {
          details.cylinder('paint', [0.42, 0.42, 1], [side * (2.1 + k * 0.9), 0.45, l.halfZ + 0.75], '#7a4a28', 9, [Math.PI / 2, 0, 0]);
        }
      }
    }
    signGroups[l.sign]!.at(l.x, l.baseY, l.z, l.rotation).add(
      'sign',
      new THREE.PlaneGeometry(Math.min(l.halfX * 1.5, 7), 1.5),
      [0, l.height - 0.95, l.halfZ + 0.05],
    );
  }
  group.add(lodgeWalls.done(), lodgeRoofs.done());
  signGroups.forEach((batch, i) => {
    if (!plan.lodges.some((l) => l.sign === i)) return;
    const material = new THREE.MeshLambertMaterial({ map: textures.sign(signTexts[i]!, '#1d2b3a', '#f4efe2', 5) });
    group.add(batch.build({ sign: material }, false));
  });

  // ---- trees -------------------------------------------------------------------------------
  const foliage = dissolveNearCamera(new THREE.MeshLambertMaterial({ vertexColors: true }), 4, 7);
  for (const kind of ['jacaranda', 'pine', 'palm', 'bush'] as const) {
    const trees = plan.trees.filter((t) => t.kind === kind);
    const mesh = new Instances(treeGeometry(kind), foliage, trees.length, shadows);
    for (const t of trees) {
      const tone = range(rng, 0.88, 1.14);
      mesh.add(t.x, t.y, t.z, t.spin, t.scale, [tone, tone, tone * 0.97]);
    }
    group.add(mesh.done());
  }

  // ---- café terraces ---------------------------------------------------------------------------
  const cafe = new GeoBatch();
  for (const p of plan.parasols) {
    const y = QUAY_HEIGHT;
    cafe.at(p.x, y, p.z);
    cafe.cylinder('paint', [0.04, 0.04, 2.5], [0, 1.25, 0], '#e9e2d2', 6);
    cafe.add('paint', new THREE.ConeGeometry(1.6, 0.62, 8), [0, 2.55, 0], ['#c8452f', '#f3e9d2', '#2f6ca8'][p.color] ?? '#c8452f');
    cafe.cylinder('paint', [0.5, 0.5, 0.05], [0, 0.78, 0], '#f3efe4', 10);
    for (const a of [0.4, 2.5, 4.6]) {
      cafe.box('paint', [0.4, 0.05, 0.4], [Math.sin(a) * 0.95, 0.46, Math.cos(a) * 0.95], '#7b5233', a);
      cafe.box('paint', [0.4, 0.5, 0.05], [Math.sin(a) * 1.14, 0.7, Math.cos(a) * 1.14], '#7b5233', a);
      cafe.cylinder('paint', [0.03, 0.16, 0.46], [Math.sin(a) * 0.95, 0.23, Math.cos(a) * 0.95], '#3a3a38', 5);
    }
  }
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  group.add(cafe.build({ paint }, shadows), details.build({ paint }, false));

  // ---- lamps ------------------------------------------------------------------------------------
  const { post, bulb } = lampGeometry();
  const bulbMaterial = new THREE.MeshLambertMaterial({ color: '#f6ead0', emissive: '#ffb657', emissiveIntensity: 0 });
  glows.push({ material: bulbMaterial, strength: 2.4 });
  const posts = new Instances(post, paint, plan.lamps.length, shadows);
  const bulbs = new Instances(bulb, bulbMaterial, plan.lamps.length, false);
  const heads: THREE.Vector3[] = [];
  for (const l of plan.lamps) {
    posts.add(l.x, l.y, l.z, l.rotation);
    bulbs.add(l.x, l.y, l.z, l.rotation);
    heads.push(new THREE.Vector3(l.x, l.y + 4, l.z));
  }
  const haloMaterial = new THREE.PointsMaterial({
    map: textures.halo(),
    color: '#ffb45a',
    size: 4.6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  glows.push({ material: haloMaterial, strength: 0.72 });
  group.add(posts.done(), bulbs.done(), new THREE.Points(new THREE.BufferGeometry().setFromPoints(heads), haloMaterial));

  return { group, glows, lampHeads: heads };
}
