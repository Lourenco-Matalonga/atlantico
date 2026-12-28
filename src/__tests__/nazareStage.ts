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
import { SWELL_CONFIGS, lipThrow, sampleLip, waveCrestZ, waveHeight, waveParams, wavePocket } from '../games/nazare/waveMath';
import { splashAt } from '../games/nazare/sight';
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
  /** What stands between the lens and the surfer, if anything does. */
  hidden(): ReturnType<typeof obstacle>;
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
  /** Change cameras this often in the middle of the ride, seconds, as with the C key. */
  cycle?: number;
}

/** Where a crouched surfer still shows: shins, hips and head, metres above the board. */
const PARTS = [0.35, 0.85, 1.35];
/** Length of one step along a line of sight, metres. */
const STEP = 0.3;

/** Where a point is beside the lip sheet: `outside` is in front of the curtain. */
type Side = 'over' | 'under' | 'outside' | null;

/**
 * What stands between the lens and a point, walking the straight line through the same water, lip sheet and
 * splash that the shaders draw (`nazareWave` holds the two to each other). The splash is taken at its full
 * height and as if it were solid, though on screen it is ragged and lets some light through.
 */
export function obstacle(p: WaveParams, lens: THREE.Vector3, point: THREE.Vector3): 'water' | 'lip' | 'splash' | null {
  const steps = Math.max(Math.ceil(lens.distanceTo(point) / STEP), 2);
  let side: Side = null;
  for (let i = 0; i <= steps; i += 1) {
    const f = i / steps;
    const x = point.x + (lens.x - point.x) * f;
    const y = point.y + (lens.y - point.y) * f;
    const z = point.z + (lens.z - point.z) * f;
    const sea = waveHeight(p, x, z);
    // The first step is the surfer's own rail in the water.
    if (i > 1 && y < sea - 0.05) return 'water';
    if (i > 1 && y < sea + 0.7 * splashAt(p, x, z)) return 'splash';
    // The curtain hangs over this strip of water only: from the crest out to its tip. Before it has thrown this
    // far the shader has cut more than half of it away.
    const thrown = lipThrow(p, x);
    const crest = waveCrestZ(x);
    const tip = sampleLip(p, x, 1);
    const along = (crest - z) / Math.max(crest - tip.z, 1e-3);
    const now: Side = !(thrown > 0.25 && along > 0 && wavePocket(p, x) > -24) ? null : along >= 1 ? 'outside' : y > sampleLip(p, x, along).y ? 'over' : 'under';
    // From under the roof to over it, or out through the front of the curtain rather than beneath its hem.
    if (now !== side && (now === 'under' || side === 'under') && now !== null && side !== null && (now === 'over' || side === 'over' || y > tip.y)) return 'lip';
    side = now;
  }
  return null;
}

/** What hides the better part of the surfer, if anything does. */
function hiding(p: WaveParams, lens: THREE.Vector3, board: THREE.Vector3): ReturnType<typeof obstacle> {
  const point = new THREE.Vector3();
  const behind = PARTS.map((up) => obstacle(p, lens, point.set(board.x, board.y + up, board.z))).filter((what) => what !== null);
  return behind.length >= 2 ? behind[0]! : null;
}

/** Play one wave in the real engine and look at every frame of it. */
export function film(take: Take, look: (shown: Shown) => void): RideSummary | null {
  let summary: RideSummary | null = null;
  let hud: NazareHudSnapshot | null = null;
  const engine = new NazareEngine({
    container: { clientWidth: take.width, clientHeight: take.height, append() {} } as unknown as HTMLElement,
    quality: QUALITY,
    session: { swell: take.swell, weather: 'golden', camera: take.camera, board: 'gun', ride: createSurfState(take.swell, take.seed) },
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
  let sinceCut = 0;
  for (let i = 1; i < (take.limit ?? 70) / FRAME && over < (take.after ?? 6); i += 1) {
    let keys: ReturnType<Player> = {};
    // Players think in steps of the physics, not in frames.
    for (let n = 0; n < Math.round(FRAME / SURF_STEP); n += 1) keys = take.player(engine.exportSession().ride);
    Object.assign(engine.controls, { steer: 0, trim: 0, pump: false }, keys);
    // Players think of up and down the wall. Their thumbs go by the picture, and the drone looks back at them.
    if (engine.mirrored) engine.controls.steer *= -1;
    if (take.cycle && engine.phase === 'riding' && (sinceCut += FRAME) >= take.cycle) {
      sinceCut = 0;
      engine.cycleCamera();
    }
    paper.loop!(1000 + i * FRAME * 1000);
    const { ride } = engine.exportSession();
    const camera = paper.camera!;
    camera.updateMatrixWorld();
    const { position: surfer } = paper.scene!.getObjectByName('surfer')!;
    at.set(surfer.x, surfer.y + BODY, surfer.z);
    const far = at.distanceTo(camera.position);
    const sea = waveParams(ride.t, SWELL_CONFIGS[ride.swell], ride.waveSeed);
    at.applyMatrix4(camera.matrixWorldInverse);
    // Behind the lens is as far out of the picture as it gets.
    const depth = Math.max(-at.z, 1e-3);
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const water = waveHeight(sea, camera.position.x, camera.position.z);
    look({ ride, hud, camera, hidden: () => hiding(sea, camera.position, surfer), x: at.x / (depth * tan * camera.aspect), y: at.y / (depth * tan), far, size: BODY / (depth * tan), clear: camera.position.y - water });
    if (ride.phase === 'wipeout' || ride.phase === 'complete') over += FRAME;
  }
  engine.dispose();
  return summary;
}
