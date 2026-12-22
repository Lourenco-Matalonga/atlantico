/** Painted kit: wetsuit and vest panels, the art on the board, and the sky they shine with. */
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

const NEOPRENE = '#1a1e27';
const PANEL = '#24304a';
const COBALT = '#1d4fae';

/** One tile per garment. The middle of a tile is the front of the body, its two edges meet at the back. */
export function createKitTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const half = size / 2;
  return paintedCanvas(
    size,
    size,
    (c) => {
      const seam = (points: readonly (readonly [number, number])[], color = 'rgba(150,170,205,0.5)', width = 2.5): void => {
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
      // Canvas y runs down, and garments run from the hip or shoulder (bottom) to the cuff (top).
      inTile(0, 0, () => {
        c.fillStyle = NEOPRENE;
        c.fillRect(0, 0, half, half);
        for (const x of [half * 0.25, half * 0.75]) {
          c.fillStyle = COBALT;
          c.beginPath();
          c.moveTo(x - 26, half);
          c.bezierCurveTo(x - 34, half * 0.7, x - 14, half * 0.5, x - 18, half * 0.12);
          c.lineTo(x + 18, half * 0.12);
          c.bezierCurveTo(x + 14, half * 0.5, x + 34, half * 0.7, x + 26, half);
          c.fill();
          for (const s of [-1, 1]) seam([[x + s * 26, half], [x + s * 27, half * 0.76], [x + s * 18, half * 0.5], [x + s * 18, half * 0.12]]);
        }
        // Ribbed knee pad.
        c.fillStyle = '#0d1016';
        c.beginPath();
        c.ellipse(half / 2, half * 0.505, 62, 58, 0, 0, Math.PI * 2);
        c.fill();
        for (let k = -4; k <= 4; k += 1) seam([[half / 2 - 50, half * 0.505 + k * 11], [half / 2 + 50, half * 0.505 + k * 11]], 'rgba(120,135,165,0.45)', 3);
        c.fillStyle = '#0d1016';
        c.fillRect(0, half * 0.05, half, 10);
      });
      inTile(half, 0, () => {
        c.fillStyle = NEOPRENE;
        c.fillRect(0, 0, half, half);
        c.fillStyle = COBALT;
        c.beginPath();
        c.moveTo(0, half);
        c.lineTo(0, half * 0.58);
        c.quadraticCurveTo(half / 2, half * 0.44, half, half * 0.58);
        c.lineTo(half, half);
        c.fill();
        seam([[0, half * 0.58], [half * 0.25, half * 0.52], [half * 0.5, half * 0.507], [half * 0.75, half * 0.52], [half, half * 0.58]]);
        for (const x of [half * 0.24, half * 0.76]) seam([[x, half * 0.5], [x - 8, half * 0.04]]);
        c.fillStyle = '#eef2f4';
        c.fillRect(0, half * 0.79, half, 9);
        c.fillStyle = '#0d1016';
        c.fillRect(0, half * 0.03, half, 12);
      });
      inTile(0, half, () => {
        c.fillStyle = NEOPRENE;
        c.fillRect(0, 0, half, half);
        c.fillStyle = PANEL;
        for (const x of [half * 0.25, half * 0.75]) c.fillRect(x - 34, 0, 68, half);
        for (const x of [half * 0.25, half * 0.75]) for (const s of [-34, 34]) seam([[x + s, 0], [x + s, half]]);
        c.fillStyle = COBALT;
        c.fillRect(0, 0, half, half * 0.26);
        seam([[0, half * 0.26], [half, half * 0.26]]);
      });
      inTile(half, half, () => {
        const glow = c.createLinearGradient(0, 0, 0, half);
        glow.addColorStop(0, '#ff7a1f');
        glow.addColorStop(1, '#f4460f');
        c.fillStyle = glow;
        c.fillRect(0, 0, half, half);
        // Foam ribs: a dark groove and a lit lip for each.
        for (let k = 1; k < 9; k += 1) {
          const y = (half * k) / 9;
          c.fillStyle = 'rgba(90,20,0,0.55)';
          c.fillRect(0, y, half, 5);
          c.fillStyle = 'rgba(255,205,150,0.4)';
          c.fillRect(0, y + 5, half, 3);
        }
        for (const x of [half * 0.25, half * 0.75]) {
          c.fillStyle = '#171a21';
          c.fillRect(x - 24, 0, 48, half);
          for (const y of [half * 0.35, half * 0.6, half * 0.84]) {
            c.fillStyle = '#ffd21c';
            c.fillRect(x - 28, y, 56, 13);
          }
        }
        for (const y of [half * 0.27, half * 0.66]) {
          c.fillStyle = '#f2f6ee';
          c.fillRect(0, y, half, 26);
          c.fillStyle = 'rgba(120,130,135,0.55)';
          for (let x = 0; x < half; x += 10) c.fillRect(x, y, 2, 26);
        }
        // Zip down the chest; spine panel over the join at the back.
        c.fillStyle = '#12151a';
        c.fillRect(half / 2 - 8, 0, 16, half);
        c.fillStyle = '#c8ced2';
        for (let y = 0; y < half; y += 9) c.fillRect(half / 2 - 3, y, 6, 4);
        c.fillStyle = '#171a21';
        c.fillRect(0, half * 0.08, 22, half * 0.84);
        c.fillRect(half - 22, half * 0.08, 22, half * 0.84);
        c.fillRect(0, 0, half, 12);
        c.fillRect(0, half - 14, half, 14);
      });
      // Jersey weave, so wet neoprene is never one flat colour.
      const random = createRandom(303);
      for (let k = 0; k < 26000; k += 1) {
        c.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
        c.fillRect(random() * size, random() * size, 1 + random() * 5, 1.5);
      }
    },
    anisotropy,
  );
}

