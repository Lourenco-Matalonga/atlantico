/** Built city data in, three.js objects out: a handful of merged meshes and instanced props per piece, freed as one. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shortShadowsOnly } from './atmosphere';
import type { BlockData, ChunkData } from './chunkBuilder';
import type { MeshData } from './meshSink';
import type { CityMaterials } from './pbrMaterials';
import type { SignSheet } from './signPainter';
import { aspectFor, type SignalJunction } from './signals';
import { CLUTTER, CLUTTER_ROW } from './streetFurniture';
import { LAMP_HEADS, LENS_COLORS, SIGNAL_LENSES, type PropKit } from './streetProps';

/** What cafés shade their tables with: cream, Port red, bottle green, navy, mustard. */
const PARASOLS = ['#efe6d2', '#9c2f2b', '#2f5a45', '#2a3d5c', '#d9a441'].map((color) => new THREE.Color(color));

export interface CityPiece {
  group: THREE.Group;
  /** Switch the traffic lights to what they show now. */
  tick(timeS: number): void;
  dispose(): void;
}

function geometryOf(data: MeshData, names: Readonly<Record<string, string>> = {}): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(data.normal, 4, true));
  for (const [name, { array, size }] of Object.entries(data.attributes)) {
    // Colours are fractions; façade codes and cells are whole numbers.
    const fraction = name === 'color' || name === 'tint';
    geometry.setAttribute(names[name] ?? name, new THREE.BufferAttribute(array, size, fraction));
  }
  geometry.setIndex(new THREE.BufferAttribute(data.position.length / 3 > 65_535 ? data.index : new Uint16Array(data.index), 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** The models a chunk's clutter is baked from. */
export type ClutterModels = Pick<PropKit, 'bollard' | 'litterBin' | 'pillarBox' | 'cafeTable' | 'parasol' | 'laundry'>;

/**
 * Everything small that stands on a chunk's pavements, baked into one geometry for each finish: stone, cane and cloth
 * in one, cast iron in the other. Two draw calls, whether the chunk has three bollards or a square full of café tables.
 */
export function clutterGeometry(clutter: Float32Array, models: ClutterModels): { matte: THREE.BufferGeometry | null; metal: THREE.BufferGeometry | null } {
  const parts: { matte: THREE.BufferGeometry[]; metal: THREE.BufferGeometry[] } = { matte: [], metal: [] };
  const dummy = new THREE.Object3D();
  const add = (finish: 'matte' | 'metal', model: THREE.BufferGeometry, dye: THREE.Color | null = null): void => {
    const part = model.clone().applyMatrix4(dummy.matrix);
    if (dye) {
      const color = part.getAttribute('color');
      for (let i = 0; i < color.count; i += 1) color.setXYZ(i, color.getX(i) * dye.r, color.getY(i) * dye.g, color.getZ(i) * dye.b);
    }
    parts[finish].push(part);
  };
  for (let row = 0; row < clutter.length; row += CLUTTER_ROW) {
    dummy.position.set(clutter[row]!, clutter[row + 1]!, clutter[row + 2]!);
    dummy.rotation.y = clutter[row + 3]!;
    dummy.updateMatrix();
    const [kind, tone] = [clutter[row + 4]!, clutter[row + 5]!];
    if (kind === CLUTTER.bollard) add('matte', models.bollard);
    else if (kind === CLUTTER.bin) add('metal', models.litterBin);
    else if (kind === CLUTTER.postbox) add('metal', models.pillarBox);
    else if (kind === CLUTTER.laundry) add('matte', models.laundry);
    else if (kind === CLUTTER.table) {
      add('matte', models.cafeTable);
      // Every café has its own colour of parasol.
      add('matte', models.parasol, PARASOLS[Math.floor(tone * PARASOLS.length) % PARASOLS.length]!);
    }
  }
  const fuse = (list: THREE.BufferGeometry[]): THREE.BufferGeometry | null => {
    if (list.length === 0) return null;
    const fused = mergeGeometries(list, false);
    for (const part of list) part.dispose();
    fused.computeBoundingSphere();
    return fused;
  };
  return { matte: fuse(parts.matte), metal: fuse(parts.metal) };
}

class Assembly implements CityPiece {
  readonly group = new THREE.Group();
  private readonly undo: (() => void)[] = [];
  private lenses: { mesh: THREE.InstancedMesh; heads: { junction: SignalJunction; heading: number; first: number }[]; shown: string } | null = null;

  mesh(data: MeshData | null, material: THREE.Material, { cast = false, receive = true }: { cast?: boolean; receive?: boolean } = {}): THREE.Mesh | null {
    if (!data) return null;
    const mesh = new THREE.Mesh(geometryOf(data), material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    this.place(mesh);
    this.undo.push(() => mesh.geometry.dispose());
    return mesh;
  }

  /** A geometry made for this piece alone. */
  solid(geometry: THREE.BufferGeometry | null, material: THREE.Material, cast: boolean): void {
    if (!geometry) return;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    // A bollard's shadow is lost in a house's a street away.
    if (cast) shortShadowsOnly(mesh);
    this.place(mesh);
    this.undo.push(() => geometry.dispose());
  }

  own(...things: { dispose(): void }[]): void {
    for (const thing of things) this.undo.push(() => thing.dispose());
  }

  /** `pose` sets one instance's position, turn and scale. */
  instances(geometry: THREE.BufferGeometry, material: THREE.Material, count: number, pose: (dummy: THREE.Object3D, i: number) => void, cast = true, receive = cast): THREE.InstancedMesh | null {
    if (count === 0) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      pose(dummy, i);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.computeBoundingSphere();
    this.place(mesh);
    this.undo.push(() => mesh.dispose());
    return mesh;
  }

  points(positions: Float32Array, material: THREE.Material): void {
    if (positions.length === 0) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.place(new THREE.Points(geometry, material));
    this.undo.push(() => geometry.dispose());
  }

  trafficLights(kit: PropKit, signals: Float32Array, junctions: readonly SignalJunction[]): void {
    const count = signals.length / 7;
    const at = (i: number, k: number): number => signals[i * 7 + k]!;
    const stand = (dummy: THREE.Object3D, i: number): void => {
      dummy.position.set(at(i, 0), at(i, 1), at(i, 2));
      dummy.rotation.y = at(i, 3);
    };
    this.instances(kit.signalPole, kit.metal, count, stand);
    const armed = Array.from({ length: count }, (_, i) => i).filter((i) => at(i, 4) > 0);
    this.instances(kit.signalMast, kit.metal, armed.length, (dummy, k) => stand(dummy, armed[k]!));
    this.instances(kit.signalArm, kit.metal, armed.length, (dummy, k) => {
      stand(dummy, armed[k]!);
      dummy.scale.x = at(armed[k]!, 4) + 0.3;
    });
    const heads = Array.from({ length: count }, (_, i) => ({ i, out: 0, ...SIGNAL_LENSES.pole }));
    const hanging = armed.map((i) => ({ i, out: at(i, 4), ...SIGNAL_LENSES.arm }));
    this.instances(kit.hangingHead, kit.metal, hanging.length, (dummy, k) => {
      stand(dummy, hanging[k]!.i);
      dummy.translateX(-hanging[k]!.out);
    });
    const all = [...heads, ...hanging];
    const mesh = this.instances(kit.lens, kit.lensLight, all.length * 3, (dummy, k) => {
      const { i, out, bottom, z } = all[Math.floor(k / 3)]!;
      stand(dummy, i);
      dummy.translateX(-out);
      dummy.translateZ(z);
      dummy.position.y += bottom + 0.2 + (k % 3) * 0.3;
    }, false);
    if (mesh) this.lenses = { mesh, heads: all.map(({ i }, k) => ({ junction: junctions[at(i, 6)]!, heading: at(i, 5), first: k * 3 })), shown: '' };
  }

  tick(timeS: number): void {
    const { lenses } = this;
    if (!lenses) return;
    const aspects = lenses.heads.map(({ junction, heading }) => aspectFor(junction, heading, timeS));
    const key = aspects.join();
    if (key === lenses.shown) return;
    lenses.shown = key;
    aspects.forEach((aspect, k) => {
      for (const [name, { on, off, slot }] of Object.entries(LENS_COLORS)) lenses.mesh.setColorAt(lenses.heads[k]!.first + slot, name === aspect ? on : off);
    });
    lenses.mesh.instanceColor!.needsUpdate = true;
  }

  dispose(): void {
    for (const undo of this.undo) undo();
    this.undo.length = 0;
    this.group.removeFromParent();
    this.group.clear();
  }

  private place(node: THREE.Object3D): void {
    node.matrixAutoUpdate = false;
    node.updateMatrix();
    this.group.add(node);
  }
}

/**
 * One street-level chunk. Everything is in metres from its tile's north-west corner.
 * @param lean on a phone the houses and trees throw the shadows; ledges, balconies and name plates only catch them
 */
export function assembleChunk(chunk: ChunkData & { sheet: SignSheet | null }, materials: CityMaterials, kit: PropKit, lean = false): CityPiece {
  const piece = new Assembly();
  const ground = materials.terrain(chunk.cover, chunk.coverSize, false);
  piece.own(ground.material, ground.texture);
  piece.mesh(chunk.terrain, ground.material);
  piece.mesh(chunk.surface, materials.surface);
  piece.mesh(chunk.paint, materials.paint);
  piece.mesh(chunk.ponds, materials.pond);
  piece.mesh(chunk.walls, materials.facade, { cast: true });
  piece.mesh(chunk.roofs, materials.roof, { cast: true });
  // Cornices and ledges shade the wall under them, not the street a block away.
  const ledges = piece.mesh(chunk.trim, materials.trim, { cast: !lean });
  if (ledges?.castShadow) shortShadowsOnly(ledges);

  if (chunk.sheet) {
    const texture = new THREE.Texture(chunk.sheet.image);
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.42, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    const { image } = chunk.sheet;
    piece.own(material, texture, { dispose: () => image.close() });
    piece.mesh(chunk.sheet.mesh, material);
  }

  const { balconies, trees, lamps, signals, posts } = chunk;
  const onWall = (dummy: THREE.Object3D, i: number): void => {
    dummy.position.set(balconies[i * 5]!, balconies[i * 5 + 1]!, balconies[i * 5 + 2]!);
    dummy.rotation.y = balconies[i * 5 + 3]!;
    dummy.scale.x = balconies[i * 5 + 4]!;
  };
  piece.instances(kit.balcony, kit.metal, balconies.length / 5, onWall, !lean, true);
  piece.instances(kit.balconyRailing, kit.wrought, balconies.length / 5, onWall, !lean, true);
  piece.instances(kit.namePost, kit.metal, posts.length / 4, (dummy, i) => {
    dummy.position.set(posts[i * 4]!, posts[i * 4 + 1]!, posts[i * 4 + 2]!);
    dummy.rotation.y = posts[i * 4 + 3]!;
  }, !lean, true);

  // A café's chairs and a street's bollards are one mesh to the picture, however many of them there are.
  const { matte, metal } = clutterGeometry(chunk.clutter, kit);
  piece.solid(matte, kit.matte, !lean);
  piece.solid(metal, kit.metal, !lean);

  kit.trees.forEach(({ trunk, crown }, species) => {
    const own: number[] = [];
    for (let i = 0; i < trees.length / 6; i += 1) if (trees[i * 6 + 5] === species) own.push(i * 6);
    const pose = (dummy: THREE.Object3D, k: number): void => {
      const at = own[k]!;
      dummy.position.set(trees[at]!, trees[at + 1]!, trees[at + 2]!);
      dummy.rotation.y = trees[at + 4]!;
      const tall = trees[at + 3]!;
      dummy.scale.set(tall * (0.9 + (at % 7) * 0.03), tall, tall * (0.9 + (at % 5) * 0.04));
    };
    piece.instances(trunk, kit.bark, own.length, pose);
    piece.instances(crown, kit.leaves[species]!, own.length, pose);
  });

  const count = lamps.length / 5;
  LAMP_HEADS.forEach(({ y, out }, model) => {
    const own = Array.from({ length: count }, (_, i) => i * 5).filter((at) => lamps[at + 4] === model);
    const pose = (dummy: THREE.Object3D, k: number): void => {
      const at = own[k]!;
      dummy.position.set(lamps[at]!, lamps[at + 1]!, lamps[at + 2]!);
      dummy.rotation.y = lamps[at + 3]!;
    };
    piece.instances(model === 0 ? kit.lanternPost : kit.avenuePost, kit.metal, own.length, pose);
    piece.instances(model === 0 ? kit.lanternGlass : kit.avenueGlass, kit.glow, own.length, pose, false);
    piece.instances(kit.pool, kit.poolLight, own.length, (dummy, k) => {
      pose(dummy, k);
      dummy.translateZ(model === 0 ? 0.6 : out);
      dummy.position.y += 0.05;
      dummy.scale.setScalar(model === 0 ? 11 : 17);
    }, false);
    piece.points(new Float32Array(own.flatMap((at) => {
      const yaw = lamps[at + 3]!;
      return [lamps[at]! + Math.sin(yaw) * out, lamps[at + 1]! + y, lamps[at + 2]! + Math.cos(yaw) * out];
    })), kit.haloLight);
  });
  piece.trafficLights(kit, signals, chunk.junctions);
  // Only houses and trees throw the long shadows; a lamp post's or a balcony's is lost in them.
  for (const node of piece.group.children) if (node instanceof THREE.InstancedMesh && node.castShadow && node.material !== kit.bark && !kit.leaves.includes(node.material as THREE.MeshStandardMaterial)) shortShadowsOnly(node);
  return piece;
}

/** A quarter of a tile on the skyline. */
export function assembleBlock(block: BlockData, materials: CityMaterials): CityPiece {
  const piece = new Assembly();
  const ground = materials.terrain(block.cover, block.coverSize, true);
  piece.own(ground.material, ground.texture);
  piece.mesh(block.terrain, ground.material, { receive: false });
  piece.mesh(block.walls, materials.skylineFacade, { receive: false });
  piece.mesh(block.roofs, materials.skylineRoof, { receive: false });
  return piece;
}
