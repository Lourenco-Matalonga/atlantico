import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import {
  CarFront,
  CircleHelp,
  Gauge,
  Keyboard,
  Smartphone,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { QUALITY_LABELS, isTouchDevice, nextQualityTier } from '../quality';
import type { GameComponentProps, PlayableGameId, QualityTier } from '../types';

/**
 * Mouse clicks leave focus on the button; in a game that means the next press
 * of Space / Enter would re-trigger it. Keyboard activation (detail === 0)
 * keeps focus so tabbing still works.
 */
function blurAfterPointer(event: ReactMouseEvent<HTMLElement>): void {
  if (event.detail > 0) event.currentTarget.blur();
}

// ------------------------------------------------------------------ TileEmblem

/** The ATLÂNTICO mark: a single hand-painted azulejo. */
export function TileEmblem({ size = 30 }: { size?: number }) {
  const clipId = useId();
  const petal = 'M16 16 C11.6 12.4 11.6 6.9 16 4.4 C20.4 6.9 20.4 12.4 16 16 Z';
  const leaf = 'M16 16 C14.4 13.6 14.6 11.2 16 9.6 C17.4 11.2 17.6 13.6 16 16 Z';
  return (
    <svg
      className="tile-emblem"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="1" y="1" width="30" height="30" rx="7" />
        </clipPath>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="7" fill="#f7f4ec" />
      <g clipPath={`url(#${clipId})`}>
        {[
          [1, 1],
          [31, 1],
          [1, 31],
          [31, 31],
        ].map(([cx, cy]) => (
          <g key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r="8.2" fill="none" stroke="#1e64b7" strokeWidth="1.7" />
            <circle cx={cx} cy={cy} r="4" fill="#4aa3ff" />
          </g>
        ))}
        {[0, 90, 180, 270].map((angle) => (
          <path key={angle} d={petal} fill="#1e64b7" transform={`rotate(${angle} 16 16)`} />
        ))}
        {[45, 135, 225, 315].map((angle) => (
          <path key={angle} d={leaf} fill="#4aa3ff" transform={`rotate(${angle} 16 16)`} />
        ))}
        <circle cx="16" cy="16" r="2.3" fill="#f5bd60" />
      </g>
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="7"
        fill="none"
        stroke="#1e64b7"
        strokeWidth="1.4"
      />
    </svg>
  );
}

// ------------------------------------------------------------ shared toggles

export function MuteButton({ muted, onToggle }: { muted: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="icon-btn"
      data-on={muted ? undefined : ''}
      aria-pressed={!muted}
      aria-label={muted ? 'Sound is off — turn sound on' : 'Sound is on — mute'}
      title={muted ? 'Sound off' : 'Sound on'}
      onClick={(event) => {
        blurAfterPointer(event);
        onToggle();
      }}
    >
      {muted ? <VolumeX size={18} strokeWidth={2.2} /> : <Volume2 size={18} strokeWidth={2.2} />}
    </button>
  );
}

export function QualityPill({
  tier,
  onChange,
  compact = false,
}: {
  tier: QualityTier;
  onChange: (tier: QualityTier) => void;
  /** Hide the "Quality" caption (tight top bars). */
  compact?: boolean;
}) {
  const label = QUALITY_LABELS[tier];
  const next = nextQualityTier(tier);
  return (
    <button
      type="button"
      className="pill-btn pill-btn--quality"
      data-tier={tier}
      aria-label={`Graphics quality: ${label.long}. Tap to switch to ${QUALITY_LABELS[next].short}.`}
      title={label.long}
      onClick={(event) => {
        blurAfterPointer(event);
        onChange(next);
      }}
    >
      <Gauge size={15} strokeWidth={2.3} aria-hidden="true" />
      {!compact && <span className="pill-btn__caption">Quality</span>}
      <span className="pill-btn__value">{label.short}</span>
    </button>
  );
}

// ------------------------------------------------------------------- HudPill

export interface HudPillProps {
  /** Small caps caption, e.g. "Swell". */
  label?: string;
  /** Rendered in the telemetry mono face. */
  value: ReactNode;
  icon?: ReactNode;
  tone?: 'default' | 'gold' | 'seafoam' | 'terracotta' | 'azure';
  /** Makes the pill a button (e.g. cycle time of day). */
  onClick?: () => void;
  title?: string;
}

/** Compact glass readout for the GameShell top bar or any in-game HUD row. */
export function HudPill({ label, value, icon, tone = 'default', onClick, title }: HudPillProps) {
  const content = (
    <>
      {icon && (
        <span className="hud-pill__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      {label && <span className="hud-pill__label">{label}</span>}
      <span className="hud-pill__value">{value}</span>
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        className="hud-pill hud-pill--button"
        data-tone={tone}
        title={title}
        onClick={(event) => {
          blurAfterPointer(event);
          onClick();
        }}
      >
        {content}
      </button>
    );
  }
  return (
    <span className="hud-pill" data-tone={tone} title={title}>
      {content}
    </span>
  );
}

// ----------------------------------------------------------------- GameStage

/**
 * Locked full-viewport container for a game: no scroll, no pinch-zoom, no
 * long-press menu. Put the WebGL canvas, `GameShell` and the HUD inside it.
 */
export function GameStage({
  game,
  children,
  className,
}: {
  game: PlayableGameId;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const stop = (event: Event): void => event.preventDefault();
    // iOS Safari ignores `touch-action` for pinch on some versions.
    node.addEventListener('gesturestart', stop);
    node.addEventListener('gesturechange', stop);
    node.addEventListener('contextmenu', stop);
    return () => {
      node.removeEventListener('gesturestart', stop);
      node.removeEventListener('gesturechange', stop);
      node.removeEventListener('contextmenu', stop);
    };
  }, []);

  return (
    <div ref={ref} className={`game-stage${className ? ` ${className}` : ''}`} data-game={game}>
      {children}
    </div>
  );
}

// -------------------------------------------------------------- controls help

export interface ControlHint {
  /** Key caps or control names, e.g. `['W', '↑']` or `['Left stick']`. */
  keys: string[];
  action: string;
}

export interface ControlsHelp {
  desktop: ControlHint[];
  mobile: ControlHint[];
  /** One-line coaching tip shown under the lists. */
  tip?: string;
}

export const DEFAULT_CONTROLS: Record<PlayableGameId, ControlsHelp> = {
  porto: {
    desktop: [
      { keys: ['W', '↑'], action: 'Throttle' },
      { keys: ['S', '↓'], action: 'Brake / reverse' },
      { keys: ['A', 'D', '←', '→'], action: 'Steer' },
      { keys: ['E'], action: 'Get in, steal or get out' },
      { keys: ['C'], action: 'Change camera' },
      { keys: ['F'], action: 'Drone flyover' },
    ],
    mobile: [
      { keys: ['Left stick'], action: 'Steer' },
      { keys: ['GAS'], action: 'Hold to accelerate' },
      { keys: ['BRAKE'], action: 'Hold to slow down / reverse' },
      { keys: ['Exit', 'Enter'], action: 'Get out, or into the nearest vehicle' },
    ],
    tip: 'Open Places to jump to a landmark, or pass one to add it to your count.',
  },
  nazare: {
    desktop: [
      { keys: ['A', 'D', '←', '→'], action: 'Carve left / right' },
      { keys: ['W', '↑'], action: 'Drop down the face for speed' },
      { keys: ['S', '↓'], action: 'Stall and climb toward the lip' },
      { keys: ['Space'], action: 'Release the tow rope' },
      { keys: ['R'], action: 'Paddle back out' },
    ],
    mobile: [
      { keys: ['Left stick'], action: 'Carve, drop and stall' },
      { keys: ['RELEASE'], action: 'Let go of the tow rope' },
      { keys: ['PUMP'], action: 'Hold to drive down the line' },
    ],
    tip: 'Stay just ahead of the lip — the deeper the barrel, the bigger the score.',
  },
};

const GAME_NAMES: Record<PlayableGameId, string> = {
  porto: 'Porto Vice',
  nazare: 'Giants Nazaré',
};

function HintList({ hints }: { hints: ControlHint[] }) {
  return (
    <ul className="help-list">
      {hints.map((hint) => (
        <li key={`${hint.keys.join('+')}-${hint.action}`} className="help-row">
          <span className="help-row__keys">
            {hint.keys.map((key) => (
              <kbd key={key} className="kbd">
                {key}
              </kbd>
            ))}
          </span>
          <span className="help-row__action">{hint.action}</span>
        </li>
      ))}
    </ul>
  );
}

function ControlsDialog({
  game,
  controls,
  open,
  onClose,
}: {
  game: PlayableGameId;
  controls: ControlsHelp;
  open: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const touchFirst = isTouchDevice();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const sections = [
    {
      id: 'desktop',
      title: 'Desktop',
      icon: <Keyboard size={16} strokeWidth={2.2} aria-hidden="true" />,
      hints: controls.desktop,
      current: !touchFirst,
    },
    {
      id: 'mobile',
      title: 'Mobile',
      icon: <Smartphone size={16} strokeWidth={2.2} aria-hidden="true" />,
      hints: controls.mobile,
      current: touchFirst,
    },
  ];
  // The section for the device in hand always comes first.
  if (touchFirst) sections.reverse();

  return (
    <dialog
      ref={dialogRef}
      className="help-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target === event.currentTarget) onClose();
      }}
      // Keep keystrokes typed in the dialog away from the game's window listeners.
      onKeyDown={(event) => event.stopPropagation()}
      onKeyUp={(event) => event.stopPropagation()}
    >
      <div className="help-sheet">
        <span className="help-sheet__grip" aria-hidden="true" />
        <header className="help-sheet__head">
          <div>
            <p className="eyebrow">Controls</p>
            <h2 id={titleId} className="help-sheet__title">
              {GAME_NAMES[game]}
            </h2>
          </div>
          <button type="button" className="icon-btn" aria-label="Close controls" onClick={onClose}>
            <X size={18} strokeWidth={2.2} />
          </button>
        </header>
        <div className="help-sheet__grid">
          {sections.map((section) => (
            <section
              key={section.id}
              className="help-section"
              data-current={section.current ? '' : undefined}
            >
              <h3 className="help-section__title">
                {section.icon}
                {section.title}
                {section.current && <span className="help-section__tag">This device</span>}
              </h3>
              <HintList hints={section.hints} />
            </section>
          ))}
        </div>
        {controls.tip && <p className="help-sheet__tip">{controls.tip}</p>}
        <button type="button" className="btn btn--primary help-sheet__done" onClick={onClose}>
          Got it
        </button>
      </div>
    </dialog>
  );
}

