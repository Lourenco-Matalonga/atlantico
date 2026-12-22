/** Street-level architecture: real footprints dressed with Porto façades, drawn by one shader. */
import * as THREE from 'three';
import type { Building } from './buildingTiles';
import { clamp } from './geoPhysics';
import type { LngLat } from './types';

/**
 * Metres per degree in web-mercator, which is what the map draws with. (The simulation uses
 * the ellipsoid's 111,132 m per degree of latitude; over a block the two agree to centimetres.)
 */
const DRAWN_M_PER_DEG = 111_319.49;
/** Walls start below ground, so a sloping street never shows daylight under a house. */
const FOUNDATION_M = 9;
/** Sits just proud of the map's own extrusions, so the two never fight over a pixel. */
const PROUD_M = 0.15;
const ROOF_PROUD_M = 0.5;
const TILED_ROOF_MAX_M = 26;

const VERTEX = /* glsl */ `
  // x: ground under the building, y: street level along this wall
  attribute vec2 aGround;
  attribute vec4 aFacade;
  varying float vAlong;
  flat varying vec4 vHouse;
  varying vec3 vNormalLocal;
  varying float vHeight;
  void main() {
    vAlong = aFacade.x;
    float lift = aGround.x - aGround.y;
    vHouse = vec4(aFacade.yzw, lift);
    vNormalLocal = normal;
    vHeight = position.y + lift;
    vec4 world = modelMatrix * vec4(position.x, position.y + aGround.x, position.z, 1.0);
    gl_Position = projectionMatrix * viewMatrix * world;
    // The map stands its plain extrusions on a slightly different spot of the slope. Win the
    // depth test against them by testing as if a little nearer, without moving on screen.
    vec4 nearer = projectionMatrix * viewMatrix * vec4(mix(world.xyz, cameraPosition, 0.025), 1.0);
    gl_Position.z = nearer.z / nearer.w * gl_Position.w;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uSun;
  uniform vec3 uSky;
  uniform vec3 uBounce;
  uniform vec3 uGlass;
  uniform float uNight;
  varying float vAlong;
  // x: wall length (0 = roof), y: building height, z: finish code + seed, w: how far the street lies below the
  // building's own ground. Flat, or rounding makes windows flicker.
  flat varying vec4 vHouse;
  varying vec3 vNormalLocal;
  varying float vHeight;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 srgb(float r, float g, float b) { return pow(vec3(r, g, b), vec3(2.2)); }

  /** 1 inside a centred box, with edges one pixel soft. */
  float box(vec2 p, vec2 halfSize, vec2 px) {
    vec2 d = smoothstep(halfSize + px * 0.6, halfSize - px * 0.6, abs(p));
    return d.x * d.y;
  }

  vec3 plaster(float s) {
    if (s < 0.16) return srgb(0.93, 0.89, 0.80);
    if (s < 0.28) return srgb(0.91, 0.76, 0.47);
    if (s < 0.40) return srgb(0.56, 0.68, 0.80);
    if (s < 0.50) return srgb(0.80, 0.53, 0.42);
    if (s < 0.60) return srgb(0.88, 0.70, 0.62);
    if (s < 0.70) return srgb(0.62, 0.72, 0.62);
    if (s < 0.82) return srgb(0.96, 0.95, 0.92);
    if (s < 0.91) return srgb(0.72, 0.69, 0.64);
    return srgb(0.72, 0.30, 0.24);
  }

  void main() {
    float along = vAlong;
    float wall = vHouse.x;
    bool modern = vHouse.y >= ${TILED_ROOF_MAX_M.toFixed(1)};
    // Storeys count from the street in front, so doors meet the pavement on any slope.
    float tall = vHouse.y + vHouse.w;
    float finish = floor(vHouse.z);
    float seed = fract(vHouse.z);
    vec2 px = max(fwidth(vec2(along, vHeight)), vec2(1e-4));
    float far = smoothstep(0.22, 0.8, max(px.x, px.y));
    vec3 granite = srgb(0.74, 0.71, 0.66);
    vec3 color;
    vec3 glow = vec3(0.0);

    if (wall <= 0.0) {
      bool tiled = !modern && fract(seed * 7.31) > 0.1;
      vec3 base = tiled
        ? mix(srgb(0.66, 0.39, 0.29), srgb(0.78, 0.52, 0.40), fract(seed * 13.7))
        : srgb(0.70, 0.68, 0.65);
      float channel = tiled ? 0.82 + 0.18 * sin(along * 24.0) : 1.0;
      color = base * mix(channel, 0.9, smoothstep(0.03, 0.12, px.x));
    } else {
      vec3 paint = modern ? mix(srgb(0.86, 0.84, 0.80), srgb(0.70, 0.72, 0.75), fract(seed * 5.3)) : plaster(fract(seed * 3.77));
      if (finish > 0.5) paint = mix(srgb(0.66, 0.61, 0.54), srgb(0.76, 0.72, 0.65), hash(floor(vec2(along / 0.9, vHeight / 0.45))) * (1.0 - far));
      // Every fourth old house wears azulejos.
      if (!modern && finish < 0.5 && fract(seed * 17.3) < 0.25) {
        vec2 t = fract(vec2(along, vHeight) / 0.22) - 0.5;
        float motif = smoothstep(0.30, 0.22, abs(length(t) - 0.24) * 2.6);
        vec3 tile = mix(srgb(0.93, 0.94, 0.94), srgb(0.38, 0.54, 0.74), motif);
        paint = mix(tile, srgb(0.74, 0.80, 0.87), smoothstep(0.02, 0.07, max(px.x, px.y)));
      }
      color = paint;

      if (wall > 1.5 && tall > 2.4 && finish < 1.5 && vHeight > 0.0) {
        float floors = max(1.0, floor(tall / 3.2 + 0.4));
        float bays = max(1.0, floor(wall / (modern ? 3.0 : 2.35) + 0.4));
        vec2 size = vec2(wall / bays, tall / floors);
        vec2 grid = vec2(along, vHeight) / size;
        vec2 id = floor(grid);
        vec2 p = (fract(grid) - 0.5) * size;
        bool ground = id.y < 0.5;
        vec2 opening = modern ? vec2(size.x * 0.36, 0.8) : vec2(min(0.55, size.x * 0.3), 0.95);
        if (ground) {
          opening = vec2(min(size.x * 0.34, 0.85), min(1.3, size.y * 0.42));
          p.y = vHeight - opening.y;
        }
        float surround = modern ? 0.0 : box(p, opening + 0.17, px);
        float hole = box(p, opening, px);
        float pane = box(p, opening - 0.07, px);
        vec2 q = abs(p);
        float bars = 1.0 - smoothstep(0.025, 0.025 + px.x, q.x);
        bars = max(bars, 1.0 - smoothstep(0.025, 0.025 + px.y, abs(p.y - opening.y * 0.3)));

        float room = hash(id + seed * 91.0);
        vec3 glass = mix(srgb(0.13, 0.17, 0.21), uGlass, 0.25 + 0.35 * fract(vHeight / tall) + 0.2 * room);
        if (ground && room > 0.35) glass = room > 0.7 ? srgb(0.20, 0.32, 0.26) : srgb(0.36, 0.22, 0.15);
        vec3 frame = ground ? glass * 0.8 : srgb(0.95, 0.94, 0.90);

        vec3 detailed = mix(color, granite, surround);
        detailed = mix(detailed, frame, hole);
        detailed = mix(detailed, mix(glass, frame, bars), pane);
        // Wrought-iron balconies on some of the old houses.
        if (!modern && !ground && finish < 0.5 && fract(seed * 29.1) < 0.45) {
          float rail = box(p + vec2(0.0, opening.y - 0.45), vec2(opening.x + 0.3, 0.45), px);
          float iron = max(step(0.86, abs(p.y + opening.y - 0.45) / 0.45), step(0.72, abs(fract(along / 0.16) - 0.5) * 2.0));
          detailed = mix(detailed, srgb(0.12, 0.14, 0.14), rail * mix(iron, 0.35, smoothstep(0.03, 0.09, px.x)) * 0.85);
        }
        float share = 4.0 * opening.x * opening.y / (size.x * size.y);
        color = mix(detailed, mix(color, glass, share), far);

        float lit = uNight * step(ground ? 0.55 : 0.6, hash(id.yx + seed * 37.0));
        vec3 lamp = mix(srgb(1.0, 0.74, 0.42), srgb(1.0, 0.88, 0.66), room);
        glow = lamp * lit * mix(pane * (1.0 - bars * 0.7), share, far) * 0.95;
      }
      if (!modern) {
        float trim = max(smoothstep(tall - 0.45, tall - 0.4, vHeight), 1.0 - smoothstep(0.55, 0.6, vHeight));
        trim = max(trim, 1.0 - smoothstep(0.24, 0.26 + px.x, min(along, wall - along)));
        color = mix(color, granite, trim * (1.0 - far * 0.5) * 0.85);
      }
    }

    vec3 n = normalize(vNormalLocal);
    float direct = max(dot(n, uSunDir), 0.0);
    vec3 light = uSun * direct + mix(uBounce, uSky, n.y * 0.5 + 0.5);
    // Streets are darker at the bottom than under the open sky.
    light *= wall > 0.0 ? mix(0.72, 1.0, smoothstep(-1.0, 7.0, vHeight)) : 1.0;
    gl_FragColor = vec4(color * light + glow, 1.0);
    #include <colorspace_fragment>
  }
`;

