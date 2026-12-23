/** The Douro bridges in iron, granite and concrete, built from the same decks the physics rides on. */
import * as THREE from 'three';
import { BRIDGES, PIERS, TOWER_FOOT, deckLamps, pierSpots, type Bridge, type BridgeDeck } from './bridges';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, bearingBetween, metersBetween } from './geoPhysics';
import { GeoBatch } from './geometry';
import type { CityMaterials } from './pbrMaterials';
import { LAMP_HEADS, type PropKit } from './streetProps';
import { SURFACE } from './streetSurface';
import type { LngLat } from './types';

const RAIL = '#9aa0a6';
const PALETTE = {
  iron: { main: '#3d4a53', light: '#53626c' },
  concrete: { main: '#b9b4a8', light: '#c9c4b8' },
} as const;

/** Below the river bed, so piers never float. */
const FOOTING_M = -4;
const KERB_M = 0.14;
const PANEL_M = 2;
/** Beyond this from a bridge, its railings and lamp posts are left out. */
const FINE_REACH_M = 380;

export interface PlacedBridge {
  /** Local axes: +z runs from the north abutment to the south one, y = 0 is sea level. */
  group: THREE.Group;
  origin: LngLat;
}

export function buildBridges(materials: CityMaterials, kit: PropKit): PlacedBridge[] {
  const parts: Record<string, THREE.Material> = {
    iron: materials.iron,
    stone: materials.stone,
    concrete: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    rail: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.9 }),
  };
  return BRIDGES.map((bridge) => buildBridge(bridge, parts, materials, kit));
}

type Local = (point: LngLat, y: number) => THREE.Vector3Tuple;

function buildBridge(bridge: Bridge, parts: Record<string, THREE.Material>, materials: CityMaterials, kit: PropKit): PlacedBridge {
  const top = bridge.decks[0]!;
  const origin: LngLat = [(top.from[0] + top.to[0]) / 2, (top.from[1] + top.to[1]) / 2];
  const bearing = (bearingBetween(top.from, top.to) * Math.PI) / 180;
  const sin = Math.sin(bearing);
  const cos = Math.cos(bearing);
  const local: Local = (point, y) => {
    const east = (point[0] - origin[0]) * METERS_PER_DEG_LNG;
    const north = (point[1] - origin[1]) * METERS_PER_DEG_LAT;
    return [north * sin - east * cos, y, east * sin + north * cos];
  };

  const batch = new GeoBatch();
  const colors = PALETTE[bridge.style];
  bridge.decks.forEach((deck, i) => addStructure(batch, deck, local, bridge.style, colors, bridge.style === 'iron' && i === 0));
  addSupports(batch, bridge, local, colors);
  const group = batch.build(parts);
  for (const deck of bridge.decks) group.add(...buildRoadway(deck, local, bridge.style, materials, kit));
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const solid = !(node.material as THREE.Material).transparent;
    node.receiveShadow = solid;
    node.castShadow = solid;
  });
  group.name = bridge.name;
  group.rotation.y = Math.PI - bearing;
  return { group, origin };
}

function shift([x, y, z]: THREE.Vector3Tuple, dx: number, dy: number): THREE.Vector3Tuple {
  return [x + dx, y + dy, z];
}

function mix(a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, t: number): THREE.Vector3Tuple {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** What carries the deck: lattice girders under iron, a box girder under concrete. */
function addStructure(batch: GeoBatch, deck: BridgeDeck, local: Local, style: Bridge['style'], colors: { main: string; light: string }, tram: boolean): void {
  const a = local(deck.from, deck.fromM);
  const b = local(deck.to, deck.toM);
  const { widthM: width } = deck;
  const length = metersBetween(deck.from, deck.to);
  const strip = (material: string, dx: number, stripWidth: number, thickness: number, y: number, tint: string): void => {
    batch.beam(material, shift(a, dx, y - thickness / 2), shift(b, dx, y - thickness / 2), thickness, tint, stripWidth);
  };
  if (tram) for (const dx of [-2.3, -0.9, 0.9, 2.3]) strip('rail', dx, 0.07, 0.05, 0.03, RAIL);
  if (style === 'concrete') {
    strip('concrete', 0, width, 0.7, -0.04, colors.light);
    strip('concrete', 0, width * 0.62, 2.4, -0.7, colors.main);
    for (const side of [-1, 1]) strip('concrete', (side * (width - 0.2)) / 2, 0.24, 0.5, KERB_M + 0.18, colors.light);
    return;
  }
  strip('iron', 0, width - 0.2, 0.35, -0.04, colors.main);
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.15);
    strip('iron', x, 0.36, 0.3, -0.04, colors.main);
    strip('iron', x, 0.36, 0.22, -1.65, colors.main);
    strip('iron', x, 0.3, 0.12, KERB_M, colors.light);
    const bays = Math.round(length / 3);
    for (let i = 0; i < bays; i += 1) {
      const p = shift(mix(a, b, i / bays), x, -0.3);
      const q = shift(mix(a, b, (i + 1) / bays), x, -0.3);
      batch.beam('iron', p, shift(q, 0, -1.4), 0.09, colors.light, 0.16);
      batch.beam('iron', shift(p, 0, -1.4), q, 0.09, colors.light, 0.16);
      batch.beam('iron', p, shift(p, 0, -1.4), 0.14, colors.main, 0.2);
      if (side === 1) batch.beam('iron', shift(p, 0, -0.4), shift(p, -width + 0.3, -0.4), 0.5, colors.main, 0.16);
    }
  }
}

