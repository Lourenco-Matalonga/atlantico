/** What the rider sees of their own machine: bars, gloves, screens and bonnet, with the speed glowing live on the dash. */
import * as THREE from 'three';
import { buildWeapon } from './characterMesh';
import { paint } from './decals';
import { GeoBatch, capsule, disposeTree, ellipsoid, loft } from './geometry';
import type { GearId, Look, VehicleId } from './types';
import { getOutfit } from './wardrobe';

type Vec3 = THREE.Vector3Tuple;

const LEATHER = '#17181b';
const SEAM = '#2f3136';
const CHROME = '#d9dde1';

/** The rider's eyes in the vehicle's own metres: +x is their left, +z ahead. */
export const EYES: Record<VehicleId | 'foot', Vec3> = {
  scooter: [0, 1.44, -0.52],
  superbike: [0, 1.29, -0.46],
  supercar: [0.34, 1.02, -0.02],
  taxi: [0.36, 1.24, -0.02],
  police: [0.36, 1.24, -0.02],
  armored: [0.42, 1.86, 1.02],
  foot: [0, 1.64, 0.06],
};

interface Bench {
  /** Bolted to the vehicle. */
  fixed: GeoBatch;
  /** Turns with the bars or the wheel, about `pivot`. */
  turning: GeoBatch;
  pivot: Vec3;
  /** Axis lean of the steering column, radians back from upright. */
  rake: number;
  /** Radians of turn at full lock. */
  lock: number;
  screen: { at: Vec3; size: readonly [number, number]; tilt: number; turns: boolean };
}

/** A gloved hand closed round a grip that runs along x, with the forearm coming back to the rider. */
function hand(b: GeoBatch, [x, y, z]: Vec3, side: number, elbow: Vec3, sleeve: string): void {
  // Palm over the grip, four fingers curling down in front, thumb underneath.
  b.add('leather', ellipsoid(0.05, 0.03, 0.052, 14), [x, y + 0.026, z - 0.022], LEATHER, [0.35, 0, 0]);
  b.add('leather', ellipsoid(0.044, 0.012, 0.026, 12), [x, y + 0.049, z - 0.004], SEAM, [0.5, 0, 0]);
  for (let k = 0; k < 4; k += 1) {
    const fx = x + (k - 1.5) * 0.0235;
    const long = k === 0 || k === 3 ? 0.9 : 1;
    b.add('leather', capsule([fx, y + 0.034, z + 0.012], [fx, y + 0.014, z + 0.04 * long], 0.0118, 7), [0, 0, 0], LEATHER);
    b.add('leather', capsule([fx, y + 0.014, z + 0.04 * long], [fx, y - 0.016, z + 0.03 * long], 0.011, 7), [0, 0, 0], LEATHER);
    b.add('leather', ellipsoid(0.0108, 0.0075, 0.0125, 8), [fx, y + 0.041, z + 0.014], SEAM, [0.4, 0, 0]);
  }
  b.add('leather', capsule([x - side * 0.045, y + 0.012, z - 0.03], [x - side * 0.062, y - 0.012, z + 0.012], 0.0125, 7), [0, 0, 0], LEATHER);
  const wrist: Vec3 = [x + side * 0.006, y + 0.022, z - 0.082];
  b.add('leather', capsule([x, y + 0.024, z - 0.05], wrist, 0.03, 10), [0, 0, 0], LEATHER);
  const cuff: Vec3 = [wrist[0] + (elbow[0] - wrist[0]) * 0.12, wrist[1] + (elbow[1] - wrist[1]) * 0.12, wrist[2] + (elbow[2] - wrist[2]) * 0.12];
  b.add('leather', capsule(wrist, cuff, 0.036, 12), [0, 0, 0], SEAM);
  b.add('cloth', capsule(cuff, elbow, 0.047, 12), [0, 0, 0], sleeve);
}

function mirror(b: GeoBatch, foot: Vec3, head: Vec3, side: number, round: boolean): void {
  b.beam('chrome', foot, head, 0.011, CHROME);
  const disc = round ? new THREE.CylinderGeometry(0.058, 0.05, 0.022, 24).rotateX(Math.PI / 2) : ellipsoid(0.085, 0.042, 0.018, 16);
  b.add('gloss', disc, head, round ? CHROME : LEATHER, [0, side * 0.2, 0]);
  const glass = round ? new THREE.CircleGeometry(0.051, 24).rotateY(Math.PI) : new THREE.CircleGeometry(1, 24).scale(0.074, 0.034, 1).rotateY(Math.PI);
  b.add('mirror', glass, [head[0], head[1], head[2] - (round ? 0.0125 : 0.0185)], '#ffffff', [0, side * 0.2, 0]);
}

