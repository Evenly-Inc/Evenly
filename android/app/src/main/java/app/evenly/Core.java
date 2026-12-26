package app.evenly;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import org.json.JSONObject;
import to.holepunch.bare.kit.IPC;
import to.holepunch.bare.kit.Worklet;

/** Runs the shared JavaScript core on its own thread. One per process, shared by screen and service. */
final class Core {
  interface Listener { void line(String json); }

  private static Core one;
  static synchronized Core get(Context c) { if (one == null) one = new Core(c.getApplicationContext()); return one; }

  private final Worklet worklet;
  private final IPC ipc;
  private final Handler main = new Handler(Looper.getMainLooper());
  private final ByteArrayOutputStream rest = new ByteArrayOutputStream();
  private final ArrayDeque<ByteBuffer> queue = new ArrayDeque<>();
  private Listener screen;
  private final Context app;
  private boolean visible, staying, asleep;

  private Core(Context c) {
    app = c;
    worklet = new Worklet(null);
    try { worklet.start("/app.bundle", c.getAssets().open("app.bundle"), null); } catch (Exception e) { throw new RuntimeException(e); }
    ipc = new IPC(worklet);
    ipc.readable(this::read);
    try { send(new JSONObject().put("cmd", "init").put("dir", c.getFilesDir() + "/evenly").toString()); } catch (Exception e) { throw new RuntimeException(e); }
  }

  void screen(Listener l) { screen = l; }

  void visible(boolean on) { visible = on; power(); }
  void staying(boolean on) { staying = on; power(); }
  // Freeze only once the core says it has left the network properly, or after 15 seconds.
  private boolean frozen;
  private final Runnable freeze = this::freezeNow;
  private void freezeNow() { if (asleep && !frozen) { frozen = true; worklet.suspend(); } }
  private void power() {
    boolean sleep = !visible && !staying;
    if (sleep == asleep) return;
    asleep = sleep;
    if (sleep) { send("{\"cmd\":\"sleep\"}"); main.removeCallbacks(freeze); main.postDelayed(freeze, 15000); }
    else { main.removeCallbacks(freeze); if (frozen) { frozen = false; worklet.resume(); } send("{\"cmd\":\"wake\"}"); }
  }

  void send(String line) {
    byte[] b = (line + "\n").getBytes(StandardCharsets.UTF_8);
    ByteBuffer d = ByteBuffer.allocateDirect(b.length); d.put(b); d.flip();
    android.util.Log.i("EvenlyCore", "> " + line.substring(0, Math.min(70, line.length())));
    synchronized (queue) { queue.add(d); }
    flush();
  }

  private void flush() {
    synchronized (queue) {
      while (!queue.isEmpty()) {
        ByteBuffer d = queue.peek();
        int n = ipc.write(d.slice()); android.util.Log.i("EvenlyCore", "wrote " + n + " of " + d.remaining());
        if (n > 0) d.position(d.position() + n);
        if (d.hasRemaining()) { ipc.writable(this::flush); return; }
        queue.poll();
      }
      ipc.writable(null);
    }
  }

  private void read() {
    ByteBuffer d;
    while ((d = ipc.read()) != null) {
      byte[] b = new byte[d.remaining()]; d.get(b); android.util.Log.i("EvenlyCore", "read " + b.length);
      int from = 0;
      for (int i = 0; i < b.length; i++) if (b[i] == '\n') {
        rest.write(b, from, i - from); from = i + 1;
        String line = new String(rest.toByteArray(), StandardCharsets.UTF_8); rest.reset();
        main.post(() -> deliver(line));
      }
      rest.write(b, from, b.length - from);
      if (b.length == 0) return;
    }
  }

  private void deliver(String line) {
    android.util.Log.i("EvenlyCore", "< " + line.substring(0, Math.min(90, line.length())) + " screen=" + (screen != null));
    if (line.startsWith("{\"ev\":\"asleep\"")) { main.removeCallbacks(freeze); freeze.run(); return; }
    if (screen != null) screen.line(line);
    if (line.startsWith("{\"ev\":\"note\"") && !visible) try {
      JSONObject d = new JSONObject(line).getJSONObject("data"); String n = d.optString("name"), t = null;
      switch (d.optString("kind")) {
        case "hello": t = n + " wrote to you first"; break;
        case "answered": t = n + " answered you"; break;
        case "glance": t = "You and " + n + " like each other"; break;
        case "message": t = n + " wrote to you"; break;
        case "photo": t = n + " sent you a photo"; break;
        case "knock": t = n + " used your code. Is it who you think?"; break;
        case "intro": t = n + " wants you to meet " + d.optString("other"); break;
        case "friend": t = "You and " + n + " are friends now"; break;
        case "in": t = "You’re in"; break;
      }
      if (t != null) StayService.notice(app, t);
    } catch (Exception ignored) {}
    else if (line.startsWith("{\"ev\":\"error\"")) android.util.Log.e("Evenly", line);
  }
}
