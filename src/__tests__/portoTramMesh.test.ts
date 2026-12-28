/** The Eléctrico 22 as it is drawn: the car to the size of the one that is simulated, and the rails under it. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG } from '../games/porto/geoPhysics';
import { LINE_22, TRAM_BODY } from '../games/porto/tram';
import { GAUGE_M, Rails, TROLLEY, TramCar, WIRE_M, railSpanGeometry, type RailSpan } from '../games/porto/tramMesh';
import type { LngLat } from '../games/porto/types';

/** A city that climbs to the north: a metre in every hundred. */
const hill = ([, lat]: LngLat): number => 60 + (lat - 41.14) * METERS_PER_DEG_LAT * 0.01;

describe('the car', () => {
  const car = new TramCar();
  const box = new THREE.Box3().setFromObject(car.group);
  const bodyOnly = new THREE.Box3();
  for (const name of ['paint', 'wood', 'roof']) {
    const mesh = car.group.children.find((node) => node.name === name);
    if (mesh) bodyOnly.expandByObject(mesh);
  }

  it('is the size of the body that things collide with', () => {
    expect(bodyOnly.max.z).toBeCloseTo(TRAM_BODY.halfLengthM, 0);
    expect(bodyOnly.min.z).toBeCloseTo(-TRAM_BODY.halfLengthM, 0);
    expect(bodyOnly.max.x).toBeGreaterThan(TRAM_BODY.halfWidthM - 0.05);
    expect(bodyOnly.max.x).toBeLessThan(TRAM_BODY.halfWidthM + 0.25);
    expect(bodyOnly.max.y).toBeCloseTo(TRAM_BODY.heightM, 0);
  });

  it('stands on the rails: wheels to the ground, on the gauge', () => {
    expect(box.min.y).toBeGreaterThan(-0.05);
    expect(box.min.y).toBeLessThan(0.05);
    const metal = car.group.children.find((node) => node.name === 'metal') as THREE.Mesh;
    const position = metal.geometry.getAttribute('position');
    let lowest = Infinity;
    let at = 0;
    for (let i = 0; i < position.count; i += 1) if (position.getY(i) < lowest) [lowest, at] = [position.getY(i), Math.abs(position.getX(i))];
    expect(at).toBeGreaterThan(GAUGE_M / 2 - 0.12);
    expect(at).toBeLessThan(GAUGE_M / 2 + 0.12);
  });

  it('is yellow below the waist, wood above it, glazed all round, with a pole up to the wire', () => {
    const names = new Set(car.group.children.map((node) => node.name));
    for (const name of ['paint', 'wood', 'glass', 'roof', 'metal', 'brass', 'lamp', 'tail', 'inside']) expect(names.has(name), name).toBe(true);
    const paint = car.group.children.find((node) => node.name === 'paint') as THREE.Mesh;
    const colors = paint.geometry.getAttribute('color');
    const position = paint.geometry.getAttribute('position');
    let yellow = 0;
    let low = 0;
    for (let i = 0; i < colors.count; i += 1) {
      if (position.getY(i) > 1.6) continue;
      low += 1;
      // More red than green, far more green than blue.
      if (colors.getX(i) > colors.getY(i) && colors.getY(i) > colors.getZ(i) * 2.5) yellow += 1;
    }
    expect(yellow / low).toBeGreaterThan(0.95);
    expect(TROLLEY.head[1]).toBe(WIRE_M);
    expect(box.max.y).toBeCloseTo(WIRE_M, 0);
    // The pole trails: its wheel is behind its foot.
    expect(TROLLEY.head[2]).toBeLessThan(TROLLEY.foot[2]);
  });

  it('casts a shadow from everything but its glass', () => {
    for (const mesh of car.group.children) if (mesh.name) expect(mesh.castShadow, mesh.name).toBe(mesh.name !== 'glass');
  });

  it('lights its saloon and its lamp after dark', () => {
    const material = (name: string): THREE.MeshStandardMaterial => (car.group.children.find((node) => node.name === name) as THREE.Mesh).material as THREE.MeshStandardMaterial;
    car.light(0);
    const [day, dim] = [material('lamp').emissiveIntensity, material('inside').emissiveIntensity];
    car.light(1);
    expect(material('lamp').emissiveIntensity).toBeGreaterThan(day * 3);
    expect(dim).toBe(0);
    expect(material('inside').emissiveIntensity).toBeGreaterThan(0.3);
  });
});

