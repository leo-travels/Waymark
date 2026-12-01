import { describe, expect, it } from "vitest";
import bywaysFile from "../data/byways.json" with { type: "json" };
import geometryFile from "../data/byway-geometry.json" with { type: "json" };
import { placesByCategory, placesById } from "./catalog";
import { assertBywayGeometry, loadBywayGeometry } from "./bywayGeometry";
import { parsePlaceId } from "./ids";

const geometry = assertBywayGeometry(geometryFile);

describe("byway geometry", () => {
  it("matches every catalog byway id to a line from the FHWA layer", async () => {
    const loaded = await loadBywayGeometry();
    expect(geometry.source).toContain("FHWA_ScenicByways");
    expect(geometry.item).toContain("8bda53a21f8b4c7ca2fc76523ba2110a");
    expect(geometry.missing).toEqual([]);
    expect(loaded.missing).toEqual(geometry.missing);
    expect(Object.keys(loaded.routes)).toEqual(Object.keys(geometry.routes));

    const catalogIds = bywaysFile.byways.map((byway) => byway.id);
    expect(new Set(Object.keys(geometry.routes))).toEqual(new Set(catalogIds));

    for (const byway of bywaysFile.byways) {
      const placeId = `byway:${byway.id}`;
      expect(placesById.get(placeId)?.name).toBe(byway.name);
      expect(parsePlaceId(placeId)?.id).toBe(byway.id);
      const lines = geometry.routes[byway.id];
      expect(lines?.length).toBeGreaterThan(0);
      for (const line of lines ?? []) {
        expect(line.length).toBeGreaterThanOrEqual(2);
        for (const point of line) {
          expect(point).toHaveLength(2);
          const [lon, lat] = point;
          expect(lon).toBeGreaterThanOrEqual(-180);
          expect(lon).toBeLessThanOrEqual(-60);
          expect(lat).toBeGreaterThanOrEqual(15);
          expect(lat).toBeLessThanOrEqual(72);
        }
      }
    }
    expect(placesByCategory.byway).toHaveLength(catalogIds.length);
  });

  it("keeps California on Historic Route 66 and splits the two Palisades byways", () => {
    const route66 = bywaysFile.byways.find((byway) => byway.name === "Historic Route 66");
    expect(route66).toBeTruthy();
    const points = geometry.routes[route66!.id]!.flat();
    expect(points.some(([lon]) => lon < -114)).toBe(true);
    expect(points.some(([lon]) => lon > -95)).toBe(true);

    const palisades = bywaysFile.byways.filter((byway) => byway.name === "Palisades Scenic Byway");
    expect(palisades.map((byway) => byway.states)).toEqual([["NJ"], ["NY"]]);
    const lines = palisades.map((byway) => geometry.routes[byway.id]!);
    expect(JSON.stringify(lines[0])).not.toBe(JSON.stringify(lines[1]));
    for (const line of lines) {
      for (const [lon, lat] of line.flat()) {
        expect(lon).toBeLessThan(-73);
        expect(lon).toBeGreaterThan(-75.5);
        expect(lat).toBeGreaterThan(40);
        expect(lat).toBeLessThan(42);
      }
    }
  });

  it("rejects a file that is not geometry", () => {
    expect(() => assertBywayGeometry(null)).toThrow(/not an object/);
    expect(() => assertBywayGeometry({ routes: [] })).toThrow(/missing routes/);
  });

  it("rejects a route that is not a line of coordinate pairs", () => {
    expect(() => assertBywayGeometry({ ...geometry, routes: { ...geometry.routes, bad: [[[1, 2]]] } })).toThrow(/bad/);
    expect(() =>
      assertBywayGeometry({ ...geometry, routes: { ...geometry.routes, bad: [[["no", 2], [3, 4]]] } }),
    ).toThrow(/bad/);
    expect(() => assertBywayGeometry({ ...geometry, routes: { ...geometry.routes, bad: "none" } })).toThrow(/bad/);
  });
});
