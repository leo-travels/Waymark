#!/usr/bin/env python3
"""Refresh bundled park and byway catalogs from official public sources.

No API key. Park names and states come from the National Park Service system
list. Coordinates are NPS boundary centroids, rounded to 6 decimal places.
Byway names, states, and designations come from the FHWA America's Byways
directory.

The city list is a hand-maintained file (src/data/cities.ts). Pass --cities
to regenerate it from the Census gazetteer and the seed list in this script.
"""

from __future__ import annotations

import argparse
import html
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src" / "data"
UA = "WaymarkCatalogBuilder/1.0 (local catalog refresh; +https://www.nps.gov/)"

NPS_LIST_URL = "https://www.nps.gov/aboutus/national-park-system.htm"
NPS_BOUNDARY_URL = (
    "https://services1.arcgis.com/fBc8EJBxQRMcHlei/ArcGIS/rest/services/"
    "National_Park_Service_Boundaries/FeatureServer/0/query"
)
BYWAYS_URL = "https://fhwaapps.fhwa.dot.gov/bywaysp/byways"
GAZETTEER_URL = (
    "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/"
    "2024_Gazetteer/2024_Gaz_place_national.zip"
)

# Sequoia and Kings Canyon share the seki.nps.gov website but are separate parks.
URL_CODE_OVERRIDE = {
    "Kings Canyon National Park": "KICA",
    "Sequoia National Park": "SEQU",
}

STATE_NAMES = {
    "Alabama": "AL",
    "Alaska": "AK",
    "American Samoa": "AS",
    "Arizona": "AZ",
    "Arkansas": "AR",
    "California": "CA",
    "Colorado": "CO",
    "Connecticut": "CT",
    "Delaware": "DE",
    "District of Columbia": "DC",
    "Florida": "FL",
    "Georgia": "GA",
    "Hawaii": "HI",
    "Idaho": "ID",
    "Illinois": "IL",
    "Indiana": "IN",
    "Iowa": "IA",
    "Kansas": "KS",
    "Kentucky": "KY",
    "Louisiana": "LA",
    "Maine": "ME",
    "Maryland": "MD",
    "Massachusetts": "MA",
    "Michigan": "MI",
    "Minnesota": "MN",
    "Mississippi": "MS",
    "Missouri": "MO",
    "Montana": "MT",
    "Nebraska": "NE",
    "Nevada": "NV",
    "New Hampshire": "NH",
    "New Jersey": "NJ",
    "New Mexico": "NM",
    "New York": "NY",
    "North Carolina": "NC",
    "North Dakota": "ND",
    "Ohio": "OH",
    "Oklahoma": "OK",
    "Oregon": "OR",
    "Pennsylvania": "PA",
    "Rhode Island": "RI",
    "South Carolina": "SC",
    "South Dakota": "SD",
    "Tennessee": "TN",
    "Texas": "TX",
    "Utah": "UT",
    "Vermont": "VT",
    "Virgin Islands": "VI",
    "Virginia": "VA",
    "Washington": "WA",
    "West Virginia": "WV",
    "Wisconsin": "WI",
    "Wyoming": "WY",
}

# Display name, postal code, exact 2024 Census gazetteer NAME.
CITY_SEEDS = [
    ("Albuquerque", "NM", "Albuquerque city"),
    ("Anchorage", "AK", "Anchorage municipality"),
    ("Asheville", "NC", "Asheville city"),
    ("Atlanta", "GA", "Atlanta city"),
    ("Austin", "TX", "Austin city"),
    ("Baltimore", "MD", "Baltimore city"),
    ("Boston", "MA", "Boston city"),
    ("Charleston", "SC", "Charleston city"),
    ("Charlotte", "NC", "Charlotte city"),
    ("Chicago", "IL", "Chicago city"),
    ("Dallas", "TX", "Dallas city"),
    ("Denver", "CO", "Denver city"),
    ("Detroit", "MI", "Detroit city"),
    ("Honolulu", "HI", "Urban Honolulu CDP"),
    ("Houston", "TX", "Houston city"),
    ("Kansas City", "MO", "Kansas City city"),
    ("Key West", "FL", "Key West city"),
    ("Las Vegas", "NV", "Las Vegas city"),
    ("Los Angeles", "CA", "Los Angeles city"),
    ("Memphis", "TN", "Memphis city"),
    ("Miami", "FL", "Miami city"),
    ("Minneapolis", "MN", "Minneapolis city"),
    ("Nashville", "TN", "Nashville-Davidson metropolitan government (balance)"),
    ("New Orleans", "LA", "New Orleans city"),
    ("New York", "NY", "New York city"),
    ("Orlando", "FL", "Orlando city"),
    ("Philadelphia", "PA", "Philadelphia city"),
    ("Phoenix", "AZ", "Phoenix city"),
    ("Pittsburgh", "PA", "Pittsburgh city"),
    ("Portland", "OR", "Portland city"),
    ("Salt Lake City", "UT", "Salt Lake City city"),
    ("San Antonio", "TX", "San Antonio city"),
    ("San Diego", "CA", "San Diego city"),
    ("San Francisco", "CA", "San Francisco city"),
    ("San Jose", "CA", "San Jose city"),
    ("Santa Fe", "NM", "Santa Fe city"),
    ("Savannah", "GA", "Savannah city"),
    ("Seattle", "WA", "Seattle city"),
    ("St. Louis", "MO", "St. Louis city"),
    ("Washington", "DC", "Washington city"),
]


