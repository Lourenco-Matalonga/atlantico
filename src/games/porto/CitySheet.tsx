import { useEffect, useId, useRef } from 'react';
import { Bike, CarFront, CarTaxiFront, Check, Crosshair, Flag, Gauge, House, Navigation, Rocket, ShieldPlus, Siren, SprayCan, Timer, Trophy, Truck, Warehouse, Wrench, X, Zap, type LucideIcon } from 'lucide-react';
import { PORTO_LANDMARK_COUNT } from '../../shared/types';
import { StreetSearch } from './StreetSearch';
import { GARAGE_EUR, VEHICLE_PRICES, VEST_ARMOR, VEST_EUR, callTerms, type Holdings } from './economy';
import { PORTO_DESTINATIONS, PORTO_LANDMARKS } from './landmarks';
import { RACES, formatLap, type RaceId, type RaceSpec } from './races';
import type { SearchEntry, SearchHit } from './streetSearch';
import type { PortoLandmarkId, PortoPlace, PortoPlaceId, VehicleId } from './types';
import { VEHICLES, getVehicle, type VehicleSpec } from './vehicles';
import { AMMO_EUR, RESPRAYS, TUNE_PARTS, TUNE_STAGES, tunePrice, tunedHandling, tuningOf, type ResprayId, type TunePart, type Workshop } from './workshop';

export type CityTab = 'places' | 'vehicles' | 'workshop' | 'races';

const euros = (amount: number): string => `€${amount.toLocaleString('en-GB')}`;

const TABS: readonly { id: CityTab; label: string; title: string }[] = [
  { id: 'places', label: 'Map', title: 'Where do you live?' },
  { id: 'vehicles', label: 'Garage', title: 'What to drive?' },
  { id: 'workshop', label: 'Workshop', title: 'Tuning & respray' },
  { id: 'races', label: 'Races', title: 'Street races' },
];

const EYEBROWS: Record<CityTab, string> = {
  places: 'Every street in Porto, Gaia and Matosinhos',
  vehicles: 'Delivered on the spot',
  workshop: 'Parts fitted and paint sprayed where you stand',
  races: 'Against the clock, through the traffic',
};

