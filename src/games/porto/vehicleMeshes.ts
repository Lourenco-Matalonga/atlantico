/** The six vehicles in Three.js. Each is modelled once; every one on the road shares its geometry and materials. */
import * as THREE from 'three';
import { bakeRider } from './characterMesh';
import { halo, sign } from './decals';
import { BODY } from './gait';
import { damp, type GeoScooterState } from './geoPhysics';
import { GeoBatch, disposeTree, ellipsoid, loft, type Station } from './geometry';
import type { VehicleId } from './types';
import { OUTFITS, wearOutfit } from './wardrobe';

type Vec3 = THREE.Vector3Tuple;

const CREAM = '#f6ecd6';
const CHROME = '#d6dade';
const RUBBER = '#1c1c1e';
const TRIM = '#16181b';
/** Car paint: a coloured base under a mirror-smooth clear coat. */
const LACQUER = { roughness: 0.38, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.035 } as const;

/** Where a rider's hips go, in the vehicle's own metres. */
export const SEATS: Partial<Record<VehicleId, { at: Vec3; stance: 'scooter' | 'superbike' }>> = {
  scooter: { at: [0, 0.86, -0.2], stance: 'scooter' },
  superbike: { at: [0, 0.86, -0.34], stance: 'superbike' },
};
export const HIP_HEIGHT_M = BODY.hipM;

export interface VehicleLook {
  /** Road slope, radians. Positive = climbing. */
  slope: number;
  braking: boolean;
  boosting: boolean;
  /** Red and blue lights on. */
  siren: boolean;
  /** Somebody else is riding it. */
  rider: boolean;
}

interface WheelSpec {
  at: Vec3;
  /** Turns with the steering. */
  steers: boolean;
}

/** What a model builder hands back. Bodies face +z; +x is the driver's left. */
interface Model {
  body: GeoBatch;
  /** Handlebars, forks and mudguard, around a raked pivot. */
  steering?: { batch: GeoBatch; pivot: Vec3; rake: number };
  wheel: GeoBatch;
  wheels: readonly WheelSpec[];
  /** Headlights, for their glare after dark. */
  lamps: readonly Vec3[];
  exhausts: readonly Vec3[];
  /** The dark underneath. It shows past the sills, or a car in the shade of a house would seem to hover. */
  shadow: readonly [width: number, length: number];
}

