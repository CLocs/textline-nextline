import { createId } from "./crypto.js";
import { isOwnerEmail } from "./ops.js";
import type { User } from "./auth.js";
import { isTitleId } from "./runs.js";
import {
  OPEN_SUGGESTION_CAP,
  suggestionError,
  type LineEditStatus,
  type StoredLineEdit,
} from "../../src/lib/content/lineEditMatch.js";

export type LineEditView = StoredLineEdit & {
  displayName: string;
};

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
  display_name?: string | null;
};

const STATUSES = new Set<LineEditStatus>([
  "pending",
  "approved",
  "denied",
  "revoked",
  "absorbed",
  "detached",
]);

function viewOf(row: EditRow): LineEditView | null {
  if (!STATUSES.has(row.status as LineEditStatus)) return null;
  return {
    id: row.id,
    titleId: row.title_id,
    lineIndex: row.line_index,
    startMs: row.start_ms,
    originalText: row.original_text,
    suggestedText: row.suggested_text,
    userId: row.user_id,
    status: row.status as LineEditStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    displayName: row.display_name?.trim() || "A player",
  };
}

export type SuggestBody = {
  titleId: string;
  lineIndex: number;
  startMs: number;
  originalText: string;
  suggestedText: string;
  publish: boolean;
};

export function parseSuggestBody(body: unknown): SuggestBody | null {
  if (!body || typeof body !== "object") return null;
  const row = body as Record<string, unknown>;
  const titleId = typeof row.titleId === "string" ? row.titleId.trim() : "";
  const originalText = typeof row.originalText === "string" ? row.originalText : "";
  const suggestedText = typeof row.suggestedText === "string" ? row.suggestedText : "";
  const lineIndex = row.lineIndex;
  const startMs = row.startMs;
  if (!isTitleId(titleId)) return null;
  if (typeof lineIndex !== "number" || !Number.isInteger(lineIndex) || lineIndex < 0 || lineIndex > 100_000) {
    return null;
  }
  if (typeof startMs !== "number" || !Number.isInteger(startMs) || startMs < 0 || startMs > 86_400_000) {
    return null;
  }
  if (originalText.length > 2_000 || suggestedText.length > 2_000) return null;
  return {
    titleId,
    lineIndex,
    startMs,
    originalText,
    suggestedText,
    publish: row.publish === true,
  };
}

