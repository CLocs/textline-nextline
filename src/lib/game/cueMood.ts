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

/** One line under Cue on Home. */
export function cueMoodLine(mood: CueMood): string {
  switch (mood) {
    case "done":
      return "Done for today";
    case "worried":
      return "2 hours left to keep it";
    case "urgent":
      return "30 minutes left";
    case "asleep":
      return "Start a new streak today";
    default:
      return "Today's three are waiting";
  }
}
