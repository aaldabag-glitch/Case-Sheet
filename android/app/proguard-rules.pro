# Keep Native NFC JavaScriptInterface bridge methods intact during R8 release minification
-keepclassmembers class iq.dental.emtihanati.MainActivity$NativeNfcBridge {
    @android.webkit.JavascriptInterface <methods>;
    public *;
}
-keepattributes JavascriptInterface
-keepattributes *Annotation*