function scooterBench(sleeve: string): Bench {
  const fixed = new GeoBatch();
  const t = new GeoBatch();
  // Bars at y 1.07; everything here is measured from the pivot under them.
  t.add('paint', ellipsoid(0.15, 0.075, 0.125, 24), [0, 0.0, 0.05], '#ffffff');
  t.add('paint', ellipsoid(0.1, 0.05, 0.1, 20), [0, 0.03, 0.1], '#ffffff');
  t.add('gloss', new THREE.CylinderGeometry(0.076, 0.086, 0.034, 28), [0, 0.068, 0.0], LEATHER, [-0.62, 0, 0]);
  t.add('chrome', new THREE.TorusGeometry(0.078, 0.006, 8, 32).rotateX(Math.PI / 2), [0, 0.082, -0.01], CHROME, [-0.62, 0, 0]);
  for (const s of [-1, 1]) {
    t.beam('paint', [s * 0.1, 0.005, 0.03], [s * 0.2, 0.022, -0.005], 0.052, '#ffffff');
    t.cylinder('chrome', [0.0135, 0.0135, 0.1], [s * 0.225, 0.026, -0.012], CHROME, 12, [0, s * 0.18, Math.PI / 2]);
    t.cylinder('matte', [0.021, 0.021, 0.14], [s * 0.325, 0.03, -0.03], '#2c2622', 14, [0, s * 0.18, Math.PI / 2]);
    t.cylinder('chrome', [0.024, 0.024, 0.012], [s * 0.4, 0.033, -0.044], CHROME, 14, [0, s * 0.18, Math.PI / 2]);
    t.beam('chrome', [s * 0.2, 0.03, 0.03], [s * 0.385, 0.028, 0.022], 0.01, CHROME, 0.016);
    t.box('matte', [0.05, 0.036, 0.04], [s * 0.232, 0.03, 0.005], LEATHER);
    mirror(t, [s * 0.2, 0.04, 0.02], [s * 0.3, 0.235, 0.05], s, true);
    hand(t, [s * 0.325, 0.03, -0.03], s, [s * 0.34, -0.24, -0.42], sleeve);
  }
  t.add('lampGlow', ellipsoid(0.012, 0.004, 0.012, 8), [0.05, 0.086, 0.06], '#ffffff');
  // The front mudguard, and the leg shield's rolled edge below.
  fixed.add('paint', ellipsoid(0.13, 0.16, 0.3, 24), [0, 0.46, 0.72], '#ffffff');
  fixed.add('chrome', ellipsoid(0.012, 0.03, 0.12, 8), [0, 0.63, 0.78], CHROME);
  fixed.add('chrome', new THREE.TorusGeometry(0.6, 0.011, 6, 28, 1.04).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + 0.52), [0, 0.955, -0.135], CHROME);
  fixed.add('paint', new THREE.CylinderGeometry(0.61, 0.5, 0.64, 24, 1, true, -0.52, 1.04), [0, 0.63, -0.1], '#ffffff', [-0.1, 0, 0]);
  return { fixed, turning: t, pivot: [0, 1.06, 0.42], rake: 0.18, lock: 0.42, screen: { at: [0, 0.088, -0.012], size: [0.118, 0.074], tilt: 0.95, turns: true } };
}

