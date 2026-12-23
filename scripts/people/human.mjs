/** One MakeHuman body: shaped by the macro sliders, rigged, with relaxed hands, and dressed part by part. */
import fs from 'node:fs';
import path from 'node:path';
import { applyTarget, fitMhclo, loadMhclo, loadMhmat, loadObj, loadRig, loadTarget, macroTargets, meanOf } from './mh.mjs';
import { makePart } from './mesh.mjs';

/** The bones the game poses. Fingers ride on the hand and toes on the foot. */
export const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'];
const PARENTS = { pelvis: null, spine_01: 'pelvis', spine_02: 'spine_01', spine_03: 'spine_02', neck_01: 'spine_03', head: 'neck_01', clavicle_l: 'spine_03', upperarm_l: 'clavicle_l', lowerarm_l: 'upperarm_l', hand_l: 'lowerarm_l', clavicle_r: 'spine_03', upperarm_r: 'clavicle_r', lowerarm_r: 'upperarm_r', hand_r: 'lowerarm_r', thigh_l: 'pelvis', calf_l: 'thigh_l', foot_l: 'calf_l', thigh_r: 'pelvis', calf_r: 'thigh_r', foot_r: 'calf_r' };

/** What each vertex is dyed as. */
export const REGION = { skin: 0, top: 1, bottom: 2, shoes: 3, hair: 4, fixed: 5, hands: 6, trim: 7, socks: 8, brows: 9 };

const FINGERS = ['index', 'middle', 'ring', 'pinky'];

export class Kit {
  /** @param source folder holding `mpfb2/` (base mesh, targets, rig) and `assets/` (the system asset pack) */
  constructor(source) {
    this.data = path.join(source, 'mpfb2/src/mpfb/data');
    this.assets = path.join(source, 'assets');
    this.base = loadObj(path.join(this.data, '3dobjs/base.obj'));
    this.groups = JSON.parse(fs.readFileSync(path.join(this.data, 'mesh_metadata/basemesh_vertex_groups.json'), 'utf8'));
    this.rig = loadRig(path.join(this.data, 'rigs/standard/rig.game_engine.json'), path.join(this.data, 'rigs/standard/weights.game_engine.json'), this.groups);
    this.targets = new Map();
    this.objs = new Map();
    const count = this.base.v.length / 3;
    /** Per body vertex: [bone name, weight] over the full rig. */
    this.fullSkin = Array.from({ length: count }, () => []);
    for (const [bone, list] of Object.entries(this.rig.weights)) for (const [v, w] of list) if (w > 0) this.fullSkin[v].push([bone, w]);
    /** The same, folded onto the bones the game poses, as [bone index, weight]. */
    this.skin = this.fullSkin.map((list) => {
      const sums = new Map();
      for (const [bone, w] of list) {
        const to = BONES.indexOf(foldBone(bone));
        sums.set(to, (sums.get(to) ?? 0) + w);
      }
      return normalised([...sums.entries()]);
    });
  }

  target(name) {
    if (!this.targets.has(name)) this.targets.set(name, loadTarget(path.join(this.data, 'targets/macrodetails', `${name}.target.gz`)));
    return this.targets.get(name);
  }

  obj(file) {
    if (!this.objs.has(file)) this.objs.set(file, loadObj(file));
    return this.objs.get(file);
  }

  human(macro) {
    return new Human(this, macro);
  }
}

function foldBone(bone) {
  if (bone === 'Root') return 'pelvis';
  if (bone.startsWith('ball_')) return `foot_${bone.at(-1)}`;
  if (/^(thumb|index|middle|ring|pinky)_/.test(bone)) return `hand_${bone.at(-1)}`;
  return bone;
}

