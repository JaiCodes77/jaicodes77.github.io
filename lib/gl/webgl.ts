type GL = WebGL2RenderingContext;

/** Full-screen triangle on attribute 0. */
export const cover = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0., 1.); }`;

export type PendingProgram = {
  program: WebGLProgram;
  vert: WebGLShader;
  frag: WebGLShader;
};

/** Starts compiling and linking without stalling the main thread. */
export function compile(gl: GL, vertSource: string, fragSource: string, attributes: string[] = ["a"]): PendingProgram {
  const program = gl.createProgram()!;
  const vert = gl.createShader(gl.VERTEX_SHADER)!;
  const frag = gl.createShader(gl.FRAGMENT_SHADER)!;
  gl.shaderSource(vert, vertSource);
  gl.compileShader(vert);
  gl.shaderSource(frag, fragSource);
  gl.compileShader(frag);
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  return { program, vert, frag };
}

/** Checks link status once compilation has finished and frees shader objects. */
export function finalize(gl: GL, p: PendingProgram): WebGLProgram | null {
  const ok = !!gl.getProgramParameter(p.program, gl.LINK_STATUS);
  if (!ok && process.env.NODE_ENV !== "production") {
    console.error(gl.getShaderInfoLog(p.vert), gl.getShaderInfoLog(p.frag), gl.getProgramInfoLog(p.program));
  }
  gl.deleteShader(p.vert);
  gl.deleteShader(p.frag);
  if (!ok) {
    gl.deleteProgram(p.program);
    return null;
  }
  return p.program;
}

export function uniforms(gl: GL, program: WebGLProgram) {
  return new Proxy({} as Record<string, WebGLUniformLocation | null>, {
    get: (cache, key: string) => (key in cache ? cache[key] : (cache[key] = gl.getUniformLocation(program, key))),
  });
}

export function texture(gl: GL) {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export type Target = { texture: WebGLTexture; buffer: WebGLFramebuffer; width: number; height: number };

const bloomFormatCache = new WeakMap<GL, "r11f" | "rgba16f" | "rgba8">();

function pickBloomFormat(gl: GL): "r11f" | "rgba16f" | "rgba8" {
  const cached = bloomFormatCache.get(gl);
  if (cached) return cached;
  const extFloat = gl.getExtension("EXT_color_buffer_float");
  const extHalf = gl.getExtension("EXT_color_buffer_half_float");
  const test = (internal: number, format: number, type: number) => {
    const t = texture(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, 4, 4, 0, format, type, null);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(t);
    return ok;
  };
  let chosen: "r11f" | "rgba16f" | "rgba8" = "rgba8";
  // R11F_G11F_B10F gives floating-point precision for faint glows at half the memory bandwidth of RGBA16F.
  if (extFloat && test(gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT)) chosen = "r11f";
  else if ((extFloat || extHalf) && test(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT)) chosen = "rgba16f";
  bloomFormatCache.set(gl, chosen);
  return chosen;
}

/** Offscreen render target. Scene uses compact RGBA8; bloom uses 32-bit float R11F_G11F_B10F where supported. */
export function target(gl: GL, width: number, height: number, kind: "scene" | "bloom" = "scene"): Target {
  const t = texture(gl);
  const fmt = kind === "bloom" ? pickBloomFormat(gl) : "rgba8";
  if (fmt === "r11f") gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, width, height, 0, gl.RGB, gl.HALF_FLOAT, null);
  else if (fmt === "rgba16f") gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const buffer = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { texture: t, buffer, width, height };
}

export function discard(gl: GL, t: Target) {
  gl.deleteTexture(t.texture);
  gl.deleteFramebuffer(t.buffer);
}
