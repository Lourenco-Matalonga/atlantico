/**
 * Builds the people of Porto from MakeHuman's CC0 base mesh, clothes, hair and skins: the player, one file for the
 * body and one per outfit, and the passers-by, each a whole dressed figure at two levels of detail with one texture.
 *
 * Run by hand when the cast changes: `node scripts/build-people.mjs <downloads>`, where <downloads> holds
 *   mpfb2/   a checkout of https://github.com/makehumancommunity/mpfb2 (base mesh, macro targets, game rig)
 *   assets/  the unpacked http://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip
 * Sources, authors and licences: src/games/porto/assets/CREDITS.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import { writeGlb } from './people/glb.mjs';
import { BONE_NAMES, BONE_PARENTS, GRIP, Kit, REGION } from './people/human.mjs';
import { bounds, clip, compact, components, filterTriangles, merge, simplify, vertexCount, withNormals } from './people/mesh.mjs';
import { normalWebp, packSheet, sampler, toWebp } from './people/texture.mjs';

const SOURCE = process.argv[2];
if (!SOURCE) throw new Error('usage: node scripts/build-people.mjs <downloads> [only]');
const ONLY = process.argv[3] ?? null;
const OUT = new URL('../src/games/porto/assets/people/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

const kit = new Kit(SOURCE);
const asset = (kind, name, file = name) => path.join(kit.assets, kind, name, `${file}.mhclo`);
const skinOf = (name) => {
  const dir = path.join(kit.assets, 'skins', name);
  return { diffuse: path.join(dir, fs.readdirSync(dir).find((f) => /_diffuse\d*\.png$/.test(f))), normal: null, ao: null };
};
const eyeColour = (name) => ({ diffuse: path.join(kit.assets, 'eyes/materials', `${name}_eye.png`), normal: null, ao: null });

// ------------------------------------------------------------------------------------ dressing

/** Which part of a suit each of its pieces is: by where it hangs, unless the suit says otherwise. */
function sortSuit(part, human, rules = {}) {
  const waist = human.joint('pelvis')[1] + (rules.waistUp ?? 0.06);
  const pieces = components(part);
  const infos = pieces.map((triangles, k) => {
    let [low, high, sum, n] = [Infinity, -Infinity, 0, 0];
    for (const t of triangles) {
      for (let c = 0; c < 3; c += 1) {
        const y = part.position[part.index[t * 3 + c] * 3 + 1];
        low = Math.min(low, y);
        high = Math.max(high, y);
        sum += y;
        n += 1;
      }
    }
    return { k, low, high, mid: sum / n, triangles: triangles.length };
  });
  pieces.forEach((triangles, k) => {
    const info = infos[k];
    const region = rules.piece?.(info, waist, infos) ?? (info.mid > waist ? REGION.top : REGION.bottom);
    const { low, high } = info;
    if (process.env.PEOPLE_DEBUG) console.log(`  ${part.name} piece ${k}: ${triangles.length} tris, y ${low.toFixed(2)}..${high.toFixed(2)} → ${Object.keys(REGION).find((key) => REGION[key] === region)}`);
    for (const t of triangles) for (let c = 0; c < 3; c += 1) part.region[part.index[t * 3 + c]] = region;
  });
  return part;
}

/**
 * Suits sewn into one piece are told apart by their pattern pieces instead: each island of the painting is top or
 * bottom by where it hangs, and what is painted white (a shirt front, cuffs) keeps its own colours.
 */
async function sortIslands(part, human, { whites = false } = {}) {
  const waist = human.joint('pelvis')[1] + 0.06;
  const colour = await sampler(part.texture.diffuse);
  const own = Array.from({ length: vertexCount(part) }, (_, i) => i);
  for (const triangles of components(part, own)) {
    let [sum, light, n] = [0, 0, 0];
    for (const t of triangles) {
      for (let c = 0; c < 3; c += 1) {
        const v = part.index[t * 3 + c];
        const [r, g, b] = colour(part.uv[v * 2], part.uv[v * 2 + 1]);
        sum += part.position[v * 3 + 1];
        light += 0.2126 * r + 0.7152 * g + 0.0722 * b;
        n += 1;
      }
    }
    const region = whites && light / n > 110 ? REGION.fixed : whites ? null : sum / n > waist ? REGION.top : REGION.bottom;
    if (process.env.PEOPLE_DEBUG) console.log(`  ${part.name} island: ${triangles.length} tris, mid ${(sum / n).toFixed(2)}, light ${(light / n).toFixed(0)} → ${region}`);
    if (region === null) continue;
    for (const t of triangles) for (let c = 0; c < 3; c += 1) part.region[part.index[t * 3 + c]] = region;
  }
  return part;
}