/** Shared materials, blueprints and paint: one per scene. */
export class VehicleFactory {
  private readonly blueprints = new Map<VehicleId, THREE.Group>();
  private readonly paints = new Map<string, THREE.Material>();
  private readonly riders = new Map<string, THREE.BufferGeometry>();
  private readonly parts: Record<string, THREE.Material>;
  readonly tailOn = new THREE.MeshStandardMaterial({ color: '#d2281f', emissive: '#ff2a1c', emissiveIntensity: 3.4, roughness: 0.4 });
  readonly tailOff = new THREE.MeshStandardMaterial({ color: '#a81f1a', emissive: '#ff2a1c', emissiveIntensity: 0.25, roughness: 0.4 });
  readonly redOn = new THREE.MeshBasicMaterial({ color: '#ff2d3a', toneMapped: false });
  readonly redOff = new THREE.MeshStandardMaterial({ color: '#7d1620', roughness: 0.3 });
  readonly blueOn = new THREE.MeshBasicMaterial({ color: '#3f8bff', toneMapped: false });
  readonly blueOff = new THREE.MeshStandardMaterial({ color: '#17357f', roughness: 0.3 });
  private readonly lamp = new THREE.MeshStandardMaterial({ color: '#fff6df', emissive: '#ffe2a6', emissiveIntensity: 0.4, roughness: 0.3 });
  private readonly glare = new THREE.SpriteMaterial({ map: halo(0.14), color: '#ffe2ae', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly shadow = new THREE.MeshBasicMaterial({ map: halo(0.8), color: '#000000', transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  private readonly pool = new THREE.MeshBasicMaterial({ map: halo(0.4), color: '#ffd99a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  private readonly flashes = {
    red: new THREE.SpriteMaterial({ map: halo(0.16), color: '#ff2436', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }),
    blue: new THREE.SpriteMaterial({ map: halo(0.16), color: '#2f7bff', transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }),
  };
  private readonly flame = new THREE.MeshBasicMaterial({ color: '#ffb35a', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  private readonly riderCloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

  constructor() {
    // Headlights only dazzle whoever they point at.
    this.glare.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        'vec2 rotatedPosition;',
        'alignedPosition *= smoothstep(0.0, 0.5, dot(normalize(mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0)), normalize(-mvPosition.xyz)));\n\tvec2 rotatedPosition;',
      );
    };
    const lettering = (text: string, ink: string, ground: string, font = "800 78px 'Plus Jakarta Sans', Arial, sans-serif", border = false): THREE.Material =>
      new THREE.MeshStandardMaterial({ map: sign(text, { ink, ground, font, border }), roughness: 0.4 });
    this.parts = {
      paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, ...LACQUER }),
      gloss: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05, clearcoat: 0.9, clearcoatRoughness: 0.08 }),
      chrome: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.9 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#0c1217', roughness: 0.04, metalness: 0, ior: 1.9, clearcoat: 1, clearcoatRoughness: 0.02 }),
      matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
      lamp: this.lamp,
      tail: this.tailOff,
      red: this.redOff,
      blue: this.blueOff,
      ember: new THREE.MeshBasicMaterial({ color: '#ff7a2e', toneMapped: false }),
      taxiSign: new THREE.MeshBasicMaterial({ map: sign('TAXI', { ink: '#15171a', ground: '#fff1c4', font: "900 96px 'Plus Jakarta Sans', Arial, sans-serif" }), toneMapped: false }),
      nata: lettering('PASTÉIS DE NATA', '#1f4f9e', '#fbf4e2', "800 58px Georgia, 'Times New Roman', serif", true),
      policia: lettering('POLÍCIA', '#ffffff', '#1546a8'),
      policiaHood: lettering('POLÍCIA', '#1546a8', '#f4f6f8'),
      banco: lettering('BANCO DO DOURO', '#f0c65a', '#2f4038', "800 56px Georgia, 'Times New Roman', serif"),
    };
  }

  create(kind: VehicleId, paint: string, riderSeed: number): VehicleMesh {
    let blueprint = this.blueprints.get(kind);
    if (!blueprint) {
      blueprint = this.assemble(MODELS[kind]());
      this.blueprints.set(kind, blueprint);
    }
    const group = blueprint.clone(true);
    const material = this.painted(paint);
    group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node.name === 'paint') node.material = material;
      const { transparent } = node.material as THREE.Material;
      node.castShadow = !transparent;
      node.receiveShadow = !transparent;
    });
    const seat = SEATS[kind];
    if (seat) {
      const rider = new THREE.Mesh(this.rider(seat.stance, riderSeed), this.riderCloth);
      rider.name = 'rider';
      rider.castShadow = true;
      rider.position.set(seat.at[0], seat.at[1] - HIP_HEIGHT_M, seat.at[2]);
      group.getObjectByName('chassis')?.add(rider);
    }
    return new VehicleMesh(group, this);
  }

  /** 0 = day, 1 = headlights on. */
  setNight(night: number): void {
    this.lamp.emissiveIntensity = 0.45 + night * 3;
    this.tailOff.emissiveIntensity = 0.25 + night * 0.9;
    this.glare.opacity = night * 0.75;
    this.pool.opacity = night * 0.42;
  }

  dispose(): void {
    for (const blueprint of this.blueprints.values()) disposeTree(blueprint);
    for (const geometry of this.riders.values()) geometry.dispose();
    const { red, blue } = this.flashes;
    for (const material of [...Object.values(this.parts), ...this.paints.values(), this.tailOn, this.tailOff, this.redOn, this.redOff, this.blueOn, this.blueOff, this.glare, this.shadow, this.pool, this.flame, this.riderCloth, red, blue]) {
      if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
      material.dispose();
    }
  }

  private painted(color: string): THREE.Material {
    let material = this.paints.get(color);
    if (!material) {
      material = new THREE.MeshPhysicalMaterial({ color, vertexColors: true, ...LACQUER });
      this.paints.set(color, material);
    }
    return material;
  }

  private rider(stance: 'scooter' | 'superbike', seed: number): THREE.BufferGeometry {
    // The striped kit needs its own texture, so other riders wear one of the rest.
    const outfits = OUTFITS.filter(({ id }) => id !== 'porto-kit');
    const { id } = outfits[seed % outfits.length]!;
    const key = `${stance}/${id}`;
    let geometry = this.riders.get(key);
    if (!geometry) {
      geometry = bakeRider({ ...wearOutfit(id), headgear: 'helmet' }, stance);
      this.riders.set(key, geometry);
    }
    return geometry;
  }

  private assemble(model: Model): THREE.Group {
    const group = new THREE.Group();
    const road = named('road');
    const chassis = named('chassis');
    // A car's body sways on its springs; its wheels stay on the road.
    const axles = named('axles');
    group.add(road, axles, chassis);
    chassis.add(model.body.build(this.parts));

    const wheelGeometry = model.wheel.build(this.parts);
    const front = named('steering');
    if (model.steering) {
      const { batch, pivot, rake } = model.steering;
      const column = new THREE.Group();
      column.position.set(...pivot);
      column.rotation.x = -rake;
      column.add(front);
      chassis.add(column);
      front.add(batch.build(this.parts));
    }
    for (const { at, steers } of model.wheels) {
      const hub = named(steers && !model.steering ? 'turning' : 'hub');
      const wheel = wheelGeometry.clone(true);
      wheel.name = 'wheel';
      hub.add(wheel);
      if (steers && model.steering) {
        hub.position.set(...onColumn(model.steering, at));
        front.add(hub);
      } else {
        hub.position.set(...at);
        (model.steering ? chassis : axles).add(hub);
      }
    }

    const [width, length] = model.shadow;
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2), this.shadow);
    contact.name = 'contact';
    contact.position.y = 0.05;
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(5, 8).rotateX(-Math.PI / 2), this.pool);
    pool.name = 'pool';
    pool.position.set(0, 0.16, length / 2 + 3.4);
    road.add(contact, pool);

    for (const [x, y, z] of model.lamps) {
      const glare = new THREE.Sprite(this.glare);
      glare.position.set(x, y, z + 0.12);
      glare.scale.setScalar(0.95);
      chassis.add(glare);
    }
    const boost = named('boost');
    boost.visible = false;
    for (const at of model.exhausts) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.7, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.35), this.flame);
      flame.position.set(...at);
      boost.add(flame);
    }
    chassis.add(boost);
    const lights = named('flashes');
    lights.visible = false;
    for (const [name, x] of [['red', -0.36], ['blue', 0.36]] as const) {
      const sprite = new THREE.Sprite(this.flashes[name]);
      sprite.name = `${name}Flash`;
      sprite.position.set(x, 1.62, -0.25);
      sprite.scale.setScalar(2.6);
      lights.add(sprite);
    }
    chassis.add(lights);
    return group;
  }
}

/** One vehicle in the scene. Bearings are compass degrees, so heading `b` is `rotation.y = PI - b`. */
export class VehicleMesh {
  private readonly chassis: THREE.Object3D;
  private readonly axles: THREE.Object3D;
  private readonly road: THREE.Object3D;
  private readonly contact: THREE.Object3D;
  private readonly pool: THREE.Object3D;
  private readonly steering: THREE.Object3D;
  private readonly boost: THREE.Object3D;
  private readonly flashes: THREE.Object3D;
  private readonly rider: THREE.Object3D | undefined;
  private readonly wheels: THREE.Object3D[] = [];
  private readonly turning: THREE.Object3D[] = [];
  private readonly tails: THREE.Mesh[] = [];
  private readonly reds: THREE.Mesh[] = [];
  private readonly blues: THREE.Mesh[] = [];
  private flame = 0;
  private time = Math.random() * 10;

