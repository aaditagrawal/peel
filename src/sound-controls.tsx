import { useEffect, useEffectEvent } from "react";
import { Platform, Pressable, View } from "react-native";
import type { DocumentPickerAsset } from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { createVideoPlayer } from "expo-video";
import { AudioLines, Music2, Square, Trash2 } from "lucide-react-native";
import { fromByteArray } from "base64-js";
import { MAX_SOUND_BYTES, soundFormat } from "./sticker-sound";
import { trimSong } from "./trim-song";
import { face, Label } from "./studio-ui";
import { useTheme } from "./theme";
import type { Sticker } from "./library-store";

export type SoundMix = { volume: number; fadeIn: boolean; fadeOut: boolean };

export async function makeSound(
  asset: DocumentPickerAsset,
  start: number,
  end: number,
  total: number,
  mix?: SoundMix,
) {
  const { uri, file, size } = asset;
  if (
    (!mix || (mix.volume === 1 && !mix.fadeIn && !mix.fadeOut)) &&
    start === 0 &&
    end === total &&
    size !== undefined &&
    size <= MAX_SOUND_BYTES
  ) {
    const data = file
      ? fromByteArray(new Uint8Array(await file.arrayBuffer()))
      : await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
    try {
      soundFormat(data);
      return data;
    } catch {
      // Short songs and M4As with edit lists still need transcoding.
    }
  }
  const clip = await trimSong(asset, start, end, mix);
  soundFormat(clip);
  return clip;
}

export async function releaseSong({ uri, file }: DocumentPickerAsset) {
  if (file) URL.revokeObjectURL(uri);
  else if (
    FileSystem.cacheDirectory &&
    uri.startsWith(FileSystem.cacheDirectory)
  )
    await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}

export function SoundControls({
  sticker,
  disabled,
  playing,
  toggle,
  choose,
  remove,
  failed,
}: {
  sticker: Sticker;
  disabled: boolean;
  playing: boolean;
  toggle: () => void;
  choose: () => void;
  remove: () => void;
  failed: () => void;
}) {
  const { colors: C } = useTheme();
  const sound = sticker.sound;
  const ended = useEffectEvent(toggle);
  const onError = useEffectEvent(failed);
  useEffect(() => {
    if (!playing || !sound) return;
    const uri = `data:audio/${sound.startsWith("T2dnUw") ? "ogg" : "mp4"};base64,${sound}`;
    if (Platform.OS === "web") {
      const audio = new Audio(uri);
      audio.onended = () => ended();
      let active = true;
      void audio.play().catch(() => {
        if (active) onError();
      });
      return () => {
        active = false;
        audio.onended = null;
        audio.pause();
      };
    }
    const player = createVideoPlayer(uri);
    player.addListener("playToEnd", () => ended());
    player.addListener("statusChange", ({ status }) => {
      if (status === "error") onError();
    });
    player.play();
    return () => player.release();
  }, [playing, sound]);
  const action = {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  } as const;
  return (
    <View
      style={{
        width: "100%",
        flexDirection: "row",
        backgroundColor: C.surface,
        borderRadius: 8,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {sound && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${playing ? "Stop" : "Play"} sound for ${sticker.name}`}
          disabled={disabled}
          onPress={toggle}
          style={action}
        >
          {playing ? (
            <Square size={16} color={C.accent} fill={C.accent} />
          ) : (
            <AudioLines size={20} color={C.olive} />
          )}
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${sound ? "Replace" : "Add"} sound for ${sticker.name}`}
        disabled={disabled}
        onPress={choose}
        style={[action, { flexDirection: "row", gap: 6 }]}
      >
        <Music2 size={16} color={C.olive} />
        {!sound && (
          <Label
            style={{ fontFamily: face.bold, fontSize: 12, color: C.olive }}
          >
            Add sound
          </Label>
        )}
      </Pressable>
      {sound && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove sound for ${sticker.name}`}
          disabled={disabled}
          onPress={remove}
          style={action}
        >
          <Trash2 size={16} color={C.muted} />
        </Pressable>
      )}
    </View>
  );
}
