import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Camera,
  CloudLightning,
  RotateCcw,
  Settings,
  Sun,
  Sunset,
  Trophy,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../../shared/audio';
import { GameShell, GameStage, HudPill } from '../../shared/components/GameShell';
import {
  TouchActionButton,
  TouchControlsLayer,
  TouchHoldButton,
  VirtualJoystick,
} from '../../shared/components/TouchControls';
import { isTouchDevice } from '../../shared/quality';
import type { GameComponentProps } from '../../shared/types';
import { advice, controlsHelp, cueFor, firstSteps, headline, missed, type Cue } from './coaching';
import { NazareEngine, type NazareSession } from './NazareEngine';
import { scoreRide, type Scorecard } from './scorecard';
import type {
  NazareHudSnapshot,
  RideDirection,
  RideSummary,
  SurfCameraMode,
  SurfEvent,
  SwellPreset,
  WaveSide,
  WeatherMood,
} from './types';
import { SWELL_CONFIGS, SWELL_ORDER } from './waveMath';
import './nazare.css';

const WEATHER_ORDER: readonly WeatherMood[] = ['golden', 'storm', 'glassy'];
const CAMERA_ORDER_UI: readonly SurfCameraMode[] = ['chase', 'barrel', 'heli'];

const WEATHER: Record<WeatherMood, { label: string; next: WeatherMood }> = {
  golden: { label: 'Golden', next: 'storm' },
  storm: { label: 'Storm', next: 'glassy' },
  glassy: { label: 'Glassy', next: 'golden' },
};

const CAMERA_LABEL: Record<SurfCameraMode, string> = { chase: 'Chase', barrel: 'Barrel', heli: 'Heli' };

/** Seconds of game time before the scorecard comes up: it waits while the game does. */
const CARD_DELAY = { wipeout: 1.35, complete: 1.1 } as const;
/** A key pressed just as it all went wrong was meant for the ride, not for the next wave. */
const NEXT_WAVE_AFTER = 0.6;
/** How many waves come with the first steps on screen. */
const COACHED_WAVES = 3;
const MOMENT_MS = 1450;
const HOT_DROP = 0.7;
const MIN_BARREL_DISPLAY_SEC = 0.35;

const FIRST_FRAME: NazareHudSnapshot = {
  phase: 'tow',
  swell: 'nazare22',
  weather: 'golden',
  camera: 'chase',
  waveHeightM: 0,
  speedKmh: 0,
  score: 0,
  multiplier: 1,
  direction: 'right',
  towSweetSpot: 0,
  bar: { foamFrom: 0.5, foamTo: 0.5, leftBarrel: 0.4, rightBarrel: 0.5, barrelWidth: 0.1, surfer: 0.5 },
  inBarrel: false,
  grabbing: false,
  barrelDepth: 0,
  barrelRun: 0,
  danger: false,
  imminent: false,
  warning: null,
  phaseTime: 0,
  drive: 0,
  mist: 0,
  waveName: null,
};

interface Moment {
  id: number;
  text: string;
  bonus: number;
  tone: 'gold' | 'seafoam' | 'azure' | 'plain';
}

function describeMoment(event: SurfEvent): Omit<Moment, 'id'> | null {
  switch (event.type) {
    case 'release':
      return !event.auto && event.sweetSpot > 0.85 ? { text: 'Clean drop', bonus: 0, tone: 'gold' } : null;
    case 'bottomTurn':
      return { text: 'Bottom turn', bonus: event.bonus, tone: 'azure' };
    case 'snap':
      return { text: 'Off the lip', bonus: event.bonus, tone: 'azure' };
    case 'carve':
      return { text: 'Power carve', bonus: event.bonus, tone: 'azure' };
    case 'cutback':
      return { text: 'Cutback', bonus: event.bonus, tone: 'azure' };
    case 'roundhouse':
      return { text: 'Roundhouse', bonus: event.bonus, tone: 'gold' };
    case 'floater':
      return { text: 'Floater', bonus: event.bonus, tone: 'seafoam' };
    case 'air':
      return { text: 'Air', bonus: event.bonus, tone: 'gold' };
    case 'barrelExit':
      return { text: `${event.seconds.toFixed(1)}s barrel`, bonus: event.bonus, tone: 'gold' };
    case 'barrelLost':
      return { text: 'Barrel not made: come out ahead of the lip', bonus: 0, tone: 'plain' };
    case 'miss':
      return { text: missed(event), bonus: 0, tone: 'plain' };
    case 'barrelEnter':
    case 'wipeout':
    case 'complete':
      return null;
  }
}

