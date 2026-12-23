/**
 * Everybody on the pavements and in the saddles of the traffic: modelled people, a dozen different figures, each
 * drawn many at a time with their own dyes, build and pose. Close by they are drawn in full; across the street a
 * lighter cut of the same figure stands in, and the change is made while it is too small to see.
 */
import * as THREE from 'three';
import { helmetFit, helmetGeometry, policeCap, seatedPose, type Stance } from './characterMesh';
import { halo } from './decals';
import { FigureBatch, POSE_FLOATS, STYLE, type Dyes } from './figureBatch';
import { BODY, tumblePose, walkPose } from './gait';
import { clamp } from './geoPhysics';
import { CAST, type Figure, type People } from './people';
import { BONE, rigPose } from './rig';
import type { ResolvedQuality } from '../../shared/types';
import type { LngLat } from './types';

const DEG = Math.PI / 180;

/** What people in Porto wear on a mild day: navy, stone, wool and washed cotton, and one good colour among them. */
const TOPS: Record<string, readonly string[]> = {
  tee: ['#2b3648', '#d9d5cb', '#6a3f42', '#50604f', '#3f5873', '#b8c4cf', '#8a6a52', '#34383f', '#a14a3a', '#c9b79c', '#e6e2d8', '#39414a'],
  shirt: ['#b8c4cf', '#e6e2d8', '#3f5873', '#8f9aa5', '#6a3f42', '#d9d5cb', '#50604f', '#39414a', '#9a6a5c'],
  jacket: ['#2b3648', '#4a4f55', '#6b5b4b', '#34383f', '#50604f', '#8b7a62', '#3f5150', '#6a3f42', '#39414a'],
  suit: ['#23262d', '#2b3648', '#3a3d45', '#4a4f55', '#2f3238'],
};
const BOTTOMS: Record<string, readonly string[]> = {
  jeans: ['#2c3648', '#38455a', '#3a475a', '#4d5c73', '#2f3238', '#5d6b80'],
  trousers: ['#5b5243', '#454b52', '#7a705d', '#33302d', '#2f3238', '#8b7a62'],
  suit: ['#23262d', '#2b3648', '#3a3d45', '#4a4f55', '#2f3238'],
  skirt: ['#2f3238', '#454b52', '#5b5243', '#6a3f42', '#2b3648', '#7a705d'],
  leggings: ['#1d1f24', '#2b3648', '#33302d', '#3a3d45'],
  shorts: ['#38455a', '#7a705d', '#c9b79c', '#454b52', '#4d5c73'],
};
const HAIRS: Record<string, readonly string[]> = {
  dark: ['#33231a', '#4e3524', '#241b17', '#3a2a1f', '#1a1411'],
  black: ['#1a1411', '#14100e', '#241b17'],
  grey: ['#8c8780', '#b9b4ab', '#6f6a64', '#d4cfc6'],
  any: ['#33231a', '#4e3524', '#6f5236', '#241b17', '#8a6a44', '#1a1411', '#5a3324'],
};
const SHIRTS = ['#d9d5cb', '#b8c4cf', '#e6e2d8', '#8f9aa5', '#c9b79c', '#38404c', '#9a6a5c'] as const;
/** A summer's sun on some, none on others. */
const SKINS = ['#ffffff', '#f4ebe4', '#ffffff', '#ead9cd', '#f9f1ea'] as const;
const HELMETS = ['#e8e6df', '#1b1c20', '#b3262b', '#2563c9', '#3a3d45', '#d8a93f'] as const;

/** Who is in the cast at each quality, in the order they are sent for, and how near the full cut of a figure is worn. */
const ORDER = ['ped-m1', 'ped-f1', 'ped-m2', 'ped-f2', 'ped-m4', 'ped-f4', 'ped-m5', 'ped-f3', 'ped-m3', 'ped-f5', 'ped-m6', 'ped-f6'] as const;
type Tier = ResolvedQuality['tier'];
const TIERS: Record<Tier, { figures: number; nearM: number; farShadows: boolean }> = {
  high: { figures: 12, nearM: 24, farShadows: true },
  medium: { figures: 8, nearM: 13, farShadows: false },
  low: { figures: 6, nearM: 8, farShadows: false },
};
/** Who puts the uniform on, and how many can wear it at once. */
const POLICE_FIGURE = 'ped-m1';
const POLICE = 6;
/** A figure changes cut this far either side of the line, so that nobody standing on it flickers. */
const LOD_SLACK_M = 1.5;

