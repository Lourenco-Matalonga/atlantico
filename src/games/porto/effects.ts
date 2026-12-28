/** Tracers, sparks, smoke, muzzle flashes, the rubber left on the road, the marks where there is a vault to open and the way to a job. */
import * as THREE from 'three';
import { halo } from './decals';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from './geoPhysics';
import { HEISTS, type HeistTarget } from './heists';
import { patched } from './pbrMaterials';
import { RaceGates } from './raceGates';
import type { GearId, HeistId, LngLat } from './types';
import type { TrailMark } from './wayfinding';

const MAX_SPARKS = 260;
const MAX_TRACERS = 28;
const MAX_PUFFS = 150;
const SPARK_GRAVITY = 14;
/** A muzzle flash lights the street for this long. */
const FLASH_S = 0.07;

export type SmokeStyle = 'tyre' | 'engine' | 'dust' | 'spray' | 'foam';

/** How each kind of smoke leaves, hangs and thins. Sizes in metres, across. */
const SMOKE: Record<SmokeStyle, { color: string; count: number; life: number; from: number; to: number; rise: number; drift: number; alpha: number; /** Share of gravity it feels. */ weight?: number; /** Metres around the origin it starts from. */ spread?: number }> = {
  tyre: { color: '#d9d6d0', count: 1, life: 1.5, from: 0.55, to: 2.6, rise: 0.7, drift: 0.8, alpha: 0.42 },
  engine: { color: '#2b2a29', count: 1, life: 2.3, from: 0.5, to: 2.4, rise: 1.9, drift: 0.5, alpha: 0.6 },
  spray: { color: '#dfeaed', count: 16, life: 1, from: 0.3, to: 1.7, rise: 5.6, drift: 3.6, alpha: 0.34, weight: 0.85, spread: 0.9 },
  foam: { color: '#d3e2e5', count: 4, life: 2.2, from: 0.5, to: 2, rise: 0.05, drift: 2.2, alpha: 0.3, spread: 0.8 },
  dust: { color: '#b3a590', count: 4, life: 1.15, from: 0.5, to: 1.9, rise: 0.5, drift: 1.4, alpha: 0.38 },
};

export type SparkStyle = 'metal' | 'scrape' | 'stone' | 'bark' | 'leaves' | 'splash' | 'dust' | 'emp' | 'cash' | 'backfire';

interface SparkLook {
  colors: readonly string[];
  count: number;
  speed: number;
  life: number;
  size: number;
  /** Share of gravity it feels, and how quickly the air stops it. */
  weight?: number;
  drag?: number;
  /** Flat and tumbling rather than drawn out along its path. */
  flake?: boolean;
  /** Lit by the day rather than glowing by itself. Flakes always are. */
  lit?: boolean;
  /** Metres around the origin it starts from. */
  spread?: number;
}

const SPARKS: Record<SparkStyle, SparkLook> = {
  metal: { colors: ['#ffd27a', '#fff3cf', '#ff9a3c'], count: 16, speed: 8, life: 0.45, size: 0.09 },
  scrape: { colors: ['#ffe2a0', '#ffb04a', '#fff6dc'], count: 5, speed: 6, life: 0.32, size: 0.06 },
  bark: { colors: ['#6e5a43', '#8a755b', '#4c3d2d'], count: 14, speed: 4.6, life: 0.8, size: 0.1, flake: true },
  leaves: { colors: ['#5d7a33', '#7c9440', '#476127', '#a08a3a'], count: 34, speed: 1.6, life: 2.6, size: 0.15, weight: 0.12, drag: 1.6, flake: true, spread: 1.9 },
  splash: { colors: ['#c8dfe4', '#eef8fa', '#9cc0c9'], count: 34, speed: 6, life: 0.85, size: 0.034, lit: true },
  dust: { colors: ['#b9ad9b', '#cfc4b2', '#a1968a'], count: 9, speed: 2.4, life: 0.7, size: 0.09, weight: 0.4, drag: 2.5, flake: true },
  stone: { colors: ['#e9dcc4', '#ffd9a0', '#c9b99c'], count: 8, speed: 5, life: 0.4, size: 0.1 },
  emp: { colors: ['#6ff0ff', '#3f9bff', '#ffd76a'], count: 26, speed: 9, life: 0.75, size: 0.13 },
  cash: { colors: ['#f5bd60', '#ffe6a8', '#22c4a8'], count: 34, speed: 7, life: 1.1, size: 0.14 },
  // A lick of flame at the tailpipe: blue at the root, orange where it tears off.
  backfire: { colors: ['#ffb45a', '#ff7a2a', '#8fc4ff', '#ffe2a8'], count: 9, speed: 2.6, life: 0.14, size: 0.12, weight: 0.05, spread: 0.06 },
};

