/**
 * The Eléctrico 22 as it is seen: one of the old Brill cars the city still runs, yellow below the waist and varnished wood
 * above it, a clerestory roof and a trolley pole trailing behind — and the rails it runs on, laid into the street round
 * the whole loop with the wire above them.
 */
import * as THREE from 'three';
import { sign } from './decals';
import { GeoBatch, loft } from './geometry';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from './geoPhysics';
import { patched } from './pbrMaterials';
import { TRAM_BODY, type TramLine } from './tram';
import type { LngLat } from './types';

type Vec3 = readonly [number, number, number];

const YELLOW = '#e2ae2b';
const YELLOW_DEEP = '#c9951f';
const CREAM = '#efe3c4';
const WOOD = '#6b4426';
const WOOD_DARK = '#4a2e19';
const IRON = '#232527';
const BRASS = '#c9a24a';
const ROOF = '#7b7d7c';

/** Standard gauge, as Porto's trams have run on since 1895. Metres between the rails' middles. */
export const GAUGE_M = 1.435;
/** The contact wire above the rails. */
export const WIRE_M = 5.4;
const FLOOR_M = 0.78;
const WAIST_M = 1.72;
const EAVES_M = 2.72;

/** Where the pole leaves the roof and where its wheel runs on the wire, trailing behind the car. */
export const TROLLEY: { foot: Vec3; head: Vec3 } = { foot: [0, TRAM_BODY.heightM - 0.02, -0.4], head: [0, WIRE_M, -3.7] };

