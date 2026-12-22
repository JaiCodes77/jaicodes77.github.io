"use client";

import { useEffect, useRef, useState } from "react";
import { easing, still } from "@/lib/motion";

type Line = { tool: string; text: string; tone?: "stop" | "ok" };
type Spot = "post" | "reply" | "send";
const reply = "Thanks, this fixed it for me too.";

export function Jeco() {
  const [interact, setInteract] = useState(true);
  const [post, setPost] = useState(true);
  const [lines, setLines] = useState<Line[]>([]);
  const [typed, setTyped] = useState("");
  const [state, setState] = useState<"idle" | "running" | "ask" | "done">("idle");
  const [posted, setPosted] = useState(false);
  const [reading, setReading] = useState(false);
  const [active, setActive] = useState(false);
  const [shut, setShut] = useState<Spot | null>(null);
  const run = useRef(0);
  const page = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLDivElement>(null);
  const spot = useRef({ x: 0, y: 0 });
  useEffect(() => () => void run.current++, []);

  /** Moves the agent's pointer. Sideways and downwards ease differently, so it travels in an arc. */
  const steer = (x: number, y: number, ms: number, ease = ["cubic-bezier(0.5, 0, 0.1, 1)", "cubic-bezier(0.3, 0, 0.4, 1)"]) => {
    const { x: x0, y: y0 } = spot.current;
    spot.current = { x, y };
    const across = hand.current!;
    const down = across.firstElementChild as HTMLElement;
    across.style.translate = `${x}px 0`;
    down.style.translate = `0 ${y}px`;
    if (still()) return 0;
    across.animate([{ translate: `${x0}px 0` }, { translate: `${x}px 0` }], { duration: ms, easing: ease[0] });
    down.animate([{ translate: `0 ${y0}px` }, { translate: `0 ${y}px` }], { duration: ms, easing: ease[1] });
    return ms;
  };
  const find = (name: Spot) => {
    const p = page.current!.getBoundingClientRect();
    const r = page.current!.querySelector(`[data-spot="${name}"]`)!.getBoundingClientRect();
    const [fx, fy] = { post: [0.72, 0.6], reply: [0.4, 0.42], send: [0.32, 0.6] }[name];
    return { x: r.left - p.left + r.width * fx, y: r.top - p.top + r.height * fy };
  };
  const press = () => {
    if (still()) return;
    const [arrow, ring] = hand.current!.querySelectorAll("svg, i");
    arrow.animate([{ scale: 1 }, { scale: 0.78, offset: 0.3 }, { scale: 1 }], { duration: 320, easing: "ease-out" });
    ring.animate([{ scale: 0.2, opacity: 0.9 }, { scale: 1, opacity: 0 }], { duration: 520, easing: easing("out") });
  };

  const start = async () => {
    const id = ++run.current;
    const wait = (ms: number) => new Promise<boolean>((r) => setTimeout(() => r(run.current === id), ms));
    const say = (l: Line) => setLines((all) => [...all, l]);
    const { clientWidth: w, clientHeight: h } = page.current!;
    /** Heads for something it may not touch, and is turned back on the way. */
    const refuse = async (name: Spot, line: Line) => {
      const to = find(name);
      const back = { ...spot.current };
      if (!(await wait(steer(back.x + (to.x - back.x) * 0.72, back.y + (to.y - back.y) * 0.72, 380)))) return;
      setShut(name);
      say(line);
      const spring = easing("spring");
      steer(back.x, back.y, 700, [spring, spring]);
      if (!(await wait(900))) return;
      setShut(null);
      hand.current!.dataset.on = "false";
      setState("done");
    };

    setLines([]);
    setTyped("");
    setPosted(false);
    setActive(false);
    setShut(null);
    setState("running");
    steer(w + 24, h * 0.62, 0);
    if (!(await wait(250))) return;
    hand.current!.dataset.on = "true";
    say({ tool: "read_page", text: "One thread, one reply box" });
    setReading(true);
    const top = find("post");
    if (!(await wait(steer(top.x, top.y, 800) + 350))) return;
    setReading(false);
    if (!interact) return refuse("reply", { tool: "click", text: "Refused. This site is read-only.", tone: "stop" });
    say({ tool: "click", text: "Reply box" });
    const box = find("reply");
    if (!(await wait(steer(box.x, box.y, 620)))) return;
    press();
    setActive(true);
    if (!(await wait(420))) return;
    say({ tool: "type", text: "Writing the reply" });
    for (let i = 1; i <= reply.length; i++) {
      setTyped(reply.slice(0, i));
      // A person's rhythm: a breath after each word.
      if (!(await wait(reply[i - 1] === " " ? 60 : 22))) return;
    }
    if (!(await wait(350))) return;
    if (!post) return refuse("send", { tool: "ask_to_post", text: "Refused. Posting is off for this site.", tone: "stop" });
    say({ tool: "ask_to_post", text: "Waiting for you" });
    const send = find("send");
    if (!(await wait(steer(send.x - 84, send.y - 6, 620)))) return;
    setState("ask");
  };

  const answer = async (yes: boolean) => {
    const id = run.current;
    setState("done");
    if (yes) {
      const send = find("send");
      await new Promise((r) => setTimeout(r, steer(send.x, send.y, 240)));
      if (run.current !== id) return;
      press();
    } else steer(spot.current.x - 70, spot.current.y + 34, 600);
    setLines((all) => [...all, yes ? { tool: "finish", text: "Posted, with your say-so.", tone: "ok" } : { tool: "finish", text: "Left as a draft.", tone: "stop" }]);
    setPosted(yes);
    setTimeout(() => run.current === id && hand.current && (hand.current.dataset.on = "false"), 420);
  };

  return (
    <div className="slab jeco">
      <div className="jeco-page" aria-hidden="true" ref={page} data-reading={reading}>
        <p className="jeco-post" data-spot="post"><strong>Jobs stuck after the update</strong>Restarting the service cleared the stuck jobs. Posting in case it helps.</p>
        <div className="jeco-box" data-spot="reply" data-posted={posted} data-active={active} data-shut={shut === "reply"}>
          <p>{typed || (active ? "" : "Write a reply")}{active && !posted && <i />}</p>
          <span className="jeco-send" data-spot="send" data-near={state === "ask"} data-shut={shut === "send"}>Post</span>
        </div>
        <div className="jeco-hand" ref={hand} data-on="false">
          <div>
            <i />
            <svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2.5 20 11l-7.1 1.9L9.4 20z" fill="#a5e6c6" stroke="#04130d" strokeWidth="1.6" strokeLinejoin="round" /></svg>
            <span>Jeco</span>
          </div>
        </div>
      </div>
      <div className="jeco-side">
        <ol className="jeco-log" aria-live="polite">
          {!lines.length && <li className="jeco-idle">Task: thank them for the fix</li>}
          {lines.map((l, i) => (
            <li key={i} data-tone={l.tone}><b>{l.tool}</b>{l.text}</li>
          ))}
        </ol>
        {state === "ask" ? (
          <div className="jeco-ask">
            <p>Post this reply?</p>
            <button type="button" className="btn btn-solid" onClick={() => answer(true)}>Post it</button>
            <button type="button" className="btn" onClick={() => answer(false)}>Keep as draft</button>
          </div>
        ) : (
          <div className="jeco-run">
            <button type="button" className="btn btn-solid" onClick={start} disabled={state === "running"}>
              {state === "done" ? "Run again" : state === "running" ? "Working" : "Run the task"}
            </button>
            <label className="switch"><input type="checkbox" checked={interact} onChange={(e) => setInteract(e.target.checked)} />Interact</label>
            <label className="switch"><input type="checkbox" checked={post} onChange={(e) => setPost(e.target.checked)} />Post</label>
          </div>
        )}
      </div>
    </div>
  );
}
