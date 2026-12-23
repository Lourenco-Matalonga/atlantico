/** Painted kit: 5/4mm winter wetsuit, signal-red tow jersey over the inflation vest, tow board, sky IBL. */
import * as THREE from 'three';
import { createRandom } from './noiseTexture';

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

const NEOPRENE = '#171c24';
const PANEL = '#252d39';
const SLATE = '#323c4a';
const SEAM = 'rgba(92, 108, 128, 0.6)';
/** The colour a spotter on the cliff picks the rider out by: the jersey, the rails and the hull. */
const SIGNAL = '#e4501e';
const SIGNAL_SHADE = '#b5360f';
const BIB = '#ece7dc';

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
      const seam = (points: readonly (readonly [number, number])[], color = SEAM, width = 2.2): void => {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.stroke();
      };
      const inTile = (x: number, y: number, paint: () => void): void => {
        c.save();
        c.beginPath();
        c.rect(x, y, half, half);
        c.clip();
        c.translate(x, y);
        paint();
        c.restore();
      };

      // Leg tile: matte charcoal neoprene, subtle ergonomic dark-slate side panel, ribbed knee pad.
      inTile(0, 0, () => {
        c.fillStyle = NEOPRENE;
        c.fillRect(0, 0, half, half);
        for (const x of [half * 0.25, half * 0.75]) {
          c.fillStyle = PANEL;
          c.beginPath();
          c.moveTo(x - 22, half);
          c.bezierCurveTo(x - 28, half * 0.7, x - 14, half * 0.5, x - 16, half * 0.12);
          c.lineTo(x + 16, half * 0.12);
          c.bezierCurveTo(x + 14, half * 0.5, x + 28, half * 0.7, x + 22, half);
          c.fill();
          for (const s of [-1, 1]) {
            seam([[x + s * 22, half], [x + s * 23, half * 0.74], [x + s * 16, half * 0.48], [x + s * 16, half * 0.12]]);
          }
        }
        // Ribbed knee pad, a shade paler than the suit so a bent leg reads as one.
        c.fillStyle = '#2b3440';
        c.beginPath();
        c.ellipse(half / 2, half * 0.505, 58, 54, 0, 0, Math.PI * 2);
        c.fill();
        for (let k = -4; k <= 4; k += 1) {
          seam([[half / 2 - 44, half * 0.505 + k * 11], [half / 2 + 44, half * 0.505 + k * 11]], 'rgba(16, 20, 26, 0.7)', 2.5);
        }
        // Glued ankle cuff seal.
        c.fillStyle = '#0a0d12';
        c.fillRect(0, half * 0.04, half, 12);
      });

      // Arm tile: matte charcoal neoprene with subtle shoulder/forearm thermal panel + sealed wrist cuff.
      inTile(half, 0, () => {
        c.fillStyle = NEOPRENE;
        c.fillRect(0, 0, half, half);
        // The jersey's short sleeve over the shoulder, hemmed in white.
        c.fillStyle = SIGNAL;
        c.beginPath();
        c.moveTo(0, half);
        c.lineTo(0, half * 0.6);
        c.quadraticCurveTo(half / 2, half * 0.48, half, half * 0.6);
        c.lineTo(half, half);
        c.fill();
        seam([[0, half * 0.6], [half * 0.25, half * 0.54], [half * 0.5, half * 0.525], [half * 0.75, half * 0.54], [half, half * 0.6]], BIB, 9);
        for (const x of [half * 0.24, half * 0.76]) seam([[x, half * 0.52], [x - 6, half * 0.06]]);
        // Subtle dark-slate liquid-seam band at upper forearm.
        c.fillStyle = SLATE;
        c.fillRect(0, half * 0.76, half, 6);
        c.fillStyle = '#0a0d12';
        c.fillRect(0, half * 0.03, half, 14);
      });

      // Trunk tile: seamless charcoal neoprene with dark-slate side gussets.
      inTile(0, half, () => {
        c.fillStyle = NEOPRENE;
        c.fillRect(0, 0, half, half);
        c.fillStyle = PANEL;
        for (const x of [half * 0.25, half * 0.75]) c.fillRect(x - 30, 0, 60, half);
        for (const x of [half * 0.25, half * 0.75]) for (const s of [-30, 30]) seam([[x + s, 0], [x + s, half]]);
        c.fillStyle = SLATE;
        c.fillRect(0, 0, half, half * 0.2);
        seam([[0, half * 0.2], [half, half * 0.2]]);
      });

      // Tow jersey over the inflation vest: signal red, white side panels, the vest's baffles showing through.
      inTile(half, half, () => {
        const grad = c.createLinearGradient(0, 0, 0, half);
        grad.addColorStop(0, SIGNAL);
        grad.addColorStop(1, SIGNAL_SHADE);
        c.fillStyle = grad;
        c.fillRect(0, 0, half, half);
        // The baffles of the vest underneath, pressed into the lycra.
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
        // The CO2 pull, where the right hand finds it.
        c.fillStyle = '#f2c530';
        c.fillRect(half * 0.36, half * 0.64, 26, 13);
        // Dark binding at the collar and hem, and the vest's spine showing down the back.
        c.fillStyle = '#12161d';
        c.fillRect(0, half * 0.08, 14, half * 0.84);
        c.fillRect(half - 14, half * 0.08, 14, half * 0.84);
        c.fillRect(0, 0, half, 12);
        c.fillRect(0, half - 14, half, 14);
      });

      // Fine matte neoprene jersey micro-grain.
      const random = createRandom(303);
      for (let k = 0; k < 28000; k += 1) {
        c.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.08)';
        c.fillRect(random() * size, random() * size, 1 + random() * 4.5, 1.5);
      }
    },
    anisotropy,
  );
}

