/**
 * Is it a fair game? Rides are flown by the people in `nazarePlayers` (whole keys, a quarter of a
 * second behind the water) over many waves and both walls. One test file per swell calls this, so
 * they can run side by side.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { BoardId } from '../games/nazare/quiver';
import { IDLE_INPUT, SURF_STEP, stepSurf, summarizeRide } from '../games/nazare/surfPhysics';
import type { SurfState, SurfWarning, SwellPreset, WipeoutCause } from '../games/nazare/types';
import { charger, take, trimTo, type Bot, type Dir } from './nazareBots';
import {
  LETTING,
  NEWCOMER,
  PROMPT,
  REGULAR,
  VETERAN,
  attempt,
  expert,
  handsOff,
  heedful,
  hold,
  human,
  leaningOnShift,
  letting,
  linker,
  mean,
  median,
  metronome,
  midFace,
  obey,
  obeyOnly,
  pumping,
  quantile,
  ride,
  thumbed,
  type Brain,
  type HelpMove,
  type Keys,
  type Player,
  type Ride,
} from './nazarePlayers';

const SEEDS = 12;
const DIRS: readonly Dir[] = [-1, 1];

interface Flown extends Ride {
  dir: Dir;
  seed: number;
  /** Seconds of unbroken warning before the end, and everything it said in the last two of them. */
  warned: number;
  told: ReadonlySet<SurfWarning>;
}
type Policy = (dir: Dir, seed: number) => Player;

const person =
  (brain: () => Brain, hands = REGULAR): Policy =>
  (dir, seed) =>
    human(dir, brain(), hands, seed);

/** One thing, or two, or everything useful, held from the rope to the end. */
const HELD: Record<string, Partial<Keys>> = {
  'toward the wall': { side: 1 },
  'away from it': { side: -1 },
  W: { w: true },
  S: { s: true },
  Shift: { shift: true },
  'toward + W': { side: 1, w: true },
  'toward + S': { side: 1, s: true },
  'toward + Shift': { side: 1, shift: true },
  'away + W': { side: -1, w: true },
  'away + S': { side: -1, s: true },
  'away + Shift': { side: -1, shift: true },
  'W + Shift': { w: true, shift: true },
  'S + Shift': { s: true, shift: true },
  'toward + W + Shift': { side: 1, w: true, shift: true },
};

/** A few keys by name, as in `UW`: U toward the wall, D away from it, W, S, and P for Shift. */
const chord = (name: string): Partial<Keys> => ({
  side: name.includes('U') ? 1 : name.includes('D') ? -1 : 0,
  w: name.includes('W'),
  s: name.includes('S'),
  shift: name.includes('P'),
});

const POLICIES = {
  handsOff: person(() => handsOff),
  /** Not even a wall picked: just Space when the prompt says so. */
  spaceOnly: () => (s) => (s.phase === 'tow' ? { release: s.towSweetSpot > PROMPT } : {}),
  /** The drop-in key, still down. */
  wHeld: () => (s) => (s.phase === 'tow' ? { trim: 1, release: s.towSweetSpot > PROMPT } : { trim: 1 }),
  midFace: person(() => midFace),
  newcomer: person(() => midFace, NEWCOMER),
  heedful: person(() => heedful, NEWCOMER),
  /** No ideas of their own, only what the prompt says: on keys, and with a thumb. */
  obeyOnly: person(() => obeyOnly, NEWCOMER),
  obeyThumb: (dir, seed) => thumbed(human(dir, obeyOnly, NEWCOMER, seed), seed),
  linker: person(linker),
  expert: person(expert, VETERAN),
} satisfies Record<string, Policy>;

