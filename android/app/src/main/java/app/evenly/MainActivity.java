package app.evenly;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import org.json.JSONObject;

public class MainActivity extends Activity {
  private static final String PAGE = "file:///android_asset/ui/index.html";
  private WebView web;
  private FrameLayout frame;
  private String shared = "";
  private Core core;
  private boolean ready;
  private static final long[] restarts = new long[3]; // when the screen was started again, the oldest first
  private ValueCallback<Uri[]> picking;
  private String insets = "";
  private String saving; // the text of a backup, while someone chooses where to keep it

  // Not more than three times a minute, like on iPhone. A screen that stops now and then may always start again.
  private static boolean again() {
    long now = SystemClock.elapsedRealtime();
    if (restarts[0] != 0 && now - restarts[0] < 60_000) return false;
    restarts[0] = restarts[1]; restarts[1] = restarts[2]; restarts[2] = now;
    return true;
  }

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    core = Core.get(this); CameraFile.clear(this);
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false); s.setAllowContentAccess(true); textSize(getResources().getConfiguration());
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
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { ready = false; core.screen(null); if (again()) recreate(); else finish(); return true; }
      // Whatever the core said before the page was ready is lost, so ask for everything again. Otherwise the screen can stay empty.
      @Override public void onPageFinished(WebView v, String u) { ready = true; js(insets); core.send("{\"id\":0,\"cmd\":\"state\"}"); js(shared); shared = ""; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (picking != null) picking.onReceiveValue(null);
        picking = cb;
        if (p.isCaptureEnabled()) { // the camera app takes the photo, so Evenly itself needs no permission for the camera
          CameraFile.clear(MainActivity.this); Uri to = CameraFile.uri(MainActivity.this); int may = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
          Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, to).addFlags(may); i.setClipData(ClipData.newRawUri(null, to));
          try { startActivityForResult(i, 3); } catch (Exception e) { picking = null; cb.onReceiveValue(null); js("nocam()"); }
          return true;
        }
        // Photos, or any file when the page asks for one: a backup is a file of text.
        String[] types = p.getAcceptTypes(); boolean photo = types != null && types.length > 0 && types[0] != null && types[0].startsWith("image/");
        try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(photo ? "image/*" : "*/*"), 1); } catch (Exception e) { picking = null; return false; }
        return true;
      }
      @Override public boolean onConsoleMessage(ConsoleMessage m) { android.util.Log.i("EvenlyUI", m.message() + " @" + m.lineNumber()); return true; }
    });
    // Room for the keyboard goes around the page. Padding on a WebView itself does nothing, and from Android 15 the system
    // no longer makes the window smaller.
    frame = new FrameLayout(this); frame.setBackgroundColor(getColor(R.color.ground)); frame.addView(web);
    frame.setOnApplyWindowInsetsListener((v, w) -> {
      if (Build.VERSION.SDK_INT >= 30) {
        Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()), k = w.getInsets(WindowInsets.Type.ime());
        float d = getResources().getDisplayMetrics().density; boolean edge = Build.VERSION.SDK_INT >= 35;
        if (edge) v.setPadding(0, 0, 0, k.bottom);
        insets = edge ? "insets(" + i.top / d + "," + (k.bottom > 0 ? 0 : i.bottom / d) + ")" : "insets(0,0)"; js(insets);
      }
      return edgeConsumed(w);
    });
    setContentView(frame); take(getIntent());
    core.screen(line -> js("fromCore(" + JSONObject.quote(line) + ")"));
    web.loadUrl(PAGE);
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
  }

  // Someone changed the size of the text while the app was open. The page stays where it is.
  @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); textSize(c); }
  private void textSize(Configuration c) { web.getSettings().setTextZoom(Math.round(100 * c.fontScale)); }

  private WindowInsets edgeConsumed(WindowInsets w) { return Build.VERSION.SDK_INT >= 35 ? WindowInsets.CONSUMED : frame.onApplyWindowInsets(w); }

  // Someone chose Evenly in the share menu of another app, for a message with an invitation.
  private void take(Intent i) {
    if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return;
    CharSequence t = i.getCharSequenceExtra(Intent.EXTRA_TEXT); i.setAction(Intent.ACTION_MAIN); if (t == null) return;
    shared = "shared(" + JSONObject.quote(t.toString().substring(0, Math.min(t.length(), 20000))) + ")"; if (ready) { js(shared); shared = ""; }
  }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); take(i); }
  private void js(String code) { if (ready && !code.isEmpty()) web.evaluateJavascript(code, null); }
  private void back() { web.evaluateJavascript("window.goBack?goBack():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }
  @Override public void onBackPressed() { back(); }

  @Override protected void onActivityResult(int q, int r, Intent d) {
    if (q == 2) { // a storage app in the cloud can be slow, so not while the screen waits for it
      String text = saving; saving = null; Uri to = r == RESULT_OK && d != null ? d.getData() : null;
      new Thread(() -> { boolean ok = to != null && write(to, text); runOnUiThread(() -> { if (!isDestroyed()) js("saved(" + ok + ")"); }); }).start(); return;
    }
    if (q == 3) {
      boolean ok = r == RESULT_OK && picking != null && CameraFile.file(this).length() > 0; if (!ok) CameraFile.clear(this);
      if (picking != null) { picking.onReceiveValue(ok ? new Uri[] { CameraFile.uri(this) } : null); picking = null; } return;
    }
    if (picking != null) { picking.onReceiveValue(r == RESULT_OK && d != null && d.getData() != null ? new Uri[] { d.getData() } : null); picking = null; }
  }

  // Puts a backup where someone chose. Only true when all of it is there: a storage app can still fail when the file closes.
  // "wt" empties an older file first. Otherwise its end can stay behind the new text, and then it does not open any more.
  private boolean write(Uri to, String text) {
    try {
      if (text != null) { try (java.io.OutputStream o = getContentResolver().openOutputStream(to, "wt")) { o.write(text.getBytes(java.nio.charset.StandardCharsets.UTF_8)); } return true; }
    } catch (Exception ignored) {}
    // An empty file with the name of a backup would only mislead. Anything else stays: it can be an older backup that is still good.
    boolean empty = false; try (java.io.InputStream i = getContentResolver().openInputStream(to)) { empty = i.read() < 0; } catch (Exception ignored) {}
    if (empty) try { android.provider.DocumentsContract.deleteDocument(getContentResolver(), to); } catch (Exception ignored) {}
    return false;
  }
  @Override public void onRequestPermissionsResult(int q, String[] p, int[] r) { core.send("{\"id\":0,\"cmd\":\"state\"}"); }
  @Override protected void onStart() { super.onStart(); core.visible(true); StayService.seen(this); StayService.again(this); }
  @Override protected void onStop() { super.onStop(); core.visible(false); StayService.face(this); }
  @Override protected void onDestroy() { core.screen(null); frame.removeAllViews(); web.destroy(); super.onDestroy(); }

  private final class Bridge {
    @JavascriptInterface public void post(String s) { core.send(s); }
    @JavascriptInterface public String paste() {
      ClipData c = getSystemService(ClipboardManager.class).getPrimaryClip(); CharSequence t = c == null || c.getItemCount() == 0 ? null : c.getItemAt(0).getText(); return t == null ? "" : t.toString();
    }
    // A backup: Android asks where to keep the file, on the phone or in a storage app.
    @JavascriptInterface public void save(String name, String text) {
      runOnUiThread(() -> { saving = text; try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/plain").putExtra(Intent.EXTRA_TITLE, name), 2); } catch (Exception e) { saving = null; js("saved(false)"); } });
    }
    // The page has read the photo from the camera, so the file can go.
    @JavascriptInterface public void picked() { CameraFile.clear(MainActivity.this); }
    // While a photo that opens once is on the screen, screenshots and screen recordings come out black.
    @JavascriptInterface public void secure(boolean on) {
      runOnUiThread(() -> { if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE); else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE); });
    }
    @JavascriptInterface public void share(String t) { startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null)); }
    @JavascriptInterface public String version() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return ""; } }
    // From Android 17, reaching phones on the same Wi-Fi needs permission. True when there is nothing to ask.
    @JavascriptInterface public boolean near() { return Build.VERSION.SDK_INT < 37 || checkSelfPermission(Manifest.permission.ACCESS_LOCAL_NETWORK) == PackageManager.PERMISSION_GRANTED; }
    @JavascriptInterface public void askNear() { runOnUiThread(() -> requestPermissions(new String[] { Manifest.permission.ACCESS_LOCAL_NETWORK }, 0)); }
    @JavascriptInterface public void stay(boolean on) {
      runOnUiThread(() -> { if (on && Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 0); StayService.set(MainActivity.this, on); });
    }
    @JavascriptInterface public void icon(String what, String name) { runOnUiThread(() -> StayService.icon(MainActivity.this, what.equals("match"), name)); }
    @JavascriptInterface public void plain(boolean on) { StayService.plain(MainActivity.this, on); }
    @JavascriptInterface public void hideLine() { startActivity(StayService.hide(MainActivity.this)); }
    @JavascriptInterface public void notices() { startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName())); }
  }
}
