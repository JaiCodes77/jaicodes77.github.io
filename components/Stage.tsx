"use client";

import { useEffect, useRef } from "react";
import { createStage, type View } from "@/lib/gl/stage";
import { createHole, wayIn, type Spot } from "@/lib/hole";
import { createLetters, type Scene } from "@/lib/letters";
import { clamp, ease, mix, smooth } from "@/lib/math";

type Home = Spot & { radius: number };
const PARKED = { x: -1e4, y: -1e4, radius: 1, roll: 0, tilt: 1.4 };
/** Cap total backing pixels so high-DPI desktop displays stay smooth on integrated GPUs. */
const MAX_PIXELS = 2_400_000;

export function Stage() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const html = document.documentElement;
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
    const stage = gl && createStage(gl);
    if (!gl || !stage) {
      html.dataset.flat = "";
      return;
    }

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const find = <T extends HTMLElement>(q: string) => document.querySelector<T>(q);
    const pin = find(".hero-pin");
    const words = find(".hero-statement");
    const intro = find(".hero-intro");
    const letters = createLetters(gl, () => wake());

    let vw = 0;
    let vh = 0;
    let qualityScale = 1;
    let quality = 1;
    let sized = "";
    let builtFor = 0;
    let stacked = false;
    /** Where the hole rests in each scene. Contact is measured from the top of its section. */
    const home: Record<Scene["name"], Home> = { hero: { x: 0, y: 0, radius: 1 }, contact: { x: 0, y: 0, radius: 1 } };
    /** The hole you end up inside, sized to hold the statement. */
    let inner = 1;

    const place = () => {
      const [hero, contact] = ["hero", "contact"].map((n) => letters.scenes.find((s) => s.name === n));
      if (hero && pin && intro && words) {
        const top = still ? intro.getBoundingClientRect().top - pin.getBoundingClientRect().top : intro.offsetTop;
        stacked = top < vh * 0.3;
        const from = stacked ? top + intro.offsetHeight : 56;
        const to = stacked ? hero.root.offsetTop : top;
        const wide = stacked ? vw * 0.94 : intro.offsetWidth * 1.5;
        home.hero = {
          x: stacked ? vw * 0.56 : intro.offsetLeft + intro.offsetWidth * 0.5,
          y: (from + to) / 2,
          radius: clamp(Math.min((to - from) / 9.4, wide / 17), 7, 60),
        };
        const range = document.createRange();
        range.selectNodeContents(words);
        const text = range.getBoundingClientRect();
        inner = (Math.hypot(text.width, text.height) / 2) * 0.415;
      }
      if (contact) {
        // Rests just above the last word. "end" is how far the page still scrolls once this section is at the top,
        // and the whole disc should be on screen by then, over the letters if there is no room above them.
        const area = contact.section.getBoundingClientRect();
        const word = contact.root.getBoundingClientRect().top - area.top;
        const end = Math.max(0, area.height - vh);
        const tall = vw < vh;
        const radius = clamp(Math.min((word - end) / (tall ? 11 : 8.7), vw / 22), tall ? 9 : 21, 46);
        home.contact = { x: vw * (tall ? 0.6 : 0.77), y: tall ? (word + end) / 2 : Math.max(word - radius * 3.4, end + radius * 4), radius };
      }
    };

    const resizeBuffers = () => {
      const base = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(MAX_PIXELS / Math.max(1, vw * vh)));
      quality = Math.max(0.5, base * qualityScale);
      const w = Math.max(1, Math.round(vw * quality));
      const h = Math.max(1, Math.round(vh * quality));
      if (sized !== `${w} ${h}`) {
        sized = `${w} ${h}`;
        canvas.width = w;
        canvas.height = h;
        stage.resize(w, h);
      }
    };

    const resize = () => {
      vw = innerWidth;
      vh = canvas.clientHeight || innerHeight;
      resizeBuffers();
      place();
      if (builtFor !== vw) {
        builtFor = vw;
        letters.build();
      }
      wake();
    };

    const pointer = { x: innerWidth * 0.72, y: innerHeight * 0.45, tx: innerWidth * 0.72, ty: innerHeight * 0.45, seen: false };
    const pulse = { x: 0, y: 0, at: -100, power: 0 };
    let holding = false;
    let calm = 0;
    let hold = 0;
    /** 0 before a scene has been seen, 1 once the hole has carried the stone in. */
    const seen = { hero: still ? 1 : 0, contact: still ? 1 : 0 };
    const holes = { hero: createHole(), contact: createHole() };
    /** True once you have picked the hole up, so it stops following its path in. */
    const taken = { hero: false, contact: false };
    let origin = 0;

    const say = (state: string) => words && (words.dataset.hold = state);
    const move = (e: PointerEvent) => {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      pointer.seen = true;
    };
    const down = (e: PointerEvent) => {
      const grip = (e.target as Element).closest<HTMLElement>("[data-grip]");
      const scene = letters.scenes.find((s) => s.name === shown);
      if (grip && scene && !e.button) {
        grip.setPointerCapture(e.pointerId);
        move(e);
        taken[scene.name] = true;
        holes[scene.name].grab({ x: e.clientX, y: e.clientY - origin });
        html.dataset.carrying = "";
        return;
      }
      if (e.button || (e.target as Element).closest("a, button, input, textarea, canvas:not([data-stage])")) return;
      move(e);
      holding = true;
      clearTimeout(calm);
      if (shown === "hero") say("press");
    };
    // Safari starts selecting text under a drag unless it is told not to.
    const steady = (e: MouseEvent) => (e.target as Element).closest("[data-grip]") && e.preventDefault();
    const burst = (x: number, y: number, power: number) => {
      if (still) return;
      Object.assign(pulse, { x, y, at: performance.now() / 1000, power: 0.35 + power });
      stage.shower.burst(x, y, power);
    };
    const up = (e: PointerEvent) => {
      const held = Object.values(holes).find((h) => h.held);
      if (held) {
        held.drop();
        delete html.dataset.carrying;
        html.dataset.caught = "";
      }
      if (!holding) return;
      holding = false;
      say("go");
      clearTimeout(calm);
      calm = window.setTimeout(() => say(""), 1400);
      if (e.type === "pointerup" && shown) burst(pointer.x, pointer.y, hold);
    };
    const cheer = (e: Event) => {
      const { x, y } = (e as CustomEvent<Spot>).detail;
      burst(x, y, 1);
    };

    let raf = 0;
    let last = 0;
    let slow = 0;
    let frames = 0;
    let progress = -1;
    let shown: Scene["name"] | "" = "";
    let spin = 9;
    let flare = 0;
    let noticed = 0;
    let written = "";
    const gripCache = new WeakMap<HTMLElement, { vis: string; tf: string }>();

    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    /** Moves a scene's hole on by one frame and says how far the stone has spread. */
    const carry = (s: Scene, dt: number, box: DOMRect): { spot: Spot; front: [number, number, number, number] } => {
      const { name } = s;
      const to = home[name];
      const tall = stacked && name === "hero";
      const along = tall ? { x: 0, y: -1 } : { x: 1, y: 0 };
      const top = box.top - origin;
      const from = tall ? { x: vw * 0.2, y: vh + to.radius * 8 } : { x: -to.radius * 9, y: top + box.height * (name === "hero" ? 0.52 : 0.5) };
      const lead = wayIn(seen[name], from, to, tall);
      const hole = holes[name];
      if (still) hole.put(to);
      else if (seen[name] < 1 && !taken[name]) hole.put(lead);
      else hole.step(dt, to, { x: pointer.tx, y: pointer.ty - origin }, vw, vh);

      const spread = tall ? vh * 0.3 : vw * 0.34;
      const far = tall ? -top : box.right;
      const past = Math.max(0, far + spread - (to.x * along.x + to.y * along.y));
      const reached = seen[name] >= 1 ? 1e5 : lead.x * along.x + (lead.y + origin) * along.y + past * seen[name] ** 2;
      return { spot: { x: hole.x, y: hole.y }, front: [along.x, along.y, reached, spread] };
    };

    const frame = (now: number) => {
      raf = 0;
      const raw = now - last;
      const dt = clamp(raw, 0, 50) / 1000;
      last = now;
      const t = now / 1000;

      const readyState = stage.ready();
      if (readyState === "pending") {
        raf = requestAnimationFrame(frame);
        return;
      }
      if (readyState === "failed") {
        html.dataset.flat = "";
        canvas.style.visibility = "hidden";
        return;
      }

      const scene = letters.scenes.find((s) => {
        const r = s.section.getBoundingClientRect();
        return r.bottom > (s.name === "hero" ? -vh * 0.25 : 0) && r.top < vh;
      });
      const next = scene?.name ?? "";
      if (next !== shown) {
        shown = next;
        canvas.style.visibility = next ? "visible" : "hidden";
      }
      if (!scene || !scene.sdf) return;
      const { sdf, name } = scene;

      // Drop resolution smoothly on machines that still cannot keep up (without layout reflow).
      if (raw > 0 && raw < 250 && ++frames > 15) {
        const sample = Math.min(raw, 80);
        slow = slow ? slow * 0.92 + sample * 0.08 : sample;
        if (frames > 50 && slow > 22 && qualityScale > 0.55) {
          qualityScale *= 0.82;
          frames = 0;
          slow = 0;
          resizeBuffers();
        }
      }

      if (!pointer.seen && !still) {
        pointer.tx = vw * (0.6 + 0.28 * Math.sin(t * 0.31));
        pointer.ty = vh * (0.55 + 0.25 * Math.cos(t * 0.23));
      }
      pointer.x += (pointer.tx - pointer.x) * ease(7, dt);
      pointer.y += (pointer.ty - pointer.y) * ease(7, dt);
      hold += ((holding ? 1 : 0) - hold) * ease(holding ? 2.6 : 9, dt);
      if (holding && hold > 0.45 && words?.dataset.hold === "press") say("hold");
      const sway = still ? 0 : pointer.x / vw - 0.5;
      const nod = still ? 0 : pointer.y / vh - 0.5;

      const box = scene.root.getBoundingClientRect();
      const around = scene.section.getBoundingClientRect();
      const x = box.left + sdf.x;
      const y = box.top + sdf.y;
      const deep = { x: x + sdf.deepest.x, y: y + sdf.deepest.y };
      const lit = 1 - (1 - seen[name]) ** 3;
      const mine = holes[name];
      const close = mine.held || (pointer.seen && Math.hypot(pointer.tx - mine.x, pointer.ty - origin - mine.y) < home[name].radius * 4);
      noticed += ((close && !still ? 1 : 0) - noticed) * ease(7, dt);

      const v: View = {
        vw, vh, quality,
        time: still ? 12 : t % 2000,
        pointer: { x: pointer.x, y: pointer.y, hold },
        pulse: { x: pulse.x, y: pulse.y, age: Math.min(t - pulse.at, 50), power: pulse.power },
        unit: clamp(vw * 0.17, 130, 300),
        dim: 1,
        glow: 0.2,
        sky: null,
        hole: PARKED,
        disc: null,
        letters: null,
      };
      const drift: [number, number] = [(still ? 0 : t * 1.6) + sway * 16, (still ? 0 : t * 0.5) + nod * 12];
      let gripped: Home | null = null;

      if (name === "hero") {
        origin = still ? around.top : 0;
        // Hurry the entrance along for anyone who scrolls straight past it.
        seen.hero = Math.min(1, seen.hero + (dt / 2.8) * (1 + Math.max(0, progress) * 25));
        const goal = still || around.height <= vh * 1.2 ? 0 : clamp(-around.top / (around.height - vh));
        if (progress < 0 || Math.abs(goal - progress) < 0.00025) progress = goal;
        else progress += (goal - progress) * ease(11, dt);
        const leave = still ? 0 : clamp((vh - around.bottom) / (vh * 1.2));

        const full = (Math.hypot(vw, vh) / 2 / (sdf.deepest.depth * 0.82)) * 1.05;
        const z = smooth(0, 0.32, progress);
        const zoom = Math.exp(z * Math.log(full));
        const centre = smooth(0.05, 0.3, progress);
        const to = { x: mix(deep.x, vw / 2, centre), y: mix(deep.y, vh / 2, centre) };
        v.unit *= zoom ** 0.22;
        v.dim = 1 - 0.18 * smooth(0.22, 0.36, progress);
        const { spot, front } = carry(scene, dt, box);

        if (progress < 0.335) {
          // On the way in we fly past the hole, so it grows and leaves faster than the letters do.
          const past = zoom ** 1.25;
          v.hole = {
            x: to.x + (spot.x - sway * 14 - deep.x) * past,
            y: to.y + (spot.y + origin - nod * 10 - deep.y) * past,
            radius: home.hero.radius * past * (1 + 0.1 * hold + 0.04 * noticed),
            roll: -0.3 + sway * 0.1 + clamp(holes.hero.vx / 4200, -0.3, 0.3),
            tilt: 1.4 - nod * 0.09 - clamp(Math.abs(holes.hero.vy) / 4000, 0, 0.35),
          };
          const power = lit * (1.1 + 0.38 * hold + 0.3 * noticed + 0.7 * Math.min(flare, 1.2));
          v.disc = { spin, reach: mix(3, 9.2, lit), power, gas: 1, wind: 0, sink: 0 };
          v.letters = {
            texture: scene.texture, at: [x, y, sdf.w, sdf.h], focus: [deep.x, deep.y], to: [to.x, to.y], zoom, front,
            bend: still ? 0 : 5 * (1 + 0.5 * hold), shine: Math.min(power, 1.5) * 0.8, base: 1 - smooth(0.16, 0.32, progress),
          };
          if (progress < 0.03 && !still) gripped = { x: v.hole.x, y: v.hole.y, radius: v.hole.radius };
        } else {
          // The stone is the disc now: a hole opens in it, winds it up, and heats it until it glows.
          const open = smooth(0.335, 0.6, progress) ** 1.3;
          const tip = smooth(0.46, 0.86, progress);
          const pull = smooth(0.4, 0.75, progress);
          const back = smooth(0, 0.9, leave);
          v.hole = {
            x: vw / 2,
            y: mix(vh / 2, vh * 0.24, back),
            radius: inner * open * (1 + 0.1 * hold) * mix(1, 0.2, back),
            roll: -0.2 + sway * 0.12,
            tilt: mix(mix(0, 0.8, tip) + nod * 0.12 * tip, 1.42, back),
          };
          v.disc = {
            spin, reach: mix(7.5, 9.2, back), gas: smooth(0.54, 0.8, progress), wind: 46 * pull * pull, sink: 24 * pull,
            power: mix(0.8, 1, back) * (1 + 0.4 * hold + 0.25 * Math.min(flare, 1)) * (1 - smooth(0.62, 1, leave)),
          };
        }
        v.sky = { fade: Math.min(1, seen.hero * 2.4) * (1 - smooth(0.55, 1, leave)), drift, from: -1e4 };

        const heroStr = progress.toFixed(3);
        const leaveStr = leave.toFixed(3);
        const write = `${heroStr} ${leaveStr}`;
        if (pin && write !== written) {
          written = write;
          pin.style.setProperty("--hero", heroStr);
          pin.style.setProperty("--leave", leaveStr);
        }
      } else {
        origin = around.top;
        const near = box.top < vh * 0.86;
        if (!still) seen.contact = clamp(seen.contact + (near ? dt / 2.6 : -dt / 0.8));
        if (!seen.contact) taken.contact = false;
        const { spot, front } = carry(scene, dt, box);
        const power = lit * (1.1 + 0.38 * hold + 0.3 * noticed + 0.7 * Math.min(flare, 1.2));
        v.hole = {
          x: spot.x - sway * 14,
          y: spot.y + origin - nod * 10,
          radius: home.contact.radius * (1 + 0.1 * hold + 0.04 * noticed),
          roll: 0.24 + sway * 0.1 + clamp(holes.contact.vx / 4200, -0.3, 0.3),
          tilt: 1.42 - nod * 0.09 - clamp(Math.abs(holes.contact.vy) / 4000, 0, 0.35),
        };
        v.disc = { spin, reach: mix(3, 9.2, lit), power, gas: 1, wind: 0, sink: 0 };
        v.letters = {
          texture: scene.texture, at: [x, y, sdf.w, sdf.h], focus: [deep.x, deep.y], to: [deep.x, deep.y], zoom: 1, front,
          bend: still ? 0 : 5 * (1 + 0.5 * hold), shine: Math.min(power, 1.5) * 0.8, base: 1,
        };
        v.sky = { fade: lit * (1 - smooth(0.45, 0.95, around.top / vh)), drift: [drift[0], drift[1] - around.top * 0.5], from: around.top - 300 * smooth(0.3, 0, around.top / vh) };
        if (seen.contact > 0 && !still) gripped = { x: v.hole.x, y: v.hole.y, radius: v.hole.radius };
      }

      if (!still) {
        spin += dt * (1 + 3 * hold);
        flare += stage.shower.step(dt, vw, vh, v.hole, 1 + 3 * hold);
        flare *= Math.exp(-dt * 2.2);
      }
      for (const s of letters.scenes) {
        const g = s.name === name ? gripped : null;
        if (!s.grip) continue;
        const vis = g ? "visible" : "hidden";
        const tf = g ? `translate(${(g.x - (s.name === "contact" ? around.left : 0)).toFixed(1)}px, ${(g.y - (s.name === "contact" ? around.top : 0)).toFixed(1)}px) scale(${g.radius.toFixed(2)})` : "";
        let prev = gripCache.get(s.grip);
        if (!prev) {
          prev = { vis: "", tf: "" };
          gripCache.set(s.grip, prev);
        }
        if (prev.vis !== vis) {
          prev.vis = vis;
          s.grip.style.visibility = vis;
        }
        if (g && prev.tf !== tf) {
          prev.tf = tf;
          s.grip.style.transform = tf;
        }
      }

      stage.draw(v);
      if (!html.dataset.stone) html.dataset.stone = "on";
      if (!still) raf = requestAnimationFrame(frame);
    };

    const lost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      raf = -1;
      delete html.dataset.stone;
      html.dataset.flat = "";
      canvas.style.visibility = "hidden";
    };

    resize();
    document.fonts.ready.then(place);
    addEventListener("resize", resize);
    addEventListener("scroll", wake, { passive: true });
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", down);
    addEventListener("mousedown", steady);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    addEventListener("cheer", cheer);
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      cancelAnimationFrame(raf);
      raf = -1;
      clearTimeout(calm);
      letters.dispose();
      stage.dispose();
      removeEventListener("resize", resize);
      removeEventListener("scroll", wake);
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", down);
      removeEventListener("mousedown", steady);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      removeEventListener("cheer", cheer);
      canvas.removeEventListener("webglcontextlost", lost);
      delete html.dataset.stone;
    };
  }, []);

  return <canvas ref={ref} data-stage className="stone" aria-hidden="true" />;
}
