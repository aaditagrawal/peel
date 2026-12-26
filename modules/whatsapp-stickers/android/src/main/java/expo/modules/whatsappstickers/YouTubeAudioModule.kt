package expo.modules.whatsappstickers

import android.net.Uri
import com.chaquo.python.Python
import com.chaquo.python.android.AndroidPlatform
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class YouTubeAudioModule : Module() {
  private val worker = Executors.newSingleThreadExecutor()
  private var cancelled = AtomicBoolean()

  override fun definition() = ModuleDefinition {
    Name("PeelYouTube")
    AsyncFunction("cancel") { cancelled.set(true) }
    OnDestroy {
      cancelled.set(true)
      worker.shutdown()
    }
    AsyncFunction("download") { id: String, promise: Promise ->
      val context = appContext.reactContext?.applicationContext ?: error("App is not ready.")
      cancelled.set(true)
      val flag = AtomicBoolean()
      cancelled = flag
      worker.execute {
        var temporary: File? = null
        try {
          check(!flag.get())
          val folder = File(context.cacheDir, "youtube").apply { mkdirs() }
          if (!Python.isStarted()) {
            folder.listFiles()?.forEach { it.delete() }
            Python.start(AndroidPlatform(context))
          }
          // yt-dlp renames paths ending in .part when it finishes.
          val file = File.createTempFile("song-", ".tmp", folder)
          temporary = file
          val result = Python.getInstance().getModule("peel_audio")
            .callAttr("download", id, file.path, context.applicationInfo.nativeLibraryDir, flag).asList()
          val ext = result[0].toString()
          check(!flag.get() && ext in listOf("m4a", "webm"))
          val audio = File(folder, "${file.nameWithoutExtension}.$ext")
          check(file.renameTo(audio))
          promise.resolve(mapOf("uri" to Uri.fromFile(audio).toString(), "size" to audio.length(),
            "mimeType" to if (ext == "m4a") "audio/mp4" else "audio/webm",
            "name" to result[1].toString(), "artist" to result[2].toString()))
        } catch (e: Exception) {
          promise.reject("ERR_YOUTUBE", "Could not load this video. Try another public video or choose a file.", e)
        } finally {
          temporary?.delete()
        }
      }
    }
  }
}
