import { describe, expect, it } from "vitest";
import { buildDashboard, percent, type ProgressCatalog } from "./progress";
import type { VisitMap } from "./types";

const catalog: ProgressCatalog = {
  stateIds: ["state:CA", "state:NY", "state:TX", "state:OH"],
  statesByRegion: {
    northeast: ["state:NY"],
    midwest: ["state:OH"],
    south: ["state:TX"],
    west: ["state:CA"],
  },
  parkIds: ["park:yell", "park:yose", "park:zion"],
  cityIds: ["city:a", "city:b", "city:c"],
  bywayIds: ["byway:1", "byway:2"],
};

function visits(ids: readonly string[]): VisitMap {
  return Object.fromEntries(ids.map((id) => [id, { visited: true }]));
}

describe("percent", () => {
  it("rounds visited over total and stays at zero when there is nothing to count", () => {
    expect(percent(0, 50)).toBe(0);
    expect(percent(1, 3)).toBe(33);
    expect(percent(2, 3)).toBe(67);
    expect(percent(40, 40)).toBe(100);
    expect(percent(1, 0)).toBe(0);
    expect(percent(0, 0)).toBe(0);
  });
});

describe("buildDashboard", () => {
  it("counts only visited records and ignores other categories", () => {
    const dashboard = buildDashboard(
      {
        "state:CA": { visited: true },
        "state:NY": { visited: false },
        "park:yell": { visited: true },
        "city:a": { visited: true },
      },
      catalog,
    );
    expect(dashboard.states).toEqual({ visited: 1, total: 4, percent: 25 });
    expect(dashboard.parks).toEqual({ visited: 1, total: 3, percent: 33 });
    expect(dashboard.cities).toEqual({ visited: 1, total: 3, percent: 33 });
    expect(dashboard.drives).toEqual({ visited: 0, total: 2, percent: 0 });
    expect(dashboard.placesVisited).toBe(3);
  });

  it("earns threshold, region, coast, and four-corners badges from the counts", () => {
    const earned = new Set(
      buildDashboard(visits(["state:CA", "state:NY", "park:yell", "park:yose", "city:a", "city:b"]), catalog).badges
        .filter((badge) => badge.earned)
        .map((badge) => badge.id),
    );
    expect(earned).toEqual(
      new Set([
        "first-state",
        "region-northeast",
        "region-west",
        "first-park",
        "first-city",
        "half-cities",
        "coast-to-coast",
      ]),
    );

    const half = buildDashboard(visits(["city:a"]), catalog).badges.find((badge) => badge.id === "half-cities");
    expect(half).toMatchObject({ current: 1, target: 2, earned: false });

    const corners = buildDashboard(
      visits(["state:CA", "state:TX", "state:OH", "state:NY"]),
      catalog,
    ).badges.find((badge) => badge.id === "four-corners");
    expect(corners).toMatchObject({ current: 0, target: 4, earned: false });
  });

  it("earns every region badge only when each region is complete", () => {
    const dashboard = buildDashboard(visits(catalog.stateIds), catalog);
    const regions = dashboard.badges.filter((badge) => badge.id.startsWith("region-"));
    expect(regions.every((badge) => badge.earned)).toBe(true);
    expect(dashboard.badges.find((badge) => badge.id === "all-states")?.earned).toBe(true);

    const missingWest = buildDashboard(visits(["state:NY", "state:TX", "state:OH"]), catalog);
    expect(missingWest.badges.find((badge) => badge.id === "region-west")?.earned).toBe(false);
    expect(missingWest.badges.find((badge) => badge.id === "all-states")?.earned).toBe(false);
  });
});
