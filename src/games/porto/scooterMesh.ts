/** A turquoise-and-cream classic scooter, its rider and a box of warm pastéis de nata. */
import * as THREE from 'three';
import { GeoBatch } from './geometry';
import type { PortoTextures } from './textures';
import type { ScooterState } from './types';

const TURQUOISE = '#22a7a0';
const TURQUOISE_DARK = '#178781';
const CREAM = '#f6ecd6';
const CHROME = '#d6dade';
const RUBBER = '#1c1c1e';
const LEATHER = '#8a4b2a';
const SKIN = '#d9a47c';

const WHEEL_RADIUS = 0.27;
const FRONT_AXLE = new THREE.Vector3(0, WHEEL_RADIUS, 0.68);
const REAR_AXLE = new THREE.Vector3(0, WHEEL_RADIUS, -0.52);

function ellipsoid(rx: number, ry: number, rz: number, detail = 18): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, detail, Math.round(detail * 0.66)).scale(rx, ry, rz);
}

function capsule(from: THREE.Vector3Tuple, to: THREE.Vector3Tuple, radius: number): THREE.BufferGeometry {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const direction = b.clone().sub(a);
  const geometry = new THREE.CapsuleGeometry(radius, direction.length(), 4, 9);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
  return geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

const SCARF_SEGMENTS = 9;

export class ScooterMesh {
  /** Position + heading; everything else is nested below. */
  readonly group = new THREE.Group();
  /** Real headlight, for the engine to aim and dim. */
  readonly headlight: THREE.SpotLight | null;

  private readonly chassis = new THREE.Group();
  private readonly steering = new THREE.Group();
  private readonly frontWheel = new THREE.Group();
  private readonly rearWheel = new THREE.Group();
  private readonly riderBody = new THREE.Group();
  private readonly scarf: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  private readonly lampMaterial: THREE.MeshStandardMaterial;
  private readonly tailMaterial: THREE.MeshStandardMaterial;
  private readonly beamMaterial: THREE.MeshBasicMaterial;
  private readonly shimmer: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly shimmerAges: Float32Array;
  private time = 0;

  constructor(textures: PortoTextures, options: { shadows: boolean; spotlight: boolean }) {
    this.group.add(this.chassis);
    this.lampMaterial = new THREE.MeshStandardMaterial({ color: '#fff6df', emissive: '#ffe2a6', emissiveIntensity: 0.4, roughness: 0.3 });
    this.tailMaterial = new THREE.MeshStandardMaterial({ color: '#a81f1a', emissive: '#ff2a1c', emissiveIntensity: 0.25, roughness: 0.4 });
    const enamel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.2 });
    const chrome = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.6 });
    const matte = new THREE.MeshLambertMaterial({ vertexColors: true });
    const materials = { enamel, chrome, matte, tail: this.tailMaterial, lamp: this.lampMaterial, nata: new THREE.MeshLambertMaterial({ map: textures.sign('PASTÉIS DE NATA', '#1f4f9e', '#fbf4e2', 4.4) }) };

    // ---- body ------------------------------------------------------------------
    const b = new GeoBatch();
    // Floorboard with rubber runners
    b.box('enamel', [0.42, 0.06, 0.62], [0, 0.3, 0.16], TURQUOISE);
    for (const x of [-0.13, 0, 0.13]) b.box('matte', [0.04, 0.02, 0.56], [x, 0.34, 0.16], RUBBER);
    b.beam('enamel', [0, 0.3, 0.4], [0, 0.86, 0.5], 0.12, TURQUOISE, 0.16);
    // Leg shield: a curved wing with a cream inside and a chrome lip
    const shield = new THREE.CylinderGeometry(0.62, 0.5, 0.66, 20, 1, true, -0.52, 1.04);
    b.add('enamel', shield.clone(), [0, 0.63, -0.1], TURQUOISE, [-0.1, 0, 0]);
    b.add('enamel', new THREE.CylinderGeometry(0.6, 0.48, 0.65, 20, 1, true, -0.52, 1.04).scale(1, 1, 1), [0, 0.63, -0.105], CREAM, [-0.1, 0, 0]);
    shield.dispose();
    b.add('chrome', new THREE.TorusGeometry(0.61, 0.012, 6, 20, 1.04).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + 0.52), [0, 0.955, -0.135], CHROME);
    // Rear body and the two famous cowls
    b.add('enamel', ellipsoid(0.17, 0.25, 0.48), [0, 0.5, -0.42], TURQUOISE);
    b.add('enamel', ellipsoid(0.115, 0.2, 0.36), [0.19, 0.44, -0.46], CREAM);
    b.add('enamel', ellipsoid(0.115, 0.2, 0.36), [-0.19, 0.44, -0.46], CREAM);
    for (const s of [-1, 1]) {
      b.add('chrome', ellipsoid(0.012, 0.022, 0.24, 10), [s * 0.306, 0.47, -0.46], CHROME);
      for (let k = 0; k < 4; k += 1) b.box('matte', [0.02, 0.07, 0.02], [s * 0.296, 0.38, -0.36 - k * 0.055], TURQUOISE_DARK);
    }
    b.add('enamel', ellipsoid(0.14, 0.13, 0.3), [0, 0.62, -0.72], TURQUOISE);
    // Seat
    b.add('matte', ellipsoid(0.155, 0.075, 0.2), [0, 0.77, -0.2], LEATHER);
    b.add('matte', ellipsoid(0.15, 0.07, 0.18), [0, 0.785, -0.5], LEATHER);
    b.box('chrome', [0.25, 0.015, 0.6], [0, 0.72, -0.35], CHROME);
    // Rack and pastry box
    b.box('chrome', [0.3, 0.02, 0.3], [0, 0.79, -0.82], CHROME);
    for (const x of [-0.12, 0.12]) b.beam('chrome', [x, 0.62, -0.72], [x, 0.79, -0.9], 0.018, CHROME);
    b.box('matte', [0.38, 0.27, 0.32], [0, 0.94, -0.84], CREAM);
    b.box('matte', [0.4, 0.05, 0.34], [0, 1.09, -0.84], TURQUOISE);
    b.add('nata', new THREE.PlaneGeometry(0.34, 0.09), [0, 0.95, -1.002], '#ffffff', [0, Math.PI, 0]);
    for (const s of [-1, 1]) b.add('nata', new THREE.PlaneGeometry(0.29, 0.08), [s * 0.192, 0.95, -0.84], '#ffffff', [0, (s * Math.PI) / 2, 0]);
    // Tail light, plate, exhaust, stand
    b.add('tail', ellipsoid(0.06, 0.045, 0.03, 10), [0, 0.6, -1.015]);
    b.box('chrome', [0.15, 0.02, 0.05], [0, 0.65, -1], CHROME);
    b.box('matte', [0.2, 0.12, 0.015], [0, 0.48, -0.93], '#f7f7f2');
    b.box('matte', [0.03, 0.12, 0.018], [-0.085, 0.48, -0.932], '#2450a8');
    b.cylinder('chrome', [0.045, 0.055, 0.34], [0.2, 0.2, -0.6], '#8f959a', 10, [Math.PI / 2 - 0.1, 0, 0]);
    b.beam('chrome', [0.17, 0.24, -0.1], [0.2, 0.2, -0.46], 0.035, '#8f959a');
    this.chassis.add(b.build(materials, options.shadows));

    // ---- wheels -----------------------------------------------------------------
    const wheel = (): THREE.Group => {
      const w = new GeoBatch();
      w.add('matte', new THREE.TorusGeometry(WHEEL_RADIUS - 0.06, 0.062, 10, 26).rotateY(Math.PI / 2), [0, 0, 0], RUBBER);
      w.add('matte', new THREE.TorusGeometry(WHEEL_RADIUS - 0.06, 0.05, 8, 26).rotateY(Math.PI / 2), [0.018, 0, 0], '#f2ead8');
      w.add('matte', new THREE.TorusGeometry(WHEEL_RADIUS - 0.06, 0.05, 8, 26).rotateY(Math.PI / 2), [-0.018, 0, 0], '#f2ead8');
      w.cylinder('chrome', [0.15, 0.15, 0.06], [0, 0, 0], CHROME, 18, [0, 0, Math.PI / 2]);
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        w.box('chrome', [0.075, 0.045, 0.045], [0, Math.sin(a) * 0.09, Math.cos(a) * 0.09], '#5f656a');
      }
      return w.build(materials, options.shadows);
    };
    this.rearWheel.add(wheel());
    this.rearWheel.position.copy(REAR_AXLE);
    this.chassis.add(this.rearWheel);

    // ---- steering column ------------------------------------------------------------
    // Everything that turns with the handlebars hangs off a raked pivot.
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.9, 0.5);
    pivot.rotation.x = -0.2;
    pivot.add(this.steering);
    this.chassis.add(pivot);
    const local = (x: number, y: number, z: number): THREE.Vector3Tuple => {
      const v = new THREE.Vector3(x, y - 0.9, z - 0.5).applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.2);
      return [v.x, v.y, v.z];
    };
    const f = new GeoBatch();
    f.beam('chrome', local(0, 0.95, 0.5), local(0, 0.5, 0.6), 0.06, CHROME);
    f.beam('chrome', local(0.1, 0.52, 0.6), local(0.1, WHEEL_RADIUS, 0.68), 0.045, CHROME);
    f.beam('chrome', local(0.02, 0.5, 0.6), local(0.1, 0.52, 0.6), 0.045, CHROME);
    f.add('enamel', new THREE.SphereGeometry(0.3, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.46).scale(0.42, 1, 1.12), local(0, 0.33, 0.67), TURQUOISE, [0.05, 0, 0]);
    f.add('chrome', ellipsoid(0.014, 0.03, 0.16, 8), local(0, 0.63, 0.74), CHROME);
    // Headset, headlight and bars
    f.add('enamel', ellipsoid(0.15, 0.1, 0.14), local(0, 1.03, 0.5), TURQUOISE);
    f.add('chrome', new THREE.TorusGeometry(0.085, 0.014, 8, 20), local(0, 1.035, 0.635), CHROME, [0.2, 0, 0]);
    f.add('lamp', ellipsoid(0.08, 0.08, 0.03, 14), local(0, 1.035, 0.63));
    f.add('matte', new THREE.CylinderGeometry(0.06, 0.06, 0.02, 14), local(0, 1.12, 0.46), '#f4f1e6', [0.5, 0, 0]);
    for (const s of [-1, 1]) {
      f.beam('chrome', local(s * 0.1, 1.05, 0.48), local(s * 0.27, 1.07, 0.4), 0.032, CHROME);
      f.beam('matte', local(s * 0.27, 1.07, 0.4), local(s * 0.38, 1.07, 0.36), 0.045, '#2b2422');
      f.beam('chrome', local(s * 0.22, 1.08, 0.45), local(s * 0.36, 1.06, 0.42), 0.012, CHROME);
      f.beam('chrome', local(s * 0.22, 1.07, 0.43), local(s * 0.3, 1.27, 0.46), 0.012, CHROME);
      f.add('chrome', new THREE.CylinderGeometry(0.06, 0.06, 0.016, 16).rotateX(Math.PI / 2), local(s * 0.32, 1.31, 0.46), CHROME);
    }
    this.steering.add(f.build(materials, options.shadows));
    this.frontWheel.add(wheel());
    this.frontWheel.position.set(...local(FRONT_AXLE.x, FRONT_AXLE.y, FRONT_AXLE.z));
    this.steering.add(this.frontWheel);

    // ---- headlight beam ---------------------------------------------------------------
    this.beamMaterial = new THREE.MeshBasicMaterial({
      color: '#ffe0a0',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });
    const beamLength = 7;
    const cone = new THREE.CylinderGeometry(0.08, 1.7, beamLength, 24, 6, true).translate(0, -beamLength / 2, 0).rotateX(-Math.PI / 2);
    const conePosition = cone.getAttribute('position') as THREE.BufferAttribute;
    const fade = new Float32Array(conePosition.count * 3);
    for (let i = 0; i < conePosition.count; i += 1) fade.fill(Math.pow(1 - conePosition.getZ(i) / beamLength, 2), i * 3, i * 3 + 3);
    cone.setAttribute('color', new THREE.BufferAttribute(fade, 3));
    const beam = new THREE.Mesh(cone, this.beamMaterial);
    beam.position.set(...local(0, 1.035, 0.66));
    beam.rotation.x = 0.28;
    beam.renderOrder = 4;
    this.steering.add(beam);
    if (options.spotlight) {
      this.headlight = new THREE.SpotLight('#ffe3b0', 0, 34, 0.5, 0.6, 1.3);
      this.headlight.position.set(...local(0, 1.05, 0.7));
      this.headlight.target.position.set(...local(0, -0.6, 9));
      this.steering.add(this.headlight, this.headlight.target);
    } else this.headlight = null;

    // ---- rider ---------------------------------------------------------------------------
    const jacket = '#d9562f';
    const denim = '#2f4a6b';
    const r = new GeoBatch();
    r.add('matte', capsule([0, 0.92, -0.22], [0, 1.22, -0.13], 0.165), [0, 0, 0], jacket);
    r.add('matte', ellipsoid(0.2, 0.1, 0.13), [0, 1.3, -0.12], jacket);
    r.box('matte', [0.03, 0.4, 0.02], [0, 1.1, 0.03], CREAM);
    for (const s of [-1, 1]) {
      r.add('matte', capsule([s * 0.09, 0.87, -0.2], [s * 0.15, 0.82, 0.17], 0.08), [0, 0, 0], denim);
      r.add('matte', capsule([s * 0.15, 0.8, 0.18], [s * 0.13, 0.46, 0.16], 0.06), [0, 0, 0], denim);
      r.add('matte', ellipsoid(0.055, 0.05, 0.12, 10), [s * 0.13, 0.385, 0.21], CREAM);
    }
    const helmet = new GeoBatch();
    helmet.add('matte', capsule([0, 1.34, -0.1], [0, 1.44, -0.08], 0.055), [0, 0, 0], SKIN);
    helmet.add('matte', ellipsoid(0.105, 0.125, 0.115), [0, 1.53, -0.06], SKIN);
    helmet.add('enamel', new THREE.SphereGeometry(0.155, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), [0, 1.565, -0.075], CREAM, [-0.12, 0, 0]);
    helmet.box('enamel', [0.05, 0.02, 0.3], [0, 1.715, -0.09], TURQUOISE);
    helmet.add('enamel', new THREE.TorusGeometry(0.152, 0.014, 6, 24).rotateX(Math.PI / 2), [0, 1.545, -0.075], TURQUOISE, [-0.12, 0, 0]);
    helmet.add('chrome', ellipsoid(0.1, 0.034, 0.03, 10), [0, 1.55, 0.05], '#2a3f52');
    this.riderBody.add(r.build(materials, options.shadows), helmet.build(materials, options.shadows));
    this.chassis.add(this.riderBody);
    // Arms stay in view in first person.
    const arms = new GeoBatch();
    for (const s of [-1, 1]) {
      arms.add('matte', capsule([s * 0.19, 1.28, -0.11], [s * 0.3, 1.06, 0.08], 0.055), [0, 0, 0], jacket);
      arms.add('matte', capsule([s * 0.3, 1.06, 0.1], [s * 0.33, 1.08, 0.34], 0.045), [0, 0, 0], jacket);
      arms.add('matte', ellipsoid(0.045, 0.045, 0.06, 9), [s * 0.33, 1.09, 0.39], '#3a2418');
    }
    this.chassis.add(arms.build(materials, options.shadows));

    this.scarf = new THREE.Mesh(
      new THREE.PlaneGeometry(0.13, 1, 1, SCARF_SEGMENTS),
      new THREE.MeshLambertMaterial({ map: textures.stripes('#1f4f9e'), side: THREE.DoubleSide }),
    );
    this.scarf.frustumCulled = false;
    this.scarf.castShadow = options.shadows;
    this.riderBody.add(this.scarf);

    // ---- contact shadow + boost shimmer ------------------------------------------------------
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 2.3).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: textures.halo(), color: '#000000', transparent: true, opacity: 0.5, depthWrite: false }),
    );
    contact.position.y = 0.03;
    this.group.add(contact);

    const COUNT = 22;
    this.shimmerAges = new Float32Array(COUNT).map((_, i) => i / COUNT);
    const puffs = new THREE.BufferGeometry();
    puffs.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
    this.shimmer = new THREE.Points(
      puffs,
      new THREE.PointsMaterial({ map: textures.halo(), color: '#9ff3ec', size: 0.34, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.shimmer.frustumCulled = false;
    this.chassis.add(this.shimmer);
  }

  setFirstPerson(on: boolean): void {
    this.riderBody.visible = !on;
  }

  update(state: Readonly<ScooterState>, dt: number, input: { braking: boolean; boosting: boolean; night: number }): void {
    this.time += dt;
    const { speed, lean } = state;
    this.group.position.set(state.x, state.y + 0.1, state.z);
    this.group.rotation.set(0, state.heading, 0);
    this.chassis.rotation.set(-(state.slope + state.pitch), 0, lean, 'YXZ');
    this.chassis.position.y = state.suspension;
    this.steering.rotation.y = -state.steer * (0.5 / (1 + Math.abs(speed) * 0.12));
    this.frontWheel.rotation.x = state.wheelSpin;
    this.rearWheel.rotation.x = state.wheelSpin;
    this.riderBody.rotation.z = lean * 0.12;

    const night = input.night;
    this.lampMaterial.emissiveIntensity = 0.45 + night * 3;
    this.tailMaterial.emissiveIntensity = (input.braking ? 3.4 : 0.25) + night * 0.9;
    this.beamMaterial.opacity = night * 0.24;
    if (this.headlight) this.headlight.intensity = night * 95;

    // Scarf: a travelling wave that stretches out behind with speed.
    const wind = Math.min(Math.abs(speed) / 14, 1.3);
    const p = this.scarf.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i <= SCARF_SEGMENTS; i += 1) {
      const t = i / SCARF_SEGMENTS;
      const flutter = Math.sin(this.time * (5 + wind * 11) - t * 5.5) * t * (0.05 + wind * 0.07);
      const y = 1.37 - t * 0.62 * (1 - Math.min(wind, 1) * 0.82) + flutter * 0.8;
      const z = -0.22 - t * (0.12 + wind * 0.62);
      const sway = flutter + state.steer * t * 0.14 * wind;
      p.setXYZ(i * 2, -0.065 + sway, y + 0.02, z);
      p.setXYZ(i * 2 + 1, 0.065 + sway, y - 0.02, z);
    }
    p.needsUpdate = true;
    this.scarf.geometry.computeVertexNormals();

    const puff = this.shimmer.material;
    puff.opacity += ((input.boosting ? 0.5 : 0) - puff.opacity) * Math.min(1, dt * 8);
    this.shimmer.visible = puff.opacity > 0.01;
    if (this.shimmer.visible) {
      const q = this.shimmer.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.shimmerAges.length; i += 1) {
        const age = ((this.shimmerAges[i] ?? 0) + dt * 2.1) % 1;
        this.shimmerAges[i] = age;
        q.setXYZ(i, 0.2 + Math.sin(i * 12.9) * 0.16 * age, 0.2 + age * 0.2 + Math.sin(i * 4.1) * 0.05, -0.78 - age * 1.7);
      }
      q.needsUpdate = true;
    }
  }
}
