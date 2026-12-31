import { strFromU8, unzipSync } from "fflate";

export const architectures = ["arm64-v8a", "x86_64"];

export function checkApkPayload(bytes, config) {
  // Read the ZIP directory but inflate only the configuration shown in Settings.
  const entries = new Map();
  const metadata = "assets/app.config";
  const files = unzipSync(bytes, {
    filter(entry) {
      if (entries.has(entry.name))
        throw new Error(`Duplicate APK entry: ${entry.name}`);
      entries.set(entry.name, entry);
      return entry.name === metadata;
    },
  });

  // Public builds can store the JS bundle directly or compress it.
  for (const name of [
    "classes.dex",
    "assets/index.android.bundle",
    "resources.arsc",
    metadata,
    ...architectures.flatMap((abi) => [
      `lib/${abi}/libpeelwebp.so`,
      `lib/${abi}/libpeeljs.so`,
    ]),
  ]) {
    const entry = entries.get(name);
    if (!entry?.originalSize || !entry.size)
      throw new Error(`Missing or empty APK entry: ${name}`);
    if (entry.compression !== 0 && entry.compression !== 8)
      throw new Error(`Unsupported compression for APK entry: ${name}`);
  }
  if (entries.get("resources.arsc").compression !== 0)
    throw new Error("resources.arsc must remain uncompressed");

  const bundled = JSON.parse(strFromU8(files[metadata]));
  if (
    bundled?.version !== config.version ||
    bundled.android?.versionCode !== config.android.versionCode ||
    bundled.android?.package !== config.android.package
  )
    throw new Error(
      "Embedded Expo identity or version does not match app.json",
    );
}