/** The whole car as merged parts: origin on the rails under its middle, +z ahead. */
function carParts(): GeoBatch {
  const b = new GeoBatch();
  const { halfLengthM: half, halfWidthM: wide } = TRAM_BODY;
  const saloon = half - 1.5;

  // The truck: two axles close together under the middle, in an iron frame with its springs.
  for (const z of [-TRAM_BODY.truckM, TRAM_BODY.truckM]) {
    for (const s of [-1, 1]) {
      b.cylinder('metal', [0.4, 0.4, 0.11], [s * (GAUGE_M / 2), 0.4, z], '#3a3c3e', 20, [0, 0, Math.PI / 2]);
      b.cylinder('metal', [0.43, 0.43, 0.03], [s * (GAUGE_M / 2 - 0.07), 0.4, z], '#55585b', 20, [0, 0, Math.PI / 2]);
      b.box('metal', [0.2, 0.22, 0.34], [s * 0.86, 0.42, z], IRON);
      for (const dz of [-0.26, 0.26]) b.cylinder('metal', [0.05, 0.05, 0.2], [s * 0.86, 0.6, z + dz], '#5b5e61', 8);
    }
    b.cylinder('metal', [0.07, 0.07, GAUGE_M], [0, 0.4, z], IRON, 8, [0, 0, Math.PI / 2]);
  }
  for (const s of [-1, 1]) b.box('metal', [0.09, 0.16, TRAM_BODY.truckM * 2 + 1.5], [s * 0.86, 0.66, 0], IRON);
  b.box('metal', [1.3, 0.34, 1.5], [0, 0.5, 0], '#2d2f31');
  b.box('metal', [wide * 1.7, 0.12, half * 2 - 0.5], [0, FLOOR_M - 0.08, 0], IRON);

  // Below the waist: yellow, rounded in at both ends, a darker rubbing strake and the cream lining above it.
  b.add('paint', loft([[-half, wide * 0.62, FLOOR_M, WAIST_M], [-half + 0.22, wide * 0.86, FLOOR_M, WAIST_M], [-half + 0.9, wide, FLOOR_M, WAIST_M], [half - 0.9, wide, FLOOR_M, WAIST_M], [half - 0.22, wide * 0.86, FLOOR_M, WAIST_M], [half, wide * 0.62, FLOOR_M, WAIST_M]], 9, 36), [0, 0, 0], YELLOW);
  b.add('paint', loft([[-half - 0.012, wide * 0.62, 1.2, 1.3], [-half + 0.22, wide * 0.87, 1.2, 1.3], [-half + 0.9, wide + 0.014, 1.2, 1.3], [half - 0.9, wide + 0.014, 1.2, 1.3], [half - 0.22, wide * 0.87, 1.2, 1.3], [half + 0.012, wide * 0.62, 1.2, 1.3]], 9, 36), [0, 0, 0], YELLOW_DEEP);
  b.add('wood', loft([[-half - 0.02, wide * 0.63, WAIST_M - 0.05, WAIST_M + 0.07], [-half + 0.22, wide * 0.88, WAIST_M - 0.05, WAIST_M + 0.07], [-half + 0.9, wide + 0.03, WAIST_M - 0.05, WAIST_M + 0.07], [half - 0.9, wide + 0.03, WAIST_M - 0.05, WAIST_M + 0.07], [half - 0.22, wide * 0.88, WAIST_M - 0.05, WAIST_M + 0.07], [half + 0.02, wide * 0.63, WAIST_M - 0.05, WAIST_M + 0.07]], 9, 36), [0, 0, 0], WOOD);
  // The floor inside, the slatted benches along both sides, and the bulkheads between saloon and platforms.
  b.box('inside', [wide * 1.9, 0.05, half * 2 - 0.3], [0, FLOOR_M + 0.03, 0], '#5a3d25');
  for (const s of [-1, 1]) {
    b.box('inside', [0.42, 0.07, saloon * 2 - 0.2], [s * (wide - 0.3), FLOOR_M + 0.46, 0], WOOD);
    b.box('inside', [0.07, 0.5, saloon * 2 - 0.2], [s * (wide - 0.09), FLOOR_M + 0.74, 0], WOOD);
  }
  for (const end of [-1, 1]) {
    for (const s of [-1, 1]) b.box('wood', [0.62, EAVES_M - FLOOR_M, 0.06], [s * (wide - 0.32), (EAVES_M + FLOOR_M) / 2, end * saloon], WOOD);
    b.box('wood', [wide * 2 - 0.02, 0.3, 0.06], [0, EAVES_M - 0.15, end * saloon], WOOD);
  }

  // Above it: a frame of varnished posts with the glass between them, seven lights a side and three round each end.
  const lights = 7;
  const pitch = (saloon * 2) / lights;
  for (const s of [-1, 1]) {
    for (let k = 0; k <= lights; k += 1) b.box('wood', [0.07, EAVES_M - WAIST_M, k === 0 || k === lights ? 0.14 : 0.075], [s * (wide - 0.02), (EAVES_M + WAIST_M) / 2, -saloon + k * pitch], WOOD);
    b.box('wood', [0.06, 0.05, saloon * 2], [s * (wide - 0.02), WAIST_M + 0.5, 0], WOOD_DARK);
    b.box('glass', [0.012, EAVES_M - WAIST_M - 0.08, saloon * 2], [s * (wide - 0.05), (EAVES_M + WAIST_M) / 2, 0], '#ffffff');
  }
  for (const end of [-1, 1]) {
    // The platform's corner posts and the three panes of its windscreen, set round the curve of the dash.
    const pane = (x: number, z: number, turn: number, width: number): void => {
      b.add('glass', new THREE.BoxGeometry(width, EAVES_M - WAIST_M - 0.1, 0.012), [x, (EAVES_M + WAIST_M) / 2, end * z], '#ffffff', [0, end * turn, 0]);
    };
    pane(0, half - 0.04, 0, wide * 1.18);
    for (const s of [-1, 1]) {
      pane(s * wide * 0.8, half - 0.435, s * 1.05, 0.9);
      b.box('wood', [0.08, EAVES_M - WAIST_M, 0.08], [s * wide * 0.6, (EAVES_M + WAIST_M) / 2, end * (half - 0.05)], WOOD);
      b.box('wood', [0.09, EAVES_M - WAIST_M, 0.09], [s * (wide - 0.04), (EAVES_M + WAIST_M) / 2, end * (half - 0.82)], WOOD);
      // The way in: an open doorway with a brass grab rail and a step below the sill.
      b.cylinder('brass', [0.018, 0.018, 1.05], [s * (wide + 0.02), 1.55, end * (saloon + 0.1)], BRASS, 8);
      b.box('metal', [0.34, 0.04, 0.62], [s * (wide - 0.02), 0.48, end * (saloon + 0.42)], IRON);
      for (const dz of [-0.28, 0.28]) b.box('metal', [0.03, 0.3, 0.03], [s * (wide - 0.1), 0.62, end * (saloon + 0.42 + dz)], IRON);
    }
    // The dash: a round headlamp in a brass rim, the route in its box above the screen, the buffer beam and the fender.
    b.cylinder('brass', [0.15, 0.15, 0.05], [0, 1.22, end * (half + 0.012)], BRASS, 20, [Math.PI / 2, 0, 0]);
    b.cylinder(end > 0 ? 'lamp' : 'tail', [0.12, 0.12, 0.06], [0, 1.22, end * (half + 0.02)], '#ffffff', 20, [Math.PI / 2, 0, 0]);
    b.box('metal', [wide * 1.5, 0.14, 0.14], [0, FLOOR_M - 0.06, end * (half + 0.04)], IRON);
    for (let k = -3; k <= 3; k += 1) b.box('wood', [0.05, 0.04, 0.66], [k * 0.19, 0.27, end * (half - 0.05)], WOOD_DARK);
    for (const z of [half - 0.36, half + 0.27]) b.box('metal', [1.36, 0.045, 0.045], [0, 0.27, end * z], IRON);
    for (const s of [-1, 1]) b.beam('metal', [s * 0.62, 0.27, end * (half - 0.3)], [s * 0.62, FLOOR_M - 0.1, end * (half - 0.5)], 0.035, IRON);
    b.box('wood', [0.82, 0.24, 0.1], [0, EAVES_M + 0.14, end * (half - 0.1)], WOOD_DARK);
    // The driver's stand: controller and brake handle, brass on an iron column.
    b.cylinder('metal', [0.11, 0.13, 0.95], [0.3, FLOOR_M + 0.5, end * (half - 0.5)], IRON, 10);
    b.cylinder('brass', [0.02, 0.02, 0.3], [0.3, FLOOR_M + 1.0, end * (half - 0.42)], BRASS, 8, [Math.PI / 2, 0, 0]);
    b.cylinder('brass', [0.16, 0.16, 0.025], [-0.34, FLOOR_M + 0.98, end * (half - 0.5)], BRASS, 16, [Math.PI / 2.6, 0, 0]);
  }

  // The letter board over the windows and the roof: arched, with a clerestory down its middle and the pole's spring base.
  b.add('paint', loft([[-half - 0.03, wide * 0.64, EAVES_M, EAVES_M + 0.2], [-half + 0.22, wide * 0.89, EAVES_M, EAVES_M + 0.2], [-half + 0.9, wide + 0.03, EAVES_M, EAVES_M + 0.2], [half - 0.9, wide + 0.03, EAVES_M, EAVES_M + 0.2], [half - 0.22, wide * 0.89, EAVES_M, EAVES_M + 0.2], [half + 0.03, wide * 0.64, EAVES_M, EAVES_M + 0.2]], 9, 36), [0, 0, 0], CREAM);
  b.add('roof', loft([[-half - 0.06, wide * 0.6, EAVES_M + 0.16, EAVES_M + 0.26], [-half + 0.3, wide * 0.9, EAVES_M + 0.14, EAVES_M + 0.4], [-half + 1, wide + 0.06, EAVES_M + 0.12, EAVES_M + 0.46], [half - 1, wide + 0.06, EAVES_M + 0.12, EAVES_M + 0.46], [half - 0.3, wide * 0.9, EAVES_M + 0.14, EAVES_M + 0.4], [half + 0.06, wide * 0.6, EAVES_M + 0.16, EAVES_M + 0.26]], 2.6, 36), [0, 0, 0], ROOF);
  b.add('paint', loft([[-saloon - 0.5, 0.36, EAVES_M + 0.3, TRAM_BODY.heightM - 0.1], [-saloon, 0.52, EAVES_M + 0.3, TRAM_BODY.heightM - 0.06], [saloon, 0.52, EAVES_M + 0.3, TRAM_BODY.heightM - 0.06], [saloon + 0.5, 0.36, EAVES_M + 0.3, TRAM_BODY.heightM - 0.1]], 6, 24), [0, 0, 0], CREAM);
  b.add('roof', loft([[-saloon - 0.62, 0.38, TRAM_BODY.heightM - 0.12, TRAM_BODY.heightM - 0.04], [-saloon, 0.58, TRAM_BODY.heightM - 0.1, TRAM_BODY.heightM], [saloon, 0.58, TRAM_BODY.heightM - 0.1, TRAM_BODY.heightM], [saloon + 0.62, 0.38, TRAM_BODY.heightM - 0.12, TRAM_BODY.heightM - 0.04]], 3, 24), [0, 0, 0], ROOF);
  for (let k = 0; k < 9; k += 1) for (const s of [-1, 1]) b.box('glass', [0.012, 0.1, 0.42], [s * 0.525, TRAM_BODY.heightM - 0.2, -saloon + 0.36 + k * ((saloon * 2 - 0.72) / 8)], '#ffffff');
  b.cylinder('metal', [0.16, 0.2, 0.12], [TROLLEY.foot[0], TROLLEY.foot[1] + 0.05, TROLLEY.foot[2]], IRON, 12);
  b.beam('metal', [TROLLEY.foot[0], TROLLEY.foot[1] + 0.1, TROLLEY.foot[2]], TROLLEY.head, 0.035, '#3c3e40');
  b.cylinder('brass', [0.06, 0.06, 0.03], TROLLEY.head, BRASS, 10, [0, 0, Math.PI / 2]);
  // The gong under the platform floor, that the driver's heel rings.
  b.cylinder('brass', [0.13, 0.11, 0.05], [0.3, FLOOR_M - 0.16, half - 0.6], BRASS, 16);
  return b;
}

