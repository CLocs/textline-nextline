import { describe, expect, it } from "vitest";
import { handleRequest } from "../api/src/index.js";
import { isExpired } from "../api/src/crypto.js";
import { OWNER_EMAIL } from "../src/lib/content/owner.js";
import {
  applyEditsToLines,
  mergeApprovedEdit,
  suggestionError,
  type StoredLineEdit,
} from "../src/lib/content/lineEditMatch.js";

const OWNER_ID = "owner-1";
const OTHER_ID = "other-1";
const OWNER_SESSION = "owner-session";
const OTHER_SESSION = "other-session";

type UserRow = { id: string; email: string; display_name: string | null; created_at: string };
type SessionRow = { id: string; user_id: string; expires_at: string };
type EditRow = {
  id: string;
  title_id: string;
  line_index: number;
  start_ms: number;
  original_text: string;
  suggested_text: string;
  user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
};

function futureIso() {
  return new Date(Date.now() + 86_400_000).toISOString();
}

function edit(partial: Partial<StoredLineEdit> & Pick<StoredLineEdit, "status">): StoredLineEdit {
  return {
    id: partial.id ?? "edit-1",
    titleId: partial.titleId ?? "friday-1995",
    lineIndex: partial.lineIndex ?? 4,
    startMs: partial.startMs ?? 12000,
    originalText: partial.originalText ?? "They said the hard r.",
    suggestedText: partial.suggestedText ?? "They said the a sound.",
    userId: partial.userId ?? OTHER_ID,
    status: partial.status,
    createdAt: partial.createdAt ?? "2026-12-01T00:00:00.000Z",
    updatedAt: partial.updatedAt ?? "2026-12-01T00:00:00.000Z",
  };
}

function createDb() {
  const users: UserRow[] = [
    { id: OWNER_ID, email: OWNER_EMAIL, display_name: "Das", created_at: futureIso() },
    { id: OTHER_ID, email: "friend@gmail.com", display_name: "Friend", created_at: futureIso() },
  ];
  const sessions: SessionRow[] = [
    { id: OWNER_SESSION, user_id: OWNER_ID, expires_at: futureIso() },
    { id: OTHER_SESSION, user_id: OTHER_ID, expires_at: futureIso() },
  ];
  const edits: EditRow[] = [];

  function statement(sql: string, args: unknown[]) {
    return {
      bind(...next: unknown[]) {
        return statement(sql, next);
      },
      async run() {
        if (sql.includes("INSERT INTO line_edits")) {
          const [id, title_id, line_index, start_ms, original_text, suggested_text, user_id, status, created_at, updated_at] =
            args as [string, string, number, number, string, string, string, string, string, string];
          edits.push({
            id,
            title_id,
            line_index,
            start_ms,
            original_text,
            suggested_text,
            user_id,
            status,
            created_at,
            updated_at,
          });
          return { success: true, meta: { changes: 1 } };
        }
        if (sql.includes("SET status = 'revoked'") && sql.includes("id != ?")) {
          const [updated_at, title_id, start_ms, id] = args as [string, string, number, string];
          let changes = 0;
          for (const row of edits) {
            if (row.title_id === title_id && row.start_ms === start_ms && row.status === "approved" && row.id !== id) {
              row.status = "revoked";
              row.updated_at = updated_at;
              changes += 1;
            }
          }
          return { success: true, meta: { changes } };
        }
        if (sql.includes("SET status = 'revoked'") && sql.includes("status = 'approved'")) {
          const [updated_at, title_id, start_ms] = args as [string, string, number];
          let changes = 0;
          for (const row of edits) {
            if (row.title_id === title_id && row.start_ms === start_ms && row.status === "approved") {
              row.status = "revoked";
              row.updated_at = updated_at;
              changes += 1;
            }
          }
          return { success: true, meta: { changes } };
        }
        if (sql.includes("SET status = 'approved'") && sql.includes("status = 'pending'")) {
          const [updated_at, id] = args as [string, string];
          const row = edits.find((item) => item.id === id && item.status === "pending");
          if (!row) return { success: true, meta: { changes: 0 } };
          row.status = "approved";
          row.updated_at = updated_at;
          return { success: true, meta: { changes: 1 } };
        }
        if (sql.includes("SET status = 'approved', line_index")) {
          const [line_index, start_ms, updated_at, id] = args as [number, number, string, string];
          const row = edits.find((item) => item.id === id && item.status === "detached");
          if (!row) return { success: true, meta: { changes: 0 } };
          row.line_index = line_index;
          row.start_ms = start_ms;
          row.status = "approved";
          row.updated_at = updated_at;
          return { success: true, meta: { changes: 1 } };
        }
        if (sql.includes("SET status = ?")) {
          const [status, updated_at, id, from] = args as [string, string, string, string];
          const row = edits.find((item) => item.id === id && item.status === from);
          if (!row) return { success: true, meta: { changes: 0 } };
          row.status = status;
          row.updated_at = updated_at;
          return { success: true, meta: { changes: 1 } };
        }
        return { success: true, meta: { changes: 0 } };
      },
      async first<T>() {
        if (sql.includes("FROM sessions s") && sql.includes("JOIN users u")) {
          const [sessionId] = args as [string];
          const session = sessions.find((row) => row.id === sessionId);
          if (!session || isExpired(session.expires_at)) return null;
          const user = users.find((row) => row.id === session.user_id);
          if (!user) return null;
          return {
            session_id: session.id,
            session_expires: session.expires_at,
            id: user.id,
            email: user.email,
            display_name: user.display_name,
            created_at: user.created_at,
          } as T;
        }
        if (sql.includes("COUNT(*)")) {
          const [userId] = args as [string];
          return { n: edits.filter((row) => row.user_id === userId && row.status === "pending").length } as T;
        }
        if (sql.includes("SELECT title_id, start_ms, status")) {
          const [id] = args as [string];
          const row = edits.find((item) => item.id === id);
          return (row ? { title_id: row.title_id, start_ms: row.start_ms, status: row.status } : null) as T;
        }
        if (sql.includes("SELECT title_id, status")) {
          const [id] = args as [string];
          const row = edits.find((item) => item.id === id);
          return (row ? { title_id: row.title_id, status: row.status } : null) as T;
        }
        return null;
      },
      async all<T>() {
        let rows = edits.slice();
        if (sql.includes("status = 'approved' AND title_id")) {
          const [titleId] = args as [string];
          rows = rows.filter((row) => row.status === "approved" && row.title_id === titleId);
        } else if (sql.includes("status = 'approved'")) {
          rows = rows.filter((row) => row.status === "approved");
        } else if (sql.includes("status = 'pending'")) {
          const [userId, titleId] = args as [string, string];
          rows = rows.filter((row) => row.user_id === userId && row.title_id === titleId && row.status === "pending");
        }
        if (sql.includes("LEFT JOIN users")) {
          return {
            results: rows.map((row) => ({
              ...row,
              display_name: users.find((user) => user.id === row.user_id)?.display_name ?? null,
            })) as T[],
          };
        }
        return { results: rows as T[] };
      },
    };
  }

  const db = {
    prepare(sql: string) {
      return statement(sql, []);
    },
    batch(statements: Array<{ run: () => Promise<{ meta?: { changes?: number } }> }>) {
      return Promise.all(statements.map((item) => item.run()));
    },
  } as unknown as D1Database;

  return { db, edits };
}

