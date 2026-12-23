import type { MouseEvent as ReactMouseEvent } from 'react';
import { ArrowRight, CloudOff, LoaderCircle, Package } from 'lucide-react';
import type { PortoArrival, PortoVerdict } from './PortoEngine';
import type { Hint } from './hints';
import type { JobHud, PortoHudSnapshot } from './types';

const euros = (amount: number): string => `€${amount.toLocaleString('en-GB')}`;

/** The street the player has just been set down on, on a plate like the ones on its corners. Gone by itself. */
export function ArrivalPlate({ arrival, leaving }: { arrival: PortoArrival; leaving: boolean }) {
  return (
    <div className="porto-plate" role="status" data-leaving={leaving ? '' : undefined}>
      <strong className="porto-plate__name">{arrival.title}</strong>
      <span className="porto-plate__detail">{arrival.detail}</span>
    </div>
  );
}

/** Busted, or worse: said across the whole screen, with what it cost. */
export function VerdictScreen({ verdict }: { verdict: PortoVerdict }) {
  return (
    <div className="porto-verdict" role="alert" data-verdict={verdict.title.toLowerCase()}>
      <strong className="porto-verdict__title">{verdict.title}</strong>
      <span className="porto-verdict__detail">{verdict.detail}</span>
    </div>
  );
}

/** The delivery in hand: what, where to, how far, and what it pays. */
export function JobLine({ job }: { job: JobHud }) {
  const { cargo, stage, toName, distanceM, payEur, tipEur, tooFast } = job;
  const fetching = stage === 'pickup';
  return (
    <div className="porto-job" data-stage={stage}>
      <p className="porto-job__what">
        <Package size={14} strokeWidth={2.3} aria-hidden="true" />
        <span className="porto-job__word">{cargo}</span>
      </p>
      <p className="porto-job__where">
        {fetching ? 'Pick it up' : <ArrowRight size={13} strokeWidth={2.6} aria-hidden="true" />}
        {!fetching && <span className="porto-job__word">{toName}</span>}
        <span className="porto-num">{tooFast ? 'slow down' : distanceM >= 1000 ? `${(distanceM / 1000).toFixed(1)} km` : `${distanceM} m`}</span>
      </p>
      <p className="porto-job__pay porto-num">
        {euros(payEur)}
        {tipEur > 0 && <span className="porto-job__tip"> +{euros(tipEur)}<span className="porto-job__word"> tip</span></span>}
      </p>
    </div>
  );
}

/** One hint, in a line. */
export function HintLine({ hint, touch, onOpenMap }: { hint: Hint; touch: boolean; onOpenMap: () => void }) {
  const body = (
    <>
      {!touch && hint.keys.map((key) => <kbd key={key}>{key}</kbd>)}
      <span>{touch ? hint.touchText : hint.text}</span>
    </>
  );
  if (hint.opens !== 'map') {
    return (
      <p key={hint.id} className="porto-hint" role="status">
        {body}
      </p>
    );
  }
  const open = (event: ReactMouseEvent<HTMLButtonElement>): void => {
    if (event.detail > 0) event.currentTarget.blur();
    onOpenMap();
  };
  return (
    <button key={hint.id} type="button" className="porto-hint porto-hint--button" onClick={open}>
      {body}
    </button>
  );
}

/** What to say about the map when it is not simply there. Null when it is. */
export function mapNote({ phase, status, held, veiled }: Pick<PortoHudSnapshot, 'phase' | 'status' | 'held' | 'veiled'>): string | null {
  if (status === 'offline') {
    if (phase === 'intro' || held) return 'No connection to the map of Porto. Trying again by itself';
    return 'No connection. The streets further on will come when it is back';
  }
  if (phase === 'intro') return veiled ? 'Loading Porto, street by street' : null;
  return held ? 'Loading the streets here' : null;
}

export function MapNote({ hud }: { hud: PortoHudSnapshot }) {
  const note = mapNote(hud);
  if (!note) return null;
  return (
    <p className="porto-mapnote glass" role="status" data-veiled={hud.veiled ? '' : undefined} data-tone={hud.status === 'offline' ? 'bad' : undefined}>
      {hud.status === 'offline' ? <CloudOff size={16} strokeWidth={2.3} aria-hidden="true" /> : <LoaderCircle className="porto-spin" size={16} strokeWidth={2.3} aria-hidden="true" />}
      {note}
    </p>
  );
}
