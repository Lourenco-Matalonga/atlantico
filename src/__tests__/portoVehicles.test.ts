/** The craft of the six machines: how they are lacquered, what their lamps are made of, and that a respray shows. */
import * as fc from 'fast-check';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { VehicleId } from '../games/porto/types';
import { FINISH, LACQUERS, MODELS, lacquer, sirenHalo } from '../games/porto/vehicleMeshes';
import { RESPRAYS, finishOf } from '../games/porto/workshop';

const KINDS: readonly VehicleId[] = ['scooter', 'superbike', 'supercar', 'taxi', 'police', 'armored'];
const CARS: readonly VehicleId[] = ['supercar', 'taxi', 'police', 'armored'];
/** Any material asked for by name: the models are only being measured. */
const ANY = new Proxy({} as Record<string, THREE.Material>, { get: () => new THREE.MeshBasicMaterial(), has: () => true });

/** Each machine, built once: a car is tens of thousands of faces, and nothing here needs a second one. */
const BUILT = new Map(KINDS.map((kind) => [kind, MODELS[kind](1)]));

/** Every part of a model by what it is made of, steering included. */
function partsOf(kind: VehicleId): Map<string, THREE.Mesh> {
  const model = BUILT.get(kind)!;
  const found = new Map<string, THREE.Mesh>();
  for (const batch of [model.body, model.steering?.batch]) {
    if (!batch) continue;
    for (const mesh of batch.build(ANY).children as THREE.Mesh[]) found.set(found.has(mesh.name) ? `${mesh.name}+` : mesh.name, mesh);
  }
  return found;
}

/** Square metres of a part. */
function areaOf(mesh: THREE.Mesh): number {
  const position = mesh.geometry.getAttribute('position');
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let sum = 0;
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    sum += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  return sum;
}

const PARTS = new Map(KINDS.map((kind) => [kind, partsOf(kind)]));
const part = (kind: VehicleId, name: string): THREE.Mesh => {
  const mesh = PARTS.get(kind)?.get(name);
  if (!mesh) throw new Error(`${kind} has no ${name}`);
  return mesh;
};
const reach = (mesh: THREE.Mesh): THREE.Box3 => new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute);

