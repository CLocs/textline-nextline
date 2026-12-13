import { todayIso } from "./dailyPick.js";

const STORAGE_KEY = "textline-nextline-daily-answered";

type Stored = { date: string; keys: string[] };

/** Line keys answered (or skipped past) in today's daily. Another day's record reads as empty. */
export function parseAnswered(raw: string | null, date: string): Set<string> {
  if (!raw) return new Set();
  try {
    const data = JSON.parse(raw) as Partial<Stored>;
    if (data?.date !== date || !Array.isArray(data.keys)) return new Set();
    return new Set(data.keys.filter((key): key is string => typeof key === "string"));
  } catch {
    return new Set();
  }
}

export function readDailyAnswered(date = todayIso()): Set<string> {
  if (typeof localStorage === "undefined") return new Set();
  try {
    return parseAnswered(localStorage.getItem(STORAGE_KEY), date);
  } catch {
    return new Set();
  }
}

/** Remember that one of today's three has been played past, so Home can tick its bubble. */
export function markDailyAnswered(key: string, date = todayIso()): void {
  if (typeof localStorage === "undefined") return;
  try {
    const keys = readDailyAnswered(date);
    keys.add(key);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ date, keys: [...keys] } satisfies Stored));
  } catch {
    // Home falls back to 0 of 3 until the daily is finished.
  }
}
