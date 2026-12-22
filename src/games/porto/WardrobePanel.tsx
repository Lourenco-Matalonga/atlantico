import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import type { Look } from './types';
import { DISGUISE_SIGHT_M, HEADGEAR, OUTFITS, TOP_COLORS, getOutfit, wearOutfit } from './wardrobe';

/** Outfits, colours and headgear, tried on live by the character beside the panel. */
export function WardrobePanel({ open, look, stars, onChange, onClose }: { open: boolean; look: Look; stars: number; onChange: (look: Look) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const own = getOutfit(look.outfit).top;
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
        if (!event.repeat && event.key.toLowerCase() === 'u') onClose();
      }}
      onKeyUp={(event) => event.stopPropagation()}
    >
      {open && (
        <div className="porto-sheet__panel">
          <header className="porto-sheet__head">
            <h2 id={titleId} className="porto-sheet__title">
              Wardrobe
            </h2>
            <button type="button" className="icon-btn" aria-label="Close wardrobe" onClick={onClose}>
              <X size={18} strokeWidth={2.2} />
            </button>
          </header>
          <div className="porto-sheet__scroll">
            {stars > 0 && <p className="porto-wardrobe__tip">With no police within {DISGUISE_SIGHT_M} m, a new outfit sheds up to two stars.</p>}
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
          </div>
        </div>
      )}
    </dialog>
  );
}
