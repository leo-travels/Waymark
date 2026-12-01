/**
 * The 50 U.S. states.
 * Regions are the four Census regions:
 * https://www.census.gov/programs-surveys/economic-census/guidance-geographies/levels.html
 * FIPS codes are the Census state codes used by the state map.
 */
export type RegionId = "northeast" | "midwest" | "south" | "west";

export type StateRecord = {
  id: string;
  name: string;
  fips: string;
  region: RegionId;
};

export const states: StateRecord[] = [
  { id: "AL", name: "Alabama", fips: "01", region: "south" },
  { id: "AK", name: "Alaska", fips: "02", region: "west" },
  { id: "AZ", name: "Arizona", fips: "04", region: "west" },
  { id: "AR", name: "Arkansas", fips: "05", region: "south" },
  { id: "CA", name: "California", fips: "06", region: "west" },
  { id: "CO", name: "Colorado", fips: "08", region: "west" },
  { id: "CT", name: "Connecticut", fips: "09", region: "northeast" },
  { id: "DE", name: "Delaware", fips: "10", region: "south" },
  { id: "FL", name: "Florida", fips: "12", region: "south" },
  { id: "GA", name: "Georgia", fips: "13", region: "south" },
  { id: "HI", name: "Hawaii", fips: "15", region: "west" },
  { id: "ID", name: "Idaho", fips: "16", region: "west" },
  { id: "IL", name: "Illinois", fips: "17", region: "midwest" },
  { id: "IN", name: "Indiana", fips: "18", region: "midwest" },
  { id: "IA", name: "Iowa", fips: "19", region: "midwest" },
  { id: "KS", name: "Kansas", fips: "20", region: "midwest" },
  { id: "KY", name: "Kentucky", fips: "21", region: "south" },
  { id: "LA", name: "Louisiana", fips: "22", region: "south" },
  { id: "ME", name: "Maine", fips: "23", region: "northeast" },
  { id: "MD", name: "Maryland", fips: "24", region: "south" },
  { id: "MA", name: "Massachusetts", fips: "25", region: "northeast" },
  { id: "MI", name: "Michigan", fips: "26", region: "midwest" },
  { id: "MN", name: "Minnesota", fips: "27", region: "midwest" },
  { id: "MS", name: "Mississippi", fips: "28", region: "south" },
  { id: "MO", name: "Missouri", fips: "29", region: "midwest" },
  { id: "MT", name: "Montana", fips: "30", region: "west" },
  { id: "NE", name: "Nebraska", fips: "31", region: "midwest" },
  { id: "NV", name: "Nevada", fips: "32", region: "west" },
  { id: "NH", name: "New Hampshire", fips: "33", region: "northeast" },
  { id: "NJ", name: "New Jersey", fips: "34", region: "northeast" },
  { id: "NM", name: "New Mexico", fips: "35", region: "west" },
  { id: "NY", name: "New York", fips: "36", region: "northeast" },
  { id: "NC", name: "North Carolina", fips: "37", region: "south" },
  { id: "ND", name: "North Dakota", fips: "38", region: "midwest" },
  { id: "OH", name: "Ohio", fips: "39", region: "midwest" },
  { id: "OK", name: "Oklahoma", fips: "40", region: "south" },
  { id: "OR", name: "Oregon", fips: "41", region: "west" },
  { id: "PA", name: "Pennsylvania", fips: "42", region: "northeast" },
  { id: "RI", name: "Rhode Island", fips: "44", region: "northeast" },
  { id: "SC", name: "South Carolina", fips: "45", region: "south" },
  { id: "SD", name: "South Dakota", fips: "46", region: "midwest" },
  { id: "TN", name: "Tennessee", fips: "47", region: "south" },
  { id: "TX", name: "Texas", fips: "48", region: "south" },
  { id: "UT", name: "Utah", fips: "49", region: "west" },
  { id: "VT", name: "Vermont", fips: "50", region: "northeast" },
  { id: "VA", name: "Virginia", fips: "51", region: "south" },
  { id: "WA", name: "Washington", fips: "53", region: "west" },
  { id: "WV", name: "West Virginia", fips: "54", region: "south" },
  { id: "WI", name: "Wisconsin", fips: "55", region: "midwest" },
  { id: "WY", name: "Wyoming", fips: "56", region: "west" },
];

export const stateById = new Map(states.map((state) => [state.id, state]));
export const stateByFips = new Map(states.map((state) => [state.fips, state]));

/** Names for postal codes that show up on parks or cities but are not states. */
export const extraAreaNames: Record<string, string> = {
  DC: "District of Columbia",
  AS: "American Samoa",
  VI: "U.S. Virgin Islands",
};

export function areaName(code: string): string {
  return stateById.get(code)?.name ?? extraAreaNames[code] ?? code;
}
