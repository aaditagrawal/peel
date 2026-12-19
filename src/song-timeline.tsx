import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  View,
  type GestureResponderEvent,
} from "react-native";
import { ZoomIn, ZoomOut } from "lucide-react-native";
import { face, Label } from "./studio-ui";
import { useTheme } from "./theme";
import { waveform } from "./trim-song";
import type { Song } from "./youtube-audio";

// Recent songs reuse the same asset. Don't retain files after eviction.
const waveforms = new WeakMap<Song, number[]>();

export function clock(ms: number) {
  const tenths = Math.round(ms / 100);
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, "0")}.${tenths % 10}`;
}

function clamp(value: number, max: number) {
  return Math.max(0, Math.min(max, value));
}

export function SongTimeline({
  asset,
  start,
  end,
  position,
  total,
  change,
}: {
  asset: Song;
  start: number;
  end: number;
  position: Animated.Value | null;
  total: number;
  change: (start: number, length: number) => void;
}) {
  const { colors: C } = useTheme();
  const [peaks, setPeaks] = useState<number[] | null>(
    () => waveforms.get(asset) ?? null,
  );
  const [span, setSpan] = useState(Math.min(total, 20000));
  const [anchor, setAnchor] = useState(0);
  const width = useRef(1);
  const length = end - start;
  const visible = Math.min(total, Math.max(span, length));
  const offset = clamp(
    Math.max(end - visible, Math.min(anchor, start)),
    total - visible,
  );
  const left = (start - offset) / visible;
  const right = (end - offset) / visible;
  const drag = useRef({
    edge: "",
    x: 0,
    start,
    end,
    offset,
    distance: 0,
    visible,
  });
  useEffect(() => {
    if (waveforms.has(asset)) return;
    const controller = new AbortController();
    waveform(asset, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        waveforms.set(asset, data);
        setPeaks(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPeaks([]);
      });
    return () => controller.abort();
  }, [asset]);
  const bars = useMemo(() => {
    if (!peaks?.length) return [];
    const bin = (i: number) =>
      Math.floor(((offset + (visible * i) / 72) / total) * peaks.length);
    return Array.from({ length: 72 }, (_, i) => {
      let peak = 0;
      for (let j = bin(i); j < Math.max(bin(i) + 1, bin(i + 1)); j++)
        peak = Math.max(peak, peaks[j] ?? 0);
      return Math.max(3, Math.sqrt(peak) * 48);
    });
  }, [offset, visible, total, peaks]);
  function zoom(ms: number) {
    const next = Math.min(total, Math.max(2000, length, ms));
    setSpan(next);
    setAnchor((start + end - next) / 2);
  }
  function seek(x: number) {
    const next = clamp(
      Math.round(((x / width.current) * total - length / 2) / 100) * 100,
      total - length,
    );
    setAnchor(next + (length - visible) / 2);
    change(next, length);
  }
  function gesture(e: GestureResponderEvent, begin: boolean) {
    const { touches, locationX: x } = e.nativeEvent;
    const d = drag.current;
    if (touches.length >= 2) {
      const distance = Math.abs(touches[0].pageX - touches[1].pageX);
      if (!d.distance) {
        d.distance = distance;
        d.visible = visible;
      } else if (distance > 0) zoom((d.visible * d.distance) / distance);
      return;
    }
    if (begin) {
      const a = Math.abs(x - left * width.current),
        b = Math.abs(x - right * width.current);
      const edge = Math.min(a, b) <= 15 ? (a < b ? "start" : "end") : "move";
      const inside = x >= left * width.current && x <= right * width.current;
      drag.current = { edge, start, end, offset, x, distance: 0, visible };
      if (!inside && edge === "move") {
        const next = clamp(
          Math.round(
            (offset + (x / width.current) * visible - length / 2) / 100,
          ) * 100,
          total - length,
        );
        drag.current.start = next;
        drag.current.end = next + length;
        change(next, length);
      }
      return;
    }
    if (d.distance) return;
    const delta =
      Math.round((((x - d.x) / width.current) * d.visible) / 100) * 100;
    if (d.edge === "start") {
      const next = Math.max(
        0,
        d.end - 10000,
        Math.min(d.end - 100, d.start + delta),
      );
      change(next, d.end - next);
    } else if (d.edge === "end") {
      change(
        d.start,
        Math.min(
          total - d.start,
          10000,
          Math.max(100, d.end - d.start + delta),
        ),
      );
    } else change(clamp(d.start + delta, total - length), length);
  }
  const touch = Platform.OS === "web" ? { touchAction: "none" as const } : {};
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Label
          style={{ flex: 1, fontFamily: face.mono, color: C.ink, fontSize: 13 }}
        >
          {clock(start)} – {clock(end)}
        </Label>
        {[ZoomOut, ZoomIn].map((Icon, i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={i ? "Zoom in" : "Zoom out"}
            onPress={() => zoom(visible * (i ? 0.5 : 2))}
            style={{
              width: 36,
              height: 36,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon color={C.olive} size={19} />
          </Pressable>
        ))}
      </View>
      <View
        onLayout={(e) => {
          width.current = e.nativeEvent.layout.width;
        }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => gesture(e, true)}
        onResponderMove={(e) => gesture(e, false)}
        onResponderTerminationRequest={() => false}
        style={{
          ...touch,
          height: 66,
          borderRadius: 10,
          overflow: "hidden",
          backgroundColor: C.soft,
          justifyContent: "center",
        }}
      >
        <View
          pointerEvents="none"
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-evenly",
          }}
        >
          {bars.length ? (
            bars.map((height, i) => (
              <View
                key={i}
                style={{
                  height,
                  width: 2,
                  borderRadius: 1,
                  backgroundColor:
                    (i + 0.5) / 72 >= left && (i + 0.5) / 72 <= right
                      ? C.accent
                      : C.border,
                }}
              />
            ))
          ) : (
            <Label style={{ fontSize: 12 }}>
              {peaks ? "Drag to select" : "Reading waveform…"}
            </Label>
          )}
        </View>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${left * 100}%`,
            width: `${(right - left) * 100}%`,
            minWidth: 3,
            backgroundColor: C.accent + "20",
            borderColor: C.accent,
            borderWidth: 2,
            borderRadius: 8,
          }}
        />
        {[left, right].map((x, i) => (
          <View
            key={i}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: `${x * 100}%`,
              marginLeft: i ? -10 : 0,
              backgroundColor: C.accent,
              width: 10,
              height: 66,
              borderRadius: 5,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <View
              style={{ width: 2, height: 19, backgroundColor: C.onAccent }}
            />
          </View>
        ))}
        {position !== null && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: position.interpolate({
                inputRange: [offset, offset + visible],
                outputRange: ["0%", "100%"],
              }),
              height: 62,
              width: 2,
              backgroundColor: C.ink,
            }}
          />
        )}
      </View>
      <View
        accessibilityRole="adjustable"
        accessibilityLabel="Song position"
        accessibilityValue={{
          min: 0,
          max: total - length,
          now: start,
          text: clock(start),
        }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) =>
          change(
            clamp(
              start + (e.nativeEvent.actionName === "increment" ? 1000 : -1000),
              total - length,
            ),
            length,
          )
        }
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => seek(e.nativeEvent.locationX)}
        onResponderMove={(e) => seek(e.nativeEvent.locationX)}
        onResponderTerminationRequest={() => false}
        style={{ ...touch, height: 36, justifyContent: "center" }}
      >
        <View
          pointerEvents="none"
          style={{ height: 5, backgroundColor: C.line, borderRadius: 4 }}
        >
          <View
            style={{
              height: 5,
              borderRadius: 4,
              width: `${((start + length / 2) / total) * 100}%`,
              backgroundColor: C.olive,
            }}
          />
          <View
            style={{
              position: "absolute",
              top: -4,
              left: `${((start + length / 2) / total) * 100}%`,
              marginLeft: -6,
              width: 13,
              height: 13,
              backgroundColor: C.olive,
              borderRadius: 7,
            }}
          />
        </View>
        <View
          pointerEvents="none"
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            marginTop: 6,
          }}
        >
          <Label style={{ fontSize: 11 }}>0:00</Label>
          <Label style={{ fontSize: 11 }}>Slide to seek</Label>
          <Label style={{ fontSize: 11 }}>{clock(total)}</Label>
        </View>
      </View>
    </View>
  );
}