export class TramCar {
  /** Origin on the rails under the middle of the car; +z ahead. */
  readonly group: THREE.Group;
  private readonly lamp = new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffe2a6', emissiveIntensity: 0.6, roughness: 0.3 });
  private readonly inside = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, emissive: '#ffbf73', emissiveIntensity: 0 });
  private readonly glass = new THREE.MeshPhysicalMaterial({ color: '#20292c', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.38, depthWrite: false, emissive: '#ffb968', emissiveIntensity: 0 });
  private readonly materials: Record<string, THREE.Material>;

  constructor() {
    this.materials = {
      paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.25 }),
      wood: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
      roof: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
      metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.7 }),
      brass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.95 }),
      tail: new THREE.MeshStandardMaterial({ color: '#5a0f0c', emissive: '#ff2a1a', emissiveIntensity: 0.5, roughness: 0.4 }),
      lamp: this.lamp,
      inside: this.inside,
      glass: this.glass,
    };
    this.group = carParts().build(this.materials);
    for (const mesh of this.group.children) {
      mesh.castShadow = mesh.name !== 'glass';
      mesh.receiveShadow = true;
    }
    // The route in its box at both ends. Painted where there is something to paint on.
    if (typeof document !== 'undefined') {
      const board = new THREE.MeshBasicMaterial({ map: sign('22  CARMO · BATALHA', { ink: '#f6e7b0', ground: '#15120e', font: '700 44px "Barlow Condensed", "Arial Narrow", sans-serif' }), toneMapped: false });
      for (const end of [-1, 1]) {
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.2), board);
        plate.position.set(0, EAVES_M + 0.14, end * (TRAM_BODY.halfLengthM - 0.045));
        if (end < 0) plate.rotation.y = Math.PI;
        this.group.add(plate);
      }
    }
  }

  /** After dark the saloon is lit and the lamp is bright. @param night 0..1 */
  light(night: number): void {
    this.lamp.emissiveIntensity = 0.5 + night * 3.2;
    this.inside.emissiveIntensity = night * 0.55;
    this.glass.emissiveIntensity = night * 0.5;
  }

  dispose(): void {
    this.group.traverse((node) => {
      const { geometry, material } = node as Partial<THREE.Mesh>;
      geometry?.dispose();
      if (material && !Array.isArray(material)) {
        if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
        material.dispose();
      }
    });
  }
}