/** A bullet is a streak a finger wide, seen for a frame or two; only the EMP bolt is something to look at. */
const TRACERS: Partial<Record<GearId, { color: string; width: number; lengthM: number; speedMs: number }>> = {
  pistol: { color: '#ffe2a6', width: 0.022, lengthM: 7, speedMs: 300 },
  smg: { color: '#ffedc4', width: 0.017, lengthM: 5.5, speedMs: 330 },
  emp: { color: '#5cecff', width: 0.15, lengthM: 4.5, speedMs: 130 },
};

interface Spark {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  color: THREE.Color;
  age: number;
  life: number;
  size: number;
  weight: number;
  drag: number;
  flake: boolean;
}

interface Puff {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  color: THREE.Color;
  age: number;
  life: number;
  from: number;
  to: number;
  alpha: number;
  spin: number;
  weight: number;
}

interface Tracer {
  from: THREE.Vector3;
  direction: THREE.Vector3;
  distanceM: number;
  travelledM: number;
  lengthM: number;
  speedMs: number;
  width: number;
  color: THREE.Color;
  emp: boolean;
}

/** Short-lived effects, in metres around an anchor that moves only when nothing is on screen. */
export class Effects {
  readonly group = new THREE.Group();
  anchor: LngLat = [0, 0];
  /** How much daylight falls on leaves and splinters, 0..1. Sparks glow by themselves. */
  daylight = 1;
  private readonly sparks: Spark[] = [];
  private readonly tracers: Tracer[] = [];
  private readonly rings: { mesh: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>; age: number }[] = [];
  private readonly puffs: Puff[] = [];
  private readonly sparkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), MAX_SPARKS);
  private readonly tracerMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), MAX_TRACERS);
  private readonly puffAlpha = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS), 1);
  private readonly puffMesh: THREE.InstancedMesh;
  /** The one light a shot throws on the walls. Always in the scene, so the first shot compiles nothing. */
  private readonly muzzle = new THREE.PointLight('#ffc37a', 0, 16, 1.8);
  private readonly muzzleGlow: THREE.Sprite;
  private flashS = 0;
  private flashPower = 0;
  /** The way to the job in hand. */
  readonly wayfinder = new Wayfinder();
  /** The gantries of a race, and the grids to start one from. */
  readonly gates = new RaceGates();
  /** Which way the camera faces, so smoke can face it. */
  readonly face = new THREE.Quaternion();
  private readonly dummy = new THREE.Object3D();

  constructor() {
    const soft = halo(0.5);
    const cloud = patched(new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }), {
      key: 'porto-smoke',
      uniforms: {},
      vertex: [
        ['#include <common>', '#include <common>\nattribute float puffAlpha; varying float vPuffAlpha;'],
        ['#include <begin_vertex>', '#include <begin_vertex>\nvPuffAlpha = puffAlpha;'],
      ],
      fragment: [
        ['#include <common>', '#include <common>\nvarying float vPuffAlpha;'],
        ['#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vPuffAlpha;'],
      ],
    });
    const card = new THREE.PlaneGeometry(1, 1);
    card.setAttribute('puffAlpha', this.puffAlpha);
    this.puffMesh = new THREE.InstancedMesh(card, cloud, MAX_PUFFS);
    this.puffMesh.renderOrder = 4;
    for (const mesh of [this.sparkMesh, this.tracerMesh, this.puffMesh]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.setColorAt(0, new THREE.Color());
      this.group.add(mesh);
    }
    this.muzzleGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(0.25), color: '#ffd9a0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.muzzleGlow.scale.setScalar(0.34);
    this.group.add(this.muzzle, this.muzzleGlow, this.wayfinder.group, this.gates.group);
  }

  get isIdle(): boolean {
    return this.sparks.length === 0 && this.tracers.length === 0 && this.rings.length === 0 && this.puffs.length === 0 && this.flashS <= 0;
  }

  /** The flash at the muzzle: a blink of light on whatever is near, and a spark of it to look at. */
  flash(at: LngLat, elevationM: number, color: string): void {
    this.reanchor(at);
    const position = this.local(at, elevationM);
    this.muzzle.position.copy(position);
    this.muzzle.color.set(color);
    this.muzzleGlow.position.copy(position);
    this.muzzleGlow.material.color.set(color);
    this.muzzleGlow.material.rotation = Math.random() * Math.PI;
    this.flashS = FLASH_S;
    // By day a flash is lost in the sun; at night it throws the whole doorway into relief.
    this.flashPower = 9 + (1 - this.daylight) * 60;
  }

  /** Smoke from tyres, a dying engine, or the dust a bullet knocks out of a wall. @param strength 0..1 */
  smoke(style: SmokeStyle, at: LngLat, elevationM: number, strength = 1): void {
    this.reanchor(at);
    const { color, count, life, from, to, rise, drift, alpha, weight = 0, spread = 0.2 } = SMOKE[style];
    const origin = this.local(at, elevationM);
    for (let i = 0; i < count && this.puffs.length < MAX_PUFFS; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const shade = (0.82 + Math.random() * 0.3) * (0.25 + 0.75 * this.daylight);
      this.puffs.push({
        position: origin.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread * 2, Math.random() * 0.15, (Math.random() - 0.5) * spread * 2)),
        velocity: new THREE.Vector3(Math.cos(angle) * drift * Math.random(), rise * (0.6 + Math.random() * 0.7), Math.sin(angle) * drift * Math.random()),
        color: new THREE.Color(color).multiplyScalar(shade),
        age: 0,
        life: life * (0.7 + Math.random() * 0.6),
        from: from * (0.8 + Math.random() * 0.4),
        to: to * (0.7 + Math.random() * 0.6) * (0.6 + 0.4 * strength),
        alpha: alpha * (0.45 + 0.55 * strength),
        spin: Math.random() * Math.PI * 2,
        weight,
      });
    }
  }

  /** @param fromM,toM metres above sea level */
  tracer(gear: GearId, from: LngLat, to: LngLat, fromM: number, toM: number): void {
    const style = TRACERS[gear];
    if (!style || this.tracers.length >= MAX_TRACERS) return;
    this.reanchor(from);
    const start = this.local(from, fromM);
    const direction = this.local(to, toM).sub(start);
    const distanceM = direction.length();
    this.tracers.push({ ...style, from: start, direction: direction.normalize(), distanceM, travelledM: 0, color: new THREE.Color(style.color), emp: gear === 'emp' });
  }

  burst(style: SparkStyle, at: LngLat, elevationM: number, strength = 1): void {
    this.reanchor(at);
    const { colors, count, speed, life, size, weight = 1, drag = 0, flake = false, lit = flake, spread = 0 } = SPARKS[style];
    const origin = this.local(at, elevationM);
    for (let i = 0; i < Math.ceil(count * strength) && this.sparks.length < MAX_SPARKS; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const up = 0.25 + Math.random() * 0.9;
      const pace = speed * (0.35 + Math.random() * 0.75) * (0.6 + strength * 0.4);
      this.sparks.push({
        position: origin.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread * 2, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread * 2)),
        velocity: new THREE.Vector3(Math.cos(angle), up, Math.sin(angle)).multiplyScalar(pace),
        color: new THREE.Color(colors[i % colors.length]).multiplyScalar(lit ? this.daylight : 1),
        age: 0,
        life: life * (0.6 + Math.random() * 0.6),
        size: size * (0.7 + Math.random() * 0.7),
        weight,
        drag,
        flake,
      });
    }
  }

  /** The shockwave of an EMP hit. */
  shockwave(at: LngLat, elevationM: number): void {
    this.reanchor(at);
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#6ff0ff', toneMapped: false }));
    mesh.position.copy(this.local(at, elevationM));
    this.group.add(mesh);
    this.rings.push({ mesh, age: 0 });
  }

  update(dt: number): void {
    const { dummy } = this;
    this.wayfinder.update(dt, (at, elevationM) => this.local(at, elevationM));
    this.gates.update(dt, (at, elevationM) => this.local(at, elevationM));
    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const spark = this.sparks[i]!;
      spark.age += dt;
      if (spark.age >= spark.life) {
        this.sparks.splice(i, 1);
        continue;
      }
      spark.velocity.y -= SPARK_GRAVITY * spark.weight * dt;
      spark.velocity.multiplyScalar(Math.exp(-spark.drag * dt));
      spark.position.addScaledVector(spark.velocity, dt);
    }
    this.sparks.forEach(({ position, velocity, color, age, life, size, flake }, i) => {
      dummy.position.copy(position);
      if (flake) {
        dummy.rotation.set(age * 5 + i, age * 3.4 + i * 2, age * 4.1);
        const left = size * Math.min(1, 3 * (1 - age / life));
        dummy.scale.set(left, left * 0.12, left * 0.7);
      } else {
        dummy.lookAt(dummy.position.clone().add(velocity));
        const left = size * (1 - age / life);
        dummy.scale.set(left * 0.6, left * 0.6, left * 3);
      }
      dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, dummy.matrix);
      this.sparkMesh.setColorAt(i, color);
    });
    flush(this.sparkMesh, this.sparks.length);

    for (let i = this.tracers.length - 1; i >= 0; i -= 1) {
      const tracer = this.tracers[i]!;
      tracer.travelledM += tracer.speedMs * dt;
      if (tracer.travelledM - tracer.lengthM > tracer.distanceM) this.tracers.splice(i, 1);
    }
    this.tracers.forEach(({ from, direction, distanceM, travelledM, lengthM, width, color, emp }, i) => {
      const head = Math.min(travelledM, distanceM);
      const tail = Math.max(0, travelledM - lengthM);
      dummy.position.copy(from).addScaledVector(direction, (head + tail) / 2);
      dummy.lookAt(dummy.position.clone().add(direction));
      const wide = emp ? width * (0.7 + Math.random() * 0.8) : width;
      dummy.scale.set(wide, wide, Math.max(0.2, head - tail));
      dummy.updateMatrix();
      this.tracerMesh.setMatrixAt(i, dummy.matrix);
      this.tracerMesh.setColorAt(i, color);
    });
    flush(this.tracerMesh, this.tracers.length);

    for (let i = this.puffs.length - 1; i >= 0; i -= 1) {
      const puff = this.puffs[i]!;
      puff.age += dt;
      if (puff.age >= puff.life) {
        this.puffs.splice(i, 1);
        continue;
      }
      puff.velocity.y -= SPARK_GRAVITY * puff.weight * dt;
      puff.velocity.multiplyScalar(Math.exp(-1.1 * dt));
      puff.position.addScaledVector(puff.velocity, dt);
    }
    this.puffs.forEach(({ position, color, age, life, from, to, alpha, spin }, i) => {
      const t = age / life;
      dummy.position.copy(position);
      dummy.quaternion.copy(this.face);
      dummy.rotateZ(spin + age * 0.4);
      dummy.scale.setScalar(from + (to - from) * Math.sqrt(t));
      dummy.updateMatrix();
      this.puffMesh.setMatrixAt(i, dummy.matrix);
      this.puffMesh.setColorAt(i, color);
      // In at once, out slowly.
      this.puffAlpha.setX(i, alpha * Math.min(1, t * 9) * (1 - t) ** 1.4);
    });
    this.puffAlpha.needsUpdate = true;
    flush(this.puffMesh, this.puffs.length);
    dummy.rotation.set(0, 0, 0);

    this.flashS = Math.max(0, this.flashS - dt);
    const lit = this.flashS / FLASH_S;
    this.muzzle.intensity = this.flashPower * lit;
    this.muzzleGlow.material.opacity = lit * 0.7;

    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const ring = this.rings[i]!;
      ring.age += dt;
      ring.mesh.scale.setScalar(0.6 + ring.age * 9);
      if (ring.age < 0.55) continue;
      this.group.remove(ring.mesh);
      ring.mesh.geometry.dispose();
      ring.mesh.material.dispose();
      this.rings.splice(i, 1);
    }
  }

  private reanchor(at: LngLat): void {
    if (this.isIdle) this.anchor = at;
  }

  private local([lng, lat]: LngLat, elevationM: number): THREE.Vector3 {
    return new THREE.Vector3((lng - this.anchor[0]) * METERS_PER_DEG_LNG, elevationM, -(lat - this.anchor[1]) * METERS_PER_DEG_LAT);
  }
}

