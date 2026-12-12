package com.textlinenextline.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(ReminderBridgePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        ReminderScheduler.attach(this);
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().addJavascriptInterface(new WidgetPageReader(this), "TextlineWidget");
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        ReminderScheduler.attach(this);
        if (bridge == null || bridge.getWebView() == null) return;
        bridge.getWebView().postDelayed(
            () -> bridge.getWebView().evaluateJavascript(WidgetPageReader.READ_PAGE, null),
            1200
        );
        bridge.getWebView().postDelayed(
            () -> bridge.getWebView().evaluateJavascript(WidgetPageReader.READ_PAGE, null),
            3500
        );
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (ReminderScheduler.handlePermissionResult(requestCode, grantResults)) return;
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }
}
