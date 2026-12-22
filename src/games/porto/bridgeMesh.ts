/** Procedural 3D models of the Douro bridges, built from the same decks the physics rides on. */
import * as THREE from 'three';
import { BRIDGES, type Bridge, type BridgeDeck } from './bridges';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, bearingBetween, metersBetween } from './geoPhysics';
import { GeoBatch } from './geometry';
import type { LngLat } from './types';

const ASPHALT = '#57575b';
const PAVEMENT = '#b9b2a4';
const LINE = '#f1efe6';
const RAIL = '#9aa0a6';
const PALETTE = {
  iron: { main: '#74838f', light: '#8d9ba6' },
  concrete: { main: '#cbc4b4', light: '#dad4c6' },
} as const;

/** Below the river bed, so piers never float on the terrain mesh. */
const FOOTING_M = -4;

export interface PlacedBridge {
  /** Local axes: +z runs from the north abutment to the south one, y = 0 is sea level. */
  group: THREE.Group;
  origin: LngLat;
}

export function buildBridges(): PlacedBridge[] {
  return BRIDGES.map(buildBridge);
}

function buildBridge(bridge: Bridge): PlacedBridge {
  const top = bridge.decks[0]!;
  const origin: LngLat = [(top.from[0] + top.to[0]) / 2, (top.from[1] + top.to[1]) / 2];
  const bearing = (bearingBetween(top.from, top.to) * Math.PI) / 180;
  const sin = Math.sin(bearing);
  const cos = Math.cos(bearing);
  const local = (point: LngLat, y: number): THREE.Vector3Tuple => {
    const east = (point[0] - origin[0]) * METERS_PER_DEG_LNG;
    const north = (point[1] - origin[1]) * METERS_PER_DEG_LAT;
    return [north * sin - east * cos, y, east * sin + north * cos];
  };

  const batch = new GeoBatch();
  const colors = PALETTE[bridge.style];
  bridge.decks.forEach((deck, i) => addDeck(batch, deck, local, bridge.style, colors.main, bridge.style === 'iron' && i === 0));
  addSupports(batch, bridge, local, colors);

  const group = batch.build({ matte: new THREE.MeshLambertMaterial({ vertexColors: true }) });
  group.name = bridge.name;
  group.rotation.y = Math.PI - bearing;
  return { group, origin };
}

type Local = (point: LngLat, y: number) => THREE.Vector3Tuple;

function shift([x, y, z]: THREE.Vector3Tuple, dx: number, dy: number): THREE.Vector3Tuple {
  return [x + dx, y + dy, z];
}

