/** Mesh helpers for the people pipeline: parts with skin weights, normals, clipping, merging and simplifying. */
import { MeshoptSimplifier } from 'meshoptimizer';

/**
 * A part is one triangle mesh in metres: `position`, `uv` (top-left origin, in its own texture), `index`, four
 * `joints` and `weights` per vertex, the `region` it is dyed as, and `weld` — the id of the point each vertex was
 * split from, so normals stay smooth across texture seams.
 */
export function makePart({ name, obj, positions, skin, region, texture, keepFace = () => true, scale = 0.1 }) {
  const ids = new Map();
  const position = [];
  const uv = [];
  const weld = [];
  const joints = [];
  const weights = [];
  const index = [];
  const corner = (v, t) => {
    const key = v * 131071 + t;
    let id = ids.get(key);
    if (id === undefined) {
      id = weld.length;
      ids.set(key, id);
      position.push(positions[v * 3] * scale, positions[v * 3 + 1] * scale, positions[v * 3 + 2] * scale);
      uv.push(t >= 0 ? obj.vt[t * 2] : 0, t >= 0 ? 1 - obj.vt[t * 2 + 1] : 0);
      weld.push(v);
      const bound = skin(v);
      for (let k = 0; k < 4; k += 1) {
        joints.push(bound[k]?.[0] ?? 0);
        weights.push(bound[k]?.[1] ?? 0);
      }
    }
    return id;
  };
  obj.faces.forEach((face, f) => {
    if (!keepFace(face, f)) return;
    const c = face.v.map((v, i) => corner(v, face.t[i]));
    for (let i = 1; i + 1 < c.length; i += 1) index.push(c[0], c[i], c[i + 1]);
  });
  return {
    name,
    texture,
    position: new Float32Array(position),
    uv: new Float32Array(uv),
    weld: new Int32Array(weld),
    joints: new Uint8Array(joints),
    weights: new Float32Array(weights),
    region: new Uint8Array(weld.length).fill(region),
    index: new Uint32Array(index),
  };
}

export const vertexCount = (part) => part.position.length / 3;

/** Keep only the vertices the triangles use. */
export function compact(part) {
  const used = new Int32Array(vertexCount(part)).fill(-1);
  let n = 0;
  for (const i of part.index) if (used[i] < 0) used[i] = n++;
  const take = (array, size) => {
    const out = new array.constructor(n * size);
    for (let i = 0; i < used.length; i += 1) if (used[i] >= 0) for (let k = 0; k < size; k += 1) out[used[i] * size + k] = array[i * size + k];
    return out;
  };
  const out = { ...part, index: part.index.map((i) => used[i]) };
  for (const [key, size] of Object.entries(SIZES)) if (part[key]) out[key] = take(part[key], size);
  if (part.morphs) out.morphs = Object.fromEntries(Object.entries(part.morphs).map(([name, delta]) => [name, take(delta, 3)]));
  return out;
}

const SIZES = { position: 3, uv: 2, weld: 1, joints: 4, weights: 4, region: 1, normal: 3, hide: 1 };

/** Triangles for which `keep(a, b, c)` holds, by vertex index. */
export function filterTriangles(part, keep) {
  const index = [];
  for (let i = 0; i < part.index.length; i += 3) if (keep(part.index[i], part.index[i + 1], part.index[i + 2])) index.push(part.index[i], part.index[i + 1], part.index[i + 2]);
  return compact({ ...part, index: new Uint32Array(index) });
}

/** Smooth normals, shared by every vertex split from one point. */
export function withNormals(part) {
  const { position, index, weld } = part;
  const slots = new Map();
  const sums = [];
  const slotOf = new Int32Array(weld.length);
  for (let i = 0; i < weld.length; i += 1) {
    let slot = slots.get(weld[i]);
    if (slot === undefined) {
      slot = sums.length / 3;
      slots.set(weld[i], slot);
      sums.push(0, 0, 0);
    }
    slotOf[i] = slot;
  }
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    const ux = position[b] - position[a], uy = position[b + 1] - position[a + 1], uz = position[b + 2] - position[a + 2];
    const vx = position[c] - position[a], vy = position[c + 1] - position[a + 1], vz = position[c + 2] - position[a + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const at of [index[i], index[i + 1], index[i + 2]]) for (let k = 0; k < 3; k += 1) sums[slotOf[at] * 3 + k] += n[k];
  }
  const normal = new Float32Array(position.length);
  for (let i = 0; i < weld.length; i += 1) {
    const s = slotOf[i] * 3;
    const length = Math.hypot(sums[s], sums[s + 1], sums[s + 2]) || 1;
    normal[i * 3] = sums[s] / length;
    normal[i * 3 + 1] = sums[s + 1] / length;
    normal[i * 3 + 2] = sums[s + 2] / length;
  }
  return { ...part, normal };
}

/** Groups of triangles that hang together, as lists of triangle numbers; `by` says which vertices are one and the same. */
export function components(part, by = part.weld) {
  const parent = new Map();
  const find = (x) => {
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root);
    while (parent.get(x) !== root) {
      const next = parent.get(x);
      parent.set(x, root);
      x = next;
    }
    return root;
  };
  for (const w of by) if (!parent.has(w)) parent.set(w, w);
  for (let i = 0; i < part.index.length; i += 3) {
    const a = find(by[part.index[i]]);
    for (const k of [1, 2]) {
      const b = find(by[part.index[i + k]]);
      if (a !== b) parent.set(b, a);
    }
  }
  const groups = new Map();
  for (let i = 0; i < part.index.length; i += 3) {
    const root = find(by[part.index[i]]);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(i / 3);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length);
}

