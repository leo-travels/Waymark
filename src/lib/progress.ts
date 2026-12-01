import type { RegionId } from "../data/states";
import type { VisitMap } from "./types";

export type BadgeId =
  | "first-state"
  | "ten-states"
  | "twenty-five-states"
  | "all-states"
  | "region-northeast"
  | "region-midwest"
  | "region-south"
  | "region-west"
  | "first-park"
  | "ten-parks"
  | "twenty-five-parks"
  | "all-parks"
  | "first-city"
  | "half-cities"
  | "all-cities"
  | "first-byway"
  | "ten-byways"
  | "all-byways"
  | "coast-to-coast"
  | "four-corners";

export type CategoryProgress = {
  visited: number;
  total: number;
  percent: number;
};

export type BadgeStatus = {
  id: BadgeId;
  current: number;
  target: number;
  earned: boolean;
};

export type ProgressCatalog = {
  stateIds: readonly string[];
  statesByRegion: Record<RegionId, readonly string[]>;
  parkIds: readonly string[];
  cityIds: readonly string[];
  bywayIds: readonly string[];
};

export type Dashboard = {
  states: CategoryProgress;
  parks: CategoryProgress;
  cities: CategoryProgress;
  drives: CategoryProgress;
  placesVisited: number;
  badges: BadgeStatus[];
};

export const PACIFIC_STATE_IDS = ["AK", "HI", "CA", "OR", "WA"] as const;
export const ATLANTIC_STATE_IDS = [
  "ME",
  "NH",
  "MA",
  "RI",
  "CT",
  "NY",
  "NJ",
  "DE",
  "MD",
  "VA",
  "NC",
  "SC",
  "GA",
  "FL",
] as const;
export const FOUR_CORNERS_IDS = ["AZ", "CO", "NM", "UT"] as const;

export function countVisited(ids: readonly string[], visits: VisitMap): number {
  let visited = 0;
  for (const id of ids) {
    if (visits[id]?.visited) visited += 1;
  }
  return visited;
}

export function percent(visited: number, total: number): number {
  if (total <= 0 || visited <= 0) return 0;
  return Math.round((visited / total) * 100);
}

function categoryProgress(ids: readonly string[], visits: VisitMap): CategoryProgress {
  const visited = countVisited(ids, visits);
  return { visited, total: ids.length, percent: percent(visited, ids.length) };
}

function badge(id: BadgeId, current: number, target: number): BadgeStatus {
  return { id, current, target, earned: target > 0 && current >= target };
}

function sideCount(codes: readonly string[], visits: VisitMap): number {
  return codes.some((code) => visits[`state:${code}`]?.visited) ? 1 : 0;
}

export function buildDashboard(visits: VisitMap, catalog: ProgressCatalog): Dashboard {
  const states = categoryProgress(catalog.stateIds, visits);
  const parks = categoryProgress(catalog.parkIds, visits);
  const cities = categoryProgress(catalog.cityIds, visits);
  const drives = categoryProgress(catalog.bywayIds, visits);
  const region = (id: RegionId) => countVisited(catalog.statesByRegion[id], visits);
  const regionTarget = (id: RegionId) => catalog.statesByRegion[id].length;
  const coast = sideCount(PACIFIC_STATE_IDS, visits) + sideCount(ATLANTIC_STATE_IDS, visits);
  const corners = countVisited(
    FOUR_CORNERS_IDS.map((code) => `state:${code}`),
    visits,
  );

  const badges: BadgeStatus[] = [
    badge("first-state", states.visited, 1),
    badge("ten-states", states.visited, 10),
    badge("twenty-five-states", states.visited, 25),
    badge("all-states", states.visited, states.total),
    badge("region-northeast", region("northeast"), regionTarget("northeast")),
    badge("region-midwest", region("midwest"), regionTarget("midwest")),
    badge("region-south", region("south"), regionTarget("south")),
    badge("region-west", region("west"), regionTarget("west")),
    badge("first-park", parks.visited, 1),
    badge("ten-parks", parks.visited, 10),
    badge("twenty-five-parks", parks.visited, 25),
    badge("all-parks", parks.visited, parks.total),
    badge("first-city", cities.visited, 1),
    badge("half-cities", cities.visited, Math.ceil(cities.total / 2)),
    badge("all-cities", cities.visited, cities.total),
    badge("first-byway", drives.visited, 1),
    badge("ten-byways", drives.visited, 10),
    badge("all-byways", drives.visited, drives.total),
    badge("coast-to-coast", coast, 2),
    badge("four-corners", corners, FOUR_CORNERS_IDS.length),
  ];

  return {
    states,
    parks,
    cities,
    drives,
    placesVisited: states.visited + parks.visited + cities.visited + drives.visited,
    badges,
  };
}