/** Road, pavements, markings, railings and lamps, in the same materials as every other street. */
function buildRoadway(deck: BridgeDeck, local: Local, style: Bridge['style'], materials: CityMaterials, kit: PropKit): THREE.Object3D[] {
  const a = local(deck.from, deck.fromM);
  const b = local(deck.to, deck.toM);
  const { widthM: width } = deck;
  const length = metersBetween(deck.from, deck.to);
  const walk = style === 'iron' ? 1.35 : width > 30 ? 1.2 : 2.6;
  const road = width / 2 - walk;

  const surface = new Ribbon(a, b);
  for (const s of [-1, 1]) {
    surface.strip([0, 0], [s * road, 0], [-road, 0, 0, SURFACE.road], [0, s * road, 0, SURFACE.road]);
    surface.strip([s * road, 0], [s * road, KERB_M], [0, 0, 0, SURFACE.kerb], [1, 0, 0, SURFACE.kerb]);
    surface.strip([s * road, KERB_M], [s * (width / 2 - 0.1), KERB_M], [0, 3, 0, SURFACE.sidewalk], [walk, 3, 0, SURFACE.sidewalk]);
  }
  const out: THREE.Object3D[] = [new THREE.Mesh(surface.build(), materials.surface)];

  if (style === 'concrete') {
    const paint = new Ribbon(a, b);
    const lanes = Math.max(2, Math.round((road * 2) / 3.5));
    for (let k = 1; k < lanes; k += 1) {
      const x = -road + (k * road * 2) / lanes;
      if (k * 2 === lanes) for (const dx of [-0.12, 0.12]) paint.strip([x + dx - 0.06, 0.012], [x + dx + 0.06, 0.012]);
      else for (let z = 2; z < length - 4; z += 9) paint.strip([x - 0.07, 0.012], [x + 0.07, 0.012], undefined, undefined, z / length, (z + 3.4) / length);
    }
    out.push(new THREE.Mesh(paint.build(), materials.paint));
  }

  const dummy = new THREE.Object3D();
  const along = (count: number, geometry: THREE.BufferGeometry, material: THREE.Material, pose: (i: number) => void): void => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    for (let i = 0; i < count; i += 1) {
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      pose(i);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.computeBoundingSphere();
    fine.add(mesh);
  };
  // Railings and lamps are a pixel wide from the far bank: they are drawn only from near enough to tell.
  const fine = new THREE.Group();
  const middle = mix(a, b, 0.5);
  fine.position.set(-middle[0], -middle[1], -middle[2]);
  const near = new THREE.LOD();
  near.position.set(...middle);
  near.addLevel(fine, 0);
  near.addLevel(new THREE.Object3D(), length / 2 + FINE_REACH_M, 0.06);
  out.push(near);
  const panels = Math.floor(length / PANEL_M);
  const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
  along(panels * 2, railing(PALETTE[style].main), materials.iron, (i) => {
    const side = i < panels ? 1 : -1;
    dummy.position.set(...shift(mix(a, b, ((i % panels) + 0.5) / panels), side * (width / 2 - 0.16), KERB_M));
    dummy.rotation.set(0, yaw, 0);
  });

  const model = style === 'iron' ? 0 : 1;
  const head = LAMP_HEADS[model]!;
  const spots = deckLamps(deck);
  const lamps = spots.length;
  const stand = (i: number): number => {
    const { t, side, asideM } = spots[i]!;
    dummy.position.set(...shift(mix(a, b, t), side * asideM, KERB_M));
    dummy.rotation.set(0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
    return side;
  };
  along(lamps, model === 0 ? kit.lanternPost : kit.avenuePost, kit.metal, stand);
  along(lamps, model === 0 ? kit.lanternGlass : kit.avenueGlass, kit.glow, stand);
  along(lamps, kit.pool, kit.poolLight, (i) => {
    const side = stand(i);
    dummy.position.x -= side * (head.out + 0.6);
    dummy.position.y -= KERB_M - 0.04;
    dummy.rotation.y = 0;
    dummy.scale.set(Math.min(10, road * 2), 1, 13);
  });
  const halos = new Float32Array(lamps * 3);
  for (let i = 0; i < lamps; i += 1) {
    const side = stand(i);
    dummy.position.toArray(halos, i * 3);
    halos[i * 3] = halos[i * 3]! - side * head.out;
    halos[i * 3 + 1] = halos[i * 3 + 1]! + head.y;
  }
  const glow = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(halos, 3));
  out.push(new THREE.Points(glow, kit.haloLight));
  return out;
}

