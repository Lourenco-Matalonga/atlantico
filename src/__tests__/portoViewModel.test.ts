/** First-person hands and weapons: where they are held, how they come up to the eye, how they kick and what they throw. */
import * as fc from 'fast-check';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GUN_SHEEN, HAND_CLOTH, HAND_SKIN, HOLDS, ViewModel, casingAt, handsPose, sightLine, slideAt, type Firearm, type HandsInput, type ViewState } from '../games/porto/viewModel';

const FIREARMS: readonly Firearm[] = ['pistol', 'smg', 'emp'];
const still = (gear: Firearm, more: Partial<HandsInput> = {}): HandsInput => ({ gear, aim: 0, sinceShotS: Infinity, speedMs: 0, distanceM: 0, timeS: 0, reloading: 0, rounds: 9, ...more });
const firearm = fc.constantFrom<Firearm>(...FIREARMS);
/** Half the height of the picture, in radians, for someone on foot looking through their own eyes on a wide screen. */
const HALF_FOV = (64 / 2) * (Math.PI / 180);

describe('the weapon at the hip', () => {
  it('is carried low and to the right, inside the picture and clear of its middle', () => {
    for (const gear of FIREARMS) {
      const { at: [x, y, z] } = handsPose(still(gear));
      expect(x, gear).toBeGreaterThan(0.06);
      expect(y, gear).toBeLessThan(-0.08);
      expect(z, gear).toBeLessThan(-0.25);
      // The sights are in view, and so is the hand below them.
      expect(Math.abs(y + HOLDS[gear].sightM) / -z, gear).toBeLessThan(Math.tan(HALF_FOV));
      expect(Math.abs(x) / -z, gear).toBeLessThan(Math.tan(HALF_FOV) * 1.6);
    }
  });

  it('rocks with the stride and floats with the breath, and never by more than a few centimetres', () => {
    fc.assert(
      fc.property(firearm, fc.double({ min: 0, max: 9, noNaN: true }), fc.double({ min: 0, max: 5_000, noNaN: true }), fc.double({ min: 0, max: 600, noNaN: true }), (gear, speedMs, distanceM, timeS) => {
        const rest = handsPose(still(gear));
        const moving = handsPose(still(gear, { speedMs, distanceM, timeS }));
        for (const axis of [0, 1, 2] as const) expect(Math.abs(moving.at[axis] - rest.at[axis])).toBeLessThan(0.03);
        for (const axis of [0, 1, 2] as const) expect(Math.abs(moving.turn[axis] - rest.turn[axis])).toBeLessThan(0.05);
      }),
    );
    const standing = handsPose(still('pistol', { timeS: 0.95 }));
    const walking = handsPose(still('pistol', { timeS: 0.95, speedMs: 1.4, distanceM: 0.46 }));
    expect(walking.at[0]).not.toBeCloseTo(standing.at[0], 4);
    expect(handsPose(still('pistol', { timeS: 0.95 })).at[1]).not.toBeCloseTo(handsPose(still('pistol', { timeS: 2.85 })).at[1], 4);
  });
});

describe('the weapon at the eye', () => {
  it('lays both sights on the line out of the middle of the picture', () => {
    for (const gear of FIREARMS) {
      const [rear, front] = sightLine(gear, handsPose(still(gear, { aim: 1 })));
      for (const [x, y, z] of [rear, front]) {
        expect(Math.abs(x), gear).toBeLessThan(1e-9);
        expect(Math.abs(y), gear).toBeLessThan(1e-9);
        expect(z, gear).toBeLessThan(-0.12);
      }
      expect(front[2]).toBeLessThan(rear[2]);
    }
  });

  it('stays within a degree of that line, whatever the breath and the stride do', () => {
    fc.assert(
      fc.property(firearm, fc.double({ min: 0, max: 3, noNaN: true }), fc.double({ min: 0, max: 5_000, noNaN: true }), fc.double({ min: 0, max: 600, noNaN: true }), (gear, speedMs, distanceM, timeS) => {
        const [rear, front] = sightLine(gear, handsPose(still(gear, { aim: 1, speedMs, distanceM, timeS })));
        // What the eye sees is the angle between each sight and the middle of the picture.
        for (const [x, y, z] of [rear, front]) expect(Math.hypot(x, y) / -z).toBeLessThan(Math.PI / 180);
      }),
    );
  });

  it('comes up smoothly: every stage between hip and eye lies between the two', () => {
    fc.assert(
      fc.property(firearm, fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (gear, a, b) => {
        const [low, high] = a < b ? [a, b] : [b, a];
        const [first, second] = [handsPose(still(gear, { aim: low })), handsPose(still(gear, { aim: high }))];
        // Towards the middle and up, never back.
        expect(second.at[0]).toBeLessThanOrEqual(first.at[0] + 1e-9);
        expect(second.at[1]).toBeGreaterThanOrEqual(first.at[1] - 1e-9);
      }),
    );
  });

  it('is steadier there than at the hip', () => {
    for (const gear of FIREARMS) {
      const sway = (aim: number): number => Math.abs(handsPose(still(gear, { aim, speedMs: 3, distanceM: 0.46 })).at[0] - handsPose(still(gear, { aim })).at[0]);
      expect(sway(1)).toBeLessThan(sway(0) * 0.4);
    }
  });
});

