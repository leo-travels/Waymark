import { geoMercator, geoPath } from "d3-geo";
import { useEffect, useMemo, useRef, useState } from "react";
import { strings } from "../i18n";
import { stateMapCollection } from "../lib/usMap";

const HEIGHT = 148;

export function ParkMiniMap({ lat, lon }: { lat: number; lon: number }) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      setWidth(Math.floor(entries[0]?.contentRect.width ?? 0));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const shapes = useMemo(() => {
    if (width <= 0) return [];
    const span = 6;
    const scale = (width * 180) / (Math.PI * Math.max(0.2, Math.cos((lat * Math.PI) / 180)) * span);
    const projection = geoMercator()
      .center([lon, lat])
      .translate([width / 2, HEIGHT / 2])
      .scale(scale);
    const path = geoPath(projection);
    const drawn: { id: string; d: string }[] = [];
    for (const item of stateMapCollection.features) {
      const d = path(item);
      if (!d) continue;
      drawn.push({ id: String(item.id ?? drawn.length), d });
    }
    return drawn;
  }, [lat, lon, width]);

  return (
    <div ref={frame} className="overflow-hidden rounded-2xl border bg-[#d7e6ec]">
      {width > 0 ? (
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} className="h-auto w-full" role="img" aria-label={strings.place.locator}>
          {shapes.map((shape) => (
            <path key={shape.id} d={shape.d} fill="#e7dfd0" stroke="#fbf8f3" strokeWidth={1} />
          ))}
          <circle cx={width / 2} cy={HEIGHT / 2} r={6} fill="#1e4a38" stroke="#fbf8f3" strokeWidth={2} />
        </svg>
      ) : (
        <div className="h-36" />
      )}
    </div>
  );
}
