import { describe, expect, it, vi } from 'vitest';
import { SURF_STEP, climbOf, createSurfState } from '../games/nazare/surfPhysics';
import type { SurfEvent, SurfState, SwellPreset } from '../games/nazare/types';
import { SWELL_CONFIGS, SWELL_ORDER, sampleWaveAt, waveCrestZ, waveLineX, waveParams } from '../games/nazare/waveMath';
import { SIDES, charger, dropped, ended, run, take, trimTo, type Bot, type Dir } from './nazareBots';

// Whole rides are simulated here: on a busy machine that takes longer than the usual five seconds.
vi.setConfig({ testTimeout: 60_000 });

const { nazare22 } = SWELL_CONFIGS;

const rock = (s: SurfState, period: number): number => (s.t % period < period / 2 ? 1 : -1);
const count = (events: readonly SurfEvent[], type: SurfEvent['type']): number => events.filter((e) => e.type === type).length;
const mean = (values: readonly number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;

/** A surfer in trim on the open face `q` metres ahead of the break, `u` of the way down it. */
function onTheFace(preset: SwellPreset, dir: Dir, q: number, u: number, extra: Partial<SurfState> = {}): SurfState {
  const swell = SWELL_CONFIGS[preset];
  const t = 14;
  const p = waveParams(t, swell, 0);
  const x = waveLineX(p, dir, q);
  const z = waveCrestZ(x) - u * swell.faceWidth;
  const wave = sampleWaveAt(p, x, z);
  return {
    ...createSurfState(preset),
    t,
    rideTime: 7,
    x,
    z,
    y: wave.height,
    wave,
    phase: 'riding',
    inBarrel: false,
    barrelRun: 0,
    pendingBarrelScore: 0,
    direction: dir,
    rideSide: wave.side,
    heading: (dir * Math.PI) / 2,
    headingRate: 0,
    speed: swell.peelSpeed,
    crouch: 0.3,
    turnLoad: 0,
    rhythm: 0,
    turnCooldown: 0,
    dropDepth: 0,
    climbedFrom: u,
    // A turn has to cover some face to count: where this one came down from, and where it climbed from.
    rangeTop: extra.dropDepth ? 0.2 : u,
    rangeBase: Math.max(extra.climbedFrom ?? u, u),
    topClimb: 0,
    topReach: 1,
    cutbackSwing: 0,
    cutbackPocket: Infinity,
    foamExposure: 0,
    lipExposure: 0,
    pearlExposure: 0,
    ...extra,
  };
}

/** Rhythmic manual carving weave on the steep face, with or without a push of the legs on each way up. */
function pumpWeave(dir: Dir, period: number, legs: 'none' | 'timed' | 'held' | 'hammered'): Bot {
  return (s) => {
    const beat = (2 * Math.PI * s.t) / period;
    const waveLine = 0.46 + 0.24 * Math.sin(beat);
    const pump = legs === 'held' || (legs === 'timed' && Math.cos(beat) < 0) || (legs === 'hammered' && Math.sin(12 * beat) > 0);
    return trimTo(dir, waveLine, { pump })(s);
  };
}

/** Pump out ahead, carve all the way back to rebound off the whitewater, then drive again. */
function roundhouser(dir: Dir): Bot {
  let mode: 'out' | 'cut' | 'back' = 'out';
  let since = 0;
  return (s) => {
    if (s.phase === 'drop') return s.wave.faceU < 0.48 ? { steer: dir * 0.25 } : { steer: dir, trim: -0.5 };
    const go = (next: typeof mode): void => {
      mode = next;
      since = s.t;
    };
    if (mode === 'out' && s.rideTime > 4 && s.wave.pocket > 28) go('cut');
    else if (mode === 'cut' && (s.wave.pocket < 10 || s.t - since > 2.4)) go('back');
    else if (mode === 'back' && s.t - since > 1.8) go('out');
    if (mode === 'cut') return { steer: -dir, trim: -0.45 };
    if (mode === 'back') return { steer: dir, trim: -0.35 };
    return trimTo(dir, 0.36, { trim: 0.65 })(s);
  };
}

describe.each(SIDES)('manual rhythmic pumping direction %i: the %s', (dir) => {
  const SECONDS = 7;
  const open = (preset: SwellPreset): SurfState => onTheFace(preset, dir, 38, 0.42);
  const gained = (from: SurfState, bot: Bot): { metres: number; speed: number; rhythm: number } => {
    const { state, trace } = run(from, bot, SECONDS, ended);
    return { metres: (state.x - from.x) * dir, speed: mean(trace.map((s) => s.speed)), rhythm: Math.max(...trace.map((s) => s.rhythm)) };
  };

  it('requires real rhythmic carving — holding Shift straight gives ZERO free weave or speed', () => {
    for (const preset of SWELL_ORDER) {
      // Well ahead of the tube: under the lip the same key is a hand on the rail, which does help.
      const from = onTheFace(preset, dir, 52, 0.42);
      const steady = gained(from, trimTo(dir, 0.42));
      const straightShift = gained(from, trimTo(dir, 0.42, { pump: true }));
      const manualPump = gained(from, pumpWeave(dir, 2.0, 'timed'));
      // Straight-line Shift produces no fake rhythm or free speed burst: staying down there costs speed.
      expect(straightShift.rhythm, preset).toBeLessThan(0.12);
      expect(straightShift.speed, preset).toBeLessThan(steady.speed - 0.3);
      // Real rhythmic carving + Shift builds genuine momentum and rhythm.
      expect(manualPump.speed, preset).toBeGreaterThan(steady.speed + 0.6);
      expect(manualPump.rhythm, preset).toBeGreaterThan(0.45);
    }
  });

  it('pays rhythmic leg work on top of rail carving alone', () => {
    const from = open('nazare22');
    const railOnly = gained(from, pumpWeave(dir, 2.0, 'none'));
    const withLegs = gained(from, pumpWeave(dir, 2.0, 'timed'));
    expect(withLegs.speed).toBeGreaterThan(railOnly.speed + 0.5);
    expect(withLegs.rhythm).toBeGreaterThan(railOnly.rhythm + 0.3);
  });

  it('gives one push for one press: keeping Shift down or hammering it through the same turns pays nothing', () => {
    const from = open('nazare22');
    const railOnly = gained(from, pumpWeave(dir, 2.0, 'none'));
    const timed = gained(from, pumpWeave(dir, 2.0, 'timed'));
    for (const legs of ['held', 'hammered'] as const) {
      const lazy = gained(from, pumpWeave(dir, 2.0, legs));
      expect(lazy.speed, legs).toBeLessThan(railOnly.speed + 0.35);
      expect(lazy.rhythm, legs).toBeLessThan(0.75 * timed.rhythm);
    }
  });

  it('does not pay for stirring the stick rapidly, or for bouncing on the flats', () => {
    const from = open('nazare22');
    const stirred = gained(from, (s) => ({ steer: dir * rock(s, 0.16), pump: true }));
    const worked = gained(from, pumpWeave(dir, 2.0, 'timed'));
    expect(stirred.rhythm).toBeLessThan(0.35 * worked.rhythm);
    const flats = run(onTheFace('nazare22', dir, 38, 1.35), (s) => ({ steer: dir * rock(s, 1.6), pump: true }), 0.6);
    expect(Math.max(...flats.trace.map((s) => s.pumpDrive))).toBeLessThan(0.05);
  });

  it('compresses knees falling down the face and extends rising back up', () => {
    const { trace } = run(open('nazare22'), pumpWeave(dir, 2.0, 'timed'), SECONDS);
    const later = trace.slice(180);
    const falling = later.filter((s) => climbOf(s.heading, dir) < -0.18).map((s) => s.crouch);
    const climbing = later.filter((s) => climbOf(s.heading, dir) > 0.18).map((s) => s.crouch);
    expect(falling.length).toBeGreaterThan(20);
    expect(climbing.length).toBeGreaterThan(20);
    expect(mean(falling)).toBeGreaterThan(mean(climbing) + 0.2);
  });
});

describe.each(SIDES)('rail and lip direction %i: the %s', (dir) => {
  it('turns twenty metres of drop into raw gravity speed', () => {
    for (const preset of SWELL_ORDER) {
      const start = dropped(preset, dir);
      const { trace } = run(start, () => ({ steer: dir * 0.15 }), 2.5);
      const fastest = trace.reduce((best, s) => (s.speed > best.speed ? s : best));
      expect(fastest.speed, preset).toBeGreaterThan(start.speed + 3);
      expect(fastest.y, preset).toBeLessThan(start.y - 0.35 * SWELL_CONFIGS[preset].faceHeight);
    }
  });

  it('winds up the rail at the base and slings the surfer back up the wall', () => {
    const falling = { heading: dir * (Math.PI / 2 - 0.9), speed: 1.25 * nazare22.peelSpeed, dropDepth: 0.75 };
    const base = onTheFace('nazare22', dir, 34, 0.78, falling);
    const { trace, events } = run(base, () => ({ trim: -0.8, steer: dir }), 2.3);
    const wound = trace.reduce((best, s) => (s.turnLoad > best.turnLoad ? s : best));
    expect(wound.turnLoad).toBeGreaterThan(0.45);
    expect(Math.max(...trace.map((s) => Math.abs(s.carveG)))).toBeGreaterThan(2);
    expect(wound.wave.faceU).toBeGreaterThan(0.55);
    const after = trace.slice(trace.indexOf(wound));
    expect(Math.min(...after.map((s) => s.wave.faceU))).toBeLessThan(0.42);
    expect(after.at(-1)!.turnLoad).toBeLessThan(0.5 * wound.turnLoad);
    expect(count(events, 'bottomTurn')).toBe(1);

    const spent = (turnLoad: number): SurfState => run({ ...wound, turnLoad }, () => ({ trim: -0.5, steer: dir }), 0.6).state;
    expect(spent(wound.turnLoad).speed).toBeGreaterThan(spent(0).speed + 0.8);
  });

  it('lays a power carve over in the top third and snaps right on the lip', () => {
    const turn = (u: number, climb: number): SurfEvent[] =>
      run(onTheFace('nazare22', dir, 40, u, { heading: dir * (Math.PI / 2 + climb), speed: 18, climbedFrom: 0.7, topClimb: climb }), () => ({ steer: -dir, trim: -0.6 }), 1.2).events;
    expect(turn(0.3, 0.55)).toContainEqual(expect.objectContaining({ type: 'carve' }));
    expect(turn(0.11, 0.65)).toContainEqual(expect.objectContaining({ type: 'snap' }));
    expect(count(turn(0.3, 0.55), 'carve') + count(turn(0.3, 0.55), 'snap')).toBe(1);
  });

  it('tells a cutback from a roundhouse by whether it rebounded off the whitewater', () => {
    const { events, trace } = run(createSurfState('nazare22', 5), take(dir, roundhouser(dir)), 45, ended);
    expect(count(events, 'roundhouse')).toBeGreaterThan(0);
    const hit = trace.find((s) => s.events.some((e) => e.type === 'roundhouse'))!;
    expect(hit.wave.pocket).toBeLessThan(28);
    expect(hit.speed).toBeGreaterThan(nazare22.peelSpeed);

    const early = run(
      onTheFace('nazare22', dir, 54, 0.4, { speed: 16 }),
      (s) => (climbOf(s.heading, dir) > -1.45 && s.cutbackSwing < 1.35 ? { steer: -dir, trim: -0.5 } : { steer: dir, trim: -0.3 }),
      3,
      (s) => s.events.some((e) => e.type === 'cutback' || e.type === 'roundhouse'),
    ).events;
    expect(count(early, 'roundhouse')).toBe(0);
    expect(count(early, 'cutback')).toBe(1);
  });

  it('floats over a throwing section when pressing W at the lip, and drops back in cleanly', () => {
    const up = onTheFace('nazare22', dir, 17, 0.18, { heading: dir * (Math.PI / 2 + 0.65), speed: 17, climbedFrom: 0.6 });
    const { trace, events, state } = run(up, () => ({ trim: 1, steer: dir * 0.4 }), 4, (s) => s.events.some((e) => e.type === 'floater'));
    const floating = trace.filter((s) => s.lipPlay === 'floater');
    expect(floating.length * SURF_STEP).toBeGreaterThan(0.35);
    for (const s of floating.slice(30)) expect(Math.abs(s.wave.faceU)).toBeLessThan(0.08);
    expect(Math.max(...floating.map((s) => s.air))).toBe(0);
    expect(Math.max(...trace.map((s) => s.air))).toBeGreaterThan(0.5);
    const landing = events.find((e) => e.type === 'floater');
    expect(landing).toMatchObject({ type: 'floater' });
    expect(landing!.type === 'floater' && landing!.bonus).toBeGreaterThan(400);
    expect(state).toMatchObject({ lipPlay: 'none', air: 0, phase: 'riding' });
    expect(run(state, trimTo(dir, 0.4), 1.5).state.phase).toBe('riding');
  });

  it('pops an air off the lip on Shift, stomps aligned landings, and wipes out on bad sideways landings', () => {
    for (const preset of SWELL_ORDER) {
      const speed = 1.12 * SWELL_CONFIGS[preset].peelSpeed;
      // Where the lip is just starting to feather: that is the ramp.
      const ramp = onTheFace(preset, dir, 28, 0.18, { heading: dir * (Math.PI / 2 + 0.72), speed, climbedFrom: 0.6 });
      const { trace, events, state } = run(
        ramp,
        (s) => (s.lipPlay === 'air' ? { steer: -dir * 0.25 } : { steer: dir * 0.4, pump: true }),
        4,
        (s) => s.events.some((e) => e.type === 'air') || ended(s),
      );
      const air = events.find((e) => e.type === 'air');
      expect(air, preset).toBeDefined();
      expect(air!.type === 'air' && air!.seconds).toBeGreaterThan(0.45);
      expect(air!.type === 'air' && air!.seconds).toBeLessThan(2.5);
      expect(Math.max(...trace.map((s) => s.air))).toBeGreaterThan(0.8);
      expect(state.air).toBe(0);
      expect(state.wave.faceU).toBeGreaterThan(0);
      expect(state.speed).toBeGreaterThan(0.8 * SWELL_CONFIGS[preset].peelSpeed);

      // Turning back down instead snaps off the lip; doing nothing at all is not a move, and is not paid as one.
      expect(run(ramp, () => ({ steer: -dir }), 2).events.some((e) => e.type === 'snap')).toBe(true);
      expect(run(ramp, () => ({ steer: dir * 0.4 }), 1.2).events.filter((e) => e.type !== 'barrelEnter')).toEqual([]);
    }

    // Steering nose-upward into the wall on a huge air landing causes a real landing wipeout.
    const bigRamp = onTheFace('nazare22', dir, 28, 0.16, { heading: dir * (Math.PI / 2 + 0.8), speed: 21, climbedFrom: 0.7 });
    const bad = run(bigRamp, (s) => (s.lipPlay === 'air' ? { steer: dir } : { steer: dir * 0.5, pump: true }), 4, ended);
    expect(bad.state.phase).toBe('wipeout');
    expect(bad.state.wipeoutCause).toBe('landing');

    // Out on the open shoulder there is no lip to leave from, and the game says so instead of flying anyway.
    const shoulder = onTheFace('nazare22', dir, 44, 0.18, { heading: dir * (Math.PI / 2 + 0.72), speed: 20, climbedFrom: 0.6 });
    const none = run(shoulder, () => ({ steer: dir * 0.4, pump: true }), 1.5);
    expect(count(none.events, 'air')).toBe(0);
    expect(none.events).toContainEqual(expect.objectContaining({ type: 'miss', move: 'air', reason: 'soft' }));
  });
});

describe('the whole repertoire', () => {
  it('stays finite and rewards active charging over basic cruising', () => {
    for (const preset of SWELL_ORDER) {
      for (const [dir] of SIDES) {
        const { state, trace } = run(createSurfState(preset, 1), take(dir, charger(dir, 1.3)), 90, ended);
        expect(state.phase, `${preset} ${dir}`).toBe('complete');
        for (const s of trace) {
          const sum = s.x + s.y + s.z + s.speed + s.heading + s.carveG + s.turnLoad + s.rhythm + s.pumpDrive + s.air + s.airSpeed + s.crouch + s.score;
          if (!Number.isFinite(sum)) throw new Error(`not finite at ${s.t}`);
          if (s.air < 0 || s.turnLoad < 0 || s.turnLoad > 1 || s.rhythm < 0 || s.rhythm > 1 || s.crouch < 0 || s.crouch > 1) throw new Error(`out of range at ${s.t}`);
        }
        const cruiser = run(createSurfState(preset, 1), take(dir, trimTo(dir, 0.45, { trim: 0.7 })), 90, ended).state;
        expect(state.score).toBeGreaterThan(cruiser.score);
      }
    }
  });

  it('is the same ride every time', () => {
    const again = (): SurfState => run(createSurfState('giant30', 9), take(-1, roundhouser(-1)), 30).state;
    expect(again()).toEqual(again());
  });
});
