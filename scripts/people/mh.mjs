/**
 * Readers for the MakeHuman file formats: the base mesh, morph targets, fitted clothes (.mhclo) and the game rig.
 * MakeHuman works in decimetres with y up and the face towards +z; so does everything in this file.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export function readText(file) {
  const bytes = fs.readFileSync(file);
  return (file.endsWith('.gz') ? zlib.gunzipSync(bytes) : bytes).toString('utf8');
}

/** Wavefront OBJ: positions, texture coordinates and faces (three or four corners), each with its group. */
export function loadObj(file) {
  const v = [];
  const vt = [];
  const faces = [];
  let group = '';
  for (const line of readText(file).split('\n')) {
    if (line.startsWith('v ')) {
      const a = line.trim().split(/\s+/);
      v.push(+a[1], +a[2], +a[3]);
    } else if (line.startsWith('vt ')) {
      const a = line.trim().split(/\s+/);
      vt.push(+a[1], +a[2]);
    } else if (line.startsWith('g ')) {
      group = line.slice(2).trim();
    } else if (line.startsWith('f ')) {
      const corners = line.trim().split(/\s+/).slice(1).map((corner) => corner.split('/'));
      faces.push({ v: corners.map((c) => +c[0] - 1), t: corners.map((c) => (c[1] ? +c[1] - 1 : -1)), group });
    }
  }
  return { v: new Float32Array(v), vt: new Float32Array(vt), faces };
}

/** A morph target: sparse offsets of base-mesh vertices. */
export function loadTarget(file) {
  const index = [];
  const delta = [];
  for (const line of readText(file).split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const a = line.trim().split(/\s+/);
    if (a.length < 4) continue;
    index.push(+a[0]);
    delta.push(+a[1], +a[2], +a[3]);
  }
  return { index, delta };
}

export function applyTarget(positions, target, weight) {
  const { index, delta } = target;
  for (let i = 0; i < index.length; i += 1) {
    const at = index[i] * 3;
    positions[at] += delta[i * 3] * weight;
    positions[at + 1] += delta[i * 3 + 1] * weight;
    positions[at + 2] += delta[i * 3 + 2] * weight;
  }
}

/** Split a 0..1 slider into its named ends, the way MakeHuman's macro sliders do. */
function between(value, stops) {
  // stops: [[at, name], ...] ascending; a name of '' is the neutral shape and has no target.
  const parts = [];
  for (let i = 0; i + 1 < stops.length; i += 1) {
    const [lo, low] = stops[i];
    const [hi, high] = stops[i + 1];
    if (value < lo || value > hi) continue;
    const t = (value - lo) / (hi - lo);
    if (low && 1 - t > 0.001) parts.push([low, 1 - t]);
    if (high && t > 0.001) parts.push([high, t]);
    break;
  }
  return parts;
}

/**
 * The macro targets that make up one body.
 * @param macro gender (0 woman .. 1 man), age (0.5 = 25 years, 1 = 90), muscle, weight, height, proportions, and race shares
 */
export function macroTargets({ gender, age, muscle = 0.5, weight = 0.5, height = 0.5, proportions = 0.5, race = { caucasian: 1 } }) {
  const genders = between(gender, [[0, 'female'], [1, 'male']]);
  const ages = between(age, [[0, 'baby'], [0.1875, 'child'], [0.5, 'young'], [1, 'old']]);
  const muscles = between(muscle, [[0, 'minmuscle'], [0.5, 'averagemuscle'], [1, 'maxmuscle']]);
  const weights = between(weight, [[0, 'minweight'], [0.5, 'averageweight'], [1, 'maxweight']]);
  const heights = between(height, [[0, 'minheight'], [0.5, ''], [1, 'maxheight']]);
  const shapes = between(proportions, [[0, 'uncommonproportions'], [0.5, ''], [1, 'idealproportions']]);
  const targets = [];
  for (const [g, gw] of genders) {
    for (const [a, aw] of ages) {
      for (const [name, share] of Object.entries(race)) if (share > 0) targets.push([`${name}-${g}-${a}`, share * gw * aw]);
      for (const [m, mw] of muscles) {
        for (const [w, ww] of weights) {
          const body = `${g}-${a}-${m}-${w}`;
          const share = gw * aw * mw * ww;
          targets.push([`universal-${body}`, share]);
          for (const [h, hw] of heights) targets.push([`height/${body}-${h}`, share * hw]);
          for (const [p, pw] of shapes) targets.push([`proportions/${body}-${p}`, share * pw]);
        }
      }
    }
  }
  return targets.filter(([, share]) => share > 0.01);
}