export interface FacadeLight {
  sunDirection: THREE.Vector3;
  sun: THREE.ColorRepresentation;
  sunStrength: number;
  sky: THREE.ColorRepresentation;
  bounce: THREE.ColorRepresentation;
  glass: THREE.ColorRepresentation;
  night: number;
}

export class FacadeMaterial extends THREE.ShaderMaterial {
  constructor() {
    super({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSun: { value: new THREE.Color() },
        uSky: { value: new THREE.Color() },
        uBounce: { value: new THREE.Color() },
        uGlass: { value: new THREE.Color() },
        uNight: { value: 0 },
      },
    });
  }

  setLight(light: FacadeLight): void {
    const u = this.uniforms;
    (u.uSunDir!.value as THREE.Vector3).copy(light.sunDirection);
    (u.uSun!.value as THREE.Color).set(light.sun).multiplyScalar(light.sunStrength);
    (u.uSky!.value as THREE.Color).set(light.sky);
    (u.uBounce!.value as THREE.Color).set(light.bounce);
    (u.uGlass!.value as THREE.Color).set(light.glass);
    u.uNight!.value = light.night;
  }
}

/** Where one building's vertices live, so its base can follow the terrain as detail streams in. */
interface Footing {
  center: LngLat;
  start: number;
  count: number;
  /** End points of each wall, in vertex order (two triangles per wall, before the roof). */
  walls: readonly (readonly [LngLat, LngLat])[];
}

