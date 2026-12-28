/** The lens of the chase camera: wider with speed, clear of awnings, and what the shade in the crevices is drawn from. */
import * as fc from 'fast-check';
import * as THREE from 'three';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { describe, expect, it } from 'vitest';
import { AWNING_BAND_M, AWNING_REACH_M, DRONE_CLEARANCE_M, EYE_CLEARANCE_M, awningShift, blendPose, clearOfGround, eyeOf, overTheRoofs, speedFov, type CameraPose, type Sightline } from '../games/porto/cameraRig';
import { METERS_PER_DEG_LNG } from '../games/porto/geoPhysics';
import type { LngLat } from '../games/porto/types';
import { OCCLUSION_REACH_M, ambientOcclusion, castsNoOcclusion, occlusionEye } from '../games/porto/worldScene';

describe('a camera in flight', () => {
  const river: CameraPose = { lng: -8.6131, lat: 41.1402, altitudeM: 6, distanceM: 7, pitch: 74, bearing: 250 };
  const ridge: CameraPose = { lng: -8.6105, lat: 41.1432, altitudeM: 62, distanceM: 7, pitch: 74, bearing: 20 };
  /** A hill that climbs from the quay to the ridge and stays there. */
  const hill = ([, lat]: LngLat): number => Math.min(60, Math.max(4, (lat - 41.1402) * 40_000));

  it('is left alone where its eye is already in the open, and where nobody knows the ground', () => {
    expect(clearOfGround(river, hill)).toBe(river);
    expect(clearOfGround(ridge, hill)).toBe(ridge);
    expect(clearOfGround({ ...ridge, altitudeM: -40 }, () => null)).toEqual({ ...ridge, altitudeM: -40 });
  });

  it('would pass through the hillside on its way up to the ridge, and is lifted over it', () => {
    let buried = 0;
    for (let t = 0; t <= 1.0001; t += 0.02) {
      const pose = blendPose(river, ridge, Math.min(1, t), 1);
      const eye = eyeOf(pose);
      if (eye.altitudeM < hill(eye.at)) buried += 1;
      const clear = eyeOf(clearOfGround(pose, hill));
      expect(clear.altitudeM).toBeGreaterThanOrEqual(hill(clear.at) + EYE_CLEARANCE_M - 1e-9);
    }
    expect(buried).toBeGreaterThan(5);
  });

  it('lifts the view whole: it looks the same way from the same distance, and never lower than it was', () => {
    fc.assert(
      fc.property(
        fc.record({ lng: fc.double({ min: -8.7, max: -8.55, noNaN: true }), lat: fc.double({ min: 41.12, max: 41.19, noNaN: true }), altitudeM: fc.double({ min: -20, max: 160, noNaN: true }), distanceM: fc.double({ min: 0.5, max: 700, noNaN: true }), pitch: fc.double({ min: 8, max: 125, noNaN: true }), bearing: fc.double({ min: 0, max: 360, noNaN: true }) }),
        fc.double({ min: -5, max: 200, noNaN: true }),
        (pose, ground) => {
          const lifted = clearOfGround(pose, () => ground);
          expect(lifted).toMatchObject({ lng: pose.lng, lat: pose.lat, distanceM: pose.distanceM, pitch: pose.pitch, bearing: pose.bearing });
          expect(lifted.altitudeM).toBeGreaterThanOrEqual(pose.altitudeM);
          expect(eyeOf(lifted).altitudeM).toBeGreaterThanOrEqual(ground + EYE_CLEARANCE_M - 1e-6);
          // Lifted twice is lifted once.
          expect(clearOfGround(lifted, () => ground).altitudeM).toBeCloseTo(lifted.altitudeM, 6);
        },
      ),
    );
  });
});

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

