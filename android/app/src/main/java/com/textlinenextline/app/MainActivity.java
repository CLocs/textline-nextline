package com.textlinenextline.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridgePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().addJavascriptInterface(new WidgetPageReader(this), "TextlineWidget");
        }
    }

    @Override
    public void onResume() {
        super.onResume();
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
}
