import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { clearVisits, deleteVisit, loadVisits, replaceAllVisits, resetVisitStoreForTests, saveVisit } from "./storage";
import type { VisitRecord } from "./types";

const visit: VisitRecord = {
  placeId: "state:CA",
  category: "state",
  visited: true,
  visitedOn: "2024-06-01",
  note: "Coast",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

describe("visit storage", () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    resetVisitStoreForTests();
  });

  it("saves, reloads, replaces, and clears records", async () => {
    expect(await loadVisits()).toEqual([]);
    await saveVisit(visit);
    await saveVisit({ ...visit, note: "Updated" });
    await saveVisit({ ...visit, placeId: "park:yell", category: "park", note: "Park" });
    const saved = await loadVisits();
    expect(saved).toHaveLength(2);
    expect(saved.find((item) => item.placeId === "state:CA")?.note).toBe("Updated");

    await deleteVisit("park:yell");
    expect(await loadVisits()).toHaveLength(1);

    await replaceAllVisits([{ ...visit, placeId: "state:NY", note: "Only" }]);
    expect(await loadVisits()).toEqual([{ ...visit, placeId: "state:NY", note: "Only" }]);

    await clearVisits();
    expect(await loadVisits()).toEqual([]);
  });
});
