# Astrello — Care Compass (Next.js)

Marketing site for Astrello / Care Compass, rebuilt as a Next.js (App Router) + React
application from the original design-canvas exports (`Astrello.dc.html`, `About.dc.html`).

## Run it

```bash
cd web
npm install
npm run dev      # http://localhost:3000
```

```bash
npm run build && npm start   # production build
```

## How it's structured

- **`app/layout.js`** — root layout, fonts (Inter / Rubik / JetBrains Mono), global metadata.
- **`app/page.js`** — home route (`/`).
- **`app/about/page.js`** — about route (`/about`).
- **`app/design.css`** — global stylesheet (extracted from the original design).
- **`components/HomeInteractions.js`** — client component porting all home-page behavior:
  hero word-reveal + video, logo marquee, scroll reveal, animated stat counters, the
  scroll-pinned feature tour, audience tabs, the patient / facility / UR lists, the
  last-mile text fill, and the demo / waitlist modal (with validation + success state).
- **`components/AboutInteractions.js`** — client component porting the about-page hero:
  background video, pointer parallax, and the golden particle network canvas.

## Content & assets are generated

`scripts/build-content.mjs` runs automatically before `dev` and `build` (via the
`predev` / `prebuild` npm hooks). It:

1. Copies `../assets` into `public/assets`.
2. Extracts the team photo from `../.image-slots.state.json` (base64) to
   `public/assets/team-photo.webp`.
3. Extracts each page's body markup from the original `.dc.html` files, rewrites asset
   and cross-page links for the Next.js routes, and writes `app/_content/*.html`.
4. Writes `app/design.css` from the design's stylesheet.

The generated `app/_content/`, `app/design.css`, and `public/assets/` are git-ignored —
re-run the script (or just `npm run dev`) to regenerate them from the source design files.

To edit copy or structure, change the source `.dc.html` files (or, once you're ready to
move fully off them, delete the generator and edit `app/_content/*.html` directly).