describe('the short-sighted eye the shade in the crevices is drawn through', () => {
  /** A camera somewhere over the city, looking some way, through some lens. */
  const cameras = fc
    .record({
      x: fc.double({ min: -900, max: 900, noNaN: true }),
      y: fc.double({ min: 1, max: 400, noNaN: true }),
      z: fc.double({ min: -900, max: 900, noNaN: true }),
      turn: fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }),
      tilt: fc.double({ min: -1.4, max: 1.4, noNaN: true }),
      fov: fc.double({ min: 30, max: 84, noNaN: true }),
      aspect: fc.double({ min: 0.45, max: 2.4, noNaN: true }),
      near: fc.double({ min: 0.09, max: 12, noNaN: true }),
    })
    .map(({ x, y, z, turn, tilt, fov, aspect, near }) => {
      const camera = new THREE.PerspectiveCamera(fov, aspect, near, 9500);
      camera.position.set(x, y, z);
      camera.rotation.set(tilt, turn, 0, 'YXZ');
      camera.updateMatrixWorld();
      return camera;
    });

  it('stands where the camera stands, looks where it looks, and sees no further than the shade can be told from stone', () => {
    fc.assert(
      fc.property(cameras, (camera) => {
        const eye = occlusionEye(camera, new THREE.PerspectiveCamera());
        expect(eye.position.equals(camera.position)).toBe(true);
        expect(eye.quaternion.equals(camera.quaternion)).toBe(true);
        expect([eye.fov, eye.aspect, eye.near]).toEqual([camera.fov, camera.aspect, camera.near]);
        expect(eye.far).toBe(OCCLUSION_REACH_M);
        expect(eye.far).toBeGreaterThan(eye.near);
      }),
    );
  });

  it('puts every point within its reach on the same spot of the picture as the camera does', () => {
    fc.assert(
      fc.property(
        cameras,
        fc.double({ min: -0.95, max: 0.95, noNaN: true }),
        fc.double({ min: -0.95, max: 0.95, noNaN: true }),
        fc.double({ min: 0.05, max: 0.98, noNaN: true }),
        (camera, across, up, depth) => {
          const eye = occlusionEye(camera, new THREE.PerspectiveCamera());
          // Somewhere in the picture, between the near plane and the reach of the shade.
          const awayM = camera.near + (OCCLUSION_REACH_M - camera.near) * depth;
          const halfHigh = Math.tan((camera.fov * Math.PI) / 360) * awayM;
          const point = new THREE.Vector3(across * halfHigh * camera.aspect, up * halfHigh, -awayM).applyMatrix4(camera.matrixWorld);
          const [seen, shaded] = [point.clone().project(camera), point.clone().project(eye)];
          expect(shaded.x).toBeCloseTo(seen.x, 6);
          expect(shaded.y).toBeCloseTo(seen.y, 6);
          expect(Math.abs(shaded.z)).toBeLessThanOrEqual(1);
        },
      ),
    );
  });

  it('leaves the far city out of the second drawing, and keeps the street it stands in', () => {
    const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.3, 9500);
    camera.position.set(0, 2, 0);
    camera.updateMatrixWorld();
    const eye = occlusionEye(camera, new THREE.PerspectiveCamera());
    const sees = (lens: THREE.PerspectiveCamera, awayM: number): boolean => {
      const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
      // A block of houses: a sphere sixty metres across, straight ahead.
      return frustum.intersectsSphere(new THREE.Sphere(new THREE.Vector3(0, 2, -awayM), 30));
    };
    for (const awayM of [20, 120, OCCLUSION_REACH_M + 20]) expect([sees(camera, awayM), sees(eye, awayM)], `${awayM} m`).toEqual([true, true]);
    for (const awayM of [OCCLUSION_REACH_M + 40, 600, 2000]) expect([sees(camera, awayM), sees(eye, awayM)], `${awayM} m`).toEqual([true, false]);
  });

  it('draws the scene once more through that eye, and the shadow maps not once more', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 2, 0.5, 9500);
    camera.position.set(40, 12, -70);
    camera.lookAt(0, 0, 0);
    const pass = ambientOcclusion(scene, camera);
    /** Every drawing the pass asks for: of what, through which lens, and whether the shadow maps would be drawn again first. */
    const drawn: { scene: boolean; far: number; at: THREE.Vector3; shadows: boolean }[] = [];
    const renderer = {
      shadowMap: { autoUpdate: true },
      autoClear: true,
      render(what: THREE.Object3D, lens: THREE.PerspectiveCamera): void {
        drawn.push({ scene: what === scene, far: lens.far, at: lens.position.clone(), shadows: this.shadowMap.autoUpdate });
      },
      getClearColor: (): void => {},
      getClearAlpha: (): number => 1,
      setClearColor: (): void => {},
      setClearAlpha: (): void => {},
      setRenderTarget: (): void => {},
      clear: (): void => {},
    };
    const [write, read] = [new THREE.WebGLRenderTarget(4, 4), new THREE.WebGLRenderTarget(4, 4)];
    pass.render(renderer as unknown as THREE.WebGLRenderer, write, read, 0.016, false);

    const ofTheScene = drawn.filter((drawing) => drawing.scene);
    expect(ofTheScene).toHaveLength(1);
    expect(ofTheScene[0]!.far).toBe(OCCLUSION_REACH_M);
    expect(ofTheScene[0]!.at.equals(camera.position)).toBe(true);
    // Not one drawing of this pass, of the scene or of its own full-screen cards, sets the shadow maps off again.
    expect(drawn.length).toBeGreaterThan(1);
    expect(drawn.every((drawing) => !drawing.shadows)).toBe(true);
    // And the picture after it gets its shadows as before.
    expect(renderer.shadowMap.autoUpdate).toBe(true);

    // A renderer whose shadows stand still is left standing still.
    renderer.shadowMap.autoUpdate = false;
    pass.render(renderer as unknown as THREE.WebGLRenderer, write, read, 0.016, false);
    expect(renderer.shadowMap.autoUpdate).toBe(false);
    pass.dispose();
    write.dispose();
    read.dispose();
  });
});

