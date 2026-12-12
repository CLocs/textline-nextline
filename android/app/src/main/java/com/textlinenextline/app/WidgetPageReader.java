package com.textlinenextline.app;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;

/** Reads the live page. The site already stores the streak; the line is on Home. */
public class WidgetPageReader {
    static final String READ_PAGE =
        "(function(){try{" +
        "if(!window.__textlineTileHook){" +
        "window.__textlineTileHook=true;" +
        "var origSet=Storage.prototype.setItem;" +
        "Storage.prototype.setItem=function(key,value){origSet.call(this,key,value);" +
        "if(key==='textline-nextline-daily-streak'||key==='textline-nextline-session'){setTimeout(function(){window.__textlineReadTile&&window.__textlineReadTile(true);},0);}};" +
        "var origRemove=Storage.prototype.removeItem;" +
        "Storage.prototype.removeItem=function(key){origRemove.call(this,key);" +
        "if(key==='textline-nextline-daily-streak'||key==='textline-nextline-session'){setTimeout(function(){window.__textlineReadTile&&window.__textlineReadTile(true);},0);}};" +
        "}" +
        "window.__textlineReadTile=function(immediate){try{" +
        "var token=localStorage.getItem('textline-nextline-session')||'';" +
        "var raw=localStorage.getItem('textline-nextline-daily-streak')||'';" +
        "var lineEl=document.querySelector('.daily-card.is-today .title-card-name');" +
        "var titleEl=document.querySelector('.daily-card.is-today .muted');" +
        "var line=lineEl&&lineEl.textContent?lineEl.textContent.trim():'';" +
        "var title=titleEl&&titleEl.textContent?titleEl.textContent.trim():'';" +
        "if(window.TextlineWidget&&TextlineWidget.update){TextlineWidget.update(token,raw,line,title,!!immediate);}" +
        "}catch(e){}};" +
        "window.__textlineReadTile(false);" +
        "}catch(e){}})();";

    private static final long REMINDER_DELAY_MS = 4000;

    private final Context context;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private int generation = 0;

    WidgetPageReader(Context context) {
        this.context = context.getApplicationContext();
    }

    @JavascriptInterface
    public void update(String token, String streakJson, String line, String title, boolean immediateReminders) {
        WidgetStore.applyPage(context, token, streakJson, line, title);
        StreakWidget.refresh(context);
        generation += 1;
        int ticket = generation;
        handler.removeCallbacksAndMessages(null);
        Runnable job = () -> {
            if (ticket != generation) return;
            ReminderScheduler.syncFromPage(context, token, streakJson);
        };
        if (immediateReminders) job.run();
        else handler.postDelayed(job, REMINDER_DELAY_MS);
    }
}
