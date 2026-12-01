import { BackupPanel } from "../components/BackupPanel";
import bywaysFile from "../data/byways.json" with { type: "json" };
import parksFile from "../data/parks.json" with { type: "json" };
import { strings } from "../i18n";

const links = [
  { href: "https://www.nps.gov/aboutus/national-park-system.htm", label: strings.about.links.nps },
  {
    href: "https://www.nps.gov/chir/learn/news/chiricahua-national-monument-becomes-america-s-newest-national-park.htm",
    label: strings.about.links.chiricahua,
  },
  {
    href: "https://services1.arcgis.com/fBc8EJBxQRMcHlei/ArcGIS/rest/services/National_Park_Service_Boundaries/FeatureServer",
    label: strings.about.links.boundaries,
  },
  { href: "https://fhwaapps.fhwa.dot.gov/bywaysp/byways", label: strings.about.links.byways },
  { href: "https://fhwaapps.fhwa.dot.gov/bywaysp/about", label: strings.about.links.bywaysAbout },
  {
    href: "https://www.arcgis.com/home/item.html?id=8bda53a21f8b4c7ca2fc76523ba2110a",
    label: strings.about.links.bywayRoutes,
  },
  {
    href: "https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2024.html",
    label: strings.about.links.gazetteer,
  },
  {
    href: "https://www.census.gov/programs-surveys/economic-census/guidance-geographies/levels.html",
    label: strings.about.links.regions,
  },
  {
    href: "https://www.census.gov/geographies/mapping-files/time-series/geo/carto-boundary-file.html",
    label: strings.about.links.boundariesMap,
  },
];

export function AboutScreen() {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-4xl leading-none">{strings.about.title}</h1>
        <p className="mt-2 text-muted-foreground">{strings.tagline}</p>
      </header>
      <section className="space-y-2">
        <h2 className="font-display text-2xl">{strings.about.whatTitle}</h2>
        <p>{strings.about.whatBody}</p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-2xl">{strings.about.deviceTitle}</h2>
        <p>{strings.about.deviceBody}</p>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-2xl">{strings.about.installTitle}</h2>
        <p>{strings.about.installBody}</p>
      </section>
      <BackupPanel showReset />
      <section className="space-y-2">
        <h2 className="font-display text-2xl">{strings.about.cityTitle}</h2>
        <p>{strings.about.cityBody}</p>
      </section>
      <section className="space-y-3">
        <h2 className="font-display text-2xl">{strings.about.creditsTitle}</h2>
        <p>{strings.about.unaffiliated}</p>
        <p>{strings.about.parks(parksFile.nameSourceUpdated)}</p>
        <p>{strings.about.byways(bywaysFile.retrieved)}</p>
        <p>{strings.about.cities}</p>
        <p>{strings.about.map}</p>
        <ul className="space-y-2">
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