/** The four strongest bindings, adding up to one. */
function normalised(list) {
  const top = list.filter(([, w]) => w > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((s, [, w]) => s + w, 0) || 1;
  return top.map(([bone, w]) => [bone, w / sum]);
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** A turn about an axis through a point, as a 3×4 matrix. */
function turnAbout(axis, angle, pivot) {
  const [x, y, z] = axis;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  const r = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  const moved = [pivot[0] - (r[0] * pivot[0] + r[1] * pivot[1] + r[2] * pivot[2]), pivot[1] - (r[3] * pivot[0] + r[4] * pivot[1] + r[5] * pivot[2]), pivot[2] - (r[6] * pivot[0] + r[7] * pivot[1] + r[8] * pivot[2])];
  return [r[0], r[1], r[2], moved[0], r[3], r[4], r[5], moved[1], r[6], r[7], r[8], moved[2]];
}
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
/** a after b */
function compose(a, b) {
  const out = new Array(12);
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      out[row * 4 + col] = a[row * 4] * b[col] + a[row * 4 + 1] * b[4 + col] + a[row * 4 + 2] * b[8 + col] + (col === 3 ? a[row * 4 + 3] : 0);
    }
  }
  return out;
}
const applyTo = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];

export class Human {
  constructor(kit, macro) {
    this.kit = kit;
    this.macro = macro;
    /** Body shape in decimetres, hands flat as modelled: what clothes are fitted to. */
    this.shape = kit.base.v.slice();
    for (const [name, weight] of macroTargets(macro)) applyTarget(this.shape, kit.target(name), weight);
    this.jointsDm = {};
    for (const bone of kit.rig.bones) this.jointsDm[bone.name] = { head: meanOf(this.shape, bone.head), tail: meanOf(this.shape, bone.tail) };
    /** With the fingers curled as a hanging hand holds them. */
    this.relaxed = this.curl({ l: RELAXED, r: RELAXED });
    this.deleted = new Set();
    this.floorDm = Infinity;
  }

  /** The body with its fingers bent: per hand, the bend of each knuckle row in radians, and of the thumb. */
  curl(hands) {
    const { kit, shape, jointsDm } = this;
    const out = shape.slice();
    for (const side of ['l', 'r']) {
      const bend = hands[side];
      if (!bend) continue;
      const head = (bone) => jointsDm[`${bone}_${side}`].head;
      // Which way fingers close: the way they are already slightly curved.
      let closing = [0, 0, 0];
      for (const finger of FINGERS) {
        const d1 = unit(sub(head(`${finger}_02`), head(`${finger}_01`)));
        const d2 = unit(sub(jointsDm[`${finger}_03_${side}`].tail, head(`${finger}_02`)));
        const c = cross(d1, d2);
        closing = [closing[0] + c[0], closing[1] + c[1], closing[2] + c[2]];
      }
      closing = unit(closing);
      const matrices = new Map();
      FINGERS.forEach((finger, k) => {
        const along = unit(sub(head(`${finger}_02`), head(`${finger}_01`)));
        // Square to the finger itself, so it folds flat rather than twisting.
        const axis = unit(sub(closing, along.map((x) => x * dot(closing, along))));
        let chain = IDENTITY;
        [1, 2, 3].forEach((row) => {
          const name = `${finger}_0${row}`;
          const angle = bend.rows[row - 1] * (1 + bend.spread * (k - 1.5));
          chain = compose(chain, turnAbout(axis, angle, head(name)));
          matrices.set(`${name}_${side}`, chain);
        });
      });
      // The thumb closes across the palm, about the line from the wrist to the first knuckle.
      const across = unit(sub(head('index_01'), head('hand')));
      const tip = jointsDm[`thumb_03_${side}`].tail;
      const fingersGo = cross(closing, unit(sub(head('middle_02'), head('middle_01'))));
      const sign = dot(cross(across, sub(tip, head('thumb_01'))), fingersGo) > 0 ? 1 : -1;
      let chain = IDENTITY;
      [1, 2, 3].forEach((row) => {
        const name = `thumb_0${row}`;
        const axis = row === 1 ? across : unit(cross(unit(sub(jointsDm[`${name}_${side}`].tail, head(name))), fingersGo.map((x) => -x)));
        chain = compose(chain, turnAbout(row === 1 ? axis.map((x) => x * sign) : axis, bend.thumb[row - 1], head(name)));
        matrices.set(`${name}_${side}`, chain);
      });
      for (let v = 0; v < kit.fullSkin.length; v += 1) {
        const list = kit.fullSkin[v];
        if (!list.some(([bone]) => matrices.has(bone))) continue;
        const p = [shape[v * 3], shape[v * 3 + 1], shape[v * 3 + 2]];
        const moved = [0, 0, 0];
        let total = 0;
        for (const [bone, w] of list) {
          const q = applyTo(matrices.get(bone) ?? IDENTITY, p);
          for (let k = 0; k < 3; k += 1) moved[k] += q[k] * w;
          total += w;
        }
        for (let k = 0; k < 3; k += 1) out[v * 3 + k] = moved[k] / total;
      }
    }
    return out;
  }

