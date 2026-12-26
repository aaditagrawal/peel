import { useEffect, useRef, useState, useEffectEvent } from "react";
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useEventListener } from "expo";
import { useVideoPlayer, VideoView, type VideoPlayer } from "expo-video";
import { Check, Minus, Play, Plus, Square, X } from "lucide-react-native";
import { Art, Button, face, IconButton, Label, styles } from "./studio-ui";
import { useTheme } from "./theme";
import { makeSound } from "./sound-controls";
import type { Sticker } from "./library";
import type { Song } from "./youtube-audio";
import { SongTimeline, clock } from "./song-timeline";

function setPlayerVolume(player: VideoPlayer, volume: number) {
  player.volume = volume;
}

function playFrom(player: VideoPlayer, start: number, volume: number) {
  setPlayerVolume(player, volume);
  player.currentTime = start / 1000;
  player.play();
}

export function SongEditor({
  asset,
  sticker,
  close,
}: {
  asset: Song;
  sticker: Sticker;
  close: (sound?: string) => void;
}) {
  const { colors: C } = useTheme();
  const s = styles(C);
  const [total, setTotal] = useState(0);
  const [start, setStart] = useState(0);
  const [length, setLength] = useState(5000);
  const [position] = useState(() => new Animated.Value(0));
  const [playing, setPlaying] = useState(false);
  const lastVolume = useRef(1);
  const [cycle, setCycle] = useState(0);
  const [loop, setLoop] = useState(false);
  const [volume, setVolume] = useState(100);
  const [fadeIn, setFadeIn] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const player = useVideoPlayer(asset.uri);
  const duration = Math.min(length, total);
  const end = start + duration;
  const limit = Math.min(total, 10000);
  function ready(seconds: number) {
    if (Number.isFinite(seconds) && seconds > 0)
      setTotal(Math.round(seconds * 1000));
  }
  useEventListener(player, "statusChange", ({ status }) => {
    if (status === "error")
      setError(
        "Can't read this song. Try an unprotected MP3, WAV or M4A file.",
      );
    else ready(player.duration);
  });
  useEventListener(player, "sourceLoad", ({ duration }) => ready(duration));
  function stop() {
    player.pause();
    setPlaying(false);
  }
  function preview() {
    lastVolume.current = fadeIn ? 0 : volume / 100;
    playFrom(player, start, lastVolume.current);
    position.setValue(start);
    setPlaying(true);
    setCycle((c) => c + 1);
  }
  function finish() {
    if (loop) preview();
    else stop();
  }
  useEventListener(player, "playToEnd", () => {
    if (playing) finish();
  });
  const tick = useEffectEvent(() => {
    const time = Math.max(start, Math.round(player.currentTime * 1000));
    if (time >= end) return finish();
    const fade = Math.min(500, duration / 2);
    const gain = Math.min(
      1,
      fadeIn ? (time - start) / fade : 1,
      fadeOut ? (end - time) / fade : 1,
    );
    const level = (volume / 100) * gain;
    if (level !== lastVolume.current) {
      setPlayerVolume(player, level);
      lastVolume.current = level;
    }
    position.setValue(time);
  });
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => tick(), 30);
    return () => clearInterval(timer);
  }, [playing]);
  function change(next: number, ms: number) {
    if (saving) return;
    if (playing) stop();
    const len = Math.min(limit, Math.max(100, ms));
    setStart(Math.max(0, Math.min(total - len, next)));
    setLength(len);
  }
  function cancel() {
    if (!saving) {
      stop();
      close();
    }
  }
  async function save() {
    stop();
    setSaving(true);
    setError("");
    try {
      close(
        await makeSound(asset, start, end, total, {
          volume: volume / 100,
          fadeIn,
          fadeOut,
        }),
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not save this clip. Try another song.",
      );
      setSaving(false);
    }
  }
  function stepper(
    title: string,
    value: string,
    decrease: boolean,
    increase: boolean,
    adjust: (direction: number) => void,
  ) {
    function action(up: boolean) {
      const disabled = saving || !(up ? increase : decrease);
      const Icon = up ? Plus : Minus;
      return (
        <Pressable
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`${up ? "Increase" : "Decrease"} ${title.toLowerCase()}`}
          onPress={() => adjust(up ? 1 : -1)}
          style={{
            width: 36,
            height: 42,
            alignItems: "center",
            justifyContent: "center",
            opacity: disabled ? 0.3 : 1,
          }}
        >
          <Icon size={16} color={C.ink} />
        </Pressable>
      );
    }
    return (
      <View style={{ flex: 1, gap: 4 }}>
        <Label style={{ fontSize: 12, fontFamily: face.bold }}>{title}</Label>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: C.soft,
            borderRadius: 12,
          }}
        >
          {action(false)}
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={{
              flex: 1,
              textAlign: "center",
              fontFamily: face.mono,
              fontSize: 13,
              color: C.ink,
            }}
          >
            {value}
          </Text>
          {action(true)}
        </View>
      </View>
    );
  }
  function chip(title: string, selected: boolean, press: () => void) {
    return (
      <Pressable
        key={title}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        disabled={saving}
        onPress={press}
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          minHeight: 40,
          backgroundColor: selected ? C.olive : C.soft,
          borderRadius: 20,
        }}
      >
        <Label
          style={{
            fontFamily: face.bold,
            color: selected ? C.inverse : C.olive,
            fontSize: 13,
          }}
        >
          {title}
        </Label>
      </Pressable>
    );
  }
  const row = { flexDirection: "row", gap: 8 } as const;
  return (
    <Modal transparent visible onRequestClose={cancel}>
      <View style={s.modalBackdrop}>
        <View style={[s.sheet, { maxHeight: "94%" }]}>
          <View
            style={[
              s.sheetHeader,
              { paddingVertical: 8, paddingHorizontal: 20 },
            ]}
          >
            <Text style={[s.sectionTitle, { fontSize: 22 }]}>Edit sound</Text>
            <IconButton label="Cancel sound edit" icon={X} onPress={cancel} />
          </View>
          <ScrollView contentContainerStyle={{ padding: 18, gap: 12 }}>
            {Platform.OS === "web" && (
              <VideoView
                player={player}
                nativeControls={false}
                style={{
                  width: 1,
                  height: 1,
                  position: "absolute",
                  opacity: 0,
                }}
              />
            )}
            <View
              style={[
                row,
                {
                  alignItems: "center",
                  backgroundColor: C.soft,
                  borderRadius: 16,
                  padding: 12,
                },
              ]}
            >
              <Art
                key={`${playing}-${cycle}`}
                sticker={sticker}
                size={76}
                playing={playing}
              />
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  numberOfLines={2}
                  style={{ color: C.ink, fontFamily: face.bold, fontSize: 15 }}
                >
                  {asset.name}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    color: C.muted,
                    fontFamily: face.medium,
                    fontSize: 12,
                  }}
                >
                  {asset.artist ||
                    (asset.videoId ? "YouTube" : "On this device")}
                </Text>
              </View>
              {asset.videoId && (
                <Image
                  source={{
                    uri: `https://i.ytimg.com/vi/${asset.videoId}/mqdefault.jpg`,
                  }}
                  style={{ width: 48, height: 48, borderRadius: 9 }}
                />
              )}
            </View>
            {!!total && (
              <>
                <SongTimeline
                  asset={asset}
                  start={start}
                  end={end}
                  total={total}
                  position={playing ? position : null}
                  change={change}
                />
                <View style={row}>
                  {stepper("Start", clock(start), start > 0, end < total, (d) =>
                    change(start + d * 100, duration),
                  )}
                  {stepper(
                    "Length",
                    `${(duration / 1000).toFixed(1)}s`,
                    duration > 100,
                    duration < limit,
                    (d) => change(start, duration + d * 100),
                  )}
                </View>
                <View style={row}>
                  {[1, 3, 5, 10]
                    .filter((n) => n * 1000 <= total)
                    .map((n) =>
                      chip(`${n}s`, duration === n * 1000, () =>
                        change(start, n * 1000),
                      ),
                    )}
                </View>
                <View style={[row, { alignItems: "flex-end" }]}>
                  {stepper(
                    "Volume",
                    `${volume}%`,
                    volume > 0,
                    volume < 100,
                    (d) => setVolume(volume + d * 10),
                  )}
                  <View style={{ flex: 1 }}>
                    {chip("Loop preview", loop, () => setLoop(!loop))}
                  </View>
                </View>
                <View style={row}>
                  {chip("Fade in", fadeIn, () => setFadeIn(!fadeIn))}
                  {chip("Fade out", fadeOut, () => setFadeOut(!fadeOut))}
                </View>
              </>
            )}
            {!total && !error && <Label>Opening song…</Label>}
            {!!error && (
              <Text
                accessibilityRole="alert"
                style={{ fontFamily: face.medium, color: C.ink }}
              >
                {error}
              </Text>
            )}
          </ScrollView>
          <View style={[s.sheetFooter, row, { padding: 18 }]}>
            <View style={{ flex: 1 }}>
              <Button
                secondary
                title={playing ? "Stop" : "Preview"}
                icon={playing ? Square : Play}
                disabled={!total || saving}
                onPress={playing ? stop : preview}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title={saving ? "Saving…" : "Use clip"}
                icon={Check}
                disabled={!total || saving}
                onPress={save}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
