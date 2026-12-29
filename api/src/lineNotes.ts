export type LineNoteSpeaker = {
  label: string;
  name: string | null;
  userId: string | null;
};

export type LineNoteRow = {
  titleId: string;
  lineIndex: number;
  raw: string;
  text: string;
  speakers: LineNoteSpeaker[];
  updatedAt: string;
};

export type LineNoteKey = {
  titleId: string;
  lineIndex: number;
  /** The `updatedAt` this device last saw. Null when it has never seen a cloud note here. */
  baseUpdatedAt: string | null;
};

export type LineNoteBody = LineNoteKey & Pick<LineNoteRow, "raw" | "text" | "speakers">;

/** `conflict` means nothing was written. `note` is what the account holds now. */
export type LineNoteWrite =
  | { ok: true; updatedAt: string }
  | { ok: false; conflict: true; note: LineNoteRow | null };

export const MAX_NOTE_CHARS = 20_000;
const MAX_SPEAKERS = 50;

type LineNoteDbRow = {
  title_id: string;
  line_index: number;
  raw: string;
  text: string;
  speakers: string;
  updated_at: string;
};

const COLUMNS = "title_id, line_index, raw, text, speakers, updated_at";

function parseSpeakers(value: unknown): LineNoteSpeaker[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_SPEAKERS) return null;
  const speakers: LineNoteSpeaker[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const { label, name, userId } = item as Record<string, unknown>;
    if (typeof label !== "string" || label.length > 200) return null;
    speakers.push({
      label,
      name: typeof name === "string" ? name.slice(0, 200) : null,
      userId: typeof userId === "string" ? userId.slice(0, 200) : null,
    });
  }
  return speakers;
}

function mapRow(row: LineNoteDbRow): LineNoteRow {
  let speakers: LineNoteSpeaker[] = [];
  try {
    speakers = parseSpeakers(JSON.parse(row.speakers)) ?? [];
  } catch {
    // An unreadable speaker list must not hide the note.
  }
  return {
    titleId: row.title_id,
    lineIndex: row.line_index,
    raw: row.raw,
    text: row.text,
    speakers,
    updatedAt: row.updated_at,
  };
}

export function parseLineNoteKey(body: unknown): LineNoteKey | null {
  if (!body || typeof body !== "object") return null;
  const { titleId, lineIndex, baseUpdatedAt } = body as Record<string, unknown>;
  if (typeof titleId !== "string" || !titleId.trim() || titleId.length > 180) return null;
  if (typeof lineIndex !== "number" || !Number.isInteger(lineIndex) || lineIndex < 0) return null;
  if (baseUpdatedAt !== null && baseUpdatedAt !== undefined && typeof baseUpdatedAt !== "string") {
    return null;
  }
  return { titleId: titleId.trim(), lineIndex, baseUpdatedAt: baseUpdatedAt ?? null };
}

export function parseLineNoteBody(body: unknown): LineNoteBody | null {
  const key = parseLineNoteKey(body);
  if (!key) return null;
  const { raw, text, speakers } = body as Record<string, unknown>;
  if (typeof raw !== "string" || typeof text !== "string") return null;
  if (!raw.trim() && !text.trim()) return null;
  if (raw.length > MAX_NOTE_CHARS || text.length > MAX_NOTE_CHARS) return null;
  const parsedSpeakers = parseSpeakers(speakers);
  if (!parsedSpeakers) return null;
  return { ...key, raw, text, speakers: parsedSpeakers };
}

export async function fetchMyLineNotes(db: D1Database, userId: string): Promise<LineNoteRow[]> {
  const result = await db
    .prepare(
      `SELECT ${COLUMNS} FROM line_notes WHERE user_id = ? ORDER BY title_id ASC, line_index ASC`,
    )
    .bind(userId)
    .all<LineNoteDbRow>();
  return (result.results ?? []).map(mapRow);
}

async function conflict(db: D1Database, userId: string, key: LineNoteKey): Promise<LineNoteWrite> {
  const row = await db
    .prepare(
      `SELECT ${COLUMNS} FROM line_notes WHERE user_id = ? AND title_id = ? AND line_index = ?`,
    )
    .bind(userId, key.titleId, key.lineIndex)
    .first<LineNoteDbRow>();
  return { ok: false, conflict: true, note: row ? mapRow(row) : null };
}

/** Strictly later than the version it replaces, even inside one millisecond. */
function nextVersion(base: string | null): string {
  const previous = base ? Date.parse(base) : Number.NaN;
  const now = Date.now();
  return new Date(Number.isFinite(previous) ? Math.max(now, previous + 1) : now).toISOString();
}

/** Writes only over the version this device saw, so one device never erases another's words. */
export async function putLineNote(
  db: D1Database,
  userId: string,
  note: LineNoteBody,
): Promise<LineNoteWrite> {
  const updatedAt = nextVersion(note.baseUpdatedAt);
  const speakers = JSON.stringify(note.speakers);
  const result =
    note.baseUpdatedAt === null
      ? await db
          .prepare(
            `INSERT INTO line_notes
               (user_id, title_id, line_index, raw, text, speakers, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(user_id, title_id, line_index) DO NOTHING`,
          )
          .bind(
            userId,
            note.titleId,
            note.lineIndex,
            note.raw,
            note.text,
            speakers,
            updatedAt,
            updatedAt,
          )
          .run()
      : await db
          .prepare(
            `UPDATE line_notes SET raw = ?, text = ?, speakers = ?, updated_at = ?
             WHERE user_id = ? AND title_id = ? AND line_index = ? AND updated_at = ?`,
          )
          .bind(
            note.raw,
            note.text,
            speakers,
            updatedAt,
            userId,
            note.titleId,
            note.lineIndex,
            note.baseUpdatedAt,
          )
          .run();
  if (result.meta.changes > 0) return { ok: true, updatedAt };
  return conflict(db, userId, note);
}

/** Deletes only the version this device saw. `note: null` means it was already gone. */
export async function deleteLineNote(
  db: D1Database,
  userId: string,
  key: LineNoteKey,
): Promise<LineNoteWrite> {
  if (key.baseUpdatedAt !== null) {
    const result = await db
      .prepare(
        `DELETE FROM line_notes
         WHERE user_id = ? AND title_id = ? AND line_index = ? AND updated_at = ?`,
      )
      .bind(userId, key.titleId, key.lineIndex, key.baseUpdatedAt)
      .run();
    if (result.meta.changes > 0) return { ok: true, updatedAt: key.baseUpdatedAt };
  }
  return conflict(db, userId, key);
}
