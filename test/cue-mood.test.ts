import { describe, expect, it } from "vitest";
import { cueMood, cueMoodLine } from "../src/lib/game/cueMood.js";

/** Local clock on Dec 13, 2026. */
function at(hour: number, minute = 0): Date {
  return new Date(2026, 11, 13, hour, minute, 0, 0);
}

describe("cueMood", () => {
  const live = { streak: 4, lastCompletedOn: "2026-12-12" };

  it("is done once today's three are finished, at any hour", () => {
    expect(cueMood({ streak: 5, lastCompletedOn: "2026-12-13", doneToday: true, now: at(23, 45) })).toBe("done");
  });

  it("waits during the day", () => {
    expect(cueMood({ ...live, doneToday: false, now: at(9) })).toBe("waiting");
    expect(cueMood({ ...live, doneToday: false, now: at(21, 59) })).toBe("waiting");
  });

  it("worries from 22:00 and panics from 23:30 local", () => {
    expect(cueMood({ ...live, doneToday: false, now: at(22) })).toBe("worried");
    expect(cueMood({ ...live, doneToday: false, now: at(23, 29) })).toBe("worried");
    expect(cueMood({ ...live, doneToday: false, now: at(23, 30) })).toBe("urgent");
  });

  it("sleeps after a missed day", () => {
    expect(cueMood({ streak: 9, lastCompletedOn: "2026-12-10", doneToday: false, now: at(9) })).toBe("asleep");
    expect(cueMood({ streak: 9, lastCompletedOn: "2026-12-10", doneToday: false, now: at(23, 40) })).toBe("asleep");
  });

  it("waits for a brand-new player with no history", () => {
    expect(cueMood({ streak: 0, lastCompletedOn: null, doneToday: false, now: at(9) })).toBe("waiting");
    expect(cueMood({ streak: 0, lastCompletedOn: null, doneToday: false, now: at(22, 30) })).toBe("worried");
  });

  it("has a line for each mood", () => {
    expect(cueMoodLine("waiting")).toBe("Today's three are waiting");
    expect(cueMoodLine("worried")).toBe("2 hours left to keep it");
    expect(cueMoodLine("urgent")).toBe("30 minutes left");
    expect(cueMoodLine("done")).toBe("Done for today");
    expect(cueMoodLine("asleep")).toBe("Start a new streak today");
  });
});