export async function submitLineEdit(
  db: D1Database,
  user: User,
  body: SuggestBody,
): Promise<{ edit: LineEditView } | { error: string; status: number }> {
  if (body.publish && !isOwnerEmail(user.email)) {
    return { error: "Forbidden", status: 403 };
  }
  const problem = suggestionError(body.originalText, body.suggestedText);
  if (problem) return { error: problem, status: 400 };

  const originalText = body.originalText.trim();
  const suggestedText = body.suggestedText.trim();
  const now = new Date().toISOString();

  if (!body.publish) {
    const open = await db
      .prepare(
        `SELECT COUNT(*) AS n FROM line_edits WHERE user_id = ? AND status = 'pending'`,
      )
      .bind(user.id)
      .first<{ n: number }>();
    if ((open?.n ?? 0) >= OPEN_SUGGESTION_CAP) {
      return { error: "You already have 5 open suggestions", status: 429 };
    }
  }

  const id = createId();
  const status: LineEditStatus = body.publish ? "approved" : "pending";
  if (status === "approved") {
    await db
      .prepare(
        `UPDATE line_edits
         SET status = 'revoked', updated_at = ?
         WHERE title_id = ? AND start_ms = ? AND status = 'approved'`,
      )
      .bind(now, body.titleId, body.startMs)
      .run();
  }
  await db
    .prepare(
      `INSERT INTO line_edits (
         id, title_id, line_index, start_ms, original_text, suggested_text, user_id, status, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      body.titleId,
      body.lineIndex,
      body.startMs,
      originalText,
      suggestedText,
      user.id,
      status,
      now,
      now,
    )
    .run();

  return {
    edit: {
      id,
      titleId: body.titleId,
      lineIndex: body.lineIndex,
      startMs: body.startMs,
      originalText,
      suggestedText,
      userId: user.id,
      status,
      createdAt: now,
      updatedAt: now,
      displayName: user.displayName?.trim() || "A player",
    },
  };
}

export async function listApprovedLineEdits(db: D1Database, titleId: string | null): Promise<StoredLineEdit[]> {
  const sql = titleId
    ? `SELECT id, title_id, line_index, start_ms, original_text, suggested_text, user_id, status, created_at, updated_at
       FROM line_edits WHERE status = 'approved' AND title_id = ?`
    : `SELECT id, title_id, line_index, start_ms, original_text, suggested_text, user_id, status, created_at, updated_at
       FROM line_edits WHERE status = 'approved'`;
  const query = titleId ? db.prepare(sql).bind(titleId) : db.prepare(sql);
  const result = await query.all<EditRow>();
  return (result.results ?? []).flatMap((row) => {
    const view = viewOf(row);
    if (!view) return [];
    const { displayName: _name, ...edit } = view;
    return [edit];
  });
}

export async function listMyPending(db: D1Database, userId: string, titleId: string): Promise<StoredLineEdit[]> {
  const result = await db
    .prepare(
      `SELECT id, title_id, line_index, start_ms, original_text, suggested_text, user_id, status, created_at, updated_at
       FROM line_edits
       WHERE user_id = ? AND title_id = ? AND status = 'pending'
       ORDER BY created_at DESC`,
    )
    .bind(userId, titleId)
    .all<EditRow>();
  return (result.results ?? []).flatMap((row) => {
    const view = viewOf(row);
    if (!view) return [];
    const { displayName: _name, ...edit } = view;
    return [edit];
  });
}

export async function listLineEditsForOwner(db: D1Database): Promise<LineEditView[]> {
  const result = await db
    .prepare(
      `SELECT e.id, e.title_id, e.line_index, e.start_ms, e.original_text, e.suggested_text,
              e.user_id, e.status, e.created_at, e.updated_at, u.display_name
       FROM line_edits e
       LEFT JOIN users u ON u.id = e.user_id
       ORDER BY e.updated_at DESC
       LIMIT 200`,
    )
    .all<EditRow>();
  return (result.results ?? []).flatMap((row) => {
    const view = viewOf(row);
    return view ? [view] : [];
  });
}

async function decide(
  db: D1Database,
  id: string,
  from: LineEditStatus,
  to: LineEditStatus,
): Promise<{ ok: true } | { error: string; status: number }> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "Unknown correction", status: 404 };
  const now = new Date().toISOString();
  if (to === "approved") {
    const row = await db
      .prepare(`SELECT title_id, start_ms, status FROM line_edits WHERE id = ?`)
      .bind(id)
      .first<{ title_id: string; start_ms: number; status: string }>();
    if (!row || row.status !== from) return { error: "That suggestion is no longer waiting", status: 409 };
    await db.batch([
      db
        .prepare(
          `UPDATE line_edits
           SET status = 'revoked', updated_at = ?
           WHERE title_id = ? AND start_ms = ? AND status = 'approved' AND id != ?`,
        )
        .bind(now, row.title_id, row.start_ms, id),
      db
        .prepare(`UPDATE line_edits SET status = 'approved', updated_at = ? WHERE id = ? AND status = 'pending'`)
        .bind(now, id),
    ]);
    return { ok: true };
  }
  const updated = await db
    .prepare(`UPDATE line_edits SET status = ?, updated_at = ? WHERE id = ? AND status = ?`)
    .bind(to, now, id, from)
    .run();
  if ((updated.meta?.changes ?? 0) < 1) {
    return { error: "That suggestion is no longer waiting", status: 409 };
  }
  return { ok: true };
}

export function acceptLineEdit(db: D1Database, id: string) {
  return decide(db, id, "pending", "approved");
}

export function denyLineEdit(db: D1Database, id: string) {
  return decide(db, id, "pending", "denied");
}

export function revokeLineEdit(db: D1Database, id: string) {
  return decide(db, id, "approved", "revoked");
}

export async function retargetLineEdit(
  db: D1Database,
  id: string,
  lineIndex: number,
  startMs: number,
): Promise<{ ok: true } | { error: string; status: number }> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "Unknown correction", status: 404 };
  if (!Number.isInteger(lineIndex) || lineIndex < 0 || lineIndex > 100_000) {
    return { error: "Missing line", status: 400 };
  }
  if (!Number.isInteger(startMs) || startMs < 0 || startMs > 86_400_000) {
    return { error: "Missing cue time", status: 400 };
  }
  const now = new Date().toISOString();
  const row = await db
    .prepare(`SELECT title_id, status FROM line_edits WHERE id = ?`)
    .bind(id)
    .first<{ title_id: string; status: string }>();
  if (!row || row.status !== "detached") return { error: "That correction is not detached", status: 409 };
  await db.batch([
    db
      .prepare(
        `UPDATE line_edits
         SET status = 'revoked', updated_at = ?
         WHERE title_id = ? AND start_ms = ? AND status = 'approved' AND id != ?`,
      )
      .bind(now, row.title_id, startMs, id),
    db
      .prepare(
        `UPDATE line_edits
         SET status = 'approved', line_index = ?, start_ms = ?, updated_at = ?
         WHERE id = ? AND status = 'detached'`,
      )
      .bind(lineIndex, startMs, now, id),
  ]);
  return { ok: true };
}
