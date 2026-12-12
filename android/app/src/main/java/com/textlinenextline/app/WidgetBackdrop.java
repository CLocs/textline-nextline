package com.textlinenextline.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Shader;
import java.util.Calendar;

/** Day tile is the mark's blue-to-green diagonal. From 10 PM it moves toward red, and is red at midnight. */
final class WidgetBackdrop {
    private static final int BLUE = 0xFF29ABE2;
    private static final int GREEN = 0xFF85C44A;
    private static final int RED = 0xFFC43131;
    private static final int START_MINUTE = 22 * 60;
    private static final int END_MINUTE = 24 * 60;

    private WidgetBackdrop() {}

    static Bitmap bitmap(Calendar now) {
        float mix = eveningMix(now);
        int start = lerp(BLUE, RED, mix);
        int end = lerp(GREEN, RED, mix);
        int size = 180;
        Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        float radius = size * 0.14f;
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setShader(new LinearGradient(0, 0, size, size, start, end, Shader.TileMode.CLAMP));
        canvas.drawRoundRect(0, 0, size, size, radius, radius, paint);
        Paint scrim = new Paint(Paint.ANTI_ALIAS_FLAG);
        scrim.setColor(0x48000000);
        canvas.drawRoundRect(0, 0, size, size, radius, radius, scrim);
        return bitmap;
    }

    static float eveningMix(Calendar now) {
        int minutes = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        if (minutes <= START_MINUTE) return 0f;
        if (minutes >= END_MINUTE) return 1f;
        return (minutes - START_MINUTE) / (float) (END_MINUTE - START_MINUTE);
    }

    private static int lerp(int from, int to, float amount) {
        float t = Math.max(0f, Math.min(1f, amount));
        int r = channel(from, 16, to, t);
        int g = channel(from, 8, to, t);
        int b = channel(from, 0, to, t);
        return 0xFF000000 | (r << 16) | (g << 8) | b;
    }

    private static int channel(int from, int shift, int to, float t) {
        int a = (from >> shift) & 0xFF;
        int b = (to >> shift) & 0xFF;
        return Math.round(a + (b - a) * t);
    }
}
