package com.textlinenextline.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;

public class StreakWidget extends AppWidgetProvider {

    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, StreakWidget.class));
        if (ids.length == 0) {
            WidgetFade.cancel(context);
            return;
        }
        for (int id : ids) {
            manager.updateAppWidget(id, WidgetStore.views(context));
        }
    }

    @Override
    public void onEnabled(Context context) {
        refresh(context);
    }

    @Override
    public void onDisabled(Context context) {
        WidgetFade.cancel(context);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                WidgetStore.refreshStreak(context);
                for (int id : appWidgetIds) {
                    manager.updateAppWidget(id, WidgetStore.views(context));
                }
            } finally {
                pending.finish();
            }
        }).start();
    }
}
