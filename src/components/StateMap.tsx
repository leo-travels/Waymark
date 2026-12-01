import { useEffect, useMemo, useRef, useState } from "react";
import { strings } from "../i18n";
import { placesByCategory } from "../lib/catalog";
import { stateByFips, type RegionId } from "../data/states";
import type { VisitRecord } from "../lib/types";
import { projectStates } from "../lib/usMap";

const SMALL_STATE_IDS = ["RI", "DE", "CT", "NJ", "MD", "MA", "NH", "VT"];

export function StateMap({
  visits,
  region,
  activeId,
  onOpen,
}: {
  visits: Record<string, VisitRecord | undefined>;
  region: RegionId | "all";
  activeId: string | null;
  onOpen: (placeId: string) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const next = Math.floor(entries[0]?.contentRect.width ?? 0);
      setWidth(next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const height = Math.max(180, Math.round(width * 0.64));
  const shapes = useMemo(() => (width > 0 ? projectStates(width, height) : []), [width, height]);
  const shortcuts = SMALL_STATE_IDS.map((id) => placesByCategory.state.find((place) => place.states[0] === id)).filter(
    (place) => place !== undefined,
  );

  return (
    <div className="space-y-3">
      <div ref={frame} className="overflow-hidden rounded-2xl border bg-[#d7e6ec]">
        {width > 0 ? (
          <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="group" aria-label={strings.statesScreen.mapLabel}>
            {shapes.map((shape) => {
              const state = stateByFips.get(shape.fips);
              if (!state) {
                return <path key={shape.fips} d={shape.d} fill="#d9d0c4" stroke="#fbf8f3" strokeWidth={1} />;
              }
              const placeId = `state:${state.id}`;
              const visited = visits[placeId]?.visited === true;
              const dimmed = region !== "all" && state.region !== region;
              return (
                <path
                  key={shape.fips}
                  d={shape.d}
                  fill={visited ? "#2f6d50" : "#e7dfd0"}
                  stroke={activeId === placeId ? "#1e4a38" : "#fbf8f3"}
                  strokeWidth={activeId === placeId ? 2 : 1}
                  opacity={dimmed ? 0.35 : 1}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${state.name}, ${visited ? strings.list.checked : strings.list.notYet}`}
                  onClick={() => onOpen(placeId)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onOpen(placeId);
                    }
                  }}
                >
                  <title>{state.name}</title>
                </path>
              );
            })}
          </svg>
        ) : (
          <div className="h-48" />
        )}
      </div>
      <div className="flex gap-4 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-sm bg-[#2f6d50]" />
          {strings.statesScreen.legendOn}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-sm bg-[#e7dfd0] ring-1 ring-border" />
          {strings.statesScreen.legendOff}
        </span>
      </div>
      <div>
        <p className="mb-2 text-sm text-muted-foreground">{strings.statesScreen.small}</p>
        <div className="flex gap-2 overflow-x-auto">
          {shortcuts.map((place) => {
            const visited = visits[place.id]?.visited === true;
            return (
              <button
                key={place.id}
                type="button"
                className={
                  visited
                    ? "h-11 shrink-0 rounded-full bg-primary px-3 text-sm font-medium text-primary-foreground"
                    : "h-11 shrink-0 rounded-full bg-card px-3 text-sm font-medium ring-1 ring-border"
                }
                onClick={() => onOpen(place.id)}
                aria-label={strings.list.open(place.name)}
              >
                {place.states[0]}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{strings.statesScreen.dc}</p>
    </div>
  );
}
