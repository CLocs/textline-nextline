import { getStoredUser, isLocalDevSession } from "../auth/session.js";

export type LineNoteSpeaker = {
  label: string;
  name: string | null;
  userId: string | null;
};

/** One room note on a catalog line. `raw` stays; `text` is the wording they kept. */
export type LineNote = {
  titleId: string;
  lineIndex: number;
  raw: string;
  text: string;
  speakers: LineNoteSpeaker[];
};

/** A note as the account holds it. */
export type CloudLineNote = LineNote & { updatedAt: string };

/** What this browser keeps: the note, and whether the account has it yet. */
export type StoredLineNote = LineNote & {
  /** Account that wrote it. Null until someone signed in claims it. */
  ownerId: string | null;
  /** The cloud version this copy started from. Null when the cloud has never had it. */
  baseUpdatedAt: string | null;
  /** True until the cloud confirms this exact wording. */
  dirty: boolean;
  /** Cleared here, and the cloud has not been told yet. */
  deleted: boolean;
};

const STORAGE_KEY = "textline-nextline-line-notes";

const listeners = new Set<() => void>();

export function subscribeLineNotes(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyLineNotes(): void {
  for (const listener of listeners) listener();
}

function isSpeaker(value: unknown): value is LineNoteSpeaker {
  if (!value || typeof value !== "object") return false;
  const speaker = value as LineNoteSpeaker;
  return typeof speaker.label === "string";
}

export function isLineNote(value: unknown): value is LineNote {
  if (!value || typeof value !== "object") return false;
  const note = value as LineNote;
  return (
    typeof note.titleId === "string" &&
    note.titleId.length > 0 &&
    Number.isInteger(note.lineIndex) &&
    note.lineIndex >= 0 &&
    typeof note.raw === "string" &&
    typeof note.text === "string" &&
    Array.isArray(note.speakers) &&
    note.speakers.every(isSpeaker)
  );
}

/** Notes written before cloud saving carry none of the sync fields. They read as not uploaded. */
function withSyncFields(note: LineNote & Partial<StoredLineNote>): StoredLineNote {
  return {
    titleId: note.titleId,
    lineIndex: note.lineIndex,
    raw: note.raw,
    text: note.text,
    speakers: note.speakers,
    ownerId: typeof note.ownerId === "string" ? note.ownerId : null,
    baseUpdatedAt: typeof note.baseUpdatedAt === "string" ? note.baseUpdatedAt : null,
    dirty: note.dirty !== false,
    deleted: note.deleted === true,
  };
}

function readNotes(): StoredLineNote[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { notes?: unknown };
    if (!Array.isArray(parsed.notes)) return [];
    return parsed.notes.filter(isLineNote).map(withSyncFields);
  } catch {
    return [];
  }
}

function writeNotes(notes: StoredLineNote[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ notes }));
  notifyLineNotes();
}

function currentOwner(): string | null {
  return isLocalDevSession() ? null : (getStoredUser()?.id ?? null);
}

function sameLine(a: LineNote, titleId: string, lineIndex: number): boolean {
  return a.titleId === titleId && a.lineIndex === lineIndex;
}

/** This person's notes, plus any nobody has claimed. Another account's notes stay hidden. */
export function getLineNotesForTitle(titleId: string): StoredLineNote[] {
  const owner = currentOwner();
  return readNotes().filter(
    (note) =>
      note.titleId === titleId &&
      !note.deleted &&
      (note.ownerId === null || note.ownerId === owner),
  );
}

export function countLineNotes(): { total: number; pending: number } {
  const owner = currentOwner();
  const mine = readNotes().filter((note) => note.ownerId === null || note.ownerId === owner);
  return {
    total: mine.filter((note) => !note.deleted).length,
    pending: mine.filter((note) => note.dirty).length,
  };
}

/** Both wordings, unless one already holds the other as whole paragraphs. */
export function mergeNoteWords(first: string, second: string): string {
  const holds = (outer: string, inner: string) => `\n\n${outer}\n\n`.includes(`\n\n${inner}\n\n`);
  if (!second || holds(first, second)) return first;
  if (!first || holds(second, first)) return second;
  return `${first}\n\n${second}`;
}

/**
 * Save the words they typed. An empty note removes the line. Speakers stay unset.
 * `seenText` is the note as it read when they opened it. If another device's words
 * arrived since, both are kept.
 */
