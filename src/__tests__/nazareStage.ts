/**
 * The real engine with a stand-in for the screen: same physics, same camera, same scene, but the
 * renderer only takes notes. It lets a test ask what the player actually sees. The test file has to
 * swap `WebGLRenderer` for `PaperRenderer` with `vi.mock('three')`.
 */
import * as THREE from 'three';
import { vi } from 'vitest';
import { NazareEngine } from '../games/nazare/NazareEngine';
import { SURF_STEP, createSurfState } from '../games/nazare/surfPhysics';
import type { NazareHudSnapshot, RideSummary, SurfCameraMode, SurfState, SwellPreset, WaveParams } from '../games/nazare/types';
import { SWELL_CONFIGS, sampleLip, waveCrestZ, waveHeight, waveParams } from '../games/nazare/waveMath';
import type { ResolvedQuality } from '../shared/types';
import { PaperRenderer } from './nazarePaper';
import type { Player } from './nazarePlayers';

export const FRAME = 1 / 30;
/** Middle of a standing surfer, metres above the board. */
const BODY = 0.9;
/** Few particles and a coarse sea: neither moves the camera. */
export const QUALITY: ResolvedQuality = {
  tier: 'low', maxDpr: 1, shadows: false, shadowMapSize: 256, particleScale: 0.02, oceanSegments: 12, antialias: false,
};

/** Enough of a page for the engine to be built: a window, an observer, and canvases nobody looks at. */
export function setStage(): void {
  const pixels = new Uint8ClampedArray(4 * 1024 * 1024);
  const pen: unknown = new Proxy(() => undefined, {
    get: (_, key) => (key === 'data' ? pixels : key === Symbol.toPrimitive ? () => 0 : pen),
    set: () => true,
    apply: () => pen,
  });
  vi.stubGlobal('window', { devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal('document', { hidden: false, addEventListener() {}, createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => pen }) });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
}

export interface Shown {
  ride: SurfState;
  hud: NazareHudSnapshot | null;
  camera: THREE.PerspectiveCamera;
  /** Middle of the surfer on screen, -1..1 both ways. Beyond that it is out of the picture. */
  x: number;
  y: number;
  /** Metres from the lens to the surfer. */
  far: number;
  /** Height of a standing surfer as a share of the picture's. */
  size: number;
  /** Metres of air between the lens and the water under it. */
  clear: number;
  /** There is water between the lens and the surfer: the wave itself, or the falling lip. Errs on the strict side: some of these are plain to see on screen. */
  hidden(): boolean;
}

export interface Take {
  swell: SwellPreset;
  seed: number;
  camera: SurfCameraMode;
  width: number;
  height: number;
  player: Player;
  /** Seconds to keep watching after the ride is over. */
  after?: number;
  limit?: number;
}

/** Does the straight line from `a` to `b` go through the wave or through the lip? */
function blocked(p: WaveParams, a: THREE.Vector3, b: THREE.Vector3): boolean {
  let above: boolean | null = null;
  for (let i = 0; i <= 60; i += 1) {
    const f = (i / 60) * 0.95;
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    const z = a.z + (b.z - a.z) * f;
    if (waveHeight(p, x, z) > y + 0.2) return true;
    const crest = waveCrestZ(x);
    const reach = crest - sampleLip(p, x, 1).z;
    const over = (crest - z) / Math.max(reach, 1e-3);
    // Only where the lip has really been thrown is there a sheet to be on one side or the other of.
    const now: boolean | null = reach > 2 && over > 0.05 && over < 1 ? y > sampleLip(p, x, over).y : null;
    if (now !== null && above !== null && now !== above) return true;
    above = now;
  }
  return false;
}

/** Play one wave in the real engine and look at every frame of it. */
export function film(take: Take, look: (shown: Shown) => void): RideSummary | null {
  let summary: RideSummary | null = null;
  let hud: NazareHudSnapshot | null = null;
  const engine = new NazareEngine({
    container: { clientWidth: take.width, clientHeight: take.height, append() {} } as unknown as HTMLElement,
    quality: QUALITY,
    session: { swell: take.swell, weather: 'golden', camera: take.camera, ride: createSurfState(take.swell, take.seed) },
    events: {
      onHud: (next) => {
        hud = next;
      },
      onMoment: () => undefined,
      onRideEnd: (end) => {
        summary = end;
      },
    },
  });
  engine.start();
  const paper = PaperRenderer.latest!;
  const at = new THREE.Vector3();
  let over = 0;
  for (let i = 1; i < (take.limit ?? 70) / FRAME && over < (take.after ?? 6); i += 1) {
    let keys: ReturnType<Player> = {};
    // Players think in steps of the physics, not in frames.
    for (let n = 0; n < Math.round(FRAME / SURF_STEP); n += 1) keys = take.player(engine.exportSession().ride);
    Object.assign(engine.controls, { steer: 0, trim: 0, pump: false }, keys);
    paper.loop!(1000 + i * FRAME * 1000);
    const { ride } = engine.exportSession();
    const camera = paper.camera!;
    camera.updateMatrixWorld();
    const { position: surfer } = paper.scene!.getObjectByName('surfer')!;
    at.set(surfer.x, surfer.y + BODY, surfer.z);
    const far = at.distanceTo(camera.position);
    const sea = waveParams(ride.t, SWELL_CONFIGS[ride.swell], ride.waveSeed);
    const body = at.clone();
    at.applyMatrix4(camera.matrixWorldInverse);
    // Behind the lens is as far out of the picture as it gets.
    const depth = Math.max(-at.z, 1e-3);
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const water = waveHeight(sea, camera.position.x, camera.position.z);
    look({ ride, hud, camera, hidden: () => blocked(sea, camera.position, body), x: at.x / (depth * tan * camera.aspect), y: at.y / (depth * tan), far, size: BODY / (depth * tan), clear: camera.position.y - water });
    if (ride.phase === 'wipeout' || ride.phase === 'complete') over += FRAME;
  }
  engine.dispose();
  return summary;
}
