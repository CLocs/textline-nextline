import { describe, expect, it } from "vitest";
import { curateLineMatchesQuery } from "../src/lib/ui/curateFilter.js";

describe("curateLineMatchesQuery", () => {
  it("matches the line's own words, ignoring case and outer spaces", () => {
    expect(curateLineMatchesQuery("There's boats down there tied up on the bank.", " Boats ")).toBe(true);
    expect(curateLineMatchesQuery("They're empty.", "boats")).toBe(false);
  });

  it("keeps every line when the filter is blank", () => {
    expect(curateLineMatchesQuery("They're empty.", "  ")).toBe(true);
  });
});