function flush(mesh: THREE.InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/** Where the job is, and the marks on the road that lead there. */
export interface Guide {
  target: { at: LngLat; elevationM: number; distanceM: number } | null;
  trail: readonly (TrailMark & { elevationM: number })[];
}

const NO_GUIDE: Guide = { target: null, trail: [] };
const MAX_CHEVRONS = 12;
const COLUMN_M = 22;
/** The column gives way to whoever arrives, and never stands between the camera and them. */
const COLUMN_NEAR_M = 14;

/** A pool of light to stop in with a thin column over it, seen from streets away, and chevrons painted on the road on the way there. */
export class Wayfinder {
  readonly group = new THREE.Group();
  guide: Guide = NO_GUIDE;
  private readonly column: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly marks: THREE.InstancedMesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>;
  private readonly dummy = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private time = 0;

  constructor() {
    const color = '#ffc85c';
    const shaft = new THREE.CylinderGeometry(0.85, 0.85, COLUMN_M, 28, 1, true).translate(0, COLUMN_M / 2, 0);
    // Solid at the foot, gone at the top.
    const heights = shaft.getAttribute('position');
    const fade = new Float32Array(heights.count * 4);
    for (let i = 0; i < heights.count; i += 1) fade.set([1, 1, 1, heights.getY(i) > COLUMN_M / 2 ? 0 : 1], i * 4);
    shaft.setAttribute('color', new THREE.BufferAttribute(fade, 4));
    this.column = new THREE.Mesh(shaft, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    const flat = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12, toneMapped: false } as const;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(2.5, 2.9, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, ...flat }));
    const chevron = new THREE.Shape([
      [0, 0.95],
      [1.05, 0],
      [1.05, -0.5],
      [0, 0.42],
      [-1.05, -0.5],
      [-1.05, 0],
    ].map(([x, y]) => new THREE.Vector2(x, y)));
    this.marks = new THREE.InstancedMesh(new THREE.ShapeGeometry(chevron).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', opacity: 0.62, ...flat }), MAX_CHEVRONS);
    this.marks.setColorAt(0, this.tint);
    this.marks.frustumCulled = false;
    this.marks.count = 0;
    for (const mesh of [this.column, this.ring, this.marks]) {
      mesh.renderOrder = 2;
      this.group.add(mesh);
    }
    this.column.visible = this.ring.visible = false;
  }

  update(dt: number, place: (at: LngLat, elevationM: number) => THREE.Vector3): void {
    this.time += dt;
    const { target, trail } = this.guide;
    const { column, ring, marks, dummy, tint } = this;
    column.visible = ring.visible = target !== null;
    if (target) {
      const breath = 0.85 + 0.15 * Math.sin(this.time * 2.4);
      ring.position.copy(place(target.at, target.elevationM + 0.07));
      ring.material.opacity = 0.85 * breath;
      column.position.copy(place(target.at, target.elevationM));
      column.material.opacity = 0.5 * breath * Math.min(1, Math.max(0, (target.distanceM - COLUMN_NEAR_M) / 25));
      // Two streets away a thin column would be a hair.
      const wide = 1 + Math.min(3, target.distanceM / 160);
      column.scale.set(wide, 1, wide);
    }
    const count = Math.min(MAX_CHEVRONS, trail.length);
    for (let i = 0; i < count; i += 1) {
      const { at, elevationM, bearingDeg, aheadM } = trail[i]!;
      dummy.position.copy(place(at, elevationM + 0.06));
      dummy.rotation.y = (-bearingDeg * Math.PI) / 180;
      dummy.updateMatrix();
      marks.setMatrixAt(i, dummy.matrix);
      // A pulse of light runs along them, the way to go.
      const wave = 0.72 + 0.28 * Math.max(0, Math.sin(this.time * 4 - aheadM * 0.11));
      marks.setColorAt(i, tint.set('#ffc85c').multiplyScalar(wave));
    }
    flush(marks, count);
  }
}

