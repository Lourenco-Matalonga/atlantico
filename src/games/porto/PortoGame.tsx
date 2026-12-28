import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Camera, CarFront, Flag, Info, KeyRound, LifeBuoy, MapPin, Megaphone, Moon, MoonStar, Plane, Search, Shirt, Smartphone, Sun, Sunset, Wrench } from 'lucide-react';
import { soundEngine } from '../../shared/audio';
import { GameShell, GameStage, HudPill, type ControlsHelp } from '../../shared/components/GameShell';
import { isTouchDevice } from '../../shared/quality';
import { PORTO_LANDMARK_COUNT, type GameComponentProps } from '../../shared/types';
import { CitySheet, type CityTab } from './CitySheet';
import { ArrivalPlate, HintLine, JobLine, MapNote, VerdictScreen } from './Guidance';
import { PortoEngine, type PortoArrival, type PortoControls, type PortoNotice, type PortoSession, type PortoVerdict } from './PortoEngine';
import { Minimap } from './Minimap';
import { DistrictBanner, RaceTower } from './RaceHud';
import { GEAR_ICONS, GearBar, Notice, PhoneMenu, Prompts, Sights, StatusCorner, Telemetry, type PhoneItem } from './SandboxHud';
import { TouchPad } from './TouchPad';
import { WardrobePanel } from './WardrobePanel';
import { GEAR, getGear } from './combat';
import { contextActions, type ContextId } from './contextActions';
import { restoreHoldings, type Holdings } from './economy';
import { HintDesk, type Hint } from './hints';
import { restoreDiscoveries } from './landmarks';
import { streetEntries, type SearchEntry, type SearchHit } from './streetSearch';
import type { LightingMood, Look, PortoHudSnapshot, RideCamera, VehicleId } from './types';
import { restoreLook } from './wardrobe';
import { loadWorkshop, type Workshop } from './workshop';
import './porto.css';

const CONTROLS: ControlsHelp = {
  desktop: [
    { keys: ['W', 'A', 'S', 'D'], action: 'Drive, or walk where you look' },
    { keys: ['Shift'], action: 'Boost / sprint (watch your breath)' },
    { keys: ['Space'], action: 'Jump on foot, hop on two wheels, handbrake in cars: hold it into a corner to drift' },
    { keys: ['E'], action: 'Get in, steal or get out (at speed: bail out)' },
    { keys: ['G'], action: 'Crack a vault on foot at its floor mark, or rob an armored van' },
    { keys: ['Y'], action: 'Yes to an offer: this is my street, buy the garage, mend the car' },
    { keys: ['Right click', 'Z'], action: 'Aim over the shoulder' },
    { keys: ['X', 'J', 'Click'], action: 'Fire' },
    { keys: ['R'], action: 'Reload' },
    { keys: ['1', '2', '3', '4'], action: 'Pick gear (Q for the next one)' },
    { keys: ['P'], action: 'Phone: everything below, one tap each' },
    { keys: ['M'], action: 'Map: find any street and house, sights, fast travel' },
    { keys: ['V'], action: 'Garage: call, buy or mend a vehicle' },
    { keys: ['N'], action: 'Workshop: tune and respray your own vehicle, armour and ammunition' },
    { keys: ['L'], action: 'Races: three street courses against the clock (or stop on a grid and press Y)' },
    { keys: ['C'], action: 'Camera: chase, first person, wide' },
    { keys: ['O'], action: 'Wardrobe and body armour' },
    { keys: ['T'], action: 'Time of day' },
    { keys: ['F'], action: 'Drone on / off (Q / E turn, scroll zooms)' },
    { keys: ['H', 'B'], action: 'Horn, back onto the nearest street' },
    { keys: ['Drag'], action: 'Look around' },
  ],
  mobile: [
    { keys: ['Left stick'], action: 'Steer; on foot, walk where you look, and run when pushed all the way' },
    { keys: ['Gas'], action: 'Hold to go, slide up to boost' },
    { keys: ['Brake'], action: 'Hold to slow down and reverse, slide up to drift (cars) or hop (two wheels)' },
    { keys: ['The round button'], action: 'Whatever can be done right here: get in, steal, crack, get out, mend' },
    { keys: ['More'], action: 'Map, garage, wardrobe, gear, camera, drone, horn, sound and picture' },
    { keys: ['Aim', 'Fire'], action: 'There once you have picked gear' },
    { keys: ['Drag'], action: 'Look around. In the drone: pinch, and tilt with two fingers' },
  ],
  tip: 'Loot is hot until you lose the police: break their line of sight, leave the circle they are searching, or change outfit where they cannot see you. Get caught and it is gone.',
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
  held: false,
  veiled: true,
  boosting: false,
  discovered: [],
  mode: 'drive',
  vehicle: 'scooter',
  cashEur: 0,
  hotEur: 0,
  stars: 0,
  sighted: false,
  called: false,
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
  job: null,
  deliveries: 0,
  repairEur: 0,
  deal: null,
  race: null,
  ownsRide: true,
};

