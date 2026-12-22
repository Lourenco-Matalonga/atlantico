/** Everything in Porto that moves: metro, tram, cable cars, boats, people, gulls, beacons. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ResolvedQuality } from '../../shared/types';
import { CABLE_CAR } from './cityPlan';
import { GeoBatch, dissolveNearCamera, fromTriangles } from './geometry';
import { PORTO_LANDMARKS } from './landmarks';
import { createRng, range } from './random';
import { BRIDGE, PLAZAS, QUAY_HEIGHT, getRoad, sampleGroundHeight, sampleRideSurface } from './terrain';
import type { PortoTextures } from './textures';
import type { ColliderBox, PortoLandmarkId } from './types';
import { ribbon } from './worldGround';
import type { NightGlow } from './worldTown';

export interface LifeContext {
  dt: number;
  elapsed: number;
  rider: THREE.Vector3;
  /** True for the frame in which the horn sounded. */
  honk: boolean;
}

/** One animated system. `colliders` (if any) are mutated in place every frame. */
export interface LivingThing {
  object: THREE.Object3D;
  colliders?: ColliderBox[];
  glows?: NightGlow[];
  update(context: LifeContext): void;
}

function vertexPaint(): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ vertexColors: true });
}

function litWindows(glows: NightGlow[], strength = 1.1): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: '#31424e', emissive: '#ffdc9a', emissiveIntensity: 0 });
  glows.push({ material, strength });
  return material;
}

// ------------------------------------------------------------------ Metro Line D

export function createMetro(shadows: boolean): LivingThing {
  const glows: NightGlow[] = [];
  const b = new GeoBatch();
  const X = 3.4;
  const CAR = 9.6;
  for (let c = -1; c <= 1; c += 1) {
    const z = c * (CAR + 0.4);
    b.box('paint', [2.5, 0.5, CAR], [0, 0.55, z], '#2c3033');
    b.box('paint', [2.6, 1, CAR], [0, 1.25, z], '#f4c31c');
    b.box('paint', [2.5, 1.35, CAR - 0.1], [0, 2.35, z], '#eef0ee');
    b.box('paint', [2.35, 0.3, CAR - 0.4], [0, 3.15, z], '#c9cdd0');
    b.box('windows', [2.56, 0.95, CAR - 1], [0, 2.32, z]);
    for (const dz of [-2.4, 0, 2.4]) b.box('paint', [2.62, 1.9, 0.14], [0, 2, z + dz], '#eef0ee');
    b.box('paint', [1.4, 0.18, 1.9], [0, 3.4, z], '#8d9396');
  }
  for (const end of [-1, 1]) {
    const z = end * (CAR * 1.5 + 0.55);
    b.box('paint', [2.4, 1.7, 0.7], [0, 1.15, z], '#f4c31c');
    b.box('windows', [2.15, 1.15, 0.5], [0, 2.5, z - end * 0.05]);
    b.box('windows', [0.4, 0.2, 0.1], [0.75, 1.2, z + end * 0.36]);
    b.box('windows', [0.4, 0.2, 0.1], [-0.75, 1.2, z + end * 0.36]);
  }
  const train = b.build({ paint: vertexPaint(), windows: litWindows(glows) }, shadows);

  const object = new THREE.Group();
  object.add(train);
  // Rails, catenary masts and the contact wire
  const track = new GeoBatch();
  const mid = (BRIDGE.upperNorthZ + BRIDGE.upperSouthZ) / 2;
  const span = BRIDGE.upperSouthZ - BRIDGE.upperNorthZ;
  for (const dx of [-0.72, 0.72]) track.box('iron', [0.12, 0.07, span], [X + dx, BRIDGE.upperY + 0.08, mid], '#a9adad');
  track.box('iron', [0.04, 0.04, span], [X, BRIDGE.upperY + 5.2, mid], '#2a2f33');
  for (let z = -56; z <= 60; z += 23) {
    track.beam('iron', [6.75, BRIDGE.upperY, z], [6.75, BRIDGE.upperY + 5.8, z], 0.16, '#3d464c');
    track.beam('iron', [6.75, BRIDGE.upperY + 5.5, z], [X - 0.2, BRIDGE.upperY + 5.3, z], 0.09, '#3d464c');
  }
  object.add(track.build({ iron: vertexPaint() }, false));

  const REACH = 53;
  const DWELL = 7;
  const CRUISE = 17;
  const cycle = 2 * (CRUISE + DWELL);
  const collider: ColliderBox = {
    x: X,
    z: 0,
    halfX: 1.35,
    halfZ: 15.4,
    minY: BRIDGE.upperY - 1,
    maxY: BRIDGE.upperY + 3.4,
  };
  return {
    object,
    colliders: [collider],
    glows,
    update({ elapsed }) {
      const t = (elapsed + CRUISE * 0.35) % cycle;
      const leg = t < cycle / 2 ? t : t - cycle / 2;
      const u = Math.min(leg / CRUISE, 1);
      const eased = u * u * u * (u * (u * 6 - 15) + 10);
      const z = (t < cycle / 2 ? eased * 2 - 1 : 1 - eased * 2) * REACH + mid;
      train.position.set(X, BRIDGE.upperY + 0.05, z);
      collider.z = z;
    },
  };
}

