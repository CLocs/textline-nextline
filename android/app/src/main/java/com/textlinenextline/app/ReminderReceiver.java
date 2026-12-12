package com.textlinenextline.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !ReminderScheduler.ACTION.equals(intent.getAction())) return;
        int id = intent.getIntExtra("id", 0);
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        if (id == 0 || title == null || title.isBlank()) return;
        ReminderScheduler.show(context, id, title, body == null ? "" : body);
    }
}