  constructor(
    readonly group: THREE.Group,
    private readonly factory: VehicleFactory,
  ) {
    const part = (name: string): THREE.Object3D => {
      const found = group.getObjectByName(name);
      if (!found) throw new Error(`Vehicle model has no "${name}"`);
      return found;
    };
    this.chassis = part('chassis');
    this.axles = part('axles');
    this.road = part('road');
    this.contact = part('contact');
    this.pool = part('pool');
    this.steering = group.getObjectByName('steering') ?? new THREE.Group();
    this.boost = part('boost');
    this.flashes = part('flashes');
    this.rider = group.getObjectByName('rider');
    group.traverse((node) => {
      if (node.name === 'wheel') this.wheels.push(node);
      else if (node.name === 'turning') this.turning.push(node);
      else if (node instanceof THREE.Mesh) {
        if (node.name === 'tail') this.tails.push(node);
        else if (node.name === 'red') this.reds.push(node);
        else if (node.name === 'blue') this.blues.push(node);
      }
    });
  }

  /** The saddle: a character added here moves with the vehicle. */
  get saddle(): THREE.Object3D {
    return this.chassis;
  }

  /** The player's own machine has real headlights, and a cockpit in place of its body when seen from inside. */
  seenFrom(where: 'street' | 'behind' | 'inside'): void {
    this.chassis.visible = this.axles.visible = where !== 'inside';
    this.pool.visible = where === 'street';
  }

  update(state: Readonly<GeoScooterState>, dt: number, look: VehicleLook): void {
    const { factory } = this;
    this.time += dt;
    const speed = Math.abs(state.speedMs);
    this.group.rotation.y = Math.PI - ((state.bearingDeg + state.slipDeg) * Math.PI) / 180;
    this.road.rotation.set(-look.slope, 0, state.camber, 'YXZ');
    this.contact.scale.setScalar(1 / (1 + state.hopHeight * 0.6));
    this.axles.rotation.copy(this.road.rotation);
    this.axles.position.y = state.hopHeight;
    this.chassis.rotation.set(-(look.slope + state.pitch), 0, state.lean + state.camber, 'YXZ');
    this.chassis.position.y = state.hopHeight + Math.sin(state.distanceM * 7.3) * Math.min(speed / 17, 1) * 0.005;
    const lock = -state.steer * (0.5 / (1 + speed * 0.08));
    this.steering.rotation.y = lock;
    // In a drift the front wheels point where the car is going.
    for (const hub of this.turning) hub.rotation.y = lock + (state.slipDeg * Math.PI) / 180;
    for (const wheel of this.wheels) wheel.rotation.x = state.wheelSpin;

    const tail = look.braking ? factory.tailOn : factory.tailOff;
    for (const mesh of this.tails) mesh.material = tail;

    this.flame = damp(this.flame, look.boosting ? 1 : 0, 10, dt);
    this.boost.visible = this.flame > 0.05;
    if (this.boost.visible) this.boost.children.forEach((cone, i) => cone.scale.set(1, 1, this.flame * (0.75 + 0.25 * Math.sin(this.time * 47 + i * 2))));

    // Two quick flashes a side, like the real bar.
    const beat = (this.time * 2.2) % 1;
    const on = look.siren && (beat * 4) % 1 < 0.7;
    const red = on && beat < 0.5;
    const blue = on && beat >= 0.5;
    for (const mesh of this.reds) mesh.material = red ? factory.redOn : factory.redOff;
    for (const mesh of this.blues) mesh.material = blue ? factory.blueOn : factory.blueOff;
    this.flashes.visible = look.siren;
    const [redFlash, blueFlash] = this.flashes.children;
    if (redFlash) redFlash.visible = red;
    if (blueFlash) blueFlash.visible = blue;
    if (this.rider) this.rider.visible = look.rider;
  }
}

function named(name: string): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  return group;
}

function onColumn({ pivot, rake }: { pivot: Vec3; rake: number }, [x, y, z]: Vec3): Vec3 {
  const v = new THREE.Vector3(x, y - pivot[1], z - pivot[2]).applyAxisAngle(new THREE.Vector3(1, 0, 0), rake);
  return [x, v.y, v.z];
}

/** A lit box with lettering front and back and plain sides. */
function roofSign(): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(0.56, 0.17, 0.16);
  const uv = box.getAttribute('uv');
  // Four corners a side: left, right, top and bottom come first.
  for (let i = 0; i < 16; i += 1) uv.setXY(i, 0.02, 0.1);
  return box;
}

// ------------------------------------------------------------------------------ wheels

/** A road wheel with five spokes, both faces dressed. Radius and width in metres. */
function carWheel(radius: number, width: number, rim: string, hub = '#2b2e33'): GeoBatch {
  const w = new GeoBatch();
  const turned: Vec3 = [0, 0, Math.PI / 2];
  w.cylinder('matte', [radius, radius, width * 0.82], [0, 0, 0], RUBBER, 26, turned);
  w.cylinder('matte', [radius * 0.93, radius * 0.93, width], [0, 0, 0], RUBBER, 26, turned);
  w.cylinder('matte', [radius * 0.68, radius * 0.68, width + 0.012], [0, 0, 0], hub, 22, turned);
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    w.add('chrome', new THREE.BoxGeometry(width + 0.03, radius * 0.62, radius * 0.17), [0, Math.cos(angle) * radius * 0.34, Math.sin(angle) * radius * 0.34], rim, [angle, 0, 0]);
  }
  w.add('chrome', new THREE.TorusGeometry(radius * 0.67, radius * 0.045, 6, 26).rotateY(Math.PI / 2), [width / 2 + 0.004, 0, 0], rim);
  w.add('chrome', new THREE.TorusGeometry(radius * 0.67, radius * 0.045, 6, 26).rotateY(Math.PI / 2), [-width / 2 - 0.004, 0, 0], rim);
  w.cylinder('chrome', [radius * 0.15, radius * 0.15, width + 0.04], [0, 0, 0], rim, 12, turned);
  return w;
}

function fourWheels(x: number, y: number, front: number, rear: number): WheelSpec[] {
  return [
    { at: [x, y, front], steers: true },
    { at: [-x, y, front], steers: true },
    { at: [x, y, rear], steers: false },
    { at: [-x, y, rear], steers: false },
  ];
}

