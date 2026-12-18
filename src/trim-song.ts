import { requireOptionalNativeModule } from "expo-modules-core";
import type { DocumentPickerAsset } from "expo-document-picker";
import type { SoundMix } from "./sound-controls";

const bridge = requireOptionalNativeModule<{
  trimSound(
    uri: string,
    startMs: number,
    endMs: number,
    volume: number,
    fadeIn: boolean,
    fadeOut: boolean,
  ): Promise<string>;
  waveform(uri: string, id: number): Promise<number[]>;
  cancelWaveform(id: number): Promise<void>;
}>("WhatsAppStickers");

let request = 0;

export async function waveform(
  asset: DocumentPickerAsset,
  signal: AbortSignal,
): Promise<number[]> {
  if (signal.aborted) throw Error("Waveform cancelled.");
  if (!bridge?.waveform)
    throw Error("Install the latest Peel APK to read songs.");
  const id = ++request;
  const cancel = () => void bridge.cancelWaveform(id).catch(() => {});
  signal.addEventListener("abort", cancel);
  try {
    return await bridge.waveform(asset.uri, id);
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}

export async function trimSong(
  asset: DocumentPickerAsset,
  start: number,
  end: number,
  mix?: SoundMix,
) {
  if (!bridge?.trimSound)
    throw Error("Install the latest Peel APK to trim songs.");
  return bridge.trimSound(
    asset.uri,
    start,
    end,
    mix?.volume ?? 1,
    mix?.fadeIn ?? false,
    mix?.fadeOut ?? false,
  );
}
