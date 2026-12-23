import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { ArrowUp, Camera, CarFront, Crosshair, DoorOpen, Focus, Info, KeyRound, LifeBuoy, MapPin, Megaphone, Moon, MoonStar, Plane, RotateCw, Shirt, Smartphone, Sun, Sunset, Zap } from 'lucide-react';
import { soundEngine } from '../../shared/audio';
import { GameShell, GameStage, HudPill, type ControlsHelp } from '../../shared/components/GameShell';
import {
  TouchActionButton,
  TouchControlsLayer,
  TouchHoldButton,
  VirtualJoystick,
} from '../../shared/components/TouchControls';
import { isTouchDevice } from '../../shared/quality';
import { PORTO_LANDMARK_COUNT, type GameComponentProps } from '../../shared/types';
import { CitySheet, type CityTab } from './CitySheet';
import { PortoEngine, type PortoControls, type PortoNotice, type PortoSession } from './PortoEngine';
import { Minimap } from './Minimap';
import { GEAR_ICONS, GearBar, PhoneMenu, Prompts, Sights, StatusCorner, Telemetry, type PhoneItem } from './SandboxHud';
import { WardrobePanel } from './WardrobePanel';
import { GEAR, getGear } from './combat';
import { restoreDiscoveries } from './landmarks';
import { streetEntries, type SearchEntry } from './streetSearch';
import type { LightingMood, Look, PortoHudSnapshot, RideCamera, VehicleId } from './types';
import { restoreLook } from './wardrobe';
import './porto.css';

const CONTROLS: ControlsHelp = {
  desktop: [
    { keys: ['W', 'A', 'S', 'D'], action: 'Drive, or walk where you look' },
    { keys: ['Shift'], action: 'Boost / sprint (watch your breath)' },
    { keys: ['Space'], action: 'Jump on foot, hop on two wheels, handbrake in cars: hold it into a corner to drift' },
    { keys: ['E'], action: 'Get in, steal or get out (at speed: bail out)' },
    { keys: ['G'], action: 'Crack a vault on foot at its floor mark, or rob an armored van' },
    { keys: ['Right click', 'Z'], action: 'Aim over the shoulder' },
    { keys: ['X', 'J', 'Click'], action: 'Fire' },
    { keys: ['R'], action: 'Reload' },
    { keys: ['1', '2', '3', '4'], action: 'Pick gear (Q for the next one)' },
    { keys: ['P'], action: 'Phone: everything below, one tap each' },
    { keys: ['M'], action: 'Map: find any street, places & fast travel' },
    { keys: ['V'], action: 'Garage: call any vehicle' },
    { keys: ['C'], action: 'Camera: chase, first person, wide' },
    { keys: ['O'], action: 'Wardrobe' },
    { keys: ['T'], action: 'Time of day' },
    { keys: ['F'], action: 'Drone on / off (Q / E turn, scroll zooms)' },
    { keys: ['H', 'B'], action: 'Horn, back onto the nearest street' },
    { keys: ['Drag'], action: 'Look around' },
  ],
  mobile: [
    { keys: ['Left stick'], action: 'Steer, or walk where you look' },
    { keys: ['GAS', 'BRAKE'], action: 'Drive, slow down, reverse' },
    { keys: ['Boost', 'Sprint'], action: 'Hold for extra speed' },
    { keys: ['Drift'], action: 'Hold the handbrake into a corner' },
    { keys: ['Exit', 'Enter', 'Steal'], action: 'Get out, or into the nearest vehicle' },
    { keys: ['Aim', 'Fire', 'Load'], action: 'Over the shoulder, shoot, reload; Gear switches weapon' },
    { keys: ['Rob'], action: 'Tap the golden pill at a vault’s floor mark or beside an armored van' },
    { keys: ['Drone'], action: 'Fly: drag, pinch, tilt with two fingers, then Drop Here' },
    { keys: ['Phone'], action: 'Map, garage, camera, wardrobe and time of day, from the top bar' },
  ],
  tip: 'Loot is hot until you lose the police: break their line of sight and stay out of it, or change outfit where they cannot see you. Get busted and it is gone.',
};