const VERTICES_PER_WALL = 6;

/** A city block's worth of buildings in local metres around `origin` (+x east, +y up, +z south). */
export class FacadeBlock {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, FacadeMaterial>;
  private readonly footings: Footing[] = [];
  private readonly ground: THREE.BufferAttribute;

  constructor(
    readonly origin: LngLat,
    buildings: readonly Building[],
    material: FacadeMaterial,
  ) {
    const out: Vertices = { position: [], normal: [], facade: [] };
    const lngScale = DRAWN_M_PER_DEG * Math.cos((origin[1] * Math.PI) / 180);
    for (const building of buildings) {
      const start = out.position.length / 3;
      const rings = building.rings.map((ring) => ring.map(([lng, lat]): Point => [(lng - origin[0]) * lngScale, (lat - origin[1]) * DRAWN_M_PER_DEG]));
      const walls = addWalls(out, rings, building);
      addRoof(out, rings, building);
      this.footings.push({ center: building.center, start, count: out.position.length / 3 - start, walls });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3));
    geometry.setAttribute('aFacade', new THREE.Float32BufferAttribute(out.facade, 4));
    this.ground = new THREE.Float32BufferAttribute(new Float32Array((out.position.length / 3) * 2), 2);
    geometry.setAttribute('aGround', this.ground);
    geometry.computeBoundingSphere();
    this.mesh = new THREE.Mesh(geometry, material);
  }

  /** Stand every building on the terrain as it is drawn right now. Returns true if any moved. */
  settle(groundAt: (at: LngLat) => number | null): boolean {
    let changed = false;
    let sum = 0;
    for (const { center, start, count, walls } of this.footings) {
      const ground = groundAt(center) ?? 0;
      sum += ground;
      if (Math.abs(this.ground.getX(start) - ground) < 0.05) continue;
      changed = true;
      for (let i = 0; i < count; i += 1) this.ground.setXY(start + i, ground, ground);
      walls.forEach(([a, b], wall) => {
        const street = clamp(Math.min(groundAt(a) ?? ground, groundAt(b) ?? ground), ground - FOUNDATION_M, ground + FOUNDATION_M);
        for (let i = 0; i < VERTICES_PER_WALL; i += 1) this.ground.setY(start + wall * VERTICES_PER_WALL + i, street);
      });
    }
    if (!changed) return false;
    this.ground.needsUpdate = true;
    const sphere = this.mesh.geometry.boundingSphere!;
    sphere.center.y = sum / this.footings.length;
    sphere.radius = Math.max(sphere.radius, 130);
    return true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
  }
}

