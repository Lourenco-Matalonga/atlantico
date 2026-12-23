/** The bodywork cutter and the figure's skeleton: the two pieces of modelling every car and every person stands on. */
import * as fc from 'fast-check';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CarBody, SKIN, within, type Frame } from '../games/porto/carBody';
import { STANDING, walkPose } from '../games/porto/gait';
import { GeoBatch } from '../games/porto/geometry';
import { BONE, BONE_COUNT, BONE_FLOATS, Skeleton, rigPose, type BoneRest } from '../games/porto/rig';

const SALOON: readonly Frame[] = [
  [2.25, 0.3, 0.6, 0.7, 0.5, 0.7, 0.63, 0.63, 0.7, 0.6, 0.015],
  [1.42, 0.18, 0.84, 0.905, 0.52, 0.885, 0.865, 0.865, 0.885, 0.84, 0.055],
  [0.25, 0.18, 0.84, 0.905, 0.56, 0.945, 0.875, 0.8, 1.4, 0.6, 0.06],
  [-1.05, 0.18, 0.84, 0.905, 0.58, 0.965, 0.87, 0.8, 1.385, 0.6, 0.055],
  [-2.25, 0.32, 0.62, 0.74, 0.62, 0.9, 0.68, 0.68, 0.9, 0.62, 0.02],
];
const KEYS = ['paint', 'glass', 'seam', 'matte', 'lamp'] as const;
const MATERIALS = Object.fromEntries(KEYS.map((key) => [key, new THREE.MeshBasicMaterial()]));

/** Square metres of skin per material, and every corner of it. */
function survey(body: CarBody): { area: Record<string, number>; total: number; corners: THREE.Vector3[]; normals: THREE.Vector3[] } {
  const batch = new GeoBatch();
  body.into(batch);
  const area: Record<string, number> = {};
  const corners: THREE.Vector3[] = [];
  const normals: THREE.Vector3[] = [];
  for (const mesh of batch.build(MATERIALS).children as THREE.Mesh[]) {
    const position = mesh.geometry.getAttribute('position');
    const normal = mesh.geometry.getAttribute('normal');
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let sum = 0;
    for (let i = 0; i < position.count; i += 3) {
      a.fromBufferAttribute(position, i);
      b.fromBufferAttribute(position, i + 1);
      c.fromBufferAttribute(position, i + 2);
      sum += b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
    }
    for (let i = 0; i < position.count; i += 1) {
      corners.push(new THREE.Vector3().fromBufferAttribute(position, i));
      normals.push(new THREE.Vector3().fromBufferAttribute(normal, i));
    }
    area[mesh.name] = sum;
  }
  return { area, total: Object.values(area).reduce((x, y) => x + y, 0), corners, normals };
}

