package app.evenly;

import android.app.*;
import android.content.*;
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

  static void again(Context c) { if (choice(c).getBoolean("on", false)) c.startForegroundService(new Intent(c, StayService.class)); }

  // The small picture in the status bar. Someone may not want a heart there, so it is their choice. Kept here, because
  // notifications are also made when there is no screen.
  static int icon(Context c) {
    switch (c.getSharedPreferences("notice", Context.MODE_PRIVATE).getString("icon", "")) {
      case "dot": return R.drawable.ic_note_dot;
      case "bell": return R.drawable.ic_note_bell;
      case "chat": return R.drawable.ic_note_chat;
      default: return R.drawable.ic_note;
    }
  }

  static void icon(Context c, String name) {
    c.getSharedPreferences("notice", Context.MODE_PRIVATE).edit().putString("icon", name).apply();
    again(c);
  }

  /** The phone restarted or the app was updated: connect again if that was switched on. */
  public static class Restart extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
      if (Intent.ACTION_BOOT_COMPLETED.equals(i.getAction()) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) again(c);
    }
  }

  private static NotificationManager channels(Context c) {
    NotificationManager m = c.getSystemService(NotificationManager.class);
    m.createNotificationChannel(new NotificationChannel("stay", "Staying connected", NotificationManager.IMPORTANCE_LOW));
    m.createNotificationChannel(new NotificationChannel("people", "Matches and messages", NotificationManager.IMPORTANCE_DEFAULT));
    return m;
  }

  private static PendingIntent open(Context c) { return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE); }

  static void notice(Context c, String text) {
    channels(c).notify(text.hashCode(), new Notification.Builder(c, "people").setSmallIcon(icon(c)).setContentTitle("Evenly").setContentText(text).setContentIntent(open(c)).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).build());
  }

  @Override public int onStartCommand(Intent i, int flags, int id) {
    channels(this);
    Notification n = new Notification.Builder(this, "stay").setSmallIcon(icon(this)).setContentTitle("Connected to people nearby").setContentText("You’ll hear about matches and messages.").setContentIntent(open(this)).setOngoing(true).build();
    if (android.os.Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(1, n);
    Core.get(this).staying(true);
    return START_STICKY;
  }

  @Override public void onDestroy() { Core.get(this).staying(false); super.onDestroy(); }
  @Override public IBinder onBind(Intent i) { return null; }
}