// ------------------------------------------------------------------------------------------------------------ the rails

/** How long a stretch of track is laid in one piece, and how often along it the street is measured. */
const SPAN_M = 36;
const STEP_M = 2.25;
const RAIL_LIFT_M = 0.03;

export interface RailSpan {
  origin: LngLat;
  /** Rails and their grooves, in metres east and south of the origin, at the height of the street. */
  group: THREE.Group;
}

/**
 * One stretch of track: for every step along it, the two rail heads and the dark groove beside each, at the height
 * the street has there. @returns null while any of the street under it is still unknown
 */
export function railSpanGeometry(line: TramLine, fromM: number, toM: number, groundAt: (at: LngLat) => number | null): { origin: LngLat; rails: THREE.BufferGeometry; grooves: THREE.BufferGeometry; wire: THREE.BufferGeometry } | null {
  const origin = line.at(fromM);
  const steps = Math.max(1, Math.ceil((toM - fromM) / STEP_M));
  const rows: { x: number; y: number; z: number; nx: number; nz: number }[] = [];
  for (let k = 0; k <= steps; k += 1) {
    const along = fromM + ((toM - fromM) * k) / steps;
    const at = line.at(along);
    const ground = groundAt(at);
    if (ground === null) return null;
    const [back, ahead] = [line.at(along - 0.6), line.at(along + 0.6)];
    const [dx, dz] = [(ahead[0] - back[0]) * METERS_PER_DEG_LNG, (back[1] - ahead[1]) * METERS_PER_DEG_LAT];
    const length = Math.hypot(dx, dz) || 1;
    // The normal to the track, level with the street: to the right of the way it runs.
    rows.push({ x: (at[0] - origin[0]) * METERS_PER_DEG_LNG, y: ground, z: (origin[1] - at[1]) * METERS_PER_DEG_LAT, nx: -dz / length, nz: dx / length });
  }
  const ribbon = (offsets: readonly (readonly [inner: number, outer: number])[], lift: number): THREE.BufferGeometry => {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const index: number[] = [];
    for (const [inner, outer] of offsets) {
      const base = positions.length / 3;
      rows.forEach(({ x, y, z, nx, nz }, k) => {
        positions.push(x + nx * inner, y + lift, z + nz * inner, x + nx * outer, y + lift, z + nz * outer);
        normals.push(0, 1, 0, 0, 1, 0);
        uvs.push(0, k, 1, k);
        if (k > 0) {
          const a = base + (k - 1) * 2;
          const quad = inner < outer ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3];
          index.push(...quad);
        }
      });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    return geometry;
  };
  const half = GAUGE_M / 2;
  const rails = ribbon([[half - 0.034, half + 0.034], [-half - 0.034, -half + 0.034]], RAIL_LIFT_M);
  const grooves = ribbon([[half - 0.1, half - 0.034], [-half + 0.034, -half + 0.1]], RAIL_LIFT_M - 0.008);
  const wire = new THREE.BufferGeometry().setFromPoints(rows.map(({ x, y, z }) => new THREE.Vector3(x, y + WIRE_M, z)));
  return { origin, rails, grooves, wire };
}

