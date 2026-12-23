/**
 * Reads an OpenStreetMap extract (.osm.pbf) without any extra packages.
 * Only what the street index needs: nodes, ways and relations with their tags.
 */
import { open } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { PbfReader } from 'pbf';

const utf8 = new TextDecoder();

async function* blocks(path) {
  const file = await open(path);
  try {
    let at = 0;
    const read = async (length) => {
      const bytes = new Uint8Array(length);
      const { bytesRead } = await file.read(bytes, 0, length, at);
      at += bytesRead;
      return bytesRead === length ? bytes : null;
    };
    for (let size = await read(4); size; size = await read(4)) {
      const header = { type: '', size: 0 };
      new PbfReader(await read(new DataView(size.buffer).getUint32(0))).readFields((tag, out, pbf) => {
        if (tag === 1) out.type = pbf.readString();
        else if (tag === 3) out.size = pbf.readVarint();
      }, header);
      const blob = { raw: null, zlib: null };
      new PbfReader(await read(header.size)).readFields((tag, out, pbf) => {
        if (tag === 1) out.raw = pbf.readBytes();
        else if (tag === 3) out.zlib = pbf.readBytes();
      }, blob);
      if (header.type === 'OSMData') yield blob.raw ?? inflateSync(blob.zlib);
    }
  } finally {
    await file.close();
  }
}

function packedSigned(pbf) {
  const end = pbf.readVarint() + pbf.pos;
  const values = [];
  while (pbf.pos < end) values.push(pbf.readSVarint());
  return values;
}

/** Calls `visit.node(id, lng, lat, tags)`, `visit.way(id, refs, tags)` and `visit.relation(id, members, tags)`. */
export async function readOsm(path, visit) {
  for await (const block of blocks(path)) {
    const strings = [];
    const groups = [];
    const scale = { granularity: 100, lat: 0, lon: 0 };
    new PbfReader(block).readFields((tag, _, pbf) => {
      if (tag === 1) pbf.readMessage((inner, __, table) => { if (inner === 1) strings.push(utf8.decode(table.readBytes())); }, null);
      else if (tag === 2) groups.push(pbf.readBytes());
      else if (tag === 17) scale.granularity = pbf.readVarint();
      else if (tag === 19) scale.lat = pbf.readVarint(true);
      else if (tag === 20) scale.lon = pbf.readVarint(true);
    }, null);
    const degrees = (offset, value) => (offset + scale.granularity * value) * 1e-9;
    const tagsOf = (keys, values) => Object.fromEntries(keys.map((key, i) => [strings[key], strings[values[i]]]));

    for (const group of groups) {
      new PbfReader(group).readFields((tag, _, pbf) => {
        if (tag === 2 && visit.node) {
          const dense = pbf.readMessage((inner, out, d) => {
            if (inner === 1) out.ids = packedSigned(d);
            else if (inner === 8) out.lats = packedSigned(d);
            else if (inner === 9) out.lons = packedSigned(d);
            else if (inner === 10) out.tags = d.readPackedVarint();
          }, { ids: [], lats: [], lons: [], tags: [] });
          let id = 0, lat = 0, lon = 0, t = 0;
          for (let i = 0; i < dense.ids.length; i += 1) {
            id += dense.ids[i];
            lat += dense.lats[i];
            lon += dense.lons[i];
            let tags = null;
            while (t < dense.tags.length && dense.tags[t] !== 0) {
              (tags ??= {})[strings[dense.tags[t]]] = strings[dense.tags[t + 1]];
              t += 2;
            }
            t += 1;
            visit.node(id, degrees(scale.lon, lon), degrees(scale.lat, lat), tags);
          }
        } else if ((tag === 3 && visit.way) || (tag === 4 && visit.relation)) {
          const item = pbf.readMessage((inner, out, d) => {
            if (inner === 1) out.id = d.readVarint();
            else if (inner === 2) out.keys = d.readPackedVarint();
            else if (inner === 3) out.values = d.readPackedVarint();
            else if (inner === 8 && tag === 3) out.refs = packedSigned(d);
            else if (inner === 8) out.roles = d.readPackedVarint();
            else if (inner === 9 && tag === 4) out.refs = packedSigned(d);
            else if (inner === 10 && tag === 4) out.types = d.readPackedVarint();
          }, { id: 0, keys: [], values: [], refs: [], roles: [], types: [] });
          let ref = 0;
          const refs = item.refs.map((step) => (ref += step));
          const tags = tagsOf(item.keys, item.values);
          if (tag === 3) visit.way(item.id, refs, tags);
          else visit.relation(item.id, refs.map((id, i) => ({ id, type: ['node', 'way', 'relation'][item.types[i]], role: strings[item.roles[i]] })), tags);
        }
      }, null);
    }
  }
}
