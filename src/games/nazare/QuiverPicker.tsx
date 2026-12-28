/** The board rack: three silhouettes drawn from the same outline the boards in the water are cut from. */
import type { CSSProperties } from 'react';
import { BOARD_ORDER, QUIVER, halfWidth, type BoardId, type BoardShape } from './quiver';

/** Drawing units per metre. */
const SCALE = 100;
const STEPS = 28;

function silhouette(shape: BoardShape, inset = 0): string {
  const length = shape.length * SCALE;
  const side = (sign: 1 | -1): string[] =>
    Array.from({ length: STEPS + 1 }, (_, i) => {
      // Closer together near the tips, where the outline bends.
      const t = 0.5 - 0.5 * Math.cos((Math.PI * i) / STEPS);
      return `${(inset + t * (length - 2 * inset)).toFixed(1)} ${(sign * Math.max(halfWidth(shape, t) * SCALE - inset, 0)).toFixed(1)}`;
    });
  const notch = shape.swallow > 0 ? `L${(inset + shape.swallow * SCALE).toFixed(1)} 0` : '';
  return `M${side(-1).join('L')}L${side(1).reverse().join('L')}${notch}Z`;
}

const outlines = new Map(BOARD_ORDER.map((id) => [id, { rail: silhouette(QUIVER[id].shape), deck: silhouette(QUIVER[id].shape, 3.6) }]));

/** Seen from above, nose to the right. All three to the same scale: the pin is the long one. */
export function BoardGlyph({ board, className }: { board: BoardId; className?: string }) {
  const { shape } = QUIVER[board];
  const { rail, deck } = outlines.get(board)!;
  const length = shape.length * SCALE;
  const lines = shape.stringer === 'rails' ? [-7, 7] : [0];
  return (
    <svg className={className} viewBox="-2 -27 204 54" aria-hidden="true" focusable="false">
      <path d={rail} fill={shape.tint} />
      <path d={deck} fill={shape.deck} />
      {lines.map((y) => (
        <line key={y} x1={0.09 * length} x2={0.95 * length} y1={y} y2={y} stroke="#171b20" strokeWidth={shape.stringer === 'band' ? 6 : 1.8} />
      ))}
      {/* Foot straps and the tail pad. */}
      {[0.27, 0.56].map((at) => (
        <rect key={at} x={at * length - 4} y={-14} width={8} height={28} rx={3.5} fill="#20262d" />
      ))}
      <rect x={0.09 * length} y={-11} width={13} height={22} rx={2.5} fill="#20262d" opacity={0.82} />
    </svg>
  );
}

const STATS = [
  ['drive', 'Drive'],
  ['tube', 'Tube'],
  ['carve', 'Carve'],
] as const;

interface QuiverPickerProps {
  board: BoardId;
  onPick: (board: BoardId) => void;
  /** `rack` says everything about each board; `row` is three buttons side by side. */
  layout: 'rack' | 'row';
}

export function QuiverPicker({ board, onPick, layout }: QuiverPickerProps) {
  return (
    <div className="nz-quiver" data-layout={layout} role="group" aria-label="Boards">
      {BOARD_ORDER.map((id) => {
        const { size, name, short, role, blurb, stats } = QUIVER[id];
        return (
          <button
            key={id}
            type="button"
            className="nz-board"
            data-on={id === board ? '' : undefined}
            aria-pressed={id === board}
            aria-label={`${size} ${name}: ${role}`}
            onClick={(event) => {
              event.stopPropagation();
              if (event.detail > 0) event.currentTarget.blur();
              onPick(id);
            }}
          >
            <BoardGlyph board={id} className="nz-board__glyph" />
            {layout === 'row' ? (
              <span className="nz-board__tag">
                <b className="mono">{size}</b> {short}
              </span>
            ) : (
              <>
                <span className="nz-board__name">
                  <b className="mono">{size}</b> {name}
                </span>
                <span className="nz-board__blurb">{blurb}</span>
                <span className="nz-board__stats" aria-hidden="true">
                  {STATS.map(([key, label]) => (
                    <span key={key}>
                      {label}
                      <i style={{ '--fill': stats[key] / 5 } as CSSProperties} />
                    </span>
                  ))}
                </span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
