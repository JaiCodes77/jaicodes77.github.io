type Hole = { x: number; y: number; radius: number };
type Meteor = { x: number; y: number; vx: number; vy: number; age: number; life: number; tail: number; power: number; trail: number[] };

const MAX = 18;
const POINTS = 40;
/** x, y, across, along, brightness, is-head */
export const STRIDE = 6;

export function meteorShower() {
  const live: Meteor[] = [];
  const data = new Float32Array((MAX * (POINTS * 2 + 2) + MAX * 6) * STRIDE);
  let wait = 1.1;

  const add = (x: number, y: number, angle: number, speed: number, life: number, tail: number, power: number) => {
    if (live.length >= MAX) return;
    live.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life, tail, power, trail: [x, y] });
  };

  const fall = (vw: number, vh: number, hole: Hole) => {
    const size = Math.min(1.25, Math.max(0.6, vw / 1440));
    const angle = Math.PI - (0.42 + Math.random() * 0.32);
    // About half of them pass close enough to the hole to be bent or caught.
    const near = Math.random() < 0.5;
    const aimX = near ? hole.x + (Math.random() - 0.5) * hole.radius * 16 : vw * (0.1 + Math.random() * 0.8);
    const aimY = near ? hole.y - hole.radius * (1 + Math.random() * 5) : vh * Math.random() * 0.5;
    const back = 420 * size + Math.random() * 260;
    add(aimX - Math.cos(angle) * back, aimY - Math.sin(angle) * back, angle, (820 + Math.random() * 520) * size, 1.15 + Math.random() * 0.7, (190 + Math.random() * 190) * size, 0.75 + Math.random() * 0.25);
  };

  return {
    /** Let go: a handful of stars leave from under the pointer. */
    burst(x: number, y: number, strength: number) {
      const n = 3 + Math.round(strength * 6);
      const turn = Math.random() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const angle = turn + ((i + Math.random() * 0.6) / n) * Math.PI * 2;
        add(x, y, angle, 520 + Math.random() * 420 + strength * 420, 0.8 + Math.random() * 0.6, 110 + strength * 150, 0.9);
      }
    },

    /** Moves everything on and returns how much light the hole just swallowed. */
    step(dt: number, vw: number, vh: number, hole: Hole, pull: number) {
      let caught = 0;
      wait -= dt;
      if (wait < 0) {
        fall(vw, vh, hole);
        wait = Math.random() < 0.25 ? 0.25 : 1.4 + Math.random() * 2.4;
      }
      const mass = hole.radius * 1.15e6 * pull;
      for (let i = live.length - 1; i >= 0; i--) {
        const m = live[i];
        m.age += dt;
        for (let k = 0; k < 3; k++) {
          const dx = hole.x - m.x;
          const dy = hole.y - m.y;
          const d = Math.hypot(dx, dy);
          if (d < hole.radius * 2.6) {
            if (m.age < m.life) {
              caught += m.power;
              m.age = Math.max(m.age, m.life - 0.12);
              m.vx *= 0.2;
              m.vy *= 0.2;
            }
            break;
          }
          const a = (mass / (d * d * d)) * (dt / 3);
          m.vx += dx * a;
          m.vy += dy * a;
          m.x += (m.vx * dt) / 3;
          m.y += (m.vy * dt) / 3;
        }
        m.trail.unshift(m.x, m.y);
        if (m.trail.length > POINTS * 2) m.trail.length = POINTS * 2;
        if (m.age > m.life + 0.35) live.splice(i, 1);
      }
      return Math.min(caught, 1);
    },

    /** One triangle strip for every trail and head. */
    write() {
      let n = 0;
      const put = (x: number, y: number, across: number, along: number, light: number, head: number) => {
        data.set([x, y, across, along, light, head], n * STRIDE);
        n++;
      };
      for (const m of live) {
        const light = m.power * Math.min(1, m.age / 0.12) * Math.min(1, Math.max(0, (m.life + 0.35 - m.age) / 0.5));
        const t = m.trail;
        const count = t.length / 2;
        if (count < 2 || light <= 0) continue;
        let run = 0;
        let started = false;
        for (let i = 0; i < count; i++) {
          const x = t[i * 2];
          const y = t[i * 2 + 1];
          const j = Math.min(count - 1, i + 1);
          const h = Math.max(0, i - 1);
          const tx = t[h * 2] - t[j * 2];
          const ty = t[h * 2 + 1] - t[j * 2 + 1];
          const len = Math.hypot(tx, ty) || 1;
          if (i) run += Math.hypot(x - t[i * 2 - 2], y - t[i * 2 - 1]);
          const along = Math.min(1, run / m.tail);
          const wide = 2.3 * (1 - along * 0.75);
          const nx = (-ty / len) * wide;
          const ny = (tx / len) * wide;
          if (!started && n) put(x + nx, y + ny, 1, along, 0, 0);
          put(x + nx, y + ny, 1, along, light, 0);
          put(x - nx, y - ny, -1, along, light, 0);
          started = true;
          if (along >= 1) break;
        }
        put(data[(n - 1) * STRIDE], data[(n - 1) * STRIDE + 1], -1, 1, 0, 0);
        const g = 9;
        const [x, y] = t;
        put(x - g, y - g, -1, -1, 0, 1);
        put(x - g, y - g, -1, -1, light, 1);
        put(x + g, y - g, 1, -1, light, 1);
        put(x - g, y + g, -1, 1, light, 1);
        put(x + g, y + g, 1, 1, light, 1);
        put(x + g, y + g, 1, 1, 0, 1);
      }
      return { data, count: n };
    },
  };
}
