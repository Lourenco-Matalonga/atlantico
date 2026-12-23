/** Textures for the people pipeline: crops of the source paintings packed into one sheet, and cloth turned into dyeable grey. */
import sharp from 'sharp';
import { REGION } from './human.mjs';

const cache = new Map();

/** A source image as raw RGBA at its own size. */
async function source(file) {
  if (!cache.has(file)) {
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    cache.set(file, { data, width: info.width, height: info.height });
  }
  return cache.get(file);
}

/** Reads the colour of a painting at a point of it: `(u, v)` with v down, as the parts have it. */
export async function sampler(file) {
  const { data, width, height } = await source(file);
  return (u, v) => {
    const at = (Math.min(height - 1, Math.max(0, Math.floor(v * height))) * width + Math.min(width - 1, Math.max(0, Math.floor(u * width)))) * 4;
    return [data[at], data[at + 1], data[at + 2]];
  };
}

/** Regions whose painted colour is thrown away and replaced by a dye at run time. */
const DYED = new Set([REGION.top, REGION.bottom, REGION.hair, REGION.trim, REGION.brows]);

/**
 * Pack parts into one square sheet.
 * @param cells what goes where: `{ parts, x, y, w, h }` in sheet pixels; every part of a cell shares one source texture.
 *   The cell shows only the rectangle of the source its triangles use; with `islands` each pattern piece is cut out
 *   and laid in the cell on its own, so that a face is not left small in the corner of a body's whole skin.
 *   The parts' `uv` are rewritten to the sheet.
 * @returns RGBA pixels of the sheet
 */
