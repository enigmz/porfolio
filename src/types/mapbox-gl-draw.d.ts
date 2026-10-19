declare module "@mapbox/mapbox-gl-draw" {
  import type { ControlPosition, IControl } from "mapbox-gl";

  type FeatureCollection = {
    type: "FeatureCollection";
    features: unknown[];
  };

  export default class MapboxDraw implements IControl {
    constructor(options?: {
      displayControlsDefault?: boolean;
      controls?: {
        point?: boolean;
        line_string?: boolean;
        polygon?: boolean;
        trash?: boolean;
        combine_features?: boolean;
        uncombine_features?: boolean;
      };
    });
    onAdd(map: unknown): HTMLElement;
    onRemove(map: unknown): void;
    getDefaultPosition?: () => ControlPosition;
    getAll(): FeatureCollection;
    set(featureCollection: FeatureCollection): string[];
    add(geojson: unknown): string[];
    delete(ids: string[]): MapboxDraw;
    deleteAll(): MapboxDraw;
    getSelectedIds(): string[];
    changeMode(mode: string): MapboxDraw;
  }
}
