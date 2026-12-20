import { describe, expect, it } from "vitest";
import {
  ELEVEN_THIRTY_REMINDER_ID,
  NOON_REMINDER_ID,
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

const ALL_IDS = [NOON_REMINDER_ID, TEN_PM_REMINDER_ID, ELEVEN_THIRTY_REMINDER_ID];

describe("reminderSync", () => {
  it("cancels every slot when nobody is signed in", () => {
    const plan = reminderSync({
      now: at(21, 0),
      signedIn: false,
      lastCompletedOn: "2026-12-11",
    });
    expect(plan.cancelIds).toEqual(ALL_IDS);
    expect(plan.notifications).toEqual([]);
  });

  it("schedules tomorrow once today is already done", () => {
    const plan = reminderSync({
      now: at(21, 0),
      signedIn: true,
      lastCompletedOn: "2026-12-12",
    });
    expect(plan.cancelIds).toEqual(ALL_IDS);
    expect(plan.notifications.map((item) => item.id)).toEqual(ALL_IDS);
    expect(plan.notifications.map((item) => clock(item.at))).toEqual([
      [2026, 11, 13, 12, 0],
      [2026, 11, 13, 22, 0],
      [2026, 11, 13, 23, 30],
    ]);
  });

  it("treats a padded completion date as done today", () => {
    const plan = reminderSync({ now: at(18, 0), signedIn: true, lastCompletedOn: " 2026-12-12 " });
    expect(plan.notifications.map((item) => clock(item.at)[2])).toEqual([13, 13, 13]);
  });

  it("schedules noon, 10:00 PM, and 11:30 PM local when today is still open", () => {
    const plan = reminderSync({
      now: at(8, 15),
      signedIn: true,
      lastCompletedOn: "2026-12-11",
    });
    expect(plan.notifications.map((item) => item.id)).toEqual(ALL_IDS);
    expect(plan.notifications.map((item) => clock(item.at))).toEqual([
      [2026, 11, 12, 12, 0],
      [2026, 11, 12, 22, 0],
      [2026, 11, 12, 23, 30],
    ]);
    expect(plan.notifications[0]).toMatchObject({
      title: "Today's three quotes",
      body: "Today's three quotes are waiting.",
    });
    expect(plan.notifications[1]).toMatchObject({
      title: "2 hours left",
      body: "Today's three quotes are still open.",
    });
    expect(plan.notifications[2]).toMatchObject({
      title: "30 minutes left",
      body: "Today's three quotes are still open.",
    });
  });

  it("drops noon once that time has passed and keeps the evening pair", () => {
    const plan = reminderSync({ now: at(12, 15), signedIn: true, lastCompletedOn: "" });
    expect(plan.notifications.map((item) => item.id)).toEqual([
      TEN_PM_REMINDER_ID,
      ELEVEN_THIRTY_REMINDER_ID,
    ]);
  });

  it("drops 10:00 PM once that time has passed and keeps 11:30", () => {
    const plan = reminderSync({ now: at(22, 15), signedIn: true, lastCompletedOn: "" });
    expect(plan.notifications.map((item) => item.id)).toEqual([ELEVEN_THIRTY_REMINDER_ID]);
    expect(clock(plan.notifications[0]!.at)).toEqual([2026, 11, 12, 23, 30]);
  });

  it("does not schedule a reminder at the exact minute it is due", () => {
    expect(
      reminderSync({ now: at(12, 0), signedIn: true, lastCompletedOn: null }).notifications.map(
        (item) => item.id,
      ),
    ).toEqual([TEN_PM_REMINDER_ID, ELEVEN_THIRTY_REMINDER_ID]);
    expect(
      reminderSync({ now: at(22, 0), signedIn: true, lastCompletedOn: null }).notifications.map(
        (item) => item.id,
      ),
    ).toEqual([ELEVEN_THIRTY_REMINDER_ID]);
    expect(
      reminderSync({ now: at(23, 30), signedIn: true, lastCompletedOn: null }).notifications.map(
        (item) => clock(item.at),
      ),
    ).toEqual([
      [2026, 11, 13, 12, 0],
      [2026, 11, 13, 22, 0],
      [2026, 11, 13, 23, 30],
    ]);
  });

  it("keeps 11:30 when that minute has not quite arrived", () => {
    const plan = reminderSync({
      now: at(23, 29, 59, 999),
      signedIn: true,
      lastCompletedOn: null,
    });
    expect(plan.notifications.map((item) => item.id)).toEqual([ELEVEN_THIRTY_REMINDER_ID]);
  });

  it("schedules tomorrow after 11:30 when today is still open", () => {
    const plan = reminderSync({ now: at(23, 45), signedIn: true, lastCompletedOn: null });
    expect(plan.notifications.map((item) => clock(item.at))).toEqual([
      [2026, 11, 13, 12, 0],
      [2026, 11, 13, 22, 0],
      [2026, 11, 13, 23, 30],
    ]);
  });
});
