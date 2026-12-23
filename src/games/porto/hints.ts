/** The few things nobody would guess, said once, one at a time, and never again after the player has done them. */
import type { PortoHudSnapshot } from './types';

export type HintId = 'drive' | 'walk' | 'ride' | 'boost' | 'deliver' | 'street' | 'vault' | 'called' | 'escape';

export interface Hint {
  id: HintId;
  text: string;
  touchText: string;
  keys: readonly string[];
  /** Tapping it opens the map: only the invitation to look for one's own street does. */
  opens?: 'map';
}

interface Lesson extends Hint {
  /** Is this the moment for it? */
  due(hud: PortoHudSnapshot): boolean;
  /** Has the player just shown that they know? */
  learnt(hud: PortoHudSnapshot): boolean;
  /** Seconds on screen after which it has been read. */
  forS: number;
  /** Whoever does it without being told has no need of the hint. */
  unprompted?: boolean;
}

/** Nothing that can wait is said to somebody at speed. */
const CALM_KMH = 30;

/** In the order they are taught; the ones about the police come first because they cannot wait. */
const LESSONS: readonly Lesson[] = [
  { id: 'called', text: 'Somebody called the police. Be gone before they get here', touchText: 'Police on the way. Be gone before they get here', keys: [], due: (hud) => hud.called, learnt: (hud) => hud.stars === 0, forS: 9 },
  { id: 'escape', text: 'Stay out of sight and leave the blue circle', touchText: 'Stay out of sight and leave the blue circle', keys: [], due: (hud) => hud.stars > 0 && !hud.sighted && !hud.called, learnt: (hud) => hud.stars === 0, forS: 12 },
  { id: 'drive', text: 'Drive', touchText: 'Hold Gas to go, steer with the left thumb', keys: ['W', 'A', 'S', 'D'], due: (hud) => hud.mode === 'drive', learnt: (hud) => hud.speedKmh > 22, forS: 40, unprompted: true },
  { id: 'walk', text: 'Walk', touchText: 'Walk with the left thumb', keys: ['W', 'A', 'S', 'D'], due: (hud) => hud.mode === 'foot', learnt: (hud) => hud.mode === 'foot' && hud.speedKmh > 4, forS: 30, unprompted: true },
  { id: 'ride', text: 'Your scooter comes when you call', touchText: 'Your scooter comes when you call: More, then Garage', keys: ['V'], due: (hud) => hud.mode === 'foot' && hud.stars === 0 && hud.enter === null, learnt: (hud) => hud.mode === 'drive', forS: 10 },
  { id: 'deliver', text: 'Lunch is in the top box: follow the gold arrows before it gets cold', touchText: 'Lunch is in the box: follow the gold arrows', keys: [], due: (hud) => hud.mode === 'drive' && hud.stars === 0 && hud.job?.stage === 'delivery', learnt: (hud) => hud.deliveries > 0, forS: 11, unprompted: true },
  { id: 'boost', text: 'Hold for a boost', touchText: 'Slide your thumb up on Gas for a boost', keys: ['Shift'], due: (hud) => hud.mode === 'drive' && hud.speedKmh > 32 && hud.stars === 0, learnt: (hud) => hud.boosting, forS: 9, unprompted: true },
  { id: 'street', text: 'This is the real Porto. Find your own street', touchText: 'This is the real Porto. Find your own street', keys: ['M'], opens: 'map', due: (hud) => hud.stars === 0 && hud.deliveries > 0 && hud.speedKmh < CALM_KMH, learnt: () => false, forS: 16 },
  { id: 'vault', text: 'The gold diamonds on the radar are vaults. Walk in and help yourself', touchText: 'The gold diamonds on the radar are vaults to rob', keys: [], due: (hud) => hud.stars === 0 && hud.deliveries > 0 && hud.speedKmh < CALM_KMH, learnt: (hud) => (hud.rob?.progress ?? 0) > 0, forS: 12, unprompted: true },
];

/** Between one hint and the next. */
const PAUSE_S = 5;

export class HintDesk {
  private readonly done: Set<string>;
  private showing: Lesson | null = null;
  private shownS = 0;
  private pauseS = 0.8;

  /** @param done hints that need no repeating, from the save */
  constructor(done: readonly string[]) {
    this.done = new Set(done);
  }

  /** The player has done it without being told, or in some way the readouts do not show. */
  retire(id: HintId): boolean {
    if (this.done.has(id)) return false;
    this.done.add(id);
    if (this.showing?.id === id) this.hide();
    return true;
  }

  private hide(): void {
    this.showing = null;
    this.shownS = 0;
    this.pauseS = PAUSE_S;
  }

  /** @returns the hint to show, and those just learnt, for the save */
  step(dt: number, hud: PortoHudSnapshot): { hint: Hint | null; learnt: HintId[] } {
    if (hud.phase !== 'ride' || hud.held) return { hint: null, learnt: [] };
    const learnt = LESSONS.filter((lesson) => !this.done.has(lesson.id) && (this.showing === lesson || lesson.unprompted) && lesson.learnt(hud)).map(({ id }) => id);
    for (const id of learnt) this.retire(id);
    if (this.showing) {
      this.shownS += dt;
      if (this.shownS >= this.showing.forS) {
        learnt.push(this.showing.id);
        this.retire(this.showing.id);
      } else if (!this.showing.due(hud)) {
        // The moment has passed. It comes back with the next one.
        this.showing = null;
        this.shownS = 0;
      }
    }
    this.pauseS -= dt;
    const urgent = LESSONS.find((lesson) => !this.done.has(lesson.id) && lesson.due(hud));
    if (urgent && urgent !== this.showing && (this.pauseS <= 0 || urgent.id === 'called' || urgent.id === 'escape') && (!this.showing || LESSONS.indexOf(urgent) < LESSONS.indexOf(this.showing))) {
      this.showing = urgent;
      this.shownS = 0;
    }
    return { hint: this.showing, learnt };
  }
}
