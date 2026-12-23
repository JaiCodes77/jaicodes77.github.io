"use client";

import { useRef, useState } from "react";
import { useCanvas } from "@/lib/hooks";
import { clamp, ease } from "@/lib/math";
import { still } from "@/lib/motion";

type Point = [number, number];
/** Points on the picture, in percent. "lamp" lights up while the task is in that room. */
const rooms: { name: string; at: Point; lamp: Point; bridge: Point[] }[] = [
  { name: "the painting studio", at: [21.9, 26.5], lamp: [23.4, 24.5], bridge: [[25.4, 35.6], [30, 39.4], [34.8, 42.9]] },
  { name: "the drawing room", at: [78.2, 26.5], lamp: [73.8, 24.6], bridge: [[74.6, 35.6], [70, 39.4], [65.2, 42.9]] },
  { name: "the room with the servers", at: [21.8, 73], lamp: [32.6, 73.5], bridge: [[37.4, 67.2], [40.6, 64.9], [45, 61.6]] },
  { name: "the music room", at: [78.2, 73], lamp: [84.6, 65.6], bridge: [[62.6, 67.2], [59.4, 64.9], [55, 61.6]] },
  { name: "the middle office", at: [50, 49.5], lamp: [38.6, 50.6], bridge: [] },
];
const MIDDLE = 4;
const CROSSING = 0.95;

const along = (path: Point[], t: number): Point => {
  const k = clamp(t) * (path.length - 1);
  const i = Math.min(Math.floor(k), path.length - 2);
  return [0, 1].map((n) => path[i][n] + (path[i + 1][n] - path[i][n]) * (k - i)) as Point;
};

/** The office picture, with one task passed from room to room. */
export function Office() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [over, setOver] = useState<number | null>(null);
  const glow = useRef(rooms.map(() => 0));
  const task = useRef({ room: 0, next: 0, to: 1, clock: 0, going: false, quiet: null as boolean | null });

  const send = (room: number) => {
    const t = task.current;
    t.to = room;
    if (!t.going && t.room !== room) t.clock = 10;
  };

  useCanvas(ref, (ctx, w, h, dt) => {
    const t = task.current;
    t.quiet ??= still();
    const light = (x: number, y: number, r: number, strength: number, tint = "120,255,190") => {
      const cx = (x / 100) * w;
      const cy = (y / 100) * h;
      const rad = r * w;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, `rgba(${tint},${strength})`);
      g.addColorStop(0.35, `rgba(${tint},${strength * 0.32})`);
      g.addColorStop(1, `rgba(${tint},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    };
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";

    t.clock += dt;
    if (t.going && t.clock > CROSSING) {
      t.going = false;
      t.room = t.next;
      // It only passes through the middle, unless that is where it was sent.
      t.clock = t.room === MIDDLE && t.to !== MIDDLE ? 1.7 : 0;
    }
    if (!t.going && t.clock > 2.2 && !(t.quiet && t.to === t.room)) {
      if (t.to === t.room) {
        const others = [0, 1, 2, 3].filter((r) => r !== t.room);
        t.to = others[Math.floor(Math.random() * others.length)];
      }
      t.next = t.room === MIDDLE ? t.to : MIDDLE;
      t.going = true;
      t.clock = 0;
    }

    rooms.forEach((r, i) => {
      const here = !t.going && t.room === i;
      const goal = (here ? 1 : 0) + (over === i ? 0.55 : 0);
      glow.current[i] += (goal - glow.current[i]) * ease(goal > glow.current[i] ? 9 : 3.2, dt);
      const g = glow.current[i];
      if (g < 0.01) return;
      const breath = here && !t.quiet ? 0.88 + 0.12 * Math.sin(t.clock * 5) : 1;
      light(...r.at, 0.17, 0.2 * g * breath, "70,210,150");
      light(...r.lamp, 0.055, 0.75 * g * breath);
    });

    if (t.going) {
      const outward = t.room === MIDDLE;
      const path = rooms[outward ? t.next : t.room].bridge;
      const p = t.clock / CROSSING;
      const pace = p * p * (3 - 2 * p);
      const fade = Math.sin(Math.PI * clamp(p)) ** 0.4;
      for (let i = 9; i >= 0; i--) {
        const back = pace - i * 0.035;
        if (back < 0) continue;
        const spot = along(path, outward ? 1 - back : back);
        light(...spot, 0.02 - i * 0.0012, fade * (1 - i / 10) ** 2 * 0.8, i ? "90,240,170" : "230,255,242");
      }
      light(...along(path, outward ? 1 - pace : pace), 0.06, fade * 0.4);
    }
    ctx.globalCompositeOperation = "source-over";
  });

  return (
    <figure className="office">
      <div className="office-picture">
        <img src="/proxies/hq.webp" width={1882} height={1346} decoding="async" alt="The PROXIES office at night: five hexagonal rooms joined by lit green bridges" />
        <canvas ref={ref} aria-hidden="true" />
        {rooms.map((r, i) => (
          <button
            type="button" key={r.name} aria-label={`Send the task to ${r.name}`} style={{ left: `${r.at[0]}%`, top: `${r.at[1]}%` }}
            onClick={() => send(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setOver(i)} onPointerLeave={() => setOver(null)}
            onFocus={() => setOver(i)} onBlur={() => setOver(null)}
          />
        ))}
      </div>
      <figcaption className="aside">The moving light is a task. Pick a room to send it there.</figcaption>
    </figure>
  );
}
