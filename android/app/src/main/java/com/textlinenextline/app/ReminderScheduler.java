package com.textlinenextline.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Schedules and cancels the daily reminders. The decision of whether to
 * schedule lives in eveningReminders.ts. This class also mirrors that decision
 * for the shell's page read, before the loaded site calls the bridge.
 */
final class ReminderScheduler {
    static final int NOON_ID = 10012;
    static final int TEN_PM_ID = 10022;
    static final int ELEVEN_THIRTY_ID = 10023;
    static final String ACTION = "com.textlinenextline.app.REMINDER";

    private static final String PREFS = "textline_reminders";
    private static final String PENDING = "pending";
    private static final String ASKED = "asked";
    private static final String CHANNEL = "streak";
    private static final String BODY = "Today's three quotes are still open.";
    private static final String WAITING_BODY = "Today's three quotes are waiting.";
    private static final int REQUEST_CODE = 44122;
    private static final long JS_SYNC_WINDOW_MS = 15_000;

    private static final WeakReference<Activity> NO_ACTIVITY = new WeakReference<>(null);
    private static volatile WeakReference<Activity> activityRef = NO_ACTIVITY;
    private static volatile long jsSyncedAt = 0;
    private static volatile boolean requestInFlight = false;
    private static volatile Runnable pending = null;

    private ReminderScheduler() {}

    static final class Reminder {
        final int id;
        final String title;
        final String body;
        final long at;

        Reminder(int id, String title, String body, long at) {
            this.id = id;
            this.title = title;
            this.body = body;
            this.at = at;
        }
    }

    static void attach(Activity activity) {
        activityRef = new WeakReference<>(activity);
    }

    /** The site called the bridge. Ignore a page-read plan for a few seconds so it cannot undo this. */
    static void markJsSync() {
        jsSyncedAt = System.currentTimeMillis();
    }

    static boolean recentJsSync() {
        return System.currentTimeMillis() - jsSyncedAt < JS_SYNC_WINDOW_MS;
    }

    /**
     * Same rules as reminderSync in eveningReminders.ts: signed out cancels;
     * an open day schedules today's remaining noon, 10:00 PM, and 11:30 PM;
     * a finished day, or an open day whose times have all passed, schedules tomorrow.
     */
    static List<Reminder> plan(boolean signedIn, String lastCompletedOn, Calendar now) {
        List<Reminder> list = new ArrayList<>();
        if (!signedIn) return list;
        if (!doneToday(lastCompletedOn, now)) {
            addDay(list, now, 0);
        }
        if (list.isEmpty()) addDay(list, now, 1);
        return list;
    }

    static void syncFromPage(Context context, String token, String streakJson) {
        if (recentJsSync()) return;
        boolean signedIn = token != null && !token.isBlank();
        String last = signedIn ? lastCompleted(streakJson) : null;
        deliver(context, defaultCancelIds(), plan(signedIn, last, Calendar.getInstance()));
    }

