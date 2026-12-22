"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

export function useInView(ref: RefObject<Element | null>, rootMargin = "0px") {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return inView;
}

/** Press-and-hold for pointer and keyboard alike. */
export function useHold(start: () => void, end: (cancelled: boolean) => void) {
  const on = useRef(false);
  const [held, setHeld] = useState(false);
  const begin = () => {
    if (on.current) return;
    on.current = true;
    setHeld(true);
    start();
  };
  const finish = (cancelled = false) => {
    if (!on.current) return;
    on.current = false;
    setHeld(false);
    end(cancelled);
  };
  const isKey = (e: React.KeyboardEvent) => e.key === " " || e.key === "Enter";
  return {
    held,
    begin,
    finish,
    bind: {
      onPointerDown: (e: React.PointerEvent) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        begin();
      },
      onPointerUp: () => finish(),
      onPointerCancel: () => finish(true),
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (!isKey(e)) return;
        e.preventDefault();
        if (!e.repeat) begin();
      },
      onKeyUp: (e: React.KeyboardEvent) => {
        if (isKey(e)) finish();
      },
      onBlur: () => finish(true),
    },
  };
}

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number, t: number) => void;

/** Sizes a canvas to its box and runs draw every frame while it is on screen. */
export function useCanvas(ref: RefObject<HTMLCanvasElement | null>, draw: Draw) {
  const latest = useRef(draw);
  latest.current = draw;
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;
    let last = 0;
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(now - (last || now), 50) / 1000;
      last = now;
      const dpr = canvas.width / (canvas.clientWidth || 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      latest.current(ctx, canvas.clientWidth, canvas.clientHeight, dt, now / 1000);
    };
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      last = 0;
      if (e.isIntersecting) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [ref]);
}
