import { dither, gravity, head, malachite } from "./chunks";

export const lettersFrag = `${head}${gravity}${malachite}${dither}
uniform sampler2D uSdf;
uniform vec4 uRegion;    // where the letters are, css px
uniform vec2 uFocus;     // point the zoom keeps hold of
uniform vec2 uFocusTo;   // where that point sits on screen
uniform float uZoom;
uniform float uBend;     // how far behind the hole the letters are, in radii
uniform float uShine;    // light the disc throws on them
uniform vec4 uFront;     // the stone spreads along xy and has got as far as z, over a width of w
uniform float uBase;     // brightness of letters the stone has not reached
uniform float uDim;

float letters(vec2 px) {
  vec2 uv = (uFocus + (px - uFocusTo) / uZoom - uRegion.xy) / uRegion.zw;
  vec2 inside = step(vec2(0.), uv) * step(uv, vec2(1.));
  return mix(-24., texture(uSdf, clamp(uv, 0., 1.)).r, inside.x * inside.y) * uZoom;
}

// Only bends what is close, so the name stays straight while the hole is at rest.
vec2 bent(vec2 px) { return lens(px, uBend * smoothstep(9.5, 4., length(px - uHole.xy) / uHole.z)); }

void main() {
  vec2 px = here();
  vec2 away = px - uHole.xy;
  float b = length(away) / uHole.z;
  vec3 push = wave(px);
  vec2 at = bent(px) + push.xy;

  float d = letters(at);
  // One device px of edge, however much the lens stretches or squeezes the letter.
  float grade = clamp(length(vec2(dFdx(d), dFdy(d))), .3 / uScale, 12.);
  if (d < -12. || d < -2.5 * grade || b < CRIT) { outColor = vec4(0.); return; }

  float cover = smoothstep(-.7, .7, d / grade) * smoothstep(CRIT + .05, CRIT + .8, b);

  vec2 p = grain(at);
  float h = field(p, grain(uPointer)) + push.z * .10;
  vec3 stone = malachite(p, h, vec2(dFdx(h), -dFdy(h)), px, push.z);

  float rim = smoothstep(4.5, 0., d) * smoothstep(3., 1., uZoom);
  float shine = uShine * exp(-max(b - CRIT, 0.) * .36);
  if (rim > .001) {
    vec2 x = vec2(1.5, 0.);
    vec2 gd = vec2(letters(bent(px + x.xy) + push.xy) - letters(bent(px - x.xy) + push.xy),
                   letters(bent(px + x.yx) + push.xy) - letters(bent(px - x.yx) + push.xy));
    vec2 nd = gd / max(length(gd), 1e-4);
    vec2 toLight = normalize(uPointer - px + .001);
    float lit = dot(nd, normalize(vec2(.35, .9) - toLight * .5));
    stone = stone * (1. - rim * .5 * max(-lit, 0.)) + vec3(.45, .80, .62) * rim * .42 * max(lit, 0.);
    stone *= 1. + 1.5 * shine;
    stone += vec3(.42, .92, .68) * shine * rim * max(dot(nd, away / max(length(away), 1.)), 0.) * 1.6;
  } else {
    stone *= 1. + 1.5 * shine;
  }

  float grow = clamp((uFront.z - dot(at, uFront.xy)) / uFront.w, 0., 1.);
  grow = 1. - pow(1. - grow, 2.2);
  float edge = mix(-.35, 1.15, grow);
  float grown = smoothstep(edge + .012, edge - .012, h);
  float front = exp(-abs(h - edge) * 38.) * step(.001, grow) * step(grow, .999);
  vec3 bare = vec3(.014, .030, .022) * uBase * (1. + 14. * shine);
  vec3 col = mix(bare, stone * uDim, grown) + vec3(.22, .66, .45) * front * .9 * uDim;
  col += speck(gl_FragCoord.xy) / 255.;
  outColor = vec4(max(col, 0.), mix(uBase, 1., grown)) * cover;
}`;