describe('car bodywork', () => {
  const whole = survey(new CarBody(SALOON));

  it('is one closed skin of plausible size, facing outwards', () => {
    expect(whole.total).toBeGreaterThan(18);
    expect(whole.total).toBeLessThan(30);
    for (const corner of whole.corners) expect(Number.isFinite(corner.x + corner.y + corner.z)).toBe(true);
    for (const normal of whole.normals) expect(normal.length()).toBeCloseTo(1, 3);
    // Out from the middle of the car: the sides look sideways, the roof up.
    const outward = whole.corners.filter((corner, i) => Math.abs(corner.z) < 1.5 && whole.normals[i]!.dot(new THREE.Vector3(corner.x, corner.y - 0.7, 0)) > 0).length;
    expect(outward / whole.corners.filter((corner) => Math.abs(corner.z) < 1.5).length).toBeGreaterThan(0.97);
  });

  it('a cut changes what the skin is made of and never how much of it there is', () => {
    fc.assert(
      fc.property(fc.double({ min: -1.6, max: 1.2, noNaN: true }), fc.double({ min: 0.2, max: 0.9, noNaN: true }), fc.double({ min: 0.3, max: 0.8, noNaN: true }), fc.double({ min: 0.1, max: 0.5, noNaN: true }), fc.constantFrom(0, 0.03, 0.06), (z0, long, y0, tall, grain) => {
        const body = new CarBody(SALOON, { detail: 0.6 });
        body.cut('paint', 'glass', (_x, y, z, part) => (part === SKIN.side ? within(z, y, z0, z0 + long, y0, y0 + tall, 0.03) : -1), '#ffffff', { grain });
        const cut = survey(body);
        expect(cut.total).toBeCloseTo(survey(new CarBody(SALOON, { detail: 0.6 })).total, 4);
        // Two sides of the car, each with a pane no larger than the box asked for.
        expect(cut.area.glass ?? 0).toBeLessThanOrEqual(2 * long * tall * 1.08 + 1e-6);
      }),
      { numRuns: 25 },
    );
  });

  it('a wheel arch is a hole: the skin is gone there, on both sides', () => {
    const body = new CarBody(SALOON);
    body.cut('paint', null, (x, y, z) => (Math.abs(x) < 0.42 ? -1 : 0.376 - Math.hypot(z - 1.42, y - 0.347)));
    const cut = survey(body);
    expect(whole.total - cut.total).toBeGreaterThan(0.3);
    for (const corner of cut.corners) if (Math.abs(corner.x) > 0.5) expect(Math.hypot(corner.z - 1.42, corner.y - 0.347)).toBeGreaterThan(0.36);
  });

  it('a seam is a thin dark line and a recess goes inwards', () => {
    const body = new CarBody(SALOON);
    body.seam('paint', (_x, y, z, part) => (part === SKIN.side && y > 0.3 ? z - 0.4 : 1));
    body.cut('paint', 'matte', (x, y, z) => Math.min(z - 2.1, within(x, y, -0.3, 0.3, 0.45, 0.62, 0.02)), '#000000', { grain: 0.03, sink: 0.04 });
    const cut = survey(body);
    expect(cut.area.seam).toBeGreaterThan(0.004);
    expect(cut.area.seam).toBeLessThan(0.02);
    expect(cut.area.matte).toBeGreaterThan(0.05);
    const nose = (corners: readonly THREE.Vector3[]): number => Math.max(...corners.filter((corner) => Math.abs(corner.x) < 0.2 && corner.y > 0.5 && corner.y < 0.58).map((corner) => corner.z));
    expect(nose(cut.corners)).toBeLessThan(nose(whole.corners) - 0.02);
  });

  it('is drawn with fewer faces for a phone, in the same shape', () => {
    const coarse = survey(new CarBody(SALOON, { detail: 0.3 }));
    expect(coarse.corners.length).toBeLessThan(whole.corners.length / 4);
    expect(coarse.total).toBeCloseTo(whole.total, 0);
  });
});

/** A plain adult, 1.75 m, with the twenty bones in the order the game wants them. */
const BONES: BoneRest[] = (
  [
    ['pelvis', -1, [0, 0.98, 0], [0, 1.08, 0]],
    ['spine1', 0, [0, 1.08, 0], [0, 1.2, 0]],
    ['spine2', 1, [0, 1.2, 0], [0, 1.32, 0]],
    ['spine3', 2, [0, 1.32, 0], [0, 1.46, 0]],
    ['neck', 3, [0, 1.5, 0], [0, 1.58, 0]],
    ['head', 4, [0, 1.58, 0], [0, 1.75, 0]],
    ['clavicleL', 3, [0.03, 1.44, 0], [0.17, 1.44, 0]],
    ['upperarmL', 6, [0.17, 1.44, 0], [0.24, 1.16, 0]],
    ['lowerarmL', 7, [0.24, 1.16, 0], [0.29, 0.9, 0.02]],
    ['handL', 8, [0.29, 0.9, 0.02], [0.3, 0.8, 0.03]],
    ['clavicleR', 3, [-0.03, 1.44, 0], [-0.17, 1.44, 0]],
    ['upperarmR', 10, [-0.17, 1.44, 0], [-0.24, 1.16, 0]],
    ['lowerarmR', 11, [-0.24, 1.16, 0], [-0.29, 0.9, 0.02]],
    ['handR', 12, [-0.29, 0.9, 0.02], [-0.3, 0.8, 0.03]],
    ['thighL', 0, [0.09, 0.94, 0], [0.1, 0.5, 0.01]],
    ['calfL', 14, [0.1, 0.5, 0.01], [0.1, 0.08, -0.02]],
    ['footL', 15, [0.1, 0.08, -0.02], [0.1, 0.01, 0.14]],
    ['thighR', 0, [-0.09, 0.94, 0], [-0.1, 0.5, 0.01]],
    ['calfR', 17, [-0.1, 0.5, 0.01], [-0.1, 0.08, -0.02]],
    ['footR', 18, [-0.1, 0.08, -0.02], [-0.1, 0.01, 0.14]],
  ] as const
).map(([name, parent, head, tail]) => ({ name, parent, head, tail }));