    static void deliver(Context context, List<Integer> cancelIds, List<Reminder> reminders) {
        Context app = context.getApplicationContext();
        if (reminders.isEmpty() || canNotify(app)) {
            pending = null;
            requestInFlight = false;
            apply(app, cancelIds, reminders);
            return;
        }
        if (asked(app)) {
            apply(app, cancelIds, new ArrayList<>());
            return;
        }
        final List<Integer> cancel = new ArrayList<>(cancelIds);
        final List<Reminder> next = new ArrayList<>(reminders);
        pending = () -> apply(app, cancel, next);
        if (requestInFlight) return;
        Activity activity = activityRef.get();
        if (activity == null) return;
        requestInFlight = true;
        activity.runOnUiThread(() -> {
            if (activity.isFinishing()) {
                requestInFlight = false;
                return;
            }
            activity.requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, REQUEST_CODE);
        });
    }

    static boolean handlePermissionResult(int requestCode, int[] grantResults) {
        if (requestCode != REQUEST_CODE) return false;
        requestInFlight = false;
        Context context = activityRef.get();
        if (context != null) {
            prefs(context).edit().putBoolean(ASKED, true).apply();
        }
        boolean granted = grantResults != null
            && grantResults.length > 0
            && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        Runnable job = pending;
        pending = null;
        if (granted && job != null) job.run();
        return true;
    }

    static void reschedule(Context context) {
        long now = System.currentTimeMillis();
        List<Reminder> future = new ArrayList<>();
        for (Reminder reminder : readStored(context)) {
            if (reminder.at > now) future.add(reminder);
        }
        apply(context.getApplicationContext(), defaultCancelIds(), future);
    }

    static void show(Context context, int id, String title, String body) {
        NotificationManager notes = context.getSystemService(NotificationManager.class);
        if (notes == null) return;
        ensureChannel(notes);
        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent content = PendingIntent.getActivity(
            context,
            id,
            open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Notification.Builder builder = new Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(content);
        Bitmap cue = cueBitmap(context, cueIcon(id));
        if (cue != null) builder.setLargeIcon(cue);
        Notification notification = builder.build();
        try {
            notes.notify(id, notification);
        } catch (SecurityException ignored) {
            // Notification permission was revoked after the alarm was set.
        }
    }

    /** Cue as the large icon: waiting at noon, worried at 22:00, urgent at 23:30. A failure leaves the plain notification. */
    private static int cueIcon(int id) {
        if (id == NOON_ID) return R.drawable.cue_waiting;
        if (id == ELEVEN_THIRTY_ID) return R.drawable.cue_urgent;
        return R.drawable.cue_worried;
    }

    private static Bitmap cueBitmap(Context context, int resId) {
        try {
            Drawable drawable = context.getDrawable(resId);
            if (drawable == null) return null;
            int width = 192;
            int height = 176;
            Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);
            drawable.setBounds(0, 0, width, height);
            drawable.draw(canvas);
            return bitmap;
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    private static void apply(Context context, List<Integer> cancelIds, List<Reminder> reminders) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        NotificationManager notes = context.getSystemService(NotificationManager.class);
        Set<Integer> ids = new HashSet<>(defaultCancelIds());
        if (cancelIds != null) ids.addAll(cancelIds);
        for (Reminder stored : readStored(context)) ids.add(stored.id);
        for (int id : ids) {
            PendingIntent pendingIntent = alarmIntent(context, id, null, null);
            if (alarms != null) alarms.cancel(pendingIntent);
            pendingIntent.cancel();
            if (notes != null) notes.cancel(id);
        }
        writeStored(context, reminders);
        long now = System.currentTimeMillis();
        for (Reminder reminder : reminders) {
            if (reminder.at <= now) continue;
            schedule(context, alarms, reminder);
        }
    }

    private static void schedule(Context context, AlarmManager alarms, Reminder reminder) {
        if (alarms == null) return;
        PendingIntent pendingIntent = alarmIntent(context, reminder.id, reminder.title, reminder.body);
        try {
            if (Build.VERSION.SDK_INT >= 31 && !alarms.canScheduleExactAlarms()) {
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, reminder.at, pendingIntent);
            } else {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, reminder.at, pendingIntent);
            }
        } catch (SecurityException ignored) {
            try {
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, reminder.at, pendingIntent);
            } catch (SecurityException ignoredAgain) {
                // Exact alarms are off, and the idle alarm was refused.
            }
        }
    }

    private static PendingIntent alarmIntent(Context context, int id, String title, String body) {
        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.setAction(ACTION);
        intent.setData(Uri.parse("textline://reminder/" + id));
        intent.putExtra("id", id);
        if (title != null) intent.putExtra("title", title);
        if (body != null) intent.putExtra("body", body);
        return PendingIntent.getBroadcast(
            context,
            id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static void ensureChannel(NotificationManager notes) {
        if (notes.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL,
            "Streak",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Reminders while today's three quotes are still open.");
        notes.createNotificationChannel(channel);
    }

    private static boolean canNotify(Context context) {
        if (Build.VERSION.SDK_INT < 33) return true;
        return context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private static boolean asked(Context context) {
        return prefs(context).getBoolean(ASKED, false);
    }

    private static boolean doneToday(String lastCompletedOn, Calendar now) {
        if (lastCompletedOn == null) return false;
        return lastCompletedOn.trim().equals(today(now));
    }

    private static String today(Calendar calendar) {
        return String.format(
            Locale.US,
            "%04d-%02d-%02d",
            calendar.get(Calendar.YEAR),
            calendar.get(Calendar.MONTH) + 1,
            calendar.get(Calendar.DAY_OF_MONTH)
        );
    }

    private static void addDay(List<Reminder> list, Calendar now, int dayOffset) {
        addIfFuture(list, now, dayOffset, NOON_ID, 12, 0, "Today's three quotes", WAITING_BODY);
        addIfFuture(list, now, dayOffset, TEN_PM_ID, 22, 0, "2 hours left", BODY);
        addIfFuture(list, now, dayOffset, ELEVEN_THIRTY_ID, 23, 30, "30 minutes left", BODY);
    }

    private static void addIfFuture(
        List<Reminder> list,
        Calendar now,
        int dayOffset,
        int id,
        int hour,
        int minute,
        String title,
        String body
    ) {
        Calendar at = (Calendar) now.clone();
        at.add(Calendar.DATE, dayOffset);
        at.set(Calendar.HOUR_OF_DAY, hour);
        at.set(Calendar.MINUTE, minute);
        at.set(Calendar.SECOND, 0);
        at.set(Calendar.MILLISECOND, 0);
        if (at.getTimeInMillis() <= now.getTimeInMillis()) return;
        list.add(new Reminder(id, title, body, at.getTimeInMillis()));
    }

    private static String lastCompleted(String streakJson) {
        if (streakJson == null || streakJson.isBlank()) return null;
        try {
            JSONObject json = new JSONObject(streakJson);
            if (json.isNull("lastCompletedOn")) return null;
            String value = json.optString("lastCompletedOn", "").trim();
            return value.isEmpty() ? null : value;
        } catch (JSONException ignored) {
            return null;
        }
    }

    private static List<Integer> defaultCancelIds() {
        List<Integer> ids = new ArrayList<>();
        ids.add(NOON_ID);
        ids.add(TEN_PM_ID);
        ids.add(ELEVEN_THIRTY_ID);
        return ids;
    }

    private static List<Reminder> readStored(Context context) {
        List<Reminder> list = new ArrayList<>();
        String raw = prefs(context).getString(PENDING, "");
        if (raw == null || raw.isBlank()) return list;
        try {
            JSONArray array = new JSONArray(raw);
            for (int i = 0; i < array.length(); i++) {
                JSONObject row = array.optJSONObject(i);
                if (row == null) continue;
                int id = row.optInt("id", 0);
                long at = row.optLong("at", 0);
                String title = row.optString("title", "");
                String body = row.optString("body", "");
                if (id == 0 || at <= 0 || title.isBlank()) continue;
                list.add(new Reminder(id, title, body, at));
            }
        } catch (JSONException ignored) {
            return list;
        }
        return list;
    }

    private static void writeStored(Context context, List<Reminder> reminders) {
        JSONArray array = new JSONArray();
        for (Reminder reminder : reminders) {
            JSONObject row = new JSONObject();
            try {
                row.put("id", reminder.id);
                row.put("title", reminder.title);
                row.put("body", reminder.body);
                row.put("at", reminder.at);
            } catch (JSONException ignored) {
                continue;
            }
            array.put(row);
        }
        prefs(context).edit().putString(PENDING, array.toString()).apply();
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
}
