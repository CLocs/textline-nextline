import { getSessionToken } from "../auth/session.js";
import { isLineNote, type CloudLineNote, type StoredLineNote } from "./lineNotes.js";

export type NoteWriteResult =
  | { kind: "saved"; updatedAt: string }
  /** Nothing was written. `note` is what the account holds now. */
  | { kind: "conflict"; note: CloudLineNote | null }
  | { kind: "failed" };

function apiBaseUrl(): string | null {
  const url = import.meta.env.VITE_API_URL?.trim();
  return url || null;
}

export function isLineNotesApiEnabled(): boolean {
  return apiBaseUrl() !== null;
}

async function apiFetch(path: string, init: RequestInit = {}): Promise<Response | null> {
  const base = apiBaseUrl();
  const session = getSessionToken();
  if (!base || !session) return null;

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session}`);
  if (init.body) headers.set("Content-Type", "application/json");

  try {
    return await fetch(`${base.replace(/\/$/, "")}${path}`, { ...init, headers });
  } catch {
    return null;
  }
}

function isCloudNote(value: unknown): value is CloudLineNote {
  return isLineNote(value) && typeof (value as CloudLineNote).updatedAt === "string";
}

export async function fetchCloudLineNotes(): Promise<CloudLineNote[] | null> {
  const response = await apiFetch("/api/notes/mine");
  if (!response?.ok) return null;
  const data = (await response.json().catch(() => null)) as { notes?: unknown } | null;
  if (!Array.isArray(data?.notes)) return null;
  return data.notes.filter(isCloudNote);
}

export async function uploadLineNote(note: StoredLineNote): Promise<NoteWriteResult> {
  const { titleId, lineIndex, raw, text, speakers, baseUpdatedAt } = note;
  const response = await apiFetch("/api/notes", {
    method: note.deleted ? "DELETE" : "PUT",
    body: JSON.stringify(
      note.deleted
        ? { titleId, lineIndex, baseUpdatedAt }
        : { titleId, lineIndex, raw, text, speakers, baseUpdatedAt },
    ),
  });
  if (!response || (!response.ok && response.status !== 409)) return { kind: "failed" };
  const data = (await response.json().catch(() => null)) as {
    updatedAt?: unknown;
    note?: unknown;
  } | null;
  if (response.ok) {
    return typeof data?.updatedAt === "string"
      ? { kind: "saved", updatedAt: data.updatedAt }
      : { kind: "failed" };
  }
  if (data?.note === null) return { kind: "conflict", note: null };
  return isCloudNote(data?.note) ? { kind: "conflict", note: data.note } : { kind: "failed" };
}
