/** The six vehicles in Three.js. Each is modelled once; every one on the road shares its geometry and materials. */
import * as THREE from 'three';
import { shortShadowsOnly } from './atmosphere';
import { halo, paint as painted, sign } from './decals';
import { BODY } from './gait';
import { damp, type GeoScooterState } from './geoPhysics';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GeoBatch, capsule, disposeTree, ellipsoid, loft } from './geometry';
import type { VehicleId } from './types';
import { CarBody, SKIN, within, type Region } from './carBody';
import { patched } from './pbrMaterials';
import { finishOf, type PaintFinish } from './workshop';

type Vec3 = THREE.Vector3Tuple;

const CREAM = '#f6ecd6';
const CHROME = '#d6dade';
const RUBBER = '#1c1c1e';
const TRIM = '#16181b';
/** Car paint: a coloured, faintly metallic base under a mirror-smooth clear coat. */
/**
 * How a body is lacquered. Metallic is the factory's: flakes of aluminium under a deep clear coat, each catching the
 * light its own way. Matte has no clear coat at all. Pearl is a white that turns colour as the light moves round it.
 * `flake` is how far each flake leans from the panel it lies in.
 */
export const LACQUERS: Readonly<Record<PaintFinish, { roughness: number; metalness: number; clearcoat: number; clearcoatRoughness: number; flake: number; iridescence: number }>> = {
  metallic: { roughness: 0.32, metalness: 0.36, clearcoat: 1, clearcoatRoughness: 0.03, flake: 0.26, iridescence: 0 },
  matte: { roughness: 0.8, metalness: 0.1, clearcoat: 0, clearcoatRoughness: 0.6, flake: 0, iridescence: 0 },
  pearl: { roughness: 0.28, metalness: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, flake: 0.14, iridescence: 0.55 },
};
/** Flakes to the metre. They are drawn a few times life size, and fade out before they are smaller than a pixel. */
const FLAKES_PER_M = 300;
/** The hexagons of a grille, across their flats. Metres. */
const COMB_M = 0.026;
/** What is seen through a wheel arch behind the wheel. */
const LINER = '#060607';
const CABIN = '#131416';
/**
 * Everything on a car that is neither paint nor glass is one mesh. What each part is made of rides on its corners:
 * roughness, metalness, how brightly it glows by day, and how much more once the lamps are lit; then its colour, where
 * the part does not bring its own.
 */
export const FINISH: Readonly<Record<string, readonly [roughness: number, metalness: number, glow: number, lit: number, color?: string]>> = {
  matte: [0.72, 0, 0, 0],
  chrome: [0.2, 0.9, 0, 0],
  // A honeycomb: the shader draws the cells. Metalness above one is how it is told.
  grille: [0.5, 2, 0, 0],
  // The glass eye of a projector: dark and deep by day, the brightest thing on the car at night.
  lens: [0.05, 0.9, 0.03, 3.8, '#b9c5d3'],
  // Running lights are lit whenever the engine is.
  drl: [0.3, 0, 1.5, 1.6, '#f2f6ff'],
  // The smoked housing the tail's LEDs sit in.
  smoke: [0.06, 0.35, 0, 0, '#170809'],
  cabin: [0.86, 0, 0, 0],
  seam: [0.95, 0, 0, 0],
  liner: [1, 0, 0, 0, LINER],
  lamp: [0.3, 0, 0.16, 2.6, '#fff6df'],
  amber: [0.3, 0, 0.16, 0.5, '#e0851c'],
  beacon: [0.4, 0, 2.2, 0, '#ff9a2e'],
};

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
export interface Model {
  body: GeoBatch;
  /** Handlebars, forks and mudguard, around a raked pivot. */
  steering?: { batch: GeoBatch; pivot: Vec3; rake: number };
  wheel: GeoBatch;
  wheels: readonly WheelSpec[];
  /** Whoever sits behind the wheel, seen through the glass. */
  driver?: GeoBatch;
  /** Brake calipers behind the spokes: colour, and the wheel's radius and width. */
  calipers?: { color: string; radius: number; width: number };
  /** Headlights, for their glare after dark. */
  lamps: readonly Vec3[];
  exhausts: readonly Vec3[];
  /** The dark underneath. It shows past the sills, or a car in the shade of a house would seem to hover. */
  shadow: readonly [width: number, length: number];
}

/** Shared materials, blueprints and paint: one per scene. */
/**
 * The halo round a flashing bar. In daylight it is the lenses that are seen to flash, with no more than a blush round
 * them; after dark the whole bar blooms. 0 = day, 1 = night.
 */
export function sirenHalo(night: number): { red: number; blue: number } {
  const dark = Math.min(1, Math.max(0, night));
  return { red: 0.24 + dark * 0.61, blue: 0.28 + dark * 0.67 };
}