function mix(a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, t: number): THREE.Vector3Tuple {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function addDeck(batch: GeoBatch, deck: BridgeDeck, local: Local, style: Bridge['style'], color: string, tram: boolean): void {
  const a = local(deck.from, deck.fromM);
  const b = local(deck.to, deck.toM);
  const { widthM: width } = deck;
  const length = metersBetween(deck.from, deck.to);
  const strip = (dx: number, stripWidth: number, thickness: number, y: number, tint: string): void => {
    batch.beam('matte', shift(a, dx, y - thickness / 2), shift(b, dx, y - thickness / 2), thickness, tint, stripWidth);
  };
  strip(0, width, style === 'iron' ? 1.6 : 2.6, -0.02, color);
  strip(0, width - 0.6, 0.06, 0, PAVEMENT);
  strip(0, width - 2.6, 0.06, 0.02, ASPHALT);
  if (tram) for (const dx of [-2.3, -0.9, 0.9, 2.3]) strip(dx, 0.09, 0.05, 0.05, RAIL);

  for (const side of [-1, 1]) {
    const x = (side * (width - 0.3)) / 2;
    strip(x, 0.12, 0.1, 1.15, color);
    strip(x, 0.07, 0.07, 0.62, color);
    const posts = Math.round(length / 4);
    for (let i = 0; i <= posts; i += 1) {
      const p = shift(mix(a, b, i / posts), x, 0);
      batch.box('matte', [0.1, 1.15, 0.1], [p[0], p[1] + 0.57, p[2]], color);
    }
  }
  if (tram) return;
  const dashes = Math.floor(length / 9);
  for (let i = 0; i < dashes; i += 1) {
    const from = shift(mix(a, b, (i + 0.25) / dashes), 0, 0.03);
    const to = shift(mix(a, b, (i + 0.6) / dashes), 0, 0.03);
    batch.beam('matte', from, to, 0.03, LINE, 0.16);
  }
}

function addSupports(batch: GeoBatch, bridge: Bridge, local: Local, colors: { main: string; light: string }): void {
  const deck = bridge.decks[0]!;
  const a = local(deck.from, deck.fromM);
  const b = local(deck.to, deck.toM);
  const length = metersBetween(deck.from, deck.to);
  const iron = bridge.style === 'iron';
  const ribX = deck.widthM * (iron ? 0.42 : 0.3);
  const under = iron ? 1.6 : 2.6;
  const { arch } = bridge;

  /** Arch height at a fraction of the whole deck. */
  const archY = (t: number, spring: number, crown: number): number => {
    if (!arch) return 0;
    const u = (2 * (t - arch.start)) / (arch.end - arch.start) - 1;
    return spring + (crown - spring) * (1 - u * u);
  };
  const column = (t: number, bottom: number, size: number): void => {
    const p = mix(a, b, t);
    for (const side of [-1, 1]) {
      const height = p[1] - under - bottom;
      if (height > 1) batch.box('matte', [size, height, size], [p[0] + side * ribX, bottom + height / 2, p[2]], colors.light);
    }
  };

  const spacing = bridge.pierSpacingM / length;
  for (let t = spacing; t < 1 - spacing * 0.5; t += spacing) {
    if (arch && t > arch.start - spacing * 0.3 && t < arch.end + spacing * 0.3) {
      if (!iron) column(t, archY(t, arch.springM, mix(a, b, 0.5)[1] - under - 1.5), 1.3);
    } else column(t, FOOTING_M, iron ? 1.1 : 2.4);
  }
  if (!arch) return;

  const crown = mix(a, b, (arch.start + arch.end) / 2)[1] - under;
  const at = (t: number, side: number, y: number): THREE.Vector3Tuple => {
    const p = mix(a, b, t);
    // Iron ribs splay outwards towards the river, as the real ones do.
    const splay = iron ? 1 + 0.5 * ((crown - y) / crown) : 1;
    return [p[0] + side * ribX * splay, y, p[2]];
  };
  const SEGMENTS = iron ? 24 : 32;
  for (let i = 0; i < SEGMENTS; i += 1) {
    const t0 = arch.start + ((arch.end - arch.start) * i) / SEGMENTS;
    const t1 = arch.start + ((arch.end - arch.start) * (i + 1)) / SEGMENTS;
    if (!iron) {
      for (const side of [-1, 1]) {
        batch.beam('matte', at(t0, side, archY(t0, arch.springM, crown - 1.5)), at(t1, side, archY(t1, arch.springM, crown - 1.5)), 3, colors.main, deck.widthM * 0.24);
      }
      continue;
    }
    // A crescent truss: deep at the springings, slim at the crown.
    const low = (t: number): number => archY(t, arch.springM - 3, crown - 7);
    const high = (t: number): number => archY(t, arch.springM + 9, crown - 0.6);
    for (const side of [-1, 1]) {
      batch.beam('matte', at(t0, side, low(t0)), at(t1, side, low(t1)), 0.9, colors.main);
      batch.beam('matte', at(t0, side, high(t0)), at(t1, side, high(t1)), 0.9, colors.main);
      batch.beam('matte', at(t0, side, low(t0)), at(t1, side, high(t1)), 0.38, colors.light);
      batch.beam('matte', at(t0, side, high(t0)), at(t1, side, low(t1)), 0.38, colors.light);
      batch.beam('matte', at(t1, side, low(t1)), at(t1, side, high(t1)), 0.45, colors.light);
    }
    batch.beam('matte', at(t1, -1, low(t1)), at(t1, 1, low(t1)), 0.35, colors.light);
    batch.beam('matte', at(t1, -1, high(t1)), at(t1, 1, high(t1)), 0.35, colors.light);
  }
  if (!iron) return;

  // Masonry-footed towers where the arch springs, and hangers down to the lower deck.
  for (const t of [arch.start, arch.end]) {
    const p = mix(a, b, t);
    const height = crown - FOOTING_M;
    for (const side of [-1, 1]) {
      for (const dz of [-3.2, 3.2]) {
        batch.beam('matte', [p[0] + side * ribX * 1.5, FOOTING_M, p[2] + dz * 1.5], [p[0] + side * ribX, crown, p[2] + dz], 1, colors.main);
      }
      batch.box('matte', [5, 14, 13], [p[0] + side * (ribX * 1.5 + 1.5), 2, p[2]], '#a79c8a');
      for (let k = 0; k < 6; k += 1) {
        const y0 = FOOTING_M + 12 + ((height - 12) * k) / 6;
        const y1 = FOOTING_M + 12 + ((height - 12) * (k + 1)) / 6;
        batch.beam('matte', [p[0] + side * ribX * 1.2, y0, p[2] - 3.4], [p[0] + side * ribX * 1.2, y1, p[2] + 3.4], 0.4, colors.light);
        batch.beam('matte', [p[0] + side * ribX * 1.2, y0, p[2] + 3.4], [p[0] + side * ribX * 1.2, y1, p[2] - 3.4], 0.4, colors.light);
      }
    }
  }
  const lower = bridge.decks[1];
  if (!lower) return;
  const la = local(lower.from, lower.fromM);
  const lb = local(lower.to, lower.toM);
  for (let i = 1; i < 6; i += 1) {
    const t = arch.start + ((arch.end - arch.start) * i) / 6;
    const z = mix(a, b, t)[2];
    const p = mix(la, lb, (z - la[2]) / (lb[2] - la[2]));
    for (const side of [-1, 1]) {
      const x = p[0] + (side * lower.widthM) / 2;
      batch.beam('matte', [x, p[1], p[2]], at(t, side, archY(t, arch.springM - 3, crown - 7)), 0.4, colors.light);
    }
  }
}
