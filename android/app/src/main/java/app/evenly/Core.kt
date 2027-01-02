package app.evenly

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.launch
import org.json.JSONObject
import to.holepunch.bare.kit.Ipc
import to.holepunch.bare.kit.Worklet

/** Runs the shared JavaScript core on its own thread. One per process, shared by screen and service. */
class Core private constructor(private val app: Context) {
  fun interface Listener { fun line(json: String) }

  private val worklet = Worklet(app)
  private val ipc: Ipc
  private val main = Handler(Looper.getMainLooper())
  private val work = CoroutineScope(SupervisorJob() + Dispatchers.Default)
  private val queue = Channel<ByteArray>(Channel.UNLIMITED)
  private var screen: Listener? = null
  private var visible = false; private var staying = false; private var asleep = false

  init {
    worklet.start("/app.bundle", app.assets.open("app.bundle").use { it.readBytes() })
    ipc = Ipc(worklet)
    work.launch { read() }
    work.launch { for (b in queue) ipc.write(b) } // one at a time, so the order stays the same
    send(JSONObject().put("cmd", "init").put("dir", "${app.filesDir}/evenly").toString())
  }

  fun screen(l: Listener?) { screen = l }

  fun visible(on: Boolean) { visible = on; power() }
  fun staying(on: Boolean) { staying = on; power() }
  // Freeze only once the core says it has left the network properly, or after 15 seconds.
  private var frozen = false
  private val freeze = Runnable { if (asleep && !frozen) { frozen = true; worklet.suspend() } }
  // Staying connected while nobody looks: a few connections are enough, and that saves battery.
  private var calm = false
  private fun power() {
    val quiet = !visible && staying
    if (quiet != calm) { calm = quiet; send("{\"cmd\":\"calm\",\"on\":$quiet}") }
    val sleep = !visible && !staying
    if (sleep == asleep) return
    asleep = sleep
    main.removeCallbacks(freeze)
    if (sleep) { send("{\"cmd\":\"sleep\"}"); main.postDelayed(freeze, 15000) }
    else { if (frozen) { frozen = false; worklet.resume() }; send("{\"cmd\":\"wake\"}") }
  }

  fun send(line: String) { queue.trySend((line + "\n").toByteArray()) }

  private suspend fun read() {
    val rest = ByteArrayOutputStream()
    ipc.data.collect { b ->
      var from = 0
      for (i in b.indices) if (b[i] == '\n'.code.toByte()) {
        rest.write(b, from, i - from); from = i + 1
        val line = rest.toByteArray().decodeToString(); rest.reset()
        main.post { deliver(line) }
      }
      rest.write(b, from, b.size - from)
    }
  }

  private fun deliver(line: String) {
    if (line.startsWith("{\"ev\":\"asleep\"")) { main.removeCallbacks(freeze); freeze.run(); return }
    screen?.line(line)
    if (line.startsWith("{\"ev\":\"note\"") && !visible) try {
      val d = JSONObject(line).getJSONObject("data"); val n = d.optString("name"); val kind = d.optString("kind")
      val to = when (kind) { "hello", "answered", "glance" -> "matches"; "message", "photo", "reacted" -> "people"; else -> "friends" }
      val t = when (kind) {
        "hello" -> "$n wrote to you first"
        "answered" -> "$n answered you"
        "glance" -> "You and $n like each other"
        "message" -> "$n wrote to you"
        "photo" -> "$n sent you a photo"
        "reacted" -> "$n reacted ${d.optString("e")} to your message"
        "knock" -> "$n used your code. Is it who you think?"
        "intro" -> "$n wants you to meet ${d.optString("other")}"
        "friend" -> "You and $n are friends now"
        "in" -> "You’re in"
        else -> null
      }
      if (t != null) StayService.notice(app, to, t)
    } catch (_: Exception) {}
    else if (line.startsWith("{\"ev\":\"error\"")) Log.e("Evenly", line)
  }

  companion object {
    private var one: Core? = null
    @JvmStatic @Synchronized fun get(c: Context): Core = one ?: Core(c.applicationContext).also { one = it }
  }
}
