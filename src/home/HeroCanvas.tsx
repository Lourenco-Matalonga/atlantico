import { useEffect, useRef } from 'react';

/**
 * Homepage backdrop: a golden Atlantic sunset painted on a 2D canvas.
 *
 * Cost model — the sky, sun, clouds and sea are rendered ONCE per resize into
 * an offscreen canvas. A frame is then one `drawImage` plus a few hundred tiny
 * `fillRect`s (sun-path glints, swell lines) and a handful of pre-rendered
 * mist sprites. No per-frame gradients, no shadows, no filters.
 *
 * Layout is driven from CSS custom properties on `.home` (`--sea-depth`,
 * `--horizon-gap`, `--sun-x`), so the stylesheet decides where the horizon
 * meets the cards and where the sun sets.
 */

const PIXEL_BUDGET = 2_000_000;
const MAX_SCALE = 1.5;
const TAU = Math.PI * 2;

interface Glint {
  /** -1..1 across the reflection column (or 0..1 across the sea when ambient). */
  u: number;
  /** 0 = at the horizon, 1 = nearest the viewer. */
  depth: number;
  len: number;
  phase: number;
  speed: number;
  hot: boolean;
}

interface Mist {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  alpha: number;
}

interface Scene {
  w: number;
  h: number;
  scale: number;
  horizon: number;
  sunX: number;
  sunR: number;
  backdrop: HTMLCanvasElement;
  sunGlints: Glint[];
  seaGlints: Glint[];
  mists: Mist[];
}

/** Small deterministic PRNG so the sea looks identical across resizes. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/** Soft white ellipse, reused (stretched + tinted by alpha) for every mist bank. */
function makeMistSprite(): HTMLCanvasElement {
  const sprite = makeCanvas(256, 128);
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;
  ctx.translate(128, 64);
  ctx.scale(1, 0.5);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 128);
  gradient.addColorStop(0, 'rgba(226, 234, 244, 1)');
  gradient.addColorStop(0.45, 'rgba(226, 234, 244, 0.42)');
  gradient.addColorStop(1, 'rgba(226, 234, 244, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, TAU);
  ctx.fill();
  return sprite;
}

function makeGlowSprite(): HTMLCanvasElement {
  const sprite = makeCanvas(160, 160);
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;
  const gradient = ctx.createRadialGradient(80, 80, 0, 80, 80, 80);
  gradient.addColorStop(0, 'rgba(255, 226, 168, 1)');
  gradient.addColorStop(0.35, 'rgba(245, 189, 96, 0.4)');
  gradient.addColorStop(1, 'rgba(245, 189, 96, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 160, 160);
  return sprite;
}

function paintBackdrop(scene: Omit<Scene, 'backdrop' | 'sunGlints' | 'seaGlints' | 'mists'>) {
  const { w, h, scale, horizon, sunX, sunR } = scene;
  const backdrop = makeCanvas(w * scale, h * scale);
  const ctx = backdrop.getContext('2d', { alpha: false });
  if (!ctx) return backdrop;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const random = mulberry32(0xa71a);

  // Sky: deep Atlantic slate falling into a thin terracotta-and-gold band.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#071522');
  sky.addColorStop(0.42, '#0d2238');
  sky.addColorStop(0.7, '#1b3354');
  sky.addColorStop(0.86, '#4c3f5e');
  sky.addColorStop(0.95, '#b9614a');
  sky.addColorStop(1, '#f2b565');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 1);

  // Dusk closes in away from the sun: the glow band fades toward both edges.
  const reach = Math.max(sunX, w - sunX);
  const dusk = ctx.createRadialGradient(sunX, horizon, reach * 0.28, sunX, horizon, reach * 1.05);
  dusk.addColorStop(0, 'rgba(13, 34, 56, 0)');
  dusk.addColorStop(1, 'rgba(13, 34, 56, 0.78)');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, w, horizon + 1);

  // First stars, only in the dark upper sky.
  const starCount = Math.round(clamp(w / 22, 24, 70));
  ctx.fillStyle = '#f7f4ec';
  for (let i = 0; i < starCount; i += 1) {
    const x = random() * w;
    const y = random() * horizon * 0.52;
    const size = random() < 0.12 ? 1.6 : 1;
    ctx.globalAlpha = (0.12 + random() * 0.4) * (1 - y / (horizon * 0.6));
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1;

  // Sun bloom.
  const bloomR = sunR * 8;
  const bloom = ctx.createRadialGradient(sunX, horizon, 0, sunX, horizon, bloomR);
  bloom.addColorStop(0, 'rgba(255, 214, 140, 0.62)');
  bloom.addColorStop(0.22, 'rgba(245, 170, 96, 0.3)');
  bloom.addColorStop(0.55, 'rgba(223, 106, 61, 0.1)');
  bloom.addColorStop(1, 'rgba(223, 106, 61, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(sunX - bloomR, horizon - bloomR, bloomR * 2, bloomR);

  // Cloud streaks lit from below.
  // They hug the horizon around the sun so they never cross the headline.
  for (let i = 0; i < 6; i += 1) {
    const cx = sunX + (random() * 1.25 - 0.3) * Math.min(w * 0.4, sunR * 10);
    const cy = horizon - sunR * (0.2 + random() * 0.75);
    const rx = clamp(w * (0.04 + random() * 0.07), 30, 150);
    const ry = 1.4 + random() * 2.6;
    const nearSun = 1 - clamp(Math.abs(cx - sunX) / (w * 0.4), 0, 1);
    ctx.globalAlpha = 0.12 + nearSun * 0.3;
    ctx.fillStyle = nearSun > 0.5 ? '#ffc98a' : '#c98572';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Sun disc, a third of it already below the horizon.
  const sunY = horizon - sunR * 0.3;
  const disc = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  disc.addColorStop(0, '#fff6d8');
  disc.addColorStop(0.6, '#ffd68c');
  disc.addColorStop(1, '#f5a85a');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, TAU);
  ctx.fill();

  // Sea.
  const seaH = h - horizon;
  const sea = ctx.createLinearGradient(0, horizon, 0, h);
  sea.addColorStop(0, '#8a5a4e');
  sea.addColorStop(0.035, '#3b4763');
  sea.addColorStop(0.16, '#17324f');
  sea.addColorStop(0.5, '#0c2137');
  sea.addColorStop(1, '#071522');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, w, seaH + 1);

  // Soft pool of reflected light under the sun.
  ctx.save();
  ctx.translate(sunX, horizon);
  ctx.scale(1, 2.6);
  const poolR = sunR * 3.4;
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, poolR);
  pool.addColorStop(0, 'rgba(255, 205, 130, 0.5)');
  pool.addColorStop(0.4, 'rgba(245, 170, 96, 0.16)');
  pool.addColorStop(1, 'rgba(245, 170, 96, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(-poolR, 0, poolR * 2, poolR);
  ctx.restore();

  // Horizon line, brightest under the sun.
  const lineHalf = Math.max(w * 0.55, sunR * 8);
  const line = ctx.createLinearGradient(sunX - lineHalf, 0, sunX + lineHalf, 0);
  line.addColorStop(0, 'rgba(255, 226, 170, 0)');
  line.addColorStop(0.5, 'rgba(255, 236, 190, 0.85)');
  line.addColorStop(1, 'rgba(255, 226, 170, 0)');
  ctx.fillStyle = line;
  ctx.fillRect(sunX - lineHalf, horizon - 0.5, lineHalf * 2, 1.25);

  return backdrop;
}

