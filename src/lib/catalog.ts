import bywaysFile from "../data/byways.json" with { type: "json" };
import { cities } from "../data/cities";
import parksFile from "../data/parks.json" with { type: "json" };
import { areaName, type RegionId, states } from "../data/states";
import { strings } from "../i18n";
import { makePlaceId } from "./ids";
import type { ProgressCatalog } from "./progress";
import type { Category, Designation } from "./types";

export type Place = {
  id: string;
  category: Category;
  name: string;
  states: string[];
  region?: RegionId;
  lat?: number;
  lon?: number;
  designations?: Designation[];
  searchText: string;
};

function designationsOf(values: readonly string[]): Designation[] {
  return values.map((value) => {
    if (value !== "all-american-road" && value !== "national-scenic-byway") {
      throw new Error(`Unknown byway designation: ${value}`);
    }
    return value;
  });
}

function designationLabels(values: readonly Designation[], separator = " "): string {
  return values.map((value) => strings.designations[value]).join(separator);
}

const statePlaces: Place[] = states.map((state) => ({
  id: makePlaceId("state", state.id),
  category: "state",
  name: state.name,
  states: [state.id],
  region: state.region,
  searchText: [state.name, state.id, strings.regions[state.region]].join(" "),
}));

const parkPlaces: Place[] = parksFile.parks.map((park) => ({
  id: makePlaceId("park", park.id),
  category: "park",
  name: park.name,
  states: park.states,
  lat: park.lat,
  lon: park.lon,
  searchText: [park.name, park.npsCode, ...park.states.map(areaName)].join(" "),
}));

const cityPlaces: Place[] = cities.map((city) => ({
  id: makePlaceId("city", city.id),
  category: "city",
  name: city.name,
  states: [city.state],
  lat: city.lat,
  lon: city.lon,
  searchText: [city.name, city.state, areaName(city.state)].join(" "),
}));

const drivePlaces: Place[] = bywaysFile.byways.map((byway) => {
  const designations = designationsOf(byway.designations);
  return {
    id: makePlaceId("byway", byway.id),
    category: "byway" as const,
    name: byway.name,
    states: byway.states,
    designations,
    searchText: [byway.name, designationLabels(designations), ...byway.states.map(areaName)].join(" "),
  };
});

export const places: Place[] = [...statePlaces, ...parkPlaces, ...cityPlaces, ...drivePlaces];

export const placesById = new Map(places.map((place) => [place.id, place]));

export const placesByCategory: Record<Category, Place[]> = {
  state: statePlaces,
  park: parkPlaces,
  city: cityPlaces,
  byway: drivePlaces,
};

function idsFor(category: Category): string[] {
  return placesByCategory[category].map((place) => place.id);
}

const statesByRegion: Record<RegionId, string[]> = {
  northeast: [],
  midwest: [],
  south: [],
  west: [],
};
for (const state of states) {
  statesByRegion[state.region].push(makePlaceId("state", state.id));
}

export const progressCatalog: ProgressCatalog = {
  stateIds: idsFor("state"),
  statesByRegion,
  parkIds: idsFor("park"),
  cityIds: idsFor("city"),
  bywayIds: idsFor("byway"),
};

export const knownPlaceIds = new Set(places.map((place) => place.id));

export function placeSubtitle(place: Place): string {
  if (place.category === "state" && place.region) return strings.regions[place.region];
  const areas = place.states.map(areaName).join(", ");
  if (place.designations && place.designations.length > 0) {
    return `${designationLabels(place.designations, " · ")} · ${areas}`;
  }
  return areas;
}
