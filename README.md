# Ridge & Switchback (`rands`)

**Greater East Tennessee's Unbranded Curvy Roads** — a static regional travel-planning and marketing website built for drivers and motorcyclists who want to go beyond Tail of the Dragon, Devil's Triangle, and The Snake.

**Live GitHub Pages URL:** https://scheblein.github.io/rands/

## What's Inside

- **Interactive Topographic Atlas** — Projected SVG map of Greater East Tennessee with toggleable **Terrain Relief** contours, optional **Famous Benchmarks** comparison overlays, and clickable route markers.
- **12 Verified Unbranded Corridors**:
  - **Federal / U.S. (3):** `US-19W` (Spivey Mountain), `US-64` (Ocoee River Gorge), `US-25W` (Old Jellico Mountain)
  - **Tennessee State (6):** `TN-32` (Cosby to Davenport Gap), `TN-66 / TN-31` (Clinch Mountain Double-Crossing), `TN-143` (Roan Mountain to Carvers Gap), `TN-68` (Coker Creek), `TN-133` (Backbone Rock), `TN-339` (Jones Cove Road)
  - **Local / County (3):** `Mullins Cove & Suck Creek Gorge`, `Old W Road` (Signal Mountain switchbacks), `Happy Valley Road` (Blount County)
- **Google Maps Terrain Mode Integration** — Every route card, telemetry inspector, and regional scouting sector launches Google Maps locked into topographic relief using `/data=!5m1!1e4`, paired with official multi-stop Directions URLs (`api=1`).
- **Elevation & Curvature Charts** — High-DPI `<canvas>` profile plots color-coded for tight technical vs. sweeping segments.
- **Terrain Mode Scouting Clinic & 4 Curated Day Loops** — Learn to read escarpments, water gaps, perpendicular ridge crossings, and forest dead-ends, or load a ready-made loop into the `localStorage`-backed **Trip Loop Builder** with clipboard copy and print-friendly roadbook styling.

## Site Files

- `index.html` — Semantic page layout and inline SVG favicon
- `styles.css` — Responsive design system and `@media print` roadbook styles
- `data.js` — Route metadata, coordinates, elevation/curvature arrays, loops, and scouting sectors
- `app.js` — Interactive SVG atlas, canvas telemetry charts, filtering/sorting, and Trip Builder logic
- `assets/hero-ridge.png` — Editorial Appalachian ridge road hero artwork
- `.nojekyll` — Disables Jekyll processing so GitHub Pages serves static files directly

## Local Preview

This is a zero-build static site. Serve the repository root with any static HTTP server, for example:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000` in your browser.