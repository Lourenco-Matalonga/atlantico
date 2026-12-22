/** Hills, streets, plazas, quays and the Douro. */
import * as THREE from 'three';
import type { ResolvedQuality } from '../../shared/types';
import { GeoBatch } from './geometry';
import {
  BRIDGE,
  NORTH_QUAY_Z,
  PLAZAS,
  QUAY_HEIGHT,
  RIVER_HALF_WIDTH,
  ROADS,
  SOUTH_QUAY_Z,
  WORLD_BOUNDS,
  getRoadClearance,
  sampleGroundHeight,
  smoothstep,
  valueNoise,
  type RoadPoint,
} from './terrain';
import type { PortoTextures } from './textures';

/** Fine cells where you can ride, coarse ones for the view. */
function axis(fineFrom: number, fineTo: number, step: number, before: number, after: number): number[] {
  const values: number[] = [];
  for (let v = fineFrom; v < fineTo + 0.01; v += step) values.push(v);
  for (let v = fineFrom, gap = step * 2; v > before; gap *= 1.32) {
    v = Math.max(before, v - gap);
    values.unshift(v);
  }
  for (let v = values[values.length - 1]!, gap = step * 2; v < after; gap *= 1.32) {
    v = Math.min(after, v + gap);
    values.push(v);
  }
  return values;
}

/** The abutment walls are modelled in masonry; keep the hill from bulging through them. */
function behindBridgeWall(x: number, z: number): boolean {
  return z < 0 ? x > -15 && x < 35 && z > -67.9 : x > -20 && x < 24 && z < 70;
}

function hillMesh(xs: number[], zs: number[], material: THREE.Material): THREE.Mesh {
  const positions = new Float32Array(xs.length * zs.length * 3);
  const colors = new Float32Array(positions.length);
  const uvs = new Float32Array(xs.length * zs.length * 2);
  const grass = new THREE.Color('#768f47');
  const dry = new THREE.Color('#a89a5c');
  const rock = new THREE.Color('#8d8672');
  const paved = new THREE.Color('#b3a68f');
  const color = new THREE.Color();
  zs.forEach((z, row) => {
    xs.forEach((x, col) => {
      const i = row * xs.length + col;
      const h = sampleGroundHeight(x, z);
      const inside = x > WORLD_BOUNDS.minX - 12 && x < WORLD_BOUNDS.maxX + 12;
      const clearance = inside ? getRoadClearance(x, z) : z < 0 ? NORTH_QUAY_Z - z : z - SOUTH_QUAY_Z;
      // Tuck the hill under every street so the paving never z-fights with it.
      const tuck = clearance < 0.6 ? 0.4 : 0;
      positions.set([x, behindBridgeWall(x, z) ? QUAY_HEIGHT - 0.4 : h - tuck, z], i * 3);
      uvs.set([x / 9, z / 9], i * 2);
      const slope =
        Math.hypot(sampleGroundHeight(x + 1, z) - h, sampleGroundHeight(x, z + (z < 0 ? -1 : 1)) - h);
      color.copy(grass).lerp(dry, 0.5 + 0.5 * valueNoise(x * 0.06, z * 0.06));
      color.lerp(paved, 0.75 * (1 - smoothstep(1, 9, clearance)));
      color.lerp(rock, 0.8 * smoothstep(0.9, 2.4, slope));
      color.toArray(colors, i * 3);
    });
  });
  const index: number[] = [];
  const flip = zs[1]! < zs[0]!;
  for (let row = 0; row < zs.length - 1; row += 1) {
    for (let col = 0; col < xs.length - 1; col += 1) {
      const a = row * xs.length + col;
      const b = a + 1;
      const c = a + xs.length;
      const d = c + 1;
      if (flip) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

/** Paved strip along a centre line, with skirts that hide the cut into the hill. */
export function ribbon(
  points: readonly Pick<RoadPoint, 'x' | 'y' | 'z' | 's'>[],
  halfWidth: number,
  lift: number,
  offset = 0,
  skirt = 0.7,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)]!;
    const b = points[Math.min(points.length - 1, i + 1)]!;
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    // Right-hand side of the direction of travel.
    const rx = -(b.z - a.z) / length;
    const rz = (b.x - a.x) / length;
    const grade = (b.y - a.y) / length;
    const v = p.s / (halfWidth * 2);
    for (const [side, drop, u] of [
      [-1, skirt, 0],
      [-1, 0, 0],
      [1, 0, 1],
      [1, skirt, 1],
    ] as const) {
      const w = offset + side * halfWidth;
      positions.push(p.x + rx * w, p.y + lift - drop, p.z + rz * w);
      const n = new THREE.Vector3((-grade * (b.x - a.x)) / length, 1, (-grade * (b.z - a.z)) / length).normalize();
      normals.push(n.x, n.y, n.z);
      uvs.push(u, v);
    }
    if (i === 0) return;
    const k = (i - 1) * 4;
    for (let j = 0; j < 3; j += 1) index.push(k + j, k + 1 + j, k + 4 + j, k + 1 + j, k + 5 + j, k + 4 + j);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

function planeXZ(x1: number, x2: number, z1: number, z2: number, y: number, tile: number): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(x2 - x1, z2 - z1).rotateX(-Math.PI / 2).translate((x1 + x2) / 2, y, (z1 + z2) / 2);
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * (x2 - x1)) / tile, (uv.getY(i) * (z2 - z1)) / tile);
  return geometry;
}

