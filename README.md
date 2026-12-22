# Portfolio

Jai Pandey's site. Next.js, exported as static files. No runtime dependencies beyond React.

## Run

    npm install
    npm run dev        # http://localhost:3000
    npm run build      # writes the finished site to out/

## Edit

| What | Where |
| --- | --- |
| Links, Proshort lines, tools, smaller projects, room captions | `lib/content.ts` |
| Intro line and the "press, hold, let go" statement | `components/Hero.tsx` |
| Main project descriptions | `components/Projects.tsx` |
| Colours, spacing and the spring | top of `app/globals.css` |
| The working miniatures | `components/demos/` |
| The PROXIES office and its moving light | `components/Office.tsx` |
| Page not found | `app/not-found.tsx` |

## The black hole

Everything green and black behind the text is one WebGL scene.

| What | Where |
| --- | --- |
| What happens as you scroll, press and drag | `components/Stage.tsx` |
| How heavy the hole feels, and how fast it comes home | `lib/hole.ts` |
| The order things are drawn in | `lib/gl/stage.ts` |
| The disc, and the stone turning into it | `lib/gl/disc.ts` |
| The stone letters | `lib/gl/letters.ts`, pattern in `lib/gl/chunks.ts` |
| Stars, and how often shooting stars fall | `lib/gl/sky.ts`, `lib/meteors.ts` |
| How light bends | `lib/gl/lightPaths.ts` |
| Letter outlines (Archivo, width 125, weight 860) | `lib/glyphs.ts` |

It stands still for anyone who has asked for less motion, and turns into plain green letters where WebGL is missing.

`public/og.jpg` is the preview image that chat apps show when the link is shared.

## Deploy

Every push to `main` builds the site and publishes it at https://jaicodes77.github.io (`.github/workflows/pages.yml`).

To host it somewhere else, build it with that address and upload `out/` to any static host:

    SITE_URL=https://example.com npm run build

The address is used for the share image, `robots.txt` and `sitemap.xml`.