/** Dark wheel housings, a hair proud of the bodywork. */
function arches(b: GeoBatch, halfWidth: number, radius: number, y: number, axles: readonly number[]): void {
  for (const z of axles) b.cylinder('matte', [radius, radius, halfWidth * 2 + 0.012], [0, y, z], '#0c0d0f', 26, [0, 0, Math.PI / 2]);
}

function plates(b: GeoBatch, front: number, rear: number, y: number): void {
  for (const [z, s] of [[front, 1], [rear, -1]] as const) {
    b.box('matte', [0.46, 0.11, 0.016], [0, y, z], '#f7f7f2');
    b.box('matte', [0.045, 0.11, 0.018], [s * 0.21, y, z], '#2450a8');
  }
}

// ------------------------------------------------------------------------------ models

const MODELS: Record<VehicleId, () => Model> = {
  scooter: vespa,
  supercar,
  taxi: () => sedan('taxi'),
  superbike,
  armored: cashVan,
  police: () => sedan('police'),
};

/** A classic scooter with a box of warm pastéis de nata on the rack. */
function vespa(): Model {
  const RADIUS = 0.27;
  const steering = { pivot: [0, 0.9, 0.5] as Vec3, rake: 0.2 };
  const white = '#ffffff';
  const b = new GeoBatch();
  // Floorboard with rubber runners
  b.box('paint', [0.42, 0.06, 0.62], [0, 0.3, 0.16], white);
  for (const x of [-0.13, 0, 0.13]) b.box('matte', [0.04, 0.02, 0.56], [x, 0.34, 0.16], RUBBER);
  b.beam('paint', [0, 0.3, 0.4], [0, 0.86, 0.5], 0.12, white, 0.16);
  // Leg shield: a curved wing with a cream inside and a chrome lip
  b.add('paint', new THREE.CylinderGeometry(0.62, 0.5, 0.66, 20, 1, true, -0.52, 1.04), [0, 0.63, -0.1], white, [-0.1, 0, 0]);
  b.add('gloss', new THREE.CylinderGeometry(0.6, 0.48, 0.65, 20, 1, true, -0.52, 1.04).scale(-1, 1, 1), [0, 0.63, -0.105], CREAM, [-0.1, 0, 0]);
  b.add('chrome', new THREE.TorusGeometry(0.61, 0.012, 6, 20, 1.04).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + 0.52), [0, 0.955, -0.135], CHROME);
  // Rear body and the two famous cowls
  b.add('paint', ellipsoid(0.17, 0.25, 0.48), [0, 0.5, -0.42], white);
  for (const s of [-1, 1]) {
    b.add('gloss', ellipsoid(0.115, 0.2, 0.36), [s * 0.19, 0.44, -0.46], CREAM);
    b.add('chrome', ellipsoid(0.012, 0.022, 0.24, 10), [s * 0.306, 0.47, -0.46], CHROME);
    for (let k = 0; k < 4; k += 1) b.box('paint', [0.02, 0.07, 0.02], [s * 0.296, 0.38, -0.36 - k * 0.055], '#b5b5b5');
  }
  b.add('paint', ellipsoid(0.14, 0.13, 0.3), [0, 0.62, -0.72], white);
  // Seat
  b.add('matte', ellipsoid(0.155, 0.075, 0.2), [0, 0.77, -0.2], '#8a4b2a');
  b.add('matte', ellipsoid(0.15, 0.07, 0.18), [0, 0.785, -0.5], '#8a4b2a');
  b.box('chrome', [0.25, 0.015, 0.6], [0, 0.72, -0.35], CHROME);
  // Rack and pastry box
  b.box('chrome', [0.3, 0.02, 0.3], [0, 0.79, -0.82], CHROME);
  for (const x of [-0.12, 0.12]) b.beam('chrome', [x, 0.62, -0.72], [x, 0.79, -0.9], 0.018, CHROME);
  b.box('matte', [0.38, 0.27, 0.32], [0, 0.94, -0.84], CREAM);
  b.box('paint', [0.4, 0.05, 0.34], [0, 1.09, -0.84], white);
  b.add('nata', new THREE.PlaneGeometry(0.34, 0.09), [0, 0.95, -1.002], white, [0, Math.PI, 0]);
  for (const s of [-1, 1]) b.add('nata', new THREE.PlaneGeometry(0.29, 0.08), [s * 0.192, 0.95, -0.84], white, [0, (s * Math.PI) / 2, 0]);
  // Tail light, plate, exhaust, stand
  b.add('tail', ellipsoid(0.06, 0.045, 0.03, 10), [0, 0.6, -1.015]);
  b.box('chrome', [0.15, 0.02, 0.05], [0, 0.65, -1], CHROME);
  b.box('matte', [0.2, 0.12, 0.015], [0, 0.48, -0.93], '#f7f7f2');
  b.box('matte', [0.03, 0.12, 0.018], [-0.085, 0.48, -0.932], '#2450a8');
  b.cylinder('chrome', [0.045, 0.055, 0.34], [0.2, 0.2, -0.6], '#8f959a', 10, [Math.PI / 2 - 0.1, 0, 0]);
  b.beam('chrome', [0.17, 0.24, -0.1], [0.2, 0.2, -0.46], 0.035, '#8f959a');

  // Everything that turns with the handlebars hangs off a raked pivot.
  const local = (x: number, y: number, z: number): Vec3 => onColumn(steering, [x, y, z]);
  const f = new GeoBatch();
  f.beam('chrome', local(0, 0.95, 0.5), local(0, 0.5, 0.6), 0.06, CHROME);
  f.beam('chrome', local(0.1, 0.52, 0.6), local(0.1, RADIUS, 0.68), 0.045, CHROME);
  f.beam('chrome', local(0.02, 0.5, 0.6), local(0.1, 0.52, 0.6), 0.045, CHROME);
  f.add('paint', new THREE.SphereGeometry(0.3, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.46).scale(0.42, 1, 1.12), local(0, 0.33, 0.67), white, [0.05, 0, 0]);
  f.add('chrome', ellipsoid(0.014, 0.03, 0.16, 8), local(0, 0.63, 0.74), CHROME);
  f.add('paint', ellipsoid(0.15, 0.1, 0.14), local(0, 1.03, 0.5), white);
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

  const w = new GeoBatch();
  w.add('matte', new THREE.TorusGeometry(RADIUS - 0.06, 0.062, 10, 26).rotateY(Math.PI / 2), [0, 0, 0], RUBBER);
  for (const x of [0.018, -0.018]) w.add('matte', new THREE.TorusGeometry(RADIUS - 0.06, 0.05, 8, 26).rotateY(Math.PI / 2), [x, 0, 0], '#f2ead8');
  w.cylinder('matte', [0.15, 0.15, 0.06], [0, 0, 0], CHROME, 18, [0, 0, Math.PI / 2]);
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    w.box('matte', [0.075, 0.045, 0.045], [0, Math.sin(a) * 0.09, Math.cos(a) * 0.09], '#5f656a');
  }
  return {
    body: b,
    steering: { batch: f, ...steering },
    wheel: w,
    wheels: [{ at: [0, RADIUS, 0.68], steers: true }, { at: [0, RADIUS, -0.52], steers: false }],
    lamps: [[0, 1.035, 0.66]],
    exhausts: [[0.2, 0.18, -0.78]],
    shadow: [1.1, 2.4],
  };
}

