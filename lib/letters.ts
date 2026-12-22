import { buildSdf, type Placed, type Sdf } from "./gl/sdf";
import { texture } from "./gl/webgl";
import { glyphs } from "./glyphs";

export type Scene = {
  name: "hero" | "contact";
  root: HTMLElement;
  section: HTMLElement;
  grip: HTMLElement | null;
  sdf: Omit<Sdf, "data"> | null;
  texture: WebGLTexture;
};

/** The big words on the page, each group turned into a distance field for the stone shader. */
export function createLetters(gl: WebGL2RenderingContext, ready: () => void) {
  const scenes: Scene[] = (["hero", "contact"] as const).flatMap((name) => {
    const root = document.querySelector<HTMLElement>(`[data-stone="${name}"]`);
    const section = root?.closest("section");
    return root && section ? [{ name, root, section, grip: section.querySelector<HTMLElement>("[data-grip]"), sdf: null, texture: texture(gl) }] : [];
  });

  const accept = (s: Scene, { data, ...rest }: Sdf) => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, s.texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, rest.width, rest.height, 0, gl.RED, gl.FLOAT, data);
    s.sdf = rest;
    ready();
  };

  let worker: Worker | null = null;
  let latest = 0;
  const waiting = new Map<number, { scene: Scene; words: Placed[] }>();
  const here = () => {
    for (const { scene, words } of waiting.values()) accept(scene, buildSdf(words));
    waiting.clear();
  };
  if (typeof OffscreenCanvas !== "undefined") {
    try {
      worker = new Worker(new URL("./gl/sdf.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<{ id: number; sdf: Sdf }>) => {
        const job = waiting.get(data.id);
        waiting.delete(data.id);
        if (job) accept(job.scene, data.sdf);
      };
      // No worker, or one too old to draw text shapes: do it here instead.
      worker.onerror = () => {
        worker?.terminate();
        worker = null;
        here();
      };
    } catch {
      worker = null;
    }
  }

  return {
    scenes,
    /** Measures the words again. Whatever was built before stays up until the new one is in. */
    build() {
      waiting.clear();
      for (const scene of scenes) {
        const box = scene.root.getBoundingClientRect();
        const words: Placed[] = [...scene.root.querySelectorAll<SVGElement>("[data-glyph]")].flatMap((el) => {
          const r = el.getBoundingClientRect();
          return r.width ? [{ glyph: glyphs[el.dataset.glyph as keyof typeof glyphs], left: r.left - box.left, top: r.top - box.top, width: r.width, height: r.height }] : [];
        });
        if (!words.length) continue;
        waiting.set(++latest, { scene, words });
        worker?.postMessage({ id: latest, words });
      }
      if (!worker) here();
    },
    dispose() {
      worker?.terminate();
      for (const s of scenes) gl.deleteTexture(s.texture);
    },
  };
}
