"use client";

import { useRef, useState } from "react";
import { useCanvas, useHold } from "@/lib/hooks";

type Block = { x: number; y: number; size: number; seed: number; round: boolean; age: number };
type Phase = "ready" | "charge" | "leap" | "fall";

const BANDS = ["#0a3b29", "#0f5f42", "#1d9367", "#0d4d36", "#083022", "#2ba877", "#0f5f42", "#0a3b29", "#7fd6ae", "#12704d", "#0c4632", "#17825a"];
const REACH = 3.1;
const FULL_CHARGE = 1.15;

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const start = () => ({
  blocks: [
    { x: 0, y: 0, size: 1.3, seed: 1.7, round: false, age: 9 },
    { x: 0, y: -2.1, size: 1.15, seed: 4.1, round: true, age: 9 },
  ] as Block[],
  at: 0,
  x: 0, y: 0, z: 0,
  phase: "ready" as Phase,
  clock: 0,
  charge: 0,
  from: { x: 0, y: 0 }, to: { x: 0, y: 0 },
  camX: 0, camY: -1,
  streak: 0,
  squash: 0,
  ring: 9,
});

export function ProxyJump() {
  const ref = useRef<HTMLCanvasElement>(null);
  const game = useRef(start());
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [note, setNote] = useState("");

  const hold = useHold(
    () => {
      const g = game.current;
      if (g.phase !== "ready") return;
      g.phase = "charge";
      g.charge = 0;
    },
    (cancelled) => {
      const g = game.current;
      if (g.phase !== "charge") return;
      if (cancelled) {
        g.phase = "ready";
        g.charge = 0;
        return;
      }
      const target = g.blocks[g.at + 1];
      const dist = 0.25 + (g.charge / FULL_CHARGE) * REACH;
      const alongX = Math.abs(target.x - g.blocks[g.at].x) > 0.01;
      g.from = { x: g.x, y: g.y };
      g.to = alongX ? { x: g.x - dist, y: g.y } : { x: g.x, y: g.y - dist };
      g.phase = "leap";
      g.clock = 0;
    },
  );

  const land = () => {
    const g = game.current;
    const here = g.blocks[g.at];
    const next = g.blocks[g.at + 1];
    const on = (b: Block) => {
      const dx = Math.abs(g.x - b.x);
      const dy = Math.abs(g.y - b.y);
      return b.round ? Math.hypot(dx, dy) < b.size / 2 + 0.05 : Math.max(dx, dy) < b.size / 2 + 0.05;
    };
    g.z = 0;
    g.squash = 1;
    g.charge = 0;
    if (on(next)) {
      const centred = Math.hypot(g.x - next.x, g.y - next.y) < 0.17;
      g.streak = centred ? g.streak + 1 : 0;
      const gain = centred ? 2 * g.streak : 1;
      g.ring = centred ? 0 : 9;
      g.at++;
      g.phase = "ready";
      if (centred) {
        g.x = next.x;
        g.y = next.y;
      }
      const tight = Math.min(g.at * 0.025, 0.4);
      const step = rand(1.6, 2.7);
      const left = Math.random() < 0.5;
      g.blocks.push({ x: next.x - (left ? step : 0), y: next.y - (left ? 0 : step), size: rand(0.95 - tight, 1.35 - tight), seed: rand(0, 40), round: Math.random() < 0.4, age: 0 });
      setNote(centred ? `Dead centre, +${gain}` : "");
      setScore((s) => {
        setBest((b) => Math.max(b, s + gain));
        return s + gain;
      });
    } else if (on(here)) {
      g.phase = "ready";
    } else {
      g.phase = "fall";
      g.clock = 0;
    }
  };

  useCanvas(ref, (ctx, w, h, dt, t) => {
    const g = game.current;
    g.clock += dt;
    g.squash *= Math.exp(-dt * 9);
    g.ring += dt * 1.6;
    if (g.phase === "charge") g.charge = Math.min(FULL_CHARGE, g.charge + dt);
    if (g.phase === "leap") {
      const k = Math.min(1, g.clock / 0.46);
      g.x = g.from.x + (g.to.x - g.from.x) * k;
      g.y = g.from.y + (g.to.y - g.from.y) * k;
      g.z = 4 * k * (1 - k) * 1.15;
      if (k === 1) land();
    }
    if (g.phase === "fall") {
      g.z = -6 * g.clock * g.clock;
      if (g.clock > 0.85) {
        game.current = start();
        setScore(0);
        setNote("Off the edge. Go again.");
        return;
      }
    }

    const S = Math.min(w / 5.6, h / 4.1);
    const next = g.blocks[g.at + 1];
    const here = g.blocks[g.at];
    const ease = 1 - Math.exp(-dt * 4.5);
    g.camX += ((here.x + next.x) / 2 - g.camX) * ease;
    g.camY += ((here.y + next.y) / 2 - g.camY) * ease;
    const iso = (x: number, y: number, z = 0): [number, number] => [
      w / 2 + (x - g.camX - (y - g.camY)) * 0.866 * S,
      h * 0.53 + (x - g.camX + (y - g.camY)) * 0.5 * S - z * S,
    ];

    ctx.clearRect(0, 0, w, h);
    const shown = g.blocks.map((b, i) => ({ b, i })).filter(({ i }) => i >= g.at - 3);
    shown.sort((a, z) => a.b.x + a.b.y - (z.b.x + z.b.y));
    const dpr = Math.min(devicePixelRatio || 1, 2);
    for (const { b, i } of shown) {
      b.age += dt;
      const drop = (1 - Math.min(1, b.age / 0.5)) ** 3 * 0.9;
      const press = i === g.at ? (g.phase === "charge" ? 0.12 * (g.charge / FULL_CHARGE) : 0) + g.squash * 0.05 : 0;
      ctx.globalAlpha = i < g.at ? Math.max(0, 0.75 - (g.at - i) * 0.22) : Math.min(1, b.age / 0.35);
      drawBlock(ctx, iso, b, -press + drop, S, dpr);
      if (i === g.at && g.ring < 1) {
        const [cx, cy] = iso(b.x, b.y);
        ctx.globalAlpha = 1 - g.ring;
        ctx.strokeStyle = "#a5e6c6";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, g.ring * S * 1.1, g.ring * S * 0.64, 0, 0, 7);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    const charge = g.phase === "charge" ? g.charge / FULL_CHARGE : 0;
    const press = charge * 0.12 + g.squash * 0.05;
    const [px, py] = iso(g.x, g.y, g.phase === "leap" || g.phase === "fall" ? g.z : -press);
    const [sx, sy] = iso(g.x, g.y);
    if (g.phase !== "fall") {
      ctx.fillStyle = "rgba(0,0,0,.45)";
      ctx.beginPath();
      ctx.ellipse(sx, sy + press * S, S * 0.17 * (1 - g.z * 0.3), S * 0.09 * (1 - g.z * 0.3), 0, 0, 7);
      ctx.fill();
    }
    const sq = 1 - charge * 0.34 - g.squash * 0.2 + (g.phase === "ready" ? Math.sin(t * 2.4) * 0.012 : 0);
    const tilt = g.phase === "leap" ? (g.to.x < g.from.x ? -1 : 1) * Math.min(1, g.clock / 0.46) * Math.PI * 2 : 0;
    drawPawn(ctx, px, py, S, sq, tilt);
  });

  return (
    <div className="jump">
      <canvas ref={ref} className="jump-canvas" {...hold.bind} tabIndex={0} role="button" aria-label="Proxy Jump. Hold Space to charge, release to leap." />
      <p className="jump-score" aria-live="polite"><span>{score}</span></p>
      <p className="jump-best">Best {best}</p>
      <p className="jump-note" key={note + score}>{note}</p>
      <p className="jump-hint" data-held={hold.held}>{hold.held ? "Now let go" : "Press and hold anywhere here"}</p>
    </div>
  );
}

type Iso = (x: number, y: number, z?: number) => [number, number];
type BlockSprite = { key: string; canvas: HTMLCanvasElement; w: number; h: number; ox: number; oy: number };
const spriteCache = new WeakMap<Block, BlockSprite>();

function getBlockSprite(b: Block, S: number, dpr: number): BlockSprite {
  const bucket = Math.round(S * 2) / 2;
  const key = `${bucket}:${dpr}`;
  const cached = spriteCache.get(b);
  if (cached && cached.key === key) return cached;

  const r = b.size / 2;
  const depth = 0.42;
  const halfW = Math.ceil(r * bucket * 1.74) + 4;
  const topH = Math.ceil(r * bucket) + 4;
  const botH = Math.ceil(r * bucket + depth * bucket) + 4;
  const w = halfW * 2;
  const h = topH + botH;
  const ox = halfW;
  const oy = topH;

  const off = document.createElement("canvas");
  off.width = Math.max(1, Math.round(w * dpr));
  off.height = Math.max(1, Math.round(h * dpr));
  const ctx = off.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const cx = ox;
  const cy = oy;
  const localIso = (dx: number, dy: number): [number, number] => [
    cx + (dx - dy) * 0.866 * bucket,
    cy + (dx + dy) * 0.5 * bucket,
  ];

  const side = ctx.createLinearGradient(cx - r * bucket, 0, cx + r * bucket, 0);
  side.addColorStop(0, "#0d3a29");
  side.addColorStop(0.5, "#06180f");
  side.addColorStop(1, "#030b07");

  const top = new Path2D();
  const wall = new Path2D();
  if (b.round) {
    const rx = r * bucket * 1.225;
    const ry = rx * 0.577;
    top.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    wall.ellipse(cx, cy + depth * bucket, rx, ry, 0, 0, Math.PI);
    wall.lineTo(cx - rx, cy);
    wall.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);
    wall.closePath();
  } else {
    const p = [localIso(-r, -r), localIso(r, -r), localIso(r, r), localIso(-r, r)];
    p.forEach(([x, y], i) => (i ? top.lineTo(x, y) : top.moveTo(x, y)));
    top.closePath();
    wall.moveTo(...p[3]);
    wall.lineTo(...p[2]);
    wall.lineTo(...p[1]);
    wall.lineTo(p[1][0], p[1][1] + depth * bucket);
    wall.lineTo(p[2][0], p[2][1] + depth * bucket);
    wall.lineTo(p[3][0], p[3][1] + depth * bucket);
    wall.closePath();
  }
  ctx.fillStyle = side;
  ctx.fill(wall);

  ctx.save();
  ctx.clip(top);
  const mx = cx + Math.sin(b.seed * 3.1) * r * bucket * 0.55;
  const my = cy + Math.cos(b.seed * 2.3) * r * bucket * 0.3;
  for (let k = 30; k >= 0; k--) {
    const R = (k + 0.5 + 0.4 * Math.sin(b.seed * 5 + k * 2.3)) * bucket * 0.036;
    const turn = b.seed + k * 0.07;
    ctx.fillStyle = BANDS[(k * 5 + Math.floor(b.seed * 7)) % BANDS.length];
    ctx.beginPath();
    for (let a = 0; a < 40; a++) {
      const th = (a / 40) * Math.PI * 2;
      const rr = R * (1 + 0.17 * Math.sin(th * 2 + turn) + 0.08 * Math.sin(th * 3 - turn * 1.7) + 0.035 * Math.sin(th * 7 + turn));
      ctx.lineTo(mx + Math.cos(th) * rr * 1.5, my + Math.sin(th) * rr * 0.87);
    }
    ctx.fill();
  }
  const sheen = ctx.createLinearGradient(cx - r * bucket, cy - r * bucket * 0.5, cx + r * bucket, cy + r * bucket * 0.5);
  sheen.addColorStop(0.2, "rgba(210,255,232,0)");
  sheen.addColorStop(0.42, "rgba(210,255,232,.2)");
  sheen.addColorStop(0.62, "rgba(210,255,232,0)");
  sheen.addColorStop(1, "rgba(0,12,7,.4)");
  ctx.fillStyle = sheen;
  ctx.fill(top);
  ctx.restore();
  ctx.strokeStyle = "rgba(165,230,198,.35)";
  ctx.lineWidth = 1;
  ctx.stroke(top);

  const sprite = { key, canvas: off, w, h, ox, oy };
  spriteCache.set(b, sprite);
  return sprite;
}

