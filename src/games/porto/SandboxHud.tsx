import type { ReactNode } from 'react';
import { Banknote, Crosshair, Footprints, Hand, KeyRound, Mountain, Star, Zap, type LucideIcon } from 'lucide-react';
import { VEHICLE_ICONS } from './CitySheet';
import type { PortoNotice } from './PortoEngine';
import { GEAR } from './combat';
import { MAX_STARS } from './police';
import type { GearId, PortoHudSnapshot } from './types';
import { getVehicle } from './vehicles';

export const GEAR_ICONS: Record<GearId, LucideIcon> = { unarmed: Hand, pistol: Crosshair, smg: Crosshair, emp: Zap };

const euros = (amount: number): string => `€${amount.toLocaleString('en-GB')}`;

/** Top right, under the bar: money and trouble. */
export function StatusCorner({ hud, children }: { hud: PortoHudSnapshot; children?: ReactNode }) {
  const { stars, escape, cashEur } = hud;
  return (
    <div className="porto-status">
      <div className="porto-status__card glass">
        <span className="porto-status__cash porto-num">{euros(cashEur)}</span>
        <span className="porto-stars" role="img" aria-label={`Wanted level ${stars} of ${MAX_STARS}`} data-wanted={stars > 0 ? '' : undefined} data-escaping={escape > 0 ? '' : undefined}>
          {Array.from({ length: MAX_STARS }, (_, i) => (
            <Star key={i} size={15} strokeWidth={2} data-on={i < stars ? '' : undefined} aria-hidden="true" />
          ))}
        </span>
        {escape > 0 && (
          <span className="porto-status__escape" aria-hidden="true">
            <i style={{ scale: `${escape} 1` }} />
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

/** What can be done right here, right now. Empty most of the time. */
export function Prompts({ hud, notice, keys, onEnter, onRob }: { hud: PortoHudSnapshot; notice: (PortoNotice & { id: number }) | null; keys: boolean; onEnter: () => void; onRob: () => void }) {
  const { enter, rob, pinned } = hud;
  return (
    <div className="porto-prompts" aria-live="polite">
      {/* One line at a time, and an arrest about to happen outranks old news. */}
      {pinned > 0.1 ? (
        <p className="porto-prompt glass" data-tone="bad">
          <i className="porto-prompt__fill" style={{ scale: `${pinned} 1` }} aria-hidden="true" />
          <span>Cornered! Move</span>
        </p>
      ) : (
        notice && (
          <p key={notice.id} className="porto-prompt glass" data-tone={notice.tone}>
            {notice.text}
          </p>
        )
      )}
      {rob && (
        <button
          type="button"
          className="porto-prompt porto-prompt--button glass"
          data-tone="gold"
          aria-label={`Rob ${rob.name} for ${euros(rob.amountEur)}`}
          onClick={(e) => {
            if (e.detail > 0) e.currentTarget.blur();
            onRob();
          }}
        >
          <i className="porto-prompt__fill" style={{ scale: `${rob.progress} 1` }} aria-hidden="true" />
          <Banknote size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>
            {rob.progress > 0 ? 'Cracking' : 'Rob'} {euros(rob.amountEur)}
          </span>
          {keys && <kbd>G</kbd>}
        </button>
      )}
      {enter && (
        <button
          type="button"
          className="porto-prompt porto-prompt--button porto-prompt--enter glass"
          onClick={(e) => {
            if (e.detail > 0) e.currentTarget.blur();
            onEnter();
          }}
        >
          <KeyRound size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>
            {enter.steal ? 'Steal' : 'Enter'} {getVehicle(enter.vehicle).short}
          </span>
          {keys && <kbd>E</kbd>}
        </button>
      )}
    </div>
  );
}

/** Bottom left on desktop, under the bar on phones: speed, what is being driven, and on which street. */
export function Dashboard({ hud }: { hud: PortoHudSnapshot }) {
  const { vehicle, speedKmh, district, street, elevationM, boosting } = hud;
  const Icon = vehicle ? VEHICLE_ICONS[vehicle] : Footprints;
  return (
    <div className="porto-dash glass" data-boost={boosting ? '' : undefined}>
      <p className="porto-dash__speed porto-num">
        {speedKmh}
        <span className="porto-dash__unit">km/h</span>
      </p>
      <div className="porto-dash__place">
        <span className="porto-dash__ride">
          <Icon size={13} strokeWidth={2.4} role="img" aria-label={vehicle ? getVehicle(vehicle).short : 'On foot'} />
          <span className="porto-dash__street">{street ?? district}</span>
        </span>
        <span className="porto-dash__height">
          <span className="porto-dash__district">{street ? district : 'Porto'}</span>
          <span className="porto-num">
            <Mountain size={11} strokeWidth={2.4} aria-hidden="true" /> {elevationM} m
          </span>
        </span>
      </div>
    </div>
  );
}

/** Four slots, one lit. Desktop only; phones have a Gear button. */
export function GearBar({ gear, onSelect }: { gear: GearId; onSelect: (id: GearId) => void }) {
  return (
    <div className="porto-gear glass" role="radiogroup" aria-label="Gear">
      {GEAR.map(({ id, name, short }, i) => {
        const Icon = GEAR_ICONS[id];
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === gear}
            aria-label={name}
            title={`${name} (${i + 1})`}
            className="porto-gear__slot"
            onClick={(event) => {
              if (event.detail > 0) event.currentTarget.blur();
              onSelect(id);
            }}
          >
            <kbd>{i + 1}</kbd>
            <Icon size={15} strokeWidth={2.2} aria-hidden="true" />
            {short}
          </button>
        );
      })}
    </div>
  );
}
