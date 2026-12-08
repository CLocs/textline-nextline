package com.textlinenextline.app;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void setTile(PluginCall call) {
        if (getContext() == null) {
            call.reject("Widget bridge has no context");
            return;
        }
        boolean signedIn = Boolean.TRUE.equals(call.getBoolean("signedIn", false));
        if (!signedIn) {
            WidgetStore.signOut(getContext());
        } else {
            Integer streak = call.getInt("streak", 0);
            String last = call.getString("lastCompletedOn", "");
            WidgetStore.saveReady(
                getContext(),
                streak == null ? 0 : streak,
                last == null || last.isBlank() ? null : last,
                call.getString("line", ""),
                call.getString("showTitle", ""),
                call.getString("token", ""),
                call.getString("apiBase", "")
            );
        }
        StreakWidget.refresh(getContext());
        call.resolve();
    }
}