const MOODS: Record<LightingMood, { label: string; next: LightingMood }> = {
  golden: { label: 'Golden hour', next: 'noon' },
  noon: { label: 'Noon', next: 'dusk' },
  dusk: { label: 'Dusk', next: 'night' },
  night: { label: 'Night', next: 'golden' },
};

const CAMERAS: Record<RideCamera, string> = { chase: 'Chase', fpv: 'First person', wide: 'Wide' };

const FIRST_FRAME: PortoHudSnapshot = {
  phase: 'intro',
  camera: 'chase',
  mood: 'golden',
  status: 'loading',
  speedKmh: 0,
  elevationM: 0,
  district: 'Ribeira',
  street: null,
  boosting: false,
  discovered: [],
  mode: 'drive',
  vehicle: 'scooter',
  cashEur: 0,
  hotEur: 0,
  stars: 0,
  sighted: false,
  escape: 0,
  pinned: 0,
  gear: 'unarmed',
  rounds: 0,
  magazine: 0,
  reloading: 0,
  aiming: false,
  bloom: 0,
  health: 100,
  armor: 0,
  stamina: 1,
  carHealth: 1,
  enter: null,
  rob: null,
};

const NOTICE_MS = 2400;
/** Matches the breakpoint in porto.css where the wardrobe moves from the side to the bottom. */
const BOTTOM_PANEL = '(max-width: 620px) and (orientation: portrait)';

/** How much of the screen the wardrobe covers, so the character can stand beside it. */
function wardrobeShare(): { right: number; bottom: number } {
  if (window.matchMedia(BOTTOM_PANEL).matches) return { right: 0, bottom: 0.56 };
  return { right: Math.min(400 / window.innerWidth, 0.5), bottom: 0 };
}

type Overlay = 'help' | 'city' | 'wardrobe';

/** A clicked button must not keep focus, or the next Space press re-triggers it. */
function releaseFocus(event: ReactMouseEvent<HTMLElement>): void {
  if (event.detail > 0) event.currentTarget.blur();
}

