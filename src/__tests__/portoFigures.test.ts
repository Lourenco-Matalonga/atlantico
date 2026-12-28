/** People are not painted dolls: skin and cloth catch the light at their edges, through hooks three's own shader still has. */
import { ShaderChunk, ShaderLib } from 'three';
import { describe, expect, it } from 'vitest';
import { FIGURE_EDGE } from '../games/porto/figureBatch';

describe('the edge light on a figure', () => {
  it('is added where three writes out the lit colour, and hands that step back to three', () => {
    expect(ShaderLib.standard.fragmentShader).toContain('#include <opaque_fragment>');
    expect(FIGURE_EDGE.trim().endsWith('#include <opaque_fragment>')).toBe(true);
  });

  it('reads only what three’s standard shader has in scope by then', () => {
    expect(ShaderChunk.lights_fragment_begin).toContain('vec3 geometryViewDir');
    expect(ShaderLib.standard.fragmentShader).toContain('ReflectedLight reflectedLight');
    expect(ShaderLib.standard.fragmentShader).toContain('vec3 outgoingLight');
    // The lit colour is declared before the place the patch goes in.
    const shader = ShaderLib.standard.fragmentShader;
    expect(shader.indexOf('vec3 outgoingLight')).toBeLessThan(shader.indexOf('#include <opaque_fragment>'));
  });

  it('warms skin and lifts cloth, and leaves shoes and hair as they are', () => {
    expect(FIGURE_EDGE).toContain('figureSkin ?');
    expect(FIGURE_EDGE).toContain('vRegion < 2.5');
    expect(FIGURE_EDGE).toContain(': vec3(0.0)');
    // It only ever adds light that was already falling on the figure: nobody glows in the dark.
    expect(FIGURE_EDGE).toContain('reflectedLight.directDiffuse + reflectedLight.indirectDiffuse');
  });
});
