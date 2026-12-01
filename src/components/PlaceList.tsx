import type { ReactNode } from "react";
import { MapPin } from "lucide-react";
import { useNavigate } from "react-router";
import { strings } from "../i18n";
import type { Place } from "../lib/catalog";
import { placeSubtitle } from "../lib/catalog";
import { formatYmd } from "../lib/dates";
import { showPlaceOnMap } from "../lib/mapFocus";
import type { VisitRecord } from "../lib/types";
import { Input } from "./ui/input";

export function SearchField({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <Input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={label}
      aria-label={label}
      className="h-12 bg-card px-3"
      type="search"
    />
  );
}

export function PlaceList({
  places,
  visits,
  query,
  onOpen,
  onToggle,
}: {
  places: Place[];
  visits: Record<string, VisitRecord | undefined>;
  query: string;
  onOpen: (placeId: string) => void;
  onToggle: (place: Place) => void;
}) {
  const navigate = useNavigate();
  if (places.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed px-4 py-8 text-center text-muted-foreground">
        {query.trim() ? strings.list.noMatches(query.trim()) : strings.list.noneInFilter}
      </p>
    );
  }

  return (
    <ul className="overflow-hidden rounded-2xl border bg-card">
      {places.map((place) => {
        const record = visits[place.id];
        const visited = record?.visited === true;
        const date = visited && record?.visitedOn ? formatYmd(record.visitedOn) : "";
        const canShowOnMap = place.category === "park" || place.category === "city" || place.category === "byway";
        return (
          <li key={place.id} className="flex items-stretch border-b last:border-b-0">
            <button
              type="button"
              className="grid w-14 shrink-0 place-items-center"
              aria-pressed={visited}
              aria-label={visited ? strings.list.unmark(place.name) : strings.list.mark(place.name)}
              onClick={() => void onToggle(place)}
            >
              <span
                className={
                  visited
                    ? "grid size-6 place-items-center rounded-full bg-primary text-xs text-primary-foreground"
                    : "size-6 rounded-full border-2 border-muted-foreground/40"
                }
              >
                {visited ? "✓" : ""}
              </span>
            </button>
            <button
              type="button"
              className="min-h-14 flex-1 py-3 pr-4 text-left"
              onClick={() => onOpen(place.id)}
              aria-label={strings.list.open(place.name)}
            >
              <span className="block font-medium leading-tight">{place.name}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                {placeSubtitle(place)}
                {date ? ` · ${date}` : ""}
                {visited && !date ? ` · ${strings.list.checked}` : ""}
              </span>
            </button>
            {canShowOnMap ? (
              <button
                type="button"
                className="grid min-h-14 w-12 shrink-0 place-items-center text-primary"
                aria-label={strings.list.showOnMap(place.name)}
                onClick={() => showPlaceOnMap(navigate, place.id)}
              >
                <MapPin aria-hidden="true" className="size-5" />
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function FilterRow({ children }: { children: ReactNode }) {
  return <div className="flex gap-2 overflow-x-auto pb-1">{children}</div>;
}

export function FilterChip({
  selected,
  children,
  onClick,
}: {
  selected: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={
        selected
          ? "h-10 shrink-0 rounded-full bg-primary px-3 text-sm font-medium text-primary-foreground"
          : "h-10 shrink-0 rounded-full bg-card px-3 text-sm font-medium text-foreground ring-1 ring-border"
      }
    >
      {children}
    </button>
  );
}
