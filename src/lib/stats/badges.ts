export const STREAK_MARKS = [3, 7, 30] as const;
export const DAY_MARKS = [10, 30, 100] as const;
export const SHARP_MARKS = [1, 5, 10] as const;

/** Highest threshold reached, or null when the count is still the bare number. */
export function highestMark(value: number, marks: readonly number[]): number | null {
  let reached: number | null = null;
  for (const mark of marks) {
    if (value >= mark) reached = mark;
  }
  return reached;
}

/** 0 when unmarked, then 1, 2, 3 for the first, second, and third threshold. */
export function markTier(value: number, marks: readonly number[]): number {
  let tier = 0;
  marks.forEach((mark, index) => {
    if (value >= mark) tier = index + 1;
  });
  return tier;
}

export function streakLabel(streak: number, doneToday = false): string {
  if (streak <= 0) return "Start a streak";
  const base = streak === 1 ? "1-day streak" : `${streak}-day streak`;
  return doneToday ? `${base} · done today` : base;
}

export function streakCompactLabel(streak: number): string {
  if (streak === 1) return "1-day";
  return `${Math.max(0, streak)}-day`;
}

export function daysLabel(days: number): string {
  return days === 1 ? "1 daily" : `${days} dailies`;
}

/** A finished mini with 9 or 10 correct. One is a mini-A; the rest are mini-As. */
export function sharpLabel(count: number): string {
  return count === 1 ? "1 mini-A" : `${count} mini-As`;
}

export function minisLabel(count: number): string {
  return count === 1 ? "1 mini" : `${count} minis`;
}

export function perfectLabel(weight: number): string {
  return weight === 1 ? "1 Perfect" : `${weight} Perfects`;
}

export function dmsLabel(count: number): string {
  return count === 1 ? "1 DM" : `${count} DMs`;
}