export class VehicleFactory {
  private readonly blueprints = new Map<string, THREE.Group>();
  private readonly paints = new Map<string, THREE.Material>();
  private readonly parts: Record<string, THREE.Material>;
  readonly tailOn = new THREE.MeshStandardMaterial({ color: '#d2281f', emissive: '#ff2a1c', emissiveIntensity: 3.4, roughness: 0.4 });
  readonly tailOff = new THREE.MeshStandardMaterial({ color: '#a81f1a', emissive: '#ff2a1c', emissiveIntensity: 0.25, roughness: 0.4 });
  readonly redOn = new THREE.MeshBasicMaterial({ color: '#ff2d3a', toneMapped: false });
  readonly redOff = new THREE.MeshStandardMaterial({ color: '#7d1620', roughness: 0.3 });
  readonly blueOn = new THREE.MeshBasicMaterial({ color: '#3f8bff', toneMapped: false });
  readonly blueOff = new THREE.MeshStandardMaterial({ color: '#17357f', roughness: 0.3 });
  readonly reverseOn = new THREE.MeshBasicMaterial({ color: '#f4f7ff', toneMapped: false });
  readonly reverseOff = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.25 });
  /** 0 by day, 1 with the lamps lit. */
  private readonly lampsOn = { value: 0 };
  private readonly trim = patched(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    key: 'car-trim',
    uniforms: { lampsOn: this.lampsOn },
    vertex: [
      ['#include <common>', '#include <common>\nattribute vec4 finish;\nvarying vec4 vFinish;\nvarying vec3 vOnBody;\nvarying vec3 vFacing;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;\nvOnBody = position;\nvFacing = normal;'],
    ],
    fragment: [
      ['#include <common>', '#include <common>\nvarying vec4 vFinish;\nvarying vec3 vOnBody;\nvarying vec3 vFacing;\nuniform float lampsOn;'],
      ['#include <color_fragment>', COMB_GLSL],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vFinish.x, 0.32, comb);'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y > 1.5 ? 0.0 : vFinish.y;'],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * (vFinish.z + vFinish.w * lampsOn);'],
    ],
  });
  private readonly glare = new THREE.SpriteMaterial({ map: halo(0.1), color: '#ffe9c8', transparent: true, opacity: 0, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending });
  private readonly shadow = new THREE.MeshBasicMaterial({ map: halo(0.8), color: '#000000', transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  private readonly pool = new THREE.MeshBasicMaterial({ map: beams(), color: '#ffdfae', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  private readonly flashes = {
    red: new THREE.SpriteMaterial({ map: halo(0.16), color: '#ff2436', transparent: true, opacity: sirenHalo(0).red, depthWrite: false, blending: THREE.AdditiveBlending }),
    blue: new THREE.SpriteMaterial({ map: halo(0.16), color: '#2f7bff', transparent: true, opacity: sirenHalo(0).blue, depthWrite: false, blending: THREE.AdditiveBlending }),
  };
  private readonly flame = new THREE.MeshBasicMaterial({ color: '#ffb35a', transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  /** How long the boost flame stands, of its full length. */
  flameReach = 0.5;
  private readonly calipers = new Map<string, THREE.Material>();

  /** @param detail how finely the bodies are drawn: 1 on a desktop, less on a phone */
  constructor(private readonly detail = 1) {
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
      paint: lacquer('#ffffff'),
      // A second colour of the same lacquer: it is fused with the paint and keeps its own tint.
      gloss: this.trim,
      // Tinted: the cabin and whoever is in it show as shapes behind the reflections.
      glass: new THREE.MeshPhysicalMaterial({ color: '#0a1013', roughness: 0.03, metalness: 0, ior: 1.9, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.74, envMapIntensity: 1.25 }),
      ...Object.fromEntries(Object.keys(FINISH).map((key) => [key, this.trim])),
      reverse: this.reverseOff,
      tail: this.tailOff,
      red: this.redOff,
      blue: this.blueOff,
      taxiSign: new THREE.MeshBasicMaterial({ map: sign('TAXI', { ink: '#15171a', ground: '#fff1c4', font: "900 96px 'Plus Jakarta Sans', Arial, sans-serif" }), toneMapped: false }),
      nata: lettering('PASTÉIS DE NATA', '#1f4f9e', '#fbf4e2', "800 58px Georgia, 'Times New Roman', serif", true),
      policia: lettering('POLÍCIA', '#ffffff', '#1546a8'),
      policiaHood: lettering('POLÍCIA', '#1546a8', '#f4f6f8'),
      banco: lettering('BANCO DO DOURO', '#f0c65a', '#2f4038', "800 56px Georgia, 'Times New Roman', serif"),
      plate: lettering('48 · PV · 22', '#17181b', '#f7f7f2', "800 92px 'Plus Jakarta Sans', Arial, sans-serif"),
    };
  }

  /** @param fine the player's own machine, seen from a few metres; the traffic is drawn with half the faces */
  create(kind: VehicleId, paint: string, fine = false): VehicleMesh {
    const detail = fine ? this.detail : this.detail * 0.5;
    const key = `${kind}|${detail}`;
    let blueprint = this.blueprints.get(key);
    if (!blueprint) {
      blueprint = this.assemble(MODELS[kind](detail), detail);
      this.blueprints.set(key, blueprint);
    }
    const group = blueprint.clone(true);
    const material = this.painted(paint);
    group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node.name === 'paint') node.material = material;
      // The body throws the shadow. A car's wheels stand inside it, and its lamps, seats and lettering add nothing to it;
      // a motorbike is mostly frame and wheels, and they throw theirs.
      node.castShadow = node.name === 'paint' || (node.name === 'trim' && kind in SEATS);
      if (node.castShadow) shortShadowsOnly(node);
      node.receiveShadow = !(node.material as THREE.Material).transparent;
    });
    return new VehicleMesh(group, this, fine);
  }

  /** 0 = day, 1 = headlights on. */
  setNight(night: number): void {
    this.lampsOn.value = night;
    this.tailOff.emissiveIntensity = 0.25 + night * 0.9;
    this.glare.opacity = night * 0.9;
    this.pool.opacity = night * 0.5;
    // By day neither is there to draw.
    this.glare.visible = this.pool.visible = night > 0.01;
    // An afterburner is a tongue of fire after dark and a shimmer of heat at noon: never two bright spikes in daylight.
    this.flame.opacity = 0.16 + night * 0.69;
    this.flameReach = 0.5 + night * 0.5;
    ({ red: this.flashes.red.opacity, blue: this.flashes.blue.opacity } = sirenHalo(night));
  }

  dispose(): void {
    for (const blueprint of this.blueprints.values()) disposeTree(blueprint);
    const { red, blue } = this.flashes;
    for (const material of [...new Set(Object.values(this.parts)), ...this.paints.values(), ...this.calipers.values(), this.tailOn, this.tailOff, this.reverseOn, this.redOn, this.redOff, this.blueOn, this.blueOff, this.glare, this.shadow, this.pool, this.flame, red, blue]) {
      if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
      material.dispose();
    }
  }

  private painted(color: string): THREE.Material {
    let material = this.paints.get(color);
    if (!material) {
      material = lacquer(color, finishOf(color));
      this.paints.set(color, material);
    }
    return material;
  }

  /**
   * A batch as meshes, with all its lacquer fused into one and all its trim into another: a car is a handful of draws,
   * not one for every material it is made of.
   */
  private built(batch: GeoBatch): THREE.Group {
    const group = batch.build(this.parts);
    const fused: Record<'paint' | 'trim', THREE.BufferGeometry[]> = { paint: [], trim: [] };
    const tint = new THREE.Color();
    for (const mesh of [...group.children] as THREE.Mesh[]) {
      const finish = FINISH[mesh.name];
      if (!finish && mesh.name !== 'paint' && mesh.name !== 'gloss') continue;
      const { geometry } = mesh;
      const count = geometry.getAttribute('position').count;
      if (finish) {
        const [roughness, metalness, glow, lit, color] = finish;
        const data = new Float32Array(count * 4);
        for (let i = 0; i < count; i += 1) data.set([roughness, metalness, glow, lit], i * 4);
        geometry.setAttribute('finish', new THREE.BufferAttribute(data, 4));
        if (color) {
          const colors = geometry.getAttribute('color');
          tint.set(color);
          for (let i = 0; i < count; i += 1) colors.setXYZ(i, tint.r, tint.g, tint.b);
        }
        fused.trim.push(geometry);
      } else {
        geometry.setAttribute('own', new THREE.BufferAttribute(new Float32Array(count).fill(mesh.name === 'gloss' ? 1 : 0), 1));
        fused.paint.push(geometry);
      }
      group.remove(mesh);
    }
    for (const name of ['paint', 'trim'] as const) {
      const parts = fused[name];
      if (parts.length === 0) continue;
      const mesh = new THREE.Mesh(parts.length === 1 ? parts[0] : mergeGeometries(parts, false), name === 'paint' ? this.parts.paint : this.trim);
      if (parts.length > 1) for (const part of parts) part.dispose();
      mesh.name = name;
      group.add(mesh);
    }
    return group;
  }

  private assemble(model: Model, detail: number): THREE.Group {
    const group = new THREE.Group();
    const road = named('road');
    const chassis = named('chassis');
    // A car's body sways on its springs; its wheels stay on the road.
    const axles = named('axles');
    group.add(road, axles, chassis);
    const body = this.built(model.body);
    chassis.add(body);
    if (model.driver) {
      const driver = this.built(model.driver);
      driver.name = 'driver';
      chassis.add(driver);
    }

    const wheelGeometry = this.built(model.wheel);
    // A motorbike's wheels are half its shadow; a car's are hidden in the body's.
    if (!model.steering) for (const mesh of wheelGeometry.children) mesh.name = 'tyre';
    const front = named('steering');
    if (model.steering) {
      const { batch, pivot, rake } = model.steering;
      const column = new THREE.Group();
      column.position.set(...pivot);
      column.rotation.x = -rake;
      column.add(front);
      chassis.add(column);
      front.add(this.built(batch));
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
          if (detail < 1) continue;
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
    /** Drawn to be looked at closely. */
    readonly fine = false,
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
    this.chassis.position.y = state.hopHeight + (state.heaveM ?? 0) + Math.sin(state.distanceM * 7.3) * Math.min(speed / 17, 1) * 0.005;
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
    if (this.driver) this.driver.visible = look.rider;
  }
}

/**
 * The honeycomb of a grille, drawn in the plane the panel faces: black holes between bars of gloss plastic. Seen from
 * far enough that a cell is smaller than a pixel, it is the even grey of the two.
 */
const COMB_GLSL = /* glsl */ `
  #include <color_fragment>
  float comb = 0.0;
  if (vFinish.y > 1.5) {
    vec3 facing = abs(vFacing);
    vec2 onPanel = (facing.x > max(facing.y, facing.z) ? vOnBody.zy : facing.y > facing.z ? vOnBody.xz : vOnBody.xy) / ${COMB_M.toFixed(4)};
    vec2 pitch = vec2(1.0, 1.7320508);
    vec4 cell = floor(vec4(onPanel, onPanel - vec2(0.5, 1.0)) / pitch.xyxy) + 0.5;
    vec4 from = vec4(onPanel - cell.xy * pitch, onPanel - (cell.zw + 0.5) * pitch);
    vec2 inCell = abs(dot(from.xy, from.xy) < dot(from.zw, from.zw) ? from.xy : from.zw);
    float toEdge = max(inCell.x, dot(inCell, pitch * 0.5));
    float blur = fwidth(toEdge);
    comb = mix(smoothstep(0.35 - blur, 0.35 + blur, toEdge), 0.4, clamp(blur * 2.2, 0.0, 1.0));
    diffuseColor.rgb = mix(vec3(0.002), vec3(0.045), comb);
  }
`;

/** A flake's own lean, from the cell of the panel it lies in. */
const FLAKE_GLSL = /* glsl */ `
  #include <normal_fragment_maps>
  {
    vec3 flakeAt = vOnPanel * ${FLAKES_PER_M.toFixed(1)};
    float shown = clamp(1.5 - length(fwidth(flakeAt)) * 0.8, 0.0, 1.0) * uFlake;
    if (shown > 0.0) {
      vec3 seed = fract(floor(flakeAt) * vec3(0.1031, 0.1030, 0.0973));
      seed += dot(seed, seed.yxz + 33.33);
      normal = normalize(normal + (fract((seed.xxy + seed.yxx) * seed.zyx) - 0.5) * shown);
    }
  }
`;

/** Car paint in one colour. Parts fused into it in a colour of their own (a roof, a stripe) keep it. */
export function lacquer(color: string, finish: PaintFinish = 'metallic'): THREE.MeshPhysicalMaterial {
  const { flake, iridescence, ...surface } = LACQUERS[finish];
  return patched(new THREE.MeshPhysicalMaterial({ color, vertexColors: true, ...surface, ...(iridescence > 0 ? { iridescence, iridescenceIOR: 1.7 } : {}) }), {
    key: 'car-paint',
    // Under the clear coat only: the coat itself stays as smooth as glass, and the flakes glitter beneath it.
    uniforms: { uFlake: { value: flake } },
    vertex: [
      ['#include <common>', '#include <common>\nattribute float own;\nvarying float vOwn;\nvarying vec3 vOnPanel;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\nvOwn = own;\nvOnPanel = position;'],
    ],
    fragment: [
      ['#include <common>', '#include <common>\nvarying float vOwn;\nvarying vec3 vOnPanel;\nuniform float uFlake;'],
      ['#include <color_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), vOwn) * vColor;'],
      ['#include <normal_fragment_maps>', FLAKE_GLSL],
    ],
  });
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
function carWheel(radius: number, width: number, rim: string, spokes = 10, detail = 1): GeoBatch {
  const round = (n: number): number => Math.max(8, Math.round(n * Math.min(1, detail * 1.3)));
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
  w.add('matte', new THREE.LatheGeometry(profile, round(28)), [0, 0, 0], RUBBER, turned);
  w.cylinder('matte', [radius * 0.67, radius * 0.67, width * 0.46], [0, 0, 0], '#0e0f11', round(24), turned);
  w.cylinder('chrome', [radius * 0.52, radius * 0.52, width * 0.62], [0, 0, 0], '#6f7174', round(26), turned);
  w.cylinder('matte', [radius * 0.2, radius * 0.2, width * 0.82], [0, 0, 0], '#26282c', round(14), turned);
  for (const side of [-1, 1]) {
    const face = side * (half - 0.012);
    w.add('chrome', new THREE.TorusGeometry(radius * 0.665, radius * 0.032, detail < 0.5 ? 4 : 6, round(30)).rotateY(Math.PI / 2), [face, 0, 0], rim);
    for (let i = 0; i < spokes; i += 1) {
      // Spokes in pairs that lean towards each other: a Y from the hub to the rim.
      const lean = (i % 2 === 0 ? 1 : -1) * 0.17;
      const angle = ((Math.floor(i / 2) * 2 + 0.5) / spokes) * Math.PI * 2 + lean;
      const mid = radius * 0.4;
      w.add('chrome', new THREE.BoxGeometry(0.016, radius * 0.54, radius * 0.062), [face - side * 0.004, Math.cos(angle) * mid, Math.sin(angle) * mid], rim, [angle - lean * 0.55, 0, 0]);
    }
    w.cylinder('chrome', [radius * 0.15, radius * 0.13, 0.022], [face, 0, 0], rim, 14, turned);
    for (let i = 0; i < 5 && detail >= 0.5; i += 1) {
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
    // Round past the axle's height fore and aft, or daylight shows under the wing ahead of the tyre.
    for (const s of [-1, 1]) b.add('liner', low(new THREE.CylinderGeometry(radius + 0.004, radius + 0.004, tunnel, 28, 1, true, -0.5, Math.PI + 1)), [s * (innerM + tunnel / 2), y, z], LINER, turned);
  }
}

/** Portuguese plates front and rear: white, the blue band of the Union at the reader's left, two letters between two pairs of figures. */
function plates(b: GeoBatch, front: number, rear: number, y: number): void {
  for (const [z, s] of [[front, 1], [rear, -1]] as const) {
    b.box('matte', [0.46, 0.11, 0.016], [0, y, z], '#f7f7f2');
    b.box('matte', [0.045, 0.11, 0.018], [-s * 0.21, y, z], '#2450a8');
    b.add('plate', new THREE.PlaneGeometry(0.37, 0.0925), [s * 0.022, y, z + s * 0.0092], '#ffffff', [0, s > 0 ? 0 : Math.PI, 0]);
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

/** Each takes how finely to draw it: 1 for a desktop, less for a phone. */
export const MODELS: Record<VehicleId, (detail: number) => Model> = {
  scooter: vespa,
  supercar,
  taxi: (detail) => sedan('taxi', detail),
  superbike,
  armored: cashVan,
  police: (detail) => sedan('police', detail),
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
  b.add('smoke', ellipsoid(0.066, 0.05, 0.026, 12), [0, 0.6, -1.008]);
  // Three LED bars behind the smoked lens.
  for (const y of [0.578, 0.6, 0.622]) b.box('tail', [0.085 - Math.abs(y - 0.6) * 1.4, 0.012, 0.012], [0, y, -1.034]);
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
  // A projector in its middle, and a halo of running light round its rim.
  f.add('lens', ellipsoid(0.036, 0.036, 0.016, 12), local(0, 1.035, 0.652));
  f.add('drl', new THREE.TorusGeometry(0.067, 0.0055, 6, 24), local(0, 1.035, 0.648), '#ffffff', [0.2, 0, 0]);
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
  b.box('smoke', [0.13, 0.04, 0.028], [0, 0.92, -1.016]);
  // A row of LEDs under the point of the tail.
  for (const x of [-0.045, -0.015, 0.015, 0.045]) b.box('tail', [0.022, 0.018, 0.012], [x, 0.92, -1.034]);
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
    // The projector in each eye, and a brow of running light over it.
    f.add('lens', ellipsoid(0.017, 0.015, 0.012, 10), local(s * 0.058, 0.84, 0.786), '#ffffff', [0.3, s * 0.35, s * 0.2]);
    f.add('drl', ellipsoid(0.05, 0.0045, 0.008, 8), local(s * 0.064, 0.866, 0.766), '#ffffff', [0.3, s * 0.35, s * 0.2]);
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

// ------------------------------------------------------------------------------ what every car has cut into it

/** Round holes for the wheels, through the sides and the floor. */
function cutArches(skin: CarBody, axles: readonly number[], y: number, radius: number): void {
  skin.cut('paint', null, (x, py, z) => (Math.abs(x) < 0.42 ? -1 : radius - Math.min(...axles.map((axle) => Math.hypot(z - axle, py - y)))));
}

interface Glasshouse {
  /** Foot and head of the windscreen, head and foot of the rear one (null: no rear glass). */
  cowl: number;
  header: number;
  rear: readonly [header: number, deck: number] | null;
  /** How far forward and back the side glass runs, and the pillars that stand in it. */
  side: readonly [front: number, back: number];
  pillars: readonly number[];
}

/** Windows let into the skin, each in a dark rubber surround. */
function glaze(skin: CarBody, { cowl, header, rear, side: [front, back], pillars }: Glasshouse): void {
  const side: Region = (_x, y, z, part) => {
    if (part !== SKIN.cabin) return -1;
    const frame = skin.at(z);
    let d = Math.min(y - frame[5] - 0.035, frame[8] - 0.062 - y, front - z, z - back);
    for (const pillar of pillars) d = Math.min(d, Math.abs(z - pillar) - 0.042);
    return d;
  };
  const screen = (from: number, to: number): Region => (x, _y, z, part) => (part !== SKIN.top ? -1 : Math.min(from - z, z - to, skin.at(z)[9] - 0.05 - Math.abs(x)));
  for (const pane of [side, screen(cowl - 0.05, header + 0.035), ...(rear ? [screen(rear[0] - 0.035, rear[1] + 0.06)] : [])]) {
    skin.cut('paint', 'seam', (x, y, z, part) => pane(x, y, z, part) + 0.014, '#050506');
    skin.cut('seam', 'glass', pane);
  }
}

/** The gap round a door, a bonnet or a boot lid. */
const SIDES = (part: number): boolean => part === SKIN.side || part === SKIN.ledge;

function mirrors(b: GeoBatch, skin: CarBody, z: number, y: number, color: string): void {
  for (const s of [-1, 1]) {
    const x = skin.sideAt(z, y - 0.03);
    b.beam('matte', [s * (x - 0.01), y - 0.03, z + 0.03], [s * (x + 0.07), y, z], 0.03, TRIM);
    b.add('paint', ellipsoid(0.085, 0.058, 0.042, 12), [s * (x + 0.12), y + 0.012, z - 0.012], color);
    b.box('matte', [0.13, 0.085, 0.006], [s * (x + 0.12), y + 0.012, z - 0.045], '#1d2228');
  }
}

function supercar(detail: number): Model {
  const white = '#ffffff';
  const RADIUS = 0.335;
  const WIDTH = 0.29;
  const ARCH = 0.368;
  const AXLE_Y = RADIUS + 0.008;
  const AXLES = [1.36, -1.34] as const;
  const b = new GeoBatch();
  // A wedge: a nose a hand above the road, the cabin far forward, wide haunches over the engine.
  const skin = new CarBody(
    [
      [2.17, 0.2, 0.52, 0.64, 0.3, 0.4, 0.58, 0.58, 0.4, 0.54, 0.008],
      [2.06, 0.15, 0.78, 0.86, 0.32, 0.49, 0.81, 0.81, 0.49, 0.77, 0.018],
      [1.76, 0.13, 0.89, 0.948, 0.35, 0.6, 0.9, 0.9, 0.6, 0.86, 0.03],
      [1.36, 0.13, 0.92, 0.975, 0.4, 0.705, 0.93, 0.93, 0.705, 0.885, 0.035],
      [0.95, 0.13, 0.9, 0.955, 0.42, 0.745, 0.91, 0.83, 0.745, 0.8, 0.03],
      [0.1, 0.13, 0.9, 0.95, 0.42, 0.765, 0.91, 0.77, 1.1, 0.55, 0.045],
      [-0.45, 0.13, 0.91, 0.96, 0.44, 0.785, 0.92, 0.77, 1.115, 0.55, 0.045],
      [-1.0, 0.13, 0.94, 0.975, 0.48, 0.845, 0.94, 0.8, 0.99, 0.62, 0.03],
      [-1.6, 0.14, 0.94, 0.975, 0.5, 0.885, 0.94, 0.9, 0.9, 0.84, 0.018],
      [-2.0, 0.2, 0.9, 0.95, 0.5, 0.885, 0.9, 0.9, 0.885, 0.82, 0.014],
      [-2.17, 0.3, 0.78, 0.86, 0.52, 0.83, 0.8, 0.8, 0.83, 0.72, 0.008],
    ],
    { detail },
  );
  cutArches(skin, AXLES, AXLE_Y, ARCH);
  glaze(skin, { cowl: 0.95, header: 0.1, rear: [-0.5, -1.02], side: [0.84, -0.78], pillars: [] });
  // Slim lamps swept back over the wings: a dark bed, two projectors in bright rings, a blade of running light under
  // them and an amber tip.
  const FINE = { grain: 0.03 };
  const ROUND = { grain: 0.012 };
  const swept = (y: number, z: number): number => y - (2.0 - z) * 0.28;
  const lampAt = (x: number, y: number, z: number, x0: number, x1: number, inset: number): number => Math.min(z - 1.78, within(Math.abs(x), swept(y, z), x0, x1, 0.452 + inset, 0.566 - inset, 0.022));
  skin.cut('paint', 'matte', (x, y, z) => lampAt(x, y, z, 0.42, 0.88, 0), '#101214', { grain: 0.03 });
  for (const eye of [0.535, 0.652]) {
    const round = (x: number, y: number, z: number, radius: number): number => Math.min(z - 1.78, radius - Math.hypot(Math.abs(x) - eye, swept(y, z) - 0.523));
    skin.cut('matte', 'chrome', (x, y, z) => round(x, y, z, 0.041), '#d3d8dd', ROUND);
    skin.cut('chrome', 'lens', (x, y, z) => round(x, y, z, 0.031), '#ffffff', { ...ROUND, sink: 0.01 });
  }
  skin.cut('matte', 'drl', (x, y, z) => lampAt(x, y, z, 0.455, 0.86, 0) < 0 ? -1 : Math.min(0.0065 - Math.abs(swept(y, z) - 0.468), Math.abs(x) - 0.455, 0.86 - Math.abs(x)), '#ffffff', ROUND);
  skin.cut('matte', 'amber', (x, y, z) => Math.min(lampAt(x, y, z, 0.775, 0.862, 0.02), swept(y, z) - 0.5), '#ffffff', ROUND);
  // The mouth under the nose, and the intakes in the flanks ahead of the rear wheels: honeycomb, let into the body.
  skin.cut('paint', 'grille', (x, y, z) => Math.min(z - 1.95, within(x, y, -0.6, 0.6, 0.2, 0.33, 0.03)), '#08090a', { grain: 0.045, sink: 0.05 });
  skin.cut('paint', 'grille', (_x, y, z, part) => (part !== SKIN.side ? -1 : Math.min(within(z, y, -0.96, -0.5, 0.36, 0.66, 0.03), (z + 0.5) * -0.55 + 0.3 - Math.abs(y - 0.52))), '#08090a', { grain: 0.045, sink: 0.07 });
  // A smoked bar across the tail with its LEDs in a row, the reversing lamps under its ends, and the black diffuser.
  const LED_M = 0.092;
  skin.cut('paint', 'smoke', (x, y, z) => Math.min(-2.02 - z, within(x, y, -0.86, 0.86, 0.7, 0.776, 0.016)), '#ffffff', FINE);
  skin.cut('smoke', 'tail', (x, y, z) => Math.min(-2.02 - z, within(x, y, -0.83, 0.83, 0.722, 0.755, 0.006), (LED_M - 0.018) / 2 - Math.abs(((((x + LED_M / 2) % LED_M) + LED_M) % LED_M) - LED_M / 2)), '#ffffff', { grain: 0.014 });
  skin.cut('paint', 'reverse', (x, y, z) => Math.min(-2.02 - z, within(Math.abs(x), y, 0.5, 0.68, 0.655, 0.69, 0.008)), '#ffffff', FINE);
  skin.cut('paint', 'matte', (x, y, z) => Math.min(-2.0 - z, within(x, y, -0.78, 0.78, 0.2, 0.5, 0.04)), TRIM, { grain: 0.045, sink: 0.03 });
  // Bonnet, doors, engine cover.
  skin.seam('paint', (x, _y, z, part) => (part === SKIN.top && z > 1.0 && z < 1.95 ? Math.abs(x) - (skin.at(z)[9] - 0.05) : 1));
  skin.seam('paint', (x, _y, z, part) => (part === SKIN.top && Math.abs(x) < skin.at(z)[9] - 0.05 ? z - 1.95 : 1));
  for (const door of [0.66, -0.4]) skin.seam('paint', (_x, y, z, part) => (SIDES(part) && y > 0.2 ? z - door - (y - 0.45) * 0.12 : 1));
  skin.seam('paint', (_x, y, z, part) => (part === SKIN.side && z < 0.66 && z > -0.4 ? y - 0.2 : 1));
  skin.seam('paint', (x, _y, z, part) => (part === SKIN.top && Math.abs(x) < skin.at(z)[9] - 0.06 ? z + 1.62 : 1));
  // Twin racing stripes, of the paint itself.
  skin.cut('paint', 'gloss', (x, _y, z, part) => (part === SKIN.top && (z > 0.98 || z < -1.06) ? Math.min(Math.abs(x) - 0.08, 0.24 - Math.abs(x)) : -1), '#ebe7dc');
  skin.into(b);

  const driver = cabin(b, { deck: 0.77, eye: 1.0, seat: [0.34, -0.22], halfWidth: 0.56, dash: 0.62, uniform: 'driver' });
  mirrors(b, skin, 0.7, 0.86, white);
  // Splitter, skirts, and the wing on its two uprights.
  b.add('matte', loft([[2.25, 0.56, 0.112, 0.142], [2.14, 0.8, 0.112, 0.142], [1.9, 0.9, 0.112, 0.142]], 8, 12), [0, 0, 0], TRIM);
  for (const s of [-1, 1]) {
    b.box('matte', [0.05, 0.06, 1.5], [s * 0.94, 0.15, 0.0], TRIM);
    b.beam('matte', [s * 0.56, 0.88, -1.86], [s * 0.56, 1.13, -1.98], 0.08, TRIM, 0.026);
    b.box('matte', [0.026, 0.15, 0.36], [s * 0.9, 1.15, -2.0], TRIM);
    tailpipe(b, [s * 0.2, 0.42, -2.2], 0.068);
  }
  b.add('paint', new THREE.BoxGeometry(1.78, 0.03, 0.32), [0, 1.15, -2.0], white, [0.1, 0, 0]);
  for (const x of [-0.45, -0.15, 0.15, 0.45]) b.box('matte', [0.022, 0.13, 0.28], [x, 0.24, -2.06], TRIM);
  plates(b, 2.232, -2.226, 0.4);
  arches(b, 0.955, ARCH, AXLE_Y, AXLES, 0.5, 0.86);
  return {
    body: b,
    driver,
    calipers: { color: '#c21f2a', radius: RADIUS, width: WIDTH },
    wheel: carWheel(RADIUS, WIDTH, '#b9bec4', 10, detail),
    wheels: fourWheels(0.965 - 0.03 - WIDTH / 2, RADIUS, AXLES[0], AXLES[1]),
    lamps: [[0.6, 0.53, 2.02], [-0.6, 0.53, 2.02]],
    exhausts: [[0.2, 0.42, -2.26], [-0.2, 0.42, -2.26]],
    shadow: [2.8, 5.4],
  };
}

function sedan(livery: 'taxi' | 'police', detail: number): Model {
  const white = '#ffffff';
  const taxi = livery === 'taxi';
  const RADIUS = 0.335;
  const WIDTH = 0.23;
  const ARCH = 0.376;
  const AXLE_Y = RADIUS + 0.012;
  const AXLES = [1.42, -1.38] as const;
  const b = new GeoBatch();
  // A family saloon: bonnet at the hip, a tall glasshouse, the tail falling away in one line to a short boot.
  const skin = new CarBody(
    [
      [2.25, 0.3, 0.6, 0.7, 0.5, 0.7, 0.63, 0.63, 0.7, 0.6, 0.015],
      [2.14, 0.23, 0.74, 0.83, 0.5, 0.75, 0.77, 0.77, 0.75, 0.75, 0.035],
      [1.85, 0.19, 0.82, 0.893, 0.5, 0.83, 0.85, 0.85, 0.83, 0.83, 0.05],
      [1.42, 0.18, 0.84, 0.905, 0.52, 0.885, 0.865, 0.865, 0.885, 0.84, 0.055],
      [1.05, 0.18, 0.84, 0.905, 0.54, 0.925, 0.87, 0.81, 0.925, 0.79, 0.05],
      [0.25, 0.18, 0.84, 0.905, 0.56, 0.945, 0.875, 0.8, 1.4, 0.6, 0.06],
      [-0.4, 0.18, 0.84, 0.905, 0.57, 0.955, 0.875, 0.8, 1.415, 0.61, 0.06],
      [-1.05, 0.18, 0.84, 0.905, 0.58, 0.965, 0.87, 0.8, 1.385, 0.6, 0.055],
      [-1.75, 0.19, 0.83, 0.9, 0.6, 0.985, 0.86, 0.8, 1.0, 0.77, 0.04],
      [-2.05, 0.22, 0.8, 0.88, 0.6, 0.97, 0.84, 0.84, 0.97, 0.8, 0.035],
      [-2.2, 0.28, 0.72, 0.82, 0.6, 0.93, 0.76, 0.76, 0.93, 0.7, 0.03],
      [-2.25, 0.32, 0.62, 0.74, 0.62, 0.9, 0.68, 0.68, 0.9, 0.62, 0.02],
    ],
    { detail },
  );
  cutArches(skin, AXLES, AXLE_Y, ARCH);
  glaze(skin, { cowl: 1.05, header: 0.25, rear: [-1.05, -1.75], side: [0.94, -1.6], pillars: [-0.3] });
  const roof = taxi ? '#3f9c84' : '#eceff2';
  // Headlamps: a dark bed let into the wing, two projectors and an amber corner.
  const FINE = { grain: 0.03 };
  const lampAt = (x: number, y: number, z: number, inset: number): number => Math.min(z - 1.93, within(Math.abs(x), y, 0.38 + inset, 0.87 - inset, 0.585 + inset, 0.735 - inset, 0.04));
  const ROUND = { grain: 0.014 };
  skin.cut('paint', 'matte', (x, y, z) => lampAt(x, y, z, 0), '#15171a', { grain: 0.03 });
  for (const eye of [0.495, 0.628]) {
    const round = (x: number, y: number, z: number, radius: number): number => Math.min(z - 1.93, radius - Math.hypot(Math.abs(x) - eye, y - 0.676));
    skin.cut('matte', 'chrome', (x, y, z) => round(x, y, z, 0.056), '#cfd4d9', ROUND);
    skin.cut('chrome', 'lens', (x, y, z) => round(x, y, z, 0.044), '#ffffff', { ...ROUND, sink: 0.012 });
  }
  // The running light: a blade along the foot of the lamp.
  skin.cut('matte', 'drl', (x, y, z) => Math.min(z - 1.93, within(Math.abs(x), y, 0.41, 0.735, 0.594, 0.608, 0.004)), '#ffffff', ROUND);
  skin.cut('matte', 'amber', (x, y, z) => Math.min(lampAt(x, y, z, 0.022), Math.abs(x) - 0.745), '#ffffff', FINE);
  // Grille with bright bars, and the intake under the bumper.
  skin.cut('paint', 'matte', (x, y, z) => Math.min(z - 2.1, within(x, y, -0.33, 0.33, 0.585, 0.725, 0.025)), '#0b0c0e', { grain: 0.03, sink: 0.035 });
  skin.cut('matte', 'chrome', (x, y, z) => (z > 2.1 && Math.abs(x) < 0.3 && y > 0.6 && y < 0.714 ? 0.007 - Math.abs(((y - 0.6) % 0.038) - 0.019) : -1), CHROME, { grain: 0.012 });
  skin.cut('paint', 'grille', (x, y, z) => Math.min(z - 2.0, within(x, y, -0.62, 0.62, 0.3, 0.43, 0.035)), '#08090a', { grain: 0.045, sink: 0.05 });
  // Tail lamps wrapped round the corners, behind smoked glass: three bars of brake light outboard, reverse lamp and
  // amber inboard.
  skin.cut('paint', 'smoke', (x, y, z) => Math.min(-1.98 - z, within(Math.abs(x), y, 0.4, 0.9, 0.735, 0.895, 0.03)), '#ffffff', FINE);
  skin.cut('smoke', 'tail', (x, y, z) => Math.min(-1.98 - z, within(Math.abs(x), y, 0.59, 0.885, 0.75, 0.882, 0.008), 0.0135 - Math.abs(((y - 0.752) % 0.043) - 0.0215)), '#ffffff', { grain: 0.014 });
  skin.cut('smoke', 'reverse', (x, y, z) => Math.min(-1.98 - z, within(Math.abs(x), y, 0.43, 0.56, 0.75, 0.81, 0.012)), '#ffffff', FINE);
  skin.cut('smoke', 'amber', (x, y, z) => Math.min(-1.98 - z, within(Math.abs(x), y, 0.43, 0.56, 0.825, 0.88, 0.012)), '#ffffff', FINE);
  skin.cut('paint', 'matte', (x, y, z) => Math.min(-2.08 - z, within(x, y, -0.7, 0.7, 0.3, 0.42, 0.04)), TRIM, { grain: 0.045, sink: 0.03 });
  // Bonnet, four doors, sills, boot lid and the line of the bumpers.
  skin.seam('paint', (x, _y, z, part) => (part === SKIN.top && z > 1.1 && z < 2.08 ? Math.abs(x) - (skin.at(z)[9] - 0.035) : 1));
  skin.seam('paint', (x, _y, z, part) => (part === SKIN.top && Math.abs(x) < skin.at(z)[9] - 0.035 ? z - 2.08 : 1));
  for (const door of [0.98, -0.3, -0.99]) skin.seam('paint', (_x, y, z, part) => (SIDES(part) && y > 0.29 ? z - door : 1));
  skin.seam('paint', (_x, y, z, part) => (part === SKIN.side && z < 0.98 && z > -0.99 ? y - 0.29 : 1));
  skin.seam('paint', (x, _y, z, part) => (part === SKIN.top && Math.abs(x) < skin.at(z)[9] - 0.03 ? z + 1.8 : 1));
  skin.seam('paint', (_x, y, z) => (z < -2.0 ? y - 0.66 : 1));
  skin.seam('paint', (_x, y, z) => (z > 2.02 ? y - 0.5 : 1));
  // Roof and pillars in the livery's second colour.
  skin.cut('paint', 'gloss', (_x, _y, z, part) => (part >= SKIN.ledge && part <= SKIN.top ? Math.min(1.02 - z, z + 1.72) : -1), roof);
  if (!taxi) skin.cut('paint', 'gloss', (_x, y, _z, part) => (part === SKIN.side ? Math.min(y - 0.46, 0.7 - y) : -1), '#14408f');
  skin.into(b);

  const driver = cabin(b, { deck: 0.93, eye: 1.24, seat: [0.36, -0.2], bench: -1.05, halfWidth: 0.64, dash: 0.74, uniform: taxi ? 'driver' : 'police' });
  mirrors(b, skin, 0.9, 0.99, white);
  for (const s of [-1, 1]) {
    for (const z of [0.1, -0.84]) b.box('chrome', [0.022, 0.026, 0.15], [s * (skin.sideAt(z, 0.82) + 0.007), 0.82, z], CHROME);
    b.beam('matte', [s * 0.06, skin.topAt(1.0, 0.06) + 0.012, 1.0], [s * 0.6, skin.topAt(0.93, 0.6) + 0.016, 0.93], 0.014, '#0c0d0f');
  }
  tailpipe(b, [-0.5, 0.27, -2.3], 0.04);
  plates(b, 2.308, -2.3, 0.5);

  const top = skin.topAt(-0.2);
  if (taxi) {
    b.box('matte', [0.62, 0.04, 0.2], [0, top + 0.015, -0.2], TRIM);
    b.add('taxiSign', roofSign(), [0, top + 0.12, -0.2]);
  } else {
    // The lettering on the doors and the bonnet, and the lightbar.
    for (const s of [-1, 1]) b.add('policia', new THREE.PlaneGeometry(0.98, 0.245), [s * (skin.sideAt(0.3, 0.58) + 0.004), 0.58, 0.3], white, [0, (s * Math.PI) / 2, 0]);
    b.add('policiaHood', new THREE.PlaneGeometry(0.86, 0.215), [0, skin.topAt(1.6) + 0.004, 1.6], white, [-Math.PI / 2 + 0.12, 0, 0]);
    b.box('matte', [1.16, 0.045, 0.3], [0, top + 0.02, -0.25], '#24272c');
    b.box('red', [0.46, 0.11, 0.26], [-0.33, top + 0.095, -0.25]);
    b.box('blue', [0.46, 0.11, 0.26], [0.33, top + 0.095, -0.25]);
    b.box('chrome', [0.18, 0.1, 0.24], [0, top + 0.09, -0.25], CHROME);
    // Push bar: a car that works for its living.
    for (const x of [-0.34, 0.34]) b.beam('matte', [x, 0.3, 2.36], [x, 0.78, 2.34], 0.05, '#15171a');
    b.beam('matte', [-0.4, 0.74, 2.35], [0.4, 0.74, 2.35], 0.05, '#15171a');
    b.beam('matte', [-0.4, 0.5, 2.36], [0.4, 0.5, 2.36], 0.04, '#15171a');
  }
  arches(b, 0.895, ARCH, AXLE_Y, AXLES, 0.52);
  return {
    body: b,
    driver,
    calipers: { color: taxi ? '#3a3d42' : '#1c4fb0', radius: RADIUS, width: WIDTH },
    wheel: carWheel(RADIUS, WIDTH, taxi ? '#c4c8cc' : '#2b2d31', taxi ? 10 : 6, detail),
    wheels: fourWheels(0.9 - 0.035 - WIDTH / 2, RADIUS, AXLES[0], AXLES[1]),
    lamps: [[0.57, 0.66, 2.24], [-0.57, 0.66, 2.24]],
    exhausts: [[-0.5, 0.27, -2.36]],
    shadow: [2.95, 5.4],
  };
}

function cashVan(detail: number): Model {
  const white = '#ffffff';
  const gold = '#d9ab45';
  const steel = '#59636a';
  const AXLES = [1.86, -1.75] as const;
  const b = new GeoBatch();
  // An upright cab, and behind it the vault: a plain steel box, taller and wider.
  const cab = new CarBody(
    [
      [2.74, 0.46, 0.74, 0.84, 0.7, 1.0, 0.8, 0.8, 1.0, 0.76, 0.02],
      [2.6, 0.4, 0.9, 0.97, 0.75, 1.14, 0.94, 0.94, 1.14, 0.9, 0.03],
      [1.98, 0.38, 0.94, 0.99, 0.8, 1.25, 0.96, 0.9, 1.25, 0.88, 0.03],
      [1.5, 0.38, 0.95, 0.99, 0.8, 1.27, 0.96, 0.9, 2.02, 0.84, 0.05],
      [0.8, 0.38, 0.95, 0.99, 0.8, 1.27, 0.96, 0.9, 2.06, 0.86, 0.05],
    ],
    { detail, bulge: 0.04 },
  );
  cab.cut('paint', null, (x, y, z) => (Math.abs(x) < 0.42 ? -1 : 0.5 - Math.hypot(z - AXLES[0], y - 0.44)));
  glaze(cab, { cowl: 1.98, header: 1.5, rear: null, side: [1.84, 0.98], pillars: [] });
  cab.cut('paint', 'matte', (x, y, z) => Math.min(z - 2.5, within(x, y, -0.52, 0.52, 0.68, 0.98, 0.04)), '#0b0c0e', { grain: 0.045, sink: 0.04 });
  cab.cut('matte', 'chrome', (x, y, z) => (z > 2.5 && Math.abs(x) < 0.5 && y > 0.7 && y < 0.96 ? 0.009 - Math.abs(((y - 0.7) % 0.065) - 0.0325) : -1), steel, { grain: 0.016 });
  cab.cut('paint', 'chrome', (x, y, z) => Math.min(z - 2.45, within(Math.abs(x), y, 0.56, 0.92, 0.74, 0.97, 0.04)), '#7d8389', { grain: 0.032 });
  const eye = (x: number, y: number): number => Math.hypot(Math.abs(x) - 0.685, y - 0.855);
  cab.cut('chrome', 'drl', (x, y, z) => (z < 2.45 ? -1 : Math.min(0.104 - eye(x, y), eye(x, y) - 0.086)), '#ffffff', { grain: 0.016 });
  cab.cut('chrome', 'lamp', (x, y, z) => (z < 2.45 ? -1 : 0.08 - eye(x, y)), '#ffffff', { grain: 0.032 });
  cab.cut('lamp', 'lens', (x, y, z) => (z < 2.45 ? -1 : 0.042 - eye(x, y)), '#ffffff', { grain: 0.014, sink: 0.012 });
  cab.cut('chrome', 'amber', (x, y, z) => Math.min(z - 2.45, within(Math.abs(x), y, 0.81, 0.895, 0.78, 0.93, 0.015)), '#ffffff', { grain: 0.032 });
  cab.seam('paint', (_x, y, z, part) => (SIDES(part) && y > 0.5 ? z - 1.9 : 1));
  cab.seam('paint', (_x, y, z, part) => (SIDES(part) && y > 0.5 ? z - 0.92 : 1));
  cab.seam('paint', (x, _y, z, part) => (part === SKIN.top && Math.abs(x) < 0.86 && z > 2.0 ? z - 2.56 : 1));
  cab.into(b);
  const vault = new CarBody(
    [
      [0.84, 0.42, 1.0, 1.035, 0.9, 2.3, 1.03, 1.03, 2.3, 0.99, 0.075],
      [0.6, 0.4, 1.0, 1.04, 0.9, 2.31, 1.035, 1.035, 2.31, 0.995, 0.08],
      [-2.5, 0.4, 1.0, 1.04, 0.9, 2.31, 1.035, 1.035, 2.31, 0.995, 0.08],
      [-2.74, 0.44, 0.99, 1.03, 0.9, 2.29, 1.025, 1.025, 2.29, 0.985, 0.07],
    ],
    { detail: detail * 0.6, bulge: 0.03 },
  );
  vault.cut('paint', null, (x, y, z) => (Math.abs(x) < 0.42 ? -1 : 0.5 - Math.hypot(z - AXLES[1], y - 0.44)));
  // Panels riveted to a frame: the seams of the plates, and the two doors at the back.
  for (const z of [-0.3, -1.45]) vault.seam('paint', (_x, y, pz, part) => (part === SKIN.side && y > 0.5 ? pz - z : 1), 0.009);
  vault.seam('paint', (x, y, z) => (z < -2.7 && y > 0.6 && y < 2.2 ? Math.abs(x) - 0.004 : 1), 0.012);
  vault.into(b);

  const driver = cabin(b, { deck: 1.27, eye: 1.84, seat: [0.42, 0.98], halfWidth: 0.78, dash: 1.72, uniform: 'guard' });
  for (const s of [-1, 1]) {
    // Gold coachlines, gun ports, rivets, lettering.
    for (const y of [0.98, 2.14]) b.box('gloss', [0.012, 0.045, 3.4], [s * 1.04, y, -0.95], gold);
    b.add('banco', new THREE.PlaneGeometry(2.3, 0.575), [s * 1.044, 1.5, -0.95], white, [0, (s * Math.PI) / 2, 0]);
    b.box('chrome', [0.03, 0.16, 0.26], [s * 1.04, 1.86, 0.42], steel);
    b.box('matte', [0.034, 0.05, 0.14], [s * 1.04, 1.86, 0.42], '#0c0d0f');
    for (let i = 0; i < 9; i += 1) for (const y of [0.62, 2.24]) b.add('chrome', ellipsoid(0.018, 0.018, 0.018, 6), [s * 1.036, y, 0.62 - i * 0.4], steel);
    b.box('matte', [0.1, 0.05, 1.0], [s * 0.98, 0.42, 1.3], TRIM);
    b.beam('matte', [s * 0.95, 1.4, 1.75], [s * 1.16, 1.5, 1.72], 0.035, TRIM);
    b.box('matte', [0.06, 0.3, 0.17], [s * 1.18, 1.56, 1.72], TRIM);
    b.box('matte', [0.15, 0.5, 0.03], [s * 0.9, 0.84, -2.772], '#0a0b0c');
    b.box('smoke', [0.14, 0.44, 0.03], [s * 0.9, 0.84, -2.776]);
    for (let k = 0; k < 4; k += 1) b.box('tail', [0.1, 0.034, 0.02], [s * 0.9, 0.862 + k * 0.045, -2.792]);
    b.box('reverse', [0.12, 0.09, 0.04], [s * 0.9, 0.75, -2.78]);
    b.box('amber', [0.12, 0.07, 0.04], [s * 0.9, 0.655, -2.78]);
    // Barred windows in the rear doors, and their locking bars.
    b.box('matte', [0.36, 0.2, 0.02], [s * 0.36, 1.86, -2.775], '#0c0d0f');
    for (const x of [0.26, 0.36, 0.46]) b.box('chrome', [0.022, 0.22, 0.03], [s * x, 1.86, -2.782], CHROME);
    b.cylinder('chrome', [0.022, 0.022, 1.3], [s * 0.1, 1.36, -2.79], CHROME, 8);
    b.box('chrome', [0.08, 0.1, 0.04], [s * 0.1, 1.3, -2.795], steel);
  }
  // Bumpers, bull bar and an amber beacon.
  b.box('chrome', [1.98, 0.22, 0.16], [0, 0.46, 2.76], steel);
  for (const x of [-0.5, 0.5]) b.beam('chrome', [x, 0.4, 2.87], [x, 1.1, 2.84], 0.055, '#2b2f34');
  b.beam('chrome', [-0.62, 1.08, 2.84], [0.62, 1.08, 2.84], 0.055, '#2b2f34');
  b.box('chrome', [2.02, 0.2, 0.18], [0, 0.44, -2.8], steel);
  b.box('beacon', [0.3, 0.09, 0.14], [0, 2.44, 0.6]);
  tailpipe(b, [0.6, 0.3, -2.82], 0.05);
  plates(b, 2.845, -2.9, 0.46);
  arches(b, 0.98, 0.5, 0.44, [AXLES[0]], 0.56);
  arches(b, 1.03, 0.5, 0.44, [AXLES[1]], 0.56);
  return {
    body: b,
    driver,
    wheel: carWheel(0.425, 0.32, '#5d6369', 6, detail),
    wheels: fourWheels(0.81, 0.425, AXLES[0], AXLES[1]),
    lamps: [[0.69, 0.86, 2.76], [-0.69, 0.86, 2.76]],
    exhausts: [[0.6, 0.3, -2.88]],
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
