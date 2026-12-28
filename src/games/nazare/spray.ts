/** Airborne water: rail spray, lip plumes, barrel spit, wipeout bursts — and the board's trail. */
import * as THREE from 'three';
import { ENV_GLSL, type EnvUniforms } from './atmosphere';
import { SAFE_GLSL } from './safeGlsl';
import type { WaveParams } from './types';
import type { WaveUniforms } from './waterShader';
import { WAVE_GLSL, WAVE_UNIFORM_GLSL } from './waveGlsl';
import { smoothstep, waveHeight, waveCrestZ } from './waveMath';

/** Whatever spray hangs between the lens and the rider lets the rider through: how much of it is left. Dozens of drops overlap there, so it has to be next to nothing. */
export const FOCUS_GLSL = /* glsl */ `
uniform vec4 uFocus;
float inTheWay(vec3 mv, float depth, float radius) {
  vec4 focus = viewMatrix * vec4(uFocus.xyz, 1.0);
  float focusDepth = max(-focus.z, 0.4);
  float ahead = smoothstep(-0.3, 0.6, focusDepth - depth);
  float miss = length(mv.xy / depth - focus.xy / focusDepth) * focusDepth;
  return mix(1.0, smoothstep(0.45, 1.5, miss - 0.45 * radius), ahead * uFocus.w);
}
`;

/**
 * One quad per particle. A cloud is a rag of vapour combed out along its flight, with no outline at all; a
 * drop quad holds a few separate droplets, drawn as long as they travel while a shutter is open. Neither
 * is ever a disc, and no two quads carry the same pattern.
 */
const SPRAY_VERTEX = /* glsl */ `
${SAFE_GLSL}
${WAVE_UNIFORM_GLSL}
attribute vec2 corner;
attribute vec3 centre;
attribute vec3 motion;
attribute float size;
attribute float spent;
attribute vec4 look;
uniform float uPixels;
uniform float uMaxSize;
uniform vec3 uSunDir;
varying vec4 vLook;
varying vec3 vWorld;
varying vec3 vQuad;
varying vec4 vShade;
${WAVE_GLSL}
${FOCUS_GLSL}
void main() {
  vLook = look;
  vWorld = centre;
  vQuad = vec3(corner, 1.0);
  vec4 mv = viewMatrix * vec4(centre, 1.0);
  float depth = max(-mv.z, 0.4);
  float pixels = size * uPixels / depth;
  // Anything that would swallow the lens thins out instead: a cloud is a backdrop, never a curtain.
  float shown = clamp(uMaxSize * 1.3 / max(pixels, 1.0), 0.0, 1.0) * smoothstep(0.6, 3.5, depth) * smoothstep(0.5, 1.6, depth / max(size, 0.25));
  float radius = 0.5 * size * min(uMaxSize / max(pixels, 0.001), 1.0);
  // Never thinner than a pixel: distant drops fade instead of flickering.
  float least = 0.75 * depth / uPixels;
  shown *= clamp(radius / least, 0.0, 1.0);
  radius = max(radius, least);
  shown *= inTheWay(mv.xyz, depth, radius);

  vec2 flight = (viewMatrix * vec4(motion, 0.0)).xy;
  // Mist is drawn out along its flight too, if less than a drop: thrown water has a direction.
  float streak = min(length(flight) * mix(0.04, 0.036, look.w), radius * mix(1.35, 4.2, look.w));
  vec2 along = safeUnit(flight);
  vec2 across = vec2(along.y, -along.x);
  vec2 reach = across * corner.x * radius + along * corner.y * (radius + streak);
  mv.xy += reach;
  // A flat puff would be sliced where it meets the sea: it thins out over its own last stretch instead.
  vec3 tip = centre + transpose(mat3(viewMatrix)) * vec3(reach, 0.0);
  float soft = max(radius * 1.3, 0.01);
  float sea = waveHeight(tip.x, tip.z);
  // Measured straight out from the water: over a wall, a metre up may be a hand's breadth out.
  float steep = (waveHeight(tip.x, tip.z + 0.4) - sea) / 0.4;
  float clear = (tip.y - sea) / (sqrt(1.0 + steep * steep) * soft) - 0.12;
  // The thrown lip slices them just the same, from above and from below.
  float out_ = waveCrestZ(tip.x) - tip.z;
  float reach_ = lipOut(tip.x, 1.0);
  if (reach_ > 2.0 && out_ > 0.0 && out_ < reach_ + radius) {
    float s = min(out_ / reach_, 1.0);
    float sheet = lipHeightAt(tip.x, s);
    float slope = (sheet - lipHeightAt(tip.x, max(s - 0.05, 0.0))) / (0.05 * reach_);
    clear = min(clear, abs(tip.y - sheet) / (sqrt(1.0 + slope * slope) * soft) - 0.1);
  }
  float dry = mix(1.0, clear, smoothstep(0.05, 0.22, radius) * (1.0 - 0.7 * look.w));
  vQuad.z = 1.0 + streak / max(radius, 0.001);
  vLook.x = size > 0.0 ? look.x * shown : 0.0;
  // Drops carry their quad's size along, so a big handful is many small beads and not a few big ones.
  vLook.w = look.w > 0.5 ? 1.0 + 2.0 * radius : 0.0;
  // The sun in the quad's own frame, so each rag is lit from the side the sun is on.
  vec2 sun = (viewMatrix * vec4(uSunDir, 0.0)).xy;
  vShade = vec4(dot(sun, across), dot(sun, along), spent, dry);
  gl_Position = size > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const SPRAY_FRAGMENT = /* glsl */ `