function buildScene(canvas: HTMLCanvasElement): Scene | null {
  const rect = canvas.getBoundingClientRect();
  const w = Math.round(rect.width);
  const h = Math.round(rect.height);
  if (w < 2 || h < 2) return null;

  const dpr = Math.min(window.devicePixelRatio || 1, MAX_SCALE);
  const scale = Math.min(dpr, Math.sqrt(PIXEL_BUDGET / (w * h)));

  const style = getComputedStyle(canvas);
  const cssPx = (name: string, fallback: number): number => {
    const value = Number.parseFloat(style.getPropertyValue(name));
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  };
  // --sea-depth: canvas below the hero box. --horizon-gap: sea visible above the cards.
  const horizon = Math.round(
    clamp(h - cssPx('--sea-depth', 220) - cssPx('--horizon-gap', 40), h * 0.25, h * 0.85),
  );
  // --sun-x: 0..1 across the page. Two-column layouts park the sun over the
  // gutter between the cards so its light path spills down between them.
  const sunX = w * clamp(cssPx('--sun-x', 0.76), 0.05, 0.95);
  const sunR = clamp(w * 0.03, 20, 46);

  const base = { w, h, scale, horizon, sunX, sunR };
  const random = mulberry32(0x5ea);

  const sunGlints: Glint[] = [];
  const sunCount = Math.round(clamp(w / 8, 70, 170));
  for (let i = 0; i < sunCount; i += 1) {
    const depth = random() ** 1.7;
    sunGlints.push({
      // Average of two uniforms: denser toward the centre of the sun path.
      u: random() + random() - 1,
      depth,
      len: (5 + depth * 44) * (0.45 + random()),
      phase: random() * TAU,
      speed: 0.9 + random() * 2.1,
      hot: random() < 0.22,
    });
  }

  const seaGlints: Glint[] = [];
  const seaCount = Math.round(clamp(w / 18, 30, 90));
  for (let i = 0; i < seaCount; i += 1) {
    const depth = random() ** 1.4;
    seaGlints.push({
      u: random(),
      depth,
      len: (8 + depth * 40) * (0.5 + random()),
      phase: random() * TAU,
      speed: 0.5 + random() * 1.2,
      hot: false,
    });
  }

  const seaH = h - horizon;
  const mists: Mist[] = [];
  for (let i = 0; i < 6; i += 1) {
    const mw = clamp(w * (0.42 + random() * 0.4), 320, 900);
    mists.push({
      x: random() * (w + mw),
      y: horizon + (random() * 0.62 - 0.12) * seaH,
      w: mw,
      h: 46 + random() * 64,
      speed: (5 + random() * 9) * (i % 2 === 0 ? 1 : -1),
      alpha: 0.07 + random() * 0.07,
    });
  }

  return { ...base, backdrop: paintBackdrop(base), sunGlints, seaGlints, mists };
}

