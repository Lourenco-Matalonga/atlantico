import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, Camera, CloudLightning, RotateCcw, Sun, Sunset, Trophy, Waves, Zap } from 'lucide-react';
import { soundEngine } from '../../shared/audio';
import { GameShell, GameStage, HudPill, type ControlsHelp } from '../../shared/components/GameShell';
import {
  TouchActionButton,
  TouchControlsLayer,
  TouchHoldButton,
  VirtualJoystick,
} from '../../shared/components/TouchControls';
import { isTouchDevice } from '../../shared/quality';
import type { GameComponentProps } from '../../shared/types';
import { NazareEngine, type NazareSession } from './NazareEngine';
import type {
  NazareHudSnapshot,
  RideDirection,
  RideSummary,
  SurfCameraMode,
  SurfEvent,
  WeatherMood,
  WipeoutCause,
} from './types';
import { SWELL_CONFIGS, SWELL_ORDER } from './waveMath';
import './nazare.css';

const CONTROLS: ControlsHelp = {
  desktop: [
    { keys: ['A', 'D', '←', '→'], action: 'Turn left / right. On the rope: pick your wall' },
    { keys: ['Space', 'W'], action: 'Drop in' },
    { keys: ['W', '↑'], action: 'Lean forward: down the face, faster. On the lip: float it' },
    { keys: ['S', '↓'], action: 'Lean back: climb to the lip, stall for the barrel' },
    { keys: ['Shift'], action: 'Pump rail to rail for speed. Off the lip: air. In the barrel: grab the rail' },
    { keys: ['C'], action: 'Camera: chase, barrel, heli' },
    { keys: ['R'], action: 'Next wave' },
  ],
  mobile: [
    { keys: ['Left stick'], action: 'Left and right turn, up drops, down climbs' },
    { keys: ['Drop In'], action: 'Let go of the rope' },
    { keys: ['Pump'], action: 'Hold for speed. Off the lip: air. In the barrel: grab the rail' },
    { keys: ['Cam'], action: 'Change camera' },
    { keys: ['New'], action: 'Skip to the next wave' },
  ],
  tip: 'The peak breaks both ways: left runs at the lighthouse, right down the open wall. Turn hard at the bottom and the wave slings you back up. When the lip throws over you, you tuck by yourself.',
};

const WEATHER: Record<WeatherMood, { label: string; next: WeatherMood }> = {
  golden: { label: 'Golden', next: 'storm' },
  storm: { label: 'Storm', next: 'glassy' },
  glassy: { label: 'Glassy', next: 'golden' },
};

const CAMERA_LABEL: Record<SurfCameraMode, string> = { chase: 'Chase', barrel: 'Barrel', heli: 'Heli' };

const WIPEOUT_COPY: Record<WipeoutCause, string> = {
  whitewater: 'Caught by the whitewater',
  closeout: 'The tube closed on you',
};

/** Long enough to watch the splash, short enough to go straight again. */
const CARD_DELAY_MS = { wipeout: 1500, complete: 1100 } as const;
const MOMENT_MS = 1500;
/** Let go now and the drop lands right in the pocket. */
const HOT_DROP = 0.7;

const FIRST_FRAME: NazareHudSnapshot = {
  phase: 'tow',
  swell: 'nazare22',
  weather: 'golden',
  camera: 'chase',
  waveHeightM: 0,
  speedKmh: 0,
  score: 0,
  multiplier: 1,
  direction: 'peak',
  towSweetSpot: 0,
  bar: { foamFrom: 0.5, foamTo: 0.5, leftBarrel: 0.4, rightBarrel: 0.5, barrelWidth: 0.1, surfer: 0.5 },
  inBarrel: false,
  barrelDepth: 0,
  barrelRun: 0,
  danger: false,
  drive: 0,
  mist: 0,
  waveName: null,
};

interface Moment {
  id: number;
  text: string;
  bonus: number;
  tone: 'gold' | 'seafoam' | 'azure';
}

