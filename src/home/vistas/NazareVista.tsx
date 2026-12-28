import { useId } from 'react';
import { heightAt, seeded, shape, through, type Point } from './ink';

/**
 * Praia do Norte from the cliffs at last light: a slate-indigo canyon wall
 * standing over the Forte de São Miguel Arcanjo, the low sun burning sea-glass
 * green through its crest, one surfer running from the whitewater, and the
 * squat red Farol sweeping its lamp across the face.
 *
 * Two layers, both SVG. The still one carries every filter (foam, spindrift,
 * rock) and never changes, so it is rasterised once; the moving one on top is
 * plain gradients driven by the `.vista__*` classes in global.css, and only
 * runs while `live` is true. The card crops to the middle band on wide
 * screens: keep what matters between y 66 and y 294.
 */

/** Low behind the crest, just right of the lip. */
const SUN: Point = [300, 108];
/** Shafts through the gaps in the cloud. */
const RAYS = [-168, -147, -128, -101, -74, -52, -31, -13].map((angle, i) => {
  const [a, b] = [angle - 2.2 - (i % 3), angle + 1.6 + (i % 2) * 2].map((t) => (t * Math.PI) / 180) as [number, number];
  return shape([SUN, [SUN[0] + 270 * Math.cos(a), SUN[1] + 270 * Math.sin(a)], [SUN[0] + 270 * Math.cos(b), SUN[1] + 270 * Math.sin(b)]]);
});

/** Top of the wave: the broken part, the peak, then the long shoulder falling away behind the fort. */
const CREST: readonly Point[] = [
  [-20, 132],
  [30, 122],
  [76, 110],
  [124, 99],
  [168, 90],
  [212, 86],
  [256, 88],
  [304, 96],
  [356, 111],
  [410, 131],
  [466, 156],
  [524, 180],
  [590, 198],
  [660, 208],
];
const CREST_D = through(CREST);
const WALL_D = `${CREST_D}L660 372H-20Z`;
/** The next wave of the set, out in the haze. */
const NEXT_D = `${through([
  [300, 142],
  [380, 134],
  [450, 137],
  [520, 146],
  [590, 151],
  [660, 150],
])}V240H300Z`;

/** Edge of the lip as it throws, from the last unbroken water down to where it lands. */
const LIP: readonly Point[] = [
  [262, 89],
  [254, 104],
  [238, 126],
  [216, 152],
  [190, 180],
  [164, 206],
];
const CURTAIN_D = `${through(CREST.filter(([x]) => x >= 124 && x <= 256))}${through(LIP, true)}${through(
  [
    [150, 214],
    [136, 184],
    [126, 150],
    [120, 118],
    [124, 99],
  ],
  true,
)}Z`;
/** The hollow behind it: shadow with no edge of its own but the lip's. */
const HOLLOW_D = `${through([
  [240, 116],
  [262, 118],
  [270, 142],
  [262, 176],
  [238, 206],
  [204, 226],
  [168, 226],
  [150, 206],
  [190, 160],
])}Z`;

/** What has already broken: sheets of it coming down off the crest… */
const CASCADE_D = `${through([
  [-30, 104],
  [30, 96],
  [84, 86],
  [124, 84],
  [140, 118],
  [152, 156],
  [168, 200],
  [150, 262],
  [60, 276],
  [-30, 280],
])}Z`;
/** …and the boil they turn into, tumbling the height of the wall and rolling out ahead of itself. Far puffs first. */
const BOIL_EDGE: readonly Point[] = [
  [84, 100],
  [112, 128],
  [130, 162],
  [150, 206],
  [204, 236],
  [240, 262],
  [252, 284],
  [236, 306],
];
const BOIL = (() => {
  const random = seeded(0xb011);
  const count = 210;
  return Array.from({ length: count }, (_, i) => {
    const f = i / count;
    const y = 104 + 204 * f;
    const reach = heightAt(BOIL_EDGE.map(([x, edgeY]) => [edgeY, x] as const), y);
    const across = random() ** 0.8;
    const r = (6 + 15 * random() ** 1.4) * (0.62 + 0.6 * f) * (1 - 0.4 * across ** 6);
    return { x: -24 + (reach + 14) * across, y: y + 8 * random(), rx: r * (1.1 + 0.5 * random()), ry: r * 0.86 };
  });
})();