/** Cut a part by the plane `side(x, y, z) = 0`, keeping where it is positive. New vertices get everything blended. */
export function clip(part, side) {
  const n = vertexCount(part);
  const d = new Float32Array(n);
  for (let i = 0; i < n; i += 1) d[i] = side(part.position[i * 3], part.position[i * 3 + 1], part.position[i * 3 + 2]);
  const out = Object.fromEntries(Object.keys(SIZES).filter((key) => part[key]).map((key) => [key, Array.from(part[key])]));
  const cuts = new Map();
  let nextWeld = part.weld.reduce((a, b) => Math.max(a, b), 0) + 1;
  const weldOfCut = new Map();
  const cut = (a, b) => {
    const key = a < b ? a * n + b : b * n + a;
    let id = cuts.get(key);
    if (id !== undefined) return id;
    const t = d[a] / (d[a] - d[b]);
    id = out.position.length / 3;
    cuts.set(key, id);
    for (const [name, size] of Object.entries(SIZES)) {
      if (!part[name]) continue;
      if (name === 'weld') {
        const [wa, wb] = [part.weld[a], part.weld[b]];
        const wkey = wa < wb ? `${wa}:${wb}` : `${wb}:${wa}`;
        if (!weldOfCut.has(wkey)) weldOfCut.set(wkey, nextWeld++);
        out.weld.push(weldOfCut.get(wkey));
      } else if (name === 'joints' || name === 'region' || name === 'hide') {
        const from = t < 0.5 ? a : b;
        for (let k = 0; k < size; k += 1) out[name].push(part[name][from * size + k]);
      } else if (name === 'weights') {
        const from = t < 0.5 ? a : b;
        for (let k = 0; k < size; k += 1) out[name].push(part[name][from * size + k]);
      } else {
        for (let k = 0; k < size; k += 1) out[name].push(part[name][a * size + k] * (1 - t) + part[name][b * size + k] * t);
      }
    }
    return id;
  };
  const index = [];
  for (let i = 0; i < part.index.length; i += 3) {
    const tri = [part.index[i], part.index[i + 1], part.index[i + 2]];
    const inside = tri.filter((v) => d[v] >= 0);
    if (inside.length === 3) index.push(...tri);
    else if (inside.length > 0) {
      const ring = [];
      for (let k = 0; k < 3; k += 1) {
        const [a, b] = [tri[k], tri[(k + 1) % 3]];
        if (d[a] >= 0) ring.push(a);
        if (d[a] >= 0 !== d[b] >= 0) ring.push(cut(a, b));
      }
      for (let k = 1; k + 1 < ring.length; k += 1) index.push(ring[0], ring[k], ring[k + 1]);
    }
  }
  const built = { ...part, index: new Uint32Array(index) };
  for (const key of Object.keys(SIZES)) if (part[key]) built[key] = new part[key].constructor(out[key]);
  return compact(built);
}

/** Several parts as one, vertex numbers shifted. Welds stay distinct between parts. */
export function merge(parts, name = 'merged') {
  const total = parts.reduce((sum, part) => sum + vertexCount(part), 0);
  const out = { name, index: new Uint32Array(parts.reduce((sum, part) => sum + part.index.length, 0)) };
  for (const [key, size] of Object.entries(SIZES)) {
    if (!parts.every((part) => part[key])) continue;
    out[key] = new parts[0][key].constructor(total * size);
  }
  let at = 0;
  let iat = 0;
  let weldBase = 0;
  for (const part of parts) {
    const n = vertexCount(part);
    for (const [key, size] of Object.entries(SIZES)) {
      if (!out[key]) continue;
      if (key === 'weld') for (let i = 0; i < n; i += 1) out.weld[at + i] = part.weld[i] + weldBase;
      else out[key].set(part[key], at * size);
    }
    for (let i = 0; i < part.index.length; i += 1) out.index[iat + i] = part.index[i] + at;
    weldBase += part.weld.reduce((a, b) => Math.max(a, b), 0) + 1;
    at += n;
    iat += part.index.length;
  }
  return out;
}

/** The same shape in about `triangles` triangles. Seams, regions and skin weights survive: only vertices are dropped. */
export async function simplify(part, triangles, error = 0.02) {
  await MeshoptSimplifier.ready;
  const target = Math.max(3, Math.floor(triangles) * 3);
  if (part.index.length <= target) return part;
  const n = vertexCount(part);
  // Normals and texture coordinates steer which edges may go; a region is a wall no edge crosses.
  const stride = 6;
  const attributes = new Float32Array(n * stride);
  for (let i = 0; i < n; i += 1) {
    attributes.set(part.normal.subarray(i * 3, i * 3 + 3), i * stride);
    attributes[i * stride + 3] = part.uv[i * 2];
    attributes[i * stride + 4] = part.uv[i * 2 + 1];
    attributes[i * stride + 5] = part.region[i];
  }
  const [index] = MeshoptSimplifier.simplifyWithAttributes(part.index, part.position, 3, attributes, stride, [0.4, 0.4, 0.4, 0.6, 0.6, 4], null, target, error, ['Prune']);
  return compact({ ...part, index: new Uint32Array(index) });
}

export function bounds(part) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < part.position.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      min[k] = Math.min(min[k], part.position[i + k]);
      max[k] = Math.max(max[k], part.position[i + k]);
    }
  }
  return { min, max };
}
