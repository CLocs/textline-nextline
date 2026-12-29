import { getSessionToken, getStoredUser, isLocalDevSession } from "../auth/session.js";

/**
 * Finished games waiting to reach the account. Each is written here before it is sent,
 * and leaves only once the cloud has taken it, so a dropped connection loses nothing.
 */
export type OutboxKind = "daily" | "run" | "sharedRun";

type OutboxItem = {
  id: string;
  /** The account that played it. Nobody else's session sends it. */
  ownerId: string;
  kind: OutboxKind;
  path: string;
  body: unknown;
};

type SendResult = { kind: "sent"; data: unknown } | { kind: "refused" } | { kind: "retry" };

const STORAGE_KEY = "textline-nextline-outbox";
const SEND_TIMEOUT_MS = 15_000;

function apiBaseUrl(): string | null {
  return import.meta.env.VITE_API_URL?.trim() || null;
}

function currentOwner(): string | null {
  if (!apiBaseUrl() || isLocalDevSession() || !getSessionToken()) return null;
  return getStoredUser()?.id ?? null;
}

function isItem(value: unknown): value is OutboxItem {
  if (!value || typeof value !== "object") return false;
  const item = value as OutboxItem;
  return (
    typeof item.id === "string" &&
    typeof item.ownerId === "string" &&
    typeof item.kind === "string" &&
    typeof item.path === "string"
  );
}

function readItems(): OutboxItem[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter(isItem) : [];
  } catch {
    return [];
  }
}

function writeItems(items: OutboxItem[]): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

async function send(item: OutboxItem): Promise<SendResult> {
  const base = apiBaseUrl();
  if (!base) return { kind: "retry" };
  try {
    const response = await fetch(`${base.replace(/\/$/, "")}${item.path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${getSessionToken() ?? ""}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(item.body),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (response.ok) return { kind: "sent", data: await response.json() };
    // The request itself is wrong, or its share is gone. Sending it again cannot help.
    if (response.status === 400 || response.status === 404) return { kind: "refused" };
    return { kind: "retry" };
  } catch {
    return { kind: "retry" };
  }
}

const answers = new Map<string, unknown>();

/** Oldest first. When one kind stalls, later ones of that kind wait, so days stay in order. */
async function drain(): Promise<void> {
  const ownerId = currentOwner();
  if (!ownerId) return;
  const stalled = new Set<OutboxKind>();
  for (const item of readItems()) {
    if (item.ownerId !== ownerId || stalled.has(item.kind)) continue;
    if (currentOwner() !== ownerId) return;
    const result = await send(item);
    if (result.kind === "retry") {
      stalled.add(item.kind);
      continue;
    }
    if (result.kind === "sent") answers.set(item.id, result.data);
    writeItems(readItems().filter((other) => other.id !== item.id));
  }
}

let chain: Promise<void> = Promise.resolve();

/** Send everything waiting. Calls run one after another. */
export function flushOutbox(): Promise<void> {
  chain = chain.then(drain, drain);
  return chain;
}

/** Keep it, then send it. Null means the cloud has not confirmed it, and it will be retried. */
export async function sendViaOutbox(
  kind: OutboxKind,
  path: string,
  body: unknown,
): Promise<{ data: unknown } | null> {
  const ownerId = currentOwner();
  if (!ownerId) return null;
  const item: OutboxItem = { id: crypto.randomUUID(), ownerId, kind, path, body };
  if (!writeItems([...readItems(), item])) {
    // Storage is full or blocked. One try is all this browser allows.
    const result = await send(item);
    return result.kind === "sent" ? { data: result.data } : null;
  }
  await flushOutbox();
  if (!answers.has(item.id)) return null;
  const data = answers.get(item.id);
  answers.delete(item.id);
  return { data };
}

/** Try again when the connection returns, or on coming back to the tab. */
export function watchOutbox(): () => void {
  const retry = () => {
    if (document.visibilityState === "visible" && readItems().length > 0) void flushOutbox();
  };
  window.addEventListener("online", retry);
  document.addEventListener("visibilitychange", retry);
  return () => {
    window.removeEventListener("online", retry);
    document.removeEventListener("visibilitychange", retry);
  };
}
