import { useId } from 'react';
import { seeded, through, type Point } from './ink';

/**
 * Porto as the lamps come on: the Ribeira stacked up its hill with the windows
 * lit, the Ponte Dom Luís I in silhouette against the last copper light,
 * Clérigos and the Sé above the roofs, Serra do Pilar over the Gaia lodges,
 * and a rabelo moored on a river that holds all of it upside down.
 *
 * Built like the Nazaré card: a still layer that carries the filters and never
 * repaints, and a moving one of plain shapes driven by the `.vista__*` classes
 * in global.css while `live` is true. Wide cards crop to about y 66 – 294.
 */

const WATER = 246;
const QUAY = 240;
const SUN: Point = [446, 214];

// ------------------------------------------------------------------- bridge

const ARCH_CX = 433;
const outerArch = (x: number): number => 124 + 116 * ((x - ARCH_CX) / 171) ** 2;
const innerArch = (x: number): number => 133 + 107 * ((x - ARCH_CX) / 155) ** 2;
const UPPER = 106;
const LOWER = 224;

function along(height: (x: number) => number, from: number, to: number, steps: number): string {
  let d = '';
  for (let i = 0; i <= steps; i += 1) {
    const x = from + ((to - from) * i) / steps;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${height(x).toFixed(1)}`;
  }
  return d;
}

/** Everything that is a bar of iron, by how thick it is. */
const IRON = (() => {
  let ribs = '';
  let lattice = '';
  let posts = '';
  ribs += along(outerArch, 262, 604, 48);
  ribs += along(innerArch, 278, 588, 48);
  // Between the two ribs of the arch: crossed bars, a bay at a time.
  const bays = 34;
  for (let i = 0; i < bays; i += 1) {
    const a = 278 + (310 * i) / bays;
    const b = 278 + (310 * (i + 1)) / bays;
    lattice += `M${a.toFixed(1)} ${outerArch(a).toFixed(1)}L${b.toFixed(1)} ${innerArch(b).toFixed(1)}M${a.toFixed(1)} ${innerArch(a).toFixed(1)}L${b.toFixed(1)} ${outerArch(b).toFixed(1)}`;
  }
  // Box girders under both decks.
  for (let x = 206; x < 640; x += 7) lattice += `M${x} ${UPPER + 6}L${x + 7} ${UPPER + 12.5}M${x} ${UPPER + 12.5}L${x + 7} ${UPPER + 6}`;
  for (let x = 250; x < 616; x += 5) lattice += `M${x} ${LOWER + 1}L${x + 5} ${LOWER + 5}M${x} ${LOWER + 5}L${x + 5} ${LOWER + 1}`;
  // Piers on the arch up to the top deck, hangers from it down to the lower one.
  for (const x of [296, 332, 368, 498, 534, 570]) {
    posts += `M${x - 1.6} ${UPPER + 12}L${x - 2.6} ${outerArch(x).toFixed(1)}M${x + 1.6} ${UPPER + 12}L${x + 2.6} ${outerArch(x).toFixed(1)}`;
  }
  for (let x = 303; x < 566; x += 26) posts += `M${x} ${innerArch(x).toFixed(1)}V${LOWER}`;
  return { ribs, lattice, posts };
})();

/** Lamps along both decks. */
const DECK_LAMPS: readonly Point[] = [
  ...Array.from({ length: 15 }, (_, i) => [214 + i * 29, UPPER - 4.6] as const),
  ...Array.from({ length: 13 }, (_, i) => [258 + i * 29, LOWER - 4.4] as const),
];

function Bridge({ iron }: { iron: string }) {
  return (
    <g stroke={iron} fill="none">
      <g stroke="none" fill={iron}>
        <path d={`M248 ${UPPER + 4}H262L266 ${WATER + 4}H244Z`} />
        <path d={`M604 ${UPPER + 4}H618L622 ${WATER + 4}H600Z`} />
        <path d={`M224 ${UPPER + 8}H230L232 ${WATER}H222Z`} />
        <rect x="196" y={UPPER} width="452" height="5" />
        <rect x="196" y={UPPER + 12} width="452" height="1.6" />
        <rect x="228" y={LOWER - 0.6} width="420" height="2.6" />
        <rect x="248" y={LOWER + 5} width="374" height="1.4" />
      </g>
      <path d={IRON.ribs} strokeWidth="2.6" />
      <path d={IRON.lattice} strokeWidth="0.6" />
      <path d={IRON.posts} strokeWidth="1" />
      <path d={`M196 ${UPPER - 2.6}H648M228 ${LOWER - 3}H648`} strokeWidth="0.6" />
      <path d={DECK_LAMPS.map(([x, y]) => `M${x} ${y + 5}V${y}`).join('')} strokeWidth="0.6" />
    </g>
  );
}

// -------------------------------------------------------------------- city

interface House {
  x: number;
  w: number;
  /** Eaves and foot. */
  top: number;
  foot: number;
  color: string;
}

/** One street of tall narrow fronts, shoulder to shoulder. */
function street(seed: number, from: number, to: number, foot: (x: number) => number, tall: readonly [number, number], wide: readonly [number, number], colors: readonly string[]): House[] {
  const random = seeded(seed);
  const houses: House[] = [];
  for (let x = from, i = 0; x < to; i += 1) {
    const w = Math.min(wide[0] + (wide[1] - wide[0]) * random(), to - x + 6);
    const h = tall[0] + (tall[1] - tall[0]) * random();
    houses.push({ x, w, top: foot(x) - h, foot: foot(x), color: colors[(i * 5 + Math.floor(random() * 3)) % colors.length]! });
    x += w;
  }
  return houses;
}

const PAINT = ['#c98d4a', '#a8473a', '#cbbda0', '#3f6d9a', '#c77848', '#8f9d8f', '#b9583a', '#d3a858', '#7d6a86', '#b99c7c'] as const;
const FRONT = street(0x21be, -8, 252, () => QUAY, [70, 96], [21, 31], PAINT);
const MIDDLE = street(0x7e44, -6, 250, (x) => 176 + Math.max(0, x - 120) * 0.16, [38, 58], [16, 24], PAINT);
const UPPER_TOWN = street(0x4a11, -4, 236, (x) => 140 + Math.max(0, x - 110) ** 1.4 * 0.05, [18, 32], [13, 22], PAINT);
/** Port lodges along the Gaia quay. */
const LODGES = street(0x9a1a, 566, 648, () => QUAY + 4, [11, 19], [20, 30], ['#6b4a45', '#7a5a4c', '#5b4450']);

interface Glass {
  dark: string;
  warm: string;
  bright: string;
  frames: string;
  rails: string;
  roofs: string;
  /** A few that are watched: somebody walks past the lamp. */
  watched: Point[];
}

/** Every window in a street, as a handful of paths. Lit ones cluster by floor, like people do. */
function windows(houses: readonly House[], seed: number, pane: readonly [number, number], floor: number, lit: number): Glass {
  const random = seeded(seed);
  const glass: Glass = { dark: '', warm: '', bright: '', frames: '', rails: '', roofs: '', watched: [] };
  const [pw, ph] = pane;
  for (const { x, w, top, foot } of houses) {
    const columns = Math.max(1, Math.floor((w - 2) / (pw * 2.05)));
    const gap = (w - columns * pw) / (columns + 1);
    const eaves = pw * 0.36;
    const ridge = top - pw * 1.5;
    glass.roofs += `M${(x - eaves).toFixed(1)} ${top.toFixed(1)}L${(x + w * 0.16).toFixed(1)} ${ridge.toFixed(1)}H${(x + w * 0.84).toFixed(1)}L${(x + w + eaves).toFixed(1)} ${top.toFixed(1)}Z`;
    if (random() < 0.5) glass.roofs += `M${(x + w * 0.24).toFixed(1)} ${(ridge - pw * 0.9).toFixed(1)}h${(pw * 0.7).toFixed(1)}v${(pw * 2).toFixed(1)}h-${(pw * 0.7).toFixed(1)}Z`;
    const floors = Math.max(1, Math.floor((foot - top - ph * 0.9) / floor));
    for (let row = 0; row < floors; row += 1) {
      const y = top + ph * 0.55 + row * floor;
      const home = random() < lit * 1.5;
      for (let column = 0; column < columns; column += 1) {
        const at = x + gap + column * (pw + gap);
        const d = `M${at.toFixed(1)} ${y.toFixed(1)}h${pw}v${ph}h-${pw}Z`;
        glass.frames += `M${(at - 0.5).toFixed(1)} ${(y - 0.6).toFixed(1)}h${pw + 1}v${ph + 1}h-${pw + 1}Z`;
        const roll = random();
        if (home && roll < 0.62) {
          if (roll < 0.24) glass.bright += d;
          else glass.warm += d;
          if (roll > 0.1 && roll < 0.17) glass.watched.push([at, y]);
        } else glass.dark += d;
      }
      if (random() < 0.5) glass.rails += `M${(x + gap * 0.5).toFixed(1)} ${(y + ph).toFixed(1)}h${(w - gap).toFixed(1)}M${(x + gap * 0.5).toFixed(1)} ${(y + ph * 0.62).toFixed(1)}h${(w - gap).toFixed(1)}`;
    }
  }
  return glass;
}

const FRONT_PANE: Point = [3.8, 7.2];
const FRONT_GLASS = windows(FRONT, 0x11, FRONT_PANE, 12.4, 0.4);
const MIDDLE_GLASS = windows(MIDDLE, 0x22, [2.8, 4.8], 8.8, 0.34);
const UPPER_GLASS = windows(UPPER_TOWN, 0x33, [2, 3.2], 6.2, 0.3);
const LODGE_GLASS = windows(LODGES, 0x44, [2.2, 3.2], 6.4, 0.4);

/** Walls and roofs of a street as one outline, so dusk settles on them and not on the sky between. */
const outline = (houses: readonly House[], { roofs }: Glass): string =>
  houses.map(({ x, w, top, foot }) => `M${x.toFixed(1)} ${top.toFixed(1)}h${(w + 0.3).toFixed(1)}V${(foot + 26).toFixed(1)}H${x.toFixed(1)}Z`).join('') + roofs;

/** The Ribeira from the back of the hill to the water: each street hides the feet, and the lamps, of the one behind. */
const RIBEIRA = [
  { name: 'upper', houses: UPPER_TOWN, glass: UPPER_GLASS, roof: '#6a3a3a' },
  { name: 'middle', houses: MIDDLE, glass: MIDDLE_GLASS, roof: '#7a3d38' },
  { name: 'front', houses: FRONT, glass: FRONT_GLASS, roof: '#8a4336' },
].map((row) => ({ ...row, outline: outline(row.houses, row.glass) }));

/** Lamps along the Ribeira quay, and the café arches under the houses. */
const QUAY_LAMPS: readonly Point[] = Array.from({ length: 9 }, (_, i) => [8 + i * 30, QUAY - 9] as const);
const ARCADE = Array.from({ length: 20 }, (_, i) => {
  const x = -4 + i * 12.8;
  return `M${x.toFixed(1)} ${QUAY}V${QUAY - 6}a3.6 3.6 0 0 1 7.2 0V${QUAY}Z`;
});

function Street({ houses, glass, roof }: { houses: readonly House[]; glass: Glass; roof: string }) {
  return (
    <g>
      {houses.map(({ x, w, top, foot, color }) => (
        <rect key={x} x={x.toFixed(1)} y={top.toFixed(1)} width={(w + 0.3).toFixed(1)} height={(foot - top + 26).toFixed(1)} fill={color} />
      ))}
      <path d={houses.map(({ x, top, foot }) => `M${x.toFixed(1)} ${top.toFixed(1)}h1.3V${(foot + 26).toFixed(1)}h-1.3Z`).join('')} fill="#171426" opacity="0.42" />
      <path d={glass.frames} fill="#cbb9a4" opacity="0.4" />
      <path d={glass.dark} fill="#15162a" />
      <path d={glass.rails} fill="none" stroke="#14121f" strokeWidth="0.6" />
      <path d={glass.roofs} fill={roof} />
    </g>
  );
}

function Lights({ glass }: { glass: Glass }) {
  return (
    <g>
      <path d={glass.warm} fill="#f7a94e" />
      <path d={glass.bright} fill="#ffdf96" />
    </g>
  );
}

const HILL_D = `${through([
  [-10, 122],
  [40, 116],
  [90, 113],
  [140, 116],
  [186, 124],
  [222, 146],
  [250, 184],
  [274, 236],
])}L274 260H-10Z`;
const GAIA_D = `${through([
  [470, 250],
  [506, 228],
  [540, 198],
  [566, 164],
  [588, 132],
  [606, 116],
  [660, 108],
])}V260H470Z`;

/** Copper laid on the water under the glow, and what the lamps drop into it. */
const GLINTS = (() => {
  const random = seeded(0x611);
  return Array.from({ length: 24 }, (_, i) => {
    const f = i / 23;
    const y = WATER + 3 + 108 * f ** 1.5;
    const spread = 14 + 78 * f;
    return { x: SUN[0] + (random() - 0.5) * 2 * spread, y, w: (7 + 26 * random()) * (0.5 + f), delay: -3.2 * random(), strong: random() };
  });
})();

export function PortoVista({ live = true }: { live?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (name: string): string => `pv-${uid}-${name}`;
  const ref = (name: string): string => `url(#${id(name)})`;
  const frame = { viewBox: '0 0 640 360', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': true } as const;

  return (
    <div
      className="vista vista--porto"
      role="img"
      aria-label="Porto at dusk: the Ribeira with its windows lit, the Dom Luís I bridge and a rabelo moored on the Douro"
      data-live={live ? '' : undefined}
    >
      <svg {...frame} className="vista-layer">
        <defs>
          <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2={WATER} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#0b1428" />
            <stop offset="0.26" stopColor="#222a4c" />
            <stop offset="0.48" stopColor="#5c4364" />
            <stop offset="0.68" stopColor="#b0605a" />
            <stop offset="0.85" stopColor="#e8935a" />
            <stop offset="1" stopColor="#fbc67e" />
          </linearGradient>
          <radialGradient id={id('glow')} cx={SUN[0]} cy={SUN[1]} r="230" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff6d6" />
            <stop offset="0.09" stopColor="#ffe3a4" stopOpacity="0.92" />
            <stop offset="0.34" stopColor="#ffab63" stopOpacity="0.42" />
            <stop offset="1" stopColor="#d9625a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id('clouds')} x1="0" y1="30" x2="0" y2="220" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#141b33" />
            <stop offset="0.34" stopColor="#6d4a62" />
            <stop offset="0.6" stopColor="#f0905c" />
            <stop offset="1" stopColor="#ffd08c" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id={id('hill')} x1="0" y1="112" x2="0" y2="250" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#4d3a58" />
            <stop offset="1" stopColor="#1d1930" />
          </linearGradient>
          <linearGradient id={id('gaia')} x1="520" y1="120" x2="640" y2="250" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#5a3b50" />
            <stop offset="1" stopColor="#17152a" />
          </linearGradient>
          {/* Dusk settling on the fronts: deep at the top left, warmer toward the light and the lamps. */}
          <linearGradient id={id('dusk')} x1="0" y1="110" x2="270" y2="250" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#403c60" />
            <stop offset="0.55" stopColor="#6b5770" />
            <stop offset="1" stopColor="#b88474" />
          </linearGradient>
          <linearGradient id={id('streetlight')} x1="0" y1={QUAY - 36} x2="0" y2={QUAY} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ff9d45" stopOpacity="0" />
            <stop offset="1" stopColor="#ffb35c" stopOpacity="0.62" />
          </linearGradient>
          <linearGradient id={id('water')} x1="0" y1={WATER} x2="0" y2="360" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#c9784f" />
            <stop offset="0.3" stopColor="#6d4a5e" />
            <stop offset="0.7" stopColor="#232c4e" />
            <stop offset="1" stopColor="#0c1530" />
          </linearGradient>
          <radialGradient id={id('copper')} cx={SUN[0]} cy={WATER} r="190" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffe2a2" stopOpacity="0.95" />
            <stop offset="0.4" stopColor="#f0915a" stopOpacity="0.5" />
            <stop offset="1" stopColor="#c55d48" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('lamp')}>
            <stop offset="0" stopColor="#fff2c8" />
            <stop offset="0.16" stopColor="#ffcf7e" stopOpacity="0.75" />
            <stop offset="1" stopColor="#ffa64a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id('grade')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#060b18" stopOpacity="0.45" />
            <stop offset="0.3" stopColor="#060b18" stopOpacity="0" />
            <stop offset="0.8" stopColor="#060b18" stopOpacity="0" />
            <stop offset="1" stopColor="#060b18" stopOpacity="0.5" />
          </linearGradient>
          {RIBEIRA.map(({ name, outline: d }) => (
            <clipPath key={name} id={id(name)}>
              <path d={d} />
            </clipPath>
          ))}
          <filter id={id('cloud')} x="0" y="0" width="640" height="230" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.0052 0.026" numOctaves="3" seed="17" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.4 0 0 0 -1.6" result="n" />
            <feComposite in="SourceGraphic" in2="n" operator="in" />
          </filter>
          <filter id={id('bloom')} x="-20" y="90" width="700" height="170" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation="2.6" />
          </filter>
          {/* The river: everything above the quay, bent by long low ripples. */}
          <filter id={id('ripple')} x="-20" y={WATER} width="680" height="120" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.17" numOctaves="3" seed="8" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="26" xChannelSelector="R" yChannelSelector="G" />
            <feGaussianBlur stdDeviation="0.9 0.35" />
          </filter>
          <filter id={id('swell')} x="-20" y={WATER} width="680" height="120" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.011 0.13" numOctaves="3" seed="12" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4.6 0 0 0 -2.2" result="n" />
            <feComposite in="SourceGraphic" in2="n" operator="in" />
          </filter>
          <filter id={id('soft')} x="-20%" y="-80%" width="140%" height="260%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>

        <rect width="640" height="260" fill={ref('sky')} />
        <rect width="640" height="260" fill={ref('glow')} />
        <rect width="640" height="230" fill={ref('clouds')} filter={ref('cloud')} opacity="0.85" />

        <g id={id('shore')}>
          {/* upriver, in the haze */}
          <path d="M250 228C300 206 344 214 396 210C450 206 498 214 560 196L640 190V260H250Z" fill="#c47d62" opacity="0.55" />
          <path d="M250 238C310 222 360 230 420 226C480 222 520 230 580 218V260H250Z" fill="#8d5a5e" opacity="0.7" />

          <path d={GAIA_D} fill={ref('gaia')} />
          {/* Serra do Pilar: the round church and its cloister */}
          <g fill="#2a2140">
            <path d="M596 118V96H628V118Z" />
            <path d="M594.6 96.6H629.4L627.4 93.6H596.6Z" />
            <path d="M598 93.6C599 82 605 77 612 76C619 77 625 82 626 93.6Z" />
            <path d="M609.4 76.6V69.6H614.6V76.6ZM609 69.8C609.6 66.8 611 65.6 612 65.2C613 65.6 614.4 66.8 615 69.8Z" />
            <path d="M628 104H660V122H628Z" />
          </g>
          <path d="M597 96.6C599 84 605 77.6 612 76.4" fill="none" stroke="#f0a468" strokeWidth="0.9" opacity="0.8" />
          <path d="M602 103.6a1.2 1.2 0 0 1 2.4 0v5h-2.4ZM610.8 103.6a1.2 1.2 0 0 1 2.4 0v5h-2.4ZM619.6 103.6a1.2 1.2 0 0 1 2.4 0v5h-2.4Z" fill="#ffc877" />
          <Street houses={LODGES} glass={LODGE_GLASS} roof="#3b2430" />
          <path d={`M560 ${QUAY - 16}H660V${QUAY + 8}H560Z`} fill="#1a1630" opacity="0.45" />
          <Lights glass={LODGE_GLASS} />

          <path d={HILL_D} fill={ref('hill')} />
          {/* Torre dos Clérigos */}
          <g transform="translate(74 124) scale(0.72)">
            <path d="M-8 6V-34H8V6ZM-10 -34H10V-37H-10ZM-6.4 -37V-58H6.4V-37ZM-8 -58H8V-60.6H-8ZM-4.6 -60.6V-72H4.6V-60.6ZM-5.4 -72C-4.4 -79 -1.6 -82 0 -83C1.6 -82 4.4 -79 5.4 -72ZM-0.7 -83V-92H0.7V-83ZM-2.4 -89.6H2.4V-88.4H-2.4Z" fill="#221c36" />
            <path d="M7 6V-34M5.4 -37V-58M3.8 -60.6V-72" stroke="#ff9f5c" strokeWidth="1.3" />
            <circle cy="-48" r="2.6" fill="#ffe2a0" />
            <path d="M-1.4 -70a1.4 1.4 0 0 1 2.8 0v7h-2.8ZM-1.6 -26a1.6 1.6 0 0 1 3.2 0v8h-3.2Z" fill="#ffbf6b" />
          </g>
          {/* the Sé */}
          <g transform="translate(184 116)">
            <path d="M-15 20V-14H-6V-5H6V-14H15V20ZM-16 -14C-15 -18 -12.6 -20 -10.5 -20.6C-8.4 -20 -6 -18 -5 -14ZM5 -14C6 -18 8.4 -20 10.5 -20.6C12.6 -20 15 -18 16 -14Z" fill="#2c2440" />
            <path d="M14.2 20V-14M-6.6 -5V-14" stroke="#ff9f5c" strokeWidth="1" opacity="0.8" />
            <circle cy="2.6" r="3" fill="#ffcb7c" />
            <path d="M-11.6 -10h2v4h-2ZM9.6 -10h2v4h-2Z" fill="#ffc06a" />
          </g>
          {RIBEIRA.map(({ name, houses, glass, roof }) => (
            <g key={name} style={{ isolation: 'isolate' }}>
              <Street houses={houses} glass={glass} roof={roof} />
              <rect x="-10" y="80" width="272" height="162" fill={ref('dusk')} clipPath={ref(name)} style={{ mixBlendMode: 'multiply' }} />
              {name === 'front' && <rect x="-10" y={QUAY - 36} width="272" height="36" fill={ref('streetlight')} clipPath={ref(name)} />}
              <g filter={ref('bloom')} opacity="0.8">
                <Lights glass={glass} />
              </g>
              <Lights glass={glass} />
            </g>
          ))}
          {/* café arches at the water's edge */}
          <path d={ARCADE.join('')} fill="#ffbe68" />
          <path d={`M-10 ${QUAY - 1}H262V${WATER + 1}H-10Z`} fill="#231b2c" />
          <path d={`M-10 ${QUAY - 1}H262`} stroke="#ffb871" strokeWidth="0.7" opacity="0.7" />

          <Bridge iron="#17162a" />
          {DECK_LAMPS.map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="4.2" fill={ref('lamp')} />
          ))}
          {QUAY_LAMPS.map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="10" fill={ref('lamp')} opacity="0.9" />
          ))}
        </g>

        {/* the Douro */}
        <rect y={WATER} width="640" height={360 - WATER} fill={ref('water')} />
        <g filter={ref('ripple')}>
          <rect y={WATER} width="640" height={360 - WATER} fill={ref('water')} />
          <use href={`#${id('shore')}`} transform={`translate(0 ${WATER * 1.86}) scale(1 -0.86)`} opacity="0.62" />
          <rect y={WATER} width="640" height={360 - WATER} fill={ref('copper')} style={{ mixBlendMode: 'screen' }} opacity="0.8" />
        </g>
        <rect y={WATER} width="640" height={360 - WATER} fill="#0d1734" filter={ref('swell')} opacity="0.5" />
        <rect y={WATER} width="640" height="1" fill="#ffd9a0" opacity="0.4" />

        <ellipse cx="420" cy="238" rx="250" ry="13" fill="#ffcf9c" filter={ref('soft')} opacity="0.4" />
        <rect width="640" height="360" fill={ref('grade')} />
      </svg>

      <svg {...frame} className="vista-layer">
        <defs>
          <radialGradient id={id('light')}>
            <stop offset="0" stopColor="#fff6d8" />
            <stop offset="0.22" stopColor="#ffdc92" stopOpacity="0.7" />
            <stop offset="1" stopColor="#ffb45a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('under')}>
            <stop offset="0.3" stopColor="#0a0d1e" stopOpacity="0.75" />
            <stop offset="1" stopColor="#0a0d1e" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id('sail')} x1="-14" y1="0" x2="20" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#6f4b45" />
            <stop offset="0.55" stopColor="#c58a64" />
            <stop offset="1" stopColor="#f3bd84" />
          </linearGradient>
          <linearGradient id={id('drift')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffd9ae" stopOpacity="0" />
            <stop offset="0.6" stopColor="#f6c9a4" stopOpacity="0.34" />
            <stop offset="1" stopColor="#f6c9a4" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g fill="none" stroke="#171426" strokeWidth="1" strokeLinecap="round" opacity="0.8">
          {(
            [
              [300, 84, 0.9, 0],
              [324, 95, 0.7, -9],
              [276, 76, 0.55, -17],
            ] as const
          ).map(([x, y, scale, delay]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
              <path className="vista__gull" style={{ animationDelay: `${delay}s` }} d="M0 0C1.6-2.8 4-3 6-0.4C8-3 10.4-2.8 12 0" />
            </g>
          ))}
        </g>

        {/* somebody walking past the lamp */}
        <g fill="#2a1c22">
          {FRONT_GLASS.watched.slice(0, 9).map(([x, y], i) => (
            <rect key={`${x}-${y}`} className="vista__window" style={{ animationDelay: `${(-i * 1.7) % 11}s` }} x={x.toFixed(1)} y={y.toFixed(1)} width={FRONT_PANE[0]} height={FRONT_PANE[1]} opacity="0" />
          ))}
        </g>

        {/* the metro on the top deck, a pair of headlights on the lower one */}
        <g transform={`translate(262 ${UPPER - 5})`}>
          <g className="vista__traffic" style={{ animationDuration: '26s', animationDirection: 'reverse' }}>
            <rect width="24" height="4.6" rx="1.2" fill="#2c2538" />
            <path d="M1.4 1.1h4.4v1.7h-4.4ZM6.8 1.1h4.4v1.7h-4.4ZM12.6 1.1h4.4v1.7h-4.4ZM18 1.1h4.4v1.7h-4.4Z" fill="#ffe6a8" />
          </g>
        </g>
        <g transform={`translate(262 ${LOWER - 2})`}>
          <g className="vista__traffic">
            <circle r="7" fill={ref('light')} />
            <rect x="-7" y="-1.8" width="6" height="2.4" rx="0.9" fill="#171426" />
          </g>
        </g>

        <rect className="vista__mist" x="-40" y="212" width="720" height="58" fill={ref('drift')} />

        <g fill="#ffe0a0">
          {GLINTS.map(({ x, y, w, delay, strong }) => (
            <ellipse key={y} className="vista__glint" style={{ animationDelay: `${delay.toFixed(2)}s` }} cx={x.toFixed(1)} cy={y.toFixed(1)} rx={(w / 2).toFixed(1)} ry={(0.45 + strong * 0.5).toFixed(2)} opacity={(0.35 + strong * 0.6).toFixed(2)} />
          ))}
        </g>

        {/* a rabelo on its mooring */}
        <g transform="translate(330 274)">
          <path d="M-38 -4C-50 -10 -60 -20 -70 -31" fill="none" stroke="#1a141f" strokeWidth="0.7" />
          <g className="vista__boat">
            <ellipse cx="3" cy="9" rx="46" ry="5" fill={ref('under')} />
            <path d="M-27 -9L-60 6" stroke="#1a1218" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M-31 -3V-11H-19V-2M-31 -11H-18" fill="none" stroke="#1a1218" strokeWidth="1.1" />
            <path d="M-40 -5C-34 4 -26 7 -14 7.4H18C32 7.2 41 0 47 -11C39 -4 31 -1 20 -0.6H-22C-30 -0.8 -36 -2.4 -40 -5Z" fill="#1a1218" />
            <path d="M-38 -4C-30 -1.4 -26 -0.8 -20 -0.6H20C31 -1 39 -4 46 -10" fill="none" stroke="#e59a62" strokeWidth="0.7" opacity="0.75" />
            <g fill="#5a3022" stroke="#1f1114" strokeWidth="0.6">
              <ellipse cx="-11" cy="-3" rx="4.4" ry="3.1" />
              <ellipse cx="-2" cy="-3" rx="4.4" ry="3.1" />
              <ellipse cx="15" cy="-3" rx="4.4" ry="3.1" />
              <ellipse cx="24" cy="-3" rx="4.4" ry="3.1" />
            </g>
            <path d="M6 0V-47M-14 -43H26" stroke="#1a1218" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M6 -46L-34 -10M6 -46L42 -8" stroke="#1a1218" strokeWidth="0.4" />
            <path d="M-13 -42H25C28 -32 27 -23 23 -14C12 -11 0 -11 -11 -14C-8 -24 -9 -33 -13 -42Z" fill={ref('sail')} />
            <path d="M-1 -42C2 -32 2 -22 0 -12M12 -42C15 -32 15 -22 12 -12" fill="none" stroke="#5a3630" strokeWidth="0.5" opacity="0.6" />
            <circle cx="-25" cy="-13" r="7" fill={ref('light')} />
          </g>
        </g>
      </svg>
    </div>
  );
}