/** A fitted asset: every one of its vertices hangs from one or three vertices of the body. */
export function loadMhclo(file) {
  const out = { file, dir: path.dirname(file), name: path.basename(file, '.mhclo'), obj: null, material: null, scale: {}, verts: [], deleteVerts: new Set() };
  let mode = '';
  for (const raw of readText(file).split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const a = line.split(/\s+/);
    if (a[0] === 'verts') {
      mode = 'verts';
    } else if (a[0] === 'delete_verts') {
      mode = 'delete';
    } else if (/^-?[\d.]/.test(a[0])) {
      if (mode === 'verts') {
        if (a.length === 1) out.verts.push({ v: [+a[0], +a[0], +a[0]], w: [1, 0, 0], d: [0, 0, 0] });
        else out.verts.push({ v: [+a[0], +a[1], +a[2]], w: [+a[3], +a[4], +a[5]], d: [+a[6], +a[7], +a[8]] });
      } else if (mode === 'delete') {
        for (let i = 0; i < a.length; i += 1) {
          if (a[i + 1] === '-') {
            for (let k = +a[i]; k <= +a[i + 2]; k += 1) out.deleteVerts.add(k);
            i += 2;
          } else {
            out.deleteVerts.add(+a[i]);
          }
        }
      }
    } else if (a[0] === 'obj_file') {
      out.obj = path.join(out.dir, a[1]);
    } else if (a[0] === 'material') {
      out.material = path.join(out.dir, a[1]);
    } else if (/^[xyz]_scale$/.test(a[0])) {
      out.scale[a[0][0]] = [+a[1], +a[2], +a[3]];
    }
  }
  return out;
}

/** Where the asset's vertices are on a body of this shape. */
export function fitMhclo(clo, body) {
  const size = (axis, k) => {
    const s = clo.scale[axis];
    return s ? Math.abs(body[s[0] * 3 + k] - body[s[1] * 3 + k]) / s[2] : 1;
  };
  const scale = [size('x', 0), size('y', 1), size('z', 2)];
  const out = new Float32Array(clo.verts.length * 3);
  clo.verts.forEach(({ v, w, d }, i) => {
    for (let k = 0; k < 3; k += 1) out[i * 3 + k] = w[0] * body[v[0] * 3 + k] + w[1] * body[v[1] * 3 + k] + w[2] * body[v[2] * 3 + k] + d[k] * scale[k];
  });
  return out;
}

/** Texture files named by a MakeHuman material. */
export function loadMhmat(file) {
  const out = { diffuse: null, normal: null, ao: null };
  for (const raw of readText(file).split('\n')) {
    const a = raw.trim().split(/\s+/);
    if (a[0] === 'diffuseTexture') out.diffuse = path.join(path.dirname(file), a[1]);
    if (a[0] === 'normalmapTexture') out.normal = path.join(path.dirname(file), a[1]);
    if (a[0] === 'aomapTexture') out.ao = path.join(path.dirname(file), a[1]);
  }
  return out;
}

/**
 * The game rig: bones (parents first), the vertices each joint is measured from, and the skin weights of the body.
 * @param groups vertex ranges of the base mesh's named groups
 */
export function loadRig(rigFile, weightsFile, groups) {
  const raw = JSON.parse(readText(rigFile));
  const names = [];
  const visit = (parent) => {
    for (const [name, bone] of Object.entries(raw)) {
      if (bone.parent !== parent) continue;
      names.push(name);
      visit(name);
    }
  };
  visit('');
  const of = (spec) => {
    if (spec.strategy === 'CUBE') return groups[spec.cube_name].flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i));
    if (spec.strategy === 'MEAN') return spec.vertex_indices;
    if (spec.strategy === 'VERTEX') return [spec.vertex_index];
    throw new Error(`Unknown joint strategy ${spec.strategy}`);
  };
  const bones = names.map((name) => ({ name, parent: raw[name].parent || null, head: of(raw[name].head), tail: of(raw[name].tail) }));
  const weights = JSON.parse(readText(weightsFile)).weights;
  return { bones, weights };
}

/** The middle of a set of vertices. */
export function meanOf(positions, indices) {
  const out = [0, 0, 0];
  for (const i of indices) for (let k = 0; k < 3; k += 1) out[k] += positions[i * 3 + k] / indices.length;
  return out;
}
