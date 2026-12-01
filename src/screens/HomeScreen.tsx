import { Link, useOutletContext } from "react-router";
import { BackupPanel } from "../components/BackupPanel";
import type { ShellControls } from "../components/AppShell";
import { strings } from "../i18n";
import { placesById } from "../lib/catalog";
import { formatYmd } from "../lib/dates";
import type { BadgeId, CategoryProgress } from "../lib/progress";
import { useDashboard, useVisits } from "../visits/useVisits";
import { Progress } from "../components/ui/progress";

const groups: { title: string; ids: BadgeId[] }[] = [
  {
    title: strings.badges.groups.states,
    ids: ["first-state", "ten-states", "twenty-five-states", "all-states", "region-northeast", "region-midwest", "region-south", "region-west"],
  },
  {
    title: strings.badges.groups.parks,
    ids: ["first-park", "ten-parks", "twenty-five-parks", "all-parks"],
  },
  {
    title: strings.badges.groups.cities,
    ids: ["first-city", "half-cities", "all-cities"],
  },
  {
    title: strings.badges.groups.drives,
    ids: ["first-byway", "ten-byways", "all-byways"],
  },
  {
    title: strings.badges.groups.crossings,
    ids: ["coast-to-coast", "four-corners"],
  },
];

export function HomeScreen() {
  const dashboard = useDashboard();
  const { visits } = useVisits();
  const { openPlace } = useOutletContext<ShellControls>();
  const earned = dashboard.badges.filter((badge) => badge.earned).length;
  const recent = Object.values(visits)
    .filter((visit) => visit.visited && placesById.has(visit.placeId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-4xl leading-none">{strings.home.title}</h1>
        <p className="mt-2 text-muted-foreground">{strings.home.intro}</p>
      </header>
      <div className="grid gap-3">
        <ProgressLink to="/states" title={strings.progress.states} progress={dashboard.states} mode="count" />
        <ProgressLink to="/parks" title={strings.progress.parks} progress={dashboard.parks} mode="count" />
        <ProgressLink to="/cities" title={strings.progress.cities} progress={dashboard.cities} mode="percent" />
        <ProgressLink to="/drives" title={strings.progress.drives} progress={dashboard.drives} mode="count" />
      </div>
      <Link to="/map" className="block rounded-2xl border bg-card p-4">
        <h2 className="font-display text-2xl">{strings.mapScreen.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{strings.mapScreen.homeHint}</p>
      </Link>
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl">{strings.home.badges}</h2>
          <p className="text-sm text-muted-foreground">{strings.home.earned(earned, dashboard.badges.length)}</p>
        </div>
        {groups.map((group) => (
          <div key={group.title}>
            <h3 className="mb-2 text-sm font-semibold tracking-wide text-muted-foreground uppercase">{group.title}</h3>
            <ul className="grid grid-cols-2 gap-2">
              {group.ids.map((id) => {
                const badge = dashboard.badges.find((item) => item.id === id);
                if (!badge) return null;
                const [title, description] = strings.badges.items[id];
                const shown = Math.min(badge.current, badge.target);
                return (
                  <li
                    key={id}
                    className={
                      badge.earned
                        ? "rounded-2xl border border-primary/30 bg-card p-3"
                        : "rounded-2xl border bg-card/70 p-3 text-muted-foreground"
                    }
                  >
                    <p className={badge.earned ? "font-medium text-foreground" : "font-medium"}>{title}</p>
                    <p className="mt-1 text-xs leading-snug">{description}</p>
                    <p className="mt-2 font-display text-lg text-foreground">
                      {shown}
                      <span className="text-sm text-muted-foreground">/{badge.target}</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="font-display text-2xl">{strings.home.recent}</h2>
        {recent.length === 0 ? (
          <p className="rounded-2xl border border-dashed px-4 py-6 text-muted-foreground">{strings.home.recentEmpty}</p>
        ) : (
          <ul className="overflow-hidden rounded-2xl border bg-card">
            {recent.map((visit) => {
              const place = placesById.get(visit.placeId);
              if (!place) return null;
              return (
                <li key={visit.placeId} className="border-b last:border-b-0">
                  <button type="button" className="w-full px-4 py-3 text-left" onClick={() => openPlace(place.id)}>
                    <span className="block font-medium">{place.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {visit.visitedOn ? formatYmd(visit.visitedOn) : strings.list.checked}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <p className="text-sm text-muted-foreground">{strings.home.backupHint}</p>
      <BackupPanel />
    </div>
  );
}

function ProgressLink({
  to,
  title,
  progress,
  mode,
}: {
  to: string;
  title: string;
  progress: CategoryProgress;
  mode: "count" | "percent";
}) {
  return (
    <Link to={to} className="block rounded-2xl border bg-card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl">{title}</h2>
        <p className="font-display text-3xl leading-none">
          {mode === "percent" ? strings.progress.percent(progress.percent) : progress.visited}
          {mode === "count" ? (
            <span className="ml-1 text-base text-muted-foreground">{strings.progress.ofTotal(progress.total)}</span>
          ) : null}
        </p>
      </div>
      {mode === "percent" ? (
        <p className="mt-1 text-sm text-muted-foreground">{strings.progress.countOf(progress.visited, progress.total)}</p>
      ) : null}
      <Progress value={progress.percent} className="mt-3 h-2 bg-secondary" />
    </Link>
  );
}
