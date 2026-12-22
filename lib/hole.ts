export type Spot = { x: number; y: number };

const TOP_SPEED = 1700;

/** The black hole as a thing with weight: it can be carried, thrown, and always drifts back to where it lives. */
export function createHole() {
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  let grip: Spot | null = null;

  return {
    get x() { return x; },
    get y() { return y; },
    get vx() { return vx; },
    get vy() { return vy; },
    get held() { return !!grip; },
    /** Puts it somewhere and forgets how it got there. */
    put(spot: Spot) {
      x = spot.x;
      y = spot.y;
      vx = vy = 0;
    },
    grab(pointer: Spot) {
      grip = { x: x - pointer.x, y: y - pointer.y };
    },
    drop() {
      grip = null;
      const speed = Math.hypot(vx, vy);
      if (speed > TOP_SPEED) {
        vx *= TOP_SPEED / speed;
        vy *= TOP_SPEED / speed;
      }
    },
    step(dt: number, home: Spot, pointer: Spot, vw: number, vh: number) {
      const tx = grip ? pointer.x + grip.x : home.x;
      const ty = grip ? pointer.y + grip.y : home.y;
      const pull = grip ? 420 : 5;
      const drag = grip ? 38 : 1.7;
      const n = Math.max(1, Math.ceil(dt / 0.006));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        vx += ((tx - x) * pull - vx * drag) * h;
        vy += ((ty - y) * pull - vy * drag) * h;
        x += vx * h;
        y += vy * h;
        if (grip) continue;
        // Thrown at an edge, it turns round softly.
        if (x < 0) vx -= x * 90 * h;
        if (x > vw) vx -= (x - vw) * 90 * h;
        if (y < 0) vy -= y * 90 * h;
        if (y > vh) vy -= (y - vh) * 90 * h;
      }
    },
  };
}

/** The way in: along the name first, then up to where it lives. "along" is the direction the stone spreads. */
export function wayIn(k: number, from: Spot, home: Spot, stacked: boolean): Spot {
  const go = 1 - (1 - k) ** 2.4;
  const rise = k * k * (3 - 2 * k);
  return stacked
    ? { x: from.x + (home.x - from.x) * rise, y: from.y + (home.y - from.y) * go }
    : { x: from.x + (home.x - from.x) * go, y: from.y + (home.y - from.y) * rise };
}
