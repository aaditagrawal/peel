import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";

const bridge =
  Platform.OS === "android"
    ? requireOptionalNativeModule<{
        take(): string | null;
        addListener(name: "onShare", callback: () => void): { remove(): void };
      }>("PeelSharedText")
    : null;

export function listenForShares(receive: (text: string) => void) {
  if (!bridge) return;
  const take = () => {
    const text = bridge.take();
    if (text !== null) receive(text);
  };
  const subscription = bridge.addListener("onShare", take);
  take();
  return () => subscription.remove();
}
