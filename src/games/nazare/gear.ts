/** Painted kit: 5/4mm winter wetsuit, signal-red tow jersey over the inflation vest, the tow boards, sky IBL. */
import * as THREE from 'three';
import { createRandom } from './noiseTexture';
import { halfWidth, type BoardShape } from './quiver';
import { PAINT_HALF } from './watercraft';

/** Where each garment sits on the kit map: [u0, v0, u1, v1]. */
export const KIT = {
  leg: [0.004, 0.504, 0.496, 0.996],
  arm: [0.504, 0.504, 0.996, 0.996],
  trunk: [0.004, 0.004, 0.496, 0.496],
  vest: [0.504, 0.004, 0.996, 0.496],
} as const;

function paintedCanvas(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('gear: 2D canvas is unavailable');
  paint(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

const NEOPRENE = '#1a2028';
const PANEL = '#2a333f';
const SLATE = '#3b4757';
/** Taped and blind-stitched: a pale line of tape with the thread showing either side of it. */
const TAPE = 'rgba(104, 122, 143, 0.62)';
const THREAD = 'rgba(8, 10, 14, 0.6)';
/** The colour a spotter on the cliff picks the rider out by. */
const SIGNAL = '#e4501e';
const SIGNAL_SHADE = '#b5360f';
const BIB = '#ece7dc';

type Line = readonly (readonly [number, number])[];
/** The cut of the suit, in shares of a tile. Hip and shoulder at 1 down, ankle and wrist at 0; the front is the middle. */
const LEG_SEAMS: readonly Line[] = [-1, 1].flatMap((s): Line[] => [
  [[0.5 + s * 0.2, 1], [0.5 + s * 0.19, 0.74], [0.5 + s * 0.135, 0.63], [0.5 + s * 0.125, 0.39], [0.5 + s * 0.17, 0.27], [0.5 + s * 0.16, 0.07]],
  [[0.5 + s * 0.31, 1], [0.5 + s * 0.325, 0.72], [0.5 + s * 0.3, 0.48], [0.5 + s * 0.33, 0.3], [0.5 + s * 0.31, 0.07]],
]);
const ARM_SEAMS: readonly Line[] = [
  [[0.24, 0.52], [0.22, 0.3], [0.25, 0.06]],
  [[0.76, 0.52], [0.78, 0.3], [0.75, 0.06]],
  [[0.24, 0.36], [0.5, 0.31], [0.76, 0.36]],
];
const TRUNK_SEAMS: readonly Line[] = [
  ...[0.19, 0.31, 0.69, 0.81].map((x): Line => [[x, 0], [x, 1]]),
  [[0, 0.2], [1, 0.2]],
];
const KNEE = { x: 0.5, y: 0.505, wide: 0.118, tall: 0.115 } as const;
/** Ribs moulded into each pad, from one edge to the other. */
const RIBS = 9;

function trace(c: CanvasRenderingContext2D, line: Line, scale: number, color: string, width: number): void {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.beginPath();
  line.forEach(([x, y], i) => (i ? c.lineTo(x * scale, y * scale) : c.moveTo(x * scale, y * scale)));
  c.stroke();
}

/** Paints each garment in its own tile, clipped to it, with the origin in the tile's top left corner. */
function tiles(c: CanvasRenderingContext2D, half: number, paint: Record<keyof typeof KIT, () => void>): void {
  const corner = { leg: [0, 0], arm: [half, 0], trunk: [0, half], vest: [half, half] } as const;
  for (const key of ['leg', 'arm', 'trunk', 'vest'] as const) {
    const [x, y] = corner[key];
    c.save();
    c.beginPath();
    c.rect(x, y, half, half);
    c.clip();
    c.translate(x, y);
    paint[key]();
    c.restore();
  }
}

function kneePad(c: CanvasRenderingContext2D, half: number, swell: number): void {
  c.beginPath();
  c.roundRect((KNEE.x - KNEE.wide) * half - swell, (KNEE.y - KNEE.tall) * half - swell, 2 * KNEE.wide * half + 2 * swell, 2 * KNEE.tall * half + 2 * swell, 0.075 * half);
}

/**
 * A North Atlantic winter wetsuit with a short-sleeved signal jersey over the inflation vest, the way
 * tow teams wear them so the ski can find its rider in the foam.
 * Middle of each tile is the front; edges meet cleanly down the back centerline.
 */
export function createKitTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const half = size / 2;
  return paintedCanvas(
    size,
    size,
    (c) => {
      const cloth = (color: string): void => {
        c.fillStyle = color;
        c.fillRect(0, 0, half, half);
      };
      const seams = (lines: readonly Line[]): void => {
        for (const line of lines) {
          trace(c, line, half, THREAD, 6.5);
          trace(c, line, half, TAPE, 2.6);
        }
      };

      tiles(c, half, {
        leg: () => {
          cloth(NEOPRENE);
          // Smooth-skin panels down the outside of the thigh and the calf, where the wind gets at a wet leg.
          c.fillStyle = PANEL;
          for (const [inner, outer] of [[0, 1], [2, 3]] as const) {
            const a = LEG_SEAMS[inner]!;
            const b = [...LEG_SEAMS[outer]!].reverse();
            c.beginPath();
            [...a, ...b].forEach(([x, y], i) => (i ? c.lineTo(x * half, y * half) : c.moveTo(x * half, y * half)));
            c.fill();
          }
          seams(LEG_SEAMS);
          // Moulded knee pads, a shade paler than the suit so a bent leg reads as one.
          c.fillStyle = '#0b0e13';
          kneePad(c, half, 5);
          c.fill();
          c.fillStyle = SLATE;
          kneePad(c, half, 0);
          c.fill();
          c.save();
          kneePad(c, half, 0);
          c.clip();
          for (let k = 0; k <= RIBS; k += 1) {
            const y = (KNEE.y - KNEE.tall + (2 * KNEE.tall * k) / RIBS) * half;
            c.fillStyle = 'rgba(8, 11, 16, 0.75)';
            c.fillRect(0, y - 2, half, 4);
            c.fillStyle = 'rgba(190, 208, 228, 0.16)';
            c.fillRect(0, y + 2, half, 2.5);
          }
          c.restore();
          // Glued ankle seal.
          c.fillStyle = '#0a0d12';
          c.fillRect(0, half * 0.035, half, 14);
          c.fillStyle = TAPE;
          c.fillRect(0, half * 0.066, half, 2);
        },
        arm: () => {
          cloth(NEOPRENE);
          c.fillStyle = PANEL;
          c.beginPath();
          c.moveTo(half * 0.24, half * 0.36);
          c.lineTo(half * 0.5, half * 0.31);
          c.lineTo(half * 0.76, half * 0.36);
          c.lineTo(half * 0.75, 0);
          c.lineTo(half * 0.25, 0);
          c.fill();
          seams(ARM_SEAMS);
          // The jersey's short sleeve over the shoulder, hemmed in white.
          c.fillStyle = SIGNAL;
          c.beginPath();
          c.moveTo(0, half);
          c.lineTo(0, half * 0.6);
          c.quadraticCurveTo(half / 2, half * 0.48, half, half * 0.6);
          c.lineTo(half, half);
          c.fill();
          trace(c, [[0, 0.6], [0.25, 0.54], [0.5, 0.525], [0.75, 0.54], [1, 0.6]], half, BIB, 9);
          c.fillStyle = '#0a0d12';
          c.fillRect(0, half * 0.03, half, 14);
        },
        trunk: () => {
          cloth(NEOPRENE);
          c.fillStyle = PANEL;
          for (const x of [0.19, 0.69]) c.fillRect(x * half, 0, 0.12 * half, half);
          c.fillStyle = SLATE;
          c.fillRect(0, 0, half, half * 0.2);
          seams(TRUNK_SEAMS);
        },
        // Tow jersey over the inflation vest: signal red, white side panels, the vest's baffles showing through.
        vest: () => {
          const grad = c.createLinearGradient(0, 0, 0, half);
          grad.addColorStop(0, SIGNAL);
          grad.addColorStop(1, SIGNAL_SHADE);
          c.fillStyle = grad;
          c.fillRect(0, 0, half, half);
          for (let k = 1; k < 8; k += 1) {
            const y = (half * k) / 8;
            c.fillStyle = 'rgba(70, 14, 2, 0.4)';
            c.fillRect(0, y, half, 4);
            c.fillStyle = 'rgba(255, 196, 150, 0.22)';
            c.fillRect(0, y + 4, half, 2);
          }
          // White panels down either flank, where an arm does not hide them.
          for (const x of [half * 0.25, half * 0.75]) {
            c.fillStyle = BIB;
            c.fillRect(x - 24, 0, 48, half);
            c.fillStyle = 'rgba(30, 36, 46, 0.5)';
            c.fillRect(x - 26, 0, 3, half);
            c.fillRect(x + 23, 0, 3, half);
          }
          // A white band across the chest and shoulders.
          c.fillStyle = BIB;
          c.fillRect(0, half * 0.2, half, half * 0.085);
          // Two webbing belts with their buckles, and the CO2 pull where the right hand finds it.
          for (const y of [0.52, 0.76]) {
            c.fillStyle = '#1a1f27';
            c.fillRect(0, half * y, half, 15);
            c.fillStyle = 'rgba(200, 212, 226, 0.16)';
            c.fillRect(0, half * y + 2, half, 1.5);
            c.fillStyle = '#3a434f';
            c.fillRect(half * 0.5 - 15, half * y - 3, 30, 21);
            c.fillStyle = '#0f1217';
            c.fillRect(half * 0.5 - 9, half * y + 2, 18, 11);
          }
          c.fillStyle = '#f2c530';
          c.fillRect(half * 0.36, half * 0.64, 26, 13);
          // Dark binding at the collar and hem, and the vest's spine showing down the back.
          c.fillStyle = '#12161d';
          c.fillRect(0, half * 0.08, 14, half * 0.84);
          c.fillRect(half - 14, half * 0.08, 14, half * 0.84);
          c.fillRect(0, 0, half, 12);
          c.fillRect(0, half - 14, half, 14);
        },
      });

      // Fine matte neoprene jersey micro-grain.
      const random = createRandom(303);
      for (let k = 0; k < 11000; k += 1) {
        c.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.08)';
        c.fillRect(random() * size, random() * size, 1 + random() * 4.5, 1.5);
      }
    },
    anisotropy,
  );
}

