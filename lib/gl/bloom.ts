import { dither } from "./chunks";
import { compile, cover, discard, finalize, target, uniforms, type PendingProgram, type Target } from "./webgl";

const top = `#version 300 es
precision highp float;
uniform sampler2D uFrom;
uniform vec2 uStep;
out vec4 outColor;`;

// 5-tap bilinear downsample (center + 4 corners). Alpha marks emissive pixels on the first pass.
const downFrag = `${top}
uniform float uFirst;
vec3 at(vec2 uv, float x, float y) {
  vec4 c = texture(uFrom, uv + uStep * vec2(x, y));
  vec3 v = c.rgb * mix(1., c.a, uFirst);
  return v * mix(1., smoothstep(.08, .75, max(v.r, max(v.g, v.b))), uFirst);
}
void main() {
  vec2 uv = gl_FragCoord.xy * uStep * 2.;
  vec3 c = at(uv, 0., 0.) * .5;
  c += (at(uv, -1., -1.) + at(uv, 1., -1.) + at(uv, -1., 1.) + at(uv, 1., 1.)) * .125;
  outColor = vec4(c, 1.);
}`;

// 4-tap bilinear tent upsample.
const upFrag = `${top}
uniform float uGain;
vec3 at(vec2 uv, float x, float y) { return texture(uFrom, uv + uStep * vec2(x, y)).rgb; }
void main() {
  vec2 uv = gl_FragCoord.xy * uStep * .5;
  vec3 c = at(uv, -.5, -.5) + at(uv, .5, -.5) + at(uv, -.5, .5) + at(uv, .5, .5);
  outColor = vec4(c * (.25 * uGain), 1.);
}`;

const lastFrag = `${top}${dither}
uniform sampler2D uGlow;
uniform float uGain;
void main() {
  vec3 c = texelFetch(uFrom, ivec2(gl_FragCoord.xy), 0).rgb;
  vec3 g = texture(uGlow, gl_FragCoord.xy * uStep).rgb * uGain;
  c = c + g - c * g;
  outColor = vec4(c + speck(gl_FragCoord.xy + 7.) / 255. * step(.0015, max(g.g, c.g)), 1.);
}`;

/** Spreads the light of the scene and puts the result on the canvas. */
export function createBloom(gl: WebGL2RenderingContext) {
  const pending: PendingProgram[] = [
    compile(gl, cover, downFrag),
    compile(gl, cover, upFrag),
    compile(gl, cover, lastFrag),
  ];
  let down: WebGLProgram | null = null;
  let up: WebGLProgram | null = null;
  let last: WebGLProgram | null = null;
  let d: Record<string, WebGLUniformLocation | null> = {};
  let u: Record<string, WebGLUniformLocation | null> = {};
  let l: Record<string, WebGLUniformLocation | null> = {};
  let levels: Target[] = [];

  const use = (from: Target, to: Target | null, width: number, height: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.buffer ?? null);
    gl.viewport(0, 0, width, height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
  };

  return {
    pending,
    finalize() {
      down = finalize(gl, pending[0]);
      up = finalize(gl, pending[1]);
      last = finalize(gl, pending[2]);
      if (!down || !up || !last) return false;
      d = uniforms(gl, down);
      u = uniforms(gl, up);
      l = uniforms(gl, last);
      return true;
    },
    resize(width: number, height: number) {
      levels.forEach((t) => discard(gl, t));
      levels = [];
      for (let w = width >> 1, h = height >> 1; levels.length < 6 && Math.min(w, h) > 8; w >>= 1, h >>= 1) levels.push(target(gl, w, h, "bloom"));
    },
    draw(scene: Target, gain: number) {
      if (!down || !up || !last) return;
      gl.disable(gl.BLEND);
      gl.disable(gl.SCISSOR_TEST);
      if (gain > 0) {
        gl.useProgram(down);
        gl.uniform1i(d.uFrom, 0);
        levels.forEach((to, i) => {
          const from = i ? levels[i - 1] : scene;
          use(from, to, to.width, to.height);
          gl.uniform2f(d.uStep, 0.5 / to.width, 0.5 / to.height);
          gl.uniform1f(d.uFirst, i ? 0 : 1);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        });
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(up);
        gl.uniform1i(u.uFrom, 0);
        for (let i = levels.length - 1; i > 0; i--) {
          const to = levels[i - 1];
          use(levels[i], to, to.width, to.height);
          gl.uniform2f(u.uStep, 2 / to.width, 2 / to.height);
          gl.uniform1f(u.uGain, 0.85);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.disable(gl.BLEND);
      }
      gl.useProgram(last);
      use(scene, null, scene.width, scene.height);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, levels[0]?.texture ?? null);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(l.uFrom, 0);
      gl.uniform1i(l.uGlow, 1);
      gl.uniform2f(l.uStep, 1 / scene.width, 1 / scene.height);
      gl.uniform1f(l.uGain, levels.length ? gain : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      levels.forEach((t) => discard(gl, t));
      levels = [];
      if (down) gl.deleteProgram(down);
      if (up) gl.deleteProgram(up);
      if (last) gl.deleteProgram(last);
    },
  };
}