// ----------------------------------------------------------------------- Tram 22

interface TrackPoint {
  x: number;
  y: number;
  z: number;
  s: number;
}

/** Loop: São Bento → Rua dos Clérigos → Carmelitas → Lello → Rua das Flores → São Bento. */
export function tramLoop(): TrackPoint[] {
  const raw = [
    ...getRoad('clerigos').points,
    ...[...getRoad('carmelitas').points].reverse().slice(1),
    ...[...getRoad('flores').points].reverse().slice(1, -1),
  ];
  let pts = raw.map((p) => ({ x: p.x, z: p.z }));
  for (let pass = 0; pass < 14; pass += 1) {
    pts = pts.map((p, i) => {
      const a = pts[(i + pts.length - 1) % pts.length]!;
      const b = pts[(i + 1) % pts.length]!;
      return { x: (a.x + p.x * 2 + b.x) / 4, z: (a.z + p.z * 2 + b.z) / 4 };
    });
  }
  let s = 0;
  const loop = pts.map((p, i) => {
    const q = pts[i - 1];
    if (q) s += Math.hypot(p.x - q.x, p.z - q.z);
    return { x: p.x, y: sampleGroundHeight(p.x, p.z), z: p.z, s };
  });
  const first = loop[0]!;
  const last = loop[loop.length - 1]!;
  loop.push({ ...first, s: last.s + Math.hypot(first.x - last.x, first.z - last.z) });
  return loop;
}

