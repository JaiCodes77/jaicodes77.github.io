import { dither, gravity, head, malachite } from "./chunks";

// The hole and the matter round it. The disc can be made of malachite, of hot gas, or of anything in between.
export const discFrag = `${head}${gravity}${malachite}${dither}
uniform float uSpin;     // the gas's own clock, runs faster while held
uniform float uTilt;     // 0 looks down on the disc, pi/2 is edge on
uniform float uReach;    // outer edge of the gas, in radii
uniform float uPower;    // how hot the gas is
uniform float uGas;      // 0 all stone, 1 all gas
uniform float uWind;     // how far the stone has been wound round the hole
uniform float uSink;     // and how much of it has gone in
uniform float uDim;

const float INNER = 2.6;
const float TAU = 6.2831853;

// 1 / radius at which light passing b wide has gone "turned" of the way round.
float crossing(float b, float turned) {
  float k = 1. - cos(turned);
  float weak = sin(turned) / b + k * k / (2. * b * b);
  return b < FAR ? mix(path(b, turned).r, weak, smoothstep(FAR - 3., FAR, b)) : weak;
}

// Where light passing b wide meets the front of the disc, by Beloborodov's formula. The table above is finer near
// the hole but moves in tiny steps, and polished stone shows every one of them.
float smoothCrossing(float b, float turned) {
  float k = .5 * (1. - cos(turned)) / (1. + cos(turned));
  float s = sin(turned);
  return sqrt(k * k + b * b / (s * s)) - k;
}

// Noise that wraps in x every "around" cells, so the disc has no seam.
float loop(vec2 p, float around) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  float x0 = mod(i.x, around), x1 = mod(i.x + 1., around);
  return mix(mix(hash12(vec2(x0, i.y)), hash12(vec2(x1, i.y)), f.x),
             mix(hash12(vec2(x0, i.y + 1.)), hash12(vec2(x1, i.y + 1.)), f.x), f.y);
}

float fine(float w) { return 1. - smoothstep(.22, .65, w); }

// Streaks in the gas. "grade" is radii per device px, used to drop detail too small to draw.
float swirl(float r, float a, float age, float seed, float grade) {
  float t = (a - 4.4 * inversesqrt(r * r * r) * age + seed) / TAU;
  float y = r + .16 * (loop(vec2(t * 5., r * 1.1 + seed * 9.), 5.) - .5);
  float n = loop(vec2(t * 7., y * 2.3 + seed * 20.), 7.) * .50;
  float f1 = fine(6.1 * grade);
  n += (f1 > .001 ? mix(.5, loop(vec2(t * 16., y * 6.1 + 11.), 16.), f1) : .5) * .27;
  float f2 = fine(15. * grade);
  n += (f2 > .001 ? mix(.5, loop(vec2(t * 34., y * 15. + 37.), 34.), f2) : .5) * .15;
  float f3 = fine(37. * grade);
  return n + (f3 > .001 ? mix(.5, loop(vec2(t * 64., y * 37. + 5.), 64.), f3) : .5) * .08;
}

vec3 glow(float t) {
  vec3 c = mix(vec3(.002, .040, .025), vec3(.022, .300, .195), smoothstep(0., .34, t));
  c = mix(c, vec3(.150, .690, .465), smoothstep(.28, .66, t));
  c = mix(c, vec3(.600, .950, .800), smoothstep(.62, 1.0, t));
  return mix(c, vec3(.84, 1., .93), smoothstep(1.0, 1.5, t));
}

// How much brighter matter looks for moving towards you.
float beam(float r, vec3 at, vec3 normal) {
  float speed = sqrt(.5 / (r - 1.));
  float toward = dot(cross(normal, at) / r, vec3(0., 0., 1.)) * speed;
  return sqrt(1. - 1.5 / r) / (1. - toward);
}

// Colour already multiplied by how solid it is.
vec4 gas(float r, vec3 at, vec3 normal, float grade, float lip, float hot) {
  float edge = smoothstep(lip, lip + .45, r) * (1. - smoothstep(uReach * .45, uReach, r));
  if (edge <= 0.) return vec4(0.);
  float a = atan(at.y * normal.z - at.z * normal.y, at.x);

  // Inner gas laps outer gas for ever, so two copies of the pattern take turns before it winds up too tight.
  const float LAP = 16.;
  float t0 = fract(uSpin / LAP), t1 = fract(uSpin / LAP + .5);
  float w = abs(2. * t0 - 1.);
  float n = mix(swirl(r, a, (t0 + .35) * LAP, 0., grade), swirl(r, a, (t1 + .35) * LAP, 2.4, grade), w);
  n = smoothstep(.25, .78, n);

  float shift = beam(r, at, normal);
  float heat = pow(INNER / r, .9) * (.30 + .85 * n) * pow(shift, 1.25) * 1.22 * pow(uPower, .7) * mix(.35, 1., hot);
  float body = edge * (.10 + .90 * n * n) * mix(1., .5, smoothstep(3., 9., r));
  return vec4(glow(heat) * (.22 + 1.25 * heat) * body * sqrt(uPower), clamp(body * 1.2, 0., 1.));
}

// Which bit of the flat stone ends up at this point of the disc, once it has been wound and pulled in.
vec2 origin(float r, vec3 at, vec3 normal, float c, float s) {
  vec2 v = vec2(at.x, at.y * normal.z - at.z * normal.y);
  float rm = max(r, 1.);
  float turn = uWind * inversesqrt(rm * rm * rm);
  float cw = cos(turn), sw = sin(turn);
  v = vec2(cw * v.x + sw * v.y, cw * v.y - sw * v.x) * sqrt(1. + uSink / (r * r));
  return grain(uHole.xy + uHole.z * vec2(c * v.x + s * v.y, s * v.x - c * v.y));
}

// Stone about to go in runs hot.
vec3 heated(vec3 stone, float r, vec3 at, vec3 normal, float lip) {
  float near = smoothstep(7.5, lip, r) * smoothstep(1.5, 30., uHole.z);
  float moving = smoothstep(0., 14., uWind);
  float shift = mix(1., pow(beam(max(r, 2.), at, normal), 1.5), moving);
  float bright = dot(stone, vec3(.2, .7, .1));
  vec3 hot = glow(bright * 1.9 + .30 * near) * (.25 + 2.2 * bright);
  stone = mix(stone, hot, near * .75) * mix(1., shift * (1. + .8 * near), max(near, moving * .6));
  stone += vec3(.30, .88, .62) * exp(-max(r - lip, 0.) * 5.5) * near * mix(.8, 1.1 * shift, moving);
  // Bright bands level off instead of burning out to flat white.
  return mix(stone, 1. - exp(-stone * vec3(1.05, 1.3, 1.2)), near);
}

void main() {
  vec2 px = here();
  vec3 wv = wave(px);
  vec2 q = (px + wv.xy * .7 - uHole.xy) / uHole.z;
  float b = max(length(q), 1e-3);
  float c = cos(uHole.w), s = sin(uHole.w);
  vec2 e = vec2(c * q.x + s * q.y, s * q.x - c * q.y) / b;   // across the screen, level with the disc, y up
  vec3 normal = vec3(0., sin(uTilt), cos(uTilt));
  float first = PI * .5 + atan(normal.y * e.y / normal.z);

  vec3 shine = vec3(0.), solid = vec3(0.);
  float clear = 1.;

  // Light can meet the disc twice: once on the way in, and again after swinging round behind.
  vec2 r = 1. / max(vec2(crossing(b, first), crossing(b, first + PI)), 1e-5);
  vec2 grade = fwidth(min(r, 60.));
  // The second image gets squeezed below a pixel near the ring; fade it there.
  float squeezed = 1. - smoothstep(.02, .09, fwidth(1. / r.y));

  // The stone lies in the plane of the disc. With a tiny hole and no tilt this is just the flat stone on the screen.
  // It runs further in than gas can, and draws back as it burns.
  float lip = mix(1.62, INNER, smoothstep(.1, .8, uGas));
  float hot0 = smoothstep(0., 1., uGas * 2.1 - 1.1 * smoothstep(INNER, 11., r.x));
  vec3 stone = vec3(0.), under = vec3(0.);
  if (uGas < 1.) {
    // Only evaluate stone where it is outside the lip margin and not fully replaced by hot gas.
    if (r.x > lip - .15 && hot0 < .999) {
      float near = smoothCrossing(b, first);
      vec3 at = near * (cos(first) * vec3(0., 0., 1.) + sin(first) * vec3(e, 0.));
      vec2 p = origin(near, at, normal, c, s);
      float h = field(p, grain(uPointer));
      stone = heated(malachite(p, h, vec2(dFdx(h), -dFdy(h)), px, wv.z) * uDim, near, at, normal, lip);
    }
    if (uGas < .35 && r.y < 30. && r.y > lip && b < 6. && squeezed > .001) {
      vec3 at = r.y * (cos(first + PI) * vec3(0., 0., 1.) + sin(first + PI) * vec3(e, 0.));
      vec2 p = origin(r.y, at, normal, c, s);
      under = heated(malachite(p, field(p, grain(uPointer)), vec2(grade.y * uHole.z / uUnit, 0.), px, 0.) * uDim, r.y, at, normal, lip) * .7;
    }
  }

  for (int i = 0; i < 2; i++) {
    if (clear < .002) break;
    float turned = first + float(i) * PI;
    float ri = i == 0 ? r.x : r.y;
    float keep = i == 1 ? squeezed : 1.;
    if (ri > 1e4 || turned > TURN || keep <= .001) continue;
    // The gas lights from the inside out.
    float hot = i == 0 ? hot0 : smoothstep(0., 1., uGas * 2.1 - 1.1 * smoothstep(INNER, 11., ri));
    float rock = (1. - hot) * smoothstep(lip, lip + .10, ri) * keep * (i == 1 ? 1. - smoothstep(0., .35, uGas) : 1.);
    vec4 g = vec4(0.);
    if (hot > .001 && ri > lip && ri < uReach) {
      vec3 at = ri * (cos(turned) * vec3(0., 0., 1.) + sin(turned) * vec3(e, 0.));
      g = gas(ri, at, normal, i == 0 ? grade.x : grade.y, lip, hot) * hot * keep;
    }
    shine += clear * g.rgb;
    solid += clear * rock * (i == 0 ? stone : under);
    clear *= 1. - min(g.a + rock, 1.);
  }

  float awake = smoothstep(0., .5, uGas);
  if (awake > .001 && b > CRIT * .6 && b < uReach + 2.3) {
    float halo = exp(-length(vec2(e.x, e.y * mix(1., 2.1, sin(uTilt)))) * b * .34);
    shine += vec3(.015, .13, .08) * halo * uPower * awake * smoothstep(CRIT * .6, CRIT * 1.5, b) * (1. - smoothstep(uReach - 1., uReach + 2.3, b));
  }

  float shadow = 1. - smoothstep(-1., 1., (b - CRIT) * uHole.z * uScale);
  // Light that circled the hole more than once lands in a ring thinner than a pixel, so draw it as a line.
  float ringD = (b - CRIT * 1.004) * uHole.z / .85;
  if (abs(ringD) < 3.5) {
    float ring = exp(-ringD * ringD);
    shine += vec3(.42, .92, .70) * ring * clear * mix(.25, uPower, awake) * smoothstep(1.5, 12., uHole.z) * (.40 - .34 * e.x * sin(uTilt));
  }
  clear *= 1. - shadow;

  vec3 col = 1. - exp(-2.1 * shine) + solid;
  col += speck(gl_FragCoord.xy) / 255. * step(.002, max(col.r, max(col.g, col.b)));
  outColor = vec4(col, 1. - clear);
}`;
