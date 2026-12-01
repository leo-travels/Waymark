import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { Building2, House, Info, Map, MapPinned, Route, Trees } from "lucide-react";
import { strings } from "../i18n";
import { placesById } from "../lib/catalog";
import { cn } from "../lib/utils";
import { useVisits } from "../visits/useVisits";
import { PlaceSheet } from "./PlaceSheet";

export type ShellControls = {
  openPlace: (placeId: string) => void;
  activePlaceId: string | null;
};

const tabs = [
  { to: "/", label: strings.nav.home, icon: House, end: true },
  { to: "/states", label: strings.nav.states, icon: Map, end: false },
  { to: "/parks", label: strings.nav.parks, icon: Trees, end: false },
  { to: "/cities", label: strings.nav.cities, icon: Building2, end: false },
  { to: "/drives", label: strings.nav.drives, icon: Route, end: false },
  { to: "/map", label: strings.nav.map, icon: MapPinned, end: false },
];

export function AppShell() {
  const { ready, error } = useVisits();
  const location = useLocation();
  const [selection, setSelection] = useState<{ id: string; path: string } | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const activePlaceId = selection?.path === location.pathname ? selection.id : null;
  const activePlace = activePlaceId ? placesById.get(activePlaceId) ?? null : null;

  return (
    <div className="min-h-dvh">
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-background">
        <header className="sticky top-0 z-20 bg-primary pt-[env(safe-area-inset-top)] text-primary-foreground">
          <div className="flex h-14 items-center justify-between px-4">
            <NavLink to="/" end className="font-display text-2xl tracking-tight">
              {strings.appName}
            </NavLink>
            <NavLink
              to="/about"
              aria-label={strings.nav.about}
              className={({ isActive }) =>
                cn("grid size-11 place-items-center rounded-full", isActive ? "bg-white/15" : "hover:bg-white/10")
              }
            >
              <Info />
            </NavLink>
          </div>
        </header>
        <main className="flex-1 px-4 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
          {error ? (
            <p className="mb-4 rounded-2xl border border-destructive/30 bg-card px-4 py-3 text-sm" role="alert">
              {error}
            </p>
          ) : null}
          {ready ? (
            <Outlet
              context={
                {
                  openPlace: (placeId: string) => setSelection({ id: placeId, path: location.pathname }),
                  activePlaceId,
                } satisfies ShellControls
              }
            />
          ) : (
            <p>{strings.loading}</p>
          )}
        </main>
        <nav
          aria-label={strings.nav.main}
          className="fixed bottom-0 left-1/2 z-30 w-full max-w-lg -translate-x-1/2 border-t bg-card pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-6">
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                    isActive ? "text-primary" : "text-muted-foreground",
                  )
                }
              >
                <tab.icon aria-hidden="true" className="size-5" />
                {tab.label}
              </NavLink>
            ))}
          </div>
        </nav>
        <PlaceSheet place={activePlace} onClose={() => setSelection(null)} />
      </div>
    </div>
  );
}
