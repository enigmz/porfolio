const CONTROL_SELECTOR = [
  ".leaflet-bar a",
  ".leaflet-draw-toolbar a",
  ".mapboxgl-ctrl-group button",
].join(", ");

const LABEL_BY_TITLE: Record<string, string> = {
  "Marker tool": "Marker",
  "LineString tool": "Line",
  "Polygon tool": "Polygon",
  "Draw a polyline": "Line",
  "Draw a polygon": "Polygon",
  "Draw a rectangle": "Rectangle",
  "Draw a marker": "Marker",
  "Edit layers": "Edit",
  "Delete layers": "Delete",
  "Clear all": "Clear all",
  "Reset bearing to north": "Compass",
};

function prettyLabel(raw: string) {
  const cleaned = raw.replace(/\s*\(\d\)\s*$/, "").trim();
  return LABEL_BY_TITLE[cleaned] ?? cleaned;
}

export function enhanceControlLabels(root: ParentNode) {
  root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR).forEach((el) => {
    const raw = el.getAttribute("title") || el.getAttribute("aria-label");
    if (!raw) return;
    const label = prettyLabel(raw);
    el.setAttribute("data-label", label);
    el.setAttribute("aria-label", raw);
    el.removeAttribute("title");
  });
}
