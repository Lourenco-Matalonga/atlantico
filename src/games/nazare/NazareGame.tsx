import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Camera, CloudLightning, Droplets, Hand, RotateCcw, Sun, Sunset, Trophy, Waves } from 'lucide-react';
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
import { NazareEngine, POCKET_BAR, type NazareSession } from './NazareEngine';
import type {
  NazareHudSnapshot,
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
    { keys: ['Space'], action: 'Release the rope / tow the next wave' },
    { keys: ['A', 'D', '←', '→'], action: 'Carve down / up the face' },
    { keys: ['W', '↑'], action: 'Lean in: drop and race ahead' },
    { keys: ['S', '↓'], action: 'Stall: climb and let the lip catch up' },
    { keys: ['Shift'], action: 'Tuck in the barrel, pump on the face' },
    { keys: ['C'], action: 'Camera: chase, barrel, heli' },
    { keys: ['R'], action: 'Next wave, right now' },
  ],
  mobile: [
    { keys: ['RELEASE'], action: 'Let go of the rope' },
    { keys: ['Left stick'], action: 'Carve, drop (up) and stall (down)' },
    { keys: ['TUCK'], action: 'Hold inside the barrel or to pump' },
    { keys: ['Cam'], action: 'Change camera' },
    { keys: ['New'], action: 'Skip to the next wave' },
  ],
  tip: 'Release in the green. Stall until the lip throws over you, hold tuck, then lean forward to shoot out before it closes.',
};

const WEATHER: Record<WeatherMood, { label: string; next: WeatherMood }> = {
  golden: { label: 'Golden', next: 'storm' },
  storm: { label: 'Storm', next: 'glassy' },
  glassy: { label: 'Glassy', next: 'golden' },
};

const CAMERA_LABEL: Record<SurfCameraMode, string> = { chase: 'Chase', barrel: 'Barrel', heli: 'Heli' };

const WIPEOUT_COPY: Record<WipeoutCause, { title: string; tip: string }> = {
  whitewater: { title: 'Caught by the whitewater', tip: 'Turn back up the face before the flats: steep water is fast water.' },
  closeout: { title: 'The tube closed on you', tip: 'Three to six seconds is plenty. Lean forward and drive out while you can see daylight.' },
  lip: { title: 'The lip landed on you', tip: 'Hold tuck the moment the roof comes over.' },
  pearl: { title: 'Nose under at the bottom', tip: 'Ease off the forward lean before you reach the trough.' },
};

/** Long enough to watch the splash, short enough to go straight again. */
const CARD_DELAY_MS = { wipeout: 1500, complete: 1100 } as const;
const MOMENT_MS = 1500;
const COACHED_WAVES = 3;

