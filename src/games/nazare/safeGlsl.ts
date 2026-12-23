/**
 * GLSL's own `pow` and `normalize` may return NaN for a zero base or a zero vector, and one NaN
 * pixel is enough to blacken a whole tile on some phones. Every shader here calls these instead;
 * `nazareMeshes.test.ts` fails on a raw call.
 */
export const SAFE_GLSL = /* glsl */ `
float safePow(float base, float e) { return pow(max(base, 0.00001), e); }
vec3 safeUnit(vec3 v) { float l = length(v); return l > 0.00001 ? v / l : vec3(0.0, 1.0, 0.0); }
vec2 safeUnit(vec2 v) { float l = length(v); return l > 0.00001 ? v / l : vec2(0.0, 1.0); }
/** 0 looking straight at a surface, 1 along it. */
float grazing(vec3 n, vec3 v, float e) { return safePow(1.0 - clamp(dot(n, v), 0.0, 1.0), e); }
`;
