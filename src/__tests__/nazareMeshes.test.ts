import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { lipSection } from '../games/nazare/barrelLip';
import { footGeometry, handGeometry, headGeometry } from '../games/nazare/figure';
import { buildFort, buildFresnel, buildLighthouse, buildTown } from '../games/nazare/fortress';
import { Atmosphere } from '../games/nazare/atmosphere';
import { createRandom } from '../games/nazare/noiseTexture';
import { SAFE_GLSL } from '../games/nazare/safeGlsl';
import { RailFan, SprayPool, thrown, type RailThrow } from '../games/nazare/spray';
import { bend } from '../games/nazare/surferMesh';
import { buildMist, buildRockwork, buildShore } from '../games/nazare/terrain';
import { boardFittings, boardShell, deckY, skiGeometry } from '../games/nazare/watercraft';
import { SHORE_Z, createWaveUniforms } from '../games/nazare/waterShader';
import { SWELL_CONFIGS, waveHeight, waveParams } from '../games/nazare/waveMath';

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

  it('gives the tow gun a rockered deck: nose and tail sit higher than the middle', () => {
    expect(deckY(0.82)).toBeGreaterThan(deckY(0));
    expect(deckY(-0.82)).toBeGreaterThan(deckY(0));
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

describe('nazaré spray', () => {
  const env = new Atmosphere(new THREE.Scene(), new THREE.Texture(), 'golden', 0).uniforms;
  const wave = waveParams(20, SWELL_CONFIGS.nazare22, 3);
  const x = 400;
  const z = -60;
  const from: RailThrow = { x, y: waveHeight(wave, x, z), z, vx: 6, vy: 9, vz: 3, power: 1 };

  it('throws a rooster tail that climbs off the rail, arcs over and comes back down', () => {
    const height = (t: number): number => thrown(0, 9, 1, t, 9.8);
    expect(height(0)).toBe(0);
    expect(height(0.6)).toBeGreaterThan(2);
    expect(height(1.9)).toBeLessThan(height(0.6));

    const fan = new RailFan(env);
    for (let i = 0; i < 40; i += 1) fan.update(wave, { ...from, x: from.x + i * 0.3 }, 1 / 60);
    const { geometry } = fan.mesh;
    expect(geometry.drawRange.count).toBeGreaterThan(500);
    const position = Array.from(geometry.getAttribute('position').array);
    expect(position.every(Number.isFinite)).toBe(true);
    // Well over the surfer's head by the far end.
    const tops = position.filter((_, i) => i % 3 === 1);
    expect(Math.max(...tops) - from.y).toBeGreaterThan(2);
    // Every slice starts on the rail at full strength and the oldest has already faded.
    const strength = (row: number): number => geometry.getAttribute('fan').getZ(row * 9 + 8);
    expect(strength(2)).toBeGreaterThan(strength(28));
  });

  it('dies away once the rail comes out, and leaves nothing behind', () => {
    const fan = new RailFan(env);
    for (let i = 0; i < 20; i += 1) fan.update(wave, from, 1 / 60);
    for (let i = 0; i < 120; i += 1) fan.update(wave, { ...from, power: 0 }, 1 / 60);
    expect(fan.mesh.geometry.drawRange.count).toBe(0);
  });

  it('recycles its oldest drops and clears to nothing', () => {
    const pool = new SprayPool(8, createWaveUniforms(), env);
    const drop = { ...from, life: 1, size: 0.3, grow: 1, alpha: 1, wet: 1, gravity: 9.8, drag: 0.5 };
    for (let i = 0; i < 20; i += 1) pool.emit(drop);
    pool.update(0.1);
    const size = pool.mesh.geometry.getAttribute('size');
    expect(Array.from(size.array).filter((s) => s > 0)).toHaveLength(8);
    pool.update(1);
    expect(Array.from(size.array).every((s) => s === 0)).toBe(true);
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

  it('never takes a raw pow() or normalize(), which are NaN at zero', () => {
    const raw: string[] = [];
    for (const [file, source] of Object.entries(sources)) {
      // The guards themselves, the wave twin (its base is clamped and run against the CPU), and plain TypeScript.
      if (/safeGlsl|waveGlsl|noiseTexture/.test(file)) continue;
      for (const [call] of source.matchAll(/(?<![.\w])(?:pow|normalize|inversesqrt)\(.*/g)) raw.push(`${file}: ${call}`);
      for (const [call] of source.matchAll(/(?<![.\w?]\s*)atan\([^,\n]+,[^)\n]+\)/g)) {
        if (!source.includes(`? ${call}`)) raw.push(`${file}: unguarded ${call}`);
      }
    }
    expect(raw).toEqual([]);
  });

  it('hands every program the guards it calls', () => {
    const missing: string[] = [];
    let programs = 0;
    for (const [file, source] of Object.entries(sources)) {
      for (const [, name, body] of source.matchAll(/const (\w+) = \/\* glsl \*\/ `([^`]*void main[^`]*)`/g)) {
        programs += 1;
        if (/\b(?:safePow|safeUnit|grazing)\(/.test(body!) && !/\$\{(?:SAFE|ENV)_GLSL\}/.test(body!)) missing.push(`${file}: ${name!}`);
      }
    }
    expect(programs).toBeGreaterThan(12);
    expect(missing).toEqual([]);
  });

  it('has guards that hold at the worst inputs a GPU can feed them', () => {
    const body = /float safePow\(float base, float e\) \{ return (.*?); \}/.exec(SAFE_GLSL)?.[1];
    expect(body).toBeDefined();
    const safePow = new Function('base', 'e', 'pow', 'max', `return ${body!};`) as (b: number, e: number, p: typeof Math.pow, m: typeof Math.max) => number;
    for (const base of [-1, -1e-7, 0, 1e-9, 0.5, 1]) {
      for (const e of [0.52, 1.25, 4, 60]) expect(Number.isFinite(safePow(base, e, Math.pow, Math.max))).toBe(true);
    }
    expect(safePow(0.5, 2, Math.pow, Math.max)).toBeCloseTo(0.25);
  });
});
