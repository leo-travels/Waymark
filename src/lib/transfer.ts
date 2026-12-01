import { isParseableTimestamp, isValidYmd } from "./dates";
import { parsePlaceId } from "./ids";
import type { Category, VisitRecord } from "./types";

export const TRANSFER_APP = "waymark";
export const TRANSFER_VERSION = 1;
export const NOTE_LIMIT = 500;
export const TRANSFER_MAX_CHARS = 2_000_000;

export type TransferErrorCode =
  | "not-json"
  | "not-object"
  | "wrong-app"
  | "wrong-version"
  | "visits-not-array"
  | "invalid-record"
  | "invalid-date"
  | "note-too-long"
  | "category-mismatch"
  | "too-big";

export type ParseResult =
  | { ok: true; visits: VisitRecord[]; skippedUnknown: string[] }
  | { ok: false; code: TransferErrorCode; detail?: string };

type TransferVisit = {
  placeId: string;
  category: Category;
  visited: boolean;
  visitedOn: string | null;
  note: string;
  updatedAt: string;
};

export function serializeVisits(visits: readonly VisitRecord[], exportedAt: string): string {
  const file = {
    app: TRANSFER_APP,
    version: TRANSFER_VERSION,
    exportedAt,
    visits: [...visits]
      .sort((a, b) => a.placeId.localeCompare(b.placeId))
      .map((visit) => ({
        placeId: visit.placeId,
        category: visit.category,
        visited: visit.visited,
        visitedOn: visit.visitedOn,
        note: visit.note,
        updatedAt: visit.updatedAt,
      })),
  };
  return JSON.stringify(file, null, 2);
}

export function parseTransfer(
  text: string,
  knownIds: ReadonlySet<string>,
  now = new Date().toISOString(),
): ParseResult {
  if (text.length > TRANSFER_MAX_CHARS) return { ok: false, code: "too-big" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, code: "not-json" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, code: "not-object" };
  }
  const record = parsed as Record<string, unknown>;
  if (record.app !== TRANSFER_APP) return { ok: false, code: "wrong-app" };
  if (record.version !== TRANSFER_VERSION) {
    return { ok: false, code: "wrong-version", detail: String(record.version) };
  }
  if (!Array.isArray(record.visits)) return { ok: false, code: "visits-not-array" };

  const exportedAt = typeof record.exportedAt === "string" && isParseableTimestamp(record.exportedAt)
    ? record.exportedAt
    : now;
  const byId = new Map<string, VisitRecord>();
  const skippedUnknown: string[] = [];

  for (let index = 0; index < record.visits.length; index += 1) {
    const built = readVisit(record.visits[index], index, exportedAt, now);
    if (!built.ok) return built;
    if (!knownIds.has(built.visit.placeId)) {
      skippedUnknown.push(built.visit.placeId);
      continue;
    }
    byId.set(built.visit.placeId, built.visit);
  }

  return { ok: true, visits: [...byId.values()], skippedUnknown };
}

function readVisit(
  value: unknown,
  index: number,
  exportedAt: string,
  now: string,
): { ok: true; visit: VisitRecord } | { ok: false; code: TransferErrorCode; detail?: string } {
  const label = `#${index + 1}`;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, code: "invalid-record", detail: label };
  }
  const row = value as Record<string, unknown>;
  if (typeof row.placeId !== "string" || row.placeId.length === 0) {
    return { ok: false, code: "invalid-record", detail: label };
  }
  const parts = parsePlaceId(row.placeId);
  if (!parts) return { ok: false, code: "invalid-record", detail: row.placeId };
  if (row.category !== parts.category) {
    return { ok: false, code: "category-mismatch", detail: row.placeId };
  }
  if (typeof row.visited !== "boolean") {
    return { ok: false, code: "invalid-record", detail: row.placeId };
  }
  let visitedOn: string | null = null;
  if (row.visitedOn !== null && row.visitedOn !== undefined && row.visitedOn !== "") {
    if (typeof row.visitedOn !== "string" || !isValidYmd(row.visitedOn)) {
      return { ok: false, code: "invalid-date", detail: row.placeId };
    }
    visitedOn = row.visitedOn;
  }
  if (typeof row.note !== "string") {
    return { ok: false, code: "invalid-record", detail: row.placeId };
  }
  const note = row.note.trim();
  if (note.length > NOTE_LIMIT) {
    return { ok: false, code: "note-too-long", detail: row.placeId };
  }
  const updatedAt =
    typeof row.updatedAt === "string" && isParseableTimestamp(row.updatedAt) ? row.updatedAt : exportedAt || now;
  const visit: TransferVisit = {
    placeId: row.placeId,
    category: parts.category,
    visited: row.visited,
    visitedOn,
    note,
    updatedAt,
  };
  return { ok: true, visit };
}

export function mergeVisits(
  existing: readonly VisitRecord[],
  incoming: readonly VisitRecord[],
  mode: "merge" | "replace",
): VisitRecord[] {
  if (mode === "replace") return [...incoming];
  const map = new Map(existing.map((visit) => [visit.placeId, visit]));
  for (const visit of incoming) map.set(visit.placeId, visit);
  return [...map.values()];
}
