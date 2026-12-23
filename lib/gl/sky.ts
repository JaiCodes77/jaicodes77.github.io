import { gravity, head } from "./chunks";

export const skyFrag = `${head}${gravity}
uniform float uFade;
uniform vec2 uDrift;
uniform float uFrom;     // no stars above this line

vec3 hash3(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

float stars(vec2 p, float cell, float keep, float size) {
  vec2 inv = p / cell;
  vec2 c = floor(inv), f = inv - c;
  vec3 h = hash3(c);
  if (h.z > keep) return 0.;
  vec2 d = (f - .15 - .7 * h.xy) * cell;
  float d2 = dot(d, d);
  float maxR = size * 4.5;
  if (d2 > maxR * maxR) return 0.;
  vec3 k = hash3(c + 57.3);
  float bright = .22 + .78 * k.x * k.x * k.x;
  float twinkle = .8 + .2 * sin(uTime * (.6 + 2.2 * k.y) + 6.2831 * k.z);
  float s = size * (.75 + .6 * bright);
  return bright * twinkle * exp(-d2 / (s * s));
}

void main() {
  vec2 px = here();
  if (uFade <= .001 || px.y < uFrom - 40.) { outColor = vec4(0., 0., 0., 1.); return; }
  float b = length(px - uHole.xy) / uHole.z;
  if (b <= CRIT) { outColor = vec4(0., 0., 0., 1.); return; }
  vec3 push = wave(px);
  vec2 o = lens(px, 7.) + push.xy - uView * .5;
  float light = stars(o + uDrift * .35, 38., .42, .74) * .5
              + stars(o * .96 + uDrift * .7 + 900., 92., .42, .92) * .85
              + stars(o * .9 + uDrift * 1.2 + 4000., 230., .40, 1.35) * 1.5;
  if (light <= 0.) { outColor = vec4(0., 0., 0., 1.); return; }
  vec3 col = vec3(.80, 1., .91) * light * (1. + 1.6 * push.z) * smoothstep(CRIT, CRIT + .25, b);
  outColor = vec4((1. - exp(-1.9 * col)) * uFade * smoothstep(uFrom - 40., uFrom + 220., px.y), 1.);
}`;

export const meteorVert = `#version 300 es
in vec4 aAt;     // x, y, across, along
in vec2 aLook;   // brightness, 1 for the head
uniform vec2 uView;
uniform float uFrom;
out vec4 vAt;
out vec2 vLook;
void main() {
  vAt = aAt;
  vLook = aLook * vec2(smoothstep(uFrom - 40., uFrom + 220., aAt.y), 1.);
  gl_Position = vec4(aAt.x / uView.x * 2. - 1., 1. - aAt.y / uView.y * 2., 0., 1.);
}`;

export const meteorFrag = `#version 300 es
precision highp float;
in vec4 vAt;
in vec2 vLook;
out vec4 outColor;
void main() {
  float d = vLook.y > .5 ? dot(vAt.zw, vAt.zw) : vAt.z * vAt.z;
  float soft = max(0., 1. - d);
  float a = vLook.x * (vLook.y > .5 ? soft * soft * soft * .75 : soft * soft * pow(1. - vAt.w, 1.8));
  vec3 hue = mix(vec3(.93, 1., .97), vec3(.16, .72, .48), vLook.y > .5 ? sqrt(d) : smoothstep(0., .55, vAt.w));
  outColor = vec4(hue * a, 0.);
}`;
