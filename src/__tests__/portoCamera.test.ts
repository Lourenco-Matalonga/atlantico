/** The lens of the chase camera: wider with speed, clear of awnings, and what the shade in the crevices is drawn from. */
import * as fc from 'fast-check';
import * as THREE from 'three';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { describe, expect, it } from 'vitest';
import { AWNING_BAND_M, AWNING_REACH_M, awningShift, speedFov, type Sightline } from '../games/porto/cameraRig';
import { METERS_PER_DEG_LNG } from '../games/porto/geoPhysics';
import type { LngLat } from '../games/porto/types';
import { castsNoOcclusion } from '../games/porto/worldScene';

describe('the lens at speed', () => {
  it('is the lens it always was at a town pace', () => {
    for (const speed of [0, 3, 8.9, -5]) expect(speedFov(speed, false)).toBe(0);
  });

  it('opens with speed, smoothly, and no further than nine degrees', () => {
    let last = 0;
    for (let speed = 0; speed <= 70; speed += 0.5) {
      const fov = speedFov(speed, false);
      expect(fov).toBeGreaterThanOrEqual(last);
      expect(fov - last).toBeLessThan(0.3);
      last = fov;
    }
    expect(last).toBeCloseTo(9, 6);
    expect(speedFov(42, false)).toBeCloseTo(9, 6);
  });

  it('kicks wider under boost, and by less the slower the car', () => {
    expect(speedFov(42, true) - speedFov(42, false)).toBeCloseTo(3.5, 6);
    expect(speedFov(4.5, true)).toBeCloseTo(1.75, 6);
    expect(speedFov(0, true)).toBe(0);
  });

  it('moves the driver’s own eyes less than the chase camera, and is the same going backwards', () => {
    expect(speedFov(30, true, true)).toBeCloseTo(speedFov(30, true) * 0.6, 9);
    expect(speedFov(-30, false)).toBe(speedFov(30, false));
  });

  it('never opens wider than the lens and the kick together', () => {
    fc.assert(
      fc.property(fc.double({ min: -120, max: 120, noNaN: true }), fc.boolean(), fc.boolean(), (speed, boosting, firstPerson) => {
        const fov = speedFov(speed, boosting, firstPerson);
        expect(fov).toBeGreaterThanOrEqual(0);
        expect(fov).toBeLessThanOrEqual(12.5 + 1e-9);
      }),
    );
  });
});

describe('the camera under an awning', () => {
  const EYE: LngLat = [-8.6131, 41.1402];
  const HEIGHT = 2.8;
  /** A street running north with a wall `leftM` to the west of the eye and another `rightM` to the east. */
  const corridor = (leftM: number, rightM: number): Sightline => (from, to) => {
    const [x0, x1] = [(from[0] - EYE[0]) * METERS_PER_DEG_LNG, (to[0] - EYE[0]) * METERS_PER_DEG_LNG];
    const reach = Math.abs(x1 - x0);
    const wall = x1 > x0 ? rightM - x0 : x0 + leftM;
    return Math.max(0, Math.min(reach, wall));
  };
  const OPEN = 1e6;

  it('stays where it is in the open, and above or below where awnings hang', () => {
    expect(awningShift(EYE, 0, HEIGHT, corridor(OPEN, OPEN))).toBe(0);
    expect(awningShift(EYE, 0, AWNING_BAND_M[0] - 0.1, corridor(0.3, OPEN))).toBe(0);
    expect(awningShift(EYE, 0, AWNING_BAND_M[1] + 0.1, corridor(0.3, OPEN))).toBe(0);
  });

  it('steps out from under the awnings of a wall on its left, exactly as far as it must', () => {
    const shift = awningShift(EYE, 0, HEIGHT, corridor(0.6, OPEN));
    expect(shift).toBeCloseTo(AWNING_REACH_M - 0.6, 6);
  });

  it('steps the other way from a wall on its right', () => {
    const shift = awningShift(EYE, 0, HEIGHT, corridor(OPEN, 0.4));
    expect(shift).toBeCloseTo(-(AWNING_REACH_M - 0.4), 6);
  });

  it('keeps to the middle of a lane too narrow to clear both walls', () => {
    const shift = awningShift(EYE, 0, HEIGHT, corridor(0.5, 1.5));
    expect(shift).toBeCloseTo(0.5, 6);
    expect(awningShift(EYE, 0, HEIGHT, corridor(1, 1))).toBeCloseTo(0, 6);
  });

  it('turns with the camera: a wall to the west is on the right of an eye looking south', () => {
    expect(awningShift(EYE, 180, HEIGHT, corridor(0.6, OPEN))).toBeCloseTo(-(AWNING_REACH_M - 0.6), 6);
  });

  it('never steps through a wall, and ends clear of both wherever the street has room', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.05, max: 8, noNaN: true }), fc.double({ min: 0.05, max: 8, noNaN: true }), fc.double({ min: AWNING_BAND_M[0], max: AWNING_BAND_M[1], noNaN: true }), (leftM, rightM, heightM) => {
        const shift = awningShift(EYE, 0, heightM, corridor(leftM, rightM));
        const [toLeft, toRight] = [leftM + shift, rightM - shift];
        expect(toLeft).toBeGreaterThan(0);
        expect(toRight).toBeGreaterThan(0);
        // It never ends nearer the wall it was too close to.
        if (leftM < AWNING_REACH_M && rightM >= leftM) expect(toLeft).toBeGreaterThanOrEqual(leftM - 1e-9);
        if (rightM < AWNING_REACH_M && leftM >= rightM) expect(toRight).toBeGreaterThanOrEqual(rightM - 1e-9);
        if (leftM + rightM >= AWNING_REACH_M * 2 + 0.05) {
          expect(toLeft).toBeGreaterThanOrEqual(AWNING_REACH_M - 0.02);
          expect(toRight).toBeGreaterThanOrEqual(AWNING_REACH_M - 0.02);
        }
      }),
    );
  });
});

describe('what the shade in the crevices is drawn from', () => {
  const mesh = (material: THREE.Material): THREE.Mesh => new THREE.Mesh(new THREE.BufferGeometry(), material);

  it('is the solid city: walls, streets, cars and people', () => {
    expect(castsNoOcclusion(mesh(new THREE.MeshStandardMaterial()))).toBe(false);
    expect(castsNoOcclusion(new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true }), 2))).toBe(false);
    expect(castsNoOcclusion(new THREE.Group())).toBe(false);
  });

  it('is not light, glass, foam or leaves', () => {
    expect(castsNoOcclusion(mesh(new THREE.MeshBasicMaterial({ transparent: true })))).toBe(true);
    expect(castsNoOcclusion(mesh(new THREE.MeshStandardMaterial({ alphaTest: 0.4 })))).toBe(true);
    expect(castsNoOcclusion(mesh(new THREE.MeshBasicMaterial({ depthWrite: false })))).toBe(true);
    expect(castsNoOcclusion(new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial()))).toBe(true);
    expect(castsNoOcclusion(new THREE.Line())).toBe(true);
  });

  it('is asked for through the hook the pass still has', () => {
    // `ambientOcclusion` replaces this method of three's pass: if an upgrade renames it, this says so before a player sees slabs of shade round every tree.
    const pass = GTAOPass.prototype as unknown as Record<string, unknown>;
    expect(typeof pass._overrideVisibility).toBe('function');
    expect(typeof pass._restoreVisibility).toBe('function');
  });
});