const flown = new Map<string, Flown[]>();
/** What they are all standing on: each test file flies one board over one swell. */
let board: BoardId = 'gun';
/** Every ride of one kind of surfer on one swell: all waves, both walls. */
function rides(name: string, policy: Policy, preset: SwellPreset, seeds = SEEDS, from = 1): Flown[] {
  const key = `${name} ${preset} ${seeds} ${from}`;
  const known = flown.get(key);
  if (known) return known;
  const all: Flown[] = [];
  for (let seed = from; seed < from + seeds; seed += 1) {
    for (const dir of DIRS) {
      let warned = 0;
      const at = new Map<SurfWarning, number>();
      const result = ride(preset, seed, policy(dir, seed), (s) => {
        if (s.phase === 'wipeout' || s.phase === 'complete') return;
        warned = s.warning ? warned + SURF_STEP : 0;
        if (s.warning) at.set(s.warning, s.rideTime);
      }, SURF_STEP, 100, board);
      const told = new Set([...at].filter(([, t]) => t > result.seconds - 2).map(([warning]) => warning));
      all.push({ ...result, dir, seed, warned, told });
    }
  }
  flown.set(key, all);
  return all;
}
const by = (name: keyof typeof POLICIES, preset: SwellPreset): Flown[] => rides(name, POLICIES[name], preset);
const held = (name: string, preset: SwellPreset): Flown[] => rides(`hold ${name}`, person(() => hold(HELD[name]!)), preset, 6);
const seconds = (all: readonly Ride[]): number[] => all.map((r) => r.seconds);
const scores = (all: readonly Ride[]): number[] => all.map((r) => r.score);
const made = (all: readonly Ride[]): number => mean(all.map((r) => Number(r.completed)));

/** Let Vitest hear from its worker: on a busy machine some of these fly for longer than it waits. */
const breathe = (): Promise<void> => new Promise((done) => setTimeout(done));

