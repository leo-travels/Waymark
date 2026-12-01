import { useMemo, useState } from "react";
import { useOutletContext } from "react-router";
import type { ShellControls } from "../components/AppShell";
import { FilterChip, FilterRow, PlaceList, SearchField } from "../components/PlaceList";
import { strings } from "../i18n";
import { placesByCategory } from "../lib/catalog";
import type { Designation } from "../lib/types";
import { matchesQuery } from "../lib/search";
import { useDashboard, usePlaceToggle } from "../visits/useVisits";

export function DrivesScreen() {
  const { openPlace } = useOutletContext<ShellControls>();
  const { visits, toggle } = usePlaceToggle();
  const dashboard = useDashboard();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "visited" | "remaining">("all");
  const [designation, setDesignation] = useState<Designation | "all">("all");
  const places = useMemo(
    () =>
      placesByCategory.byway.filter((place) => {
        const visited = visits[place.id]?.visited === true;
        if (status === "visited" && !visited) return false;
        if (status === "remaining" && visited) return false;
        if (designation !== "all" && !place.designations?.includes(designation)) return false;
        return matchesQuery(place.searchText, query);
      }),
    [designation, query, status, visits],
  );

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-display text-4xl leading-none">{strings.drivesScreen.title}</h1>
        <p className="mt-2 text-muted-foreground">{strings.progress.countOf(dashboard.drives.visited, dashboard.drives.total)}</p>
        <p className="mt-1 text-sm text-muted-foreground">{strings.drivesScreen.intro}</p>
      </header>
      <SearchField value={query} onChange={setQuery} label={strings.drivesScreen.search} />
      <FilterRow>
        {(["all", "visited", "remaining"] as const).map((id) => (
          <FilterChip key={id} selected={status === id} onClick={() => setStatus(id)}>
            {strings.filters[id]}
          </FilterChip>
        ))}
      </FilterRow>
      <FilterRow>
        {(["all", "all-american-road", "national-scenic-byway"] as const).map((id) => (
          <FilterChip key={id} selected={designation === id} onClick={() => setDesignation(id)}>
            {id === "all" ? strings.designations.all : strings.designations[id]}
          </FilterChip>
        ))}
      </FilterRow>
      <PlaceList places={places} visits={visits} query={query} onOpen={openPlace} onToggle={(place) => void toggle(place)} />
    </div>
  );
}
