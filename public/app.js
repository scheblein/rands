/* ==========================================================================
   Ridge & Switchback — Interactive Atlas, Directory & Trip Builder Logic
   ========================================================================== */
(function () {
  "use strict";

  const DATA = window.EAST_TN_DATA;
  if (!DATA) return;

  const STORAGE_KEY = "ridge_switchback_trip_v1";

  const CLASS_COLOR = {
    federal: "#264653",
    state: "#204538",
    local: "#C1621F"
  };

  const SVG_NS = "http://www.w3.org/2000/svg";
  const VIEW_W = 880;
  const VIEW_H = 520;
  const PAD_X = 36;
  const PAD_Y = 28;
  const COS_LAT = Math.cos((35.8 * Math.PI) / 180);

  const state = {
    selectedRoadId: DATA.roads[3].id, // TN-30 Walden's Ridge & Dry Fork Gulf default discovery
    showTerrain: true,
    showBenchmarks: false,
    atlasClass: "all",
    activeMatcher: "dragon",
    search: "",
    filterClass: "all",
    filterRegion: "all",
    filterVibe: "all",
    sortBy: "elevGain",
    tripIds: loadTripIds()
  };

  // ---------- Safe Persistence ----------
  function loadTripIds() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((id) => DATA.roads.some((r) => r.id === id));
    } catch {
      return [];
    }
  }

  function saveTripIds() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tripIds));
    } catch {
      // Ignore storage errors in sandboxed contexts
    }
  }

  // ---------- Geographic Projection ----------
  function createProjector() {
    const { minLat, maxLat, minLng, maxLng } = DATA.bounds;
    const xSpan = (maxLng - minLng) * COS_LAT;
    const ySpan = maxLat - minLat;
    const innerW = VIEW_W - PAD_X * 2;
    const innerH = VIEW_H - PAD_Y * 2;
    const scale = Math.min(innerW / xSpan, innerH / ySpan);
    const offsetX = (VIEW_W - xSpan * scale) / 2;
    const offsetY = (VIEW_H - ySpan * scale) / 2;

    return function project(lat, lng) {
      const x = offsetX + (lng - minLng) * COS_LAT * scale;
      const y = offsetY + (maxLat - lat) * scale;
      return [Number(x.toFixed(1)), Number(y.toFixed(1))];
    };
  }

  const project = createProjector();

  function pointsToPath(coords) {
    if (!coords || coords.length === 0) return "";
    return coords
      .map(([lat, lng], i) => {
        const [x, y] = project(lat, lng);
        return `${i === 0 ? "M" : "L"}${x},${y}`;
      })
      .join(" ");
  }

  // ---------- Google Maps URL Builders ----------
  function buildTerrainUrl(lat, lng, zoom) {
    return `https://www.google.com/maps/@?api=1&map_action=map&center=${lat.toFixed(4)}%2C${lng.toFixed(4)}&zoom=${zoom}&basemap=terrain`;
  }

  function buildRouteTerrainUrl(road) {
    const stops = [road.originQuery];
    if (road.waypointsQuery) {
      road.waypointsQuery
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((w) => stops.push(w));
    }
    stops.push(road.destinationQuery);
    const path = stops
      .map((s) => encodeURIComponent(s).replace(/%20/g, "+"))
      .join("/");
    return `https://www.google.com/maps/dir/${path}/data=!4m2!4m1!3e0!5m1!1e4?basemap=terrain`;
  }

  function buildDirectionsUrl(road) {
    const params = new URLSearchParams({
      api: "1",
      origin: road.originQuery,
      destination: road.destinationQuery,
      travelmode: "driving"
    });
    if (road.waypointsQuery) {
      params.set("waypoints", road.waypointsQuery);
    }
    return `https://www.google.com/maps/dir/?${params.toString()}`;
  }

  function buildMultiStopDirectionsUrl(roads) {
    if (!roads.length) return "#";
    if (roads.length === 1) return buildDirectionsUrl(roads[0]);
    const origin = roads[0].originQuery;
    const destination = roads[roads.length - 1].destinationQuery;
    const midWaypoints = [];
    const pushWaypoints = (wq) => {
      if (!wq) return;
      wq.split("|")
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((w) => midWaypoints.push(w));
    };
    roads.forEach((r, idx) => {
      if (idx === 0) {
        pushWaypoints(r.waypointsQuery);
        midWaypoints.push(r.destinationQuery);
      } else if (idx === roads.length - 1) {
        midWaypoints.push(r.originQuery);
        pushWaypoints(r.waypointsQuery);
      } else {
        midWaypoints.push(r.originQuery);
        pushWaypoints(r.waypointsQuery);
        midWaypoints.push(r.destinationQuery);
      }
    });
    const deduped = midWaypoints.filter((w, i, arr) => i === 0 || w !== arr[i - 1]).slice(0, 9);
    const params = new URLSearchParams({
      api: "1",
      origin,
      destination,
      travelmode: "driving"
    });
    if (deduped.length) {
      params.set("waypoints", deduped.join("|"));
    }
    return `https://www.google.com/maps/dir/?${params.toString()}`;
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    children.forEach((c) => node.appendChild(c));
    return node;
  }

  function getRoad(id) {
    return DATA.roads.find((r) => r.id === id) || DATA.roads[0];
  }

  function shieldClass(roadClass) {
    if (roadClass === "federal") return "shield shield-federal";
    if (roadClass === "local") return "shield shield-local";
    return "shield shield-state";
  }

  function formatTwist(rating) {
    return "●".repeat(rating) + "○".repeat(5 - rating);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ---------- Render Skip-the-Crowds Matcher ----------
  function renderMatcher() {
    const tabsEl = document.getElementById("matcher-tabs");
    const panelEl = document.getElementById("matcher-panel");
    tabsEl.innerHTML = "";

    DATA.matchers.forEach((m) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "matcher-tab";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(m.key === state.activeMatcher));
      btn.textContent = m.label;
      btn.addEventListener("click", () => {
        state.activeMatcher = m.key;
        renderMatcher();
        renderDirectory();
      });
      tabsEl.appendChild(btn);
    });

    const active = DATA.matchers.find((m) => m.key === state.activeMatcher) || DATA.matchers[0];
    const buttonsHtml = active.roadIds
      .map((id) => {
        const r = getRoad(id);
        return `
          <button type="button" class="matcher-road-btn" data-jump-road="${r.id}">
            <span class="${shieldClass(r.roadClass)}">${escapeHtml(r.code)}</span>
            <span>${escapeHtml(r.name)}</span>
          </button>`;
      })
      .join("");

    panelEl.innerHTML = `
      <div>
        <p class="matcher-benchmark">Replacing: ${escapeHtml(active.benchmarkName)}</p>
        <p class="matcher-pitch">${escapeHtml(active.pitch)}</p>
      </div>
      <div class="matcher-pills">${buttonsHtml}</div>
    `;

    panelEl.querySelectorAll("[data-jump-road]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-jump-road");
        selectRoad(id, { scrollToAtlas: true });
      });
    });
  }

  // ---------- Render SVG Topographic Atlas ----------
  function renderAtlas() {
    const svg = document.getElementById("tn-atlas-svg");
    svg.innerHTML = "";

    const defs = el("defs");
    const bgGrad = el("linearGradient", { id: "topo-bg", x1: "0%", y1: "0%", x2: "100%", y2: "100%" });
    bgGrad.appendChild(el("stop", { offset: "0%", "stop-color": state.showTerrain ? "#DFDDD0" : "#F3F0E8" }));
    bgGrad.appendChild(el("stop", { offset: "100%", "stop-color": state.showTerrain ? "#D5D9CE" : "#ECE8DE" }));
    defs.appendChild(bgGrad);

    const drop = el("filter", { id: "pin-shadow", x: "-40%", y: "-40%", width: "180%", height: "180%" });
    drop.appendChild(el("feDropShadow", { dx: "0", dy: "1.5", stdDeviation: "2", "flood-color": "#1A2722", "flood-opacity": "0.35" }));
    defs.appendChild(drop);
    svg.appendChild(defs);

    // Base background
    svg.appendChild(el("rect", { x: 0, y: 0, width: VIEW_W, height: VIEW_H, fill: "url(#topo-bg)" }));

    // Subtle lat/lng graticule
    const gridG = el("g", { stroke: "rgba(26,39,34,0.08)", "stroke-width": "0.8", "stroke-dasharray": "3 5" });
    [35.0, 35.5, 36.0, 36.5].forEach((lat) => {
      const [x1, y1] = project(lat, DATA.bounds.minLng);
      const [x2, y2] = project(lat, DATA.bounds.maxLng);
      gridG.appendChild(el("line", { x1, y1, x2, y2 }));
      const lbl = el("text", { x: 10, y: y1 - 4, fill: "#66756F", "font-size": "10", "font-family": "JetBrains Mono, monospace" });
      lbl.textContent = `${lat.toFixed(1)}°N`;
      svg.appendChild(lbl);
    });
    [-85.0, -84.0, -83.0, -82.0].forEach((lng) => {
      const [x1, y1] = project(DATA.bounds.minLat, lng);
      const [x2, y2] = project(DATA.bounds.maxLat, lng);
      gridG.appendChild(el("line", { x1, y1, x2, y2 }));
      const lbl = el("text", { x: x1 + 4, y: VIEW_H - 10, fill: "#66756F", "font-size": "10", "font-family": "JetBrains Mono, monospace" });
      lbl.textContent = `${Math.abs(lng).toFixed(0)}°W`;
      svg.appendChild(lbl);
    });
    svg.appendChild(gridG);

    // Approximate Greater East TN border corridor (VA/KY north, NC/GA south-east)
    const stateLines = [
      // TN/VA-KY northern border line (~36.59 lat)
      [[36.59, -85.65], [36.595, -84.2], [36.595, -83.1], [36.60, -81.65]],
      // TN/NC crest border sweeping down the Appalachians
      [[36.60, -81.65], [36.36, -81.82], [36.12, -82.08], [36.02, -82.38], [35.93, -82.85], [35.76, -83.10], [35.58, -83.52], [35.46, -83.94], [35.22, -84.05], [35.00, -84.32]],
      // TN/GA southern border line (~34.99 lat)
      [[34.99, -85.65], [34.99, -84.32]]
    ];
    const borderG = el("g", { fill: "none", stroke: "#8C8472", "stroke-width": "1.6", "stroke-dasharray": "7 5", opacity: "0.75" });
    stateLines.forEach((line) => borderG.appendChild(el("path", { d: pointsToPath(line) })));
    svg.appendChild(borderG);

    // Simulated Topographic Relief & Contours Layer
    if (state.showTerrain) {
      const terrainG = el("g", { id: "terrain-relief-layer" });

      // 1) Cumberland Plateau / Walden's Ridge escarpment (west)
      const cumberlandOuter = [
        [36.62, -85.30], [36.58, -84.15], [36.35, -84.25], [36.05, -84.50],
        [35.65, -84.88], [35.20, -85.20], [34.96, -85.46], [34.96, -85.64], [36.62, -85.64]
      ];
      terrainG.appendChild(el("path", { d: pointsToPath(cumberlandOuter) + " Z", fill: "#C8CEB8", opacity: "0.52", stroke: "#99A684", "stroke-width": "1" }));

      const cumberlandHigh = [
        [36.55, -84.55], [36.44, -84.18], [36.14, -84.42], [35.72, -84.82],
        [35.28, -85.22], [35.10, -85.42], [35.20, -85.56], [35.95, -85.15], [36.50, -84.78]
      ];
      terrainG.appendChild(el("path", { d: pointsToPath(cumberlandHigh) + " Z", fill: "#B3BE9D", opacity: "0.48", stroke: "#889673", "stroke-width": "0.9" }));

      // 2) Ridge & Valley diagonal Clinch Mountain spine
      const clinchBand = [
        [36.60, -82.82], [36.44, -83.14], [36.24, -83.52], [36.05, -83.82],
        [36.11, -83.88], [36.32, -83.56], [36.52, -83.17], [36.62, -82.92]
      ];
      terrainG.appendChild(el("path", { d: pointsToPath(clinchBand) + " Z", fill: "#B6C19F", opacity: "0.62", stroke: "#7C8B69", "stroke-width": "1" }));

      const powellBand = [
        [36.62, -83.25], [36.48, -83.58], [36.31, -83.88], [36.35, -83.93],
        [36.52, -83.64], [36.64, -83.34]
      ];
      terrainG.appendChild(el("path", { d: pointsToPath(powellBand) + " Z", fill: "#C4CCAE", opacity: "0.52", stroke: "#8D9B78", "stroke-width": "0.8" }));

      // 3) Blue Ridge / Unicoi / Smokies highland mass (east)
      const blueRidgeOuter = [
        [36.62, -81.62], [36.62, -82.18], [36.32, -82.38], [36.00, -82.92],
        [35.80, -83.40], [35.58, -84.08], [35.24, -84.48], [34.96, -84.66],
        [34.96, -81.62]
      ];
      terrainG.appendChild(el("path", { d: pointsToPath(blueRidgeOuter) + " Z", fill: "#B8C6A7", opacity: "0.62", stroke: "#829472", "stroke-width": "1" }));

      const blueRidgeMid = [
        [36.58, -81.64], [36.50, -81.98], [36.18, -82.18], [36.00, -82.58],
        [35.82, -83.14], [35.58, -83.72], [35.30, -84.18], [35.04, -84.46],
        [34.96, -81.64]
      ];
      terrainG.appendChild(el("path", { d: pointsToPath(blueRidgeMid) + " Z", fill: "#9FB28D", opacity: "0.52", stroke: "#708460", "stroke-width": "0.9" }));

      const blueRidgeHigh = [
        [36.22, -81.95], [36.10, -82.12], [35.85, -82.85], [35.64, -83.42],
        [35.42, -83.92], [35.18, -84.12], [35.15, -81.75], [36.16, -81.72]
      ];
      terrainG.appendChild(el("path", { d: pointsToPath(blueRidgeHigh) + " Z", fill: "#8C9F7D", opacity: "0.42", stroke: "#5F7252", "stroke-width": "0.85" }));

      // Extra alpine contour caps (Roan & Smokies)
      const roanCap = [
        [36.17, -82.06], [36.11, -82.16], [36.05, -82.06], [36.12, -81.96]
      ];
      terrainG.appendChild(el("path", { d: pointsToPath(roanCap) + " Z", fill: "#A98F73", opacity: "0.45", stroke: "#7D644B", "stroke-width": "0.9" }));

      const smokiesCap = [
        [35.72, -83.32], [35.62, -83.62], [35.53, -83.52], [35.60, -83.22]
      ];
      terrainG.appendChild(el("path", { d: pointsToPath(smokiesCap) + " Z", fill: "#A98F73", opacity: "0.42", stroke: "#7D644B", "stroke-width": "0.9" }));

      // Ridge labels
      const ridgeLabels = [
        { lat: 36.28, lng: -84.95, text: "CUMBERLAND PLATEAU", rot: -32 },
        { lat: 36.26, lng: -83.54, text: "CLINCH MOUNTAIN", rot: -32 },
        { lat: 35.64, lng: -83.44, text: "GREAT SMOKY MTNS", rot: -20 },
        { lat: 35.34, lng: -84.12, text: "UNICOI / CHEROKEE", rot: -28 }
      ];
      ridgeLabels.forEach((rl) => {
        const [x, y] = project(rl.lat, rl.lng);
        const t = el("text", {
          x, y,
          fill: "rgba(38,54,44,0.52)",
          "font-size": "9.5",
          "font-weight": "700",
          "letter-spacing": "1.6",
          "font-family": "JetBrains Mono, monospace",
          "text-anchor": "middle",
          transform: `rotate(${rl.rot} ${x} ${y})`
        });
        t.textContent = rl.text;
        terrainG.appendChild(t);
      });

      svg.appendChild(terrainG);
    }

    // Major River Traces
    const rivers = [
      // Tennessee River corridor
      [[35.96, -83.92], [35.84, -84.12], [35.73, -84.35], [35.56, -84.62], [35.32, -84.88], [35.12, -85.15], [35.06, -85.32], [35.12, -85.47], [35.02, -85.56]],
      // French Broad River
      [[35.96, -83.92], [35.98, -83.55], [35.97, -83.20], [35.91, -82.92]],
      // Clinch River
      [[36.58, -83.05], [36.48, -83.35], [36.28, -83.78], [36.18, -84.08], [35.95, -84.35]],
      // Ocoee River
      [[35.12, -84.72], [35.09, -84.58], [35.07, -84.45], [35.01, -84.36]]
    ];
    const riverG = el("g", { fill: "none", stroke: state.showTerrain ? "#5D8CA4" : "#8FB3C4", "stroke-width": "2.2", "stroke-linecap": "round", opacity: "0.7" });
    rivers.forEach((rv) => riverG.appendChild(el("path", { d: pointsToPath(rv) })));
    svg.appendChild(riverG);

    // Subtle State Names
    const stateTags = [
      { lat: 36.64, lng: -84.85, t: "KY" },
      { lat: 36.64, lng: -82.65, t: "VA" },
      { lat: 35.42, lng: -82.62, t: "NC" },
      { lat: 34.95, lng: -84.95, t: "GA" }
    ];
    stateTags.forEach((s) => {
      const [x, y] = project(s.lat, s.lng);
      const t = el("text", { x, y, fill: "#7A7363", "font-size": "11", "font-weight": "700", "font-family": "JetBrains Mono, monospace" });
      t.textContent = s.t;
      svg.appendChild(t);
    });

    // City Reference Dots & Labels
    const cities = [
      { name: "Chattanooga", lat: 35.045, lng: -85.309, dx: 8, dy: 12 },
      { name: "Knoxville", lat: 35.961, lng: -83.921, dx: 8, dy: 3 },
      { name: "Johnson City", lat: 36.313, lng: -82.353, dx: -8, dy: 14, anchor: "end" },
      { name: "Bristol", lat: 36.595, lng: -82.189, dx: -7, dy: -6, anchor: "end" },
      { name: "Rogersville", lat: 36.408, lng: -83.005, dx: 4, dy: 19, anchor: "middle" },
      { name: "Tellico Plains", lat: 35.362, lng: -84.294, dx: -8, dy: -7, anchor: "end" },
      { name: "Sevierville", lat: 35.868, lng: -83.562, dx: -8, dy: 12, anchor: "end" }
    ];
    const cityG = el("g");
    cities.forEach((c) => {
      const [x, y] = project(c.lat, c.lng);
      cityG.appendChild(el("circle", { cx: x, cy: y, r: 2.8, fill: "#1A2722", opacity: "0.7" }));
      const lbl = el("text", {
        x: x + c.dx, y: y + c.dy,
        fill: "#2A3A33",
        "font-size": "10.5",
        "font-weight": "600",
        "font-family": "Plus Jakarta Sans, sans-serif",
        "text-anchor": c.anchor || "start",
        style: "paint-order: stroke; stroke: rgba(245,242,235,0.88); stroke-width: 3px;"
      });
      lbl.textContent = c.name;
      cityG.appendChild(lbl);
    });
    svg.appendChild(cityG);

    // Optional Famous Branded Benchmarks Layer
    const legendBench = document.getElementById("legend-benchmark");
    legendBench.hidden = !state.showBenchmarks;
    if (state.showBenchmarks) {
      const benchG = el("g", { id: "benchmark-layer" });
      const benchLabelOffsets = {
        "bench-dragon": { dx: 0, dy: 20, anchor: "middle" },
        "bench-triangle": { dx: 0, dy: -11, anchor: "middle" },
        "bench-snake": { dx: -8, dy: 20, anchor: "end" }
      };
      DATA.benchmarks.forEach((b) => {
        benchG.appendChild(el("path", {
          d: pointsToPath(b.mapPath),
          fill: "none",
          stroke: "#8B2635",
          "stroke-width": "3",
          "stroke-dasharray": "5 4",
          "stroke-linecap": "round"
        }));
        const [bx, by] = project(b.center.lat, b.center.lng);
        benchG.appendChild(el("rect", {
          x: bx - 5, y: by - 5, width: 10, height: 10, rx: 2,
          fill: "#FCFBF8", stroke: "#8B2635", "stroke-width": "2"
        }));
        const off = benchLabelOffsets[b.id] || { dx: 0, dy: -10, anchor: "middle" };
        const lbl = el("text", {
          x: bx + off.dx, y: by + off.dy,
          fill: "#8B2635",
          "font-size": "10",
          "font-weight": "700",
          "font-family": "JetBrains Mono, monospace",
          "text-anchor": off.anchor,
          style: "paint-order: stroke; stroke: rgba(252,251,248,0.92); stroke-width: 3px;"
        });
        lbl.textContent = b.name;
        benchG.appendChild(lbl);
      });
      svg.appendChild(benchG);
    }

    // Road Corridors & Interactive Markers
    const pinNudge = {
      "local-mullins-cove": [-5, 2],
      "local-w-road": [5, -4]
    };
    const routesG = el("g", { id: "routes-layer" });
    DATA.roads.forEach((r) => {
      const visible = state.atlasClass === "all" || r.roadClass === state.atlasClass;
      const isSelected = r.id === state.selectedRoadId;
      const color = CLASS_COLOR[r.roadClass];
      const opacity = visible ? (isSelected ? 1 : 0.85) : 0.14;

      // Wide halo when selected
      if (isSelected && visible) {
        routesG.appendChild(el("path", {
          d: pointsToPath(r.mapPath),
          fill: "none",
          stroke: "#FCFBF8",
          "stroke-width": "8",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          opacity: "0.9"
        }));
      }

      const pathNode = el("path", {
        d: pointsToPath(r.mapPath),
        class: "map-route-path",
        stroke: color,
        "stroke-width": isSelected ? "5" : "3.2",
        opacity: String(opacity),
        "data-road-id": r.id
      });
      pathNode.addEventListener("click", () => selectRoad(r.id, { openMobileSheet: true }));
      routesG.appendChild(pathNode);

      // Marker circle positioned at route center (tiny visual separation where pins sit close)
      const [rawCx, rawCy] = project(r.center.lat, r.center.lng);
      const [nx, ny] = pinNudge[r.id] || [0, 0];
      const cx = rawCx + nx;
      const cy = rawCy + ny;
      const markerG = el("g", {
        class: `map-marker ${isSelected ? "selected" : ""}`,
        opacity: String(visible ? 1 : 0.18),
        tabindex: visible ? "0" : "-1",
        role: "button",
        "aria-label": `${r.code} ${r.name} — click to inspect`,
        filter: "url(#pin-shadow)",
        "data-marker-id": r.id
      });
      markerG.appendChild(el("circle", {
        cx, cy,
        r: isSelected ? "13.5" : "10.5",
        fill: isSelected ? "#C1621F" : color,
        stroke: "#FCFBF8",
        "stroke-width": isSelected ? "2.6" : "2"
      }));
      const num = el("text", {
        x: cx, y: cy + 3.8,
        fill: "#FCFBF8",
        "font-size": "10.5",
        "font-weight": "700",
        "font-family": "JetBrains Mono, monospace",
        "text-anchor": "middle"
      });
      num.textContent = String(r.index);
      markerG.appendChild(num);

      markerG.addEventListener("click", () => selectRoad(r.id, { openMobileSheet: true }));
      markerG.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectRoad(r.id, { openMobileSheet: true });
        }
      });

      routesG.appendChild(markerG);
    });
    svg.appendChild(routesG);
  }

  // ---------- Render Route Inspector HTML ----------
  function buildInspectorHtml(road, canvasId) {
    const inTrip = state.tripIds.includes(road.id);
    const terrainUrl = buildRouteTerrainUrl(road);
    const dirUrl = buildDirectionsUrl(road);
    const pitStopsHtml = road.pitStops.map((s) => `<li>${escapeHtml(s)}</li>`).join("");

    return `
      <div class="inspector-top">
        <span class="${shieldClass(road.roadClass)}">${escapeHtml(road.code)} · ${escapeHtml(road.roadClassLabel)}</span>
        <span class="inspector-region">${escapeHtml(road.counties)}</span>
      </div>
      <h3 class="inspector-name">${escapeHtml(road.name)}</h3>
      <p class="inspector-endpoints">${escapeHtml(road.endpoints)}</p>
      <div class="surface-pill">✓ ${escapeHtml(road.surface || "100% Paved")} · ${escapeHtml(road.routeType || "Continuous Through-Road")}</div>

      <div class="stats-strip">
        <div class="stat-cell"><span>Distance / Time</span><strong>${road.distanceMiles} mi · ${road.driveMinutes}m</strong></div>
        <div class="stat-cell"><span>Elevation Gain</span><strong>+${road.elevGainFt.toLocaleString()} ft</strong></div>
        <div class="stat-cell"><span>Peak / Min</span><strong>${road.elevMaxFt.toLocaleString()} / ${road.elevMinFt.toLocaleString()} ft</strong></div>
        <div class="stat-cell"><span>Crowd Profile</span><strong>${escapeHtml(road.crowdLevel)}</strong></div>
      </div>

      <div class="chart-block">
        <div class="chart-header">
          <span>Elevation &amp; Technical Curvature Profile</span>
          <span>Twist: ${formatTwist(road.curveRating)}</span>
        </div>
        <canvas id="${canvasId}" class="chart-canvas" aria-label="Elevation and curvature intensity chart for ${escapeHtml(road.name)}"></canvas>
      </div>

      <div class="insight-box">
        <strong>Why Terrain Mode Loves It</strong>
        ${escapeHtml(road.terrainInsight)}
      </div>

      <p class="inspector-subhead">Local Pit Stops &amp; Landmarks</p>
      <ul class="pitstop-list">${pitStopsHtml}</ul>

      <div class="warning-box">
        <strong>Surface &amp; Safety Caution:</strong> ${escapeHtml(road.surfaceWarning)}
      </div>

      <div class="inspector-actions">
        <a class="btn btn-spruce" href="${terrainUrl}" target="_blank" rel="noopener noreferrer">Open in Google Maps (Terrain Mode) ↗</a>
        <div class="inspector-actions-row">
          <a class="btn btn-outline" href="${dirUrl}" target="_blank" rel="noopener noreferrer">Launch Directions ↗</a>
          <button type="button" class="btn ${inTrip ? "btn-outline" : "btn-primary"}" data-toggle-trip="${road.id}">
            ${inTrip ? "✓ In My Trip" : "+ Add to My Trip"}
          </button>
        </div>
      </div>
    `;
  }

  function renderInspector() {
    const road = getRoad(state.selectedRoadId);
    const panel = document.getElementById("inspector-panel");
    panel.innerHTML = buildInspectorHtml(road, "elev-canvas-desktop");
    bindTripButtons(panel);
    drawElevationCanvas(document.getElementById("elev-canvas-desktop"), road);
  }

  function drawElevationCanvas(canvas, road) {
    if (!canvas || !road) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(240, Math.round(rect.width || 300));
    const height = Math.max(108, Math.round(rect.height || 118));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    const pts = road.elevProfile;
    const curves = road.curvatureZones;
    const minE = Math.min(...pts) - 120;
    const maxE = Math.max(...pts) + 120;
    const padL = 38;
    const padR = 10;
    const padT = 12;
    const padB = 22;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const xOf = (i) => padL + (i / (pts.length - 1)) * plotW;
    const yOf = (val) => padT + (1 - (val - minE) / (maxE - minE)) * plotH;

    // Horizontal reference grid lines
    ctx.strokeStyle = "rgba(26, 39, 34, 0.12)";
    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = "#5F6F68";
    ctx.textAlign = "right";

    const midE = Math.round((minE + maxE) / 2 / 50) * 50;
    [Math.max(...pts), midE, Math.min(...pts)].forEach((val) => {
      const y = yOf(val);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(width - padR, y);
      ctx.stroke();
      ctx.fillText(`${Math.round(val)}`, padL - 5, y + 3);
    });

    // Draw curvature-colored area segments
    for (let i = 0; i < pts.length - 1; i++) {
      const x1 = xOf(i);
      const x2 = xOf(i + 1);
      const y1 = yOf(pts[i]);
      const y2 = yOf(pts[i + 1]);
      const intensity = (curves[i] + curves[i + 1]) / 2;

      const fillCol =
        intensity >= 0.85
          ? "rgba(193, 98, 31, 0.28)"
          : intensity >= 0.65
          ? "rgba(209, 134, 48, 0.22)"
          : "rgba(32, 69, 56, 0.16)";

      ctx.beginPath();
      ctx.moveTo(x1, height - padB);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2, height - padB);
      ctx.closePath();
      ctx.fillStyle = fillCol;
      ctx.fill();

      // Segment stroke
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = intensity >= 0.85 ? "#C1621F" : intensity >= 0.65 ? "#B87A1E" : "#204538";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    // Legend caption along bottom with distinct Tight (ochre) & Sweeping (spruce) swatches
    const midX = padL + plotW / 2;
    ctx.textAlign = "left";
    ctx.fillStyle = "#5F6F68";
    ctx.fillText("0 mi", padL, height - 6);
    ctx.fillStyle = "#C1621F";
    ctx.fillRect(midX - 58, height - 13, 7, 7);
    ctx.fillStyle = "#5F6F68";
    ctx.fillText("Tight", midX - 48, height - 6);
    ctx.fillStyle = "#204538";
    ctx.fillRect(midX - 2, height - 13, 7, 7);
    ctx.fillStyle = "#5F6F68";
    ctx.fillText("Sweeping", midX + 8, height - 6);
    ctx.textAlign = "right";
    ctx.fillStyle = "#5F6F68";
    ctx.fillText(`${road.distanceMiles} mi`, width - padR, height - 6);
  }

  // ---------- Mobile Detail Sheet ----------
  function openMobileDetail(road) {
    if (window.innerWidth > 960) return;
    const sheet = document.getElementById("mobile-detail-sheet");
    const backdrop = document.getElementById("mobile-detail-backdrop");
    const content = document.getElementById("mobile-detail-content");
    content.innerHTML = buildInspectorHtml(road, "elev-canvas-mobile");
    bindTripButtons(content);
    sheet.hidden = false;
    backdrop.hidden = false;
    requestAnimationFrame(() => {
      drawElevationCanvas(document.getElementById("elev-canvas-mobile"), road);
    });
  }

  function closeMobileDetail() {
    document.getElementById("mobile-detail-sheet").hidden = true;
    document.getElementById("mobile-detail-backdrop").hidden = true;
  }

  function selectRoad(id, opts = {}) {
    state.selectedRoadId = id;
    renderAtlas();
    renderInspector();
    renderDirectory();
    if (opts.openMobileSheet && window.innerWidth <= 960) {
      openMobileDetail(getRoad(id));
    }
    if (opts.scrollToAtlas) {
      document.getElementById("atlas").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  // ---------- Directory Rendering ----------
  function getFilteredRoads() {
    const q = state.search.trim().toLowerCase();
    const list = DATA.roads.filter((r) => {
      if (state.filterClass !== "all" && r.roadClass !== state.filterClass) return false;
      if (state.filterRegion !== "all" && r.region !== state.filterRegion) return false;
      if (state.filterVibe !== "all" && r.vibe !== state.filterVibe) return false;
      if (q) {
        const hay = `${r.code} ${r.name} ${r.counties} ${r.regionLabel} ${r.endpoints} ${r.tagline} ${r.vibe}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (state.sortBy === "curveRating") return b.curveRating - a.curveRating || b.elevGainFt - a.elevGainFt;
      if (state.sortBy === "distance") return b.distanceMiles - a.distanceMiles;
      if (state.sortBy === "quietest") return a.crowdScore - b.crowdScore || b.curveRating - a.curveRating;
      return b.elevGainFt - a.elevGainFt;
    });
    return list;
  }

  function renderDirectory() {
    const grid = document.getElementById("route-grid");
    const countEl = document.getElementById("directory-count");
    const roads = getFilteredRoads();
    const activeMatcherObj = DATA.matchers.find((m) => m.key === state.activeMatcher);
    countEl.textContent = `Showing ${roads.length} of ${DATA.roads.length} routes`;

    if (!roads.length) {
      grid.innerHTML = `<div class="empty-state">No East Tennessee routes match your filters. Try clearing your search or switching Road Class back to All.</div>`;
      return;
    }

    grid.innerHTML = roads
      .map((r) => {
        const inTrip = state.tripIds.includes(r.id);
        const terrainUrl = buildRouteTerrainUrl(r);
        const isMatched = activeMatcherObj && activeMatcherObj.roadIds.includes(r.id) && r.id === state.selectedRoadId;
        const modCrowd = r.crowdScore >= 4 ? "crowd-mod" : "";

        return `
          <article class="route-card ${isMatched ? "is-highlighted" : ""}">
            <div class="route-card-top">
              <span class="${shieldClass(r.roadClass)}">${escapeHtml(r.code)}</span>
              <span class="crowd-tag ${modCrowd}">${escapeHtml(r.crowdLevel)}</span>
            </div>
            <h3 class="route-card-title">${escapeHtml(r.name)}</h3>
            <p class="route-card-region">${escapeHtml(r.regionLabel)} · ${escapeHtml(r.counties)}</p>
            <div class="surface-pill">✓ ${escapeHtml(r.surface || "100% Paved")} · ${escapeHtml(r.routeType === "Full Paved Loop" ? "Full Loop" : "Through-Road")}</div>
            <p class="route-card-tagline">${escapeHtml(r.tagline)}</p>
            <div class="route-card-metrics">
              <span>${r.distanceMiles} mi</span>
              <span>+${r.elevGainFt.toLocaleString()} ft</span>
              <span class="twist-dots" aria-label="Twist rating ${r.curveRating} out of 5">${formatTwist(r.curveRating)}</span>
            </div>
            <div class="route-card-actions">
              <button type="button" class="card-btn" data-inspect-road="${r.id}">Inspect on Atlas</button>
              <a class="card-btn card-btn-terrain" href="${terrainUrl}" target="_blank" rel="noopener noreferrer">Terrain ↗</a>
              <button type="button" class="card-btn card-btn-trip ${inTrip ? "in-trip" : ""}" data-toggle-trip="${r.id}">${inTrip ? "✓ Trip" : "+ Trip"}</button>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-inspect-road]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-inspect-road");
        selectRoad(id, { scrollToAtlas: true, openMobileSheet: window.innerWidth <= 960 });
      });
    });

    bindTripButtons(grid);
  }

  // ---------- Render Terrain Mode Scouting Patterns & Regional Launchers ----------
  function patternDiagramSvg(id) {
    if (id === "stacked-escarpment") {
      return `<svg viewBox="0 0 260 110" aria-hidden="true">
        <rect width="260" height="110" fill="#E8E3D4"/>
        <path d="M0 95 Q130 85 260 92 L260 110 L0 110 Z" fill="#C7CEB5"/>
        <path d="M0 78 Q125 66 260 72" fill="none" stroke="#859272" stroke-width="1.4"/>
        <path d="M0 64 Q125 52 260 58" fill="none" stroke="#7A8664" stroke-width="1.4"/>
        <path d="M0 52 Q125 40 260 45" fill="none" stroke="#707354" stroke-width="1.4"/>
        <path d="M0 40 Q125 28 260 33" fill="none" stroke="#8A6D4F" stroke-width="1.5"/>
        <path d="M0 28 Q125 18 260 22" fill="none" stroke="#7D5E41" stroke-width="1.5"/>
        <path d="M22 96 L88 70 L176 74 L92 52 L176 50 L98 30 L215 16" fill="none" stroke="#C1621F" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    }
    if (id === "river-water-gaps") {
      return `<svg viewBox="0 0 260 110" aria-hidden="true">
        <rect width="260" height="110" fill="#E2E5D8"/>
        <path d="M0 0 L130 0 Q105 42 75 56 Q35 72 0 110 Z" fill="#B5C09F"/>
        <path d="M260 0 L185 0 Q150 40 120 65 Q90 88 70 110 L260 110 Z" fill="#AAB693"/>
        <path d="M0 100 Q55 60 112 58 Q165 55 215 12" fill="none" stroke="#538AA3" stroke-width="10" stroke-linecap="round" opacity="0.72"/>
        <path d="M4 90 Q58 50 112 48 Q162 45 208 8" fill="none" stroke="#C1621F" stroke-width="2.8" stroke-linecap="round"/>
      </svg>`;
    }
    if (id === "perpendicular-ridges") {
      return `<svg viewBox="0 0 260 110" aria-hidden="true">
        <rect width="260" height="110" fill="#E8E3D4"/>
        <path d="M-10 105 L190 -5 L235 -5 L35 115 Z" fill="#B5C09F" opacity="0.75"/>
        <path d="M10 110 L212 -5" fill="none" stroke="#758462" stroke-width="1.4"/>
        <path d="M26 112 L228 -3" fill="none" stroke="#856A4E" stroke-width="1.6"/>
        <path d="M40 115 L242 0" fill="none" stroke="#758462" stroke-width="1.4"/>
        <path d="M58 14 C82 32 108 38 112 54 C116 68 146 66 140 80 C134 94 172 90 198 102" fill="none" stroke="#204538" stroke-width="3.2" stroke-linecap="round"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 260 110" aria-hidden="true">
      <rect width="260" height="110" fill="#E0E4D6"/>
      <ellipse cx="130" cy="54" rx="74" ry="38" fill="#B3C09E" opacity="0.65"/>
      <ellipse cx="130" cy="54" rx="46" ry="22" fill="#9BAA86" opacity="0.62"/>
      <line x1="16" y1="60" x2="244" y2="54" stroke="#7A807A" stroke-width="4.5" stroke-linecap="round"/>
      <line x1="16" y1="60" x2="244" y2="54" stroke="#FCFBF8" stroke-width="1" stroke-dasharray="6 5"/>
      <path d="M22 59 C46 58 58 24 88 28 C118 32 114 82 146 84 C178 86 184 30 212 32 C226 33 230 51 238 54" fill="none" stroke="#204538" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="22" cy="59" r="4.5" fill="#C1621F" stroke="#FCFBF8" stroke-width="1.4"/>
      <circle cx="238" cy="54" r="4.5" fill="#C1621F" stroke="#FCFBF8" stroke-width="1.4"/>
    </svg>`;
  }

  function renderScouting() {
    const patternsGrid = document.getElementById("patterns-grid");
    patternsGrid.innerHTML = DATA.scoutingPatterns
      .map(
        (p) => `
          <article class="pattern-card">
            <div class="pattern-svg-wrap">${patternDiagramSvg(p.id)}</div>
            <h3>${escapeHtml(p.title)}</h3>
            <p class="pattern-signature">${escapeHtml(p.signature)}</p>
            <p>${escapeHtml(p.explanation)}</p>
          </article>
        `
      )
      .join("");

    const launcherGrid = document.getElementById("launcher-grid");
    launcherGrid.innerHTML = DATA.regionalScouts
      .map((s) => {
        const url = buildTerrainUrl(s.lat, s.lng, s.zoom);
        return `
          <a class="launcher-card" href="${url}" target="_blank" rel="noopener noreferrer">
            <span class="launcher-counties">${escapeHtml(s.counties)}</span>
            <span class="launcher-name">${escapeHtml(s.name)}</span>
            <p class="launcher-tip">${escapeHtml(s.tip)}</p>
            <span class="launcher-cta">Scout in Terrain Mode ↗</span>
          </a>
        `;
      })
      .join("");
  }

  // ---------- Render Curated Day Loops ----------
  function renderLoops() {
    const grid = document.getElementById("loops-grid");
    grid.innerHTML = DATA.loops
      .map((loop) => {
        const loopRoads = loop.roadIds.map((id) => getRoad(id));
        const loopUrl = buildMultiStopDirectionsUrl(loopRoads);
        const stopsHtml = loopRoads
          .map((r) => `<span class="loop-stop-chip">${escapeHtml(r.code)} · ${escapeHtml(r.name)}</span>`)
          .join("");
        return `
          <article class="loop-card">
            <div class="loop-meta-row">
              <span>${loop.distanceMiles} mi · ~${escapeHtml(loop.driveHours)}</span>
              <span>Basecamp: ${escapeHtml(loop.basecamp)}</span>
            </div>
            <h3>${escapeHtml(loop.title)}</h3>
            <p class="loop-subtitle">${escapeHtml(loop.subtitle)}</p>
            <div class="loop-stops">${stopsHtml}</div>
            <p class="loop-dining"><strong>Food &amp; Fuel Note:</strong> ${escapeHtml(loop.diningNote)}</p>
            <div class="loop-actions">
              <button type="button" class="btn btn-primary" data-load-loop="${loop.id}">Load into Trip Builder</button>
              <a class="btn btn-outline" href="${loopUrl}" target="_blank" rel="noopener noreferrer">Open Loop in Google Maps ↗</a>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-load-loop]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const loop = DATA.loops.find((l) => l.id === btn.getAttribute("data-load-loop"));
        if (!loop) return;
        state.tripIds = [...loop.roadIds];
        saveTripIds();
        syncTripUI();
        openTripDrawer();
      });
    });
  }

  // ---------- Render Seasons & Etiquette ----------
  function renderSeasonsAndEtiquette() {
    document.getElementById("season-grid").innerHTML = DATA.seasons
      .map(
        (s) => `
          <article class="season-card">
            <div class="season-card-head">
              <h3>${escapeHtml(s.season)}</h3>
              <span class="season-months">${escapeHtml(s.months)}</span>
            </div>
            <p class="season-highlight">${escapeHtml(s.highlight)}</p>
            <p>${escapeHtml(s.notes)}</p>
          </article>
        `
      )
      .join("");

    document.getElementById("etiquette-list").innerHTML = DATA.etiquette
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join("");
  }

  // ---------- Trip Builder Logic ----------
  function toggleTripRoad(id) {
    const idx = state.tripIds.indexOf(id);
    if (idx >= 0) {
      state.tripIds.splice(idx, 1);
    } else {
      state.tripIds.push(id);
    }
    saveTripIds();
    syncTripUI();
  }

  function bindTripButtons(root) {
    root.querySelectorAll("[data-toggle-trip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleTripRoad(btn.getAttribute("data-toggle-trip"));
      });
    });
  }

  function syncTripUI() {
    const count = state.tripIds.length;
    document.getElementById("header-trip-count").textContent = String(count);
    document.getElementById("bar-trip-count").textContent = String(count);

    const roads = state.tripIds.map((id) => getRoad(id));
    const totalMi = roads.reduce((sum, r) => sum + r.distanceMiles, 0);
    const totalMin = roads.reduce((sum, r) => sum + r.driveMinutes, 0);
    const peakFt = roads.length ? Math.max(...roads.map((r) => r.elevMaxFt)) : 0;

    const barSummary = document.getElementById("trip-bar-summary");
    if (!roads.length) {
      barSummary.textContent = "No routes selected yet — add roads from the atlas or load a curated day loop above.";
    } else {
      barSummary.textContent = `${roads.length} road${roads.length > 1 ? "s" : ""} staged · ${totalMi.toFixed(1).replace(/\.0$/, "")} corridor miles · ~${(totalMin / 60).toFixed(1)} hrs seat time · Peak ${peakFt.toLocaleString()} ft`;
    }

    // Drawer stats
    document.getElementById("drawer-stats").innerHTML = `
      <div class="drawer-stat"><span>Corridor Miles</span><strong>${totalMi.toFixed(1).replace(/\.0$/, "")} mi</strong></div>
      <div class="drawer-stat"><span>Seat Time</span><strong>${totalMin ? `${Math.floor(totalMin / 60)}h ${totalMin % 60}m` : "0m"}</strong></div>
      <div class="drawer-stat"><span>Peak Pass</span><strong>${peakFt ? `${peakFt.toLocaleString()} ft` : "—"}</strong></div>
    `;

    // Drawer list
    const listEl = document.getElementById("drawer-list");
    if (!roads.length) {
      listEl.innerHTML = `<div class="drawer-empty">Your roadbook is empty.<br/>Click <strong>+ Trip</strong> on any corridor or load one of the four curated day loops to assemble a custom multi-stop Google Maps route.</div>`;
    } else {
      listEl.innerHTML = roads
        .map(
          (r, i) => `
            <div class="drawer-item">
              <div>
                <span class="${shieldClass(r.roadClass)}">${i + 1}. ${escapeHtml(r.code)}</span>
                <p class="drawer-item-title">${escapeHtml(r.name)}</p>
                <p class="drawer-item-meta">${r.distanceMiles} mi · +${r.elevGainFt.toLocaleString()} ft · ${escapeHtml(r.counties)}</p>
              </div>
              <div class="drawer-item-btns">
                <button type="button" class="mini-btn" data-move-up="${i}" aria-label="Move up" ${i === 0 ? "disabled" : ""}>↑</button>
                <button type="button" class="mini-btn" data-move-down="${i}" aria-label="Move down" ${i === roads.length - 1 ? "disabled" : ""}>↓</button>
                <button type="button" class="mini-btn mini-btn-remove" data-remove-trip="${r.id}" aria-label="Remove route">✕</button>
              </div>
            </div>
          `
        )
        .join("");

      listEl.querySelectorAll("[data-move-up]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.getAttribute("data-move-up"));
          if (i > 0) {
            [state.tripIds[i - 1], state.tripIds[i]] = [state.tripIds[i], state.tripIds[i - 1]];
            saveTripIds();
            syncTripUI();
          }
        });
      });
      listEl.querySelectorAll("[data-move-down]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.getAttribute("data-move-down"));
          if (i < state.tripIds.length - 1) {
            [state.tripIds[i], state.tripIds[i + 1]] = [state.tripIds[i + 1], state.tripIds[i]];
            saveTripIds();
            syncTripUI();
          }
        });
      });
      listEl.querySelectorAll("[data-remove-trip]").forEach((btn) => {
        btn.addEventListener("click", () => toggleTripRoad(btn.getAttribute("data-remove-trip")));
      });
    }

    // Multi-stop Google Maps link
    const launchBtn = document.getElementById("drawer-gmaps-dir");
    if (roads.length) {
      launchBtn.href = buildMultiStopDirectionsUrl(roads);
      launchBtn.setAttribute("aria-disabled", "false");
    } else {
      launchBtn.href = "#";
      launchBtn.setAttribute("aria-disabled", "true");
    }

    // Refresh buttons in inspector/cards/mobile sheet
    renderInspector();
    renderDirectory();
  }

  function openTripDrawer() {
    const drawer = document.getElementById("trip-drawer");
    const backdrop = document.getElementById("trip-backdrop");
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    backdrop.hidden = false;
    document.getElementById("open-trip-drawer").setAttribute("aria-expanded", "true");
  }

  function closeTripDrawer() {
    const drawer = document.getElementById("trip-drawer");
    const backdrop = document.getElementById("trip-backdrop");
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    backdrop.hidden = true;
    document.getElementById("open-trip-drawer").setAttribute("aria-expanded", "false");
  }

  function copyRoadbookText() {
    const feedback = document.getElementById("copy-feedback");
    if (!state.tripIds.length) {
      feedback.textContent = "Add at least one road first.";
      return;
    }
    const roads = state.tripIds.map((id) => getRoad(id));
    const lines = [
      "RIDGE & SWITCHBACK — Greater East Tennessee Roadbook",
      "====================================================",
      ""
    ];
    roads.forEach((r, i) => {
      lines.push(`${i + 1}. ${r.code} — ${r.name} (${r.distanceMiles} mi, +${r.elevGainFt.toLocaleString()} ft)`);
      lines.push(`   Endpoints: ${r.endpoints}`);
      lines.push(`   Terrain Mode: ${buildRouteTerrainUrl(r)}`);
      lines.push(`   Caution: ${r.surfaceWarning}`);
      lines.push("");
    });
    lines.push(`Combined Google Maps Route: ${buildMultiStopDirectionsUrl(roads)}`);
    const text = lines.join("\n");

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => {
          feedback.textContent = "Roadbook copied to clipboard.";
          setTimeout(() => (feedback.textContent = ""), 3000);
        },
        () => {
          feedback.textContent = "Copy blocked — use Print Sheet instead.";
        }
      );
    } else {
      feedback.textContent = "Clipboard unavailable — use Print Sheet.";
    }
  }

  // ---------- Event Wiring ----------
  function bindEvents() {
    // Terrain toggle
    document.getElementById("toggle-terrain").addEventListener("click", (e) => {
      state.showTerrain = !state.showTerrain;
      const btn = e.currentTarget;
      btn.classList.toggle("active", state.showTerrain);
      btn.setAttribute("aria-pressed", String(state.showTerrain));
      renderAtlas();
    });

    // Benchmark toggle
    document.getElementById("toggle-benchmarks").addEventListener("click", (e) => {
      state.showBenchmarks = !state.showBenchmarks;
      const btn = e.currentTarget;
      btn.classList.toggle("active", state.showBenchmarks);
      btn.setAttribute("aria-pressed", String(state.showBenchmarks));
      renderAtlas();
    });

    // Atlas class pills
    document.querySelectorAll("[data-atlas-class]").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.atlasClass = pill.getAttribute("data-atlas-class");
        document.querySelectorAll("[data-atlas-class]").forEach((p) => {
          p.classList.toggle("active", p === pill);
        });
        renderAtlas();
      });
    });

    // Directory filters
    document.getElementById("search-input").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderDirectory();
    });
    document.getElementById("filter-class").addEventListener("change", (e) => {
      state.filterClass = e.target.value;
      renderDirectory();
    });
    document.getElementById("filter-region").addEventListener("change", (e) => {
      state.filterRegion = e.target.value;
      renderDirectory();
    });
    document.getElementById("filter-vibe").addEventListener("change", (e) => {
      state.filterVibe = e.target.value;
      renderDirectory();
    });
    document.getElementById("sort-select").addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderDirectory();
    });
    document.getElementById("reset-filters").addEventListener("click", () => {
      state.search = "";
      state.filterClass = "all";
      state.filterRegion = "all";
      state.filterVibe = "all";
      state.sortBy = "elevGain";
      document.getElementById("search-input").value = "";
      document.getElementById("filter-class").value = "all";
      document.getElementById("filter-region").value = "all";
      document.getElementById("filter-vibe").value = "all";
      document.getElementById("sort-select").value = "elevGain";
      renderDirectory();
    });

    // Drawer controls
    document.getElementById("open-trip-drawer").addEventListener("click", openTripDrawer);
    document.getElementById("open-trip-from-bar").addEventListener("click", openTripDrawer);
    document.getElementById("close-trip-drawer").addEventListener("click", closeTripDrawer);
    document.getElementById("trip-backdrop").addEventListener("click", closeTripDrawer);
    document.getElementById("btn-copy-roadbook").addEventListener("click", copyRoadbookText);
    document.getElementById("btn-print-roadbook").addEventListener("click", () => window.print());
    document.getElementById("btn-clear-trip").addEventListener("click", () => {
      state.tripIds = [];
      saveTripIds();
      syncTripUI();
    });

    // Mobile detail sheet controls
    document.getElementById("close-mobile-detail").addEventListener("click", closeMobileDetail);
    document.getElementById("mobile-detail-backdrop").addEventListener("click", closeMobileDetail);

    // Mobile nav toggle
    const menuBtn = document.getElementById("mobile-menu-toggle");
    const mobileNav = document.getElementById("mobile-nav");
    menuBtn.addEventListener("click", () => {
      const open = !mobileNav.hidden;
      mobileNav.hidden = open;
      menuBtn.setAttribute("aria-expanded", String(!open));
    });
    mobileNav.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        mobileNav.hidden = true;
        menuBtn.setAttribute("aria-expanded", "false");
      });
    });

    // Keyboard escape closes drawer/sheet
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeTripDrawer();
        closeMobileDetail();
      }
    });

    // Redraw canvas crisply on resize
    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const road = getRoad(state.selectedRoadId);
        drawElevationCanvas(document.getElementById("elev-canvas-desktop"), road);
        const mobileCanvas = document.getElementById("elev-canvas-mobile");
        if (mobileCanvas && !document.getElementById("mobile-detail-sheet").hidden) {
          drawElevationCanvas(mobileCanvas, road);
        }
      }, 120);
    });
  }

  // ---------- Initialize ----------
  renderMatcher();
  renderAtlas();
  renderScouting();
  renderLoops();
  renderSeasonsAndEtiquette();
  syncTripUI();
  bindEvents();
})();
