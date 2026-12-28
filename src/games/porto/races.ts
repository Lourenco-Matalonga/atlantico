/**
 * Street races: three courses over real streets, each a string of gates to be driven through in order, against the clock.
 * A race is only ever a list of gates and a stopwatch; nobody else is on the grid, so the city's own traffic is the opposition.
 */
import { metersBetween } from './geoPhysics';
import type { LightingMood, LngLat } from './types';

export type RaceId = 'foz-sprint' | 'twin-deck' | 'aliados-midnight';
export type Medal = 'gold' | 'silver' | 'bronze';

export interface RaceGate {
  at: LngLat;
  /** What stands there, for the split board. */
  name: string;
  /**
   * The gate only counts between these heights. The two decks of Ponte Dom Luís I lie one above the other on the map:
   * without this, the lower deck would tick off a gate hung over the upper one.
   */
  minM?: number;
  maxM?: number;
}

export interface RaceSpec {
  id: RaceId;
  name: string;
  blurb: string;
  /** The grid: where the car is put, and which way it faces. */
  start: { at: LngLat; bearingDeg: number };
  /** In order; the last one is the finish line. */
  gates: readonly RaceGate[];
  /** Paid in full for gold. */
  prizeEur: number;
  /** Gold is this time or better. */
  parS: number;
  /** The light a race is run in, when it has one of its own. */
  mood: LightingMood | null;
}

/** The upper deck of Dom Luís I is 67 m up and the lower one 10: anything above this is the top. */
const UPPER_DECK_M = 40;

export const RACES: readonly RaceSpec[] = [
  {
    id: 'foz-sprint',
    name: 'Ribeira → Foz Oceanfront Sprint',
    blurb: 'Six kilometres down the Douro to the lighthouse at the river mouth',
    start: { at: [-8.6147, 41.14101], bearingDeg: 285 },
    gates: [
      { at: [-8.62006, 41.14237], name: 'Alfândega' },
      { at: [-8.62648, 41.14475], name: 'Monchique' },
      { at: [-8.63035, 41.14568], name: 'Cais das Pedras' },
      { at: [-8.6449, 41.14826], name: 'Rua do Ouro' },
      { at: [-8.65757, 41.146963], name: 'Cantareira' },
      { at: [-8.66752, 41.14756], name: 'Passeio Alegre' },
      { at: [-8.67613, 41.14686], name: 'Farol de Felgueiras' },
    ],
    prizeEur: 12_000,
    parS: 215,
    mood: null,
  },
  {
    id: 'twin-deck',
    name: 'Dom Luís Twin-Deck Dash',
    blurb: 'Over the top deck to the Port cellars of Gaia, and home across the bottom one',
    start: { at: [-8.61024, 41.14284], bearingDeg: 165 },
    gates: [
      { at: [-8.609419, 41.139876], name: 'Upper deck', minM: UPPER_DECK_M },
      { at: [-8.60875, 41.13755], name: 'Jardim do Morro', minM: UPPER_DECK_M },
      { at: [-8.60963, 41.13811], name: 'Calçada da Serra' },
      { at: [-8.61203, 41.13799], name: 'Caves de Gaia', maxM: UPPER_DECK_M },
      { at: [-8.609437, 41.139926], name: 'Lower deck', maxM: UPPER_DECK_M },
      { at: [-8.61263, 41.14037], name: 'Cais da Ribeira', maxM: UPPER_DECK_M },
    ],
    prizeEur: 8_500,
    parS: 150,
    mood: null,
  },
  {
    id: 'aliados-midnight',
    name: 'Aliados Midnight Circuit',
    blurb: 'A lap of the Baixa after dark: São Bento, Clérigos, Bolhão and back under the town hall clock',
    start: { at: [-8.61129, 41.14785], bearingDeg: 185 },
    gates: [
      { at: [-8.61159, 41.14635], name: 'Praça da Liberdade' },
      { at: [-8.61083, 41.14583], name: 'São Bento' },
      { at: [-8.61259, 41.14596], name: 'Clérigos' },
      { at: [-8.6144, 41.1464], name: 'Carmelitas' },
      { at: [-8.61394, 41.14693], name: 'Cândido dos Reis' },
      { at: [-8.6074, 41.14966], name: 'Sá da Bandeira' },
      { at: [-8.60573, 41.14815], name: 'Bolhão' },
      { at: [-8.61122, 41.14905], name: 'Câmara Municipal' },
      { at: [-8.61129, 41.14785], name: 'Aliados' },
    ],
    prizeEur: 10_000,
    parS: 170,
    mood: 'night',
  },
];

