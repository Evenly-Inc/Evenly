package app.evenly;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;

/** Test-only round-trip probe; never included in release builds. */
public class CanaryUdpReceiver extends BroadcastReceiver {
  @Override public void onReceive(Context context, Intent intent) {
    PendingResult pending = goAsync();
    new Thread(() -> {
      try (DatagramSocket socket = new DatagramSocket()) {
        socket.setSoTimeout(5000);
        byte[] payload = "evenly-private-udp-probe".getBytes(StandardCharsets.UTF_8);
        socket.send(new DatagramPacket(payload, payload.length, InetAddress.getByName("10.0.2.2"), 48888));
        byte[] buf = new byte[128];
        DatagramPacket answer = new DatagramPacket(buf, buf.length);
        socket.receive(answer);
        String s = new String(answer.getData(), 0, answer.getLength(), StandardCharsets.UTF_8);
        if (!s.equals("evenly-private-udp-reply")) throw new Exception("unexpected reply: " + s);
        Log.i("EvenlyProbe", "UDP_ROUNDTRIP_OK from " + answer.getAddress() + ":" + answer.getPort());
      } catch (Exception e) { Log.e("EvenlyProbe", "UDP_ROUNDTRIP_FAIL " + e); }
      finally { pending.finish(); }
    }).start();
  }
}
