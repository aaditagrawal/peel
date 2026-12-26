import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  getDocumentAsync,
  type DocumentPickerAsset,
} from "expo-document-picker";
import { ArrowRight, Music2, X } from "lucide-react-native";
import { useTheme } from "./theme";
import { Button, face, IconButton, Label, styles } from "./studio-ui";
import { serverUrl } from "./conversion";
import { youtubeId } from "./youtube-link";
import { youtubeAudio, type Song } from "./youtube-audio";
import { releaseSong } from "./sound-controls";
import { File } from "expo-file-system";

let sessionServer = "";
const recent: Song[] = [];

export function finishSong(asset: Song, saved: boolean) {
  const index = recent.indexOf(asset);
  if (!saved) {
    if (index < 0) void releaseSong(asset);
    return;
  }
  if (index >= 0) recent.splice(index, 1);
  recent.unshift(asset);
  if (recent.length > 3) void releaseSong(recent.pop()!);
}

export function SoundSource({
  close,
  initialLink,
}: {
  close: (asset?: DocumentPickerAsset) => void;
  initialLink?: string;
}) {
  const { colors: C } = useTheme();
  const s = styles(C);
  const configured = serverUrl();
  const [server, setServer] = useState(sessionServer);
  const [link, setLink] = useState(initialLink ?? "");
  const onDevice = Platform.OS === "android";
  const available = recent.filter(
    (asset) => asset.file || new File(asset.uri).exists,
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);
  function cancel() {
    request.current?.abort();
    close();
  }
  async function local() {
    setError("");
    try {
      const result = await getDocumentAsync({
        type: ["audio/*", "application/ogg"],
        base64: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if ((asset.size ?? 0) > 100 * 1024 * 1024) {
        await releaseSong(asset);
        throw Error("Choose a song up to 100 MB.");
      }
      close(asset);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try another audio file.");
    }
  }
  async function load() {
    if (request.current) return;
    const id = youtubeId(link);
    if (!id) return setError("Paste a link to one YouTube video or Short.");
    const cached = available.find((asset) => asset.videoId === id);
    if (cached) return close(cached);
    const endpoint = configured || server.trim().replace(/\/$/, "");
    if (
      !onDevice &&
      !configured &&
      !/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(endpoint)
    )
      return setError("Enter the HTTPS address of your Peel converter.");
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    const timeout = setTimeout(() => {
      controller.abort();
      setError("Download timed out. Try a shorter video.");
    }, 100000);
    try {
      const asset = await youtubeAudio(endpoint, id, controller.signal);
      if (controller.signal.aborted) return void releaseSong(asset);
      if (!onDevice && !configured) sessionServer = endpoint;
      close(asset);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error && !(e instanceof TypeError)
            ? e.message
            : "Check your connection or choose an audio file.",
        );
    } finally {
      clearTimeout(timeout);
      request.current = null;
      setLoading(false);
    }
  }
  return (
    <Modal transparent visible onRequestClose={cancel}>
      <KeyboardAvoidingView behavior="height" style={s.modalBackdrop}>
        <View style={[s.sheet, { maxHeight: "94%" }]}>
          <View
            style={[
              s.sheetHeader,
              { paddingVertical: 10, paddingHorizontal: 20 },
            ]}
          >
            <Text style={[s.sectionTitle, { fontSize: 22 }]}>Choose sound</Text>
            <IconButton icon={X} label="Close sound picker" onPress={cancel} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 20, gap: 14 }}
          >
            <Button
              secondary
              title="Choose audio file"
              icon={Music2}
              onPress={local}
              disabled={loading}
            />
            <View
              style={{ height: 1, backgroundColor: C.line, marginVertical: 4 }}
            />
            <Label style={{ fontFamily: face.bold, color: C.ink }}>
              YouTube link
            </Label>
            <TextInput
              style={s.input}
              accessibilityLabel="YouTube link"
              placeholder="Paste a video or Shorts link"
              placeholderTextColor={C.muted}
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
              value={link}
              onChangeText={(v) => {
                setLink(v);
                setError("");
              }}
              onSubmitEditing={load}
            />
            {!onDevice && !configured && (
              <>
                <Label style={{ fontSize: 13 }}>
                  This build needs a Peel converter with yt-dlp. Enter a server
                  you trust.
                </Label>
                <TextInput
                  accessibilityLabel="Peel converter address"
                  placeholder="https://your-converter.example.com"
                  placeholderTextColor={C.muted}
                  style={s.input}
                  autoCapitalize="none"
                  keyboardType="url"
                  autoCorrect={false}
                  editable={!loading}
                  value={server}
                  onChangeText={setServer}
                />
              </>
            )}
            <Label style={{ fontSize: 13 }}>
              Public videos up to 20 minutes.{" "}
              {onDevice
                ? "Audio downloads directly to your device."
                : "Peel sends the video ID to the converter."}{" "}
              Only use audio you have permission to download.
            </Label>
            {!!error && (
              <Text
                accessibilityRole="alert"
                style={{ fontFamily: face.medium, color: C.ink }}
              >
                {error}
              </Text>
            )}
            {loading ? (
              <>
                <Label>Loading YouTube audio…</Label>
                <Button title="Cancel download" secondary onPress={cancel} />
              </>
            ) : (
              <Button
                title="Load audio"
                icon={ArrowRight}
                disabled={!link.trim()}
                onPress={load}
              />
            )}
            {!loading && available.length > 0 && (
              <>
                <Label style={{ fontFamily: face.bold, color: C.ink }}>
                  Recently used
                </Label>
                {available.map((asset) => (
                  <Pressable
                    key={asset.uri}
                    accessibilityRole="button"
                    onPress={() => close(asset)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      minHeight: 44,
                    }}
                  >
                    <Music2 size={18} color={C.olive} />
                    <Text
                      numberOfLines={1}
                      style={{ flex: 1, color: C.ink, fontFamily: face.medium }}
                    >
                      {asset.name}
                    </Text>
                    <ArrowRight size={16} color={C.olive} />
                  </Pressable>
                ))}
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
