"use client";

import { useEffect, useRef, useState } from "react";
import { useCanvas } from "@/lib/hooks";
import { clamp, ease, mix, smooth } from "@/lib/math";
import { still } from "@/lib/motion";

type Node = { title: string; x: number; y: number; vx: number; vy: number; heat: number; glint: number; found: boolean };

const titles: [string, number][] = [
  ["Grafana query for slow endpoints", 0], ["topk in PromQL", 0], ["Reading a trace waterfall", 0], ["Picking latency buckets", 0],
  ["Index on two columns", 1], ["Why OFFSET gets slow", 1], ["Upsert without duplicates", 1], ["Reading EXPLAIN output", 1],
  ["Catching ⌘V before other apps", 2], ["Menu bar app that never takes focus", 2], ["Signing a Mac app locally", 2],
  ["Stop an agent from looping", 3], ["Allowlist for a browser agent", 3], ["One tool call at a time", 3], ["Local embeddings for search", 3],
  ["Drag and drop board", 4], ["Canvas at 60 frames", 4], ["Spring or ease-out", 4],
];
const reasons = ["Both about monitoring", "Both about Postgres", "Both about Mac apps", "Both about agents", "Both about interfaces"];
const bridges: [number, number, string][] = [
  [0, 7, "Both chase slow queries"], [3, 5, "Both about latency"], [14, 4, "Both about search speed"], [8, 13, "Both take one action at a time"], [16, 9, "Both about smooth windows"], [12, 9, "Both ask for permission"],
];
const edges = [
  ...titles.flatMap(([, t], i) => titles.flatMap(([, u], j) => (j > i && t === u && (j - i < 2 || (i + j) % 3 === 0) ? [{ a: i, b: j, why: reasons[t] }] : []))),
  ...bridges.map(([a, b, why]) => ({ a, b, why })),
];
const asks = [
  { q: "How did I find the slow endpoints?", a: "With topk over request duration, grouped by route.", from: [0, 1] },
  { q: "What stopped the agent looping?", a: "A hard limit of 12 steps for each task.", from: [11, 13] },
  { q: "Who won the 1998 World Cup?", a: "That isn’t anywhere in your history.", from: [] },
];
/** Seconds for a question to cross the whole map, and for what it finds to come back. */
const SWEEP = 0.8;
const RETURN = 0.55;