def fetch(url: str, data: bytes | None = None) -> bytes:
    request = urllib.request.Request(url, data=data, headers={"User-Agent": UA})
    with urllib.request.urlopen(request, timeout=90) as response:
        return response.read()


def parse_state_list(text: str) -> list[str]:
    cleaned = html.unescape(text).replace(" and ", ", ")
    parts = [part.strip() for part in cleaned.split(",") if part.strip()]
    codes: list[str] = []
    for part in parts:
        code = STATE_NAMES.get(part)
        if code is None:
            raise SystemExit(f"Unrecognized place name {part!r} in {text!r}")
        codes.append(code)
    if not codes:
        raise SystemExit(f"No states parsed from {text!r}")
    return codes


def parse_parks(page: str) -> tuple[str, list[dict[str, object]]]:
    updated = re.search(r"Last updated:\s*([^<]+)", page)
    updated_text = updated.group(1).strip() if updated else ""
    match = re.search(
        r"National Parks \(64\).*?<div id=\"body_\d+_12\"[^>]*>(.*?)</div>",
        page,
        re.S,
    )
    if not match:
        raise SystemExit("Could not find the National Parks (64) section.")
    links = re.findall(
        r'<a href="([^"]+)"[^>]*>(.*?)</a>\s*,\s*([^<]+)',
        match.group(1),
    )
    parks: list[dict[str, object]] = []
    for href, raw_name, raw_states in links:
        name = html.unescape(re.sub(r"<[^>]+>", "", raw_name)).strip()
        code_match = re.search(r"/([a-z]{4})/", href)
        if code_match is None:
            raise SystemExit(f"No park code in {href}")
        code = URL_CODE_OVERRIDE.get(name, code_match.group(1).upper())
        parks.append(
            {
                "id": code.lower(),
                "name": name,
                "states": parse_state_list(raw_states),
                "npsCode": code,
            }
        )
    if len(parks) != 64:
        raise SystemExit(f"Expected 64 parks, parsed {len(parks)}")
    ids = [park["id"] for park in parks]
    if len(set(ids)) != len(ids):
        raise SystemExit(f"Duplicate park ids: {ids}")
    return updated_text, parks


def fetch_centroids(codes: list[str]) -> dict[str, tuple[float, float, str]]:
    where = "UNIT_CODE IN (" + ",".join(f"'{code}'" for code in codes) + ")"
    payload = urllib.parse.urlencode(
        {
            "where": where,
            "outFields": "UNIT_CODE,UNIT_NAME,STATE,UNIT_TYPE,Shape__Area",
            "returnCentroid": "true",
            "outSR": "4326",
            "returnGeometry": "false",
            "f": "json",
            "resultRecordCount": "2000",
        }
    ).encode()
    raw = json.loads(fetch(NPS_BOUNDARY_URL, payload))
    if "error" in raw:
        raise SystemExit(f"NPS boundary query failed: {raw['error']}")
    best: dict[str, tuple[float, dict[str, object]]] = {}
    for feature in raw.get("features", []):
        attrs = feature["attributes"]
        code = attrs["UNIT_CODE"]
        area = float(attrs.get("Shape__Area") or 0)
        centroid = feature.get("centroid") or {}
        lon = centroid.get("x")
        lat = centroid.get("y")
        if lon is None or lat is None:
            continue
        if abs(lat) > 90 or abs(lon) > 180:
            raise SystemExit(f"Centroid for {code} is not WGS84: {lat}, {lon}")
        previous = best.get(code)
        if previous is None or area > previous[0]:
            best[code] = (area, {"lat": lat, "lon": lon, "gisName": attrs.get("UNIT_NAME")})
    missing = [code for code in codes if code not in best]
    if missing:
        raise SystemExit(f"Missing centroids for {missing}")
    return {
        code: (float(info["lat"]), float(info["lon"]), str(info["gisName"]))
        for code, (_area, info) in best.items()
    }


