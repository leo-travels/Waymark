import { LocateFixed, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { stateByFips } from "../data/states";
import { strings } from "../i18n";
import { placesByCategory, placesById, type Place } from "../lib/catalog";
import { loadBywayGeometry, type BywayGeometryFile } from "../lib/bywayGeometry";
import { makePlaceId } from "../lib/ids";
import { layerForPlace, withFocusLayer, type MapLayers } from "../lib/mapFocus";
import {
  HOME_CAMERA,
  cameraForBounds,
  cameraForPoint,
  panCamera,
  partsToPath,
  projectRoute,
  zoomCamera,
  type Bounds,
  type MapCamera,
} from "../lib/travelMap";
import type { VisitRecord } from "../lib/types";
import { projectStates, usProjection } from "../lib/usMap";
import { FilterChip, FilterRow } from "./PlaceList";

type DrawnRoute = {
  placeId: string;
  d: string;
  bounds: Bounds;
  span: number;
};

type DrawnPin = {
  place: Place;
  x: number;
  y: number;
};

const LAYERS: { id: keyof MapLayers; label: string }[] = [
  { id: "states", label: strings.mapScreen.states },
  { id: "parks", label: strings.mapScreen.parks },
  { id: "cities", label: strings.mapScreen.cities },
  { id: "byways", label: strings.mapScreen.byways },
];

export function TravelMap({
  visits,
  focus,
  focusNonce,
  onOpen,
}: {
  visits: Record<string, VisitRecord>;
  focus: Place | null;
  focusNonce: number;
  onOpen: (placeId: string) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [geometry, setGeometry] = useState<BywayGeometryFile | null>(null);
  const [geometryError, setGeometryError] = useState(false);
  const [layers, setLayers] = useState<MapLayers>({ states: true, parks: true, cities: true, byways: true });
  const [gesture, setGesture] = useState<MapCamera | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; x: number; y: number } | null>(null);
  const drag = useRef(0);
  const downTarget = useRef<Element | null>(null);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      setSize({ width: Math.floor(rect?.width ?? 0), height: Math.floor(rect?.height ?? 0) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadBywayGeometry()
      .then((file) => {
        if (!cancelled) setGeometry(file);
      })
      .catch(() => {
        if (!cancelled) setGeometryError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const { width, height } = size;
  const projection = useMemo(() => (width > 0 && height > 0 ? usProjection(width, height) : null), [width, height]);
  const shapes = useMemo(() => (width > 0 && height > 0 ? projectStates(width, height) : []), [width, height]);

  const routes = useMemo(() => {
    if (!projection || !geometry) return [];
    const maxJump = Math.max(48, Math.max(width, height) * 0.12);
    const project = (lon: number, lat: number) => {
      const point = projection([lon, lat]);
      return point ? ([point[0], point[1]] as [number, number]) : null;
    };
    const drawn: DrawnRoute[] = [];
    for (const [id, lines] of Object.entries(geometry.routes)) {
      const { parts, bounds } = projectRoute(lines, project, maxJump);
      if (!bounds) continue;
      const d = partsToPath(parts);
      if (!d) continue;
      drawn.push({
        placeId: makePlaceId("byway", id),
        d,
        bounds,
        span: Math.hypot(bounds.x1 - bounds.x0, bounds.y1 - bounds.y0),
      });
    }
    drawn.sort((a, b) => b.span - a.span);
    return drawn;
  }, [geometry, height, projection, width]);

  const pins = useMemo(() => {
    if (!projection) return [];
    const drawn: DrawnPin[] = [];
    for (const place of [...placesByCategory.city, ...placesByCategory.park]) {
      if (place.lat === undefined || place.lon === undefined) continue;
      const point = projection([place.lon, place.lat]);
      if (!point) continue;
      drawn.push({ place, x: point[0], y: point[1] });
    }
    return drawn;
  }, [projection]);

  const offMapParks = useMemo(() => {
    if (!projection) return [];
    return placesByCategory.park.filter((place) => {
      if (place.lat === undefined || place.lon === undefined) return true;
      return projection([place.lon, place.lat]) == null;
    });
  }, [projection]);

  const focusTarget = useMemo(() => {
    if (!projection || !focus) return null;
    if (focus.category === "byway") {
      const route = routes.find((item) => item.placeId === focus.id);
      return route ? { kind: "bounds" as const, bounds: route.bounds } : null;
    }
    if (focus.lat === undefined || focus.lon === undefined) return null;
    const point = projection([focus.lon, focus.lat]);
    if (!point) return null;
    return { kind: "point" as const, x: point[0], y: point[1] };
  }, [focus, projection, routes]);

  const selectionKey = `${focus?.id ?? ""}:${focusNonce}`;
  const [appliedSelection, setAppliedSelection] = useState(selectionKey);
  if (appliedSelection !== selectionKey) {
    setAppliedSelection(selectionKey);
    setPickedId(null);
    setLayers((current) => withFocusLayer(current, focus));
  }
  const fitKey = `${selectionKey}:${width}:${focusTarget ? "ready" : "wait"}`;
  const [appliedFit, setAppliedFit] = useState(fitKey);
  if (appliedFit !== fitKey) {
    setAppliedFit(fitKey);
    setGesture(null);
  }
  const highlightId = pickedId ?? focus?.id ?? null;
  const fitted: MapCamera =
    !focusTarget || width < 1 || height < 1
      ? HOME_CAMERA
      : focusTarget.kind === "point"
        ? cameraForPoint(focusTarget.x, focusTarget.y, width, height, 7)
        : cameraForBounds(focusTarget.bounds, width, height, { padding: 36, minScale: 1, maxScale: 12 });
  const camera = gesture ?? fitted;
  const cameraRef = useRef(camera);
  useEffect(() => {
    cameraRef.current = camera;
  });

  function choose(placeId: string) {
    setPickedId(placeId);
    onOpen(placeId);
  }

  function toLocal(event: { clientX: number; clientY: number }) {
    const element = frame.current;
    if (!element || width === 0 || height === 0) return { x: 0, y: 0 };
    const rect = element.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * width,
      y: ((event.clientY - rect.top) / rect.height) * height,
    };
  }

  function pinchInfo() {
    const points = [...pointers.current.values()];
    const first = points[0];
    const second = points[1];
    if (!first || !second) return null;
    return {
      dist: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
    };
  }

  function onPointerDown(event: ReactPointerEvent<SVGSVGElement>) {
    const point = toLocal(event);
    pointers.current.set(event.pointerId, point);
    if (pointers.current.size === 1) {
      downTarget.current = event.target instanceof Element ? event.target : null;
      drag.current = 0;
    } else {
      drag.current = 20;
      pinch.current = pinchInfo();
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const next = toLocal(event);
    pointers.current.set(event.pointerId, next);
    if (pointers.current.size >= 2) {
      const previousPinch = pinch.current;
      const now = pinchInfo();
      pinch.current = now;
      drag.current = 20;
      if (previousPinch && now) {
        const ratio = now.dist / previousPinch.dist;
        setGesture((current) => zoomCamera(current ?? fitted, now.x, now.y, (current ?? fitted).scale * ratio));
      }
      return;
    }
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    drag.current += Math.hypot(dx, dy);
    if (drag.current < 8) return;
    setGesture((current) => panCamera(current ?? fitted, dx, dy));
  }

  function onPointerUp(event: ReactPointerEvent<SVGSVGElement>) {
    const dragged = drag.current > 8;
    const target = downTarget.current;
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size > 0) return;
    if (!dragged && target) {
      const placeId = target.closest("[data-place-id]")?.getAttribute("data-place-id");
      if (placeId) choose(placeId);
    }
    drag.current = 0;
    downTarget.current = null;
  }

  function onKeyDown(event: KeyboardEvent, placeId: string) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    choose(placeId);
  }

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (width < 1 || height < 1) return;
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * width;
      const y = ((event.clientY - rect.top) / rect.height) * height;
      const factor = event.deltaY < 0 ? 1.2 : 1 / 1.2;
      const current = cameraRef.current;
      setGesture(zoomCamera(current, x, y, current.scale * factor));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [height, width]);

  const highlightedRoute = routes.find((route) => route.placeId === highlightId) ?? null;
  const focusedOffMap = focus && offMapParks.some((place) => place.id === focus.id) ? focus : null;
  const focusMissing = focus?.category === "byway" && geometry !== null && !routes.some((route) => route.placeId === focus.id);
  const transform = `translate(${camera.x} ${camera.y}) scale(${camera.scale})`;

  return (
    <div className="space-y-3">
      <div role="group" aria-label={strings.mapScreen.layersLabel}>
        <FilterRow>
          {LAYERS.map((layer) => (
            <FilterChip
              key={layer.id}
              selected={layers[layer.id]}
              onClick={() => setLayers((current) => ({ ...current, [layer.id]: !current[layer.id] }))}
            >
              {layer.label}
            </FilterChip>
          ))}
        </FilterRow>
      </div>
      {geometryError || !geometry || focusedOffMap || focusMissing ? (
        <p className="text-sm text-muted-foreground" role="status">
          {geometryError ? strings.mapScreen.roadsUnavailable : null}
          {!geometry && !geometryError ? strings.mapScreen.loadingRoads : null}
          {focusedOffMap ? strings.mapScreen.offMapFocus(focusedOffMap.name) : null}
          {focusMissing ? strings.mapScreen.missingRoad : null}
        </p>
      ) : null}
      <div
        ref={frame}
        className="relative h-[min(62dvh,calc(100dvh-19rem))] overflow-hidden rounded-2xl border bg-[#d7e6ec] touch-none"
      >
        {width > 0 && height > 0 ? (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
            role="group"
            aria-label={strings.mapScreen.mapLabel}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <g transform={transform}>
              {layers.states
                ? shapes.map((shape) => {
                    const state = stateByFips.get(shape.fips);
                    if (!state) {
                      return <path key={shape.fips} d={shape.d} fill="#d9d0c4" stroke="#fbf8f3" strokeWidth={1 / camera.scale} />;
                    }
                    const placeId = makePlaceId("state", state.id);
                    const visited = visits[placeId]?.visited === true;
                    const highlighted = highlightId === placeId;
                    return (
                      <path
                        key={shape.fips}
                        d={shape.d}
                        data-place-id={placeId}
                        fill={visited ? "#2f6d50" : "#e7dfd0"}
                        stroke={highlighted ? "#c4552a" : "#fbf8f3"}
                        strokeWidth={(highlighted ? 2.5 : 1) / camera.scale}
                        tabIndex={0}
                        role="button"
                        aria-label={`${state.name}, ${visited ? strings.list.checked : strings.list.notYet}`}
                        className="outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c4552a]"
                        onKeyDown={(event) => onKeyDown(event, placeId)}
                      >
                        <title>{state.name}</title>
                      </path>
                    );
                  })
                : null}
              {layers.byways
                ? routes.map((route) => {
                    if (route.placeId === highlightId) return null;
                    const place = placesById.get(route.placeId);
                    if (!place) return null;
                    const visited = visits[place.id]?.visited === true;
                    return (
                      <path
                        key={route.placeId}
                        d={route.d}
                        fill="none"
                        stroke={visited ? "#1f7a4d" : "#8d5a32"}
                        strokeWidth={visited ? 3.5 : 2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                        pointerEvents="none"
                      />
                    );
                  })
                : null}
              {layers.byways && highlightedRoute ? (
                <path
                  d={highlightedRoute.d}
                  fill="none"
                  stroke="#fbf8f3"
                  strokeWidth={8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />
              ) : null}
              {layers.byways && highlightedRoute ? (
                <path
                  d={highlightedRoute.d}
                  fill="none"
                  stroke="#c4552a"
                  strokeWidth={4.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />
              ) : null}
              {layers.byways
                ? routes.map((route) => {
                    const place = placesById.get(route.placeId);
                    if (!place) return null;
                    const visited = visits[place.id]?.visited === true;
                    return (
                      <path
                        key={`${route.placeId}-hit`}
                        d={route.d}
                        data-place-id={route.placeId}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={44}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                        pointerEvents="stroke"
                        tabIndex={0}
                        role="button"
                        aria-label={`${place.name}, ${visited ? strings.list.checked : strings.list.notYet}`}
                        className="outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c4552a]"
                        onKeyDown={(event) => onKeyDown(event, route.placeId)}
                      >
                        <title>{place.name}</title>
                      </path>
                    );
                  })
                : null}
              {pins.map((pin) => {
                const layer = layerForPlace(pin.place);
                if (layer && !layers[layer]) return null;
                const visited = visits[pin.place.id]?.visited === true;
                const highlighted = highlightId === pin.place.id;
                const label = `${pin.place.name}, ${visited ? strings.list.checked : strings.list.notYet}`;
                return (
                  <PlacePin
                    key={pin.place.id}
                    pin={pin}
                    visited={visited}
                    highlighted={highlighted}
                    scale={camera.scale}
                    label={label}
                    onKeyDown={(event) => onKeyDown(event, pin.place.id)}
                  />
                );
              })}
            </g>
          </svg>
        ) : null}
        <div className="absolute right-3 bottom-3 flex flex-col gap-2">
          <MapButton label={strings.mapScreen.zoomIn} onClick={() => setGesture(zoomCamera(camera, width / 2, height / 2, camera.scale * 1.4))}>
            <Plus aria-hidden="true" />
          </MapButton>
          <MapButton label={strings.mapScreen.zoomOut} onClick={() => setGesture(zoomCamera(camera, width / 2, height / 2, camera.scale / 1.4))}>
            <Minus aria-hidden="true" />
          </MapButton>
          <MapButton label={strings.mapScreen.showAll} onClick={() => setGesture(HOME_CAMERA)}>
            <LocateFixed aria-hidden="true" />
          </MapButton>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <LegendSwatch className="bg-[#2f6d50]">{strings.mapScreen.legendOn}</LegendSwatch>
        <LegendSwatch className="bg-[#e7dfd0] ring-1 ring-border">{strings.mapScreen.legendOff}</LegendSwatch>
        <LegendSwatch className="rotate-45 bg-[#f3d48a] ring-1 ring-[#6b3f12]">{strings.mapScreen.legendPark}</LegendSwatch>
        <LegendSwatch className="rounded-full bg-[#fbf8f3] ring-2 ring-[#1e4a38]">{strings.mapScreen.legendCity}</LegendSwatch>
        <span className="inline-flex items-center gap-2">
          <span className="h-1 w-6 rounded-full bg-[#8d5a32]" />
          {strings.mapScreen.legendByway}
        </span>
      </div>
      {layers.parks && offMapParks.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{strings.mapScreen.offMap}</p>
          {offMapParks.map((place) => (
            <button
              key={place.id}
              type="button"
              className={
                highlightId === place.id
                  ? "h-11 w-full rounded-xl border border-primary bg-card px-3 text-left text-sm font-medium ring-2 ring-primary"
                  : "h-11 w-full rounded-xl border bg-card px-3 text-left text-sm font-medium"
              }
              onClick={() => choose(place.id)}
            >
              {place.name}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PlacePin({
  pin,
  visited,
  highlighted,
  scale,
  label,
  onKeyDown,
}: {
  pin: DrawnPin;
  visited: boolean;
  highlighted: boolean;
  scale: number;
  label: string;
  onKeyDown: (event: KeyboardEvent) => void;
}) {
  const park = pin.place.category === "park";
  const diamond = 7 / scale;
  const fill = visited ? "#2f6d50" : park ? "#f3d48a" : "#fbf8f3";
  const stroke = visited ? "#143528" : park ? "#6b3f12" : "#1e4a38";
  return (
    <g>
      {highlighted ? (
        <circle cx={pin.x} cy={pin.y} r={14 / scale} fill="none" stroke="#c4552a" strokeWidth={3 / scale} pointerEvents="none" />
      ) : null}
      {park ? (
        <path
          d={`M${pin.x} ${pin.y - diamond} L${pin.x + diamond} ${pin.y} L${pin.x} ${pin.y + diamond} L${pin.x - diamond} ${pin.y} Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth={1.6 / scale}
          pointerEvents="none"
        />
      ) : (
        <circle cx={pin.x} cy={pin.y} r={(visited ? 6 : 5.5) / scale} fill={fill} stroke={stroke} strokeWidth={1.75 / scale} pointerEvents="none" />
      )}
      <circle
        cx={pin.x}
        cy={pin.y}
        r={22 / scale}
        fill="transparent"
        pointerEvents="all"
        data-place-id={pin.place.id}
        tabIndex={0}
        role="button"
        aria-label={label}
        className="outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c4552a]"
        onKeyDown={onKeyDown}
      >
        <title>{pin.place.name}</title>
      </circle>
    </g>
  );
}

function MapButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full bg-card text-foreground shadow ring-1 ring-border"
    >
      {children}
    </button>
  );
}

function LegendSwatch({ className, children }: { className: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`size-3 ${className}`} />
      {children}
    </span>
  );
}