/** Two metres of railing: post, rails, uprights and a band of crosses under the handrail. */
function railing(color: string): THREE.BufferGeometry {
  const b = new GeoBatch();
  const half = PANEL_M / 2;
  b.box('part', [0.1, 1.2, 0.1], [0, 0.6, -half], color);
  b.box('part', [0.12, 0.06, PANEL_M], [0, 1.16, 0], color);
  for (const y of [0.9, 0.12]) b.slat('part', [0, y, -half], [0, y, half], 0.032, color);
  for (let i = 1; i < 10; i += 1) b.slat('part', [0, 0.12, -half + (i * PANEL_M) / 10], [0, 0.9, -half + (i * PANEL_M) / 10], 0.015, color);
  for (let i = 0; i < 5; i += 1) {
    const [z0, z1] = [-half + (i * PANEL_M) / 5, -half + ((i + 1) * PANEL_M) / 5];
    b.slat('part', [0, 0.9, z0], [0, 1.14, z1], 0.012, color).slat('part', [0, 1.14, z0], [0, 0.9, z1], 0.012, color);
  }
  const material = new THREE.MeshBasicMaterial();
  const { geometry } = b.build({ part: material }).children[0] as THREE.Mesh;
  material.dispose();
  return geometry;
}

type Offset = readonly [x: number, y: number];
type Paint = readonly [number, number, number, number];
const BARE: Paint = [0, 0, 0, 0];

/** Flat strips running the length of a deck. */
class Ribbon {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly surface: number[] = [];

  constructor(
    private readonly a: THREE.Vector3Tuple,
    private readonly b: THREE.Vector3Tuple,
  ) {}

  /** Between two offsets across the deck, from one share of its length to another. */
  strip(p: Offset, q: Offset, atP: Paint = BARE, atQ: Paint = BARE, from = 0, to = 1): void {
    const corner = (offset: Offset, t: number): THREE.Vector3 => new THREE.Vector3(...shift(mix(this.a, this.b, t), offset[0], offset[1]));
    const corners = [corner(p, from), corner(q, from), corner(q, to), corner(p, to)] as const;
    const paints = [atP, atQ, atQ, atP] as const;
    const normal = corners[1].clone().sub(corners[0]).cross(corners[3].clone().sub(corners[0])).normalize();
    // Tops face up; kerbs face the road in the middle.
    const flip = Math.abs(normal.y) > 0.5 ? normal.y < 0 : normal.x * p[0] > 0;
    if (flip) normal.negate();
    for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      corners[i as 0]!.toArray(this.position, this.position.length);
      normal.toArray(this.normal, this.normal.length);
      this.surface.push(...paints[i as 0]!);
    }
  }

  build(): THREE.BufferGeometry {
    return new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
      .setAttribute('surface', new THREE.Float32BufferAttribute(this.surface, 4));
  }
}