def build_parks() -> None:
    page = fetch(NPS_LIST_URL).decode("utf-8", "replace")
    updated, parks = parse_parks(page)
    centroids = fetch_centroids([str(park["npsCode"]) for park in parks])
    for park in parks:
        lat, lon, gis_name = centroids[str(park["npsCode"])]
        park["lat"] = round(lat, 6)
        park["lon"] = round(lon, 6)
        park["gisName"] = gis_name
    parks.sort(key=lambda park: str(park["name"]).casefold())
    document = {
        "retrieved": "2026-12-01",
        "nameSource": NPS_LIST_URL,
        "nameSourceUpdated": updated,
        "coordinateSource": NPS_BOUNDARY_URL.rsplit("/query", 1)[0],
        "coordinateNote": (
            "Latitude and longitude are National Park Service administrative "
            "boundary centroids (public domain), rounded to 6 decimal places. "
            "Chiricahua is still labeled a national monument in that dataset; "
            "the October 20, 2026 redesignation did not change the boundary. "
            "New River Gorge is still labeled a national river there, and its "
            "STATE field says VA; the state list here follows the NPS system page."
        ),
        "parks": [
            {
                "id": park["id"],
                "name": park["name"],
                "states": park["states"],
                "lat": park["lat"],
                "lon": park["lon"],
                "npsCode": park["npsCode"],
            }
            for park in parks
        ],
    }
    path = DATA / "parks.json"
    path.write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {len(parks)} parks to {path}")
    interesting = {"acad", "chir", "deva", "grsm", "jeff", "kica", "neri", "npsa", "sequ", "viis", "yell"}
    for park in parks:
        if park["id"] in interesting:
            print(f"  {park['id']:5} {park['lat']:10} {park['lon']:12} {park['states']} {park['name']}")


def parse_byways(page: str) -> list[dict[str, object]]:
    blocks = page.split('<li class="byway media"')[1:]
    byways: list[dict[str, object]] = []
    for block in blocks:
        id_match = re.search(r'id="byway-(\d+)"', block)
        name_match = re.search(r'<h2 class="media-heading">\s*<a[^>]*>(.*?)</a>', block, re.S)
        meta_match = re.search(r'<div class="meta">(.*?)</div>', block, re.S)
        if not id_match or not name_match or not meta_match:
            raise SystemExit("Failed to parse a byway block")
        name = html.unescape(re.sub(r"<[^>]+>", "", name_match.group(1))).strip()
        name = re.sub(r"\s+", " ", name)
        meta = meta_match.group(1)
        designations = re.findall(r"<span class='designation ([^']+)'>", meta)
        states = re.findall(r"/States/Show/([A-Z]{2})\"", meta)
        if not designations or not states:
            raise SystemExit(f"Missing designation or states for {name}")
        allowed = {"all-american-road", "national-scenic-byway"}
        if any(item not in allowed for item in designations):
            raise SystemExit(f"Unknown designation for {name}: {designations}")
        byways.append(
            {
                "id": id_match.group(1),
                "name": name,
                "states": states,
                "designations": designations,
            }
        )
    if len(byways) != 184:
        raise SystemExit(f"Expected 184 byways, parsed {len(byways)}")
    ids = [item["id"] for item in byways]
    if len(set(ids)) != len(ids):
        raise SystemExit("Duplicate byway ids")
    byways.sort(key=lambda item: (str(item["name"]).casefold(), str(item["id"])))
    return byways


