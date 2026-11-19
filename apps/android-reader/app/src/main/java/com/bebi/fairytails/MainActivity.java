package com.bebi.fairytails;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.OrientationEventListener;
import android.view.View;
import android.webkit.*;
import java.io.*;
import java.net.URLConnection;
import java.util.Collections;

/** Runs the bundled web UI at its production origin; story data remains online. */
public class MainActivity extends Activity {
    private static final String HOST = "fairy-tails-1.onrender.com";
    private WebView web;
    private OrientationEventListener rotationListener;
    private boolean inPlayer;
    private boolean waitingForRotation;
    private int physicalRotation = -1;
    private int entryRotation = -1;
    private int rotationCandidate = -1;
    private long candidateSince;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        rotationListener = new OrientationEventListener(this) {
            @Override public void onOrientationChanged(int angle) {
                if (angle == ORIENTATION_UNKNOWN) return;
                int nearest = ((angle + 45) / 90) % 4;
                int distance = Math.abs(angle - nearest * 90);
                distance = Math.min(distance, 360 - distance);
                // Ignore diagonal movement and require a stable physical turn.
                if (distance > 30) { rotationCandidate = -1; return; }
                if (nearest != rotationCandidate) {
                    rotationCandidate = nearest;
                    candidateSince = SystemClock.elapsedRealtime();
                    return;
                }
                if (SystemClock.elapsedRealtime() - candidateSince < 350) return;
                physicalRotation = nearest;
                if (!inPlayer || !waitingForRotation) return;
                if (entryRotation == -1) entryRotation = nearest;
                else if (nearest != entryRotation) {
                    waitingForRotation = false;
                    setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR);
                }
            }
        };
        web = new WebView(this);
        WebView.setWebContentsDebuggingEnabled(true);
        web.setBackgroundColor(0xfffff9ef);
        setContentView(web);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage message) {
                android.util.Log.d("FairyTailsWeb", message.message());
                return true;
            }
        });
        WebViewClient client = new WebViewClient() {
            @Override public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                // Also receives client-side route changes and Android Back navigation.
                updateOrientation(url);
            }
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                updateOrientation(url);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost())) return null;
                String path = uri.getPath();
                if (path == null || path.contains("..")) return missing();
                String asset = path.equals("/") || !path.substring(path.lastIndexOf('/') + 1).contains(".")
                    ? "index.html" : path.substring(1);
                String mime = URLConnection.guessContentTypeFromName(asset);
                if (asset.endsWith(".js")) mime = "application/javascript";
                if (asset.endsWith(".css")) mime = "text/css";
                if (asset.endsWith(".svg")) mime = "image/svg+xml";
                if (asset.endsWith(".wasm")) mime = "application/wasm";
                if (asset.endsWith(".ttf")) mime = "font/ttf";
                try {
                    return new WebResourceResponse(mime == null ? "application/octet-stream" : mime,
                        "UTF-8", getAssets().open("web/" + asset));
                } catch (IOException e) { return missing(); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && HOST.equals(uri.getHost())) return false;
                if ("https".equals(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) {}
                }
                return true;
            }
        };
        web.setWebViewClient(client);
        // Offline-shell requests also pass through the bundled asset resolver.
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                return client.shouldInterceptRequest(web, request);
            }
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl("https://" + HOST + "/");
        fullscreen();
    }
    private void updateOrientation(String url) {
        Uri uri = Uri.parse(url == null ? "" : url);
        String path = uri.getPath();
        boolean player = "https".equals(uri.getScheme()) && HOST.equals(uri.getHost())
            && path != null && path.startsWith("/player/");
        if (player == inPlayer) return;
        inPlayer = player;
        waitingForRotation = player;
        entryRotation = physicalRotation;
        // Start sideways even when the phone is held upright. Unlock on the
        // next physical turn, rather than snapping straight back to portrait.
        setRequestedOrientation(player ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
    }
    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
            Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }
    private void fullscreen() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) fullscreen();
    }
    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
    @Override protected void onPause() { rotationListener.disable(); web.onPause(); super.onPause(); }
    @Override protected void onResume() {
        super.onResume();
        web.onResume();
        if (rotationListener.canDetectOrientation()) rotationListener.enable();
    }
    @Override protected void onSaveInstanceState(Bundle state) { web.saveState(state); super.onSaveInstanceState(state); }
    @Override protected void onDestroy() { rotationListener.disable(); web.destroy(); super.onDestroy(); }
}
