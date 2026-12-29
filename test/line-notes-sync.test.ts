import { readFileSync } from "node:fs";
import type { DatabaseSync as Database } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRequest } from "../api/src/index.js";
import { getLineNotesForTitle, saveLineNote } from "../src/lib/watch/lineNotes.js";
import { lineNoteSyncState, syncLineNotes } from "../src/lib/watch/lineNotesSync.js";

// The real schema and the real Worker, so a SQL mistake fails here.
const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite");

const NOTES_KEY = "textline-nextline-line-notes";
const FILM = "the-odyssey-1997";

function d1(sqlite: Database): D1Database {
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

type Device = Map<string, string>;

let sqlite: Database;
let storage: Device;
let online: boolean;
/** Runs once, after the server has answered the next write. */
let afterWrite: (() => void) | null;
let loseNextReply: boolean;

function device(user = "colin"): Device {
  return new Map([
    ["textline-nextline-session", `session-${user}`],
    ["textline-nextline-user", JSON.stringify({ id: user, email: `${user}@example.com` })],
  ]);
}

/** A note as the site saved it before cloud saving. */
function oldNote(lineIndex: number, text: string) {
  return { titleId: FILM, lineIndex, raw: text, text, speakers: [] };
}

function putOldNotes(on: Device, ...notes: unknown[]) {
  on.set(NOTES_KEY, JSON.stringify({ notes }));
}

async function syncOn(on: Device) {
  storage = on;
  await syncLineNotes();
}

function read(on: Device, lineIndex = 1): string | undefined {
  storage = on;
  return getLineNotesForTitle(FILM).find((note) => note.lineIndex === lineIndex)?.text;
}

function cloud(user = "colin") {
  return sqlite
    .prepare("SELECT line_index, text FROM line_notes WHERE user_id = ? ORDER BY line_index")
    .all(user)
    .map((row) => [row.line_index, row.text]);
}

beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("../api/schema.sql", import.meta.url), "utf8"));
  for (const user of ["colin", "matty"]) {
    sqlite
      .prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?)")
      .run(user, `${user}@example.com`, "2026-01-01T00:00:00.000Z");
    sqlite
      .prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)")
      .run(`session-${user}`, user, "2999-01-01T00:00:00.000Z");
  }
  storage = device();
  online = true;
  afterWrite = null;
  loseNextReply = false;
  vi.stubEnv("VITE_API_URL", "http://api.test");
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (!online) throw new TypeError("offline");
    const response = await handleRequest(new Request(url, init), { DB: d1(sqlite) });
    if (init.method) {
      afterWrite?.();
      afterWrite = null;
      if (loseNextReply) {
        loseNextReply = false;
        throw new TypeError("connection dropped");
      }
    }
    return response;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  sqlite.close();
});