function superbike(): Model {
  const RADIUS = 0.32;
  const steering = { pivot: [0, 0.92, 0.42] as Vec3, rake: 0.42 };
  const white = '#ffffff';
  const b = new GeoBatch();
  // Belly and flank fairing, tank and the pointed tail
  b.add('paint', loft([[0.62, 0.06, 0.5, 0.7], [0.5, 0.17, 0.32, 0.84], [0.22, 0.21, 0.2, 0.82], [-0.1, 0.18, 0.2, 0.68], [-0.32, 0.1, 0.26, 0.5]], 3), [0, 0, 0], white);
  b.add('paint', loft([[0.34, 0.09, 0.78, 0.9], [0.2, 0.165, 0.72, 1.02], [-0.02, 0.17, 0.72, 1.01], [-0.22, 0.1, 0.72, 0.86]], 2.6), [0, 0, 0], white);
  b.add('paint', loft([[-0.42, 0.12, 0.72, 0.84], [-0.66, 0.12, 0.76, 0.93], [-0.9, 0.08, 0.86, 0.97], [-1.02, 0.03, 0.92, 0.97]], 3), [0, 0, 0], white);
  // Racing stripe and number board
  b.add('gloss', loft([[0.5, 0.177, 0.55, 0.62], [0.22, 0.216, 0.48, 0.56], [-0.1, 0.188, 0.42, 0.48]], 6), [0, 0, 0], '#f2f4f7');
  b.add('matte', ellipsoid(0.13, 0.045, 0.2), [0, 0.845, -0.32], '#17181b');
  b.add('matte', ellipsoid(0.09, 0.035, 0.12), [0, 0.95, -0.7], '#17181b');
  // Engine, frame and swing arm
  b.box('matte', [0.3, 0.26, 0.36], [0, 0.42, 0.06], '#3b3f45');
  for (const s of [-1, 1]) {
    b.beam('chrome', [s * 0.13, 0.78, 0.36], [s * 0.15, 0.44, -0.22], 0.05, '#a9aeb4', 0.035);
    b.beam('chrome', [s * 0.11, 0.42, -0.2], [s * 0.1, RADIUS, -0.7], 0.06, '#a9aeb4', 0.035);
    b.beam('chrome', [s * 0.15, 0.4, -0.3], [s * 0.26, 0.42, -0.34], 0.022, '#777c82');
  }
  // Titanium silencer, tail light, plate
  b.cylinder('chrome', [0.055, 0.065, 0.42], [-0.17, 0.52, -0.66], '#b6b2a6', 14, [Math.PI / 2 + 0.25, 0, 0]);
  b.cylinder('ember', [0.036, 0.036, 0.02], [-0.17, 0.575, -0.872], '#ffffff', 12, [Math.PI / 2 + 0.25, 0, 0]);
  b.box('tail', [0.1, 0.03, 0.03], [0, 0.92, -1.02]);
  b.box('matte', [0.17, 0.11, 0.012], [0, 0.66, -0.98], '#f7f7f2');
  b.beam('matte', [0, 0.84, -0.86], [0, 0.68, -0.98], 0.03, TRIM);
  b.add('matte', new THREE.SphereGeometry(0.36, 14, 6, 0, Math.PI * 2, 0, 0.62).scale(0.24, 1, 1), [0, 0.34, -0.7], '#17181b', [0.35, 0, 0]);

  const local = (x: number, y: number, z: number): Vec3 => onColumn(steering, [x, y, z]);
  const f = new GeoBatch();
  for (const s of [-1, 1]) {
    f.beam('chrome', local(s * 0.1, 0.94, 0.4), local(s * 0.1, 0.6, 0.55), 0.05, '#d8a93f');
    f.beam('chrome', local(s * 0.1, 0.6, 0.55), local(s * 0.1, RADIUS, 0.72), 0.04, '#7d8288');
    f.beam('matte', local(s * 0.09, 0.92, 0.4), local(s * 0.33, 0.9, 0.28), 0.036, '#17181b');
    f.beam('chrome', local(s * 0.14, 1.0, 0.56), local(s * 0.27, 1.1, 0.46), 0.014, '#17181b');
    f.add('gloss', ellipsoid(0.055, 0.03, 0.02, 10), local(s * 0.3, 1.11, 0.45), '#17181b');
    f.add('lamp', ellipsoid(0.055, 0.022, 0.03, 12), local(s * 0.062, 0.84, 0.76), '#ffffff', [0.3, s * 0.35, s * 0.2]);
  }
  // Nose fairing, screen and mudguard turn with the bars, which reads better than a fixed nose at this size
  const nose = loft([[0.84, 0.03, 0.8, 0.86], [0.74, 0.11, 0.72, 0.95], [0.56, 0.17, 0.7, 1.04], [0.42, 0.17, 0.74, 1.02]], 2.8);
  f.add('paint', nose, local(0, 0, 0), white, [0.42, 0, 0]);
  f.add('glass', loft([[0.62, 0.06, 0.98, 1.05], [0.48, 0.12, 0.98, 1.17], [0.38, 0.11, 0.98, 1.2]], 2.6), local(0, 0, 0), white, [0.42, 0, 0]);
  f.add('paint', new THREE.SphereGeometry(0.35, 14, 6, 0, Math.PI * 2, 0, 0.75).scale(0.24, 1, 1), local(0, RADIUS, 0.72), white, [0.42, 0, 0]);

  const w = new GeoBatch();
  w.add('matte', new THREE.TorusGeometry(RADIUS - 0.07, 0.072, 10, 28).rotateY(Math.PI / 2), [0, 0, 0], RUBBER);
  w.add('matte', new THREE.TorusGeometry(RADIUS - 0.115, 0.014, 6, 28).rotateY(Math.PI / 2), [0.05, 0, 0], '#d8a93f');
  w.add('matte', new THREE.TorusGeometry(RADIUS - 0.115, 0.014, 6, 28).rotateY(Math.PI / 2), [-0.05, 0, 0], '#d8a93f');
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    w.add('matte', new THREE.BoxGeometry(0.045, 0.2, 0.024), [0, Math.cos(a) * 0.1, Math.sin(a) * 0.1], '#caa04a', [a, 0, 0]);
  }
  for (const x of [-0.06, 0.06]) w.cylinder('matte', [0.13, 0.13, 0.008], [x, 0, 0], '#9aa0a6', 20, [0, 0, Math.PI / 2]);
  return {
    body: b,
    steering: { batch: f, ...steering },
    wheel: w,
    wheels: [{ at: [0, RADIUS, 0.72], steers: true }, { at: [0, RADIUS, -0.7], steers: false }],
    lamps: [[0, 0.84, 0.78]],
    exhausts: [[-0.17, 0.58, -0.88]],
    shadow: [1.05, 2.6],
  };
}

