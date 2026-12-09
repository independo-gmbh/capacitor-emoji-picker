# Consumer rules shipped with the plugin (applied to the app's R8 build).
#
# EmojiPickerWebBridgeInterface is injected into the WebView with addJavascriptInterface as
# `CapacitorEmojiPickerAndroidBridge`; the web picker reports its result by calling
# `onWebResult` on it. AGP's default proguard-android-optimize.txt already keeps
# @JavascriptInterface methods (and the runtime annotations WebView needs); this rule repeats the
# keep for this class on purpose, so the bridge method is never removed or renamed.
-keepclassmembers class app.independo.capacitoremojipicker.EmojiPickerWebBridgeInterface {
    @android.webkit.JavascriptInterface <methods>;
}