export function buildGround(textures: PortoTextures, quality: ResolvedQuality): THREE.Group {
  const group = new THREE.Group();
  const step = quality.tier === 'low' ? 2.6 : 2;
  const hill = new THREE.MeshLambertMaterial({ map: textures.hillside(), vertexColors: true });
  const xs = axis(WORLD_BOUNDS.minX - 8, WORLD_BOUNDS.maxX + 8, step, -760, 760);
  const north = axis(66, 176, step, 60, 560).map((v) => -v);
  const south = axis(68, 128, step, 62, 460);
  for (const zs of [north, south]) {
    const mesh = hillMesh(xs, zs, hill);
    mesh.receiveShadow = quality.shadows;
    group.add(mesh);
  }

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material): void => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = quality.shadows;
    group.add(mesh);
  };

  // Streets
  const cobble = new THREE.MeshLambertMaterial({ map: textures.street('cobble', false) });
  const asphalt = new THREE.MeshLambertMaterial({ map: textures.street('asphalt', false) });
  ROADS.forEach((road, i) => {
    add(ribbon(road.points, road.halfWidth, 0.05 + i * 0.01), road.surface === 'cobble' ? cobble : asphalt);
  });

  // Plazas
  const setts = new THREE.MeshLambertMaterial({ map: textures.setts() });
  const calcada = new THREE.MeshLambertMaterial({ map: textures.calcada() });
  PLAZAS.forEach((plaza, i) => {
    if (plaza.kind !== 'plaza') return;
    const y = plaza.y + 0.15 + (i % 4) * 0.008;
    if (plaza.radius === undefined) {
      const hx = plaza.halfX ?? 0;
      const hz = plaza.halfZ ?? 0;
      add(planeXZ(plaza.x - hx, plaza.x + hx, plaza.z - hz, plaza.z + hz, y - 0.02, 5), setts);
      return;
    }
    const disc = new THREE.CircleGeometry(plaza.radius, 48).rotateX(-Math.PI / 2).translate(plaza.x, y, plaza.z);
    const uv = disc.getAttribute('uv') as THREE.BufferAttribute;
    const reach = (plaza.radius * 2) / 5;
    for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getX(k) * reach, uv.getY(k) * reach);
    add(disc, plaza.id === 'clerigos' || plaza.id === 'lello' || plaza.id === 'serra' ? calcada : setts);
  });

  // Quays: setts by the houses, a calçada promenade by the water.
  const y = QUAY_HEIGHT + 0.03;
  for (const [near, mid, back] of [
    [-RIVER_HALF_WIDTH, -48, NORTH_QUAY_Z - 1.2],
    [RIVER_HALF_WIDTH, 48, SOUTH_QUAY_Z + 1.2],
  ] as const) {
    add(planeXZ(-620, 620, Math.min(near, mid), Math.max(near, mid), y, 6), calcada);
    add(planeXZ(-620, 620, Math.min(mid, back), Math.max(mid, back), y, 5), setts);
  }

  // Embankment walls, coping stones, bollards and the ramps up to the lower deck.
  const stone = new GeoBatch();
  for (const side of [-1, 1]) {
    stone.box('granite', [1240, 7, 1], [0, QUAY_HEIGHT - 3.52, side * (RIVER_HALF_WIDTH - 0.4)], '#cfc6b6', 0, 7);
    for (const [from, to] of [
      [-620, -7.6],
      [7.6, 620],
    ] as const) {
      stone.box('granite', [to - from, 0.34, 0.75], [(from + to) / 2, QUAY_HEIGHT + 0.16, side * (RIVER_HALF_WIDTH + 0.15)], '#efe6d6', 0, 5);
    }
    for (let x = -136; x <= 108; x += 8) {
      if (Math.abs(x) < 9) continue;
      stone.cylinder('granite', [0.16, 0.22, 0.7], [x, QUAY_HEIGHT + 0.5, side * (RIVER_HALF_WIDTH + 0.5)], '#6d675f', 8);
    }
    // Slipway steps down to the boats.
    for (const x of [-96, -58, 62]) {
      for (let k = 0; k < 6; k += 1) {
        stone.box('granite', [5, 0.36, 0.7], [x, QUAY_HEIGHT - 0.35 - k * 0.36, side * (RIVER_HALF_WIDTH - 1.1 - k * 0.5)], '#cabfac');
      }
    }
  }
  const graniteMaterial = new THREE.MeshLambertMaterial({ map: textures.granite(), vertexColors: true });
  group.add(stone.build({ granite: graniteMaterial }, quality.shadows));
  for (const side of [-1, 1]) {
    const ramp = [RIVER_HALF_WIDTH - 0.5, BRIDGE.lowerHalfLength, 48, 50, 52, BRIDGE.rampEnd].map((az, i) => ({
      x: 0,
      z: side * az,
      y: sampleGroundHeight(0, side * Math.max(az, RIVER_HALF_WIDTH)),
      s: i * 2,
    }));
    add(ribbon(ramp, BRIDGE.halfWidth, 0.05, 0, 3), asphalt);
  }
  return group;
}