/** The same cut in relief, for light to catch on: raised tape, padded knees with their ribs, the swollen baffles of the vest. */
export function createKitRelief(): THREE.CanvasTexture {
  const size = 512;
  const half = size / 2;
  const texture = paintedCanvas(
    size,
    size,
    (c) => {
      c.fillStyle = '#707070';
      c.fillRect(0, 0, size, size);
      const seams = (lines: readonly Line[]): void => {
        for (const line of lines) {
          trace(c, line, half, '#4c4c4c', 4.5);
          trace(c, line, half, '#8c8c8c', 2);
        }
      };
      /** Rounded bars one above the other. */
      const bars = (from: number, to: number, count: number, low: string, high: string): void => {
        const tall = (to - from) / count;
        for (let k = 0; k < count; k += 1) {
          const swell = c.createLinearGradient(0, from + k * tall, 0, from + (k + 1) * tall);
          swell.addColorStop(0, low);
          swell.addColorStop(0.22, high);
          swell.addColorStop(0.78, high);
          swell.addColorStop(1, low);
          c.fillStyle = swell;
          c.fillRect(0, from + k * tall, half, tall + 0.5);
        }
      };
      tiles(c, half, {
        leg: () => {
          seams(LEG_SEAMS);
          c.save();
          kneePad(c, half, 1);
          c.clip();
          bars((KNEE.y - KNEE.tall) * half, (KNEE.y + KNEE.tall) * half, RIBS, '#5e5e5e', '#e2e2e2');
          c.restore();
          c.fillStyle = '#929292';
          c.fillRect(0, half * 0.035, half, 7);
        },
        arm: () => {
          seams(ARM_SEAMS);
          trace(c, [[0, 0.6], [0.25, 0.54], [0.5, 0.525], [0.75, 0.54], [1, 0.6]], half, '#b4b4b4', 5);
        },
        trunk: () => seams(TRUNK_SEAMS),
        vest: () => {
          bars(0, half, 8, '#484848', '#b8b8b8');
          for (const y of [0.52, 0.76]) {
            c.fillStyle = '#d6d6d6';
            c.fillRect(0, half * y, half, 7.5);
            c.fillStyle = '#f4f4f4';
            c.fillRect(half * 0.5 - 7, half * y - 1, 14, 10);
          }
        },
      });
      // The nap of the cloth.
      const random = createRandom(811);
      for (let k = 0; k < 3000; k += 1) {
        c.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
        c.fillRect(random() * size, random() * size, 1 + random() * 2, 1);
      }
    },
    4,
  );
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

/** How far the tint on the hull laps over onto the deck, metres: a hand at the rails, all of the nose. */
const lapAt = (t: number): number => 0.034 + 0.2 * THREE.MathUtils.smoothstep(t, 0.8, 1) ** 1.4 + 0.045 * (1 - THREE.MathUtils.smoothstep(t, 0, 0.3));

/** Carbon cloth: a fine twill that only shows up close. */
function twill(c: CanvasRenderingContext2D): CanvasPattern | string {
  const cloth = document.createElement('canvas');
  cloth.width = 8;
  cloth.height = 8;
  const pen = cloth.getContext('2d');
  if (!pen) return '#1a1e25';
  pen.fillStyle = '#161a20';
  pen.fillRect(0, 0, 8, 8);
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      const over = (x + y) % 8;
      if (over > 3) continue;
      pen.fillStyle = over === 1 || over === 2 ? '#343c48' : '#262c35';
      pen.fillRect(x, y, 1, 1);
    }
  }
  return c.createPattern(cloth, 'repeat') ?? '#1a1e25';
}

