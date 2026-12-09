/**
 * Central, server-safe registry of libraries and their demos.
 *
 * This file holds *metadata only* (no component imports) so it can be used
 * from Server Components (index pages, generateStaticParams, generateMetadata)
 * as well as from the client loaders. To add a new demo:
 *   1. add an entry to the relevant library's `demos` array here, and
 *   2. register its scene component in that library's `loader.tsx`.
 */

export type LibraryId = "three" | "babylon" | "playcanvas" | "d3" | "leaflet" | "mapbox";

export type DemoMeta = {
  slug: string;
  title: string;
  description: string;
  tags: string[];
};

export type LibraryMeta = {
  id: LibraryId;
  name: string;
  tagline: string;
  docsHref: string;
  docsLabel: string;
  /** Tailwind gradient classes used for cards. */
  accent: string;
  /** Tailwind background color for the status dot. */
  dot: string;
  demos: DemoMeta[];
};

export const libraries: Record<LibraryId, LibraryMeta> = {
  three: {
    id: "three",
    name: "Three.js",
    tagline: "WebGPURenderer with automatic WebGL2 fallback",
    docsHref: "https://threejs.org/docs/",
    docsLabel: "Three.js docs",
    accent: "from-indigo-500/20 to-cyan-500/10",
    dot: "bg-emerald-400",
    demos: [
      {
        slug: "multiscale-water",
        title: "Multiscale Water",
        description:
          "A waterfall that starts as a coherent sheet and tears into spray. One particle set, rasterized to a phase-fraction grid — stratified vs dispersed, from Wretborn et al. 2026.",
        tags: ["particles", "fluids", "WebGPU", "live data"],
      },
      {
        slug: "planet-coaster",
        title: "Planet Coaster",
        description:
          "A park terrain you can paint. Open the terrain tool, pick a texture and stamp grass, rock or dirt with a circular brush.",
        tags: ["terrain", "painting", "WebGPU", "live data"],
      },
      {
        slug: "metal-torus",
        title: "Washing Machine",
        description:
          "A GLB washer with its PBR materials listed on the right. Tint, metalness, roughness and glass live.",
        tags: ["GLTF", "PBR", "materials", "live data"],
      },
      {
        slug: "bedroom",
        title: "Bedroom Materials",
        description:
          "A furnished bedroom GLB. Pick leather, marble, fabric or metal on the right and retune its PBR live.",
        tags: ["GLTF", "PBR", "materials", "live data"],
      },
      {
        slug: "wave-field",
        title: "Instanced Wave Field",
        description:
          "A grid of GPU-instanced cubes animated by a travelling sine wave to showcase instancing.",
        tags: ["instancing", "animation"],
      },
      {
        slug: "gltf-viewer",
        title: "GLTF Viewer",
        description:
          "A simple GLB with image-based lighting and shadows. Orbit the model and tune exposure live.",
        tags: ["GLTF", "IBL", "shadows", "live data"],
      },
      {
        slug: "avatar-viewer",
        title: "WeHumans Avatar",
        description:
          "Load a skinned WeHumans GLB, watch the fetch, then orbit the idle clip and switch animations.",
        tags: ["avatar", "skinning", "GLTF", "live data"],
      },
      {
        slug: "baelo-claudia",
        title: "Medieval Castle",
        description:
          "Load a photogrammetry scan of a European medieval castle. Watch the ~45 MB fetch, then orbit the site.",
        tags: ["GLTF", "photogrammetry", "location", "live data"],
      },
      {
        slug: "material-lab",
        title: "Material Lab",
        description:
          "One PBR material on a ball, cube and torus. Pick a color and tune metalness, roughness and IBL live.",
        tags: ["PBR", "materials", "live data"],
      },
      {
        slug: "pick-scene",
        title: "Pick Scene",
        description:
          "Click assembly parts to highlight them, then explode the hierarchy from the panel.",
        tags: ["picking", "raycast", "interaction"],
      },
      {
        slug: "bloom-nodes",
        title: "Bloom Nodes",
        description:
          "A WebGPU RenderPipeline with TSL bloom on emissive meshes. Strength, radius and threshold are live.",
        tags: ["TSL", "postprocess", "bloom"],
      },
    ],
  },
  babylon: {
    id: "babylon",
    name: "Babylon.js",
    tagline: "WebGPUEngine with automatic WebGL2 fallback",
    docsHref: "https://doc.babylonjs.com/",
    docsLabel: "Babylon.js docs",
    accent: "from-amber-500/20 to-rose-500/10",
    dot: "bg-amber-400",
    demos: [
      {
        slug: "metal-torus",
        title: "Washing Machine",
        description:
          "The same washer in Babylon: pick a material on the right and retune its PBR live.",
        tags: ["GLTF", "PBR", "materials", "live data"],
      },
      {
        slug: "wave-field",
        title: "Instanced Wave Field",
        description:
          "A grid of hardware-instanced cubes animated by a travelling sine wave.",
        tags: ["instancing", "animation"],
      },
      {
        slug: "gltf-viewer",
        title: "GLTF Viewer",
        description:
          "A simple GLB loaded into Babylon with IBL, shadows and a live exposure panel.",
        tags: ["GLTF", "IBL", "shadows", "live data"],
      },
      {
        slug: "avatar-viewer",
        title: "WeHumans Avatar",
        description:
          "The same skinned WeHumans avatar in Babylon: load progress, idle clip and live lighting.",
        tags: ["avatar", "skinning", "GLTF", "live data"],
      },
      {
        slug: "baelo-claudia",
        title: "Medieval Castle",
        description:
          "The same castle scan in Babylon: stream the capture, then orbit the keep from above.",
        tags: ["GLTF", "photogrammetry", "location", "live data"],
      },
      {
        slug: "material-lab",
        title: "Material Lab",
        description:
          "The same live PBR lab in Babylon: color picker, metalness, roughness and environment intensity.",
        tags: ["PBR", "materials", "live data"],
      },
      {
        slug: "pick-scene",
        title: "Pick Scene",
        description:
          "Scene.pick on the same assembly. Highlight the hit mesh and explode the parts.",
        tags: ["picking", "interaction", "live data"],
      },
      {
        slug: "glow-layer",
        title: "Glow Layer",
        description:
          "Babylon GlowLayer over emissive meshes. Tune intensity and blur without leaving desktop.",
        tags: ["GlowLayer", "postprocess", "emissive"],
      },
    ],
  },
  playcanvas: {
    id: "playcanvas",
    name: "PlayCanvas",
    tagline: "WebGPU graphics device with automatic WebGL2 fallback",
    docsHref: "https://developer.playcanvas.com/",
    docsLabel: "PlayCanvas docs",
    accent: "from-fuchsia-500/20 to-purple-500/10",
    dot: "bg-fuchsia-400",
    demos: [
      {
        slug: "metal-torus",
        title: "Washing Machine",
        description:
          "The washer as a PlayCanvas entity. Edit washer, glass and ground materials from the side panel.",
        tags: ["GLTF", "PBR", "materials", "live data"],
      },
      {
        slug: "wave-field",
        title: "Wave Field",
        description:
          "A grid of cubes animated by a travelling sine wave, orbitable with the mouse.",
        tags: ["entities", "animation"],
      },
      {
        slug: "gltf-viewer",
        title: "GLTF Viewer",
        description:
          "A simple GLB as an entity container: orbit, environment intensity and shadows from the panel.",
        tags: ["GLTF", "entities", "shadows", "live data"],
      },
      {
        slug: "avatar-viewer",
        title: "WeHumans Avatar",
        description:
          "The same skinned WeHumans avatar as a PlayCanvas entity, with load progress and clip playback.",
        tags: ["avatar", "skinning", "GLTF", "live data"],
      },
      {
        slug: "baelo-claudia",
        title: "Medieval Castle",
        description:
          "The castle scan as a PlayCanvas entity. Load progress first, then a slow orbit over the keep.",
        tags: ["GLTF", "photogrammetry", "location", "live data"],
      },
      {
        slug: "material-lab",
        title: "Material Lab",
        description:
          "Shared StandardMaterial on sphere, box and torus. Metalness and gloss update from the panel.",
        tags: ["PBR", "materials", "live data"],
      },
      {
        slug: "pick-scene",
        title: "Pick Scene",
        description:
          "Ray vs mesh AABB on the same assembly. Select a part, then explode the entity graph.",
        tags: ["picking", "entities", "interaction"],
      },
      {
        slug: "entity-scene",
        title: "Entity Scene",
        description:
          "A small hierarchy with Script components: spin the core, orbit the boxes, pause from the panel.",
        tags: ["entities", "scripts", "hierarchy"],
      },
    ],
  },
  d3: {
    id: "d3",
    name: "D3.js",
    tagline: "Data-driven SVG visualizations",
    docsHref: "https://d3js.org/",
    docsLabel: "D3 docs",
    accent: "from-orange-500/20 to-amber-500/10",
    dot: "bg-orange-400",
    demos: [
      {
        slug: "force-graph",
        title: "Force-Directed Graph",
        description:
          "An interactive network laid out by a physics simulation. Drag the nodes around.",
        tags: ["d3-force", "SVG", "interactive"],
      },
      {
        slug: "streaming-lines",
        title: "Streaming Line Chart",
        description:
          "A live multi-series line chart driven by random-walk data, with animated axes.",
        tags: ["scales", "transitions", "real-time"],
      },
      {
        slug: "bar-chart",
        title: "Animated Bar Chart",
        description:
          "A categorical bar chart whose values re-shuffle on a timer with smooth transitions.",
        tags: ["scaleBand", "transitions"],
      },
      {
        slug: "donut-chart",
        title: "Donut Chart",
        description:
          "An arc/pie layout with animated slice tweening and a live total in the center.",
        tags: ["d3-shape", "arcs", "transitions"],
      },
      {
        slug: "area-chart",
        title: "Gradient Area Chart",
        description:
          "A smooth area chart with a gradient fill and an interactive hover crosshair.",
        tags: ["d3-shape", "gradient", "interactive"],
      },
      {
        slug: "scatter-plot",
        title: "Scatter Plot",
        description:
          "Clustered points on linear axes. Hover a point, brush a selection, or move a cluster and watch the dots reflow.",
        tags: ["scaleLinear", "brush", "live data"],
      },
      {
        slug: "multi-line",
        title: "Multi-Line Chart",
        description:
          "Several time series with a hover tooltip, zoom/pan and live controls for range, curve and volatility.",
        tags: ["d3-zoom", "tooltip", "live data"],
      },
      {
        slug: "calendar-heatmap",
        title: "Calendar Heatmap",
        description:
          "A full year of daily values laid out as a GitHub-style contribution calendar.",
        tags: ["time", "sequential color"],
      },
      {
        slug: "sankey",
        title: "Sankey Diagram",
        description:
          "Weighted flows between stages. Edit a link value or hover a ribbon to see its share of the source.",
        tags: ["d3-sankey", "flows", "live data"],
      },
      {
        slug: "choropleth-map",
        title: "Choropleth Map",
        description:
          "A world map shaded by a per-country metric using d3-geo and TopoJSON, with hover.",
        tags: ["d3-geo", "topojson", "interactive"],
      },
      {
        slug: "stacked-bar",
        title: "Stacked / Grouped Bar",
        description:
          "Quarterly revenue by product, toggling between stacked totals and grouped comparison. Edit the table to restack the bars live.",
        tags: ["stack", "legend", "live data"],
      },
      {
        slug: "treemap",
        title: "Treemap",
        description:
          "Hierarchical traffic broken into nested rectangles with d3-hierarchy. Edit the table to reflow the tiles live.",
        tags: ["d3-hierarchy", "treemap", "live data"],
      },
      {
        slug: "focus-context",
        title: "Focus + Context",
        description:
          "A detail time series driven by a brushed overview below — the classic dashboard pattern.",
        tags: ["d3-brush", "time", "focus+context"],
      },
      {
        slug: "histogram-box",
        title: "Histogram + Box Plot",
        description:
          "A distribution with d3.bin histogram and a box plot of quartiles and outliers. Change the model and watch the bins and IQR update.",
        tags: ["d3.bin", "stats", "live data"],
      },
      {
        slug: "linked-views",
        title: "Linked Views",
        description:
          "Brush the scatter plot to filter the bar chart — a mini dashboard of coordinated views.",
        tags: ["brush", "dashboard", "filter"],
      },
      {
        slug: "sunburst",
        title: "Sunburst",
        description:
          "A radial hierarchy you can click to zoom into, with a breadcrumb path in the center. Edit the table to resize the slices live.",
        tags: ["d3-hierarchy", "partition", "live data"],
      },
      {
        slug: "hexbin",
        title: "Hexbin Density",
        description:
          "Thousands of points aggregated into hexagons so density stays readable. Tune bin size, clusters and color live.",
        tags: ["d3-hexbin", "density", "live data"],
      },
      {
        slug: "canvas-scatter",
        title: "Canvas Scatter",
        description:
          "Thousands of points drawn on Canvas with D3 zoom. Crank the count and watch the paint time — SVG would choke here.",
        tags: ["canvas", "d3-zoom", "performance"],
      },
      {
        slug: "gantt",
        title: "Gantt Timeline",
        description:
          "Overlapping project tasks on a time axis. Shift start or duration and the bars animate; hover a task for dates.",
        tags: ["time", "lanes", "live data"],
      },
      {
        slug: "waterfall",
        title: "Waterfall Chart",
        description:
          "A walk from starting revenue to the final total. Edit each step and the End bar is recomputed.",
        tags: ["finance", "reporting", "live data"],
      },
      {
        slug: "funnel",
        title: "Conversion Funnel",
        description:
          "Visitors shrinking through signup, activation and purchase. Change a rate and the stages cascade.",
        tags: ["product", "conversion", "live data"],
      },
      {
        slug: "parallel-coordinates",
        title: "Parallel Coordinates",
        description:
          "Multidimensional records as polylines. Brush any axis to filter; color and toggle dimensions live.",
        tags: ["multivariate", "brush", "live data"],
      },
    ],
  },
  leaflet: {
    id: "leaflet",
    name: "Leaflet",
    tagline: "Lightweight interactive maps with GeoJSON and tiled basemaps",
    docsHref: "https://leafletjs.com/reference.html",
    docsLabel: "Leaflet docs",
    accent: "from-green-500/20 to-lime-500/10",
    dot: "bg-lime-400",
    demos: [
      {
        slug: "geojson-layer",
        title: "GeoJSON Layer",
        description:
          "Points, polygons and a route loaded from one GeoJSON FeatureCollection, with hover styles and popups.",
        tags: ["GeoJSON", "popups", "fitBounds"],
      },
      {
        slug: "markers-popups",
        title: "Markers & Popups",
        description:
          "City markers from GeoJSON points, circle radii by visitors, and HTML popups.",
        tags: ["markers", "GeoJSON", "popups"],
      },
      {
        slug: "layer-control",
        title: "Layer Control",
        description:
          "Switch basemaps and toggle GeoJSON overlays — the classic Leaflet control pattern.",
        tags: ["layers", "tiles", "overlays"],
      },
      {
        slug: "choropleth",
        title: "Choropleth + Legend",
        description:
          "Spanish autonomous communities shaded by a metric, with hover, popups and a shared legend.",
        tags: ["choropleth", "GeoJSON", "legend"],
      },
      {
        slug: "clustering",
        title: "Marker Clustering",
        description:
          "Hundreds of venues around Iberian cities, grouped with Leaflet.markercluster. Zoom or click a cluster to expand.",
        tags: ["markercluster", "GeoJSON", "performance"],
      },
      {
        slug: "search",
        title: "Nominatim Search",
        description:
          "Type a place in Spain or Portugal. Leaflet-control-geocoder queries OpenStreetMap Nominatim — no API key.",
        tags: ["Nominatim", "geocoding", "search"],
      },
      {
        slug: "draw",
        title: "Draw \u2192 GeoJSON",
        description:
          "Draw polygons, lines, rectangles and markers. The FeatureCollection updates live so you can copy the GeoJSON.",
        tags: ["leaflet-draw", "GeoJSON", "editing"],
      },
      {
        slug: "store-locator",
        title: "Store Locator",
        description:
          "Ten shops across Iberia. Filter the list, click a row to flyTo with padding, or click a marker to highlight the same store.",
        tags: ["store locator", "flyTo", "linked list"],
      },
      {
        slug: "directions",
        title: "Driving Directions",
        description:
          "Pick two Iberian cities. The public OSRM router returns a driving geometry; distance and duration update in the panel.",
        tags: ["OSRM", "routing", "GeoJSON"],
      },
      {
        slug: "linked-d3",
        title: "Map + D3",
        description:
          "Click a CCAA on the map or a D3 bar — both views stay in sync. Same remote-work index as the choropleth.",
        tags: ["D3", "linked views", "choropleth"],
      },
      {
        slug: "large-geojson",
        title: "Large GeoJSON",
        description:
          "Eight thousand deterministic points drawn with Leaflet’s Canvas renderer (preferCanvas) so SVG does not choke.",
        tags: ["GeoJSON", "canvas", "performance"],
      },
      {
        slug: "time-filter",
        title: "Time Filter",
        description:
          "A year of store events. Drag the month slider to filter the FeatureCollection without remounting the map.",
        tags: ["time", "filter", "GeoJSON"],
      },
      {
        slug: "pmtiles",
        title: "PMTiles",
        description:
          "A public vector PMTiles archive (US ZCTA) fetched with HTTP range requests, decoded to GeoJSON for the current view.",
        tags: ["PMTiles", "MVT", "range requests"],
      },
    ],
  },
  mapbox: {
    id: "mapbox",
    name: "Mapbox",
    tagline: "Vector maps, GeoJSON sources and camera animation with Mapbox GL JS",
    docsHref: "https://docs.mapbox.com/mapbox-gl-js/guides/",
    docsLabel: "Mapbox GL JS docs",
    accent: "from-sky-500/20 to-blue-500/10",
    dot: "bg-sky-400",
    demos: [
      {
        slug: "geojson-source",
        title: "GeoJSON Source & Layers",
        description:
          "One GeoJSON source driving fill, line and circle layers, with hover feature-state and click popups.",
        tags: ["GeoJSON", "layers", "feature-state"],
      },
      {
        slug: "fly-to",
        title: "Camera Fly-To",
        description:
          "Animate the camera between GeoJSON cities with NavigationControl and flyTo.",
        tags: ["camera", "GeoJSON", "controls"],
      },
      {
        slug: "heatmap",
        title: "GeoJSON Heatmap",
        description:
          "A heatmap layer weighted by a GeoJSON property, fading to circles as you zoom in.",
        tags: ["heatmap", "GeoJSON", "zoom"],
      },
      {
        slug: "choropleth",
        title: "Choropleth + Legend",
        description:
          "The same CCAA dataset as Leaflet: fill-color by metric, feature-state hover and a matching legend.",
        tags: ["choropleth", "GeoJSON", "legend"],
      },
      {
        slug: "clustering",
        title: "Native Clustering",
        description:
          "The same venue points clustered in the Mapbox source (cluster: true). Click a cluster to zoom in.",
        tags: ["cluster", "GeoJSON", "performance"],
      },
      {
        slug: "search",
        title: "Geocoder Search",
        description:
          "The official Mapbox Geocoder control. Search Iberia and fly the camera to the result.",
        tags: ["geocoder", "search", "Mapbox API"],
      },
      {
        slug: "draw",
        title: "Draw \u2192 GeoJSON",
        description:
          "Mapbox GL Draw for points, lines and polygons. Create, edit or delete — the FeatureCollection stays in sync.",
        tags: ["mapbox-gl-draw", "GeoJSON", "editing"],
      },
      {
        slug: "store-locator",
        title: "Store Locator",
        description:
          "The same store list as Leaflet. Click a row to flyTo with padding, or a circle to sync the list and popup.",
        tags: ["store locator", "flyTo", "linked list"],
      },
      {
        slug: "extrusion",
        title: "3D Buildings",
        description:
          "fill-extrusion from the Mapbox building layer. Pitch the camera and fly between Madrid, Barcelona and Lisbon.",
        tags: ["fill-extrusion", "3D", "buildings"],
      },
      {
        slug: "directions",
        title: "Driving Directions",
        description:
          "Same city pairs as Leaflet, routed with the Mapbox Directions API. The line and stats update when you change origin or destination.",
        tags: ["Directions API", "routing", "GeoJSON"],
      },
      {
        slug: "linked-d3",
        title: "Map + D3",
        description:
          "The same CCAA bars as Leaflet. Click a region or a bar; feature-state and the chart stay in lockstep.",
        tags: ["D3", "linked views", "feature-state"],
      },
      {
        slug: "large-geojson",
        title: "Large GeoJSON",
        description:
          "The same 8k points in one GeoJSON source. Mapbox draws them as GPU circles — pan and zoom stay smooth.",
        tags: ["GeoJSON", "performance", "circles"],
      },
      {
        slug: "time-filter",
        title: "Time Filter",
        description:
          "Same monthly events. The slider calls setData on the source so only that month stays on the map.",
        tags: ["time", "filter", "GeoJSON"],
      },
      {
        slug: "pmtiles",
        title: "PMTiles",
        description:
          "The same ZCTA archive. Tiles are range-requested, decoded from MVT and painted as a GeoJSON source.",
        tags: ["PMTiles", "MVT", "range requests"],
      },
    ],
  },
};

export const libraryList: LibraryMeta[] = Object.values(libraries);

export function getLibrary(id: string): LibraryMeta | undefined {
  return (libraries as Record<string, LibraryMeta>)[id];
}

export function getDemo(libraryId: string, slug: string): DemoMeta | undefined {
  return getLibrary(libraryId)?.demos.find((demo) => demo.slug === slug);
}

const BOTTOM_HUD_DEMOS = new Set(["planet-coaster"]);

export function demoHasBottomHud(slug: string) {
  return BOTTOM_HUD_DEMOS.has(slug);
}

const SIDE_PANEL_DEMOS = new Set([
  "multiscale-water",
  "metal-torus",
  "bedroom",
  "gltf-viewer",
  "avatar-viewer",
  "baelo-claudia",
  "material-lab",
  "pick-scene",
  "bloom-nodes",
  "glow-layer",
  "entity-scene",
]);

export function demoHasSidePanel(slug: string) {
  return SIDE_PANEL_DEMOS.has(slug);
}
