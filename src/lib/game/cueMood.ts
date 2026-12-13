import { todayIso } from "./dailyPick.js";
import { liveStreak } from "./dailyStreak.js";

export type CueMood = "waiting" | "done" | "worried" | "urgent" | "asleep";

/** Local-clock minutes after midnight when Cue starts to worry, then panic. Matches the evening reminders. */
const WORRIED_FROM = 22 * 60;
const URGENT_FROM = 23 * 60 + 30;

/**
 * Cue's face for the daily streak.
 * done: today's three are finished. asleep: a day was missed, so the streak has lapsed.
 * urgent from 23:30 and worried from 22:00 on the phone's clock. Otherwise waiting.
 */
export function cueMood(input: {
  streak: number;
  lastCompletedOn: string | null;
  doneToday: boolean;
  now?: Date;
}): CueMood {
  if (input.doneToday) return "done";
  const now = input.now ?? new Date();
  const live = liveStreak({ streak: input.streak, lastCompletedOn: input.lastCompletedOn }, todayIso(now));
  if (live <= 0 && input.lastCompletedOn) return "asleep";
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes >= URGENT_FROM) return "urgent";
  if (minutes >= WORRIED_FROM) return "worried";
  return "waiting";
}

/** Short status under the count. Same lines as the Android tile (CueMood.tileLine). */
export function cueMoodLine(mood: CueMood): string {
  switch (mood) {
    case "done":
      return "See you tomorrow!";
    case "worried":
      return "2 hours left!";
    case "urgent":
      return "30 minutes!";
    case "asleep":
      return "Start a new streak";
    default:
      return "Your line's waiting";
  }
}

/**
 * Card colors per mood, the same values as the Android tile
 * (res/drawable/widget_bg_*.xml and CueMood.textColor). Each pair is 4.5:1 or better.
 */
export const CUE_MOOD_COLORS: Record<CueMood, { bg: string; ink: string }> = {
  waiting: { bg: "#1E3A4C", ink: "#FFFFFF" },
  worried: { bg: "#F2B544", ink: "#2A3728" },
  urgent: { bg: "#C4422E", ink: "#FFFFFF" },
  done: { bg: "#8BC53E", ink: "#2A3728" },
  asleep: { bg: "#5B6B73", ink: "#FFFFFF" },
};