def build_byways() -> None:
    page = fetch(BYWAYS_URL).decode("utf-8", "replace")
    byways = parse_byways(page)
    document = {
        "retrieved": "2026-12-01",
        "source": BYWAYS_URL,
        "about": "https://fhwaapps.fhwa.dot.gov/bywaysp/about",
        "note": (
            "All 184 roads in the FHWA America's Byways directory. "
            "States and designation types are those published on each entry. "
            "Hawaii and Texas have no road in this collection. "
            "A listed state set can be smaller than a road's popular route."
        ),
        "byways": byways,
    }
    path = DATA / "byways.json"
    path.write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {len(byways)} byways to {path}")


def load_gazetteer(path: Path | None) -> dict[tuple[str, str], tuple[str, str, str]]:
    if path is None:
        import io
        import zipfile

        blob = fetch(GAZETTEER_URL)
        with zipfile.ZipFile(io.BytesIO(blob)) as archive:
            name = next(item for item in archive.namelist() if item.endswith(".txt"))
            text = archive.read(name).decode("utf-8")
    else:
        text = path.read_text(encoding="utf-8")
    rows: dict[tuple[str, str], tuple[str, str, str]] = {}
    for line in text.splitlines()[1:]:
        if not line.strip():
            continue
        parts = line.split("\t")
        usps, geoid, _ansi, name = parts[0], parts[1], parts[2], parts[3]
        lat, lon = parts[10].strip(), parts[11].strip()
        rows[(usps, name)] = (geoid, lat, lon)
    return rows


def slug(name: str, state: str) -> str:
    cleaned = name.casefold().replace("&", " and ")
    cleaned = re.sub(r"[^a-z0-9]+", "-", cleaned).strip("-")
    return f"{cleaned}-{state.lower()}"


def build_cities(gazetteer: Path | None) -> None:
    rows = load_gazetteer(gazetteer)
    entries: list[str] = []
    for display, state, census_name in CITY_SEEDS:
        hit = rows.get((state, census_name))
        if hit is None:
            raise SystemExit(f"Gazetteer miss: {state} {census_name}")
        geoid, lat, lon = hit
        city_id = slug(display, state)
        comment = ""
        if city_id == "san-francisco-ca":
            comment = (
                "    // Internal point is pulled west: the city and county includes the Farallon Islands.\n"
            )
        entries.append(
            comment
            + "  {\n"
            + f"    id: {json.dumps(city_id)},\n"
            + f"    name: {json.dumps(display)},\n"
            + f"    state: {json.dumps(state)},\n"
            + f"    lat: {lat},\n"
            + f"    lon: {lon},\n"
            + f"    censusGeoid: {json.dumps(geoid)},\n"
            + "  }"
        )
    body = ",\n".join(entries)
    text = f"""/**
 * Starter list of well-known U.S. cities.
 *
 * This is a curated name list, not a ranking and not a complete list.
 * Coordinates are the representative internal points (INTPTLAT / INTPTLONG)
 * from the U.S. Census Bureau 2024 Gazetteer File for places, copied for the
 * census place named in each entry's source. Do not invent coordinates and do
 * not add population figures.
 *
 * Gazetteer:
 * https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2024.html
 *
 * To add a city, append an object with a unique id, name, postal state
 * (or DC), latitude, and longitude. censusGeoid is optional. Changing an id
 * orphans any progress already stored under the old id.
 */
export type City = {{
  id: string;
  name: string;
  state: string;
  lat: number;
  lon: number;
  censusGeoid?: string;
}};

export const cities: City[] = [
{body}
];
"""
    path = DATA / "cities.ts"
    path.write_text(text, encoding="utf-8")
    print(f"Wrote {len(CITY_SEEDS)} cities to {path}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cities", action="store_true", help="Also regenerate src/data/cities.ts")
    parser.add_argument("--gazetteer", type=Path, help="Unzipped national places gazetteer .txt")
    parser.add_argument("--parks-only", action="store_true")
    parser.add_argument("--byways-only", action="store_true")
    args = parser.parse_args()
    DATA.mkdir(parents=True, exist_ok=True)
    do_parks = not args.byways_only
    do_byways = not args.parks_only
    if args.parks_only or args.byways_only:
        do_parks = args.parks_only
        do_byways = args.byways_only
    if do_parks:
        build_parks()
    if do_byways:
        build_byways()
    if args.cities:
        build_cities(args.gazetteer)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