function addSupports(batch: GeoBatch, bridge: Bridge, local: Local, colors: { main: string; light: string }): void {
  const deck = bridge.decks[0]!;
  const a = local(deck.from, deck.fromM);
  const b = local(deck.to, deck.toM);
  const iron = bridge.style === 'iron';
  const metal = iron ? 'iron' : 'concrete';
  const { asideShare, sizeM } = PIERS[bridge.style];
  const ribX = deck.widthM * asideShare;
  const under = iron ? 1.6 : 2.6;
  const { arch } = bridge;

  /** Arch height at a fraction of the whole deck. */
  const archY = (t: number, spring: number, crown: number): number => {
    if (!arch) return 0;
    const u = (2 * (t - arch.start)) / (arch.end - arch.start) - 1;
    return spring + (crown - spring) * (1 - u * u);
  };
  const column = (t: number, bottom: number, size: number): void => {
    const p = mix(a, b, t);
    for (const side of [-1, 1]) {
      const height = p[1] - under - bottom;
      if (height > 1) batch.box(metal, [size, height, size], [p[0] + side * ribX, bottom + height / 2, p[2]], colors.light);
    }
  };

  for (const { t, onArch } of pierSpots(bridge)) {
    if (!onArch) column(t, FOOTING_M, sizeM);
    else if (arch && !iron) column(t, archY(t, arch.springM, mix(a, b, 0.5)[1] - under - 1.5), 1.3);
  }
  if (!arch) return;

  const crown = mix(a, b, (arch.start + arch.end) / 2)[1] - under;
  const at = (t: number, side: number, y: number): THREE.Vector3Tuple => {
    const p = mix(a, b, t);
    // Iron ribs splay outwards towards the river, as the real ones do.
    const splay = iron ? 1 + 0.5 * ((crown - y) / crown) : 1;
    return [p[0] + side * ribX * splay, y, p[2]];
  };
  const SEGMENTS = iron ? 24 : 32;
  for (let i = 0; i < SEGMENTS; i += 1) {
    const t0 = arch.start + ((arch.end - arch.start) * i) / SEGMENTS;
    const t1 = arch.start + ((arch.end - arch.start) * (i + 1)) / SEGMENTS;
    if (!iron) {
      for (const side of [-1, 1]) {
        batch.beam(metal, at(t0, side, archY(t0, arch.springM, crown - 1.5)), at(t1, side, archY(t1, arch.springM, crown - 1.5)), 3, colors.main, deck.widthM * 0.24);
      }
      continue;
    }
    // A crescent truss: deep at the springings, slim at the crown.
    const low = (t: number): number => archY(t, arch.springM - 3, crown - 7);
    const high = (t: number): number => archY(t, arch.springM + 9, crown - 0.6);
    for (const side of [-1, 1]) {
      batch.beam(metal, at(t0, side, low(t0)), at(t1, side, low(t1)), 0.9, colors.main);
      batch.beam(metal, at(t0, side, high(t0)), at(t1, side, high(t1)), 0.9, colors.main);
      batch.beam(metal, at(t0, side, low(t0)), at(t1, side, high(t1)), 0.38, colors.light);
      batch.beam(metal, at(t0, side, high(t0)), at(t1, side, low(t1)), 0.38, colors.light);
      batch.beam(metal, at(t1, side, low(t1)), at(t1, side, high(t1)), 0.45, colors.light);
    }
    batch.beam(metal, at(t1, -1, low(t1)), at(t1, 1, low(t1)), 0.35, colors.light);
    batch.beam(metal, at(t1, -1, high(t1)), at(t1, 1, high(t1)), 0.35, colors.light);
  }
  if (!iron) return;

  // Masonry-footed towers where the arch springs, and hangers down to the lower deck.
  for (const t of [arch.start, arch.end]) {
    const p = mix(a, b, t);
    const height = crown - FOOTING_M;
    for (const side of [-1, 1]) {
      for (const dz of [-3.2, 3.2]) {
        batch.beam(metal, [p[0] + side * ribX * 1.5, FOOTING_M, p[2] + dz * 1.5], [p[0] + side * ribX, crown, p[2] + dz], 1, colors.main);
      }
      batch.box('stone', [TOWER_FOOT.halfWidthM * 2, 14, TOWER_FOOT.halfLengthM * 2], [p[0] + side * (ribX * TOWER_FOOT.spread + TOWER_FOOT.outM), 2, p[2]], '#b3a893');
      for (let k = 0; k < 6; k += 1) {
        const y0 = FOOTING_M + 12 + ((height - 12) * k) / 6;
        const y1 = FOOTING_M + 12 + ((height - 12) * (k + 1)) / 6;
        batch.beam(metal, [p[0] + side * ribX * 1.2, y0, p[2] - 3.4], [p[0] + side * ribX * 1.2, y1, p[2] + 3.4], 0.4, colors.light);
        batch.beam(metal, [p[0] + side * ribX * 1.2, y0, p[2] + 3.4], [p[0] + side * ribX * 1.2, y1, p[2] - 3.4], 0.4, colors.light);
      }
    }
  }
  const lower = bridge.decks[1];
  if (!lower) return;
  const la = local(lower.from, lower.fromM);
  const lb = local(lower.to, lower.toM);
  for (let i = 1; i < 6; i += 1) {
    const t = arch.start + ((arch.end - arch.start) * i) / 6;
    const z = mix(a, b, t)[2];
    const p = mix(la, lb, (z - la[2]) / (lb[2] - la[2]));
    for (const side of [-1, 1]) {
      const x = p[0] + (side * lower.widthM) / 2;
      batch.beam(metal, [x, p[1], p[2]], at(t, side, archY(t, arch.springM - 3, crown - 7)), 0.4, colors.light);
    }
  }
}
