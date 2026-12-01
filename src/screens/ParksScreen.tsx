import { useMemo, useState } from "react";
import { useOutletContext } from "react-router";
import type { ShellControls } from "../components/AppShell";
import { FilterChip, FilterRow, PlaceList, SearchField } from "../components/PlaceList";
import { strings } from "../i18n";
import { placesByCategory } from "../lib/catalog";
import { areaName } from "../data/states";
import { matchesQuery } from "../lib/search";
import { useDashboard, usePlaceToggle } from "../visits/useVisits";

export function ParksScreen() {
  const { openPlace } = useOutletContext<ShellControls>();
  const { visits, toggle } = usePlaceToggle();
  const dashboard = useDashboard();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "visited" | "remaining">("all");
  const [stateCode, setStateCode] = useState("all");
  const stateOptions = useMemo(() => {
    const codes = new Set(placesByCategory.park.flatMap((place) => place.states));
    return [...codes].sort((a, b) => areaName(a).localeCompare(areaName(b)));
  }, []);
  const places = useMemo(
    () =>
      placesByCategory.park.filter((place) => {
        const visited = visits[place.id]?.visited === true;
        if (status === "visited" && !visited) return false;
        if (status === "remaining" && visited) return false;
        if (stateCode !== "all" && !place.states.includes(stateCode)) return false;
        return matchesQuery(place.searchText, query);
      }),
    [query, stateCode, status, visits],
  );

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-display text-4xl leading-none">{strings.parksScreen.title}</h1>
        <p className="mt-2 text-muted-foreground">{strings.progress.countOf(dashboard.parks.visited, dashboard.parks.total)}</p>
        <p className="mt-1 text-sm text-muted-foreground">{strings.parksScreen.intro}</p>
      </header>
      <SearchField value={query} onChange={setQuery} label={strings.parksScreen.search} />
      <FilterRow>
        {(["all", "visited", "remaining"] as const).map((id) => (
          <FilterChip key={id} selected={status === id} onClick={() => setStatus(id)}>
            {strings.filters[id]}
          </FilterChip>
        ))}
      </FilterRow>
      <label className="block text-sm">
        <span className="mb-1 block text-muted-foreground">{strings.filters.state}</span>
        <select
          value={stateCode}
          onChange={(event) => setStateCode(event.target.value)}
          className="h-12 w-full rounded-lg border bg-card px-3 text-base"
        >
          <option value="all">{strings.filters.anyState}</option>
          {stateOptions.map((code) => (
            <option key={code} value={code}>
              {areaName(code)}
            </option>
          ))}
        </select>
      </label>
      <PlaceList places={places} visits={visits} query={query} onOpen={openPlace} onToggle={(place) => void toggle(place)} />
    </div>
  );
}