describe('a shot', () => {
  it('shoves the weapon back and tips its mouth up, and has passed within half a second', () => {
    for (const gear of FIREARMS) {
      const rest = handsPose(still(gear));
      const fired = handsPose(still(gear, { sinceShotS: 0 }));
      expect(fired.at[2] - rest.at[2], gear).toBeCloseTo(HOLDS[gear].kickM, 6);
      expect(fired.turn[0] - rest.turn[0], gear).toBeCloseTo(HOLDS[gear].kickRad, 6);
      const after = handsPose(still(gear, { sinceShotS: 0.5 }));
      expect(after.at).toEqual(rest.at);
      expect(after.turn).toEqual(rest.turn);
    }
  });

  it('kicks less with the weapon braced at the eye', () => {
    for (const gear of FIREARMS) {
      const kick = (aim: number): number => handsPose(still(gear, { aim, sinceShotS: 0 })).turn[0] - handsPose(still(gear, { aim })).turn[0];
      expect(kick(1)).toBeLessThan(kick(0));
      expect(kick(1)).toBeGreaterThan(0);
    }
  });

  it('dies away: the weapon is never further from rest later than it was sooner', () => {
    fc.assert(
      fc.property(firearm, fc.double({ min: 0, max: 0.6, noNaN: true }), fc.double({ min: 0, max: 0.6, noNaN: true }), (gear, a, b) => {
        const [soon, late] = a < b ? [a, b] : [b, a];
        const rest = handsPose(still(gear)).at[2];
        expect(handsPose(still(gear, { sinceShotS: late })).at[2] - rest).toBeLessThanOrEqual(handsPose(still(gear, { sinceShotS: soon })).at[2] - rest + 1e-12);
      }),
    );
  });

  it('flashes for a twentieth of a second and no longer', () => {
    expect(handsPose(still('pistol', { sinceShotS: 0 })).flash).toBe(1);
    expect(handsPose(still('pistol', { sinceShotS: 0.025 })).flash).toBeCloseTo(0.5, 6);
    expect(handsPose(still('pistol', { sinceShotS: 0.05 })).flash).toBe(0);
    expect(handsPose(still('pistol')).flash).toBe(0);
  });

  it('throws the slide back and lets its spring bring it home', () => {
    const { slideM, slideS: [back, home] } = HOLDS.pistol;
    expect(slideAt('pistol', 0, 9)).toBe(0);
    expect(slideAt('pistol', back, 9)).toBeCloseTo(slideM, 6);
    expect(slideAt('pistol', back + home / 2, 9)).toBeCloseTo(slideM / 2, 6);
    expect(slideAt('pistol', back + home, 9)).toBe(0);
    expect(slideAt('pistol', Infinity, 9)).toBe(0);
    // The pulse emitter has nothing to cycle.
    expect(slideAt('emp', 0.01, 3)).toBe(0);
    fc.assert(
      fc.property(firearm, fc.double({ min: 0, max: 2, noNaN: true }), fc.integer({ min: 0, max: 30 }), (gear, sinceShotS, rounds) => {
        const slide = slideAt(gear, sinceShotS, rounds);
        expect(slide).toBeGreaterThanOrEqual(0);
        expect(slide).toBeLessThanOrEqual(HOLDS[gear].slideM + 1e-12);
      }),
    );
  });

  it('leaves a pistol’s slide locked open on an empty magazine, and only a pistol’s', () => {
    expect(slideAt('pistol', 1.5, 0)).toBe(HOLDS.pistol.slideM);
    expect(slideAt('pistol', Infinity, 0)).toBe(0);
    expect(slideAt('smg', 1.5, 0)).toBe(0);
  });

  it('throws its brass up and to the right, to fall out of the picture', () => {
    expect(casingAt(-0.1, 0.3)).toBeNull();
    expect(casingAt(0.6, 0.3)).toBeNull();
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, noNaN: true }), (odd) => {
        const early = casingAt(0.05, odd);
        const late = casingAt(0.5, odd);
        expect(early!.offset[0]).toBeGreaterThan(0);
        expect(early!.offset[1]).toBeGreaterThan(0);
        expect(late!.offset[0]).toBeGreaterThan(early!.offset[0]);
        expect(late!.offset[1]).toBeLessThan(0);
        expect(late!.spin).toBeGreaterThan(early!.spin);
      }),
    );
  });
});

