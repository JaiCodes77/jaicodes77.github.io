import { paths } from "./lightPaths";

// GLSL shared by more than one shader.

export const head = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uView;      // viewport, css px
uniform float uScale;    // device px per css px
uniform float uTime;
const float PI = 3.14159265;
vec2 here() { return vec2(gl_FragCoord.x, uView.y * uScale - gl_FragCoord.y) / uScale; }
`;

export const gravity = `
const float CRIT = 2.598076;   // light passing closer than this never comes back
const float FAR = ${paths.far.toFixed(1)};
const float TURN = ${paths.turn.toFixed(6)};
uniform sampler2D uPaths;
uniform vec4 uHole;      // x, y, Schwarzschild radius in css px, roll
uniform vec4 uPulse;     // x, y, seconds since, strength

// Everything here is in radii: b is how wide of the centre a ray passes.
vec4 path(float b, float turned) {
  float s = b < CRIT ? .5 - .5 * sqrt(1. - b / CRIT) : .5 + .5 * sqrt((b - CRIT) / (FAR - CRIT));
  vec2 size = vec2(${paths.width.toFixed(1)}, ${paths.height.toFixed(1)});
  return texture(uPaths, vec2(clamp(s, .5 / size.x, 1. - .5 / size.x), (turned / TURN * (size.y - 1.) + .5) / size.y));
}

float bend(float b) {
  return b < FAR ? path(b, 0.).g : ((5.33 / b + 2.945) / b + 2.) / b;
}

// Where the light landing on px set out from, if it came from "far" radii behind the hole.
vec2 lens(vec2 px, float far) {
  vec2 d = px - uHole.xy;
  float b = max(length(d) / uHole.z, 1e-3);
  return px - d * (far * bend(b) / b);
}

// Letting go sends out a ripple. xy: how far it shoves things as it passes, z: how much it lights them.
vec3 wave(vec2 px) {
  if (uPulse.z > 8.) return vec3(0.);
  vec2 d = px - uPulse.xy;
  float l = max(length(d), 1.);
  float w = (l - uPulse.z * 1100.) / 67.;
  float a = exp(-.5 * w * w - uPulse.z * 1.7);
  return vec3(d / l * w * a * -32. * uPulse.w, a);
}
`;

export const malachite = `
uniform vec2 uPointer;
uniform float uHold;
uniform float uUnit;     // css px per stone cell

float hash1(float p) {
  p = fract(p * .1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1., 0.)), f.x),
             mix(hash12(i + vec2(0., 1.)), hash12(i + vec2(1., 1.)), f.x), f.y);
}
vec2 noise2(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x),
             mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), f.x), f.y);
}

vec2 grain(vec2 px) { return (px - uView * .5) / uUnit + vec2(3.7, 1.3); }

// Smooth distance to the nearest growth centre. Malachite grows in rings around these.
float field(vec2 p, vec2 pointer) {
  vec2 q = p + (vec2(noise(p * 1.1 + uTime * .05), noise(p * 1.1 + 9.2 - uTime * .04)) - .5) * .6;
  q += (noise2(q * 2.9 + 3.) - .5) * .17;
  vec2 cell = floor(q), f = q - cell;
  float s = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec2 c = .5 + .4 * sin(uTime * .11 + 6.2831 * hash2(cell + g));
    vec2 d = (g + c - f) * vec2(1., 1.22);
    float d2 = dot(d, d);
    if (d2 < 1.21) s += exp(-7. * sqrt(d2)) - 4.53e-4;
  }
  vec2 dp = q - (p - pointer) * .12 - pointer;
  float dp2 = dot(dp, dp);
  if (dp2 < 2.25) s += (.9 + 2.2 * uHold) * exp(-7. * sqrt(dp2));
  return -log(s + 1.5e-4) / 7.;
}

vec3 ramp(float t) {
  vec3 c = mix(vec3(.006, .060, .042), vec3(.012, .175, .118), smoothstep(0., .30, t));
  c = mix(c, vec3(.028, .390, .262), smoothstep(.26, .56, t));
  c = mix(c, vec3(.165, .660, .455), smoothstep(.55, .80, t));
  return mix(c, vec3(.700, .935, .810), smoothstep(.82, 1., t));
}

// p: place in the stone. h: field there. slope: how h changes per device px on screen, y down.
vec3 malachite(vec2 p, float h, vec2 slope, vec2 px, float ripple) {
  float steep = length(slope);
  float b = h * 17. + noise(p * 3.4) * .7;
  float i = floor(b), f = b - i;
  float tone = pow(mix(hash1(i), hash1(i + 1.), smoothstep(.74, .98, f)), 1.35);
  // Bands squeezed under a pixel blend into their average instead of sparkling.
  float crowd = steep * 17.;
  tone = mix(tone, .36, smoothstep(.45, 1.5, crowd));
  tone += .05 * sin(b * 18.8) * (.3 + tone) * smoothstep(-.12, .12, h) * (1. - smoothstep(.075, .15, crowd));

  // Fibres run outward from each centre, so the sheen swings as the light moves.
  vec2 dir = slope / max(steep, 1e-6);
  vec2 toLight = normalize(uPointer - px + .001);
  float silk = pow(abs(dot(dir, normalize(toLight + vec2(.35, -.5)))), 3.);
  silk = mix(.3, silk, smoothstep(.08, .55, steep * uUnit * uScale));
  silk = mix(silk, .42, smoothstep(.08, .28, crowd));
  vec3 stone = ramp(clamp(tone, 0., 1.)) * (.70 + .85 * silk);

  float near = exp(-length(px - uPointer) / (170. + 260. * uHold));
  stone *= 1. + near * (.55 + 1.3 * uHold);
  return stone + vec3(.10, .38, .25) * ripple * .8;
}
`;

export const dither = `
float speck(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5; }
`;
