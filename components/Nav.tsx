"use client";

import { useEffect, useRef, useState } from "react";
import { scrollToward, still } from "@/lib/motion";

const items = [["Projects", "projects"], ["Work", "work"], ["About", "about"], ["Contact", "contact"]];

export function Nav() {
  const [past, setPast] = useState(false);
  const [away, setAway] = useState(false);
  const [here, setHere] = useState("");
  const bar = useRef<HTMLElement>(null);
  const travelling = useRef(false);

  useEffect(() => {
    const top = new IntersectionObserver(([e]) => setPast(!e.isIntersecting));
    top.observe(document.querySelector(".hero")!);
    // Whichever section crosses the middle of the screen is where you are.
    const middle = new IntersectionObserver(
      (entries) => {
        for (const e of entries) setHere((now) => (e.isIntersecting ? e.target.id : now === e.target.id ? "" : now));
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const [, id] of items) middle.observe(document.getElementById(id)!);
    let last = scrollY;
    const onScroll = () => {
      if (Math.abs(scrollY - last) < 6) return;
      setAway(!travelling.current && scrollY > last && scrollY > innerHeight * 0.5);
      last = scrollY;
    };
    // Every link to a place on this page glides there.
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
      const target = link && document.getElementById(link.hash.slice(1));
      if (!target || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || still()) return;
      e.preventDefault();
      history.pushState(null, "", target.id === "top" ? location.pathname : link.hash);
      travelling.current = true;
      scrollToward(target, () => {
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
        setTimeout(() => (travelling.current = false), 120);
      });
    };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("click", onClick);
    return () => {
      top.disconnect();
      middle.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("click", onClick);
    };
  }, []);

  // Slides the marker under the current section.
  useEffect(() => {
    const mark = () => {
      const link = bar.current!.querySelector<HTMLElement>("[aria-current]");
      if (!link) return;
      bar.current!.style.setProperty("--x", `${link.offsetLeft}px`);
      bar.current!.style.setProperty("--w", `${link.offsetWidth}`);
    };
    mark();
    addEventListener("resize", mark);
    return () => removeEventListener("resize", mark);
  }, [here]);

  return (
    <header className="nav" data-past={past} data-away={away}>
      <a className="nav-name" href="#top" tabIndex={past ? 0 : -1} aria-hidden={!past}>Jai Pandey</a>
      <nav aria-label="Sections" ref={bar} data-here={!!here}>
        {items.map(([label, id]) => (
          <a key={id} href={`#${id}`} aria-current={here === id ? "location" : undefined}>{label}</a>
        ))}
        <i className="nav-mark" aria-hidden="true" />
      </nav>
    </header>
  );
}