/**
 * A tow board's finish: bone deck with signal rails and nose, a signal hull that flashes when the board
 * banks, carbon over the lead-weighted tail, and wax grain where the feet go. No lettering.
 */
export function createBoardTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  return paintedCanvas(
    w,
    h,
    (c) => {
      const bone = '#e6e4de';
      const hullWhite = '#dce0e5';
      const carbon = '#191d24';
      const graphite = '#2a303a';
      const random = createRandom(709);

      for (const deck of [true, false]) {
        const y = deck ? 0 : h / 2;
        const tall = h / 2;
        c.save();
        c.beginPath();
        c.rect(0, y, w, tall);
        c.clip();

        c.fillStyle = deck ? bone : SIGNAL;
        c.fillRect(0, y, w, tall);
        if (!deck) {
          // Two pale pinlines the length of the hull.
          c.fillStyle = hullWhite;
          c.fillRect(w * 0.18, y + tall * 0.3, w * 0.75, 5);
          c.fillRect(w * 0.18, y + tall * 0.7 - 5, w * 0.75, 5);
        }

        // Dark carbon-graphite tail reinforcement patch (authentic heavy leaded tow board).
        c.fillStyle = carbon;
        c.fillRect(0, y, w * 0.18, tall);
        // Subtle carbon-weave diagonal crosshatch on the tail & rails.
        c.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        c.lineWidth = 2;
        for (let k = -tall; k < w * 0.22; k += 8) {
          c.beginPath();
          c.moveTo(k, y);
          c.lineTo(k + tall, y + tall);
          c.stroke();
        }

        // Signal rails, with a graphite pinline inside them on the deck.
        c.fillStyle = SIGNAL;
        c.fillRect(w * 0.18, y, w, 30);
        c.fillRect(w * 0.18, y + tall - 30, w, 30);
        if (deck) {
          c.fillStyle = graphite;
          c.fillRect(w * 0.18, y + 30, w, 4);
          c.fillRect(w * 0.18, y + tall - 34, w, 4);
        }

        // The nose dipped in the same colour.
        c.fillStyle = SIGNAL;
        c.fillRect(w * 0.88, y, w * 0.12, tall);

        // Crisp hairline carbon centerline stringer.
        c.fillStyle = 'rgba(26, 31, 38, 0.85)';
        c.fillRect(0, y + tall / 2 - 2, w, 4);

        // Minimalist pro shaper graphite stripe near upper third.
        c.fillStyle = 'rgba(34, 40, 48, 0.28)';
        c.fillRect(w * 0.72, y + 18, 6, tall - 36);
        c.fillStyle = 'rgba(130, 32, 36, 0.55)';
        c.fillRect(w * 0.732, y + 18, 2.5, tall - 36);

        // Subtle matte deck wax texture over the standing area.
        if (deck) {
          for (let i = 0; i < 4200; i += 1) {
            const wx = w * (0.18 + random() * 0.62);
            const wy = y + 24 + random() * (tall - 48);
            c.fillStyle = random() < 0.55 ? 'rgba(255,255,255,0.08)' : 'rgba(160,165,172,0.07)';
            c.fillRect(wx, wy, 2 + random() * 5, 2 + random() * 3);
          }
        }
        c.restore();
      }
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
