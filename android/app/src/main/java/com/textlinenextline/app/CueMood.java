package com.textlinenextline.app;

import java.util.Calendar;
import java.util.Locale;

/** Cue's face for the tile. Same rules as src/lib/game/cueMood.ts and liveStreak in dailyStreak.ts. */
final class CueMood {
    static final String WAITING = "waiting";
    static final String DONE = "done";
    static final String WORRIED = "worried";
    static final String URGENT = "urgent";
    static final String ASLEEP = "asleep";

    private static final int WORRIED_FROM = 22 * 60;
    private static final int URGENT_FROM = 23 * 60 + 30;

    private CueMood() {}

    /** The stored count only stands while the last finish was today or yesterday on the phone's clock. */
    static int liveStreak(int streak, String lastCompletedOn, Calendar now) {
        if (streak <= 0 || lastCompletedOn == null || lastCompletedOn.isBlank()) return 0;
        Calendar yesterday = (Calendar) now.clone();
        yesterday.add(Calendar.DAY_OF_MONTH, -1);
        if (lastCompletedOn.equals(iso(now)) || lastCompletedOn.equals(iso(yesterday))) return streak;
        return 0;
    }

    static String mood(int streak, String lastCompletedOn, Calendar now) {
        boolean hasLast = lastCompletedOn != null && !lastCompletedOn.isBlank();
        if (hasLast && lastCompletedOn.equals(iso(now))) return DONE;
        if (hasLast && liveStreak(streak, lastCompletedOn, now) <= 0) return ASLEEP;
        int minutes = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        if (minutes >= URGENT_FROM) return URGENT;
        if (minutes >= WORRIED_FROM) return WORRIED;
        return WAITING;
    }

    static int drawable(String mood) {
        switch (mood) {
            case DONE:
                return R.drawable.cue_done;
            case WORRIED:
                return R.drawable.cue_worried;
            case URGENT:
                return R.drawable.cue_urgent;
            case ASLEEP:
                return R.drawable.cue_asleep;
            default:
                return R.drawable.cue_waiting;
        }
    }

    static String line(String mood) {
        switch (mood) {
            case DONE:
                return "Done for today";
            case WORRIED:
                return "2 hours left to keep it";
            case URGENT:
                return "30 minutes left";
            case ASLEEP:
                return "Start a new streak today";
            default:
                return "Today's three are waiting";
        }
    }

    /** Short status for the home tile, under the count. */
    static String tileLine(String mood) {
        switch (mood) {
            case DONE:
                return "See you tomorrow!";
            case WORRIED:
                return "2 hours left!";
            case URGENT:
                return "30 minutes!";
            case ASLEEP:
                return "Start a new streak";
            default:
                return "Your line's waiting";
        }
    }

    /** Solid tile color for the mood. Each pairs with textColor at 4.5:1 or better. */
    static int background(String mood) {
        switch (mood) {
            case DONE:
                return R.drawable.widget_bg_done;
            case WORRIED:
                return R.drawable.widget_bg_worried;
            case URGENT:
                return R.drawable.widget_bg_urgent;
            case ASLEEP:
                return R.drawable.widget_bg_asleep;
            default:
                return R.drawable.widget_bg_waiting;
        }
    }

    /** Dark ink on the light green and amber tiles, white on navy, deep coral and slate. */
    static int textColor(String mood) {
        return DONE.equals(mood) || WORRIED.equals(mood) ? 0xFF2A3728 : 0xFFFFFFFF;
    }

    static String iso(Calendar calendar) {
        return String.format(
            Locale.US,
            "%04d-%02d-%02d",
            calendar.get(Calendar.YEAR),
            calendar.get(Calendar.MONTH) + 1,
            calendar.get(Calendar.DAY_OF_MONTH)
        );
    }
}
