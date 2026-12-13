import { addDays, todayIso } from "./dailyPick.js";

export type StreakState = {
  lastCompletedOn: string | null;
  streak: number;
};

export const EMPTY_STREAK: StreakState = { lastCompletedOn: null, streak: 0 };

/** Completing the same day twice does not add a day. A gap resets to 1. */
export function nextStreak(state: StreakState, completedOn: string): StreakState {
  if (state.lastCompletedOn === completedOn) return state;
  if (state.lastCompletedOn && addDays(state.lastCompletedOn, 1) === completedOn) {
    return { lastCompletedOn: completedOn, streak: state.streak + 1 };
  }
  return { lastCompletedOn: completedOn, streak: 1 };
}

export function preferStreak(a: StreakState, b: StreakState): StreakState {
  if (!a.lastCompletedOn) return b;
  if (!b.lastCompletedOn) return a;
  if (a.lastCompletedOn !== b.lastCompletedOn) {
    return a.lastCompletedOn > b.lastCompletedOn ? a : b;
  }
  return a.streak >= b.streak ? a : b;
}

/**
 * The streak as it stands on `today` (local calendar). The stored count is only live while the last
 * completion was today or yesterday; after a missed day it reads 0 until the next finish.
 */
export function liveStreak(state: StreakState, today = todayIso()): number {
  if (!state.lastCompletedOn || state.streak <= 0) return 0;
  if (state.lastCompletedOn === today || state.lastCompletedOn === addDays(today, -1)) return state.streak;
  return 0;
}
