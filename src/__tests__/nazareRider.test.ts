import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { JOINTS, NECK, Ragdoll, gazeOf, railOf, touchWall, turnHead, type RagJoint } from '../games/nazare/riderPose';
import { BOARD_ORDER, QUIVER } from '../games/nazare/quiver';
import { climbOf, createSurfState } from '../games/nazare/surfPhysics';
import type { SurfState } from '../games/nazare/types';
import { SWELL_CONFIGS, sampleWaveAt, waveHeight, waveLineX, waveParams, waveCrestZ } from '../games/nazare/waveMath';
import { SIDES, type Dir } from './nazareBots';

/** A surfer already up and riding, doing whatever `over` says. */
function riding(dir: Dir, climb: number, faceU: number, over: Partial<SurfState> = {}): SurfState {
  const base = createSurfState('nazare22', 3);
  return {
    ...base,
    phase: 'riding',
    direction: dir,
    heading: dir * (Math.PI / 2 + climb),
    wave: { ...base.wave, faceU, barrelDepth: 0 },
    ...over,
  };
}

describe.each(SIDES)('eyes, wall on side %i', (dir) => {
  it('looks up at the lip while the board is still coming off the bottom', () => {
    const cruising = gazeOf(riding(dir, 0, 0.75));
    const turning = gazeOf(riding(dir, 0, 0.75, { carveG: 2.5 * dir, turnLoad: 0.7 }));
    expect(turning.yaw).toBeGreaterThan(cruising.yaw + 0.5);
    expect(turning.pitch).toBeGreaterThan(0.4);
  });

  it('turns right back at the foam on a cutback', () => {
    const { yaw } = gazeOf(riding(dir, -1.2, 0.4, { carveG: -2.5 * dir, cutbackSwing: 1.2 }));
    // Past the nose, away from the wall, as far round as a neck and shoulders go.
    expect(yaw).toBeLessThan(-1.5);
  });

  it('stares down the line and out of the tube, wherever the nose points', () => {
    for (const climb of [-0.4, 0, 0.4]) {
      const deep = riding(dir, climb, 0.5, { inBarrel: true });
      const { yaw, pitch } = gazeOf({ ...deep, wave: { ...deep.wave, barrelDepth: 0.9 } });
      expect(yaw + climbOf(deep.heading, dir)).toBeCloseTo(0, 5);
      expect(Math.abs(pitch)).toBeLessThan(0.15);
    }
  });

  it('is the same look on either wall', () => {
    const state = (d: Dir): SurfState => riding(d, 0.3, 0.6, { carveG: 1.7 * d, turnLoad: 0.4, cutbackSwing: 0.2 });
    expect(gazeOf(state(dir))).toEqual(gazeOf(state(dir > 0 ? -1 : 1)));
  });
});