describe('a drone over the roofs', () => {
  /** A quay at the river, and a cliff a hundred metres north of it with a terrace of houses on top. */
  const cliff = ([, lat]: LngLat): number => (lat > 41.1411 ? 75 : 4);
  const overQuay = (pitch: number, distanceM = 190): CameraPose => ({ lng: -8.6131, lat: 41.1402, altitudeM: 4, distanceM, pitch, bearing: 180 });

  it('is left alone where its eye is well above whatever lies under it', () => {
    const steep = overQuay(20);
    expect(overTheRoofs(steep, cliff)).toBe(steep);
    const flat = overQuay(80);
    expect(overTheRoofs(flat, () => 4)).toBe(flat);
    expect(overTheRoofs(flat, () => null)).toBe(flat);
  });

  it('would take off into the houses on the cliff behind the quay, and looks down more steeply instead', () => {
    // Up and back from the avenue under the cliff: where the drone takes off from on the Ribeira.
    const takeOff = overQuay(62);
    const buried = eyeOf(takeOff);
    expect(buried.altitudeM).toBeLessThan(cliff(buried.at) + DRONE_CLEARANCE_M);
    const seen = overTheRoofs(takeOff, cliff);
    const eye = eyeOf(seen);
    expect(eye.altitudeM).toBeGreaterThanOrEqual(cliff(eye.at) + DRONE_CLEARANCE_M - 1e-6);
    expect(seen.pitch).toBeLessThan(takeOff.pitch);
    // The spot under the crosshair is the same one, from as far, on the same heading.
    expect(seen).toEqual({ ...takeOff, pitch: seen.pitch });
  });

  it('tilts no further than it has to: a little flatter and it would be among the roofs again', () => {
    for (const pitch of [50, 62, 74, 84]) {
      const seen = overTheRoofs(overQuay(pitch), cliff);
      const flatter = eyeOf({ ...seen, pitch: seen.pitch + 0.25 });
      if (seen.pitch < pitch) expect(flatter.altitudeM).toBeLessThan(cliff(flatter.at) + DRONE_CLEARANCE_M);
    }
  });

  it('never tilts flatter than it was asked to, whatever the ground, and is clear of it unless straight down is not', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 8, max: 84, noNaN: true }),
        fc.double({ min: 25, max: 1600, noNaN: true }),
        fc.double({ min: 0, max: 360, noNaN: true }),
        fc.double({ min: 0, max: 120, noNaN: true }),
        fc.double({ min: 41.139, max: 41.143, noNaN: true }),
        (pitch, distanceM, bearing, heightM, edgeLat) => {
          const ground = ([, lat]: LngLat): number => (lat > edgeLat ? heightM : 4);
          const pose: CameraPose = { ...overQuay(pitch, distanceM), bearing };
          const seen = overTheRoofs(pose, ground);
          expect(seen.pitch).toBeLessThanOrEqual(pose.pitch);
          expect(seen.pitch).toBeGreaterThanOrEqual(8);
          expect({ ...seen, pitch: 0 }).toEqual({ ...pose, pitch: 0 });
          const eye = eyeOf(seen);
          if (seen.pitch > 8) expect(eye.altitudeM).toBeGreaterThanOrEqual(ground(eye.at) + DRONE_CLEARANCE_M - 1e-6);
        },
      ),
    );
  });
});
