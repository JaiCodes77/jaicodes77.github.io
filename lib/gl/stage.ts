import { meteorShower, STRIDE } from "../meteors";
import { createBloom } from "./bloom";
import { discFrag } from "./disc";
import { lettersFrag } from "./letters";
import { lightPaths, paths } from "./lightPaths";
import { meteorFrag, meteorVert, skyFrag } from "./sky";
import { cover, discard, link, target, texture, uniforms, type Target } from "./webgl";

export type View = {
  vw: number; vh: number; quality: number; time: number;
  pointer: { x: number; y: number; hold: number };
  pulse: { x: number; y: number; age: number; power: number };
  /** Size of one cell of stone, css px. */
  unit: number;
  dim: number;
  glow: number;
  /** No stars above "from", so they stay clear of the section before. */
  sky: { fade: number; drift: [number, number]; from: number } | null;
  hole: { x: number; y: number; radius: number; roll: number; tilt: number };
  disc: { spin: number; reach: number; power: number; gas: number; wind: number; sink: number } | null;
  letters: {
    texture: WebGLTexture;
    at: [number, number, number, number]; focus: [number, number]; to: [number, number]; zoom: number;
    bend: number; shine: number; front: [number, number, number, number]; base: number;
  } | null;
};

/** Draws the whole scene back to front: stars, shooting stars, letters, then the hole that bends them. */
export function createStage(gl: WebGL2RenderingContext) {
  const sky = link(gl, cover, skyFrag);
  const streak = link(gl, meteorVert, meteorFrag, ["aAt", "aLook"]);
  const stone = link(gl, cover, lettersFrag);
  const disc = link(gl, cover, discFrag);
  const bloom = createBloom(gl);
  if (!sky || !streak || !stone || !disc || !bloom) return null;
  const on = { sky: uniforms(gl, sky), streak: uniforms(gl, streak), stone: uniforms(gl, stone), disc: uniforms(gl, disc) };

  const screen = gl.createVertexArray();
  gl.bindVertexArray(screen);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const shower = meteorShower();
  const trails = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(trails);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, STRIDE * 4, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, STRIDE * 4, 16);
  gl.bindVertexArray(screen);

  const table = texture(gl);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, paths.width, paths.height, 0, gl.RG, gl.FLOAT, lightPaths());

  let scene: Target | null = null;

  /** Limits drawing to a box in css px. False when none of it is on screen. */
  const clip = (v: View, left: number, top: number, right: number, bottom: number) => {
    const x0 = Math.max(0, Math.floor(left * v.quality));
    const x1 = Math.min(scene!.width, Math.ceil(right * v.quality));
    const y0 = Math.max(0, Math.floor((v.vh - bottom) * v.quality));
    const y1 = Math.min(scene!.height, Math.ceil((v.vh - top) * v.quality));
    if (x1 <= x0 || y1 <= y0) return false;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, y0, x1 - x0, y1 - y0);
    return true;
  };

  const share = (u: Record<string, WebGLUniformLocation | null>, v: View) => {
    gl.uniform2f(u.uView, v.vw, v.vh);
    gl.uniform1f(u.uScale, v.quality);
    gl.uniform1f(u.uTime, v.time);
    gl.uniform1i(u.uPaths, 1);
    gl.uniform4f(u.uHole, v.hole.x, v.hole.y, Math.max(v.hole.radius, 0.02), v.hole.roll);
    gl.uniform4f(u.uPulse, v.pulse.x, v.pulse.y, v.pulse.age, v.pulse.power);
    gl.uniform2f(u.uPointer, v.pointer.x, v.pointer.y);
    gl.uniform1f(u.uHold, v.pointer.hold);
    gl.uniform1f(u.uUnit, v.unit);
    gl.uniform1f(u.uDim, v.dim);
  };

  return {
    shower,

    resize(width: number, height: number) {
      if (scene) discard(gl, scene);
      scene = target(gl, width, height);
      bloom.resize(width, height);
    },

    draw(v: View) {
      if (!scene) return;
      const { hole, letters } = v;
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.buffer);
      gl.viewport(0, 0, scene.width, scene.height);
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(screen);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, table);
      gl.activeTexture(gl.TEXTURE0);

      if (v.sky) {
        gl.useProgram(sky);
        share(on.sky, v);
        gl.uniform1f(on.sky.uFade, v.sky.fade);
        gl.uniform2f(on.sky.uDrift, ...v.sky.drift);
        gl.uniform1f(on.sky.uFrom, v.sky.from);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else {
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.enable(gl.BLEND);

      const { data, count } = shower.write();
      if (v.sky && v.sky.fade > 0.05 && count) {
        gl.useProgram(streak);
        gl.bindVertexArray(trails);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * STRIDE), gl.DYNAMIC_DRAW);
        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
        gl.uniform2f(on.streak.uView, v.vw, v.vh);
        gl.uniform1f(on.streak.uFrom, v.sky.from);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
        gl.bindVertexArray(screen);
      }

      if (letters) {
        const [x, y, w, h] = letters.at;
        let left = letters.to[0] - (letters.focus[0] - x) * letters.zoom - 16;
        let top = letters.to[1] - (letters.focus[1] - y) * letters.zoom - 16;
        let right = left + w * letters.zoom + 32;
        let bottom = top + h * letters.zoom + 32;
        // Near the hole a letter can show up outside its own box.
        const near = hole.radius * 9.5;
        if (letters.bend && hole.x + near > left && hole.x - near < right && hole.y + near > top && hole.y - near < bottom) {
          left = Math.min(left, hole.x - near);
          top = Math.min(top, hole.y - near);
          right = Math.max(right, hole.x + near);
          bottom = Math.max(bottom, hole.y + near);
        }
        if (clip(v, left, top, right, bottom)) {
          const u = on.stone;
          gl.useProgram(stone);
          share(u, v);
          gl.bindTexture(gl.TEXTURE_2D, letters.texture);
          gl.uniform1i(u.uSdf, 0);
          gl.uniform4f(u.uRegion, x, y, w, h);
          gl.uniform2f(u.uFocus, ...letters.focus);
          gl.uniform2f(u.uFocusTo, ...letters.to);
          gl.uniform1f(u.uZoom, letters.zoom);
          gl.uniform1f(u.uBend, letters.bend);
          gl.uniform1f(u.uShine, letters.shine);
          gl.uniform4f(u.uFront, ...letters.front);
          gl.uniform1f(u.uBase, letters.base);
          // Alpha keeps track of what gives off light, so only the sky and the disc glow.
          gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
      }

      if (v.disc) {
        const reach = v.disc.gas < 1 ? 1e5 : (v.disc.reach + 2.5) * hole.radius;
        if (clip(v, hole.x - reach, hole.y - reach, hole.x + reach, hole.y + reach)) {
          const u = on.disc;
          gl.useProgram(disc);
          share(u, v);
          gl.uniform1f(u.uSpin, v.disc.spin);
          gl.uniform1f(u.uTilt, hole.tilt);
          gl.uniform1f(u.uReach, v.disc.reach);
          gl.uniform1f(u.uPower, v.disc.power);
          gl.uniform1f(u.uGas, v.disc.gas);
          gl.uniform1f(u.uWind, v.disc.wind);
          gl.uniform1f(u.uSink, v.disc.sink);
          gl.blendColor(0, 0, 0, v.disc.gas);
          gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.CONSTANT_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
      }

      bloom.draw(scene, v.glow);
    },
  };
}
