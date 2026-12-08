package com.textlinenextline.app;

import android.content.Context;
import android.webkit.JavascriptInterface;

/** Reads the live page. The site already stores the streak; the line is on Home. */
public class WidgetPageReader {
    static final String READ_PAGE =
        "(function(){try{var token=localStorage.getItem('textline-nextline-session')||'';" +
        "var raw=localStorage.getItem('textline-nextline-daily-streak')||'';" +
        "var lineEl=document.querySelector('.daily-card.is-today .title-card-name');" +
        "var titleEl=document.querySelector('.daily-card.is-today .muted');" +
        "var line=lineEl&&lineEl.textContent?lineEl.textContent.trim():'';" +
        "var title=titleEl&&titleEl.textContent?titleEl.textContent.trim():'';" +
        "if(window.TextlineWidget&&TextlineWidget.update){TextlineWidget.update(token,raw,line,title);}" +
        "}catch(e){}})();";

    private final Context context;

    WidgetPageReader(Context context) {
        this.context = context.getApplicationContext();
    }

    @JavascriptInterface
    public void update(String token, String streakJson, String line, String title) {
        WidgetStore.applyPage(context, token, streakJson, line, title);
        StreakWidget.refresh(context);
    }
}