function supercar(): Model {
  const white = '#ffffff';
  const b = new GeoBatch();
  const body: Station[] = [
    [2.22, 0.62, 0.24, 0.38],
    [2.1, 0.84, 0.17, 0.5],
    [1.75, 0.94, 0.13, 0.62],
    [1.25, 0.97, 0.13, 0.73],
    [0.7, 0.93, 0.13, 0.75],
    [0, 0.92, 0.13, 0.77],
    [-0.6, 0.96, 0.13, 0.83],
    [-1.25, 1.01, 0.14, 0.9],
    [-1.8, 0.98, 0.2, 0.89],
    [-2.12, 0.9, 0.32, 0.84],
    [-2.2, 0.8, 0.4, 0.78],
  ];
  b.add('paint', loft(body, 4.2, 32), [0, 0, 0], white);
  // Low canopy: dark glass under a painted roof blade
  b.add('glass', loft([[1.05, 0.62, 0.62, 0.72], [0.6, 0.7, 0.62, 0.95], [0.15, 0.69, 0.62, 1.11], [-0.35, 0.66, 0.62, 1.14], [-0.9, 0.58, 0.62, 1.05], [-1.55, 0.42, 0.62, 0.9]], 3.4), [0, 0, 0], white);
  b.add('paint', loft([[0.12, 0.46, 1.02, 1.125], [-0.35, 0.5, 1.02, 1.158], [-0.92, 0.44, 0.96, 1.075], [-1.55, 0.26, 0.8, 0.925]], 3.4), [0, 0, 0], white);
  for (const s of [-1, 1]) b.beam('paint', [s * 0.64, 0.74, 1.02], [s * 0.56, 1.1, 0.14], 0.05, white, 0.05);
  // Twin racing stripe over the nose
  for (const s of [-1, 1]) b.beam('gloss', [s * 0.16, 0.505, 2.09], [s * 0.16, 0.742, 1.2], 0.02, '#f7f4ec', 0.12);
  // Black splitter, skirts, side intakes, louvres and diffuser
  b.box('matte', [1.72, 0.035, 0.34], [0, 0.13, 2.08], TRIM);
  b.box('matte', [1.0, 0.16, 0.05], [0, 0.27, 2.17], TRIM);
  for (const s of [-1, 1]) {
    b.box('matte', [0.06, 0.07, 1.9], [s * 0.95, 0.16, -0.02], TRIM);
    b.add('matte', new THREE.BoxGeometry(0.1, 0.26, 0.4), [s * 0.94, 0.56, -0.66], TRIM, [0.35, 0, 0]);
    b.add('matte', new THREE.BoxGeometry(0.3, 0.12, 0.05), [s * 0.66, 0.3, 2.1], TRIM, [0, s * 0.35, 0]);
    // Slim lamps swept back over the wings, and mirrors on stalks
    b.add('lamp', new THREE.BoxGeometry(0.36, 0.035, 0.1), [s * 0.64, 0.525, 1.93], white, [0.35, s * 0.42, s * -0.1]);
    b.beam('matte', [s * 0.84, 0.76, 0.72], [s * 1.0, 0.86, 0.68], 0.03, TRIM);
    b.add('paint', ellipsoid(0.1, 0.06, 0.05, 12), [s * 1.03, 0.88, 0.67], white);
    b.box('matte', [0.012, 0.44, 0.012], [s * 0.935, 0.46, 0.62], '#0c0d0f');
    // Rear wing uprights
    b.beam('matte', [s * 0.6, 0.86, -1.9], [s * 0.6, 1.18, -2.02], 0.09, TRIM, 0.03);
    b.box('matte', [0.03, 0.17, 0.4], [s * 0.94, 1.2, -2.04], TRIM);
  }
  for (let i = 0; i < 4; i += 1) b.box('matte', [0.62 - i * 0.05, 0.02, 0.07], [0, 0.955 - i * 0.02, -1.1 - i * 0.16], TRIM);
  b.add('paint', new THREE.BoxGeometry(1.86, 0.035, 0.34), [0, 1.2, -2.04], white, [0.12, 0, 0]);
  b.box('tail', [1.5, 0.045, 0.04], [0, 0.72, -2.2]);
  b.box('matte', [1.5, 0.2, 0.08], [0, 0.4, -2.18], TRIM);
  for (const x of [-0.45, -0.15, 0.15, 0.45]) b.box('matte', [0.025, 0.14, 0.3], [x, 0.24, -2.1], TRIM);
  for (const s of [-1, 1]) {
    b.cylinder('chrome', [0.075, 0.075, 0.14], [s * 0.2, 0.46, -2.22], '#8f959a', 16, [Math.PI / 2, 0, 0]);
    b.cylinder('ember', [0.052, 0.052, 0.02], [s * 0.2, 0.46, -2.288], white, 14, [Math.PI / 2, 0, 0]);
  }
  plates(b, 2.225, -2.235, 0.31);
  arches(b, 0.965, 0.385, 0.35, [1.36, -1.34]);
  return {
    body: b,
    wheel: carWheel(0.345, 0.28, '#c7ccd2'),
    wheels: fourWheels(0.855, 0.345, 1.36, -1.34),
    lamps: [[0.64, 0.52, 2], [-0.64, 0.52, 2]],
    exhausts: [[0.2, 0.46, -2.3], [-0.2, 0.46, -2.3]],
    shadow: [2.8, 5.4],
  };
}