export function HeroCanvas({ className = 'hero-canvas' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const mistSprite = makeMistSprite();
    const glowSprite = makeGlowSprite();
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    let scene: Scene | null = null;
    let frame = 0;
    let last = 0;
    let time = 2.4; // start mid-shimmer so a reduced-motion still looks alive
    let inView = true;

    const draw = (): void => {
      if (!scene) return;
      const { w, h, scale, horizon, sunX, sunR, backdrop, sunGlints, seaGlints, mists } = scene;
      const seaH = h - horizon;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(backdrop, 0, 0);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);

      // Swell lines rolling in from the horizon.
      ctx.fillStyle = '#a9c8e8';
      for (let i = 0; i < 5; i += 1) {
        const p = (time * 0.03 + i / 5) % 1;
        const depth = p * p;
        const y = horizon + 3 + depth * (seaH - 3);
        const thickness = 0.8 + depth * 2.4;
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.07;
        const step = 56;
        for (let x = 0; x < w; x += step) {
          const wobble = Math.sin(x * 0.012 + time * 0.6 + i * 1.7) * (1 + depth * 4);
          ctx.fillRect(x, y + wobble, step * 0.82, thickness);
        }
      }

      // Cool ambient glints across the whole sea.
      ctx.fillStyle = '#9cc4ee';
      for (const glint of seaGlints) {
        const twinkle = Math.sin(time * glint.speed + glint.phase);
        if (twinkle <= 0) continue;
        const y = horizon + 4 + glint.depth * (seaH - 4);
        const x = glint.u * w + Math.sin(time * 0.25 + glint.phase) * 6;
        ctx.globalAlpha = twinkle * twinkle * (0.2 - glint.depth * 0.08);
        ctx.fillRect(x - glint.len / 2, y, glint.len, 1 + glint.depth * 1.2);
      }

      // The sun path: warm glints widening toward the viewer.
      ctx.globalCompositeOperation = 'lighter';
      for (const glint of sunGlints) {
        const twinkle = Math.sin(time * glint.speed + glint.phase);
        if (twinkle <= 0) continue;
        const spread = sunR * (0.85 + glint.depth * 5.2);
        const drift = Math.sin(time * 0.33 + glint.phase) * 5 * glint.depth;
        const x = sunX + glint.u * spread + drift;
        const y = horizon + 2 + glint.depth * (seaH - 2);
        const edge = 1 - Math.abs(glint.u) ** 1.6 * 0.7;
        ctx.globalAlpha = twinkle * twinkle * (0.85 - glint.depth * 0.45) * edge;
        ctx.fillStyle = glint.hot ? '#fff1cf' : '#f8bf6b';
        ctx.fillRect(x - glint.len / 2, y, glint.len, 1 + glint.depth * 1.7);
      }

      // Breathing halo around the sun.
      const haloR = sunR * (3.1 + Math.sin(time * 0.7) * 0.18);
      ctx.globalAlpha = 0.2 + Math.sin(time * 0.9) * 0.05;
      ctx.drawImage(glowSprite, sunX - haloR, horizon - sunR * 0.3 - haloR, haloR * 2, haloR * 2);
      ctx.globalCompositeOperation = 'source-over';

      // Drifting sea mist.
      for (const mist of mists) {
        const span = w + mist.w;
        const x = ((((mist.x + time * mist.speed) % span) + span) % span) - mist.w;
        ctx.globalAlpha = mist.alpha;
        ctx.drawImage(mistSprite, x, mist.y - mist.h / 2, mist.w, mist.h);
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number): void => {
      frame = 0;
      const dt = last === 0 ? 0 : Math.min((now - last) / 1000, 0.1);
      last = now;
      time += dt;
      draw();
      schedule();
    };

    const schedule = (): void => {
      if (frame !== 0 || motionQuery.matches || !inView || document.hidden) return;
      frame = requestAnimationFrame(tick);
    };

    const stop = (): void => {
      if (frame !== 0) cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    };

    const rebuild = (): void => {
      const next = buildScene(canvas);
      if (!next) return;
      scene = next;
      canvas.width = next.backdrop.width;
      canvas.height = next.backdrop.height;
      draw();
      schedule();
    };

    const resizeObserver = new ResizeObserver(rebuild);
    resizeObserver.observe(canvas);

    const viewObserver = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        if (inView) schedule();
        else stop();
      },
      { rootMargin: '80px' },
    );
    viewObserver.observe(canvas);

    const onVisibility = (): void => {
      if (document.hidden) stop();
      else schedule();
    };
    const onMotionChange = (): void => {
      if (motionQuery.matches) {
        stop();
        draw();
      } else {
        schedule();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    motionQuery.addEventListener('change', onMotionChange);

    rebuild();

    return () => {
      stop();
      resizeObserver.disconnect();
      viewObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