const NOTICE_MS = 2600;
/** As long as its animation. */
const VERDICT_MS = 3400;
/** The plate with the street's name stays this long, and takes this long to go. */
const PLATE_MS = 4400;
const PLATE_FADE_MS = 500;
const HINT_TICK_S = 0.2;
/** Matches the breakpoint in porto.css where the wardrobe moves from the side to the bottom. */
const BOTTOM_PANEL = '(max-width: 620px) and (orientation: portrait)';

/** How much of the screen the wardrobe covers, so the character can stand beside it. */
function wardrobeShare(): { right: number; bottom: number } {
  if (window.matchMedia(BOTTOM_PANEL).matches) return { right: 0, bottom: 0.56 };
  return { right: Math.min(400 / window.innerWidth, 0.5), bottom: 0 };
}

type Overlay = 'help' | 'city' | 'wardrobe';

/** The street an address is on, so that the player is put down on that one and no other. Null for a square or a shop. */
function streetOf({ name, street }: SearchHit): string | null {
  if (street) return name;
  // The geocoder writes "Rua das Flores 123".
  const bare = name.replace(/[\s,]+\d+\s*\w?$/, '');
  return bare === name ? null : bare;
}

/** What the plate says: the street, and under it where that is and which door. */
function cardFor({ name, detail, house }: SearchHit): PortoArrival {
  if (!house) return { title: name, detail };
  return { title: name, detail: house.known === 'no' ? `${detail} · no. ${house.number} isn’t on the map` : `No. ${house.number} · ${detail}` };
}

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
  /** In front of the mirror: what is being tried on, and may not be paid for. */
  const [trying, setTrying] = useState<Look | null>(null);
  const [holdings, setHoldings] = useState<Holdings>(() => {
    const { vehicles, triedVehicles, outfits, home, garage, totalDistanceKm, cashEur, discoveredLandmarks } = progress.porto;
    const returning = totalDistanceKm > 0 || cashEur > 0 || discoveredLandmarks.length > 0;
    return restoreHoldings({ vehicles, tried: triedVehicles, outfits, home, garage }, restoreLook(progress.porto).outfit, returning);
  });
  const [workshop, setWorkshop] = useState<Workshop>(loadWorkshop);
  const [arrival, setArrival] = useState<{ card: PortoArrival; id: number; leaving: boolean } | null>(null);
  const [verdict, setVerdict] = useState<{ card: PortoVerdict; id: number } | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);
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
  const latest = useRef({ progress, onUpdateProgress, look, trying, holdings, hud });
  useEffect(() => {
    latest.current = { progress, onUpdateProgress, look, trying, holdings, hud };
  });
  const keepHoldings = useCallback((next: Holdings) => {
    setHoldings(next);
    latest.current.onUpdateProgress((prev) => ({
      ...prev,
      porto: { ...prev.porto, vehicles: [...next.vehicles], triedVehicles: [...next.tried], outfits: [...next.outfits], home: next.home && { ...next.home, at: [...next.home.at] }, garage: next.garage },
    }));
  }, []);
  // A save from before clothes had a price is settled once, so that a new player's is never mistaken for one later.
  useEffect(() => {
    if (latest.current.progress.porto.outfits === null) keepHoldings(latest.current.holdings);
  }, [keepHoldings]);

  const hints = useRef<HintDesk | null>(null);
  const learnt = useCallback((ids: readonly string[]) => {
    if (ids.length > 0) latest.current.onUpdateProgress((prev) => ({ ...prev, porto: { ...prev.porto, hints: [...new Set([...prev.porto.hints, ...ids])] } }));
  }, []);
  useEffect(() => {
    hints.current ??= new HintDesk(latest.current.progress.porto.hints);
    const timer = window.setInterval(() => {
      if (pauses.current.size > 0 || !hints.current) return;
      const next = hints.current.step(HINT_TICK_S, latest.current.hud);
      setHint(next.hint);
      learnt(next.learnt);
    }, HINT_TICK_S * 1000);
    return () => window.clearInterval(timer);
  }, [learnt]);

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
      holdings: latest.current.holdings,
      deliveries: latest.current.progress.porto.deliveries,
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
        onArrive: (card) => setArrival((last) => ({ card, id: (last?.id ?? 0) + 1, leaving: false })),
        onVerdict: (card) => setVerdict((last) => ({ card, id: (last?.id ?? 0) + 1 })),
        onHoldings: keepHoldings,
        onWorkshop: setWorkshop,
        onDeliveries: (deliveries) => latest.current.onUpdateProgress((prev) => ({ ...prev, porto: { ...prev.porto, deliveries } })),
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
  }, [quality, generation, keepHoldings]);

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

  useEffect(() => {
    if (!verdict) return;
    const timer = window.setTimeout(() => setVerdict(null), VERDICT_MS);
    return () => window.clearTimeout(timer);
  }, [verdict]);

  useEffect(() => {
    if (!arrival) return;
    const timer = window.setTimeout(() => setArrival(arrival.leaving ? null : { ...arrival, leaving: true }), arrival.leaving ? PLATE_FADE_MS : PLATE_MS);
    return () => window.clearTimeout(timer);
  }, [arrival]);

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

  /** Out of the fitting room in what is paid for; what is not stays on its hanger. */
  const wear = useCallback(() => {
    const { look: worn, trying: tried, holdings: owned } = latest.current;
    const next = !tried ? worn : owned.outfits.includes(tried.outfit) ? tried : { ...worn, headgear: tried.headgear };
    setTrying(null);
    setLook(next);
    engineRef.current?.wear(next);
    latest.current.onUpdateProgress((prev) => ({ ...prev, porto: { ...prev.porto, ...next } }));
  }, []);

  const showWardrobe = useCallback(
    (open: boolean) => {
      if (open) soundEngine.playUiTap();
      else wear();
      setWardrobeOpen(open);
      setPause('wardrobe', open);
      engineRef.current?.setFitting(open ? wardrobeShare() : null);
    },
    [setPause, wear],
  );

  const tryOn = useCallback((next: Look) => {
    const before = latest.current.trying ?? latest.current.look;
    // Dragging through the colour picker reports dozens of colours; only pieces tap.
    if (next.outfit !== before.outfit || next.headgear !== before.headgear) soundEngine.playUiTap();
    setTrying(next);
    engineRef.current?.tryOn(next);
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

  /** Shut the sheet and go. */
  const leaveFor = (go: () => void): void => {
    showCity(null);
    soundEngine.unlock();
    soundEngine.playUiTap();
    go();
  };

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
        case 'KeyY':
          if (first) engine.takeDeal();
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
        case 'KeyN':
          if (first) showCity('workshop');
          break;
        case 'KeyL':
          if (first) showCity('races');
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
  const GearIcon = GEAR_ICONS[hud.gear];
  // A phone has no keys: what a keyboard has a key for is in here too.
  const thumbs: PhoneItem[] = [
    { id: 'gear', icon: <GearIcon size={20} />, label: 'Gear', value: getGear(hud.gear).short, hotkey: 'Q', onPick: () => engineRef.current?.cycleGear(), cycles: true },
    { id: 'drone', icon: <Plane size={20} />, label: 'Drone', hotkey: 'F', onPick: () => engineRef.current?.toggleDrone() },
    { id: 'horn', icon: <Megaphone size={20} />, label: 'Horn', hotkey: 'H', onPick: () => engineRef.current?.honk(), cycles: true },
  ];
  const apps: PhoneItem[] = [
    { id: 'map', icon: <MapPin size={20} />, label: 'Map', value: `${found}/${PORTO_LANDMARK_COUNT}`, hotkey: 'M', onPick: () => showCity('places') },
    { id: 'garage', icon: <CarFront size={20} />, label: 'Garage', hotkey: 'V', onPick: () => showCity('vehicles') },
    { id: 'workshop', icon: <Wrench size={20} />, label: 'Workshop', hotkey: 'N', onPick: () => showCity('workshop') },
    { id: 'races', icon: <Flag size={20} />, label: 'Races', value: hud.race ? 'On' : undefined, hotkey: 'L', onPick: () => showCity('races') },
    { id: 'camera', icon: <Camera size={20} />, label: 'Camera', value: cameraLabel, hotkey: 'C', onPick: () => engineRef.current?.cycleCamera(), cycles: true },
    { id: 'wardrobe', icon: <Shirt size={20} />, label: 'Wardrobe', hotkey: 'O', onPick: () => showWardrobe(true) },
    { id: 'time', icon: moodIcon, label: 'Time', value: MOODS[hud.mood].label, hotkey: 'T', onPick: cycleMood, cycles: true },
    { id: 'rescue', icon: <LifeBuoy size={20} />, label: 'Unstick', hotkey: 'B', onPick: () => engineRef.current?.recover() },
    ...(touch && !flying ? thumbs : []),
  ];

  const set = (controls: Partial<PortoControls>): void => {
    if (engineRef.current) Object.assign(engineRef.current.controls, controls);
  };
  const actions = contextActions(hud);
  const act = (id: ContextId): void => {
    const engine = engineRef.current;
    if (!engine) return;
    if (id === 'rob') engine.rob();
    else if (id === 'deal') engine.takeDeal();
    else if (id === 'reload') engine.reload();
    else engine.toggleVehicle();
  };
  const openMap = (): void => showCity('places');

  return (
    <GameStage game="porto" className="porto">
      <div ref={viewRef} className="porto-view" data-phase={hud.phase} data-thumbs={touch && riding && !phoneOpen ? '' : undefined} />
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
        <section className="porto-intro" aria-label="Porto Vice">
          <button type="button" className="btn btn--primary porto-cta" onClick={dropIn}>
            <KeyRound size={19} strokeWidth={2.4} aria-hidden="true" />
            {holdings.home ? `Start at home, ${holdings.home.street}` : 'Drop Into Porto'}
          </button>
          <button type="button" className="porto-cta porto-cta--second glass" onClick={openMap}>
            <Search size={17} strokeWidth={2.4} aria-hidden="true" />
            Find my street
          </button>
        </section>
      )}

      <MapNote hud={hud} />
      {verdict && <VerdictScreen key={verdict.id} verdict={verdict.card} />}
      <PhoneMenu open={phoneOpen && hud.phase !== 'intro'} items={apps} keys={!touch} onClose={() => setPhoneOpen(false)} />

      {riding && (
        <>
          <div className="porto-corner" data-wanted={hud.stars > 0 ? '' : undefined}>
            <Minimap read={readRadar} label={`Map around you, ${hud.street ?? hud.district}`} />
            <Telemetry hud={hud} />
          </div>
          <StatusCorner hud={hud}>
            {hud.job && !hud.race && !wardrobeOpen && <JobLine job={hud.job} />}
            {touch && <Notice hud={hud} notice={notice} />}
          </StatusCorner>
          <Sights hud={hud} />
          {hud.race && !wardrobeOpen && <RaceTower race={hud.race} />}
          <DistrictBanner district={hud.district} quiet={hud.held || arrival !== null || wardrobeOpen || cityTab !== null} />
          {arrival && <ArrivalPlate key={arrival.id} arrival={arrival.card} leaving={arrival.leaving} />}
          {hint && !wardrobeOpen && !(touch && (arrival || phoneOpen || hud.race)) && <HintLine hint={hint} touch={touch} onOpenMap={openMap} />}
          {!touch && (
            <div className="porto-news" data-over-hint={hint && !wardrobeOpen ? '' : undefined}>
              <Notice hud={hud} notice={notice} />
            </div>
          )}
          {!touch && (
            <div className="porto-action">
              <Prompts hud={hud} actions={actions} onAct={act} />
              <GearBar gear={hud.gear} onSelect={(id) => engineRef.current?.selectGear(id)} />
            </div>
          )}
          {touch && !phoneOpen && (
            <TouchPad hud={hud} action={actions[0] ?? null} onControls={set} onAction={act} onJump={() => engineRef.current?.jump()} onAim={() => engineRef.current?.toggleAim()} onMore={togglePhone} />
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

      <CitySheet
        tab={cityTab}
        discovered={hud.discovered}
        driving={hud.vehicle}
        touch={touch}
        cashEur={hud.cashEur}
        holdings={holdings}
        repairEur={hud.repairEur}
        wanted={hud.stars > 0 || hud.hotEur > 0}
        nearby={nearby}
        onTab={showCity}
        onClose={() => showCity(null)}
        onTravel={(id) => {
          leaveFor(() => engineRef.current?.travelTo(id));
        }}
        onFind={(hit) => {
          if (hints.current?.retire('street')) learnt(['street']);
          leaveFor(() => {
            if (hit.place) engineRef.current?.travelTo(hit.place);
            else engineRef.current?.travelToPoint(hit.at, streetOf(hit), cardFor(hit));
          });
        }}
        onSummon={summon}
        onBuy={(id) => engineRef.current?.buyVehicle(id)}
        onRepair={() => engineRef.current?.repair()}
        onHome={() => leaveFor(() => engineRef.current?.travelHome())}
        onBuyGarage={() => engineRef.current?.buyGarage()}
        workshop={workshop}
        ownsRide={hud.ownsRide}
        armor={hud.armor}
        racing={hud.race?.id ?? null}
        onTune={(part) => engineRef.current?.tune(part)}
        onRespray={(id) => engineRef.current?.respray(id)}
        onRestock={() => engineRef.current?.restock()}
        onVest={() => engineRef.current?.buyVest()}
        onRace={(id) => leaveFor(() => engineRef.current?.startRace(id))}
        onQuitRace={() => engineRef.current?.quitRace()}
      />
      <WardrobePanel
        open={wardrobeOpen}
        look={trying ?? look}
        stars={hud.stars}
        cashEur={hud.cashEur}
        owned={holdings.outfits}
        armor={hud.armor}
        onChange={tryOn}
        onBuy={(id) => engineRef.current?.buyOutfit(id)}
        onBuyVest={() => engineRef.current?.buyVest()}
        onClose={() => showWardrobe(false)}
      />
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
