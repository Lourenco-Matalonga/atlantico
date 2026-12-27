/** What a race puts on the screen, and the name of a neighbourhood as one drives into it. */
import { useEffect, useRef, useState } from 'react';
import { Flag, Timer, Trophy } from 'lucide-react';
import { COUNTDOWN_S, formatDelta, formatLap, type RaceHud } from './races';

/** The timing tower: lights on the grid, then the clock, the gate to drive at and the gap to one's own best. */
export function RaceTower({ race }: { race: RaceHud }) {
  const { name, countdown, timeS, gate, gates, nextName, distanceM, deltaS, bestS, parS } = race;
  const onGrid = countdown > 0;
  return (
    <section className="porto-race-tower glass" aria-label={`Race: ${name}`} data-grid={onGrid ? '' : undefined}>
      <p className="porto-race-tower__name">
        <Flag size={13} strokeWidth={2.6} aria-hidden="true" />
        {name}
      </p>
      {onGrid ? (
        <p className="porto-race-tower__lights" role="img" aria-label={`Lights out in ${countdown}`}>
          {Array.from({ length: COUNTDOWN_S }, (_, i) => (
            <i key={i} data-on={i < COUNTDOWN_S - countdown + 1 ? '' : undefined} />
          ))}
        </p>
      ) : (
        <p className="porto-race-tower__clock porto-num" aria-label={`Time ${formatLap(timeS)}`}>
          {formatLap(timeS)}
          {deltaS !== null && (
            <span className="porto-race-tower__delta" data-behind={deltaS > 0 ? '' : undefined}>
              {formatDelta(deltaS)}
            </span>
          )}
        </p>
      )}
      <p className="porto-race-tower__gate">
        <span className="porto-num">
          {Math.min(gate, gates)}/{gates}
        </span>
        <strong>{nextName}</strong>
        <span className="porto-num">{distanceM >= 1000 ? `${(distanceM / 1000).toFixed(1)} km` : `${distanceM} m`}</span>
      </p>
      <p className="porto-race-tower__marks porto-num">
        <span>
          <Timer size={11} strokeWidth={2.6} aria-hidden="true" />
          Gold {formatLap(parS)}
        </span>
        {bestS !== null && (
          <span>
            <Trophy size={11} strokeWidth={2.6} aria-hidden="true" />
            Best {formatLap(bestS)}
          </span>
        )}
      </p>
    </section>
  );
}

/** How each part of town is announced, and what is said under its name. */
const QUARTERS: Readonly<Record<string, { title: string; line: string }>> = {
  Ribeira: { title: 'Ribeira', line: 'The old quay under the iron bridge' },
  'Baixa / Aliados': { title: 'Avenida dos Aliados', line: 'Granite, banks and the town hall clock' },
  Sé: { title: 'Sé', line: 'The cathedral hill' },
  Miragaia: { title: 'Miragaia', line: 'Arcades and stairs above the customs house' },
  Massarelos: { title: 'Massarelos', line: 'Tram sheds on the river road' },
  Cedofeita: { title: 'Cedofeita', line: 'Galleries, record shops and late bars' },
  Boavista: { title: 'Boavista', line: 'The long avenue to the sea' },
  'Foz do Douro': { title: 'Foz do Douro', line: 'Where the river meets the Atlantic' },
  Campanhã: { title: 'Campanhã', line: 'Rail yards and the road east' },
  'Vila Nova de Gaia': { title: 'Vila Nova de Gaia', line: 'Port wine lodges on the south bank' },
  Matosinhos: { title: 'Matosinhos', line: 'Fish on the grill and a mile of sand' },
};

const BANNER_MS = 3600;
/** A border crossed back and forth does not announce itself every time. */
const SETTLE_MS = 900;

/** The name of the neighbourhood, large across the lower third, each time the player drives into another one. */
export function DistrictBanner({ district, quiet }: { district: string; quiet: boolean }) {
  const [shown, setShown] = useState<{ name: string; id: number } | null>(null);
  const last = useRef(district);
  useEffect(() => {
    if (district === last.current) return;
    // Long enough in the new quarter to mean it.
    const settle = window.setTimeout(() => {
      last.current = district;
      setShown((before) => ({ name: district, id: (before?.id ?? 0) + 1 }));
    }, SETTLE_MS);
    return () => window.clearTimeout(settle);
  }, [district]);
  useEffect(() => {
    if (!shown) return;
    const gone = window.setTimeout(() => setShown(null), BANNER_MS);
    return () => window.clearTimeout(gone);
  }, [shown]);
  const quarter = shown ? QUARTERS[shown.name] : undefined;
  if (!shown || !quarter || quiet) return null;
  return (
    <p key={shown.id} className="porto-quarter" role="status">
      <strong>{quarter.title}</strong>
      <span>{quarter.line}</span>
    </p>
  );
}
