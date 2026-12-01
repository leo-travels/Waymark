import { useContext, useMemo } from "react";
import { placesById, progressCatalog } from "../lib/catalog";
import type { Place } from "../lib/catalog";
import { buildDashboard } from "../lib/progress";
import { VisitContext } from "./context";

export function useVisits() {
  const value = useContext(VisitContext);
  if (!value) throw new Error("useVisits must be used inside VisitProvider");
  return value;
}

export function useDashboard() {
  const { visits } = useVisits();
  return useMemo(() => buildDashboard(visits, progressCatalog), [visits]);
}

export function usePlaceToggle() {
  const { visits, upsert, remove } = useVisits();

  async function toggle(place: Place) {
    const existing = visits[place.id];
    const visited = existing?.visited !== true;
    if (!visited && !existing?.visitedOn && !existing?.note) {
      await remove(place.id);
      return;
    }
    await upsert({
      placeId: place.id,
      category: place.category,
      visited,
      visitedOn: existing?.visitedOn ?? null,
      note: existing?.note ?? "",
      updatedAt: new Date().toISOString(),
    });
  }

  return { visits, toggle, placeById: placesById };
}
