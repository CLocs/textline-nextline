import { describe, expect, it } from "vitest";
import { curateLineMatchesQuery } from "../src/lib/ui/curateFilter.js";

describe("curateLineMatchesQuery", () => {
  it("matches a previous line when Sync is off", () => {
    expect(curateLineMatchesQuery("Get down!", ["FBI! Don't move!"], "fbi", false)).toBe(true);
  });

  it("ignores previous lines when they are hidden", () => {
    expect(curateLineMatchesQuery("Get down!", ["FBI! Don't move!"], "fbi", true)).toBe(false);
    expect(curateLineMatchesQuery("FBI! Don't move!", ["Get down!"], "fbi", true)).toBe(true);
  });
});