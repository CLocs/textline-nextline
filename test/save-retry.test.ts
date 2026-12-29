import { readFileSync } from "node:fs";
import type { DatabaseSync as Database } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRequest } from "../api/src/index.js";
import { isAcceptedCompletionDate, joinLateFinish } from "../api/src/dailyStreak.js";
import { completeDaily, loadStreak } from "../src/lib/game/dailyClient.js";
import { submitRun, type SubmitRunBody } from "../src/lib/runs/api.js";
import { uploadOldStars } from "../src/lib/stars/oldStars.js";
import { flushOutbox } from "../src/lib/sync/outbox.js";

const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite");

type Device = Map<string, string>;
let sqlite: Database;
let storage: Device;
let online: boolean;
let status: number | null;

function d1(): D1Database {
  return {
    prepare: (sql: string) => ({
      bind: (...args: (string | number | null)[]) => ({
        run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }),
        all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
        first: async () => sqlite.prepare(sql).get(...args) ?? null,
      }),
    }),
  } as unknown as D1Database;
}

function device(user = "colin"): Device {
  return new Map([
    ["textline-nextline-session", `session-${user}`],
    ["textline-nextline-user", JSON.stringify({ id: user, email: `${user}@example.com` })],
  ]);
}

function day(offset: number): string {
  return new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
}

const SCORE = { correctCount: 3, wrongCount: 0, skipCount: 0, questionTotal: 3 };

function run(id = "11111111-1111-4111-8111-111111111111"): SubmitRunBody {
  return {
    id, titleId: "film", length: "mini", mode: "fun", correctCount: 9, wrongCount: 1,
    skipCount: 0, questionTotal: 10, endReason: "finished",
  };
}

function cloudStreak() {
  const row = sqlite.prepare("SELECT last_completed_on, streak FROM daily_streaks WHERE user_id = 'colin'").get();
  return row && [row.last_completed_on, row.streak];
}

const count = (table: string, user = "colin", column = "user_id") =>
  sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${column} = ?`).get(user)?.n;

beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("../api/schema.sql", import.meta.url), "utf8"));
  for (const user of ["colin", "matty"]) {
    sqlite.prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, '2026-01-01')").run(user, `${user}@example.com`);
    sqlite.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, '2999-01-01T00:00:00.000Z')").run(`session-${user}`, user);
  }
  storage = device();
  online = true;
  status = null;
  vi.stubEnv("VITE_API_URL", "http://api.test");
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (!online) throw new TypeError("offline");
    if (status) return new Response("{}", { status });
    return handleRequest(new Request(url, init), { DB: d1() });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  sqlite.close();
});

describe("daily finishes that could not be saved", () => {
  it("keeps the streak whole across a day the cloud missed", async () => {
    await completeDaily(day(-3), SCORE);
    await completeDaily(day(-2), SCORE);
    online = false;
    await completeDaily(day(-1), SCORE);
    expect(cloudStreak()).toEqual([day(-2), 2]);
    online = true;
    expect(await completeDaily(day(0), SCORE)).toEqual({ lastCompletedOn: day(0), streak: 4 });
    expect(cloudStreak()).toEqual([day(0), 4]);
    expect(count("daily_plays")).toBe(4);
  });

  it("sends a waiting finish when the streak is next read", async () => {
    status = 500;
    await completeDaily(day(0), SCORE);
    status = null;
    await loadStreak();
    expect(cloudStreak()).toEqual([day(0), 1]);
  });

  it("mends the streak when another device already played the next day", async () => {
    const phone = storage;
    await completeDaily(day(-4), SCORE);
    await completeDaily(day(-3), SCORE);
    online = false;
    await completeDaily(day(-2), SCORE);
    await completeDaily(day(-1), SCORE);
    online = true;
    storage = device();
    await completeDaily(day(0), SCORE);
    expect(cloudStreak()).toEqual([day(0), 1]);
    storage = phone;
    expect((await loadStreak()).streak).toBe(5);
    expect(cloudStreak()).toEqual([day(0), 5]);
  });

  it("does not invent days, or move the last day back", () => {
    const current = { lastCompletedOn: "2026-12-20", streak: 2 };
    expect(joinLateFinish(current, "2026-12-10", new Set())).toEqual(current);
    expect(joinLateFinish(current, "2026-12-19", new Set())).toEqual(current);
    expect(joinLateFinish(current, "2026-12-18", new Set(["2026-12-17", "2026-12-15"])).streak).toBe(4);
  });

  it("accepts the last month and nothing further out", () => {
    const now = new Date("2026-12-29T12:00:00Z");
    expect(isAcceptedCompletionDate("2026-11-29", now)).toBe(true);
    expect(isAcceptedCompletionDate("2026-11-28", now)).toBe(false);
    expect(isAcceptedCompletionDate("2026-12-31", now)).toBe(false);
  });
});

describe("game scores that could not be saved", () => {
  it("keeps the game and saves it once, at the time it was played", async () => {
    online = false;
    expect(await submitRun(run())).toBe(false);
    const playedAt = JSON.parse(storage.get("textline-nextline-outbox")!)[0].body.completedAt;
    await flushOutbox();
    expect(count("runs")).toBe(0);
    online = true;
    await Promise.all([flushOutbox(), flushOutbox()]);
    expect(sqlite.prepare("SELECT completed_at FROM runs").all()).toEqual([{ completed_at: playedAt }]);
    expect(storage.get("textline-nextline-outbox")).toBe("[]");
  });

  it("drops a game the server refuses, so it does not block the next", async () => {
    expect(await submitRun(run("not-an-id"))).toBe(false);
    expect(await submitRun(run())).toBe(true);
    expect(storage.get("textline-nextline-outbox")).toBe("[]");
  });

  it("never sends one person's game under another account", async () => {
    online = false;
    await submitRun(run());
    online = true;
    for (const [key, value] of device("matty")) storage.set(key, value);
    await flushOutbox();
    expect(count("runs", "matty")).toBe(0);
    for (const [key, value] of device("colin")) storage.set(key, value);
    await flushOutbox();
    expect(count("runs")).toBe(1);
  });
});

describe("stars from before the star API", () => {
  const star = (lineIndex: number, starredAt: string, text = "line", loved = false) => ({
    titleId: "film", lineIndex, text, starredAt, loved, origin: "mine",
  });
  const saved = () =>
    sqlite.prepare("SELECT line_index, loved FROM stars WHERE player_id = 'colin' ORDER BY line_index").all();
  const OLD = "2026-08-31T00:00:00.000Z";

  beforeEach(() => {
    storage.set("textline-nextline-stars", JSON.stringify({
      stars: [star(1, OLD), star(2, OLD, "line", true), star(3, "2026-11-01T00:00:00.000Z"), star(4, OLD, "")],
    }));
  });

  it("uploads only the old ones, and only once", async () => {
    online = false;
    await uploadOldStars();
    online = true;
    await uploadOldStars();
    expect(saved()).toEqual([{ line_index: 1, loved: 0 }, { line_index: 2, loved: 1 }]);
    sqlite.exec("DELETE FROM stars");
    await uploadOldStars();
    expect(saved()).toEqual([]);
  });

  it("waits for a live session instead of filing them as anonymous", async () => {
    sqlite.exec("DELETE FROM sessions");
    await uploadOldStars();
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM stars").get()?.n).toBe(0);
  });
});