function drawBlock(ctx: CanvasRenderingContext2D, iso: Iso, b: Block, lift: number, S: number, dpr: number) {
  const [cx, cy] = iso(b.x, b.y, lift);
  const sp = getBlockSprite(b, S, dpr);
  ctx.drawImage(sp.canvas, cx - sp.ox, cy - sp.oy, sp.w, sp.h);
}

function drawPawn(ctx: CanvasRenderingContext2D, x: number, y: number, S: number, squash: number, turn: number) {
  const u = S * 0.3;
  ctx.save();
  ctx.translate(x, y - u * 0.8 * squash);
  ctx.rotate(turn);
  ctx.translate(0, u * 0.8 * squash);
  ctx.scale(1 + (1 - squash) * 0.55, squash);
  const body = ctx.createLinearGradient(-u * 0.5, 0, u * 0.5, 0);
  body.addColorStop(0, "#f3fbf6");
  body.addColorStop(0.55, "#c5dccf");
  body.addColorStop(1, "#6f9582");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-u * 0.5, -u * 0.05);
  ctx.quadraticCurveTo(-u * 0.24, -u * 0.7, -u * 0.17, -u * 1.12);
  ctx.lineTo(u * 0.17, -u * 1.12);
  ctx.quadraticCurveTo(u * 0.24, -u * 0.7, u * 0.5, -u * 0.05);
  ctx.quadraticCurveTo(0, u * 0.24, -u * 0.5, -u * 0.05);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -u * 1.38, u * 0.37, 0, 7);
  ctx.fill();
  ctx.restore();
}
