import { readFileSync } from "node:fs";
import type { DatabaseSync as Database } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRequest } from "../api/src/index.js";

const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite");

// Every line is playable and framed here, so only the choice of lines is under test.
vi.mock("../src/lib/content/browser.js", () => ({ getTitle: (id: string) => ({ id }) }));
vi.mock("../src/lib/content/lines.js", () => ({
  getLine: (_title: unknown, lineIndex: number) => ({ lineIndex, text: "Line" }),
}));
vi.mock("../src/lib/content/playable.js", () => ({
  isPlayableLine: () => true,
  getNextPlayableLine: () => ({}),
}));
vi.mock("../src/lib/content/stillsLines.js", () => ({ hasSceneFrame: () => true }));

const { loadTodaysCards } = await import("../src/lib/game/dailyLoad.js");

const TODAY = new Date(2026, 11, 30, 9);
const TOMORROW = new Date(2026, 11, 31, 9);
let sqlite: Database;
let storage: Map<string, string>;
let online: boolean;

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

function device(session = "session-colin"): Map<string, string> {
  return new Map([
    ["textline-nextline-session", session],
    ["textline-nextline-user", JSON.stringify({ id: "colin", email: "colin@example.com" })],
  ]);
}

function star(titleId: string, lineIndex: number, loved: boolean, player = "colin"): void {
  sqlite
    .prepare(
      `INSERT INTO stars (title_id, line_index, player_id, starred_at, loved) VALUES (?, ?, ?, '2026-12-01', ?)`,
    )
    .run(titleId, lineIndex, player, loved ? 1 : 0);
}

const mine = (cards: { titleId: string; lineIndex: number; slot?: string }[]) =>
  cards.filter((card) => card.slot === "starred").map((card) => `${card.titleId}:${card.lineIndex}`).sort();

beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("../api/schema.sql", import.meta.url), "utf8"));
  sqlite.exec(`INSERT INTO users (id, email, created_at) VALUES ('colin', 'colin@example.com', '2026-01-01');
    INSERT INTO sessions (id, user_id, expires_at) VALUES ('session-colin', 'colin', '2999-01-01T00:00:00.000Z');`);
  for (let i = 0; i < 9; i += 1) star("crowd", i, true, "someone");
  for (let i = 0; i < 6; i += 1) star("starred", i, false);
  star("loved", 1, true);
  star("loved", 2, true);
  storage = device();
  online = true;
  vi.stubEnv("VITE_API_URL", "http://api.test");
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (!online) throw new TypeError("offline");
    return handleRequest(new Request(url, init), { DB: d1() });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  sqlite.close();
});

describe("today's three", () => {
  it("is the same on a device that has never opened the starred titles", async () => {
    const pc = await loadTodaysCards(TODAY);
    storage = device();
    expect(await loadTodaysCards(TODAY)).toEqual(pc);
    expect(mine(pc).every((key) => /^(loved|starred):/.test(key))).toBe(true);
  });

  it("stays put when a line is loved during the day", async () => {
    const before = await loadTodaysCards(TODAY);
    for (let i = 10; i < 60; i += 1) star("loved", i, true);
    expect(await loadTodaysCards(TODAY)).toEqual(before);
    expect(mine(await loadTodaysCards(TOMORROW)).every((key) => key.startsWith("loved:"))).toBe(true);
  });

  it("does not keep a draw made offline or with an expired session", async () => {
    online = false;
    await loadTodaysCards(TODAY);
    online = true;
    const good = await loadTodaysCards(TODAY);
    expect(mine(good).every((key) => /^(loved|starred):/.test(key))).toBe(true);

    storage = device("session-expired");
    await loadTodaysCards(TODAY);
    storage.set("textline-nextline-session", "session-colin");
    expect(await loadTodaysCards(TODAY)).toEqual(good);
  });

  it("does not hand one person's three to the next person on the device", async () => {
    storage = new Map();
    const guest = await loadTodaysCards(TODAY);
    storage = device();
    expect(mine(await loadTodaysCards(TODAY))).not.toEqual(mine(guest));
    storage.delete("textline-nextline-session");
    storage.delete("textline-nextline-user");
    expect(await loadTodaysCards(TODAY)).toEqual(guest);
  });
});
