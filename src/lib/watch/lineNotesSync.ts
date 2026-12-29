import { useSyncExternalStore } from "react";
import { getStoredUser, isLocalDevSession } from "../auth/session.js";
import {
  applyCloudNotes,
  claimLineNotes,
  countLineNotes,
  markNoteUploaded,
  notifyLineNotes,
  pendingLineNotes,
  rebaseNote,
  subscribeLineNotes,
} from "./lineNotes.js";
import { fetchCloudLineNotes, isLineNotesApiEnabled, uploadLineNote } from "./lineNotesApi.js";

export type LineNoteSyncState = {
  /** `off` is a build or a session with no cloud to save to. */
  phase: "off" | "syncing" | "saved" | "failed";
  total: number;
  pending: number;
};

/** A conflict merges and tries again. More than this many in a row waits for the next sync. */
const MAX_TRIES = 3;

let inFlight: Promise<void> | null = null;
let again = false;
let lastFailed = false;

function syncUserId(): string | null {
  if (!isLineNotesApiEnabled() || isLocalDevSession()) return null;
  return getStoredUser()?.id ?? null;
}

async function pushNote(userId: string, titleId: string, lineIndex: number): Promise<boolean> {
  for (let attempt = 0; attempt < MAX_TRIES; attempt += 1) {
    if (syncUserId() !== userId) return false;
    const note = pendingLineNotes(userId).find(
      (item) => item.titleId === titleId && item.lineIndex === lineIndex,
    );
    if (!note) return true;
    const result = await uploadLineNote(note);
    if (result.kind === "failed") return false;
    if (result.kind === "saved") markNoteUploaded(note, note.deleted ? null : result.updatedAt);
    else rebaseNote(note, result.note);
  }
  return !pendingLineNotes(userId).some(
    (item) => item.titleId === titleId && item.lineIndex === lineIndex,
  );
}

async function syncOnce(userId: string): Promise<boolean> {
  claimLineNotes(userId);
  const cloud = await fetchCloudLineNotes();
  if (!cloud || syncUserId() !== userId) return false;
  applyCloudNotes(userId, cloud);
  let ok = true;
  // One note that cannot be saved does not hold back the rest.
  for (const note of pendingLineNotes(userId)) {
    if (!(await pushNote(userId, note.titleId, note.lineIndex))) ok = false;
  }
  return ok;
}

/**
 * Upload what only this browser has, and bring down the rest of the account's notes.
 * One run at a time. A call during a run makes it go round once more.
 */
export function syncLineNotes(): Promise<void> {
  if (inFlight) {
    again = true;
    return inFlight;
  }
  if (!syncUserId()) return Promise.resolve();
  inFlight = (async () => {
    try {
      do {
        again = false;
        const userId = syncUserId();
        if (!userId) break;
        lastFailed = !(await syncOnce(userId));
      } while (again);
    } catch {
      lastFailed = true;
    } finally {
      inFlight = null;
      notifyLineNotes();
    }
  })();
  notifyLineNotes();
  return inFlight;
}

/** Try again when the connection returns, or on coming back to a tab with notes still waiting. */
export function watchLineNoteSync(): () => void {
  const onOnline = () => void syncLineNotes();
  const onVisible = () => {
    if (document.visibilityState === "visible" && countLineNotes().pending > 0) void syncLineNotes();
  };
  window.addEventListener("online", onOnline);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    window.removeEventListener("online", onOnline);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

let snapshot: LineNoteSyncState = { phase: "off", total: 0, pending: 0 };

export function lineNoteSyncState(): LineNoteSyncState {
  const { total, pending } = countLineNotes();
  const phase = !syncUserId() ? "off" : inFlight ? "syncing" : lastFailed || pending > 0 ? "failed" : "saved";
  if (snapshot.phase !== phase || snapshot.total !== total || snapshot.pending !== pending) {
    snapshot = { phase, total, pending };
  }
  return snapshot;
}

export function useLineNoteSync(): LineNoteSyncState {
  return useSyncExternalStore(subscribeLineNotes, lineNoteSyncState, lineNoteSyncState);
}

let generation = 0;
subscribeLineNotes(() => {
  generation += 1;
});

/** Changes whenever a stored note might read differently. */
export function useLineNoteGeneration(): number {
  return useSyncExternalStore(subscribeLineNotes, () => generation, () => generation);
}