/** Trousers cut off above the knee and let out a little: shorts. */
function shorten(part, human, cutM) {
  const knee = human.joint('calf_l')[1];
  const hip = human.joint('thigh_l')[1];
  const at = knee + cutM;
  const cut = clip(part, (x, y) => (y >= hip + 0.03 ? 1 : y - at));
  // Loose round the thigh, not skin-tight.
  for (let i = 0; i < cut.position.length; i += 3) {
    const y = cut.position[i + 1];
    if (cut.region[i / 3] !== REGION.bottom || y > hip - 0.02) continue;
    const side = cut.position[i] >= 0 ? 'l' : 'r';
    const [top, bottom] = [human.joint(`thigh_${side}`), human.joint(`calf_${side}`)];
    const t = (top[1] - y) / (top[1] - bottom[1]);
    const axis = [top[0] + (bottom[0] - top[0]) * t, top[2] + (bottom[2] - top[2]) * t];
    const out = 1 + 0.16 * Math.min(1, (hip - 0.02 - y) / 0.12);
    cut.position[i] = axis[0] + (cut.position[i] - axis[0]) * out;
    cut.position[i + 2] = axis[1] + (cut.position[i + 2] - axis[1]) * out;
  }
  return cut;
}

/** Everything the game needs to pose and equip the figure. */
function describe(human, floorM, parts) {
  // The parts already stand on the ground; the joints are still measured from the middle of the body.
  const lift = ([x, y, z]) => [round(x), round(y - floorM), round(z)];
  const box = bounds(merge(parts));
  const headBone = BONE_NAMES.indexOf('head');
  let headTop = -Infinity;
  let headHalf = 0;
  let headBack = 0;
  let headFront = 0;
  for (const part of parts) {
    if (part.name !== 'body') continue;
    for (let i = 0; i < vertexCount(part); i += 1) {
      if (part.joints[i * 4] !== headBone || part.weights[i * 4] < 0.9) continue;
      headTop = Math.max(headTop, part.position[i * 3 + 1]);
      headHalf = Math.max(headHalf, Math.abs(part.position[i * 3]));
      headBack = Math.min(headBack, part.position[i * 3 + 2]);
      headFront = Math.max(headFront, part.position[i * 3 + 2]);
    }
  }
  const hand = (side) => ({
    wrist: lift(human.joint(`hand_${side}`)),
    index: lift(human.joint(`index_01_${side}`)),
    pinky: lift(human.joint(`pinky_01_${side}`)),
    middle: lift(human.joint(`middle_01_${side}`)),
    middleTip: lift(human.joint(`middle_03_${side}`, 'tail')),
  });
  return {
    bones: BONE_NAMES.map((name) => ({ name, parent: BONE_NAMES.indexOf(BONE_PARENTS[name] ?? ''), head: lift(human.joint(name)), tail: lift(human.joint(name, 'tail')) })),
    heightM: round(box.max[1]),
    head: { topM: round(headTop), halfWidthM: round(headHalf), backM: round(headBack), frontM: round(headFront), eyes: lift(human.groupCentre('helper-l-eye')).map((x, k) => (k === 0 ? 0 : x)), eyeGapM: round(human.groupCentre('helper-l-eye')[0]) },
    hands: { l: hand('l'), r: hand('r') },
    ballM: lift(human.joint('ball_l')),
  };
}
const round = (x) => Math.round(x * 10000) / 10000;

/** Stand everything on the ground: the lowest sole at zero. */
function ground(parts) {
  const floor = Math.min(...parts.map((part) => bounds(part).min[1]));
  for (const part of parts) for (let i = 1; i < part.position.length; i += 3) part.position[i] -= floor;
  return floor;
}

// ------------------------------------------------------------------------------------ passers-by