/**
 * Glasswork the way a shaper does it: resin tint poured over the hull and lapped onto a pale deck with a
 * pinline along the cut, darker where it pooled, carbon where the board is asked to be stiff, and wax grain
 * where the feet go. Everything follows the outline of the board it is for. No lettering.
 */
export function createBoardTexture(anisotropy: number, shape: BoardShape): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  return paintedCanvas(
    w,
    h,
    (c) => {
      const random = createRandom(709 + Math.round(shape.length * 100));
      const carbon = twill(c);
      const tall = h / 2;
      const px = tall / 2 / PAINT_HALF;
      const steps = 96;
      /** Adds a closed line `inset(t)` metres inside the outline to the current path. */
      const trail = (middle: number, inset: (t: number) => number): void => {
        for (const side of [-1, 1]) {
          for (let i = 0; i <= steps; i += 1) {
            const t = side < 0 ? i / steps : 1 - i / steps;
            const y = middle + side * Math.max(halfWidth(shape, t) - inset(t), 0) * px;
            if (side < 0 && i === 0) c.moveTo(t * w, y);
            else c.lineTo(t * w, y);
          }
        }
        c.closePath();
      };
      /** Resin is never one flat colour: it runs, pools and thins out. */
      const pour = (y: number): void => {
        c.fillStyle = shape.tint;
        c.fillRect(0, y, w, tall);
        for (let k = 0; k < 34; k += 1) {
          const r = 30 + random() * 120;
          const deep = random() < 0.62;
          c.save();
          c.translate(random() * w, y + random() * tall);
          c.scale(2.6, 0.7);
          const pool = c.createRadialGradient(0, 0, 0, 0, 0, r);
          pool.addColorStop(0, deep ? `${shape.tintDeep}8c` : 'rgba(255, 246, 226, 0.2)');
          pool.addColorStop(1, deep ? `${shape.tintDeep}00` : 'rgba(255, 246, 226, 0)');
          c.fillStyle = pool;
          c.fillRect(-r, -r, 2 * r, 2 * r);
          c.restore();
        }
      };
      const stringer = (middle: number): void => {
        if (shape.stringer === 'band') {
          const half = 0.021 * px;
          c.fillStyle = carbon;
          c.fillRect(0, middle - half, w, 2 * half);
          c.fillStyle = 'rgba(232, 238, 240, 0.7)';
          c.fillRect(0, middle - half - 2, w, 1.5);
          c.fillRect(0, middle + half + 0.5, w, 1.5);
        } else if (shape.stringer === 'rails') {
          // Two tapes that follow the rails and leave the middle free to flex.
          c.beginPath();
          trail(middle, () => 0.074);
          trail(middle, () => 0.1);
          c.fillStyle = carbon;
          c.fill('evenodd');
        }
        c.fillStyle = 'rgba(22, 26, 32, 0.9)';
        c.fillRect(0, middle - 1.6, w, 3.2);
      };

      // The deck: bare foam under clear glass, a little warmer toward the tail, where the sun has been at it.
      const middle = tall / 2;
      c.fillStyle = shape.deck;
      c.fillRect(0, 0, w, tall);
      const age = c.createLinearGradient(0, 0, w, 0);
      age.addColorStop(0, 'rgba(120, 96, 58, 0.2)');
      age.addColorStop(0.5, 'rgba(120, 96, 58, 0)');
      c.fillStyle = age;
      c.fillRect(0, 0, w, tall);
      stringer(middle);
      // Cloth over the tail, where the lead and the back foot are.
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(w * 0.15, 0);
      c.lineTo(w * 0.2, middle);
      c.lineTo(w * 0.15, tall);
      c.lineTo(0, tall);
      c.closePath();
      c.fillStyle = carbon;
      c.fill();
      for (let i = 0; i < 2600; i += 1) {
        c.fillStyle = random() < 0.55 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(120, 126, 134, 0.1)';
        c.fillRect(w * (0.2 + random() * 0.56), random() * tall, 2 + random() * 6, 2 + random() * 3);
      }
      // The tint comes over the rails, cut along a line.
      c.save();
      c.beginPath();
      c.rect(0, 0, w, tall);
      trail(middle, lapAt);
      c.clip('evenodd');
      pour(0);
      c.restore();
      c.beginPath();
      trail(middle, lapAt);
      c.strokeStyle = shape.tintDeep;
      c.lineWidth = 5;
      c.stroke();
      c.strokeStyle = 'rgba(20, 24, 30, 0.9)';
      c.lineWidth = 2;
      c.stroke();

      // The hull: tint from rail to rail.
      c.save();
      c.beginPath();
      c.rect(0, tall, w, tall);
      c.clip();
      pour(tall);
      stringer(tall + middle);
      c.restore();
      c.beginPath();
      trail(tall + middle, () => 0.05);
      c.strokeStyle = 'rgba(238, 236, 228, 0.75)';
      c.lineWidth = 3;
      c.stroke();
    },
    anisotropy,
  );
}

