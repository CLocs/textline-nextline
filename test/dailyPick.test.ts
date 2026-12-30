import { describe, expect, it } from "vitest";
import {
  addDays,
  dailyCardsOn,
  lineKey,
  rotateCards,
  standaloneQuoteOn,
  type DailyLine,
} from "../src/lib/game/dailyPick.js";
import { liveStreak, nextStreak } from "../src/lib/game/dailyStreak.js";

function line(titleId: string, lineIndex: number, count: number, loved = false): DailyLine {
  return { titleId, lineIndex, count, loved };
}

describe("dailyCardsOn", () => {
  const pool: DailyLine[] = [
    line("a", 1, 1, true),
    line("a", 2, 9),
    line("b", 3, 8),
    line("b", 4, 7),
    line("c", 5, 6),
    line("c", 6, 5),
    line("d", 7, 4),
    line("d", 8, 3),
  ];

  it("leads with a shared loved line, then two starred lines", () => {
    const cards = dailyCardsOn("2026-09-01", pool);
    expect(cards.map((card) => card.slot)).toEqual(["global", "starred", "starred"]);
    expect(lineKey(cards[0]!)).toBe("a:1");
    expect(cards[0]?.loved).toBe(true);
    expect(cards.slice(1).every((card) => !card.loved)).toBe(true);
    expect(new Set(cards.map(lineKey)).size).toBe(3);
  });

  it("fills the line of the day from starred lines when nothing is loved", () => {
    const cards = dailyCardsOn(
      "2026-09-01",
      pool.map((card) => ({ ...card, loved: false })),
    );
    expect(cards).toHaveLength(3);
    expect(cards[0]?.slot).toBe("global");
    expect(cards[0]?.loved).toBe(false);
  });

  it("uses personal stars for the starred cards and keeps the line of the day shared", () => {
    const personal = [line("me", 1, 1), line("me", 2, 1), line("me", 3, 1)];
    const other = [line("you", 9, 1)];
    const mine = dailyCardsOn("2026-09-01", pool, personal);
    const yours = dailyCardsOn("2026-09-01", pool, other);
    expect(lineKey(mine[0]!)).toBe(lineKey(yours[0]!));
    expect(lineKey(mine[0]!)).toBe("a:1");
    expect(mine.slice(1).every((card) => card.titleId === "me")).toBe(true);
    expect(new Set(mine.slice(1).map(lineKey)).size).toBe(2);
    expect(yours.slice(1).map(lineKey)).toContain("you:9");
    expect(yours.slice(1).some((card) => card.titleId !== "you")).toBe(true);
  });

  it("plays your loved lines before your other stars", () => {
    const personal = [
      line("me", 1, 1),
      line("me", 2, 1, true),
      line("me", 3, 1),
      line("me", 4, 1, true),
      line("me", 5, 1),
    ];
    const first = dailyCardsOn("2026-09-01", pool, personal).slice(1).map(lineKey);
    expect(first.sort()).toEqual(["me:2", "me:4"]);
    const next = dailyCardsOn("2026-09-02", pool, personal).slice(1).map(lineKey);
    expect(next.every((key) => ["me:1", "me:3", "me:5"].includes(key))).toBe(true);
  });

  it("fills from the crowd's loved lines before its most starred", () => {
    const crowd = [...pool, line("e", 9, 1, true), line("e", 10, 1, true)];
    const cards = dailyCardsOn("2026-09-01", crowd);
    expect(cards.every((card) => card.loved)).toBe(true);
  });

  it("seldom repeats yesterday’s lines after you love a new one", () => {
    const personal = Array.from({ length: 30 }, (_, i) => line("me", i, 1, true));
    let repeats = 0;
    for (let i = 0; i < 40; i += 1) {
      const date = addDays("2026-10-01", i);
      const before = dailyCardsOn(date, pool, personal).slice(1).map(lineKey);
      const after = dailyCardsOn(addDays(date, 1), pool, [line("me", 99, 1, true), ...personal]);
      if (after.slice(1).some((card) => before.includes(lineKey(card)))) repeats += 1;
    }
    expect(repeats).toBeLessThanOrEqual(2);
  });

  it("does not repeat a line inside a 7-day window", () => {
    const first = dailyCardsOn("2026-09-01", pool).map(lineKey);
    const next = dailyCardsOn("2026-09-02", pool).map(lineKey);
    expect(next.some((key) => first.includes(key))).toBe(false);
  });

  it("can reuse a line after 7 days", () => {
    const first = new Set(dailyCardsOn("2026-09-01", pool).map(lineKey));
    const later = dailyCardsOn(addDays("2026-09-01", 8), pool).map(lineKey);
    expect(later.some((key) => first.has(key))).toBe(true);
  });

  it("rotates so a tapped card is first and the rest wrap", () => {
    const cards = ["a", "b", "c"];
    expect(rotateCards(cards, 1)).toEqual(["b", "c", "a"]);
    expect(rotateCards(cards, 2)).toEqual(["c", "a", "b"]);
  });
});

describe("standaloneQuoteOn", () => {
  it("uses a personal mark, then the most-marked crowd line after a 7-day skip", () => {
    const personal = [line("mine", 1, 1)];
    const crowd = [line("crowd", 2, 9), line("crowd", 3, 4)];
    expect(lineKey(standaloneQuoteOn("2026-09-01", crowd, personal)!)).toBe("mine:1");
    const next = standaloneQuoteOn("2026-09-02", crowd, personal);
    expect(lineKey(next!)).toBe("crowd:2");
    expect(next?.count).toBe(9);
  });

  it("omits the card when nothing is left in the week", () => {
    const only = [line("mine", 1, 1)];
    expect(standaloneQuoteOn("2026-09-01", [], only)).not.toBeNull();
    expect(standaloneQuoteOn("2026-09-02", [], only)).toBeNull();
    expect(standaloneQuoteOn("2026-09-01", [], [])).toBeNull();
  });
});

describe("nextStreak", () => {
  it("starts at 1, increments on the next day, and resets after a gap", () => {
    const first = nextStreak({ lastCompletedOn: null, streak: 0 }, "2026-09-01");
    expect(first).toEqual({ lastCompletedOn: "2026-09-01", streak: 1 });
    const second = nextStreak(first, "2026-09-02");
    expect(second.streak).toBe(2);
    expect(nextStreak(second, "2026-09-02").streak).toBe(2);
    expect(nextStreak(second, "2026-09-04").streak).toBe(1);
  });
});

describe("liveStreak", () => {
  const today = "2026-12-13";

  it("keeps the count when the last finish was today or yesterday", () => {
    expect(liveStreak({ lastCompletedOn: "2026-12-13", streak: 5 }, today)).toBe(5);
    expect(liveStreak({ lastCompletedOn: "2026-12-12", streak: 5 }, today)).toBe(5);
  });

  it("reads 0 after a missed day", () => {
    expect(liveStreak({ lastCompletedOn: "2026-12-11", streak: 5 }, today)).toBe(0);
    expect(liveStreak({ lastCompletedOn: null, streak: 0 }, today)).toBe(0);
  });
});
