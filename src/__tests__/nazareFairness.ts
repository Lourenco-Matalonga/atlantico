/**
 * Is it a fair game? Rides are flown by the people in `nazarePlayers` (whole keys, a quarter of a
 * second behind the water) over many waves and both walls. One test file per swell calls this, so
 * they can run side by side.
 */
import { describe, expect, it } from 'vitest';
import { IDLE_INPUT, SURF_STEP, stepSurf, summarizeRide } from '../games/nazare/surfPhysics';
import type { SurfState, SurfWarning, SwellPreset, WipeoutCause } from '../games/nazare/types';
import { charger, take, trimTo, type Bot, type Dir } from './nazareBots';
import {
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
  linker,
  mean,
  median,
  midFace,
  obey,
  pumping,
  quantile,
  ride,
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

const POLICIES = {
  handsOff: person(() => handsOff),
  /** Not even a wall picked: just Space when the prompt says so. */
  spaceOnly: () => (s) => (s.phase === 'tow' ? { release: s.towSweetSpot > PROMPT } : {}),
  /** The drop-in key, still down. */
  wHeld: () => (s) => (s.phase === 'tow' ? { trim: 1, release: s.towSweetSpot > PROMPT } : { trim: 1 }),
  midFace: person(() => midFace),
  newcomer: person(() => midFace, NEWCOMER),
  heedful: person(() => heedful, NEWCOMER),
  linker: person(linker),
  expert: person(expert, VETERAN),
} satisfies Record<string, Policy>;

const flown = new Map<string, Flown[]>();
/** Every ride of one kind of surfer on one swell: all waves, both walls. */
function rides(name: string, policy: Policy, preset: SwellPreset, seeds = SEEDS): Flown[] {
  const key = `${name} ${preset} ${seeds}`;
  const known = flown.get(key);
  if (known) return known;
  const all: Flown[] = [];
  for (let seed = 1; seed <= seeds; seed += 1) {
    for (const dir of DIRS) {
      let warned = 0;
      const at = new Map<SurfWarning, number>();
      const result = ride(preset, seed, policy(dir, seed), (s) => {
        if (s.phase === 'wipeout' || s.phase === 'complete') return;
        warned = s.warning ? warned + SURF_STEP : 0;
        if (s.warning) at.set(s.warning, s.rideTime);
      });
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

export function fairOn(preset: SwellPreset): void {
  describe(`on the ${preset} swell`, { timeout: 60_000 }, () => {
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
      const all = by('wHeld', preset);
      expect(Math.min(...seconds(all))).toBeGreaterThan(6);
      expect(all.some((r) => r.end === 'pearl')).toBe(false);
    });

    it('lets a late, clumsy human who only tries to stay mid-face have a proper ride', () => {
      const floor = { classic15: 15, nazare22: 15, giant30: 10 }[preset];
      for (const name of ['midFace', 'newcomer'] as const) {
        const all = seconds(by(name, preset));
        expect(median(all), name).toBeGreaterThan(floor);
        // Harder is not the same as random: a bad one is still most of a typical one.
        expect(quantile(all, 0.1), name).toBeGreaterThan(0.6 * Math.min(median(all), 15));
      }
      // Reading the warnings is worth something.
      expect(median(seconds(by('heedful', preset)))).toBeGreaterThan(1.05 * median(seconds(by('newcomer', preset))));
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

    it('nor a stick parked anywhere', () => {
      for (const x of [0.12, 0.2, 0.3, 0.45, 0.7]) {
        for (const y of [0, 0.5]) {
          const parked: Policy = (dir) => (s) => (s.phase === 'tow' ? { steer: dir, release: s.towSweetSpot > PROMPT } : { steer: x * dir, trim: y });
          const all = rides(`stick ${x},${y}`, parked, preset, 2);
          expect(made(all), `${x},${y}`).toBe(0);
          expect(mean(scores(all)), `${x},${y}`).toBeLessThan(0.75 * mean(scores(by('linker', preset))));
        }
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
      expect(made(best_)).toBeGreaterThan(made(linking));
      const tubes = (all: readonly Ride[]): number => mean(all.map((r) => r.made));
      expect(tubes(linking)).toBeGreaterThanOrEqual(tubes(newcomer));
      expect(tubes(best_)).toBeGreaterThan(1.5);
      expect(tubes(best_)).toBeGreaterThan(2 * tubes(linking));
    });

    it('pays for pumping in time with the turns, and not for leaning on Shift', () => {
      const score = (name: string, brain: () => Brain): number => mean(scores(rides(name, person(brain), preset)));
      const plain = score('plain links', linker);
      expect(score('pumped links', () => pumping(linker()))).toBeGreaterThan(1.1 * plain);
      for (const [name, brain] of [['linker', linker], ['mid-face', () => midFace]] as const) {
        const without = score(`plain ${name}`, brain);
        for (const rate of [0, 4]) {
          expect(score(`${name} on Shift ${rate}`, () => leaningOnShift(brain(), rate)), `${name} ${rate}`).toBeLessThan(1.6 * without);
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
        whitewater: ['foam', 'low'],
        closeout: ['foam', 'lip', 'roof'],
        lip: ['lip', 'roof', 'foam'],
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
        for (const [delay, wander] of [[0.25, 0], [0.25, 0.6]] as const) {
          expect(mean(scores(rides(`${name} ${delay} ${wander}`, late(bot, delay, wander), preset, 6))), `${name} ${delay}±${wander}`).toBeLessThan(1.01 * clean);
        }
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
        expect(did / all.length, move).toBeGreaterThan(0.7);
      }
    });
  });
}
