package com.textlinenextline.app;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;
import org.json.JSONException;
import org.json.JSONObject;

/** Last tile the shell has seen. The widget reads this and does not invent a line. */
final class WidgetStore {
    static final String DEFAULT_API = "https://textline-nextline-api.dascolin.workers.dev";

    private static final String PREFS = "textline_widget";
    private static final String STATE = "state";
    private static final String EMPTY = "empty";
    private static final String SIGNED_OUT = "out";
    private static final String READY = "ready";
    private static final String STREAK = "streak";
    private static final String LAST = "last";
    private static final String LINE = "line";
    private static final String TITLE = "title";
    private static final String TOKEN = "token";
    private static final String API = "api";

    private WidgetStore() {}

    static void applyPage(Context context, String token, String streakJson, String line, String title) {
        if (token == null || token.isBlank()) {
            signOut(context);
            return;
        }
        int streak = 0;
        String last = null;
        if (streakJson != null && !streakJson.isBlank()) {
            try {
                JSONObject json = new JSONObject(streakJson);
                streak = Math.max(0, json.optInt("streak", 0));
                if (!json.isNull("lastCompletedOn")) {
                    String value = json.optString("lastCompletedOn", "");
                    last = value.isBlank() ? null : value;
                }
            } catch (JSONException ignored) {
                streak = 0;
                last = null;
            }
        }
        String usable = "local-dev".equals(token) ? "" : token;
        saveReady(context, streak, last, line, title, usable, null);
    }

    static void saveReady(
        Context context,
        int streak,
        String lastCompletedOn,
        String line,
        String title,
        String token,
        String apiBase
    ) {
        SharedPreferences prefs = prefs(context);
        String previousLine = prefs.getString(LINE, "");
        String keptLine = preferLine(previousLine, line);
        boolean keptPreviousLine = keptLine.equals(previousLine == null ? "" : previousLine.trim())
            && (line == null || line.isBlank() || line.trim().endsWith("…"));
        String keptTitle = preferTitle(prefs.getString(TITLE, ""), title, keptPreviousLine);
        SharedPreferences.Editor editor = prefs
            .edit()
            .putString(STATE, READY)
            .putInt(STREAK, Math.max(0, streak))
            .putString(LAST, lastCompletedOn == null ? "" : lastCompletedOn)
            .putString(LINE, keptLine)
            .putString(TITLE, keptTitle);
        if (token != null) editor.putString(TOKEN, token);
        if (apiBase != null && !apiBase.isBlank()) editor.putString(API, apiBase.trim());
        editor.apply();
    }

    static void signOut(Context context) {
        prefs(context)
            .edit()
            .putString(STATE, SIGNED_OUT)
            .remove(STREAK)
            .remove(LAST)
            .remove(LINE)
            .remove(TITLE)
            .remove(TOKEN)
            .apply();
    }

    /** Updates the streak from the API. A failure leaves the stored tile alone. */
    static void refreshStreak(Context context) {
        SharedPreferences prefs = prefs(context);
        if (!READY.equals(prefs.getString(STATE, EMPTY))) return;
        String token = prefs.getString(TOKEN, "");
        if (token == null || token.isBlank()) return;
        String api = prefs.getString(API, DEFAULT_API);
        if (api == null || api.isBlank()) api = DEFAULT_API;
        HttpURLConnection connection = null;
        try {
            URL url = new URL(api.replaceAll("/$", "") + "/api/daily/streak");
            connection = (HttpURLConnection) url.openConnection();
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(8000);
            connection.setRequestProperty("Authorization", "Bearer " + token);
            connection.setRequestProperty("Accept", "application/json");
            if (connection.getResponseCode() != 200) return;
            StringBuilder body = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(connection.getInputStream(), StandardCharsets.UTF_8)
            )) {
                String row;
                while ((row = reader.readLine()) != null) body.append(row);
            }
            JSONObject json = new JSONObject(body.toString());
            int streak = json.optInt("streak", -1);
            if (streak < 0) return;
            String last = json.isNull("lastCompletedOn") ? "" : json.optString("lastCompletedOn", "");
            prefs.edit().putInt(STREAK, streak).putString(LAST, last).apply();
        } catch (Exception ignored) {
            // Keep the last good streak.
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    static RemoteViews views(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_streak);
        SharedPreferences prefs = prefs(context);
        String state = prefs.getString(STATE, EMPTY);
        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pending = PendingIntent.getActivity(
            context,
            0,
            open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pending);
        views.setImageViewBitmap(R.id.widget_backdrop, WidgetBackdrop.bitmap(Calendar.getInstance()));
        WidgetFade.schedule(context);

        if (!READY.equals(state)) {
            views.setImageViewResource(R.id.widget_cue, R.drawable.cue_waiting);
            views.setViewVisibility(R.id.widget_ticket, View.GONE);
            views.setTextViewText(R.id.widget_message, SIGNED_OUT.equals(state) ? "Sign in" : "Open the app");
            views.setViewVisibility(R.id.widget_done, View.GONE);
            views.setViewVisibility(R.id.widget_line, View.GONE);
            views.setViewVisibility(R.id.widget_title, View.GONE);
            return views;
        }

        int streak = prefs.getInt(STREAK, 0);
        String last = prefs.getString(LAST, "");
        String line = prefs.getString(LINE, "");
        String title = prefs.getString(TITLE, "");
        Calendar now = Calendar.getInstance();
        int live = CueMood.liveStreak(streak, last, now);
        String mood = CueMood.mood(streak, last, now);
        views.setImageViewResource(R.id.widget_cue, CueMood.drawable(mood));
        if (live > 0) {
            views.setTextViewText(R.id.widget_ticket_count, String.valueOf(live));
            views.setViewVisibility(R.id.widget_ticket, View.VISIBLE);
        } else {
            views.setViewVisibility(R.id.widget_ticket, View.GONE);
        }
        views.setTextViewText(R.id.widget_message, streakLabel(live));
        views.setTextViewText(R.id.widget_done, CueMood.line(mood));
        views.setViewVisibility(R.id.widget_done, View.VISIBLE);
        if (line == null || line.isBlank()) {
            views.setViewVisibility(R.id.widget_line, View.GONE);
            views.setViewVisibility(R.id.widget_title, View.GONE);
        } else {
            views.setTextViewText(R.id.widget_line, line);
            views.setViewVisibility(R.id.widget_line, View.VISIBLE);
            if (title == null || title.isBlank()) {
                views.setViewVisibility(R.id.widget_title, View.GONE);
            } else {
                views.setTextViewText(R.id.widget_title, title);
                views.setViewVisibility(R.id.widget_title, View.VISIBLE);
            }
        }
        return views;
    }

    private static String streakLabel(int streak) {
        if (streak <= 0) return "Start a streak";
        if (streak == 1) return "1-day streak";
        return streak + "-day streak";
    }

    private static String preferLine(String stored, String incoming) {
        String prev = stored == null ? "" : stored.trim();
        String next = incoming == null ? "" : incoming.trim();
        if (next.isEmpty()) return prev;
        String clipped = next.endsWith("…") ? next.substring(0, next.length() - 1).trim() : next;
        if (!prev.isEmpty() && next.endsWith("…") && prev.length() > next.length() && prev.startsWith(clipped)) {
            return prev;
        }
        if (next.length() > 180) return next.substring(0, 177) + "…";
        return next;
    }

    private static String preferTitle(String stored, String incoming, boolean keptPreviousLine) {
        String next = incoming == null ? "" : incoming.trim();
        if (!next.isEmpty()) return next;
        if (keptPreviousLine) return stored == null ? "" : stored;
        return "";
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
}