const SHEET = 1024;
/** Where each kind of part goes on a passer-by's sheet. */
const CELLS = {
  suit: { x: 0, y: 0, w: 608, h: 608 },
  head: { x: 608, y: 0, w: 416, h: 416 },
  hair: { x: 608, y: 416, w: 416, h: 320 },
  limbs: { x: 0, y: 608, w: 352, h: 416 },
  shoes: { x: 352, y: 608, w: 256, h: 256 },
  eyes: { x: 352, y: 864, w: 96, h: 96 },
  brows: { x: 448, y: 864, w: 160, h: 96 },
  hat: { x: 608, y: 736, w: 288, h: 288 },
};

/**
 * The passers-by. `dress` tells the game which dyes suit the clothes; `plain` names the cloth that had a print on it.
 * Ages run 0.5 = twenty-five to 1 = ninety, as MakeHuman counts them.
 */
const CAST = [
  { id: 'm1', macro: { gender: 1, age: 0.5, muscle: 0.55, weight: 0.5 }, skin: 'young_caucasian_male', suit: 'male_casualsuit04', plain: true, shoes: 'shoes05', hair: 'short02', brows: 'eyebrow001', eyes: 'brown', dress: { top: 'tee', bottom: 'jeans', hair: 'dark' } },
  { id: 'm2', macro: { gender: 1, age: 0.68, muscle: 0.45, weight: 0.66 }, skin: 'middleage_caucasian_male', suit: 'male_casualsuit05', shoes: 'shoes01', hair: 'short04', brows: 'eyebrow003', eyes: 'brown', dress: { top: 'jacket', bottom: 'jeans', hair: 'dark' } },
  { id: 'm3', macro: { gender: 1, age: 0.9, muscle: 0.35, weight: 0.62, height: 0.42 }, skin: 'old_caucasian_male', suit: 'male_casualsuit01', shoes: 'shoes04', hair: 'short01', brows: 'eyebrow005', eyes: 'grey', dress: { top: 'shirt', bottom: 'trousers', hair: 'grey' } },
  { id: 'm4', macro: { gender: 1, age: 0.5, muscle: 0.62, weight: 0.45, height: 0.5, race: { african: 1 } }, skin: 'young_african_male', suit: 'male_casualsuit02', plain: true, shoes: 'shoes06', hair: 'afro01', brows: 'eyebrow002', eyes: 'brown', dress: { top: 'tee', bottom: 'jeans', hair: 'black' } },
  { id: 'm5', macro: { gender: 1, age: 0.62, muscle: 0.5, weight: 0.56 }, skin: 'middleage_caucasian_male', suit: 'male_elegantsuit01', shoes: 'shoes04', hair: 'short03', brows: 'eyebrow004', eyes: 'brown', dress: { top: 'suit', bottom: 'suit', hair: 'dark' } },
  { id: 'm6', macro: { gender: 1, age: 0.5, muscle: 0.45, weight: 0.42, height: 0.45, race: { asian: 1 } }, skin: 'young_asian_male', suit: 'male_casualsuit03', shoes: 'shoes02', hair: 'short02', brows: 'eyebrow001', eyes: 'brown', dress: { top: 'shirt', bottom: 'jeans', hair: 'black' } },
  { id: 'f1', macro: { gender: 0, age: 0.5, muscle: 0.45, weight: 0.45 }, skin: 'young_caucasian_female', suit: 'female_casualsuit01', plain: true, shoes: 'shoes05', hair: 'long01', brows: 'eyebrow006', eyes: 'green', dress: { top: 'tee', bottom: 'jeans', hair: 'any' } },
  { id: 'f2', macro: { gender: 0, age: 0.66, muscle: 0.4, weight: 0.6 }, skin: 'middleage_caucasian_female', suit: 'female_elegantsuit01', shoes: 'shoes04', hair: 'bob01', brows: 'eyebrow007', eyes: 'brown', dress: { top: 'shirt', bottom: 'skirt', hair: 'any' } },
  { id: 'f3', macro: { gender: 0, age: 0.5, muscle: 0.6, weight: 0.42, height: 0.55, race: { african: 1 } }, skin: 'young_african_female', suit: 'female_sportsuit01', shoes: 'shoes06', hair: 'braid01', brows: 'eyebrow008', eyes: 'brown', dress: { top: 'tee', bottom: 'leggings', hair: 'black' } },
  { id: 'f4', macro: { gender: 0, age: 0.92, muscle: 0.3, weight: 0.64, height: 0.38 }, skin: 'old_caucasian_female', suit: 'female_elegantsuit01', shoes: 'shoes01', hair: 'bob02', brows: 'eyebrow009', eyes: 'grey', dress: { top: 'shirt', bottom: 'skirt', hair: 'grey' } },
  { id: 'f5', macro: { gender: 0, age: 0.5, muscle: 0.45, weight: 0.4, height: 0.52, race: { asian: 1 } }, skin: 'young_asian_female', suit: 'female_casualsuit02', plain: true, shoes: 'shoes05', hair: 'ponytail01', brows: 'eyebrow006', eyes: 'brown', dress: { top: 'tee', bottom: 'shorts', hair: 'black' } },
  { id: 'f6', macro: { gender: 0, age: 0.64, muscle: 0.45, weight: 0.52 }, skin: 'middleage_caucasian_female', suit: 'male_casualsuit03', shoes: 'shoes02', hair: 'bob02', brows: 'eyebrow007', eyes: 'bluegreen', dress: { top: 'shirt', bottom: 'jeans', hair: 'any' } },
];