/** Threads of water drawn up the wall, bent to its curve; denser and brighter toward the lip. */
const THREADS = (() => {
  const random = seeded(0x5e7);
  const sets = ['', '', ''];
  for (let i = 0; i < 190; i += 1) {
    const x = 226 + 300 * random() ** 1.25;
    const top = heightAt(CREST, x);
    const fall = Math.min(1, (330 - top) / 230);
    const from = 3 + 60 * random() ** 2;
    const to = Math.min(from + 20 + 90 * random(), 190 * fall);
    const lean = 26 + 30 * random();
    const at = (depth: number): Point => {
      const f = depth / 190;
      return [x + lean * Math.sin(f * 2.6) - 66 * f * f, top + depth];
    };
    sets[i % 3] += through([at(from), at(from + (to - from) * 0.33), at(from + (to - from) * 0.67), at(to)]);
  }
  return sets;
})();

/** The same water going over: threads that leave the crest and fall with the lip. */
const FALLING = (() => {
  const random = seeded(0xfa11);
  let d = '';
  for (let i = 0; i < 70; i += 1) {
    const f = random();
    const from = random() * 0.45;
    const to = Math.min(1, from + 0.25 + 0.6 * random());
    // Between the lip's edge and the back of the curtain.
    const at = (t: number): Point => {
      const k = t * (LIP.length - 1);
      const j = Math.min(LIP.length - 2, Math.floor(k));
      const [ax, ay] = LIP[j]!;
      const [bx, by] = LIP[j + 1]!;
      const x = ax + (bx - ax) * (k - j);
      const y = ay + (by - ay) * (k - j);
      return [x - f * (118 - 70 * t), y - f * (4 - 30 * t) * (1 - t * 0.4)];
    };
    d += through([at(from), at(from + (to - from) * 0.5), at(to)]);
  }
  return d;
})();

/** Water coming apart along the falling edge. */
const LIP_BEADS = (() => {
  const random = seeded(0xbead);
  let d = '';
  for (let i = 0; i < 110; i += 1) {
    const k = (0.18 + 0.82 * random() ** 0.7) * (LIP.length - 1);
    const j = Math.min(LIP.length - 2, Math.floor(k));
    const [ax, ay] = LIP[j]!;
    const [bx, by] = LIP[j + 1]!;
    const off = 9 * random() ** 2.4;
    d += `M${(ax + (bx - ax) * (k - j) + off * 0.8).toFixed(1)} ${(ay + (by - ay) * (k - j) + off).toFixed(1)}h.01`;
  }
  return d;
})();

/** Wisps torn off the crest and carried back by the wind: long soft sprites, never a hard stroke. */
const WISPS = (() => {
  const random = seeded(0x5a17);
  return Array.from({ length: 16 }, (_, i) => {
    const x = 92 + i * 19 + 12 * random();
    return {
      x,
      y: heightAt(CREST, x) - 6 - 8 * random(),
      rx: 20 + 24 * random(),
      ry: 2 + 3.4 * random(),
      turn: 14 + 16 * random(),
      delay: -4.6 * random(),
    };
  });
})();

/** Droplets hanging in the light above the lip. */
const DROPS = (() => {
  const random = seeded(0xd409);
  return Array.from({ length: 60 }, () => {
    const x = 70 + 300 * random();
    return [x, heightAt(CREST, x) - 1 - 26 * random() ** 2, 0.25 + 0.55 * random() ** 2] as const;
  });
})();

const ROCK: readonly Point[] = [
  [660, 214],
  [470, 216],
  [462, 222],
  [456, 236],
  [446, 246],
  [442, 262],
  [430, 274],
  [426, 292],
  [412, 306],
  [404, 326],
  [386, 342],
  [378, 372],
  [660, 372],
];

