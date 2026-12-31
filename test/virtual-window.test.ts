import { describe, expect, it } from "vitest";
import {
  followScrollTop,
  offsetsForSizes,
  revealBelowScrollTop,
  visibleWindow,
} from "../src/lib/ui/virtualWindow.js";

describe("offsetsForSizes", () => {
  it("stacks sizes with a gap after each item", () => {
    expect(offsetsForSizes([10, 20, 30], 8)).toEqual([0, 18, 46, 84]);
  });

  it("returns a single zero for an empty list", () => {
    expect(offsetsForSizes([], 8)).toEqual([0]);
  });
});

describe("visibleWindow", () => {
  const offsets = offsetsForSizes([100, 100, 100, 100, 100], 0);

  it("returns empty bounds for an empty list", () => {
    expect(visibleWindow([0], 0, 400, 2)).toEqual({ start: 0, end: 0 });
  });

  it("covers the first screen without overscan", () => {
    expect(visibleWindow(offsets, 0, 250, 0)).toEqual({ start: 0, end: 3 });
  });

  it("advances when the scroller moves mid-list", () => {
    expect(visibleWindow(offsets, 250, 250, 0)).toEqual({ start: 2, end: 5 });
  });

  it("applies overscan and clamps to the ends", () => {
    expect(visibleWindow(offsets, 0, 100, 2)).toEqual({ start: 0, end: 3 });
    expect(visibleWindow(offsets, 400, 100, 2)).toEqual({ start: 2, end: 5 });
  });
});

describe("follow scroll", () => {
  it("centers the live line", () => {
    expect(followScrollTop(1000, 80, 400, 5000)).toBe(840);
  });

  it("stays at the top when the line is still on the first screen", () => {
    expect(followScrollTop(40, 80, 400, 5000)).toBe(0);
  });

  it("goes no further than the end of the list", () => {
    expect(followScrollTop(4900, 80, 400, 5000)).toBe(4600);
    expect(followScrollTop(100, 80, 400, 300)).toBe(0);
  });

  it("shows the top of a line taller than the list", () => {
    expect(followScrollTop(1000, 500, 400, 5000)).toBe(1000);
  });

  it("brings a line stepped to from above up to the bottom edge", () => {
    expect(revealBelowScrollTop(1000, 80, 400)).toBe(688);
  });

});
