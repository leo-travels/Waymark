#!/usr/bin/env python3
"""Build simplified America's Byways lines from the official FHWA ArcGIS layer.

Source (public domain), the FHWA feature layer "America's Byways" as of the
September 2026 update, which includes all 184 National Scenic Byways and
All-American Roads:

  https://www.arcgis.com/home/item.html?id=8bda53a21f8b4c7ca2fc76523ba2110a
  https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/FHWA_ScenicByways_08042026_gdb/FeatureServer/0

Catalog ids come from src/data/byways.json (the FHWA directory ids). This
script does not invent geometry. A byway with no matched line is listed in
the output "missing" array.

Lines are simplified with Douglas-Peucker in an equirectangular meter space,
then coordinates are rounded to 4 decimal places (~11 m).
"""

from __future__ import annotations

import argparse
import json
import math
import re
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "src" / "data" / "byways.json"
OUTPUT_PATH = ROOT / "src" / "data" / "byway-geometry.json"

FEATURE_SERVER = (
    "https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/"
    "FHWA_ScenicByways_08042026_gdb/FeatureServer/0"
)
ITEM_URL = "https://www.arcgis.com/home/item.html?id=8bda53a21f8b4c7ca2fc76523ba2110a"
QUERY_URL = FEATURE_SERVER + "/query"
EARTH_RADIUS_M = 6_371_000.0

# Trailing designation words that differ between the directory and the GIS
# name, removed only from the end of an already-normalized name.
TRAILING = (
    "national scenic byways",
    "national scenic byway",
    "national scenic highways",
    "national scenic highway",
    "all american roads",
    "all american road",
    "scenic byways",
    "scenic byway",
    "scenic highways",
    "scenic highway",
)

# Directory name (normalized) -> GIS name (normalized).
ALIASES = {
    "city of las vegas las vegas boulevard": "city of las vegas las vegas boulevard state",
    "lincoln highway scenic and history byway": "lincoln highway scenic and historic byway",
    "pacific coast scenic byway oregon": "pacific coast",
    "route 1 big sur coast highway": "big sur coast highway route 1",
    "route 1 san luis obispo north coast byway": "san luis obispo north coast byway route 1",
    "the energy loop huntington eccles canyons": "the energy loop huntington and eccles canyons",
}

# GIS name (normalized) that is a piece of a directory byway under another name.
# California's Route 66 line is published separately in the feature layer.
# The directory lists California on Historic Route 66 and has no second entry.
MERGE_INTO = {
    "california historic route 66 needles to barstow": "historic route 66",
}