const FIRST_FRAME: NazareHudSnapshot = {
  phase: 'tow',
  swell: 'nazare22',
  weather: 'golden',
  camera: 'chase',
  waveHeightM: 0,
  speedKmh: 0,
  score: 0,
  multiplier: 1,
  towSweetSpot: 0,
  pocketPosition: 1,
  barrelStart: 0.1,
  barrelEnd: 0.35,
  faceProgress: 1,
  inBarrel: false,
  barrelDepth: 0,
  barrelRun: 0,
  barrelTime: 0,
  needsTuck: false,
  closing: false,
  summary: null,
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
    case 'release': {
      if (event.auto) return { text: 'Rope let go', bonus: 0, tone: 'azure' };
      if (event.sweetSpot > 0.85) return { text: 'Perfect release', bonus: 0, tone: 'gold' };
      return { text: event.sweetSpot > 0.45 ? 'Clean release' : 'You’re on your own', bonus: 0, tone: 'azure' };
    }
    case 'bottomTurn':
      return { text: 'Bottom turn', bonus: event.bonus, tone: 'azure' };
    case 'snap':
      return { text: 'Off the lip', bonus: event.bonus, tone: 'azure' };
    case 'barrelExit':
      return { text: `${event.seconds.toFixed(1)}s barrel, clean out`, bonus: event.bonus, tone: 'gold' };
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
    const roundedBarrel = summary.bestBarrelSec >= 0.5 ? Math.round(summary.bestBarrelSec * 10) / 10 : 0;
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
  }, [quality, finishRide]);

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

  const release = useCallback(() => {
    soundEngine.unlock();
    engineRef.current?.releaseRope();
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
        case 'KeyA':
        case 'ArrowLeft':
        case 'KeyD':
        case 'ArrowRight':
        case 'KeyW':
        case 'ArrowUp':
        case 'KeyS':
        case 'ArrowDown':
        case 'ShiftLeft':
        case 'ShiftRight':
          held.add(event.code);
          sync();
          break;
        case 'Space':
          if (!first) break;
          if (engine.phase === 'tow') release();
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
  }, [cycleCamera, nextWave, release]);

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
  const coaching = !touch && riding && !hud.needsTuck && !hud.inBarrel && progress.nazare.wavesRidden < COACHED_WAVES;
  const weatherIcon =
    hud.weather === 'golden' ? <Sunset size={14} /> : hud.weather === 'storm' ? <CloudLightning size={14} /> : <Sun size={14} />;

  return (
    <GameStage game="nazare" className={`nz${quality.tier === 'low' ? ' is-lowfx' : ''}`}>
      <div ref={viewRef} className="nz-view" />
      <div className="hud-vignette" aria-hidden="true" />
      <LensSpray depth={hud.barrelDepth} soaked={hud.phase === 'wipeout'} />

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

      <div className="hud-top-left nz-stats">
        <Stat label="Wave" value={hud.waveHeightM.toFixed(1)} unit="m" />
        <Stat label="Speed" value={String(Math.round(hud.speedKmh))} unit="km/h" />
      </div>
      <div className="hud-top-right nz-stats nz-stats--right">
        <Stat label={hud.multiplier > 1.05 ? `Score ×${hud.multiplier.toFixed(1)}` : 'Score'} value={points.format(hud.score)} />
        <div className="nz-barrel" data-live={hud.inBarrel ? '' : undefined}>
          <Stat label="Barrel" value={(hud.inBarrel ? hud.barrelRun : hud.barrelTime).toFixed(1)} unit="s" />
        </div>
      </div>

      {hud.inBarrel && (
        <div className="nz-tube" style={{ '--depth': hud.barrelDepth.toFixed(2) } as CSSProperties}>
          <span className="nz-tube__title">In the barrel</span>
          <span className="nz-tube__time mono">{hud.barrelRun.toFixed(1)}s</span>
        </div>
      )}

      {moment && !hud.inBarrel && !card && (
        <p key={moment.id} className="nz-moment" data-tone={moment.tone}>
          {moment.text}
          {moment.bonus > 0 && <span className="nz-moment__bonus mono">+{points.format(moment.bonus)}</span>}
        </p>
      )}

      {!over && (
        <div className="hud-bottom-center nz-deck">
          {towing && (
            <button type="button" className="nz-release" data-hot={hud.towSweetSpot > 0.7 ? '' : undefined} onClick={release}>
              <span className="nz-release__label">{hud.towSweetSpot > 0.7 ? 'Release now' : 'Release rope'}</span>
              {!touch && <kbd className="kbd">Space</kbd>}
            </button>
          )}
          {hud.needsTuck && (
            <p className="nz-warning" role="status">
              Tuck! {!touch && <kbd className="kbd">Shift</kbd>}
            </p>
          )}
          {hud.closing && !hud.needsTuck && (
            <p className="nz-warning" role="status">
              Drive out! {touch ? <span aria-hidden="true">↑</span> : <kbd className="kbd">W</kbd>}
            </p>
          )}
          {coaching && (
            <p className="nz-coach">
              <kbd className="kbd">S</kbd> stall for the barrel <kbd className="kbd">Shift</kbd> tuck <kbd className="kbd">W</kbd> race ahead
            </p>
          )}
          <PocketBar hud={hud} />
        </div>
      )}

      {card && over && <WaveCard card={card} touch={touch} onNext={nextWave} />}

      <TouchControlsLayer
        visible={touch && !card}
        left={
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
        }
        right={
          <div className="nz-pad">
            <div className="nz-pad__row">
              <TouchActionButton label="Cam" icon={<Camera size={17} />} onPress={cycleCamera} />
              <TouchActionButton label="New" icon={<RotateCcw size={17} />} onPress={nextWave} />
            </div>
            {towing ? (
              <TouchHoldButton key="release" label="Release" size="lg" variant="accent" icon={<Hand size={18} />} onChange={(pressed) => pressed && release()} />
            ) : riding ? (
              <TouchHoldButton
                key="tuck"
                label="Tuck"
                sublabel="Pump"
                size="lg"
                onChange={(pressed) => {
                  if (engineRef.current) engineRef.current.controls.pump = pressed;
                }}
              />
            ) : (
              <TouchHoldButton key="next" label="Next" sublabel="wave" size="lg" variant="accent" onChange={(pressed) => pressed && nextWave()} />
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

const SWEET_FROM = (22 - POCKET_BAR.from) / (POCKET_BAR.to - POCKET_BAR.from);
const SWEET_TO = (38 - POCKET_BAR.from) / (POCKET_BAR.to - POCKET_BAR.from);

/** Where you are between the avalanche and the open shoulder. */
function PocketBar({ hud }: { hud: NazareHudSnapshot }) {
  const towing = hud.phase === 'tow';
  const from = towing ? SWEET_FROM : hud.barrelStart;
  const to = towing ? SWEET_TO : hud.barrelEnd;
  const danger = !towing && hud.pocketPosition < 0.1;
  const style = {
    '--zone-from': `${(from * 100).toFixed(1)}%`,
    '--zone-size': `${((to - from) * 100).toFixed(1)}%`,
    '--at': hud.pocketPosition.toFixed(3),
  } as CSSProperties;
  return (
    <div
      className="nz-pocket"
      data-tow={towing ? '' : undefined}
      data-in={hud.inBarrel || (towing && hud.towSweetSpot > 0.7) ? '' : undefined}
      data-danger={danger ? '' : undefined}
      style={style}
      role="img"
      aria-label={towing ? 'Release timing: let go inside the marked zone' : 'Position on the wave: whitewater, barrel, shoulder'}
    >
      <div className="nz-pocket__track">
        <span className="nz-pocket__foam" />
        <span className="nz-pocket__zone" />
        <span className="nz-pocket__rail">
          <span className="nz-pocket__marker" />
        </span>
      </div>
      <div className="nz-pocket__legend" aria-hidden="true">
        <span>Foam</span>
        <span className="nz-pocket__name">{towing ? 'Release here' : 'Barrel'}</span>
        <span>Shoulder</span>
      </div>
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
  const copy = wiped && summary.cause ? WIPEOUT_COPY[summary.cause] : null;
  const title = copy?.title ?? (summary.exit === 'kickout' ? 'Clean kick-out' : 'You made the wave');
  const anyRecord = card.bestScore || card.bestWave || card.bestBarrel;
  return (
    <section className="nz-card glass" aria-label="Wave summary" aria-live="polite" data-outcome={summary.outcome}>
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
        <Figure label="Top speed" value={String(Math.round(summary.topSpeedKmh))} unit="km/h" />
        <Figure label="Best barrel" value={summary.bestBarrelSec.toFixed(1)} unit="s" best={card.bestBarrel} />
        <Figure label="Distance" value={points.format(Math.round(summary.distanceM))} unit="m" />
      </dl>
      {copy && (
        <p className="nz-card__tip">
          <Droplets size={15} strokeWidth={2.2} aria-hidden="true" />
          {copy.tip}
        </p>
      )}
      <button type="button" className="btn btn--cta nz-card__next" onClick={onNext}>
        Tow next wave
        {!touch && <kbd className="kbd">Space</kbd>}
      </button>
    </section>
  );
}

function Figure({ label, value, unit, best }: { label: string; value: string; unit: string; best?: boolean }) {
  return (
    <div className="nz-figure" data-best={best ? '' : undefined}>
      <dt>{label}</dt>
      <dd className="mono">
        {value}
        <small>{unit}</small>
      </dd>
    </div>
  );
}

export default NazareGame;
