import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import { clamp } from "./math";

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** One of the easings from globals.css, for animations started here. */
export const easing = (name: "spring" | "out") => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

/**
 * Call the returned function just before a render moves things. Everything marked data-glide then travels
 * from where it was to where it lands, even if it was still moving or was rebuilt somewhere else.
 */
export function useGlide(box: RefObject<HTMLElement | null>, { duration = 650, delay = 0 } = {}) {
  const was = useRef<Map<string, DOMRect> | null>(null);
  const all = useCallback(() => [...box.current!.querySelectorAll<HTMLElement>("[data-glide]")], [box]);

  useLayoutEffect(() => {
    const before = was.current;
    was.current = null;
    if (!before || still()) return;
    const moving = all().filter((el) => el.dataset.drag !== "true");
    for (const el of moving) for (const a of el.getAnimations()) if (a.id === "glide") a.cancel();
    const spots = moving.map((el) => el.getBoundingClientRect());
    moving.forEach((el, i) => {
      const from = before.get(el.dataset.glide!);
      if (!from) return;
      const x = from.left - spots[i].left;
      const y = from.top - spots[i].top;
      if (Math.abs(x) + Math.abs(y) > 0.5) el.animate([{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], { id: "glide", duration, delay, fill: "backwards", easing: easing("spring") });
    });
  });

  return useCallback(() => {
    // The first call before a render counts, so one change can be made of several steps.
    was.current ??= new Map(all().map((el) => [el.dataset.glide!, el.getBoundingClientRect()]));
  }, [all]);
}

let halt = () => {};

/** A long, soft scroll. Any wheel, touch, press or key hands control straight back. */
export function scrollToward(target: HTMLElement, arrived: () => void) {
  halt();
  const from = scrollY;
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const to = clamp(target.getBoundingClientRect().top + from - margin, 0, document.documentElement.scrollHeight - innerHeight);
  const length = clamp(650 + 430 * Math.sqrt(Math.abs(to - from) / innerHeight), 700, 2400);
  const gives = ["wheel", "touchstart", "pointerdown", "keydown"];
  const start = performance.now();
  let raf = 0;
  halt = () => {
    cancelAnimationFrame(raf);
    for (const g of gives) removeEventListener(g, halt);
    halt = () => {};
    arrived();
  };
  for (const g of gives) addEventListener(g, halt, { passive: true });
  const step = (now: number) => {
    const t = clamp((now - start) / length);
    const k = t < 0.5 ? 8 * t ** 4 : 1 - (2 - 2 * t) ** 4 / 2;
    scrollTo({ top: from + (to - from) * k, behavior: "instant" });
    if (t < 1) raf = requestAnimationFrame(step);
    else halt();
  };
  raf = requestAnimationFrame(step);
}
