/** Hand-inked map of the playable city: the round radar and the fast-travel chart. */
import { useEffect, useRef } from 'react';
import { PORTO_LANDMARKS } from './landmarks';
import { BRIDGE, NORTH_QUAY_Z, PLAZAS, RIVER_HALF_WIDTH, ROADS, SOUTH_QUAY_Z, WORLD_BOUNDS } from './terrain';
import type { PortoHudSnapshot } from './types';

const PAD = 14;
const PX_PER_M = 3;
export const MAP_WIDTH_M = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX + PAD * 2;
export const MAP_HEIGHT_M = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ + PAD * 2;

export function toMap(x: number, z: number): [number, number] {
  return [x - WORLD_BOUNDS.minX + PAD, z - WORLD_BOUNDS.minZ + PAD];
}

let chart: HTMLCanvasElement | null = null;

/** Painted once from the same street data the physics uses. */
export function cityChart(): HTMLCanvasElement {
  if (chart) return chart;
  const canvas = document.createElement('canvas');
  canvas.width = MAP_WIDTH_M * PX_PER_M;
  canvas.height = MAP_HEIGHT_M * PX_PER_M;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(PX_PER_M, PX_PER_M);
  const [, riverTop] = toMap(0, -RIVER_HALF_WIDTH);
  const [, riverBottom] = toMap(0, RIVER_HALF_WIDTH);
  const [, quayTop] = toMap(0, NORTH_QUAY_Z);
  const [, quayBottom] = toMap(0, SOUTH_QUAY_Z);

  ctx.fillStyle = '#24384a';
  ctx.fillRect(0, 0, MAP_WIDTH_M, MAP_HEIGHT_M);
  ctx.fillStyle = '#4a5a66';
  ctx.fillRect(0, quayTop, MAP_WIDTH_M, quayBottom - quayTop);
  ctx.fillStyle = '#1e64b7';
  ctx.fillRect(0, riverTop, MAP_WIDTH_M, riverBottom - riverTop);
  ctx.strokeStyle = 'rgba(247,244,236,0.16)';
  ctx.lineWidth = 0.8;
  for (let row = riverTop + 9; row < riverBottom; row += 11) {
    ctx.beginPath();
    for (let x = 0; x <= MAP_WIDTH_M; x += 2) ctx.lineTo(x, row + Math.sin(x * 0.18 + row) * 1.4);
    ctx.stroke();
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [color, extra] of [
    ['#13202c', 2.4],
    ['#e9dfc8', 0],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    for (const road of ROADS) {
      ctx.lineWidth = road.halfWidth * 1.35 + extra;
      ctx.beginPath();
      for (const point of road.points) ctx.lineTo(...toMap(point.x, point.z));
      ctx.stroke();
    }
    for (const plaza of PLAZAS) {
      if (plaza.kind !== 'plaza' || plaza.radius === undefined) continue;
      ctx.beginPath();
      ctx.arc(...toMap(plaza.x, plaza.z), plaza.radius * 0.8 + extra / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dom Luís I: deck plus the shadow of its arch.
  const [bx, bz] = toMap(-BRIDGE.halfWidth, BRIDGE.upperNorthZ);
  ctx.fillStyle = '#13202c';
  ctx.fillRect(bx - 1.6, bz, BRIDGE.halfWidth * 2 + 3.2, BRIDGE.upperSouthZ - BRIDGE.upperNorthZ);
  ctx.fillStyle = '#b9c4cb';
  ctx.fillRect(bx, bz, BRIDGE.halfWidth * 2, BRIDGE.upperSouthZ - BRIDGE.upperNorthZ);
  ctx.strokeStyle = '#5b6b76';
  ctx.lineWidth = 1;
  for (let z = BRIDGE.upperNorthZ + 5; z < BRIDGE.upperSouthZ; z += 6) {
    const [, y] = toMap(0, z);
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx + BRIDGE.halfWidth * 2, y);
    ctx.stroke();
  }
  chart = canvas;
  return canvas;
}

const RADAR_RANGE_M = 78;

export function RadarMap({ hud, size }: { hud: PortoHudSnapshot; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(size * dpr);
    if (canvas.width !== px) canvas.width = canvas.height = px;
    const scale = px / (RADAR_RANGE_M * 2);
    const c = px / 2;
    const [mx, mz] = toMap(hud.x, hud.z);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1c2f40';
    ctx.fillRect(0, 0, px, px);
    // The river carries on past the edge of the chart.
    const [, riverTop] = toMap(0, -RIVER_HALF_WIDTH);
    ctx.fillStyle = '#1e64b7';
    ctx.fillRect(0, c + (riverTop - mz) * scale, px, RIVER_HALF_WIDTH * 2 * scale);
    ctx.drawImage(cityChart(), c - mx * scale, c - mz * scale, MAP_WIDTH_M * scale, MAP_HEIGHT_M * scale);

    const target = hud.delivery.status === 'active' ? hud.delivery.targetId : null;
    const rim = c - 9 * dpr;
    for (const landmark of PORTO_LANDMARKS) {
      let dx = (landmark.x - hud.x) * scale;
      let dz = (landmark.z - hud.z) * scale;
      const d = Math.hypot(dx, dz);
      const outside = d > rim;
      if (outside) {
        dx *= rim / d;
        dz *= rim / d;
      }
      const isTarget = landmark.id === target;
      const found = hud.discovered.includes(landmark.id);
      if (outside && found && !isTarget) continue;
      ctx.beginPath();
      ctx.arc(c + dx, c + dz, (isTarget ? 6.4 : outside ? 3.2 : 4.6) * dpr, 0, Math.PI * 2);
      ctx.fillStyle = isTarget ? '#ff8a3c' : found ? '#22c4a8' : '#f5bd60';
      ctx.fill();
      ctx.lineWidth = 1.6 * dpr;
      ctx.strokeStyle = isTarget ? '#fff4dc' : '#0b1b2b';
      ctx.stroke();
    }

    // Player: view cone and arrow. Map north (−z) is up; heading 0 faces south.
    ctx.translate(c, c);
    ctx.rotate(Math.PI - hud.heading);
    const cone = ctx.createLinearGradient(0, 0, 0, -30 * dpr);
    cone.addColorStop(0, 'rgba(247,244,236,0.55)');
    cone.addColorStop(1, 'rgba(247,244,236,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-15 * dpr, -30 * dpr);
    ctx.lineTo(15 * dpr, -30 * dpr);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -8 * dpr);
    ctx.lineTo(5.6 * dpr, 6 * dpr);
    ctx.lineTo(0, 3 * dpr);
    ctx.lineTo(-5.6 * dpr, 6 * dpr);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0b1b2b';
    ctx.lineWidth = 1.6 * dpr;
    ctx.fill();
    ctx.stroke();
  }, [hud, size]);

  return <canvas ref={ref} className="porto-radar__canvas" aria-hidden="true" />;
}

/** Static full chart used as the backdrop of the fast-travel sheet. */
export function CityChart() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const source = cityChart();
    if (!canvas) return;
    canvas.width = source.width;
    canvas.height = source.height;
    canvas.getContext('2d')?.drawImage(source, 0, 0);
  }, []);
  return <canvas ref={ref} className="porto-chart__canvas" aria-hidden="true" />;
}