describe('the lacquer', () => {
  it('leaves the factory metallic: flakes under a deep clear coat', () => {
    const paint = lacquer('#b3262b');
    expect(paint.clearcoat).toBe(1);
    expect(paint.clearcoatRoughness).toBeLessThan(0.08);
    expect(paint.metalness).toBeGreaterThan(0.25);
    expect(LACQUERS.metallic.flake).toBeGreaterThan(0.1);
    expect(paint.iridescence).toBe(0);
    expect(paint.color.getHexString()).toBe('b3262b');
  });

  it('has no clear coat and no glitter when it is matte', () => {
    const paint = lacquer('#1b1d20', 'matte');
    expect(paint.clearcoat).toBe(0);
    expect(paint.roughness).toBeGreaterThan(0.7);
    expect(LACQUERS.matte.flake).toBe(0);
  });

  it('turns colour with the light when it is pearl', () => {
    const paint = lacquer('#f1efe6', 'pearl');
    expect(paint.iridescence).toBeGreaterThan(0.3);
    expect(paint.clearcoat).toBe(1);
    expect(LACQUERS.pearl.flake).toBeLessThan(LACQUERS.metallic.flake);
  });

  it('gives every respray of the workshop the finish it was sold as, and anything else the factory’s', () => {
    for (const { paint, finish } of RESPRAYS) {
      expect(finishOf(paint)).toBe(finish);
      expect(finishOf(paint.toUpperCase())).toBe(finish);
      const made = lacquer(paint, finishOf(paint));
      expect(made.clearcoat).toBe(LACQUERS[finish].clearcoat);
      expect(made.roughness).toBe(LACQUERS[finish].roughness);
    }
    expect(new Set(RESPRAYS.map(({ finish }) => finish))).toEqual(new Set(['metallic', 'matte', 'pearl']));
    expect(finishOf('#123456')).toBe('metallic');
  });

  it('paints every finish through one shader, told apart by how far the flakes lean', () => {
    const [metallic, matte] = [lacquer('#ffffff'), lacquer('#ffffff', 'matte')];
    expect(metallic.customProgramCacheKey()).toBe(matte.customProgramCacheKey());
    const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <normal_fragment_maps>' };
    metallic.onBeforeCompile(shader as never, null as never);
    expect(shader.uniforms.uFlake?.value).toBe(LACQUERS.metallic.flake);
    expect(shader.fragmentShader).toContain('uFlake');
    // The flakes lean the paint's own normal and leave the clear coat's alone.
    expect(shader.fragmentShader).toMatch(/normal = normalize\(normal \+/);
    expect(shader.fragmentShader).not.toMatch(/clearcoatNormal\s*=/);
  });
});

describe('what the trim is made of', () => {
  it('knows a projector’s lens, a running light, smoked glass and a honeycomb', () => {
    for (const key of ['lens', 'drl', 'smoke', 'grille', 'lamp', 'amber', 'chrome', 'matte']) expect(FINISH[key], key).toBeDefined();
    const [, , drlByDay] = FINISH.drl!;
    const [, , lampByDay, lampLit] = FINISH.lamp!;
    // Running lights are lit by day; headlamps wait for dusk.
    expect(drlByDay).toBeGreaterThan(1);
    expect(lampByDay).toBeLessThan(0.5);
    expect(lampLit).toBeGreaterThan(2);
    // The lens is glass over metal: all but a mirror until it is lit.
    expect(FINISH.lens![0]).toBeLessThan(0.1);
    expect(FINISH.lens![3]).toBeGreaterThan(FINISH.lamp![3]);
    // A grille is marked for the shader by a metalness no metal has.
    expect(FINISH.grille![1]).toBeGreaterThan(1.5);
    expect(FINISH.smoke![0]).toBeLessThan(0.1);
  });
});

describe('the lamps of every machine', () => {
  it('gives all six a projector, a running light and a tail lamp behind smoked glass', () => {
    for (const kind of KINDS) {
      for (const name of ['lens', 'drl', 'tail', 'smoke']) expect(PARTS.get(kind)?.has(name), `${kind} ${name}`).toBe(true);
      expect(areaOf(part(kind, 'lens')), kind).toBeGreaterThan(0.0015);
      expect(areaOf(part(kind, 'drl')), kind).toBeGreaterThan(0.0008);
    }
  });

  it('puts the projectors and the running lights at the nose and the tail lamps at the tail', () => {
    for (const kind of KINDS) {
      const [lens, drl, tail] = [reach(part(kind, 'lens')), reach(part(kind, 'drl')), reach(part(kind, 'tail'))];
      // A two-wheeler's lamp is measured from its steering head, so it is how far apart they are that is the same for all.
      expect(lens.min.z - tail.max.z, kind).toBeGreaterThan(1);
      expect(drl.min.z - tail.max.z, kind).toBeGreaterThan(1);
      expect(tail.max.z, kind).toBeLessThan(-0.9);
    }
  });

  it('gives every car two projectors a side, or one in the middle of a round lamp', () => {
    for (const kind of CARS) {
      const lens = reach(part(kind, 'lens'));
      // Both wings: the lenses reach out to either side of the middle of the car.
      expect(lens.max.x, kind).toBeGreaterThan(0.5);
      expect(lens.min.x, kind).toBeLessThan(-0.5);
      expect(PARTS.get(kind)?.has('reverse'), kind).toBe(true);
      expect(PARTS.get(kind)?.has('amber'), kind).toBe(true);
    }
    // The supercar's and the saloons' pairs are wider than any one lens could be.
    for (const kind of ['supercar', 'taxi', 'police'] as const) {
      const position = part(kind, 'lens').geometry.getAttribute('position');
      let [near, far] = [Infinity, -Infinity];
      for (let i = 0; i < position.count; i += 1) if (position.getX(i) > 0) [near, far] = [Math.min(near, position.getX(i)), Math.max(far, position.getX(i))];
      expect(far - near, kind).toBeGreaterThan(0.14);
    }
  });

  it('breaks the tail lamps into elements: light with dark between', () => {
    // The supercar's bar: LEDs across the whole tail, a fifth of the bar dark between them.
    const bar = part('supercar', 'tail');
    const box = reach(bar);
    expect(box.max.x - box.min.x).toBeGreaterThan(1.5);
    const strip = (box.max.x - box.min.x) * (box.max.y - box.min.y);
    expect(areaOf(bar)).toBeLessThan(strip * 0.92);
    expect(areaOf(bar)).toBeGreaterThan(strip * 0.5);
    // The saloon's: three bars a side.
    for (const kind of ['taxi', 'police'] as const) {
      const lamp = part(kind, 'tail');
      const { min, max } = reach(lamp);
      const position = lamp.geometry.getAttribute('position');
      const lit = new Set<number>();
      for (let i = 0; i < position.count; i += 1) lit.add(Math.floor(((position.getY(i) - min.y) / (max.y - min.y)) * 23.999));
      // Bands of the lamp's height with no light in them at all.
      expect(24 - lit.size, kind).toBeGreaterThanOrEqual(2);
    }
  });

  it('lets a honeycomb into the nose of the supercar and under the bumper of the saloons', () => {
    for (const kind of ['supercar', 'taxi', 'police'] as const) {
      const grille = part(kind, 'grille');
      expect(areaOf(grille), kind).toBeGreaterThan(0.08);
      expect(reach(grille).max.z, kind).toBeGreaterThan(1.9);
    }
  });

  it('keeps somebody behind the wheel of every car, to be seen through its glass', () => {
    for (const kind of CARS) {
      expect(BUILT.get(kind)!.driver, kind).toBeDefined();
      expect(PARTS.get(kind)?.has('glass'), kind).toBe(true);
    }
  });
});

describe('number plates', () => {
  it('letters a plate at the nose and at the tail of every car, each facing whoever reads it', () => {
    for (const kind of CARS) {
      const plate = part(kind, 'plate');
      const [position, normal, uv] = [plate.geometry.getAttribute('position'), plate.geometry.getAttribute('normal'), plate.geometry.getAttribute('uv')];
      const ends = { front: [] as number[], rear: [] as number[] };
      for (let i = 0; i < position.count; i += 1) (position.getZ(i) > 0 ? ends.front : ends.rear).push(i);
      expect(ends.front.length, kind).toBeGreaterThanOrEqual(4);
      expect(ends.rear.length, kind).toBe(ends.front.length);
      for (const [end, facing] of [[ends.front, 1], [ends.rear, -1]] as const) {
        const xs = end.map((i) => position.getX(i));
        const [left, right] = [Math.min(...xs), Math.max(...xs)];
        // Thirty-seven centimetres of lettering beside the band.
        expect(right - left, kind).toBeCloseTo(0.37, 3);
        for (const i of end) {
          expect(normal.getZ(i) * facing, kind).toBeGreaterThan(0.99);
          // It reads from left to right for someone standing in front of it: +x is the car's left.
          const across = (position.getX(i) - left) / (right - left);
          expect(uv.getX(i), kind).toBeCloseTo(facing > 0 ? across : 1 - across, 5);
        }
      }
    }
  });

  it('keeps the blue band of the Union at the reader’s left, clear of the lettering', () => {
    for (const kind of CARS) {
      const plate = reach(part(kind, 'plate'));
      const position = part(kind, 'plate').geometry.getAttribute('position');
      let [frontX, rearX, front, rear] = [0, 0, 0, 0];
      for (let i = 0; i < position.count; i += 1) {
        if (position.getZ(i) > 0) [frontX, front] = [frontX + position.getX(i), front + 1];
        else [rearX, rear] = [rearX + position.getX(i), rear + 1];
      }
      // The band takes the car's right at the nose and its left at the tail, so the letters sit the other way.
      expect(frontX / front, kind).toBeGreaterThan(0.01);
      expect(rearX / rear, kind).toBeLessThan(-0.01);
      expect(plate.max.x - plate.min.x, kind).toBeLessThan(0.46);
    }
  });
});

describe('the halo round a flashing bar', () => {
  it('is a blush by day and the whole bar after dark, and never anything in between out of order', () => {
    expect(sirenHalo(0).red).toBeLessThan(0.3);
    expect(sirenHalo(0).blue).toBeLessThan(0.3);
    expect(sirenHalo(1).red).toBeCloseTo(0.85, 9);
    expect(sirenHalo(1).blue).toBeCloseTo(0.95, 9);
    fc.assert(
      fc.property(fc.double({ min: -1, max: 2, noNaN: true }), fc.double({ min: -1, max: 2, noNaN: true }), (a, b) => {
        const [early, late] = [sirenHalo(Math.min(a, b)), sirenHalo(Math.max(a, b))];
        expect(late.red).toBeGreaterThanOrEqual(early.red);
        expect(late.blue).toBeGreaterThanOrEqual(early.blue);
        for (const value of [early.red, early.blue, late.red, late.blue]) {
          expect(value).toBeGreaterThan(0);
          expect(value).toBeLessThanOrEqual(1);
        }
      }),
    );
  });
});
