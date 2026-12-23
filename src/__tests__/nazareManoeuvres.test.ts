import { describe, expect, it } from 'vitest';
import { SURF_STEP, climbOf, createSurfState } from '../games/nazare/surfPhysics';
import type { SurfEvent, SurfState, SwellPreset } from '../games/nazare/types';
import { SWELL_CONFIGS, SWELL_ORDER, sampleWaveAt, waveCrestZ, waveLineX, waveParams } from '../games/nazare/waveMath';
import { SIDES, dropped, ended, run, take, type Bot, type Dir } from './nazareBots';

const { nazare22 } = SWELL_CONFIGS;

/** Flips between +1 and -1 every half period: a thumb rocking the stick. */
const rock = (s: SurfState, period: number): number => (s.t % period < period / 2 ? 1 : -1);
const count = (events: readonly SurfEvent[], type: SurfEvent['type']): number => events.filter((e) => e.type === type).length;
const mean = (values: readonly number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;

/** A surfer in trim on the open face `q` metres ahead of the break, `u` of the way down it. */
function onTheFace(preset: SwellPreset, dir: Dir, q: number, u: number, extra: Partial<SurfState> = {}): SurfState {
  const swell = SWELL_CONFIGS[preset];
  const riding = run(createSurfState(preset), take(dir), 40, (s) => s.rideTime > 9).state;
  const p = waveParams(riding.t, swell, riding.waveSeed);
  const x = waveLineX(p, dir, q);
  const z = waveCrestZ(x) - u * swell.faceWidth;
  const wave = sampleWaveAt(p, x, z);
  return {
    ...riding, x, z, y: wave.height, wave, phase: 'riding', inBarrel: false, barrelRun: 0, direction: dir, rideSide: wave.side,
    heading: (dir * Math.PI) / 2, headingRate: 0, speed: swell.peelSpeed, crouch: 0.3, turnLoad: 0, rhythm: 0, turnCooldown: 0,
    dropDepth: 0, climbedFrom: u, topClimb: 0, topReach: 1, cutbackSwing: 0, cutbackPocket: Infinity, foamExposure: 0, ...extra,
  };
}

/** Pump out ahead, turn all the way back at the whitewater, then drive again. */
function roundhouser(dir: Dir): Bot {
  let mode: 'out' | 'cut' | 'back' = 'out';
  let since = 0;
  return (s) => {
    const go = (next: typeof mode): void => {
      mode = next;
      since = s.t;
    };
    if (mode === 'out' && s.rideTime > 6 && s.wave.pocket > 30) go('cut');
    else if (mode === 'cut' && (s.wave.pocket < 9 || s.t - since > 3.5)) go('back');
    else if (mode === 'back' && s.t - since > 2) go('out');
    return mode === 'cut' ? { steer: -dir } : { steer: dir, pump: mode === 'out' };
  };
}

describe.each(SIDES)('pumping direction %i: the %s', (dir) => {
  const SECONDS = 9;
  const open = (preset: SwellPreset): SurfState => onTheFace(preset, dir, 34, 0.42);
  const gained = (from: SurfState, bot: Bot): { metres: number; speed: number; rhythm: number } => {
    const { state, trace } = run(from, bot, SECONDS);
    return { metres: (state.x - from.x) * dir, speed: mean(trace.map((s) => s.speed)), rhythm: Math.max(...trace.map((s) => s.rhythm)) };
  };

  it('turns a rhythmic weave on the steep wall into speed and ground', () => {
    for (const preset of SWELL_ORDER) {
      const from = open(preset);
      const coast = gained(from, () => ({}));
      const held = gained(from, () => ({ pump: true }));
      const worked = gained(from, (s) => ({ trim: 0.8 * rock(s, 2), pump: true }));
      expect(held.metres, preset).toBeGreaterThan(coast.metres + 4);
      expect(held.speed, preset).toBeGreaterThan(coast.speed + 0.8);
      expect(worked.speed, preset).toBeGreaterThan(coast.speed + 1);
      expect(worked.rhythm, preset).toBeGreaterThan(0.55);
      expect(coast.rhythm, preset).toBeLessThan(0.1);
    }
  });

  it('pays the rail alone, and pays the legs on top of it', () => {
    const from = open('nazare22');
    const weave = (pump: boolean) => gained(from, (s) => ({ trim: 0.8 * rock(s, 2), pump }));
    expect(weave(false).speed).toBeGreaterThan(gained(from, () => ({})).speed + 0.5);
    expect(weave(true).rhythm).toBeGreaterThan(weave(false).rhythm);
  });

  it('does not pay for stirring the stick, or for bouncing on the flats', () => {
    const from = open('nazare22');
    const stirred = gained(from, (s) => ({ trim: rock(s, 0.16), pump: true }));
    const worked = gained(from, (s) => ({ trim: 0.8 * rock(s, 2), pump: true }));
    expect(stirred.rhythm).toBeLessThan(0.45 * worked.rhythm);
    const flats = run(onTheFace('nazare22', dir, 34, 1.3), (s) => ({ trim: rock(s, 2), pump: true }), 0.5);
    expect(Math.max(...flats.trace.map((s) => s.pumpDrive))).toBeLessThan(0.05);
  });

  it('works the legs with the wall: down in the knees falling, tall climbing', () => {
    const { trace } = run(open('nazare22'), (s) => ({ trim: 0.8 * rock(s, 2), pump: true }), SECONDS);
    const later = trace.slice(240);
    const falling = later.filter((s) => climbOf(s.heading, dir) < -0.3).map((s) => s.crouch);
    const climbing = later.filter((s) => climbOf(s.heading, dir) > 0.4).map((s) => s.crouch);
    expect(falling.length).toBeGreaterThan(20);
    expect(climbing.length).toBeGreaterThan(20);
    expect(mean(falling)).toBeGreaterThan(mean(climbing) + 0.25);
  });
});

describe.each(SIDES)('rail and lip direction %i: the %s', (dir) => {
  it('turns twenty metres of drop into speed', () => {
    for (const preset of SWELL_ORDER) {
      const start = dropped(preset, dir);
      const { trace } = run(start, () => ({}), 3.5);
      const fastest = trace.reduce((best, s) => (s.speed > best.speed ? s : best));
      expect(fastest.speed, preset).toBeGreaterThan(start.speed + 3);
      expect(fastest.y, preset).toBeLessThan(start.y - 0.35 * SWELL_CONFIGS[preset].faceHeight);
    }
  });

  it('winds up the rail at the base and slings the surfer back up the wall', () => {
    const falling = { heading: dir * (Math.PI / 2 - 0.9), speed: 1.25 * nazare22.peelSpeed, dropDepth: 0.75 };
    const base = onTheFace('nazare22', dir, 30, 0.78, falling);
    const { trace, events } = run(base, () => ({ trim: -1, steer: dir }), 2.2);
    const wound = trace.reduce((best, s) => (s.turnLoad > best.turnLoad ? s : best));
    expect(wound.turnLoad).toBeGreaterThan(0.45);
    expect(Math.max(...trace.map((s) => Math.abs(s.carveG)))).toBeGreaterThan(2);
    // Loaded low and coming round, spent on the way up.
    expect(wound.wave.faceU).toBeGreaterThan(0.6);
    const after = trace.slice(trace.indexOf(wound));
    expect(Math.min(...after.map((s) => s.wave.faceU))).toBeLessThan(0.4);
    expect(after.at(-1)!.turnLoad).toBeLessThan(0.5 * wound.turnLoad);
    expect(count(events, 'bottomTurn')).toBe(1);

    // The same climb without the wound-up rail arrives slower and lower.
    const spent = (turnLoad: number): SurfState => run({ ...wound, turnLoad }, () => ({ trim: -1, steer: dir }), 0.7).state;
    expect(spent(wound.turnLoad).speed).toBeGreaterThan(spent(0).speed + 1);
    expect(spent(wound.turnLoad).wave.faceU).toBeLessThan(spent(0).wave.faceU);
  });

  it('lays a power carve over in the top third and snaps when it is right on the lip', () => {
    const turn = (u: number, climb: number): SurfEvent[] =>
      run(onTheFace('nazare22', dir, 38, u, { heading: dir * (Math.PI / 2 + climb), speed: 18, climbedFrom: 0.7, topClimb: climb }), () => ({ steer: -dir }), 1).events;
    expect(turn(0.3, 0.6)).toContainEqual(expect.objectContaining({ type: 'carve' }));
    expect(turn(0.12, 0.7)).toContainEqual(expect.objectContaining({ type: 'snap' }));
    // One turn, one reward.
    expect(count(turn(0.3, 0.6), 'carve') + count(turn(0.3, 0.6), 'snap')).toBe(1);
  });

  it('tells a cutback from a roundhouse by whether it reached the foam', () => {
    const { events, state, trace } = run(createSurfState('nazare22', 5), take(dir, roundhouser(dir)), 90, ended);
    expect(count(events, 'roundhouse')).toBeGreaterThan(0);
    expect(state.phase).toBe('complete');
    const hit = trace.find((s) => s.events.some((e) => e.type === 'roundhouse'))!;
    expect(hit.wave.pocket).toBeLessThan(26);
    // Thrown back down the line faster than the wave is breaking.
    expect(hit.speed).toBeGreaterThan(nazare22.peelSpeed);

    const early = run(onTheFace('nazare22', dir, 50, 0.4, { speed: 16 }), (s) => ({ steer: climbOf(s.heading, dir) > -1.5 && s.cutbackSwing < 1.4 ? -dir : dir }), 3).events;
    expect(count(early, 'roundhouse')).toBe(0);
    expect(count(early, 'cutback')).toBe(1);
  });

  it('floats over a throwing section and drops back in with the lip', () => {
    const up = onTheFace('nazare22', dir, 17, 0.2, { heading: dir * (Math.PI / 2 + 0.7), speed: 17, climbedFrom: 0.6 });
    const { trace, events, state } = run(up, () => ({ steer: dir, trim: -1 }), 4, (s) => s.events.some((e) => e.type === 'floater'));
    const floating = trace.filter((s) => s.lipPlay === 'floater');
    expect(floating.length * SURF_STEP).toBeGreaterThan(0.35);
    // Right along the crest, on the water, then falling clear of the face.
    for (const s of floating.slice(30)) expect(Math.abs(s.wave.faceU)).toBeLessThan(0.08);
    expect(Math.max(...floating.map((s) => s.air))).toBe(0);
    expect(Math.max(...trace.map((s) => s.air))).toBeGreaterThan(0.5);
    const landing = events.find((e) => e.type === 'floater');
    expect(landing).toMatchObject({ type: 'floater' });
    expect(landing!.type === 'floater' && landing!.bonus).toBeGreaterThan(400);
    expect(state).toMatchObject({ lipPlay: 'none', air: 0, phase: 'riding' });
    expect(run(state, () => ({}), 1.5).state.phase).toBe('riding');
  });

  it('pops an air off the lip on Shift at speed, and always lands it', () => {
    for (const preset of SWELL_ORDER) {
      const speed = 1.1 * SWELL_CONFIGS[preset].peelSpeed;
      const ramp = onTheFace(preset, dir, 36, 0.22, { heading: dir * (Math.PI / 2 + 0.7), speed, climbedFrom: 0.6 });
      const { trace, events, state } = run(ramp, () => ({ trim: -1, pump: true }), 4, (s) => s.events.some((e) => e.type === 'air'));
      const air = events.find((e) => e.type === 'air');
      expect(air, preset).toBeDefined();
      expect(air!.type === 'air' && air!.seconds).toBeGreaterThan(0.5);
      expect(air!.type === 'air' && air!.seconds).toBeLessThan(2.4);
      expect(Math.max(...trace.map((s) => s.air))).toBeGreaterThan(0.8);
      // Down where the water is, on the face, still moving.
      expect(state.air).toBe(0);
      expect(state.wave.faceU).toBeGreaterThan(0);
      expect(state.speed).toBeGreaterThan(0.8 * SWELL_CONFIGS[preset].peelSpeed);
      expect(run(state, () => ({}), 2).state.phase).toBe('riding');
      // Without Shift the same climb is a snap.
      expect(run(ramp, () => ({ trim: -1 }), 2).events.some((e) => e.type === 'snap')).toBe(true);
    }
  });
});

describe('the whole repertoire', () => {
  it('is never fatal, finite at every step, and worth learning', () => {
    const show = (dir: Dir): Bot => (s) => {
      const beat = s.rideTime % 9;
      if (beat < 3) return { pump: true, steer: dir };
      if (beat < 4.2) return { trim: -1, pump: true };
      if (beat < 5.2) return { steer: -dir };
      if (beat < 7) return { steer: dir, trim: s.wave.barrelDepth > 0.1 ? 0 : -1 };
      return {};
    };
    for (const preset of SWELL_ORDER) {
      for (const [dir] of SIDES) {
        for (const seed of [0, 1, 2]) {
          const { state, trace } = run(createSurfState(preset, seed), take(dir, show(dir)), 90, ended);
          expect(state.phase, `${preset} ${dir} wave ${seed}`).toBe('complete');
          for (const s of trace) {
            const sum = s.x + s.y + s.z + s.speed + s.heading + s.carveG + s.turnLoad + s.rhythm + s.pumpDrive + s.air + s.airSpeed + s.crouch + s.score;
            if (!Number.isFinite(sum)) throw new Error(`not finite at ${s.t}`);
            if (s.air < 0 || s.turnLoad < 0 || s.turnLoad > 1 || s.rhythm < 0 || s.rhythm > 1 || s.crouch < 0 || s.crouch > 1) throw new Error(`out of range at ${s.t}`);
          }
          const idle = run(createSurfState(preset, seed), take(dir), 90, ended).state;
          expect(state.score).toBeGreaterThan(idle.score);
        }
      }
    }
  });

  it('is the same ride every time', () => {
    const again = (): SurfState => run(createSurfState('giant30', 9), take(-1, roundhouser(-1)), 30).state;
    expect(again()).toEqual(again());
  });
});
