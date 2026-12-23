/** The six vehicles in Three.js. Each is modelled once; every one on the road shares its geometry and materials. */
import * as THREE from 'three';
import { bakeRider } from './characterMesh';
import { halo, paint as painted, sign } from './decals';
import { BODY } from './gait';
import { damp, type GeoScooterState } from './geoPhysics';
import { GeoBatch, capsule, disposeTree, ellipsoid, loft, type Station } from './geometry';
import type { VehicleId } from './types';
import { patched } from './pbrMaterials';
import { OUTFITS, wearOutfit } from './wardrobe';

type Vec3 = THREE.Vector3Tuple;

const CREAM = '#f6ecd6';
const CHROME = '#d6dade';
const RUBBER = '#1c1c1e';
const TRIM = '#16181b';
/** Car paint: a coloured, faintly metallic base under a mirror-smooth clear coat. */
const LACQUER = { roughness: 0.34, metalness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03 } as const;
/** What is seen through a wheel arch behind the wheel. */
const LINER = '#060607';
const CABIN = '#131416';

/**
 * Wheel arches are cut out of the bodywork where it is drawn: any paint that faces sideways inside the circle round an axle
 * is not there, and the wheel stands in the hole. `arch` holds the front and rear axle, the radius and the axle height.
 */
const ARCH_CUT = {
  vertex: [
    ['#include <common>', '#include <common>\nattribute vec4 arch; varying vec3 vBodyAt; varying vec3 vBodyOut; flat varying vec4 vArch;'],
    ['#include <begin_vertex>', '#include <begin_vertex>\nvBodyAt = position; vBodyOut = normal; vArch = arch;'],
  ],
  fragment: [
    ['#include <common>', '#include <common>\nvarying vec3 vBodyAt; varying vec3 vBodyOut; flat varying vec4 vArch;'],
    [
      '#include <map_fragment>',
      /* glsl */ `
      if (vArch.z > 0.0 && abs(normalize(vBodyOut).x) > 0.55) {
        float rise = vBodyAt.y - vArch.w;
        if (min(length(vec2(rise, vBodyAt.z - vArch.x)), length(vec2(rise, vBodyAt.z - vArch.y))) < vArch.z) discard;
      }
      #include <map_fragment>`,
    ],
  ],
} as const;