export function PortoGame(props: GameComponentProps) {
  const { quality, progress, onUpdateProgress } = props;
  const touch = useMemo(() => isTouchDevice(), []);
  const viewRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PortoEngine | null>(null);
  const sessionRef = useRef<PortoSession | null>(null);
  const [hud, setHud] = useState<PortoHudSnapshot>(FIRST_FRAME);
  const [cityTab, setCityTab] = useState<CityTab | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [look, setLook] = useState<Look>(() => restoreLook(progress.porto));
  const [notice, setNotice] = useState<(PortoNotice & { id: number }) | null>(null);
  /** Bumped when the browser drops the WebGL context, to rebuild the city in place. */
  const [generation, setGeneration] = useState(0);
  const pauses = useRef(new Set<Overlay>());
  const phoneOpenRef = useRef(false);
  useEffect(() => {
    phoneOpenRef.current = phoneOpen;
  }, [phoneOpen]);
  const releaseKeysRef = useRef<() => void>(() => undefined);

  // Latest props for engine callbacks without rebuilding the city.
  const latest = useRef({ progress, onUpdateProgress, look });
  useEffect(() => {
    latest.current = { progress, onUpdateProgress, look };
  });

  // ---- engine lifecycle: rebuilt only for a quality change or a lost GPU context ----
  useEffect(() => {
    const container = viewRef.current;
    if (!container) return;
    const engine = new PortoEngine({
      container,
      quality,
      discovered: restoreDiscoveries(latest.current.progress.porto.discoveredLandmarks),
      look: latest.current.look,
      cashEur: latest.current.progress.porto.cashEur,
      session: sessionRef.current,
      events: {
        onHud: setHud,
        onDiscover: (id) =>
          latest.current.onUpdateProgress((prev) => ({
            ...prev,
            porto: { ...prev.porto, discoveredLandmarks: [...restoreDiscoveries(prev.porto.discoveredLandmarks), id] },
          })),
        onDistance: (km) =>
          latest.current.onUpdateProgress((prev) => ({
            ...prev,
            porto: { ...prev.porto, totalDistanceKm: prev.porto.totalDistanceKm + km },
          })),
        onCash: (cashEur) => latest.current.onUpdateProgress((prev) => ({ ...prev, porto: { ...prev.porto, cashEur } })),
        onNotice: (next) => setNotice((last) => ({ ...next, id: (last?.id ?? 0) + 1 })),
        onContextLost: () => setGeneration((n) => n + 1),
      },
    });
    engineRef.current = engine;
    engine.setPaused(pauses.current.size > 0);
    engine.start();
    return () => {
      sessionRef.current = engine.exportSession();
      engineRef.current = null;
      engine.dispose();
    };
  }, [quality, generation]);

  useEffect(() => {
    soundEngine.startPortoAmbience();
    const flush = (): void => engineRef.current?.flushProgress();
    const onVisibility = (): void => {
      if (document.hidden) flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const setPause = useCallback((reason: Overlay, on: boolean) => {
    if (on) pauses.current.add(reason);
    else pauses.current.delete(reason);
    const paused = pauses.current.size > 0;
    if (paused) releaseKeysRef.current();
    engineRef.current?.setPaused(paused);
  }, []);

  const showCity = useCallback(
    (tab: CityTab | null) => {
      if (tab) soundEngine.playUiTap();
      setCityTab(tab);
      setPause('city', tab !== null);
    },
    [setPause],
  );

  const showWardrobe = useCallback(
    (open: boolean) => {
      if (open) soundEngine.playUiTap();
      setWardrobeOpen(open);
      setPause('wardrobe', open);
      engineRef.current?.setFitting(open ? wardrobeShare() : null);
    },
    [setPause],
  );

  const wear = useCallback((next: Look) => {
    const { look: worn } = latest.current;
    // Dragging through the colour picker reports dozens of colours; only pieces tap.
    if (next.outfit !== worn.outfit || next.headgear !== worn.headgear) soundEngine.playUiTap();
    setLook(next);
    engineRef.current?.wear(next);
    latest.current.onUpdateProgress((prev) => ({ ...prev, porto: { ...prev.porto, ...next } }));
  }, []);

  const dropIn = useCallback(() => {
    soundEngine.unlock();
    engineRef.current?.dropIn();
  }, []);

  const summon = useCallback(
    (id: VehicleId) => {
      showCity(null);
      soundEngine.unlock();
      engineRef.current?.summon(id);
    },
    [showCity],
  );

  const cycleMood = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundEngine.playUiTap();
    engine.setMood(MOODS[engine.exportSession().mood].next);
  }, []);

  const nearby = useCallback((): SearchEntry[] => streetEntries(engineRef.current?.streetNames() ?? []), []);
  const readRadar = useCallback((rangeM: number) => engineRef.current?.radar(rangeM) ?? null, []);
  const togglePhone = useCallback(() => {
    soundEngine.playUiTap();
    setPhoneOpen((open) => !open);
  }, []);

  // ---- keyboard -------------------------------------------------------------------
  useEffect(() => {
    const held = new Set<string>();
    const any = (...codes: string[]): number => (codes.some((code) => held.has(code)) ? 1 : 0);
    const sync = (): void => {
      const engine = engineRef.current;
      if (!engine) return;
      const c = engine.controls;
      c.throttle = any('KeyW', 'ArrowUp');
      c.brake = any('KeyS', 'ArrowDown');
      c.steer = any('KeyD', 'ArrowRight') - any('KeyA', 'ArrowLeft');
      c.boost = any('ShiftLeft', 'ShiftRight') === 1;
      c.handbrake = any('Space') === 1;
      c.fire = any('KeyX', 'KeyJ') === 1;
      c.turn = any('KeyE') - any('KeyQ');
    };
    const release = (): void => {
      held.clear();
      sync();
    };
    releaseKeysRef.current = release;
    const onKeyDown = (event: KeyboardEvent): void => {
      const engine = engineRef.current;
      if (!engine || event.ctrlKey || event.metaKey || event.altKey) return;
      if (pauses.current.size > 0) return;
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
        case 'KeyX':
        case 'KeyJ':
          break;
        case 'KeyQ':
          if (first && phase === 'ride') engine.cycleGear();
          break;
        case 'Digit1':
        case 'Digit2':
        case 'Digit3':
        case 'Digit4':
          if (first) engine.selectGear(GEAR[Number(event.code.slice(-1)) - 1]!.id);
          break;
        case 'KeyG':
          if (first) engine.rob();
          break;
        case 'KeyO':
        case 'KeyU':
          if (first) showWardrobe(true);
          break;
        case 'KeyV':
          if (first) showCity('vehicles');
          break;
        case 'KeyP':
        case 'Tab':
          if (first) togglePhone();
          break;
        case 'KeyZ':
          if (first) engine.toggleAim();
          break;
        case 'Enter':
          if (first && phase !== 'ride') dropIn();
          break;
        case 'Space':
          if (phase === 'intro' && first) dropIn();
          else if (first) engine.jump();
          break;
        case 'KeyH':
          if (first) engine.honk();
          break;
        case 'KeyE':
          if (first) engine.toggleVehicle();
          break;
        case 'KeyC':
          if (first) engine.cycleCamera();
          break;
        case 'KeyF':
          if (first) engine.toggleDrone();
          break;
        case 'KeyM':
          if (first) showCity('places');
          break;
        case 'KeyT':
          if (first) cycleMood();
          break;
        case 'KeyR':
          if (first) engine.reload();
          break;
        case 'KeyB':
          if (first) engine.recover();
          break;
        case 'Escape':
          if (!phoneOpenRef.current) handled = false;
          else setPhoneOpen(false);
          break;
        default:
          handled = false;
      }
      if (!handled) return;
      event.preventDefault();
      if (pauses.current.size > 0) return;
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
  }, [cycleMood, dropIn, showCity, showWardrobe, togglePhone]);

  const found = hud.discovered.length;
  const riding = hud.phase === 'ride';
  const flying = hud.phase === 'drone';
  const moodIcon = hud.mood === 'golden' ? <Sunset size={20} /> : hud.mood === 'noon' ? <Sun size={20} /> : hud.mood === 'dusk' ? <Moon size={20} /> : <MoonStar size={20} />;
  const cameraLabel = flying ? 'Drone' : CAMERAS[hud.camera];
  const apps: PhoneItem[] = [
    { id: 'map', icon: <MapPin size={20} />, label: 'Map', value: `${found}/${PORTO_LANDMARK_COUNT}`, hotkey: 'M', onPick: () => showCity('places') },
    { id: 'garage', icon: <CarFront size={20} />, label: 'Garage', hotkey: 'V', onPick: () => showCity('vehicles') },
    { id: 'camera', icon: <Camera size={20} />, label: 'Camera', value: cameraLabel, hotkey: 'C', onPick: () => engineRef.current?.cycleCamera(), cycles: true },
    { id: 'wardrobe', icon: <Shirt size={20} />, label: 'Wardrobe', hotkey: 'O', onPick: () => showWardrobe(true) },
    { id: 'time', icon: moodIcon, label: 'Time', value: MOODS[hud.mood].label, hotkey: 'T', onPick: cycleMood, cycles: true },
    { id: 'rescue', icon: <LifeBuoy size={20} />, label: 'Unstick', hotkey: 'B', onPick: () => engineRef.current?.recover() },
  ];

  const onFoot = hud.mode === 'foot';
  const GearIcon = GEAR_ICONS[hud.gear];
  const set = (controls: Partial<PortoControls>): void => {
    if (engineRef.current) Object.assign(engineRef.current.controls, controls);
  };
  const enterOrExit = (): void => engineRef.current?.toggleVehicle();
  const prompts = <Prompts hud={hud} notice={notice} keys={!touch} onEnter={enterOrExit} onRob={() => engineRef.current?.rob()} />;

  return (
    <GameStage game="porto" className="porto">
      <div ref={viewRef} className="porto-view" data-phase={hud.phase} />
      <Credits />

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
        <HudPill
          icon={<Smartphone size={14} />}
          label="Phone"
          value={
            // Remounting on a new count replays the pulse: the only sign of a discovery.
            <span key={found} className="porto-count" data-pulse={found > 0 && riding ? '' : undefined}>
              {found}/{PORTO_LANDMARK_COUNT}
            </span>
          }
          tone="azure"
          onClick={togglePhone}
          title="Phone: map, garage, camera, wardrobe, time of day (P)"
        />
      </GameShell>

      {hud.phase === 'intro' && (
        <section className="porto-intro" aria-label="Scooter Porto">
          {hud.status === 'offline' && (
            <p className="porto-intro__note glass" role="status">
              Can’t reach the map of Porto. Check your connection; it will load as soon as you’re back online.
            </p>
          )}
          <button type="button" className="btn btn--primary porto-cta" onClick={dropIn}>
            <KeyRound size={19} strokeWidth={2.4} aria-hidden="true" />
            Drop Into Porto
          </button>
        </section>
      )}

      <PhoneMenu open={phoneOpen && hud.phase !== 'intro'} items={apps} keys={!touch} onClose={() => setPhoneOpen(false)} />

      {riding && (
        <>
          <div className="porto-corner" data-wanted={hud.stars > 0 ? '' : undefined}>
            <Minimap read={readRadar} label={`Map around you, ${hud.street ?? hud.district}`} />
            <Telemetry hud={hud} />
          </div>
          <StatusCorner hud={hud}>{touch && prompts}</StatusCorner>
          <Sights hud={hud} />
          {!touch && (
            <div className="porto-action">
              {prompts}
              <GearBar gear={hud.gear} onSelect={(id) => engineRef.current?.selectGear(id)} />
            </div>
          )}
        </>
      )}

      {flying && (
        <>
          <span className="porto-crosshair" aria-hidden="true" />
          <div className="porto-drone">
            <button
              type="button"
              className="btn btn--primary porto-cta"
              onClick={(event) => {
                releaseFocus(event);
                dropIn();
              }}
            >
              <MapPin size={18} strokeWidth={2.4} aria-hidden="true" />
              Drop Here
            </button>
            {!touch && <p className="porto-drone__hint">Drag to move · right-drag to turn and tilt · scroll to zoom · WASD to fly</p>}
          </div>
        </>
      )}

      <TouchControlsLayer
        visible={touch && riding}
        left={
          onFoot ? (
            <VirtualJoystick key="move" size={116} label="Move" onChange={(x, y) => set({ steer: x, throttle: Math.max(0, y), brake: Math.max(0, -y) })} />
          ) : (
            <VirtualJoystick key="steer" horizontalOnly size={104} label="Steer" onChange={(x) => set({ steer: x })} />
          )
        }
        right={
          <div className="porto-pad">
            <div className="porto-pad__tools">
              {onFoot ? (
                <TouchActionButton label={hud.enter?.steal ? 'Steal' : 'Enter'} icon={<KeyRound size={16} />} active={hud.enter !== null} onPress={enterOrExit} />
              ) : (
                <TouchActionButton label="Exit" icon={<DoorOpen size={16} />} onPress={enterOrExit} />
              )}
              <TouchActionButton label={getGear(hud.gear).short} icon={<GearIcon size={16} />} onPress={() => engineRef.current?.cycleGear()} />
              <TouchActionButton label="Drone" icon={<Plane size={16} />} onPress={() => engineRef.current?.toggleDrone()} />
              {onFoot ? (
                <>
                  <TouchActionButton label="Aim" icon={<Focus size={16} />} active={hud.aiming} onPress={() => engineRef.current?.toggleAim()} />
                  <TouchActionButton label="Load" icon={<RotateCw size={16} />} active={hud.reloading > 0} onPress={() => engineRef.current?.reload()} />
                </>
              ) : (
                <>
                  <TouchActionButton label="Horn" icon={<Megaphone size={16} />} onPress={() => engineRef.current?.honk()} />
                  <TouchHoldButton label="Drift" size="sm" variant="ghost" onChange={(handbrake) => set({ handbrake })} />
                </>
              )}
              <TouchHoldButton label="Fire" size="sm" variant="ghost" icon={<Crosshair size={16} />} onChange={(fire) => set({ fire })} />
            </div>
            {onFoot ? (
              <div key="foot" className="porto-pad__row">
                <TouchHoldButton label="Sprint" size="sm" variant="accent" icon={<Zap size={15} />} onChange={(boost) => set({ boost })} />
                <TouchHoldButton label="Jump" size="lg" icon={<ArrowUp size={18} />} onChange={(pressed) => pressed && engineRef.current?.jump()} />
              </div>
            ) : (
              <div key="drive" className="porto-pad__row">
                <div className="porto-pad__stack">
                  <TouchHoldButton label="Boost" size="sm" variant="accent" icon={<Zap size={15} />} onChange={(boost) => set({ boost })} />
                  <TouchHoldButton label="Brake" size="sm" variant="brake" onChange={(pressed) => set({ brake: pressed ? 1 : 0 })} />
                </div>
                <TouchHoldButton label="Gas" size="lg" onChange={(pressed) => set({ throttle: pressed ? 1 : 0 })} />
              </div>
            )}
          </div>
        }
      />

      <CitySheet
        tab={cityTab}
        discovered={hud.discovered}
        driving={hud.vehicle}
        touch={touch}
        nearby={nearby}
        onTab={showCity}
        onClose={() => showCity(null)}
        onTravel={(id) => {
          showCity(null);
          soundEngine.unlock();
          soundEngine.playUiTap();
          engineRef.current?.travelTo(id);
        }}
        onFind={({ at, place, name }) => {
          showCity(null);
          soundEngine.unlock();
          soundEngine.playUiTap();
          if (place) engineRef.current?.travelTo(place);
          // "Rua das Flores 123" is on Rua das Flores.
          else engineRef.current?.travelToPoint(at, name.replace(/[\s,]+\d+\s*\w?$/, ''));
        }}
        onSummon={summon}
      />
      <WardrobePanel open={wardrobeOpen} look={look} stars={hud.stars} onChange={wear} onClose={() => showWardrobe(false)} />
    </GameStage>
  );
}

/** Who made the map: always readable on a desktop, one tap away on a phone. */
function Credits() {
  return (
    <details className="porto-credits">
      <summary aria-label="Map credits">
        <Info size={13} strokeWidth={2.4} aria-hidden="true" />
      </summary>
      <p>
        ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap contributors
        </a>{' '}
        ·{' '}
        <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
          OpenFreeMap
        </a>{' '}
        ·{' '}
        <a href="https://www.openmaptiles.org" target="_blank" rel="noreferrer">
          OpenMapTiles
        </a>{' '}
        ·{' '}
        <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">
          Mapzen terrain
        </a>
      </p>
    </details>
  );
}

export default PortoGame;
