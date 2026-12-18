import { fromByteArray } from "base64-js";
import type { DocumentPickerAsset } from "expo-document-picker";
import type { SoundMix } from "./sound-controls";

export async function waveform(
  asset: DocumentPickerAsset,
  signal: AbortSignal,
): Promise<number[]> {
  if (!asset.file) throw Error("Choose a song from your device.");
  const { Input, ALL_FORMATS, BlobSource, AudioSampleSink } =
    await import("mediabunny");
  signal.throwIfAborted();
  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(asset.file),
  });
  const cancel = () => input.dispose();
  signal.addEventListener("abort", cancel);
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw Error("No audio track.");
    const duration = await track.computeDuration();
    if (!(duration > 0)) throw Error("Unknown song length.");
    const peaks = new Float32Array(3000);
    let pcm = new Float32Array(0);
    for await (const sample of new AudioSampleSink(track).samples()) {
      try {
        signal.throwIfAborted();
        const { numberOfFrames, numberOfChannels, timestamp, sampleRate } =
          sample;
        const length = numberOfFrames * numberOfChannels;
        if (pcm.length < length) pcm = new Float32Array(length);
        sample.copyTo(pcm, { format: "f32", planeIndex: 0 });
        for (let frame = 0; frame < numberOfFrames; frame++) {
          const bin = Math.floor(
            ((timestamp + frame / sampleRate) * peaks.length) / duration,
          );
          if (bin < 0 || bin >= peaks.length) continue;
          for (let c = 0; c < numberOfChannels; c++) {
            const value = Math.abs(pcm[frame * numberOfChannels + c]);
            if (value > peaks[bin] && Number.isFinite(value))
              peaks[bin] = value;
          }
        }
      } finally {
        sample.close();
      }
    }
    const max = Math.max(...peaks) || 1;
    return Array.from(peaks, (value) => value / max);
  } finally {
    signal.removeEventListener("abort", cancel);
    input.dispose();
  }
}

export async function trimSong(
  asset: DocumentPickerAsset,
  start: number,
  end: number,
  mix?: SoundMix,
) {
  if (!asset.file) throw Error("Choose a song from your device.");
  const {
    AudioSample,
    Input,
    ALL_FORMATS,
    BlobSource,
    Output,
    BufferTarget,
    OggOutputFormat,
    Conversion,
    Quality,
  } = await import("mediabunny");
  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(asset.file),
  });
  try {
    const output = new Output({
      format: new OggOutputFormat(),
      target: new BufferTarget(),
    });
    const stop = Math.min(end, start + 9980);
    const duration = (stop - start) / 1000;
    const fade = Math.min(0.5, duration / 2);
    const volume = Math.max(0, Math.min(1, mix?.volume ?? 1));
    const job = await Conversion.init({
      input,
      output,
      tags: {},
      video: { discard: true },
      // WebCodecs flushes a final 20 ms Opus packet. Reserve room for it at
      // WhatsApp's ten-second boundary, including when the clip starts mid-song.
      trim: { start: start / 1000, end: stop / 1000 },
      audio: {
        codec: "opus",
        numberOfChannels: 1,
        sampleRate: 48000,
        quality: new Quality({ bitrate: 64000 }),
        forceTranscode: true,
        process:
          mix &&
          ((sample) => {
            // Conversion has already trimmed, rebased and downmixed to mono.
            const { timestamp, sampleRate, numberOfFrames } = sample;
            const data = new Float32Array(numberOfFrames);
            sample.copyTo(data, { format: "f32", planeIndex: 0 });
            for (let i = 0; i < data.length; i++) {
              const t = timestamp + i / sampleRate;
              const gain = Math.min(
                1,
                mix.fadeIn ? t / fade : 1,
                mix.fadeOut ? (duration - t) / fade : 1,
              );
              data[i] *= volume * Math.max(0, gain);
            }
            return new AudioSample({
              data,
              format: "f32",
              timestamp,
              sampleRate,
              numberOfChannels: 1,
            });
          }),
      },
    });
    if (!job.isValid)
      throw Error(
        "This browser cannot convert that song. Try Chrome or the Android app.",
      );
    await job.execute();
    return fromByteArray(new Uint8Array(output.target.buffer!));
  } finally {
    input.dispose();
  }
}
