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

export function assertBywayGeometry(value: unknown): BywayGeometryFile {
  if (!value || typeof value !== "object") throw new Error("Byway geometry is not an object");
  const file = value as Partial<BywayGeometryFile>;
  if (!file.routes || typeof file.routes !== "object" || !Array.isArray(file.missing)) {
    throw new Error("Byway geometry is missing routes");
  }
  return file as BywayGeometryFile;
}

export async function loadBywayGeometry(): Promise<BywayGeometryFile> {
  const module = (await import("../data/byway-geometry.json")) as { default?: unknown };
  return assertBywayGeometry(module.default ?? module);
}
