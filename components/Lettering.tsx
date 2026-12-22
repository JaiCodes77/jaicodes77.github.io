import { glyphs } from "@/lib/glyphs";

export function Lettering({ word, className }: { word: keyof typeof glyphs; className?: string }) {
  const { box, d } = glyphs[word];
  return (
    <svg data-glyph={word} viewBox={box.join(" ")} className={`lettering ${className ?? ""}`} style={{ "--w": box[2] } as React.CSSProperties} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
