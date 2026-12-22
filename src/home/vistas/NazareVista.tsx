import { useId } from 'react';

/**
 * Praia do Norte on a canyon swell: a backlit emerald wall pitching into a
 * hollow barrel, the red-striped Farol da Nazaré on its basalt headland, a
 * crowd on the fort and one tiny surfer for scale.
 *
 * Pure SVG; motion comes from the `.vista__*` classes in global.css and only
 * runs while `live` is true.
 */

/** Crest line, left to right: peak, then the shoulder running down to the channel. */
const CREST = 'M-10 104C30 78 80 60 140 56C190 52 236 59 276 76';
const SHOULDER = 'C340 100 410 148 462 204C490 234 520 252 560 262';
/** Leading edge of the pitching lip, from where it throws down to the impact zone. */
const LIP_EDGE = 'C256 118 200 196 100 238';

const WAVE_BODY = `${CREST}${SHOULDER}L650 268V360H-10Z`;
const CURTAIN = `${CREST}${LIP_EDGE}C60 250 20 262-10 270Z`;
const TUBE = `M276 76${LIP_EDGE}C170 252 250 226 280 170C294 140 290 100 276 76Z`;

const FLOW_LINES = [
  'M214 344C236 290 276 230 292 176',
  'M262 346C290 286 322 216 312 112',
  'M312 348C340 296 372 220 356 132',
  'M364 348C390 304 422 240 408 166',
  'M420 350C442 316 470 264 456 212',
  'M476 352C492 328 512 290 506 256',
];

const CURTAIN_LINES = [
  'M236 68C220 112 174 172 112 218',
  'M186 60C172 102 134 152 72 198',
  'M136 60C124 98 90 138 30 178',
  'M86 70C76 102 48 130 0 158',
  'M40 86C34 108 16 126-10 140',
];

const SPRAY: readonly (readonly [number, number, number])[] = [
  [30, 82, 15],
  [70, 67, 17],
  [112, 59, 18],
  [154, 55, 18],
  [196, 56, 17],
  [236, 63, 15],
  [270, 74, 13],
  [304, 88, 11],
  [338, 104, 9],
];

const WHITEWATER: readonly (readonly [number, number, number])[] = [
  [-8, 206, 30],
  [30, 196, 20],
  [58, 214, 25],
  [16, 238, 34],
  [92, 236, 21],
  [70, 262, 30],
  [124, 262, 20],
  [112, 284, 24],
  [158, 282, 16],
  [186, 292, 11],
  [8, 286, 36],
  [52, 298, 26],
];

/** Droplets thrown off the lip edge and the impact zone. */
const DROPLETS: readonly (readonly [number, number, number])[] = [
  [268, 92, 2.2],
  [258, 112, 1.6],
  [246, 134, 2.4],
  [230, 158, 1.8],
  [212, 180, 2.6],
  [190, 198, 1.7],
  [166, 212, 2.3],
  [140, 224, 1.6],
  [204, 262, 1.8],
  [178, 250, 1.3],
  [226, 276, 1.5],
  [44, 176, 2.2],
  [84, 200, 1.6],
  [14, 168, 1.8],
];

const CROWD_XS = [551, 555.5, 560, 588, 592.5, 597, 601.5, 606, 612, 616.5, 621, 627, 631.5, 636];