function superbikeBench(sleeve: string): Bench {
  const fixed = new GeoBatch();
  const t = new GeoBatch();
  // Tank, nose fairing with its dark screen, and the instrument pod.
  fixed.add('paint', loft([[0.3, 0.1, 0.8, 0.93], [0.16, 0.165, 0.76, 1.03], [-0.04, 0.17, 0.76, 1.02], [-0.24, 0.1, 0.74, 0.88]], 2.6, 32), [0, 0, 0], '#ffffff');
  fixed.cylinder('chrome', [0.042, 0.046, 0.016], [0, 1.034, 0.05], CHROME, 22);
  fixed.add('paint', loft([[0.92, 0.05, 0.82, 0.9], [0.78, 0.17, 0.76, 1.0], [0.6, 0.235, 0.76, 1.05]], 2.8, 32), [0, 0, 0], '#ffffff');
  fixed.add('smoke', loft([[0.83, 0.07, 0.96, 1.0], [0.72, 0.15, 0.98, 1.12], [0.6, 0.185, 0.99, 1.21]], 2.4, 28), [0, 0, 0], '#ffffff');
  fixed.box('gloss', [0.2, 0.125, 0.03], [0, 1.045, 0.565], LEATHER);
  for (const s of [-1, 1]) {
    fixed.beam('matte', [s * 0.19, 1.02, 0.66], [s * 0.36, 1.15, 0.6], 0.016, LEATHER);
    mirror(fixed, [s * 0.34, 1.14, 0.61], [s * 0.4, 1.16, 0.59], s, false);
    t.beam('matte', [0, 0, 0], [s * 0.12, 0.005, -0.01], 0.042, '#5f656c');
    t.cylinder('matte', [0.017, 0.017, 0.16], [s * 0.2, 0, -0.045], '#5f656c', 12, [0, s * 0.42, Math.PI / 2]);
    t.cylinder('matte', [0.021, 0.021, 0.13], [s * 0.31, -0.005, -0.095], '#0f1012', 14, [0, s * 0.42, Math.PI / 2]);
    t.cylinder('gloss', [0.023, 0.023, 0.02], [s * 0.378, -0.008, -0.126], '#d8a93f', 14, [0, s * 0.42, Math.PI / 2]);
    t.beam('matte', [s * 0.18, 0.005, 0.02], [s * 0.37, -0.005, -0.055], 0.009, '#0f1012', 0.015);
    t.cylinder('chrome', [0.03, 0.03, 0.02], [s * 0.1, 0.022, 0.0], '#d8a93f', 18);
    hand(t, [s * 0.31, -0.005, -0.095], s, [s * 0.33, -0.2, -0.46], sleeve);
  }
  return { fixed, turning: t, pivot: [0, 0.965, 0.42], rake: 0.38, lock: 0.3, screen: { at: [0, 1.05, 0.547], size: [0.168, 0.096], tilt: 0.2, turns: false } };
}