const TAB_KEYS: Record<string, CityTab> = { m: 'places', v: 'vehicles', n: 'workshop', l: 'races' };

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
  cashEur,
  holdings,
  repairEur,
  wanted,
  nearby,
  onTab,
  onClose,
  onTravel,
  onFind,
  onSummon,
  onBuy,
  onRepair,
  onHome,
  onBuyGarage,
  workshop,
  ownsRide,
  armor,
  racing,
  onTune,
  onRespray,
  onRestock,
  onVest,
  onRace,
  onQuitRace,
}: {
  /** The open tab, or null while the sheet is closed. */
  tab: CityTab | null;
  discovered: readonly PortoLandmarkId[];
  driving: VehicleId | null;
  /** No keyboard springing up uninvited. */
  touch: boolean;
  cashEur: number;
  holdings: Holdings;
  /** The bill for the vehicle under the player. */
  repairEur: number;
  /** Nothing is delivered or sold, and nobody travels, while the police are after the player. */
  wanted: boolean;
  /** Streets already loaded around the player. */
  nearby: () => SearchEntry[];
  onTab: (tab: CityTab) => void;
  onClose: () => void;
  onTravel: (id: PortoPlaceId) => void;
  onFind: (hit: SearchHit) => void;
  onSummon: (id: VehicleId) => void;
  onBuy: (id: VehicleId) => void;
  onRepair: () => void;
  onHome: () => void;
  onBuyGarage: () => void;
  /** Parts fitted, colours sprayed and race times set. */
  workshop: Workshop;
  /** The vehicle under the player is their own, to be worked on. */
  ownsRide: boolean;
  armor: number;
  /** The race on the grid or under way. */
  racing: RaceId | null;
  onTune: (part: TunePart) => void;
  onRespray: (id: ResprayId) => void;
  onRestock: () => void;
  onVest: () => void;
  onRace: (id: RaceId) => void;
  onQuitRace: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const open = tab !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // The dialog hands the focus to its first button; whoever opened it to type a street should be able to.
      if (!touch) dialog.querySelector('input')?.focus();
    } else if (!open && dialog.open) dialog.close();
  }, [open, touch]);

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
        const wanted: CityTab | null = TAB_KEYS[key] ?? null;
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
              <p className="eyebrow">{EYEBROWS[current.id]}</p>
              <h2 id={titleId} className="porto-sheet__title">
                {current.title}
              </h2>
            </div>
            <span className="porto-sheet__cash porto-num" aria-label={`${euros(cashEur)} in the bank`}>
              {euros(cashEur)}
            </span>
            <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
              <X size={18} strokeWidth={2.2} />
            </button>
          </header>
          {wanted && <p className="porto-sheet__warning">The police are after you. Lose them first: until then nobody travels, delivers or sells.</p>}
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
                {holdings.home && <HomeRow home={holdings.home} garage={holdings.garage} cashEur={cashEur} wanted={wanted} onHome={onHome} onBuyGarage={onBuyGarage} />}
                <h3 className="porto-sheet__more">
                  Sights <span className="porto-num">{`${discovered.length}/${PORTO_LANDMARK_COUNT}`}</span>
                </h3>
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
            ) : tab === 'vehicles' ? (
              <ul className="porto-places">
                {VEHICLES.map((vehicle) => (
                  <VehicleRow key={vehicle.id} vehicle={vehicle} current={vehicle.id === driving} cashEur={cashEur} holdings={holdings} repairEur={vehicle.id === driving ? repairEur : 0} wanted={wanted} onSummon={onSummon} onBuy={onBuy} onRepair={onRepair} />
                ))}
              </ul>
            ) : tab === 'workshop' ? (
              <WorkshopPanel driving={driving} ownsRide={ownsRide} workshop={workshop} cashEur={cashEur} armor={armor} wanted={wanted} onTune={onTune} onRespray={onRespray} onRestock={onRestock} onVest={onVest} />
            ) : (
              <ul className="porto-places">
                {RACES.map((race) => (
                  <RaceRow key={race.id} race={race} bestS={workshop.bests[race.id]?.timeS ?? null} active={racing === race.id} wanted={wanted} onRace={onRace} onQuitRace={onQuitRace} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}

/** The player's own street: one tap home, and a garage there for whoever can pay for it. */
function HomeRow({ home, garage, cashEur, wanted, onHome, onBuyGarage }: { home: NonNullable<Holdings['home']>; garage: boolean; cashEur: number; wanted: boolean; onHome: () => void; onBuyGarage: () => void }) {
  return (
    <div className="porto-item">
      <button type="button" className="porto-place" disabled={wanted} onClick={onHome}>
        <span className="porto-place__no porto-place__no--home">
          <House size={15} strokeWidth={2.6} aria-hidden="true" />
        </span>
        <span className="porto-place__text">
          <strong>{home.street}</strong>
          <small>Home · {home.detail}</small>
        </span>
      </button>
      {garage ? (
        <p className="porto-item__note">
          <Warehouse size={14} strokeWidth={2.3} aria-hidden="true" />
          Your garage. Pull up outside unseen: it mends the car and hides you
        </p>
      ) : (
        <button type="button" className="porto-buy" disabled={wanted || cashEur < GARAGE_EUR} onClick={onBuyGarage}>
          <Warehouse size={14} strokeWidth={2.3} aria-hidden="true" />
          <span>Garage</span>
          <span className="porto-num">{euros(GARAGE_EUR)}</span>
        </button>
      )}
    </div>
  );
}

/** One course: what it is, what it pays, and the time to beat. */
function RaceRow({ race, bestS, active, wanted, onRace, onQuitRace }: { race: RaceSpec; bestS: number | null; active: boolean; wanted: boolean; onRace: (id: RaceId) => void; onQuitRace: () => void }) {
  return (
    <li className="porto-item porto-race" data-active={active ? '' : undefined}>
      <button type="button" className="porto-place" disabled={wanted} aria-pressed={active} onClick={() => onRace(race.id)}>
        <span className="porto-place__no porto-race__flag">
          <Flag size={15} strokeWidth={2.6} aria-hidden="true" />
        </span>
        <span className="porto-place__text">
          <strong>{race.name}</strong>
          <small>{race.blurb}</small>
          <small className="porto-race__facts porto-num">
            <span>
              <Timer size={12} strokeWidth={2.4} aria-hidden="true" />
              Gold {formatLap(race.parS)}
            </span>
            <span data-best={bestS === null ? undefined : ''}>
              <Trophy size={12} strokeWidth={2.4} aria-hidden="true" />
              {bestS === null ? 'No time yet' : `Best ${formatLap(bestS)}`}
            </span>
            <span className="porto-race__purse">{euros(race.prizeEur)}</span>
          </small>
        </span>
      </button>
      {active && (
        <button type="button" className="porto-buy" onClick={onQuitRace}>
          <X size={14} strokeWidth={2.6} aria-hidden="true" />
          <span>Abandon</span>
        </button>
      )}
    </li>
  );
}

const STAGE_MARKS = Array.from({ length: TUNE_STAGES }, (_, i) => i);
const TUNE_ICONS: Record<TunePart, LucideIcon> = { engine: Zap, brakes: Gauge };

/** Parts and paint for the vehicle under the player, and what a locker at home would hold. */
function WorkshopPanel({
  driving,
  ownsRide,
  workshop,
  cashEur,
  armor,
  wanted,
  onTune,
  onRespray,
  onRestock,
  onVest,
}: {
  driving: VehicleId | null;
  ownsRide: boolean;
  workshop: Workshop;
  cashEur: number;
  armor: number;
  wanted: boolean;
  onTune: (part: TunePart) => void;
  onRespray: (id: ResprayId) => void;
  onRestock: () => void;
  onVest: () => void;
}) {
  const spec = driving ? getVehicle(driving) : null;
  const fitted = driving ? tuningOf(workshop, driving) : null;
  const sprayed = driving ? (workshop.resprays[driving] ?? null) : null;
  const workable = spec !== null && fitted !== null && ownsRide;
  return (
    <>
      {spec && fitted ? (
        <p className="porto-workshop__car">
          <strong>{spec.name}</strong>
          <span className="porto-num">
            <Gauge size={12} strokeWidth={2.4} aria-hidden="true" />
            {Math.round(tunedHandling(spec.handling, ownsRide ? fitted : { engine: 0, brakes: 0 }).boostSpeedMs * 3.6)} km/h
          </span>
        </p>
      ) : (
        <p className="porto-sheet__warning">Sit in one of your own vehicles to have it worked on.</p>
      )}
      {spec && !ownsRide && <p className="porto-sheet__warning">This one is not yours. Buy it in the Garage and it can be tuned and sprayed.</p>}
      <h3 className="porto-sheet__more">Performance tuning</h3>
      <ul className="porto-places">
        {TUNE_PARTS.map(({ id, name, detail }) => {
          const Icon = TUNE_ICONS[id];
          const stage = workable ? fitted[id] : 0;
          const priceEur = workable && driving ? tunePrice(driving, id, fitted) : null;
          return (
            <li key={id} className="porto-item porto-tune">
              <div className="porto-place porto-tune__part">
                <span className="porto-vehicle__icon">
                  <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="porto-place__text">
                  <strong>{name}</strong>
                  <small>{detail}</small>
                  <span className="porto-tune__stages" role="img" aria-label={`Stage ${stage} of ${TUNE_STAGES}`}>
                    {STAGE_MARKS.map((i) => (
                      <i key={i} data-on={i < stage ? '' : undefined} />
                    ))}
                  </span>
                </span>
              </div>
              {priceEur === null ? (
                <p className="porto-item__note porto-tune__done">{workable ? 'Fully tuned' : '—'}</p>
              ) : (
                <button type="button" className="porto-buy" aria-label={`${name}, stage ${stage + 1}, ${euros(priceEur)}`} disabled={wanted || priceEur > cashEur} onClick={() => onTune(id)}>
                  <span>Stage {stage + 1}</span>
                  <span className="porto-num">{euros(priceEur)}</span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <h3 className="porto-sheet__more">Custom metallic respray</h3>
      <ul className="porto-sprays">
        {RESPRAYS.map(({ id, name, paint, finish, priceEur }) => (
          <li key={id}>
            <button type="button" className="porto-spray" aria-pressed={sprayed === id} disabled={!workable || wanted || (sprayed !== id && priceEur > cashEur)} onClick={() => onRespray(id)}>
              <span className="porto-spray__chip" data-finish={finish} style={{ '--paint': paint } as React.CSSProperties}>
                {sprayed === id ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : <SprayCan size={15} strokeWidth={2.2} aria-hidden="true" />}
              </span>
              <strong>{name}</strong>
              <small className="porto-num">{sprayed === id ? 'On the car' : euros(priceEur)}</small>
            </button>
          </li>
        ))}
      </ul>
      <h3 className="porto-sheet__more">Armour & ammunition</h3>
      <div className="porto-item porto-refills">
        <button type="button" className="porto-buy porto-buy--wide" disabled={wanted || armor >= VEST_ARMOR || VEST_EUR > cashEur} onClick={onVest}>
          <ShieldPlus size={16} strokeWidth={2.3} aria-hidden="true" />
          <span>{armor >= VEST_ARMOR ? 'Body armour on' : 'Body armour'}</span>
          <span className="porto-num">{euros(VEST_EUR)}</span>
        </button>
        <button type="button" className="porto-buy porto-buy--wide" disabled={wanted || AMMO_EUR > cashEur} onClick={onRestock}>
          <Crosshair size={16} strokeWidth={2.3} aria-hidden="true" />
          <span>Fill every magazine</span>
          <span className="porto-num">{euros(AMMO_EUR)}</span>
        </button>
      </div>
    </>
  );
}

function VehicleRow({
  vehicle,
  current,
  cashEur,
  holdings,
  repairEur,
  wanted,
  onSummon,
  onBuy,
  onRepair,
}: {
  vehicle: VehicleSpec;
  current: boolean;
  cashEur: number;
  holdings: Holdings;
  repairEur: number;
  wanted: boolean;
  onSummon: (id: VehicleId) => void;
  onBuy: (id: VehicleId) => void;
  onRepair: () => void;
}) {
  const { id, name, handling } = vehicle;
  const Icon = VEHICLE_ICONS[id];
  const { terms, feeEur } = callTerms(id, holdings);
  const { buyEur } = VEHICLE_PRICES[id];
  return (
    <li className="porto-item">
      <button type="button" className="porto-place porto-vehicle" aria-pressed={current} disabled={wanted || feeEur > cashEur} onClick={() => onSummon(id)}>
        <span className="porto-vehicle__icon" data-vehicle={id}>
          <Icon size={22} strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="porto-place__text">
          <strong>{name}</strong>
          <small className="porto-vehicle__speed porto-num">
            <Gauge size={12} strokeWidth={2.4} aria-hidden="true" />
            Up to {Math.round(handling.boostSpeedMs * 3.6)} km/h
          </small>
          <small className="porto-vehicle__terms" data-terms={terms}>
            {terms === 'own' ? 'Yours: tap to call it' : terms === 'trial' ? 'First drive free' : `Call it for ${euros(feeEur)}`}
          </small>
        </span>
      </button>
      {repairEur > 0 && (
        <button type="button" className="porto-buy" disabled={wanted || repairEur > cashEur} onClick={onRepair}>
          <Wrench size={14} strokeWidth={2.3} aria-hidden="true" />
          <span>Repair</span>
          <span className="porto-num">{euros(repairEur)}</span>
        </button>
      )}
      {terms !== 'own' && (
        <button type="button" className="porto-buy" aria-label={`Buy ${name} for ${euros(buyEur)}`} disabled={wanted || buyEur > cashEur} onClick={() => onBuy(id)}>
          <span>Buy</span>
          <span className="porto-num">{euros(buyEur)}</span>
        </button>
      )}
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
