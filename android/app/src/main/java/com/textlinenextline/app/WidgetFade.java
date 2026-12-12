package com.textlinenextline.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import java.util.Calendar;

/** Repaints the tile through the evening so the red shift is visible without the app open. */
final class WidgetFade {
    private static final int REQUEST = 10040;

    private WidgetFade() {}

    static void schedule(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        if (alarms == null) return;
        PendingIntent pending = pending(context);
        long at = nextTick(Calendar.getInstance());
        try {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
        } catch (SecurityException ignored) {
            // The clock color waits until the next ordinary widget update.
        }
    }

    static void cancel(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent pending = pending(context);
        if (alarms != null) alarms.cancel(pending);
        pending.cancel();
    }

    static long nextTick(Calendar now) {
        Calendar at = (Calendar) now.clone();
        at.set(Calendar.SECOND, 0);
        at.set(Calendar.MILLISECOND, 0);
        int minutes = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        if (minutes < 22 * 60) {
            at.set(Calendar.HOUR_OF_DAY, 22);
            at.set(Calendar.MINUTE, 0);
            return at.getTimeInMillis();
        }
        int step = 15 - (minutes % 15);
        int next = minutes + step;
        if (next >= 24 * 60) {
            at.add(Calendar.DAY_OF_YEAR, 1);
            at.set(Calendar.HOUR_OF_DAY, 0);
            at.set(Calendar.MINUTE, 0);
            return at.getTimeInMillis();
        }
        at.set(Calendar.HOUR_OF_DAY, next / 60);
        at.set(Calendar.MINUTE, next % 60);
        return at.getTimeInMillis();
    }

    private static PendingIntent pending(Context context) {
        Intent intent = new Intent(context, WidgetFadeReceiver.class);
        return PendingIntent.getBroadcast(
            context,
            REQUEST,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