describe("line notes in the cloud", () => {
  it("uploads the notes each PC already had, and shows them all on both", async () => {
    const desktop = device();
    const laptop = device();
    putOldNotes(desktop, oldNote(1, "lotus"), oldNote(2, "sirens"));
    putOldNotes(laptop, oldNote(3, "cyclops"));

    await syncOn(desktop);
    expect(lineNoteSyncState()).toEqual({ phase: "saved", total: 2, pending: 0 });
    await syncOn(laptop);
    await syncOn(desktop);

    expect(cloud()).toEqual([[1, "lotus"], [2, "sirens"], [3, "cyclops"]]);
    expect(read(desktop, 3)).toBe("cyclops");
    expect(read(laptop, 1)).toBe("lotus");
  });

  it("keeps both when two PCs already had different notes on one line", async () => {
    const desktop = device();
    const laptop = device();
    putOldNotes(desktop, oldNote(1, "ok"));
    putOldNotes(laptop, oldNote(1, "looks ok to me"));
    await syncOn(desktop);
    await syncOn(laptop);
    await syncOn(desktop);
    expect(cloud()).toEqual([[1, "ok\n\nlooks ok to me"]]);
    expect(read(desktop)).toBe("ok\n\nlooks ok to me");
  });

  it("does not double a note both PCs share, or one whose reply was lost", async () => {
    const desktop = device();
    const laptop = device();
    putOldNotes(desktop, oldNote(1, "lotus"));
    putOldNotes(laptop, oldNote(1, "lotus"));
    loseNextReply = true;
    await syncOn(desktop);
    expect(lineNoteSyncState().phase).toBe("failed");
    await syncOn(desktop);
    await syncOn(laptop);
    expect(cloud()).toEqual([[1, "lotus"]]);
    expect(lineNoteSyncState()).toEqual({ phase: "saved", total: 1, pending: 0 });
  });

  it("carries an edit and a delete to the other device", async () => {
    const desktop = device();
    const laptop = device();
    storage = desktop;
    saveLineNote(FILM, 1, "lotus");
    await syncOn(desktop);
    await syncOn(laptop);
    saveLineNote(FILM, 1, "lotus eaters");
    await syncOn(laptop);
    await syncOn(desktop);
    expect(read(desktop)).toBe("lotus eaters");
    saveLineNote(FILM, 1, "");
    await syncOn(desktop);
    await syncOn(laptop);
    expect(read(laptop)).toBeUndefined();
    expect(cloud()).toEqual([]);
  });

  it("holds a note typed offline and uploads it later", async () => {
    const desktop = device();
    online = false;
    storage = desktop;
    saveLineNote(FILM, 1, "lotus");
    await syncOn(desktop);
    expect(lineNoteSyncState()).toEqual({ phase: "failed", total: 1, pending: 1 });
    expect(read(desktop)).toBe("lotus");
    online = true;
    await syncOn(desktop);
    expect(cloud()).toEqual([[1, "lotus"]]);
  });

  it("does not let a delete here erase words written on another device", async () => {
    const desktop = device();
    const laptop = device();
    putOldNotes(desktop, oldNote(1, "lotus"));
    await syncOn(desktop);
    await syncOn(laptop);
    saveLineNote(FILM, 1, "lotus eaters");
    await syncOn(laptop);
    storage = desktop;
    saveLineNote(FILM, 1, "");
    await syncOn(desktop);
    expect(cloud()).toEqual([[1, "lotus eaters"]]);
    expect(read(desktop)).toBe("lotus eaters");
  });

  it("keeps words typed while an upload is in flight", async () => {
    const desktop = device();
    storage = desktop;
    saveLineNote(FILM, 1, "first");
    afterWrite = () => saveLineNote(FILM, 1, "second");
    await syncOn(desktop);
    expect(read(desktop)).toBe("second");
    expect(cloud()).toEqual([[1, "second"]]);
  });

  it("keeps words that arrived while the note was open for editing", async () => {
    const desktop = device();
    putOldNotes(desktop, oldNote(1, "from the laptop"));
    storage = desktop;
    saveLineNote(FILM, 1, "typed here", "");
    expect(read(desktop)).toBe("from the laptop\n\ntyped here");
    saveLineNote(FILM, 1, "", "older wording");
    expect(read(desktop)).toBe("from the laptop\n\ntyped here");
  });

  it("keeps one account's notes away from another on the same browser", async () => {
    const shared = device("colin");
    storage = shared;
    saveLineNote(FILM, 1, "colin's");
    for (const [key, value] of device("matty")) shared.set(key, value);
    await syncOn(shared);
    expect(read(shared)).toBeUndefined();
    expect(cloud("matty")).toEqual([]);
    for (const [key, value] of device("colin")) shared.set(key, value);
    await syncOn(shared);
    expect(cloud("colin")).toEqual([[1, "colin's"]]);
  });

  it("refuses notes without a session", async () => {
    for (const init of [{}, { method: "PUT", body: "{}" }, { method: "DELETE", body: "{}" }]) {
      const path = "method" in init ? "/api/notes" : "/api/notes/mine";
      const response = await handleRequest(new Request(`http://api.test${path}`, init), { DB: d1(sqlite) });
      expect(response.status).toBe(401);
    }
  });
});
