import type { Glyph } from "../glyphs";

export type Placed = { glyph: Glyph; left: number; top: number; width: number; height: number };

export type Sdf = {
  data: Float32Array<ArrayBuffer>;
  width: number;
  height: number;
  /** Region the texture covers, in the same px as the words. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Deepest point inside the letters, relative to the region, and its depth in px. */
  deepest: { x: number; y: number; depth: number };
};

const PAD = 24;
const MAX_TEXELS = 520_000;
const INF = 1e20;

/** Signed distance to the letter edges: positive inside, negative outside, in css px. */
export function buildSdf(words: Placed[]): Sdf {
  const x = Math.min(...words.map((w) => w.left)) - PAD;
  const y = Math.min(...words.map((w) => w.top)) - PAD;
  const w = Math.max(...words.map((g) => g.left + g.width)) + PAD - x;
  const h = Math.max(...words.map((g) => g.top + g.height)) + PAD - y;
  const scale = Math.min(1.5, Math.sqrt(MAX_TEXELS / (w * h)));
  const width = Math.ceil(w * scale);
  const height = Math.ceil(h * scale);

  const canvas = typeof OffscreenCanvas === "undefined" ? Object.assign(document.createElement("canvas"), { width, height }) : new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  for (const { glyph, left, top, width: wide } of words) {
    const s = (wide / glyph.box[2]) * scale;
    ctx.setTransform(s, 0, 0, s, (left - x) * scale - glyph.box[0] * s, (top - y) * scale - glyph.box[1] * s);
    ctx.fill(new Path2D(glyph.d));
  }

  const alpha = ctx.getImageData(0, 0, width, height).data;
  const n = width * height;
  const outer = new Float64Array(n);
  const inner = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = alpha[i * 4 + 3] / 255;
    outer[i] = a === 1 ? 0 : a === 0 ? INF : Math.max(0, 0.5 - a) ** 2;
    inner[i] = a === 1 ? INF : a === 0 ? 0 : Math.max(0, a - 0.5) ** 2;
  }
  edt(outer, width, height);
  edt(inner, width, height);

  const data = new Float32Array(n);
  let best = 0;
  let bestAt = 0;
  for (let i = 0; i < n; i++) {
    const d = (Math.sqrt(inner[i]) - Math.sqrt(outer[i])) / scale;
    data[i] = d;
    if (d > best) {
      best = d;
      bestAt = i;
    }
  }
  return {
    data, width, height, x, y, w, h,
    deepest: { x: ((bestAt % width) + 0.5) / scale, y: (Math.floor(bestAt / width) + 0.5) / scale, depth: best },
  };
}

/** Squared euclidean distance transform (Felzenszwalb and Huttenlocher). */
function edt(grid: Float64Array, width: number, height: number) {
  const size = Math.max(width, height);
  const f = new Float64Array(size);
  const z = new Float64Array(size + 1);
  const v = new Uint32Array(size);
  for (let x = 0; x < width; x++) pass(grid, x, width, height, f, v, z);
  for (let y = 0; y < height; y++) pass(grid, y * width, 1, width, f, v, z);
}

function pass(grid: Float64Array, offset: number, stride: number, length: number, f: Float64Array, v: Uint32Array, z: Float64Array) {
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  f[0] = grid[offset];
  for (let q = 1, k = 0, s = 0; q < length; q++) {
    f[q] = grid[offset + q * stride];
    const q2 = q * q;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  for (let q = 0, k = 0; q < length; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    grid[offset + q * stride] = f[r] + (q - r) * (q - r);
  }
}
