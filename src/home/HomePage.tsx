import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  ArrowRight,
  Building2,
  CarFront,
  HardDrive,
  Keyboard,
  Ship,
  Smartphone,
  Tornado,
  Vault,
  Waves,
} from 'lucide-react';
import { preloadGame } from '../games/registry';
import { soundEngine } from '../shared/audio';
import { MuteButton, QualityPill, TileEmblem } from '../shared/components/GameShell';
import {
  PORTO_LANDMARK_COUNT,
  type PlayableGameId,
  type QualityTier,
  type SavedProgress,
} from '../shared/types';
import { EMPTY_VALUE, formatDecimal, formatScore } from './format';
import { HeroCanvas } from './HeroCanvas';
import { NazareVista } from './vistas/NazareVista';
import { PortoVista } from './vistas/PortoVista';

export interface HomePageProps {
  progress: SavedProgress;
  qualityTier: QualityTier;
  onChangeQuality: (tier: QualityTier) => void;
  muted: boolean;
  onToggleMute: () => void;
  /** Navigate into a game. Launch audio is already handled by the homepage. */
  onLaunch: (game: PlayableGameId) => void;
}

interface CardStat {
  label: string;
  value: string;
  unit?: string;
  extra?: ReactNode;
}

interface CardFeature {
  icon: ReactNode;
  label: string;
}

const ICON = { size: 15, strokeWidth: 2.3, 'aria-hidden': true } as const;

const FEATURES: Record<PlayableGameId, CardFeature[]> = {
  porto: [
    { icon: <Building2 {...ICON} />, label: 'The Whole Real City' },
    { icon: <CarFront {...ICON} />, label: '6 Vehicles to Steal' },
    { icon: <Vault {...ICON} />, label: 'Heists & Chases' },
  ],
  nazare: [
    { icon: <Ship {...ICON} />, label: 'Lefts & Rights A-Frame' },
    { icon: <Waves {...ICON} />, label: 'Up to 30m Swells' },
    { icon: <Tornado {...ICON} />, label: 'Auto-Tuck Barrels' },
  ],
};

function portoStats({ porto }: SavedProgress): CardStat[] {
  const found = Math.min(porto.discoveredLandmarks.length, PORTO_LANDMARK_COUNT);
  return [
    {
      label: 'Landmarks',
      value: String(found),
      unit: `/ ${PORTO_LANDMARK_COUNT}`,
      extra: (
        <span className="tile-track" aria-hidden="true">
          {Array.from({ length: PORTO_LANDMARK_COUNT }, (_, i) => (
            <span key={i} className="tile-track__tile" data-on={i < found ? '' : undefined} />
          ))}
        </span>
      ),
    },
    { label: 'Distance', value: formatDecimal(porto.totalDistanceKm), unit: 'km' },
  ];
}

function nazareStats({ nazare }: SavedProgress): CardStat[] {
  return [
    { label: 'Biggest wave', value: formatDecimal(nazare.biggestWaveM), unit: 'm' },
    { label: 'Best score', value: formatScore(nazare.bestScore) },
    { label: 'Longest barrel', value: formatDecimal(nazare.longestBarrelSec), unit: 's' },
  ];
}

function hasProgress(game: PlayableGameId, { porto, nazare }: SavedProgress): boolean {
  return game === 'porto'
    ? porto.discoveredLandmarks.length > 0 || porto.totalDistanceKm > 0 || porto.cashEur > 0
    : nazare.wavesRidden > 0 || nazare.bestScore > 0 || nazare.biggestWaveM > 0;
}

/** True while the element is on screen — card art only animates when visible. */
function useInView(ref: RefObject<Element | null>): boolean {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: '40px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return inView;
}

interface GameCardProps {
  game: PlayableGameId;
  index: number;
  genre: string;
  place: string;
  title: string;
  blurb: string;
  cta: string;
  stats: CardStat[];
  resumable: boolean;
  renderVista: (live: boolean) => ReactNode;
  onLaunch: (game: PlayableGameId) => void;
}