describe('a change of magazine', () => {
  it('drops the weapon out of the eye-line and brings it back where it was', () => {
    for (const gear of FIREARMS) {
      const ready = handsPose(still(gear, { aim: 1 }));
      const half = handsPose(still(gear, { aim: 1, reloading: 0.5 }));
      expect(half.at[1], gear).toBeLessThan(ready.at[1] - 0.1);
      expect(Math.abs(half.turn[2]), gear).toBeGreaterThan(0.4);
      const done = handsPose(still(gear, { aim: 1, reloading: 1 }));
      for (const axis of [0, 1, 2] as const) expect(done.at[axis]).toBeCloseTo(ready.at[axis], 9);
    }
  });
});

describe('the hands themselves', () => {
  const look = { outfit: 'ribeira', topColor: '#224488', headgear: 'none' } as const;
  const seen = (more: Partial<ViewState> = {}): ViewState => ({ shown: true, gear: 'pistol', look, aiming: false, sinceShotS: Infinity, speedMs: 0, distanceM: 0, timeS: 0, reloading: 0, rounds: 9, night: 0, ...more });
  const named = (model: ViewModel, name: string): THREE.Mesh[] => {
    const found: THREE.Mesh[] = [];
    model.group.traverse((node) => {
      if (node instanceof THREE.Mesh && node.name === name) found.push(node);
    });
    return found;
  };

  it('shows nothing from outside the eyes, nor with empty hands', () => {
    const model = new ViewModel();
    model.update(seen({ shown: false }), 0.016);
    expect(model.group.visible).toBe(false);
    model.update(seen({ gear: 'unarmed' }), 0.016);
    expect(model.group.visible).toBe(false);
    expect(model.lamp.intensity).toBe(0);
    model.update(seen(), 0.016);
    expect(model.group.visible).toBe(true);
    model.dispose();
  });

  it('builds two hands of skin in the sleeves of what is worn, round every weapon', () => {
    for (const gear of FIREARMS) {
      const model = new ViewModel();
      model.update(seen({ gear }), 0.016);
      const [skin] = named(model, 'skin');
      const [cloth] = named(model, 'cloth');
      expect(skin, gear).toBeDefined();
      expect(cloth, gear).toBeDefined();
      // A hand on each side of the weapon's own middle line, and a forearm running back out of the picture from each.
      const reach = (mesh: THREE.Mesh): THREE.Box3 => new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute);
      expect(reach(skin!).min.x).toBeLessThan(-0.02);
      expect(reach(skin!).max.x).toBeGreaterThan(0.02);
      expect(reach(cloth!).min.x).toBeLessThan(-0.2);
      expect(reach(cloth!).max.x).toBeGreaterThan(0.1);
      expect(reach(cloth!).max.z).toBeGreaterThan(0.25);
      // The sleeve is the colour of the top, bar the darker cuff: its vertices carry it.
      const colors = cloth!.geometry.getAttribute('color');
      const wanted = new THREE.Color('#224488');
      let matching = 0;
      for (let i = 0; i < colors.count; i += 1) if (Math.abs(colors.getX(i) - wanted.r) + Math.abs(colors.getY(i) - wanted.g) + Math.abs(colors.getZ(i) - wanted.b) < 1e-4) matching += 1;
      expect(matching / colors.count).toBeGreaterThan(0.6);
      // Close to the lens, it takes shade and casts none.
      for (const mesh of [...named(model, 'skin'), ...named(model, 'steel')]) expect(mesh.castShadow).toBe(false);
      model.dispose();
    }
  });

  it('follows the wardrobe: a different top is a different sleeve', () => {
    const model = new ViewModel();
    model.update(seen(), 0.016);
    const before = named(model, 'cloth')[0]!.geometry;
    model.update(seen({ look: { ...look, topColor: '#992211' } }), 0.016);
    expect(named(model, 'cloth')[0]!.geometry).not.toBe(before);
    model.dispose();
  });

  it('comes up to the eye over a few frames and goes down again', () => {
    const model = new ViewModel();
    model.update(seen(), 0.016);
    expect(model.raised).toBe(0);
    for (let frame = 0; frame < 6; frame += 1) model.update(seen({ aiming: true }), 0.016);
    expect(model.raised).toBeGreaterThan(0.5);
    expect(model.raised).toBeLessThan(1);
    for (let frame = 0; frame < 60; frame += 1) model.update(seen({ aiming: true }), 0.016);
    expect(model.raised).toBeGreaterThan(0.999);
    for (let frame = 0; frame < 60; frame += 1) model.update(seen(), 0.016);
    expect(model.raised).toBeLessThan(0.001);
    model.dispose();
  });

  it('lights the street and throws a case when it fires, and is dark again after', () => {
    const model = new ViewModel();
    model.update(seen({ night: 1 }), 0.016);
    const casings = (): number => model.group.children.filter((node) => node instanceof THREE.Mesh && node.visible).length;
    expect(model.lamp.intensity).toBe(0);
    expect(casings()).toBe(0);
    model.update(seen({ night: 1, sinceShotS: 0.004 }), 0.016);
    expect(model.lamp.intensity).toBeGreaterThan(5);
    expect(casings()).toBe(1);
    model.update(seen({ night: 1, sinceShotS: 0.3 }), 0.3);
    expect(model.lamp.intensity).toBe(0);
    model.update(seen({ night: 1, sinceShotS: 1 }), 0.7);
    expect(casings()).toBe(0);
    model.dispose();
  });

  it('throws no brass from the pulse emitter, and burns blue', () => {
    const model = new ViewModel();
    model.update(seen({ gear: 'emp' }), 0.016);
    model.update(seen({ gear: 'emp', sinceShotS: 0.004 }), 0.016);
    expect(model.group.children.filter((node) => node instanceof THREE.Mesh && node.visible)).toHaveLength(0);
    expect(model.lamp.color.b).toBeGreaterThan(model.lamp.color.r);
    model.dispose();
  });
});

