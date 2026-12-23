import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowUp, Banknote, Crosshair, DoorOpen, Focus, House, KeyRound, LayoutGrid, RotateCw, Wrench, type LucideIcon } from 'lucide-react';
import { TouchActionButton, TouchControlsLayer, TouchHoldButton, VirtualJoystick } from '../../shared/components/TouchControls';
import type { PortoControls } from './PortoEngine';
import type { ContextAction, ContextId } from './contextActions';
import type { PortoHudSnapshot } from './types';
import { getVehicle } from './vehicles';

/** Pushed this far out the stick means it: running rather than walking. */
const RUN_AT = 0.93;
/** The top of a pedal, for whoever slides a thumb up it. */
const EXTRA_SHARE = 0.4;

const HANDS_OFF: Partial<PortoControls> = { steer: 0, throttle: 0, brake: 0, boost: false, handbrake: false, fire: false };

const CONTEXT_ICONS: Record<ContextId, LucideIcon> = { rob: Banknote, enter: KeyRound, deal: House, reload: RotateCw, exit: DoorOpen };

/** Everything a phone needs to play, and nothing the moment does not call for. The rest is behind the grid button. */
export function TouchPad({
  hud,
  action,
  onControls,
  onAction,
  onJump,
  onAim,
  onMore,
}: {
  hud: PortoHudSnapshot;
  /** The one thing the context button does now, or null. */
  action: ContextAction | null;
  onControls: (controls: Partial<PortoControls>) => void;
  onAction: (id: ContextId) => void;
  onJump: () => void;
  onAim: () => void;
  onMore: () => void;
}) {
  const onFoot = hud.mode === 'foot';
  const armed = hud.magazine > 0;
  const open = hud.vehicle !== null && getVehicle(hud.vehicle).open;
  const send = useRef(onControls);
  useEffect(() => {
    send.current = onControls;
  });
  // Getting in or out swaps the stick under the thumb, and a stick taken away never says it was let go.
  useEffect(() => () => send.current(HANDS_OFF), [onFoot]);
  const Icon = action ? (action.id === 'deal' && hud.deal?.kind === 'repair' ? Wrench : CONTEXT_ICONS[action.id]) : null;
  return (
    <TouchControlsLayer
      left={
        onFoot ? (
          <VirtualJoystick
            key="move"
            size={100}
            onChange={(x, y) => onControls({ steer: x, throttle: Math.max(0, y), brake: Math.max(0, -y), boost: Math.hypot(x, y) > RUN_AT })}
          />
        ) : (
          <VirtualJoystick key="steer" horizontalOnly size={92} onChange={(x) => onControls({ steer: x })} />
        )
      }
      right={
        <div className="porto-pad">
          <div className="porto-pad__row">
            {/* Pressed on contact like the rest: a second finger's tap makes no click while the first one steers. */}
            <TouchActionButton label="More" icon={<LayoutGrid size={17} />} onPress={onMore} />
            {armed && onFoot && <TouchActionButton label="Aim" icon={<Focus size={17} />} active={hud.aiming} onPress={onAim} />}
            {/* An empty place, not a gap that closes: the other buttons stay where the thumb left them. */}
            <div className="porto-context" data-tone={action?.tone} data-id={action?.id}>
              {action && Icon && <TouchActionButton key={action.id} label={action.short} icon={<Icon size={18} />} onPress={() => onAction(action.id)} />}
              {action?.id === 'rob' && hud.rob && hud.rob.progress > 0 && <i style={{ scale: `1 ${hud.rob.progress}` }} aria-hidden="true" />}
            </div>
          </div>
          <div className="porto-pad__row">
            {armed && <TouchHoldButton key="fire" label="Fire" size="sm" variant="ghost" icon={<Crosshair size={17} />} onChange={(fire) => onControls({ fire })} />}
            {onFoot ? (
              <TouchHoldButton key="jump" label="Jump" size="md" variant="ghost" icon={<ArrowUp size={18} />} onChange={(pressed) => pressed && onJump()} />
            ) : (
              <>
                <Pedal
                  key="brake"
                  label="Brake"
                  extra={open ? 'Hop' : 'Drift'}
                  tone="brake"
                  onChange={(pressed, extra) => {
                    // On two wheels the push is a hop, once; in a car it is the handbrake, for as long as it is held.
                    if (open && extra) onJump();
                    onControls({ brake: pressed && !extra ? 1 : 0, handbrake: extra && !open });
                  }}
                />
                <Pedal key="gas" label="Gas" extra="Boost" tone="gas" onChange={(pressed, boost) => onControls({ throttle: pressed ? 1 : 0, boost })} />
              </>
            )}
          </div>
        </div>
      }
    />
  );
}

/** A pedal: hold it, and slide up for more. One finger, two depths. */
function Pedal({ label, extra, tone, onChange }: { label: string; extra: string; tone: 'gas' | 'brake'; onChange: (pressed: boolean, extra: boolean) => void }) {
  const [state, setState] = useState<'up' | 'down' | 'extra'>('up');
  const pointer = useRef<number | null>(null);
  const now = useRef<'up' | 'down' | 'extra'>('up');
  const report = useRef(onChange);
  useEffect(() => {
    report.current = onChange;
  });

  const set = useCallback((next: 'up' | 'down' | 'extra') => {
    if (now.current === next) return;
    now.current = next;
    setState(next);
    report.current(next !== 'up', next === 'extra');
  }, []);
  const release = useCallback(() => {
    pointer.current = null;
    set('up');
  }, [set]);

  // A pedal must not stay down behind a call, another tab or a change of mode.
  useEffect(() => {
    const onHide = (): void => {
      if (document.hidden) release();
    };
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', onHide);
      if (now.current !== 'up') report.current(false, false);
    };
  }, [release]);

  const read = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const box = event.currentTarget.getBoundingClientRect();
    set(event.clientY < box.top + box.height * EXTRA_SHARE ? 'extra' : 'down');
  };
  const end = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerId === pointer.current) release();
  };
  return (
    <div
      className="porto-pedal"
      data-tone={tone}
      data-state={state}
      role="button"
      aria-label={`${label}. Slide up: ${extra}`}
      aria-pressed={state !== 'up'}
      onPointerDown={(event) => {
        if (pointer.current !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
        event.preventDefault();
        pointer.current = event.pointerId;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Tracking by id works without it.
        }
        read(event);
      }}
      onPointerMove={(event) => event.pointerId === pointer.current && read(event)}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="porto-pedal__extra">{extra}</span>
      <span className="porto-pedal__label">{label}</span>
    </div>
  );
}