const origin = { Origin: "http://localhost:5173" };
const envBase = { ALLOWED_ORIGINS: "http://localhost:5173" };

function suggest(text: string, publish = false) {
  return {
    titleId: "friday-1995",
    lineIndex: 4,
    startMs: 12000,
    originalText: "They said the hard r.",
    suggestedText: text,
    publish,
  };
}

describe("line correction rules", () => {
  const lines = [
    { index: 4, text: "They said the hard r.", startMs: 12000 },
    { index: 5, text: "No they didn't.", startMs: 15000 },
  ];

  it("refuses an unchanged line and a line that runs away from the cue", () => {
    expect(suggestionError("They said the hard r.", "They said the hard r.")).toMatch(/matches/);
    expect(suggestionError("Hi", `${"word ".repeat(80)}tail`)).toMatch(/too long/);
    expect(suggestionError("They said the hard r.", "They said the a sound.")).toBeNull();
  });

  it("keeps, reattaches, absorbs, and detaches an approved correction", () => {
    const row = edit({ status: "approved" });
    expect(mergeApprovedEdit(row, lines, "2026-12-08T00:00:00.000Z").edit.status).toBe("approved");

    const shifted = [{ index: 9, text: "They said the hard r.", startMs: 12000 }];
    const reattached = mergeApprovedEdit(row, shifted, "2026-12-08T00:00:00.000Z");
    expect(reattached.edit.lineIndex).toBe(9);
    expect(reattached.note).toMatch(/Stars stay/);

    const fixed = [{ index: 4, text: "They said the a sound.", startMs: 12000 }];
    expect(mergeApprovedEdit(row, fixed, "2026-12-08T00:00:00.000Z").edit.status).toBe("absorbed");

    const gone = [{ index: 4, text: "A different cue.", startMs: 12000 }];
    expect(mergeApprovedEdit(row, gone, "2026-12-08T00:00:00.000Z").edit.status).toBe("detached");
  });

  it("draws approved wording over the file and stops when it is revoked", () => {
    const row = edit({ status: "approved" });
    expect(applyEditsToLines(lines, [row])[0]?.text).toBe("They said the a sound.");
    expect(applyEditsToLines(lines, [{ ...row, status: "revoked" }])[0]?.text).toBe("They said the hard r.");
  });
});

