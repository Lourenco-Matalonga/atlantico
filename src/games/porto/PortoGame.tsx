import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from 'react';
import {
  Bike,
  Camera,
  Check,
  Clock3,
  LifeBuoy,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Moon,
  Mountain,
  Navigation,
  Plane,
  Sun,
  Sunset,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../../shared/audio';
import { GameShell, GameStage, HudPill, TileEmblem, type ControlsHelp } from '../../shared/components/GameShell';
import {
  TouchActionButton,
  TouchControlsLayer,
  TouchHoldButton,
  VirtualJoystick,
} from '../../shared/components/TouchControls';
import { isTouchDevice } from '../../shared/quality';
import { PORTO_LANDMARK_COUNT, type GameComponentProps } from '../../shared/types';
import { PORTO_LANDMARKS, getLandmark, isLandmarkId } from './landmarks';
import { PortoEngine, type PortoSession } from './PortoEngine';
import { CityChart, MAP_HEIGHT_M, MAP_WIDTH_M, RadarMap, toMap } from './RadarMap';
import type { LightingMood, PortoHudSnapshot, PortoLandmark, PortoLandmarkId } from './types';
import './porto.css';

const CONTROLS: ControlsHelp = {
  desktop: [
    { keys: ['W', '↑'], action: 'Throttle' },
    { keys: ['S', '↓'], action: 'Brake / reverse' },
    { keys: ['A', 'D', '←', '→'], action: 'Steer' },
    { keys: ['Shift'], action: 'Boost' },
    { keys: ['Space', 'H'], action: 'Horn (drone: climb)' },
    { keys: ['E'], action: 'Kerb hop (drone: climb)' },
    { keys: ['Q'], action: 'Drone: descend' },
    { keys: ['Enter'], action: 'Drop in from flyover / drone' },
    { keys: ['C'], action: 'Camera: chase, first person, drone' },
    { keys: ['F'], action: 'Drone on / off' },
    { keys: ['M'], action: 'Map & fast travel' },
    { keys: ['T'], action: 'Time of day' },
    { keys: ['R'], action: 'Back onto the street' },
  ],
  mobile: [
    { keys: ['Left stick'], action: 'Steer (drone: turn and pitch)' },
    { keys: ['GAS / FLY'], action: 'Hold to accelerate or fly forward' },
    { keys: ['BRAKE'], action: 'Hold to slow down / reverse' },
    { keys: ['Boost'], action: 'Hold for extra speed' },
    { keys: ['Up / Down'], action: 'Drone: climb and descend' },
    { keys: ['Horn / Cam / Drone'], action: 'Action buttons above throttle' },
    { keys: ['Radar / Map'], action: 'Tap the minimap for fast travel' },
  ],
  tip: 'Ride into a blue tile beacon to discover a landmark. In drone mode you can fly anywhere over Porto and drop straight onto the street.',
};

const MOODS: Record<LightingMood, { label: string; next: LightingMood }> = {
  golden: { label: 'Golden', next: 'noon' },
  noon: { label: 'Noon', next: 'dusk' },
  dusk: { label: 'Dusk', next: 'golden' },
};

const CAMERA_LABEL = { chase: 'Chase', fpv: 'FPV', flyover: 'Drone' } as const;

const POSTCARD_MS = 6500;
const NOTICE_MS = 3600;

const FIRST_FRAME: PortoHudSnapshot = {
  phase: 'intro',
  cameraMode: 'flyover',
  mood: 'golden',
  speedKmh: 0,
  elevationM: 0,
  district: 'Rio Douro',
  boosting: false,
  x: 0,
  z: 0,
  heading: 0,
  discovered: [],
  delivery: { status: 'idle', stopIndex: 0, totalStops: 4, elapsedSec: 0, targetId: null, lastTimeSec: null, isNewBest: false },
  targetDistanceM: null,
  targetBearing: null,
};

/** A clicked button must not keep focus, or the next Space press re-triggers it. */
function releaseFocus(event: ReactMouseEvent<HTMLElement>): void {
  if (event.detail > 0) event.currentTarget.blur();
}

function formatTime(seconds: number): string {
  const tenths = Math.max(0, Math.round(seconds * 10));
  const minutes = Math.floor(tenths / 600);
  const rem = ((tenths % 600) / 10).toFixed(1).padStart(4, '0');
  return `${minutes}:${rem}`;
}

export function PortoGame(props: GameComponentProps) {
  const { quality, progress, onUpdateProgress } = props;
  const touch = useMemo(() => isTouchDevice(), []);
  const viewRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PortoEngine | null>(null);
  const sessionRef = useRef<PortoSession | null>(null);
  const [hud, setHud] = useState<PortoHudSnapshot>(FIRST_FRAME);
  const [postcard, setPostcard] = useState<PortoLandmark | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const pauses = useRef({ help: false, map: false });
  const releaseKeysRef = useRef<() => void>(() => undefined);

  // Latest props for engine callbacks without rebuilding the world.
  const latest = useRef({ progress, onUpdateProgress });
  useEffect(() => {
    latest.current = { progress, onUpdateProgress };
  });

  // ---- engine lifecycle: rebuilt only when the graphics quality changes ----------
  useEffect(() => {
    const container = viewRef.current;
    if (!container) return;
    const saved = latest.current.progress.porto;
    const engine = new PortoEngine({
      container,
      quality,
      discovered: saved.discoveredLandmarks.filter(isLandmarkId),
      bestDeliveryTimeSec: saved.bestDeliveryTimeSec,
      session: sessionRef.current,
      events: {
        onHud: setHud,
        onDiscover: (landmark) => {
          setPostcard(landmark);
          latest.current.onUpdateProgress((prev) =>
            prev.porto.discoveredLandmarks.includes(landmark.id)
              ? prev
              : {
                  ...prev,
                  porto: { ...prev.porto, discoveredLandmarks: [...prev.porto.discoveredLandmarks, landmark.id] },
                },
          );
        },
        onDeliveryComplete: (timeSec) =>
          latest.current.onUpdateProgress((prev) => {
            const best = prev.porto.bestDeliveryTimeSec;
            return best !== null && best <= timeSec
              ? prev
              : { ...prev, porto: { ...prev.porto, bestDeliveryTimeSec: timeSec } };
          }),
        onDistance: (km) =>
          latest.current.onUpdateProgress((prev) => ({
            ...prev,
            porto: { ...prev.porto, totalDistanceKm: prev.porto.totalDistanceKm + km },
          })),
        onSplash: () => setNotice('Fished out of the Douro. The nata stayed dry.'),
      },
    });
    engineRef.current = engine;
    engine.setPaused(pauses.current.help || pauses.current.map);
    engine.start();
    return () => {
      sessionRef.current = engine.exportSession();
      engineRef.current = null;
      engine.dispose();
    };
  }, [quality]);

  useEffect(() => {
    soundEngine.startPortoAmbience();
    const flushDistance = (): void => {
      engineRef.current?.flushProgress();
    };
    const onVisibility = (): void => {
      if (document.hidden) flushDistance();
    };
    window.addEventListener('pagehide', flushDistance);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushDistance);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!postcard) return;
    const timer = window.setTimeout(() => setPostcard(null), POSTCARD_MS);
    return () => window.clearTimeout(timer);
  }, [postcard]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // The finished-delivery card clears itself.
  const deliveryStatus = hud.delivery.status;
  useEffect(() => {
    if (deliveryStatus !== 'complete') return;
    const timer = window.setTimeout(() => engineRef.current?.cancelDelivery(), 8000);
    return () => window.clearTimeout(timer);
  }, [deliveryStatus]);

  const setPause = useCallback((reason: 'help' | 'map', on: boolean) => {
    pauses.current[reason] = on;
    const paused = pauses.current.help || pauses.current.map;
    if (paused) releaseKeysRef.current();
    engineRef.current?.setPaused(paused);
  }, []);

  const showMap = useCallback(
    (open: boolean) => {
      if (open) soundEngine.playUiTap();
      setMapOpen(open);
      setPause('map', open);
    },
    [setPause],
  );

  const dropIn = useCallback(() => {
    soundEngine.unlock();
    engineRef.current?.dropInToScooter();
  }, []);

  const cycleMood = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundEngine.playUiTap();
    engine.setMood(MOODS[engine.exportSession().mood].next);
  }, []);

  // ---- keyboard -------------------------------------------------------------------
  useEffect(() => {
    const held = new Set<string>();
    const any = (...codes: string[]): number => (codes.some((code) => held.has(code)) ? 1 : 0);
    const sync = (): void => {
      const engine = engineRef.current;
      if (!engine) return;
      const drone = engine.exportSession().phase === 'drone';
      const c = engine.controls;
      c.throttle = any('KeyW', 'ArrowUp');
      c.brake = any('KeyS', 'ArrowDown');
      c.steer = any('KeyD', 'ArrowRight') - any('KeyA', 'ArrowLeft');
      c.boost = any('ShiftLeft', 'ShiftRight') === 1;
      c.lift = drone ? any('KeyE', 'Space') - any('KeyQ') : 0;
    };
    const release = (): void => {
      held.clear();
      sync();
    };
    releaseKeysRef.current = release;
    const onKeyDown = (event: KeyboardEvent): void => {
      const engine = engineRef.current;
      if (!engine || event.ctrlKey || event.metaKey || event.altKey) return;
      if (pauses.current.help || pauses.current.map) return;
      const target = event.target;
      const onButton = target instanceof HTMLElement && target.closest('button, a, input, dialog') !== null;
      // Keyboard users tabbing through the HUD keep normal Space / Enter behaviour.
      if (onButton && (event.code === 'Space' || event.code === 'Enter')) return;
      const { phase } = engine.exportSession();
      const first = !event.repeat;
      let handled = true;
      switch (event.code) {
        case 'KeyW':
        case 'ArrowUp':
          if (phase === 'intro' && first) dropIn();
          break;
        case 'KeyS':
        case 'ArrowDown':
        case 'KeyA':
        case 'ArrowLeft':
        case 'KeyD':
        case 'ArrowRight':
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyQ':
          break;
        case 'Enter':
          if (first && phase !== 'ride') dropIn();
          break;
        case 'Space':
          if (phase === 'intro' && first) dropIn();
          else if (phase === 'ride' && first) engine.honk();
          break;
        case 'KeyH':
          if (first) engine.honk();
          break;
        case 'KeyE':
          if (first) engine.hop();
          break;
        case 'KeyC':
          if (first) engine.cycleCamera();
          break;
        case 'KeyF':
          if (first) engine.toggleDrone();
          break;
        case 'KeyM':
          if (first) showMap(true);
          break;
        case 'KeyT':
          if (first) cycleMood();
          break;
        case 'KeyR':
          if (first) engine.recover();
          break;
        default:
          handled = false;
      }
      if (!handled) return;
      event.preventDefault();
      held.add(event.code);
      sync();
    };
    const onKeyUp = (event: KeyboardEvent): void => {
      if (!held.delete(event.code)) return;
      sync();
    };
    const onVisibility = (): void => {
      if (document.hidden) release();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [cycleMood, dropIn, showMap]);

  // Opening a sheet lets go of everything.
  useEffect(() => {
    if (!mapOpen || !engineRef.current) return;
    Object.assign(engineRef.current.controls, { throttle: 0, brake: 0, steer: 0, boost: false, pitch: 0, lift: 0 });
  }, [mapOpen]);

  const found = hud.discovered.length;
  const riding = hud.phase === 'ride';
  const moodIcon = hud.mood === 'golden' ? <Sunset size={14} /> : hud.mood === 'noon' ? <Sun size={14} /> : <Moon size={14} />;

  return (
    <GameStage game="porto" className="porto">
      <div ref={viewRef} className="porto-view" />

      <GameShell
        game="porto"
        qualityTier={props.qualityTier}
        onChangeQuality={props.onChangeQuality}
        muted={props.muted}
        onToggleMute={props.onToggleMute}
        onGoHome={props.onGoHome}
        onSwitchGame={props.onSwitchGame}
        controls={CONTROLS}
        onHelpOpenChange={(open) => setPause('help', open)}
      >
        <HudPill icon={moodIcon} label="Light" value={MOODS[hud.mood].label} tone="gold" onClick={cycleMood} title="Change the time of day (T)" />
        <HudPill
          icon={<MapPin size={14} />}
          label="Found"
          value={`${found}/${PORTO_LANDMARK_COUNT}`}
          tone="azure"
          onClick={() => showMap(true)}
          title="Landmarks discovered"
        />
        <HudPill
          icon={<Camera size={14} />}
          label="View"
          value={CAMERA_LABEL[hud.cameraMode]}
          onClick={() => engineRef.current?.cycleCamera()}
          title="Change camera (C)"
        />
        <HudPill icon={<MapIcon size={14} />} value="Map" tone="seafoam" onClick={() => showMap(true)} title="Map and fast travel (M)" />
      </GameShell>

      {hud.phase === 'intro' ? (
        <section className="porto-intro glass" aria-label="Scooter Porto">
          <div className="porto-intro__copy">
            <p className="eyebrow">Porto, Portugal</p>
            <h1 className="porto-intro__title">Ponte Dom Luís I &amp; Ribeira</h1>
          </div>
          <button type="button" className="btn btn--primary porto-intro__cta" onClick={dropIn}>
            <Bike size={19} strokeWidth={2.4} aria-hidden="true" />
            Drop In &amp; Ride
          </button>
          {!touch && (
            <p className="porto-intro__keys">
              or press <kbd className="kbd">W</kbd> <kbd className="kbd">Space</kbd> <kbd className="kbd">Enter</kbd>
            </p>
          )}
        </section>
      ) : (
        <>
          <button
            type="button"
            className="porto-radar"
            aria-label="Open map and fast travel"
            title="Map and fast travel (M)"
            onClick={(event) => {
              releaseFocus(event);
              showMap(true);
            }}
          >
            <RadarMap hud={hud} size={touch ? 92 : 148} />
            <span className="porto-radar__north" aria-hidden="true">
              N
            </span>
          </button>

          <div className="porto-status">
            <div className="porto-dash glass" data-boost={hud.boosting ? '' : undefined}>
              <p className="porto-dash__speed porto-num">
                {Math.round(hud.speedKmh)}
                <span className="porto-dash__unit">km/h</span>
              </p>
              <div className="porto-dash__place">
                <span className="porto-dash__district">{hud.district}</span>
                <span className="porto-dash__height porto-num">
                  <Mountain size={12} strokeWidth={2.4} aria-hidden="true" /> {Math.round(hud.elevationM)} m
                </span>
              </div>
            </div>
            <DeliveryPill
              hud={hud}
              best={progress.porto.bestDeliveryTimeSec}
              onStart={() => engineRef.current?.startDelivery()}
              onStop={() => engineRef.current?.cancelDelivery()}
            />
          </div>

          {hud.phase === 'drone' && (
            <div className="porto-drone">
              <button
                type="button"
                className="btn btn--primary porto-drone__btn"
                onClick={(event) => {
                  releaseFocus(event);
                  dropIn();
                }}
              >
                <Bike size={16} strokeWidth={2.4} aria-hidden="true" />
                Drop in here
              </button>
              {!touch && <p className="porto-drone__hint">W / S fly · A / D turn · E / Q height · drag to look</p>}
            </div>
          )}
        </>
      )}

      <div className="porto-toasts" aria-live="polite">
        {postcard && (
          <article key={postcard.id} className="porto-postcard">
            <span className="porto-postcard__tile" aria-hidden="true">
              <TileEmblem size={44} />
            </span>
            <div className="porto-postcard__body">
              <p className="porto-postcard__eyebrow">
                Discovered · {postcard.district} · {found}/{PORTO_LANDMARK_COUNT}
              </p>
              <h2 className="porto-postcard__name">{postcard.name}</h2>
              <p className="porto-postcard__fact">{postcard.fact}</p>
            </div>
          </article>
        )}
        {notice && (
          <p className="porto-notice glass">
            <LifeBuoy size={16} aria-hidden="true" /> {notice}
          </p>
        )}
      </div>

      <TouchControlsLayer
        visible={touch && hud.phase !== 'intro'}
        left={
          <VirtualJoystick
            key={riding ? 'ride' : 'drone'}
            horizontalOnly={riding}
            size={riding ? 104 : 112}
            label={riding ? 'Steer' : 'Look'}
            onChange={(x, y) => {
              const engine = engineRef.current;
              if (!engine) return;
              engine.controls.steer = x;
              engine.controls.pitch = riding ? 0 : y;
            }}
          />
        }
        right={
          <div className="porto-pad">
            <div className="porto-pad__row">
              <TouchActionButton label="Horn" icon={<Megaphone size={17} />} onPress={() => engineRef.current?.honk()} />
              <TouchActionButton label="Cam" icon={<Camera size={17} />} onPress={() => engineRef.current?.cycleCamera()} />
              <TouchActionButton
                label={riding ? 'Drone' : 'Ride'}
                icon={riding ? <Plane size={17} /> : <Bike size={17} />}
                active={!riding}
                onPress={() => engineRef.current?.toggleDrone()}
              />
            </div>
            <div className="porto-pad__row">
              <div className="porto-pad__stack">
                {riding ? (
                  <>
                    <TouchHoldButton
                      label="Boost"
                      size="sm"
                      variant="accent"
                      icon={<Zap size={15} />}
                      onChange={(pressed) => {
                        if (engineRef.current) engineRef.current.controls.boost = pressed;
                      }}
                    />
                    <TouchHoldButton
                      label="Brake"
                      size="sm"
                      variant="brake"
                      onChange={(pressed) => {
                        if (engineRef.current) engineRef.current.controls.brake = pressed ? 1 : 0;
                      }}
                    />
                  </>
                ) : (
                  <>
                    <TouchHoldButton
                      label="Up"
                      size="sm"
                      variant="accent"
                      onChange={(pressed) => {
                        if (engineRef.current) engineRef.current.controls.lift = pressed ? 1 : 0;
                      }}
                    />
                    <TouchHoldButton
                      label="Down"
                      size="sm"
                      variant="ghost"
                      onChange={(pressed) => {
                        if (engineRef.current) engineRef.current.controls.lift = pressed ? -1 : 0;
                      }}
                    />
                  </>
                )}
              </div>
              <TouchHoldButton
                label={riding ? 'Gas' : 'Fly'}
                size="lg"
                onChange={(pressed) => {
                  if (engineRef.current) engineRef.current.controls.throttle = pressed ? 1 : 0;
                }}
              />
            </div>
          </div>
        }
      />

      <TravelSheet
        open={mapOpen}
        hud={hud}
        onClose={() => showMap(false)}
        onTravel={(id) => {
          showMap(false);
          soundEngine.playUiTap();
          engineRef.current?.teleportToLandmark(id);
        }}
      />
    </GameStage>
  );
}

function DeliveryPill({
  hud,
  best,
  onStart,
  onStop,
}: {
  hud: PortoHudSnapshot;
  best: number | null;
  onStart: () => void;
  onStop: () => void;
}) {
  const { delivery } = hud;
  if (delivery.status === 'active' && delivery.targetId) {
    return (
      <div className="porto-delivery glass" data-live="">
        <span
          className="porto-delivery__arrow"
          style={{ transform: `rotate(${(((hud.targetBearing ?? 0) * 180) / Math.PI).toFixed(0)}deg)` }}
          aria-hidden="true"
        >
          <Navigation size={17} strokeWidth={2.4} fill="currentColor" />
        </span>
        <span className="porto-delivery__stop">
          <strong>{getLandmark(delivery.targetId).shortName}</strong>
          <small className="porto-num">
            {delivery.stopIndex + 1}/{delivery.totalStops} · {Math.round(hud.targetDistanceM ?? 0)} m
          </small>
        </span>
        <span className="porto-delivery__time porto-num">{formatTime(delivery.elapsedSec)}</span>
        <button
          type="button"
          className="porto-delivery__stop-btn"
          aria-label="Abandon delivery"
          onClick={(event) => {
            releaseFocus(event);
            onStop();
          }}
        >
          <X size={15} strokeWidth={2.6} />
        </button>
      </div>
    );
  }
  const done = delivery.status === 'complete';
  return (
    <button
      type="button"
      className="porto-delivery porto-delivery--start glass"
      data-done={done ? '' : undefined}
      onClick={(event) => {
        releaseFocus(event);
        onStart();
      }}
    >
      <NataIcon />
      <span className="porto-delivery__stop">
        <strong>{done ? (delivery.isNewBest ? 'New best time!' : 'Delivered warm') : 'Pastel de Nata Express'}</strong>
        <small className="porto-num">
          {done && delivery.lastTimeSec !== null
            ? `${formatTime(delivery.lastTimeSec)} · ride again`
            : best !== null
              ? `Best ${formatTime(best)}`
              : '4-stop sprint'}
        </small>
      </span>
      <Clock3 size={16} strokeWidth={2.3} aria-hidden="true" />
    </button>
  );
}

function NataIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" focusable="false" className="porto-nata">
      <path d="M3 11h20l-2.6 9.2a2.6 2.6 0 0 1-2.5 1.8H8.1a2.6 2.6 0 0 1-2.5-1.8Z" fill="#c9843a" />
      <path d="M7.5 12 9 22M13 12v10M18.5 12 17 22" stroke="#9c5f22" strokeWidth="1.1" fill="none" />
      <ellipse cx="13" cy="10.5" rx="10.5" ry="5.2" fill="#e3a552" />
      <ellipse cx="13" cy="10" rx="8.4" ry="3.9" fill="#ffd45e" />
      <ellipse cx="10.3" cy="9.3" rx="2" ry="1" fill="#8a4513" />
      <ellipse cx="15.6" cy="10.7" rx="1.7" ry="0.9" fill="#8a4513" />
      <ellipse cx="14.2" cy="8.3" rx="1" ry="0.5" fill="#8a4513" />
    </svg>
  );
}

