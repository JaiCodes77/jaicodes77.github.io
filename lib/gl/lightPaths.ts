// Light bending round a black hole, worked out once so the shader only has to look it up.
// Lengths are in Schwarzschild radii. Column: how wide of the centre a ray passes. Row: angle travelled round the hole.
export const paths = { width: 512, height: 256, far: 16, turn: 3.3 * Math.PI };
const CRITICAL = Math.sqrt(27) / 2;

/** Red: 1 / distance from the hole. Green: how far the ray was bent, or 20 if it never got out. */
export function lightPaths() {
  const { width, height, far, turn } = paths;
  const out = new Float32Array(width * height * 2);
  const SUB = 4;
  const h = turn / (height - 1) / SUB;
  const pull = (u: number) => -u + 1.5 * u * u;

  for (let i = 0; i < width; i++) {
    const s = (2 * (i + 0.5)) / width - 1;
    const b = s < 0 ? CRITICAL * (1 - s * s) : CRITICAL + (far - CRITICAL) * s * s;
    let u = 0;
    let v = 1 / b;
    let bent = 20;
    let state: "flying" | "swallowed" | "gone" = "flying";
    for (let j = 0; j < height; j++) {
      out[(j * width + i) * 2] = u;
      for (let k = 0; k < SUB && state === "flying"; k++) {
        const k1 = pull(u);
        const k2 = pull(u + (h / 2) * v);
        const k3 = pull(u + (h / 2) * v + (h * h * k1) / 4);
        const k4 = pull(u + h * v + (h * h * k2) / 2);
        const before = u;
        u += h * v + (h * h * (k1 + k2 + k3)) / 6;
        v += (h * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
        if (u >= 1) {
          u = 1;
          state = "swallowed";
        } else if (u < 0) {
          bent = (j * SUB + k + before / (before - u)) * h - Math.PI;
          u = -0.05;
          state = "gone";
        }
      }
    }
    // A ray still circling when the table ends counts as very strongly bent.
    if (state === "flying") bent = turn - Math.PI;
    for (let j = 0; j < height; j++) out[(j * width + i) * 2 + 1] = bent;
  }
  return out;
}
