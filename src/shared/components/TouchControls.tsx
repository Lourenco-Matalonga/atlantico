import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

/**
 * ATLÂNTICO mobile controller kit.
 *
 * Every control owns exactly one pointer (tracked by `pointerId` + pointer
 * capture), so a thumb on the stick and a thumb on GAS never interfere, and a
 * finger sliding off a control keeps it engaged until lift-off.
 *
 * None of these elements are focusable on purpose: keyboard players use keys,
 * and an unfocusable control can never swallow Space / Enter mid-game.
 */

const DEADZONE = 0.1;

function useLatest<T>(value: T): { readonly current: T } {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}

/** Release held input when the tab loses focus (otherwise the scooter rides off alone). */
function useReleaseOnBlur(release: () => void): void {
  const releaseRef = useLatest(release);
  useEffect(() => {
    const handle = (): void => releaseRef.current();
    const onVisibility = (): void => {
      if (document.hidden) releaseRef.current();
    };
    window.addEventListener('blur', handle);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', handle);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [releaseRef]);
}

function haptic(ms = 8): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Haptics are a nicety.
  }
}

function capture(event: ReactPointerEvent<HTMLElement>): void {
  try {
    event.currentTarget.setPointerCapture(event.pointerId);
  } catch {
    // Capture can fail for synthetic pointers; tracking by id still works.
  }
}

function preventContextMenu(event: { preventDefault: () => void }): void {
  event.preventDefault();
}

// ------------------------------------------------------------ VirtualJoystick

export interface VirtualJoystickProps {
  /**
   * Normalised stick position, each axis in [-1, 1].
   * `x`: -1 = left, +1 = right. `y`: +1 = up / forward, -1 = down / back.
   * Fires `(0, 0)` exactly once on release.
   */
  onChange: (x: number, y: number) => void;
  /** Diameter of the base in CSS px. Default 132. */
  size?: number;
  label?: string;
  /** Any CSS colour. Defaults to Azulejo blue. */
  accentColor?: string;
  /** Lock to the horizontal axis (steering / carving). `y` is always 0. */
  horizontalOnly?: boolean;
}

export function VirtualJoystick({
  onChange,
  size = 132,
  label,
  accentColor,
  horizontalOnly = false,
}: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);
  const centerRef = useRef({ x: 0, y: 0 });
  const lastRef = useRef({ x: 0, y: 0 });
  const onChangeRef = useLatest(onChange);

  const width = horizontalOnly ? Math.round(size * 1.34) : size;
  const height = horizontalOnly ? Math.round(size * 0.6) : size;
  const knob = horizontalOnly ? height - 14 : Math.round(size * 0.44);
  const travel = Math.max((width - knob) / 2 - 5, 1);

  const emit = useCallback(
    (x: number, y: number) => {
      const last = lastRef.current;
      if (last.x === x && last.y === y) return;
      lastRef.current = { x, y };
      onChangeRef.current(x, y);
    },
    [onChangeRef],
  );

  const moveTo = useCallback(
    (clientX: number, clientY: number) => {
      let dx = clientX - centerRef.current.x;
      let dy = horizontalOnly ? 0 : clientY - centerRef.current.y;
      const distance = Math.hypot(dx, dy);
      if (distance > travel) {
        dx = (dx / distance) * travel;
        dy = (dy / distance) * travel;
      }
      if (knobRef.current) {
        knobRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      }
      // Radial dead zone, rescaled so output still spans the full 0..1 range.
      const magnitude = Math.min(Math.hypot(dx, dy) / travel, 1);
      if (magnitude < DEADZONE) {
        emit(0, 0);
        return;
      }
      const scaled = (magnitude - DEADZONE) / (1 - DEADZONE);
      const nx = (dx / travel / magnitude) * scaled;
      const ny = (-dy / travel / magnitude) * scaled;
      emit(nx, horizontalOnly ? 0 : ny);
    },
    [emit, horizontalOnly, travel],
  );

  const release = useCallback(() => {
    if (pointerRef.current === null && lastRef.current.x === 0 && lastRef.current.y === 0) return;
    pointerRef.current = null;
    baseRef.current?.removeAttribute('data-active');
    if (knobRef.current) knobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    emit(0, 0);
  }, [emit]);

  useReleaseOnBlur(release);

  // If the stick unmounts mid-drag (HUD swap), never leave input stuck on.
  useEffect(
    () => () => {
      const last = lastRef.current;
      if (last.x !== 0 || last.y !== 0) onChangeRef.current(0, 0);
    },
    [onChangeRef],
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (pointerRef.current !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    pointerRef.current = event.pointerId;
    capture(event);
    const rect = event.currentTarget.getBoundingClientRect();
    centerRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    event.currentTarget.setAttribute('data-active', '');
    moveTo(event.clientX, event.clientY);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerId !== pointerRef.current) return;
    moveTo(event.clientX, event.clientY);
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerId !== pointerRef.current) return;
    release();
  };

  const style = {
    '--tc-w': `${width}px`,
    '--tc-h': `${height}px`,
    '--tc-knob': `${knob}px`,
    ...(accentColor ? { '--tc-accent': accentColor } : {}),
  } as CSSProperties;

  return (
    <div className="tc-stick" style={style}>
      <div
        ref={baseRef}
        className="tc-stick__base"
        data-axis={horizontalOnly ? 'x' : 'xy'}
        role="application"
        aria-label={label ?? (horizontalOnly ? 'Steering stick' : 'Movement stick')}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onContextMenu={preventContextMenu}
      >
        <span className="tc-stick__tick tc-stick__tick--l" aria-hidden="true" />
        <span className="tc-stick__tick tc-stick__tick--r" aria-hidden="true" />
        {!horizontalOnly && (
          <>
            <span className="tc-stick__tick tc-stick__tick--u" aria-hidden="true" />
            <span className="tc-stick__tick tc-stick__tick--d" aria-hidden="true" />
          </>
        )}
        <div ref={knobRef} className="tc-stick__knob" aria-hidden="true" />
      </div>
      {label && (
        <span className="tc-label" aria-hidden="true">
          {label}
        </span>
      )}
    </div>
  );
}