/** Somebody on foot: a walker on the pavement, or whoever has just jumped out of their car. */
export interface CrowdBody {
  readonly id: number;
  /** 0..1: who they are, what they wear and how they are built. */
  readonly seed: number;
  /** The police: navy, a yellow vest and a cap, so that nobody takes them for a passer-by. */
  readonly uniform?: boolean;
  at: LngLat;
  elevationM: number;
  headingDeg: number;
  /** Strides taken, which is what moves the legs. */
  stride: number;
  speedMs: number;
  fall?: { ageS: number; forwards: boolean } | null;
}

/** Somebody on a two-wheeler: they go where its saddle goes. */
export interface CrowdRider {
  readonly id: number;
  readonly seed: number;
  stance: Exclude<Stance, 'foot'>;
  saddle: THREE.Object3D;
  /** Where the hips are, in the saddle's own metres. */
  seat: readonly [number, number, number];
  steer: number;
}

/** The dark patch under somebody's feet, which the sun's own shadow does not give them in the shade of a house. */
export function contactShadow(): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const material = new THREE.MeshBasicMaterial({ map: halo(0.55), color: '#0b0a10', transparent: true, opacity: 0.68, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.12).rotateX(-Math.PI / 2).translate(0, 0.012, 0.03), material);
}

interface Troupe {
  figure: Figure;
  batches: [near: FigureBatch, far: FigureBatch];
  counts: [number, number];
  /** Who wears each place in each batch: they are dressed again only when it changes hands. */
  worn: [number[], number[]];
}

export class CrowdMesh {
  readonly mesh = new THREE.Group();
  private readonly shades: THREE.InstancedMesh;
  private readonly helmets: THREE.InstancedMesh;
  /** Cut once the head it goes on has arrived. */
  private caps: THREE.InstancedMesh | null = null;
  private readonly troupes = new Map<string, Troupe>();
  private readonly cast: readonly string[];
  private readonly tier: (typeof TIERS)[Tier];
  /** Who was last seen in the full cut. */
  private readonly close = new Set<number>();
  private readonly dummy = new THREE.Object3D();
  private readonly pelvis = new THREE.Vector3();
  private readonly spot = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly tint = new THREE.Color();

