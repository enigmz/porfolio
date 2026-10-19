import type { Feature, FeatureCollection, Point } from "geojson";

export type StoreCategory = "flagship" | "studio" | "outlet";

export type StoreProps = {
  id: string;
  name: string;
  city: string;
  country: "ES" | "PT";
  address: string;
  hours: string;
  category: StoreCategory;
};

export type StoreFeature = Feature<Point, StoreProps> & { id: string };

export const stores: StoreFeature[] = [
  {
    type: "Feature",
    id: "madrid-gran-via",
    properties: {
      id: "madrid-gran-via",
      name: "Gran Vía Flagship",
      city: "Madrid",
      country: "ES",
      address: "Gran Vía 32",
      hours: "10:00–21:00",
      category: "flagship",
    },
    geometry: { type: "Point", coordinates: [-3.7058, 40.42] },
  },
  {
    type: "Feature",
    id: "madrid-malasana",
    properties: {
      id: "madrid-malasana",
      name: "Malasaña Studio",
      city: "Madrid",
      country: "ES",
      address: "Calle del Pez 14",
      hours: "11:00–20:00",
      category: "studio",
    },
    geometry: { type: "Point", coordinates: [-3.703, 40.4255] },
  },
  {
    type: "Feature",
    id: "barcelona-gracia",
    properties: {
      id: "barcelona-gracia",
      name: "Passeig de Gràcia",
      city: "Barcelona",
      country: "ES",
      address: "Passeig de Gràcia 16",
      hours: "10:00–21:00",
      category: "flagship",
    },
    geometry: { type: "Point", coordinates: [2.1635, 41.391] },
  },
  {
    type: "Feature",
    id: "barcelona-poblenou",
    properties: {
      id: "barcelona-poblenou",
      name: "Poblenou Studio",
      city: "Barcelona",
      country: "ES",
      address: "Carrer de Pujades 51",
      hours: "11:00–19:30",
      category: "studio",
    },
    geometry: { type: "Point", coordinates: [2.194, 41.4005] },
  },
  {
    type: "Feature",
    id: "valencia-ruzafa",
    properties: {
      id: "valencia-ruzafa",
      name: "Ruzafa Studio",
      city: "Valencia",
      country: "ES",
      address: "Carrer de Cadiz 8",
      hours: "11:00–20:00",
      category: "studio",
    },
    geometry: { type: "Point", coordinates: [-0.3735, 39.463] },
  },
  {
    type: "Feature",
    id: "seville-alameda",
    properties: {
      id: "seville-alameda",
      name: "Alameda Studio",
      city: "Seville",
      country: "ES",
      address: "Alameda de Hércules 22",
      hours: "11:00–20:00",
      category: "studio",
    },
    geometry: { type: "Point", coordinates: [-5.994, 37.399] },
  },
  {
    type: "Feature",
    id: "bilbao-casco",
    properties: {
      id: "bilbao-casco",
      name: "Casco Viejo Studio",
      city: "Bilbao",
      country: "ES",
      address: "Calle Somera 10",
      hours: "11:00–19:30",
      category: "studio",
    },
    geometry: { type: "Point", coordinates: [-2.9245, 43.2575] },
  },
  {
    type: "Feature",
    id: "lisbon-chiado",
    properties: {
      id: "lisbon-chiado",
      name: "Chiado Flagship",
      city: "Lisbon",
      country: "PT",
      address: "Rua Garrett 20",
      hours: "10:00–20:00",
      category: "flagship",
    },
    geometry: { type: "Point", coordinates: [-9.1418, 38.7105] },
  },
  {
    type: "Feature",
    id: "lisbon-lx",
    properties: {
      id: "lisbon-lx",
      name: "LX Factory Outlet",
      city: "Lisbon",
      country: "PT",
      address: "Rua Rodrigues de Faria 103",
      hours: "12:00–19:00",
      category: "outlet",
    },
    geometry: { type: "Point", coordinates: [-9.178, 38.7035] },
  },
  {
    type: "Feature",
    id: "porto-ribeira",
    properties: {
      id: "porto-ribeira",
      name: "Ribeira Studio",
      city: "Porto",
      country: "PT",
      address: "Rua da Reboleira 7",
      hours: "11:00–19:00",
      category: "studio",
    },
    geometry: { type: "Point", coordinates: [-8.611, 41.1408] },
  },
];

export const storeCollection: FeatureCollection<Point, StoreProps> = {
  type: "FeatureCollection",
  features: stores,
};

export function storeById(id: string) {
  return stores.find((store) => store.id === id);
}

export function storePopupHtml(store: StoreProps) {
  return `<div style="min-width:160px">
    <strong>${store.name}</strong><br/>
    ${store.address}<br/>
    <span>${store.city} · ${store.hours}</span>
  </div>`;
}