describe('the pistol in two hands', () => {
  const look = { outfit: 'ribeira', topColor: '#224488', headgear: 'none' } as const;
  const state: ViewState = { shown: true, gear: 'pistol', look, aiming: false, sinceShotS: Infinity, speedMs: 0, distanceM: 0, timeS: 0, reloading: 0, rounds: 9, night: 0 };
  /** Every corner of every shape of one material, with its colour, in the weapon's own metres. */
  const corners = (model: ViewModel, name: string): { at: THREE.Vector3; color: THREE.Color }[] => {
    const found: { at: THREE.Vector3; color: THREE.Color }[] = [];
    model.group.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || node.name !== name) return;
      const [position, color] = [node.geometry.getAttribute('position'), node.geometry.getAttribute('color')];
      for (let i = 0; i < position.count; i += 1) found.push({ at: new THREE.Vector3().fromBufferAttribute(position, i), color: new THREE.Color().fromBufferAttribute(color, i) });
    });
    return found;
  };
  const SLIDE = { halfM: 0.01475, undersideM: 0.019, backM: 0.03 };

  it('keeps both hands out of the way of the slide, all the way back', () => {
    const model = new ViewModel();
    model.update(state, 0.016);
    const bitten = corners(model, 'skin').filter(({ at }) => Math.abs(at.x) < SLIDE.halfM && at.y > SLIDE.undersideM && at.z > SLIDE.backM - 0.02 && at.z < SLIDE.backM + HOLDS.pistol.slideM);
    expect(bitten).toHaveLength(0);
    model.dispose();
  });

  it('lays both thumbs forward along the left of the frame, one under the other', () => {
    const model = new ViewModel();
    model.update(state, 0.016);
    const nail = new THREE.Color('#d8b5a0');
    const nails = corners(model, 'skin').filter(({ color }) => Math.abs(color.r - nail.r) + Math.abs(color.g - nail.g) + Math.abs(color.b - nail.b) < 1e-4);
    // The nail of the trigger finger is down inside the guard; the two above it are the thumbs'.
    const thumbs = nails.filter(({ at }) => at.y > -0.012);
    expect(thumbs.length).toBeGreaterThan(0);
    for (const { at } of thumbs) expect(at.x).toBeLessThan(-SLIDE.halfM);
    const heights = thumbs.map(({ at }) => at.y);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.008);
    // And neither of them is up beside the slide.
    expect(Math.max(...heights)).toBeLessThan(SLIDE.undersideM);
    model.dispose();
  });

  it('has a slide bevelled along the top: narrower across its flat than across its flanks', () => {
    const model = new ViewModel();
    model.update(state, 0.016);
    const steel = corners(model, 'steel');
    const across = (y: number): number => Math.max(...steel.filter(({ at }) => Math.abs(at.y - y) < 1e-6).map(({ at }) => Math.abs(at.x)));
    expect(across(0.052)).toBeLessThan(0.011);
    expect(across(SLIDE.undersideM)).toBeCloseTo(SLIDE.halfM, 5);
    model.dispose();
  });
});

