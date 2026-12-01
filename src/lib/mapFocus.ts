import type { NavigateFunction } from "react-router";
import { placesById, type Place } from "./catalog";

const focusable = new Set<Place["category"]>(["park", "city", "byway"]);

export type MapLayerName = "states" | "parks" | "cities" | "byways";

export type MapLayers = Record<MapLayerName, boolean>;

export type MapLocationState = {
  focusNonce: number;
};

export function placeFromFocus(value: string | null): Place | null {
  if (!value) return null;
  const place = placesById.get(value);
  if (!place || !focusable.has(place.category)) return null;
  return place;
}

export function mapFocusSearch(placeId: string): string {
  return `?focus=${encodeURIComponent(placeId)}`;
}

export function layerForPlace(place: Place): MapLayerName | null {
  if (place.category === "park") return "parks";
  if (place.category === "city") return "cities";
  if (place.category === "byway") return "byways";
  if (place.category === "state") return "states";
  return null;
}

export function withFocusLayer(layers: MapLayers, place: Place | null): MapLayers {
  if (!place) return layers;
  const layer = layerForPlace(place);
  if (!layer || layers[layer]) return layers;
  return { ...layers, [layer]: true };
}

export function readFocusNonce(state: unknown): number {
  if (!state || typeof state !== "object" || !("focusNonce" in state)) return 0;
  const value = state.focusNonce;
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function showPlaceOnMap(navigate: NavigateFunction, placeId: string): void {
  navigate(
    { pathname: "/map", search: mapFocusSearch(placeId) },
    { state: { focusNonce: Date.now() } satisfies MapLocationState },
  );
}