// ---------------------------------------------------------------------- river

export interface RiverPalette {
  deep: THREE.Color;
  zenith: THREE.Color;
  horizon: THREE.Color;
  sun: THREE.Color;
  /** Light falling on the houses that the water mirrors. */
  bank: THREE.Color;
}

const RIVER_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  #include <fog_pars_vertex>
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

/**
 * The river mirrors the sky and — by intersecting the reflected ray with the
 * bank — the coloured house fronts and, at night, their windows.
 */
const RIVER_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uNight;
  uniform sampler2D uNormals;
  uniform vec3 uDeep;
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uBank;
  varying vec3 vWorld;
  #include <fog_pars_fragment>

  float hash(float n) { return fract(sin(n * 91.7) * 43758.5453); }

  void main() {
    vec2 p = vWorld.xz;
    vec3 a = texture2D(uNormals, p * 0.028 + vec2(uTime * 0.012, uTime * 0.006)).xyz * 2.0 - 1.0;
    vec3 b = texture2D(uNormals, p * vec2(0.075, 0.06) - vec2(uTime * 0.021, uTime * 0.009)).xyz * 2.0 - 1.0;
    vec3 toEye = cameraPosition - vWorld;
    float dist = length(toEye);
    vec3 view = toEye / dist;
    float calm = 1.0 / (1.0 + dist * 0.009);
    vec2 slope = (a.xy * 0.62 + b.xy * 0.5) * (0.06 + 0.24 * calm);
    vec3 normal = normalize(vec3(slope.x, 1.0, slope.y));
    vec3 ray = reflect(-view, normal);
    ray.y = abs(ray.y) + 0.015;

    float fresnel = 0.05 + 0.95 * pow(1.0 - clamp(dot(normal, view), 0.0, 1.0), 4.0);
    vec3 sky = mix(uHorizon, uZenith, pow(clamp(ray.y, 0.0, 1.0), 0.55));

    // Where does the reflected ray meet the bank?
    float edge = ray.z < 0.0 ? -66.0 : 68.0;
    float t = (edge - vWorld.z) / (abs(ray.z) < 0.02 ? sign(ray.z) * 0.02 + 0.0001 : ray.z);
    vec2 hit = vec2(vWorld.x + ray.x * t, ray.y * t);
    float plot = floor(hit.x / 5.2);
    float tone = hash(plot + edge);
    vec3 front = tone < 0.25 ? vec3(0.79, 0.4, 0.25) : tone < 0.5 ? vec3(0.9, 0.7, 0.34) : tone < 0.72 ? vec3(0.93, 0.87, 0.75) : vec3(0.42, 0.52, 0.66);
    front = mix(front, vec3(0.5, 0.46, 0.38), smoothstep(11.0, 17.0, hit.y));
    float roofline = 13.0 + hash(plot * 3.1 + 2.0) * 4.0;
    float hills = 30.0;
    float city = 1.0 - smoothstep(roofline, roofline + 3.0, hit.y);
    float land = 1.0 - smoothstep(hills * 0.6, hills * 1.25, hit.y);
    float reach = step(abs(hit.x), 640.0);
    vec3 mirrored = mix(sky, uBank * vec3(0.46, 0.44, 0.36), land * reach * 0.75);
    mirrored = mix(mirrored, uBank * front, city * reach * 0.85);
    vec2 pane = fract(vec2(hit.x / 1.75, hit.y / 3.1));
    float lit = step(0.52, hash(floor(hit.x / 1.75) * 1.7 + floor(hit.y / 3.1) * 13.0));
    float window = step(0.25, pane.x) * step(pane.x, 0.75) * lit * city * reach;
    mirrored += vec3(1.0, 0.62, 0.26) * window * uNight * 1.5;

    vec3 body = uDeep * (0.82 + 0.5 * a.x * calm);
    vec3 color = mix(body, mirrored, clamp(fresnel * 0.95 + 0.06, 0.0, 1.0));

    float glint = max(dot(ray, uSunDir), 0.0);
    color += uSunColor * (pow(glint, 420.0) * 5.0 + pow(glint, 60.0) * 0.55 + pow(glint, 9.0) * 0.1);

    // Foam lace where the current meets the quays.
    float shore = smoothstep(39.6, 41.6, abs(p.y) + a.x * 0.9);
    color = mix(color, uHorizon * 0.9 + 0.08, shore * 0.35);

    // Same un-tone-mapped convention as the sky dome and three.js fog.
    gl_FragColor = vec4(color / (1.0 + max(max(color.r, color.g), color.b) * 0.12), 1.0);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export class River {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(textures: PortoTextures) {
    const material = new THREE.ShaderMaterial({
      vertexShader: RIVER_VERTEX,
      fragmentShader: RIVER_FRAGMENT,
      fog: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uTime: { value: 0 },
        uNight: { value: 0 },
        uNormals: { value: null },
        uDeep: { value: new THREE.Color() },
        uZenith: { value: new THREE.Color() },
        uHorizon: { value: new THREE.Color() },
        uSunColor: { value: new THREE.Color() },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uBank: { value: new THREE.Color() },
      },
    });
    material.uniforms.uNormals!.value = textures.riverNormals();
    const geometry = new THREE.PlaneGeometry(1500, RIVER_HALF_WIDTH * 2 + 1, 60, 4).rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geometry, material);
  }

  setPalette(palette: RiverPalette, sunDirection: THREE.Vector3, night: number): void {
    const u = this.mesh.material.uniforms;
    (u.uDeep!.value as THREE.Color).copy(palette.deep);
    (u.uZenith!.value as THREE.Color).copy(palette.zenith);
    (u.uHorizon!.value as THREE.Color).copy(palette.horizon);
    (u.uSunColor!.value as THREE.Color).copy(palette.sun);
    (u.uBank!.value as THREE.Color).copy(palette.bank);
    (u.uSunDir!.value as THREE.Vector3).copy(sunDirection);
    u.uNight!.value = night;
  }

  update(elapsed: number): void {
    this.mesh.material.uniforms.uTime!.value = elapsed;
  }
}
