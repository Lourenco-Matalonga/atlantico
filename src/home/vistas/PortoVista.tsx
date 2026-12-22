import { useId } from 'react';

/**
 * Porto at golden hour, looking upriver from the Ribeira quay: the double-deck
 * iron arch of the Ponte Dom Luís I, Clérigos on the skyline, Serra do Pilar
 * on the Gaia bank and a rabelo drifting on the Douro.
 *
 * Pure SVG; motion comes from the `.vista__*` classes in global.css and only
 * runs while `live` is true.
 */

const WATER = 264;
const QUAY = 258;

// ------------------------------------------------------------------- bridge

const ARCH_CX = 433;
const outerArch = (x: number): number => 140 + 116 * ((x - ARCH_CX) / 171) ** 2;
const innerArch = (x: number): number => 150 + 106 * ((x - ARCH_CX) / 153) ** 2;

function curve(fn: (x: number) => number, from: number, to: number, steps: number): string {
  let d = '';
  for (let i = 0; i <= steps; i += 1) {
    const x = from + ((to - from) * i) / steps;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${fn(x).toFixed(1)}`;
  }
  return d;
}

const OUTER_ARCH_D = curve(outerArch, 262, 604, 40);
const INNER_ARCH_D = curve(innerArch, 280, 586, 40);

/** Zig-zag lattice between the two ribs. */
const ARCH_LATTICE_D = (() => {
  let d = '';
  const steps = 30;
  for (let i = 0; i <= steps; i += 1) {
    const x = 280 + (306 * i) / steps;
    const y = i % 2 === 0 ? outerArch(x) : innerArch(x);
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
})();

/** Warren truss under the upper deck. */
const DECK_TRUSS_D = (() => {
  let d = '';
  for (let x = 262, i = 0; x <= 604; x += 9, i += 1) {
    d += `${i === 0 ? 'M' : 'L'}${x} ${i % 2 === 0 ? 131 : 137}`;
  }
  return d;
})();

const SPANDREL_XS = [300, 338, 376, 490, 528, 566];
const HANGER_XS = [306, 332, 358, 384, 410, 436, 462, 488, 514, 540, 566];

const BRIDGE_IRON = '#1b2035';

function Bridge() {
  return (
    <g>
      {/* stone piers */}
      <rect x="250" y="124" width="14" height={WATER - 124} fill="#2d2a45" />
      <rect x="602" y="124" width="14" height={WATER - 124} fill="#26233c" />
      <rect x="226" y="130" width="7" height={WATER - 130} fill="#2d2a45" />
      {/* arch ribs + lattice */}
      <path d={ARCH_LATTICE_D} fill="none" stroke={BRIDGE_IRON} strokeWidth="1" />
      <path d={OUTER_ARCH_D} fill="none" stroke={BRIDGE_IRON} strokeWidth="3.2" />
      <path d={INNER_ARCH_D} fill="none" stroke={BRIDGE_IRON} strokeWidth="2.4" />
      {/* spandrel columns: upper deck down to the arch */}
      {SPANDREL_XS.map((x) => (
        <line
          key={x}
          x1={x}
          x2={x}
          y1="137"
          y2={outerArch(x)}
          stroke={BRIDGE_IRON}
          strokeWidth="1.8"
        />
      ))}
      {/* hangers: arch down to the lower deck */}
      {HANGER_XS.map((x) => (
        <line
          key={x}
          x1={x}
          x2={x}
          y1={innerArch(x)}
          y2="240"
          stroke={BRIDGE_IRON}
          strokeWidth="1.1"
        />
      ))}
      {/* upper deck */}
      <path d={DECK_TRUSS_D} fill="none" stroke={BRIDGE_IRON} strokeWidth="1" />
      <rect x="196" y="124" width="444" height="6.5" fill={BRIDGE_IRON} />
      <rect x="250" y="136.4" width="366" height="1.6" fill={BRIDGE_IRON} />
      <rect x="196" y="120.6" width="444" height="0.9" fill={BRIDGE_IRON} opacity="0.8" />
      {/* lower deck */}
      <rect x="232" y="240" width="408" height="5" fill={BRIDGE_IRON} />
      <rect x="232" y="237.4" width="408" height="0.8" fill={BRIDGE_IRON} opacity="0.8" />
    </g>
  );
}

// ------------------------------------------------------------------- houses

interface House {
  x: number;
  w: number;
  h: number;
  color: string;
}

const HOUSES: readonly House[] = [
  { x: -6, w: 33, h: 86, color: '#e9c46a' },
  { x: 27, w: 28, h: 104, color: '#c9503f' },
  { x: 55, w: 30, h: 92, color: '#f1ead9' },
  { x: 85, w: 26, h: 110, color: '#3f7fc4' },
  { x: 111, w: 32, h: 88, color: '#f2a65a' },
  { x: 143, w: 27, h: 100, color: '#e8d5b0' },
  { x: 170, w: 30, h: 80, color: '#df6a3d' },
  { x: 200, w: 26, h: 94, color: '#7fb2a5' },
  { x: 226, w: 23, h: 72, color: '#e9c46a' },
];

/** Deterministic "is this window lit" so the facade never reshuffles. */
function isLit(house: number, row: number, col: number): boolean {
  return (house * 7 + row * 5 + col * 3) % 6 === 0;
}

function HouseFront({ house, index }: { house: House; index: number }) {
  const top = QUAY - house.h;
  const cols = Math.max(2, Math.floor((house.w - 5) / 8));
  const rows = Math.max(3, Math.floor((house.h - 22) / 14));
  const gap = (house.w - cols * 4.6) / (cols + 1);
  const windows = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const lit = isLit(index, row, col);
      windows.push(
        <rect
          key={`${row}-${col}`}
          className={lit && (row + col + index) % 3 === 0 ? 'vista__window' : undefined}
          style={lit ? { animationDelay: `${(index * 0.9 + row * 0.6) % 5}s` } : undefined}
          x={house.x + gap + col * (4.6 + gap)}
          y={top + 9 + row * 14}
          width="4.6"
          height="8.4"
          rx="0.6"
          fill={lit ? '#ffdc8f' : '#1d2038'}
          opacity={lit ? 1 : 0.78}
        />,
      );
    }
  }
  return (
    <g>
      <rect x={house.x} y={top} width={house.w} height={house.h} fill={house.color} />
      {/* shaded party wall + shopfront band */}
      <rect x={house.x} y={top} width="1.6" height={house.h} fill="#1d2038" opacity="0.28" />
      <rect x={house.x} y={QUAY - 13} width={house.w} height="13" fill="#1d2038" opacity="0.42" />
      {/* balcony rail under the top floor */}
      <rect x={house.x + 2} y={top + 19} width={house.w - 4} height="0.9" fill="#1d2038" />
      {windows}
      {/* tiled roof */}
      <path
        d={`M${house.x - 1.5} ${top} L${house.x + 3} ${top - 6.5} L${house.x + house.w - 3} ${top - 6.5} L${house.x + house.w + 1.5} ${top} Z`}
        fill="#a4432b"
      />
      <rect x={house.x - 1.5} y={top - 0.6} width={house.w + 3} height="1.6" fill="#7c2f1e" />
    </g>
  );
}

/** Second terrace of the Ribeira, climbing the hill behind the quay front. */
const TERRACE: readonly House[] = [
  { x: 2, w: 22, h: 62, color: '#b9805f' },
  { x: 24, w: 19, h: 78, color: '#8d7391' },
  { x: 43, w: 23, h: 66, color: '#c9a070' },
  { x: 66, w: 20, h: 84, color: '#a95a4c' },
  { x: 86, w: 22, h: 70, color: '#7f88b2' },
  { x: 108, w: 20, h: 82, color: '#c8b592' },
  { x: 128, w: 23, h: 64, color: '#b56a4a' },
  { x: 151, w: 19, h: 76, color: '#8fa39b' },
  { x: 170, w: 22, h: 60, color: '#c39a64' },
  { x: 192, w: 20, h: 70, color: '#9a6d86' },
  { x: 212, w: 20, h: 52, color: '#b9805f' },
  { x: 232, w: 18, h: 38, color: '#8d7391' },
];
const TERRACE_BASE = 208;

const MID_ROOFS: readonly (readonly [number, number, number])[] = [
  [2, 122, 24],
  [26, 114, 18],
  [44, 118, 18],
  [90, 116, 22],
  [112, 120, 20],
  [132, 112, 16],
  [148, 118, 24],
  [204, 128, 20],
  [222, 140, 18],
  [238, 158, 16],
];

const GLINTS: readonly (readonly [number, number, number])[] = [
  [432, 272, 22],
  [452, 281, 30],
  [438, 291, 36],
  [462, 301, 44],
  [430, 312, 52],
  [470, 324, 60],
  [420, 337, 70],
  [300, 276, 16],
  [338, 322, 26],
  [540, 280, 18],
  [566, 304, 26],
  [512, 332, 34],
  [150, 290, 22],
  [96, 318, 30],
  [214, 340, 28],
  [40, 284, 18],
];

export function PortoVista({ live = true }: { live?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (name: string): string => `pv-${uid}-${name}`;
  const ref = (name: string): string => `url(#${id(name)})`;

  return (
    <svg
      className="vista vista--porto"
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Porto at sunset: the Dom Luís I bridge over the Douro, Ribeira houses and the Clérigos tower"
      data-live={live ? '' : undefined}
    >
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#102445" />
          <stop offset="0.34" stopColor="#3a4b7c" />
          <stop offset="0.6" stopColor="#b9677a" />
          <stop offset="0.8" stopColor="#f09a5c" />
          <stop offset="1" stopColor="#fbd486" />
        </linearGradient>
        <radialGradient id={id('glow')} cx="448" cy="206" r="210" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff2c4" stopOpacity="0.95" />
          <stop offset="0.2" stopColor="#ffd48a" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#f5925a" stopOpacity="0.16" />
          <stop offset="1" stopColor="#f5925a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('water')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eaa663" />
          <stop offset="0.14" stopColor="#9a6470" />
          <stop offset="0.42" stopColor="#273d68" />
          <stop offset="1" stopColor="#0a1a31" />
        </linearGradient>
        <linearGradient id={id('path')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe3a0" stopOpacity="0.85" />
          <stop offset="1" stopColor="#f5bd60" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('hill')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a3c66" />
          <stop offset="1" stopColor="#2a2444" />
        </linearGradient>
        <linearGradient id={id('gaia')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4b3a5e" />
          <stop offset="1" stopColor="#221f3a" />
        </linearGradient>
        <linearGradient id={id('shade')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0d1a33" stopOpacity="0.55" />
          <stop offset="0.7" stopColor="#0d1a33" stopOpacity="0.12" />
          <stop offset="1" stopColor="#ffb469" stopOpacity="0.2" />
        </linearGradient>
        <radialGradient id={id('lamp')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffd070" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('mist')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe0b0" stopOpacity="0" />
          <stop offset="0.55" stopColor="#ffe0b0" stopOpacity="0.4" />
          <stop offset="1" stopColor="#ffe0b0" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id('fronts')}>
          {HOUSES.map((house) => (
            <rect
              key={house.x}
              x={house.x - 1.5}
              y={QUAY - house.h - 7}
              width={house.w + 3}
              height={house.h + 7}
            />
          ))}
        </clipPath>
        <clipPath id={id('river')}>
          <rect x="0" y={WATER} width="640" height={360 - WATER} />
        </clipPath>
      </defs>

      {/* sky + sun */}
      <rect width="640" height={WATER + 2} fill={ref('sky')} />
      <rect width="640" height={WATER + 2} fill={ref('glow')} />
      <circle className="vista__sun" cx="448" cy="206" r="23" fill="#fff4cf" />

      {/* thin lit clouds */}
      <g fill="#ffd9a0" opacity="0.5">
        <ellipse cx="330" cy="150" rx="70" ry="3" />
        <ellipse cx="520" cy="172" rx="56" ry="2.4" />
        <ellipse cx="250" cy="96" rx="48" ry="2.2" opacity="0.6" />
      </g>

      {/* gulls */}
      <g fill="none" stroke="#1d2038" strokeWidth="1.3" strokeLinecap="round" opacity="0.75">
        <g transform="translate(286 84)">
          <path className="vista__gull" d="M0 0q3-3.4 6 0q3-3.4 6 0" />
        </g>
        <g transform="translate(318 100) scale(0.8)">
          <path
            className="vista__gull"
            style={{ animationDelay: '-9s' }}
            d="M0 0q3-3.4 6 0q3-3.4 6 0"
          />
        </g>
        <g transform="translate(252 70) scale(0.65)">
          <path
            className="vista__gull"
            style={{ animationDelay: '-17s' }}
            d="M0 0q3-3.4 6 0q3-3.4 6 0"
          />
        </g>
      </g>

      {/* far hills in haze */}
      <path
        d="M0 238C70 214 130 226 196 218C262 210 330 226 404 221C474 217 548 206 640 216V266H0Z"
        fill="#8d6b88"
        opacity="0.55"
      />

      {/* Gaia bank + Serra do Pilar */}
      <path d="M462 266C496 246 522 222 546 196C564 176 582 150 602 133L640 123V266Z" fill={ref('gaia')} />
      <g fill="#2a2543">
        <rect x="597" y="98" width="32" height="28" />
        <path d="M595 98Q613 71 631 98Z" />
        <rect x="610.6" y="74" width="4.8" height="9" />
        <path d="M610 74Q613 69 616 74Z" />
        <rect x="629" y="107" width="12" height="19" />
      </g>
      <g fill="#ffd88a">
        <rect x="603" y="106" width="2.4" height="6" rx="1.2" />
        <rect x="611.8" y="106" width="2.4" height="6" rx="1.2" />
        <rect x="620.6" y="106" width="2.4" height="6" rx="1.2" />
      </g>
      <path d="M631 98Q626 82 613 80" fill="none" stroke="#ffc57a" strokeWidth="1.1" opacity="0.8" />

      {/* Porto hill + skyline */}
      <path
        d="M0 266V132L24 127L44 121L72 119L112 123L150 121L196 127L236 150L262 200L278 266Z"
        fill={ref('hill')}
      />
      {MID_ROOFS.map(([x, y, w]) => (
        <g key={x}>
          <rect x={x} y={y} width={w} height={WATER - y} fill="#40355c" />
          <rect x={x - 1} y={y - 2.2} width={w + 2} height="2.6" fill="#6b3a3e" />
          <rect x={x + w - 1.4} y={y} width="1.4" height="30" fill="#ffb469" opacity="0.4" />
          <rect x={x + 4} y={y + 6} width="2.6" height="4" fill="#ffd88a" opacity="0.85" />
        </g>
      ))}

      {/* Sé cathedral towers */}
      <g fill="#2e2949">
        <rect x="170" y="100" width="9.5" height="27" />
        <rect x="189" y="100" width="9.5" height="27" />
        <rect x="179" y="109" width="11" height="18" />
        <path d="M169 100L174.7 91L180.5 100ZM188 100L193.7 91L199.5 100Z" />
      </g>

      {/* Torre dos Clérigos */}
      <g>
        <g fill="#28233f">
          <rect x="69" y="86" width="14" height="40" />
          <rect x="67" y="83.4" width="18" height="3.4" />
          <rect x="71" y="64" width="10" height="20" />
          <rect x="69.4" y="61.6" width="13.2" height="3.2" />
          <rect x="72.4" y="51" width="7.2" height="11" />
          <path d="M71.6 51Q76 40.5 80.4 51Z" />
          <rect x="75.3" y="35" width="1.4" height="9" />
          <rect x="73.8" y="37.4" width="4.4" height="1.2" />
        </g>
        {/* rim light from the low sun */}
        <g fill="#ffc57a" opacity="0.85">
          <rect x="81.8" y="86" width="1.2" height="40" />
          <rect x="79.8" y="64" width="1.2" height="20" />
          <rect x="78.6" y="51" width="1" height="11" />
        </g>
        <circle cx="76" cy="73" r="2.5" fill="#ffe7ad" />
        <rect x="74.8" y="53.6" width="2.4" height="5.6" rx="1.2" fill="#ffd88a" />
        <rect x="74.6" y="94" width="2.8" height="7" rx="1.4" fill="#141228" opacity="0.7" />
      </g>

      {/* hillside terrace */}
      {TERRACE.map((house, index) => {
        const top = TERRACE_BASE - house.h;
        return (
          <g key={house.x}>
            <rect x={house.x} y={top} width={house.w} height={house.h + 40} fill={house.color} />
            <rect x={house.x} y={top} width="1.4" height={house.h} fill="#1d2038" opacity="0.3" />
            <rect x={house.x + house.w - 1.6} y={top} width="1.6" height={house.h} fill="#ffc57a" opacity="0.45" />
            {[0, 1, 2].map((row) =>
              [0, 1].map((col) => (
                <rect
                  key={`${row}-${col}`}
                  x={house.x + 4 + col * ((house.w - 11) / 1)}
                  y={top + 7 + row * 12}
                  width="3.4"
                  height="6.2"
                  fill={(index + row * 2 + col) % 5 === 0 ? '#ffdc8f' : '#1d2038'}
                  opacity={(index + row * 2 + col) % 5 === 0 ? 0.95 : 0.6}
                />
              )),
            )}
            <path
              d={`M${house.x - 1} ${top}L${house.x + 2.5} ${top - 4.6}H${house.x + house.w - 2.5}L${house.x + house.w + 1} ${top}Z`}
              fill="#8f3d2b"
            />
          </g>
        );
      })}
      <rect x="0" y="120" width="262" height="146" fill="#2a2444" opacity="0.26" />

      {/* river */}
      <rect x="0" y={WATER} width="640" height={360 - WATER} fill={ref('water')} />
      <path d={`M430 ${WATER}H466L532 360H364Z`} fill={ref('path')} opacity="0.75" />

      {/* bridge reflection */}
      <g clipPath={ref('river')} opacity="0.26">
        <g transform={`translate(0 ${WATER * 1.55}) scale(1 -0.55)`}>
          <Bridge />
        </g>
      </g>

      {/* Ponte Dom Luís I */}
      <Bridge />

      {/* metro on the upper deck, scooter headlight on the lower deck */}
      <g transform="translate(262 119.6)">
        <g
          className="vista__traffic"
          style={{ animationDuration: '26s', animationDirection: 'reverse' }}
        >
          <rect x="0" y="0" width="17" height="4.4" rx="1.4" fill="#f5bd60" />
          <rect x="2" y="1" width="13" height="1.5" fill="#fff6d8" />
        </g>
      </g>
      <g transform="translate(262 236.6)">
        <g className="vista__traffic">
          <circle r="7" fill={ref('lamp')} />
          <circle r="1.6" fill="#fff6d8" />
        </g>
      </g>

      {/* river mist */}
      <rect
        className="vista__mist"
        x="-40"
        y="226"
        width="720"
        height="62"
        fill={ref('mist')}
      />

      {/* sun path glints */}
      <g fill="#ffe7ad">
        {GLINTS.map(([x, y, w], i) => (
          <rect
            key={`${x}-${y}`}
            className="vista__glint"
            style={{ animationDelay: `${-(i * 0.47) % 3.2}s` }}
            x={x - w / 2}
            y={y}
            width={w}
            height={i < 7 ? 1.7 : 1.1}
            rx="0.8"
            opacity={i < 7 ? 0.95 : 0.5}
          />
        ))}
      </g>

      {/* rabelo boat */}
      <g transform="translate(352 303)">
        <g className="vista__sail">
          <g className="vista__boat">
            <ellipse cx="2" cy="9" rx="40" ry="2.6" fill="#0a1a31" opacity="0.5" />
            <path d="M-30 -5L-54 6" stroke="#24161a" strokeWidth="1.6" strokeLinecap="round" />
            <path
              d="M-36-3C-30 5-22 7-12 7H20C30 7 36 2 42-9C36-3 30 0 22 0H-24C-29 0-33-1-36-3Z"
              fill="#24161a"
            />
            <g fill="#7a4326" stroke="#3a1f12" strokeWidth="0.7">
              <ellipse cx="-11" cy="-3" rx="4.6" ry="3.3" />
              <ellipse cx="-1" cy="-3" rx="4.6" ry="3.3" />
              <ellipse cx="9" cy="-3" rx="4.6" ry="3.3" />
            </g>
            <path d="M2 0V-42M-16-39H20" stroke="#24161a" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M-14-38H18Q23-24 17-11H-13Q-8-24-14-38Z" fill="#f6e8c8" />
            <path d="M18-38Q23-24 17-11H12Q17-24 13-38Z" fill="#e3c592" />
          </g>
        </g>
      </g>

      {/* Ribeira quay + houses */}
      <rect x="-6" y={QUAY - 1} width="262" height="9" fill="#3b2f45" />
      <g fill="#171629">
        {[10, 38, 66, 94, 122, 150, 178, 206, 234].map((x) => (
          <path key={x} d={`M${x} ${QUAY + 8}V${QUAY + 4.5}Q${x + 6} ${QUAY - 0.5} ${x + 12} ${QUAY + 4.5}V${QUAY + 8}Z`} />
        ))}
      </g>
      {HOUSES.map((house, index) => (
        <HouseFront key={house.x} house={house} index={index} />
      ))}
      <rect x="-6" y="140" width="262" height="120" fill={ref('shade')} clipPath={ref('fronts')} />
      <rect x="-6" y={QUAY + 8} width="262" height="6" fill="#0a1a31" opacity="0.35" />
    </svg>
  );
}
