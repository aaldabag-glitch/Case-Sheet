package iq.dental.emtihanati;

import android.content.Intent;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.Ndef;
import android.nfc.tech.NdefFormatable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final String TAG = "EmtihanatiNFC";
    private NfcAdapter nfcAdapter;
    private volatile Tag lastDetectedTag;
    private volatile boolean isScanningNfc = false;
    private volatile boolean isExamSecureActive = false;
    private View nativeSplashOverlay;
    private boolean splashDismissed = false;

    private static final String NFC_POLYFILL_JS =
        "(function(){" +
        "if(typeof window.AndroidNativeNfc==='undefined') return;" +
        "if(window.__emtihanatiNfcInstalled) return;" +
        "window.__emtihanatiNfcInstalled=true;" +
        "var activeReader=null;" +
        "window.__onAndroidNfcTag=function(serialHex,recordsJson){" +
        "  if(!activeReader||typeof activeReader.onreading!=='function') return;" +
        "  var recs=[];" +
        "  try{" +
        "    var parsed=JSON.parse(recordsJson||'[]');" +
        "    for(var i=0;i<parsed.length;i++){" +
        "      var item=parsed[i];" +
        "      var bytes=new TextEncoder().encode(item.text||'');" +
        "      recs.push({recordType:item.recordType||'text',encoding:'utf-8',data:new DataView(bytes.buffer)});" +
        "    }" +
        "  }catch(e){}" +
        "  try{ activeReader.onreading({serialNumber:serialHex||'',message:{records:recs}}); }catch(e){}" +
        "};" +
        "window.NDEFReader=function(){" +
        "  this.onreading=null;" +
        "  this.onreadingerror=null;" +
        "};" +
        "window.NDEFReader.prototype.scan=function(options){" +
        "  var self=this;" +
        "  return new Promise(function(resolve,reject){" +
        "    if(!window.AndroidNativeNfc.isSupported()){ reject(new Error('NFC_NOT_SUPPORTED')); return; }" +
        "    if(!window.AndroidNativeNfc.isEnabled()){ reject(new Error('NFC_DISABLED')); return; }" +
        "    activeReader=self;" +
        "    if(options&&options.signal){" +
        "      options.signal.addEventListener('abort',function(){" +
        "        if(activeReader===self){ activeReader=null; try{window.AndroidNativeNfc.stopScan();}catch(e){} }" +
        "      });" +
        "    }" +
        "    var ok=window.AndroidNativeNfc.startScan();" +
        "    if(ok) resolve(); else reject(new Error('NFC_START_FAILED'));" +
        "  });" +
        "};" +
        "window.NDEFReader.prototype.write=function(message){" +
        "  return new Promise(function(resolve,reject){" +
        "    try{" +
        "      var payload=JSON.stringify((message&&message.records)||[]);" +
        "      var ok=window.AndroidNativeNfc.writeRecords(payload);" +
        "      if(ok) resolve(); else reject(new Error('NFC_WRITE_FAILED'));" +
        "    }catch(e){ reject(e); }" +
        "  });" +
        "};" +
        "})();";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Apply system bar insets cleanly so the app header & buttons never clash with status/nav bars
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
        }

        nfcAdapter = NfcAdapter.getDefaultAdapter(this);

        // Warn-before-exit interception for Android hardware/gesture Back during active exams
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (isExamSecureActive && getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(
                        "window.__onNativeExamBackAttempt && window.__onNativeExamBackAttempt();",
                        null
                    );
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        });

        // Branded Native Launch Splash Overlay (Green Logo + Title + Animated Loading Bar — eliminates blank blue screen!)
        mountNativeSplashOverlay();

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.setBackgroundColor(Color.parseColor("#F0FDF4"));
            webView.getSettings().setCacheMode(WebSettings.LOAD_NO_CACHE);
            webView.clearCache(true);
            webView.addJavascriptInterface(new NativeNfcBridge(), "AndroidNativeNfc");
            getBridge().addWebViewListener(new WebViewListener() {
                @Override
                public void onPageStarted(WebView view) {
                    injectNfcPolyfill(view);
                }

                @Override
                public void onPageLoaded(WebView view) {
                    injectNfcPolyfill(view);
                    dismissNativeSplash();
                }
            });
        }
    }

    private void mountNativeSplashOverlay() {
        try {
            ViewGroup root = findViewById(android.R.id.content);
            if (root == null) return;

            float d = getResources().getDisplayMetrics().density;
            FrameLayout overlay = new FrameLayout(this);
            overlay.setBackgroundColor(Color.parseColor("#F0FDF4"));
            overlay.setClickable(true);
            overlay.setFocusable(true);

            LinearLayout box = new LinearLayout(this);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setGravity(Gravity.CENTER_HORIZONTAL);
            FrameLayout.LayoutParams boxLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.CENTER
            );

            ImageView logo = new ImageView(this);
            logo.setImageResource(R.mipmap.ic_launcher);
            logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
            LinearLayout.LayoutParams logoLp = new LinearLayout.LayoutParams((int) (108 * d), (int) (108 * d));
            logoLp.bottomMargin = (int) (18 * d);
            box.addView(logo, logoLp);

            TextView title = new TextView(this);
            title.setText("حالات طب الأسنان");
            title.setTextColor(Color.parseColor("#059669"));
            title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 24);
            title.setTypeface(Typeface.DEFAULT_BOLD);
            title.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            );
            titleLp.bottomMargin = (int) (22 * d);
            box.addView(title, titleLp);

            ProgressBar bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
            bar.setIndeterminate(true);
            bar.setIndeterminateTintList(ColorStateList.valueOf(Color.parseColor("#059669")));
            LinearLayout.LayoutParams barLp = new LinearLayout.LayoutParams((int) (190 * d), (int) (8 * d));
            box.addView(bar, barLp);

            overlay.addView(box, boxLp);
            root.addView(overlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            ));
            nativeSplashOverlay = overlay;

            // Guaranteed max 3.5s safety fallback so splash never blocks the app
            new Handler(Looper.getMainLooper()).postDelayed(this::dismissNativeSplash, 3500);
        } catch (Exception e) {
            Log.w(TAG, "Splash overlay notice: " + e.getMessage());
        }
    }

    private void dismissNativeSplash() {
        if (splashDismissed || nativeSplashOverlay == null) return;
        splashDismissed = true;
        runOnUiThread(() -> {
            View ov = nativeSplashOverlay;
            if (ov == null) return;
            ov.animate()
                .alpha(0f)
                .setDuration(300)
                .withEndAction(() -> {
                    ViewGroup parent = (ViewGroup) ov.getParent();
                    if (parent != null) parent.removeView(ov);
                    nativeSplashOverlay = null;
                })
                .start();
        });
    }

    private void injectNfcPolyfill(WebView view) {
        if (view != null) {
            view.post(() -> view.evaluateJavascript(NFC_POLYFILL_JS, null));
        }
    }

    @Override
    public void onMultiWindowModeChanged(boolean isInMultiWindowMode, Configuration newConfig) {
        super.onMultiWindowModeChanged(isInMultiWindowMode, newConfig);
        if (isExamSecureActive && isInMultiWindowMode) {
            runOnUiThread(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(
                        "window.__onNativeSplitScreenAttempt && window.__onNativeSplitScreenAttempt();",
                        null
                    );
                }
            });
        }
    }

    @Override
    public void onPause() {
        super.onPause();
        disableReaderModeSafe();
    }

    @Override
    public void onResume() {
        super.onResume();
        if (isScanningNfc) {
            enableReaderModeSafe();
        }
    }

    private void enableReaderModeSafe() {
        if (nfcAdapter == null || !nfcAdapter.isEnabled()) return;
        int flags =
            NfcAdapter.FLAG_READER_NFC_A |
            NfcAdapter.FLAG_READER_NFC_B |
            NfcAdapter.FLAG_READER_NFC_F |
            NfcAdapter.FLAG_READER_NFC_V |
            NfcAdapter.FLAG_READER_NFC_BARCODE;
        runOnUiThread(() -> {
            try {
                nfcAdapter.enableReaderMode(this, this::onNfcTagDiscovered, flags, null);
            } catch (Exception e) {
                Log.w(TAG, "enableReaderMode error", e);
            }
        });
    }

    private void disableReaderModeSafe() {
        if (nfcAdapter == null) return;
        runOnUiThread(() -> {
            try {
                nfcAdapter.disableReaderMode(this);
            } catch (Exception e) {
                Log.w(TAG, "disableReaderMode error", e);
            }
        });
    }

    private void onNfcTagDiscovered(Tag tag) {
        if (tag == null) return;
        lastDetectedTag = tag;

        String serialHex = bytesToColonHex(tag.getId());
        JSONArray recordsArr = new JSONArray();

        try {
            Ndef ndef = Ndef.get(tag);
            if (ndef != null) {
                ndef.connect();
                NdefMessage msg = ndef.getNdefMessage();
                if (msg == null) {
                    msg = ndef.getCachedNdefMessage();
                }
                if (msg != null) {
                    for (NdefRecord rec : msg.getRecords()) {
                        String parsedText = extractRecordText(rec);
                        if (parsedText != null && !parsedText.isEmpty()) {
                            JSONObject obj = new JSONObject();
                            obj.put("recordType", rec.toUri() != null ? "url" : "text");
                            obj.put("text", parsedText);
                            recordsArr.put(obj);
                        }
                    }
                }
                ndef.close();
            }
        } catch (Exception e) {
            Log.w(TAG, "Non-NDEF or read warning (hardware UID still captured): " + e.getMessage());
        }

        final String jsCall =
            "window.__onAndroidNfcTag && window.__onAndroidNfcTag(" +
            JSONObject.quote(serialHex) + "," +
            JSONObject.quote(recordsArr.toString()) + ");";

        runOnUiThread(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(jsCall, null);
            }
        });
    }

    private static String bytesToColonHex(byte[] bytes) {
        if (bytes == null || bytes.length == 0) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < bytes.length; i++) {
            if (i > 0) sb.append(':');
            sb.append(String.format("%02x", bytes[i] & 0xFF));
        }
        return sb.toString();
    }

    private static String extractRecordText(NdefRecord record) {
        if (record == null) return "";
        if (record.toUri() != null) {
            return record.toUri().toString();
        }
        byte[] payload = record.getPayload();
        if (payload == null || payload.length == 0) return "";
        if (record.getTnf() == NdefRecord.TNF_WELL_KNOWN && java.util.Arrays.equals(record.getType(), NdefRecord.RTD_TEXT)) {
            int langLen = payload[0] & 0x3F;
            boolean isUtf16 = (payload[0] & 0x80) != 0;
            if (payload.length > langLen + 1) {
                return new String(payload, langLen + 1, payload.length - langLen - 1,
                    isUtf16 ? StandardCharsets.UTF_16 : StandardCharsets.UTF_8);
            }
        }
        return new String(payload, StandardCharsets.UTF_8);
    }

    public class NativeNfcBridge {

        @JavascriptInterface
        public boolean isSupported() {
            return nfcAdapter != null;
        }

        @JavascriptInterface
        public boolean isEnabled() {
            return nfcAdapter != null && nfcAdapter.isEnabled();
        }

        @JavascriptInterface
        public void setExamSecureMode(boolean enabled) {
            isExamSecureActive = enabled;
            runOnUiThread(() -> {
                try {
                    if (enabled) {
                        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && isInMultiWindowMode()) {
                            if (getBridge() != null && getBridge().getWebView() != null) {
                                getBridge().getWebView().evaluateJavascript(
                                    "window.__onNativeSplitScreenAttempt && window.__onNativeSplitScreenAttempt();",
                                    null
                                );
                            }
                        }
                    } else {
                        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                    }
                } catch (Exception e) {
                    Log.w(TAG, "setExamSecureMode notice: " + e.getMessage());
                }
            });
        }

        @JavascriptInterface
        public void openExternalUrl(String url) {
            if (url == null || url.trim().isEmpty()) return;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception e) {
                    Log.w(TAG, "openExternalUrl warning: " + e.getMessage());
                }
            });
        }

        @JavascriptInterface
        public void openNfcSettings() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_NFC_SETTINGS);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception e) {
                    try {
                        Intent fallback = new Intent(Settings.ACTION_WIRELESS_SETTINGS);
                        fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(fallback);
                    } catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public boolean startScan() {
            if (nfcAdapter == null || !nfcAdapter.isEnabled()) return false;
            isScanningNfc = true;
            enableReaderModeSafe();
            return true;
        }

        @JavascriptInterface
        public void stopScan() {
            isScanningNfc = false;
            disableReaderModeSafe();
        }

        @JavascriptInterface
        public boolean writeRecords(String recordsJson) {
            Tag tag = lastDetectedTag;
            if (tag == null) return false;
            try {
                JSONArray arr = new JSONArray(recordsJson);
                List<NdefRecord> list = new ArrayList<>();
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.getJSONObject(i);
                    String type = obj.optString("recordType", "text");
                    String data = obj.optString("data", "");
                    if ("url".equalsIgnoreCase(type)) {
                        list.add(NdefRecord.createUri(data));
                    } else {
                        list.add(NdefRecord.createTextRecord("en", data));
                    }
                }
                if (list.isEmpty()) return false;
                NdefMessage msg = new NdefMessage(list.toArray(new NdefRecord[0]));

                Ndef ndef = Ndef.get(tag);
                if (ndef != null) {
                    ndef.connect();
                    if (ndef.isWritable()) {
                        ndef.writeNdefMessage(msg);
                        ndef.close();
                        return true;
                    }
                    ndef.close();
                } else {
                    NdefFormatable formatable = NdefFormatable.get(tag);
                    if (formatable != null) {
                        formatable.connect();
                        formatable.format(msg);
                        formatable.close();
                        return true;
                    }
                }
            } catch (Exception e) {
                Log.w(TAG, "writeRecords warning: " + e.getMessage());
            }
            return false;
        }
    }
}
