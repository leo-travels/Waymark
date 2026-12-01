import { geoAlbersUsa, geoPath } from "d3-geo";
import type { FeatureCollection } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import atlas from "us-atlas/states-10m.json" with { type: "json" };
import { stateByFips } from "../data/states";

const DC_FIPS = "11";

const topology = atlas as unknown as Topology<{ states: GeometryCollection }>;
const allStates = feature(topology, topology.objects.states);

export const stateMapCollection: FeatureCollection = {
  type: "FeatureCollection",
  features: allStates.features.filter((item) => {
    const fips = String(item.id ?? "").padStart(2, "0");
    return fips === DC_FIPS || stateByFips.has(fips);
  }),
};

export type ProjectedState = {
  fips: string;
  d: string;
};

export function usProjection(width: number, height: number) {
  return geoAlbersUsa().fitSize([width, height], stateMapCollection);
}

export function projectStates(width: number, height: number): ProjectedState[] {
  const projection = usProjection(width, height);
  const path = geoPath(projection);
  const projected: ProjectedState[] = [];
  for (const item of stateMapCollection.features) {
    const d = path(item);
    if (!d) continue;
    projected.push({ fips: String(item.id ?? "").padStart(2, "0"), d });
  }
  return projected;
}
