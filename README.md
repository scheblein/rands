# Ridge & Switchback (`rands`)

**Greater East Tennessee's Unbranded Curvy Roads** — a static regional travel-planning and marketing website built for drivers and motorcyclists who want to go beyond Tail of the Dragon, Devil's Triangle, and The Snake.

Configured for **Cloudflare Workers Static Assets** via `wrangler.jsonc` (serving `./public` directly from Cloudflare's edge with no Worker script required).

## Route Curation Guardrails

- **100% Paved Asphalt** — zero dirt tracks, unpaved lanes, or gravel spurs.
- **No Dead-Ends** — every route connects paved highways end-to-end or closes a full paved loop.
- **Honest Surface & Grade Notes** — verified elevation, fuel gaps, and tight-turn cautions for street cars and motorcycles.

## What's Inside

- **Interactive Topographic Atlas** — Projected SVG map of Greater East Tennessee with toggleable **Terrain Relief** contours, optional **Famous Benchmarks** comparison overlays, and clickable route markers.
- **12 Verified Unbranded Corridors**:
  - **Federal / U.S. (3):** `US-19W` (Spivey Mountain), `US-64` (Ocoee River Gorge), `US-25W` (Old Jellico Mountain)
  - **Tennessee State (6):** `TN-30` (Walden's Ridge & Dry Fork Gulf), `TN-66 / TN-31` (Clinch Mountain Double-Crossing), `TN-143` (Roan Mountain to Carvers Gap), `TN-68` (Coker Creek), `TN-133` (Backbone Rock), `TN-339` (Jones Cove Road)
  - **Local / County (3):** `Mullins Cove & Suck Creek Gorge`, `Old W Road` (Signal Mountain switchbacks), `Happy Valley Road` (Blount County)
- **Google Maps Terrain Mode Integration** — Every route's Terrain link highlights the driving corridor and overrides sticky Satellite defaults using `?basemap=terrain` + `/data=!4m2!4m1!3e0!5m1!1e4`. Regional scouting sectors use official Maps URLs `api=1` (`basemap=terrain`), and turn-by-turn/multi-stop links use `api=1` Directions URLs.
- **Elevation & Curvature Charts** — High-DPI `<canvas>` profile plots color-coded for tight technical vs. sweeping segments.
- **Terrain Mode Scouting Clinic & 4 Curated Day Loops** — Learn to read escarpments, water gaps, perpendicular ridge crossings, and bypassed pre-interstate highways, or load a ready-made loop into the `localStorage`-backed **Trip Loop Builder** with clipboard copy and print-friendly roadbook styling.

## Repository Structure

- `wrangler.jsonc` — Cloudflare Workers Static Assets config (`assets.directory: "./public"`)
- `public/index.html` — Semantic page layout and inline SVG favicon
- `public/styles.css` — Responsive design system and `@media print` roadbook styles
- `public/data.js` — Route metadata, coordinates, elevation/curvature arrays, loops, and scouting sectors
- `public/app.js` — Interactive SVG atlas, canvas telemetry charts, filtering/sorting, and Trip Builder logic
- `public/assets/hero-ridge.png` — Editorial Appalachian ridge road hero artwork

## Deploy to Cloudflare Workers

### Via Cloudflare Dashboard (Git integration)
1. Go to **Workers & Pages → Create → Import a repository**.
2. Select **`scheblein/rands`** (production branch: `main`).
3. Leave the **Build command** empty and use the default **Deploy command** (`npx wrangler deploy`) — Cloudflare reads `wrangler.jsonc` automatically and deploys `./public`.

### Via Wrangler CLI
```bash
npx wrangler deploy
```

## Local Preview

Serve `./public` with Wrangler or any static HTTP server:

```bash
npx wrangler dev
# or
python3 -m http.server 8000 --directory public
```

Then visit the printed URL (or `http://localhost:8000`) in your browser.