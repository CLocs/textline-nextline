function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export type DailyStreakRow = {
  lastCompletedOn: string | null;
  streak: number;
};

function isValidIsoDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
  return parsed.toISOString().slice(0, 10) === date;
}

export function isPlausibleCompletionDate(date: string, now = new Date()): boolean {
  if (!isValidIsoDate(date)) return false;
  const utcToday = now.toISOString().slice(0, 10);
  return date === utcToday || date === addDays(utcToday, -1) || date === addDays(utcToday, 1);
}

/** How long a finish can wait on a device that could not reach the server. */
export const LATE_FINISH_DAYS = 30;

/** Today's finish, or one from the last month that was kept on a device until it could be sent. */
export function isAcceptedCompletionDate(date: string, now = new Date()): boolean {
  if (!isValidIsoDate(date)) return false;
  const utcToday = now.toISOString().slice(0, 10);
  return date >= addDays(utcToday, -LATE_FINISH_DAYS) && date <= addDays(utcToday, 1);
}

/**
 * Stored streak while the last completion is still in the server's live window. A gap stays 0 until the next finish.
 * The window runs from 2 days before the UTC date through 1 day after: in the US evening the UTC date has
 * already moved on, so a player's local yesterday is 2 UTC days back and still alive until their local midnight.
 */
export function currentDailyStreak(row: DailyStreakRow, now = new Date()): number {
  if (!Number.isInteger(row.streak) || row.streak <= 0 || !row.lastCompletedOn) return 0;
  const date = row.lastCompletedOn;
  if (!isValidIsoDate(date)) return 0;
  const utcToday = now.toISOString().slice(0, 10);
  if (date < addDays(utcToday, -2) || date > addDays(utcToday, 1)) return 0;
  return row.streak;
}

export function nextDailyStreak(current: DailyStreakRow, completedOn: string): DailyStreakRow {
  if (current.lastCompletedOn === completedOn) return current;
  if (current.lastCompletedOn && addDays(current.lastCompletedOn, 1) === completedOn) {
    return { lastCompletedOn: completedOn, streak: current.streak + 1 };
  }
  return { lastCompletedOn: completedOn, streak: 1 };
}

export async function fetchDailyStreak(db: D1Database, userId: string): Promise<DailyStreakRow> {
  const row = await db
    .prepare(`SELECT last_completed_on, streak FROM daily_streaks WHERE user_id = ?`)
    .bind(userId)
    .first<{ last_completed_on: string; streak: number }>();
  if (!row) return { lastCompletedOn: null, streak: 0 };
  return { lastCompletedOn: row.last_completed_on, streak: row.streak };
}

/**
 * A finish that arrives after a later one. It never moves the last day back. If it fills the gap
 * just before the current run, the run grows to take in the days on the other side of it.
 */
export function joinLateFinish(
  current: DailyStreakRow,
  completedOn: string,
  playedOn: ReadonlySet<string>,
): DailyStreakRow {
  if (!current.lastCompletedOn) return current;
  let streak = Math.max(current.streak, 1);
  for (;;) {
    const before = addDays(current.lastCompletedOn, -streak);
    if (before !== completedOn && !playedOn.has(before)) break;
    streak += 1;
  }
  return { lastCompletedOn: current.lastCompletedOn, streak };
}

async function fetchPlayedDates(db: D1Database, userId: string): Promise<Set<string>> {
  const result = await db
    .prepare(`SELECT completed_on FROM daily_plays WHERE user_id = ?`)
    .bind(userId)
    .all<{ completed_on: string }>();
  return new Set((result.results ?? []).map((row) => row.completed_on));
}

export async function recordDailyStreak(
  db: D1Database,
  userId: string,
  completedOn: string,
): Promise<DailyStreakRow> {
  const current = await fetchDailyStreak(db, userId);
  const late = current.lastCompletedOn !== null && completedOn < current.lastCompletedOn;
  const next = late
    ? joinLateFinish(current, completedOn, await fetchPlayedDates(db, userId))
    : nextDailyStreak(current, completedOn);
  await db
    .prepare(
      `INSERT INTO daily_streaks (user_id, last_completed_on, streak, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         last_completed_on = excluded.last_completed_on,
         streak = excluded.streak,
         updated_at = excluded.updated_at`,
    )
    .bind(userId, next.lastCompletedOn, next.streak, new Date().toISOString())
    .run();
  return next;
}
