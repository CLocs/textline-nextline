import { describe, expect, it } from "vitest";
import {
  ELEVEN_THIRTY_REMINDER_ID,
  TEN_PM_REMINDER_ID,
  reminderSync,
} from "../src/lib/shell/eveningReminders";

/** Local calendar time. December is month 11. */
function at(hour: number, minute: number, second = 0, ms = 0): Date {
  return new Date(2026, 11, 12, hour, minute, second, ms);
}

function clock(date: Date) {
  return [date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()];
}

describe("reminderSync", () => {
  it("cancels both when nobody is signed in", () => {
    const plan = reminderSync({
      now: at(21, 0),
      signedIn: false,
      lastCompletedOn: "2026-12-11",
    });
    expect(plan.cancelIds).toEqual([TEN_PM_REMINDER_ID, ELEVEN_THIRTY_REMINDER_ID]);
    expect(plan.notifications).toEqual([]);
  });

  it("cancels both when today is already done", () => {
    const plan = reminderSync({
      now: at(21, 0),
      signedIn: true,
      lastCompletedOn: "2026-12-12",
    });
    expect(plan.notifications).toEqual([]);
    expect(plan.cancelIds).toEqual([TEN_PM_REMINDER_ID, ELEVEN_THIRTY_REMINDER_ID]);
  });

  it("treats a padded completion date as done today", () => {
    expect(
      reminderSync({ now: at(18, 0), signedIn: true, lastCompletedOn: " 2026-12-12 " }).notifications,
    ).toEqual([]);
  });

  it("schedules 10:00 PM and 11:30 PM local when today is still open", () => {
    const plan = reminderSync({
      now: at(21, 0),
      signedIn: true,
      lastCompletedOn: "2026-12-11",
    });
    expect(plan.notifications.map((item) => item.id)).toEqual([
      TEN_PM_REMINDER_ID,
      ELEVEN_THIRTY_REMINDER_ID,
    ]);
    expect(plan.notifications.map((item) => clock(item.at))).toEqual([
      [2026, 11, 12, 22, 0],
      [2026, 11, 12, 23, 30],
    ]);
    expect(plan.notifications[0]).toMatchObject({
      title: "2 hours left",
      body: "Today's three quotes are still open.",
    });
    expect(plan.notifications[1]).toMatchObject({
      title: "30 minutes left",
      body: "Today's three quotes are still open.",
    });
  });

  it("schedules both in the morning when today has not been finished", () => {
    const plan = reminderSync({ now: at(8, 15), signedIn: true, lastCompletedOn: null });
    expect(plan.notifications.map((item) => [item.at.getHours(), item.at.getMinutes()])).toEqual([
      [22, 0],
      [23, 30],
    ]);
  });

  it("drops 10:00 PM once that time has passed and keeps 11:30", () => {
    const plan = reminderSync({ now: at(22, 15), signedIn: true, lastCompletedOn: "" });
    expect(plan.notifications.map((item) => item.id)).toEqual([ELEVEN_THIRTY_REMINDER_ID]);
    expect(clock(plan.notifications[0]!.at)).toEqual([2026, 11, 12, 23, 30]);
  });

  it("does not schedule a reminder at the exact minute it is due", () => {
    expect(
      reminderSync({ now: at(22, 0), signedIn: true, lastCompletedOn: null }).notifications.map(
        (item) => item.id,
      ),
    ).toEqual([ELEVEN_THIRTY_REMINDER_ID]);
    expect(
      reminderSync({ now: at(23, 30), signedIn: true, lastCompletedOn: null }).notifications,
    ).toEqual([]);
  });

  it("keeps 11:30 when that minute has not quite arrived", () => {
    const plan = reminderSync({
      now: at(23, 29, 59, 999),
      signedIn: true,
      lastCompletedOn: null,
    });
    expect(plan.notifications.map((item) => item.id)).toEqual([ELEVEN_THIRTY_REMINDER_ID]);
  });

  it("cancels both after 11:30 when today is still open", () => {
    const plan = reminderSync({ now: at(23, 45), signedIn: true, lastCompletedOn: null });
    expect(plan.notifications).toEqual([]);
    expect(plan.cancelIds).toHaveLength(2);
  });
});
