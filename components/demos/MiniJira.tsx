"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { clamp, ease } from "@/lib/math";
import { easing, still, useGlide } from "@/lib/motion";

type Card = { id: string; title: string; col: number };
/** Where the held card would land, and the space it needs. */
type Slot = { id: string; col: number; index: number; left: number; top: number; width: number; height: number };

const columns = ["To do", "In progress", "Done"];
const GAP = 10;
const initial: Card[] = [
  { id: "PORT-1", title: "Cut the name out of stone", col: 2 },
  { id: "PORT-2", title: "Make the demos work", col: 2 },
  { id: "PORT-3", title: "Get you to scroll this far", col: 1 },
  { id: "PORT-4", title: "Hear from you", col: 0 },
];

export function MiniJira() {
  const [cards, setCards] = useState(initial);
  const [trail, setTrail] = useState<React.ReactNode>(
    <><span className="fine-only">Drag a card, or focus one and use the arrow keys.</span><span className="coarse-only">Hold a card, then drag it.</span></>,
  );
  const [slot, setSlot] = useState<Slot | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const remember = useGlide(board);
  const hand = useRef<{ el: HTMLElement; x0: number; y0: number; x: number; y: number; tx: number; ty: number; tilt: number; raf: number } | null>(null);
  const waiting = useRef({ timer: 0, x: 0, y: 0 });
  const dropped = useRef<{ id: string; tilt: number } | null>(null);
  const refocus = useRef("");

  const card = (id: string) => board.current!.querySelector<HTMLElement>(`[data-glide="${id}"]`);

  const move = (id: string, col: number, index: number) => {
    const it = cards.find((c) => c.id === id)!;
    if (col < 0 || col > 2) return;
    const rest = cards.filter((c) => c.id !== id);
    const mates = rest.filter((c) => c.col === col);
    const before = mates[clamp(index, 0, mates.length)];
    const at = before ? rest.indexOf(before) : rest.length;
    remember();
    setCards([...rest.slice(0, at), { ...it, col }, ...rest.slice(at)]);
    if (col === it.col) return;
    setTrail(
      id === "PORT-4" && col === 2
        ? <>You moved {id} to Done. It only counts once you <a href="#contact">write to me</a>.</>
        : <>You moved {id} from {columns[it.col]} to {columns[col]}.</>,
    );
  };

  /** The column and place under a point, worked out as if the held card were not there. */
  const landing = (x: number, y: number, s: Slot) => {
    const cols = [...board.current!.querySelectorAll(".jira-col")];
    const col = cols.findIndex((c) => {
      const r = c.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top - 60 && y <= r.bottom + 60;
    });
    if (col < 0) return { col: s.col, index: s.index };
    const middle = y - board.current!.getBoundingClientRect().top;
    const space = s.height + GAP;
    const gap = cols[col].querySelector<HTMLElement>(".jira-slot")?.offsetTop ?? Infinity;
    const others = [...cols[col].querySelectorAll<HTMLElement>(".jira-card:not([data-drag='true'])")];
    return { col, index: others.filter((el) => el.offsetTop + el.offsetHeight / 2 - (el.offsetTop > gap ? space : 0) + space / 2 < middle).length };
  };

  const lift = (el: HTMLElement, c: Card, x: number, y: number) => {
    const r = el.getBoundingClientRect();
    const b = board.current!.getBoundingClientRect();
    const now = { id: c.id, col: c.col, index: cards.filter((o) => o.col === c.col).indexOf(c), left: r.left - b.left, top: r.top - b.top, width: r.width, height: r.height };
    const h = { el, x0: x, y0: y, x: 0, y: 0, tx: 0, ty: 0, tilt: 0, raf: 0 };
    hand.current = h;
    setSlot(now);
    let last = performance.now();
    const quiet = still();
    const follow = (t: number) => {
      const dt = Math.min(t - last, 50) / 1000;
      last = t;
      h.x += (h.tx - h.x) * ease(38, dt);
      h.y += (h.ty - h.y) * ease(38, dt);
      h.tilt += ((quiet ? 0 : clamp((h.tx - h.x) * 0.22, -9, 9)) - h.tilt) * ease(11, dt);
      el.style.transform = `translate(${h.x}px, ${h.y}px) rotate(${h.tilt}deg)`;
      h.raf = requestAnimationFrame(follow);
    };
    h.raf = requestAnimationFrame(follow);
  };

  const down = (e: React.PointerEvent<HTMLElement>, c: Card) => {
    if (e.button || hand.current) return;
    const el = e.currentTarget;
    const { clientX: x, clientY: y, pointerId } = e;
    if (e.pointerType === "mouse") {
      el.focus({ preventScroll: true });
      el.setPointerCapture(pointerId);
      return lift(el, c, x, y);
    }
    // On touch a swipe should still scroll the page, so a card is picked up by holding it.
    clearTimeout(waiting.current.timer);
    waiting.current = { x, y, timer: window.setTimeout(() => lift(el, c, x, y), 190) };
  };
  const drag = (e: React.PointerEvent<HTMLElement>) => {
    const h = hand.current;
    if (!h) {
      const w = waiting.current;
      if (Math.hypot(e.clientX - w.x, e.clientY - w.y) > 8) clearTimeout(w.timer);
      return;
    }
    if (!slot) return;
    h.tx = e.clientX - h.x0;
    h.ty = e.clientY - h.y0;
    const b = board.current!.getBoundingClientRect();
    const to = landing(b.left + slot.left + slot.width / 2 + h.tx, b.top + slot.top + slot.height / 2 + h.ty, slot);
    if (to.col === slot.col && to.index === slot.index) return;
    remember();
    setSlot({ ...slot, ...to });
  };
  const drop = (keep: boolean) => {
    clearTimeout(waiting.current.timer);
    const h = hand.current;
    hand.current = null;
    if (!h || !slot) return;
    cancelAnimationFrame(h.raf);
    dropped.current = { id: slot.id, tilt: h.tilt };
    refocus.current = slot.id;
    h.el.style.transform = `translate(${h.x}px, ${h.y}px)`;
    remember();
    h.el.style.transform = "";
    setSlot(null);
    if (keep) move(slot.id, slot.col, slot.index);
  };

  // The landing: the card straightens up and cools down as it settles into its place.
  useLayoutEffect(() => {
    if (dropped.current && !slot) {
      const { id, tilt } = dropped.current;
      dropped.current = null;
      if (!still())
        card(id)?.animate(
          [{ rotate: `${tilt}deg`, zIndex: 3, backgroundColor: "#14694a", boxShadow: "0 20px 44px rgb(0 0 0 / 0.55)" }, { zIndex: 3, offset: 0.99 }, {}],
          { duration: 650, easing: easing("spring") },
        );
    }
    if (refocus.current) {
      card(refocus.current)?.focus({ preventScroll: true });
      refocus.current = "";
    }
  });

  useEffect(() => {
    const el = board.current!;
    const steady = (e: TouchEvent) => hand.current && e.preventDefault();
    el.addEventListener("touchmove", steady, { passive: false });
    return () => {
      el.removeEventListener("touchmove", steady);
      clearTimeout(waiting.current.timer);
      if (hand.current) cancelAnimationFrame(hand.current.raf);
    };
  }, []);

  return (
    <div className="slab jira">
      <div className="jira-board" ref={board}>
        {columns.map((name, col) => {
          const mine = cards.filter((c) => c.col === col);
          const resting = mine.filter((c) => c.id !== slot?.id);
          const over = slot?.col === col;
          const count = resting.length + (over ? 1 : 0);
          // The order is set in CSS: moving the held card's element would drop it from your hand.
          const face = (c: Card) => {
            const held = slot?.id === c.id;
            return (
              <div
                key={c.id} className="jira-card" tabIndex={0} role="button" aria-label={`${c.id}, ${c.title}, in ${name}. Arrow keys move it.`}
                data-glide={c.id} data-drag={held} style={held ? { position: "absolute", left: slot.left, top: slot.top, width: slot.width, height: slot.height } : { order: resting.indexOf(c) * 2 + 1 }}
                onPointerDown={(e) => down(e, c)} onPointerMove={drag} onPointerUp={() => drop(true)} onPointerCancel={() => drop(false)}
                onMouseDown={(e) => e.preventDefault()} onContextMenu={(e) => hand.current && e.preventDefault()}
                onKeyDown={(e) => {
                  const [dx, dy] = ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] } as Record<string, number[]>)[e.key] ?? [0, 0];
                  if (!dx && !dy) return;
                  e.preventDefault();
                  refocus.current = c.id;
                  move(c.id, c.col + dx, dx ? 99 : Math.max(0, mine.indexOf(c) + dy));
                }}
              >
                <span>{c.id}</span>
                {c.title}
              </div>
            );
          };
          return (
            <div className="jira-col" key={name} data-over={over}>
              <h3>{name} <span key={count}>{count}</span></h3>
              {mine.map(face)}
              {over && <div className="jira-slot" style={{ height: slot.height, order: slot.index * 2 }} />}
            </div>
          );
        })}
      </div>
      <p className="aside" aria-live="polite">{trail}</p>
    </div>
  );
}
