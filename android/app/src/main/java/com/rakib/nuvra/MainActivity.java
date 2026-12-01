package com.rakib.nuvra;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Locale;

/** Nuvra: a chat assistant. The whole app is the web UI in assets/, served from a private https origin. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/assets/index.html";
    private static final int REQ_FILE = 41, REQ_PERM_CAMERA = 51, REQ_PERM_MIC = 52, REQ_PERM_NOTIFY = 53, REQ_PERM_STORAGE = 54, REQ_PERM_WEBMIC = 55;

    private WebView web;
    private WebViewAssetLoader assets;
    private ValueCallback<Uri[]> fileCb;
    private WebChromeClient.FileChooserParams fileParams;
    private Uri cameraUri;
    private PermissionRequest webPerm;
    private SpeechRecognizer recognizer;
    private String pendingListenLang;
    private TextToSpeech tts;
    private boolean ttsReady;
    private WebView printView;
    private String[] pendingSave;
    private String[] pendingNotify;
    private String sharedText;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        assets = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        web.setBackgroundColor(0xFFFBFBFC);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setTextZoom(100);
        s.setSupportMultipleWindows(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                return assets.shouldInterceptRequest(req.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                openExternal(u);
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                fileParams = params;
                boolean wantsCamera = params.isCaptureEnabled() && acceptsImages(params);
                if (wantsCamera && !granted(Manifest.permission.CAMERA)) {
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_PERM_CAMERA);
                    return true;
                }
                openChooser(wantsCamera);
                return true;
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    boolean audio = false;
                    for (String r : request.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) audio = true;
                    if (!audio) { request.deny(); return; }
                    if (granted(Manifest.permission.RECORD_AUDIO)) {
                        request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    } else {
                        webPerm = request;
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_PERM_WEBMIC);
                    }
                });
            }
        });

        web.addJavascriptInterface(new Bridge(), "NuvraAndroid");
        setContentView(web);
        handleShare(getIntent());
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(START);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleShare(intent);
        if (sharedText != null) deliverShared();
    }

    private void handleShare(Intent intent) {
        if (intent != null && Intent.ACTION_SEND.equals(intent.getAction())) {
            String t = intent.getStringExtra(Intent.EXTRA_TEXT);
            if (t != null && !t.isEmpty()) sharedText = t;
        }
    }

    private void deliverShared() {
        if (sharedText == null || web == null) return;
        String js = "(function(t){var p=document.getElementById('prompt');if(p){p.value=t;p.dispatchEvent(new Event('input',{bubbles:true}));p.focus();return 'ok';}return 'no';})(" + JSONObject.quote(sharedText) + ")";
        web.evaluateJavascript(js, v -> { if (v != null && v.contains("ok")) sharedText = null; });
    }

    /* ---------------- files ---------------- */

    private boolean acceptsImages(WebChromeClient.FileChooserParams p) {
        String[] types = p.getAcceptTypes();
        if (types == null || types.length == 0) return true;
        for (String t : types) if (t == null || t.isEmpty() || t.startsWith("image")) return true;
        return false;
    }

    private Intent cameraIntent() {
        try {
            File dir = new File(getCacheDir(), "camera");
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, "photo-" + System.currentTimeMillis() + ".jpg");
            cameraUri = FileProvider.getUriForFile(this, "com.rakib.nuvra.files", f);
            Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            cam.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
            cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            return cam;
        } catch (Exception e) {
            cameraUri = null;
            return null;
        }
    }

    private void openChooser(boolean cameraOnly) {
        try {
            if (cameraOnly) {
                Intent cam = cameraIntent();
                if (cam != null) { startActivityForResult(cam, REQ_FILE); return; }
            }
            cameraUri = null;
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
            pick.addCategory(Intent.CATEGORY_OPENABLE);
            String[] types = fileParams != null ? fileParams.getAcceptTypes() : null;
            ArrayList<String> mimes = new ArrayList<>();
            if (types != null) for (String t : types) {
                if (t == null) continue;
                for (String part : t.split(",")) {
                    part = part.trim();
                    if (part.isEmpty()) continue;
                    if (part.startsWith(".")) { mimes.clear(); break; }
                    mimes.add(part);
                }
            }
            if (mimes.size() == 1) pick.setType(mimes.get(0));
            else {
                pick.setType("*/*");
                if (mimes.size() > 1) pick.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toArray(new String[0]));
            }
            if (fileParams != null && fileParams.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE)
                pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            startActivityForResult(Intent.createChooser(pick, "Add files"), REQ_FILE);
        } catch (Exception e) {
            if (fileCb != null) fileCb.onReceiveValue(null);
            fileCb = null;
            toast("No app can pick files");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            Uri[] result = null;
            if (resultCode == RESULT_OK) {
                if (data != null && data.getClipData() != null) {
                    ClipData c = data.getClipData();
                    result = new Uri[c.getItemCount()];
                    for (int i = 0; i < c.getItemCount(); i++) result[i] = c.getItemAt(i).getUri();
                } else if (data != null && data.getData() != null) {
                    result = new Uri[]{data.getData()};
                } else if (cameraUri != null) {
                    result = new Uri[]{cameraUri};
                }
            }
            if (fileCb != null) fileCb.onReceiveValue(result);
            fileCb = null;
            cameraUri = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    /* ---------------- permissions ---------------- */

    private boolean granted(String p) {
        return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        boolean ok = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
        if (code == REQ_PERM_CAMERA) {
            if (ok) openChooser(true);
            else { toast("Camera permission is needed to take a photo"); openChooser(false); }
        } else if (code == REQ_PERM_MIC) {
            if (ok && pendingListenLang != null) startListening(pendingListenLang);
            else { jsSR("error", "'not-allowed'"); jsSR("end", null); }
            pendingListenLang = null;
        } else if (code == REQ_PERM_WEBMIC) {
            if (webPerm != null) {
                if (ok) webPerm.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                else webPerm.deny();
            }
            webPerm = null;
        } else if (code == REQ_PERM_NOTIFY) {
            if (ok && pendingNotify != null) showNotification(pendingNotify[0], pendingNotify[1]);
            pendingNotify = null;
        } else if (code == REQ_PERM_STORAGE) {
            if (ok && pendingSave != null) saveFileNow(pendingSave[0], pendingSave[1], pendingSave[2]);
            else if (pendingSave != null) toast("Storage permission is needed to save files");
            pendingSave = null;
        }
    }

    /* ---------------- speech recognition ---------------- */

    private void jsSR(String fn, String arg) {
        if (web == null) return;
        String js = "window.__nuvraSR&&window.__nuvraSR." + fn + "(" + (arg == null ? "" : arg) + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    private void startListening(String lang) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            toast("Voice typing is not available on this phone");
            jsSR("error", "'service-not-allowed'");
            jsSR("end", null);
            return;
        }
        if (recognizer != null) { recognizer.destroy(); recognizer = null; }
        recognizer = SpeechRecognizer.createSpeechRecognizer(this);
        recognizer.setRecognitionListener(new RecognitionListener() {
            boolean ended = false;
            private void finish() { if (!ended) { ended = true; jsSR("end", null); } }
            @Override public void onReadyForSpeech(Bundle b) { }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float v) { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onEvent(int t, Bundle b) { }
            @Override public void onError(int error) {
                String code = (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) ? "no-speech"
                        : error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed"
                        : error == SpeechRecognizer.ERROR_CLIENT ? "aborted"
                        : error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ? "network" : "audio-capture";
                jsSR("error", JSONObject.quote(code));
                finish();
            }
            @Override public void onPartialResults(Bundle b) {
                ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (r != null && !r.isEmpty()) jsSR("result", JSONObject.quote(r.get(0)) + ",false");
            }
            @Override public void onResults(Bundle b) {
                ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (r != null && !r.isEmpty()) jsSR("result", JSONObject.quote(r.get(0)) + ",true");
                finish();
            }
        });
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        if (lang != null && !lang.isEmpty()) i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        recognizer.startListening(i);
    }

    /* ---------------- text to speech ---------------- */

    private void jsTTS(String fn, String id) {
        if (web == null) return;
        String js = "window.__nuvraTTS&&window.__nuvraTTS." + fn + "(" + JSONObject.quote(id) + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    private void speakNow(String id, String text, float rate, String lang) {
        if (tts == null || !ttsReady) { jsTTS("error", id); return; }
        try {
            if (lang != null && !lang.isEmpty()) tts.setLanguage(Locale.forLanguageTag(lang));
        } catch (Exception ignored) { }
        tts.setSpeechRate(rate <= 0 ? 1f : rate);
        String t = text.length() > 3900 ? text.substring(0, 3900) : text;
        tts.speak(t, TextToSpeech.QUEUE_ADD, null, id);
    }

    private void ensureTts(Runnable then) {
        if (tts != null && ttsReady) { then.run(); return; }
        if (tts == null) {
            tts = new TextToSpeech(this, status -> {
                ttsReady = status == TextToSpeech.SUCCESS;
                if (ttsReady) {
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String id) { }
                        @Override public void onDone(String id) { jsTTS("done", id); }
                        @Override public void onError(String id) { jsTTS("error", id); }
                        @Override public void onStop(String id, boolean interrupted) { jsTTS("done", id); }
                    });
                } else toast("Read aloud is not available on this phone");
                runOnUiThread(then);
            });
        } else {
            then.run();
        }
    }

    /* ---------------- save / print / notify ---------------- */

    private void saveFileNow(String name, String mime, String b64) {
        try {
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_");
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                v.put(MediaStore.Downloads.MIME_TYPE, mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Nuvra");
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) throw new Exception("no uri");
                try (OutputStream os = getContentResolver().openOutputStream(uri)) { os.write(bytes); }
            } else {
                File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Nuvra");
                if (!dir.exists()) dir.mkdirs();
                File f = new File(dir, safe);
                try (FileOutputStream os = new FileOutputStream(f)) { os.write(bytes); }
            }
            toast("Saved to Downloads/Nuvra: " + safe);
        } catch (Exception e) {
            toast("Could not save " + name);
        }
    }

    private void printNow(String title, String html) {
        printView = new WebView(this);
        printView.getSettings().setJavaScriptEnabled(false);
        printView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (pm == null) { toast("Printing is not available"); return; }
                String job = (title == null || title.isEmpty() ? "Nuvra" : title).replaceAll("[\\\\/:*?\"<>|]", "_");
                PrintDocumentAdapter ad = view.createPrintDocumentAdapter(job);
                pm.print(job, ad, new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            }
        });
        printView.loadDataWithBaseURL("https://" + HOST + "/", html, "text/html", "UTF-8", null);
    }

    private void showNotification(String title, String text) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel ch = new NotificationChannel("nuvra", "Nuvra", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("Scheduled tasks and finished answers");
        nm.createNotificationChannel(ch);
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        android.app.Notification n = new android.app.Notification.Builder(this, "nuvra")
                .setSmallIcon(R.drawable.ic_fg)
                .setContentTitle(title)
                .setContentText(text)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build();
        nm.notify((int) (System.currentTimeMillis() & 0xFFFFFFF), n);
    }

    /* ---------------- misc ---------------- */

    private void openExternal(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { toast("No app can open this link"); }
    }

    private void toast(String t) {
        runOnUiThread(() -> Toast.makeText(this, t, Toast.LENGTH_SHORT).show());
    }

    private void applyBars(boolean dark) {
        int color = dark ? 0xFF0F0F13 : 0xFFFBFBFC;
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
        web.setBackgroundColor(color);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(dark ? 0 : mask, mask);
            }
        } else {
            View d = getWindow().getDecorView();
            int f = d.getSystemUiVisibility();
            int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            d.setSystemUiVisibility(dark ? (f & ~light) : (f | light));
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.onAndroidBack&&window.onAndroidBack())?'yes':'no'", value -> {
            if (value == null || !value.contains("yes")) finish();
        });
    }

    @Override
    protected void onDestroy() {
        if (recognizer != null) recognizer.destroy();
        if (tts != null) tts.shutdown();
        if (web != null) web.destroy();
        super.onDestroy();
    }

    private class Bridge {
        @JavascriptInterface
        public void setBars(final boolean dark) { runOnUiThread(() -> applyBars(dark)); }

        @JavascriptInterface
        public void ready() { runOnUiThread(MainActivity.this::deliverShared); }

        @JavascriptInterface
        public void saveFile(final String name, final String mime, final String b64) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < 29 && !granted(Manifest.permission.WRITE_EXTERNAL_STORAGE)) {
                    pendingSave = new String[]{name, mime, b64};
                    requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_PERM_STORAGE);
                } else saveFileNow(name, mime, b64);
            });
        }

        @JavascriptInterface
        public void printHtml(final String title, final String html) { runOnUiThread(() -> printNow(title, html)); }

        @JavascriptInterface
        public void share(final String title, final String text) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_SUBJECT, title);
                i.putExtra(Intent.EXTRA_TEXT, text);
                try { startActivity(Intent.createChooser(i, "Share")); } catch (Exception ignored) { }
            });
        }

        @JavascriptInterface
        public void copy(final String text) {
            runOnUiThread(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Nuvra", text));
            });
        }

        @JavascriptInterface
        public void notify(final String title, final String text) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS)) {
                    pendingNotify = new String[]{title, text};
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_PERM_NOTIFY);
                } else showNotification(title, text);
            });
        }

        @JavascriptInterface
        public void listenStart(final String lang) {
            runOnUiThread(() -> {
                if (!granted(Manifest.permission.RECORD_AUDIO)) {
                    pendingListenLang = lang;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_PERM_MIC);
                } else startListening(lang);
            });
        }

        @JavascriptInterface
        public void listenStop() {
            runOnUiThread(() -> { if (recognizer != null) recognizer.stopListening(); });
        }

        @JavascriptInterface
        public void speak(final String id, final String text, final float rate, final String lang) {
            runOnUiThread(() -> ensureTts(() -> speakNow(id, text, rate, lang)));
        }

        @JavascriptInterface
        public void stopSpeak() {
            runOnUiThread(() -> { if (tts != null) tts.stop(); });
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            runOnUiThread(() -> { if (url != null && url.startsWith("https://")) openExternal(Uri.parse(url)); });
        }
    }
}