describe("line correction HTTP", () => {
  it("requires a signed-in player", async () => {
    const { db } = createDb();
    const response = await handleRequest(
      new Request("http://localhost/api/line-edits", {
        method: "POST",
        headers: { ...origin, "Content-Type": "application/json" },
        body: JSON.stringify(suggest("They said the a sound.")),
      }),
      { DB: db, ...envBase },
    );
    expect(response.status).toBe(401);
  });

  it("lets a player suggest and only the owner publish or decide", async () => {
    const { db, edits } = createDb();
    const suggested = await handleRequest(
      new Request("http://localhost/api/line-edits", {
        method: "POST",
        headers: { ...origin, Authorization: `Bearer ${OTHER_SESSION}`, "Content-Type": "application/json" },
        body: JSON.stringify(suggest("They said the a sound.")),
      }),
      { DB: db, ...envBase },
    );
    expect(suggested.status).toBe(200);
    const created = (await suggested.json()) as { edit: { id: string; status: string } };
    expect(created.edit.status).toBe("pending");

    const forbidden = await handleRequest(
      new Request("http://localhost/api/ops/line-edits", {
        headers: { ...origin, Authorization: `Bearer ${OTHER_SESSION}` },
      }),
      { DB: db, ...envBase },
    );
    expect(forbidden.status).toBe(403);

    const publish = await handleRequest(
      new Request("http://localhost/api/line-edits", {
        method: "POST",
        headers: { ...origin, Authorization: `Bearer ${OTHER_SESSION}`, "Content-Type": "application/json" },
        body: JSON.stringify(suggest("They said the a sound now.", true)),
      }),
      { DB: db, ...envBase },
    );
    expect(publish.status).toBe(403);

    const accepted = await handleRequest(
      new Request(`http://localhost/api/ops/line-edits/${created.edit.id}/accept`, {
        method: "POST",
        headers: { ...origin, Authorization: `Bearer ${OWNER_SESSION}` },
      }),
      { DB: db, ...envBase },
    );
    expect(accepted.status).toBe(200);
    expect(edits.find((row) => row.id === created.edit.id)?.status).toBe("approved");

    const ownerFile = await handleRequest(
      new Request("http://localhost/api/line-edits", {
        method: "POST",
        headers: { ...origin, Authorization: `Bearer ${OWNER_SESSION}`, "Content-Type": "application/json" },
        body: JSON.stringify(suggest("They said it clean.", true)),
      }),
      { DB: db, ...envBase },
    );
    expect(ownerFile.status).toBe(200);
    expect(edits.find((row) => row.id === created.edit.id)?.status).toBe("revoked");
    const live = edits.find((row) => row.status === "approved");
    expect(live?.suggested_text).toBe("They said it clean.");

    const revoked = await handleRequest(
      new Request(`http://localhost/api/ops/line-edits/${live!.id}/revoke`, {
        method: "POST",
        headers: { ...origin, Authorization: `Bearer ${OWNER_SESSION}` },
      }),
      { DB: db, ...envBase },
    );
    expect(revoked.status).toBe(200);
    expect(edits.some((row) => row.status === "approved")).toBe(false);
  });

  it("stops a sixth open suggestion", async () => {
    const { db } = createDb();
    for (let i = 0; i < 5; i += 1) {
      const response = await handleRequest(
        new Request("http://localhost/api/line-edits", {
          method: "POST",
          headers: { ...origin, Authorization: `Bearer ${OTHER_SESSION}`, "Content-Type": "application/json" },
          body: JSON.stringify(suggest(`Take ${i} on the a sound.`)),
        }),
        { DB: db, ...envBase },
      );
      expect(response.status).toBe(200);
    }
    const capped = await handleRequest(
      new Request("http://localhost/api/line-edits", {
        method: "POST",
        headers: { ...origin, Authorization: `Bearer ${OTHER_SESSION}`, "Content-Type": "application/json" },
        body: JSON.stringify(suggest("One more a sound.")),
      }),
      { DB: db, ...envBase },
    );
    expect(capped.status).toBe(429);
  });
});