interface Scorecard {
  summary: RideSummary;
  bestScore: boolean;
  bestWave: boolean;
  bestBarrel: boolean;
}

function describeMoment(event: SurfEvent): Omit<Moment, 'id'> | null {
  switch (event.type) {
    case 'release':
      return !event.auto && event.sweetSpot > 0.85 ? { text: 'Perfect drop', bonus: 0, tone: 'gold' } : null;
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
  const releaseKeysRef = useRef<() => void>(() => undefined);
  const cardTimer = useRef<number | null>(null);
  const momentId = useRef(0);
  const [hud, setHud] = useState<NazareHudSnapshot>(FIRST_FRAME);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [card, setCard] = useState<Scorecard | null>(null);
  const [generation, setGeneration] = useState(0);

  // Latest props for engine callbacks without rebuilding the ocean.
  const latest = useRef({ progress, onUpdateProgress });
  useEffect(() => {
    latest.current = { progress, onUpdateProgress };
  });

  const dropCard = useCallback(() => {
    if (cardTimer.current !== null) window.clearTimeout(cardTimer.current);
    cardTimer.current = null;
    setCard(null);
  }, []);

  /** Save the ride and queue the scorecard. Runs once per wave. */
  const finishRide = useCallback((summary: RideSummary) => {
    const best = latest.current.progress.nazare;
    const roundedWave = Math.round(summary.peakWaveM * 10) / 10;
    const madeBarrel = summary.outcome === 'complete' || summary.cause !== 'closeout';
    const roundedBarrel =
      madeBarrel && summary.bestBarrelSec >= 0.5 ? Math.round(summary.bestBarrelSec * 10) / 10 : 0;
    const earnedWave = summary.outcome === 'complete' || summary.distanceM >= 35;
    const result: Scorecard = {
      summary,
      bestScore: summary.score > best.bestScore,
      bestWave: earnedWave && roundedWave > best.biggestWaveM,
      bestBarrel: roundedBarrel >= 0.5 && roundedBarrel > best.longestBarrelSec,
    };
    latest.current.onUpdateProgress((prev) => ({
      ...prev,
      nazare: {
        biggestWaveM: earnedWave ? Math.max(prev.nazare.biggestWaveM, roundedWave) : prev.nazare.biggestWaveM,
        bestScore: Math.max(prev.nazare.bestScore, summary.score),
        longestBarrelSec: Math.max(prev.nazare.longestBarrelSec, roundedBarrel),
        wavesRidden: prev.nazare.wavesRidden + 1,
      },
    }));
    if (cardTimer.current !== null) window.clearTimeout(cardTimer.current);
    cardTimer.current = window.setTimeout(() => setCard(result), CARD_DELAY_MS[summary.outcome]);
  }, []);

  // ---- engine lifecycle: rebuilt only when the graphics quality changes
  useEffect(() => {
    const container = viewRef.current;
    if (!container) return;
    const engine = new NazareEngine({
      container,
      quality,
      session: sessionRef.current,
      events: {
        onHud: setHud,
        onMoment: (event) => {
          const next = describeMoment(event);
          if (!next) return;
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

  useEffect(
    () => () => {
      if (cardTimer.current !== null) window.clearTimeout(cardTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!moment) return;
    const timer = window.setTimeout(() => setMoment(null), MOMENT_MS);
    return () => window.clearTimeout(timer);
  }, [moment]);

  // ---- actions
  const nextWave = useCallback(() => {
    soundEngine.unlock();
    dropCard();
    setMoment(null);
    engineRef.current?.nextWave();
  }, [dropCard]);

  const dropIn = useCallback((direction: RideDirection = 0) => {
    soundEngine.unlock();
    engineRef.current?.dropIn(direction);
  }, []);

  const cycleSwell = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundEngine.playUiTap();
    const next = SWELL_ORDER[(SWELL_ORDER.indexOf(engine.settings.swell) + 1) % SWELL_ORDER.length];
    dropCard();
    engine.setSwell(next ?? 'nazare22');
  }, [dropCard]);

  const cycleWeather = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundEngine.playUiTap();
    engine.setWeather(WEATHER[engine.settings.weather].next);
  }, []);

  const cycleCamera = useCallback(() => {
    soundEngine.playUiTap();
    engineRef.current?.cycleCamera();
  }, []);

  // ---- keyboard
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
      if (!engine || pausedRef.current || event.ctrlKey || event.metaKey || event.altKey) return;
      const { target } = event;
      const onButton = target instanceof HTMLElement && target.closest('button, a, input, dialog') !== null;
      // Keyboard users tabbing through the HUD keep normal Space / Enter behaviour.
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
          else if (engine.phase === 'wipeout' || engine.phase === 'complete') nextWave();
          break;
        case 'KeyR':
          if (first) nextWave();
          break;
        case 'KeyC':
          if (first) cycleCamera();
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
      if (document.hidden) letGo();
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
  }, [cycleCamera, dropIn, nextWave]);

  const setPaused = useCallback((paused: boolean) => {
    pausedRef.current = paused;
    if (paused) releaseKeysRef.current();
    const engine = engineRef.current;
    if (!engine) return;
    engine.setPaused(paused);
    if (paused) Object.assign(engine.controls, { steer: 0, trim: 0, pump: false });
  }, []);

  const towing = hud.phase === 'tow';
  const riding = hud.phase === 'drop' || hud.phase === 'riding';
  const over = hud.phase === 'wipeout' || hud.phase === 'complete';
  const hot = hud.towSweetSpot > HOT_DROP;
  const weatherIcon =
    hud.weather === 'golden' ? <Sunset size={14} /> : hud.weather === 'storm' ? <CloudLightning size={14} /> : <Sun size={14} />;

  return (
    <GameStage game="nazare" className={`nz${quality.tier === 'low' ? ' is-lowfx' : ''}`}>
      <div ref={viewRef} className="nz-view" />
      <div className="hud-vignette" aria-hidden="true" />
      <LensSpray depth={hud.barrelDepth} soaked={hud.phase === 'wipeout'} />
      <div className="nz-mist" style={{ opacity: hud.mist.toFixed(2) }} aria-hidden="true" />

      <GameShell
        game="nazare"
        qualityTier={props.qualityTier}
        onChangeQuality={props.onChangeQuality}
        muted={props.muted}
        onToggleMute={props.onToggleMute}
        onGoHome={props.onGoHome}
        onSwitchGame={props.onSwitchGame}
        controls={CONTROLS}
        onHelpOpenChange={setPaused}
      >
        <HudPill icon={<Waves size={14} />} label="Swell" value={SWELL_CONFIGS[hud.swell].label} tone="seafoam" onClick={cycleSwell} title="Change the swell (starts a new wave)" />
        <HudPill icon={weatherIcon} label="Sky" value={WEATHER[hud.weather].label} tone="gold" onClick={cycleWeather} title="Change the weather" />
        <HudPill icon={<Camera size={14} />} label="Cam" value={CAMERA_LABEL[hud.camera]} onClick={cycleCamera} title="Change camera (C)" />
      </GameShell>

      <div className="hud-top-center nz-strip" data-barrel={hud.inBarrel ? '' : undefined}>
        <Stat label="Wave" value={hud.waveHeightM.toFixed(1)} unit="m" />
        <Stat label="Speed" value={String(Math.round(hud.speedKmh))} unit="km/h" />
        <DirectionBadge direction={hud.direction} />
        <Stat label={hud.multiplier > 1.05 ? `Score ×${hud.multiplier.toFixed(1)}` : 'Score'} value={points.format(hud.score)} />
      </div>

      {hud.inBarrel && (
        <div className="nz-tube" role="timer" aria-label="Time in the barrel">
          <span className="nz-tube__time mono">{hud.barrelRun.toFixed(1)}</span>
          <span className="nz-tube__label">Barrel</span>
        </div>
      )}

      {towing && hud.waveName && !moment && (
        <p key={hud.waveName} className="nz-wave">
          {hud.waveName}
        </p>
      )}

      {moment && !hud.inBarrel && !card && (
        <p key={moment.id} className="nz-moment" data-tone={moment.tone}>
          {moment.text}
          {moment.bonus > 0 && <span className="nz-moment__bonus mono">+{points.format(moment.bonus)}</span>}
        </p>
      )}

      {!over && (
        <div className="hud-bottom-center nz-deck">
          {towing && <DropPrompt aim={hud.direction} hot={hot} touch={touch} onDrop={dropIn} />}
          <PeakBar hud={hud} />
        </div>
      )}

      {card && over && <WaveCard card={card} touch={touch} onNext={nextWave} />}

      <TouchControlsLayer
        visible={touch}
        left={
          over ? null : (
            <VirtualJoystick
              size={128}
              label="Carve"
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
              <TouchActionButton label="Cam" icon={<Camera size={17} />} onPress={cycleCamera} />
              <TouchActionButton label="New" icon={<RotateCcw size={17} />} onPress={nextWave} />
            </div>
            {towing ? (
              <TouchHoldButton
                key="drop"
                label={hud.towSweetSpot > 0.7 ? 'Drop Now' : 'Drop In'}
                size="lg"
                variant="accent"
                icon={<ArrowDown size={20} strokeWidth={2.6} />}
                onChange={(pressed) => pressed && dropIn()}
              />
            ) : riding ? (
              <TouchHoldButton
                key="pump"
                label={hud.inBarrel ? 'Grab Rail' : 'Pump'}
                size="lg"
                icon={<Zap size={18} strokeWidth={2.4} />}
                onChange={(pressed) => {
                  if (engineRef.current) engineRef.current.controls.pump = pressed;
                }}
              />
            ) : (
              <TouchHoldButton key="next" label="Next Wave" size="lg" variant="accent" onChange={(pressed) => pressed && nextWave()} />
            )}
          </div>
        }
      />
    </GameStage>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="hud-stat nz-stat">
      <span className="hud-stat__label">{label}</span>
      <span className="hud-stat__value">
        {value}
        {unit && <span className="hud-stat__unit">{unit}</span>}
      </span>
    </div>
  );
}

function DirectionBadge({ direction }: { direction: NazareHudSnapshot['direction'] }) {
  return (
    <div className="nz-dir" data-direction={direction}>
      {direction === 'left' && <ArrowLeft size={15} strokeWidth={3} aria-hidden="true" />}
      <span>{direction}</span>
      {direction === 'right' && <ArrowRight size={15} strokeWidth={3} aria-hidden="true" />}
    </div>
  );
}

interface DropPromptProps {
  aim: NazareHudSnapshot['direction'];
  hot: boolean;
  touch: boolean;
  onDrop: (direction?: RideDirection) => void;
}

/** Pick a wall, let go. Either side is also a one-tap drop; on touch the thumb button is the middle one. */
function DropPrompt({ aim, hot, touch, onDrop }: DropPromptProps) {
  return (
    <div className="nz-drop" data-hot={hot ? '' : undefined}>
      <button type="button" className="nz-drop__side" data-on={aim === 'left' ? '' : undefined} aria-label="Drop in to the left" onClick={() => onDrop(-1)}>
        <ArrowLeft size={18} strokeWidth={2.8} aria-hidden="true" /> Left
      </button>
      {touch ? (
        <span className="nz-drop__or" aria-hidden="true">or</span>
      ) : (
        <button type="button" className="nz-drop__go" onClick={() => onDrop()}>
          Drop In <kbd className="kbd">Space</kbd>
        </button>
      )}
      <button type="button" className="nz-drop__side" data-on={aim === 'right' ? '' : undefined} aria-label="Drop in to the right" onClick={() => onDrop(1)}>
        Right <ArrowRight size={18} strokeWidth={2.8} aria-hidden="true" />
      </button>
    </div>
  );
}

const percent = (value: number): string => `${(value * 100).toFixed(1)}%`;

/** The A-frame from above: whitewater spreading from the peak, a barrel pocket on each side, and you. */
function PeakBar({ hud }: { hud: NazareHudSnapshot }) {
  const { bar } = hud;
  const pocket = (from: number): CSSProperties => ({ left: percent(from), width: percent(bar.barrelWidth) });
  return (
    <div className="nz-peak" data-in={hud.inBarrel ? '' : undefined} data-danger={hud.danger ? '' : undefined} role="img" aria-label="Your place on the wave: whitewater in the middle, a barrel on each side">
      <span className="nz-peak__pocket" data-side="left" style={pocket(bar.leftBarrel)} />
      <span className="nz-peak__pocket" data-side="right" style={pocket(bar.rightBarrel)} />
      <span className="nz-peak__foam" style={{ left: percent(bar.foamFrom), width: percent(bar.foamTo - bar.foamFrom) }} />
      <span className="nz-peak__rail" style={{ '--at': bar.surfer.toFixed(3) } as CSSProperties}>
        <span className="nz-peak__marker" />
      </span>
      {/* Fills as the pumps link up: the one thing you can feel but not see on the wave. */}
      <span className="nz-peak__drive" data-on={hud.drive > 0.08 ? '' : undefined} style={{ '--drive': hud.drive.toFixed(2) } as CSSProperties} />
    </div>
  );
}

/** Droplets and a wet edge on the glass while the lip is overhead. */
function LensSpray({ depth, soaked }: { depth: number; soaked: boolean }) {
  return (
    <div
      className="nz-lens"
      data-soaked={soaked ? '' : undefined}
      style={{ opacity: soaked ? 1 : Math.min(depth * 1.1, 1) }}
      aria-hidden="true"
    />
  );
}

function WaveCard({ card, touch, onNext }: { card: Scorecard; touch: boolean; onNext: () => void }) {
  const { summary } = card;
  const wiped = summary.outcome === 'wipeout';
  const title = wiped && summary.cause ? WIPEOUT_COPY[summary.cause] : summary.exit === 'kickout' ? 'Clean kick-out' : 'You made the wave';
  const anyRecord = card.bestScore || card.bestWave || card.bestBarrel;
  return (
    <section className="nz-card glass" aria-label="Wave summary" aria-live="polite" data-outcome={summary.outcome} onClick={touch ? onNext : undefined}>
      <header className="nz-card__head">
        <div>
          <p className="eyebrow">{wiped ? 'Wipeout' : 'Praia do Norte'}</p>
          <h2 className="nz-card__title">{title}</h2>
        </div>
        {anyRecord && (
          <span className="nz-card__record">
            <Trophy size={13} strokeWidth={2.6} aria-hidden="true" /> New record
          </span>
        )}
      </header>
      <p className="nz-card__score" data-best={card.bestScore ? '' : undefined}>
        {points.format(summary.score)}
        <span>points</span>
      </p>
      <dl className="nz-card__grid">
        <Figure label="Peak wave" value={summary.peakWaveM.toFixed(1)} unit="m" best={card.bestWave} />
        <Figure label="Direction" value={summary.side === 'left' ? '← Left' : 'Right →'} />
        <Figure label="Top speed" value={String(Math.round(summary.topSpeedKmh))} unit="km/h" />
        <Figure label="Best barrel" value={summary.bestBarrelSec.toFixed(1)} unit="s" best={card.bestBarrel} />
      </dl>
      {/* On touch the thumb button already says Next Wave; anywhere on the card works too. */}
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
