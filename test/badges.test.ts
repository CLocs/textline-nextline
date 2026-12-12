import { describe, expect, it } from "vitest";
import {
  DAY_MARKS,
  SHARP_MARKS,
  STREAK_MARKS,
  daysLabel,
  highestMark,
  markTier,
  perfectLabel,
  sharpLabel,
  streakLabel,
} from "../src/lib/stats/badges.js";
import { parsePlayCounts } from "../src/lib/stats/counts.js";

describe("badge marks", () => {
  it("keeps a short streak as the bare number and names the highest mark reached", () => {
    expect(highestMark(2, STREAK_MARKS)).toBeNull();
    expect(streakLabel(2)).toBe("2-day streak");
    expect(highestMark(3, STREAK_MARKS)).toBe(3);
    expect(highestMark(8, STREAK_MARKS)).toBe(7);
    expect(highestMark(30, STREAK_MARKS)).toBe(30);
    expect(markTier(8, STREAK_MARKS)).toBe(2);
    expect(markTier(0, DAY_MARKS)).toBe(0);
    expect(markTier(10, SHARP_MARKS)).toBe(3);
  });

  it("labels days and mini-As the same way on your banner and a friend's", () => {
    expect(daysLabel(1)).toBe("1 daily");
    expect(daysLabel(12)).toBe("12 dailies");
    expect(perfectLabel(1)).toBe("1 Perfect");
    expect(perfectLabel(374)).toBe("374 Perfects");
    expect(sharpLabel(0)).toBe("0 mini-As");
    expect(sharpLabel(1)).toBe("1 mini-A");
    expect(sharpLabel(52)).toBe("52 mini-As");
    expect(streakLabel(4, true)).toBe("4-day streak · done today");
    expect(streakLabel(0)).toBe("Start a streak");
  });
});

describe("parsePlayCounts", () => {
  it("reads the payload and leaves a missing sharp tally unmarked", () => {
    expect(
      parsePlayCounts({
        minisPlayed: 4,
        dailiesPlayed: 2,
        perfectWeight: 13,
        dmsCorrect: 1,
        sharpPlays: 2,
      }),
    ).toEqual({
      minisPlayed: 4,
      dailiesPlayed: 2,
      perfectWeight: 13,
      dmsCorrect: 1,
      sharpPlays: 2,
      sharpKnown: true,
    });
    const older = parsePlayCounts({
      minisPlayed: 4,
      dailiesPlayed: 2,
      perfectWeight: 13,
      dmsCorrect: 1,
    });
    expect(older?.sharpPlays).toBe(0);
    expect(older?.sharpKnown).toBe(false);
    expect(parsePlayCounts({ minisPlayed: 1 })).toBeNull();
  });
});
