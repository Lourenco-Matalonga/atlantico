/** Three boards that really ride differently, none of them better than the rest, and all of them the same to the left as to the right. */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BOARD_ORDER, QUIVER, halfWidth, isBoardId, type BoardId } from '../games/nazare/quiver';
import type { SurfState, SwellPreset } from '../games/nazare/types';
import { boardFittings, boardShell, deckY, leashPlug } from '../games/nazare/watercraft';
import { SWELL_CONFIGS, SWELL_ORDER } from '../games/nazare/waveMath';
import { ended, onTheFace, run, type Bot, type Dir } from './nazareBots';
import { REGULAR, attempt, expert, human, mean, midFace, ride, tucking } from './nazarePlayers';

// Whole rides are simulated here: on a busy machine that takes longer than the usual five seconds.
vi.setConfig({ testTimeout: 120_000 });
// Let the worker report between tests: it is taken for dead after a minute of silence.
afterEach(() => new Promise((done) => setTimeout(done)));

const DIRS = [-1, 1] as const;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const onBoard = (board: BoardId, preset: SwellPreset, dir: Dir, q: number, u: number, extra: Partial<SurfState> = {}): SurfState => onTheFace(preset, dir, q, u, { ...extra, board });

/** Something a board does, measured on it: the same start and the same hands for all three. */
const across = (measure: (board: BoardId) => number): Record<BoardId, number> => ({ gun: measure('gun'), pin: measure('pin'), twin: measure('twin') });

describe('the quiver', () => {
  it('has the three boards, each its own size, tint, tail and fins', () => {
    expect(BOARD_ORDER.map((id) => `${QUIVER[id].size} ${QUIVER[id].name}`)).toEqual([`6'2" Carbon Tow Gun`, `6'6" Canyon Tube Pin`, `5'10" Praia Slab Twin`]);
    for (const key of ['length', 'beam', 'tail', 'nose', 'rocker', 'fins', 'tint', 'stringer'] as const) {
      expect(new Set(BOARD_ORDER.map((id) => QUIVER[id].shape[key])).size, key).toBe(3);
    }
    // The name on the board is the length of the board, to an inch.
    for (const id of BOARD_ORDER) {
      const [feet, inches] = QUIVER[id].size.match(/\d+/g)!.map(Number) as [number, number];
      expect(Math.abs(QUIVER[id].shape.length - (feet * 12 + inches) * 0.0254)).toBeLessThan(0.0254);
    }
    expect(BOARD_ORDER.every(isBoardId)).toBe(true);
    expect([null, undefined, 'foamie', 3, {}].some(isBoardId)).toBe(false);
  });

  it('gives nothing away for free: whatever is better on one board is worse on it somewhere else', () => {
    expect(new Set(Object.values({ ...QUIVER.gun.hull, tube: 1 }))).toEqual(new Set([1]));
    for (const id of ['pin', 'twin'] as const) {
      const { turn, roll, track, chatter, drag, drive, pop, bite, tube } = QUIVER[id].hull;
      const gains = [turn - 1, roll - 1, track - 1, 1 - chatter, 1 - drag, drive - 1, pop - 1, bite - 1, tube];
      expect(Math.max(...gains), id).toBeGreaterThan(0.1);
      expect(Math.min(...gains), id).toBeLessThan(0);
    }
  });

  it('turns tightest on the twin and widest on the pin', () => {
    const swing = across((board) =>
      mean(SWELL_ORDER.map((preset) => {
        const { state } = run(onBoard(board, preset, 1, 34, 0.55), () => ({ steer: 1 }), 0.55);
        return Math.abs(state.heading - Math.PI / 2);
      })),
    );
    expect(swing.twin).toBeGreaterThan(1.05 * swing.gun);
    expect(swing.pin).toBeLessThan(0.98 * swing.gun);
  });

  it('flies highest off the lip on the twin', () => {
    const height = across((board) =>
      mean(SWELL_ORDER.map((preset) => {
        const speed = 1.12 * SWELL_CONFIGS[preset].peelSpeed;
        const ramp = onBoard(board, preset, 1, 28, 0.18, { heading: Math.PI / 2 + 0.72, speed, climbedFrom: 0.6 });
        const { trace } = run(ramp, (s) => (s.lipPlay === 'air' ? { steer: -0.25 } : { steer: 0.4, pump: true }), 4, (s) => s.events.some((e) => e.type === 'air') || ended(s));
        return Math.max(...trace.map((s) => s.air));
      })),
    );
    expect(height.twin).toBeGreaterThan(1.12 * height.gun);
    expect(height.pin).toBeLessThan(height.gun);
  });

  it('gets the most out of the tube on the pin', () => {
    // The same people looking for barrels on the same waves, both ways: what the tubes they came out of were worth.
    const paid = across((board) =>
      mean((['nazare22', 'giant30'] as const).flatMap((preset) => SEEDS.flatMap((seed) => DIRS.map((dir) => ride(preset, seed, human(dir, attempt('barrelExit'), REGULAR, seed), undefined, undefined, 60, board).events.reduce((sum, e) => sum + (e.type === 'barrelExit' ? e.bonus : 0), 0))))),
    );
    expect(paid.pin).toBeGreaterThan(1.05 * paid.gun);
    expect(paid.pin).toBeGreaterThan(1.1 * paid.twin);
    // And somebody who only tucks in whenever the lip comes over gets out of more of them.
    const made = across((board) => mean(SEEDS.flatMap((seed) => DIRS.map((dir) => ride('nazare22', seed, human(dir, tucking(midFace), REGULAR, seed), undefined, undefined, 60, board).made))));
    expect(made.pin).toBeGreaterThan(made.gun);
    expect(made.pin).toBeGreaterThan(made.twin);
  });
});