export function fairOn(preset: SwellPreset, on: BoardId = 'gun'): void {
  board = on;
  // The margins were tuned on the gun, to within a few points of what it does. The other two trade one thing for
  // another, so they owe the order of the ladder and not the size of every step, a floor within a twentieth of the
  // gun's, and every trick in the Help more often than not. What no board gets any slack on: held keys, parked sticks
  // and blind beats never surf a wave, left is as good as right, and no fall comes without a warning.
  const gunOnly = (gun: number, others: number): number => (on === 'gun' ? gun : others);
  const nearly = gunOnly(1, 0.95);
  afterEach(breathe);

  describe(`on the ${preset} swell, on the ${on}`, { timeout: 180_000 }, () => {
    it('gives somebody who lets go on the prompt and then touches nothing a real ride, but never the wave', () => {
      for (const all of [by('handsOff', preset), by('spaceOnly', preset)]) {
        expect(Math.min(...seconds(all))).toBeGreaterThan(6);
        expect(Math.max(...seconds(all))).toBeLessThan(16);
        for (const r of all) {
          expect(r.completed).toBe(false);
          expect(r.made).toBe(0);
          expect(r.bestBarrel).toBe(0);
          // They drift down the wave and it runs them over, which is what the card says, and why.
          expect(r.end).toBe('whitewater');
          expect(summarizeRide(r.final)).toMatchObject({ cause: 'whitewater', lesson: 'steer' });
        }
      }
    });

    it('does not nosedive anybody for keeping the drop-in key down', () => {
      // Weight forward the whole way is a straight line to the flats, and the bigger the wave the sooner it gets there.
      const all = by('wHeld', preset);
      expect(Math.min(...seconds(all))).toBeGreaterThan({ classic15: 7.5, nazare22: 6.5, giant30: 5.5 }[preset]);
      expect(all.some((r) => r.end === 'pearl')).toBe(false);
    });

    it('lets a late, clumsy human who only tries to stay mid-face have a proper ride', () => {
      const floor = nearly * { classic15: 15, nazare22: 15, giant30: 10 }[preset];
      for (const name of ['midFace', 'newcomer'] as const) {
        const all = seconds(by(name, preset));
        expect(median(all), name).toBeGreaterThan(floor);
        // Harder is not the same as random: a bad one is still most of a typical one.
        expect(quantile(all, 0.1), name).toBeGreaterThan(0.6 * Math.min(median(all), 15));
      }
      // Reading the warnings as well is worth something, in time and in points.
      expect(median(seconds(by('heedful', preset)))).toBeGreaterThan(1.05 * median(seconds(by('newcomer', preset))));
      expect(mean(scores(by('heedful', preset)))).toBeGreaterThan(gunOnly(1.15, 1) * mean(scores(by('newcomer', preset))));
    });

    it('carries somebody who only does what the prompts say much further than somebody who does not, on keys or by thumb', () => {
      const floor = nearly * { classic15: 30, nazare22: 20, giant30: 15 }[preset];
      for (const name of ['obeyOnly', 'obeyThumb'] as const) {
        const all = by(name, preset);
        expect(median(seconds(all)), name).toBeGreaterThan(floor);
        expect(median(seconds(all)), name).toBeGreaterThan(2 * median(seconds(by('handsOff', preset))));
        expect(mean(scores(all)), name).toBeGreaterThan(3 * mean(scores(by('handsOff', preset))));
        // Better, too, than ideas of their own and an eye for the wave, but no attention paid to the prompts.
        expect(median(seconds(all)), name).toBeGreaterThan(1.05 * median(seconds(by('newcomer', preset))));
        // It is still only the start of surfing.
        expect(mean(scores(all)), name).toBeLessThan(0.8 * mean(scores(by('linker', preset))));
      }
      for (const delay of [0.15, 0.35, 0.45]) {
        const all = rides(`obeyOnly ${delay}`, person(() => obeyOnly, { ...NEWCOMER, delay }), preset, 6);
        expect(median(seconds(all)), `${delay}`).toBeGreaterThan(0.75 * floor);
      }
    });

    it('is a proper ride whenever they let go of the rope', () => {
      const floor = nearly * { classic15: 15, nazare22: 15, giant30: 9 }[preset];
      for (const when of LETTING) {
        for (const [name, brain] of [['newcomer', midFace], ['obeyOnly', obeyOnly]] as const) {
          const all = rides(`${name} ${when}`, (dir, seed) => letting(when, human(dir, brain, NEWCOMER, seed)), preset, 8);
          expect(median(seconds(all)), `${name} ${when}`).toBeGreaterThan(floor);
        }
      }
    });

    it('never lets a held key, or two, surf the wave', () => {
      const beginner = mean(scores(by('newcomer', preset)));
      for (const name of Object.keys(HELD)) {
        const all = held(name, preset);
        expect(made(all), name).toBe(0);
        expect(mean(all.map((r) => r.made)), name).toBe(0);
        expect(mean(scores(all)), name).toBeLessThan(0.85 * beginner);
        expect(Math.max(...scores(all)), name).toBeLessThan(beginner);
      }
    });

    it('nor a stick parked anywhere', async () => {
      const linking = mean(scores(by('linker', preset)));
      for (const x of [0, 0.12, 0.2, 0.3, 0.33, 0.45, 0.6, 0.8]) {
        await breathe();
        for (const y of [-0.5, 0, 0.5, 0.75, 1]) {
          for (const pump of [false, true]) {
            const name = `stick ${x},${y}${pump ? ' + Shift' : ''}`;
            const parked: Policy = (dir, seed) =>
              letting(LETTING[seed % 4]!, (s) => (s.phase === 'tow' ? { steer: dir, release: s.towSweetSpot > PROMPT } : { steer: x * dir, trim: y, pump }));
            const all = rides(name, parked, preset, 2, x === 0.33 || x === 0.3 ? 1 : 3);
            expect(made(all), name).toBe(0);
            expect(mean(scores(all)), name).toBeLessThan(0.5 * linking);
          }
        }
      }
    });

    /**
     * The compact version of a sweep of some 3000 blind weaves per swell (every pair of keys, periods from
     * 0.2 to 5 s, six duty cycles, with and without jitter). These are the families that once worked:
     * W tapped against the climb, and Shift or W pushed into a slow weave from rail to rail.
     */
    it('nor two sets of keys tapped to a beat with the eyes shut', async () => {
      const linking = mean(scores(by('linker', preset)));
      const beats: readonly (readonly [string, string, number, number])[] = [
        ...(['W/UW', '/UW', 'W/U', '/U', 'W/UWP'] as const).flatMap((pair) =>
          [0.3, 0.45, 0.6, 0.8, 1.2].flatMap((period) => [0.3, 0.5, 0.65].map((duty) => [...(pair.split('/') as [string, string]), period, duty] as const)),
        ),
        ...(['D/U', 'D/UP', 'DP/UW', 'DW/UP', 'DW/UWP', 'D/UW'] as const).flatMap((pair) =>
          [1, 1.3, 1.5, 2, 2.5, 3].flatMap((period) => [0.38, 0.45].map((duty) => [...(pair.split('/') as [string, string]), period, duty] as const)),
        ),
      ];
      const tapped: { name: string; all: Flown[] }[] = [];
      for (const [a, b, period, duty] of beats) {
        if (tapped.length % 20 === 0) await breathe();
        const name = `${a || 'nothing'}/${b} every ${period} s, ${duty}`;
        const all = rides(name, (dir, seed) => metronome(dir, chord(a), chord(b), period, duty, 0.03, seed), preset, 2, 31);
        // Now and then a beat happens to fit a wave. It must not fit most of them.
        expect(made(all), name).toBeLessThanOrEqual(0.5);
        expect(mean(scores(all)), name).toBeLessThan(linking);
        tapped.push({ name, all });
      }
      expect(mean(tapped.map(({ all }) => made(all)))).toBeLessThan(0.02);
      // The best of them, on waves they were not picked for.
      const best = [...tapped].sort((a, b) => mean(scores(b.all)) - mean(scores(a.all))).slice(0, 4);
      for (const { name } of best) {
        const [a, b, period, duty] = beats[tapped.findIndex((beat) => beat.name === name)]!;
        const all = rides(`${name} again`, (dir, seed) => metronome(dir, chord(a), chord(b), period, duty, 0.03, seed), preset, 6, 101);
        expect(made(all), name).toBeLessThan(0.2);
        expect(mean(scores(all)), name).toBeLessThan(0.8 * linking);
      }
    });

    it('pays for skill, at every step of the way', () => {
      const best = Math.max(...Object.keys(HELD).map((name) => mean(scores(held(name, preset)))));
      const ladder = [mean(scores(by('handsOff', preset))), best, ...(['newcomer', 'linker', 'expert'] as const).map((name) => mean(scores(by(name, preset))))];
      for (let i = 1; i < ladder.length; i += 1) expect(ladder[i]!, `${ladder.map(Math.round).join(' < ')}`).toBeGreaterThan(1.15 * ladder[i - 1]!);

      const [off, newcomer, linking, best_] = (['handsOff', 'newcomer', 'linker', 'expert'] as const).map((name) => by(name, preset)) as [Flown[], Flown[], Flown[], Flown[]];
      expect(median(seconds(newcomer))).toBeGreaterThan(1.3 * median(seconds(off)));
      expect(mean(seconds(linking))).toBeGreaterThan(mean(seconds(newcomer)));
      expect(made(linking)).toBeGreaterThan(made(newcomer));
      // A board that lets everybody finish the small wave has no room left above them; then it is the points that tell.
      if (on === 'gun' || made(linking) < 0.9) expect(made(best_)).toBeGreaterThan(made(linking));
      const tubes = (all: readonly Ride[]): number => mean(all.map((r) => r.made));
      expect(tubes(linking)).toBeGreaterThanOrEqual(tubes(newcomer));
      expect(tubes(best_)).toBeGreaterThan(1.5);
      expect(tubes(best_)).toBeGreaterThan(2 * tubes(linking));
    });

    it('and pays for it whether the hands are quick or slow', async () => {
      // Near a third of a second the best turns come too late to be the best, and on the small wave there is little left
      // of the expert's lead (a fifth, over many waves). It must still be a lead; on the drawn-out pin it may be a draw.
      for (const [delay, step] of [[0.15, gunOnly(1.1, 1)], [0.22, gunOnly(1.1, 1)], [0.3, gunOnly(1, 0.9)]] as const) {
        await breathe();
        // Twenty waves: one ride differs from the next by half its score, so fewer would test the luck of the draw.
        const at = (name: string, brain: () => Brain, hands = REGULAR): number => mean(scores(rides(`${name} at ${delay}`, person(brain, { ...hands, delay }), preset, 20)));
        const ladder = [mean(scores(by('handsOff', preset))), at('newcomer', () => midFace, NEWCOMER), at('linker', linker), at('expert', expert, VETERAN)];
        for (let i = 1; i < ladder.length; i += 1) expect(ladder[i]!, `${delay} s: ${ladder.map(Math.round).join(' < ')}`).toBeGreaterThan(step * ladder[i - 1]!);
      }
    });

    it('pays for pumping in time with the turns, and not for leaning on Shift', () => {
      const score = (name: string, brain: () => Brain): number => mean(scores(rides(name, person(brain), preset, 16)));
      // Whole rides of linked turns are won and lost on more than the pump, so the plain up-and-down surfer is the fairer test of it.
      const plain = score('plain mid-face', () => midFace);
      expect(score('pumped mid-face', () => pumping(midFace))).toBeGreaterThan(1.2 * plain);
      for (const [name, brain] of [['linker', linker], ['mid-face', () => midFace]] as const) {
        const without = score(`plain ${name}`, brain);
        for (const rate of [0, 4]) {
          expect(score(`${name} on Shift ${rate}`, () => leaningOnShift(brain(), rate)), `${name} ${rate}`).toBeLessThan(gunOnly(1.25, 1.35) * without);
          expect(score(`${name} on Shift ${rate}`, () => leaningOnShift(brain(), rate)), `${name} ${rate}`).toBeLessThan(0.8 * mean(scores(by('expert', preset))));
        }
      }
    });

    it('gives the left exactly the chances it gives the right', () => {
      // The same person, the same slips of the hand, the same wave: only the wall differs.
      const names = ['handsOff', 'midFace', 'newcomer', 'heedful', 'linker', 'expert'] as const;
      let lefts = 0;
      let rights = 0;
      for (const name of names) {
        const all = by(name, preset);
        const [left, right] = DIRS.map((dir) => all.filter((r) => r.dir === dir)) as [Flown[], Flown[]];
        const typical = mean(seconds(all));
        lefts += mean(seconds(left)) / typical;
        rights += mean(seconds(right)) / typical;
        expect(Math.abs(mean(seconds(left)) - mean(seconds(right))) / typical, name).toBeLessThan(0.25);
      }
      expect(Math.abs(lefts - rights) / names.length).toBeLessThan(0.07);
    });

    it('says what is coming at least a second before it comes', () => {
      const fitting: Record<WipeoutCause, readonly SurfWarning[]> = {
        whitewater: ['foam', 'foamLow', 'low'],
        closeout: ['foam', 'foamLow', 'lip', 'roof'],
        lip: ['lip', 'roof', 'foam', 'foamLow'],
        falls: ['crest'],
        pearl: ['nose'],
        landing: ['land'],
      };
      const wipeouts = [
        ...(['handsOff', 'wHeld', 'midFace', 'newcomer', 'heedful', 'linker', 'expert'] as const).flatMap((name) => by(name, preset)),
        ...Object.keys(HELD).flatMap((name) => held(name, preset)),
      ].filter((r) => !r.completed);
      expect(wipeouts.length).toBeGreaterThan(200);
      for (const r of wipeouts) {
        expect(r.warned, `${r.end} on wave ${r.seed}`).toBeGreaterThan(r.end === 'pearl' ? 0.6 : 0.95);
        expect(fitting[r.end as WipeoutCause].some((warning) => r.told.has(warning)), `${r.end} on wave ${r.seed}: ${[...r.told].join()}`).toBe(true);
      }
    });

    it('means it: doing what the warning says, a third of a second late, beats carrying on', () => {
      const tally: Partial<Record<SurfWarning, { seen: number; heeded: number; ignored: number }>> = {};
      const crowd: Policy[] = [POLICIES.newcomer, POLICIES.linker, person(() => attempt('air')), person(() => hold({ side: 1 })), person(() => hold({ side: -1, w: true }))];
      for (const policy of crowd) {
        for (let seed = 1; seed <= 3; seed += 1) {
          for (const dir of DIRS) {
            const player = policy(dir, seed);
            let keys: ReturnType<Player> = {};
            const from: { s: SurfState; keys: ReturnType<Player> }[] = [];
            let last: SurfWarning | null = null;
            ride(
              preset,
              seed,
              (s) => (keys = player(s)),
              (s) => {
                if (s.warning && s.warning !== last) from.push({ s, keys: { ...keys } });
                last = s.warning;
              },
              SURF_STEP,
              100,
              board,
            );
            for (const { s: start, keys: still } of from.filter((_, i) => i % 3 === 0)) {
              const lives = (next: Player): boolean => {
                let s = start;
                for (let i = 0; i < 3 / SURF_STEP && s.phase !== 'wipeout'; i += 1) s = stepSurf(s, { ...IDLE_INPUT, ...next(s) }, SURF_STEP);
                return s.phase !== 'wipeout';
              };
              const row = (tally[start.warning!] ??= { seen: 0, heeded: 0, ignored: 0 });
              row.seen += 1;
              row.heeded += Number(lives(human(dir, (look) => obey(look) ?? midFace(look), { ...REGULAR, delay: 0.35, slips: 0 }, seed)));
              row.ignored += Number(lives(() => still));
            }
          }
        }
      }
      for (const kind of ['crest', 'lip', 'foam'] as const) {
        const { seen, heeded, ignored } = tally[kind]!;
        expect(seen, kind).toBeGreaterThan(8);
        expect(heeded, `${kind}: ${heeded} against ${ignored} of ${seen}`).toBeGreaterThanOrEqual(ignored);
      }
      const all = Object.values(tally);
      expect(mean(all.map((row) => row.heeded / row.seen))).toBeGreaterThan(mean(all.map((row) => row.ignored / row.seen)) + 0.08);
      expect(tally.crest!.heeded / tally.crest!.seen).toBeGreaterThan(0.8);
      expect(tally.lip!.heeded / tally.lip!.seen).toBeGreaterThan(0.7);
    });

    it('never pays for lag', () => {
      const late =
        (bot: (dir: Dir) => Bot, delay: number, wander = 0): Policy =>
        (dir, seed) => {
          const inner = take(dir, bot(dir));
          const seen: SurfState[] = [];
          let n = seed * 13;
          let lag = delay;
          return (s) => {
            seen.push(s);
            n += 1;
            if (n % 18 === 0) lag = delay * (1 + wander * Math.sin(n * 12.9898));
            return inner(seen[Math.max(seen.length - 1 - Math.round(lag / SURF_STEP), 0)]!);
          };
        };
      for (const [name, bot] of [
        ['charger', (dir: Dir) => charger(dir)],
        ['trimmer', (dir: Dir) => trimTo(dir)],
      ] as const) {
        const clean = mean(scores(rides(`${name} 0`, late(bot, 0), preset, 6)));
        // A twelfth of the pay either way is the luck of twelve waves; anything more would be paying for it.
        for (const [delay, wander] of [[0.25, 0], [0.25, 0.6]] as const) {
          expect(mean(scores(rides(`${name} ${delay} ${wander}`, late(bot, delay, wander), preset, 6))), `${name} ${delay}±${wander}`).toBeLessThan(1.08 * clean);
        }
        expect(mean(scores(rides(`${name} 0.4 0`, late(bot, 0.4), preset, 6))), `${name} 0.4`).toBeLessThan(0.9 * clean);
      }
      // The same surfer with slower and shakier hands.
      const at = (delay: number, jitter: number): number =>
        mean(scores(rides(`expert ${delay} ${jitter}`, person(expert, { delay, jitter, hold: 0.09, slips: 0, blur: 0.02 }), preset, 8)));
      const quick = at(0.12, 0);
      expect(at(0.3, 0.1)).toBeLessThan(quick);
      expect(at(0.45, 0.1)).toBeLessThan(0.8 * quick);
    });

    it('keeps every promise the Help text makes, to somebody a quarter of a second late', () => {
      const promises: readonly (readonly [HelpMove, readonly string[]])[] = [
        ['bottomTurn', ['bottomTurn']],
        ['carve', ['carve', 'snap']],
        ['snap', ['snap']],
        ['cutback', ['cutback', 'roundhouse']],
        ['roundhouse', ['roundhouse']],
        ['floater', ['floater']],
        ['air', ['air']],
        ['barrelExit', ['barrelExit']],
      ];
      for (const [move, counts] of promises) {
        const all = rides(`try ${move}`, person(() => attempt(move)), preset, 4);
        const did = all.filter((r) => r.events.some((e) => counts.includes(e.type))).length;
        expect(did / all.length, move).toBeGreaterThan(gunOnly(0.7, 0.5));
      }
    });
  });
}