/** Deck on the upper half, hull on the lower; tail to nose runs left to right. */
export function createBoardTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  return paintedCanvas(
    w,
    h,
    (c) => {
      const yellow = '#ffc200';
      const orange = '#ff4e0a';
      const ink = '#13161c';
      const chevron = (x: number, y: number, tall: number, deep: number, thick: number, color: string): void => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + deep, y + tall / 2);
        c.lineTo(x, y + tall);
        c.lineTo(x + thick, y + tall);
        c.lineTo(x + deep + thick, y + tall / 2);
        c.lineTo(x + thick, y);
        c.fill();
      };
      for (const deck of [true, false]) {
        const y = deck ? 0 : h / 2;
        const tall = h / 2;
        c.save();
        c.beginPath();
        c.rect(0, y, w, tall);
        c.clip();
        c.fillStyle = deck ? yellow : '#fdfbf2';
        c.fillRect(0, y, w, tall);
        // Flame orange nose and tail, with ink pinstripes between the colours.
        c.fillStyle = orange;
        c.fillRect(w * 0.87, y, w * 0.13, tall);
        c.fillRect(0, y, w * 0.11, tall);
        chevron(w * 0.8, y, tall, 74, 46, orange);
        chevron(w * 0.775, y, tall, 74, 12, ink);
        chevron(w * 0.86, y, tall, 74, 12, ink);
        chevron(w * 0.1, y, tall, 40, 10, ink);
        chevron(w * 0.14, y, tall, 40, 26, orange);
        c.fillStyle = 'rgba(90,60,20,0.55)';
        c.fillRect(0, y + tall / 2 - 1.5, w, 3);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = ink;
        c.font = '900 italic 64px "Arial Black", Arial, sans-serif';
        if (deck) {
          // The deck is unwrapped from below, so its lettering is painted flipped to read right.
          c.translate(0, y + tall / 2);
          c.scale(1, -1);
          c.fillText('NAZARÉ', w * 0.728, 3, 170);
        } else {
          c.font = '900 italic 120px "Arial Black", Arial, sans-serif';
          c.fillText('NAZARÉ', w * 0.45, y + tall / 2 + 6, 420);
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
        // Broad soft banks of cloud give the clearcoat something to slide over.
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
