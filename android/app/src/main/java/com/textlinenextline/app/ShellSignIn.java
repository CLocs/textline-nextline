package com.textlinenextline.app;

import android.os.CancellationSignal;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/**
 * Google's web button never finishes inside the shell WebView.
 * This asks Android for an ID token, trades it at the existing API, and stores that session.
 */
public final class ShellSignIn {
    private static final String API = "https://textline-nextline-api.dascolin.workers.dev";
    private static final String INSTALL =
        "(function(){try{" +
        "if(window.__tlnlNativeAuth)return;" +
        "window.__tlnlNativeAuth=true;" +
        "function arm(){" +
        "var host=document.querySelector('.login-google');" +
        "if(!host||host.querySelector('.tlnl-native-google'))return;" +
        "var gis=host.querySelector('.google-signin');" +
        "if(gis)gis.style.display='none';" +
        "var btn=document.createElement('button');" +
        "btn.type='button';" +
        "btn.className='button primary tlnl-native-google';" +
        "btn.textContent='Continue with Google';" +
        "btn.style.width='100%';" +
        "btn.style.maxWidth='320px';" +
        "btn.addEventListener('click',function(){if(window.TextlineAuth&&TextlineAuth.start)TextlineAuth.start();});" +
        "host.insertBefore(btn,host.firstChild);" +
        "}" +
        "arm();" +
        "if(document.body){new MutationObserver(arm).observe(document.body,{childList:true,subtree:true});}" +
        "}catch(e){}})();";

    private final MainActivity activity;
    private final CredentialManager credentials;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private boolean busy;

    ShellSignIn(MainActivity activity) {
        this.activity = activity;
        this.credentials = CredentialManager.create(activity);
    }

    void installButton(WebView webView) {
        if (webView == null) return;
        webView.evaluateJavascript(INSTALL, null);
    }

    @JavascriptInterface
    public void start() {
        activity.runOnUiThread(this::begin);
    }

    private void begin() {
        if (busy) return;
        busy = true;
        executor.execute(() -> {
            try {
                String config = request("GET", API + "/api/auth/config", null);
                String clientId = new JSONObject(config).optString("googleClientId", "");
                if (clientId.isBlank()) {
                    fail("Google sign-in is not configured");
                    return;
                }
                activity.runOnUiThread(() -> requestToken(clientId));
            } catch (Exception e) {
                fail("Could not reach sign-in");
            }
        });
    }

    private void requestToken(String clientId) {
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(clientId).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(option)
            .build();
        credentials.getCredentialAsync(
            activity,
            request,
            new CancellationSignal(),
            activity.getMainExecutor(),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse result) {
                    String idToken = readIdToken(result);
                    if (idToken == null) {
                        fail("Google did not return a credential");
                        return;
                    }
                    executor.execute(() -> exchange(idToken));
                }

                @Override
                public void onError(GetCredentialException e) {
                    if (e instanceof GetCredentialCancellationException) {
                        busy = false;
                        return;
                    }
                    String message = e.getMessage();
                    fail(message == null || message.isBlank() ? "Google sign-in didn't finish" : message);
                }
            }
        );
    }

    private void exchange(String idToken) {
        try {
            JSONObject body = new JSONObject();
            body.put("idToken", idToken);
            String response = request("POST", API + "/api/auth/google", body.toString());
            JSONObject data = new JSONObject(response);
            if (!data.has("sessionToken") || !data.has("user")) {
                fail(data.optString("error", "Google sign-in failed"));
                return;
            }
            String encoded = Base64.encodeToString(response.getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP);
            activity.runOnUiThread(() -> storeSession(encoded));
        } catch (Exception e) {
            fail("Google sign-in failed");
        }
    }

    private void storeSession(String encoded) {
        WebView webView = activity.getBridge() != null ? activity.getBridge().getWebView() : null;
        if (webView == null) {
            fail("Sign-in could not open the app");
            return;
        }
        String js =
            "(function(){try{" +
            "var bytes=Uint8Array.from(atob('" + encoded + "'),function(c){return c.charCodeAt(0);});" +
            "var data=JSON.parse(new TextDecoder().decode(bytes));" +
            "localStorage.setItem('textline-nextline-session', data.sessionToken);" +
            "localStorage.setItem('textline-nextline-user', JSON.stringify(data.user));" +
            "location.reload();" +
            "}catch(e){}})();";
        WidgetPin.arm(activity);
        webView.evaluateJavascript(js, null);
        busy = false;
    }

    private String readIdToken(GetCredentialResponse result) {
        if (!(result.getCredential() instanceof CustomCredential credential)) return null;
        if (!GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) return null;
        try {
            return GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken();
        } catch (Exception e) {
            return null;
        }
    }

    private void fail(String message) {
        activity.runOnUiThread(() -> {
            busy = false;
            Toast.makeText(activity, message, Toast.LENGTH_LONG).show();
        });
    }

    private static String request(String method, String url, String body) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        try {
            conn.setRequestMethod(method);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(20000);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("Origin", "https://textlinenextline.com");
            if (body != null) {
                byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json");
                try (OutputStream out = conn.getOutputStream()) {
                    out.write(bytes);
                }
            }
            int status = conn.getResponseCode();
            InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
            String text = read(stream);
            if (status >= 400) {
                String message = "Google sign-in failed";
                try {
                    message = new JSONObject(text).optString("error", message);
                } catch (Exception ignored) {
                    // The body was not JSON.
                }
                throw new IllegalStateException(message);
            }
            return text;
        } finally {
            conn.disconnect();
        }
    }

    private static String read(InputStream stream) throws Exception {
        if (stream == null) return "";
        StringBuilder text = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) text.append(line);
        }
        return text.toString();
    }
}
