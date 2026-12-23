import { useEffect, useId, useRef } from 'react';
import { Shield, X } from 'lucide-react';
import { OUTFIT_PRICES, VEST_ARMOR, VEST_EUR } from './economy';
import type { Look, OutfitId } from './types';
import { DISGUISE_SIGHT_M, HEADGEAR, OUTFITS, TOP_COLORS, getOutfit, wearOutfit } from './wardrobe';

const euros = (amount: number): string => `€${amount.toLocaleString('en-GB')}`;

/** Outfits, colours and headgear, tried on live by the character beside the panel. Everything may be tried; what is not paid for stays here. */
export function WardrobePanel({
  open,
  look,
  stars,
  cashEur,
  owned,
  armor,
  onChange,
  onBuy,
  onBuyVest,
  onClose,
}: {
  open: boolean;
  look: Look;
  stars: number;
  cashEur: number;
  owned: readonly OutfitId[];
  armor: number;
  onChange: (look: Look) => void;
  onBuy: (id: OutfitId) => void;
  onBuyVest: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const { name: trying, top: own } = getOutfit(look.outfit);
  const priceEur = OUTFIT_PRICES[look.outfit];
  const paid = owned.includes(look.outfit);
  const selling = stars === 0;
  return (
    <dialog
      ref={ref}
      className="porto-sheet porto-wardrobe"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (!event.repeat && (event.key.toLowerCase() === 'o' || event.key.toLowerCase() === 'u')) onClose();
      }}
      onKeyUp={(event) => event.stopPropagation()}
    >
      {open && (
        <div className="porto-sheet__panel">
          <header className="porto-sheet__head">
            <h2 id={titleId} className="porto-sheet__title">
              Wardrobe
            </h2>
            <span className="porto-sheet__cash porto-num" aria-label={`${euros(cashEur)} in the bank`}>
              {euros(cashEur)}
            </span>
            <button type="button" className="icon-btn" aria-label="Close wardrobe" onClick={onClose}>
              <X size={18} strokeWidth={2.2} />
            </button>
          </header>
          <div className="porto-sheet__scroll">
            {stars > 0 && <p className="porto-wardrobe__tip">With no police within {DISGUISE_SIGHT_M} m, changing into another outfit of yours sheds up to two stars.</p>}
            <div className="porto-outfits" role="radiogroup" aria-label="Outfit">
              {OUTFITS.map(({ id, name, blurb, top, trim, legs, shoes }) => (
                <button key={id} type="button" role="radio" aria-checked={id === look.outfit} className="porto-outfit" onClick={() => onChange(wearOutfit(id))}>
                  <span className="porto-outfit__swatch" aria-hidden="true">
                    {[top, trim, legs, shoes].map((color, i) => (
                      <i key={i} style={{ background: color }} />
                    ))}
                  </span>
                  <span className="porto-place__text">
                    <strong>{name}</strong>
                    <small>{blurb}</small>
                  </span>
                  {!owned.includes(id) && <span className="porto-outfit__price porto-num">{euros(OUTFIT_PRICES[id])}</span>}
                </button>
              ))}
            </div>

            <h3 className="porto-sheet__more">Top colour</h3>
            <div className="porto-colors" role="radiogroup" aria-label="Top colour">
              {[{ name: 'Original', value: null }, ...TOP_COLORS].map(({ name, value }) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={look.topColor === value}
                  aria-label={name}
                  title={name}
                  className="porto-color"
                  style={{ background: value ?? own }}
                  onClick={() => onChange({ ...look, topColor: value })}
                />
              ))}
              <label className="porto-color porto-color--custom" title="Any colour" data-on={look.topColor !== null && !TOP_COLORS.some(({ value }) => value === look.topColor) ? '' : undefined}>
                <input type="color" aria-label="Any colour" value={look.topColor ?? own} onChange={(event) => onChange({ ...look, topColor: event.target.value })} />
              </label>
            </div>

            <h3 className="porto-sheet__more">Headgear</h3>
            <div className="porto-chips" role="radiogroup" aria-label="Headgear">
              {HEADGEAR.map(({ id, name }) => (
                <button key={id} type="button" role="radio" aria-checked={id === look.headgear} className="porto-tab" onClick={() => onChange({ ...look, headgear: id })}>
                  {name}
                </button>
              ))}
            </div>

            <h3 className="porto-sheet__more">Body armour</h3>
            <button type="button" className="porto-buy porto-buy--wide" disabled={!selling || cashEur < VEST_EUR || armor >= VEST_ARMOR} onClick={onBuyVest}>
              <Shield size={15} strokeWidth={2.3} aria-hidden="true" />
              <span>{armor >= VEST_ARMOR ? 'You are wearing a fresh one' : armor > 0 ? 'Replace the torn one' : 'Takes two thirds of every bullet'}</span>
              <span className="porto-num">{euros(VEST_EUR)}</span>
            </button>
          </div>
          {!paid && (
            <button type="button" className="btn btn--primary porto-wardrobe__buy" disabled={!selling || cashEur < priceEur} onClick={() => onBuy(look.outfit)}>
              {!selling ? 'No shopping with the police outside' : cashEur < priceEur ? `${trying}: ${euros(priceEur - cashEur)} short` : `Buy ${trying} for ${euros(priceEur)}`}
            </button>
          )}
        </div>
      )}
    </dialog>
  );
}
