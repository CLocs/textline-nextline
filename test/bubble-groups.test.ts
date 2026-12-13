import { describe, expect, it } from "vitest";
import { bubbleGroups, connectorsForQueue, runPlace, type SlotState } from "../src/lib/game/progressMap.js";

describe("bubbleGroups", () => {
  it("keeps tails and no links when nothing is back to back", () => {
    const states: SlotState[] = ["correct", "current", "upcoming"];
    expect(bubbleGroups(states, [false, false])).toEqual([
      { tail: true, link: "none" },
      { tail: true, link: "none" },
      { tail: true, link: "none" },
    ]);
    expect(bubbleGroups(states, [])).toEqual(bubbleGroups(states, [false, false]));
  });

  it("drops the tail on every bubble of a run but the last", () => {
    // Prompts 4,5,6 are neighbors in the valid list, 9 stands alone, 11,12 are a pair.
    const valid = [1, 2, 4, 5, 6, 8, 9, 10, 11, 12];
    const connected = connectorsForQueue([4, 5, 6, 9, 11, 12], valid);
    expect(connected).toEqual([true, true, false, false, true]);
    const groups = bubbleGroups(
      ["correct", "correct", "current", "upcoming", "upcoming", "upcoming"],
      connected,
    );
    expect(groups.map((g) => g.tail)).toEqual([false, false, true, true, false, true]);
    expect(groups.map((g) => g.link)).toEqual(["correct", "current", "none", "none", "neutral", "none"]);
  });

  it("colors links by the two bubbles they join", () => {
    const links = bubbleGroups(["miss", "skip", "correct", "correct", "miss"], [true, true, true, true]).map(
      (g) => g.link,
    );
    expect(links).toEqual(["missed", "neutral", "correct", "neutral", "none"]);
  });

  it("never links past the last bubble", () => {
    expect(bubbleGroups(["upcoming", "upcoming"], [true, true, true])).toEqual([
      { tail: false, link: "neutral" },
      { tail: true, link: "none" },
    ]);
  });
});

describe("runPlace", () => {
  const connected = [true, true, false, false, true];
  it("places a slot inside its run", () => {
    expect(runPlace(connected, 6, 0)).toEqual({ position: 1, length: 3 });
    expect(runPlace(connected, 6, 2)).toEqual({ position: 3, length: 3 });
    expect(runPlace(connected, 6, 5)).toEqual({ position: 2, length: 2 });
  });
  it("is null for a lone slot or out of range", () => {
    expect(runPlace(connected, 6, 3)).toBeNull();
    expect(runPlace(connected, 6, 6)).toBeNull();
    expect(runPlace([], 3, 1)).toBeNull();
  });
});