function sedan(livery: 'taxi' | 'police'): Model {
  const white = '#ffffff';
  const taxi = livery === 'taxi';
  const b = new GeoBatch();
  const body: Station[] = [
    [2.3, 0.7, 0.3, 0.62],
    [2.18, 0.85, 0.22, 0.74],
    [1.7, 0.89, 0.19, 0.84],
    [1.05, 0.9, 0.18, 0.92],
    [0, 0.9, 0.18, 0.95],
    [-1.2, 0.9, 0.18, 0.97],
    [-1.8, 0.89, 0.2, 0.96],
    [-2.18, 0.84, 0.26, 0.92],
    [-2.3, 0.74, 0.34, 0.84],
  ];
  b.add('paint', loft(body, 5.5, 32), [0, 0, 0], white);
  // Greenhouse, then a roof and pillars in the livery's colour
  b.add('glass', loft([[1.2, 0.72, 0.86, 0.94], [0.72, 0.75, 0.86, 1.18], [0.28, 0.72, 0.86, 1.4], [-0.35, 0.71, 0.86, 1.44], [-0.95, 0.7, 0.86, 1.4], [-1.42, 0.7, 0.86, 1.16], [-1.8, 0.68, 0.86, 0.98]], 5), [0, 0, 0], white);
  const roof = taxi ? '#4fc1a0' : '#f4f6f8';
  b.add('gloss', loft([[0.32, 0.6, 1.34, 1.42], [0.1, 0.665, 1.34, 1.462], [-0.4, 0.675, 1.34, 1.475], [-0.9, 0.655, 1.34, 1.44], [-1.05, 0.6, 1.32, 1.4]], 5), [0, 0, 0], roof);
  for (const s of [-1, 1]) {
    b.beam('gloss', [s * 0.735, 0.93, 1.12], [s * 0.635, 1.41, 0.3], 0.06, roof, 0.05);
    b.beam('gloss', [s * 0.75, 0.94, -0.28], [s * 0.665, 1.42, -0.28], 0.07, taxi ? TRIM : roof, 0.05);
    b.beam('gloss', [s * 0.73, 0.96, -1.62], [s * 0.64, 1.4, -1.02], 0.09, roof, 0.05);
    // Door gaps, handles, mirrors, sills
    for (const z of [0.92, -0.28, -1.2]) b.box('matte', [0.012, 0.58, 0.014], [s * 0.898, 0.6, z], taxi ? '#3a3d42' : '#8e949c');
    for (const z of [0.0, -1.02]) b.box('chrome', [0.03, 0.03, 0.16], [s * 0.91, 0.78, z], CHROME);
    b.add('paint', ellipsoid(0.1, 0.075, 0.06, 12), [s * 0.99, 0.99, 0.86], white);
    b.box('matte', [0.05, 0.08, 2.1], [s * 0.88, 0.22, 0], TRIM);
    b.add('lamp', new THREE.BoxGeometry(0.34, 0.13, 0.08), [s * 0.62, 0.65, 2.19], white, [0, s * 0.32, 0]);
    b.add('tail', new THREE.BoxGeometry(0.3, 0.15, 0.06), [s * 0.64, 0.74, -2.24], white, [0, s * -0.25, 0]);
  }
  b.box('matte', [0.84, 0.17, 0.05], [0, 0.6, 2.27], TRIM);
  for (const y of [0.56, 0.61, 0.66]) b.box('chrome', [0.8, 0.014, 0.02], [0, y, 2.297], CHROME);
  b.box('matte', [1.62, 0.1, 0.12], [0, 0.34, 2.24], TRIM);
  b.box('matte', [1.62, 0.12, 0.12], [0, 0.38, -2.26], TRIM);
  plates(b, 2.312, -2.328, 0.42);

  if (taxi) {
    b.box('matte', [0.62, 0.05, 0.2], [0, 1.49, -0.12], TRIM);
    b.add('taxiSign', roofSign(), [0, 1.59, -0.12]);
    b.add('gloss', loft([[2.0, 0.881, 0.66, 0.69], [1.05, 0.906, 0.69, 0.72], [-1.2, 0.906, 0.7, 0.73], [-1.9, 0.89, 0.7, 0.73]], 9), [0, 0, 0], roof);
  } else {
    // Cobalt belt with the lettering on the doors, and the lightbar
    b.add('gloss', loft([[2.17, 0.852, 0.46, 0.7], [1.7, 0.899, 0.46, 0.7], [1.05, 0.909, 0.46, 0.7], [-1.2, 0.909, 0.46, 0.7], [-1.8, 0.899, 0.46, 0.7], [-2.17, 0.848, 0.46, 0.7]], 12), [0, 0, 0], '#1546a8');
    for (const s of [-1, 1]) b.add('policia', new THREE.PlaneGeometry(0.98, 0.245), [s * 0.914, 0.58, 0.3], white, [0, (s * Math.PI) / 2, 0]);
    b.add('policiaHood', new THREE.PlaneGeometry(0.86, 0.215), [0, 0.905, 1.62], white, [-Math.PI / 2 + 0.11, 0, 0]);
    b.box('matte', [1.16, 0.045, 0.3], [0, 1.495, -0.25], '#24272c');
    b.box('red', [0.46, 0.11, 0.26], [-0.33, 1.57, -0.25]);
    b.box('blue', [0.46, 0.11, 0.26], [0.33, 1.57, -0.25]);
    b.box('chrome', [0.18, 0.1, 0.24], [0, 1.565, -0.25], CHROME);
  }
  arches(b, 0.895, 0.385, 0.35, [1.42, -1.38]);
  return {
    body: b,
    wheel: carWheel(0.335, 0.22, taxi ? CHROME : '#9da3aa'),
    wheels: fourWheels(0.8, 0.335, 1.42, -1.38),
    lamps: [[0.62, 0.65, 2.24], [-0.62, 0.65, 2.24]],
    exhausts: [[-0.5, 0.26, -2.34]],
    shadow: [2.95, 5.4],
  };
}

