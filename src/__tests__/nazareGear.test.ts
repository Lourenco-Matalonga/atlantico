/** The surfer's own things: the helmet and what is under it, the boots in their straps, the board under them and the rope between the two. */
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { footGeometry, headGeometry, visorGeometry } from '../games/nazare/figure';
import { Leash } from '../games/nazare/leash';
import { BOARD_ORDER, QUIVER } from '../games/nazare/quiver';
import { SurferMesh } from '../games/nazare/surferMesh';
import { setStage } from './nazareStage';

beforeAll(setStage);

const box = (geometry: THREE.BufferGeometry): THREE.Box3 => new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position') as THREE.BufferAttribute);
const finite = (geometry: THREE.BufferGeometry): boolean => Object.values(geometry.attributes).every(({ array }) => Array.from(array).every(Number.isFinite));

describe('the head', () => {
  const head = headGeometry('#f3f0e8', '#e0432a');
  const visor = visorGeometry();

  it('is a helmet on a head and not an egg: longer than it is wide, flat at the sides, the same on both', () => {
    expect(finite(head)).toBe(true);
    const size = box(head).getSize(new THREE.Vector3());
    const { min, max } = box(head);
    expect(size.z / size.x).toBeGreaterThan(1.05);
    expect(size.y / size.x).toBeGreaterThan(1.05);
    expect(max.x).toBeCloseTo(-min.x, 2);
    // Life size, helmet and all.
    expect(size.y).toBeGreaterThan(0.24);
    expect(size.y).toBeLessThan(0.42);
    expect(size.x).toBeLessThan(0.3);
  });

  it('wears the visor in front of the face, inside the width of the shell', () => {
    expect(finite(visor)).toBe(true);
    const face = box(visor);
    expect(face.getCenter(new THREE.Vector3()).z).toBeGreaterThan(0.04);
    expect(face.max.x).toBeLessThan(box(head).max.x + 0.01);
    expect(face.max.x).toBeCloseTo(-face.min.x, 2);
  });

  it('wears the cuff of the leash on one ankle only', () => {
    const count = (geometry: THREE.BufferGeometry): number => geometry.getAttribute('position').count;
    const plain = footGeometry('#111111', '#222222');
    const cuffed = footGeometry('#111111', '#222222', '#e0432a');
    expect(finite(cuffed)).toBe(true);
    expect(count(cuffed)).toBeGreaterThan(count(plain));
  });
});

describe('the leash', () => {
  const ankle = new THREE.Vector3(-0.35, 0.18, 0);
  const plug = new THREE.Vector3(-0.8, 0.08, 0);
  const lens = new THREE.Vector3(-6, 2, 1);
  const flat = (): number => 0;
  const centre = (leash: Leash): THREE.Vector3[] => {
    const position = leash.mesh.geometry.getAttribute('position');
    return Array.from({ length: position.count / 6 }, (_, ring) => {
      const at = new THREE.Vector3();
      for (let i = 0; i < 6; i += 1) at.add(new THREE.Vector3().fromBufferAttribute(position, ring * 6 + i));
      return at.divideScalar(6);
    });
  };
  const trailing = (flow: THREE.Vector3, seconds = 2, fps = 60): Leash => {
    const leash = new Leash();
    for (let i = 0; i < seconds * fps; i += 1) leash.update(ankle, plug, flow, flat, lens, i / fps, 1 / fps);
    return leash;
  };

  it('is tied at both ends and streams out behind, on the water and not in it', () => {
    const leash = trailing(new THREE.Vector3(-18, 0, 0));
    const line = centre(leash);
    expect(line[0]!.distanceTo(ankle)).toBeLessThan(0.03);
    expect(line.at(-1)!.distanceTo(plug)).toBeLessThan(0.03);
    expect(leash.bight.x).toBeLessThan(plug.x - 0.35);
    expect(leash.wet).toBeGreaterThan(0.2);
    for (const at of line) expect(at.y).toBeGreaterThan(0);
  });

  it('is never longer than it is, wherever the water takes it', () => {
    for (const flow of [[-18, 0, 0], [4, 0, 22], [0, -14, 3], [0, 0, 0], [30, 8, -30]] as const) {
      const line = centre(trailing(new THREE.Vector3(...flow)));
      const length = line.slice(1).reduce((sum, at, i) => sum + at.distanceTo(line[i]!), 0);
      expect(length, flow.join()).toBeLessThan(2.25);
      expect(line.every(({ x, y, z }) => Number.isFinite(x + y + z))).toBe(true);
    }
  });

  it('pulls straight when the board and the surfer part company', () => {
    const leash = new Leash();
    const far = new THREE.Vector3(1.6, 0.3, 0.4);
    for (let i = 0; i < 60; i += 1) leash.update(ankle, far, new THREE.Vector3(-3, 0, 0), flat, lens, i / 60, 1 / 60);
    const line = centre(leash);
    const straight = new THREE.Line3(ankle, far);
    const nearest = new THREE.Vector3();
    for (const at of line) expect(straight.closestPointToPoint(at, true, nearest).distanceTo(at)).toBeLessThan(0.2);
  });

  it('hangs the same way whatever the frame rate', () => {
    const [slow, fast] = [20, 144].map((fps) => trailing(new THREE.Vector3(-15, 0, 4), 3, fps).bight.clone());
    expect(slow!.distanceTo(fast!)).toBeLessThan(0.12);
  });
});

describe('the surfer', () => {
  it('stands on one board at a time, straps, fins and all, and is handed the next one whole', () => {
    const surfer = new SurferMesh(1, 1, undefined, 'gun');
    surfer.group.updateMatrixWorld(true);
    /** Length of everything visible that is as long as a board and flat. */
    const underfoot = (): number[] => {
      const found: number[] = [];
      surfer.group.traverseVisible((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const size = box(child.geometry as THREE.BufferGeometry).getSize(new THREE.Vector3());
        if (size.x > 1.5 && size.y < 0.6 && size.z > 0.3) found.push(size.x);
      });
      return found;
    };
    for (const id of [...BOARD_ORDER, 'gun', 'twin'] as const) {
      surfer.setBoard(id);
      const boards = underfoot();
      expect(boards, id).toHaveLength(1);
      expect(Math.abs(boards[0]! - QUIVER[id].shape.length)).toBeLessThan(0.05);
    }
    surfer.dispose();
  });
});