export function NazareVista({ live = true }: { live?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (name: string): string => `nv-${uid}-${name}`;
  const ref = (name: string): string => `url(#${id(name)})`;

  return (
    <svg
      className="vista vista--nazare"
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="A giant emerald wave breaking at Nazaré beside the red-striped lighthouse on the cliff"
      data-live={live ? '' : undefined}
    >
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1f33" />
          <stop offset="0.42" stopColor="#1b4759" />
          <stop offset="0.78" stopColor="#6fb3a6" />
          <stop offset="1" stopColor="#e4f1dc" />
        </linearGradient>
        <radialGradient id={id('sun')} cx="150" cy="44" r="300" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff7dc" stopOpacity="0.9" />
          <stop offset="0.3" stopColor="#d9f7e6" stopOpacity="0.42" />
          <stop offset="1" stopColor="#d9f7e6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('sea')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3f8f8d" />
          <stop offset="1" stopColor="#0f4a58" />
        </linearGradient>
        <linearGradient
          id={id('wave')}
          x1="0"
          y1="52"
          x2="0"
          y2="360"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#d2fdf1" />
          <stop offset="0.07" stopColor="#84ecd5" />
          <stop offset="0.17" stopColor="#2fceb1" />
          <stop offset="0.36" stopColor="#17a593" />
          <stop offset="0.57" stopColor="#0d7a76" />
          <stop offset="0.8" stopColor="#0a5160" />
          <stop offset="1" stopColor="#062c41" />
        </linearGradient>
        <radialGradient id={id('backlight')} cx="300" cy="120" r="190" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#c8ffec" stopOpacity="0.6" />
          <stop offset="1" stopColor="#c8ffec" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('hollow')} cx="250" cy="262" r="200" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#042a38" stopOpacity="0.62" />
          <stop offset="1" stopColor="#042a38" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('tube')} x1="290" y1="80" x2="120" y2="250" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#12827a" />
          <stop offset="0.45" stopColor="#07525a" />
          <stop offset="1" stopColor="#032832" />
        </linearGradient>
        <linearGradient id={id('curtain')} x1="200" y1="56" x2="60" y2="270" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor="#e9fff8" />
          <stop offset="0.68" stopColor="#a5eedc" />
          <stop offset="1" stopColor="#e8fbf5" />
        </linearGradient>
        <radialGradient id={id('puff')} cx="0.42" cy="0.36" r="0.62">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.72" stopColor="#f3fcf9" />
          <stop offset="1" stopColor="#d3f0ea" />
        </radialGradient>
        <radialGradient id={id('haze')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('cliff')} x1="440" y1="0" x2="650" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#333d4c" />
          <stop offset="0.35" stopColor="#1a2230" />
          <stop offset="1" stopColor="#0b111b" />
        </linearGradient>
        <linearGradient id={id('fort')} x1="548" y1="0" x2="650" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e2cfa3" />
          <stop offset="1" stopColor="#8d7a5c" />
        </linearGradient>
        <linearGradient id={id('beam')} x1="572" y1="0" x2="320" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff0b8" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff0b8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('fore')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#062c41" stopOpacity="0" />
          <stop offset="1" stopColor="#051f30" stopOpacity="0.85" />
        </linearGradient>
        <clipPath id={id('body')}>
          <path d={WAVE_BODY} />
        </clipPath>
      </defs>

      {/* sky, veiled sun, horizon */}
      <rect width="640" height="360" fill={ref('sky')} />
      <rect width="640" height="360" fill={ref('sun')} />
      <rect x="0" y="214" width="640" height="70" fill={ref('sea')} />
      <rect x="0" y="213.4" width="640" height="1.2" fill="#f4fff6" opacity="0.6" />

      {/* spindrift blown back off the crest */}
      <ellipse
        className="vista__mist"
        cx="160"
        cy="54"
        rx="250"
        ry="56"
        fill={ref('haze')}
      />

      {/* the wave */}
      <g className="vista__swell">
        <path d={WAVE_BODY} fill={ref('wave')} />
        <g clipPath={ref('body')}>
          <rect x="100" y="40" width="420" height="300" fill={ref('backlight')} />
          <rect x="40" y="60" width="440" height="300" fill={ref('hollow')} />
          {/* water drawing up the face */}
          <g fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.24">
            {FLOW_LINES.map((d, i) => (
              <path
                key={d}
                className="vista__flow"
                style={{ animationDelay: `${-i * 0.37}s` }}
                d={d}
              />
            ))}
          </g>
        </g>

        {/* inside the barrel */}
        <path d={TUBE} fill={ref('tube')} />
        <path
          d="M280 170C250 226 170 252 100 238"
          fill="none"
          stroke="#5fe0c5"
          strokeWidth="1.4"
          opacity="0.45"
        />

        {/* the falling lip */}
        <path d={CURTAIN} fill={ref('curtain')} />
        <g fill="none" stroke="#22c4a8" strokeWidth="2" strokeLinecap="round" opacity="0.3">
          {CURTAIN_LINES.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <path
          d={`M276 76${LIP_EDGE}`}
          fill="none"
          stroke="#ffffff"
          strokeWidth="4.5"
          strokeLinecap="round"
        />

        {/* unbroken shoulder catching the light */}
        <path
          d={`M276 76${SHOULDER}`}
          fill="none"
          stroke="#f2fff9"
          strokeWidth="2.6"
          strokeLinecap="round"
          opacity="0.82"
        />
        <path d={CREST} fill="none" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" />

        {/* feathering spray */}
        <g fill="#ffffff">
          {SPRAY.map(([x, y, r], i) => (
            <g key={x} transform={`translate(${x} ${y}) rotate(-28)`}>
              <ellipse
                className="vista__spray"
                style={{ animationDelay: `${-(i * 0.43) % 2.8}s` }}
                rx={r}
                ry={r * 0.34}
                opacity="0.8"
              />
            </g>
          ))}
        </g>

        {/* surfer and wake */}
        <g transform="translate(336 228)">
          <g className="vista__surfer">
            <path
              d="M0 0C-18-22-34-46-42-80"
              fill="none"
              stroke="#ffffff"
              strokeWidth="7"
              strokeLinecap="round"
              opacity="0.16"
            />
            <path
              d="M0 0C-18-22-34-46-42-80"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.9"
            />
            <ellipse rx="9" ry="1.9" fill="#ffffff" transform="rotate(28)" />
            <g stroke="#08141f" strokeWidth="2.4" strokeLinecap="round" fill="none">
              <path d="M-2 -1L1 -6.5L5 -10" />
              <path d="M1 -6.5L-4.5 -9" />
              <path d="M5 -10L9.5 -7.5" />
            </g>
            <circle cx="6" cy="-12.6" r="2" fill="#08141f" />
          </g>
        </g>
      </g>

      {/* whitewater detonating behind the barrel */}
      <ellipse cx="50" cy="300" rx="150" ry="34" fill="#0a5160" opacity="0.45" />
      <g fill={ref('puff')}>
        {WHITEWATER.map(([x, y, r], i) => (
          <circle
            key={`${x}-${y}`}
            className="vista__foam"
            style={{ animationDelay: `${-(i * 0.55) % 3.4}s` }}
            cx={x}
            cy={y}
            r={r}
          />
        ))}
      </g>
      <ellipse cx="60" cy="236" rx="150" ry="70" fill={ref('haze')} opacity="0.55" />
      <g fill="#ffffff">
        {DROPLETS.map(([x, y, r], i) => (
          <circle
            key={`${x}-${y}`}
            className="vista__glint"
            style={{ animationDelay: `${-(i * 0.61) % 3.2}s` }}
            cx={x}
            cy={y}
            r={r}
          />
        ))}
      </g>
      <path
        d="M130 296C210 306 300 300 380 308C440 313 520 304 600 298"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="42 16 12 22"
        opacity="0.34"
      />

      {/* jet-ski waiting in the channel */}
      <g transform="translate(520 287)">
        <g className="vista__boat">
          <path d="M-9 0q-16 2.5-34 7" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          <path d="M-9 0.5H7.5L11-3L-1-4.4L-8-2.6Z" fill="#e4472f" />
          <path d="M-1-4.4L1-8.6" stroke="#08141f" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="1.6" cy="-10.6" r="1.7" fill="#08141f" />
        </g>
      </g>

      {/* basalt headland */}
      <path
        d="M650 360V152L620 148L596 150L566 148L540 152L524 160L514 178L508 204L500 230L488 256L476 280L462 300L448 318L436 360Z"
        fill={ref('cliff')}
      />
      <g fill="none" stroke="#56647a" strokeWidth="1.2" strokeLinejoin="round" opacity="0.55">
        <path d="M514 186L542 180L582 187L650 181" />
        <path d="M503 228L532 221L572 229L622 223L650 227" />
        <path d="M486 268L522 260L562 270L612 264L650 269" />
        <path d="M466 306L506 298L552 309L604 302L650 306" />
        <path d="M534 160L528 204L536 248L526 300M588 152L594 206L584 262L592 330" opacity="0.7" />
      </g>
      <path
        d="M524 160L540 152L566 148L596 150L620 148L650 152"
        fill="none"
        stroke="#c2a878"
        strokeWidth="1.6"
        opacity="0.75"
      />
      {/* surge at the foot of the cliff */}
      <g fill="#ffffff" opacity="0.8">
        <ellipse className="vista__foam" cx="456" cy="318" rx="20" ry="5" />
        <ellipse className="vista__foam" style={{ animationDelay: '-1.4s' }} cx="478" cy="290" rx="12" ry="3.4" />
      </g>

      {/* Forte de São Miguel Arcanjo + the Farol */}
      <path d="M546 151L549 131H650V151Z" fill={ref('fort')} />
      <g fill={ref('fort')}>
        {[550, 560, 570, 580, 590, 600, 610, 620, 630, 640].map((x) => (
          <rect key={x} x={x} y="127.6" width="5.4" height="3.6" />
        ))}
      </g>
      <rect x="546" y="141" width="104" height="1" fill="#6f5f45" opacity="0.6" />
      <g fill="#10151f">
        {CROWD_XS.map((x) => (
          <g key={x}>
            <rect x={x - 0.8} y="123.4" width="1.6" height="4.4" rx="0.6" />
            <circle cx={x} cy="122.4" r="1.05" />
          </g>
        ))}
      </g>
      <g transform="translate(572 128) scale(1.5) translate(-572 -128)">
        <rect x="567" y="104" width="10" height="24" fill="#f6f1e6" />
        <rect x="567" y="108" width="10" height="5" fill="#d43a2c" />
        <rect x="567" y="118.6" width="10" height="5" fill="#d43a2c" />
        <rect x="574.4" y="104" width="2.6" height="24" fill="#10151f" opacity="0.22" />
        <rect x="564" y="100.8" width="16" height="3.4" rx="0.8" fill="#1b212c" />
        <rect className="vista__lamp" x="568" y="91.6" width="8" height="9.4" fill="#fff0b8" />
        <path d="M568 91.6V101M572 91.6V101M576 91.6V101" stroke="#d43a2c" strokeWidth="0.9" />
        <path d="M565.6 92L572 84L578.4 92Z" fill="#d43a2c" />
        <circle cx="572" cy="83.4" r="1.2" fill="#d43a2c" />
      </g>
      <path
        className="vista__beam"
        style={{ transformOrigin: '572px 80px' }}
        d="M572 80L320 36V118Z"
        fill={ref('beam')}
      />

      {/* foreground water */}
      <rect x="-10" y="300" width="660" height="60" fill={ref('fore')} />
      <g fill="none" stroke="#ffffff" strokeLinecap="round" opacity="0.22">
        <path d="M150 338q40-8 80 0t80 0" strokeWidth="1.6" />
        <path d="M300 350q34-6 68 0t68 0" strokeWidth="1.3" />
      </g>
    </svg>
  );
}
