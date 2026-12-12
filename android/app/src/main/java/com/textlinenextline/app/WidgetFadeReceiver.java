package com.textlinenextline.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class WidgetFadeReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        StreakWidget.refresh(context);
    }
}
