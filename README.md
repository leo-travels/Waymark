# Waymark

A personal checklist for places in the United States: the 50 states, the 64 national parks, a starter list of cities, and the Federal Highway Administration scenic byways. You mark what you've done, optionally add a date and a note, and the home screen keeps the totals.

Waymark is a static progressive web app. Progress stays in the browser. There is no account, no server, and no API key in the client. It is unofficial and not affiliated with the National Park Service, the Federal Highway Administration, or the U.S. Census Bureau.

## Run

```bash
npm install
npm test
npm run dev
```

Open http://127.0.0.1:43123 . The dev server is bound to all interfaces on port 43123.

## Build

```bash
npm run build
npm run preview
```

`npm run build` typechecks and writes a static site to `dist/`. `npm run preview` serves that build at http://127.0.0.1:43124 , including the service worker.

## Deploy

Upload the contents of `dist/` to any static host (Netlify, Cloudflare Pages, GitHub Pages at the site root, S3, and so on). Host it at the domain root so the manifest, service worker, and asset paths resolve. No environment variables and no build-time secrets.

After the site has loaded once, the app shell and catalogs work offline. On an iPhone, open the HTTPS site in Safari, tap Share, then Add to Home Screen. On Windows, Chrome or Edge can install it from the address bar. A Mac is not required to build, test, or install it.

## What you can do

- Color visited states on a map, and check off parks, cities, and scenic drives.
- Add an optional visit date and a short note.
- See counts for states, parks, and byways, the percent of the city list, and a set of badges.
- Export or import progress as a JSON file. Import merges by default. Choose "Replace all progress on this device" to overwrite. Erase the on-device copy from About.

## Add a city

Edit `src/data/cities.ts`. Append an object with a unique `id`, `name`, postal `state` (`DC` is allowed), `lat`, and `lon`. Copy coordinates from the [Census 2024 Gazetteer](https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2024.html). Do not invent coordinates and do not add population figures. Changing an `id` orphans progress stored under the old id. Rebuild after editing.

## Refresh the official catalogs

`scripts/build-catalogs.py` re-downloads the park and byway lists. It uses only the Python standard library.

```bash
python3 scripts/build-catalogs.py
python3 scripts/build-catalogs.py --cities --gazetteer path/to/2024_Gaz_place_national.txt
```

The committed JSON is what the app ships. `--cities` rewrites `src/data/cities.ts` from the seed list in the script.

## Strings

Interface copy is in `src/i18n/en.ts`. To add Chinese, copy that file, translate the values, and switch the export in `src/i18n/index.ts`. Catalog names stay in `src/data`.

## Data

Retrieved December 1, 2026.

| Catalog | Count | Source |
| --- | --- | --- |
| States | 50 | Census regions and state FIPS codes. Map shapes are the Census Bureau 2017 cartographic boundaries via [us-atlas](https://github.com/topojson/us-atlas). |
| National parks | 64 | Names and states from the [NPS system list](https://www.nps.gov/aboutus/national-park-system.htm), updated November 30, 2026. Coordinates are [NPS boundary centroids](https://services1.arcgis.com/fBc8EJBxQRMcHlei/ArcGIS/rest/services/National_Park_Service_Boundaries/FeatureServer), rounded to 6 decimal places. |
| Cities | 40 | A curated starter list. Coordinates are Census 2024 Gazetteer internal points. |
| Scenic byways | 184 | The full [FHWA America's Byways directory](https://fhwaapps.fhwa.dot.gov/bywaysp/byways): National Scenic Byways and All-American Roads. |

Chiricahua National Park was designated on October 20, 2026. See the [NPS news release](https://www.nps.gov/chir/learn/news/chiricahua-national-monument-becomes-america-s-newest-national-park.htm).

### Verified

- The NPS system page lists 64 national parks, including Chiricahua, and the bundled file matches that list. Multi-state parks follow that page: Death Valley (CA, NV), Gateway Arch (MO, IL), Great Smoky Mountains (NC, TN), Yellowstone (ID, MT, WY).
- Every park has a boundary centroid, including Sequoia and Kings Canyon as separate parks.
- The FHWA directory page lists 184 byways. The bundled file has 184, with name, state codes, and designation. Two roads carry both designations (Great River Road and Historic Route 66). New Jersey and New York each have a Palisades Scenic Byway.
- City coordinates were copied from the 2024 national places gazetteer for the census place named in the generator. No population figures are stored.
- Tests cover progress and badge math, backup import/export, storage round-trip, and these catalog counts.

### Caveats

- The NPS boundary service still labeled Chiricahua as a national monument and New River Gorge as a national river (its `STATE` field said VA). The redesignation did not change Chiricahua's boundary, and the New River Gorge centroid falls in West Virginia. Names and states in the app follow the NPS system list, not those stale labels.
- Hawaii and Texas have no road in the FHWA directory. The listed states for a byway are the ones FHWA publishes, which can be fewer than the road people think of (Route 66 is the obvious case).
- San Francisco's Census internal point sits near the Farallon Islands, because those islands are part of the city and county. The city list does not plot that point on a map.
- The state map is the 2017 Census cartographic boundary vintage, not a newer one. The District of Columbia is drawn and is not one of the 50 states. American Samoa and the U.S. Virgin Islands are not on that map; their national parks are in the park list.
- This environment checked the app in a desktop browser at an iPhone-sized viewport. It was not installed on a physical iPhone.

## Tests

```bash
npm test
```
