"use client";

import { useEffect, useRef, useState } from "react";
import { useCanvas, useHold, useInView } from "@/lib/hooks";
import { useGlide } from "@/lib/motion";

type Token = { text: string; kind?: "filler" | "command" };
const speech: Token[] = [
  { text: "um", kind: "filler" }, { text: "the" }, { text: "site" }, { text: "is" }, { text: "uh", kind: "filler" }, { text: "nearly" }, { text: "done" },
  { text: "new", kind: "command" }, { text: "line", kind: "command" },
  { text: "now" }, { text: "I" }, { text: "just" }, { text: "need" }, { text: "um", kind: "filler" }, { text: "someone" }, { text: "to" }, { text: "visit" },
];
const BAR = 5;

export function Yappie() {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const inView = useInView(box, "-20% 0px");
  const [phase, setPhase] = useState<"idle" | "talk" | "strike" | "clean">("idle");
  const [heard, setHeard] = useState(0);
  const count = useRef(0);
  const timer = useRef(0);
  const level = useRef(0);
  const bars = useRef<number[]>([]);
  const carry = useRef(0);
  const idleDrawn = useRef("");
  const text = useRef<HTMLParagraphElement>(null);
  const remember = useGlide(text, { duration: 800 });

  const hold = useHold(
    () => {
      count.current = 0;
      setHeard(0);
      setPhase("talk");
      clearInterval(timer.current);
      timer.current = window.setInterval(() => {
        if (count.current < speech.length) setHeard(++count.current);
      }, 210);
    },
    () => {
      clearInterval(timer.current);
      if (!count.current) return setPhase("idle");
      // Strike the filler out first, then take it away and close up.
      setPhase("strike");
      timer.current = window.setTimeout(() => {
        remember();
        setPhase("clean");
      }, 300);
    },
  );

  const act = useRef({ begin: hold.begin, finish: hold.finish });
  act.current = { begin: hold.begin, finish: hold.finish };
  useEffect(() => {
    if (!inView) return;
    const down = (e: KeyboardEvent) => {
      if (e.key !== "Alt") return act.current.finish(true);
      if (e.repeat) return;
      e.preventDefault();
      act.current.begin();
    };
    const up = (e: KeyboardEvent) => e.key === "Alt" && act.current.finish();
    const blur = () => act.current.finish(true);
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", blur);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", blur);
    };
  }, [inView]);
  useEffect(() => () => clearInterval(timer.current), []);

  useCanvas(canvas, (ctx, w, h, dt, t) => {
    const talking = phase === "talk" && heard < speech.length;
    const quietNow = !talking && level.current < 0.002 && bars.current.every((v) => v < 0.002);
    const sizeKey = `${w}x${h}`;
    if (quietNow && idleDrawn.current === sizeKey) return;
    const syllable = Math.abs(Math.sin(t * 7.3) * Math.sin(t * 2.9 + 1)) * 0.8 + 0.2 * Math.random();
    level.current += ((talking ? syllable : 0) - level.current) * (1 - Math.exp(-dt * (talking ? 22 : 7)));
    if (!talking && level.current < 0.001) level.current = 0;
    const n = Math.ceil(w / BAR / 2) + 1;
    carry.current += dt * 60;
    while (carry.current > 1) {
      carry.current -= 1;
      bars.current.unshift(level.current * (0.55 + Math.random() * 0.45));
    }
    ctx.lineCap = "round";
    ctx.lineWidth = 2.5;
    bars.current.length = Math.min(bars.current.length, n);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const v = bars.current[i] ?? 0;
      const fade = 1 - i / n;
      const len = Math.max(0.01, v * h * 0.9 * (0.3 + 0.7 * fade) - 2.5);
      const live = Math.min(1, v * 9);
      const out = (i + carry.current) * BAR;
      ctx.strokeStyle = `rgba(${34 + (131 - i * 0.5) * live},${48 + 182 * live},${42 + 156 * live},${1 - live * (0.75 - 0.75 * fade)})`;
      ctx.beginPath();
      for (const x of [w / 2 + out, w / 2 - out]) {
        ctx.moveTo(x, (h - len) / 2);
        ctx.lineTo(x, (h + len) / 2);
      }
      ctx.stroke();
    }
    idleDrawn.current = quietNow ? sizeKey : "";
  });

  const said = speech.slice(0, heard);
  let fresh = true;
  return (
    <div className="slab yap" ref={box}>
      <canvas ref={canvas} className="yap-wave" aria-hidden="true" />
      <p className="yap-text" ref={text} data-phase={phase} aria-live="polite">
        {phase === "idle" && <span className="yap-empty">Nothing said yet</span>}
        {said.map((tok, i) => {
          const clean = phase === "clean";
          const rest = said.slice(i + 1);
          const ends = !tok.kind && !rest.some((r, k) => !r.kind && !rest.slice(0, k).some((q) => q.kind === "command"));
          const capital = clean && !tok.kind && fresh;
          if (!tok.kind) fresh = false;
          if (tok.kind === "command") fresh = true;
          const breaks = clean && tok.text === "line" && tok.kind === "command";
          return (
            <span key={i}>
              <span className="yap-word" data-glide={i} data-cut={clean && !!tok.kind} data-kind={tok.kind} aria-hidden={clean && !!tok.kind}>
                {capital ? tok.text[0].toUpperCase() + tok.text.slice(1) : tok.text}
                {clean && ends ? "." : ""}
              </span>
              {breaks && <br />}{" "}
            </span>
          );
        })}
      </p>
      <div className="demo-foot">
        <button type="button" className="key key-wide" data-held={hold.held} {...hold.bind}>
          <span>{hold.held ? "Let go" : <>Hold<b className="fine-only">&nbsp;⌥</b></>}</span>
        </button>
        <p className="aside">
          <span className="fine-only">Hold this, or the Option key.</span><span className="coarse-only">Hold this.</span> It’s scripted, so your microphone stays off.
        </p>
      </div>
    </div>
  );
}
