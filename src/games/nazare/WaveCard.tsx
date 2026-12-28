/** What the judges on the cliff made of it, and where that leaves the heat. */
import { Trophy } from 'lucide-react';
import type { CSSProperties } from 'react';
import { advice, headline } from './coaching';
import { QuiverPicker } from './QuiverPicker';
import type { BoardId } from './quiver';
import { HEAT_WAVES, type HeatView, type Scorecard } from './scorecard';
import type { RideSummary, WaveSide } from './types';

const points = new Intl.NumberFormat('en-US');

interface WaveCardProps {
  card: Scorecard;
  heat: HeatView;
  /** This heat, now over, is the best there has been. */
  bestHeat: boolean;
  /** Where the wall was in the picture, which is not where it was in the sea when the drone films it. */
  side: WaveSide;
  touch: boolean;
  board: BoardId;
  onBoard: (board: BoardId) => void;
  onNext: () => void;
}

export function WaveCard({ card, heat, bestHeat, side, touch, board, onBoard, onNext }: WaveCardProps) {
  const { summary, judged } = card;
  const wiped = summary.outcome === 'wipeout';
  const record = bestHeat ? 'Best heat' : card.bestScore ? 'Best score' : card.bestBarrel ? 'Longest barrel' : card.bestWave ? 'Biggest wave' : null;
  return (
    <section className="nz-card glass" aria-label="Wave summary" aria-live="polite" data-outcome={summary.outcome} onClick={touch ? onNext : undefined}>
      <div>
        <header className="nz-card__head">
          <div>
            <p className="eyebrow">{wiped ? 'Wipeout' : 'Praia do Norte'}</p>
            <h2 className="nz-card__title">{headline(summary)}</h2>
          </div>
          {record && (
            <span className="nz-card__record">
              <Trophy size={13} strokeWidth={2.5} aria-hidden="true" /> {record}
            </span>
          )}
        </header>
        <div className="nz-judged" data-call={judged.call}>
          <p className="nz-judged__score mono" aria-label={`Judged ${judged.score.toFixed(2)} out of 10`}>
            {judged.score.toFixed(2)}
          </p>
          <div>
            <p className="nz-judged__call">{judged.call}</p>
            <ol className="nz-judged__panel mono" aria-label="The five judges. The highest and the lowest do not count">
              {judged.panel.map(({ score, counts }, i) => (
                <li key={i} data-counts={counts ? '' : undefined}>
                  {score.toFixed(1)}
                </li>
              ))}
            </ol>
          </div>
        </div>
        <p className="nz-card__advice">{advice({ ...summary, side }, touch)}</p>
      </div>
      <div className="nz-card__book">
        <Criteria card={card} />
        <p className="nz-card__arcade mono">
          <b data-best={card.bestScore ? '' : undefined}>{points.format(summary.score)}</b> pts
          <span>{summary.rideSec.toFixed(1)} s</span>
          <span>{Math.round(summary.topSpeedKmh)} km/h</span>
        </p>
        <HeatBoard heat={heat} />
        <QuiverPicker board={board} onPick={onBoard} layout="row" />
        {!touch && (
          <button type="button" className="btn btn--cta nz-card__next" onClick={onNext}>
            {heat.over ? 'New Heat' : 'Next Wave'} <kbd className="kbd">Space</kbd>
          </button>
        )}
      </div>
    </section>
  );
}

/** Barrels have a mark of their own. */
const movesIn = (moves: RideSummary['moves']): number => Object.entries(moves).reduce((sum, [move, times]) => sum + (move === 'barrel' ? 0 : times), 0);

/** The four things they mark, in the ride's own numbers, with how much of each they saw. */
function Criteria({ card: { summary, judged, bestWave, bestBarrel } }: { card: Scorecard }) {
  const { criteria } = judged;
  const made = summary.bestBarrelSec > 0;
  const rows = [
    { label: 'Size', value: summary.peakWaveM.toFixed(1), unit: 'm', fill: criteria.height, best: bestWave },
    { label: 'Drop', value: String(Math.round(100 * criteria.commitment)), unit: '%', fill: criteria.commitment, best: false },
    { label: 'Barrel', value: made ? summary.bestBarrelSec.toFixed(1) : '—', unit: made ? 's' : '', fill: criteria.barrel, best: bestBarrel },
    { label: 'Moves', value: String(movesIn(summary.moves)), unit: '', fill: criteria.variety, best: false },
  ];
  return (
    <dl className="nz-card__grid">
      {rows.map(({ label, value, unit, fill, best }) => (
        <div key={label} className="nz-figure" data-best={best ? '' : undefined} style={{ '--fill': fill.toFixed(3) } as CSSProperties}>
          <dt>{label}</dt>
          <dd className="mono">
            {value}
            {unit && <small>{unit}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Three waves, the best two of which count. */
function HeatBoard({ heat }: { heat: HeatView }) {
  return (
    <div className="nz-heat" data-over={heat.over ? '' : undefined}>
      <ol className="nz-heat__waves mono" aria-label="This heat: the best two waves count">
        {Array.from({ length: HEAT_WAVES }, (_, i) => {
          const wave = heat.waves[i];
          return (
            <li key={i} data-counts={wave?.counts ? '' : undefined} data-top={wave?.top ? '' : undefined}>
              <small>{wave?.top ? 'Top wave' : `Wave ${i + 1}`}</small>
              {wave ? wave.score.toFixed(2) : '–'}
            </li>
          );
        })}
      </ol>
      <p className="nz-heat__total">
        <small>{heat.over ? 'Heat total' : 'Best two'}</small>
        <b className="mono">{heat.total.toFixed(2)}</b>
      </p>
    </div>
  );
}
