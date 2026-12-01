import type { Category } from "./types";

const categories = new Set<Category>(["state", "park", "city", "byway"]);

export function makePlaceId(category: Category, id: string): string {
  return `${category}:${id}`;
}

export function parsePlaceId(value: string): { category: Category; id: string } | null {
  const index = value.indexOf(":");
  if (index <= 0) return null;
  const category = value.slice(0, index);
  const id = value.slice(index + 1);
  if (!id || !categories.has(category as Category)) return null;
  return { category: category as Category, id };
}
