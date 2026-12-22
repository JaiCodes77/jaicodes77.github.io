"use client";

import { useState } from "react";
import { links } from "@/lib/content";
import { Lettering } from "./Lettering";

export function Contact() {
  const [copied, setCopied] = useState(false);
  const copy = async (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    try {
      await navigator.clipboard.writeText(links.email);
      dispatchEvent(new CustomEvent("cheer", { detail: { x: r.left + r.width / 2, y: r.top + r.height / 2 } }));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      location.href = `mailto:${links.email}`;
    }
  };
  return (
    <section id="contact" className="contact">
      <h2 className="sr-only">Write to me</h2>
      <div className="contact-name" data-stone="contact">
        <Lettering word="write" />
        <Lettering word="toMe" />
      </div>
      <div className="contact-lines">
        <p className="contact-mail">
          <a href={`mailto:${links.email}`}>{links.email}</a>
          <button type="button" className="btn" onClick={copy}><span aria-live="polite">{copied ? "Copied" : "Copy"}</span></button>
        </p>
        <p className="contact-links"><a href={links.linkedin}>LinkedIn</a><a href={links.github}>GitHub</a></p>
      </div>
      <div className="grip" data-grip aria-hidden="true" />
    </section>
  );
}