function carBench(kind: 'supercar' | 'taxi' | 'police' | 'armored', sleeve: string): Bench {
  const fixed = new GeoBatch();
  const t = new GeoBatch();
  const [ex, ey, ez] = EYES[kind];
  const low = kind === 'supercar';
  const half = kind === 'armored' ? 0.92 : low ? 0.82 : 0.78;
  const dash = ey - (low ? 0.27 : 0.33);
  const nose = kind === 'armored' ? 2.7 : 2.22;
  const deck = kind === 'armored' ? 1.27 : low ? 0.71 : 0.9;
  // Bonnet, falling away to the nose
  fixed.add('paint', loft([[ez + 0.95, half + 0.12, deck - 0.3, deck], [ez + 1.3, half + 0.11, deck - 0.3, deck - 0.02], [(ez + 1.3 + nose) / 2, half + 0.09, deck - 0.34, deck - 0.07], [nose - 0.1, half - 0.02, deck - 0.4, deck - 0.2], [nose, half - 0.2, deck - 0.4, deck - 0.3]], 6, 36), [0, 0, 0], '#ffffff');
  if (kind === 'supercar') {
    // Twin stripes laid on the bonnet: the same sections as the paint under them, a few millimetres proud, so they never fight it.
    const stripe = loft([[ez + 0.95, 0.06, deck - 0.02, deck + 0.004], [ez + 1.3, 0.06, deck - 0.04, deck - 0.016], [(ez + 1.3 + nose) / 2, 0.06, deck - 0.09, deck - 0.066], [nose - 0.1, 0.06, deck - 0.22, deck - 0.196]], 14, 12);
    for (const s of [-1, 1]) fixed.add('gloss', stripe.clone(), [s * 0.15, 0, 0], '#e9e5da');
    stripe.dispose();
  }
  // Dashboard with a padded brow over the dials, vents and a stitched seam
  fixed.add('leather', loft([[ez + 1.0, half, dash - 0.22, dash - 0.03], [ez + 0.86, half, dash - 0.3, dash + 0.0], [ez + 0.66, half, dash - 0.34, dash - 0.05], [ez + 0.6, half - 0.02, dash - 0.32, dash - 0.14]], 8, 36), [0, 0, 0], LEATHER);
  fixed.add('leather', loft([[ez + 0.72, 0.17, dash - 0.1, dash + 0.03], [ez + 0.6, 0.19, dash - 0.12, dash + 0.045], [ez + 0.56, 0.18, dash - 0.1, dash + 0.03]], 4, 28), [ex, 0, 0], LEATHER);
  fixed.box('gloss', [half * 1.94, 0.008, 0.008], [0, dash - 0.075, ez + 0.612], kind === 'taxi' ? '#4fc1a0' : kind === 'police' ? '#1546a8' : '#b98f3f');
  for (const x of [-0.02, -0.2, -half + 0.12]) {
    fixed.box('gloss', [0.13, 0.055, 0.02], [x, dash - 0.115, ez + 0.6], '#0b0c0e');
    for (let k = 0; k < 4; k += 1) fixed.box('matte', [0.12, 0.004, 0.024], [x, dash - 0.135 + k * 0.013, ez + 0.598], '#3a3d42');
  }
  // Slim pillars at the corners of the screen, a header rail above it and the mirror: they frame the road and never cross it.
  // Each pillar stands outboard of the dashboard's end and leans back to the roof beside the driver's shoulder, so from the
  // seat it is a narrow post at the very edge of a wide view, forty degrees and more off the road ahead.
  const lining = low ? '#1d1f23' : '#8f8b82';
  for (const s of [-1, 1]) {
    const foot: Vec3 = [s * (half + 0.16), dash - 0.04, ez + 0.74];
    const head: Vec3 = [s * (half + 0.08), ey + 0.36, ez + 0.3];
    fixed.beam('leather', foot, head, 0.034, lining, 0.03);
    // The rubber seal of the screen, a finger's width inside the pillar.
    fixed.beam('matte', [foot[0] - s * 0.024, foot[1], foot[2] + 0.004], [head[0] - s * 0.024, head[1], head[2] + 0.004], 0.01, '#08090a', 0.012);
  }
  fixed.box('leather', [half * 2.2, 0.04, 0.09], [0, ey + 0.372, ez + 0.3], low ? '#1d1f23' : '#a5a197');
  fixed.beam('matte', [0, ey + 0.355, ez + 0.32], [0, ey + 0.215, ez + 0.36], 0.014, LEATHER);
  fixed.add('gloss', ellipsoid(0.125, 0.036, 0.02, 18), [0, ey + 0.2, ez + 0.36], LEATHER);
  fixed.add('mirror', new THREE.CircleGeometry(1, 28).scale(0.112, 0.029, 1).rotateY(Math.PI), [0, ey + 0.2, ez + 0.338], '#ffffff');

  // Steering wheel: rim in the plane of the column, two spokes, badge
  const radius = low ? 0.17 : kind === 'armored' ? 0.215 : 0.185;
  t.add('leather', new THREE.TorusGeometry(radius, 0.0155, 12, 48), [0, 0, 0], LEATHER);
  t.add('leather', ellipsoid(0.062, 0.05, 0.026, 18), [0, 0, 0.012], SEAM);
  for (const s of [-1, 1]) t.beam('chrome', [s * 0.05, 0, 0.01], [s * (radius - 0.006), 0.012, 0], 0.013, '#8f959b', 0.026);
  t.beam('chrome', [0, -0.04, 0.01], [0, -radius + 0.006, 0], 0.013, '#8f959b', 0.026);
  t.cylinder('chrome', [0.017, 0.017, 0.008], [0, 0, -0.016], CHROME, 18, [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) hand(t, [s * (radius - 0.004), 0.045, 0], s, [s * (radius + 0.07), -0.2, -0.42], sleeve);
  return { fixed, turning: t, pivot: [ex, dash - 0.12, ez + 0.43], rake: 0.42, lock: -1.5, screen: { at: [ex, dash - 0.045, ez + 0.545], size: [0.23, 0.115], tilt: 0.3, turns: false } };
}

function benchFor(kind: VehicleId, sleeve: string): Bench {
  if (kind === 'scooter') return scooterBench(sleeve);
  if (kind === 'superbike') return superbikeBench(sleeve);
  return carBench(kind, sleeve);
}

export interface CockpitState {
  kind: VehicleId | null;
  paint: string;
  look: Look;
  gear: GearId;
  sinceShotS: number;
  steer: number;
  speedKmh: number;
  boosting: boolean;
  distanceM: number;
  speedMs: number;
}

export class Cockpit {
  /** Sits in the vehicle's frame: origin on the road under it, +z ahead. */
  readonly group = new THREE.Group();
  private readonly column = new THREE.Group();
  private readonly turning = new THREE.Group();
  private readonly arm = new THREE.Group();
  private readonly canvas = document.createElement('canvas');
  private readonly dial: THREE.CanvasTexture;
  private readonly materials: Record<string, THREE.Material>;
  private readonly body = new THREE.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.06 });
  private readonly screen: THREE.Mesh;
  private built = '';
  private shown = '';
  private spin = 0;
  private lock = 0;
  private isCar = false;

  constructor() {
    this.canvas.width = 384;
    this.canvas.height = 224;
    this.dial = new THREE.CanvasTexture(this.canvas);
    this.dial.colorSpace = THREE.SRGBColorSpace;
    this.dial.anisotropy = 8;
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: this.dial, toneMapped: false, fog: false }));
    this.materials = {
      paint: this.body,
      gloss: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
      chrome: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.95 }),
      mirror: new THREE.MeshStandardMaterial({ map: streetBehind(), roughness: 0.08, metalness: 0.15 }),
      leather: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, bumpMap: grain(), bumpScale: 0.6 }),
      matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
      cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
      smoke: new THREE.MeshPhysicalMaterial({ color: '#10161c', roughness: 0.05, transparent: true, opacity: 0.42, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
      lampGlow: new THREE.MeshBasicMaterial({ color: '#46e07a', toneMapped: false }),
    };
    this.column.add(this.turning);
    this.group.add(this.arm);
  }

  /** A person's hands and machine as seen from their own eyes. */
  update(state: CockpitState): void {
    const { kind, paint: color, look, gear, steer, sinceShotS } = state;
    const key = `${kind}/${color}/${look.outfit}/${look.topColor}/${kind ? '' : gear}`;
    if (key !== this.built) {
      this.built = key;
      this.build(state);
    }
    if (kind) {
      this.spin += (steer * this.lock - this.spin) * 0.35;
      if (this.isCar) this.turning.rotation.z = -this.spin;
      else this.turning.rotation.y = -this.spin;
      this.drawDial(state);
      return;
    }
    // Walking: the armed hand bobs with the stride and kicks with each shot.
    const kick = Math.max(0, 1 - sinceShotS * 7);
    const sway = Math.min(1, state.speedMs / 3);
    this.arm.position.set(-0.17 + Math.sin(state.distanceM * 3.4) * 0.012 * sway, 1.4 - Math.abs(Math.cos(state.distanceM * 3.4)) * 0.014 * sway + kick * 0.02, 0.34 - kick * 0.05);
    this.arm.rotation.x = -kick * 0.12;
  }

  private build({ kind, paint: color, look, gear }: CockpitState): void {
    this.clear();
    const outfit = getOutfit(look.outfit);
    const sleeve = look.topColor ?? outfit.top;
    if (!kind) {
      if (gear === 'unarmed') return;
      const b = new GeoBatch();
      b.add('leather', ellipsoid(0.04, 0.046, 0.055, 14), [0, -0.012, 0], LEATHER);
      for (let k = 0; k < 3; k += 1) b.add('leather', capsule([0.03, 0.012 - k * 0.022, 0.03], [-0.03, 0.01 - k * 0.022, 0.042], 0.0125, 8), [0, 0, 0], LEATHER);
      b.add('leather', capsule([0, -0.02, -0.05], [-0.01, -0.035, -0.11], 0.036, 12), [0, 0, 0], SEAM);
      b.add('cloth', capsule([-0.01, -0.035, -0.11], [-0.08, -0.16, -0.46], 0.05, 12), [0, 0, 0], sleeve);
      const weapon = buildWeapon(gear);
      // Weapons are modelled pointing down the forearm.
      weapon.rotation.x = -Math.PI / 2;
      weapon.position.set(0, 0.05, 0.03);
      this.arm.add(b.build(this.materials), weapon);
      this.shade();
      return;
    }
    this.body.color.set(color);
    const { fixed, turning, pivot, rake, lock, screen } = benchFor(kind, sleeve);
    this.isCar = kind !== 'scooter' && kind !== 'superbike';
    this.lock = lock;
    this.column.position.set(...pivot);
    this.column.rotation.x = this.isCar ? rake : -rake;
    this.turning.rotation.set(0, 0, 0);
    this.turning.add(turning.build(this.materials));
    this.group.add(fixed.build(this.materials), this.column);
    const { at, size, tilt, turns } = screen;
    this.screen.position.set(...at);
    this.screen.scale.set(size[0], size[1], 1);
    this.screen.rotation.set(tilt, 0, 0);
    (turns ? this.turning : this.group).add(this.screen);
    this.shown = '';
    this.shade();
  }

  private shade(): void {
    this.group.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || node === this.screen) return;
      node.receiveShadow = true;
      node.castShadow = node.name !== 'smoke';
    });
  }

  private drawDial({ kind, speedKmh, boosting }: CockpitState): void {
    const speed = Math.round(speedKmh);
    const key = `${speed}/${boosting}/${kind}`;
    if (key === this.shown) return;
    this.shown = key;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const { width: w, height: h } = this.canvas;
    const warm = kind === 'scooter' || kind === 'taxi';
    const ink = boosting ? '#ffb347' : warm ? '#ffe2ad' : '#d8f3ff';
    ctx.fillStyle = '#06080a';
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 11;
    ctx.lineCap = 'butt';
    const top = 190;
    const share = Math.min(1, speed / top);
    for (let k = 0; k < 30; k += 1) {
      const lit = k / 30 < share;
      ctx.fillStyle = lit ? (k > 23 ? '#ff5a3c' : ink) : '#1b2127';
      const tall = 14 + k * 0.9;
      ctx.fillRect(22 + k * 11.5, 52 - tall, 8, tall);
    }
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = "800 128px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.fillText(String(speed), w / 2 - 18, 178);
    ctx.font = "700 30px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.textAlign = 'right';
    ctx.fillText('km/h', w - 20, 178);
    ctx.font = "600 20px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7f8c96';
    ctx.fillText('PORTO', 22, 210);
    ctx.textAlign = 'right';
    ctx.fillText(boosting ? 'BOOST' : 'READY', w - 20, 210);
    this.dial.needsUpdate = true;
  }

  private clear(): void {
    this.screen.removeFromParent();
    const free = (root: THREE.Object3D): void => {
      root.traverse((node) => {
        if (node instanceof THREE.Mesh) node.geometry.dispose();
      });
      root.clear();
    };
    free(this.turning);
    this.column.removeFromParent();
    disposeTree(this.arm);
    for (const child of [...this.group.children]) {
      if (child === this.arm) continue;
      free(child);
      child.removeFromParent();
    }
  }

  dispose(): void {
    this.clear();
    for (const material of [...Object.values(this.materials), this.screen.material as THREE.Material]) material.dispose();
    (this.materials.leather as THREE.MeshStandardMaterial).bumpMap?.dispose();
    (this.materials.mirror as THREE.MeshStandardMaterial).map?.dispose();
    this.screen.geometry.dispose();
    this.dial.dispose();
  }
}