def normalize(name: str) -> str:
    text = name.lower().replace("’", "'").replace("‘", "'")
    text = re.sub(r"\([^)]*\)", " ", text)
    text = text.replace("&", " and ").replace("/", " ")
    text = re.sub(r"'s\b", " ", text)
    text = re.sub(r"[^a-z0-9]+", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    changed = True
    while changed:
        changed = False
        for phrase in TRAILING:
            suffix = " " + phrase
            if text.endswith(suffix):
                text = text[: -len(suffix)].strip()
                changed = True
    return text


def catalog_key(name: str) -> str:
    key = normalize(name)
    return ALIASES.get(key, key)


def feature_key(name: str) -> str:
    key = normalize(name)
    return MERGE_INTO.get(key, key)


def fetch_geojson() -> dict:
    payload = urllib.parse.urlencode(
        {
            "where": "1=1",
            "outFields": "BywayID,NAME,STATE,Current_Desig",
            "outSR": "4326",
            "returnGeometry": "true",
            "returnZ": "false",
            "returnM": "false",
            "geometryPrecision": "5",
            "f": "geojson",
        }
    )
    request = urllib.request.Request(
        QUERY_URL + "?" + payload,
        headers={"User-Agent": "WaymarkCatalogBuilder/1.0"},
    )
    with urllib.request.urlopen(request, timeout=180) as response:
        document = json.loads(response.read().decode("utf-8"))
    if document.get("type") != "FeatureCollection":
        raise SystemExit(f"Unexpected byway response: {document.get('error', document.keys())}")
    return document


def parts_of(geometry: dict) -> list[list[list[float]]]:
    kind = geometry["type"]
    if kind == "LineString":
        return [geometry["coordinates"]]
    if kind == "MultiLineString":
        return geometry["coordinates"]
    raise SystemExit(f"Unsupported geometry type {kind}")


def xy_meters(lon: float, lat: float, origin_lon: float, lat0: float) -> tuple[float, float]:
    x = math.radians(lon - origin_lon) * math.cos(lat0) * EARTH_RADIUS_M
    y = math.radians(lat) * EARTH_RADIUS_M
    return x, y


def perpendicular_m(point: list[float], start: list[float], end: list[float]) -> float:
    lat0 = math.radians((start[1] + end[1]) * 0.5)
    origin = start[0]
    px, py = xy_meters(point[0], point[1], origin, lat0)
    ax, ay = xy_meters(start[0], start[1], origin, lat0)
    bx, by = xy_meters(end[0], end[1], origin, lat0)
    dx, dy = bx - ax, by - ay
    length = math.hypot(dx, dy)
    if length == 0:
        return math.hypot(px - ax, py - ay)
    return abs((px - ax) * dy - (py - ay) * dx) / length


def douglas_peucker(points: list[list[float]], tolerance_m: float) -> list[list[float]]:
    if len(points) <= 2:
        return points
    keep = [False] * len(points)
    keep[0] = True
    keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        start, end = stack.pop()
        worst = tolerance_m
        index = -1
        a = points[start]
        b = points[end]
        for i in range(start + 1, end):
            distance = perpendicular_m(points[i], a, b)
            if distance > worst:
                worst = distance
                index = i
        if index >= 0:
            keep[index] = True
            stack.append((start, index))
            stack.append((index, end))
    return [point for point, kept in zip(points, keep) if kept]


def round_point(point: list[float]) -> list[float]:
    return [round(point[0], 4), round(point[1], 4)]


def simplify_parts(parts: list[list[list[float]]], tolerance_m: float) -> list[list[list[float]]]:
    simplified: list[list[list[float]]] = []
    for part in parts:
        cleaned: list[list[float]] = []
        for point in part:
            if point is None or len(point) < 2:
                continue
            lon, lat = float(point[0]), float(point[1])
            if not (-180 <= lon <= 180 and -90 <= lat <= 90):
                raise SystemExit(f"Coordinate out of range: {lon}, {lat}")
            rounded = [lon, lat]
            if cleaned and cleaned[-1] == rounded:
                continue
            cleaned.append(rounded)
        if len(cleaned) < 2:
            continue
        reduced = [round_point(point) for point in douglas_peucker(cleaned, tolerance_m)]
        deduped: list[list[float]] = []
        for point in reduced:
            if deduped and deduped[-1] == point:
                continue
            deduped.append(point)
        if len(deduped) >= 2:
            simplified.append(deduped)
    return simplified


def match_features(catalog: list[dict], features: list[dict]) -> tuple[dict[str, list[dict]], list[str]]:
    groups: dict[str, list[dict]] = defaultdict(list)
    for byway in catalog:
        groups[catalog_key(byway["name"])].append(byway)

    buckets: dict[str, list[dict]] = defaultdict(list)
    for feature in features:
        props = feature["properties"]
        buckets[feature_key(str(props["NAME"]))].append(feature)

    assigned: dict[str, list[dict]] = {str(byway["id"]): [] for byway in catalog}
    used: set[int] = set()

    for key, byways in groups.items():
        found = buckets.get(key, [])
        if len(byways) == 1:
            byway_id = str(byways[0]["id"])
            for feature in found:
                assigned[byway_id].append(feature)
                used.add(id(feature))
            continue
        for feature in found:
            state = str(feature["properties"]["STATE"])
            matches = [byway for byway in byways if state in byway["states"]]
            if len(matches) != 1:
                names = [byway["name"] for byway in byways]
                raise SystemExit(
                    f"GIS feature {feature['properties']['NAME']!r} ({state}) matched {len(matches)} "
                    f"catalog byways {names}"
                )
            byway_id = str(matches[0]["id"])
            assigned[byway_id].append(feature)
            used.add(id(feature))

    unused = [feature for feature in features if id(feature) not in used]
    if unused:
        sample = [f"{feature['properties']['STATE']} {feature['properties']['NAME']}" for feature in unused[:12]]
        raise SystemExit(f"{len(unused)} GIS features were not matched: {sample}")

    missing = [byway_id for byway_id, rows in assigned.items() if not rows]
    return assigned, missing


def bbox(lines: list[list[list[float]]]) -> tuple[float, float, float, float]:
    lons = [point[0] for line in lines for point in line]
    lats = [point[1] for line in lines for point in line]
    return min(lons), min(lats), max(lons), max(lats)


def assert_known_roads(routes: dict[str, list[list[list[float]]]], catalog: list[dict]) -> None:
    by_name = {byway["name"]: str(byway["id"]) for byway in catalog}
    expectations = {
        "Blue Ridge Parkway": (-85.5, 35.0, -78.5, 38.6),
        "Historic Route 66": (-118.0, 33.0, -87.0, 42.5),
        "A1A Scenic & Historic Coastal Byway": (-81.5, 24.5, -80.0, 30.8),
        # The ferry continues south to Bellingham, Washington. The directory lists Alaska only.
        "Alaska Marine Highway": (-170.0, 48.0, -121.5, 66.0),
        "Acadia All-American Road": (-69.0, 43.5, -67.5, 44.8),
    }
    for name, (min_lon, min_lat, max_lon, max_lat) in expectations.items():
        lines = routes[by_name[name]]
        west, south, east, north = bbox(lines)
        if west < min_lon or east > max_lon or south < min_lat or north > max_lat:
            raise SystemExit(
                f"{name} bbox {(west, south, east, north)} is outside the expected window "
                f"{(min_lon, min_lat, max_lon, max_lat)}"
            )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", type=Path, help="FeatureCollection already downloaded from the feature layer")
    parser.add_argument("--tolerance-meters", type=float, default=100.0)
    parser.add_argument("--out", type=Path, default=OUTPUT_PATH)
    args = parser.parse_args()

    catalog_doc = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    catalog = catalog_doc["byways"]
    if len(catalog) != 184:
        raise SystemExit(f"Expected 184 catalog byways, found {len(catalog)}")

    document = json.loads(args.input.read_text(encoding="utf-8")) if args.input else fetch_geojson()
    features = document["features"]
    assigned, missing = match_features(catalog, features)

    routes: dict[str, list[list[list[float]]]] = {}
    source_points = 0
    kept_points = 0
    for byway in catalog:
        byway_id = str(byway["id"])
        parts: list[list[list[float]]] = []
        for feature in assigned[byway_id]:
            geometry_parts = parts_of(feature["geometry"])
            source_points += sum(len(part) for part in geometry_parts)
            parts.extend(geometry_parts)
        routes[byway_id] = simplify_parts(parts, args.tolerance_meters)
        kept_points += sum(len(part) for part in routes[byway_id])

    still_missing = [byway_id for byway_id, lines in routes.items() if not lines]
    missing_ids = sorted(set(missing) | set(still_missing), key=int)
    if missing_ids:
        names = {str(byway["id"]): byway["name"] for byway in catalog}
        print("Missing geometry:")
        for byway_id in missing_ids:
            print(f"  {byway_id} {names[byway_id]}")

    assert_known_roads(routes, catalog)

    output = {
        "source": FEATURE_SERVER,
        "item": ITEM_URL,
        "retrieved": "2026-12-01",
        "license": "Public domain. FHWA America's Byways feature layer (September 2026 update).",
        "simplify": (
            f"Douglas-Peucker with a {args.tolerance_meters:g} meter equirectangular tolerance. "
            "Coordinates are WGS84 longitude, latitude rounded to 4 decimal places."
        ),
        "note": (
            "Each route id is the FHWA directory id from byways.json. "
            "Multi-state roads keep every official part, including a state the directory "
            "does not list. The California Historic Route 66 Needles to Barstow line is "
            "stored on Historic Route 66 because the directory lists California there and "
            "does not publish a separate byway. Palisades Scenic Byway is two directory "
            "entries, split by state."
        ),
        "missing": missing_ids,
        "routes": {byway_id: routes[byway_id] for byway_id in sorted(routes, key=int)},
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(output, separators=(",", ":"), ensure_ascii=False)
    args.out.write_text(text, encoding="utf-8")
    print(
        f"Wrote {args.out} features={len(features)} routes={len(routes)} "
        f"missing={len(missing_ids)} points {source_points} -> {kept_points} "
        f"bytes={len(text.encode('utf-8'))}"
    )


if __name__ == "__main__":
    main()