/** What a vault's mark on the ground says about it. */
export type VaultState = 'ready' | 'silent' | 'spent';

const MARK_TINT: Record<VaultState, { color: string; ring: number; fill: number }> = {
  ready: { color: '#e9b04a', ring: 0.85, fill: 0.1 },
  // The alarm is out: come in.
  silent: { color: '#5fd6e6', ring: 0.9, fill: 0.12 },
  spent: { color: '#8b877e', ring: 0.28, fill: 0.03 },
};

/**
 * Where there is a vault to open: a ring let into the pavement at its door, a hand's breadth of light and nothing above it.
 * It is found by walking up to it, and it never stands between the camera and anything.
 */
export class HeistBeacons {
  readonly group = new THREE.Group();
  private readonly beacons: { target: HeistTarget; group: THREE.Group; ring: THREE.MeshBasicMaterial; fill: THREE.MeshBasicMaterial; groundM: number | null }[];
  private time = 0;

  constructor() {
    const ring = new THREE.RingGeometry(1.32, 1.46, 56).rotateX(-Math.PI / 2);
    const fill = new THREE.CircleGeometry(1.32, 40).rotateX(-Math.PI / 2);
    // Four ticks towards the middle, as on a safe's dial.
    const tick = new THREE.PlaneGeometry(0.07, 0.34).rotateX(-Math.PI / 2);
    const flat = (opacity: number): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10 });
    this.beacons = HEISTS.map((target) => {
      const group = new THREE.Group();
      const materials = { ring: flat(0.8), fill: flat(0.08) };
      group.add(new THREE.Mesh(fill, materials.fill), new THREE.Mesh(ring, materials.ring));
      for (let k = 0; k < 4; k += 1) {
        const mark = new THREE.Mesh(tick, materials.ring);
        mark.position.set(Math.sin((k * Math.PI) / 2) * 1.05, 0, Math.cos((k * Math.PI) / 2) * 1.05);
        mark.rotation.y = (k * Math.PI) / 2;
        group.add(mark);
      }
      for (const mesh of group.children) mesh.renderOrder = 2;
      group.visible = false;
      this.group.add(group);
      return { target, group, ...materials, groundM: null };
    });
  }

  /** @param groundAt terrain height */
  update(dt: number, focus: LngLat, stateOf: (id: HeistId) => VaultState, groundAt: (at: LngLat) => number | null, night: number): void {
    this.time += dt;
    for (const beacon of this.beacons) {
      const { target, group, ring, fill } = beacon;
      const east = (target.at[0] - focus[0]) * METERS_PER_DEG_LNG;
      const north = (target.at[1] - focus[1]) * METERS_PER_DEG_LAT;
      const near = Math.hypot(east, north) < 260;
      if (near) beacon.groundM = groundAt(target.at) ?? beacon.groundM;
      group.visible = near && beacon.groundM !== null;
      if (!group.visible) continue;
      const state = stateOf(target.id);
      const tint = MARK_TINT[state];
      // Breathing, not flashing; brighter after dark, when paint on a pavement would not be seen.
      const breath = state === 'spent' ? 1 : 0.78 + 0.22 * Math.sin(this.time * 2.1);
      ring.color.set(tint.color).multiplyScalar(0.8 + night * 1.5);
      fill.color.set(tint.color);
      ring.opacity = tint.ring * breath;
      fill.opacity = tint.fill * breath * (1 + night);
    }
  }

  place(position: (at: LngLat) => { x: number; y: number; z: number }): void {
    for (const { target, group, groundM } of this.beacons) {
      if (!group.visible) continue;
      const { x, y, z } = position(target.at);
      group.position.set(x, y + (groundM ?? 0) + 0.05, z);
    }
  }

  dispose(): void {
    for (const { ring, fill } of this.beacons) {
      ring.dispose();
      fill.dispose();
    }
  }
}