export async function packSheet(size, cells, { ao = 0.85, dyed = DYED, cutout = new Set([REGION.hair, REGION.brows]) } = {}) {
  const sheet = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i += 1) sheet[i * 4 + 3] = 255;
  const mask = new Uint8Array(size * size).fill(255);
  for (const cell of cells) {
    const parts = cell.parts.filter((part) => part.index.length > 0);
    if (parts.length === 0) continue;
    const material = parts[0].texture;
    const image = await source(material.diffuse);
    const shade = material.ao && ao > 0 ? await source(material.ao) : null;
    const pieces = cell.islands ? parts.flatMap(islands) : parts.map((part) => ({ part, index: part.index, verts: null }));
    for (const piece of pieces) piece.box = used(piece);
    const frames = cell.islands ? shelve(pieces, cell, image) : [{ x: cell.x, y: cell.y, w: cell.w, h: cell.h }];
    const painted = [];
    for (let k = 0; k < frames.length; k += 1) {
      const frame = frames[k];
      const group = cell.islands ? [pieces[k]] : pieces;
      // The rectangle of the source in use, with a margin so filtering never reaches the neighbour.
      let [u0, v0, u1, v1] = [1, 1, 0, 0];
      for (const { box } of group) [u0, v0, u1, v1] = [Math.min(u0, box[0]), Math.min(v0, box[1]), Math.max(u1, box[2]), Math.max(v1, box[3])];
      const pad = cell.islands ? 1.5 / image.width : 0.006;
      [u0, v0, u1, v1] = [Math.max(0, u0 - pad), Math.max(0, v0 - pad), Math.min(1, u1 + pad), Math.min(1, v1 + pad)];
      const left = Math.floor(u0 * image.width);
      const top = Math.floor(v0 * image.height);
      const width = Math.max(1, Math.min(image.width - left, Math.ceil((u1 - u0) * image.width)));
      const height = Math.max(1, Math.min(image.height - top, Math.ceil((v1 - v0) * image.height)));
      const crop = async (img) =>
        sharp(img.data, { raw: { width: img.width, height: img.height, channels: 4 } })
          .extract({ left: Math.round((left / image.width) * img.width), top: Math.round((top / image.height) * img.height), width: Math.max(1, Math.round((width / image.width) * img.width)), height: Math.max(1, Math.round((height / image.height) * img.height)) })
          .resize(frame.w, frame.h, { fit: 'fill', kernel: 'lanczos3' })
          .raw()
          .toBuffer();
      const pixels = await crop(image);
      const shadow = shade ? await crop(shade) : null;
      // Move the parts onto the sheet and note which region owns each texel.
      const [fu0, fv0, fw, fh] = [left / image.width, top / image.height, width / image.width, height / image.height];
      for (const { part, index, verts } of group) {
        const move = (v) => {
          part.uv[v * 2] = (frame.x + ((part.uv[v * 2] - fu0) / fw) * frame.w) / size;
          part.uv[v * 2 + 1] = (frame.y + ((part.uv[v * 2 + 1] - fv0) / fh) * frame.h) / size;
        };
        if (verts) for (const v of verts) move(v);
        else for (let v = 0; v < part.uv.length / 2; v += 1) move(v);
        for (let i = 0; i < index.length; i += 3) {
          const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
          fillTriangle(mask, size, part.region[a], part.uv[a * 2] * size, part.uv[a * 2 + 1] * size, part.uv[b * 2] * size, part.uv[b * 2 + 1] * size, part.uv[c * 2] * size, part.uv[c * 2 + 1] * size);
        }
      }
      painted.push({ frame, pixels, shadow });
    }
    for (const { frame, pixels, shadow } of painted) {
      if (cell.plain) for (const region of cell.plain) unprint(pixels, mask, size, frame, region);
      if (cell.retint) retint(pixels, mask, size, frame, cell.retint);
      for (let y = 0; y < frame.h; y += 1) {
        for (let x = 0; x < frame.w; x += 1) {
          const from = (y * frame.w + x) * 4;
          const to = ((frame.y + y) * size + frame.x + x) * 4;
          const dim = shadow ? 1 - ao + (ao * shadow[from]) / 255 : 1;
          sheet[to] = pixels[from] * dim;
          sheet[to + 1] = pixels[from + 1] * dim;
          sheet[to + 2] = pixels[from + 2] * dim;
          sheet[to + 3] = pixels[from + 3];
        }
      }
    }
    // Texels of the cell that no triangle covers take the nearest region, so the edges of the cloth filter cleanly.
    spread(mask, size, cell, 6);
  }
  dye(sheet, mask, size, dyed);
  for (let i = 0; i < size * size; i += 1) {
    if (!cutout.has(mask[i])) sheet[i * 4 + 3] = 255;
    // What is cut away still lends its colour to the edge of what is left: hair, not the white of the page.
    else if (sheet[i * 4 + 3] < 140) sheet[i * 4] = sheet[i * 4 + 1] = sheet[i * 4 + 2] = 96;
  }
  return { pixels: sheet, mask };
}

/** The pattern pieces of a part: triangles that share corners on the painting. */
function islands(part) {
  const parent = new Int32Array(part.uv.length / 2).map((_, i) => i);
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (let i = 0; i < part.index.length; i += 3) {
    const a = find(part.index[i]);
    for (const k of [1, 2]) parent[find(part.index[i + k])] = a;
  }
  const groups = new Map();
  for (let i = 0; i < part.index.length; i += 3) {
    const root = find(part.index[i]);
    if (!groups.has(root)) groups.set(root, { part, index: [], verts: new Set() });
    const group = groups.get(root);
    for (let k = 0; k < 3; k += 1) {
      group.index.push(part.index[i + k]);
      group.verts.add(part.index[i + k]);
    }
  }
  return [...groups.values()];
}

/** The rectangle of the painting a piece uses. */
function used({ part, index }) {
  let [u0, v0, u1, v1] = [1, 1, 0, 0];
  for (const i of index) {
    u0 = Math.min(u0, part.uv[i * 2]);
    u1 = Math.max(u1, part.uv[i * 2]);
    v0 = Math.min(v0, part.uv[i * 2 + 1]);
    v1 = Math.max(v1, part.uv[i * 2 + 1]);
  }
  return [u0, v0, u1, v1];
}