// ------------------------------------------------------------------ GameShell

export interface GameShellProps
  extends Pick<
    GameComponentProps,
    'qualityTier' | 'onChangeQuality' | 'muted' | 'onToggleMute' | 'onGoHome' | 'onSwitchGame'
  > {
  game: PlayableGameId;
  /** Compact game-specific pills (`<HudPill>`): time of day, swell size, … */
  children?: ReactNode;
  /** Overrides the built-in help content for this game. */
  controls?: ControlsHelp;
  /** Lets the game pause / ignore input while the help sheet is open. */
  onHelpOpenChange?: (open: boolean) => void;
}

/**
 * Floating glass top bar for a game. It is an overlay — render it as a sibling
 * of the WebGL canvas inside `<GameStage>`. Only its buttons take pointer
 * input; the rest of the bar is click-through.
 */
export function GameShell({
  game,
  qualityTier,
  onChangeQuality,
  muted,
  onToggleMute,
  onGoHome,
  onSwitchGame,
  children,
  controls,
  onHelpOpenChange,
}: GameShellProps) {
  const [helpOpen, setHelpOpen] = useState(false);
  const other: PlayableGameId = game === 'porto' ? 'nazare' : 'porto';

  const setHelp = (open: boolean): void => {
    if (open === helpOpen) return;
    setHelpOpen(open);
    onHelpOpenChange?.(open);
  };

  return (
    <>
      <header className="shell-bar" data-game={game}>
        <div className="shell-bar__group shell-bar__group--left glass">
          <button
            type="button"
            className="shell-home"
            aria-label="Back to ATLÂNTICO home"
            title="Back to home"
            onClick={(event) => {
              blurAfterPointer(event);
              onGoHome();
            }}
          >
            <TileEmblem size={26} />
            <span className="shell-home__word">ATLÂNTICO</span>
          </button>
          <span className="shell-bar__divider" aria-hidden="true" />
          <button
            type="button"
            className="pill-btn pill-btn--switch"
            data-target={other}
            aria-label={`Switch game: ${GAME_NAMES[other]}`}
            title={`Switch to ${GAME_NAMES[other]}`}
            onClick={(event) => {
              blurAfterPointer(event);
              onSwitchGame(other);
            }}
          >
            {other === 'nazare' ? (
              <Waves size={16} strokeWidth={2.3} aria-hidden="true" />
            ) : (
              <CarFront size={16} strokeWidth={2.3} aria-hidden="true" />
            )}
            <span className="pill-btn__value">{GAME_NAMES[other]}</span>
          </button>
        </div>

        {children && <div className="shell-bar__slot">{children}</div>}

        <div className="shell-bar__group shell-bar__group--right glass">
          <MuteButton muted={muted} onToggle={onToggleMute} />
          <QualityPill tier={qualityTier} onChange={onChangeQuality} compact />
          <button
            type="button"
            className="icon-btn"
            aria-label="Show controls"
            aria-haspopup="dialog"
            title="Controls"
            onClick={(event) => {
              blurAfterPointer(event);
              setHelp(true);
            }}
          >
            <CircleHelp size={18} strokeWidth={2.2} />
          </button>
        </div>
      </header>

      <ControlsDialog
        game={game}
        controls={controls ?? DEFAULT_CONTROLS[game]}
        open={helpOpen}
        onClose={() => setHelp(false)}
      />
    </>
  );
}
