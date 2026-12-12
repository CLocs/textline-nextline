package com.textlinenextline.app;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.widget.Toast;

/** After a sign-in, ask the launcher to place the Daily streak tile. Opening the app does not ask again. */
final class WidgetPin {
    private static final String PREFS = "textline_widget_pin";
    private static final String OFFER = "offer";

    private WidgetPin() {}

    static void arm(Context context) {
        prefs(context).edit().putBoolean(OFFER, true).apply();
    }

    static void maybeOffer(Activity activity) {
        if (activity.isFinishing()) return;
        if (!prefs(activity).getBoolean(OFFER, false)) return;
        prefs(activity).edit().putBoolean(OFFER, false).apply();

        AppWidgetManager manager = AppWidgetManager.getInstance(activity);
        ComponentName provider = new ComponentName(activity, StreakWidget.class);
        if (manager.getAppWidgetIds(provider).length > 0) return;
        if (!manager.isRequestPinAppWidgetSupported()) {
            Toast.makeText(
                activity,
                "Long-press the home screen, choose Widgets, and add Daily streak.",
                Toast.LENGTH_LONG
            ).show();
            return;
        }
        try {
            manager.requestPinAppWidget(provider, null, null);
        } catch (IllegalStateException ignored) {
            // The launcher was not ready to show the add-widget sheet.
        }
    }

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
}