// ------------------------------------------------------------ TouchHoldButton

export interface TouchHoldButtonProps {
  /** `true` on press, `false` on release / cancel / tab blur. Never repeats a value. */
  onChange: (pressed: boolean) => void;
  label: string;
  sublabel?: string;
  icon?: ReactNode;
  variant?: 'primary' | 'brake' | 'accent' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export function TouchHoldButton({
  onChange,
  label,
  sublabel,
  icon,
  variant = 'primary',
  size = 'md',
}: TouchHoldButtonProps) {
  const [pressed, setPressed] = useState(false);
  const pointerRef = useRef<number | null>(null);
  const pressedRef = useRef(false);
  const onChangeRef = useLatest(onChange);

  const set = useCallback(
    (next: boolean) => {
      if (pressedRef.current === next) return;
      pressedRef.current = next;
      setPressed(next);
      onChangeRef.current(next);
    },
    [onChangeRef],
  );

  const release = useCallback(() => {
    pointerRef.current = null;
    set(false);
  }, [set]);

  useReleaseOnBlur(release);

  useEffect(
    () => () => {
      if (pressedRef.current) onChangeRef.current(false);
    },
    [onChangeRef],
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (pointerRef.current !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    pointerRef.current = event.pointerId;
    capture(event);
    haptic();
    set(true);
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerId !== pointerRef.current) return;
    release();
  };

  return (
    <div
      className="tc-btn tc-btn--hold"
      data-variant={variant}
      data-size={size}
      data-pressed={pressed ? '' : undefined}
      role="button"
      aria-label={sublabel ? `${label} — ${sublabel}` : label}
      aria-pressed={pressed}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onContextMenu={preventContextMenu}
    >
      {icon && (
        <span className="tc-btn__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="tc-btn__label">{label}</span>
      {sublabel && <span className="tc-btn__sub">{sublabel}</span>}
    </div>
  );
}

// ---------------------------------------------------------- TouchActionButton

export interface TouchActionButtonProps {
  /** Fires on touch-down (not on release) for zero-latency actions. */
  onPress: () => void;
  label: string;
  icon?: ReactNode;
  /** Latched / toggled-on look. */
  active?: boolean;
  /** Tiny corner chip, e.g. a count or a key hint. */
  badge?: string;
}

export function TouchActionButton({ onPress, label, icon, active, badge }: TouchActionButtonProps) {
  const [flash, setFlash] = useState(false);
  const pointerRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onPressRef = useLatest(onPress);

  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    },
    [],
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (pointerRef.current !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    pointerRef.current = event.pointerId;
    capture(event);
    haptic(10);
    setFlash(true);
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setFlash(false), 160);
    onPressRef.current();
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerId !== pointerRef.current) return;
    pointerRef.current = null;
  };

  return (
    <div
      className="tc-btn tc-btn--action"
      data-pressed={flash ? '' : undefined}
      data-active={active ? '' : undefined}
      role="button"
      aria-label={label}
      aria-pressed={active === undefined ? undefined : active}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onContextMenu={preventContextMenu}
    >
      {icon && (
        <span className="tc-btn__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span className="tc-btn__label">{label}</span>
      {badge && (
        <span className="tc-btn__badge" aria-hidden="true">
          {badge}
        </span>
      )}
    </div>
  );
}

// --------------------------------------------------------- TouchControlsLayer

export interface TouchControlsLayerProps {
  /** Bottom-left thumb zone (usually the stick). */
  left?: ReactNode;
  /** Bottom-right thumb zone (usually hold buttons). */
  right?: ReactNode;
  /** Extra absolutely-positioned controls. */
  children?: ReactNode;
  /** Render nothing when false (e.g. on desktop or during a cutscene). */
  visible?: boolean;
}

/**
 * Safe-area aware overlay that parks controls in the two thumb zones. The layer
 * itself is click-through; only the controls take input.
 */
export function TouchControlsLayer({
  left,
  right,
  children,
  visible = true,
}: TouchControlsLayerProps) {
  if (!visible) return null;
  return (
    <div className="tc-layer">
      {left && <div className="tc-cluster tc-cluster--left">{left}</div>}
      {right && <div className="tc-cluster tc-cluster--right">{right}</div>}
      {children}
    </div>
  );
}
