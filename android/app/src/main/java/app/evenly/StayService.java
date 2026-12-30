package app.evenly;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.IBinder;

/** Optional: keeps this phone connected while the app is in the background. */
public class StayService extends Service {
  private static SharedPreferences choice(Context c) { return c.getSharedPreferences("stay", Context.MODE_PRIVATE); }

  // The choice is remembered, so it also holds after the phone restarts.
  static void set(Context c, boolean on) {
    choice(c).edit().putBoolean("on", on).apply();
    Intent i = new Intent(c, StayService.class);
    if (on) c.startForegroundService(i); else c.stopService(i);
  }

  // Only when it is not running yet. Starting it again puts the line of Android up as if it were new: it jumps to the top, and
  // comes back when someone swiped it away. That happened every time the app opened.
  private static boolean running;
  static void again(Context c) { if (!running && choice(c).getBoolean("on", false)) c.startForegroundService(new Intent(c, StayService.class)); }

  // The small picture in the status bar. Someone may not want a heart there, so it is their choice: one for matches, and
  // one for messages and the rest. Kept here, because notifications are also made when there is no screen.
  static int icon(Context c, boolean match) {
    switch (c.getSharedPreferences("notice", Context.MODE_PRIVATE).getString(match ? "match" : "message", "")) {
      case "dot": return R.drawable.ic_note_dot;
      case "bell": return R.drawable.ic_note_bell;
      case "chat": return R.drawable.ic_note_chat;
      default: return plain(c) ? R.drawable.ic_note_dot : R.drawable.ic_note;
    }
  }

  static void icon(Context c, boolean match, String name) {
    c.getSharedPreferences("notice", Context.MODE_PRIVATE).edit().putString(match ? "match" : "message", name).apply();
    again(c, c.getSystemService(NotificationManager.class));
  }

  // The line that says you are connected follows a new choice at once, unless someone swiped it away.
  private static void again(Context c, NotificationManager m) {
    if (running) for (android.service.notification.StatusBarNotification s : m.getActiveNotifications()) if (s.getId() == 1) m.notify(1, line(c));
  }

  /** The phone restarted or the app was updated: connect again if that was switched on. */
  public static class Restart extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
      if (Intent.ACTION_BOOT_COMPLETED.equals(i.getAction()) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) { face(c); again(c); } // the icon too: a version without a second one may have been in between
    }
  }

  private static NotificationManager channels(Context c) {
    NotificationManager m = c.getSystemService(NotificationManager.class);
    // "people" used to be for everything. It keeps its id, so what someone chose for it stays, and the newer ones start the same.
    m.createNotificationChannel(new NotificationChannel("people", "Messages", NotificationManager.IMPORTANCE_DEFAULT));
    like(m, "matches", "Matches and first messages"); like(m, "friends", "Friends and invitations");
    return m;
  }

  // Being connected is not news, so it gives no dot on the app's icon. Android does not let an app take the dot away from a
  // category that exists, so this one replaces "stay". Someone who switched "stay" off keeps it: that gives no dot either.
  private static String connected(NotificationManager m) {
    NotificationChannel old = m.getNotificationChannel("stay");
    if (old != null && old.getImportance() == NotificationManager.IMPORTANCE_NONE) return "stay";
    NotificationChannel n = new NotificationChannel("connected", "Staying connected", NotificationManager.IMPORTANCE_LOW);
    n.setShowBadge(false); m.createNotificationChannel(n);
    // Android refuses this while a running service still uses it. Then it goes the next time.
    if (old != null) try { m.deleteNotificationChannel("stay"); } catch (SecurityException ignored) {}
    return "connected";
  }

  /** The app is open and shows what is new itself, so the notifications about it can go, and the dot with them. */
  static void seen(Context c) {
    NotificationManager m = c.getSystemService(NotificationManager.class);
    for (android.service.notification.StatusBarNotification s : m.getActiveNotifications()) if (s.getId() != 1) m.cancel(s.getId());
  }

  private static void like(NotificationManager m, String id, String name) {
    if (m.getNotificationChannel(id) != null) return;
    NotificationChannel old = m.getNotificationChannel("people"), n = new NotificationChannel(id, name, old.getImportance());
    n.enableVibration(old.shouldVibrate()); n.setSound(old.getSound(), old.getAudioAttributes());
    m.createNotificationChannel(n);
  }

  private static PendingIntent open(Context c) { return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE); }

  // With the neutral look on, a notification does not say who or what: people near the phone can read along.
  static boolean plain(Context c) { return c.getSharedPreferences("notice", Context.MODE_PRIVATE).getBoolean("plain", false); }
  static void plain(Context c, boolean on) {
    if (on == plain(c)) return; // the page says it every time it opens, and that is no reason to touch the line
    c.getSharedPreferences("notice", Context.MODE_PRIVATE).edit().putBoolean("plain", on).apply();
    again(c, c.getSystemService(NotificationManager.class));
  }

  // The icon of the app follows the neutral look. Called when someone leaves the app: a start screen may move or drop an icon
  // that changes, and that should not happen while someone is busy here. First the new one on, so there is always one.
  static void face(Context c) {
    boolean plain = plain(c);
    // Only in this trial build: an earlier trial switched the screen itself off, and Android still remembers that.
    c.getPackageManager().setComponentEnabledSetting(new ComponentName(c, MainActivity.class), PackageManager.COMPONENT_ENABLED_STATE_DEFAULT, PackageManager.DONT_KILL_APP);
    face(c, plain ? ".Neutral" : ".Usual", true); face(c, plain ? ".Usual" : ".Neutral", false);
  }
  private static void face(Context c, String name, boolean on) {
    PackageManager p = c.getPackageManager(); ComponentName n = new ComponentName(c, "app.evenly" + name);
    int now = p.getComponentEnabledSetting(n); // the default is what the manifest says
    if (on == (now == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT ? name.equals(".Usual") : now == PackageManager.COMPONENT_ENABLED_STATE_ENABLED)) return;
    p.setComponentEnabledSetting(n, on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
  }

  static void notice(Context c, String channel, String text) {
    boolean plain = plain(c);
    channels(c).notify(text.hashCode(), new Notification.Builder(c, channel).setSmallIcon(icon(c, channel.equals("matches"))).setContentTitle(plain ? channel.equals("people") ? "New message" : "Something new" : "Evenly").setContentText(plain ? null : text).setContentIntent(open(c)).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).build());
  }

  // Android wants this line as long as the app stays connected in the background. It is no news, so it carries no time and
  // makes no sound.
  private static Notification line(Context c) {
    return new Notification.Builder(c, connected(channels(c))).setSmallIcon(icon(c, false)).setContentTitle("Staying connected").setContentText(plain(c) ? "So you hear what is new." : "So you hear about matches and messages.").setContentIntent(open(c)).setOngoing(true).setShowWhen(false).setOnlyAlertOnce(true).build();
  }

  /** The screen of Android where only this line can be switched off. The rest still comes in. */
  static Intent hide(Context c) {
    return new Intent(android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, c.getPackageName()).putExtra(android.provider.Settings.EXTRA_CHANNEL_ID, connected(channels(c)));
  }

  @Override public int onStartCommand(Intent i, int flags, int id) {
    Notification n = line(this); running = true;
    if (android.os.Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(1, n);
    Core.get(this).staying(true);
    return START_STICKY;
  }

  @Override public void onDestroy() { running = false; Core.get(this).staying(false); super.onDestroy(); }
  @Override public IBinder onBind(Intent i) { return null; }
}
