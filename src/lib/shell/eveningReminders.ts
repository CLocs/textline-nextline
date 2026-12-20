import { todayIso } from "../game/dailyPick.js";

/** Stable ids so a later sync can cancel the same alarms. */
export const NOON_REMINDER_ID = 10012;
export const TEN_PM_REMINDER_ID = 10022;
export const ELEVEN_THIRTY_REMINDER_ID = 10023;

const OPEN_BODY = "Today's three quotes are still open.";
const WAITING_BODY = "Today's three quotes are waiting.";

const SLOTS = [
  { id: NOON_REMINDER_ID, hour: 12, minute: 0, title: "Today's three quotes", body: WAITING_BODY },
  { id: TEN_PM_REMINDER_ID, hour: 22, minute: 0, title: "2 hours left", body: OPEN_BODY },
  { id: ELEVEN_THIRTY_REMINDER_ID, hour: 23, minute: 30, title: "30 minutes left", body: OPEN_BODY },
] as const;

export type EveningReminder = {
  id: number;
  title: string;
  body: string;
  /** Local instant on the phone's clock. */
  at: Date;
};

export type ReminderSync = {
  cancelIds: number[];
  notifications: EveningReminder[];
};

function atLocal(now: Date, hour: number, minute: number, dayOffset = 0): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hour, minute, 0, 0);
}

function slotsOn(now: Date, dayOffset: number): EveningReminder[] {
  return SLOTS.map((slot) => ({
    id: slot.id,
    title: slot.title,
    body: slot.body,
    at: atLocal(now, slot.hour, slot.minute, dayOffset),
  })).filter((item) => item.at.getTime() > now.getTime());
}

/**
 * Whether to schedule, the local times, and what to do when today is done.
 * Signed out cancels. An open day schedules today's remaining times.
 * A finished day, or an open day whose times have all passed, schedules tomorrow
 * so a streak finished in one sitting can still notify the next noon.
 * The Android shell schedules this list as-is.
 * The shell's page read mirrors these same rules until the loaded site calls the bridge.
 */
export function reminderSync(input: {
  now: Date;
  signedIn: boolean;
  lastCompletedOn: string | null;
}): ReminderSync {
  const cancelIds = SLOTS.map((slot) => slot.id);
  if (!input.signedIn) return { cancelIds, notifications: [] };
  const done = (input.lastCompletedOn ?? "").trim() === todayIso(input.now);
  const today = done ? [] : slotsOn(input.now, 0);
  const notifications = today.length > 0 ? today : slotsOn(input.now, 1);
  return { cancelIds, notifications };
}

type ReminderBridgePlugin = {
  sync(options: {
    cancelIds: number[];
    notifications: { id: number; title: string; body: string; at: number }[];
  }): Promise<void>;
};

type NativeWindow = Window & {
  Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
};

/** No-op in the browser, the PWA, and on iOS. The Android shell is the only caller that lands. */
export async function syncEveningReminders(input: {
  now?: Date;
  signedIn: boolean;
  lastCompletedOn: string | null;
}): Promise<void> {
  if (typeof window === "undefined") return;
  const native = (window as NativeWindow).Capacitor;
  if (!native?.isNativePlatform?.()) return;
  if ((native.getPlatform?.() ?? "android") !== "android") return;
  const plan = reminderSync({
    now: input.now ?? new Date(),
    signedIn: input.signedIn,
    lastCompletedOn: input.lastCompletedOn,
  });
  try {
    const { registerPlugin } = await import("@capacitor/core");
    const bridge = registerPlugin<ReminderBridgePlugin>("ReminderBridge");
    await bridge.sync({
      cancelIds: plan.cancelIds,
      notifications: plan.notifications.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        at: item.at.getTime(),
      })),
    });
  } catch {
    // Home and a finished daily still stand if the shell cannot schedule.
  }
}
