/**
 * What a race looks like on the street: a gantry of light over the road at the gate to drive through, a fainter one at the
 * gate after it, a chequered one at the line, and a ring let into the asphalt on every grid while no race is on.
 */
import * as THREE from 'three';
import type { LngLat } from './types';

export interface GateMark {
  at: LngLat;
  elevationM: number;
  /** The way the road runs through it. */
  bearingDeg: number;
  finish: boolean;
}

export interface GateShow {
  /** The gate to drive at, then the one after it. */
  gates: readonly GateMark[];
  /** Grids to start from, shown while no race is on. */
  grids: readonly { at: LngLat; elevationM: number }[];
}

const NOTHING: GateShow = { gates: [], grids: [] };
const HALF_SPAN_M = 6.2;
const HEIGHT_M = 6.4;
const NEXT = '#35f2ff';
const AFTER = '#ff4fd0';
const LINE = '#ffe9a8';
const MAX_GRIDS = 3;

/** Black and white squares, for the banner over the line. */
function chequers(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [256, 32];
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < 16; x += 1) {
    for (let y = 0; y < 2; y += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#101114';
      ctx.fillRect(x * 16, y * 16, 16, 16);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A sheet of light that is brightest at the road and gone at the top of the gantry. */
function curtain(): THREE.PlaneGeometry {
  const sheet = new THREE.PlaneGeometry(HALF_SPAN_M * 2, HEIGHT_M, 1, 1).translate(0, HEIGHT_M / 2, 0);
  const heights = sheet.getAttribute('position');
  const fade = new Float32Array(heights.count * 4);
  for (let i = 0; i < heights.count; i += 1) fade.set([1, 1, 1, heights.getY(i) > HEIGHT_M / 2 ? 0 : 1], i * 4);
  sheet.setAttribute('color', new THREE.BufferAttribute(fade, 4));
  return sheet;
}

interface Gantry {
  group: THREE.Group;
  glow: THREE.MeshBasicMaterial;
  veil: THREE.MeshBasicMaterial;
  banner: THREE.Mesh;
}

export class RaceGates {
  readonly group = new THREE.Group();
  show: GateShow = NOTHING;
  private readonly gantries: Gantry[];
  private readonly grids: { group: THREE.Group; ring: THREE.MeshBasicMaterial }[];
  private readonly flag = chequers();
  private readonly owned: { dispose(): void }[] = [this.flag];
  private time = 0;

  constructor() {
    const post = new THREE.BoxGeometry(0.42, HEIGHT_M, 0.42).translate(0, HEIGHT_M / 2, 0);
    const beam = new THREE.BoxGeometry(HALF_SPAN_M * 2 + 0.42, 0.5, 0.5).translate(0, HEIGHT_M, 0);
    const strip = new THREE.BoxGeometry(0.12, HEIGHT_M - 0.3, 0.46).translate(0, HEIGHT_M / 2, 0);
    const bar = new THREE.BoxGeometry(HALF_SPAN_M * 2, 0.14, 0.54).translate(0, HEIGHT_M - 0.36, 0);
    const banner = new THREE.PlaneGeometry(HALF_SPAN_M * 2 - 0.6, 0.9).translate(0, HEIGHT_M - 1.05, 0);
    const sill = new THREE.PlaneGeometry(HALF_SPAN_M * 2, 0.55).rotateX(-Math.PI / 2).translate(0, 0.06, 0);
    const sheet = curtain();
    const frame = new THREE.MeshStandardMaterial({ color: '#1a1c21', roughness: 0.45, metalness: 0.8 });
    const flagged = new THREE.MeshBasicMaterial({ map: this.flag, side: THREE.DoubleSide, toneMapped: false });
    this.owned.push(post, beam, strip, bar, banner, sill, sheet, frame, flagged);
    this.gantries = [0, 1].map(() => {
      const group = new THREE.Group();
      const glow = new THREE.MeshBasicMaterial({ color: NEXT, toneMapped: false });
      const veil = new THREE.MeshBasicMaterial({ color: NEXT, vertexColors: true, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
      this.owned.push(glow, veil);
      for (const side of [-1, 1]) {
        const column = new THREE.Mesh(post, frame);
        const light = new THREE.Mesh(strip, glow);
        column.position.x = light.position.x = side * HALF_SPAN_M;
        group.add(column, light);
      }
      const flagMesh = new THREE.Mesh(banner, flagged);
      const light = new THREE.Mesh(sheet, veil);
      light.renderOrder = 3;
      const line = new THREE.Mesh(sill, glow);
      line.renderOrder = 2;
      group.add(new THREE.Mesh(beam, frame), new THREE.Mesh(bar, glow), flagMesh, light, line);
      group.visible = false;
      this.group.add(group);
      return { group, glow, veil, banner: flagMesh };
    });
    // Two fine lines let into the road, not a painted band: it marks the spot without shouting over the street.
    const ring = new THREE.RingGeometry(3.9, 4.1, 72).rotateX(-Math.PI / 2);
    const inner = new THREE.RingGeometry(2.24, 2.34, 48).rotateX(-Math.PI / 2);
    this.owned.push(ring, inner);
    this.grids = Array.from({ length: MAX_GRIDS }, () => {
      const group = new THREE.Group();
      const paint = new THREE.MeshBasicMaterial({ color: AFTER, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12, toneMapped: false });
      this.owned.push(paint);
      for (const shape of [ring, inner]) {
        const mesh = new THREE.Mesh(shape, paint);
        mesh.renderOrder = 2;
        group.add(mesh);
      }
      group.visible = false;
      this.group.add(group);
      return { group, ring: paint };
    });
  }

  update(dt: number, place: (at: LngLat, elevationM: number) => THREE.Vector3): void {
    this.time += dt;
    const { gates, grids } = this.show;
    const beat = 0.5 + 0.5 * Math.sin(this.time * 5.2);
    this.gantries.forEach(({ group, glow, veil, banner }, i) => {
      const gate = gates[i];
      group.visible = gate !== undefined;
      if (!gate) return;
      group.position.copy(place(gate.at, gate.elevationM));
      group.rotation.y = (-gate.bearingDeg * Math.PI) / 180;
      const color = gate.finish ? LINE : i === 0 ? NEXT : AFTER;
      // The one to drive at beats like a pulse; the one after it only waits.
      glow.color.set(color).multiplyScalar(i === 0 ? 1.5 + beat * 1.3 : 0.9);
      veil.color.set(color);
      veil.opacity = i === 0 ? 0.12 + beat * 0.12 : 0.06;
      banner.visible = gate.finish;
    });
    this.grids.forEach(({ group, ring }, i) => {
      const grid = grids[i];
      group.visible = grid !== undefined;
      if (!grid) return;
      group.position.copy(place(grid.at, grid.elevationM + 0.07));
      ring.opacity = 0.42 + 0.26 * Math.sin(this.time * 2.6 + i);
    });
  }

  dispose(): void {
    for (const thing of this.owned) thing.dispose();
  }
}