/** East and north, metres. */
type Point = readonly [number, number];

interface Vertices {
  position: number[];
  normal: number[];
  facade: number[];
}

/** Whole part of the shader's seed. */
const FINISH_CODE: Record<Building['finish'], number> = { house: 0, stone: 1, 'blank-stone': 2 };

type Corner = readonly [x: number, y: number, z: number, along: number];

function triangle(out: Vertices, a: Corner, b: Corner, c: Corner, n: readonly [number, number, number], wall: number, building: Building): void {
  for (const [x, y, z, along] of [a, b, c]) {
    out.position.push(x, y, z);
    out.normal.push(...n);
    out.facade.push(along, wall, building.heightM, building.seed + FINISH_CODE[building.finish]);
  }
}

/** Returns the end points of every wall it added. */
function addWalls(out: Vertices, rings: readonly (readonly Point[])[], building: Building): [LngLat, LngLat][] {
  const walls: [LngLat, LngLat][] = [];
  const bottom = building.minHeightM > 0 ? building.minHeightM : -FOUNDATION_M;
  const top = building.heightM + ROOF_PROUD_M;
  for (const [r, ring] of rings.entries()) {
    for (let i = 0; i < ring.length; i += 1) {
      const next = (i + 1) % ring.length;
      const [ax, ay] = ring[i]!;
      const [bx, by] = ring[next]!;
      const length = Math.hypot(bx - ax, by - ay);
      if (length < 0.05) continue;
      // The building is on the left, so the wall faces right.
      const ex = (by - ay) / length;
      const north = -(bx - ax) / length;
      const px = ex * PROUD_M;
      const pz = -north * PROUD_M;
      const a0: Corner = [ax + px, bottom, -ay + pz, 0];
      const b0: Corner = [bx + px, bottom, -by + pz, length];
      const a1: Corner = [ax + px, top, -ay + pz, 0];
      const b1: Corner = [bx + px, top, -by + pz, length];
      const n = [ex, 0, -north] as const;
      triangle(out, a0, b0, b1, n, length, building);
      triangle(out, a0, b1, a1, n, length, building);
      walls.push([building.rings[r]![i]!, building.rings[r]![next]!]);
    }
  }
  return walls;
}