export function saveLineNote(
  titleId: string,
  lineIndex: number,
  words: string,
  seenText?: string,
): void {
  const owner = currentOwner();
  const notes = readNotes();
  const isMine = (note: StoredLineNote) =>
    sameLine(note, titleId, lineIndex) && (note.ownerId === null || note.ownerId === owner);
  const current = notes.find(isMine);
  const currentText = current && !current.deleted ? current.text : "";
  let next = words.trim();
  if (seenText !== undefined && currentText !== seenText) {
    next = next === seenText.trim() ? currentText : mergeNoteWords(currentText, next);
  }
  if (next === currentText) return;

  const rest = notes.filter((note) => !isMine(note));
  // Never uploaded, so there is no cloud copy to delete.
  if (!next && !current?.baseUpdatedAt && owner === null) {
    writeNotes(rest);
    return;
  }
  rest.push({
    titleId,
    lineIndex,
    raw: next,
    text: next,
    speakers: [],
    ownerId: current?.ownerId ?? owner,
    baseUpdatedAt: current?.baseUpdatedAt ?? null,
    dirty: true,
    deleted: !next,
  });
  writeNotes(rest);
}

/** Give this account the notes nobody owns, which includes every note from before cloud saving. */
export function claimLineNotes(ownerId: string): void {
  const notes = readNotes();
  if (!notes.some((note) => note.ownerId === null)) return;
  const kept = notes.filter((note) => note.ownerId !== null);
  for (const note of notes.filter((item) => item.ownerId === null)) {
    const owned = kept.find(
      (item) => item.ownerId === ownerId && sameLine(item, note.titleId, note.lineIndex),
    );
    if (!owned) {
      kept.push({ ...note, ownerId, dirty: true });
      continue;
    }
    if (note.deleted) continue;
    owned.raw = owned.deleted ? note.raw : mergeNoteWords(owned.raw, note.raw);
    owned.text = owned.deleted ? note.text : mergeNoteWords(owned.text, note.text);
    owned.deleted = false;
    owned.dirty = true;
  }
  writeNotes(kept);
}

export function pendingLineNotes(ownerId: string): StoredLineNote[] {
  return readNotes().filter((note) => note.ownerId === ownerId && note.dirty);
}

/** The account's list replaces what was already saved. Words not uploaded yet stay put. */
export function applyCloudNotes(ownerId: string, cloud: CloudLineNote[]): void {
  const kept = readNotes().filter((note) => note.ownerId !== ownerId || note.dirty);
  for (const note of cloud) {
    if (kept.some((item) => item.ownerId === ownerId && sameLine(item, note.titleId, note.lineIndex))) {
      continue;
    }
    kept.push(fromCloud(ownerId, note));
  }
  writeNotes(kept);
}

function fromCloud(ownerId: string, note: CloudLineNote): StoredLineNote {
  return withSyncFields({ ...note, ownerId, baseUpdatedAt: note.updatedAt, dirty: false });
}

function replaceNote(sent: StoredLineNote, update: (now: StoredLineNote) => StoredLineNote | null): void {
  const notes = readNotes();
  const index = notes.findIndex(
    (note) => note.ownerId === sent.ownerId && sameLine(note, sent.titleId, sent.lineIndex),
  );
  const now = notes[index];
  if (!now) return;
  const next = update(now);
  if (next) notes[index] = next;
  else notes.splice(index, 1);
  writeNotes(notes);
}

/** The cloud took `sent`. Words typed while it was in flight are still waiting. */
export function markNoteUploaded(sent: StoredLineNote, updatedAt: string | null): void {
  replaceNote(sent, (now) => {
    const unchanged = now.deleted === sent.deleted && now.text === sent.text && now.raw === sent.raw;
    if (unchanged && sent.deleted) return null;
    return { ...now, baseUpdatedAt: updatedAt, dirty: !unchanged };
  });
}

/** The cloud held something else. Keep both wordings, and let the next upload start from it. */
export function rebaseNote(sent: StoredLineNote, cloud: CloudLineNote | null): void {
  replaceNote(sent, (now) => {
    if (now.deleted) return cloud && sent.ownerId ? fromCloud(sent.ownerId, cloud) : null;
    if (!cloud) return { ...now, baseUpdatedAt: null, dirty: true };
    const raw = mergeNoteWords(cloud.raw, now.raw);
    const text = mergeNoteWords(cloud.text, now.text);
    return {
      ...now,
      raw,
      text,
      speakers: cloud.speakers.length > 0 ? cloud.speakers : now.speakers,
      baseUpdatedAt: cloud.updatedAt,
      dirty: raw !== cloud.raw || text !== cloud.text,
    };
  });
}