/** Lay pieces in rows in a cell, all at the one largest scale at which they fit. Sorts `pieces` tallest first. */
function shelve(pieces, cell, image) {
  const gap = 4;
  pieces.sort((a, b) => b.box[3] - b.box[1] - (a.box[3] - a.box[1]));
  const sizes = pieces.map(({ box }) => [(box[2] - box[0]) * image.width + 3, (box[3] - box[1]) * image.height + 3]);
  const lay = (scale) => {
    const frames = [];
    let [x, y, row] = [0, 0, 0];
    for (const [w0, h0] of sizes) {
      const [w, h] = [Math.max(2, Math.round(w0 * scale)), Math.max(2, Math.round(h0 * scale))];
      if (w > cell.w) return null;
      if (x + w > cell.w) {
        x = 0;
        y += row + gap;
        row = 0;
      }
      if (y + h > cell.h) return null;
      frames.push({ x: cell.x + x, y: cell.y + y, w, h });
      x += w + gap;
      row = Math.max(row, h);
    }
    return frames;
  };
  let [low, high] = [0.01, 4];
  for (let round = 0; round < 24; round += 1) {
    const mid = (low + high) / 2;
    if (lay(mid)) low = mid;
    else high = mid;
  }
  const frames = lay(low);
  if (!frames) throw new Error('Pattern pieces do not fit their cell');
  return frames;
}

/** Give what is painted one colour another, keeping its light and shade: a blue tie becomes a gold one. */
function retint(pixels, mask, size, cell, { region, from, to }) {
  for (let y = 0; y < cell.h; y += 1) {
    for (let x = 0; x < cell.w; x += 1) {
      if (mask[(cell.y + y) * size + cell.x + x] !== region) continue;
      const at = (y * cell.w + x) * 4;
      const rgb = [pixels[at], pixels[at + 1], pixels[at + 2]];
      if (!from(rgb)) continue;
      const light = Math.min(1.6, (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 90);
      for (let k = 0; k < 3; k += 1) pixels[at + k] = Math.min(255, to[k] * (0.45 + 0.55 * light));
    }
  }
}

/**
 * Take a print off plain cloth: whatever is not the colour of the cloth itself becomes that colour. The shade the
 * cloth was painted with stays, since it is the same colour only darker.
 */
function unprint(pixels, mask, size, cell, region) {
  const own = [];
  for (let y = 0; y < cell.h; y += 1) for (let x = 0; x < cell.w; x += 1) if (mask[(cell.y + y) * size + cell.x + x] === region) own.push(y * cell.w + x);
  if (own.length === 0) return;
  const middle = (k) => {
    const values = own.map((at) => pixels[at * 4 + k]).sort((a, b) => a - b);
    return values[values.length >> 1];
  };
  const cloth = [middle(0), middle(1), middle(2)];
  const hue = ([r, g, b]) => {
    const sum = r + g + b + 24;
    return [(r + 8) / sum, (g + 8) / sum];
  };
  const [cr, cg] = hue(cloth);
  const light = cloth[0] + cloth[1] + cloth[2];
  const printed = new Uint8Array(cell.w * cell.h);
  for (const at of own) {
    const rgb = [pixels[at * 4], pixels[at * 4 + 1], pixels[at * 4 + 2]];
    const [r, g] = hue(rgb);
    const ratio = (rgb[0] + rgb[1] + rgb[2] + 1) / (light + 1);
    if (Math.hypot(r - cr, g - cg) > 0.045 || ratio > 1.7) printed[at] = 1;
  }
  // The soft edge of the print goes with it.
  for (let round = 0; round < 3; round += 1) {
    const grown = [];
    for (const at of own) {
      if (printed[at]) continue;
      const [x, y] = [at % cell.w, Math.floor(at / cell.w)];
      if ((x > 0 && printed[at - 1]) || (x < cell.w - 1 && printed[at + 1]) || (y > 0 && printed[at - cell.w]) || (y < cell.h - 1 && printed[at + cell.w])) grown.push(at);
    }
    for (const at of grown) printed[at] = 1;
  }
  for (const at of own) if (printed[at]) for (let k = 0; k < 3; k += 1) pixels[at * 4 + k] = cloth[k];
}

function fillTriangle(mask, size, value, ax, ay, bx, by, cx, cy) {
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
  const x1 = Math.min(size - 1, Math.ceil(Math.max(ax, bx, cx)));
  const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
  const y1 = Math.min(size - 1, Math.ceil(Math.max(ay, by, cy)));
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 1e-9) return;
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const [px, py] = [x + 0.5, y + 0.5];
      const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
      const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
      const w2 = 1 - w0 - w1;
      // A little generous, so slivers between neighbouring triangles are not missed.
      if (w0 >= -0.02 && w1 >= -0.02 && w2 >= -0.02) mask[y * size + x] = value;
    }
  }
}