/** The player, once for each outfit in the wardrobe. `shorts` is how far above the knee the trousers are cut. */
const HERO = { gender: 1, age: 0.5, muscle: 0.62, weight: 0.5, height: 0.52 };
const HERO_LOOKS = { skin: 'young_caucasian_male', hair: 'short02', brows: 'eyebrow001', eyes: 'brown' };
const WARDROBE = [
  { id: 'ribeira', suit: 'male_casualsuit05', shoes: 'shoes05' },
  { id: 'heist', suit: 'male_elegantsuit01', shoes: 'shoes04', tie: [224, 176, 74] },
  { id: 'porto-kit', suit: 'male_casualsuit04', plain: true, shorts: 0.13, shoes: 'shoes05' },
  { id: 'surfer', suit: 'male_casualsuit02', plain: true, shorts: 0.06, shoes: 'shoes05' },
  { id: 'biker', suit: 'male_casualsuit05', shoes: 'shoes03' },
  { id: 'neon', suit: 'male_casualsuit02', plain: true, shoes: 'shoes05' },
];

/** What a suit's pieces are, where it is not simply "above the waist is the top". */
const RULES = {
  // A jacket open over a shirt: the shirt is the piece that does not reach the wrists.
  male_casualsuit05: { piece: ({ k, mid }, waist, all) => (mid < waist ? REGION.bottom : k === innerOf(all, waist) ? REGION.trim : REGION.top) },
};
const above = (all, waist) => all.filter(({ mid }) => mid >= waist).sort((a, b) => b.triangles - a.triangles);
const innerOf = (all, waist) => above(all, waist)[1]?.k;

