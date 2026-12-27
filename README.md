# Ridge & Switchback (`rands`)

**East Tennessee & Surrounding Southern Appalachians** — a static regional travel-planning and marketing website built for drivers and motorcyclists who want to go beyond Tail of the Dragon, Devil's Triangle, Cherohala Skyway, and Back of the Dragon.

Configured for **Cloudflare Workers Static Assets** via `wrangler.jsonc` (serving `./public` directly from Cloudflare's edge with no Worker script required).

## Route Curation Guardrails

- **100% Paved Asphalt** — zero dirt tracks, unpaved lanes, or gravel spurs (unpaved Forest Service spurs like Wayah Bald FR-69 and Whitetop FR-89 are excluded).
- **No Dead-Ends** — every route connects paved highways end-to-end or closes a full paved loop (dead-end summit spurs like Kuwohi/Clingmans Dome, Mt Mitchell, and Brasstown Bald are excluded).
- **Live-Verified Google Maps Terrain Links** — all 33 route links (and pass corridors) were validated live in Terrain Mode (`?basemap=terrain` + `/data=!4m2!4m1!3e0!5m1!1e4`). Notably, `TN-30` runs continuously west past Spencer to its official `US-70S & TN-30` western terminus (`Dayton, TN` → `Pikeville, TN` → `US-70S & TN-30, McMinnville, TN`, 57.6 mi / 1 hr 22 min, zero Sparta St jog), `TN-66 / TN-31` includes a `TN-66 & Cedar Valley Rd, Rogersville, TN` waypoint so Google Maps routes strictly up `TN-66 N` over Clinch Mountain and back via `TN-31 S` (44.0 mi / 1 hr 14 min) instead of shortcutting on `US-11W`, `TN-107 / NC-226` routes via `Red Hill, NC` (`Unicoi, TN` → `Red Hill, NC` → `Bakersville, NC`, 26.4 mi / 43 min) to avoid duplicate-geocoding `Buladean` or cutting across `Fork Mountain Rd`, `TN-352 / NC-212 / NC-208` continues down `NC-208` to `Hurricane, NC` (23.8 mi / 36 min, open post-Helene), `TN-8 / LOCAL` starts at the upper `TN-8 & TN-111` plateau split (`TN-8 & TN-111, Spencer, TN`) and pins `8129 Henson Gap Rd` to climb the actual Henson Gap switchbacks to `Dayton Pike & Depot St, Soddy-Daisy, TN` (34.7 mi / 49 min), `TN-315 / TN-30` follows `Tellico-Reliance Rd` straight from `TN-39 & TN-315, Tellico Plains, TN` through Reliance to `Ocoee Dam No. 1` (28.9 mi / 44 min), `GA-60 / US-19` runs `Morganton, GA` → `Woody Gap, Suches, GA` → `Trahlyta's Grave, Dahlonega, GA` → `Blairsville, GA` (60.2 mi / 1 hr 40 min, zero U-turns, pinning Stonepile Gap roundabout directly), `US-41 / TN-50 / TN-56` routes via `Pelham, TN` to bypass `I-24`, `TN-285 / TN-30` pins `US-70S & TN-285, Doyle, TN` and `TN-285 & TN-301, Pikeville, TN` to stay on `TN-285` through Bledsoe State Forest, and `US-221` pins `Asutsi Trail Parking Area` to stay strictly on the historic Yonahlossee Trail beneath Linn Cove Viaduct.

## What's Inside

- **Interactive 5-State Topographic Atlas (`TN · NC · VA · KY · GA`)** — Projected SVG map (`lat 34.62..37.22`, `lng -86.05..-81.20`) with toggleable **Terrain Relief** contours, 10 **Famous Benchmarks** comparison overlays (`Tail of the Dragon`, `Devil's Triangle`, `The Snake`, `Cherohala Skyway`, `Back of the Dragon`, `The Rattler`, `The Diamondback`, `The Devil's Whip` [`NC-80`], `Moonshiner 28`, `Six Gap / Suches Loop`), and 15 **High-Elevation Paved Gaps** (`▲` markers).
- **33 Verified Unbranded Corridors**:
  - **Federal / U.S. (7):** `US-19W` (Spivey Mountain Corridor to Burnsville, TN/NC), `US-64` (Ocoee River Gorge, TN), `US-25W` (Old Jellico Mountain, TN), `US-58` (Mount Rogers High-Country Byway, VA), `US-276` (Pisgah Forest & Wagon Road Gap, NC), `US-321` (Watauga Lake & Elk River Gorge, TN/NC — reopened Dec 2025 post-Helene), `US-221` (Yonahlossee Trail — Grandfather Mountain, NC)
  - **State Route (20):** `TN-30` (Walden's Ridge, Dry Fork Gulf & Spencer Mountain — Dayton to US-70S near McMinnville), `TN-315 / TN-30` (Tellico-Reliance Rd & Hiwassee Gorge to Lake Ocoee), `TN-66 / TN-31` (Clinch Mountain Double-Crossing), `TN-61 / TN-131` (Big Ridge & Copper Ridge Corridor), `TN-63` (Forge Ridge & Newman's Ridge), `TN-91` (Stoney Creek & Cross Mountain), `TN-143 / NC-261` (Roan Mountain, Carvers Gap & Bakersville, TN/NC), `TN-68` (Coker Creek), `TN-133 / VA-716` (Shady Valley, Backbone Rock & Damascus, TN/VA), `TN-339` (Jones Cove Road), `NC-215` (Beech Gap, NC), `KY-160 / VA-160` (Black Mountain Crest Crossing, KY/VA), `GA-348` (Richard B. Russell Hwy & Hogpen Gap, GA), `GA-60 / US-19` (Suches, Woody Gap & Neel Gap Horseshoe, GA), `TN-107 / NC-226` (Iron Mountain Gap Border Climb, TN/NC), `TN-352 / NC-212 / NC-208` (Devil Fork Gap & Shelton Laurel to Hurricane, TN/NC), `US-41 / TN-50 / TN-56` (Monteagle, Pelham & Beersheba Springs, TN), `TN-52 / TN-85` (Alpine, Wilder & Upper Cumberland Escarpment, TN), `TN-285 / TN-30` (Cane Creek, Spencer Rim & Bledsoe Forest, TN), `TN-70 / VA-70` (Trail of the Lonesome Pine & Kyles Ford, TN/VA)
  - **Local / County (6):** `Mullins Cove & Suck Creek Gorge` (TN), `Mountain Rd & Montlake Rd Loop` (Soddy-Daisy, TN), `TN-8, Henson Gap & Hotwater Rd` (Cagle Plateau → Sequatchie → Soddy-Daisy, TN), `Happy Valley Road` (Blount County, TN), `English Mountain Overpass / Alpine Dr` (Sevier/Cocke, TN), `SR-1310 Wayah Road` (Nantahala Lake, NC)
- **15 Filterable High-Elevation Paved Through-Gaps (`All Passes` / `TN Border Passes` / `Regional High Passes`)** — Covering every one of the 5 states' highest paved through-passes, with both Beech Gaps explicitly distinguished and a guardrail callout noting excluded 5-state dead-end/gravel high-point spurs (*Mount Mitchell `NC-128`*, *Kuwohi Rd*, *Whitetop `FR-89` [gravel]*, *Brasstown Bald `GA-180 Spur`*, *Black Mountain Ridge Rd*):
  - **7 TN–NC Border Passes:** `Carvers Gap` (5,512 ft), `Cherohala State Line (Beech Gap / Santeetlah)` (4,490 → 5,390 ft), `Newfound Gap` (5,046 ft), `Iron Mountain Gap` (3,723 ft), `Indian Grave Gap` (3,350 ft), `Spivey Gap` (3,261 ft), `Devil Fork Gap` (3,107 ft)
  - **8 Regional High Passes:** `Richland Balsam` (6,053 ft, NC), `Beech Gap (Pisgah / NC-215)` (5,340 ft, NC), `Wagon Road Gap` (4,535 ft, NC), `Elk Garden Gap` (4,434 ft, VA-600), `Soco Gap` (4,337 ft, NC), `Black Mountain Pass` (3,644 ft, KY-160 / VA-160), `Hogpen Gap` (3,461 ft, GA), `Woody Gap` (3,164 ft, GA-60)
- **Google Maps Terrain Mode Integration** — Every route button highlights the driving corridor and overrides sticky Satellite defaults using `?basemap=terrain` + `/data=!4m2!4m1!3e0!5m1!1e4`. Regional scouting sectors use official Maps URLs `api=1` (`basemap=terrain`), and turn-by-turn/multi-stop links use `api=1` Directions URLs.
- **Elevation & Curvature Charts** — High-DPI `<canvas>` profile plots color-coded for tight technical vs. sweeping segments.
- **Driver's Score (0–100) Default Ranking** — Direction-symmetric composite score computed live across all 33 routes (`Twist & Curvature Density 45% · Solitude / Low Traffic 25% · Two-Way Vertical 20% · Flow / Run Length 10%`), displayed with global rank (`#1`–`#33`) on every directory card and a 4-factor breakdown inside the Route Inspector.
- **Terrain Mode Scouting Clinic & 10 Curated Day Loops** — Nine regional scouting sectors across 5 states plus ready-made day loops loaded into the `localStorage`-backed **Trip Loop Builder** with clipboard copy and print-friendly roadbook styling.

## Repository Structure

- `wrangler.jsonc` — Cloudflare Workers Static Assets config (`assets.directory: "./public"`)
- `public/index.html` — Semantic page layout, High-Elevation Gaps section with filter bar & guardrail callout, and inline SVG favicon
- `public/styles.css` — Responsive design system and `@media print` roadbook styles
- `public/data.js` — 5-state route metadata (33 routes), 10 benchmarks, 15 high-elevation gaps, 10 loops, and 9 scouting sectors
- `public/app.js` — Interactive SVG atlas, Driver's Score engine, canvas telemetry charts, filtering/sorting, and Trip Builder logic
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