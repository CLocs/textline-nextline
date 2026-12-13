import { describe, expect, it } from "vitest";
import { parseAnswered } from "../src/lib/game/dailyAnswered.js";

describe("parseAnswered", () => {
  it("reads today's answered keys", () => {
    const raw = JSON.stringify({ date: "2026-12-13", keys: ["a:1", "b:2"] });
    expect([...parseAnswered(raw, "2026-12-13")]).toEqual(["a:1", "b:2"]);
  });

  it("forgets another day's record and bad data", () => {
    expect(parseAnswered(JSON.stringify({ date: "2026-12-12", keys: ["a:1"] }), "2026-12-13").size).toBe(0);
    expect(parseAnswered("not json", "2026-12-13").size).toBe(0);
    expect(parseAnswered(null, "2026-12-13").size).toBe(0);
  });
});
