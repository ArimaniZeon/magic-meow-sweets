package com.magicmeow.sweets;

import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private int lastCutoutTop = -1;
    private int lastCutoutRight = -1;
    private int lastCutoutBottom = -1;
    private int lastCutoutLeft = -1;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        enableImmersiveMode();
        attachDisplayCutoutListener();
    }

    @Override
    public void onResume() {
        super.onResume();
        enableImmersiveMode();
        pushCutoutInsetsToWebView();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            enableImmersiveMode();
            pushCutoutInsetsToWebView();
        }
    }

    private void enableImmersiveMode() {
        Window window = getWindow();
        if (window == null) {
            return;
        }

        WindowCompat.setDecorFitsSystemWindows(window, false);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }

        View decorView = window.getDecorView();
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decorView);
        if (controller != null) {
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
            controller.hide(WindowInsetsCompat.Type.systemBars());
        }
    }

    private void attachDisplayCutoutListener() {
        Window window = getWindow();
        if (window == null) {
            return;
        }

        View decorView = window.getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(decorView, (view, windowInsets) -> {
            Insets cutout = windowInsets.getInsets(WindowInsetsCompat.Type.displayCutout());
            float density = Math.max(1f, getResources().getDisplayMetrics().density);
            int top = Math.round(cutout.top / density);
            int right = Math.round(cutout.right / density);
            int bottom = Math.round(cutout.bottom / density);
            int left = Math.round(cutout.left / density);

            if (
                top != lastCutoutTop ||
                right != lastCutoutRight ||
                bottom != lastCutoutBottom ||
                left != lastCutoutLeft
            ) {
                lastCutoutTop = top;
                lastCutoutRight = right;
                lastCutoutBottom = bottom;
                lastCutoutLeft = left;
                pushCutoutInsetsToWebView();
            }

            return ViewCompat.onApplyWindowInsets(view, windowInsets);
        });
        ViewCompat.requestApplyInsets(decorView);
    }

    private void pushCutoutInsetsToWebView() {
        if (bridge == null) {
            return;
        }
        WebView webView = bridge.getWebView();
        if (webView == null) {
            return;
        }

        final int top = Math.max(0, lastCutoutTop);
        final int right = Math.max(0, lastCutoutRight);
        final int bottom = Math.max(0, lastCutoutBottom);
        final int left = Math.max(0, lastCutoutLeft);

        final String js =
            "(function(){" +
            "var r=document.documentElement;" +
            "if(!r)return;" +
            "r.style.setProperty('--android-safe-top','" + top + "px');" +
            "r.style.setProperty('--android-safe-right','" + right + "px');" +
            "r.style.setProperty('--android-safe-bottom','" + bottom + "px');" +
            "r.style.setProperty('--android-safe-left','" + left + "px');" +
            "window.dispatchEvent(new Event('safeareachange'));" +
            "})();";

        webView.post(() -> webView.evaluateJavascript(js, null));
    }
}