export function createTram(textures: PortoTextures, shadows: boolean): LivingThing {
  const loop = tramLoop();
  const length = loop[loop.length - 1]!.s;
  const at = (s: number): { x: number; y: number; z: number } => {
    const wrapped = ((s % length) + length) % length;
    let lo = 0;
    let hi = loop.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (loop[m]!.s <= wrapped) lo = m;
      else hi = m;
    }
    const a = loop[lo]!;
    const b = loop[hi]!;
    const t = (wrapped - a.s) / Math.max(b.s - a.s, 1e-4);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
  };

  const glows: NightGlow[] = [];
  const b = new GeoBatch();
  const yellow = '#e9b21f';
  const cream = '#f5ecd2';
  b.box('paint', [1.5, 0.45, 4], [0, 0.42, 0], '#2b2623');
  b.box('paint', [2.2, 1.05, 6.6], [0, 1.15, 0], yellow);
  b.box('paint', [2.24, 0.1, 6.7], [0, 1.7, 0], '#7a4a22');
  b.box('windows', [2.08, 0.95, 6.3], [0, 2.2, 0]);
  for (let z = -3.1; z <= 3.11; z += 1.03) b.box('paint', [2.2, 1.05, 0.13], [0, 2.2, z], cream);
  b.box('paint', [2.35, 0.2, 6.9], [0, 2.8, 0], cream);
  b.box('paint', [1.5, 0.3, 5.4], [0, 3, 0], yellow);
  b.beam('paint', [0, 3.1, 0.6], [0, 4.5, -2.2], 0.07, '#23272a');
  for (const end of [-1, 1]) {
    b.box('paint', [1.7, 0.95, 0.5], [0, 1.1, end * 3.4], yellow);
    b.add('windows', new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12).rotateX(Math.PI / 2), [0, 1.35, end * 3.7]);
    b.box('route', [1.1, 0.42, 0.08], [0, 2.95, end * 3.45], '#ffffff', end < 0 ? Math.PI : 0, 0.42);
  }
  const route = new THREE.MeshLambertMaterial({ map: textures.sign('22', '#fff2c8', '#1b2430', 2.6) });
  const body = b.build({ paint: vertexPaint(), windows: litWindows(glows), route }, shadows);
  // One box face shows the whole sign.
  body.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || node.name !== 'route') return;
    const uv = node.geometry.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, Math.min(uv.getX(i), 1) > 0.5 ? 1 : 0);
  });

  const object = new THREE.Group();
  object.add(body);
  const railMaterial = new THREE.MeshLambertMaterial({ color: '#4d5255' });
  for (const side of [-0.72, 0.72]) {
    object.add(new THREE.Mesh(ribbon(loop, 0.045, 0.19, side, 0.02), railMaterial));
  }

  const collider: ColliderBox = { x: 0, z: 0, halfX: 1.15, halfZ: 3.7, rotation: 0, minY: -10, maxY: 90 };
  let s = 0;
  let speed = 4;
  const look = new THREE.Vector3();
  return {
    object,
    colliders: [collider],
    glows,
    update({ dt, rider }) {
      const ahead = at(s + 6);
      const blocked = Math.hypot(rider.x - ahead.x, rider.z - ahead.z) < 4.6 && Math.abs(rider.y - ahead.y) < 5;
      speed += ((blocked ? 0 : 4.2) - speed) * Math.min(1, dt * (blocked ? 5 : 1.2));
      s = (s + speed * dt) % length;
      const front = at(s + 2.1);
      const rear = at(s - 2.1);
      body.position.set((front.x + rear.x) / 2, (front.y + rear.y) / 2 + 0.18, (front.z + rear.z) / 2);
      look.set(front.x, front.y + 0.18, front.z);
      body.lookAt(look);
      collider.x = body.position.x;
      collider.z = body.position.z;
      collider.rotation = Math.atan2(front.x - rear.x, front.z - rear.z);
      collider.minY = body.position.y - 1;
      collider.maxY = body.position.y + 3.2;
    },
  };
}

// ---------------------------------------------------------------- Teleférico de Gaia

