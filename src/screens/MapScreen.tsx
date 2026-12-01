import { useLocation, useOutletContext, useSearchParams } from "react-router";
import type { ShellControls } from "../components/AppShell";
import { TravelMap } from "../components/TravelMap";
import { strings } from "../i18n";
import { placeFromFocus, readFocusNonce } from "../lib/mapFocus";
import { useVisits } from "../visits/useVisits";

export function MapScreen() {
  const { openPlace } = useOutletContext<ShellControls>();
  const { visits } = useVisits();
  const [params] = useSearchParams();
  const location = useLocation();
  const focus = placeFromFocus(params.get("focus"));

  return (
    <div className="space-y-3">
      <header>
        <h1 className="font-display text-4xl leading-none">{strings.mapScreen.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{strings.mapScreen.intro}</p>
      </header>
      <TravelMap visits={visits} focus={focus} focusNonce={readFocusNonce(location.state)} onOpen={openPlace} />
    </div>
  );
}