describe('neck', () => {
  it('leads with the eyes, brings the shoulders and never turns further than a neck can', () => {
    for (let gaze = -1; gaze <= 4; gaze += 0.1) {
      for (const shoulders of [0.3, 0.72, 1.6]) {
        const turned = turnHead(gaze, shoulders, 0.4);
        expect(Math.abs(turned.head - turned.shoulders)).toBeLessThanOrEqual(NECK + 1e-9);
        // The torso always moves toward the look, never away from it.
        expect(Math.sign(turned.shoulders - shoulders) * Math.sign(gaze - shoulders)).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('rail', () => {
  it('buries the inside rail deeper and stomps the tail harder the more the turn pulls', () => {
    let last = railOf(0, 0.6, 0);
    for (const g of [0.8, 1.6, 2.4, 3.2]) {
      const set = railOf(g, 0.6, 0.3);
      expect(set.edge).toBeGreaterThan(last.edge);
      expect(set.dig).toBeGreaterThan(last.dig);
      expect(set.stomp).toBeGreaterThan(last.stomp);
      last = set;
    }
    // Past forty degrees, and the board further over than the body.
    expect(last.edge).toBeGreaterThan(0.7);
    expect(last.edge).toBeGreaterThan(last.incline);
  });

  it('never puts the whole deck under: in a hard turn the outside rail stands clear of the water on every board', () => {
    for (const id of BOARD_ORDER) {
      for (const g of [1.5, 2, 3, 4]) {
        for (const lean of [0.3, 0.7, 1]) {
          for (const load of [0, 0.5, 1]) {
            const { edge, dig, stomp } = railOf(g, lean, load);
            const { beam } = QUIVER[id].shape;
            // The stomp pivots on the front foot, so the middle of the board goes down a little with the tail.
            const middle = -dig - 0.24 * Math.sin(stomp);
            expect(middle + beam * Math.sin(edge), `${id} at ${g} g, outside`).toBeGreaterThan(0.05);
            expect(middle - beam * Math.sin(edge), `${id} at ${g} g, inside`).toBeLessThan(-0.12);
          }
        }
      }
    }
  });

  it('keeps the hips up the wall when the turn falls away downhill, instead of lying down with the board', () => {
    const flat = railOf(-2.2, -0.8, 0.5);
    const steep = railOf(-2.2, -0.8, 0.5, 1);
    expect(Math.sign(steep.edge)).toBe(Math.sign(flat.edge));
    expect(Math.abs(steep.edge)).toBeLessThan(Math.abs(flat.edge));
    expect(Math.sign(steep.incline)).toBe(-Math.sign(steep.edge));
    // No further apart than knees and ankles can take.
    expect(Math.abs(steep.edge - steep.incline)).toBeLessThan(1);
  });

  it('is a mirror image to the left, and flat when nothing is happening', () => {
    const right = railOf(2.2, 0.8, 0.5);
    const left = railOf(-2.2, -0.8, 0.5);
    expect(left).toEqual({ ...right, edge: -right.edge, incline: -right.incline });
    expect(Math.abs(railOf(0, 0, 0).edge)).toBe(0);
  });
});

describe('trailing hand', () => {
  it.each(SIDES)('lands on the real water of a steep wall, side %i', (dir) => {
    const wave = waveParams(20, SWELL_CONFIGS.nazare22, 3);
    const surface = (x: number, z: number): number => waveHeight(wave, x, z);
    const x = waveLineX(wave, dir, 12);
    const z = waveCrestZ(x) - 0.42 * wave.width;
    const { gradX, gradZ, height } = sampleWaveAt(wave, x, z);
    const touch = touchWall(surface, { x, y: height + 1, z }, gradX, gradZ, 1);
    expect(touch.y).toBeCloseTo(surface(touch.x, touch.z), 6);
    expect(touch.hold).toBeGreaterThan(0.5);
    expect(Math.hypot(touch.x - x, touch.z - z)).toBeLessThanOrEqual(1 + 1e-9);
  });

  it('lets go when there is no wall to touch, and never divides by nothing', () => {
    expect(touchWall(() => -10, { x: 0, y: 1, z: 0 }, 0, 1, 1).hold).toBe(0);
    const lost = touchWall(() => 0, { x: 0, y: 0.4, z: 0 }, 0, 0, 1);
    expect(Object.values(lost).every(Number.isFinite)).toBe(true);
  });
});

describe('tumble', () => {
  const standing = (): Record<RagJoint, THREE.Vector3> => ({
    hip: new THREE.Vector3(-0.08, 0.68, -0.1),
    chest: new THREE.Vector3(0.05, 1.11, 0),
    frontHand: new THREE.Vector3(0.58, 0.98, 0.26),
    backHand: new THREE.Vector3(-0.6, 1, -0.06),
    frontFoot: new THREE.Vector3(0.4, 0.2, 0),
    backFoot: new THREE.Vector3(-0.42, 0.2, 0),
  });
  const travelled = (doll: Ragdoll, seconds: number, calm: number): number => {
    let moved = 0;
    const last = doll.at.chest.clone();
    for (let t = 0; t < seconds; t += 1 / 60) {
      doll.step(1 / 60, calm);
      moved += last.distanceTo(doll.at.chest);
      last.copy(doll.at.chest);
    }
    return moved / seconds;
  };

  it.each(SIDES)('throws the body about without ever pulling it apart, side %i', (dir) => {
    const doll = new Ragdoll();
    doll.start(standing(), dir);
    for (let i = 0; i < 240; i += 1) {
      doll.step(1 / 60, 0);
      for (const joint of JOINTS) {
        expect(doll.at[joint].toArray().every(Number.isFinite)).toBe(true);
        expect(doll.at[joint].length()).toBeLessThan(3);
      }
      expect(doll.at.hip.distanceTo(doll.at.chest)).toBeGreaterThan(0.34);
      expect(doll.at.hip.distanceTo(doll.at.chest)).toBeLessThan(0.53);
      expect(doll.at.hip.distanceTo(doll.at.frontFoot)).toBeLessThan(1);
      expect(doll.at.chest.distanceTo(doll.at.backHand)).toBeLessThan(0.72);
    }
  });

  it('goes over the falls first, then comes up and treads water with the head on top', () => {
    const doll = new Ragdoll();
    doll.start(standing(), 1);
    const churning = travelled(doll, 1.2, 0);
    travelled(doll, 2.5, 1);
    const floating = travelled(doll, 1.5, 1);
    expect(churning).toBeGreaterThan(3 * floating);
    expect(floating).toBeGreaterThan(0);
    expect(doll.at.chest.y).toBeGreaterThan(doll.at.hip.y + 0.3);
    expect(doll.at.hip.y).toBeGreaterThan(doll.at.frontFoot.y);
    // One arm up for the ski.
    expect(doll.at.frontHand.y).toBeGreaterThan(doll.at.chest.y);
  });

  it('is the same fall at any frame rate', () => {
    const [fast, slow] = [1 / 90, 1 / 30].map((dt) => {
      const doll = new Ragdoll();
      doll.start(standing(), 1);
      for (let i = 0; i < Math.round(1 / dt); i += 1) doll.step(dt, 0);
      return doll.at.chest;
    });
    expect(fast!.distanceTo(slow!)).toBeLessThan(0.08);
  });
});