${ENV_GLSL}
varying vec4 vLook;
varying vec3 vWorld;
varying vec3 vQuad;
varying vec4 vShade;

/** Soft across, soft at both ends, and never a hard edge anywhere: water seen for a sixtieth of a second. */
float soft(float d) { return safePow(max(1.0 - d * d, 0.0), 2.0); }

void main() {
  if (vLook.x < 0.004) discard;
  vec2 c = vQuad.xy;
  float r = length(c);
  if (r > 1.0) discard;
  vec3 toPoint = vWorld - cameraPosition;
  float back = safePow(max(dot(safeUnit(toPoint), uSunDir), 0.0), 5.0);
  vec3 sky = mix(uZenith, mix(uHorizon, uBelt, 0.5), 0.62) * 0.6 + 0.17;
  vec3 sunTint = mix(vec3(dot(uSunColor, vec3(0.3, 0.55, 0.15))), uSunColor, 0.5);
  float a;
  vec3 color;
  if (vLook.w > 0.5) {
    // A handful of droplets a centimetre across, each smeared along its flight for as long as a shutter is open, with
    // its head still sharp. The quad only says where they are: nothing of its own shape is ever drawn.
    float radius = 0.5 * (vLook.w - 1.0);
    // Thinner than a pixel they fade out instead of flickering.
    float hair = 0.011 / max(radius, 0.02);
    float least = 0.75 * max(fwidth(c.x), 0.0001);
    float width = clamp(hair, least, 0.3);
    float ink = clamp(hair / width, 0.16, 1.0);
    float travel = clamp((vQuad.z - 1.0) / 1.6, 0.0, 1.0);
    vec2 seed = fract(vLook.yz * vec2(91.7, 57.3) + vLook.zy * 13.1);
    float drops = 0.0;
    for (int i = 0; i < 7; i += 1) {
      seed = fract(seed.yx * vec2(7.31, 5.13) + vec2(0.37, 0.71));
      float span = (0.04 + 0.5 * seed.x * seed.y) * travel;
      vec2 head = vec2(1.5 * (seed.x - 0.5), 1.25 * (seed.y - 0.5) + 0.5 * span);
      float w = width * (0.6 + 1.1 * fract(seed.x * 17.3 + seed.y));
      float across = (c.x - head.x) / w;
      float along = (head.y - c.y) / max(span, 0.001);
      float smear = soft(clamp(across, -1.0, 1.0)) * smoothstep(-0.05, 0.02, along) * (1.0 - smoothstep(0.0, 1.0, along));
      // Slow ones are beads. The faster they go the more of the bead is drawn out into its own streak.
      float tip = soft(clamp(length(vec2(c.x - head.x, (c.y - head.y) * vQuad.z)) / (mix(1.5, 0.95, travel) * w), 0.0, 1.0));
      drops = max(drops, max(0.7 * smear * step(0.02, travel), mix(1.0, 0.75, travel) * tip) * (0.45 + 0.55 * fract(seed.y * 23.7)));
    }
    a = vLook.x * drops * ink * (1.0 - smoothstep(0.72, 1.0, r));
    // Each one is a little lens: brighter than the mist it flies in, and a spark against the sun.
    color = sky * 1.02 + sunTint * (0.3 + 0.75 * back);
  } else {
    // Salt mist: vapour combed out along its flight, in the frame it flies in, so every rag of it streams the same way.
    float turn = 0.7 * (vLook.y - 0.5);
    float ct = cos(turn);
    float st = sin(turn);
    vec2 at = mat2(ct, -st, st, ct) * c * vec2(1.0, 0.36 + 0.3 / vQuad.z) + 13.0 * vLook.yz;
    vec4 n = texture2D(uNoise, at * 0.23);
    vec2 curl = (n.gb - 0.5) * 0.16;
#if SPRAY_FINE
    vec4 m = texture2D(uNoise, at * vec2(0.74, 0.5) + curl + vLook.zy * 3.1);
    float mass = 0.6 * n.r + 0.4 * m.r;
#else
    float mass = 0.72 * n.r + 0.28 * n.a;
#endif
    mass = clamp((mass - 0.5) * 1.9 + 0.5, 0.0, 1.0);
    // It thins away from the outside in and then through the middle. No threshold anywhere, or the rim would be a decal.
    float body = exp(-2.6 * r * r) * (1.0 - smoothstep(0.55, 1.0, r));
    float wisp = smoothstep(0.1 + 0.32 * vShade.z, 0.92, mass + 0.26 * (1.0 - r));
    float cloud = body * wisp;
    a = vLook.x * cloud * 1.35;
    // Lit on the side the sun is on, by the slope of its own billows, and right through when it hangs before it.
    vec2 slope = (n.gb - 0.5) * 1.5 + c * 0.45;
    float lit = clamp(0.5 + 0.7 * dot(slope, vShade.xy), 0.0, 1.0);
    color = sky * mix(0.72, 1.02, lit) + sunTint * (0.2 * lit + 0.42 * back * (1.0 - 0.5 * cloud));
  }
  a *= clamp(vShade.w, 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(applyHaze(color, toPoint), min(a, 0.96));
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
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly count: number;
  private readonly position: Float32Array;
  private readonly size: Float32Array;
  /** How much of its life each particle has used, 0..1. */
  private readonly spent: Float32Array;
  private readonly look: Float32Array;
  private readonly velocity: Float32Array;
  /** age, life, start size, growth, alpha, gravity, drag */
  private readonly spec: Float32Array;
  private readonly live: readonly THREE.InstancedBufferAttribute[];
  /** Where the rider is, and how much they matter: shared with everything else that throws water about. */
  readonly focus = new THREE.Vector4();
  private cursor = 0;

  /** `fine` adds a second octave to every cloud: one more texture read a pixel, for machines that can afford it. */
  constructor(count: number, wave: WaveUniforms, env: EnvUniforms, fine = true) {
    this.count = count;
    this.position = new Float32Array(count * 3);
    this.size = new Float32Array(count);
    this.spent = new Float32Array(count);
    this.look = new Float32Array(count * 4);
    this.velocity = new Float32Array(count * 3);
    this.spec = new Float32Array(count * 7);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.instanceCount = count;
    // Nine corners, not four: where it meets the water it has to thin out along a hollow wall, not along a flat one.
    const corners = new Float32Array([-1, -1, 0, -1, 1, -1, -1, 0, 0, 0, 1, 0, -1, 1, 0, 1, 1, 1]);
    // `position` only exists because three counts vertices with it.
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(27), 3));
    geometry.setAttribute('corner', new THREE.BufferAttribute(corners, 2));
    geometry.setIndex([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4, 3, 4, 7, 3, 7, 6, 4, 5, 8, 4, 8, 7]);
    const dynamic = (name: string, array: Float32Array, width: number): THREE.InstancedBufferAttribute => {
      const attribute = new THREE.InstancedBufferAttribute(array, width);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      return attribute;
    };
    this.live = [
      dynamic('centre', this.position, 3),
      dynamic('motion', this.velocity, 3),
      dynamic('size', this.size, 1),
      dynamic('spent', this.spent, 1),
      dynamic('look', this.look, 4),
    ];
    const material = new THREE.ShaderMaterial({
      vertexShader: SPRAY_VERTEX,
      fragmentShader: SPRAY_FRAGMENT,
      uniforms: { ...wave, ...env, uPixels: { value: 1 }, uMaxSize: { value: 256 }, uFocus: { value: this.focus } },
      defines: { SPRAY_FINE: fine ? 1 : 0 },
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  /** `pixels` = device pixels covered by one metre at one metre from the lens. */
  setLens(pixels: number, maxSize: number): void {
    const { uPixels, uMaxSize } = this.mesh.material.uniforms;
    if (uPixels) uPixels.value = pixels;
    if (uMaxSize) uMaxSize.value = maxSize;
  }

  /** Spray between the lens and this point thins out; `strength` 0 lets it hide whatever it likes. */
  setFocus(x: number, y: number, z: number, strength: number): void {
    this.focus.set(x, y, z, strength);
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
    const { position, velocity, spec, size, spent, look } = this;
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
      spent[i] = f;
      // Drops are there from the moment they leave the rail. Vapour takes a moment to form round them.
      look[i * 4] = (spec[s + 4] ?? 0) * Math.min(f * ((look[i * 4 + 3] ?? 0) > 0.5 ? 40 : 9), 1) * (1 - f) ** 1.3;
    }
    for (const attribute of this.live) attribute.needsUpdate = true;
  }

  clear(): void {
    this.spec.fill(0);
    this.size.fill(0);
    this.look.fill(0);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}

// ------------------------------------------------------------------- rail fan

const FAN_POINTS = 48;
const FAN_ROWS = 9;
const FAN_SECONDS = 1.2;
/** How much stronger one slice may be than the next. */
const FAN_STEP = 0.17;
const FALL = 9.8;
const AIR_DRAG = 0.9;

const FAN_VERTEX = /* glsl */ `
attribute vec4 fan;
varying vec4 vFan;
varying vec3 vWorld;
${FOCUS_GLSL}
void main() {
  vFan = fan;
  vWorld = position;
  vec4 mv = viewMatrix * vec4(position, 1.0);
  vFan.z *= inTheWay(mv.xyz, max(-mv.z, 0.4), 0.3);
  gl_Position = projectionMatrix * mv;
}
`;
const FAN_FRAGMENT = /* glsl */ `
${ENV_GLSL}
varying vec4 vFan;
varying vec3 vWorld;
void main() {
  // fan: throw 0 (at the rail) .. 1 (the lip of the fan), age 0..1, strength, metres along the turn.
  float reach = vFan.x;
  float age = vFan.y;
  // Threads run out along the throw and never slide: each belongs to the water that left the rail.
  float comb = texture2D(uNoise, vec2(vFan.w * 0.21, reach * 0.16 + 0.1)).r;
  float hair = texture2D(uNoise, vec2(vFan.w * 0.73 + comb * 0.1, reach * 0.43 + 0.6)).r;
  float bead = texture2D(uNoise, vec2(vFan.w * 1.9, reach * 1.7)).r;
  float body = 0.42 * comb + 0.34 * hair + 0.24 * bead;
  // A sheet of green water at the rail, ropes halfway out, beads at the edge.
  float torn = mix(0.3, 0.72, smoothstep(0.0, 0.8, reach * 0.85 + age * 0.75));
  float a = smoothstep(torn, torn + 0.16, body + 0.04) * mix(0.8, 0.5, reach);
  // It has no outline: the far rim, the old end and a weak throw all come apart thread by thread.
  float ragged = 0.85 * (hair - 0.5) + 0.6 * (bead - 0.5);
  a *= smoothstep(0.0, 0.42, vFan.z + 0.35 * ragged) * smoothstep(0.0, 0.14, vFan.z) * (1.0 - smoothstep(0.3, 0.9, age + ragged)) * (1.0 - smoothstep(0.34, 0.96, reach + ragged));
  // Once it has left the rail the trailing hem is as torn as the leading one.
  a *= mix(1.0, smoothstep(0.04, 0.46, reach + 0.36 * (comb - 0.5)), smoothstep(0.03, 0.16, age));
  vec3 toPoint = vWorld - cameraPosition;
  float away = length(toPoint);
  // From a helicopter its threads are finer than a pixel and would add up to a white slug: it thins to a haze.
  a *= smoothstep(0.8, 3.0, away) * mix(1.0, 0.5, smoothstep(25.0, 80.0, away));
  if (a < 0.01) discard;
  float back = safePow(max(dot(safeUnit(toPoint), uSunDir), 0.0), 5.0);
  vec3 white = mix(uZenith, uHorizon, 0.6) * 0.66 + 0.2 + uSunColor * (0.16 + 0.12 * body + 0.35 * back);
  vec3 glass = uMid * 0.8 + uGlow * uGlowPower * (0.28 + 0.4 * back);
  vec3 color = mix(glass, white * (0.62 + 0.7 * hair), smoothstep(0.1, 0.62, reach * 0.6 + body * 0.6));
  gl_FragColor = vec4(applyHaze(color, toPoint), clamp(a, 0.0, 0.88));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Water leaving the rail at one instant: where, and how fast the farthest drop of it goes. */
export interface RailThrow {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** 0..1 */
  power: number;
}

interface FanPoint extends RailThrow {
  age: number;
  mark: number;
}

/** No two hands' breadths of rail throw equally far: fingers in the rim, `mark` metres along the turn. */
const fingers = (mark: number): number => 0.92 + 0.13 * Math.sin(mark * 1.9) + 0.1 * Math.sin(mark * 4.7 + 1.3) + 0.08 * Math.sin(mark * 9.1 + 0.4);

/** Where water thrown at `share` of full speed has got to after `t` seconds, along one axis. */
export function thrown(from: number, velocity: number, share: number, t: number, fall: number): number {
  const carried = (1 - Math.exp(-AIR_DRAG * t)) / AIR_DRAG;
  return from + velocity * share * carried - 0.5 * fall * t * t;
}

/**
 * The rooster tail. Every slice left the rail together and flies its own arc, slow water near the
 * board and fast water at the rim, so the sheet that joins them curls over exactly as a real one does.
 */
export class RailFan {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private points: FanPoint[] = [];
  private readonly position = new Float32Array(FAN_POINTS * FAN_ROWS * 3);
  private readonly fan = new Float32Array(FAN_POINTS * FAN_ROWS * 4);
  private readonly strength = new Float32Array(FAN_POINTS);
  private sinceLast = 0;
  private mark = 0;

  constructor(env: EnvUniforms, focus = new THREE.Vector4()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('fan', new THREE.BufferAttribute(this.fan, 4).setUsage(THREE.DynamicDrawUsage));
    const index: number[] = [];
    for (let i = 0; i < FAN_POINTS - 1; i += 1) {
      for (let j = 0; j < FAN_ROWS - 1; j += 1) {
        const a = i * FAN_ROWS + j;
        index.push(a, a + 1, a + FAN_ROWS, a + 1, a + FAN_ROWS + 1, a + FAN_ROWS);
      }
    }
    geometry.setIndex(index);
    geometry.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({ vertexShader: FAN_VERTEX, fragmentShader: FAN_FRAGMENT, uniforms: { ...env, uFocus: { value: focus } }, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  /** `from` with no power lets the fan fall without feeding it. */
  update(wave: WaveParams, from: RailThrow, dt: number): void {
    let write = 0;
    for (const point of this.points) {
      point.age += dt;
      if (point.age < FAN_SECONDS) this.points[write++] = point;
    }
    this.points.length = write;
    this.sinceLast += dt;
    const head = this.points[0];
    // Two empty slices in a row draw nothing: stop there.
    if (from.power > 0.02 || (head && head.power > 0.02)) {
      if (!head || this.sinceLast >= FAN_SECONDS / (FAN_POINTS - 2)) {
        this.sinceLast = 0;
        this.mark += head ? Math.hypot(from.x - head.x, from.z - head.z) : 0;
        this.points.unshift({ ...from, age: 0, mark: this.mark });
        if (this.points.length > FAN_POINTS) this.points.pop();
      } else Object.assign(head, from, { age: 0 });
    }
    const n = this.points.length;
    // A rail bites and lets go within a stride, and a sheet cut off there has a ruled edge. It comes up out of
    // nothing and goes back into it: past the oldest slice there is none, past the newest what the rail does now.
    for (let i = 0, last = from.power; i < n; i += 1) last = this.strength[i] = Math.min(this.points[i]!.power, last + FAN_STEP);
    for (let i = n - 1, last = 0; i >= 0; i -= 1) last = this.strength[i] = Math.min(this.strength[i]!, last + FAN_STEP);
    for (let i = 0; i < n; i += 1) {
      const point = this.points[i]!;
      // The slice leaving the board right now is a hard triangle until the ones behind it have opened into a fan.
      const strength = this.strength[i]! * smoothstep(0, 0.06, point.age);
      const far = fingers(point.mark);
      const upright = 1 / Math.hypot(1, 2 * (waveHeight(wave, point.x, point.z + 0.25) - waveHeight(wave, point.x, point.z - 0.25)));
      for (let j = 0; j < FAN_ROWS; j += 1) {
        const share = j / (FAN_ROWS - 1);
        const k = (i * FAN_ROWS + j) * 3;
        const x = thrown(point.x, point.vx, share * far, point.age, 0);
        const y = thrown(point.y, point.vy, share * far, point.age, FALL);
        const z = thrown(point.z, point.vz, share * far, point.age, 0);
        this.position[k] = x;
        this.position[k + 1] = y;
        this.position[k + 2] = z;
        // Water landing back on water has no edge: thin out over the last hand's breadth. On a wall that is
        // measured straight out from the wall, for a drop a metre above it may be a finger away from it.
        const clear = smoothstep(-0.02, 0.1 + 2.2 * Math.min(point.age, 0.22), (y - waveHeight(wave, x, z)) * upright);
        const f = (i * FAN_ROWS + j) * 4;
        this.fan[f] = share;
        this.fan[f + 1] = point.age / FAN_SECONDS;
        this.fan[f + 2] = strength * clear;
        this.fan[f + 3] = point.mark;
      }
    }
    const { geometry } = this.mesh;
    geometry.setDrawRange(0, Math.max(n - 1, 0) * (FAN_ROWS - 1) * 6);
    geometry.getAttribute('position').needsUpdate = true;
    geometry.getAttribute('fan').needsUpdate = true;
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
  float across = vTrail.x * uBeam;
  float driftWarp = (texture2D(uNoise, vec2(vTrail.x * 0.24 + 0.17, vTrail.z * 0.068)).r - 0.5) * 0.92;
  float lace = texture2D(uNoise, vec2(across * 0.34 + driftWarp * 0.55, vTrail.z * 0.14)).a;
  float curd = texture2D(uNoise, vec2(across * 0.82 + 0.2 - driftWarp * 0.42, vTrail.z * 0.37)).a;
  float soft = texture2D(uNoise, vec2(vTrail.x * 0.18 + 0.4, vTrail.z * 0.085)).r;
  float web = 0.44 * lace + 0.38 * curd + 0.18 * soft;

  // Organic domain-warped aerated carve trench & jet-ski prop wash (zero straight parallel ribbon stripes!).
  float fresh = smoothstep(0.02, 0.55, vTrail.y);
  float warpedSide = clamp(side + driftWarp * (0.48 + 0.38 * (1.0 - fresh)), 0.0, 1.4);
  float isWake = step(1.2, uBeam);
  float coreBoil = (1.0 - smoothstep(0.05, 0.92, warpedSide)) * (0.45 + 0.55 * fresh);
  // Subtle turbulent shoulder lace for narrow board carves; pure swirling prop wash for wide ski wakes.
  float shoulder = smoothstep(0.22, 0.65, warpedSide) * (1.0 - smoothstep(0.68, 1.0, warpedSide)) * mix(0.55, 0.0, isWake);
  float trench = (1.0 - smoothstep(0.0, 0.82, warpedSide)) * smoothstep(0.04, 0.45, vTrail.y) * 0.36;
  float foamCover = max(coreBoil * mix(0.68, 0.84, isWake), shoulder * 0.72) * min(vTrail.y * 1.2, 1.0);
  float foamMask = smoothstep(0.76 - 0.68 * foamCover, 1.08 - 0.54 * foamCover, web + 0.08) * smoothstep(0.0, 0.15, foamCover);

  float a = clamp(max(foamMask * 0.72, trench * (0.35 + 0.65 * web)), 0.0, 0.74);
  a *= smoothstep(1.2, 4.2, length(vWorld - cameraPosition));
  if (a < 0.01) discard;
  vec3 aeratedWater = mix(uDeep * 0.65 + uMid * 0.65, uMid * 0.9 + uGlow * 0.2, 0.45 + 0.45 * web);
  vec3 seaFoam = (mix(uZenith, uHorizon, 0.58) * 0.54 + uSunColor * 0.16 + 0.16) * (0.7 + 0.44 * web);
  vec3 color = mix(aeratedWater, seaFoam, smoothstep(0.1, 0.68, foamMask));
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
  /** Drawn out the back, behind the crest: nothing is about to lift it over. */
  outside: boolean;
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
      if (point.age < TRAIL_SECONDS && (point.outside || point.z < waveCrestZ(point.x) + this.reach)) {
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
      this.points.unshift({ x, z, age: 0, power, mark: this.mark, outside: z >= waveCrestZ(x) + this.reach });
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
      const half = this.beam * (0.2 + point.age * (0.38 + 0.78 * point.power) * (this.beam > 1 ? 0.6 : 1));
      const alpha = Math.min(0.26 + point.power, 1) * (1 - point.age / TRAIL_SECONDS) ** 1.45 * Math.min(i / 3, (n - 1 - i) / 5, 1);
      for (let side = -1; side <= 1; side += 2) {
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
