package expo.modules.whatsappstickers

import android.content.Context
import android.media.MediaMetadataRetriever
import android.util.Base64
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.TimeUnit

internal fun checkSongClip(context: Context, root: File) {
  // A 12-second 44.1 kHz WAV exercises decoding, resampling and the duration cap.
  val size = 12 * 44100 * 2
  val wav = ByteBuffer.allocate(44 + size).order(ByteOrder.LITTLE_ENDIAN)
  wav.put("RIFF".toByteArray()).putInt(size + 36).put("WAVEfmt ".toByteArray())
  wav.putInt(16).putShort(1).putShort(1).putInt(44100).putInt(88200).putShort(2).putShort(16)
  wav.put("data".toByteArray()).putInt(size)
  repeat(size / 2) { wav.putShort((8000 * kotlin.math.sin(it * 2 * Math.PI / 100)).toInt().toShort()) }
  val source = File(root, "song.wav").apply { writeBytes(wav.array()) }
  val results = ArrayBlockingQueue<Result<String>>(1)
  trimSound(context, source.toURI().toString(), 1500, 11500) { results.add(it) }
  val encoded = checkNotNull(results.poll(30, TimeUnit.SECONDS)) { "Song conversion timed out" }.getOrThrow()
  val bytes = Base64.decode(encoded, Base64.DEFAULT)
  check(bytes.size in 1..1_000_000)
  val boxes = String(bytes, Charsets.ISO_8859_1)
  check("mp4a" in boxes && "edts" !in boxes)
  val output = File(root, "clip.m4a").apply { writeBytes(bytes) }
  val retriever = MediaMetadataRetriever()
  try {
    retriever.setDataSource(output.absolutePath)
    val duration = requireNotNull(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)).toLong()
    check(duration in 9900L..10000L) { "Unexpected sound duration: $duration ms" }
  } finally { retriever.release() }
}
