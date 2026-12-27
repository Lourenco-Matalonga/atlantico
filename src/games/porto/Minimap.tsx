import { useEffect, useRef } from 'react';
import type { RadarData } from './PortoEngine';
import { arrowTurn, blipTone, clampToRim, northMark, project, radarRange, ringRadius, roadStroke, type RadarView } from './minimap';
import type { RoadSegment } from './roads';

const INK = '247, 244, 236';
const POLICE = { red: '#ff4d3d', blue: '#4d8dff' } as const;
/** The dial eases to a new zoom rather than jumping to it. */
const ZOOM_RATE = 2.2;

interface Props {
  /** Asked for every time the dial is drawn; null while there is no game to show. */
  read: (rangeM: number) => RadarData | null;
  /** Shown to screen readers, which cannot see a canvas. */
  label: string;
}

/** The radar: streets, river, police, jobs, home and the way there, turning with the view. Drawn on a canvas, some twenty times a second. */
export function Minimap({ read, label }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readRef = useRef(read);
  useEffect(() => {
    readRef.current = read;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let raf = 0;
    let last = 0;
    let rangeM = radarRange(0);
    const frame = (now: number): void => {
      raf = requestAnimationFrame(frame);
      if (now - last < 48) return;
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const sizePx = canvas.clientWidth;
      if (sizePx === 0) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(sizePx * ratio)) canvas.width = canvas.height = Math.round(sizePx * ratio);
      const data = readRef.current(rangeM);
      if (!data) return;
      const wanted = radarRange(data.speedKmh);
      rangeM += (wanted - rangeM) * (1 - Math.exp(-ZOOM_RATE * dt));
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(ctx, sizePx, data, rangeM);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvasRef} className="porto-radar" role="img" aria-label={label} />;
}

function draw(ctx: CanvasRenderingContext2D, sizePx: number, data: RadarData, rangeM: number): void {
  const half = sizePx / 2;
  const radiusPx = half - 3;
  const view: RadarView = { at: data.at, headingDeg: data.viewDeg, rangeM, radiusPx };
  const chased = data.stars > 0;
  ctx.clearRect(0, 0, sizePx, sizePx);
  ctx.save();
  ctx.translate(half, half);

  ctx.beginPath();
  ctx.arc(0, 0, radiusPx, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(13, 19, 26, 0.86)';
  ctx.fill();
  ctx.save();
  ctx.clip();

  // The river first, under everything.
  ctx.fillStyle = 'rgba(52, 104, 136, 0.92)';
  for (const outline of data.water) {
    ctx.beginPath();
    outline.forEach((point, i) => {
      const { x, y } = project(view, point);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
  }

  // Streets, small ones first so the avenues read on top.
  const ranks: RoadSegment[][] = [[], [], [], []];
  for (const segment of data.roads) ranks[roadStroke(segment.kind).rank]!.push(segment);
  ctx.lineCap = 'round';
  for (const segments of ranks) {
    for (const segment of segments) {
      const { widthPx, tone } = roadStroke(segment.kind);
      const a = project(view, segment.a.at);
      const b = project(view, segment.b.at);
      if (Math.min(Math.hypot(a.x, a.y), Math.hypot(b.x, b.y)) > radiusPx * 1.6) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineWidth = widthPx * (sizePx / 180) * (segment.bridge ? 1.15 : 1);
      ctx.strokeStyle = `rgba(${INK}, ${0.2 + tone * 0.62})`;
      ctx.stroke();
    }
  }

  // The way to the next job.
  if (data.route && data.route.length > 1) {
    ctx.beginPath();
    data.route.forEach((point, i) => {
      const { x, y } = project(view, point);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.2 * (sizePx / 180);
    // A racing line is the colour of the gates it leads through.
    ctx.strokeStyle = data.gates.length > 0 ? 'rgba(53, 242, 255, 0.95)' : 'rgba(245, 189, 96, 0.95)';
    ctx.stroke();
  }

  // Where the police are looking: a ring that closes in as they give up.
  if (chased && data.lastSeen && !data.sighted) {
    const { x, y } = project(view, data.lastSeen);
    const pulse = 0.5 + 0.5 * Math.sin(data.timeS * 5);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(4, ringRadius(view, data.searchRadiusM)), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(77, 141, 255, ${0.1 + 0.06 * pulse})`;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = `rgba(140, 180, 255, ${0.6 + 0.3 * pulse})`;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Jobs and the cash van: on the map when close, on the rim in their direction when not.
  const unit = sizePx / 180;
  for (const { at, ready } of data.heists) {
    const { x, y, clamped } = clampToRim(view, at, 9 * unit);
    const size = (clamped ? 4.4 : 5.6) * unit;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = ready ? '#f5bd60' : 'rgba(150, 146, 136, 0.85)';
    ctx.strokeStyle = 'rgba(10, 14, 18, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-size, -size, size * 2, size * 2);
    ctx.strokeRect(-size, -size, size * 2, size * 2);
    ctx.restore();
  }
  // The player's own street: a small house.
  if (data.home) {
    const { x, y } = clampToRim(view, data.home, 9 * unit);
    const size = 6 * unit;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size, y - size * 0.1);
    ctx.lineTo(x + size * 0.68, y - size * 0.1);
    ctx.lineTo(x + size * 0.68, y + size * 0.8);
    ctx.lineTo(x - size * 0.68, y + size * 0.8);
    ctx.lineTo(x - size * 0.68, y - size * 0.1);
    ctx.lineTo(x - size, y - size * 0.1);
    ctx.closePath();
    ctx.fillStyle = '#8fd0ff';
    ctx.strokeStyle = 'rgba(10, 14, 18, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.fill();
    ctx.stroke();
  }
  // The delivery: the same gold ring that stands in the street.
  if (data.job) {
    const { x, y } = clampToRim(view, data.job, 9 * unit);
    ctx.beginPath();
    ctx.arc(x, y, 5 * unit, 0, Math.PI * 2);
    ctx.lineWidth = 5.4 * unit;
    ctx.strokeStyle = 'rgba(10, 14, 18, 0.9)';
    ctx.stroke();
    ctx.lineWidth = 3 * unit;
    ctx.strokeStyle = '#f5bd60';
    ctx.stroke();
  }
  // Grids to race from: a small flag, only where it is. Gates of the race under way: the next one large and on the rim until it is reached.
  for (const at of data.grids) {
    const { x, y, clamped } = clampToRim(view, at, 9 * unit);
    if (clamped) continue;
    const size = 5.2 * unit;
    ctx.fillStyle = '#ff4fd0';
    ctx.strokeStyle = 'rgba(10, 14, 18, 0.9)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x - size * 0.5, y + size);
    ctx.lineTo(x - size * 0.5, y - size);
    ctx.lineTo(x + size, y - size * 0.45);
    ctx.lineTo(x - size * 0.5, y + size * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  data.gates.forEach((at, i) => {
    const next = i === 0;
    const { x, y, clamped } = clampToRim(view, at, 9 * unit);
    if (clamped && !next) return;
    const last = i === data.gates.length - 1;
    const pulse = next ? 0.5 + 0.5 * Math.sin(data.timeS * 6) : 0;
    ctx.beginPath();
    ctx.arc(x, y, (next ? 5.4 + pulse * 1.4 : 3.2) * unit, 0, Math.PI * 2);
    ctx.fillStyle = last ? '#ffe9a8' : next ? '#35f2ff' : 'rgba(255, 79, 208, 0.9)';
    ctx.strokeStyle = 'rgba(10, 14, 18, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.fill();
    ctx.stroke();
  });
  // The tram: a yellow lozenge on its rails.
  if (data.tram) {
    const { x, y, clamped } = clampToRim(view, data.tram, 9 * unit);
    if (!clamped) {
      ctx.fillStyle = '#f2c230';
      ctx.strokeStyle = 'rgba(10, 14, 18, 0.9)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(x - 4.6 * unit, y - 2.6 * unit, 9.2 * unit, 5.2 * unit, 1.6 * unit);
      ctx.fill();
      ctx.stroke();
    }
  }
  if (data.van) {
    const { x, y } = clampToRim(view, data.van, 9 * unit);
    ctx.beginPath();
    ctx.arc(x, y, 4.6 * unit, 0, Math.PI * 2);
    ctx.fillStyle = '#31d39f';
    ctx.strokeStyle = 'rgba(10, 14, 18, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.fill();
    ctx.stroke();
  }
  data.police.forEach((at, i) => {
    const { x, y, clamped } = clampToRim(view, at, 8 * unit);
    ctx.beginPath();
    ctx.arc(x, y, (clamped ? 3.6 : 4.8) * unit, 0, Math.PI * 2);
    ctx.fillStyle = POLICE[blipTone(data.timeS, i)];
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.2;
    ctx.fill();
    ctx.stroke();
  });

  // The player: an arrow, pointing where the nose points.
  ctx.save();
  ctx.rotate(arrowTurn(view, data.facingDeg));
  ctx.beginPath();
  ctx.moveTo(0, -8.5 * unit);
  ctx.lineTo(6 * unit, 6.5 * unit);
  ctx.lineTo(0, 3.4 * unit);
  ctx.lineTo(-6 * unit, 6.5 * unit);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(8, 12, 16, 0.95)';
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // The rim: quiet most of the time, red and blue while the police have eyes on the player, a slow pulse while they search.
  ctx.beginPath();
  ctx.arc(0, 0, radiusPx, 0, Math.PI * 2);
  if (chased) {
    const beat = data.sighted ? 0.55 + 0.45 * Math.sin(data.timeS * 11) : 0.45 + 0.3 * Math.sin(data.timeS * 3);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = data.sighted ? (blipTone(data.timeS) === 'red' ? `rgba(255, 77, 61, ${beat})` : `rgba(77, 141, 255, ${beat})`) : `rgba(140, 180, 255, ${beat})`;
  } else {
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(${INK}, 0.32)`;
  }
  ctx.stroke();
  if (chased && !data.sighted && data.escape > 0) {
    // How much of the search is left, run round the rim.
    ctx.beginPath();
    ctx.arc(0, 0, radiusPx, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - data.escape));
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = 'rgba(245, 189, 96, 0.95)';
    ctx.stroke();
  }

  // North.
  const north = northMark(view, 11 * unit);
  ctx.beginPath();
  ctx.arc(north.x, north.y, 8 * unit, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(13, 19, 26, 0.92)';
  ctx.fill();
  ctx.fillStyle = '#ff7a5c';
  ctx.font = `800 ${Math.round(10.5 * unit)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', north.x, north.y + 0.5);
  ctx.restore();
}