function GameCard({
  game,
  index,
  genre,
  place,
  title,
  blurb,
  cta,
  stats,
  resumable,
  renderVista,
  onLaunch,
}: GameCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const inView = useInView(cardRef);
  const titleId = `card-${game}-title`;
  const warm = (): void => preloadGame(game);

  return (
    <article
      ref={cardRef}
      className="game-card"
      data-game={game}
      aria-labelledby={titleId}
      // Any tap on the art or copy launches; the CTA's own click bubbles here too.
      onClick={() => onLaunch(game)}
      onPointerEnter={warm}
      onTouchStart={warm}
      onFocus={warm}
    >
      <div className="game-card__scene">
        {renderVista(inView)}
        <div className="game-card__tags">
          <span className="scene-tag">
            <span className="scene-tag__num">{String(index).padStart(2, '0')}</span>
            {genre}
          </span>
          {resumable && <span className="scene-tag scene-tag--status">Continue</span>}
        </div>
      </div>
      <span className="azulejo-rule" aria-hidden="true" />

      <div className="game-card__body">
        <div className="game-card__head">
          <p className="eyebrow">{place}</p>
          <h2 id={titleId} className="game-card__title">
            {title}
          </h2>
          <p className="game-card__blurb">{blurb}</p>
        </div>

        <ul className="feature-list" aria-label={`${title} highlights`}>
          {FEATURES[game].map((feature) => (
            <li key={feature.label} className="feature">
              {feature.icon}
              {feature.label}
            </li>
          ))}
        </ul>

        <div className="game-card__foot">
          <dl className="stat-row" aria-label="Your saved progress">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="stat"
                data-empty={stat.value === EMPTY_VALUE ? '' : undefined}
              >
                <dt className="stat__label">{stat.label}</dt>
                <dd className="stat__value">
                  {stat.value}
                  {stat.unit && stat.value !== EMPTY_VALUE && (
                    <span className="stat__unit">{stat.unit}</span>
                  )}
                </dd>
                {stat.extra}
              </div>
            ))}
          </dl>

          <button type="button" className="btn btn--cta game-card__cta">
            {cta}
            <span className="btn__arrow" aria-hidden="true">
              <ArrowRight size={17} strokeWidth={2.6} />
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function HomePage({
  progress,
  qualityTier,
  onChangeQuality,
  muted,
  onToggleMute,
  onLaunch,
}: HomePageProps) {
  // Warm both engines once the page is idle so the first tap is instant.
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection;
    if (connection?.saveData) return;
    const warmAll = (): void => {
      preloadGame('porto');
      preloadGame('nazare');
    };
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(warmAll, { timeout: 2500 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = window.setTimeout(warmAll, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  const launch = (game: PlayableGameId): void => {
    soundEngine.unlock();
    soundEngine.playLaunch();
    onLaunch(game);
  };

  return (
    <div className="home">
      <div className="home__hero">
        <HeroCanvas />

        <header className="home-bar home__wrap">
          <div className="brand">
            <TileEmblem size={36} />
            <span className="brand__word">ATLÂNTICO</span>
            <span className="brand__sub">
              Portugal
              <br />
              in real-time 3D
            </span>
          </div>
          <div className="home-bar__actions glass">
            <MuteButton muted={muted} onToggle={onToggleMute} />
            <QualityPill tier={qualityTier} onChange={onChangeQuality} />
          </div>
        </header>

        <div className="hero-copy home__wrap">
          <p className="eyebrow">Porto · Nazaré · Portugal</p>
          <h1 className="hero-title">
            Two real-time 3D <em>Portuguese</em> worlds.
          </h1>
          <p className="hero-lede">
            <strong>Play instantly on desktop &amp; mobile.</strong> No install, no account — pick
            a coast and go.
          </p>
        </div>
      </div>

      <main className="home__wrap">
        <div className="home__cards">
          <GameCard
            game="porto"
            index={1}
            genre="Open-world sandbox"
            place="Porto · Rio Douro"
            title="Scooter Porto"
            blurb="Walk, drive and steal your way across the whole real city, on true hills and between its own buildings. Crack a vault, change clothes, lose the police over the Dom Luís bridge."
            cta="Play Porto"
            stats={portoStats(progress)}
            resumable={hasProgress('porto', progress)}
            renderVista={(live) => <PortoVista live={live} />}
            onLaunch={launch}
          />
          <GameCard
            game="nazare"
            index={2}
            genre="Big-wave surf"
            place="Nazaré · Praia do Norte"
            title="Surf Nazaré"
            blurb="Tow into the A-frame canyon peak and split left toward the Farol or right down Praia do Norte through 30-meter hollow emerald barrels."
            cta="Surf Nazaré"
            stats={nazareStats(progress)}
            resumable={hasProgress('nazare', progress)}
            renderVista={(live) => <NazareVista live={live} />}
            onLaunch={launch}
          />
        </div>

        <ul className="home-notes">
          <li className="home-note">
            <Keyboard size={20} strokeWidth={2} aria-hidden="true" />
            <span>
              <strong>Desktop</strong>
              WASD or arrow keys. Every game keeps its control sheet one click away.
            </span>
          </li>
          <li className="home-note">
            <Smartphone size={20} strokeWidth={2} aria-hidden="true" />
            <span>
              <strong>Mobile</strong>
              Twin-thumb touch controls, tuned for portrait and landscape.
            </span>
          </li>
          <li className="home-note">
            <HardDrive size={20} strokeWidth={2} aria-hidden="true" />
            <span>
              <strong>Saved on this device</strong>
              Landmarks, distance and best waves are kept automatically.
            </span>
          </li>
        </ul>
      </main>

      <footer className="home-foot home__wrap">
        <span className="azulejo-rule home-foot__rule" aria-hidden="true" />
        <span>ATLÂNTICO · Porto &amp; Nazaré, Portugal</span>
        <span>Real-time 3D · Procedural audio · No install</span>
      </footer>
    </div>
  );
}
