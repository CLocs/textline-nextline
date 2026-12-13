package com.textlinenextline.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;

public class StreakWidget extends AppWidgetProvider {

    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, StreakWidget.class));
        if (ids.length == 0) {
            WidgetFade.cancel(context);
            return;
        }
        for (int id : ids) {
            manager.updateAppWidget(id, WidgetStore.views(context, manager.getAppWidgetOptions(id)));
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
                    manager.updateAppWidget(id, WidgetStore.views(context, manager.getAppWidgetOptions(id)));
                }
            } finally {
                pending.finish();
            }
        }).start();
    }

    /** Below Android 12 the layout is picked from the size, so a resize needs a repaint. */
    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int appWidgetId, Bundle newOptions) {
        manager.updateAppWidget(appWidgetId, WidgetStore.views(context, newOptions));
    }
}
