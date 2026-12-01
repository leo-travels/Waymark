import { describe, expect, it } from "vitest";
import type { NavigateFunction } from "react-router";
import bywaysFile from "../data/byways.json" with { type: "json" };
import geometryFile from "../data/byway-geometry.json" with { type: "json" };
import { placesById } from "./catalog";
import { assertBywayGeometry } from "./bywayGeometry";
import {
  layerForPlace,
  mapFocusSearch,
  placeFromFocus,
  readFocusNonce,
  showPlaceOnMap,
  withFocusLayer,
} from "./mapFocus";
import { cameraForBounds, cameraForPoint, projectRoute, zoomCamera } from "./travelMap";

const geometry = assertBywayGeometry(geometryFile);

describe("show on map", () => {
  it("selects a catalog place and asks the map to focus it", () => {
    const route66 = bywaysFile.byways.find((byway) => byway.name === "Historic Route 66");
    expect(route66).toBeTruthy();
    const place = placeFromFocus(`byway:${route66!.id}`);
    expect(place?.name).toBe("Historic Route 66");
    expect(layerForPlace(place!)).toBe("byways");
    expect(mapFocusSearch(place!.id)).toBe(`?focus=${encodeURIComponent(place!.id)}`);
    expect(new URLSearchParams(mapFocusSearch(place!.id).slice(1)).get("focus")).toBe(place!.id);

    const calls: unknown[][] = [];
    const navigate = ((...args: unknown[]) => {
      calls.push(args);
    }) as NavigateFunction;
    showPlaceOnMap(navigate, place!.id);
    expect(calls[0]?.[0]).toMatchObject({ pathname: "/map", search: mapFocusSearch(place!.id) });
    expect(readFocusNonce((calls[0]?.[1] as { state?: unknown } | undefined)?.state)).toBeGreaterThan(0);

    expect(placeFromFocus("park:yell")?.category).toBe("park");
    expect(placeFromFocus("city:albuquerque-nm")?.name).toBe("Albuquerque");
    expect(placeFromFocus("state:CA")).toBeNull();
    expect(placeFromFocus("byway:missing")).toBeNull();
    expect(placeFromFocus(null)).toBeNull();
    expect(readFocusNonce(null)).toBe(0);
    expect(readFocusNonce({ focusNonce: Number.NaN })).toBe(0);
  });

  it("turns on the layer for the focused place and fits that byway in view", () => {
    const hidden = { states: true, parks: false, cities: false, byways: false };
    const park = placesById.get("park:yell");
    expect(park).toBeTruthy();
    expect(withFocusLayer(hidden, park!)).toEqual({ states: true, parks: true, cities: false, byways: false });
    expect(withFocusLayer(hidden, null)).toBe(hidden);

    const route66 = bywaysFile.byways.find((byway) => byway.name === "Historic Route 66")!;
    const lines = geometry.routes[route66.id]!;
    const { bounds, parts } = projectRoute(lines, (lon, lat) => [lon * 10, lat * 10], 80);
    expect(parts.length).toBeGreaterThan(0);
    expect(bounds).not.toBeNull();
    const camera = cameraForBounds(bounds!, 400, 700, { padding: 24, maxScale: 20, minScale: 0.01 });
    const cx = (bounds!.x0 + bounds!.x1) / 2;
    const cy = (bounds!.y0 + bounds!.y1) / 2;
    expect(camera.x + camera.scale * cx).toBeCloseTo(200);
    expect(camera.y + camera.scale * cy).toBeCloseTo(350);
    expect(placeFromFocus(`byway:${route66.id}`)?.id).toBe(`byway:${route66.id}`);
  });
});

describe("map camera", () => {
  it("keeps a point fixed while zooming", () => {
    const next = zoomCamera({ x: 0, y: 0, scale: 1 }, 100, 50, 2);
    expect(next.scale).toBe(2);
    expect(next.x + next.scale * 100).toBeCloseTo(100);
    expect(next.y + next.scale * 50).toBeCloseTo(50);
    expect(zoomCamera({ x: 0, y: 0, scale: 1 }, 0, 0, 100, 1, 8).scale).toBe(8);
  });

  it("centers a pin", () => {
    const camera = cameraForPoint(20, 40, 200, 100, 4);
    expect(camera.x + camera.scale * 20).toBeCloseTo(100);
    expect(camera.y + camera.scale * 40).toBeCloseTo(50);
  });

  it("splits a route when the projection drops a point or jumps", () => {
    const lines: [number, number][][] = [
      [
        [0, 0],
        [-100, 40],
        [-101, 41],
        [-150, 60],
        [-151, 61],
      ],
    ];
    const projected = projectRoute(
      lines,
      (lon, lat) => {
        if (lon === 0) return null;
        if (lon < -140) return [20, 200];
        return [lon, lat];
      },
      30,
    );
    expect(projected.parts).toEqual([
      [
        [-100, 40],
        [-101, 41],
      ],
      [
        [20, 200],
        [20, 200],
      ],
    ]);
  });
});