describe('the rails', () => {
  it('are two, a gauge apart, lying on the street they follow', () => {
    const built = railSpanGeometry(LINE_22, 100, 136, hill);
    expect(built).not.toBeNull();
    const { origin, rails, wire } = built!;
    expect(origin).toEqual(LINE_22.at(100));
    const position = rails.getAttribute('position');
    // Each row of the ribbon is a rail head: its two edges 68 mm apart, the two rails a gauge apart.
    const half = position.count / 2;
    const row = (i: number): THREE.Vector3 => new THREE.Vector3(position.getX(i), position.getY(i), position.getZ(i));
    const [leftIn, leftOut] = [row(0), row(1)];
    const [rightIn, rightOut] = [row(half), row(half + 1)];
    expect(leftIn.distanceTo(leftOut)).toBeCloseTo(0.068, 3);
    const middle = (a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3 => a.clone().add(b).multiplyScalar(0.5);
    expect(middle(leftIn, leftOut).distanceTo(middle(rightIn, rightOut))).toBeCloseTo(GAUGE_M, 2);
    // On the street, a finger above it, all the way along.
    for (let i = 0; i < position.count; i += 1) {
      const at: LngLat = [origin[0] + position.getX(i) / METERS_PER_DEG_LNG, origin[1] - position.getZ(i) / METERS_PER_DEG_LAT];
      expect(position.getY(i) - hill(at)).toBeGreaterThan(0);
      expect(position.getY(i) - hill(at)).toBeLessThan(0.08);
    }
    const strung = wire.getAttribute('position');
    for (let i = 0; i < strung.count; i += 1) expect(strung.getY(i)).toBeGreaterThan(60 + WIRE_M - 1);
  });

  it('wait for the street: no track over ground that is not there yet', () => {
    expect(railSpanGeometry(LINE_22, 100, 136, () => null)).toBeNull();
    let asked = 0;
    expect(railSpanGeometry(LINE_22, 100, 136, (at) => ((asked += 1) > 4 ? null : hill(at)))).toBeNull();
  });

  it('are laid a stretch or two a frame until the whole loop is down, each standing at its own origin', () => {
    const rails = new Rails(LINE_22);
    const put: RailSpan[] = [];
    rails.update(hill, (span) => put.push(span));
    expect(put.length).toBe(2);
    for (let frame = 0; frame < 200; frame += 1) rails.update(hill, (span) => put.push(span));
    const spans = Math.ceil(LINE_22.lengthM / 36);
    expect(put.length).toBe(spans);
    expect(rails.laid.length).toBe(spans);
    // Once round and no more: nothing is laid twice.
    rails.update(hill, (span) => put.push(span));
    expect(put.length).toBe(spans);
    // End to end they cover the loop: their origins are never further apart than a stretch is long.
    const origins = rails.laid.map(({ origin }) => origin);
    for (let i = 0; i < origins.length; i += 1) {
      const [a, b] = [origins[i]!, origins[(i + 1) % origins.length]!];
      expect(Math.hypot((a[0] - b[0]) * METERS_PER_DEG_LNG, (a[1] - b[1]) * METERS_PER_DEG_LAT)).toBeLessThan(37);
    }
    rails.dispose();
    expect(rails.laid.every(({ group }) => group.parent === null)).toBe(true);
  });

  it('lay nothing where the city has not arrived, and catch up when it does', () => {
    const rails = new Rails(LINE_22);
    const put: RailSpan[] = [];
    for (let frame = 0; frame < 20; frame += 1) rails.update(() => null, (span) => put.push(span));
    expect(put).toHaveLength(0);
    for (let frame = 0; frame < 200; frame += 1) rails.update(hill, (span) => put.push(span));
    expect(put.length).toBe(Math.ceil(LINE_22.lengthM / 36));
  });
});
