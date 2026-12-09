import { getSessionToken, isLocalDevSession } from "../auth/session.js";
import { installApprovedEdits } from "./lineEditStore.js";
import type { StoredLineEdit } from "./lineEditMatch.js";

function apiBaseUrl(): string | null {
  const url = import.meta.env.VITE_API_URL?.trim();
  return url || null;
}

async function editsFetch(path: string, init: RequestInit = {}): Promise<Response | null> {
  const base = apiBaseUrl();
  if (!base || isLocalDevSession()) return null;
  const headers = new Headers(init.headers);
  const session = getSessionToken();
  if (session) headers.set("Authorization", `Bearer ${session}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  try {
    return await fetch(`${base.replace(/\/$/, "")}${path}`, { ...init, headers });
  } catch {
    return null;
  }
}

function asEdits(value: unknown): StoredLineEdit[] | null {
  if (!value || typeof value !== "object" || !("edits" in value)) return null;
  const edits = (value as { edits?: unknown }).edits;
  if (!Array.isArray(edits)) return null;
  return edits.filter(
    (row): row is StoredLineEdit =>
      !!row &&
      typeof row === "object" &&
      typeof (row as StoredLineEdit).id === "string" &&
      typeof (row as StoredLineEdit).titleId === "string" &&
      typeof (row as StoredLineEdit).originalText === "string" &&
      typeof (row as StoredLineEdit).suggestedText === "string" &&
      typeof (row as StoredLineEdit).status === "string",
  );
}

/** Live approved rows replace the committed backup. A miss keeps the backup. */
export async function loadApprovedLineEdits(): Promise<void> {
  const response = await editsFetch("/api/line-edits/approved");
  if (!response?.ok) return;
  const edits = asEdits(await response.json().catch(() => null));
  if (!edits) return;
  installApprovedEdits(edits);
}

export async function fetchMyPendingEdits(titleId: string): Promise<StoredLineEdit[]> {
  const response = await editsFetch(`/api/line-edits/mine?titleId=${encodeURIComponent(titleId)}`);
  if (!response?.ok) return [];
  return asEdits(await response.json().catch(() => null)) ?? [];
}

export async function suggestLineEdit(body: {
  titleId: string;
  lineIndex: number;
  startMs: number;
  originalText: string;
  suggestedText: string;
  publish: boolean;
}): Promise<{ ok: true; status: StoredLineEdit["status"] } | { error: string }> {
  const response = await editsFetch("/api/line-edits", {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!response) return { error: "API unavailable" };
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    return { error: data?.error ?? "Could not save that correction" };
  }
  const data = (await response.json().catch(() => null)) as { edit?: { status?: StoredLineEdit["status"] } } | null;
  if (data?.edit?.status === "approved") await loadApprovedLineEdits();
  return { ok: true, status: data?.edit?.status ?? "pending" };
}

export type LineEditQueueItem = StoredLineEdit & { displayName: string };

export async function fetchLineEditQueue(): Promise<LineEditQueueItem[]> {
  const response = await editsFetch("/api/ops/line-edits");
  if (!response?.ok) return [];
  const data = (await response.json().catch(() => null)) as { edits?: LineEditQueueItem[] } | null;
  if (!Array.isArray(data?.edits)) return [];
  return data.edits;
}

export async function decideLineEdit(
  id: string,
  action: "accept" | "deny" | "revoke",
): Promise<{ ok: true } | { error: string }> {
  const response = await editsFetch(`/api/ops/line-edits/${id}/${action}`, { method: "POST" });
  if (!response) return { error: "API unavailable" };
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    return { error: data?.error ?? "Could not update that correction" };
  }
  await loadApprovedLineEdits();
  return { ok: true };
}

export async function retargetLineEdit(
  id: string,
  lineIndex: number,
  startMs: number,
): Promise<{ ok: true } | { error: string }> {
  const response = await editsFetch(`/api/ops/line-edits/${id}/retarget`, {
    method: "POST",
    body: JSON.stringify({ lineIndex, startMs }),
  });
  if (!response) return { error: "API unavailable" };
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    return { error: data?.error ?? "Could not attach that correction" };
  }
  await loadApprovedLineEdits();
  return { ok: true };
}
