import { describe, expect, it } from "vitest";
import { cities } from "../data/cities";
import bywaysFile from "../data/byways.json" with { type: "json" };
import parksFile from "../data/parks.json" with { type: "json" };
import { areaName, extraAreaNames, stateByFips, states } from "../data/states";
import { placesByCategory, placesById } from "./catalog";
import { projectStates, stateMapCollection } from "./usMap";

const stateCodes = new Set(states.map((state) => state.id));
const areaCodes = new Set([...stateCodes, ...Object.keys(extraAreaNames)]);

describe("states", () => {
  it("lists the 50 states in four Census regions", () => {
    expect(states).toHaveLength(50);
    expect(new Set(states.map((state) => state.id)).size).toBe(50);
    expect(new Set(states.map((state) => state.fips)).size).toBe(50);
    const counts = { northeast: 0, midwest: 0, south: 0, west: 0 };
    for (const state of states) counts[state.region] += 1;
    expect(counts).toEqual({ northeast: 9, midwest: 12, south: 16, west: 13 });
    expect(states.find((state) => state.id === "ME")?.region).toBe("northeast");
    expect(states.find((state) => state.id === "OH")?.region).toBe("midwest");
    expect(states.find((state) => state.id === "TX")?.region).toBe("south");
    expect(states.find((state) => state.id === "AK")?.region).toBe("west");
    expect(states.find((state) => state.id === "HI")?.region).toBe("west");
  });

  it("matches every state to a shape on the Census map", () => {
    expect(stateMapCollection.features).toHaveLength(51);
    const fips = new Set(stateMapCollection.features.map((feature) => String(feature.id).padStart(2, "0")));
    for (const state of states) expect(fips.has(state.fips)).toBe(true);
    expect(fips.has("11")).toBe(true);
    const projected = projectStates(360, 230);
    expect(projected).toHaveLength(51);
    expect(new Set(projected.map((shape) => shape.fips))).toEqual(fips);
    expect(projected.every((shape) => shape.d.length > 0)).toBe(true);
    expect(stateByFips.has("11")).toBe(false);
  });
});

describe("parks", () => {
  it("has the 64 official national parks, including Chiricahua", () => {
    expect(parksFile.parks).toHaveLength(64);
    const ids = parksFile.parks.map((park) => park.id);
    expect(new Set(ids).size).toBe(64);
    const chiricahua = parksFile.parks.find((park) => park.id === "chir");
    expect(chiricahua).toMatchObject({ name: "Chiricahua National Park", states: ["AZ"], npsCode: "CHIR" });
    expect(parksFile.parks.find((park) => park.id === "yell")?.states).toEqual(["ID", "MT", "WY"]);
    expect(parksFile.parks.find((park) => park.id === "jeff")?.states).toEqual(["MO", "IL"]);
    expect(parksFile.parks.find((park) => park.id === "grsm")?.states).toEqual(["NC", "TN"]);
    expect(parksFile.parks.find((park) => park.id === "deva")?.states).toEqual(["CA", "NV"]);
    expect(parksFile.parks.find((park) => park.id === "neri")?.states).toEqual(["WV"]);
    expect(parksFile.parks.find((park) => park.id === "npsa")?.states).toEqual(["AS"]);
    expect(parksFile.parks.find((park) => park.id === "viis")?.states).toEqual(["VI"]);
    const sequoia = parksFile.parks.find((park) => park.id === "sequ");
    const kings = parksFile.parks.find((park) => park.id === "kica");
    expect(sequoia && kings && sequoia.lat !== kings.lat).toBe(true);
    for (const park of parksFile.parks) {
      expect(park.name.length).toBeGreaterThan(0);
      expect(park.states.length).toBeGreaterThan(0);
      expect(park.states.every((code) => areaCodes.has(code))).toBe(true);
      expect(park.lat).toBeGreaterThanOrEqual(-20);
      expect(park.lat).toBeLessThanOrEqual(72);
      expect(park.lon).toBeGreaterThanOrEqual(-180);
      expect(park.lon).toBeLessThanOrEqual(-64);
      expect(placesById.get(`park:${park.id}`)?.name).toBe(park.name);
    }
  });
});

describe("cities", () => {
  it("is a curated name list with census coordinates and no population", () => {
    expect(cities.length).toBeGreaterThanOrEqual(30);
    expect(cities.length).toBeLessThanOrEqual(80);
    expect(new Set(cities.map((city) => city.id)).size).toBe(cities.length);
    const names = new Set(cities.map((city) => city.name));
    expect(names.has("New York")).toBe(true);
    expect(names.has("Honolulu")).toBe(true);
    expect(names.has("Anchorage")).toBe(true);
    expect(names.has("Washington")).toBe(true);
    for (const city of cities) {
      expect(Object.keys(city).sort()).toEqual(["censusGeoid", "id", "lat", "lon", "name", "state"]);
      expect("population" in city).toBe(false);
      expect(city.state === "DC" || stateCodes.has(city.state)).toBe(true);
      expect(city.lat).toBeGreaterThanOrEqual(18);
      expect(city.lat).toBeLessThanOrEqual(72);
      expect(city.lon).toBeGreaterThanOrEqual(-161);
      expect(city.lon).toBeLessThanOrEqual(-66);
      expect(areaName(city.state).length).toBeGreaterThan(0);
    }
  });
});

describe("byways", () => {
  it("includes the full FHWA directory of 184 byways", () => {
    expect(bywaysFile.byways).toHaveLength(184);
    expect(new Set(bywaysFile.byways.map((byway) => byway.id)).size).toBe(184);
    const route66 = bywaysFile.byways.find((byway) => byway.name === "Historic Route 66");
    expect(route66?.designations).toEqual(["all-american-road", "national-scenic-byway"]);
    const palisades = bywaysFile.byways.filter((byway) => byway.name === "Palisades Scenic Byway");
    expect(palisades.map((byway) => byway.states)).toEqual([["NJ"], ["NY"]]);
    const covered = new Set(bywaysFile.byways.flatMap((byway) => byway.states));
    expect(covered.has("HI")).toBe(false);
    expect(covered.has("TX")).toBe(false);
    expect(covered.size).toBe(48);
    for (const byway of bywaysFile.byways) {
      expect(byway.name.length).toBeGreaterThan(0);
      expect(byway.states.length).toBeGreaterThan(0);
      expect(byway.states.every((code) => stateCodes.has(code))).toBe(true);
      expect(byway.designations.length).toBeGreaterThan(0);
      expect(
        byway.designations.every(
          (designation) => designation === "all-american-road" || designation === "national-scenic-byway",
        ),
      ).toBe(true);
    }
    expect(placesByCategory.byway).toHaveLength(184);
    expect(placesByCategory.state).toHaveLength(50);
    expect(placesByCategory.park).toHaveLength(64);
    expect(placesByCategory.city).toHaveLength(cities.length);
  });
});
