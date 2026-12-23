/**
 * The modelled people: MakeHuman figures (CC0, see assets/CREDITS.md) built by scripts/build-people.mjs. Each file is
 * read once, on demand, and shared by everybody who looks like that.
 */
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Skeleton, type BoneRest } from './rig';

const FILES = import.meta.glob<string>('./assets/people/*.glb', { query: '?url', import: 'default', eager: true });

/** The passers-by there are to choose from, and the player's outfits. */
export const CAST = Object.keys(FILES)
  .map((file) => /(ped-\w+)\.glb$/.exec(file)?.[1])
  .filter((id): id is string => id !== undefined)
  .sort();

type Point = readonly [number, number, number];

interface Hand {
  wrist: Point;
  index: Point;
  pinky: Point;
  middle: Point;
  middleTip: Point;
}

/** What the build script measured on the figure, metres from the ground between its feet. */
interface Measured {
  bones: BoneRest[];
  heightM: number;
  head: { topM: number; halfWidthM: number; backM: number; frontM: number; eyes: Point; eyeGapM: number };
  hands: { l: Hand; r: Hand };
  woman: boolean;
  dress: { top: string; bottom: string; hair: string } | null;
}

export interface Figure extends Omit<Measured, 'bones'> {
  id: string;
  skeleton: Skeleton;
  /** For close by, and for across the street. */
  near: THREE.BufferGeometry;
  far: THREE.BufferGeometry;
  sheet: THREE.Texture;
}

/** A point of a figure as the build script wrote it down. */
export const pointOf = ([x, y, z]: Point): THREE.Vector3 => new THREE.Vector3(x, y, z);

/**
 * Everybody's figures for one scene. They live as long as the scene does: `dispose` frees them.
 */
export class People {
  private readonly loading = new Map<string, Promise<Figure>>();
  private readonly loaded = new Map<string, Figure>();
  private loader: GLTFLoader | null = null;
  private gone = false;

  /** `sheetPx` caps the side of a figure's texture: phones carry half the pixels. */
  constructor(private readonly sheetPx = 1024) {}

  /** The figure if it has arrived, and otherwise nothing: it is asked for and will be there some frames from now. */
  get(id: string): Figure | undefined {
    const figure = this.loaded.get(id);
    if (!figure) void this.load(id);
    return figure;
  }

  load(id: string): Promise<Figure> {
    let figure = this.loading.get(id);
    if (!figure) {
      figure = this.read(id);
      this.loading.set(id, figure);
      // A figure that cannot be had is simply not there; whoever wanted it goes on showing what they showed.
      figure.catch(() => undefined);
    }
    return figure;
  }

  dispose(): void {
    this.gone = true;
    for (const figure of this.loaded.values()) release(figure);
    this.loaded.clear();
    this.loading.clear();
  }

  private async read(id: string): Promise<Figure> {
    const url = FILES[`./assets/people/${id}.glb`];
    if (!url) throw new Error(`No such figure: ${id}`);
    // Outside a browser there is nothing to draw them with: they never arrive.
    if (typeof createImageBitmap !== 'function') return new Promise<Figure>(() => undefined);
    this.loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const gltf = await this.loader.loadAsync(url);
    const measured = gltf.scene.userData as Measured;
    gltf.scene.updateMatrixWorld(true);
    let near: THREE.BufferGeometry | null = null;
    let far: THREE.BufferGeometry | null = null;
    let painted: THREE.Texture | null = null;
    gltf.scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mesh = node as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
      const geometry = unpacked(mesh.geometry, mesh.matrixWorld);
      if (mesh.name === 'far') far = geometry;
      else near = geometry;
      painted ??= mesh.material.map;
      mesh.material.dispose();
    });
    if (!near || !painted) throw new Error(`Figure ${id} has no body`);
    const figure: Figure = { ...measured, id, skeleton: new Skeleton(measured.bones), near, far: far ?? near, sheet: await this.sized(painted) };
    if (this.gone) release(figure);
    else this.loaded.set(id, figure);
    return figure;
  }

  private async sized(texture: THREE.Texture): Promise<THREE.Texture> {
    const image = texture.image as ImageBitmap;
    if (image.width > this.sheetPx) {
      texture.image = await createImageBitmap(image, { resizeWidth: this.sheetPx, resizeHeight: this.sheetPx, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      image.close();
    }
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  }
}

function release({ near, far, sheet }: Figure): void {
  near.dispose();
  far.dispose();
  (sheet.image as ImageBitmap | undefined)?.close();
  sheet.dispose();
}

/** Positions are stored as whole numbers in a box; the skinning wants them in metres. */
function unpacked(geometry: THREE.BufferGeometry, placed: THREE.Matrix4): THREE.BufferGeometry {
  const packed = geometry.getAttribute('position');
  const metres = new Float32Array(packed.count * 3);
  const point = new THREE.Vector3();
  for (let i = 0; i < packed.count; i += 1) point.fromBufferAttribute(packed, i).applyMatrix4(placed).toArray(metres, i * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(metres, 3));
  const region = geometry.getAttribute('_region');
  geometry.setAttribute('region', region);
  geometry.deleteAttribute('_region');
  geometry.computeBoundingSphere();
  return geometry;
}
