# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

-keep class com.textlinenextline.app.WidgetBridgePlugin { *; }
-keep class com.textlinenextline.app.ReminderBridgePlugin { *; }
-keep class com.textlinenextline.app.ReminderReceiver { *; }
-keep class com.textlinenextline.app.ReminderBootReceiver { *; }
-keep class com.textlinenextline.app.WidgetFadeReceiver { *; }
-keepclassmembers class com.textlinenextline.app.WidgetPageReader {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class com.textlinenextline.app.ShellSignIn {
    @android.webkit.JavascriptInterface <methods>;
}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile
