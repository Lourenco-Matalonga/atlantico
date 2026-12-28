/**
 * Water on the front of the lens. When the tube spits or the camera punches through the falling lip a film
 * of sea runs down the glass, tears open and leaves beads behind. Small ones cling where they landed and
 * dry; big ones creep, let go, run down the glass, drink what they meet and leave a string of beads.
 *
 * It is drawn over the finished picture and bends that picture, so every bead holds the wave upside down.
 */
import * as THREE from 'three';
import { ENV_GLSL, type EnvUniforms } from './atmosphere';
import { clamp, damp, mix, smoothstep } from './waveMath';

/** Half the height of the picture is 1, everything on the glass is measured in that. */
export interface Bead {
  x: number;
  y: number;
  /** 0 = nothing here. */
  r: number;
  /** Speed down the glass and across it. */
  fall: number;
  slip: number;
  /** How far it is drawn out behind itself, 0..2. */
  tail: number;
  age: number;
  /** Seconds before a bead that stays put has dried up. */
  life: number;
  seed: number;
  /** Way it has run since it last left a bead behind. */
  since: number;
}

/** A bead heavier than this cannot hold on to the glass. */
const HOLD = 0.021;
const BIGGEST = 0.05;
/** The middle of the picture belongs to the surfer: nothing bigger than a speck lands or stops there. */
const KEEP_CLEAR = 0.42;
/** Beads that are small enough to never matter, wherever they are. */
const SPECK = 0.0075;

const blank = (): Bead => ({ x: 0, y: 0, r: 0, fall: 0, slip: 0, tail: 0, age: 0, life: 1, seed: 0, since: 0 });

/** The water on the glass, without any of the drawing. */
export class LensWater {
  readonly beads: Bead[];
  /** 0..1: the film that is still running off the whole glass. */
  film = 0;
  private spare = 0;
  private due = 0;

  constructor(size: number, private readonly random: () => number = Math.random) {
    this.beads = Array.from({ length: size }, blank);
  }

  get wet(): boolean {
    return this.film > 0.004 || this.beads.some((bead) => bead.r > 0);
  }

  /** Water hits the glass: under a third it is only drops, at 1 a whole sheet of it. */
  splash(force: number, aspect: number): void {
    this.film = Math.max(this.film, smoothstep(0.3, 1, force));
    for (let i = Math.round(this.beads.length * 0.7 * force); i > 0; i -= 1) this.land(aspect, i % 5 === 0);
  }

  /** Spray drifting past the lens: a bead now and then. `rate` per second. */
  speckle(rate: number, aspect: number, dt: number): void {
    this.due += rate * dt;
    for (; this.due >= 1; this.due -= 1) this.land(aspect, this.random() < 0.08);
  }

  clear(): void {
    for (const bead of this.beads) bead.r = 0;
    this.film = 0;
    this.due = 0;
  }

  /**
   * `downX`, `downY`: which way is down in the picture. `gust`: air rushing at the lens, which presses
   * the beads outward from the middle.
   */
  update(dt: number, aspect: number, downX: number, downY: number, gust: number): void {
    this.film = this.film < 0.004 ? 0 : damp(this.film, 0, 2.6, dt);
    for (const bead of this.beads) {
      if (bead.r <= 0) continue;
      bead.age += dt;
      const heavy = bead.r > HOLD;
      if (heavy) {
        // It sticks, gathers itself and lets go: never one even speed.
        const grip = 0.5 + 0.5 * Math.sin(bead.age * (2.1 + 1.7 * bead.seed) + bead.seed * 40);
        const pull = 2.6 * smoothstep(HOLD, BIGGEST, bead.r) * (0.12 + 1.2 * grip * grip);
        bead.fall = damp(bead.fall, pull, 4.5, dt);
        const out = (0.5 * gust * bead.x) / Math.max(aspect, 0.4);
        bead.slip = damp(bead.slip, out + 0.16 * bead.fall * Math.sin(bead.age * 5 + bead.seed * 17), 6, dt);
        bead.x += (downX * bead.fall + downY * -bead.slip) * dt;
        bead.y += (downY * bead.fall + downX * bead.slip) * dt;
        const ran = bead.fall * dt;
        bead.since += ran;
        // What it leaves on the glass it no longer has.
        bead.r -= 0.011 * ran;
        if (bead.since > 0.05 + 0.09 * bead.seed) {
          bead.since = 0;
          this.put(bead.x - 1.5 * bead.r * downX, bead.y - 1.5 * bead.r * downY, 0.0035 + 0.0045 * this.random(), 0.9 + 0.8 * this.random());
        }
        this.drink(bead);
      } else {
        bead.fall = damp(bead.fall, 0, 5, dt);
        bead.y += downY * bead.fall * dt;
        if (bead.age > bead.life) bead.r -= 0.012 * dt;
      }
      bead.tail = damp(bead.tail, clamp(2.6 * bead.fall, 0, 1.8), 7, dt);
      if (bead.r < 0.0022 || Math.abs(bead.y) > 1.2 || Math.abs(bead.x) > aspect + 0.2) bead.r = 0;
    }
  }

  private land(aspect: number, big: boolean): void {
    const { random } = this;
    const x = (2 * random() - 1) * aspect;
    const y = 2 * random() - 1;
    const r = big ? mix(0.026, BIGGEST, random() ** 1.6) : mix(0.004, 0.019, random() ** 2.4);
    // In the way of the surfer: it is only a speck, or it landed somewhere else.
    const middle = Math.hypot(x / Math.max(aspect, 0.7), y) < KEEP_CLEAR;
    this.put(middle && big ? Math.sign(x || 1) * aspect * (0.6 + 0.35 * random()) : x, y, middle ? Math.min(r, SPECK) : r, 0.9 + 2.6 * random());
  }

  private put(x: number, y: number, r: number, life: number): void {
    // The oldest gives way. Nobody misses one bead.
    this.spare = (this.spare + 1) % this.beads.length;
    const bead = this.beads[this.spare]!;
    Object.assign(bead, { x, y, r, fall: 0, slip: 0, tail: 0, age: 0, life, seed: this.random(), since: 0 });
  }

  /** Whatever it runs over becomes part of it. */
  private drink(bead: Bead): void {
    for (const other of this.beads) {
      if (other === bead || other.r <= 0 || other.r > bead.r || other.age < 0.25) continue;
      if (Math.hypot(other.x - bead.x, other.y - bead.y) > bead.r + 0.4 * other.r) continue;
      bead.r = Math.min(Math.cbrt(bead.r ** 3 + other.r ** 3), BIGGEST);
      other.r = 0;
    }
  }
}

const BEAD_VERTEX = /* glsl */ `
attribute vec2 corner;
attribute vec4 bead;
attribute vec3 skin;
uniform float uAspect;
uniform vec2 uDown;
varying vec2 vAt;
varying vec2 vMiddle;
varying vec3 vSkin;
varying float vRadius;
void main() {
  // x, y, radius, tail / age 0..1, seed, share still to come
  float tail = bead.w;
  vAt = vec2(corner.x, corner.y > 0.0 ? corner.y * (1.0 + tail) : corner.y) * 1.12;
  vec2 at = bead.xy + (vec2(-uDown.y, uDown.x) * vAt.x - uDown * vAt.y) * bead.z;
  vMiddle = bead.xy;
  vSkin = skin;
  vRadius = bead.z;
  vAt.y = corner.y > 0.0 ? vAt.y / (1.0 + tail) : vAt.y;
  gl_Position = bead.z > 0.0 ? vec4(at.x / uAspect, at.y, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const BEAD_FRAGMENT = /* glsl */ `