function spread(mask, size, cell, rounds) {
  for (let round = 0; round < rounds; round += 1) {
    const grown = [];
    for (let y = cell.y; y < cell.y + cell.h; y += 1) {
      for (let x = cell.x; x < cell.x + cell.w; x += 1) {
        const at = y * size + x;
        if (mask[at] !== 255) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [nx, ny] = [x + dx, y + dy];
          if (nx < cell.x || ny < cell.y || nx >= cell.x + cell.w || ny >= cell.y + cell.h) continue;
          const near = mask[ny * size + nx];
          if (near !== 255) {
            grown.push(at, near);
            break;
          }
        }
      }
    }
    for (let i = 0; i < grown.length; i += 2) mask[grown[i]] = grown[i + 1];
  }
}

/**
 * Dyed cloth keeps only its light and shade: grey, with the cloth's own tone at one half, so that
 * `2 × texel × dye` gives the dye where the cloth is plain and its folds, seams and weave around that.
 */
function dye(sheet, mask, size, dyed) {
  const lights = new Map();
  for (let i = 0; i < size * size; i += 1) {
    const region = mask[i];
    if (!dyed.has(region)) continue;
    if (!lights.has(region)) lights.set(region, new Uint32Array(256));
    if (sheet[i * 4 + 3] < 128) continue;
    lights.get(region)[Math.round(0.2126 * sheet[i * 4] + 0.7152 * sheet[i * 4 + 1] + 0.0722 * sheet[i * 4 + 2])] += 1;
  }
  const plain = new Map();
  for (const [region, counts] of lights) {
    const total = counts.reduce((a, b) => a + b, 0);
    let seen = 0;
    let level = 255;
    // The tone most of the cloth has: a little above the middle, so shade darkens it and only highlights go beyond.
    for (let l = 0; l < 256; l += 1) {
      seen += counts[l];
      if (seen >= total * 0.86) {
        level = l;
        break;
      }
    }
    plain.set(region, Math.max(24, level));
  }
  for (let i = 0; i < size * size; i += 1) {
    const level = plain.get(mask[i]);
    if (level === undefined) continue;
    const light = 0.2126 * sheet[i * 4] + 0.7152 * sheet[i * 4 + 1] + 0.0722 * sheet[i * 4 + 2];
    const grey = Math.min(255, (light / level) * 127.5);
    sheet[i * 4] = sheet[i * 4 + 1] = sheet[i * 4 + 2] = grey;
  }
}

export async function toWebp(pixels, size, { quality = 82, alpha = true, to = size } = {}) {
  let image = sharp(pixels, { raw: { width: size, height: size, channels: 4 } });
  if (to !== size) image = image.resize(to, to, { kernel: 'lanczos3' });
  if (!alpha) image = image.removeAlpha();
  return image.webp({ quality, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer();
}

/** A normal map as it is, at a new size. */
export async function normalWebp(file, size) {
  return sharp(file).removeAlpha().resize(size, size, { kernel: 'lanczos3' }).webp({ quality: 88, effort: 6 }).toBuffer();
}