function addRoof(out: Vertices, rings: readonly (readonly Point[])[], building: Building): void {
  const top = building.heightM + ROOF_PROUD_M;
  const outer = rings[0]!;
  if (rings.length === 1 && outer.length === 4 && building.heightM < TILED_ROOF_MAX_M && addHipRoof(out, outer, top, building)) return;

  const contour = outer.map(([x, y]) => new THREE.Vector2(x, y));
  const holes = rings.slice(1).map((ring) => ring.map(([x, y]) => new THREE.Vector2(x, y)));
  const points = [contour, ...holes].flat();
  for (const face of THREE.ShapeUtils.triangulateShape(contour, holes)) {
    const [a, b, c] = face.map((i) => points[i!]!) as [THREE.Vector2, THREE.Vector2, THREE.Vector2];
    const ccw = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y) > 0;
    const corner = (p: THREE.Vector2): Corner => [p.x, top, -p.y, p.x];
    triangle(out, corner(a), corner(ccw ? b : c), corner(ccw ? c : b), [0, 1, 0], 0, building);
  }
}

/** Four-sided houses get a proper hipped roof, which is most of old Porto. */
function addHipRoof(out: Vertices, ring: readonly Point[], top: number, building: Building): boolean {
  const side = (i: number): number => Math.hypot(ring[(i + 1) % 4]![0] - ring[i]![0], ring[(i + 1) % 4]![1] - ring[i]![1]);
  // Start from a long side, so 0→1 and 2→3 are the eaves and the ridge runs between the short ends.
  const first = side(0) + side(2) >= side(1) + side(3) ? 0 : 1;
  const p = [0, 1, 2, 3].map((i) => ring[(first + i) % 4]!) as [Point, Point, Point, Point];
  const long = (side(first) + side((first + 2) % 4)) / 2;
  const short = (side((first + 1) % 4) + side((first + 3) % 4)) / 2;
  if (short < 2.5 || long > 60) return false;

  const rise = Math.min(Math.max(short * 0.2, 0.7), 2.6);
  const inset = Math.min(0.5, (short * 0.5) / long);
  const start: Point = [(p[3][0] + p[0][0]) / 2, (p[3][1] + p[0][1]) / 2];
  const end: Point = [(p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2];
  const ridge = (t: number): Point => [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t];
  const r0 = ridge(inset);
  const r1 = ridge(1 - inset);

  const face = (eaveA: Point, eaveB: Point, ...ridgePoints: Point[]): void => {
    const length = Math.hypot(eaveB[0] - eaveA[0], eaveB[1] - eaveA[1]) || 1;
    const ux = (eaveB[0] - eaveA[0]) / length;
    const uy = (eaveB[1] - eaveA[1]) / length;
    const corner = ([x, y]: Point, height: number): Corner => [x, height, -y, x * ux + y * uy];
    const a = corner(eaveA, top);
    const b = corner(eaveB, top);
    const run = Math.abs((ridgePoints[0]![0] - eaveA[0]) * uy - (ridgePoints[0]![1] - eaveA[1]) * ux) || 1;
    const scale = 1 / Math.hypot(rise, run);
    const n = [uy * rise * scale, run * scale, ux * rise * scale] as const;
    const c = corner(ridgePoints[0]!, top + rise);
    triangle(out, a, b, c, n, 0, building);
    if (ridgePoints[1]) triangle(out, a, c, corner(ridgePoints[1], top + rise), n, 0, building);
  };
  face(p[0], p[1], r1, r0);
  face(p[1], p[2], r1);
  face(p[2], p[3], r0, r1);
  face(p[3], p[0], r0);
  return true;
}
