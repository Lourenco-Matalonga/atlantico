/** Streams the real city around the player: detailed façades up close, walls to ride along, streets for traffic. */
import * as THREE from 'three';
import { STREETS_TILEJSON, decodeTile, tileAt, type Building, type CityTile, type TileId } from './buildingTiles';
import { FacadeBlock, FacadeMaterial, type FacadeLight } from './facades';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, metersBetween, offsetMeters } from './geoPhysics';
import { RoadNetwork } from './roads';
import type { LngLat } from './types';
import { WallMap } from './walls';

const BLOCK_M = 110;
const RETRY_MS = 8000;
const MAX_TILES = 12;

interface LoadedTile {
  id: TileId;
  blocks: Map<string, Building[]>;
}

export class CityBlocks {
  readonly group = new THREE.Group();
  readonly walls = new WallMap();
  readonly roads = new RoadNetwork();
  private readonly material = new FacadeMaterial();
  private readonly tiles = new Map<string, LoadedTile>();
  private readonly pending = new Map<string, number>();
  private readonly shown = new Map<string, FacadeBlock>();
  private settling = 0;
  private readonly abort = new AbortController();
  private template: Promise<string> | null = null;

  constructor(private readonly radiusM: number) {}

  setLight(light: FacadeLight): void {
    this.material.setLight(light);
  }

  /**
   * Keep the neighbourhood of `focus` loaded. Builds at most one block per call so a
   * frame never stalls. Returns true when something visible changed.
   */
  update(focus: LngLat, groundAt: (at: LngLat) => number | null): boolean {
    for (const east of [-this.radiusM, this.radiusM]) {
      for (const north of [-this.radiusM, this.radiusM]) this.request(tileAt(offsetMeters(focus, east, north)));
    }

    let changed = false;
    for (const [key, block] of this.shown) {
      if (metersBetween(focus, block.origin) < this.radiusM * 1.35) continue;
      this.group.remove(block.mesh);
      block.dispose();
      this.shown.delete(key);
      changed = true;
    }

    let nearest: { key: string; at: LngLat; buildings: Building[]; distance: number } | null = null;
    for (const { blocks } of this.tiles.values()) {
      for (const [key, buildings] of blocks) {
        if (this.shown.has(key)) continue;
        const at = blockOrigin(key);
        const distance = metersBetween(focus, at);
        if (distance < this.radiusM && (!nearest || distance < nearest.distance)) nearest = { key, at, buildings, distance };
      }
    }
    if (nearest) {
      const block = new FacadeBlock(nearest.at, nearest.buildings, this.material);
      block.settle(groundAt);
      this.shown.set(nearest.key, block);
      this.group.add(block.mesh);
      return true;
    }

    // Terrain sharpens as tiles arrive: keep re-seating blocks on it, one per frame.
    const blocks = [...this.shown.values()];
    this.settling = (this.settling + 1) % Math.max(1, blocks.length);
    return (blocks[this.settling]?.settle(groundAt) ?? false) || changed;
  }

  /** Position every block relative to the scene origin. Called by the layer for each frame it draws. */
  place(position: (at: LngLat) => { x: number; y: number; z: number }): void {
    for (const block of this.shown.values()) block.mesh.position.copy(position(block.origin));
  }

  dispose(): void {
    this.abort.abort();
    for (const block of this.shown.values()) block.dispose();
    this.shown.clear();
    this.tiles.clear();
    this.walls.clear();
    this.roads.clear();
    this.group.clear();
    this.material.dispose();
  }

  private request(id: TileId): void {
    const key = `${id.x}/${id.y}`;
    if (this.tiles.has(key) || performance.now() < (this.pending.get(key) ?? 0)) return;
    this.pending.set(key, Infinity);
    this.load(id).then(
      ({ buildings, streets }) => {
        if (this.abort.signal.aborted) return;
        this.pending.delete(key);
        this.evict();
        this.tiles.set(key, { id, blocks: groupIntoBlocks(buildings) });
        this.walls.add(buildings);
        this.roads.add(streets);
      },
      (error: unknown) => {
        if (this.abort.signal.aborted) return;
        // The plain extrusions still stand; try the detailed ones again shortly.
        console.warn('[porto] buildings:', error);
        this.template = null;
        this.pending.set(key, performance.now() + RETRY_MS);
      },
    );
  }

  private async load(id: TileId): Promise<CityTile> {
    const { signal } = this.abort;
    this.template ??= fetchJson(STREETS_TILEJSON, signal).then(readTileTemplate);
    const url = (await this.template).replace('{z}', '14').replace('{x}', String(id.x)).replace('{y}', String(id.y));
    const response = await fetch(url, { signal });
    // Open ocean has no tile.
    if (response.status === 204 || response.status === 404) return { buildings: [], streets: [] };
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    return decodeTile(await response.arrayBuffer(), id);
  }

  /** A long ride crosses many tiles; past the limit start over from the ones still needed. */
  private evict(): void {
    if (this.tiles.size < MAX_TILES) return;
    this.tiles.clear();
    this.walls.clear();
    this.roads.clear();
  }
}

async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

export function readTileTemplate(tileJson: unknown): string {
  const tiles = typeof tileJson === 'object' && tileJson !== null && 'tiles' in tileJson ? tileJson.tiles : null;
  const first: unknown = Array.isArray(tiles) ? tiles[0] : null;
  if (typeof first !== 'string' || !first.startsWith('https://')) throw new Error('Unexpected TileJSON');
  return first;
}

function groupIntoBlocks(buildings: readonly Building[]): Map<string, Building[]> {
  const blocks = new Map<string, Building[]>();
  for (const building of buildings) {
    const key = blockKey(building.center);
    const block = blocks.get(key);
    if (block) block.push(building);
    else blocks.set(key, [building]);
  }
  return blocks;
}

const STEP_LNG = BLOCK_M / METERS_PER_DEG_LNG;
const STEP_LAT = BLOCK_M / METERS_PER_DEG_LAT;

function blockKey([lng, lat]: LngLat): string {
  return `${Math.floor(lng / STEP_LNG)}/${Math.floor(lat / STEP_LAT)}`;
}

function blockOrigin(key: string): LngLat {
  const [x = 0, y = 0] = key.split('/').map(Number);
  return [(x + 0.5) * STEP_LNG, (y + 0.5) * STEP_LAT];
}
