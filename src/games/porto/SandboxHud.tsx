import type { CSSProperties, ReactNode } from 'react';
import { Banknote, Crosshair, DoorOpen, Footprints, Hand, Heart, House, KeyRound, RotateCw, Shield, Star, Wind, Wrench, Zap, type LucideIcon } from 'lucide-react';
import { VEHICLE_ICONS } from './CitySheet';
import type { PortoNotice } from './PortoEngine';
import { GEAR, getGear } from './combat';
import type { ContextAction, ContextId } from './contextActions';
import { MAX_STARS } from './police';
import type { GearId, PortoHudSnapshot } from './types';
import { getVehicle } from './vehicles';

export const GEAR_ICONS: Record<GearId, LucideIcon> = { unarmed: Hand, pistol: Crosshair, smg: Crosshair, emp: Zap };

const euros = (amount: number): string => `€${amount.toLocaleString('en-GB')}`;

/** Top right, under the bar: how much trouble, how much money, and what is in the hand. */
export function StatusCorner({ hud, children }: { hud: PortoHudSnapshot; children?: ReactNode }) {
  const { stars, escape, sighted, called, cashEur, hotEur, gear, rounds, magazine, reloading } = hud;
  const armed = magazine > 0;
  const GearIcon = GEAR_ICONS[gear];
  return (
    <div className="porto-status">
      <div className="porto-status__card glass" data-wanted={stars > 0 ? (sighted ? 'seen' : 'hunted') : undefined}>
        <span className="porto-stars" role="img" aria-label={stars > 0 ? `Wanted level ${stars} of ${MAX_STARS}, ${sighted ? 'the police can see you' : 'the police are searching'}` : 'Not wanted'}>
          {Array.from({ length: MAX_STARS }, (_, i) => (
            <Star key={i} size={15} strokeWidth={2.2} data-on={i < stars ? '' : undefined} aria-hidden="true" />
          ))}
        </span>
        {stars > 0 && !sighted && !called && (
          <span className="porto-status__escape" role="img" aria-label="Losing them">
            <i style={{ scale: `${1 - escape} 1` }} />
          </span>
        )}
        <span className="porto-status__money">
          <span className="porto-status__cash porto-num" aria-label={`Banked ${euros(cashEur)}`}>
            {euros(cashEur)}
          </span>
          {hotEur > 0 && (
            <span className="porto-status__hot porto-num" aria-label={`${euros(hotEur)} of loot, not banked yet`}>
              +{euros(hotEur)}
            </span>
          )}
        </span>
        {armed && (
          <span className="porto-status__ammo" data-low={rounds <= Math.ceil(magazine / 4) ? '' : undefined} aria-label={`${getGear(gear).name}, ${rounds} of ${magazine} rounds${reloading > 0 ? ', reloading' : ''}`}>
            <GearIcon size={13} strokeWidth={2.4} aria-hidden="true" />
            <span className="porto-status__gear">{getGear(gear).short}</span>
            <span className="porto-num">
              {reloading > 0 ? '··' : rounds}
              <small>/{magazine}</small>
            </span>
            {reloading > 0 && <i className="porto-status__reload" style={{ scale: `${reloading} 1` }} aria-hidden="true" />}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

function Bar({ icon: Icon, value, tone, label }: { icon: LucideIcon; value: number; tone: 'health' | 'armor' | 'stamina' | 'car'; label: string }) {
  const share = Math.max(0, Math.min(1, value));
  return (
    <span className="porto-bar" data-tone={tone} data-low={share < 0.3 ? '' : undefined} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
      <Icon size={11} strokeWidth={2.6} aria-hidden="true" />
      <span className="porto-bar__track">
        <i style={{ scale: `${share} 1` }} />
      </span>
    </span>
  );
}

/** Beside the radar: speed, the street, and what is left of the player and the machine. */
export function Telemetry({ hud }: { hud: PortoHudSnapshot }) {
  const { vehicle, speedKmh, district, street, boosting, health, armor, stamina, carHealth } = hud;
  const Icon = vehicle ? VEHICLE_ICONS[vehicle] : Footprints;
  return (
    <div className="porto-tele" data-boost={boosting ? '' : undefined}>
      <p className="porto-tele__speed porto-num">
        {speedKmh}
        <span className="porto-tele__unit">km/h</span>
      </p>
      <p className="porto-tele__place">
        <Icon size={13} strokeWidth={2.4} role="img" aria-label={vehicle ? getVehicle(vehicle).short : 'On foot'} />
        <span className="porto-tele__street">{street ?? district}</span>
      </p>
      <div className="porto-tele__bars">
        <Bar icon={Heart} value={health / 100} tone="health" label="Health" />
        {armor > 0 && <Bar icon={Shield} value={armor / 50} tone="armor" label="Body armour" />}
        {carHealth !== null ? <Bar icon={Wrench} value={carHealth} tone="car" label="Vehicle condition" /> : <Bar icon={Wind} value={stamina} tone="stamina" label="Stamina" />}
      </div>
    </div>
  );
}

/** Down the sights: four ticks that open as the weapon climbs and close as the hand steadies. */
export function Sights({ hud }: { hud: PortoHudSnapshot }) {
  if (!hud.aiming) return null;
  return (
    <span className="porto-sights" style={{ '--bloom': hud.bloom } as CSSProperties} data-reloading={hud.reloading > 0 ? '' : undefined} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

/** One line of news at a time, and an arrest about to happen outranks old news. */
export function Notice({ hud, notice }: { hud: PortoHudSnapshot; notice: (PortoNotice & { id: number }) | null }) {
  const { pinned, rob, called } = hud;
  return (
    <div className="porto-prompts" aria-live="polite">
      {pinned > 0.1 ? (
        <p className="porto-prompt glass" data-tone="bad">
          <i className="porto-prompt__fill" style={{ scale: `${pinned} 1` }} aria-hidden="true" />
          <span>Cornered! Move</span>
        </p>
      ) : notice ? (
        <p key={notice.id} className="porto-prompt glass" data-tone={notice.tone}>
          {notice.text}
        </p>
      ) : (
        called && (
          <p className="porto-prompt glass" data-tone="bad">
            Police on the way
          </p>
        )
      )}
      {rob?.needs === 'foot' && (
        <p className="porto-prompt glass" data-tone="gold">
          <Banknote size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>{rob.name}: on foot, at the door</span>
        </p>
      )}
    </div>
  );
}

const ACTION_ICONS: Record<ContextId, LucideIcon> = { rob: Banknote, enter: KeyRound, deal: House, reload: RotateCw, exit: DoorOpen };
/** Getting out and reloading need no reminder on a keyboard. */
const UNPROMPTED: ReadonlySet<ContextId> = new Set(['exit', 'reload']);

/** What can be done right here, right now, each with its key. Empty most of the time. */
export function Prompts({ hud, actions, onAct }: { hud: PortoHudSnapshot; actions: readonly ContextAction[]; onAct: (id: ContextId) => void }) {
  return (
    <div className="porto-prompts">
      {actions
        .filter(({ id }) => !UNPROMPTED.has(id))
        .map(({ id, text, key, tone, priceEur }) => {
          const Icon = id === 'deal' && hud.deal?.kind === 'repair' ? Wrench : ACTION_ICONS[id];
          return (
            <button
              key={id}
              type="button"
              className="porto-prompt porto-prompt--button glass"
              data-tone={tone === 'gold' ? 'gold' : undefined}
              onClick={(e) => {
                if (e.detail > 0) e.currentTarget.blur();
                onAct(id);
              }}
            >
              {id === 'rob' && <i className="porto-prompt__fill" style={{ scale: `${hud.rob?.progress ?? 0} 1` }} aria-hidden="true" />}
              <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
              <span>
                {text}
                {priceEur !== null && <span className="porto-num"> {euros(priceEur)}</span>}
              </span>
              <kbd>{key}</kbd>
            </button>
          );
        })}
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

export interface PhoneItem {
  id: string;
  icon: ReactNode;
  label: string;
  /** What it is set to, or how many there are. */
  value?: ReactNode;
  hotkey: string;
  onPick: () => void;
  /** Stays open after a tap: for things one taps through. */
  cycles?: boolean;
}

/** The phone: everything that is not driving, one tap each. Shut most of the time. */
export function PhoneMenu({ open, items, keys, onClose }: { open: boolean; items: readonly PhoneItem[]; keys: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <>
      {/* A thumb puts the phone away by touching anything else; a mouse still looks around past it. */}
      {!keys && <div className="porto-phone__away" onPointerDown={onClose} aria-hidden="true" />}
      <div className="porto-phone glass" role="menu" aria-label="Phone">
        {items.map(({ id, icon, label, value, hotkey, onPick, cycles }) => (
          <button
            key={id}
            type="button"
            role="menuitem"
            className="porto-phone__app"
            onClick={(event) => {
              if (event.detail > 0) event.currentTarget.blur();
              onPick();
              if (!cycles) onClose();
            }}
          >
            <span className="porto-phone__icon" data-app={id} aria-hidden="true">
              {icon}
            </span>
            <span className="porto-phone__label">{label}</span>
            {value !== undefined && <span className="porto-phone__value">{value}</span>}
            {keys && <kbd>{hotkey}</kbd>}
          </button>
        ))}
      </div>
    </>
  );
}
