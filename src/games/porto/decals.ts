/** Small painted textures: lettering, stripes and soft glows. */
import * as THREE from 'three';

export function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Soft radial falloff for contact shadows, lamp glows and light pools. */
export function halo(core = 0.25): THREE.Texture {
  return paint(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(core, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
}

/** A line of lettering on a plain ground. */
export function sign(text: string, { ink, ground, font, border = false }: { ink: string; ground: string; font: string; border?: boolean }): THREE.Texture {
  return paint(512, 128, (ctx) => {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = ctx.fillStyle = ink;
    ctx.lineWidth = 5;
    if (border) ctx.strokeRect(8, 8, 496, 112);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 69, 470);
  });
}

/** Vertical stripes running round a jersey. */
export function stripes(a: string, b: string, count: number): THREE.Texture {
  return paint(256, 8, (ctx) => {
    ctx.fillStyle = b;
    ctx.fillRect(0, 0, 256, 8);
    ctx.fillStyle = a;
    const width = 256 / count;
    for (let i = 0; i < count; i += 1) ctx.fillRect(i * width, 0, width / 2, 8);
  });
}
