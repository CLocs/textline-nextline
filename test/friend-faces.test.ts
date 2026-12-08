import { describe, expect, it } from "vitest";
import type { FriendListItem } from "../src/lib/friends/api.js";
import { bestFriends, friendInitials, friendsToShow, HOME_FRIEND_LIMIT, sampleFriends } from "../src/lib/friends/faces.js";

function friend(displayName: string, streak: number): FriendListItem {
  return {
    userId: displayName.toLowerCase(),
    displayName,
    streak,
    avatarAt: null,
    minisPlayed: 0,
    dailiesPlayed: 0,
    perfectWeight: 0,
    dmsCorrect: 0,
    sharpPlays: 0,
    countsKnown: true,
  };
}

describe("best friends for home", () => {
  it("keeps the five highest current streaks, then name", () => {
    const picked = bestFriends([
      friend("Ada", 1),
      friend("Bea", 9),
      friend("Cal", 9),
      friend("Dee", 0),
      friend("Eve", 4),
      friend("Fay", 3),
      friend("Gil", 2),
    ]);
    expect(picked.map((row) => row.displayName)).toEqual(["Bea", "Cal", "Eve", "Fay", "Gil"]);
    expect(picked).toHaveLength(HOME_FRIEND_LIMIT);
  });

  it("fills from friends with no badge when fewer than five have a streak", () => {
    const picked = bestFriends([friend("Zoe", 0), friend("Ann", 2), friend("Mo", 0)]);
    expect(picked.map((row) => row.displayName)).toEqual(["Ann", "Mo", "Zoe"]);
  });

  it("uses the first letters of the display name", () => {
    expect(friendInitials("Ada Lovelace")).toBe("AL");
    expect(friendInitials("bea")).toBe("B");
    expect(friendInitials("  ")).toBe("?");
  });

  it("offers three sample friends with marks, for a dev server with none", () => {
    const samples = sampleFriends();
    expect(samples).toHaveLength(3);
    expect(samples.every((row) => row.countsKnown && row.userId.startsWith("sample-"))).toBe(true);
    expect(bestFriends(samples).map((row) => row.displayName)).toEqual([
      "Nico Sample",
      "Ada Sample",
      "Bea Sample",
    ]);
    expect(friendsToShow({ error: "API unavailable" }, true).map((row) => row.userId)).toEqual([
      "sample-nico",
      "sample-ada",
      "sample-bea",
    ]);
    expect(friendsToShow([], false)).toEqual([]);
  });
});