export function createCableCar(shadows: boolean): LivingThing {
  const { base, pylon, top } = CABLE_CAR;
  const b = new GeoBatch();
  b.box('paint', [1.9, 1, 1.9], [0, -2.6, 0], '#e2e6e6');
  b.box('paint', [1.75, 1.1, 1.75], [0, -1.6, 0], '#35505f');
  b.box('paint', [1.95, 0.16, 1.95], [0, -1, 0], '#c8452f');
  b.beam('paint', [0, -1, 0], [0, 0.05, 0], 0.12, '#d6dadb');
  b.box('paint', [0.5, 0.16, 0.18], [0, 0.05, 0], '#4d5559');
  const COUNT = 8;
  const mesh = new THREE.InstancedMesh(b.merge('paint'), vertexPaint(), COUNT);
  mesh.castShadow = shadows;
  mesh.frustumCulled = false;
  const legA = Math.hypot(pylon.x - base.x, pylon.y - base.y, pylon.z - base.z);
  const legB = Math.hypot(top.x - pylon.x, top.y - pylon.y, top.z - pylon.z);
  const split = legA / (legA + legB);
  const dummy = new THREE.Object3D();
  return {
    object: mesh,
    update({ elapsed }) {
      for (let i = 0; i < COUNT; i += 1) {
        const phase = (elapsed / 70 + i / COUNT) % 1;
        const up = phase < 0.5;
        const u = up ? phase * 2 : 2 - phase * 2;
        const lane = up ? 1.7 : -1.7;
        const [a, c, t] = u < split ? [base, pylon, u / split] : [pylon, top, (u - split) / (1 - split)];
        dummy.position.set(a.x + (c.x - a.x) * t, a.y + (c.y - a.y) * t, a.z + (c.z - a.z) * t + lane);
        dummy.rotation.set(0.05 * Math.sin(elapsed * 1.3 + i), 0, 0.07 * Math.sin(elapsed * 0.9 + i * 2));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ----------------------------------------------------------------------- Barcos rabelos

function rabeloHull(): THREE.BufferGeometry {
  const N = 16;
  const rings: [number, number, number][][] = [];
  for (let i = 0; i <= N; i += 1) {
    const t = (i / N) * 2 - 1;
    const a = Math.abs(t);
    const beam = 1.45 * (1 - Math.pow(a, 2.4)) + 0.05;
    const keel = -0.35 + Math.pow(a, 3) * 1.25;
    const gunwale = 0.75 + Math.pow(a, 2.6) * 1.55;
    const z = t * 5.6;
    rings.push([
      [-beam, gunwale, z],
      [-beam * 0.72, keel + 0.15, z],
      [0, keel, z],
      [beam * 0.72, keel + 0.15, z],
      [beam, gunwale, z],
    ]);
  }
  const positions: number[] = [];
  const uvs: number[] = [];
  const quad = (p: number[], q: number[], r: number[], s: number[]): void => {
    for (const v of [p, q, r, p, r, s]) {
      positions.push(v[0]!, v[1]!, v[2]!);
      uvs.push(0, 0);
    }
  };
  for (let i = 0; i < N; i += 1) {
    for (let k = 0; k < 4; k += 1) {
      const [p, q, r, s] = [rings[i]![k]!, rings[i + 1]![k]!, rings[i + 1]![k + 1]!, rings[i]![k + 1]!];
      quad(p, q, r, s);
      quad(p, s, r, q); // inner face
    }
  }
  return fromTriangles(positions, uvs);
}

export function createBoats(textures: PortoTextures, shadows: boolean): LivingThing {
  const b = new GeoBatch();
  b.add('paint', rabeloHull(), [0, 0, 0], '#6b4326');
  b.box('paint', [2.3, 0.1, 7], [0, 0.25, 0], '#a87a4a');
  for (let row = 0; row < 4; row += 1) {
    for (const x of [-0.55, 0.55]) {
      b.cylinder('paint', [0.44, 0.44, 1], [x, 0.74, row * 1.1 - 0.4], '#8a5630', 10, [0, 0, Math.PI / 2]);
      for (const dx of [-0.3, 0.3]) b.cylinder('paint', [0.46, 0.46, 0.07], [x + dx, 0.74, row * 1.1 - 0.4], '#2e2a28', 10, [0, 0, Math.PI / 2]);
    }
  }
  b.cylinder('paint', [0.44, 0.44, 1], [0, 1.45, 0.7], '#8a5630', 10, [0, 0, Math.PI / 2]);
  b.beam('paint', [0, 0.2, -1.6], [0, 7.6, -1.6], 0.17, '#5a3d25');
  b.beam('paint', [-2.3, 6.9, -1.6], [2.3, 6.9, -1.6], 0.12, '#5a3d25');
  // Steering platform and the long stern oar
  b.box('paint', [1.7, 0.1, 1.4], [0, 1.9, -3.6], '#a87a4a');
  for (const x of [-0.75, 0.75]) b.beam('paint', [x, 0.2, -3.6], [x, 1.9, -3.6], 0.1, '#5a3d25');
  b.beam('paint', [0, 2.7, -3], [0, 0, -9], 0.13, '#8b6239');
  const hull = b.merge('paint');

  const sail = new THREE.PlaneGeometry(4.2, 4.4, 6, 4);
  const p = sail.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 1) {
    const u = p.getX(i) / 2.1;
    const v = p.getY(i) / 2.2;
    p.setZ(i, 0.75 * (1 - u * u) * (1 - v * v * 0.7));
  }
  sail.translate(0, 4.6, -1.5);
  sail.computeVertexNormals();
  // The back of the cloth gets its own faces so the lettering is never mirrored.
  const back = sail.clone();
  const uv = back.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, 1 - uv.getX(i));
  const order = Array.from(back.getIndex()?.array ?? []);
  back.setIndex(order.map((_, i) => order[i - (i % 3) + (2 - (i % 3))] ?? 0));
  back.computeVertexNormals();
  const cloths = mergeGeometries([sail, back], false);
  sail.dispose();
  back.dispose();

  const spots: [number, number, number, number][] = [
    // x, z, heading, sail index (-1 = furled)
    [-88, 37.4, Math.PI / 2, 0],
    [-68, 37.8, Math.PI / 2, 1],
    [-46, 37.2, Math.PI / 2, 2],
    [-27, 37.6, Math.PI / 2, -1],
    [24, 37.6, -Math.PI / 2, 0],
    [-62, -37.4, -Math.PI / 2, -1],
    [-24, -37.4, Math.PI / 2, 1],
    [46, -37.8, Math.PI / 2, 2],
    [-104, 6, Math.PI / 2, 0],
    [66, -4, -Math.PI / 2, 1],
  ];
  const wood = vertexPaint();
  const sails = ['PORTO', 'DOURO', 'RABELO'].map(
    (text) => new THREE.MeshLambertMaterial({ map: textures.sign(text, '#7c2a20', '#f3ead4', 1.05) }),
  );
  const object = new THREE.Group();
  const boats = spots.map(([x, z, heading, sailIndex]) => {
    const boat = new THREE.Group();
    const body = new THREE.Mesh(hull, wood);
    body.castShadow = shadows;
    body.receiveShadow = shadows;
    boat.add(body);
    const cloth = sails[sailIndex];
    if (cloth) {
      const mesh = new THREE.Mesh(cloths, cloth);
      mesh.castShadow = shadows;
      boat.add(mesh);
    }
    boat.position.set(x, 0, z);
    boat.rotation.y = heading;
    object.add(boat);
    return boat;
  });
  return {
    object,
    update({ elapsed }) {
      boats.forEach((boat, i) => {
        const spot = spots[i]!;
        const phase = i * 1.7;
        boat.position.y = 0.08 + 0.1 * Math.sin(elapsed * 0.9 + phase);
        boat.rotation.x = 0.02 * Math.sin(elapsed * 0.8 + phase);
        boat.rotation.z = 0.035 * Math.sin(elapsed * 1.1 + phase * 1.3);
        // The last two are under way.
        if (i >= spots.length - 2) {
          const drift = (elapsed * 1.6 * (spot[2] > 0 ? 1 : -1) + spot[0] + 230) % 460;
          boat.position.x = ((drift + 460) % 460) - 230;
          boat.position.z = spot[1] + 5 * Math.sin(elapsed * 0.05 + phase);
        }
      });
    },
  };
}

// ------------------------------------------------------------------------- Tripeiros

interface Walker {
  /** Straight stroll (x1 → x2 along z) or a circle around a plaza. */
  at: (t: number) => [number, number, number];
  pace: number;
  phase: number;
  scale: number;
  sideX: number;
  sideZ: number;
  wave: number;
}

export function createPedestrians(quality: ResolvedQuality): LivingThing {
  const rng = createRng(314);
  const walkers: Walker[] = [];
  const add = (at: Walker['at'], pace: number): void => {
    walkers.push({ at, pace, phase: rng() * 1000, scale: range(rng, 0.92, 1.08), sideX: 0, sideZ: 0, wave: 0 });
  };
  const stroll = (x1: number, x2: number, z: number): void => {
    const length = Math.abs(x2 - x1);
    add((t) => {
      const u = (t % (length * 2)) / length;
      const forward = u < 1;
      const x = x1 + (x2 - x1) * (forward ? u : 2 - u);
      return [x, z, (x2 > x1) === forward ? Math.PI / 2 : -Math.PI / 2];
    }, range(rng, 0.8, 1.5));
  };
  const n = (count: number): number => Math.max(1, Math.round(count * quality.particleScale));
  for (let i = 0; i < n(24); i += 1) {
    const x = range(rng, -120, -14);
    stroll(x, x + range(rng, 12, 40) * (x < -60 ? 1 : -1), rng() < 0.6 ? range(rng, -47, -44) : range(rng, -60, -57.5));
  }
  for (let i = 0; i < n(6); i += 1) stroll(range(rng, 14, 40), range(rng, 50, 90), range(rng, -47, -44));
  for (let i = 0; i < n(16); i += 1) stroll(range(rng, -110, -60), range(rng, -50, -14), rng() < 0.6 ? range(rng, 44, 47) : range(rng, 59, 61.5));
  for (const [id, count] of [
    ['se', 6],
    ['sao-bento', 7],
    ['clerigos', 6],
    ['lello', 5],
    ['serra', 7],
  ] as const) {
    const plaza = PLAZAS.find((candidate) => candidate.id === id);
    if (!plaza?.radius) continue;
    const reach = plaza.radius;
    for (let i = 0; i < n(count); i += 1) {
      const r = range(rng, reach * 0.55, reach * 0.88);
      const turn = rng() < 0.5 ? 1 : -1;
      add((t) => {
        const a = (t / r) * turn;
        return [plaza.x + Math.sin(a) * r, plaza.z + Math.cos(a) * r, a + (turn * Math.PI) / 2];
      }, range(rng, 0.6, 1.2));
    }
  }

  const bodyBatch = new GeoBatch();
  bodyBatch.cylinder('m', [0.17, 0.23, 0.62], [0, 1.12, 0], '#ffffff', 8);
  bodyBatch.add('m', new THREE.SphereGeometry(0.19, 8, 5), [0, 1.43, 0], '#ffffff', [0, 0, 0], [1.1, 0.5, 0.9]);
  const headBatch = new GeoBatch();
  headBatch.add('m', new THREE.SphereGeometry(0.135, 9, 7), [0, 1.66, 0], '#d9a47c');
  headBatch.add('m', new THREE.SphereGeometry(0.147, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.62), [0, 1.685, -0.022], '#3a261a', [-0.62, 0, 0]);
  headBatch.cylinder('m', [0.03, 0.03, 0.5], [0.24, 1.15, 0], '#d9a47c', 5, [0, 0, 0.12]);
  const legGeometry = new THREE.CylinderGeometry(0.08, 0.065, 0.84, 6).translate(0, -0.42, 0);
  const armGeometry = new THREE.CylinderGeometry(0.045, 0.04, 0.58, 5).translate(0, -0.29, 0);

  const count = walkers.length;
  const clothes = new THREE.InstancedMesh(bodyBatch.merge('m'), dissolveNearCamera(vertexPaint()), count);
  const heads = new THREE.InstancedMesh(headBatch.merge('m'), dissolveNearCamera(vertexPaint()), count);
  const legs = new THREE.InstancedMesh(legGeometry, dissolveNearCamera(new THREE.MeshLambertMaterial()), count * 2);
  const arms = new THREE.InstancedMesh(armGeometry, dissolveNearCamera(new THREE.MeshLambertMaterial()), count);
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    clothes.setColorAt(i, color.set(['#c4503a', '#2f5f97', '#e4b04a', '#f1ead9', '#3f7d63', '#7c4b86', '#d98a94'][Math.floor(rng() * 7)]!));
    arms.setColorAt(i, color);
    color.set(['#2c3440', '#4c5b75', '#7a6248', '#3a2f2c'][Math.floor(rng() * 4)]!);
    legs.setColorAt(i * 2, color);
    legs.setColorAt(i * 2 + 1, color);
  }
  const object = new THREE.Group();
  for (const mesh of [clothes, heads, legs, arms]) {
    mesh.castShadow = quality.shadows;
    mesh.frustumCulled = false;
    object.add(mesh);
  }

  const root = new THREE.Object3D();
  const limb = new THREE.Object3D();
  root.add(limb);
  let time = 0;
  return {
    object,
    update({ dt, rider, honk }) {
      time += dt;
      walkers.forEach((w, i) => {
        const travelled = (w.phase + time) * w.pace;
        const [x, z, heading] = w.at(travelled);
        const px = x + w.sideX;
        const pz = z + w.sideZ;
        const y = sampleRideSurface(px, pz, QUAY_HEIGHT + 40).height;
        const dx = px - rider.x;
        const dz = pz - rider.z;
        const d = Math.hypot(dx, dz);
        const near = Math.abs(rider.y - y) < 5;
        if (honk && near && d < 18) w.wave = 2.6;
        w.wave = Math.max(0, w.wave - dt);
        // Step out of the way: always when brushed, further when honked at.
        const personal = w.wave > 0 ? 4.5 : 2.2;
        const push = near && d < personal ? personal - d : 0;
        const ease = 1 - Math.exp(-dt * (push > 0 ? 7 : 0.9));
        const nx = d > 0.01 ? dx / d : 1;
        const nz = d > 0.01 ? dz / d : 0;
        w.sideX += (push > 0 ? nx * push : -w.sideX) * ease;
        w.sideZ += (push > 0 ? nz * push : -w.sideZ) * ease;

        const waving = w.wave > 0;
        const stride = waving ? 0 : Math.sin(travelled * 5.2);
        root.position.set(px, y + 0.06 + Math.abs(stride) * 0.03, pz);
        root.rotation.y = waving ? Math.atan2(rider.x - px, rider.z - pz) : heading;
        root.scale.setScalar(w.scale);
        root.updateMatrix();
        root.matrixWorld.copy(root.matrix);
        clothes.setMatrixAt(i, root.matrix);
        heads.setMatrixAt(i, root.matrix);
        for (const side of [0, 1]) {
          limb.position.set(side === 0 ? -0.09 : 0.09, 0.84, 0);
          limb.rotation.set((side === 0 ? 1 : -1) * stride * 0.55, 0, 0);
          limb.updateMatrix();
          limb.matrixWorld.multiplyMatrices(root.matrixWorld, limb.matrix);
          legs.setMatrixAt(i * 2 + side, limb.matrixWorld);
        }
        limb.position.set(-0.23, 1.4, 0);
        limb.rotation.set(waving ? 0 : stride * 0.5, 0, waving ? -2.6 + Math.sin(w.wave * 13) * 0.35 : -0.1);
        limb.updateMatrix();
        limb.matrixWorld.multiplyMatrices(root.matrixWorld, limb.matrix);
        arms.setMatrixAt(i, limb.matrixWorld);
      });
      for (const mesh of [clothes, heads, legs, arms]) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// --------------------------------------------------------------------------- Gaivotas

export function createSeagulls(quality: ResolvedQuality): LivingThing {
  const count = Math.max(6, Math.round(18 * quality.particleScale));
  const wing = fromTriangles(
    [0, 0, 0.2, 0.75, 0.06, 0.1, 0.72, 0.05, -0.16, 0, 0, 0.2, 0.72, 0.05, -0.16, 0, 0, -0.2, 0.75, 0.06, 0.1, 1.45, 0, -0.18, 0.72, 0.05, -0.16],
    new Array<number>(18).fill(0),
  );
  const material = new THREE.MeshLambertMaterial({ color: '#fbfaf5', side: THREE.DoubleSide, emissive: '#5c6068' });
  const wings = new THREE.InstancedMesh(wing, material, count * 2);
  const bodies = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 7, 5).scale(1, 0.85, 2.7), material, count);
  const object = new THREE.Group();
  for (const mesh of [wings, bodies]) {
    mesh.frustumCulled = false;
    object.add(mesh);
  }
  const rng = createRng(99);
  const birds = Array.from({ length: count }, () => ({
    cx: range(rng, -85, 60),
    cz: range(rng, -26, 28),
    r: range(rng, 9, 27),
    y: range(rng, 14, 52),
    speed: range(rng, 5, 8.5) * (rng() < 0.5 ? 1 : -1),
    phase: rng() * 10,
  }));
  const root = new THREE.Object3D();
  root.rotation.order = 'YXZ';
  const flap = new THREE.Object3D();
  return {
    object,
    update({ elapsed }) {
      birds.forEach((bird, i) => {
        const a = (elapsed * bird.speed) / bird.r + bird.phase;
        const dir = Math.sign(bird.speed);
        root.position.set(
          bird.cx + Math.sin(a) * bird.r,
          bird.y + 2.4 * Math.sin(elapsed * 0.4 + bird.phase),
          bird.cz + Math.cos(a) * bird.r * 0.8,
        );
        root.rotation.set(0, a + (dir * Math.PI) / 2, -dir * 0.38);
        root.updateMatrix();
        bodies.setMatrixAt(i, root.matrix);
        // A few beats, then a long glide.
        const burst = Math.max(0, Math.sin(elapsed * 0.5 + bird.phase * 3));
        const beat = 0.12 + Math.sin(elapsed * 9 + bird.phase) * 0.55 * burst;
        for (const side of [0, 1]) {
          flap.rotation.set(0, 0, beat);
          flap.scale.set(1, 1, 1);
          flap.updateMatrix();
          const m = flap.matrix;
          if (side === 1) m.premultiply(MIRROR_X);
          flap.matrixWorld.multiplyMatrices(root.matrix, m);
          wings.setMatrixAt(i * 2 + side, flap.matrixWorld);
        }
      });
      wings.instanceMatrix.needsUpdate = true;
      bodies.instanceMatrix.needsUpdate = true;
    },
  };
}

const MIRROR_X = new THREE.Matrix4().makeScale(-1, 1, 1);

// ------------------------------------------------------------------- landmark beacons

const BEACON_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying float vDistance;
  void main() {
    vUv = uv;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vDistance = length(view.xyz);
    gl_Position = projectionMatrix * view;
  }
`;
const BEACON_FRAGMENT = /* glsl */ `
  uniform sampler2D uTile;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uStrength;
  uniform float uRise;
  varying vec2 vUv;
  varying float vDistance;
  void main() {
    vec3 tile = texture2D(uTile, vec2(vUv.x * 3.0, vUv.y * uRise - uTime * 0.12)).rgb;
    float ink = 1.0 - tile.r;
    float fade = pow(1.0 - vUv.y, 1.7) * smoothstep(0.0, 0.015, vUv.y);
    float sweep = 0.75 + 0.25 * sin(vUv.y * 26.0 - uTime * 3.0);
    // Bright from across the river, a faint shimmer once you ride into it.
    float near = 0.08 + 0.92 * smoothstep(9.0, 42.0, vDistance);
    gl_FragColor = vec4(uColor * (0.55 + ink * 1.1), fade * (0.28 + ink * 0.5) * sweep * uStrength * near);
    #include <colorspace_fragment>
  }
`;

export interface Beacons extends LivingThing {
  setDiscovered(ids: ReadonlySet<PortoLandmarkId>): void;
}

export function createBeacons(textures: PortoTextures): Beacons {
  const object = new THREE.Group();
  const beacons = PORTO_LANDMARKS.map((landmark) => {
    const y = sampleRideSurface(landmark.x, landmark.z, landmark.deck === 'upper_bridge' ? BRIDGE.upperY : 0).height;
    const height = landmark.deck === 'lower_bridge' ? 25 : 46;
    const material = new THREE.ShaderMaterial({
      vertexShader: BEACON_VERTEX,
      fragmentShader: BEACON_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTile: { value: textures.azulejo() },
        uColor: { value: new THREE.Color('#4aa3ff') },
        uTime: { value: 0 },
        uStrength: { value: 1 },
        uRise: { value: height / 3.2 },
      },
    });
    const column = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, height, 24, 1, true).translate(0, height / 2, 0), material);
    column.renderOrder = 5;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 1.95, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#7cc0ff', transparent: true, opacity: 0.8, depthWrite: false }),
    );
    ring.position.y = 0.26;
    const root = new THREE.Group();
    root.position.set(landmark.x, y, landmark.z);
    root.add(column, ring);
    object.add(root);
    return { id: landmark.id, column, material, ring, strength: 1, found: false };
  });
  return {
    object,
    setDiscovered(ids) {
      for (const beacon of beacons) beacon.found = ids.has(beacon.id);
    },
    update({ dt, elapsed }) {
      for (const beacon of beacons) {
        beacon.strength += ((beacon.found ? 0 : 1) - beacon.strength) * Math.min(1, dt * 1.6);
        beacon.material.uniforms.uTime!.value = elapsed;
        beacon.material.uniforms.uStrength!.value = beacon.strength;
        beacon.column.visible = beacon.strength > 0.02;
        const pulse = 1 + 0.12 * Math.sin(elapsed * 2.4) * beacon.strength;
        beacon.ring.scale.set(pulse, 1, pulse);
        const ringMaterial = beacon.ring.material;
        ringMaterial.opacity = 0.16 + 0.5 * beacon.strength;
        ringMaterial.color.set(beacon.found ? '#22c4a8' : '#7cc0ff');
      }
    },
  };
}
