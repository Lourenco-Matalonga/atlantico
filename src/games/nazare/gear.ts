/** Painted kit: matte 5/4mm winter wetsuit, stealth inflation vest, pro carbon/bone tow board, sky IBL. */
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

const NEOPRENE = '#12161c';
const PANEL = '#191f28';
const SLATE = '#222a35';
const SEAM = 'rgba(58, 70, 86, 0.55)';

/**
 * Authentic North Atlantic 5/4mm matte-charcoal winter wetsuit & low-profile stealth inflation vest.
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
        // Dark matte textured Supratex knee pad.
        c.fillStyle = '#0b0e13';
        c.beginPath();
        c.ellipse(half / 2, half * 0.505, 58, 54, 0, 0, Math.PI * 2);
        c.fill();
        for (let k = -4; k <= 4; k += 1) {
          seam([[half / 2 - 44, half * 0.505 + k * 11], [half / 2 + 44, half * 0.505 + k * 11]], 'rgba(42, 50, 62, 0.6)', 2.5);
        }
        // Glued ankle cuff seal.
        c.fillStyle = '#0a0d12';
        c.fillRect(0, half * 0.04, half, 12);
      });

      // Arm tile: matte charcoal neoprene with subtle shoulder/forearm thermal panel + sealed wrist cuff.
      inTile(half, 0, () => {
        c.fillStyle = NEOPRENE;
        c.fillRect(0, 0, half, half);
        c.fillStyle = PANEL;
        c.beginPath();
        c.moveTo(0, half);
        c.lineTo(0, half * 0.6);
        c.quadraticCurveTo(half / 2, half * 0.48, half, half * 0.6);
        c.lineTo(half, half);
        c.fill();
        seam([[0, half * 0.6], [half * 0.25, half * 0.54], [half * 0.5, half * 0.525], [half * 0.75, half * 0.54], [half, half * 0.6]]);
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

      // Stealth big-wave inflation vest: matte charcoal/dark-slate segmented foam & CO2 harness.
      inTile(half, half, () => {
        const grad = c.createLinearGradient(0, 0, 0, half);
        grad.addColorStop(0, '#1c222c');
        grad.addColorStop(1, '#12161d');
        c.fillStyle = grad;
        c.fillRect(0, 0, half, half);
        // Low-profile segmented impact/CO2 baffles.
        for (let k = 1; k < 8; k += 1) {
          const y = (half * k) / 8;
          c.fillStyle = 'rgba(6, 9, 13, 0.75)';
          c.fillRect(0, y, half, 5);
          c.fillStyle = 'rgba(72, 86, 106, 0.25)';
          c.fillRect(0, y + 5, half, 2);
        }
        // Matte black side compression straps.
        for (const x of [half * 0.25, half * 0.75]) {
          c.fillStyle = '#0d1015';
          c.fillRect(x - 20, 0, 40, half);
          for (const y of [half * 0.34, half * 0.62, half * 0.84]) {
            c.fillStyle = '#2b3340';
            c.fillRect(x - 22, y, 44, 10);
          }
        }
        // Center chest zip & subtle steel-grey teeth.
        c.fillStyle = '#0b0e12';
        c.fillRect(half / 2 - 7, 0, 14, half);
        c.fillStyle = '#4e5866';
        for (let y = 0; y < half; y += 10) c.fillRect(half / 2 - 2.5, y, 5, 3.5);
        // Small understated dark-crimson CO2 cartridge pull-tab on lower front right.
        c.fillStyle = '#7e2226';
        c.fillRect(half * 0.37, half * 0.68, 22, 10);
        // Clean collar & waist binding + back spine reinforcement.
        c.fillStyle = '#0c0f14';
        c.fillRect(0, half * 0.08, 18, half * 0.84);
        c.fillRect(half - 18, half * 0.08, 18, half * 0.84);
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
 * Authentic Nazaré pro tow-in board finish: matte bone off-white fiberglass + dark carbon-graphite
 * stringer, rail reinforcement patches, and subtle wax grain. No neon paint or billboard text.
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

        c.fillStyle = deck ? bone : hullWhite;
        c.fillRect(0, y, w, tall);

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

        // Sleek carbon rail trim bands along outer edges of the board.
        c.fillStyle = graphite;
        c.fillRect(0, y, w, 16);
        c.fillRect(0, y + tall - 16, w, 16);

        // Subtle dark carbon nose tip reinforcement.
        c.fillStyle = carbon;
        c.fillRect(w * 0.93, y, w * 0.07, tall);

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
