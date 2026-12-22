/** Airborne water: rail spray, lip plumes, barrel spit, wipeout bursts — and the board's trail. */
import * as THREE from 'three';
import { ENV_GLSL, type EnvUniforms } from './atmosphere';
import type { WaveParams } from './types';
import { waveHeight, waveCrestZ } from './waveMath';

const SPRAY_VERTEX = /* glsl */ `
attribute float size;
attribute vec4 look;
uniform float uPixels;
uniform float uMaxSize;
varying vec4 vLook;
varying vec3 vWorld;
void main() {
  if (size <= 0.0) {
    vLook = vec4(0.0);
    vWorld = position;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }
  vLook = look;
  vWorld = position;
  vec4 mv = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float s = size * uPixels / max(-mv.z, 0.4);
  // Clouds that would swallow the lens thin out instead of covering the screen.
  vLook.x *= clamp(uMaxSize * 1.6 / max(s, 1.0), 0.0, 1.0) * smoothstep(0.6, 3.5, -mv.z);
  gl_PointSize = clamp(s, 1.0, uMaxSize);
}
`;

const SPRAY_FRAGMENT = /* glsl */ `
${ENV_GLSL}
varying vec4 vLook;
varying vec3 vWorld;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = length(c);
  if (r > 1.0) discard;
  float n = texture2D(uNoise, gl_PointCoord * 0.31 + vLook.yz).r;
  float cloud = (1.0 - smoothstep(0.1, 1.0, r + (n - 0.5) * 1.1)) * (1.0 - smoothstep(0.62, 1.0, r));
  // look.w: 0 = billowing cloud, 1 = a handful of separate drops.
  vec2 g = gl_PointCoord * 9.0 + vLook.yz * 37.0;
  vec4 seed = texture2D(uNoise, (floor(g) + 0.5) * 0.137);
  float drop = length(fract(g) - 0.5 - (seed.gb - 0.5) * 0.5) / (0.1 + 0.26 * fract(seed.r * 7.0));
  float drops = (1.0 - smoothstep(0.35, 1.0, drop)) * step(0.45, fract(seed.r * 13.0)) * (1.0 - smoothstep(0.3, 1.0, r));
  float a = vLook.x * mix(cloud, drops, vLook.w);
  if (a < 0.01) discard;
  float top = clamp(0.5 - c.y * 0.45 + (n - 0.5) * 0.7, 0.0, 1.0);
  vec3 toPoint = vWorld - cameraPosition;
  float back = pow(max(dot(normalize(toPoint), uSunDir), 0.0), 6.0);
  vec3 color = (mix(uZenith, uHorizon, 0.6) * 0.62 + 0.18) * mix(0.72, 1.05, top) + uSunColor * (0.17 * top + 0.32 * back);
  gl_FragColor = vec4(applyHaze(color, toPoint), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  size: number;
  grow: number;
  alpha: number;
  /** 0 = mist, 1 = drops. */
  wet: number;
  gravity: number;
  drag: number;
}

/** Fixed-size particle pool; the oldest particles are recycled first. */
export class SprayPool {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly count: number;
  private readonly position: Float32Array;
  private readonly size: Float32Array;
  private readonly look: Float32Array;
  private readonly velocity: Float32Array;
  /** age, life, start size, growth, alpha, gravity, drag */
  private readonly spec: Float32Array;
  private readonly live: readonly THREE.BufferAttribute[];
  private cursor = 0;

  constructor(count: number, env: EnvUniforms) {
    this.count = count;
    this.position = new Float32Array(count * 3);
    this.size = new Float32Array(count);
    this.look = new Float32Array(count * 4);
    this.velocity = new Float32Array(count * 3);
    this.spec = new Float32Array(count * 7);
    const geometry = new THREE.BufferGeometry();
    const dynamic = (array: Float32Array, width: number): THREE.BufferAttribute =>
      new THREE.BufferAttribute(array, width).setUsage(THREE.DynamicDrawUsage);
    const position = dynamic(this.position, 3);
    const size = dynamic(this.size, 1);
    const look = dynamic(this.look, 4);
    this.live = [position, size, look];
    geometry.setAttribute('position', position);
    geometry.setAttribute('size', size);
    geometry.setAttribute('look', look);
    const material = new THREE.ShaderMaterial({
      vertexShader: SPRAY_VERTEX,
      fragmentShader: SPRAY_FRAGMENT,
      uniforms: { ...env, uPixels: { value: 1 }, uMaxSize: { value: 256 } },
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  /** `pixels` = device pixels covered by one metre at one metre from the lens. */
  setLens(pixels: number, maxSize: number): void {
    const { uPixels, uMaxSize } = this.points.material.uniforms;
    if (uPixels) uPixels.value = pixels;
    if (uMaxSize) uMaxSize.value = maxSize;
  }

  emit(p: Puff): void {
    const i = this.cursor;
    this.cursor = (i + 1) % this.count;
    const i3 = i * 3;
    this.position[i3] = p.x;
    this.position[i3 + 1] = p.y;
    this.position[i3 + 2] = p.z;
    this.velocity[i3] = p.vx;
    this.velocity[i3 + 1] = p.vy;
    this.velocity[i3 + 2] = p.vz;
    const i7 = i * 7;
    this.spec[i7] = 0;
    this.spec[i7 + 1] = p.life;
    this.spec[i7 + 2] = p.size;
    this.spec[i7 + 3] = p.grow;
    this.spec[i7 + 4] = p.alpha;
    this.spec[i7 + 5] = p.gravity;
    this.spec[i7 + 6] = p.drag;
    const i4 = i * 4;
    this.look[i4] = 0;
    this.look[i4 + 1] = Math.random();
    this.look[i4 + 2] = Math.random();
    this.look[i4 + 3] = p.wet;
  }

  update(dt: number): void {
    const { position, velocity, spec, size, look } = this;
    for (let i = 0; i < this.count; i += 1) {
      const s = i * 7;
      const life = spec[s + 1] ?? 0;
      if (life <= 0) continue;
      const age = (spec[s] ?? 0) + dt;
      spec[s] = age;
      if (age >= life) {
        spec[s + 1] = 0;
        size[i] = 0;
        look[i * 4] = 0;
        continue;
      }
      const k = i * 3;
      const slow = Math.exp(-(spec[s + 6] ?? 0) * dt);
      const vx = (velocity[k] ?? 0) * slow;
      const vy = (velocity[k + 1] ?? 0) * slow - (spec[s + 5] ?? 0) * dt;
      const vz = (velocity[k + 2] ?? 0) * slow;
      velocity[k] = vx;
      velocity[k + 1] = vy;
      velocity[k + 2] = vz;
      position[k] = (position[k] ?? 0) + vx * dt;
      position[k + 1] = (position[k + 1] ?? 0) + vy * dt;
      position[k + 2] = (position[k + 2] ?? 0) + vz * dt;
      const f = age / life;
      size[i] = (spec[s + 2] ?? 0) * (1 + (spec[s + 3] ?? 0) * f);
      look[i * 4] = (spec[s + 4] ?? 0) * Math.min(f * 9, 1) * (1 - f) ** 1.3;
    }
    for (const attribute of this.live) attribute.needsUpdate = true;
  }

  clear(): void {
    this.spec.fill(0);
    this.size.fill(0);
    this.look.fill(0);
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
    this.points.removeFromParent();
  }
}

// ----------------------------------------------------------------- board trail

const TRAIL_POINTS = 84;
const TRAIL_SECONDS = 2.6;

const TRAIL_VERTEX = /* glsl */ `
attribute vec3 trail;
varying vec3 vTrail;
varying vec3 vWorld;
void main() {
  vTrail = trail;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  gl_Position.z -= 0.0006 * gl_Position.w;
}
`;
const TRAIL_FRAGMENT = /* glsl */ `
${ENV_GLSL}
uniform float uBeam;
varying vec3 vTrail;
varying vec3 vWorld;
void main() {
  float side = abs(vTrail.x);
  // Measured in metres across as well as along, so the froth keeps its grain as the line spreads.
  float across = vTrail.x * uBeam;
  float lace = texture2D(uNoise, vec2(across * 0.16, vTrail.z * 0.07)).a;
  lace = mix(lace, texture2D(uNoise, vec2(across * 0.43 + 0.2, vTrail.z * 0.19 + across * 0.05)).a, 0.5);
  float soft = texture2D(uNoise, vec2(vTrail.x * 0.09 + 0.4, vTrail.z * 0.035)).r;
  float core = 1.0 - smoothstep(0.1, 1.0, side + (soft - 0.5) * 0.9);
  float a = vTrail.y * core * smoothstep(0.2, 0.75, lace * 0.55 + soft * 0.55 + vTrail.y * 0.3);
  a *= smoothstep(2.0, 7.0, length(vWorld - cameraPosition));
  if (a < 0.01) discard;
  vec3 color = mix(uZenith, uHorizon, 0.6) * 0.66 + uSunColor * 0.2 + 0.16;
  gl_FragColor = vec4(applyHaze(color, vWorld - cameraPosition), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

interface TrailPoint {
  x: number;
  z: number;
  age: number;
  power: number;
  mark: number;
}

/** The white line a board draws on the wall. It belongs to the water, so the wave lifts it away. */
export class BoardTrail {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private points: TrailPoint[] = [];
  private readonly position = new Float32Array(TRAIL_POINTS * 6);
  private readonly trail = new Float32Array(TRAIL_POINTS * 6);
  private sinceLast = 0;
  private mark = 0;

  /** `beam` widens the line for anything broader than a board; `reach` is how far over the back of the wave it survives. */
  constructor(env: EnvUniforms, private readonly beam = 1, private readonly reach = 4) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('trail', new THREE.BufferAttribute(this.trail, 3).setUsage(THREE.DynamicDrawUsage));
    const index: number[] = [];
    for (let i = 0; i < TRAIL_POINTS - 1; i += 1) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geometry.setIndex(index);
    geometry.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: TRAIL_VERTEX,
        fragmentShader: TRAIL_FRAGMENT,
        uniforms: { ...env, uBeam: { value: beam } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  /** `power` 0 stops drawing; `drift` is how fast the water runs up the face. */
  update(p: WaveParams, x: number, z: number, power: number, drift: number, dt: number): void {
    let write = 0;
    for (let i = 0; i < this.points.length; i += 1) {
      const point = this.points[i]!;
      point.z += drift * dt;
      point.age += dt;
      if (point.age < TRAIL_SECONDS && point.z < waveCrestZ(point.x) + this.reach) {
        this.points[write] = point;
        write += 1;
      }
    }
    this.points.length = write;
    this.sinceLast += dt;
    const head = this.points[0];
    if (power > 0 && (!head || this.sinceLast > TRAIL_SECONDS / TRAIL_POINTS)) {
      this.sinceLast = 0;
      this.mark += head ? Math.hypot(x - head.x, z - head.z) : 0;
      this.points.unshift({ x, z, age: 0, power, mark: this.mark });
      if (this.points.length > TRAIL_POINTS) this.points.pop();
    } else if (power > 0 && head) {
      head.x = x;
      head.z = z;
    }

    const n = this.points.length;
    for (let i = 0; i < n; i += 1) {
      const point = this.points[i]!;
      // A wide reach for the direction, so a sudden swerve cannot fold the ribbon over itself.
      const a = this.points[Math.max(i - 3, 0)]!;
      const b = this.points[Math.min(i + 3, n - 1)]!;
      const tx = b.x - a.x;
      const tz = b.z - a.z;
      const length = Math.hypot(tx, tz) || 1;
      const half = this.beam * (0.32 + point.age * (0.5 + 1.1 * point.power) * (this.beam > 1 ? 0.6 : 1));
      const alpha = Math.min(0.3 + point.power, 1) * (1 - point.age / TRAIL_SECONDS) ** 1.4 * Math.min(i / 2, (n - 1 - i) / 5, 1);
      for (const side of [-1, 1]) {
        const k = i * 6 + (side > 0 ? 3 : 0);
        const px = point.x - (tz / length) * half * side;
        const pz = point.z + (tx / length) * half * side;
        this.position[k] = px;
        this.position[k + 1] = waveHeight(p, px, pz) + 0.07;
        this.position[k + 2] = pz;
        this.trail[k] = side;
        this.trail[k + 1] = alpha;
        this.trail[k + 2] = point.mark;
      }
    }
    const { geometry } = this.mesh;
    geometry.setDrawRange(0, Math.max(n - 1, 0) * 6);
    geometry.getAttribute('position').needsUpdate = true;
    geometry.getAttribute('trail').needsUpdate = true;
  }

  clear(): void {
    this.points = [];
    this.mesh.geometry.setDrawRange(0, 0);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