const points = new Intl.NumberFormat('en-US');

export function NazareGame(props: GameComponentProps) {
  const { quality, progress, onUpdateProgress } = props;
  const touch = useMemo(() => isTouchDevice(), []);
  const viewRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<NazareEngine | null>(null);
  const sessionRef = useRef<NazareSession | null>(null);
  const pausedRef = useRef(false);
  /** The two reasons to stop the clock: somebody reading the help, and nobody looking. */
  const stopRef = useRef({ help: false, away: false });
  const releaseKeysRef = useRef<() => void>(() => undefined);
  const momentId = useRef(0);
  const lostAt = useRef(-Infinity);
  /** The size of the wave is the player's own choice from here on. */
  const choseSwell = useRef(false);
  const [hud, setHud] = useState<NazareHudSnapshot>(FIRST_FRAME);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [card, setCard] = useState<Scorecard | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  /** Back from another tab in the middle of a ride: it goes on when they say so. */
  const [waiting, setWaiting] = useState(false);
  const [compactViewport, setCompactViewport] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 760 : false));
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    const onResize = (): void => setCompactViewport(window.innerWidth <= 760);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const compact = touch || compactViewport;
  const controls = useMemo(() => controlsHelp(touch), [touch]);

  const latest = useRef({ progress, onUpdateProgress });
  useEffect(() => {
    latest.current = { progress, onUpdateProgress };
  });

  const stop = useCallback((why: Partial<{ help: boolean; away: boolean }>) => {
    Object.assign(stopRef.current, why);
    const paused = stopRef.current.help || stopRef.current.away;
    pausedRef.current = paused;
    if (paused) releaseKeysRef.current();
    const engine = engineRef.current;
    if (!engine) return;
    engine.setPaused(paused);
    if (paused) Object.assign(engine.controls, { steer: 0, trim: 0, pump: false });
  }, []);

  const carryOn = useCallback(() => {
    setWaiting(false);
    stop({ away: false });
  }, [stop]);

  /** Save the ride and make out the scorecard. */
  const finishRide = useCallback((summary: RideSummary) => {
    setCard(scoreRide(summary, latest.current.progress.nazare).card);
    latest.current.onUpdateProgress((prev) => ({ ...prev, nazare: scoreRide(summary, prev.nazare).progress }));
  }, []);

  useEffect(() => {
    const container = viewRef.current;
    if (!container) return;
    const engine = new NazareEngine({
      container,
      quality,
      session: sessionRef.current,
      swell: latest.current.progress.nazare.wavesRidden < COACHED_WAVES ? 'classic15' : 'nazare22',
      events: {
        onHud: setHud,
        onMoment: (event) => {
          const next = describeMoment(event);
          if (!next) return;
          // A barrel that did not count is news: a turn finished in the same breath does not talk over it.
          const now = performance.now();
          if (event.type === 'barrelLost') lostAt.current = now;
          else if (now - lostAt.current < 900 && next.tone !== 'gold') return;
          momentId.current += 1;
          setMoment({ ...next, id: momentId.current });
        },
        onRideEnd: finishRide,
        onContextLost: () => setGeneration((n) => n + 1),
      },
    });
    engineRef.current = engine;
    engine.setPaused(pausedRef.current);
    engine.start();
    return () => {
      sessionRef.current = engine.exportSession();
      engineRef.current = null;
      engine.dispose();
    };
  }, [quality, generation, finishRide]);

  useEffect(() => {
    if (!moment) return;
    const timer = window.setTimeout(() => setMoment(null), MOMENT_MS);
    return () => window.clearTimeout(timer);
  }, [moment]);

  const nextWave = useCallback(() => {
    soundEngine.unlock();
    setCard(null);
    setMoment(null);
    setDrawerOpen(false);
    const engine = engineRef.current;
    // Three waves to learn on, then the size this place is known for, unless they have chosen for themselves.
    if (engine && !choseSwell.current && engine.settings.swell === 'classic15' && latest.current.progress.nazare.wavesRidden >= COACHED_WAVES) {
      choseSwell.current = true;
      engine.setSwell('nazare22');
      momentId.current += 1;
      setMoment({ id: momentId.current, text: 'You are ready: 22 m', bonus: 0, tone: 'gold' });
      return;
    }
    engine?.nextWave();
  }, []);

  const dropIn = useCallback((direction: RideDirection = 0) => {
    soundEngine.unlock();
    setDrawerOpen(false);
    engineRef.current?.dropIn(direction);
  }, []);

  const pickSwell = useCallback((swell: SwellPreset) => {
    soundEngine.playUiTap();
    const engine = engineRef.current;
    choseSwell.current = true;
    if (!engine || engine.settings.swell === swell) return;
    setCard(null);
    engine.setSwell(swell);
  }, []);

  const cycleSwell = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = SWELL_ORDER[(SWELL_ORDER.indexOf(engine.settings.swell) + 1) % SWELL_ORDER.length];
    pickSwell(next ?? 'nazare22');
  }, [pickSwell]);

  const pickWeather = useCallback((weather: WeatherMood) => {
    soundEngine.playUiTap();
    engineRef.current?.setWeather(weather);
  }, []);

  const cycleWeather = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    pickWeather(WEATHER[engine.settings.weather].next);
  }, [pickWeather]);

  const pickCamera = useCallback((cam: SurfCameraMode) => {
    soundEngine.playUiTap();
    engineRef.current?.setCamera(cam);
  }, []);

  const cycleCamera = useCallback(() => {
    soundEngine.playUiTap();
    engineRef.current?.cycleCamera();
  }, []);

  useEffect(() => {
    const held = new Set<string>();
    const any = (...codes: string[]): number => (codes.some((code) => held.has(code)) ? 1 : 0);
    const sync = (): void => {
      const controls = engineRef.current?.controls;
      if (!controls) return;
      controls.steer = any('KeyD', 'ArrowRight') - any('KeyA', 'ArrowLeft');
      controls.trim = any('KeyW', 'ArrowUp') - any('KeyS', 'ArrowDown');
      controls.pump = any('ShiftLeft', 'ShiftRight') === 1;
    };
    const letGo = (): void => {
      if (held.size === 0) return;
      held.clear();
      sync();
    };
    releaseKeysRef.current = letGo;
    const onKeyDown = (event: KeyboardEvent): void => {
      const engine = engineRef.current;
      if (engine && stopRef.current.away && !stopRef.current.help && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
        carryOn();
        event.preventDefault();
        return;
      }
      if (!engine || pausedRef.current || event.ctrlKey || event.metaKey || event.altKey) return;
      const { target } = event;
      const onButton = target instanceof HTMLElement && target.closest('button, a, input, dialog') !== null;
      if (onButton && (event.code === 'Space' || event.code === 'Enter')) return;
      const first = !event.repeat;
      switch (event.code) {
        case 'KeyW':
        case 'ArrowUp':
          held.add(event.code);
          sync();
          if (first && engine.phase === 'tow') dropIn();
          break;
        case 'KeyA':
        case 'ArrowLeft':
        case 'KeyD':
        case 'ArrowRight':
        case 'KeyS':
        case 'ArrowDown':
        case 'ShiftLeft':
        case 'ShiftRight':
          held.add(event.code);
          sync();
          break;
        case 'Space':
          if (!first) break;
          if (engine.phase === 'tow') dropIn();
          else if ((engine.phase === 'wipeout' || engine.phase === 'complete') && engine.phaseTime > NEXT_WAVE_AFTER) nextWave();
          break;
        case 'KeyR':
          if (first) nextWave();
          break;
        case 'KeyC':
          if (first) cycleCamera();
          break;
        case 'Escape':
          if (first) setDrawerOpen(false);
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent): void => {
      if (held.delete(event.code)) sync();
    };
    const onVisibility = (): void => {
      if (document.hidden) {
        letGo();
        stop({ away: true });
        return;
      }
      const phase = engineRef.current?.phase;
      if (phase === 'drop' || phase === 'riding') setWaiting(true);
      else carryOn();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', letGo);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', letGo);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [carryOn, cycleCamera, dropIn, nextWave, stop]);

  const readHelp = useCallback((open: boolean) => stop({ help: open }), [stop]);

  const towing = hud.phase === 'tow';
  const riding = hud.phase === 'drop' || hud.phase === 'riding';
  const over = hud.phase === 'wipeout' || hud.phase === 'complete';
  const hot = hud.towSweetSpot > HOT_DROP;
  const showBarrelTimer = hud.inBarrel && hud.barrelRun >= MIN_BARREL_DISPLAY_SEC;
  const showCard = card !== null && over && hud.phaseTime >= CARD_DELAY[card.summary.outcome];
  const cue: Cue | null = riding && hud.warning ? cueFor(hud.warning, hud.direction, touch) : null;
  // The edge of the picture lights up for a wipeout that is about to happen, and never over the inside of the tube.
  const edge = cue?.from && hud.imminent && !hud.inBarrel ? cue.from : null;
  const coached = progress.nazare.wavesRidden < COACHED_WAVES && hud.phase === 'drop' && !cue;
  const showPocketCue = riding && (hud.danger || hud.inBarrel || hud.drive > 0.1 || hud.bar.foamTo - hud.bar.foamFrom > 0.04);
  const weatherIcon =
    hud.weather === 'golden' ? <Sunset size={13} /> : hud.weather === 'storm' ? <CloudLightning size={13} /> : <Sun size={13} />;

  return (
    <GameStage game="nazare" className={`nz${quality.tier === 'low' ? ' is-lowfx' : ''}${compact ? ' is-compact' : ''}`}>
      <div ref={viewRef} className="nz-view" />
      <div className="hud-vignette" aria-hidden="true" />
      <LensSpray depth={hud.barrelDepth} soaked={hud.phase === 'wipeout'} />
      <div className="nz-mist" style={{ opacity: hud.mist.toFixed(2) }} aria-hidden="true" />
      {edge && <div key={edge} className="nz-edge" data-from={edge} aria-hidden="true" />}

      <GameShell
        game="nazare"
        qualityTier={props.qualityTier}
        onChangeQuality={props.onChangeQuality}
        muted={props.muted}
        onToggleMute={props.onToggleMute}
        onGoHome={props.onGoHome}
        onSwitchGame={props.onSwitchGame}
        controls={controls}
        onHelpOpenChange={readHelp}
      >
        {!compact && (
          <>
            <HudPill icon={<Waves size={13} />} value={SWELL_CONFIGS[hud.swell].label} tone="default" onClick={cycleSwell} title="Change swell size" />
            <HudPill icon={weatherIcon} value={WEATHER[hud.weather].label} tone="default" onClick={cycleWeather} title="Change sky mood" />
            <HudPill icon={<Camera size={13} />} value={CAMERA_LABEL[hud.camera]} tone="default" onClick={cycleCamera} title="Change camera (C)" />
          </>
        )}
      </GameShell>

      {/* Compact single-corner broadcast telemetry — keeps >85% of the viewport pure ocean. */}
      <aside className="nz-telemetry" data-barrel={showBarrelTimer ? '' : undefined} aria-label="Ride telemetry">
        <div className="nz-telemetry__primary mono">
          <span>{hud.waveHeightM.toFixed(1)}m</span>
          <span className="nz-telemetry__dot" aria-hidden="true">·</span>
          <span>{Math.round(hud.speedKmh)} km/h</span>
          <span className="nz-telemetry__side" data-dir={hud.direction}>
            {hud.direction === 'left' ? '← L' : 'R →'}
          </span>
        </div>
        {(!towing || hud.score > 0) && (
          <div className="nz-telemetry__score mono">
            <span>{points.format(hud.score)}</span>
            {hud.multiplier > 1.08 && <span className="nz-telemetry__mult">×{hud.multiplier.toFixed(1)}</span>}
          </div>
        )}
      </aside>

      {/* Mobile / narrow viewport: single sleek gear button opening the settings drawer (zero second top bar!). */}
      {compact && (
        <div className="nz-gear-wrap">
          <button
            type="button"
            className="nz-gear-btn"
            aria-label="Wave & camera settings"
            aria-expanded={drawerOpen}
            onClick={() => {
              soundEngine.playUiTap();
              setDrawerOpen((open) => !open);
            }}
          >
            {drawerOpen ? <X size={16} /> : <Settings size={16} />}
          </button>
          {drawerOpen && (
            <div className="nz-drawer glass" role="region" aria-label="Nazaré settings">
              <div className="nz-drawer__group">
                <span className="nz-drawer__label">Swell</span>
                <div className="nz-drawer__row">
                  {SWELL_ORDER.map((preset) => (
                    <button key={preset} type="button" className="nz-chip" data-on={hud.swell === preset ? '' : undefined} onClick={() => pickSwell(preset)}>
                      {SWELL_CONFIGS[preset].label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="nz-drawer__group">
                <span className="nz-drawer__label">Sky</span>
                <div className="nz-drawer__row">
                  {WEATHER_ORDER.map((mood) => (
                    <button key={mood} type="button" className="nz-chip" data-on={hud.weather === mood ? '' : undefined} onClick={() => pickWeather(mood)}>
                      {WEATHER[mood].label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="nz-drawer__group">
                <span className="nz-drawer__label">Camera</span>
                <div className="nz-drawer__row">
                  {CAMERA_ORDER_UI.map((cam) => (
                    <button key={cam} type="button" className="nz-chip" data-on={hud.camera === cam ? '' : undefined} onClick={() => pickCamera(cam)}>
                      {CAMERA_LABEL[cam]}
                    </button>
                  ))}
                </div>
              </div>
              <button type="button" className="nz-drawer__new" onClick={nextWave}>
                <RotateCcw size={14} /> New Wave
              </button>
            </div>
          )}
        </div>
      )}

      {showBarrelTimer && (
        <div className="nz-tube" role="timer" aria-label="Time in the barrel">
          <span className="nz-tube__time mono">{hud.barrelRun.toFixed(1)}s</span>
          <span className="nz-tube__label">{hud.grabbing ? 'Tucked in' : 'In the Barrel'}</span>
        </div>
      )}

      {towing && hud.waveName && !moment && (
        <p key={hud.waveName} className="nz-wave">
          {hud.waveName}
        </p>
      )}

      {cue && (
        <p key={cue.text} className="nz-alert" data-tone={cue.tone} role="status">
          {cue.turn === 'left' && <ArrowLeft size={20} strokeWidth={2.8} aria-label="left" />}
          {cue.text}
          {cue.turn === 'right' && <ArrowRight size={20} strokeWidth={2.8} aria-label="right" />}
        </p>
      )}
      {towing && touch && !moment && progress.nazare.wavesRidden < COACHED_WAVES && (
        <p className="nz-alert" data-tone="hint">
          Push the stick ← or → to pick your side
        </p>
      )}
      {coached && (
        <p className="nz-alert" data-tone="hint">
          {firstSteps(hud.direction)}
        </p>
      )}

      {moment && !showBarrelTimer && !card && (
        <p key={moment.id} className="nz-moment" data-tone={moment.tone}>
          {moment.text}
          {moment.bonus > 0 && <span className="nz-moment__bonus mono">+{points.format(moment.bonus)}</span>}
        </p>
      )}

      {/* Desktop tow-in cue (mobile uses joystick + single thumb Drop In button — zero duplicate buttons!). */}
      {towing && !touch && (
        <div className="hud-bottom-center nz-deck">
          <DropPrompt aim={hud.direction} hot={hot} onDrop={dropIn} />
        </div>
      )}

      {/* Whisper-thin labeled pocket cue while riding. */}
      {showPocketCue && (
        <div className="hud-bottom-center nz-cue-wrap">
          <PocketCue hud={hud} />
        </div>
      )}

      {card && showCard && <WaveCard card={card} side={hud.direction} touch={touch} onNext={nextWave} />}

      {waiting && (
        <button type="button" className="nz-resume glass" onClick={carryOn}>
          <strong>Paused</strong>
          <span>{touch ? 'Tap to carry on' : 'Press any key to carry on'}</span>
        </button>
      )}

      <TouchControlsLayer
        visible={touch}
        left={
          over ? null : (
            <VirtualJoystick
              size={118}
              label={towing ? '← Side →' : 'Carve'}
              onChange={(x, y) => {
                const controls = engineRef.current?.controls;
                if (!controls) return;
                controls.steer = x;
                controls.trim = y;
              }}
            />
          )
        }
        right={
          <div className="nz-pad">
            <div className="nz-pad__row">
              <TouchActionButton label="Cam" icon={<Camera size={16} />} onPress={cycleCamera} />
            </div>
            {towing ? (
              <TouchHoldButton
                key="drop"
                label={hot ? 'Drop Now' : 'Drop In'}
                size="lg"
                variant="accent"
                icon={<ArrowDown size={20} strokeWidth={2.5} />}
                onChange={(pressed) => pressed && dropIn()}
              />
            ) : riding ? (
              <TouchHoldButton
                key="pump"
                label={hud.inBarrel ? 'Tuck In' : 'Pump'}
                size="lg"
                icon={<Zap size={18} strokeWidth={2.3} />}
                onChange={(pressed) => {
                  if (engineRef.current) engineRef.current.controls.pump = pressed;
                }}
              />
            ) : showCard ? (
              <TouchHoldButton key="next" label="Next Wave" size="lg" variant="accent" onChange={(pressed) => pressed && nextWave()} />
            ) : null}
          </div>
        }
      />
    </GameStage>
  );
}

interface DropPromptProps {
  aim: NazareHudSnapshot['direction'];
  hot: boolean;
  onDrop: (direction?: RideDirection) => void;
}

/** Calm, mature desktop tow-in release strip (zero neon blinking buttons). */
function DropPrompt({ aim, hot, onDrop }: DropPromptProps) {
  return (
    <div className="nz-drop" data-hot={hot ? '' : undefined}>
      <button type="button" className="nz-drop__side" data-on={aim === 'left' ? '' : undefined} aria-label="Drop in to the left" onClick={() => onDrop(-1)}>
        <ArrowLeft size={15} strokeWidth={2.4} aria-hidden="true" /> Left
      </button>
      <button type="button" className="nz-drop__go" onClick={() => onDrop()}>
        {hot ? 'Release Now' : 'Drop In'} <kbd className="kbd">Space</kbd>
      </button>
      <button type="button" className="nz-drop__side" data-on={aim === 'right' ? '' : undefined} aria-label="Drop in to the right" onClick={() => onDrop(1)}>
        Right <ArrowRight size={15} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </div>
  );
}

const percent = (value: number): string => `${(value * 100).toFixed(1)}%`;

/** Whisper-thin labeled pocket & pump indicator tucked discreetly along the bottom margin. */
function PocketCue({ hud }: { hud: NazareHudSnapshot }) {
  const { bar } = hud;
  const pocket = (from: number): CSSProperties => ({ left: percent(from), width: percent(bar.barrelWidth) });
  return (
    <div className="nz-cue" data-in={hud.inBarrel ? '' : undefined} data-danger={hud.danger ? '' : undefined}>
      <div className="nz-cue__labels mono">
        <span>LEFT</span>
        <span>{hud.inBarrel ? 'BARREL' : 'FOAM'}</span>
        <span>RIGHT</span>
      </div>
      <div className="nz-peak" role="img" aria-label="Position relative to peak whitewater and barrel pockets">
        <span className="nz-peak__pocket" data-side="left" style={pocket(bar.leftBarrel)} />
        <span className="nz-peak__pocket" data-side="right" style={pocket(bar.rightBarrel)} />
        <span className="nz-peak__foam" style={{ left: percent(bar.foamFrom), width: percent(bar.foamTo - bar.foamFrom) }} />
        <span className="nz-peak__rail" style={{ '--at': bar.surfer.toFixed(3) } as CSSProperties}>
          <span className="nz-peak__marker" />
        </span>
      </div>
      {hud.drive > 0.1 && (
        <div className="nz-cue__pump">
          <span className="nz-cue__pump-fill" style={{ '--drive': hud.drive.toFixed(2) } as CSSProperties} />
        </div>
      )}
    </div>
  );
}

/** Subtle cold Atlantic lens droplets while tucked under the lip or wiped out. */
function LensSpray({ depth, soaked }: { depth: number; soaked: boolean }) {
  return (
    <div
      className="nz-lens"
      data-soaked={soaked ? '' : undefined}
      style={{ opacity: soaked ? 0.92 : Math.min(depth * 0.95, 0.92) }}
      aria-hidden="true"
    />
  );
}

/** `side` is where the wall was in the picture, which is not where it was in the sea when the drone films it. */
function WaveCard({ card, side, touch, onNext }: { card: Scorecard; side: WaveSide; touch: boolean; onNext: () => void }) {
  const { summary } = card;
  const wiped = summary.outcome === 'wipeout';
  const record = card.bestScore ? 'Best score' : card.bestBarrel ? 'Longest barrel' : card.bestWave ? 'Biggest wave' : null;
  const barrelled = summary.bestBarrelSec > 0;
  return (
    <section className="nz-card glass" aria-label="Wave summary" aria-live="polite" data-outcome={summary.outcome} onClick={touch ? onNext : undefined}>
      <header className="nz-card__head">
        <div>
          <p className="eyebrow">{wiped ? 'Wipeout' : 'Praia do Norte'}</p>
          <h2 className="nz-card__title">{headline(summary)}</h2>
        </div>
        {record && (
          <span className="nz-card__record">
            <Trophy size={13} strokeWidth={2.5} aria-hidden="true" /> {record}
          </span>
        )}
      </header>
      <p className="nz-card__advice">{advice({ ...summary, side }, touch)}</p>
      <p className="nz-card__score" data-best={card.bestScore ? '' : undefined}>
        {points.format(summary.score)}
        <span>points</span>
      </p>
      <dl className="nz-card__grid">
        <Figure label="Wave" value={summary.peakWaveM.toFixed(1)} unit="m" best={card.bestWave} />
        <Figure label="Ride" value={summary.rideSec.toFixed(1)} unit="s" />
        <Figure label="Top speed" value={String(Math.round(summary.topSpeedKmh))} unit="km/h" />
        <Figure label="Barrel made" value={barrelled ? summary.bestBarrelSec.toFixed(1) : '—'} unit={barrelled ? 's' : undefined} best={card.bestBarrel} />
      </dl>
      {!touch && (
        <button type="button" className="btn btn--cta nz-card__next" onClick={onNext}>
          Next Wave <kbd className="kbd">Space</kbd>
        </button>
      )}
    </section>
  );
}

function Figure({ label, value, unit, best }: { label: string; value: string; unit?: string; best?: boolean }) {
  return (
    <div className="nz-figure" data-best={best ? '' : undefined}>
      <dt>{label}</dt>
      <dd className="mono">
        {value}
        {unit && <small>{unit}</small>}
      </dd>
    </div>
  );
}

export default NazareGame;
