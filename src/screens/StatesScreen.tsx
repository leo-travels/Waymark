import { useMemo, useState } from "react";
import { useOutletContext } from "react-router";
import type { ShellControls } from "../components/AppShell";
import { FilterChip, FilterRow, PlaceList, SearchField } from "../components/PlaceList";
import { StateMap } from "../components/StateMap";
import { strings } from "../i18n";
import { placesByCategory } from "../lib/catalog";
import { matchesQuery } from "../lib/search";
import type { RegionId } from "../data/states";
import { useDashboard, usePlaceToggle } from "../visits/useVisits";

const regions: (RegionId | "all")[] = ["all", "northeast", "midwest", "south", "west"];

export function StatesScreen() {
  const { openPlace, activePlaceId } = useOutletContext<ShellControls>();
  const { visits, toggle } = usePlaceToggle();
  const dashboard = useDashboard();
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<RegionId | "all">("all");
  const places = useMemo(
    () =>
      placesByCategory.state.filter((place) => {
        if (region !== "all" && place.region !== region) return false;
        return matchesQuery(place.searchText, query);
      }),
    [query, region],
  );

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-display text-4xl leading-none">{strings.statesScreen.title}</h1>
        <p className="mt-2 text-muted-foreground">
          {strings.progress.countOf(dashboard.states.visited, dashboard.states.total)}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{strings.statesScreen.intro}</p>
      </header>
      <StateMap visits={visits} region={region} activeId={activePlaceId} onOpen={openPlace} />
      <FilterRow>
        {regions.map((id) => (
          <FilterChip key={id} selected={region === id} onClick={() => setRegion(id)}>
            {id === "all" ? strings.regions.all : strings.regions[id]}
          </FilterChip>
        ))}
      </FilterRow>
      <SearchField value={query} onChange={setQuery} label={strings.list.search} />
      <PlaceList places={places} visits={visits} query={query} onOpen={openPlace} onToggle={(place) => void toggle(place)} />
    </div>
  );
}
