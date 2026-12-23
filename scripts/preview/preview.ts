/**
 * People and vehicles on their own, under plain light, to be looked at while they are worked on.
 * `pnpm dev`, then /scripts/preview/index.html with:
 *   who=cast | ped-m1 | player-ribeira …   pose=stand | walk | run | carry | aim | scooter | superbike | jump | fall
 *   t=0..1 (where in the stride)   gear=pistol|smg|emp   head=none|cap|helmet|shades|mask   top=%23rrggbb
 *   car=taxi …   paint=%23rrggbb
 *   yaw, pitch (degrees), d (metres), cy (height looked at), fov, night=1
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CharacterMesh, seatedPose, type CharacterMotion } from '../../src/games/porto/characterMesh';
import { FigureBatch, POSE_FLOATS } from '../../src/games/porto/figureBatch';
import { tumblePose, walkPose } from '../../src/games/porto/gait';
import { CAST, People } from '../../src/games/porto/people';
import { rigPose } from '../../src/games/porto/rig';
import type { GearId, HeadgearId, OutfitId, VehicleId } from '../../src/games/porto/types';
import { VehicleFactory } from '../../src/games/porto/vehicleMeshes';

const query = new URLSearchParams(location.search);
const number = (name: string, otherwise: number): number => (query.has(name) ? Number(query.get(name)) : otherwise);
const canvas = document.getElementById('view') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const night = query.get('night') === '1';
scene.background = new THREE.Color(night ? '#10131a' : '#9aa3ab');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = night ? 0.12 : 0.55;
const sun = new THREE.DirectionalLight('#fff1dc', night ? 0.25 : 2.6);
sun.position.set(3, 6, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 30 });
sun.shadow.bias = -0.0004;
scene.add(sun, new THREE.HemisphereLight('#cfe0ff', '#6b6256', night ? 0.15 : 0.7));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7d7a74', roughness: 0.95 }));
ground.receiveShadow = true;
scene.add(ground);

const people = new People(number('sheet', 1024));
const who = query.get('who');
const car = query.get('car') as VehicleId | null;
const pose = query.get('pose') ?? 'stand';
const t = number('t', 0.12);
let reach = 2.4;
let look = 0.95;

async function figures(): Promise<void> {
  if (!who) return;
  if (who.startsWith('player-')) {
    const outfit = who.slice(7) as OutfitId;
    const figure = new CharacterMesh({ outfit, topColor: query.get('top'), headgear: (query.get('head') ?? 'none') as HeadgearId }, people);
    await people.load(who);
    const speedMs = pose === 'run' ? 5.5 : pose === 'walk' || pose === 'carrywalk' ? 1.4 : 0;
    const armed = pose === 'carry' || pose === 'aim' || pose === 'carrywalk' || query.has('gear');
    const motion: CharacterMotion = {
      stance: pose === 'scooter' || pose === 'superbike' ? pose : 'foot',
      speedMs,
      distanceM: 0,
      airM: pose === 'jump' ? 0.5 : 0,
      gear: armed ? ((query.get('gear') ?? 'pistol') as GearId) : 'unarmed',
      sinceShotS: pose === 'punch' ? 0.02 : Infinity,
      aim: 0,
      steer: number('steer', 0),
      aiming: pose === 'aim',
    };
    // Walk up to the moment asked for, so everything that eases has settled.
    const strideM = speedMs > 0 ? 2 * (pose === 'run' ? 1.46 : 0.72 * Math.sqrt(Math.min(1.5, speedMs / 1.3))) : 0;
    for (let step = 0; step <= 60; step += 1) figure.update({ ...motion, distanceM: strideM * (3 + (t * step) / 60) }, 1 / 30);
    scene.add(figure.group);
    if (query.has('seat')) figure.group.position.y = number('seat', 0.86) - figure.hipM;
    return;
  }
  const ids = who === 'cast' ? CAST : who.split(',');
  const loaded = await Promise.all(ids.map((id) => people.load(id)));
  const far = query.get('lod') === 'far';
  const spacing = number('gap', 0.85);
  loaded.forEach((figure, k) => {
    const batch = new FigureBatch(far ? figure.far : figure.near, figure.sheet, 1);
    const { skeleton } = figure;
    const joints = pose === 'walk' ? walkPose(t + k * 0.13, 1.35, skeleton.legs) : pose === 'run' ? walkPose(t + k * 0.13, 5.2, skeleton.legs) : pose === 'fall' ? tumblePose(t * 5).joints : walkPose(0, 0, skeleton.legs);
    skeleton.pose(pose === 'scooter' || pose === 'superbike' ? seatedPose(pose, 0, skeleton) : rigPose(joints, -joints.lean * 0.7, 0.02), batch.poses, 0 * POSE_FLOATS);
    batch.mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation((k - (loaded.length - 1) / 2) * spacing, 0, 0));
    const tops = ['#2b3648', '#d9d5cb', '#6a3f42', '#50604f', '#3f5873', '#8a6a52', '#a14a3a', '#b8c4cf', '#34383f', '#c9b79c', '#39414a', '#6b5b4b'];
    const hair = figure.dress?.hair === 'grey' ? '#a9a49b' : figure.dress?.hair === 'black' ? '#17120f' : ['#33231a', '#6f5236', '#241b17'][k % 3]!;
    batch.dress(0, { top: figure.dress?.top === 'suit' ? '#2b2e36' : tops[k % tops.length]!, bottom: figure.dress?.bottom === 'suit' ? '#2b2e36' : ['#2c3648', '#454b52', '#38455a', '#5b5243'][k % 4]!, trim: '#d9d5cb', hair });
    batch.show(1);
    scene.add(batch.mesh);
  });
  reach = Math.max(2.4, loaded.length * spacing * 0.62);
}

function vehicle(): void {
  if (!car) return;
  const factory = new VehicleFactory();
  factory.setNight(night ? 1 : 0);
  const mesh = factory.create(car, query.get('paint') ?? '#b3262b');
  mesh.update({ lng: 0, lat: 0, bearingDeg: 180, slipDeg: 0, speedMs: 0, steer: number('steer', 0), lean: 0, pitch: 0, camber: 0, grade: 0, hopHeight: 0, wheelSpin: 0.4, distanceM: 0, elevationM: 0 } as never, 0.016, { slope: 0, braking: query.get('brake') === '1', boosting: false, siren: query.get('siren') === '1', rider: query.get('driver') !== '0', reversing: false });
  mesh.seenFrom('behind');
  scene.add(mesh.group);
  reach = 6.2;
  look = 0.7;
}

await figures();
vehicle();
const yaw = (number('yaw', 20) * Math.PI) / 180;
const pitch = (number('pitch', 8) * Math.PI) / 180;
const d = number('d', reach);
const cy = number('cy', look);
const camera = new THREE.PerspectiveCamera(number('fov', 32), innerWidth / innerHeight, 0.05, 200);
camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, cy + Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d);
camera.lookAt(number('cx', 0), cy, number('cz', 0));
renderer.render(scene, camera);
renderer.render(scene, camera);
(window as unknown as { done: boolean; stats: unknown }).stats = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
(window as unknown as { done: boolean }).done = true;
