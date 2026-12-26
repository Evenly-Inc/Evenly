package app.evenly;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import org.json.JSONObject;

public class MainActivity extends Activity {
  private static final String PAGE = "file:///android_asset/ui/index.html";
  private WebView web;
  private Core core;
  private boolean ready;
  private static int restarts;
  private ValueCallback<Uri[]> picking;
  private String insets = "";

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    core = Core.get(this);
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false); s.setAllowContentAccess(true); s.setTextZoom(Math.round(100 * getResources().getConfiguration().fontScale));
    web.setBackgroundColor(getColor(R.color.ground));
    web.addJavascriptInterface(new Bridge(), "EvenlyNative");
    web.setWebViewClient(new WebViewClient() {
      // The page is part of the app. Anything else opens in the browser, never in here.
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (r.getUrl().toString().startsWith(PAGE)) return false;
        if ("https".equals(r.getUrl().getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception ignored) {}
        return true;
      }
      // Android may kill the drawing process to save memory. Start the screen again; the core keeps running.
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { ready = false; core.screen(null); if (restarts++ < 3) recreate(); else finish(); return true; }
      @Override public void onPageFinished(WebView v, String u) { ready = true; js(insets); }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (picking != null) picking.onReceiveValue(null);
        picking = cb;
        try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), 1); } catch (Exception e) { picking = null; return false; }
        return true;
      }
      @Override public boolean onConsoleMessage(ConsoleMessage m) { android.util.Log.i("EvenlyUI", m.message() + " @" + m.lineNumber()); return true; }
    });
    web.setOnApplyWindowInsetsListener((v, w) -> {
      if (Build.VERSION.SDK_INT >= 30) {
        Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()), k = w.getInsets(WindowInsets.Type.ime());
        float d = getResources().getDisplayMetrics().density; boolean edge = Build.VERSION.SDK_INT >= 35;
        if (edge) v.setPadding(0, 0, 0, k.bottom);
        insets = edge ? "insets(" + i.top / d + "," + (k.bottom > 0 ? 0 : i.bottom / d) + ")" : "insets(0,0)"; js(insets);
      }
      return edgeConsumed(w);
    });
    setContentView(web);
    core.screen(line -> js("fromCore(" + JSONObject.quote(line) + ")"));
    web.loadUrl(PAGE);
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
  }

  private WindowInsets edgeConsumed(WindowInsets w) { return Build.VERSION.SDK_INT >= 35 ? WindowInsets.CONSUMED : web.onApplyWindowInsets(w); }
  private void js(String code) { if (ready && !code.isEmpty()) web.evaluateJavascript(code, null); }
  private void back() { web.evaluateJavascript("window.goBack?goBack():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }
  @Override public void onBackPressed() { back(); }

  @Override protected void onActivityResult(int q, int r, Intent d) { if (picking != null) { picking.onReceiveValue(r == RESULT_OK && d != null && d.getData() != null ? new Uri[] { d.getData() } : null); picking = null; } }
  @Override protected void onStart() { super.onStart(); core.visible(true); StayService.again(this); }
  @Override protected void onStop() { super.onStop(); core.visible(false); }
  @Override protected void onDestroy() { core.screen(null); web.destroy(); super.onDestroy(); }

  private final class Bridge {
    @JavascriptInterface public void post(String s) { core.send(s); }
    @JavascriptInterface public void share(String t) { startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null)); }
    @JavascriptInterface public void stay(boolean on) {
      runOnUiThread(() -> { if (on && Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 0); StayService.set(MainActivity.this, on); });
    }
    @JavascriptInterface public void icon(String what, String name) { runOnUiThread(() -> StayService.icon(MainActivity.this, what.equals("match"), name)); }
    @JavascriptInterface public void notices() { startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName())); }
  }
}
