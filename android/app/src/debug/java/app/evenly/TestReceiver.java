package app.evenly;

import android.content.*;
import android.util.Base64;

/** adb shell am broadcast -n app.evenly/.TestReceiver --es b64 BASE64_OF_A_JSON_LINE */
public class TestReceiver extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    // A notification as the app would make it, without touching the screen: --es notice "Mia wrote to you"
    String notice = i.getStringExtra("notice");
    if (notice != null) { StayService.notice(c, "people", notice); return; }
    Core core = Core.get(c);
    core.visible(!i.getBooleanExtra("hide", false));
    core.screen(line -> { for (int k = 0; k < line.length(); k += 3000) android.util.Log.i("EvenlyTest", line.substring(k, Math.min(line.length(), k + 3000))); });
    String icon = i.getStringExtra("icon");
    boolean match = i.getBooleanExtra("match", false);
    if (icon != null) { StayService.icon(c, match, icon); android.util.Log.i("EvenlyTest", String.format("icon 0x%08x", StayService.icon(c, match))); }
    String s = i.getStringExtra("b64");
    if (s != null) core.send(new String(Base64.decode(s, Base64.DEFAULT), java.nio.charset.StandardCharsets.UTF_8));
  }
}