describe('the skeleton', () => {
  it('stands as it was drawn: every bone where it rests, the feet on the ground', () => {
    const skeleton = new Skeleton(BONES);
    const out = new Float32Array(BONE_COUNT * BONE_FLOATS);
    skeleton.pose(rigPose(STANDING, 0, STANDING.spread), out, 0);
    for (const value of out) expect(Number.isFinite(value)).toBe(true);
    expect(skeleton.places[BONE.head]!.y).toBeGreaterThan(1.5);
    expect(skeleton.places[BONE.head]!.y).toBeLessThan(1.65);
    for (const foot of [BONE.footL, BONE.footR]) expect(Math.abs(skeleton.places[foot]!.y - 0.08)).toBeLessThan(0.06);
    expect(skeleton.places[BONE.handL]!.x).toBeGreaterThan(0.15);
    expect(skeleton.places[BONE.handR]!.x).toBeLessThan(-0.15);
  });

  it('keeps every limb its own length through a walk and a run', () => {
    const skeleton = new Skeleton(BONES);
    const out = new Float32Array(BONE_COUNT * BONE_FLOATS);
    const lengths = (): number[] => BONES.map((bone, i) => (bone.parent < 0 ? 0 : skeleton.places[i]!.distanceTo(skeleton.places[bone.parent]!)));
    skeleton.pose(rigPose(STANDING, 0, STANDING.spread), out, 0);
    const rest = lengths();
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0.3, max: 7, noNaN: true }), (cycle, speedMs) => {
        const joints = walkPose(cycle, speedMs, skeleton.legs);
        skeleton.pose(rigPose(joints, 0, joints.spread), out, 0);
        lengths().forEach((length, i) => expect(length).toBeCloseTo(rest[i]!, 4));
        // No knee or elbow ever bends the wrong way far enough to put a foot above the hips.
        for (const foot of [BONE.footL, BONE.footR]) expect(skeleton.places[foot]!.y).toBeLessThan(skeleton.places[BONE.pelvis]!.y);
      }),
      { numRuns: 60 },
    );
  });

  it('puts a hand where it is told to, when that is within reach', () => {
    const skeleton = new Skeleton(BONES);
    const out = new Float32Array(BONE_COUNT * BONE_FLOATS);
    fc.assert(
      fc.property(fc.double({ min: 0.05, max: 0.3, noNaN: true }), fc.double({ min: 1.0, max: 1.4, noNaN: true }), fc.double({ min: 0.2, max: 0.42, noNaN: true }), (x, y, z) => {
        const pose = rigPose(STANDING, 0, STANDING.spread);
        const to = new THREE.Vector3(x, y, z);
        // Within the length of the arm from the shoulder, and not folded up against it.
        const away = to.distanceTo(new THREE.Vector3(0.17, 1.44, 0));
        fc.pre(away < 0.5 && away > 0.2);
        const arms = [{ ...pose.arms[0], reach: { to, elbow: new THREE.Vector3(0.5, -1, -0.2), share: 1 } }, pose.arms[1]] as const;
        skeleton.pose({ ...pose, arms }, out, 0);
        expect(skeleton.places[BONE.handL]!.distanceTo(to)).toBeLessThan(0.03);
      }),
      { numRuns: 40 },
    );
  });
});
