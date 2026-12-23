/** Writes parts to a compact .glb: quantised, meshopt-compressed, WebP textures, skin weights but no glTF skin. */
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

/**
 * @param meshes `{ name, part, material }`; `part.morphs` become morph targets
 * @param materials by name: `{ map, normalMap }` as WebP bytes
 * @param extras what the game needs to know about the figure, stored on the scene
 */
export async function writeGlb(file, meshes, materials, extras) {
  await MeshoptEncoder.ready;
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('people').setExtras(extras);
  const built = new Map();
  const materialOf = (name) => {
    if (built.has(name)) return built.get(name);
    const spec = materials[name];
    const material = doc.createMaterial(name).setRoughnessFactor(1).setMetallicFactor(0);
    if (spec.map) material.setBaseColorTexture(doc.createTexture(`${name}-colour`).setImage(spec.map).setMimeType('image/webp'));
    if (spec.normalMap) material.setNormalTexture(doc.createTexture(`${name}-normal`).setImage(spec.normalMap).setMimeType('image/webp'));
    if (spec.cutout) material.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true);
    built.set(name, material);
    return material;
  };
  for (const { name, part, material } of meshes) {
    const accessor = (array, type) => doc.createAccessor().setArray(array).setType(type).setBuffer(buffer);
    const uv = part.uv.map((x) => Math.min(1, Math.max(0, x)));
    const primitive = doc
      .createPrimitive()
      .setIndices(accessor(part.index, 'SCALAR'))
      .setAttribute('POSITION', accessor(part.position, 'VEC3'))
      .setAttribute('NORMAL', accessor(part.normal, 'VEC3'))
      .setAttribute('TEXCOORD_0', accessor(uv, 'VEC2'))
      .setAttribute('JOINTS_0', accessor(part.joints, 'VEC4'))
      .setAttribute('WEIGHTS_0', accessor(part.weights, 'VEC4'))
      .setAttribute('_REGION', accessor(part.region, 'SCALAR'))
      .setMaterial(materialOf(material));
    if (part.hide) primitive.setAttribute('_HIDE', accessor(part.hide, 'SCALAR'));
    const mesh = doc.createMesh(name).addPrimitive(primitive);
    const names = Object.keys(part.morphs ?? {});
    for (const morph of names) primitive.addTarget(doc.createPrimitiveTarget(morph).setAttribute('POSITION', accessor(part.morphs[morph], 'VEC3')));
    if (names.length > 0) mesh.setExtras({ targetNames: names }).setWeights(names.map(() => 0));
    scene.addChild(doc.createNode(name).setMesh(mesh));
  }
  doc.createExtension(EXTTextureWebP).setRequired(true);
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8 }));
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  await io.write(file, doc);
}
