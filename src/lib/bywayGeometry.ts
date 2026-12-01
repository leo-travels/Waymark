export type LonLat = [number, number];

/** Each route is a list of lines, and each line is longitude, latitude pairs. */
export type BywayLines = LonLat[][];

export type BywayGeometryFile = {
  source: string;
  item: string;
  retrieved: string;
  license: string;
  simplify: string;
  note: string;
  missing: string[];
  routes: Record<string, BywayLines>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string") throw new Error(`Byway geometry is missing ${key}`);
  return value;
}

function isLonLat(value: unknown): value is LonLat {
  if (!Array.isArray(value) || value.length !== 2) return false;
  const [lon, lat] = value;
  return typeof lon === "number" && typeof lat === "number" && Number.isFinite(lon) && Number.isFinite(lat);
}

function isBywayLines(value: unknown): value is BywayLines {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every((line) => Array.isArray(line) && line.length >= 2 && line.every(isLonLat));
}

export function assertBywayGeometry(value: unknown): BywayGeometryFile {
  if (!isRecord(value)) throw new Error("Byway geometry is not an object");
  const routesValue = value.routes;
  const missingValue = value.missing;
  if (!isRecord(routesValue) || !Array.isArray(missingValue)) {
    throw new Error("Byway geometry is missing routes");
  }
  const routes: Record<string, BywayLines> = {};
  for (const [id, route] of Object.entries(routesValue)) {
    if (!isBywayLines(route)) throw new Error(`Byway ${id} is not a line`);
    routes[id] = route;
  }
  const missing: string[] = [];
  for (const id of missingValue) {
    if (typeof id !== "string") throw new Error("Byway geometry is missing routes");
    missing.push(id);
  }
  return {
    source: readString(value, "source"),
    item: readString(value, "item"),
    retrieved: readString(value, "retrieved"),
    license: readString(value, "license"),
    simplify: readString(value, "simplify"),
    note: readString(value, "note"),
    missing,
    routes,
  };
}

export async function loadBywayGeometry(): Promise<BywayGeometryFile> {
  const loaded: unknown = await import("../data/byway-geometry.json");
  const value = isRecord(loaded) && "default" in loaded ? loaded.default : loaded;
  return assertBywayGeometry(value);
}
