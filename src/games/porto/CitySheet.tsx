import { useEffect, useId, useRef } from 'react';
import { Bike, CarFront, CarTaxiFront, Check, Gauge, Navigation, Rocket, Siren, Truck, X, type LucideIcon } from 'lucide-react';
import { PORTO_LANDMARK_COUNT } from '../../shared/types';
import { StreetSearch } from './StreetSearch';
import { PORTO_DESTINATIONS, PORTO_LANDMARKS } from './landmarks';
import type { SearchEntry, SearchHit } from './streetSearch';
import type { PortoLandmarkId, PortoPlace, PortoPlaceId, VehicleId } from './types';
import { VEHICLES, type VehicleSpec } from './vehicles';

export type CityTab = 'places' | 'vehicles';

const TABS: readonly { id: CityTab; label: string; title: string }[] = [
  { id: 'places', label: 'Places', title: 'Where to?' },
  { id: 'vehicles', label: 'Vehicles', title: 'What to drive?' },
];

export const VEHICLE_ICONS: Record<VehicleId, LucideIcon> = {
  scooter: Bike,
  supercar: CarFront,
  taxi: CarTaxiFront,
  superbike: Rocket,
  armored: Truck,
  police: Siren,
};

/** Street search, fast travel and the garage. Opens only when asked for. */
export function CitySheet({
  tab,
  discovered,
  driving,
  touch,
  nearby,
  onTab,
  onClose,
  onTravel,
  onFind,
  onSummon,
}: {
  /** The open tab, or null while the sheet is closed. */
  tab: CityTab | null;
  discovered: readonly PortoLandmarkId[];
  driving: VehicleId | null;
  /** No keyboard springing up uninvited. */
  touch: boolean;
  /** Streets already loaded around the player. */
  nearby: () => SearchEntry[];
  onTab: (tab: CityTab) => void;
  onClose: () => void;
  onTravel: (id: PortoPlaceId) => void;
  onFind: (hit: SearchHit) => void;
  onSummon: (id: VehicleId) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const open = tab !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const found = new Set<string>(discovered);
  const current = TABS.find(({ id }) => id === tab) ?? TABS[0]!;
  return (
    <dialog
      ref={ref}
      className="porto-sheet"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.target instanceof HTMLInputElement) return;
        const key = event.key.toLowerCase();
        const wanted: CityTab | null = key === 'm' ? 'places' : key === 'v' ? 'vehicles' : null;
        if (event.repeat || !wanted) return;
        if (wanted === tab) onClose();
        else onTab(wanted);
      }}
      onKeyUp={(event) => event.stopPropagation()}
    >
      {open && (
        <div className="porto-sheet__panel">
          <header className="porto-sheet__head">
            <div>
              <p className="eyebrow">{tab === 'places' ? `${discovered.length} of ${PORTO_LANDMARK_COUNT} discovered` : 'Delivered on the spot'}</p>
              <h2 id={titleId} className="porto-sheet__title">
                {current.title}
              </h2>
            </div>
            <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
              <X size={18} strokeWidth={2.2} />
            </button>
          </header>
          {tab === 'places' && <StreetSearch autoFocus={!touch} nearby={nearby} onPick={onFind} />}
          <div className="porto-tabs" role="tablist" aria-label="City">
            {TABS.map(({ id, label }) => (
              <button key={id} type="button" role="tab" aria-selected={id === tab} className="porto-tab" onClick={() => onTab(id)}>
                {label}
              </button>
            ))}
          </div>
          <div className="porto-sheet__scroll" role="tabpanel">
            {tab === 'places' ? (
              <>
                <ol className="porto-places">
                  {PORTO_LANDMARKS.map((place, i) => (
                    <PlaceRow key={place.id} place={place} mark={i + 1} found={found.has(place.id)} onTravel={onTravel} />
                  ))}
                </ol>
                <h3 className="porto-sheet__more">Further afield</h3>
                <ul className="porto-places">
                  {PORTO_DESTINATIONS.map((place) => (
                    <PlaceRow key={place.id} place={place} mark={null} found={false} onTravel={onTravel} />
                  ))}
                </ul>
              </>
            ) : (
              <ul className="porto-places">
                {VEHICLES.map((vehicle) => (
                  <VehicleRow key={vehicle.id} vehicle={vehicle} current={vehicle.id === driving} onSummon={onSummon} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}

function VehicleRow({ vehicle, current, onSummon }: { vehicle: VehicleSpec; current: boolean; onSummon: (id: VehicleId) => void }) {
  const { id, name, blurb, handling } = vehicle;
  const Icon = VEHICLE_ICONS[id];
  return (
    <li>
      <button type="button" className="porto-place porto-vehicle" aria-pressed={current} onClick={() => onSummon(id)}>
        <span className="porto-vehicle__icon" data-vehicle={id}>
          <Icon size={22} strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="porto-place__text">
          <strong>{name}</strong>
          <small>{blurb}</small>
          <small className="porto-vehicle__speed porto-num">
            <Gauge size={12} strokeWidth={2.4} aria-hidden="true" />
            {Math.round(handling.topSpeedMs * 3.6)} km/h, {Math.round(handling.boostSpeedMs * 3.6)} with boost
          </small>
        </span>
      </button>
    </li>
  );
}

function PlaceRow({
  place,
  mark,
  found,
  onTravel,
}: {
  place: PortoPlace;
  mark: number | null;
  found: boolean;
  onTravel: (id: PortoPlaceId) => void;
}) {
  return (
    <li>
      <button type="button" className="porto-place" data-found={found ? '' : undefined} onClick={() => onTravel(place.id)}>
        <span className="porto-place__no porto-num">
          {found ? <Check size={14} strokeWidth={3} aria-label="Discovered" /> : (mark ?? <Navigation size={13} strokeWidth={2.6} aria-hidden="true" />)}
        </span>
        <span className="porto-place__text">
          <strong>{place.name}</strong>
          <small>{place.subtitle}</small>
        </span>
      </button>
    </li>
  );
}