  /** The skin itself, without what the clothes put on so far cover. */
  body({ texture, keepAll = false } = {}) {
    const { kit } = this;
    const hand = new Set([BONES.indexOf('hand_l'), BONES.indexOf('hand_r')]);
    const part = makePart({
      name: 'body',
      obj: kit.base,
      positions: this.relaxed,
      skin: (v) => kit.skin[v],
      region: REGION.skin,
      texture,
      keepFace: (face) => face.group === 'body' && (keepAll || !face.v.every((v) => this.deleted.has(v))),
    });
    for (let i = 0; i < part.region.length; i += 1) if (hand.has(kit.skin[part.weld[i]][0]?.[0])) part.region[i] = REGION.hands;
    return part;
  }

  /** Something fitted to the body: clothes, shoes, hair, eyes. Hides the skin under it unless told not to. */
  wear(mhclo, { region, name, hides = true, texture } = {}) {
    const { kit } = this;
    const clo = loadMhclo(mhclo);
    const obj = kit.obj(clo.obj);
    const positions = fitMhclo(clo, this.shape);
    if (hides) for (const v of clo.deleteVerts) this.deleted.add(v);
    const material = clo.material ? loadMhmat(clo.material) : { diffuse: null, normal: null, ao: null };
    const skin = (v) => {
      const sums = new Map();
      const { v: from, w } = clo.verts[v];
      for (let k = 0; k < 3; k += 1) {
        if (w[k] <= 0) continue;
        for (const [bone, share] of kit.skin[from[k]]) sums.set(bone, (sums.get(bone) ?? 0) + share * w[k]);
      }
      return normalised([...sums.entries()]);
    };
    const part = makePart({ name: name ?? clo.name, obj, positions, skin, region, texture: texture ?? material });
    part.deleteVerts = clo.deleteVerts;
    return part;
  }

  /** Bare again: skin the clothes hid, wherever `shows(x, y, z)` in metres says so. */
  uncover(shows) {
    for (const v of [...this.deleted]) if (shows(this.shape[v * 3] * 0.1, this.shape[v * 3 + 1] * 0.1, this.shape[v * 3 + 2] * 0.1)) this.deleted.delete(v);
  }

  /** Joint positions in metres, y up from `floorM`. */
  joint(name, end = 'head') {
    return this.jointsDm[name][end].map((x) => x * 0.1);
  }

  /** Middle of a named group of helper vertices, metres. */
  groupCentre(group) {
    const indices = this.kit.groups[group].flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i));
    return meanOf(this.shape, indices).map((x) => x * 0.1);
  }
}

/** A hand hanging by the side, and one closed round a grip. */
export const RELAXED = { rows: [0.42, 0.62, 0.36], spread: 0.22, thumb: [0.12, 0.2, 0.2] };
export const GRIP = { rows: [1.25, 1.5, 0.9], spread: 0.04, thumb: [0.45, 0.4, 0.55] };

export { BONES as BONE_NAMES, PARENTS as BONE_PARENTS };