describe('the light on hands and weapon', () => {
  const PATCHES = { HAND_SKIN, HAND_CLOTH, GUN_SHEEN };

  it('goes in where three writes out the lit colour, and hands that step back to three', () => {
    expect(THREE.ShaderLib.standard.fragmentShader).toContain('#include <opaque_fragment>');
    for (const [name, patch] of Object.entries(PATCHES)) expect(patch.trim().endsWith('#include <opaque_fragment>'), name).toBe(true);
  });

  it('reads only what three’s standard shader has in scope by then', () => {
    const shader = THREE.ShaderLib.standard.fragmentShader;
    expect(THREE.ShaderChunk.lights_fragment_begin).toContain('vec3 geometryViewDir');
    expect(shader).toContain('ReflectedLight reflectedLight');
    expect(shader.indexOf('vec3 outgoingLight')).toBeLessThan(shader.indexOf('#include <opaque_fragment>'));
    expect(shader.indexOf('#include <normal_fragment_begin>')).toBeLessThan(shader.indexOf('#include <opaque_fragment>'));
    for (const field of ['directDiffuse', 'indirectDiffuse', 'indirectSpecular']) expect(THREE.ShaderChunk.common).toContain(`vec3 ${field};`);
  });

  it('only ever shades, or gives back light that was already falling: nothing glows in the dark', () => {
    for (const [name, patch] of Object.entries(PATCHES)) {
      const adds = patch.split('\n').filter((line) => line.includes('outgoingLight +='));
      expect(adds.length, name).toBeGreaterThan(0);
      for (const line of adds) expect(/reflectedLight\.|handLit/.test(line), `${name}: ${line}`).toBe(true);
      // Nothing is set outright: the lit colour is scaled or added to, never replaced.
      expect(/outgoingLight\s*=[^=]/.test(patch.replace(/outgoingLight\s*[*+]=/g, '')), name).toBe(false);
    }
    expect(HAND_SKIN).toContain('vec3 handLit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;');
  });

  it('is built into the materials the hands and the weapon are drawn with', () => {
    const model = new ViewModel();
    model.update({ shown: true, gear: 'smg', look: { outfit: 'ribeira', topColor: '#224488', headgear: 'none' }, aiming: false, sinceShotS: Infinity, speedMs: 0, distanceM: 0, timeS: 0, reloading: 0, rounds: 9, night: 0 }, 0.016);
    const keys = new Map<string, string>();
    model.group.traverse((node) => {
      if (node instanceof THREE.Mesh) keys.set(node.name, (node.material as THREE.Material).customProgramCacheKey());
    });
    expect(keys.get('skin')).toBe('porto-hand-skin');
    expect(keys.get('cloth')).toBe('porto-hand-cloth');
    expect(keys.get('steel')).toBe('porto-gun-steel');
    expect(keys.get('polymer')).toBe('porto-gun-polymer');
    // Each patch finds its place in three's shader: a missing chunk would throw here.
    model.group.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !keys.has(node.name) || node.name === 'glow' || node.name === '') return;
      const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
      (node.material as THREE.Material).onBeforeCompile(shader as never, null as never);
      expect(shader.fragmentShader.split('#include <opaque_fragment>').length, node.name).toBe(2);
    });
    model.dispose();
  });
});
