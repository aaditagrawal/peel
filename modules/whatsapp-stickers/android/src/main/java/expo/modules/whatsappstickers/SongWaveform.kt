package expo.modules.whatsappstickers

import android.content.Context
import android.os.Handler
import android.os.Looper
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExperimentalAnalyzerModeFactory
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import java.nio.ByteBuffer
import kotlin.math.abs

// Compact adjacent peaks as the song grows. This keeps a fixed memory budget
// without relying on duration metadata (often inaccurate for VBR MP3s).
@UnstableApi
internal class SongPeaks : SongProcessor() {
  private val peaks = IntArray(6000)
  private var frames = 0L
  private var width = 1L

  override fun queueInput(inputBuffer: ByteBuffer) {
    val output = replaceOutputBuffer(inputBuffer.remaining())
    while (inputBuffer.hasRemaining()) {
      if (frames == width * peaks.size) {
        for (i in 0 until peaks.size / 2) peaks[i] = maxOf(peaks[2 * i], peaks[2 * i + 1])
        peaks.fill(0, peaks.size / 2)
        width *= 2
      }
      val bin = (frames / width).toInt()
      repeat(inputAudioFormat.channelCount) {
        val sample = inputBuffer.short
        output.putShort(sample)
        peaks[bin] = maxOf(peaks[bin], abs(sample.toInt()))
      }
      frames++
    }
    output.flip()
  }

  fun normalized(): List<Double> {
    val count = ((frames + width - 1) / width).toInt()
    val max = maxOf(1, peaks.max()).toDouble()
    val bins = minOf(count, 3000)
    return List(bins) { i ->
      var peak = 0
      for (j in i * count / bins until (i + 1) * count / bins) peak = maxOf(peak, peaks[j])
      peak / max
    }
  }
}

@androidx.annotation.OptIn(UnstableApi::class)
internal class SongWaveform {
  private val main = Handler(Looper.getMainLooper())
  private var currentId: Int? = null
  private var stop: (() -> Unit)? = null

  fun cancel(id: Int? = null) {
    main.post { if (id == null || id == currentId) stop?.invoke() }
  }

  fun read(context: Context, uri: String, id: Int, done: (Result<List<Double>>) -> Unit) {
    val source = songSource(context, uri)
    main.post {
      stop?.invoke()
      currentId = id
      fun finish(result: Result<List<Double>>) {
        if (currentId != id) return
        currentId = null
        stop = null
        done(result)
      }
      try {
        val peaks = SongPeaks()
        val song = EditedMediaItem.Builder(MediaItem.fromUri(source)).setRemoveVideo(true)
          .setEffects(Effects(listOf(peaks), emptyList())).build()
        val analyzer = ExperimentalAnalyzerModeFactory.buildAnalyzer(context)
        analyzer.addListener(object : Transformer.Listener {
          override fun onCompleted(composition: Composition, exportResult: ExportResult) {
            finish(Result.success(peaks.normalized()))
          }
          override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
            finish(Result.failure(exportException))
          }
        })
        stop = {
          finish(Result.failure(IllegalStateException("Waveform cancelled.")))
          runCatching { analyzer.cancel() }
        }
        analyzer.start(song, "") // Analyzer mode drops the output; no file is created.
      } catch (error: Exception) {
        finish(Result.failure(error))
      }
    }
  }
}