/** What a mirror shows: a street of houses falling away behind, under the sky. */
function streetBehind(): THREE.Texture {
  return paint(128, 128, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 70);
    sky.addColorStop(0, '#8fb2d2');
    sky.addColorStop(1, '#f0e4d2');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#5d5e60';
    ctx.fillRect(0, 66, 128, 62);
    const row = (tint: string, side: number, from: number, to: number, rise: number): void => {
      const x = (v: number): number => 64 + side * v;
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(x(from), 66 - rise * (from / 64));
      ctx.lineTo(x(to), 66 - rise * (to / 64));
      ctx.lineTo(x(to), 66 + 26 * (to / 64));
      ctx.lineTo(x(from), 66 + 26 * (from / 64));
      ctx.fill();
    };
    ['#8f7f68', '#c29a6b', '#a8b7c4', '#b5684a', '#d6c6a5'].forEach((tint, i) => row(tint, -1, 7 + i * 12, 20 + i * 12, 78));
    ['#6f6455', '#93603f', '#a49a86', '#7c8894', '#8f7658'].forEach((tint, i) => row(tint, 1, 7 + i * 12, 20 + i * 12, 92));
    ctx.fillStyle = '#e9e4d8';
    for (const [y, tall] of [[72, 5], [84, 9], [104, 18]] as const) ctx.fillRect(63, y, 2.5, tall);
  });
}

/** Fine leather grain. */
function grain(): THREE.Texture {
  const texture = paint(128, 128, (ctx) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i += 1) {
      const tone = 96 + Math.floor(Math.random() * 70);
      ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
      ctx.beginPath();
      ctx.arc(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  return texture;
}