function TravelSheet({
  open,
  hud,
  onClose,
  onTravel,
}: {
  open: boolean;
  hud: PortoHudSnapshot;
  onClose: () => void;
  onTravel: (id: PortoLandmarkId) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const place = (x: number, z: number): CSSProperties => {
    const [mx, mz] = toMap(x, z);
    return { left: `${(mx / MAP_WIDTH_M) * 100}%`, top: `${(mz / MAP_HEIGHT_M) * 100}%` };
  };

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
        if (!event.repeat && event.key.toLowerCase() === 'm') onClose();
      }}
      onKeyUp={(event) => event.stopPropagation()}
    >
      {open && (
        <div className="porto-sheet__panel">
          <header className="porto-sheet__head">
            <div>
              <p className="eyebrow">
                {hud.discovered.length} of {PORTO_LANDMARK_COUNT} discovered
              </p>
              <h2 id={titleId} className="porto-sheet__title">
                Where to?
              </h2>
            </div>
            <button type="button" className="icon-btn" aria-label="Close map" onClick={onClose}>
              <X size={18} strokeWidth={2.2} />
            </button>
          </header>
          <div className="porto-sheet__grid">
            <div className="porto-chart" style={{ aspectRatio: `${MAP_WIDTH_M} / ${MAP_HEIGHT_M}` }}>
              <CityChart />
              <span className="porto-chart__river" aria-hidden="true">
                Rio Douro
              </span>
              {PORTO_LANDMARKS.map((landmark, i) => (
                <button
                  key={landmark.id}
                  type="button"
                  className="porto-chart__pin"
                  tabIndex={-1}
                  data-found={hud.discovered.includes(landmark.id) ? '' : undefined}
                  style={place(landmark.x, landmark.z)}
                  aria-label={`Travel to ${landmark.name}`}
                  onClick={() => onTravel(landmark.id)}
                >
                  {i + 1}
                </button>
              ))}
              <span
                className="porto-chart__you"
                style={{ ...place(hud.x, hud.z), rotate: `${180 - (hud.heading * 180) / Math.PI}deg` }}
                aria-hidden="true"
              />
            </div>
            <ol className="porto-places">
              {PORTO_LANDMARKS.map((landmark, i) => {
                const isFound = hud.discovered.includes(landmark.id);
                return (
                  <li key={landmark.id}>
                    <button type="button" className="porto-place" data-found={isFound ? '' : undefined} onClick={() => onTravel(landmark.id)}>
                      <span className="porto-place__no porto-num">{isFound ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : i + 1}</span>
                      <span className="porto-place__text">
                        <strong>{landmark.name}</strong>
                        <small>{landmark.subtitle}</small>
                      </span>
                      <Navigation size={15} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </dialog>
  );
}

export default PortoGame;
