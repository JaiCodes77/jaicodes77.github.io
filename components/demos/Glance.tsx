"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useInView } from "@/lib/hooks";

const lines = [
  { text: "Nothing that crosses the event horizon comes back out.", answer: "The event horizon is a boundary, not a surface. Once you are inside it, getting out would mean going faster than light." },
  { text: "Gas on its way in settles into an accretion disc.", answer: "The gas is already in orbit, so it can’t drop straight in. It flattens into a disc, rubs against itself and gets hot enough to shine." },
  { text: "Doppler beaming makes one side of the disc brighter.", answer: "That side is swinging towards you at a good fraction of the speed of light, which brightens it. The far side is moving away, so it dims." },
  { text: "Lensing lifts the back of the disc over the top.", answer: "Gravity bends light. The arch above the hole is really the part of the disc behind it. You can see it at the top of this page." },
];
type Open = { line: number; x: number; y: number };

export function Glance() {
  const box = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const inView = useInView(box);
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState<Open | null>(null);
  const [shown, setShown] = useState(-1);
  const [down, setDown] = useState(false);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const over = useRef(false);

  const explain = (line: number, spot = pointer.current) => {
    const b = box.current!.getBoundingClientRect();
    const r = box.current!.querySelectorAll(".glance-line")[line].getBoundingClientRect();
    const inside = spot && spot.y >= r.top && spot.y <= r.bottom;
    setAt(line);
    setShown(-1);
    setOpen({ line, x: (inside ? spot.x : r.left + r.width * 0.3) - b.left, y: (inside ? spot.y : r.bottom - 8) - b.top });
  };

  useEffect(() => {
    if (!open) return;
    const words = lines[open.line].answer.split(" ").length;
    let n = -1;
    let timer = window.setTimeout(function next() {
      setShown(++n);
      if (n < words) timer = window.setTimeout(next, 38);
    }, 420);
    return () => clearTimeout(timer);
  }, [open]);

  useLayoutEffect(() => {
    const el = pop.current;
    if (!el || !open) return;
    const { clientWidth: w, clientHeight: h } = box.current!;
    const below = open.y + 18;
    el.style.left = `${Math.max(12, Math.min(open.x + 10, w - el.offsetWidth - 12))}px`;
    el.style.top = `${below + el.offsetHeight < h - 12 ? below : Math.max(12, open.y - el.offsetHeight - 18)}px`;
  }, [open]);

  const act = useRef({ explain, at });
  act.current = { explain, at };
  useEffect(() => {
    if (!inView) return;
    const press = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.code !== "KeyE" || !e.altKey || !(over.current || box.current!.contains(document.activeElement))) return;
      e.preventDefault();
      if (e.repeat) return;
      setDown(true);
      act.current.explain(act.current.at);
    };
    const lift = () => setDown(false);
    addEventListener("keydown", press);
    addEventListener("keyup", lift);
    addEventListener("blur", lift);
    return () => {
      removeEventListener("keydown", press);
      removeEventListener("keyup", lift);
      removeEventListener("blur", lift);
    };
  }, [inView]);

  const words = open ? lines[open.line].answer.split(" ") : [];
  const done = shown >= words.length;
  return (
    <div
      className="slab glance" ref={box}
      onPointerEnter={() => (over.current = true)}
      onPointerLeave={() => (over.current = false)}
      onPointerMove={(e) => (pointer.current = { x: e.clientX, y: e.clientY })}
    >
      <div className="glance-page">
        <h3>How to look at a black hole</h3>
        <ul>
          {lines.map((l, i) => (
            <li key={l.text}>
              <button
                type="button" className="glance-line" data-on={i === at} data-read={open?.line === i && shown < 0}
                onPointerEnter={(e) => e.pointerType === "mouse" && setAt(i)}
                onFocus={() => setAt(i)}
                onClick={(e) => explain(i, e.detail ? { x: e.clientX, y: e.clientY } : null)}
              >
                <span>{l.text}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {open && (
        <div className="glance-pop" ref={pop} key={`${open.line}-${open.x}-${open.y}`}>
          <p className="glance-bar">
            <i data-busy={!done} /> <strong>Glance</strong> <span>{shown < 0 ? "Reading the screen" : done ? "Ready" : "Answering"}</span>
            <button type="button" onClick={() => setOpen(null)} aria-label="Close the answer">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </p>
          <p aria-hidden="true">
            {words.map((w, i) => (
              <span key={i} data-said={i < shown}>{w} </span>
            ))}
          </p>
        </div>
      )}
      <p className="sr-only" aria-live="polite">{open && done ? lines[open.line].answer : ""}</p>
      <div className="demo-foot">
        <button
          type="button" className="key" data-held={down} aria-label="Explain the highlighted line"
          onPointerDown={() => setDown(true)} onPointerUp={() => setDown(false)} onPointerLeave={() => setDown(false)} onPointerCancel={() => setDown(false)}
          onClick={() => explain(at, null)}
        >
          <span>Alt E</span>
        </button>
        <p className="aside">
          <span className="fine-only">Point at a line and press Alt E, or just click it.</span><span className="coarse-only">Tap a line.</span> The answers here were written in advance.
        </p>
      </div>
    </div>
  );
}