export interface SkyLook {
  sun: THREE.Vector3;
  sunColor: THREE.Color;
  zenith: THREE.Color;
  horizon: THREE.Color;
  sea: THREE.Color;
  /** 0 = clear, 1 = overcast. */
  cloud: number;
}

/** A tiny high-dynamic-range panorama: enough sky for a wet deck to shine with. Caller owns it. */
export function createSkyPanorama(look: SkyLook): THREE.DataTexture {
  const w = 128;
  const h = 64;
  const data = new Uint16Array(w * h * 4);
  const half = THREE.DataUtils.toHalfFloat;
  const dir = new THREE.Vector3();
  const color = new THREE.Color();
  for (let y = 0; y < h; y += 1) {
    const up = Math.sin(((y + 0.5) / h - 0.5) * Math.PI);
    const flat = Math.sqrt(1 - up * up);
    for (let x = 0; x < w; x += 1) {
      const a = ((x + 0.5) / w - 0.5) * Math.PI * 2;
      dir.set(Math.cos(a) * flat, up, Math.sin(a) * flat);
      if (up < 0) color.copy(look.sea).lerp(look.horizon, 0.35 * (1 + up) ** 6);
      else {
        color.copy(look.horizon).lerp(look.zenith, up ** 0.52);
        const bank = THREE.MathUtils.smoothstep(Math.sin(a * 3 + up * 5) * Math.sin(a * 7 + 1.7) + 0.5 * Math.sin(up * 21 + a * 2), 0.1, 0.9);
        color.lerp(color.clone().setScalar(0.85), bank * (0.35 + 0.4 * look.cloud));
        const sun = Math.max(dir.dot(look.sun), 0);
        const shine = (0.35 * sun ** 8 + 14 * sun ** 700) * (1 - 0.9 * look.cloud * look.cloud);
        color.r += look.sunColor.r * shine;
        color.g += look.sunColor.g * shine;
        color.b += look.sunColor.b * shine;
      }
      const i = (y * w + x) * 4;
      data[i] = half(Math.min(color.r, 1000));
      data[i + 1] = half(Math.min(color.g, 1000));
      data[i + 2] = half(Math.min(color.b, 1000));
      data[i + 3] = half(1);
    }
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}
