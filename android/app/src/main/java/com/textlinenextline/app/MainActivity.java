package com.textlinenextline.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private ShellSignIn shellSignIn;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(ReminderBridgePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        ReminderScheduler.attach(this);
        shellSignIn = new ShellSignIn(this);
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().addJavascriptInterface(new WidgetPageReader(this), "TextlineWidget");
            bridge.getWebView().addJavascriptInterface(shellSignIn, "TextlineAuth");
            bridge.addWebViewListener(new WebViewListener() {
                @Override
                public void onPageLoaded(WebView webView) {
                    shellSignIn.installButton(webView);
                    webView.postDelayed(() -> WidgetPin.maybeOffer(MainActivity.this), 700);
                }
            });
            shellSignIn.installButton(bridge.getWebView());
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