export function Jistory() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ask, setAsk] = useState<number | null>(null);
  const [told, setTold] = useState(true);
  const [hover, setHover] = useState<number | null>(null);
  const grab = useRef<{ i: number; x: number; y: number } | null>(null);
  const search = useRef({ at: -99, x: 0, y: 0 });
  const timer = useRef(0);
  const live = useRef({ widths: [] as number[], focus: 0, glow: edges.map(() => 0), signal: null as null | { edge: number; back: boolean; at: number }, next: 0, font: "", quiet: false });
  const nodes = useRef<Node[]>(
    titles.map(([title, topic], i) => {
      const a = (topic / 5) * Math.PI * 2 - 0.6;
      return { title, x: Math.cos(a) * 300 + Math.cos(i * 2.4) * 60, y: Math.sin(a) * 140 + Math.sin(i * 2.4) * 40, vx: 0, vy: 0, heat: 0, glint: 0, found: true };
    }),
  );
  useEffect(() => {
    live.current.quiet = still();
    return () => clearTimeout(timer.current);
  }, []);

  const put = (i: number, button: HTMLElement) => {
    clearTimeout(timer.current);
    if (ask === i) return setAsk(null);
    const map = ref.current!.getBoundingClientRect();
    const b = button.getBoundingClientRect();
    const quiet = live.current.quiet;
    search.current = { at: performance.now() / 1000 - (quiet ? 99 : 0), x: b.left + b.width / 2 - map.left - map.width / 2, y: b.top - map.top - map.height / 2 };
    for (const n of nodes.current) n.found = quiet;
    setAsk(i);
    setTold(quiet);
    if (!quiet) timer.current = window.setTimeout(() => setTold(true), (SWEEP * 0.8 + RETURN) * 1000);
  };

  const at = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  };
  const nearest = (p: { x: number; y: number }) => {
    let best = -1;
    let d = 30;
    nodes.current.forEach((n, i) => {
      const k = Math.hypot(n.x - p.x, n.y - p.y);
      if (k < d) [d, best] = [k, i];
    });
    return best;
  };

  useCanvas(ref, (ctx, w, h, dt, t) => {
    const ns = nodes.current;
    const me = live.current;
    const wide = w > 820;
    const step = dt * 60;
    me.font ||= getComputedStyle(ref.current!).fontFamily;
    ctx.font = `500 14px ${me.font}`;
    if (!me.widths.length) {
      me.widths = titles.map(([s]) => ctx.measureText(s).width + 34);
      for (const n of ns) n.x *= Math.min(1, w / 1000);
    }
    const sway = me.quiet ? 0 : 0.012;
    for (let i = 0; i < ns.length; i++) {
      const a = ns[i];
      for (let j = i + 1; j < ns.length; j++) {
        const b = ns[j];
        const dx = a.x - b.x;
        const dy = (a.y - b.y) * 1.9;
        const f = (wide ? 5200 * (w / 1300) ** 2 : 700) / (dx * dx + dy * dy + 700);
        const l = Math.hypot(dx, dy) || 1;
        a.vx += (dx / l) * f * step; a.vy += (dy / l) * f * step * 0.7;
        b.vx -= (dx / l) * f * step; b.vy -= (dy / l) * f * step * 0.7;
        // Labels sit to the right of each dot, so keep neighbours off the same line.
        const gap = a.y - b.y;
        if (wide && Math.abs(gap) < 32 && dx < me.widths[j] && dx > -me.widths[i]) {
          const push = (32 - Math.abs(gap)) * 0.06 * (gap < 0 ? -1 : 1) * step;
          a.vy += push; b.vy -= push;
        }
      }
      a.vx += (-(a.x + (wide ? 90 : 0)) * (wide ? 0.0011 : 0.0015) * (1300 / w) + Math.sin(t * 0.4 + i) * sway) * step;
      a.vy += (-a.y * 0.0034 * (520 / h) + Math.cos(t * 0.33 + i * 2) * sway) * step;
    }
    for (const { a, b } of edges) {
      const dx = ns[b].x - ns[a].x;
      const dy = ns[b].y - ns[a].y;
      const l = Math.hypot(dx, dy) || 1;
      const f = (l - (wide ? w * 0.145 : 62)) * 0.0016 * step;
      ns[a].vx += (dx / l) * f * 10; ns[a].vy += (dy / l) * f * 10;
      ns[b].vx -= (dx / l) * f * 10; ns[b].vy -= (dy / l) * f * 10;
    }

    // The question spreads from its button. Each chat glints as it passes, and the ones that match stay lit.
    const { x: sx, y: sy } = search.current;
    const since = t - search.current.at;
    const span = Math.max(...[-w / 2, w / 2].map((x) => Math.hypot(x - sx, -h / 2 - sy)));
    const reach = (since / SWEEP) * span;
    const from = ask === null ? [] : asks[ask].from;
    const lit = new Set<number>();
    ns.forEach((n, i) => {
      if (!n.found && Math.hypot(n.x - sx, n.y - sy) < reach) {
        n.found = true;
        n.glint = 1;
        n.vx += ((n.x - sx) / span) * 1.4;
        n.vy += ((n.y - sy) / span) * 1.4;
      }
      if (n.found && from.includes(i)) lit.add(i);
    });
    if (hover !== null) {
      lit.add(hover);
      for (const { a, b } of edges) if (a === hover || b === hover) lit.add(a === hover ? b : a);
    }
    me.focus += ((lit.size || (ask !== null && since < SWEEP) ? 1 : 0) - me.focus) * ease(8, dt);
    ns.forEach((n, i) => {
      if (grab.current?.i === i) {
        n.x += (grab.current.x - n.x) * ease(40, dt); n.y += (grab.current.y - n.y) * ease(40, dt); n.vx = n.vy = 0;
      } else {
        const drag = Math.pow(0.86, step);
        n.vx *= drag; n.vy *= drag;
        n.x += n.vx * step * 0.6; n.y += n.vy * step * 0.6;
        n.x = clamp(n.x, -w / 2 + 24, w / 2 - (wide ? 190 : 24));
        n.y = clamp(n.y, -h / 2 + 24, h / 2 - 24);
      }
      n.heat += ((lit.has(i) ? 1 : 0) - n.heat) * ease(9, dt);
      n.glint *= Math.exp(-dt * 4.5);
    });

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.lineCap = "round";

    if (ask !== null && since < SWEEP * 1.15) {
      const fade = 1 - smooth(0.55, 1.15, since / SWEEP);
      for (let i = 0; i < 7; i++) {
        if (reach - i * 9 < 1) break;
        ctx.strokeStyle = `rgba(165,230,198,${0.34 * fade * (1 - i / 7) ** 2})`;
        ctx.lineWidth = i ? 9 : 1.5;
        ctx.beginPath(); ctx.arc(sx, sy, reach - i * 9, 0, 7); ctx.stroke();
      }
    }

    edges.forEach(({ a, b }, i) => {
      const on = hover !== null ? a === hover || b === hover : lit.has(a) && lit.has(b);
      const g = (me.glow[i] += ((on ? 1 : 0) - me.glow[i]) * ease(8, dt));
      ctx.strokeStyle = `rgba(${mix(53, 165, g)},${mix(176, 230, g)},${mix(124, 198, g)},${mix(mix(0.32, 0.1, me.focus), 0.85, g)})`;
      ctx.lineWidth = 1 + g * 0.7;
      ctx.beginPath(); ctx.moveTo(ns[a].x, ns[a].y); ctx.lineTo(ns[b].x, ns[b].y); ctx.stroke();
    });

    const bead = (x: number, y: number, r: number, alpha: number) => {
      ctx.fillStyle = `rgba(200,250,225,${alpha})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    };
    // While nobody is asking anything, a thought wanders from chat to chat.
    if (!me.quiet && t > me.next && !me.signal && me.focus < 0.1) me.signal = { edge: Math.floor(Math.random() * edges.length), back: Math.random() < 0.5, at: t };
    if (me.signal) {
      const { edge, back, at } = me.signal;
      const [p, q] = back ? [ns[edges[edge].b], ns[edges[edge].a]] : [ns[edges[edge].a], ns[edges[edge].b]];
      const k = smooth(0, 1, (t - at) / 0.9);
      for (let i = 0; i < 8; i++) {
        const b = k - i * 0.022;
        if (b > 0) bead(mix(p.x, q.x, b), mix(p.y, q.y, b), 2.2 - i * 0.2, (1 - i / 8) * 0.9 * (1 - me.focus));
      }
      if (k >= 1) {
        q.glint = Math.max(q.glint, 0.55);
        me.signal = null;
        me.next = t + 0.5;
      }
    }
    // What it found comes back down to the answer.
    for (const i of from) {
      const p = (since - SWEEP * 0.8) / RETURN;
      if (p <= 0 || p >= 1.3) continue;
      const end = { x: -w / 2 + 40, y: h / 2 + 24 };
      const bend = { x: mix(ns[i].x, end.x, 0.25), y: h / 2 - 20 };
      const curve = (b: number) => [(1 - b) ** 2 * ns[i].x + 2 * (1 - b) * b * bend.x + b * b * end.x, (1 - b) ** 2 * ns[i].y + 2 * (1 - b) * b * bend.y + b * b * end.y] as const;
      for (let k = 23; k >= 0; k--) {
        const [head, tail] = [smooth(0, 1, p - k * 0.013), smooth(0, 1, p - (k + 1) * 0.013)];
        if (head <= tail) continue;
        ctx.strokeStyle = `rgba(200,250,225,${(1 - k / 24) ** 2 * 0.95})`;
        ctx.lineWidth = 4 - k * 0.14;
        ctx.beginPath(); ctx.moveTo(...curve(tail)); ctx.lineTo(...curve(head)); ctx.stroke();
      }
    }

    ctx.textBaseline = "middle";
    ns.forEach((n) => {
      const glow = Math.max(n.heat, n.glint);
      const r = 5 + n.heat * 4 + n.glint * 1.5;
      if (glow > 0.02) {
        ctx.fillStyle = `rgba(53,176,124,${glow * 0.25})`;
        ctx.beginPath(); ctx.arc(n.x, n.y, r + 9 * glow, 0, 7); ctx.fill();
      }
      const base = 1 - 0.55 * me.focus;
      ctx.fillStyle = `rgb(${mix(53 * base, 165, glow)},${mix(176 * base, 230, glow)},${mix(124 * base, 198, glow)})`;
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7); ctx.fill();
      if (wide || n.heat > 0.4) {
        const shade = wide ? mix(0.72, 0.28, me.focus) : 0;
        ctx.fillStyle = `rgba(${148 + 80 * n.heat},${165 + 70 * n.heat},${155 + 75 * n.heat},${Math.max(shade, n.heat, wide ? n.glint * 0.8 : 0)})`;
        const flip = !wide && n.x > 0;
        ctx.textAlign = flip ? "right" : "left";
        ctx.fillText(n.title, n.x + (flip ? -1 : 1) * (r + 8), n.y);
      }
    });
    ctx.restore();
  });

  const why = hover === null ? null : [...new Set(edges.filter((e) => e.a === hover || e.b === hover).map((e) => e.why))].slice(0, 2).join(". ");
  const answered = !why && ask !== null && told;
  const text = why ? `${why}.` : ask === null ? "Ask something, or drag a conversation around. These are sample chats." : told ? asks[ask].a : `Searching ${titles.length} chats`;
  return (
    <div className="slab jist">
      <canvas
        ref={ref} className="jist-map" role="img" aria-label="A map of sample conversations, linked where they share a topic" data-grab={hover !== null}
        onPointerMove={(e) => {
          const p = at(e);
          if (grab.current) grab.current = { ...grab.current, ...p };
          else {
            const i = nearest(p);
            setHover(i < 0 ? null : i);
          }
        }}
        onPointerDown={(e) => {
          const p = at(e);
          const i = nearest(p);
          setHover(i < 0 ? null : i);
          if (i < 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          grab.current = { i, ...p };
        }}
        onPointerUp={() => (grab.current = null)}
        onPointerCancel={() => (grab.current = null)}
        onPointerLeave={() => !grab.current && setHover(null)}
      />
      <div className="jist-foot">
        <div className="jist-asks">
          {asks.map((a, i) => (
            <button type="button" className="btn" key={a.q} aria-pressed={ask === i} onClick={(e) => put(i, e.currentTarget)}>{a.q}</button>
          ))}
        </div>
        <div className="jist-told" aria-live="polite">
          <p className="jist-answer" key={text} data-busy={!why && !told}>
            {text.split(" ").map((word, i) => <span key={i} style={{ "--i": answered ? i : 0 } as React.CSSProperties}>{word}{" "}</span>)}
          </p>
          {answered && !!asks[ask].from.length && (
            <p className="aside jist-from">Found in {asks[ask].from.map((i) => `“${titles[i][0]}”`).join(" and ")}.</p>
          )}
        </div>
      </div>
    </div>
  );
}