function cashVan(): Model {
  const white = '#ffffff';
  const gold = '#d9ab45';
  const steel = '#59636a';
  const b = new GeoBatch();
  // Vault box behind an upright cab
  b.add('paint', loft([[0.86, 1.0, 0.42, 2.36], [0.8, 1.04, 0.4, 2.4], [-2.7, 1.04, 0.4, 2.4], [-2.78, 1.0, 0.44, 2.35]], 16, 40), [0, 0, 0], white);
  b.add('paint', loft([[2.78, 0.82, 0.46, 1.02], [2.66, 0.96, 0.4, 1.16], [1.95, 0.98, 0.38, 1.26], [0.8, 1.0, 0.38, 1.3]], 9, 32), [0, 0, 0], white);
  b.add('glass', loft([[1.98, 0.82, 1.2, 1.3], [1.6, 0.86, 1.2, 1.94], [1.45, 0.88, 1.2, 2.04], [0.8, 0.9, 1.2, 2.08]], 9, 32), [0, 0, 0], white);
  b.add('paint', loft([[1.56, 0.84, 1.98, 2.06], [1.4, 0.9, 1.96, 2.14], [0.8, 0.94, 1.96, 2.2]], 9, 32), [0, 0, 0], white);
  for (const s of [-1, 1]) {
    b.beam('paint', [s * 0.84, 1.28, 1.96], [s * 0.86, 2.02, 1.5], 0.09, white, 0.07);
    b.box('paint', [0.05, 0.8, 0.12], [s * 0.905, 1.64, 0.92], white);
    // Gold coachlines, gun ports, rivets, lettering
    for (const y of [0.92, 2.1]) b.box('gloss', [0.012, 0.045, 3.4], [s * 1.043, y, -0.95], gold);
    b.add('banco', new THREE.PlaneGeometry(2.3, 0.575), [s * 1.047, 1.5, -0.95], white, [0, (s * Math.PI) / 2, 0]);
    b.box('chrome', [0.03, 0.16, 0.26], [s * 1.045, 1.86, 0.42], steel);
    b.box('matte', [0.034, 0.05, 0.14], [s * 1.045, 1.86, 0.42], '#0c0d0f');
    for (let i = 0; i < 9; i += 1) for (const y of [0.6, 2.24]) b.add('chrome', ellipsoid(0.02, 0.02, 0.02, 6), [s * 1.04, y, 0.62 - i * 0.4], steel);
    b.box('matte', [0.1, 0.05, 1.0], [s * 1.0, 0.42, 1.3], TRIM);
    b.beam('matte', [s * 0.95, 1.4, 1.75], [s * 1.18, 1.5, 1.72], 0.035, TRIM);
    b.box('matte', [0.06, 0.3, 0.17], [s * 1.2, 1.56, 1.72], TRIM);
    b.add('lamp', ellipsoid(0.12, 0.12, 0.05, 16), [s * 0.68, 0.86, 2.76]);
    b.box('tail', [0.12, 0.3, 0.04], [s * 0.9, 0.82, -2.79]);
    // Barred rear doors
    b.box('chrome', [0.62, 1.42, 0.03], [s * 0.34, 1.4, -2.785], steel);
    b.box('matte', [0.36, 0.2, 0.035], [s * 0.34, 1.86, -2.79], '#0c0d0f');
    for (const x of [0.24, 0.34, 0.44]) b.box('chrome', [0.022, 0.22, 0.04], [s * x, 1.86, -2.795], CHROME);
    b.cylinder('chrome', [0.025, 0.025, 1.2], [s * 0.08, 1.36, -2.82], CHROME, 8);
  }
  b.add('chrome', new THREE.TorusGeometry(0.13, 0.024, 8, 20), [0.34, 1.26, -2.82], gold);
  // Bull bar, grille, bumpers and an amber beacon
  b.box('matte', [1.1, 0.34, 0.05], [0, 0.82, 2.77], TRIM);
  for (const y of [0.72, 0.8, 0.88, 0.96]) b.box('chrome', [1.04, 0.022, 0.03], [0, y, 2.795], steel);
  b.box('chrome', [2.02, 0.24, 0.2], [0, 0.46, 2.82], steel);
  for (const x of [-0.5, 0.5]) b.beam('chrome', [x, 0.4, 2.94], [x, 1.12, 2.9], 0.06, '#2b2f34');
  b.beam('chrome', [-0.62, 1.1, 2.9], [0.62, 1.1, 2.9], 0.06, '#2b2f34');
  b.box('chrome', [2.02, 0.2, 0.22], [0, 0.44, -2.84], steel);
  b.box('ember', [0.3, 0.09, 0.14], [0, 2.44, 0.6]);
  plates(b, 2.93, -2.96, 0.46);
  arches(b, 1.035, 0.5, 0.44, [1.86, -1.75]);
  return {
    body: b,
    wheel: carWheel(0.425, 0.32, '#8d949a', '#3a3f45'),
    wheels: fourWheels(0.885, 0.425, 1.86, -1.75),
    lamps: [[0.68, 0.86, 2.8], [-0.68, 0.86, 2.8]],
    exhausts: [[0.6, 0.3, -2.9]],
    shadow: [3.3, 6.7],
  };
}
