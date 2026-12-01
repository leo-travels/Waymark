import { useMemo, useState } from "react";
import { useOutletContext } from "react-router";
import type { ShellControls } from "../components/AppShell";
import { FilterChip, FilterRow, PlaceList, SearchField } from "../components/PlaceList";
import { strings } from "../i18n";
import { placesByCategory } from "../lib/catalog";
import { matchesQuery } from "../lib/search";
import { useDashboard, usePlaceToggle } from "../visits/useVisits";

export function CitiesScreen() {
  const { openPlace } = useOutletContext<ShellControls>();
  const { visits, toggle } = usePlaceToggle();
  const dashboard = useDashboard();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "visited" | "remaining">("all");
  const places = useMemo(
    () =>
      placesByCategory.city.filter((place) => {
        const visited = visits[place.id]?.visited === true;
        if (status === "visited" && !visited) return false;
        if (status === "remaining" && visited) return false;
        return matchesQuery(place.searchText, query);
      }),
    [query, status, visits],
  );

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-display text-4xl leading-none">{strings.citiesScreen.title}</h1>
        <p className="mt-2 font-display text-3xl">{strings.progress.percent(dashboard.cities.percent)}</p>
        <p className="text-muted-foreground">{strings.progress.countOf(dashboard.cities.visited, dashboard.cities.total)}</p>
        <p className="mt-1 text-sm text-muted-foreground">{strings.citiesScreen.intro}</p>
      </header>
      <SearchField value={query} onChange={setQuery} label={strings.citiesScreen.search} />
      <FilterRow>
        {(["all", "visited", "remaining"] as const).map((id) => (
          <FilterChip key={id} selected={status === id} onClick={() => setStatus(id)}>
            {strings.filters[id]}
          </FilterChip>
        ))}
      </FilterRow>
      <PlaceList places={places} visits={visits} query={query} onOpen={openPlace} onToggle={(place) => void toggle(place)} />
    </div>
  );
}