/** A line is drawn a pixel wide however far off it is, and a wire is not: past the end of the street it has thinned to nothing. */
function contactWire(): THREE.LineBasicMaterial {
  return patched(new THREE.LineBasicMaterial({ color: '#1d1f21', transparent: true, opacity: 0.75, depthWrite: false }), {
    key: 'porto-wire',
    uniforms: {},
    vertex: [
      ['#include <common>', '#include <common>\nvarying float vAway;'],
      ['#include <project_vertex>', '#include <project_vertex>\nvAway = -mvPosition.z;'],
    ],
    fragment: [
      ['#include <common>', '#include <common>\nvarying float vAway;'],
      ['#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= min(1.0, 16.0 / max(vAway, 1.0)) * (1.0 - smoothstep(70.0, 170.0, vAway));'],
    ],
  });
}

export class Rails {
  private readonly head = new THREE.MeshStandardMaterial({ color: '#a9afb4', roughness: 0.3, metalness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  private readonly groove = new THREE.MeshStandardMaterial({ color: '#1e1f20', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  private readonly wire = contactWire();
  private readonly spans: (RailSpan | null)[];
  private readonly marks: readonly (readonly [number, number])[];
  private turn = 0;

  constructor(private readonly line: TramLine) {
    const count = Math.ceil(line.lengthM / SPAN_M);
    this.marks = Array.from({ length: count }, (_, k) => [(k * line.lengthM) / count, ((k + 1) * line.lengthM) / count] as const);
    this.spans = this.marks.map(() => null);
  }

  /** Every stretch of track laid so far. */
  get laid(): readonly RailSpan[] {
    return this.spans.filter((span): span is RailSpan => span !== null);
  }

  /**
   * Lay what track the city is ready for, a stretch or two a frame.
   * @param put a new stretch into the scene, standing at its origin
   */
  update(groundAt: (at: LngLat) => number | null, put: (span: RailSpan) => void, budget = 2): void {
    for (let tried = 0, laid = 0; tried < this.spans.length && laid < budget; tried += 1) {
      const k = (this.turn + tried) % this.spans.length;
      if (this.spans[k]) continue;
      const [fromM, toM] = this.marks[k]!;
      // A look at both ends is enough to know whether the middle is worth measuring.
      if (groundAt(this.line.at(fromM)) === null || groundAt(this.line.at(toM)) === null) continue;
      const built = railSpanGeometry(this.line, fromM, toM, groundAt);
      if (!built) continue;
      const group = new THREE.Group();
      const rails = new THREE.Mesh(built.rails, this.head);
      const grooves = new THREE.Mesh(built.grooves, this.groove);
      rails.receiveShadow = true;
      grooves.receiveShadow = true;
      group.add(rails, grooves, new THREE.Line(built.wire, this.wire));
      const span = { origin: built.origin, group };
      this.spans[k] = span;
      put(span);
      laid += 1;
      this.turn = k + 1;
    }
    this.turn = (this.turn + 7) % this.spans.length;
  }

  /** After dark the rail heads catch the lamps. @param wet 0..1 */
  shine(wet: number): void {
    this.head.roughness = 0.3 - wet * 0.14;
  }

  dispose(): void {
    for (const span of this.laid) {
      span.group.traverse((node) => (node as Partial<THREE.Mesh>).geometry?.dispose());
      span.group.removeFromParent();
    }
    this.head.dispose();
    this.groove.dispose();
    this.wire.dispose();
  }
}
