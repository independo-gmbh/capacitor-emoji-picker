# Consumer rules shipped with the plugin (applied to the app's R8 build).
#
# EmojiPickerWebBridgeInterface is injected into the WebView with addJavascriptInterface as
# `CapacitorEmojiPickerAndroidBridge`; the web picker reports its result by calling
# `onWebResult` on it. Keep its @JavascriptInterface methods so R8 neither removes nor renames
# them, otherwise `presentation: 'web'` never resolves in minified release builds.
-keepclassmembers class app.independo.capacitoremojipicker.EmojiPickerWebBridgeInterface {
    @android.webkit.JavascriptInterface <methods>;
}