const BY_ID = new Map<RaceId, RaceSpec>(RACES.map((race) => [race.id, race]));

export function getRace(id: RaceId): RaceSpec {
  const race = BY_ID.get(id);
  if (!race) throw new Error(`Unknown race: ${id}`);
  return race;
}

export function isRaceId(id: string): id is RaceId {
  return BY_ID.has(id as RaceId);
}

/** Through a gate: this near its middle, on the road. */
export const GATE_REACH_M = 17;
/** Lights out after this long on the grid. */
export const COUNTDOWN_S = 3;
/** Within this share of par it is still silver; anything slower that finishes is bronze. */
const SILVER = 1.2;
/** The marshals go home: shares of par. */
const TIMEOUT = 3.5;
const MEDAL_SHARE: Readonly<Record<Medal, number>> = { gold: 1, silver: 0.6, bronze: 0.35 };
/** On top of the prize for beating one's own best time. */
const RECORD_BONUS = 0.25;
/** Close enough to a grid, slowly enough, to be offered the race. */
export const GRID_REACH_M = 16;

export function medalFor({ parS }: Pick<RaceSpec, 'parS'>, timeS: number): Medal {
  return timeS <= parS ? 'gold' : timeS <= parS * SILVER ? 'silver' : 'bronze';
}

/** What a finish pays, in whole tens of euros: the medal's share, and a quarter more for a new record that beats an old one. */
export function prizeFor(race: Pick<RaceSpec, 'parS' | 'prizeEur'>, timeS: number, bestS: number | null): number {
  const record = bestS !== null && timeS < bestS ? 1 + RECORD_BONUS : 1;
  return Math.floor((race.prizeEur * MEDAL_SHARE[medalFor(race, timeS)] * record) / 10 + 1e-6) * 10;
}

export type RaceEvent =
  | { type: 'raceArmed'; race: RaceId }
  | { type: 'raceGo'; race: RaceId }
  /** `deltaS`: against the best run's time at the same gate; null without one. */
  | { type: 'raceGate'; race: RaceId; index: number; total: number; name: string; splitS: number; deltaS: number | null }
  | { type: 'raceWon'; race: RaceId; timeS: number; medal: Medal; prizeEur: number; record: boolean }
  | { type: 'raceOver'; race: RaceId; why: 'quit' | 'timeout' | 'held' };

export type Bests = Partial<Record<RaceId, { timeS: number; splits: readonly number[] }>>;

/** What the timing tower shows. */
export interface RaceHud {
  id: RaceId;
  name: string;
  /** Whole seconds left on the lights; 0 once the race is on. */
  countdown: number;
  /** Tenths of a second. */
  timeS: number;
  /** The gate being driven at, counted from 1, and how many there are. */
  gate: number;
  gates: number;
  nextName: string;
  /** To the nearest ten. */
  distanceM: number;
  /** Against the best run at the last gate passed; null before the first gate or without a best. */
  deltaS: number | null;
  bestS: number | null;
  parS: number;
}

export interface RaceView {
  at: LngLat;
  elevationM: number;
  /** In a vehicle; a race is not run on foot. */
  driving: boolean;
  /** Arrested, on a stretcher or in the river. */
  held: boolean;
}

interface Run {
  spec: RaceSpec;
  countdownS: number;
  timeS: number;
  next: number;
  splits: number[];
  deltaS: number | null;
}

function within(gate: RaceGate, at: LngLat, elevationM: number): boolean {
  if (gate.minM !== undefined && elevationM < gate.minM) return false;
  if (gate.maxM !== undefined && elevationM > gate.maxM) return false;
  return metersBetween(gate.at, at) <= GATE_REACH_M;
}

export class RaceDesk {
  private run: Run | null = null;
  private events: RaceEvent[] = [];
  private records: Bests;

  constructor(bests: Bests = {}) {
    this.records = { ...bests };
  }

  get bests(): Bests {
    return this.records;
  }

  /** The race on the grid or under way. */
  get active(): RaceSpec | null {
    return this.run?.spec ?? null;
  }

  /** On the lights: the car is held on the grid. */
  get holding(): boolean {
    return this.run !== null && this.run.countdownS > 0;
  }

  /** The gate to drive at, or null with no race on. */
  get target(): RaceGate | null {
    return this.run ? (this.run.spec.gates[this.run.next] ?? null) : null;
  }

  /** The gate after that one, for the second ring down the road. */
  get after(): RaceGate | null {
    return this.run ? (this.run.spec.gates[this.run.next + 1] ?? null) : null;
  }

  /** Gates still to come, the next one first. */
  get ahead(): readonly RaceGate[] {
    return this.run ? this.run.spec.gates.slice(this.run.next) : [];
  }

  drainEvents(): RaceEvent[] {
    const { events } = this;
    this.events = [];
    return events;
  }

  /** The race whose grid this spot is on, if any. */
  static gridAt(at: LngLat): RaceSpec | null {
    return RACES.find((race) => metersBetween(race.start.at, at) <= GRID_REACH_M) ?? null;
  }

  /** Onto the grid: the lights start counting down. A race already on is abandoned for it. */
  arm(id: RaceId): void {
    if (this.run) this.events.push({ type: 'raceOver', race: this.run.spec.id, why: 'quit' });
    this.run = { spec: getRace(id), countdownS: COUNTDOWN_S, timeS: 0, next: 0, splits: [], deltaS: null };
    this.events.push({ type: 'raceArmed', race: id });
  }

  quit(): boolean {
    return this.end('quit');
  }

  private end(why: Extract<RaceEvent, { type: 'raceOver' }>['why']): boolean {
    if (!this.run) return false;
    this.events.push({ type: 'raceOver', race: this.run.spec.id, why });
    this.run = null;
    return true;
  }

  step(dt: number, { at, elevationM, driving, held }: RaceView): void {
    const { run } = this;
    if (!run || !(dt > 0)) return;
    if (held) {
      this.end('held');
      return;
    }
    if (run.countdownS > 0) {
      run.countdownS -= dt;
      if (run.countdownS > 0) return;
      // Whatever is left of this frame after the lights went out is already racing.
      run.timeS = -run.countdownS;
      run.countdownS = 0;
      this.events.push({ type: 'raceGo', race: run.spec.id });
    } else {
      run.timeS += dt;
    }
    const { spec } = run;
    if (run.timeS > spec.parS * TIMEOUT) {
      this.end('timeout');
      return;
    }
    const gate = spec.gates[run.next];
    if (!gate || !driving || !within(gate, at, elevationM)) return;
    const best = this.records[spec.id] ?? null;
    const bestSplit = best?.splits[run.next];
    run.deltaS = bestSplit === undefined ? null : run.timeS - bestSplit;
    run.splits.push(run.timeS);
    this.events.push({ type: 'raceGate', race: spec.id, index: run.next, total: spec.gates.length, name: gate.name, splitS: run.timeS, deltaS: run.deltaS });
    run.next += 1;
    if (run.next < spec.gates.length) return;
    const record = best === null || run.timeS < best.timeS;
    this.events.push({ type: 'raceWon', race: spec.id, timeS: run.timeS, medal: medalFor(spec, run.timeS), prizeEur: prizeFor(spec, run.timeS, best?.timeS ?? null), record });
    if (record) this.records = { ...this.records, [spec.id]: { timeS: run.timeS, splits: run.splits } };
    this.run = null;
  }

  hud(at: LngLat): RaceHud | null {
    const { run } = this;
    if (!run) return null;
    const { spec } = run;
    const gate = spec.gates[Math.min(run.next, spec.gates.length - 1)]!;
    return {
      id: spec.id,
      name: spec.name,
      countdown: Math.ceil(run.countdownS),
      timeS: Math.floor(run.timeS * 10) / 10,
      gate: run.next + 1,
      gates: spec.gates.length,
      nextName: gate.name,
      distanceM: Math.round(metersBetween(at, gate.at) / 10) * 10,
      deltaS: run.deltaS === null ? null : Math.round(run.deltaS * 10) / 10,
      bestS: this.records[spec.id]?.timeS ?? null,
      parS: spec.parS,
    };
  }
}

/** A stopwatch reading: `1:23.4`. */
export function formatLap(seconds: number): string {
  const tenths = Math.max(0, Math.round(seconds * 10));
  const minutes = Math.floor(tenths / 600);
  const rest = tenths - minutes * 600;
  return `${minutes}:${String(Math.floor(rest / 10)).padStart(2, '0')}.${rest % 10}`;
}

/** `+1.2` behind the best run, `−0.8` ahead of it. */
export function formatDelta(seconds: number): string {
  return `${seconds > 0 ? '+' : '−'}${Math.abs(seconds).toFixed(1)}`;
}
