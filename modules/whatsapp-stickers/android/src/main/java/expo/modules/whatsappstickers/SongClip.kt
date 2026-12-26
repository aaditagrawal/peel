package expo.modules.whatsappstickers

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.audio.AudioProcessor.AudioFormat
import androidx.media3.common.audio.AudioProcessor.UnhandledAudioFormatException
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.audio.SonicAudioProcessor
import androidx.media3.common.util.UnstableApi
import androidx.media3.muxer.BufferInfo
import androidx.media3.muxer.Muxer
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultMuxer
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import java.io.File
import java.nio.ByteBuffer

// AAC encoders can emit a negative priming sample. Keep whole frames inside the
// selection and start the track at zero so Media3 doesn't write an MP4 edit list.
@UnstableApi
private class ClipMuxerFactory(private val durationUs: Long) : Muxer.Factory by DefaultMuxer.Factory() {
  override fun create(path: String): Muxer {
    val output = DefaultMuxer.Factory().create(path)
    return object : Muxer by output {
      private var firstUs: Long? = null
      override fun writeSampleData(trackId: Int, byteBuffer: ByteBuffer, bufferInfo: BufferInfo) {
        val pts = bufferInfo.presentationTimeUs
        if (pts < 0) return
        val time = pts - (firstUs ?: pts.also { firstUs = it })
        if (time + 21_334 > durationUs) return // 1024 samples at 48 kHz
        output.writeSampleData(trackId, byteBuffer, BufferInfo(time, bufferInfo.size, bufferInfo.flags))
      }
    }
  }
}

internal fun songSource(context: Context, uri: String): Uri {
  val source = Uri.parse(uri)
  require(source.scheme == "file" && File(requireNotNull(source.path)).canonicalFile.startsWith(context.cacheDir.canonicalFile))
  return source
}

@UnstableApi
internal abstract class SongProcessor : BaseAudioProcessor() {
  override fun onConfigure(inputAudioFormat: AudioFormat): AudioFormat {
    if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT) throw UnhandledAudioFormatException(inputAudioFormat)
    return inputAudioFormat
  }
}

@UnstableApi
internal class ClipMix(durationMs: Int, volume: Double, private val fadeIn: Boolean, private val fadeOut: Boolean) : SongProcessor() {
  // Runs after the 48 kHz resampler. Count frames, not interleaved channel samples.
  private val frames = durationMs * 48
  private val fade = minOf(24_000, frames / 2)
  private val level = volume.coerceIn(0.0, 1.0)
  private var frame = 0

  override fun queueInput(inputBuffer: ByteBuffer) {
    val output = replaceOutputBuffer(inputBuffer.remaining())
    while (inputBuffer.hasRemaining()) {
      val ramp = when {
        fadeIn && frame < fade -> frame
        fadeOut && frames - frame < fade -> maxOf(0, frames - frame)
        else -> fade
      }
      repeat(inputAudioFormat.channelCount) {
        val sample = inputBuffer.short * level
        output.putShort((sample * ramp / fade).toInt().toShort())
      }
      frame++
    }
    output.flip()
  }
}

@androidx.annotation.OptIn(UnstableApi::class)
internal fun trimSound(
  context: Context, uri: String, startMs: Int, endMs: Int,
  volume: Double = 1.0, fadeIn: Boolean = false, fadeOut: Boolean = false,
  done: (Result<String>) -> Unit,
) {
  val source = songSource(context, uri)
  require(startMs >= 0 && endMs > startMs && endMs - startMs <= 10_000)
  val file = File.createTempFile("peel-clip-", ".m4a", context.cacheDir)
  fun finish(result: Result<String>) {
    file.delete()
    done(result)
  }
  Handler(Looper.getMainLooper()).post {
    try {
      val clipping = MediaItem.ClippingConfiguration.Builder()
        .setStartPositionMs(startMs.toLong()).setEndPositionMs(endMs.toLong()).build()
      val item = MediaItem.Builder().setUri(source).setClippingConfiguration(clipping).build()
      val resample = SonicAudioProcessor().apply { setOutputSampleRateHz(48_000) }
      val mix = ClipMix(endMs - startMs, volume, fadeIn, fadeOut)
      val clip = EditedMediaItem.Builder(item).setRemoveVideo(true)
        .setEffects(Effects(listOf(resample, mix), emptyList())).build()
      Transformer.Builder(context).setAudioMimeType(MimeTypes.AUDIO_AAC)
        .setMuxerFactory(ClipMuxerFactory((endMs - startMs) * 1000L))
        .addListener(object : Transformer.Listener {
          override fun onCompleted(composition: Composition, exportResult: ExportResult) {
            Thread {
              finish(runCatching {
                require(file.length() in 1L..1_000_000L)
                Base64.encodeToString(file.readBytes(), Base64.NO_WRAP)
              })
            }.start()
          }
          override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) {
            finish(Result.failure(exportException))
          }
        }).build().start(clip, file.absolutePath)
    } catch (error: Exception) {
      finish(Result.failure(error))
    }
  }
}
