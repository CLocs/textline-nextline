import { getSessionToken } from "../auth/session.js";

export type PlayCounts = {
  minisPlayed: number;
  dailiesPlayed: number;
  perfectWeight: number;
  dmsCorrect: number;
  sharpPlays: number;
  /** False when an older API omitted the sharp tally. The other counts still show. */
  sharpKnown: boolean;
};

export const EMPTY_PLAY_COUNTS: PlayCounts = {
  minisPlayed: 0,
  dailiesPlayed: 0,
  perfectWeight: 0,
  dmsCorrect: 0,
  sharpPlays: 0,
  sharpKnown: true,
};

const COUNT_KEYS = ["minisPlayed", "dailiesPlayed", "perfectWeight", "dmsCorrect", "sharpPlays"] as const;

function apiBaseUrl(): string | null {
  const url = import.meta.env.VITE_API_URL?.trim();
  return url || null;
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** Accepts a counts payload. A missing sharp tally is left off the row; the other counts still show. */
export function parsePlayCounts(data: unknown): PlayCounts | null {
  if (!data || typeof data !== "object") return null;
  const row = data as Record<string, unknown>;
  const counts = { ...EMPTY_PLAY_COUNTS };
  for (const key of COUNT_KEYS) {
    if (key === "sharpPlays" && row[key] === undefined) {
      counts.sharpKnown = false;
      continue;
    }
    if (!isCount(row[key])) return null;
    counts[key] = row[key];
  }
  return counts;
}

export async function fetchPlayCounts(): Promise<PlayCounts | null> {
  const base = apiBaseUrl();
  if (!base) return null;
  const headers = new Headers();
  const session = getSessionToken();
  if (session) headers.set("Authorization", `Bearer ${session}`);
  try {
    const response = await fetch(`${base.replace(/\/$/, "")}/api/stats/counts`, { headers });
    if (!response.ok) return null;
    return parsePlayCounts(await response.json());
  } catch {
    return null;
  }
}