const bodywork = <T extends THREE.Material>(material: T): T => patched(material, { key: 'porto-bodywork', uniforms: {}, ...ARCH_CUT });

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
  /** Somebody is seen at the bars or behind the wheel. */
  rider: boolean;
  /** Backing up: white lamps at the tail. */
  reversing: boolean;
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
  /** Whoever sits behind the wheel, seen through the glass. */
  driver?: GeoBatch;
  /** Front and rear axle, arch radius and axle height: where the bodywork opens for the wheels. */
  arches?: readonly [front: number, rear: number, radius: number, y: number];
  /** Brake calipers behind the spokes: colour, and the wheel's radius and width. */
  calipers?: { color: string; radius: number; width: number };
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
  readonly reverseOn = new THREE.MeshBasicMaterial({ color: '#f4f7ff', toneMapped: false });
  readonly reverseOff = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.25 });
  private readonly lamp = new THREE.MeshStandardMaterial({ color: '#fff6df', emissive: '#ffe2a6', emissiveIntensity: 0.4, roughness: 0.3 });
  private readonly glare = new THREE.SpriteMaterial({ map: halo(0.1), color: '#ffe9c8', transparent: true, opacity: 0, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending });
  private readonly shadow = new THREE.MeshBasicMaterial({ map: halo(0.8), color: '#000000', transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  private readonly pool = new THREE.MeshBasicMaterial({ map: beams(), color: '#ffdfae', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  private readonly flashes = {
    red: new THREE.SpriteMaterial({ map: halo(0.16), color: '#ff2436', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }),
    blue: new THREE.SpriteMaterial({ map: halo(0.16), color: '#2f7bff', transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }),
  };
  private readonly flame = new THREE.MeshBasicMaterial({ color: '#ffb35a', transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  /** How long the boost flame stands, of its full length. */
  flameReach = 0.5;
  private readonly calipers = new Map<string, THREE.Material>();
  private readonly riderCloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

  constructor() {
    // Headlights only dazzle whoever they point at: the flare is the size of the lens seen head on, and gone from the side.
    this.glare.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        'vec2 rotatedPosition;',
        'float lampFacing = max(0.0, dot(normalize(mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0)), normalize(-mvPosition.xyz)));\n\talignedPosition *= lampFacing * lampFacing * lampFacing * lampFacing;\n\tvec2 rotatedPosition;',
      );
    };
    const lettering = (text: string, ink: string, ground: string, font = "800 78px 'Plus Jakarta Sans', Arial, sans-serif", border = false): THREE.Material =>
      new THREE.MeshStandardMaterial({ map: sign(text, { ink, ground, font, border }), roughness: 0.4 });
    this.parts = {
      paint: bodywork(new THREE.MeshPhysicalMaterial({ vertexColors: true, ...LACQUER })),
      gloss: bodywork(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05, clearcoat: 0.9, clearcoatRoughness: 0.08 })),
      chrome: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.9 }),
      // Tinted: the cabin and whoever is in it show as shapes behind the reflections.
      glass: new THREE.MeshPhysicalMaterial({ color: '#070b0e', roughness: 0.03, metalness: 0, ior: 1.9, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.88, envMapIntensity: 1.25 }),
      matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
      cabin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }),
      liner: new THREE.MeshBasicMaterial({ color: LINER, side: THREE.DoubleSide }),
      reverse: this.reverseOff,
      amber: new THREE.MeshStandardMaterial({ color: '#d9861c', emissive: '#ff8a1c', emissiveIntensity: 0.18, roughness: 0.3 }),
      beacon: new THREE.MeshBasicMaterial({ color: '#ff9a2e', toneMapped: false }),
      lamp: this.lamp,
      tail: this.tailOff,
      red: this.redOff,
      blue: this.blueOff,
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
    this.glare.opacity = night * 0.9;
    this.pool.opacity = night * 0.5;
    // An afterburner is a tongue of fire after dark and a shimmer of heat at noon: never two bright spikes in daylight.
    this.flame.opacity = 0.16 + night * 0.69;
    this.flameReach = 0.5 + night * 0.5;
  }

  dispose(): void {
    for (const blueprint of this.blueprints.values()) disposeTree(blueprint);
    for (const geometry of this.riders.values()) geometry.dispose();
    const { red, blue } = this.flashes;
    for (const material of [...Object.values(this.parts), ...this.paints.values(), ...this.calipers.values(), this.tailOn, this.tailOff, this.reverseOn, this.redOn, this.redOff, this.blueOn, this.blueOff, this.glare, this.shadow, this.pool, this.flame, this.riderCloth, red, blue]) {
      if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
      material.dispose();
    }
  }

  private painted(color: string): THREE.Material {
    let material = this.paints.get(color);
    if (!material) {
      material = bodywork(new THREE.MeshPhysicalMaterial({ color, vertexColors: true, ...LACQUER }));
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
    const body = model.body.build(this.parts);
    if (model.arches) {
      // Every vertex of the bodywork knows where the wheels are; the shader leaves the holes.
      for (const part of body.children as THREE.Mesh[]) {
        if (part.name !== 'paint' && part.name !== 'gloss') continue;
        const count = part.geometry.getAttribute('position').count;
        const arch = new Float32Array(count * 4);
        for (let i = 0; i < count; i += 1) arch.set(model.arches, i * 4);
        part.geometry.setAttribute('arch', new THREE.BufferAttribute(arch, 4));
      }
    }
    chassis.add(body);
    if (model.driver) {
      const driver = model.driver.build(this.parts);
      driver.name = 'driver';
      chassis.add(driver);
    }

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
        if (model.calipers) {
          // The caliper grips the disc and stays put while the wheel turns under it.
          const { color, radius, width } = model.calipers;
          const side = Math.sign(at[0]);
          const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.024, radius * 0.2, radius * 0.4), this.caliper(color));
          caliper.position.set(side * (width * 0.31 + 0.013), radius * 0.31, -radius * 0.26);
          caliper.rotation.x = -0.7;
          hub.add(caliper);
        }
      }
    }

    const [width, length] = model.shadow;
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2), this.shadow);
    contact.name = 'contact';
    contact.position.y = 0.05;
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(3.4, width * 1.7), 11).rotateX(-Math.PI / 2), this.pool);
    pool.name = 'pool';
    pool.position.set(0, 0.16, length / 2 + 4.6);
    road.add(contact, pool);

    for (const [x, y, z] of model.lamps) {
      const glare = new THREE.Sprite(this.glare);
      // Just proud of the lens, so the car's own nose and anything in front of it hide the flare as they should.
      glare.position.set(x, y, z + 0.03);
      glare.scale.setScalar(0.46);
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

  private caliper(color: string): THREE.Material {
    let material = this.calipers.get(color);
    if (!material) {
      material = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.2 });
      this.calipers.set(color, material);
    }
    return material;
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
  private readonly driver: THREE.Object3D | undefined;
  private readonly reverses: THREE.Mesh[] = [];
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
    this.driver = group.getObjectByName('driver');
    group.traverse((node) => {
      if (node.name === 'wheel') this.wheels.push(node);
      else if (node.name === 'turning') this.turning.push(node);
      else if (node instanceof THREE.Mesh) {
        if (node.name === 'tail') this.tails.push(node);
        else if (node.name === 'red') this.reds.push(node);
        else if (node.name === 'blue') this.blues.push(node);
        else if (node.name === 'reverse') this.reverses.push(node);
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
    const reverse = look.reversing ? factory.reverseOn : factory.reverseOff;
    for (const mesh of this.reverses) mesh.material = reverse;

    this.flame = damp(this.flame, look.boosting ? 1 : 0, 10, dt);
    this.boost.visible = this.flame > 0.05;
    if (this.boost.visible) this.boost.children.forEach((cone, i) => cone.scale.set(1, 1, this.flame * factory.flameReach * (0.75 + 0.25 * Math.sin(this.time * 47 + i * 2))));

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
    if (this.driver) this.driver.visible = look.rider;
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

/**
 * A road wheel: a tyre with rounded shoulders round a deep dark barrel, a steel brake disc inside it, and thin alloy spokes
 * on both faces, so one wheel serves either side of the car. Radius and width in metres.
 */
function carWheel(radius: number, width: number, rim: string, spokes = 10): GeoBatch {
  const w = new GeoBatch();
  const turned: Vec3 = [0, 0, Math.PI / 2];
  const half = width / 2;
  const profile = (
    [
      [0.66, -1],
      [0.9, -1],
      [0.975, -0.8],
      [1, -0.52],
      [1, 0.52],
      [0.975, 0.8],
      [0.9, 1],
      [0.66, 1],
    ] as const
  ).map(([r, x]) => new THREE.Vector2(r * radius, x * half));
  w.add('matte', new THREE.LatheGeometry(profile, 28), [0, 0, 0], RUBBER, turned);
  w.cylinder('matte', [radius * 0.67, radius * 0.67, width * 0.46], [0, 0, 0], '#0e0f11', 24, turned);
  w.cylinder('chrome', [radius * 0.52, radius * 0.52, width * 0.62], [0, 0, 0], '#6f7174', 26, turned);
  w.cylinder('matte', [radius * 0.2, radius * 0.2, width * 0.82], [0, 0, 0], '#26282c', 14, turned);
  for (const side of [-1, 1]) {
    const face = side * (half - 0.012);
    w.add('chrome', new THREE.TorusGeometry(radius * 0.665, radius * 0.032, 6, 30).rotateY(Math.PI / 2), [face, 0, 0], rim);
    for (let i = 0; i < spokes; i += 1) {
      // Spokes in pairs that lean towards each other: a Y from the hub to the rim.
      const lean = (i % 2 === 0 ? 1 : -1) * 0.17;
      const angle = ((Math.floor(i / 2) * 2 + 0.5) / spokes) * Math.PI * 2 + lean;
      const mid = radius * 0.4;
      w.add('chrome', new THREE.BoxGeometry(0.016, radius * 0.54, radius * 0.062), [face - side * 0.004, Math.cos(angle) * mid, Math.sin(angle) * mid], rim, [angle - lean * 0.55, 0, 0]);
    }
    w.cylinder('chrome', [radius * 0.15, radius * 0.13, 0.022], [face, 0, 0], rim, 14, turned);
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2;
      w.cylinder('matte', [0.011, 0.011, 0.012], [face + side * 0.008, Math.cos(angle) * radius * 0.095, Math.sin(angle) * radius * 0.095], '#101113', 6, turned);
    }
  }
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

/**
 * What stands behind the hole the shader cuts for each wheel: a dark tub between the wheels and a dark tunnel from it out to
 * the bodywork, so nobody ever looks through an arch into the hollow of the body.
 * @param innerM how far from the middle of the car the wheels' inner faces stand
 */
function arches(b: GeoBatch, halfWidth: number, radius: number, y: number, axles: readonly number[], innerM: number, squash = 1): void {
  const turned: Vec3 = [0, 0, Math.PI / 2];
  const tunnel = halfWidth - 0.012 - innerM;
  // Under a low bonnet the housing is flattened, so it never shows through the paint above it. (x is up until it is turned.)
  const low = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => geometry.scale(squash, 1, 1);
  for (const z of axles) {
    b.add('liner', low(new THREE.CylinderGeometry(radius, radius, innerM * 2, 24)), [0, y, z], LINER, turned);
    for (const s of [-1, 1]) b.add('liner', low(new THREE.CylinderGeometry(radius, radius, tunnel, 24, 1, true, 0, Math.PI)), [s * (innerM + tunnel / 2), y, z], LINER, turned);
  }
}

/** A lip of paint round the top of an arch: the flare every wing has, and the edge that hides the cut. */
function flares(b: GeoBatch, halfWidth: number, radius: number, y: number, axles: readonly number[], color = '#ffffff', part = 'paint'): void {
  for (const z of axles) {
    for (const s of [-1, 1]) {
      // Half a ring over the wheel, standing in the car's side.
      b.add(part, new THREE.TorusGeometry(radius + 0.012, 0.02, 6, 22, Math.PI).rotateY(Math.PI / 2).scale(0.75, 1, 1), [s * (halfWidth - 0.004), y, z], color);
    }
  }
}

function plates(b: GeoBatch, front: number, rear: number, y: number): void {
  for (const [z, s] of [[front, 1], [rear, -1]] as const) {
    b.box('matte', [0.46, 0.11, 0.016], [0, y, z], '#f7f7f2');
    b.box('matte', [0.045, 0.11, 0.018], [s * 0.21, y, z], '#2450a8');
  }
}

/** A tail pipe: polished outside, sooty inside. Nothing glows in it by day. */
function tailpipe(b: GeoBatch, [x, y, z]: Vec3, radius: number): void {
  b.cylinder('chrome', [radius, radius, 0.14], [x, y, z + 0.06], '#9aa0a5', 16, [Math.PI / 2, 0, 0]);
  b.cylinder('matte', [radius * 0.78, radius * 0.78, 0.012], [x, y, z - 0.013], '#060606', 14, [Math.PI / 2, 0, 0]);
}

interface CabinPlan {
  /** Base of the glass. */
  deck: number;
  /** Height of the driver's eyes: only head and shoulders stand above the deck. */
  eye: number;
  /** Driver's seat: x is their place across the car (the left, in Portugal), z where their hips are. */
  seat: readonly [x: number, z: number];
  /** Rear bench, if there is one. */
  bench?: number;
  halfWidth: number;
  /** Front of the dashboard. */
  dash: number;
  uniform: 'police' | 'guard' | 'driver';
}

/** Everything behind the glass: a dark deck, seats with headrests, a dashboard and wheel. Returns whoever drives. */
function cabin(b: GeoBatch, { deck, eye, seat: [x, z], bench, halfWidth, dash, uniform }: CabinPlan): GeoBatch {
  const floor = deck + 0.012;
  const back = bench ?? z;
  b.box('cabin', [halfWidth * 2, 0.024, dash - back + 0.75], [0, floor, (dash + back - 0.75) / 2 + 0.1], CABIN);
  b.add('cabin', loft([[dash + 0.1, halfWidth, floor, floor + 0.05], [dash - 0.12, halfWidth, floor, floor + 0.1], [dash - 0.3, halfWidth - 0.02, floor, floor + 0.07]], 8, 16), [0, 0, 0], '#0c0d0f');
  const seatTop = Math.max(floor + 0.06, eye - 0.13);
  for (const side of [1, -1]) {
    b.add('cabin', loft([[z - 0.14, 0.2, floor - 0.1, seatTop - 0.05], [z - 0.22, 0.2, floor - 0.1, seatTop], [z - 0.3, 0.18, floor - 0.1, seatTop - 0.03]], 5, 14), [side * x, 0, 0], '#1c1d21');
    b.add('cabin', ellipsoid(0.1, 0.08, 0.045, 12), [side * x, eye - 0.02, z - 0.25], '#1c1d21');
  }
  if (bench !== undefined) {
    const benchTop = Math.max(floor + 0.06, eye - 0.2);
    b.add('cabin', loft([[bench + 0.1, halfWidth - 0.06, floor - 0.1, benchTop - 0.05], [bench, halfWidth - 0.06, floor - 0.1, benchTop], [bench - 0.1, halfWidth - 0.08, floor - 0.1, benchTop - 0.03]], 6, 14), [0, 0, 0], '#1c1d21');
    for (const side of [1, -1]) b.add('cabin', ellipsoid(0.095, 0.07, 0.04, 10), [side * x, benchTop + 0.07, bench], '#1c1d21');
  }
  // Wheel and column
  const wheelAt: Vec3 = [x, Math.max(floor + 0.05, eye - 0.31), z + 0.42];
  b.add('cabin', new THREE.TorusGeometry(0.165, 0.016, 8, 22), wheelAt, '#0a0a0b', [-0.42, 0, 0]);
  b.beam('cabin', wheelAt, [x, floor, dash - 0.14], 0.035, '#0a0a0b');

  const cloth = uniform === 'police' ? '#1b2f5c' : uniform === 'guard' ? '#2b3138' : '#3a3f47';
  const skin = '#b98566';
  const d = new GeoBatch();
  const hips = eye - 0.64;
  d.add('cabin', loft([[z + 0.1, 0.19, hips, hips + 0.42], [z, 0.21, hips, hips + 0.47], [z - 0.12, 0.2, hips, hips + 0.46]], 3.2, 14), [x, 0, 0], cloth);
  d.add('cabin', capsule([x, hips + 0.45, z - 0.02], [x, hips + 0.52, z], 0.05, 8), [0, 0, 0], skin);
  d.add('cabin', ellipsoid(0.088, 0.108, 0.1, 14), [x, hips + 0.62, z + 0.01], skin);
  if (uniform === 'police') {
    // Peaked cap
    d.add('cabin', ellipsoid(0.098, 0.05, 0.105, 12), [x, hips + 0.7, z + 0.005], '#16254a');
    d.box('cabin', [0.15, 0.012, 0.08], [x, hips + 0.675, z + 0.11], '#0b0c0e');
  } else {
    d.add('cabin', ellipsoid(0.092, 0.07, 0.102, 12), [x, hips + 0.675, z - 0.012], uniform === 'guard' ? '#15171a' : '#2a211b');
  }
  for (const side of [-1, 1]) {
    const shoulder: Vec3 = [x + side * 0.19, hips + 0.4, z];
    const elbow: Vec3 = [x + side * 0.24, hips + 0.22, z + 0.16];
    const grip: Vec3 = [x + side * 0.13, wheelAt[1] + 0.06, wheelAt[2] - 0.03];
    d.add('cabin', capsule(shoulder, elbow, 0.05, 8), [0, 0, 0], cloth);
    d.add('cabin', capsule(elbow, grip, 0.042, 8), [0, 0, 0], cloth);
    d.add('cabin', ellipsoid(0.04, 0.04, 0.045, 8), grip, skin);
  }
  return d;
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
  b.cylinder('matte', [0.04, 0.04, 0.012], [-0.17, 0.5755, -0.868], '#060606', 12, [Math.PI / 2 + 0.25, 0, 0]);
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
  const RADIUS = 0.335;
  const WIDTH = 0.29;
  const AXLES = [1.36, -1.34] as const;
  const b = new GeoBatch();
  const body: Station[] = [
    [2.22, 0.62, 0.24, 0.38],
    [2.1, 0.84, 0.17, 0.5],
    [1.75, 0.94, 0.13, 0.64],
    [1.25, 0.97, 0.13, 0.745],
    [0.7, 0.95, 0.13, 0.76],
    [0, 0.94, 0.13, 0.78],
    [-0.6, 0.97, 0.13, 0.84],
    [-1.25, 1.01, 0.14, 0.9],
    [-1.8, 0.98, 0.2, 0.89],
    [-2.12, 0.9, 0.32, 0.84],
    [-2.2, 0.8, 0.4, 0.78],
  ];
  b.add('paint', loft(body, 4.2, 36), [0, 0, 0], white);
  // Front wings stand a little above the bonnet between them, over the tyres
  for (const s of [-1, 1]) b.add('paint', loft([[1.86, 0.05, 0.3, 0.52], [1.66, 0.135, 0.22, 0.705], [1.36, 0.16, 0.2, 0.752], [1.06, 0.14, 0.22, 0.76], [0.82, 0.05, 0.4, 0.74]], 3, 20), [s * 0.812, 0, 0], white);
  // Low canopy: tinted glass under a painted roof blade, with the cabin behind it
  b.add('glass', loft([[1.05, 0.62, 0.7, 0.74], [0.6, 0.7, 0.7, 0.95], [0.15, 0.69, 0.7, 1.11], [-0.35, 0.66, 0.7, 1.14], [-0.9, 0.58, 0.7, 1.05], [-1.55, 0.42, 0.7, 0.9]], 3.4), [0, 0, 0], white);
  b.add('paint', loft([[0.12, 0.46, 1.02, 1.125], [-0.35, 0.5, 1.02, 1.158], [-0.92, 0.44, 0.96, 1.075], [-1.55, 0.26, 0.8, 0.925]], 3.4), [0, 0, 0], white);
  for (const s of [-1, 1]) b.beam('paint', [s * 0.64, 0.76, 1.02], [s * 0.56, 1.1, 0.14], 0.05, white, 0.05);
  const driver = cabin(b, { deck: 0.77, eye: 1.0, seat: [0.34, -0.22], halfWidth: 0.56, dash: 0.62, uniform: 'driver' });
  // Twin racing stripe: the bonnet's own sections a few millimetres proud, so it lies on the paint instead of fighting it
  const stripe = loft([[2.2, 0.055, 0.3, 0.386], [2.1, 0.055, 0.4, 0.506], [1.75, 0.055, 0.5, 0.646], [1.25, 0.055, 0.6, 0.751], [0.98, 0.055, 0.62, 0.758]], 12, 12);
  for (const s of [-1, 1]) b.add('gloss', stripe.clone(), [s * 0.16, 0, 0], '#ebe7dc');
  stripe.dispose();
  // Black splitter, skirts and diffuser
  // The splitter follows the nose in plan: a lip a hand wide under it, not a plank across the front
  b.add('matte', loft([[2.275, 0.6, 0.112, 0.148], [2.2, 0.79, 0.112, 0.148], [1.92, 0.9, 0.112, 0.148]], 8, 12), [0, 0, 0], TRIM);
  b.box('matte', [1.0, 0.16, 0.05], [0, 0.27, 2.17], TRIM);
  for (const s of [-1, 1]) {
    b.box('matte', [0.06, 0.07, 1.5], [s * 0.95, 0.16, 0.0], TRIM);
    // Side intake let into the flank ahead of the rear wheel: a dark mouth a finger deep, flush with the door
    b.add('matte', new THREE.BoxGeometry(0.014, 0.2, 0.36), [s * 0.978, 0.5, -0.6], '#08090a', [0, s * -0.075, 0]);
    for (const dy of [-0.05, 0.02]) b.add('matte', new THREE.BoxGeometry(0.018, 0.012, 0.34), [s * 0.981, 0.5 + dy, -0.6], '#2a2c30', [0, s * -0.075, 0]);
    b.add('matte', new THREE.BoxGeometry(0.3, 0.12, 0.05), [s * 0.66, 0.3, 2.1], TRIM, [0, s * 0.35, 0]);
    // Lamp housings swept back over the wings: a dark bed, a blade of light and an amber tip
    b.add('matte', new THREE.BoxGeometry(0.4, 0.02, 0.17), [s * 0.63, 0.522, 1.93], '#0a0b0c', [0.35, s * 0.42, s * -0.1]);
    b.add('lamp', new THREE.BoxGeometry(0.3, 0.03, 0.07), [s * 0.6, 0.534, 1.95], white, [0.35, s * 0.42, s * -0.1]);
    b.add('amber', new THREE.BoxGeometry(0.07, 0.028, 0.06), [s * 0.79, 0.53, 1.84], white, [0.35, s * 0.42, s * -0.1]);
    // Mirrors on stalks, door shut lines
    b.beam('matte', [s * 0.84, 0.78, 0.72], [s * 1.0, 0.88, 0.68], 0.03, TRIM);
    b.add('paint', ellipsoid(0.1, 0.06, 0.05, 12), [s * 1.03, 0.9, 0.67], white);
    b.box('matte', [0.012, 0.44, 0.012], [s * 0.952, 0.48, 0.62], '#0c0d0f');
    b.box('matte', [0.012, 0.44, 0.012], [s * 0.966, 0.5, -0.28], '#0c0d0f');
    // Rear wing uprights
    b.beam('matte', [s * 0.6, 0.86, -1.9], [s * 0.6, 1.18, -2.02], 0.09, TRIM, 0.03);
    b.box('matte', [0.03, 0.17, 0.4], [s * 0.94, 1.2, -2.04], TRIM);
    // Reverse lamps under the light bar
    b.box('reverse', [0.16, 0.035, 0.03], [s * 0.52, 0.655, -2.203]);
  }
  for (let i = 0; i < 4; i += 1) b.box('matte', [0.62 - i * 0.05, 0.02, 0.07], [0, 0.955 - i * 0.02, -1.1 - i * 0.16], TRIM);
  b.add('paint', new THREE.BoxGeometry(1.86, 0.035, 0.34), [0, 1.2, -2.04], white, [0.12, 0, 0]);
  b.box('matte', [1.58, 0.075, 0.03], [0, 0.72, -2.195], '#0a0b0c');
  b.box('tail', [1.5, 0.038, 0.04], [0, 0.72, -2.2]);
  b.box('matte', [1.5, 0.2, 0.08], [0, 0.4, -2.18], TRIM);
  for (const x of [-0.45, -0.15, 0.15, 0.45]) b.box('matte', [0.025, 0.14, 0.3], [x, 0.24, -2.1], TRIM);
  for (const s of [-1, 1]) tailpipe(b, [s * 0.2, 0.46, -2.27], 0.072);
  plates(b, 2.225, -2.235, 0.31);
  arches(b, 0.965, 0.375, RADIUS + 0.01, AXLES, 0.5, 0.86);
  flares(b, 0.975, 0.375, RADIUS + 0.01, AXLES);
  return {
    body: b,
    driver,
    arches: [AXLES[0], AXLES[1], 0.375, RADIUS + 0.01],
    calipers: { color: '#c21f2a', radius: RADIUS, width: WIDTH },
    wheel: carWheel(RADIUS, WIDTH, '#b9bec4'),
    wheels: fourWheels(0.965 - 0.03 - WIDTH / 2, RADIUS, AXLES[0], AXLES[1]),
    lamps: [[0.62, 0.55, 1.99], [-0.62, 0.55, 1.99]],
    exhausts: [[0.2, 0.46, -2.3], [-0.2, 0.46, -2.3]],
    shadow: [2.8, 5.4],
  };
}

function sedan(livery: 'taxi' | 'police'): Model {
  const white = '#ffffff';
  const taxi = livery === 'taxi';
  const RADIUS = 0.335;
  const WIDTH = 0.23;
  const AXLES = [1.42, -1.38] as const;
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
  b.add('paint', loft(body, 5.5, 36), [0, 0, 0], white);
  // Greenhouse of tinted glass over the cabin, then a roof and pillars in the livery's colour
  b.add('glass', loft([[1.2, 0.72, 0.9, 0.94], [0.72, 0.75, 0.9, 1.18], [0.28, 0.72, 0.9, 1.4], [-0.35, 0.71, 0.9, 1.44], [-0.95, 0.7, 0.9, 1.4], [-1.42, 0.7, 0.9, 1.16], [-1.8, 0.68, 0.9, 0.98]], 5), [0, 0, 0], white);
  const driver = cabin(b, { deck: 0.93, eye: 1.24, seat: [0.36, -0.2], bench: -1.05, halfWidth: 0.64, dash: 0.74, uniform: taxi ? 'driver' : 'police' });
  const roof = taxi ? '#3f9c84' : '#eceff2';
  b.add('gloss', loft([[0.32, 0.6, 1.34, 1.42], [0.1, 0.665, 1.34, 1.462], [-0.4, 0.675, 1.34, 1.475], [-0.9, 0.655, 1.34, 1.44], [-1.05, 0.6, 1.32, 1.4]], 5), [0, 0, 0], roof);
  for (const s of [-1, 1]) {
    b.beam('gloss', [s * 0.735, 0.93, 1.12], [s * 0.635, 1.41, 0.3], 0.06, roof, 0.05);
    b.beam('gloss', [s * 0.75, 0.94, -0.28], [s * 0.665, 1.42, -0.28], 0.07, taxi ? TRIM : roof, 0.05);
    b.beam('gloss', [s * 0.73, 0.96, -1.62], [s * 0.64, 1.4, -1.02], 0.09, roof, 0.05);
    // Door gaps, handles, mirrors, sills
    for (const z of [0.92, -0.28, -0.98]) b.box('matte', [0.012, 0.58, 0.014], [s * 0.898, 0.6, z], taxi ? '#2c2f33' : '#7d838b');
    for (const z of [0.0, -0.86]) b.box('chrome', [0.03, 0.03, 0.16], [s * 0.91, 0.78, z], CHROME);
    b.add('paint', ellipsoid(0.1, 0.075, 0.06, 12), [s * 0.99, 0.99, 0.86], white);
    b.box('matte', [0.05, 0.08, 1.9], [s * 0.88, 0.22, 0.02], TRIM);
    // Headlamp: a dark bed let into the wing, two projectors and an amber corner
    b.add('matte', new THREE.BoxGeometry(0.4, 0.16, 0.06), [s * 0.61, 0.65, 2.17], '#0a0b0c', [0, s * 0.32, 0]);
    for (const dx of [-0.08, 0.07]) b.add('lamp', ellipsoid(0.058, 0.058, 0.03, 12), [s * (0.6 + dx), 0.655, 2.205 - (dx + 0.08) * 0.33]);
    b.add('amber', new THREE.BoxGeometry(0.07, 0.11, 0.05), [s * 0.79, 0.65, 2.115], white, [0, s * 0.32, 0]);
    // Tail cluster: brake lamp outboard, reverse lamp and amber inboard
    b.add('matte', new THREE.BoxGeometry(0.36, 0.19, 0.05), [s * 0.63, 0.74, -2.225], '#0a0b0c', [0, s * -0.25, 0]);
    b.add('tail', new THREE.BoxGeometry(0.19, 0.15, 0.05), [s * 0.7, 0.74, -2.232], white, [0, s * -0.25, 0]);
    b.add('reverse', new THREE.BoxGeometry(0.1, 0.07, 0.05), [s * 0.53, 0.705, -2.262], white, [0, s * -0.25, 0]);
    b.add('amber', new THREE.BoxGeometry(0.1, 0.06, 0.05), [s * 0.53, 0.778, -2.262], white, [0, s * -0.25, 0]);
  }
  b.box('matte', [0.84, 0.17, 0.05], [0, 0.6, 2.27], TRIM);
  for (const y of [0.56, 0.61, 0.66]) b.box('chrome', [0.8, 0.014, 0.02], [0, y, 2.297], CHROME);
  b.box('matte', [1.62, 0.1, 0.12], [0, 0.34, 2.24], TRIM);
  b.box('matte', [1.62, 0.12, 0.12], [0, 0.38, -2.26], TRIM);
  tailpipe(b, [-0.5, 0.27, -2.34], 0.04);
  plates(b, 2.312, -2.328, 0.42);

  if (taxi) {
    b.box('matte', [0.62, 0.05, 0.2], [0, 1.49, -0.12], TRIM);
    b.add('taxiSign', roofSign(), [0, 1.59, -0.12]);
    b.add('gloss', loft([[2.0, 0.881, 0.66, 0.69], [1.05, 0.906, 0.69, 0.72], [-1.2, 0.906, 0.7, 0.73], [-1.9, 0.89, 0.7, 0.73]], 9), [0, 0, 0], roof);
  } else {
    // Cobalt belt with the lettering on the doors, and the lightbar
    b.add('gloss', loft([[2.17, 0.852, 0.46, 0.7], [1.7, 0.899, 0.46, 0.7], [1.05, 0.909, 0.46, 0.7], [-1.2, 0.909, 0.46, 0.7], [-1.8, 0.899, 0.46, 0.7], [-2.17, 0.848, 0.46, 0.7]], 12), [0, 0, 0], '#14408f');
    for (const s of [-1, 1]) b.add('policia', new THREE.PlaneGeometry(0.98, 0.245), [s * 0.914, 0.58, 0.3], white, [0, (s * Math.PI) / 2, 0]);
    b.add('policiaHood', new THREE.PlaneGeometry(0.86, 0.215), [0, 0.905, 1.62], white, [-Math.PI / 2 + 0.11, 0, 0]);
    b.box('matte', [1.16, 0.045, 0.3], [0, 1.495, -0.25], '#24272c');
    b.box('red', [0.46, 0.11, 0.26], [-0.33, 1.57, -0.25]);
    b.box('blue', [0.46, 0.11, 0.26], [0.33, 1.57, -0.25]);
    b.box('chrome', [0.18, 0.1, 0.24], [0, 1.565, -0.25], CHROME);
    // Push bar and a spot lamp on the pillar: a car that works for its living
    for (const x of [-0.34, 0.34]) b.beam('matte', [x, 0.3, 2.36], [x, 0.78, 2.34], 0.05, '#15171a');
    b.beam('matte', [-0.4, 0.74, 2.35], [0.4, 0.74, 2.35], 0.05, '#15171a');
    b.beam('matte', [-0.4, 0.5, 2.36], [0.4, 0.5, 2.36], 0.04, '#15171a');
  }
  arches(b, 0.905, 0.385, RADIUS + 0.012, AXLES, 0.52);
  flares(b, 0.915, 0.385, RADIUS + 0.012, AXLES, taxi ? white : '#eceff2', taxi ? 'paint' : 'gloss');
  return {
    body: b,
    driver,
    arches: [AXLES[0], AXLES[1], 0.385, RADIUS + 0.012],
    calipers: { color: taxi ? '#3a3d42' : '#1c4fb0', radius: RADIUS, width: WIDTH },
    wheel: carWheel(RADIUS, WIDTH, taxi ? '#c4c8cc' : '#2b2d31', taxi ? 10 : 6),
    wheels: fourWheels(0.9 - 0.035 - WIDTH / 2, RADIUS, AXLES[0], AXLES[1]),
    lamps: [[0.6, 0.655, 2.22], [-0.6, 0.655, 2.22]],
    exhausts: [[-0.5, 0.27, -2.36]],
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
  b.add('glass', loft([[1.98, 0.82, 1.24, 1.3], [1.6, 0.86, 1.24, 1.94], [1.45, 0.88, 1.24, 2.04], [0.8, 0.9, 1.24, 2.08]], 9, 32), [0, 0, 0], white);
  const driver = cabin(b, { deck: 1.27, eye: 1.84, seat: [0.42, 0.98], halfWidth: 0.78, dash: 1.72, uniform: 'guard' });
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
    b.cylinder('matte', [0.15, 0.15, 0.05], [s * 0.68, 0.86, 2.755], '#0a0b0c', 18, [Math.PI / 2, 0, 0]);
    b.add('lamp', ellipsoid(0.115, 0.115, 0.045, 16), [s * 0.68, 0.86, 2.775]);
    b.box('amber', [0.1, 0.07, 0.04], [s * 0.9, 0.86, 2.78]);
    b.box('matte', [0.15, 0.5, 0.03], [s * 0.9, 0.84, -2.782], '#0a0b0c');
    b.box('tail', [0.12, 0.2, 0.04], [s * 0.9, 0.93, -2.79]);
    b.box('reverse', [0.12, 0.09, 0.04], [s * 0.9, 0.75, -2.79]);
    b.box('amber', [0.12, 0.07, 0.04], [s * 0.9, 0.655, -2.79]);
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
  b.box('beacon', [0.3, 0.09, 0.14], [0, 2.44, 0.6]);
  tailpipe(b, [0.6, 0.3, -2.86], 0.05);
  plates(b, 2.93, -2.96, 0.46);
  // The cab is narrower than the vault behind it.
  arches(b, 0.99, 0.5, 0.44, [1.86], 0.56);
  flares(b, 1.0, 0.5, 0.44, [1.86]);
  arches(b, 1.045, 0.5, 0.44, [-1.75], 0.56);
  flares(b, 1.055, 0.5, 0.44, [-1.75]);
  return {
    body: b,
    driver,
    arches: [1.86, -1.75, 0.5, 0.44],
    wheel: carWheel(0.425, 0.32, '#5d6369', 6),
    wheels: fourWheels(0.81, 0.425, 1.86, -1.75),
    lamps: [[0.68, 0.86, 2.8], [-0.68, 0.86, 2.8]],
    exhausts: [[0.6, 0.3, -2.9]],
    shadow: [3.3, 6.7],
  };
}

/** Dipped headlights on the road ahead: two soft lobes, bright by the bumper and gone ten metres on. Up the image is away. */
function beams(): THREE.Texture {
  return painted(96, 192, (ctx) => {
    ctx.clearRect(0, 0, 96, 192);
    ctx.globalCompositeOperation = 'lighter';
    for (const x of [34, 62]) {
      const lobe = ctx.createRadialGradient(x, 150, 2, x, 104, 104);
      lobe.addColorStop(0, 'rgba(255,255,255,0.62)');
      lobe.addColorStop(0.3, 'rgba(255,255,255,0.3)');
      lobe.addColorStop(0.7, 'rgba(255,255,255,0.08)');
      lobe.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lobe;
      ctx.fillRect(0, 0, 96, 192);
    }
    // Nothing right at the edges of the plane, or its outline would show.
    ctx.globalCompositeOperation = 'destination-in';
    const fade = ctx.createLinearGradient(0, 0, 0, 192);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(0.22, 'rgba(0,0,0,1)');
    fade.addColorStop(0.9, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 96, 192);
  });
}
