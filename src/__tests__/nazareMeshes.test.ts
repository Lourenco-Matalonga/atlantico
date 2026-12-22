import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { lipSection } from '../games/nazare/barrelLip';
import { footGeometry, handGeometry, headGeometry } from '../games/nazare/figure';
import { buildFort, buildFresnel, buildLighthouse, buildTown } from '../games/nazare/fortress';
import { createRandom } from '../games/nazare/noiseTexture';
import { bend } from '../games/nazare/surferMesh';
import { buildMist, buildRockwork, buildShore } from '../games/nazare/terrain';
import { boardFittings, boardShell, deckY, skiGeometry } from '../games/nazare/watercraft';
import { SHORE_Z } from '../games/nazare/waterShader';

/** Every number is finite, every index is in range and every normal is a unit vector. */
function expectSound(geometry: THREE.BufferGeometry, name: string): void {
  const position = geometry.getAttribute('position');
  expect(position.count, name).toBeGreaterThan(0);
  for (const [key, attribute] of Object.entries(geometry.attributes)) {
    expect(Array.from(attribute.array).every(Number.isFinite), `${name}.${key} is finite`).toBe(true);
  }
  if (geometry.index) {
    expect(Array.from(geometry.index.array).every((i) => i < position.count), `${name} indices`).toBe(true);
  }
  const normal = geometry.getAttribute('normal');
  if (!normal) return;
  let worst = 0;
  for (let i = 0; i < normal.count; i += 1) {
    worst = Math.max(worst, Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1));
  }
  expect(worst, `${name} normals`).toBeLessThan(0.02);
}

const triangles = (g: THREE.BufferGeometry): number => (g.index?.count ?? g.getAttribute('position').count) / 3;

describe('nazaré meshes', () => {
  it('builds sound figures and craft', () => {
    const parts = {
      head: headGeometry('#ffffff', '#ff5500'),
      hand: handGeometry('#aa7755', 0.5),
      foot: footGeometry('#111111', '#222222'),
      board: boardShell(),
      fittings: boardFittings(0.4, -0.4),
      ski: skiGeometry(),
    };
    for (const [name, geometry] of Object.entries(parts)) expectSound(geometry, name);
  });

  it('builds a sound headland, fort, lighthouse and town', () => {
    const parts = {
      fort: buildFort(),
      lighthouse: buildLighthouse(),
      fresnel: buildFresnel(),
      town: buildTown(createRandom(7), 40),
      shore: buildShore('low', SHORE_Z),
    };
    for (const [name, geometry] of Object.entries(parts)) expectSound(geometry, name);
  });

  it('spends fewer triangles on the coast for weaker machines', () => {
    const [low, medium, high] = (['low', 'medium', 'high'] as const).map((tier) => {
      const { rock, apron, impacts } = buildRockwork(tier);
      expectSound(rock, `${tier} rock`);
      expectSound(apron, `${tier} apron`);
      expect(impacts.length).toBeGreaterThan(0);
      expectSound(buildMist(impacts, 4, 4), `${tier} mist`);
      return triangles(rock);
    });
    expect(low!).toBeLessThan(medium!);
    expect(medium!).toBeLessThan(high!);
  });

  it('gives the gun a rockered deck: nose and tail sit higher than the middle', () => {
    expect(deckY(1.2)).toBeGreaterThan(deckY(0));
    expect(deckY(-1.2)).toBeGreaterThan(deckY(0));
  });

  it('closes the lip section over the nose, crest to tip and back', () => {
    const loop = lipSection(12, 5);
    expect(loop[0]).toEqual({ s: 0, round: 0 });
    expect(loop.at(-1)).toEqual({ s: 0, round: 1 });
    expect(loop.filter((point) => point.s === 1).length).toBe(6);
    for (let i = 1; i < loop.length; i += 1) expect(loop[i]!.round).toBeGreaterThanOrEqual(loop[i - 1]!.round);
  });

  it('never stretches a limb, wherever the hand is asked to go', () => {
    const random = createRandom(22);
    const point = (): THREE.Vector3 => new THREE.Vector3(random(), random(), random()).subScalar(0.5).multiplyScalar(6);
    for (let i = 0; i < 2000; i += 1) {
      const root = point();
      // Now and then ask for the shoulder itself, or for a pole along the arm.
      const end = i % 50 === 0 ? root.clone() : point();
      const pole = i % 40 === 0 ? end.clone().sub(root) : point();
      const upper = 0.2 + 0.4 * random();
      const lower = 0.2 + 0.4 * random();
      const joint = new THREE.Vector3();
      bend(root, end, upper, lower, pole, joint);
      expect(joint.distanceTo(root)).toBeCloseTo(upper, 4);
      expect(joint.distanceTo(end)).toBeCloseTo(lower, 4);
    }
  });
});

describe('nazaré shaders', () => {
  const sources = import.meta.glob<string>('../games/nazare/*.ts', { query: '?raw', import: 'default', eager: true });

  it('never calls smoothstep with its edges reversed, which GLSL leaves undefined', () => {
    const reversed: string[] = [];
    let seen = 0;
    for (const [file, source] of Object.entries(sources)) {
      for (const [call, lo, hi] of source.matchAll(/smoothstep\((-?\d+\.\d+), (-?\d+\.\d+),/g)) {
        seen += 1;
        if (Number(lo) >= Number(hi)) reversed.push(`${file}: ${call}`);
      }
    }
    expect(seen).toBeGreaterThan(50);
    expect(reversed).toEqual([]);
  });
});
