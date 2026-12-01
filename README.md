# Waymark

A personal checklist of places in the United States: the 50 states, the 64 national parks, a starter list of cities, and the Federal Highway Administration scenic byways. Mark what you have done, add an optional date and note, and keep the totals on this device. There is no account and no server.

The production build is meant for [https://leo-travels.github.io/Waymark/](https://leo-travels.github.io/Waymark/). Routes use the URL hash, so they work on GitHub Pages without server rewrites.

## Map

The Map screen uses the same offline state shapes as its base, then adds park pins, city pins, and scenic-byway lines. Checked places are drawn differently from places that are not checked yet. There is no street basemap, and the screen does not fetch tiles.

Park pins use the boundary centroid already stored on each park. All 64 parks have a point. National Park of American Samoa and Virgin Islands National Park fall outside the state-map projection, so they are listed under the map instead of pinned on it. A park’s detail sheet includes a small locator map, not a boundary polygon.

Byway lines come from the FHWA America’s Byways feature layer (public domain, September 2026 update), the official ArcGIS geometry for the 184 designated roads. `scripts/build-byway-geometry.py` downloads that layer and simplifies it with Douglas-Peucker at a 100 meter tolerance. All 184 directory ids matched a line; none are missing. The file loads when the map opens and is precached by the service worker.

```bash
python3 scripts/build-byway-geometry.py
```

## Run and build

```bash
npm install
npm test
npm run dev
```

Dev stays at [http://127.0.0.1:43123/](http://127.0.0.1:43123/).

```bash
npm run build
npm run preview
```

The build writes `dist/` with the base path `/Waymark/`. Preview serves it at [http://127.0.0.1:43124/Waymark/](http://127.0.0.1:43124/Waymark/). Pushing `main` runs tests, builds, and deploys `dist/` with GitHub Actions. In the repo settings, Pages must be set to deploy from GitHub Actions.

## Add a city

Edit `src/data/cities.ts` and append an object with a unique `id`, `name`, postal `state` (`DC` is allowed), `lat`, and `lon`. Copy the coordinates from the Census gazetteer linked below. Do not invent them, and do not add population figures. Changing an `id` orphans progress saved under the old id.

## Credits

Waymark is unofficial. It is not affiliated with the National Park Service, the Federal Highway Administration, or the U.S. Census Bureau. It does not use the National Park Service arrowhead or the name “Passport To Your National Parks.”

- Park names and states: [National Park Service system list](https://www.nps.gov/aboutus/national-park-system.htm), updated November 30, 2026, including Chiricahua National Park (designated October 20, 2026). Coordinates are [NPS boundary centroids](https://services1.arcgis.com/fBc8EJBxQRMcHlei/ArcGIS/rest/services/National_Park_Service_Boundaries/FeatureServer), rounded to 6 decimal places. That dataset still had older labels for Chiricahua and New River Gorge; names and states follow the system list.
- Scenic drives: all 184 roads in the [FHWA America's Byways directory](https://fhwaapps.fhwa.dot.gov/bywaysp/byways), retrieved December 1, 2026. Hawaii and Texas have none. Listed states are the ones FHWA publishes for each designation. Route lines are the public-domain [FHWA America's Byways feature layer](https://www.arcgis.com/home/item.html?id=8bda53a21f8b4c7ca2fc76523ba2110a) (September 2026), simplified with Douglas-Peucker. Every directory road matched a line.
- Cities: representative points from the [Census Bureau 2024 Gazetteer](https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2024.html). San Francisco’s point sits near the Farallon Islands, which are part of the city and county.
- State shapes: Census Bureau 2017 cartographic boundaries, via the us-atlas project. Regions are the four Census regions.
