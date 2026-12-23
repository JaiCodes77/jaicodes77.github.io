"use client";

import { useEffect, useRef, useState } from "react";
import { rooms } from "@/lib/content";
import { ease } from "@/lib/math";
import { still } from "@/lib/motion";

export function Rooms() {
  const [open, setOpen] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  // The open room leans gently towards the pointer.
  useEffect(() => {
    if (still()) return;
    const el = list.current!;
    const at = { x: 0, y: 0, tx: 0, ty: 0 };
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      const k = ease(6, Math.min(now - last, 50) / 1000);
      last = now;
      at.x += (at.tx - at.x) * k;
      at.y += (at.ty - at.y) * k;
      el.style.setProperty("--px", at.x.toFixed(4));
      el.style.setProperty("--py", at.y.toFixed(4));
      raf = Math.abs(at.tx - at.x) + Math.abs(at.ty - at.y) > 0.002 ? requestAnimationFrame(loop) : 0;
    };
    const aim = (x: number, y: number) => {
      at.tx = x;
      at.ty = y;
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      aim(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    };
    const leave = () => aim(0, 0);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <ul className="rooms" ref={list}>
      {rooms.map((r, i) => (
        <li key={r.id} data-open={open === i} onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(i)}>
          <button type="button" onClick={() => setOpen(i)} onFocus={() => setOpen(i)} aria-expanded={open === i}>
            <img
              src={`/proxies/${r.id}.webp`} srcSet={`/proxies/${r.id}-small.webp 1100w, /proxies/${r.id}.webp 2200w`} sizes="(max-width: 760px) 640px, (max-width: 1360px) 78vw, 1090px"
              alt={`${r.name}'s room at night`} loading="lazy" decoding="async" style={{ objectPosition: r.focus }}
            />
            <span className="room-label">
              <strong>{r.name}</strong>
              <span className="room-text">{r.text}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