/** Scrub and fallen stone along the foot of the walls. */
const SCRUB = (() => {
  const random = seeded(0x5c2b);
  const top: Point[] = [];
  for (let x = 474; x <= 664; x += 4) top.push([x, 230 - 4.5 * random() - (x > 536 ? 1 : 0)]);
  return shape([...top, [664, 244], [600, 239 + 3 * random()], [540, 240], [474, 234]]);
})();

/** The fort's two seaward walls, meeting at the prow the lighthouse stands on. */
const FORT_LIT: readonly Point[] = [
  [490, 191.4],
  [536, 187.8],
  [536, 232],
  [483, 230],
];
const FORT_SHADE: readonly Point[] = [
  [536, 187.8],
  [660, 192.4],
  [660, 236],
  [536, 232],
];

/** Everyone who came to watch: along the fort wall and out on the point. */
const CROWD = (() => {
  const random = seeded(0xc40d);
  let d = '';
  const stand = (x: number, foot: number, tall: number): void => {
    const lean = (random() - 0.5) * 0.7;
    const top = foot - tall;
    d += `M${x.toFixed(1)} ${foot}L${(x + lean).toFixed(1)} ${(top + 1.5).toFixed(1)}`;
    // Some hold a phone or a long lens up toward the water.
    if (random() < 0.34) d += `L${(x + lean - 1.7).toFixed(1)} ${(top + 1.1).toFixed(1)}`;
    d += `M${(x + lean).toFixed(1)} ${(top + 0.3).toFixed(1)}h.01`;
  };
  for (let x = 494; x < 640; x += 2.6 + 6 * random() ** 2) if (x < 530 || x > 566) stand(x, x < 536 ? 191.4 - (x - 490) * 0.078 : 187.8 + (x - 536) * 0.037, 4.8 + 0.9 * random());
  for (let x = 464; x < 484; x += 3.4 + 3 * random()) stand(x, 217.4, 5.4 + random());
  return d;
})();

const LAMP: Point = [547, 155];