const MAX_MARKS = 1100;
const MARK_WIDTH_M = 0.2;
/** Further than this from the last point, a mark is a new one. */
const MARK_GAP_M = 2.6;
/** Rubber laid this far from where the first was laid starts a new sheet: floats are only so exact. */
const MARK_REACH_M = 1800;

/**
 * Rubber on the road: every sliding tyre draws a dark ribbon behind it, and the ribbons stay. The newest thousand
 * strokes are kept; the oldest give way.
 */
export class Skidmarks {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** Where the sheet's zero is. */
  origin: LngLat = [0, 0];
  private readonly positions = new Float32Array(MAX_MARKS * 12);
  private readonly shades = new Float32Array(MAX_MARKS * 16);
  private readonly tracks = new Map<number, { x: number; y: number; z: number; left: THREE.Vector3; right: THREE.Vector3; frame: number }>();
  private head = 0;
  private frame = 0;
  private empty = true;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.shades, 4).setUsage(THREE.DynamicDrawUsage));
    const index = new Uint16Array(MAX_MARKS * 6);
    for (let i = 0; i < MAX_MARKS; i += 1) index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    this.mesh = new THREE.Mesh(
      geometry,
      // Seen from either side: which way round a strip is wound depends on which way the tyre was going.
      new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  /** Call once per frame, before any `lay`: a tyre that laid nothing last frame has lifted. */
  step(): void {
    this.frame += 1;
    for (const [key, track] of this.tracks) if (track.frame < this.frame - 1) this.tracks.delete(key);
  }

  /**
   * One tyre, sliding, here. @param key one per wheel @param strength 0..1: how dark
   */
  lay(key: number, [lng, lat]: LngLat, elevationM: number, strength: number): void {
    if (this.empty || Math.hypot((lng - this.origin[0]) * METERS_PER_DEG_LNG, (lat - this.origin[1]) * METERS_PER_DEG_LAT) > MARK_REACH_M) {
      this.origin = [lng, lat];
      this.positions.fill(0);
      this.shades.fill(0);
      this.tracks.clear();
      this.head = 0;
      this.empty = false;
    }
    const x = (lng - this.origin[0]) * METERS_PER_DEG_LNG;
    const z = -(lat - this.origin[1]) * METERS_PER_DEG_LAT;
    const y = elevationM + 0.03;
    const last = this.tracks.get(key);
    const run = last ? Math.hypot(x - last.x, z - last.z) : 0;
    if (!last || run > MARK_GAP_M) {
      this.tracks.set(key, { x, y, z, left: new THREE.Vector3(x, y, z), right: new THREE.Vector3(x, y, z), frame: this.frame });
      return;
    }
    last.frame = this.frame;
    if (run < 0.22) return;
    // Across the direction the tyre went, which in a slide is not the way the car points.
    const [ax, az] = [(-(z - last.z) / run) * (MARK_WIDTH_M / 2), ((x - last.x) / run) * (MARK_WIDTH_M / 2)];
    const left = new THREE.Vector3(x + ax, y, z + az);
    const right = new THREE.Vector3(x - ax, y, z - az);
    const fresh = last.left.equals(last.right);
    const from = fresh ? [new THREE.Vector3(last.x + ax, last.y, last.z + az), new THREE.Vector3(last.x - ax, last.y, last.z - az)] : [last.left, last.right];
    const at = this.head * 12;
    [from[0]!, from[1]!, left, right].forEach((corner, i) => corner.toArray(this.positions, at + i * 3));
    const alpha = 0.22 + 0.5 * Math.min(1, strength);
    for (let i = 0; i < 4; i += 1) this.shades.set([0.035, 0.035, 0.04, i < 2 && fresh ? 0 : alpha], this.head * 16 + i * 4);
    this.head = (this.head + 1) % MAX_MARKS;
    Object.assign(last, { x, y, z, left, right });
    const { position, color } = this.mesh.geometry.attributes;
    position!.needsUpdate = true;
    color!.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
