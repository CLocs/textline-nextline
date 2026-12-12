package com.textlinenextline.app;

import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

@CapacitorPlugin(name = "ReminderBridge")
public class ReminderBridgePlugin extends Plugin {

    @PluginMethod
    public void sync(PluginCall call) {
        if (getContext() == null) {
            call.reject("Reminder bridge has no context");
            return;
        }
        JSArray cancel = call.getArray("cancelIds");
        JSArray notes = call.getArray("notifications");
        if (cancel == null && notes == null) {
            call.reject("Could not read reminders");
            return;
        }
        ReminderScheduler.markJsSync();
        ReminderScheduler.deliver(getContext(), cancelIds(cancel), reminders(notes));
        call.resolve();
    }

    private static List<Integer> cancelIds(JSArray array) {
        List<Integer> ids = new ArrayList<>();
        if (array == null) return ids;
        for (int i = 0; i < array.length(); i++) {
            Object raw = array.opt(i);
            if (raw instanceof Number) ids.add(((Number) raw).intValue());
        }
        return ids;
    }

    private static List<ReminderScheduler.Reminder> reminders(JSArray array) {
        List<ReminderScheduler.Reminder> list = new ArrayList<>();
        if (array == null) return list;
        for (int i = 0; i < array.length(); i++) {
            JSONObject row = array.optJSONObject(i);
            if (row == null) continue;
            int id = row.optInt("id", 0);
            String title = row.optString("title", "");
            String body = row.optString("body", "");
            long at = epoch(row.opt("at"));
            if (id == 0 || at <= 0 || title.isBlank()) continue;
            list.add(new ReminderScheduler.Reminder(id, title, body, at));
        }
        return list;
    }

    private static long epoch(Object raw) {
        if (raw instanceof Number) return ((Number) raw).longValue();
        return 0;
    }
}