export function NazareVista({ live = true }: { live?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (name: string): string => `nv-${uid}-${name}`;
  const ref = (name: string): string => `url(#${id(name)})`;
  const frame = { viewBox: '0 0 640 360', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': true } as const;

  return (
    <div
      className="vista vista--nazare"
      role="img"
      aria-label="A canyon wave towering over the fort and the red lighthouse at Nazaré, with one surfer on its face"
      data-live={live ? '' : undefined}
    >
      <svg {...frame} className="vista-layer">
        <defs>
          <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0d182a" />
            <stop offset="0.18" stopColor="#23324c" />
            <stop offset="0.32" stopColor="#5b5268" />
            <stop offset="0.43" stopColor="#a8705f" />
            <stop offset="0.56" stopColor="#e7a56c" />
          </linearGradient>
          <linearGradient id={id('clouds')} x1="0" y1="0" x2="0" y2="220" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#0b1424" stopOpacity="0.9" />
            <stop offset="0.24" stopColor="#4a4153" stopOpacity="0.9" />
            <stop offset="0.42" stopColor="#d08a62" stopOpacity="0.85" />
            <stop offset="0.7" stopColor="#ffd6a0" stopOpacity="0.7" />
            <stop offset="1" stopColor="#ffd6a0" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={id('sun')} cx={SUN[0]} cy={SUN[1]} r="260" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff6dc" />
            <stop offset="0.16" stopColor="#ffdf9f" stopOpacity="0.92" />
            <stop offset="0.46" stopColor="#f3a566" stopOpacity="0.46" />
            <stop offset="1" stopColor="#c86f55" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('ray')} cx={SUN[0]} cy={SUN[1]} r="250" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffe9bd" stopOpacity="0.36" />
            <stop offset="1" stopColor="#ffd9a0" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id('wall')} x1="300" y1="86" x2="262" y2="330" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#3b8f8c" />
            <stop offset="0.1" stopColor="#21646f" />
            <stop offset="0.26" stopColor="#183f59" />
            <stop offset="0.5" stopColor="#122a47" />
            <stop offset="0.76" stopColor="#0d1f38" />
            <stop offset="1" stopColor="#142c44" />
          </linearGradient>
          <linearGradient id={id('next')} x1="0" y1="134" x2="0" y2="206" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#a98d80" />
            <stop offset="0.18" stopColor="#66717f" />
            <stop offset="1" stopColor="#2f4a63" />
          </linearGradient>
          {/* Where the sun gets through: brightest just right of the lip, gone by the shoulder. */}
          <radialGradient id={id('glass')} cx="292" cy="96" r="190" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#d8ffe2" />
            <stop offset="0.2" stopColor="#86ecc4" stopOpacity="0.92" />
            <stop offset="0.5" stopColor="#3aa99a" stopOpacity="0.55" />
            <stop offset="1" stopColor="#1f6f79" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id('thread')} x1="0" y1="90" x2="0" y2="290" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#dcfff0" stopOpacity="0.85" />
            <stop offset="0.3" stopColor="#8fd8d0" stopOpacity="0.42" />
            <stop offset="1" stopColor="#7fa3c4" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id={id('curtain')} x1="236" y1="90" x2="150" y2="214" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#bdf5d6" />
            <stop offset="0.16" stopColor="#5fbfae" />
            <stop offset="0.42" stopColor="#2c7480" />
            <stop offset="0.72" stopColor="#5d8597" />
            <stop offset="1" stopColor="#cdd9e2" />
          </linearGradient>
          <linearGradient id={id('falling')} x1="230" y1="90" x2="160" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#f2fff2" stopOpacity="0.5" />
            <stop offset="0.5" stopColor="#174f5e" stopOpacity="0.5" />
            <stop offset="1" stopColor="#f3f8fb" stopOpacity="0.8" />
          </linearGradient>
          <linearGradient id={id('cascade')} x1="110" y1="88" x2="70" y2="280" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff0d6" />
            <stop offset="0.24" stopColor="#d9dfe3" />
            <stop offset="0.62" stopColor="#8fa3b8" />
            <stop offset="1" stopColor="#5f7894" />
          </linearGradient>
          <radialGradient id={id('veil')}>
            <stop offset="0" stopColor="#dfe7ec" stopOpacity="0.62" />
            <stop offset="0.5" stopColor="#cfdae3" stopOpacity="0.26" />
            <stop offset="1" stopColor="#c3d0dc" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('puff')} cx="0.66" cy="0.24" r="0.8">
            <stop offset="0" stopColor="#fdf1e0" />
            <stop offset="0.26" stopColor="#ccd6de" />
            <stop offset="0.62" stopColor="#7990aa" />
            <stop offset="1" stopColor="#46607f" stopOpacity="0.1" />
          </radialGradient>
          <linearGradient id={id('plume')} x1="0" y1="44" x2="0" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffdfb4" stopOpacity="0" />
            <stop offset="0.5" stopColor="#ffe9c9" stopOpacity="0.6" />
            <stop offset="1" stopColor="#fff8ec" />
          </linearGradient>
          <linearGradient id={id('front')} x1="0" y1="284" x2="0" y2="360" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#1d3a55" stopOpacity="0" />
            <stop offset="0.3" stopColor="#142c45" stopOpacity="0.9" />
            <stop offset="1" stopColor="#081728" />
          </linearGradient>
          <linearGradient id={id('rock')} x1="400" y1="214" x2="560" y2="330" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#6a5346" />
            <stop offset="0.3" stopColor="#332c30" />
            <stop offset="1" stopColor="#12131b" />
          </linearGradient>
          <linearGradient id={id('stone')} x1="482" y1="0" x2="640" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#8a6f58" />
            <stop offset="0.24" stopColor="#5d4e45" />
            <stop offset="0.27" stopColor="#3b3536" />
            <stop offset="1" stopColor="#1f1f26" />
          </linearGradient>
          <linearGradient id={id('tower')} x1="536" y1="0" x2="558" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#b8452f" />
            <stop offset="0.28" stopColor="#84261c" />
            <stop offset="1" stopColor="#35100d" />
          </linearGradient>
          <linearGradient id={id('grade')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#060d18" stopOpacity="0.5" />
            <stop offset="0.3" stopColor="#060d18" stopOpacity="0" />
            <stop offset="0.74" stopColor="#060d18" stopOpacity="0" />
            <stop offset="1" stopColor="#060d18" stopOpacity="0.6" />
          </linearGradient>
          <clipPath id={id('rockClip')}>
            <path d={shape(ROCK)} />
          </clipPath>
          <clipPath id={id('wallClip')}>
            <path d={WALL_D} />
          </clipPath>

          <filter id={id('blur3')} x="-20%" y="-60%" width="140%" height="220%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <filter id={id('blur9')} x="-20%" y="-60%" width="140%" height="220%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          {/* Long torn cloud. */}
          <filter id={id('cloud')} x="0" y="0" width="640" height="220" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.0055 0.03" numOctaves="3" seed="11" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.4 0 0 0 -1.62" result="n" />
            <feComposite in="SourceGraphic" in2="n" operator="in" />
          </filter>
          {/* Whitewater coming down: noise combed downhill, lit across its folds, ragged at the edges. */}
          <filter id={id('sheet')} x="-40" y="50" width="280" height="260" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.044 0.013" numOctaves="4" seed="14" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" />
            <feGaussianBlur stdDeviation="0.7" result="n" />
            <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="soft" />
            <feComposite in="soft" in2="n" operator="arithmetic" k1="0" k2="1.6" k3="2.2" k4="-1.45" result="mass" />
            <feComposite in="soft" in2="mass" operator="in" result="mask" />
            <feDiffuseLighting in="n" surfaceScale="13" diffuseConstant="1.2" lightingColor="#ffffff">
              <feDistantLight azimuth="330" elevation="52" />
            </feDiffuseLighting>
            <feColorMatrix values="0.6 0 0 0 0.42  0 0.5 0 0 0.52  0 0 0.4 0 0.62  0 0 0 1 0" result="lit" />
            <feBlend in="lit" in2="SourceGraphic" mode="multiply" result="shaded" />
            <feComposite in="shaded" in2="mask" operator="in" />
          </filter>
          {/* The boil: soft puffs torn into froth. */}
          <filter id={id('boil')} x="-60" y="70" width="380" height="270" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.05 0.056" numOctaves="4" seed="6" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="32" xChannelSelector="R" yChannelSelector="G" />
            <feGaussianBlur stdDeviation="0.7" result="torn" />
            <feTurbulence type="fractalNoise" baseFrequency="0.11 0.12" numOctaves="3" seed="21" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" />
            <feDiffuseLighting surfaceScale="4" diffuseConstant="1.25" lightingColor="#ffffff">
              <feDistantLight azimuth="305" elevation="52" />
            </feDiffuseLighting>
            <feColorMatrix values="0.36 0 0 0 0.66  0 0.32 0 0 0.7  0 0 0.26 0 0.76  0 0 0 1 0" result="froth" />
            <feBlend in="froth" in2="torn" mode="multiply" />
            <feComposite in2="torn" operator="in" />
          </filter>
          {/* Spindrift: noise combed along the wind, thinning as it goes. */}
          <filter id={id('drift')} x="-20" y="20" width="560" height="180" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.011 0.07" numOctaves="4" seed="23" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.4 0 0 0 -1.2" result="n" />
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="soft" />
            <feComposite in="soft" in2="n" operator="in" />
          </filter>
          {/* Wind texture on the wall. */}
          <filter id={id('chop')} x="150" y="80" width="500" height="230" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.02 0.085" numOctaves="4" seed="7" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.4 0 0 0 -0.2" />
            <feDiffuseLighting surfaceScale="4" diffuseConstant="1" lightingColor="#ffffff">
              <feDistantLight azimuth="282" elevation="40" />
            </feDiffuseLighting>
            <feColorMatrix values="0.5 0 0 0 0.17  0 0.5 0 0 0.17  0 0 0.5 0 0.17  0 0 0 1 0" result="lit" />
            <feComposite in="lit" in2="SourceGraphic" operator="in" />
          </filter>
          {/* The web foam leaves behind: the creases of the noise, drawn thin. */}
          <filter id={id('lace')} x="-20" y="190" width="680" height="180" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="turbulence" baseFrequency="0.014 0.062" numOctaves="3" seed="31" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -8 0 0 0 1.3" result="web" />
            <feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves="2" seed="5" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  6 0 0 0 -2.4" result="patch" />
            <feComposite in="web" in2="patch" operator="in" result="n" />
            <feComposite in="SourceGraphic" in2="n" operator="in" />
          </filter>
          <filter id={id('grain')} x="370" y="180" width="290" height="190" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.05 0.085" numOctaves="4" seed="3" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 -0.25" />
            <feDiffuseLighting surfaceScale="7" diffuseConstant="1.3" lightingColor="#ffffff">
              <feDistantLight azimuth="215" elevation="44" />
            </feDiffuseLighting>
            <feColorMatrix values="0.7 0 0 0 0.3  0 0.66 0 0 0.34  0 0 0.6 0 0.4  0 0 0 1 0" result="lit" />
            <feBlend in="lit" in2="SourceGraphic" mode="multiply" result="shaded" />
            <feComposite in="shaded" in2="SourceGraphic" operator="in" />
          </filter>
        </defs>

        <rect width="640" height="360" fill={ref('sky')} />
        <rect width="640" height="360" fill={ref('sun')} />
        <g filter={ref('cloud')}>
          <rect width="640" height="220" fill={ref('clouds')} />
        </g>
        <g fill={ref('ray')} filter={ref('blur3')}>
          {RAYS.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <path d={NEXT_D} fill={ref('next')} />

        {/* spray standing behind the crest */}
        <path
          d={`${through(CREST.map(([x, y]) => [x - 34, y - 42 + Math.max(0, x - 240) * 0.12] as const))}${through([...CREST].reverse().map(([x, y]) => [x, y + 12] as const), true)}Z`}
          fill={ref('plume')}
          filter={ref('drift')}
        />

        <g clipPath={ref('wallClip')}>
          <path d={WALL_D} fill={ref('wall')} />
          <path d={WALL_D} fill="#ffffff" filter={ref('chop')} style={{ mixBlendMode: 'overlay' }} opacity="0.55" />
          <path d={CREST_D} fill="none" stroke={ref('glass')} strokeWidth="80" filter={ref('blur9')} opacity="0.75" />
          <path d={CREST_D} fill="none" stroke={ref('glass')} strokeWidth="24" filter={ref('blur3')} opacity="0.95" />
          <path d={HOLLOW_D} fill="#04111f" filter={ref('blur9')} opacity="0.95" />
          <g fill="none" stroke={ref('thread')} strokeLinecap="round">
            <path d={THREADS[0]} strokeWidth="0.4" opacity="0.6" />
            <path d={THREADS[1]} strokeWidth="0.8" opacity="0.38" />
            <path d={THREADS[2]} strokeWidth="1.8" opacity="0.22" />
          </g>
        </g>
        <path d={through(CREST.filter(([x]) => x > 120))} fill="none" stroke="#fff3da" strokeWidth="0.9" opacity="0.8" />
        <g clipPath={ref('wallClip')}>
          <path d={CURTAIN_D} fill={ref('curtain')} />
          <path d={FALLING} fill="none" stroke={ref('falling')} strokeWidth="1.1" strokeLinecap="round" />
          <path d={through(LIP.slice(1).map(([x, y]) => [x - 10, y - 4] as const))} fill="none" stroke="#0c3a4a" strokeWidth="8" filter={ref('blur3')} opacity="0.42" />
          <path d={through(CREST.filter(([x]) => x > 100 && x < 300).map(([x, y]) => [x, y + 5] as const))} fill="none" stroke="#f3ffe9" strokeWidth="5" filter={ref('blur3')} opacity="0.6" />
        </g>
        <path d={through(LIP)} fill="none" stroke="#eafff0" strokeWidth="1.2" strokeLinecap="round" opacity="0.9" />
        <path d={LIP_BEADS} fill="none" stroke="#f6fff6" strokeWidth="0.9" strokeLinecap="round" opacity="0.75" />
        <path d={CASCADE_D} fill={ref('cascade')} filter={ref('sheet')} />
        <g filter={ref('boil')}>
          {BOIL.map(({ x, y, rx, ry }) => (
            <ellipse key={`${x}`} cx={x.toFixed(1)} cy={y.toFixed(1)} rx={rx.toFixed(1)} ry={ry.toFixed(1)} fill={ref('puff')} />
          ))}
        </g>

        <g fill={ref('veil')}>
          <ellipse cx="136" cy="214" rx="56" ry="36" opacity="0.8" />
          <ellipse cx="118" cy="110" rx="52" ry="26" opacity="0.8" />
          <ellipse cx="190" cy="296" rx="150" ry="20" />
          <ellipse cx="40" cy="250" rx="140" ry="44" opacity="0.5" />
        </g>
        <rect y="280" width="640" height="80" fill={ref('front')} />
        <rect x="-20" y="286" width="680" height="80" fill="#d5e0ea" filter={ref('lace')} opacity="0.5" />

        <g filter={ref('grain')}>
          <path d={shape(ROCK)} fill={ref('rock')} />
          <path d={shape(FORT_LIT)} fill={ref('stone')} />
          <path d={shape(FORT_SHADE)} fill="#34302f" />
          <path d={SCRUB} fill="#1b1d1a" />
        </g>
        {/* last light along the seaward edge */}
        <g clipPath={ref('rockClip')} fill="none" stroke="#e8a873">
          <path d={through(ROCK.slice(1, 12))} strokeWidth="34" filter={ref('blur9')} opacity="0.34" />
          <path d={through(ROCK.slice(1, 12))} strokeWidth="7" filter={ref('blur3')} opacity="0.4" />
        </g>
        <path d="M489 197L536 194L660 198.6" fill="none" stroke="#12100f" strokeWidth="1.1" opacity="0.75" />
        <path d="M490 191.4L536 187.8L660 192.4" fill="none" stroke="#d9a97a" strokeWidth="0.8" opacity="0.7" />
        <path d="M470 216.4L486 215.8" fill="none" stroke="#e0ab77" strokeWidth="0.9" opacity="0.6" />
        <g fill="#0d0c10">
          <path d="M503 209.6h3v7h-3zM519 208.6h3v7h-3z" opacity="0.8" />
        </g>
        <g fill="#ffcf83">
          <path d="M578 206.6h3v5h-3zM594 207.2h3v5h-3z" />
          <path d="M611 213.6a3.2 3.2 0 0 1 6.4 0V228h-6.4z" opacity="0.85" />
        </g>
        {/* the Farol: a squat oxblood drum on a stone foot, iron gallery, glazed lantern, red cap */}
        <path d="M534 189.6L535 184.6H559L560 190.6Z" fill="#6d6257" />
        <path d="M537.6 184.6C538 176 538.6 170 538.8 163.4H555.2C555.4 170 556 176 556.4 184.6Z" fill={ref('tower')} />
        <path d="M537.9 179.6H556.2M538.4 173.9H555.8M538.7 168.4H555.4" stroke="#4d150f" strokeWidth="0.5" opacity="0.7" />
        <rect x="543" y="171.4" width="1.5" height="4.2" fill="#160d0c" />
        <path d="M535.4 162.2H558.6L557.4 164.6H536.6Z" fill="#17181d" />
        <path d="M535.6 162.4V158.2M539 162.4V158.2M542.4 162.4V158.2M551.6 162.4V158.2M555 162.4V158.2M558.4 162.4V158.2M535.4 158.2H558.6M535.4 160.2H558.6" stroke="#1d1e24" strokeWidth="0.55" />
        <rect x="540.6" y="159.2" width="12.8" height="3" fill="#6a1f17" />
        <rect x="541" y="151" width="12" height="8.3" fill="#ffe7ae" />
        <path d="M541 151V159.3M544 151V159.3M547 151V159.3M550 151V159.3M553 151V159.3M541 155.2H553" stroke="#23222a" strokeWidth="0.6" />
        <path d="M539.2 151.2C540 148 543.4 145.4 546.2 144.8H547.8C550.6 145.4 554 148 554.8 151.2Z" fill={ref('tower')} />
        <path d="M547 145V137.4M544.6 140.4H549.4" stroke="#1d1e24" strokeWidth="0.8" />
        <path d={CROWD} fill="none" stroke="#0a0b10" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect width="640" height="360" fill={ref('grade')} />
      </svg>

      <svg {...frame} className="vista-layer">
        <defs>
          <linearGradient id={id('beam')} x1={LAMP[0]} y1="0" x2="180" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffe9b0" stopOpacity="0.8" />
            <stop offset="0.3" stopColor="#ffe3a2" stopOpacity="0.3" />
            <stop offset="1" stopColor="#ffe3a2" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id('wake')} x1="0" y1="2" x2="0" y2="-58" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={id('halo')} cx={LAMP[0]} cy={LAMP[1]} r="26" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff6d8" />
            <stop offset="0.2" stopColor="#ffe2a0" stopOpacity="0.7" />
            <stop offset="1" stopColor="#ffcf7a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('wisp')} cx="0.6" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fff1d8" stopOpacity="0.6" />
            <stop offset="1" stopColor="#fff1d8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('mist')} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#dfe6ee" stopOpacity="0.5" />
            <stop offset="1" stopColor="#dfe6ee" stopOpacity="0" />
          </radialGradient>
        </defs>
        {WISPS.map(({ x, y, rx, ry, turn, delay }) => (
          <g key={x} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(0)})`}>
            <ellipse className="vista__spray" style={{ animationDelay: `${delay.toFixed(2)}s` }} rx={rx} ry={ry} fill={ref('wisp')} />
          </g>
        ))}
        <ellipse className="vista__mist" cx="150" cy="288" rx="210" ry="34" fill={ref('mist')} />
        <ellipse className="vista__mist" style={{ animationDelay: '-7s' }} cx="90" cy="120" rx="170" ry="30" fill={ref('mist')} />

        {/* the surfer, for scale */}
        <g transform="translate(336 214)">
          <g className="vista__surfer">
            <path d="M-1 1C-14-10-27-30-35-58" fill="none" stroke={ref('wake')} strokeWidth="3.4" strokeLinecap="round" opacity="0.4" />
            <path d="M-1 1C-13-9-25-29-32-54" fill="none" stroke={ref('wake')} strokeWidth="1.2" strokeLinecap="round" />
            <path d="M-6 1.4C-9-1-13-1.6-17-4.2C-14.4 0.6-10 3-5 3.2Z" fill="#f4fbff" opacity="0.8" />
            <path d="M-7-2L7.4 3.4" stroke="#fff0d8" strokeWidth="1.5" strokeLinecap="round" />
            <g fill="none" stroke="#060a11" strokeLinecap="round" strokeLinejoin="round">
              <path d="M-3.6-1.2L-4.4-4.6L-1.2-6.4M3.4 1.4L4.6-2.6L-0.6-5.8" strokeWidth="2.1" />
              <path d="M-0.9-6L2.6-10.2" strokeWidth="3" />
              <path d="M2.2-10L-2.2-11.8L-4.6-10M2.8-9.8L6.6-7.8L9.4-8.8" strokeWidth="1.4" />
            </g>
            <circle cx="4.4" cy="-12.5" r="1.7" fill="#b63d2a" />
            <path d="M-1.6-7.6L1.8-11.4" stroke="#e8b27c" strokeWidth="0.5" strokeLinecap="round" opacity="0.8" />
          </g>
        </g>

        <g className="vista__beam" style={{ transformOrigin: `${LAMP[0]}px ${LAMP[1]}px` }}>
 {[62, 48, 35, 23, 12].map((spread) => (
            <path key={spread} d={`M${LAMP[0]} ${LAMP[1]}L150 ${134 - spread}V${134 + spread}Z`} fill={ref('beam')} opacity="0.3" />
          ))}
        </g>
        <circle className="vista__lamp" cx={LAMP[0]} cy={LAMP[1]} r="26" fill={ref('halo')} />
        <g fill="#fffaf0">
          {DROPS.map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} opacity="0.7" />
          ))}
        </g>
      </svg>
    </div>
  );
}
