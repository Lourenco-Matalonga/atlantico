/**
 * GPU twin of `waveMath.ts`. Scalars only and no control flow, so the unit test
 * can run this exact source as JavaScript and compare it with the CPU version.
 * Change one, change the other.
 */
export const WAVE_UNIFORM_GLSL = /* glsl */ `
uniform float uAmp;
uniform float uWidth;
uniform float uPower;
uniform float uBreakRight;
uniform float uBreakLeft;
uniform float uHollow;
uniform float uSlab;
uniform float uBowl;
uniform float uBowlAt;
uniform float uBowlSpan;
uniform float uWind;
uniform float uChannelRight;
uniform float uChannelLeft;
uniform float uFlow;
uniform float uTime;
`;

export const WAVE_GLSL = /* glsl */ `
float bell(float v) { return exp(-v * v); }

float wavePocket(float x) {
  float across = 2.0 * x - uBreakRight - uBreakLeft;
  return 0.5 * (uBreakLeft - uBreakRight + sqrt(across * across + 576.0));
}

float waveLineX(float dir, float q) {
  float reach = max(2.0 * q + uBreakRight - uBreakLeft, 24.0);
  return 0.5 * (uBreakRight + uBreakLeft + dir * sqrt(reach * reach - 576.0));
}

float waveSwellSize(float q) {
  float collapse = mix(0.5, 1.0, smoothstep(-36.0, 5.0, q));
  float converge = 1.0 + 0.16 * bell((q - 26.0) / 62.0);
  float shoulder = mix(1.0, 0.34, smoothstep(40.0, 170.0, q));
  return collapse * converge * shoulder;
}

float waveBowl(float x) {
  return uBowl * bell((sqrt(x * x + 4.0) - uBowlAt) / uBowlSpan);
}

float waveHollow(float x) {
  return uHollow * (1.0 + 0.3 * waveBowl(x));
}

float wavePower(float x) {
  return uPower * (1.0 + 0.1 * uSlab + 0.16 * waveBowl(x));
}

float lipLanding() {
  return 0.64 + 0.035 * uSlab;
}

float waveChannel(float x) {
  float right = smoothstep(uChannelRight - 40.0, uChannelRight + 190.0, x);
  float left = smoothstep(-uChannelLeft - 40.0, -uChannelLeft + 190.0, -x);
  return 1.0 - 0.8 * (right + left);
}

float waveWidth(float q) {
  return uWidth * (1.0 + 0.5 * smoothstep(40.0, 170.0, q) + 0.15 * (1.0 - smoothstep(-40.0, 0.0, q)));
}

float waveCrestZ(float x) {
  float bow = x / 80.0;
  return 10.0 * (sqrt(1.0 + bow * bow) - 1.0);
}

float waveProfile(float d, float width, float power) {
  float r = 0.07 * width;
  float u = (0.5 * (d + sqrt(d * d + r * r))) / width;
  float face = pow(max(1.0 - u, 0.0001), power);
  float back = bell(min(d, 0.0) / (1.7 * width));
  return face * back - 0.07 * bell((u - 1.15) / 0.45);
}

float waveFoam(float x, float z) {
  float q = wavePocket(x);
  float d = waveCrestZ(x) - z;
  float width = waveWidth(q);
  float front = 1.0 - smoothstep(-12.0, 1.0, q + 5.0 * abs(d / width - 0.55));
  float top = smoothstep(-14.0, -3.0, d);
  float reach = width + 9.0 + clamp(-0.35 * q, 0.0, 70.0);
  float bottom = 1.0 - smoothstep(reach - 12.0, reach + 8.0, d);
  float alive = smoothstep(0.22, 0.5, waveChannel(x));
  return front * top * bottom * alive;
}

float waveHeight(float x, float z) {
  float q = wavePocket(x);
  float d = waveCrestZ(x) - z;
  float width = waveWidth(q);
  float channel = waveChannel(x);
  float size = uAmp * waveSwellSize(q) * channel * (1.0 + 0.06 * waveBowl(x));
  float h = size * waveProfile(d, width, wavePower(x));
  float broken = (1.0 - smoothstep(-30.0, 2.0, q)) * smoothstep(0.22, 0.5, channel);
  h += size * 0.32 * broken * bell((d / width - 0.72) / 0.34);
  float e = d + 0.46 * (q - 30.0);
  h += size * 0.24 * bell(e / (0.62 * uWidth)) * (1.0 - smoothstep(-46.0, -9.0, d)) * bell((q - 30.0) / 190.0);
  h += uAmp * 0.4 * bell((d + 235.0) / 40.0);
  h += uAmp * (0.022 * sin(0.031 * d + 0.014 * x) + 0.018 * sin(0.023 * d - 0.019 * x + 1.4)) * (1.0 - smoothstep(-360.0, -90.0, d)) * smoothstep(-1350.0, -350.0, d);
  float zg = z - uFlow;
  float near = bell((q - 30.0) / 190.0);
  h += near * uWind * (0.1 * sin(0.52 * x + 0.33 * zg) + 0.08 * sin(0.87 * zg - 0.24 * x + 1.7) + 0.05 * sin(1.13 * x - 0.71 * zg + 0.6));
  float churn = broken * smoothstep(-8.0, 4.0, d) * (1.0 - smoothstep(width, width + 22.0, d));
  h += churn * (1.7 * sin(0.19 * x + 0.9 * uTime) * sin(0.23 * zg + 0.7) + 1.3 * sin(0.37 * x - 0.7 * uTime) * sin(0.33 * zg) + 0.7 * sin(0.83 * x - 0.6 * zg));
  return h;
}

float lipThrow(float x) {
  float q = wavePocket(x);
  float hollow = waveHollow(x);
  return (1.0 - smoothstep(0.62 * hollow, 1.3 * hollow, q)) * smoothstep(0.6, 0.85, waveChannel(x));
}

float lipOut(float x, float s) {
  return s * lipThrow(x) * lipLanding() * waveWidth(wavePocket(x));
}

float lipHeightAt(float x, float s) {
  float crest = waveCrestZ(x);
  float width = waveWidth(wavePocket(x));
  float top = waveHeight(x, crest + 0.03 * width);
  float land = waveHeight(x, crest - lipLanding() * width);
  float thrown = s * lipThrow(x);
  float jet = 1.0 - thrown * thrown;
  float arch = mix(jet, sqrt(max(jet, 0.0)), 0.55);
  return land + (top - land) * (arch + 0.1 * thrown * (1.0 - thrown));
}

float splashSize(float x) {
  float q = wavePocket(x);
  float hollow = waveHollow(x);
  float landed = smoothstep(0.86, 1.0, lipThrow(x)) * (1.0 - smoothstep(0.38 * hollow, 0.7 * hollow, q));
  return landed * (0.16 + 0.84 * (1.0 - smoothstep(-26.0, -9.0, q))) * smoothstep(-46.0, -28.0, q);
}

float splashOut(float x, float v) {
  float width = waveWidth(wavePocket(x));
  return lipOut(x, 1.0) + width * (0.02 + v * mix(0.05, 0.05 + 0.3 * splashSize(x), smoothstep(-0.1, 0.4, v)));
}

float splashHeight(float x, float v) {
  return uAmp * 0.3 * splashSize(x) * max(1.0 - v * v, 0.0);
}
`;
