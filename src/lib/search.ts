export function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "");
}

export function matchesQuery(haystack: string, query: string): boolean {
  const needle = normalize(query).trim();
  if (!needle) return true;
  return normalize(haystack).includes(needle);
}
