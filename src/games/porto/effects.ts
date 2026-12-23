/** Tracers, sparks, electric arcs and the golden rings that mark a robbery. No textures, no blending tricks: they read against any street. */
import * as THREE from 'three';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from './geoPhysics';
import { HEISTS, type HeistTarget } from './heists';
import type { GearId, HeistId, LngLat } from './types';

const MAX_SPARKS = 260;
const MAX_TRACERS = 20;
const SPARK_GRAVITY = 14;

export type SparkStyle = 'metal' | 'scrape' | 'stone' | 'bark' | 'leaves' | 'splash' | 'dust' | 'emp' | 'cash';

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
  /** Metres around the origin it starts from. */
  spread?: number;
}

const SPARKS: Record<SparkStyle, SparkLook> = {
  metal: { colors: ['#ffd27a', '#fff3cf', '#ff9a3c'], count: 16, speed: 8, life: 0.45, size: 0.09 },
  scrape: { colors: ['#ffe2a0', '#ffb04a', '#fff6dc'], count: 5, speed: 6, life: 0.32, size: 0.06 },
  bark: { colors: ['#6e5a43', '#8a755b', '#4c3d2d'], count: 14, speed: 4.6, life: 0.8, size: 0.1, flake: true },
  leaves: { colors: ['#5d7a33', '#7c9440', '#476127', '#a08a3a'], count: 34, speed: 1.6, life: 2.6, size: 0.15, weight: 0.12, drag: 1.6, flake: true, spread: 1.9 },
  splash: { colors: ['#c8dfe4', '#eef8fa', '#9cc0c9'], count: 20, speed: 5.5, life: 0.7, size: 0.11 },
  dust: { colors: ['#b9ad9b', '#cfc4b2', '#a1968a'], count: 9, speed: 2.4, life: 0.7, size: 0.09, weight: 0.4, drag: 2.5, flake: true },
  stone: { colors: ['#e9dcc4', '#ffd9a0', '#c9b99c'], count: 8, speed: 5, life: 0.4, size: 0.1 },
  emp: { colors: ['#6ff0ff', '#3f9bff', '#ffd76a'], count: 26, speed: 9, life: 0.75, size: 0.13 },
  cash: { colors: ['#f5bd60', '#ffe6a8', '#22c4a8'], count: 34, speed: 7, life: 1.1, size: 0.14 },
};

const TRACERS: Partial<Record<GearId, { color: string; width: number; lengthM: number; speedMs: number }>> = {
  pistol: { color: '#ffd76a', width: 0.07, lengthM: 5, speedMs: 210 },
  smg: { color: '#ffe9b0', width: 0.05, lengthM: 3.4, speedMs: 230 },
  emp: { color: '#5cecff', width: 0.22, lengthM: 4.5, speedMs: 120 },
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
  private readonly sparkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), MAX_SPARKS);
  private readonly tracerMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), MAX_TRACERS);
  private readonly dummy = new THREE.Object3D();

  constructor() {
    for (const mesh of [this.sparkMesh, this.tracerMesh]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.setColorAt(0, new THREE.Color());
      this.group.add(mesh);
    }
  }

  get isIdle(): boolean {
    return this.sparks.length === 0 && this.tracers.length === 0 && this.rings.length === 0;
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
    const { colors, count, speed, life, size, weight = 1, drag = 0, flake = false, spread = 0 } = SPARKS[style];
    const origin = this.local(at, elevationM);
    for (let i = 0; i < Math.ceil(count * strength) && this.sparks.length < MAX_SPARKS; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const up = 0.25 + Math.random() * 0.9;
      const pace = speed * (0.35 + Math.random() * 0.75) * (0.6 + strength * 0.4);
      this.sparks.push({
        position: origin.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread * 2, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread * 2)),
        velocity: new THREE.Vector3(Math.cos(angle), up, Math.sin(angle)).multiplyScalar(pace),
        color: new THREE.Color(colors[i % colors.length]).multiplyScalar(flake ? this.daylight : 1),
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

/** One slowly turning golden ring per robbery, dull while its vault is being refilled. */
export class HeistBeacons {
  readonly group = new THREE.Group();
  private readonly gold = new THREE.MeshStandardMaterial({ color: '#f0b441', emissive: '#e39a1d', emissiveIntensity: 0.75, roughness: 0.3, metalness: 0.45 });
  private readonly spent = new THREE.MeshStandardMaterial({ color: '#6d6a62', roughness: 0.8 });
  private readonly beacons: { target: HeistTarget; group: THREE.Group; meshes: THREE.Mesh[]; groundM: number | null }[];
  private time = 0;

  constructor() {
    const ring = new THREE.TorusGeometry(2.6, 0.09, 8, 48);
    const inner = new THREE.TorusGeometry(2.05, 0.05, 8, 48);
    const coin = new THREE.CylinderGeometry(0.62, 0.62, 0.14, 28).rotateX(Math.PI / 2);
    this.beacons = HEISTS.map((target) => {
      const group = new THREE.Group();
      const meshes = [ring, inner, coin].map((geometry) => new THREE.Mesh(geometry, this.gold));
      group.add(...meshes);
      group.visible = false;
      this.group.add(group);
      return { target, group, meshes, groundM: null };
    });
  }

  /** @param groundAt terrain height */
  update(dt: number, focus: LngLat, isReady: (id: HeistId) => boolean, groundAt: (at: LngLat) => number | null): void {
    this.time += dt;
    for (const beacon of this.beacons) {
      const { target, group, meshes } = beacon;
      const east = (target.at[0] - focus[0]) * METERS_PER_DEG_LNG;
      const north = (target.at[1] - focus[1]) * METERS_PER_DEG_LAT;
      const near = Math.hypot(east, north) < 900;
      if (near) beacon.groundM = groundAt(target.at) ?? beacon.groundM;
      group.visible = near && beacon.groundM !== null;
      if (!group.visible) continue;
      const [ring, inner, coin] = meshes;
      const ready = isReady(target.id);
      for (const mesh of meshes) mesh.material = ready ? this.gold : this.spent;
      const lift = Math.sin(this.time * 1.6) * 0.12;
      ring!.position.y = 3;
      ring!.rotation.y = this.time * 0.7;
      inner!.position.y = 3;
      inner!.rotation.set(0.5, -this.time * 1.1, 0);
      coin!.position.y = 3 + lift;
      coin!.rotation.y = this.time * 1.7;
    }
  }

  place(position: (at: LngLat) => { x: number; y: number; z: number }): void {
    for (const { target, group, groundM } of this.beacons) {
      if (!group.visible) continue;
      const { x, y, z } = position(target.at);
      group.position.set(x, y + (groundM ?? 0), z);
    }
  }
}
