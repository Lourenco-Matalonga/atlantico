/**
 * GPU twin of `waveMath.ts`. Scalars only and no control flow, so the unit test
 * can run this exact source as JavaScript and compare it with the CPU version.
 * Change one, change the other.
 */
export const WAVE_UNIFORM_GLSL = /* glsl */ `
uniform float uAmp;
uniform float uWidth;
uniform float uPower;
uniform float uBreakX;
uniform float uPeakX;
uniform float uHollow;
uniform float uChannelX;
uniform float uFlow;
uniform float uTime;
`;

export const WAVE_GLSL = /* glsl */ `
float bell(float v) { return exp(-v * v); }

float waveSwellSize(float q) {
  float collapse = mix(0.5, 1.0, smoothstep(-36.0, 5.0, q));
  float converge = 1.0 + 0.16 * bell((q - 26.0) / 62.0);
  float shoulder = mix(1.0, 0.34, smoothstep(55.0, 280.0, q));
  return collapse * converge * shoulder;
}

float waveChannel(float x) {
  return 1.0 - 0.8 * smoothstep(uChannelX - 40.0, uChannelX + 190.0, x);
}

float waveWidth(float q) {
  return uWidth * (1.0 + 0.4 * smoothstep(45.0, 240.0, q) + 0.15 * (1.0 - smoothstep(-40.0, 0.0, q)));
}

float waveCrestZ(float x) {
  float q = (x - uBreakX - 20.0) / 85.0;
  return 9.0 * (sqrt(1.0 + q * q) - 1.0);
}

float waveProfile(float d, float width, float power) {
  float r = 0.07 * width;
  float u = (0.5 * (d + sqrt(d * d + r * r))) / width;
  float face = pow(max(1.0 - u, 0.0001), power);
  float back = bell(min(d, 0.0) / (1.7 * width));
  return face * back - 0.07 * bell((u - 1.15) / 0.45);
}

float waveFoam(float x, float z) {
  float q = x - uBreakX;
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
  float q = x - uBreakX;
  float d = waveCrestZ(x) - z;
  float width = waveWidth(q);
  float channel = waveChannel(x);
  float size = uAmp * waveSwellSize(q) * channel;
  float h = size * waveProfile(d, width, uPower);
  float broken = (1.0 - smoothstep(-30.0, 2.0, q)) * smoothstep(0.22, 0.5, channel);
  h += size * 0.32 * broken * bell((d / width - 0.72) / 0.34);
  float e = d + 0.46 * (x - uPeakX);
  h += size * 0.24 * bell(e / (0.62 * uWidth)) * (1.0 - smoothstep(-46.0, -9.0, d)) * bell((x - uPeakX) / 190.0);
  h += uAmp * 0.4 * bell((d + 235.0) / 40.0);
  h += uAmp * 0.045 * sin(0.043 * d) * (1.0 - smoothstep(-320.0, -90.0, d));
  float zg = z - uFlow;
  float near = bell((q - 30.0) / 190.0);
  h += near * (0.1 * sin(0.52 * x + 0.33 * zg) + 0.08 * sin(0.87 * zg - 0.24 * x + 1.7) + 0.05 * sin(1.13 * x - 0.71 * zg + 0.6));
  float churn = broken * smoothstep(-8.0, 4.0, d) * (1.0 - smoothstep(width, width + 22.0, d));
  h += churn * near * (1.5 * sin(0.31 * x + 0.8 * uTime) * sin(0.27 * zg) + 0.7 * sin(0.83 * x - 0.6 * zg));
  return h;
}

float lipThrow(float x) {
  float q = x - uBreakX;
  return (1.0 - smoothstep(0.5 * uHollow, 1.2 * uHollow, q)) * smoothstep(0.6, 0.85, waveChannel(x));
}

float lipOut(float x, float s) {
  return s * lipThrow(x) * 0.64 * waveWidth(x - uBreakX);
}

float lipHeightAt(float x, float s) {
  float crest = waveCrestZ(x);
  float width = waveWidth(x - uBreakX);
  float top = waveHeight(x, crest + 0.03 * width);
  float land = waveHeight(x, crest - 0.64 * width);
  float thrown = s * lipThrow(x);
  return top + 0.08 * (top - land) * thrown * (1.0 - thrown) - (top - land) * thrown * thrown;
}
`;
