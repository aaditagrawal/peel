import { fetch } from "expo/fetch";
import { File as CacheFile, Paths } from "expo-file-system";
import type { DocumentPickerAsset } from "expo-document-picker";
import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo-modules-core";

export type Song = DocumentPickerAsset & { artist?: string; videoId?: string };

async function videoDetails(id: string, signal: AbortSignal) {
  try {
    const response = await fetch(
      `https://www.youtube.com/oembed?url=https://youtu.be/${id}&format=json`,
      { signal },
    );
    if (response.ok) {
      const info = await response.json();
      return { name: String(info.title), artist: String(info.author_name) };
    }
  } catch {
    // Missing cover information shouldn't prevent editing the audio.
  }
  return { name: "YouTube audio" };
}

export async function youtubeAudio(
  server: string,
  id: string,
  signal: AbortSignal,
): Promise<Song> {
  if (Platform.OS === "android") {
    const bridge = requireOptionalNativeModule<{
      download(id: string): Promise<Song>;
      cancel(): Promise<void>;
    }>("PeelYouTube");
    if (!bridge)
      throw Error("Install the latest Peel APK to import YouTube audio.");
    const cancel = () => void bridge.cancel();
    signal.addEventListener("abort", cancel);
    try {
      return {
        ...(await bridge.download(id)),
        videoId: id,
        lastModified: Date.now(),
      };
    } finally {
      signal.removeEventListener("abort", cancel);
    }
  }
  const details = videoDetails(id, signal);
  const response = await fetch(`${server}/youtube/${id}`, {
    method: "POST",
    headers: { "X-Peel-Import": "audio" },
    signal,
  });
  if (!response.ok) {
    const info = await response.json().catch(() => null);
    throw Error(info?.error || "This converter couldn't import YouTube audio.");
  }
  const mimeType = response.headers.get("content-type");
  const size = Number(response.headers.get("content-length"));
  if (
    !response.body ||
    !size ||
    size > 30 * 1024 * 1024 ||
    (mimeType !== "audio/mp4" && mimeType !== "audio/webm")
  ) {
    await response.body?.cancel();
    throw Error("The converter didn't return a supported audio file.");
  }
  const extension = mimeType === "audio/mp4" ? "m4a" : "webm";
  const metadata = {
    ...(await details),
    videoId: id,
    size,
    mimeType,
    lastModified: Date.now(),
  };
  if (Platform.OS === "web") {
    const file = new File([await response.blob()], `${id}.${extension}`, {
      type: mimeType,
    });
    return { ...metadata, uri: URL.createObjectURL(file), file };
  }
  const file = new CacheFile(
    Paths.cache,
    `peel-song-${Date.now()}.${extension}`,
  );
  try {
    file.create();
    await response.body.pipeTo(file.writableStream(), { signal });
    if (file.size !== size)
      throw Error("The download was interrupted. Try again.");
    return { ...metadata, uri: file.uri };
  } catch (error) {
    if (file.exists) file.delete();
    throw error;
  }
}