describe.each(BOARD_ORDER)('on the %s', (board) => {
  it('answers the rail the same on either wall', () => {
    // Turns, trim, pumping and airs from the same place on both walls. `nazareFair` compares whole rides.
    const moves: [string, (dir: Dir) => Bot, number][] = [
      ['up the wall', (dir) => () => ({ steer: dir }), 0.55],
      ['down the wall', (dir) => () => ({ steer: -dir, trim: -1 }), 0.3],
      ['pumping', (dir) => (s) => ({ steer: dir * Math.sin(3 * s.t), pump: s.t % 1 < 0.4, trim: 1 }), 0.34],
    ];
    for (const preset of SWELL_ORDER) {
      for (const [name, bot, u] of moves) {
        const [left, right] = DIRS.map((dir) => run(onBoard(board, preset, dir, 34, u), bot(dir), 1.2).trace);
        for (let i = 0; i < right!.length; i += 6) {
          const l = left![i]!;
          const r = right![i]!;
          // Everything is mirrored but the chop on the water, whatever the board: worth a foot in 25 m at the most, and a breath of speed.
          expect(Math.abs(l.heading + r.heading), `${preset} ${name}`).toBeLessThan(0.012);
          expect(Math.abs(l.lean + r.lean)).toBeLessThan(0.01);
          expect(Math.abs(l.x + r.x)).toBeLessThan(0.3);
          expect(Math.abs(l.speed - r.speed)).toBeLessThan(0.03 * r.speed);
        }
      }
    }
  });

  it('carries a beginner who only tries to stay mid-face as well as the gun does, near enough', () => {
    const typical = (on: BoardId): number => mean(SWELL_ORDER.flatMap((preset) => SEEDS.flatMap((seed) => DIRS.map((dir) => ride(preset, seed, human(dir, midFace, REGULAR, seed), undefined, undefined, 60, on).seconds))));
    expect(typical(board)).toBeGreaterThan(0.85 * typical('gun'));
  });

  it('does not surf by itself, and pays somebody who can', () => {
    const score = (steer: 'held' | 'expert'): number =>
      mean(SEEDS.flatMap((seed) => DIRS.map((dir) => ride('nazare22', seed, human(dir, steer === 'held' ? () => ({ side: 1, shift: true }) : expert(), REGULAR, seed), undefined, undefined, 60, board).score)));
    expect(score('held')).toBeLessThan(0.35 * score('expert'));
  });

  it('is built to its own outline, sound all over and with the same rail on both sides', () => {
    const { shape } = QUIVER[board];
    const shell = boardShell(shape);
    const fittings = boardFittings(0.4, -0.4, shape);
    for (const [name, geometry] of [['shell', shell], ['fittings', fittings]] as const) {
      for (const [key, attribute] of Object.entries(geometry.attributes)) expect(Array.from(attribute.array).every(Number.isFinite), `${name}.${key}`).toBe(true);
    }
    shell.computeBoundingBox();
    const box = shell.boundingBox!;
    const size = box.getSize(new THREE.Vector3());
    expect(Math.abs(size.x - shape.length)).toBeLessThan(0.05);
    expect(Math.abs(size.z - 2 * shape.beam)).toBeLessThan(0.02);
    expect(box.max.z).toBeCloseTo(-box.min.z, 3);
    // Widest where the shaper said, and never wider.
    const widths = Array.from({ length: 201 }, (_, i) => halfWidth(shape, i / 200));
    expect(Math.max(...widths)).toBeCloseTo(shape.beam, 4);
    expect(Math.abs(widths.indexOf(Math.max(...widths)) / 200 - shape.wideAt)).toBeLessThan(0.02);
    // Both ends kick up, so that it does not dig in on the drop.
    const end = 0.44 * shape.length;
    expect(deckY(end, shape)).toBeGreaterThan(deckY(0, shape));
    expect(deckY(-end, shape)).toBeGreaterThan(deckY(0, shape));
    // The leash plug sits in the tail, on the deck and on the board.
    const [x, y, z] = leashPlug(shape);
    expect(x).toBeLessThan(-0.35 * shape.length);
    expect(x).toBeGreaterThan(-0.5 * shape.length);
    expect(Math.abs(y - deckY(x, shape))).toBeLessThan(0.03);
    expect(Math.abs(z)).toBeLessThan(shape.beam);
  });
});
