package com.textlinenextline.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class ReminderBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        boolean clockMoved = Intent.ACTION_TIMEZONE_CHANGED.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action);
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action) && !clockMoved) return;
        // Reminders are local wall-clock times, and Cue's mood follows the phone clock.
        ReminderScheduler.reschedule(context);
        StreakWidget.refresh(context);
    }
}
