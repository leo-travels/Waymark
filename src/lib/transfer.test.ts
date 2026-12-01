import { describe, expect, it } from "vitest";
import type { VisitRecord } from "./types";
import {
  NOTE_LIMIT,
  TRANSFER_MAX_CHARS,
  mergeVisits,
  parseTransfer,
  serializeVisits,
} from "./transfer";

const known = new Set(["state:CA", "state:NY", "park:yell"]);
const now = "2026-12-01T12:00:00.000Z";

function visit(overrides: Partial<VisitRecord> = {}): VisitRecord {
  return {
    placeId: "state:CA",
    category: "state",
    visited: true,
    visitedOn: "2024-06-01",
    note: "Pacific",
    updatedAt: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

function file(visits: unknown[], extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ app: "waymark", version: 1, exportedAt: now, visits, ...extra });
}

describe("parseTransfer", () => {
  it("round-trips a backup and keeps the last duplicate", () => {
    const original = [visit(), visit({ placeId: "park:yell", category: "park", note: "  first  " })];
    const text = serializeVisits(original, now);
    const parsed = parseTransfer(text, known, now);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.visits.map((item) => item.placeId)).toEqual(["park:yell", "state:CA"]);
    expect(parsed.visits.find((item) => item.placeId === "park:yell")?.note).toBe("first");

    const duplicated = file([
      visit({ note: "old" }),
      visit({ note: "new", visitedOn: null }),
    ]);
    const second = parseTransfer(duplicated, known, now);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.visits).toHaveLength(1);
    expect(second.visits[0]).toMatchObject({ note: "new", visitedOn: null });
  });

  it("skips unknown places and rejects a malformed backup", () => {
    const parsed = parseTransfer(
      file([visit(), { ...visit({ placeId: "state:ZZ" }), category: "state" }]),
      known,
      now,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.visits).toHaveLength(1);
    expect(parsed.skippedUnknown).toEqual(["state:ZZ"]);

    expect(parseTransfer("{", known, now)).toMatchObject({ ok: false, code: "not-json" });
    expect(parseTransfer("[]", known, now)).toMatchObject({ ok: false, code: "not-object" });
    expect(parseTransfer(JSON.stringify({ app: "other", version: 1, visits: [] }), known, now)).toMatchObject({
      ok: false,
      code: "wrong-app",
    });
    expect(parseTransfer(JSON.stringify({ app: "waymark", version: 2, visits: [] }), known, now)).toMatchObject({
      ok: false,
      code: "wrong-version",
      detail: "2",
    });
    expect(parseTransfer(file("nope" as unknown as unknown[]), known, now)).toMatchObject({
      ok: false,
      code: "visits-not-array",
    });
    expect(parseTransfer(file([visit({ visitedOn: "2024-02-31" })]), known, now)).toMatchObject({
      ok: false,
      code: "invalid-date",
    });
    expect(parseTransfer(file([visit({ visitedOn: "2024-02-29" })]), known, now).ok).toBe(true);
    expect(parseTransfer(file([visit({ note: "x".repeat(NOTE_LIMIT + 1) })]), known, now)).toMatchObject({
      ok: false,
      code: "note-too-long",
    });
    expect(parseTransfer(file([{ ...visit(), category: "park" }]), known, now)).toMatchObject({
      ok: false,
      code: "category-mismatch",
    });
    expect(parseTransfer("x".repeat(TRANSFER_MAX_CHARS + 1), known, now)).toMatchObject({
      ok: false,
      code: "too-big",
    });
  });
});

describe("mergeVisits", () => {
  it("merges by place id or replaces the whole list", () => {
    const existing = [visit(), visit({ placeId: "state:NY", note: "east" })];
    const incoming = [visit({ note: "updated" }), visit({ placeId: "park:yell", category: "park" })];
    expect(mergeVisits(existing, incoming, "merge").map((item) => [item.placeId, item.note])).toEqual([
      ["state:CA", "updated"],
      ["state:NY", "east"],
      ["park:yell", "Pacific"],
    ]);
    expect(mergeVisits(existing, incoming, "replace")).toEqual(incoming);
  });
});
