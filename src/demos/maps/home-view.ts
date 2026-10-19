export type LeafletHome = { lat: number; lng: number; zoom: number };

export type MapboxHome = {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
};

export function snapshotLeaflet(map: {
  getCenter: () => { lat: number; lng: number };
  getZoom: () => number;
}): LeafletHome {
  const center = map.getCenter();
  return { lat: center.lat, lng: center.lng, zoom: map.getZoom() };
}

export function restoreLeaflet(
  map: {
    closePopup: () => void;
    flyTo: (center: [number, number], zoom: number, options?: { duration?: number }) => void;
  },
  home: LeafletHome,
) {
  map.closePopup();
  map.flyTo([home.lat, home.lng], home.zoom, { duration: 0.8 });
}

export function snapshotMapbox(map: {
  getCenter: () => { lng: number; lat: number };
  getZoom: () => number;
  getPitch: () => number;
  getBearing: () => number;
}): MapboxHome {
  const center = map.getCenter();
  return {
    center: [center.lng, center.lat],
    zoom: map.getZoom(),
    pitch: map.getPitch(),
    bearing: map.getBearing(),
  };
}

export function restoreMapbox(
  map: {
    flyTo: (options: {
      center: [number, number];
      zoom: number;
      pitch: number;
      bearing: number;
      padding?: { top: number; bottom: number; left: number; right: number };
      essential: boolean;
      duration: number;
    }) => void;
  },
  home: MapboxHome,
) {
  map.flyTo({
    ...home,
    padding: { top: 0, bottom: 0, left: 0, right: 0 },
    essential: true,
    duration: 1200,
  });
}