  constructor(
    private readonly size: number,
    private readonly people: People,
    tier: Tier = 'high',
  ) {
    this.tier = TIERS[tier];
    this.cast = ORDER.filter((id) => CAST.includes(id)).slice(0, this.tier.figures);
    // Sent for at once: the street fills as they arrive.
    for (const id of this.cast) void people.load(id);
    const shade = contactShadow();
    this.shades = new THREE.InstancedMesh(shade.geometry, shade.material, size);
    this.shades.frustumCulled = false;
    this.shades.count = 0;
    this.helmets = new THREE.InstancedMesh(helmetGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1 }), 24);
    this.helmets.frustumCulled = false;
    this.helmets.castShadow = true;
    this.helmets.count = 0;
    this.mesh.add(this.shades, this.helmets);
  }

  update(walkers: readonly CrowdBody[], place: (at: LngLat, elevationM: number, out: THREE.Vector3) => void, eye: THREE.Vector3, riders: readonly CrowdRider[] = []): void {
    const { dummy, pelvis, spot, shades, helmets } = this;
    for (const troupe of this.troupes.values()) troupe.counts[0] = troupe.counts[1] = 0;
    let shaded = 0;
    let helmeted = 0;
    let capped = 0;
    const seen = new Set<number>();

    for (const walker of walkers) {
      const uniform = walker.uniform === true;
      const troupe = uniform ? this.troupe(POLICE_FIGURE) : this.troupeOf(walker.seed);
      if (!troupe) continue;
      const { skeleton } = troupe.figure;
      const { tall, wide } = buildOf(walker.seed);
      place(walker.at, walker.elevationM, dummy.position);
      const lod = this.cut(walker.id, dummy.position.distanceTo(eye), seen);
      const slot = this.slot(troupe, lod, walker.id, walker.seed, uniform ? 'cap' : null);
      if (slot < 0) continue;
      const batch = troupe.batches[lod];
      dummy.rotation.set(0, Math.PI - walker.headingDeg * DEG, 0, 'YXZ');
      dummy.scale.set(tall * wide, tall, tall * (0.5 + wide / 2));
      dummy.updateMatrix();
      if (shaded < this.size) shades.setMatrixAt(shaded++, dummy.matrix);
      const fall = walker.fall;
      if (fall) {
        const tumble = tumblePose(fall.ageS);
        const hipM = skeleton.legs.hipM * tall;
        dummy.rotation.x = tumble.tipped * (Math.PI / 2) * (fall.forwards ? 1 : -1);
        // They tip over about the pelvis, not the soles.
        pelvis.set(0, hipM, 0).applyEuler(dummy.rotation);
        dummy.position.add(pelvis.negate());
        dummy.position.y += (tumble.hipM / BODY.hipM) * hipM;
        dummy.updateMatrix();
        skeleton.pose(rigPose({ ...tumble.joints, rise: 0 }, 0, 0.05), batch.poses, slot * POSE_FLOATS);
      } else {
        const joints = walkPose(walker.stride, walker.speedMs, skeleton.legs);
        // Eyes stay level while the chest leans.
        skeleton.pose(rigPose(joints, -joints.lean * 0.7, 0.03 * (1 - clamp(walker.speedMs, 0, 1))), batch.poses, slot * POSE_FLOATS);
      }
      batch.mesh.setMatrixAt(slot, dummy.matrix);
      if (uniform && capped < POLICE) {
        const { head } = troupe.figure;
        this.caps ??= this.makeCaps(head);
        this.matrix.copy(dummy.matrix);
        skeleton.attach(BONE.head, dummy, spot.set(0, head.eyes[1], head.eyes[2]), IDENTITY);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        this.caps.setMatrixAt(capped, dummy.matrix.premultiply(this.matrix));
        capped += 1;
      }
    }

    for (const rider of riders) {
      const troupe = this.troupeOf(rider.seed);
      if (!troupe) continue;
      const { figure } = troupe;
      const { skeleton } = figure;
      rider.saddle.updateWorldMatrix(true, false);
      const [x, y, z] = rider.seat;
      this.matrix.makeTranslation(x, y - skeleton.legs.hipM, z).premultiply(rider.saddle.matrixWorld);
      const lod = this.cut(rider.id, spot.setFromMatrixPosition(this.matrix).distanceTo(eye), seen);
      const slot = this.slot(troupe, lod, rider.id, rider.seed, 'helmet');
      if (slot < 0) continue;
      const batch = troupe.batches[lod];
      skeleton.pose(seatedPose(rider.stance, rider.steer, skeleton), batch.poses, slot * POSE_FLOATS);
      batch.mesh.setMatrixAt(slot, this.matrix);
      if (helmeted < helmets.instanceMatrix.count) {
        // The helmet sits on the head wherever the pose has put it.
        const fit = helmetFit(figure.head);
        skeleton.attach(BONE.head, dummy, fit.at, IDENTITY);
        dummy.scale.setScalar(fit.scale);
        dummy.updateMatrix();
        helmets.setMatrixAt(helmeted, dummy.matrix.premultiply(this.matrix));
        helmets.setColorAt(helmeted, this.tint.set(pick(HELMETS, rider.seed, 61.7)));
        helmeted += 1;
      }
    }

    for (const id of this.close) if (!seen.has(id)) this.close.delete(id);
    for (const { batches, counts } of this.troupes.values()) batches.forEach((batch, lod) => batch.show(counts[lod]!));
    shades.count = shaded;
    shades.visible = shaded > 0;
    shades.instanceMatrix.needsUpdate = true;
    if (this.caps) {
      this.caps.count = capped;
      this.caps.visible = capped > 0;
      this.caps.instanceMatrix.needsUpdate = true;
    }
    helmets.count = helmeted;
    helmets.visible = helmeted > 0;
    helmets.instanceMatrix.needsUpdate = true;
    if (helmets.instanceColor) helmets.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    for (const { batches } of this.troupes.values()) for (const batch of batches) batch.dispose();
    this.troupes.clear();
    for (const mesh of [this.shades, this.helmets, ...(this.caps ? [this.caps] : [])]) {
      mesh.geometry.dispose();
      const material = mesh.material as THREE.MeshBasicMaterial;
      material.map?.dispose();
      material.dispose();
      mesh.dispose();
    }
  }

  /** Whose figure somebody is, once it has arrived. */
  private troupeOf(seed: number): Troupe | null {
    const id = this.cast[Math.floor(((seed * 7919.31) % 1) * this.cast.length)];
    return id === undefined ? null : this.troupe(id);
  }

  private troupe(id: string): Troupe | null {
    let troupe = this.troupes.get(id);
    if (!troupe) {
      const figure = this.people.get(id);
      if (!figure) return null;
      const near = new FigureBatch(figure.near, figure.sheet, this.size);
      const far = new FigureBatch(figure.far, figure.sheet, this.size, { shadows: this.tier.farShadows });
      troupe = { figure, batches: [near, far], counts: [0, 0], worn: [[], []] };
      this.troupes.set(id, troupe);
      this.mesh.add(near.mesh, far.mesh);
    }
    return troupe;
  }

  private makeCaps(head: Figure['head']): THREE.InstancedMesh {
    const caps = new THREE.InstancedMesh(policeCap(head), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), POLICE);
    caps.frustumCulled = false;
    caps.castShadow = true;
    this.mesh.add(caps);
    return caps;
  }

  /** 0 for the full cut, 1 for the light one. */
  private cut(id: number, awayM: number, seen: Set<number>): 0 | 1 {
    seen.add(id);
    const near = awayM < this.tier.nearM + (this.close.has(id) ? LOD_SLACK_M : -LOD_SLACK_M);
    if (near) this.close.add(id);
    else this.close.delete(id);
    return near ? 0 : 1;
  }

  private slot(troupe: Troupe, lod: 0 | 1, id: number, seed: number, hat: 'helmet' | 'cap' | null = null): number {
    const slot = troupe.counts[lod];
    if (slot >= troupe.batches[lod].size) return -1;
    troupe.counts[lod] = slot + 1;
    if (troupe.worn[lod][slot] !== id) {
      troupe.worn[lod][slot] = id;
      const { head } = troupe.figure;
      const dyes = dyesOf(seed, troupe.figure);
      troupe.batches[lod].dress(slot, hat === 'cap' ? { ...dyes, ...UNIFORM, hatM: head.topM - 0.07, hatAtM: (head.frontM + head.backM) / 2 } : { ...dyes, hatM: hat ? 0.01 : 0 });
    }
    return slot;
  }
}

const IDENTITY = new THREE.Quaternion();
const UNIFORM = { top: '#1c2745', bottom: '#161d30', trim: '#e8e6df', shoes: '#24242a', style: STYLE.police } as const;

const pick = (list: readonly string[], seed: number, salt: number): string => list[Math.floor(((seed * salt) % 1) * list.length)]!;

function dyesOf(seed: number, { dress }: Figure): Dyes {
  const top = TOPS[dress?.top ?? 'tee'] ?? TOPS.tee!;
  const bottom = BOTTOMS[dress?.bottom ?? 'jeans'] ?? BOTTOMS.jeans!;
  const hair = HAIRS[dress?.hair ?? 'any'] ?? HAIRS.any!;
  return { top: pick(top, seed, 91.7), bottom: pick(bottom, seed, 57.3), trim: pick(SHIRTS, seed, 47.1), hair: pick(hair, seed, 71.9), skin: pick(SKINS, seed, 33.1) };
}

/** Height and girth, as shares of the figure they are cut from. */
function buildOf(seed: number): { tall: number; wide: number } {
  return { tall: 0.965 + ((seed * 13.7) % 1) * 0.07, wide: 0.96 + ((seed * 31.9) % 1) * 0.09 };
}