${ENV_GLSL}
uniform sampler2D uFrame;
uniform float uAspect;
uniform vec2 uDown;
varying vec2 vAt;
varying vec2 vMiddle;
varying vec3 vSkin;
varying float vRadius;
void main() {
  // Water does not sit in circles: each bead has its own lopsided outline, fuller at the foot.
  vec2 p = vAt;
  p.x *= 1.0 + 0.26 * smoothstep(-0.2, 1.0, p.y) + 0.1 * sin(p.y * 3.1 + vSkin.y * 40.0);
  p.y *= 1.0 + 0.09 * sin(p.x * 3.7 + vSkin.y * 71.0);
  float d = length(p);
  // Wider than the edge of the bead, narrower than half of it, whatever its size on this screen.
  float soft = clamp(1.6 * fwidth(d), 0.05, 0.7);
  float a = (1.0 - smoothstep(1.0 - soft, 1.0, d)) * vSkin.z;
  if (a < 0.01) discard;
  float bulge = d * d;
  vec2 side = vec2(-uDown.y, uDown.x);
  vec2 tilt = side * p.x - uDown * p.y;
#ifdef REFRACT
  // A bead is a tiny fisheye: across it runs the whole picture round it, the wrong way up.
  vec2 seen = vMiddle - tilt * (0.1 + 0.2 * bulge);
  vec2 uv = clamp(vec2(seen.x / uAspect, seen.y) * 0.5 + 0.5, 0.002, 0.998);
  vec2 blur = vec2(0.006 / uAspect, 0.006);
  vec3 color = 0.25 * (texture2D(uFrame, uv + blur).rgb + texture2D(uFrame, uv - blur).rgb
    + texture2D(uFrame, uv + vec2(blur.x, -blur.y)).rgb + texture2D(uFrame, uv + vec2(-blur.x, blur.y)).rgb);
#else
  vec3 color = mix(uZenith * 0.5 + uHorizon * 0.42, uMid * 0.9 + uDeep * 0.4, smoothstep(-0.55, 0.35, p.y));
#endif
  // Dark where it turns away at the top, lit from below by the sky it has turned over.
  color *= 1.0 - 0.42 * smoothstep(0.45, 1.0, d) * smoothstep(-0.5, 0.7, p.y);
  color *= 1.0 + 0.4 * smoothstep(0.35, 0.95, d) * smoothstep(0.1, 0.8, -p.y);
  float spark = 1.0 - smoothstep(0.0, 0.2, length(p - vec2(-0.32, 0.42)));
  color += 0.34 * spark * smoothstep(0.006, 0.02, vRadius);
#ifdef REFRACT
  gl_FragColor = vec4(color, a * 0.94);
#else
  gl_FragColor = vec4(color, a * 0.5);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#endif
}
`;

const FILM_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FILM_FRAGMENT = /* glsl */ `
${ENV_GLSL}
uniform sampler2D uFrame;
uniform float uAspect;
uniform float uFilm;
uniform float uRun;
varying vec2 vUv;
void main() {
  vec2 at = vec2(vUv.x * uAspect, vUv.y);
  float thick = texture2D(uNoise, vec2(at.x * 0.4, at.y * 0.12 + uRun * 0.22)).r;
  // Soft ropes of it, sliding down. Water this close to the lens is all curves and no detail.
  float rope = at.x * 4.7 + 1.6 * sin(at.y * 1.9 + uRun * 1.3) + 3.0 * thick;
  vec2 bend = vec2(0.6 * cos(rope) + 0.4 * cos(2.3 * rope - at.y * 2.0 - uRun), 0.55 * sin(1.3 * rope + at.y * 3.1 + uRun * 2.1));
  vec2 rim = min(vUv, 1.0 - vUv);
  bend *= smoothstep(0.0, 0.07, min(rim.x, rim.y));
  // The wind of the ride keeps the middle of the glass clear: it parts there first, and from the top down.
  float middle = 1.0 - smoothstep(0.16, 0.72, length((vUv - vec2(0.5, 0.46)) * vec2(1.25, 1.0)));
  float cover = smoothstep(0.0, 0.42, uFilm * 1.5 - 0.95 * middle - 0.22 * vUv.y - 0.5 * thick);
  if (cover < 0.01) discard;
#ifdef REFRACT
  vec2 uv = clamp(vUv + bend * 0.034 * cover / vec2(uAspect, 1.0), 0.002, 0.998);
  vec2 blur = vec2(0.004 / uAspect, 0.004) * cover;
  vec3 color = 0.5 * (texture2D(uFrame, uv + blur).rgb + texture2D(uFrame, uv - blur).rgb);
  color = mix(color, vec3(0.8, 0.87, 0.88), 0.16 * smoothstep(0.42, 0.7, thick) * cover);
  gl_FragColor = vec4(color, cover);
#else
  vec3 color = mix(uZenith, uHorizon, 0.7) * 0.7 + 0.2;
  gl_FragColor = vec4(color, 0.22 * smoothstep(0.4, 0.7, thick) * cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#endif
}
`;

/** Draws `LensWater` over the finished picture. */
export class WetLens {
  readonly water: LensWater;
  readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly bead: THREE.InstancedBufferAttribute;
  private readonly skin: THREE.InstancedBufferAttribute;
  private readonly uniforms: {
    uFrame: THREE.IUniform<THREE.Texture | null>;
    uAspect: THREE.IUniform<number>;
    uDown: THREE.IUniform<THREE.Vector2>;
    uFilm: THREE.IUniform<number>;
    uRun: THREE.IUniform<number>;
  };
  private readonly beads: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly film: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private frame: THREE.FramebufferTexture | null = null;
  private readonly size = new THREE.Vector2();

  /** `refract` bends the picture itself, which takes a copy of it. Without, the beads are painted. */
  constructor(env: EnvUniforms, count: number, private readonly refract: boolean) {
    this.water = new LensWater(count);
    this.uniforms = { uFrame: { value: null }, uAspect: { value: 1 }, uDown: { value: new THREE.Vector2(0, -1) }, uFilm: { value: 0 }, uRun: { value: 0 } };
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    geometry.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.bead = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.skin = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('bead', this.bead);
    geometry.setAttribute('skin', this.skin);
    geometry.instanceCount = count;
    const shared = {
      uniforms: { ...env, ...this.uniforms },
      defines: refract ? { REFRACT: '' } : {},
      transparent: true,
      depthTest: false,
      depthWrite: false,
    };
    this.beads = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ ...shared, vertexShader: BEAD_VERTEX, fragmentShader: BEAD_FRAGMENT }));
    this.film = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...shared, vertexShader: FILM_VERTEX, fragmentShader: FILM_FRAGMENT }));
    this.beads.renderOrder = 1;
    for (const mesh of [this.film, this.beads]) {
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
  }

  splash(force: number): void {
    this.water.splash(force, this.uniforms.uAspect.value);
  }

  speckle(rate: number, dt: number): void {
    this.water.speckle(rate, this.uniforms.uAspect.value, dt);
  }

  clear(): void {
    this.water.clear();
  }

  /** `roll`: how far the camera is tilted, radians. `gust`: 0..1 how hard the air comes at it. */
  update(dt: number, aspect: number, roll: number, gust: number): void {
    const { water, uniforms } = this;
    uniforms.uAspect.value = aspect;
    if (!water.wet) return;
    const downX = -Math.sin(roll);
    const downY = -Math.cos(roll);
    uniforms.uDown.value.set(downX, downY);
    if (dt > 0) water.update(dt, aspect, downX, downY, gust);
    uniforms.uFilm.value = water.film;
    uniforms.uRun.value += dt * mix(0.6, 1.4, water.film);
    water.beads.forEach((bead, i) => {
      const pop = smoothstep(0, 0.09, bead.age);
      // It hits flat and draws itself together.
      this.bead.setXYZW(i, bead.x, bead.y, bead.r * mix(1.7, 1, pop), bead.tail);
      this.skin.setXYZ(i, bead.age, bead.seed, mix(0.35, 1, pop));
    });
    this.bead.needsUpdate = true;
    this.skin.needsUpdate = true;
  }

  /** Straight after the picture has been drawn, in the same frame. */
  render(renderer: THREE.WebGLRenderer): void {
    if (!this.water.wet) return;
    if (this.refract) {
      const { x: width, y: height } = renderer.getDrawingBufferSize(this.size);
      if (!this.frame || this.frame.image.width !== width || this.frame.image.height !== height) {
        this.frame?.dispose();
        this.frame = new THREE.FramebufferTexture(width, height);
        this.frame.minFilter = THREE.LinearFilter;
        this.frame.magFilter = THREE.LinearFilter;
        this.uniforms.uFrame.value = this.frame;
      }
      renderer.copyFramebufferToTexture(this.frame);
    }
    this.film.visible = this.water.film > 0.004;
    renderer.autoClear = false;
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }

  dispose(): void {
    this.frame?.dispose();
    for (const mesh of [this.film, this.beads]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