async function buildFigure(spec, { file, near, far, quality }) {
  const human = kit.human(spec.macro);
  let suit = sortSuit(human.wear(asset('clothes', spec.suit), { region: REGION.top }), human, RULES[spec.suit]);
  if (spec.suit === 'male_casualsuit01') await sortIslands(suit, human);
  if (spec.suit === 'male_elegantsuit01') await sortIslands(suit, human, { whites: true });
  if (spec.shorts !== undefined) {
    const cut = human.joint('calf_l')[1] + spec.shorts;
    suit = shorten(suit, human, spec.shorts);
    // The legs the trousers used to hide are bare now.
    human.uncover((x, y) => y < cut + 0.025);
  }
  const shoes = socked(human.wear(asset('clothes', spec.shoes), { region: REGION.shoes }), human, spec.shorts === undefined && !['skirt', 'shorts'].includes(spec.dress?.bottom));
  const hair = human.wear(asset('hair', spec.hair), { region: REGION.hair });
  const brows = human.wear(asset('eyebrows', spec.brows), { region: REGION.brows });
  const eyes = human.wear(asset('eyes', 'low-poly'), { region: REGION.fixed, texture: eyeColour(spec.eyes), name: 'eyes' });
  const body = human.body({ texture: skinOf(spec.skin) });
  const headBones = new Set([BONE_NAMES.indexOf('head'), BONE_NAMES.indexOf('neck_01')]);
  const isHead = (part, v) => headBones.has(part.joints[v * 4]);
  const head = filterTriangles(body, (a, b, c) => isHead(body, a) && isHead(body, b) && isHead(body, c));
  const limbs = filterTriangles(body, (a, b, c) => !(isHead(body, a) && isHead(body, b) && isHead(body, c)));
  head.name = limbs.name = 'body';
  const parts = [suit, shoes, hair, brows, eyes, head, limbs];
  const floor = ground(parts);
  const { pixels } = await packSheet(SHEET, [
    { ...CELLS.suit, parts: [suit], plain: spec.plain ? [REGION.top] : null, retint: spec.tie ? { region: REGION.fixed, from: ([r, g, b]) => b > r * 1.12 && b > g * 1.05, to: spec.tie } : null },
    { ...CELLS.head, parts: [head], islands: true },
    { ...CELLS.limbs, parts: [limbs], islands: true },
    { ...CELLS.hair, parts: [hair] },
    { ...CELLS.shoes, parts: [shoes] },
    { ...CELLS.eyes, parts: [eyes] },
    { ...CELLS.brows, parts: [brows] },
  ]);
  // Eyes and brows are a few small triangles that make the face: they are kept as they are while the rest is thinned.
  const fine = [eyes, brows].map(withNormals);
  const whole = withNormals(merge([suit, shoes, hair, head, limbs].map(withNormals), spec.id));
  const count = (list) => list.reduce((sum, part) => sum + part.index.length / 3, 0);
  const meshes = [{ name: 'near', part: merge([await simplify(whole, near - count(fine), 0.01), ...fine], 'near'), material: 'sheet' }];
  if (far) meshes.push({ name: 'far', part: merge([await simplify(whole, far - count([fine[0]]), 0.05), fine[0]], 'far'), material: 'sheet' });
  if (process.env.PEOPLE_DEBUG) console.log(`  eyes ${count([fine[0]])} tris, brows ${count([fine[1]])} tris`);
  const extras = { ...describe(human, floor, parts), woman: spec.macro.gender < 0.5, dress: spec.dress ?? null };
  const out = path.join(OUT, file);
  await writeGlb(out, meshes, { sheet: { map: await toWebp(pixels, SHEET, { quality }), cutout: true } }, extras);
  console.log(`${file}: ${whole.index.length / 3 + count(fine)} → ${meshes.map(({ part }) => part.index.length / 3).join(' / ')} triangles, ${extras.heightM} m, ${(fs.statSync(out).size / 1024).toFixed(0)} kB`);
  if (process.env.PEOPLE_DEBUG) fs.writeFileSync(path.join(process.env.PEOPLE_DEBUG, `${path.basename(file, '.glb')}.png`), await (await import('sharp')).default(pixels, { raw: { width: SHEET, height: SHEET, channels: 4 } }).png().toBuffer());
}

/** Shoes come with their socks on. Under long trousers the socks are drawn in round the shin, so that they stay inside the cloth. */
function socked(part, human, tucked) {
  if (!tucked) return part;
  const ankle = human.joint('foot_l')[1];
  const ease = (t) => Math.min(1, Math.max(0, t));
  for (const triangles of components(part)) {
    const own = new Set();
    let high = -Infinity;
    for (const t of triangles) {
      for (let c = 0; c < 3; c += 1) {
        const v = part.index[t * 3 + c];
        own.add(v);
        high = Math.max(high, part.position[v * 3 + 1]);
      }
    }
    if (high - ankle < 0.1) continue;
    for (const v of own) {
      const [x, y, z] = [part.position[v * 3], part.position[v * 3 + 1], part.position[v * 3 + 2]];
      const side = x >= 0 ? 'l' : 'r';
      const [top, bottom] = [human.joint(`calf_${side}`), human.joint(`foot_${side}`)];
      const t = (y - bottom[1]) / (top[1] - bottom[1]);
      const axis = [bottom[0] + (top[0] - bottom[0]) * t, bottom[2] + (top[2] - bottom[2]) * t];
      const k = 1 - 0.24 * ease((y - ankle - 0.015) / 0.04);
      part.position[v * 3] = axis[0] + (x - axis[0]) * k;
      part.position[v * 3 + 2] = axis[1] + (z - axis[1]) * k;
    }
  }
  return part;
}

const wanted = (id) => !ONLY || ONLY === id;
for (const spec of CAST) if (wanted(spec.id)) await buildFigure(spec, { file: `ped-${spec.id}.glb`, near: 6000, far: 1400, quality: 78 });
for (const look of WARDROBE) if (wanted(look.id)) await buildFigure({ ...HERO_LOOKS, ...look, macro: HERO }, { file: `player-${look.id}.glb`, near: 11000, far: 0, quality: 84 });
void [GRIP, normalWebp, compact];
