import { describe, expect, it } from "vitest";
import { matchesQuery, normalize } from "./search";

describe("search", () => {
  it("ignores case, accents, and apostrophes", () => {
    expect(normalize("Haleakalā")).toBe("haleakala");
    expect(matchesQuery("Hawai'i Volcanoes National Park", "hawaii")).toBe(true);
    expect(matchesQuery("Hawai'i Volcanoes National Park", "yosemite")).toBe(false);
    expect(matchesQuery("Anything", "   ")).toBe(true);
  });
});
