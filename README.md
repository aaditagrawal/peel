# Peel

Turn photos, GIFs, animated WebP, and short videos into WhatsApp sticker packs. Android conversion runs on your phone, with no account or upload required.

[Download APK](https://github.com/aaditagrawal/peel/releases/latest) · [Add to Obtainium](https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/aaditagrawal/peel)

<p>
  <img src="docs/screenshots/library.png" width="230" alt="Peel sticker library in light mode" />
  <img src="docs/screenshots/pack-menu.png" width="230" alt="Long-press pack options" />
  <img src="docs/screenshots/settings.png" width="230" alt="Dark settings with appearance and backup controls" />
</p>

## Use

Create a pack, choose photos or GIFs, or trim a video to 1–6 seconds. Name your stickers, then tap **Import to WhatsApp** and confirm in WhatsApp. Hold a pack to open, rename, or delete it.

Tap **Add sound** under any static or animated sticker. Choose a local audio file (up to 100 MB) or paste a YouTube video, Shorts or Music link and tap **Load audio**. On Android you can also share a link from YouTube to Peel, then choose a sticker.

Slide to seek through the track. Pinch or use the zoom buttons for detail, drag the waveform handles to trim up to 10 seconds, and use +/− for 0.1-second adjustments. Adjust volume and fades, then tap **Preview** and **Use clip**. Looping applies only to the preview. Cancelling keeps the previous sound. **Recently used** keeps the last three sources available for this session while still in cache. Only the clip goes into your pack and backups. [WhatsApp for Android 2.26.48.10 or later](https://github.com/WhatsApp/stickers/blob/main/Android/README.md#sticker-sounds) plays sounds when you tap the sticker. Older versions import the pack silently.

Local audio files stay on your device. Android contacts YouTube directly using bundled yt-dlp. The web preview sends the video ID to a Peel converter and requests song details and artwork from YouTube. Use only public videos you have permission to download, up to 20 minutes and 30 MB of audio. Live streams, playlists and videos requiring sign-in aren't supported. YouTube may restrict access.

You can also choose a ZIP in the file picker when creating a pack or adding stickers. Peel imports the images inside, uses the ZIP name for a new pack, and skips exact duplicates. If the ZIP has a `stickers/` folder, only images in those folders are imported, leaving out full sheets and cover art stored elsewhere. ZIPs can be up to 100 MB, with up to 500 images and 200 MB of uncompressed contents. Android extracts and converts them on-device.

- Original image selection, transparent backgrounds, and automatic fitting to WhatsApp's size limits.
- Separate static and animated packs, with 3–30 stickers per import. Smaller packs remain drafts.
- Large and mixed selections split into compatible packs automatically.
- Light, dark, or system appearance. DM Sans and DM Mono typography.
- Settings → Export backup saves your packs to a folder you choose. Restore backup merges them without replacing existing packs.

Photos and GIFs can be up to 50 MB; videos up to 100 MB. GIFs and animated WebP must be no longer than 10 seconds. Android codec support determines which HEIC, HEIF, AVIF, and video files open. Detailed clips may lose some detail or frame rate to fit WhatsApp's limits. Peel preserves the original file and does not remove backgrounds.

## Install and update

Download the APK from [GitHub Releases](https://github.com/aaditagrawal/peel/releases). Android may ask you to allow installation from your browser or file manager.

For updates, add `https://github.com/aaditagrawal/peel` in [Obtainium](https://github.com/ImranR98/Obtainium). Stable releases contain one APK for arm64 phones and x86_64 emulators. Keep prereleases disabled for normal use. No Play Store or Expo Go is required.

Package: `app.peel.stickers`. Each release includes APK checksums and its signing certificate fingerprint. Updates use the same production signing key and preserve your library.

Production certificate SHA-256: `73f6873772c4d869c4219d7b828221a43c6cb11213c8518f01d2c22b3525a2aa`.

### Moving from an early test build

The early Taildrop builds used a development signing key. On Android 9 or newer, a private migration APK can authorize the change to the production key and update the installed app while keeping its library. This requires both original signing keys.

Follow [the local signing migration procedure](docs/signing-migration.md). Export and verify a backup before changing keys. Keep the existing app installed throughout the procedure; uninstalling Peel removes its local library. Backups contain your sticker images and names, so keep them somewhere private.

Android 7 and 8 cannot perform this signing-key rotation. Keep the installed app and its data until a separate migration has been planned. Private builds for this task stay local or on the private update feed; this procedure does not publish upstream.

## Development

Requires Node 24.22.1, Bun 1.4.4, and FFmpeg with WebP support for the web converter and tests.

```sh
bun install --frozen-lockfile
bun run dev
```

The web preview uses port 8081 and its converter uses 4311. `.env.example` lists optional configuration. Set `ALLOWED_ORIGINS` explicitly when accessing the web converter from another host. Android converts local media offline; the web preview uploads images and videos to the converter.

Android builds require Python 3.12 on PATH. Gradle packages yt-dlp and its JavaScript solver using Chaquopy. CMake downloads the checksum-pinned QuickJS-NG source. Rebuild the APK after updating the extractor or solver. Android imports require no converter or server settings.

For YouTube audio on the web, install `yt-dlp[default]` with Python 3.11+ (e.g. `uv tool install 'yt-dlp[default]'`) and keep `yt-dlp` and Node on the server's PATH. The converter Dockerfile includes both. The converter has no built-in authentication: restrict network access and rate-limit it before exposing it online.

```sh
bun run lint
bun run typecheck
bun run test
```

The app uses Expo SDK 57 and a local Kotlin/C++ module with bundled libwebp. Generated `android/` and `ios/` folders are excluded. Change native configuration through Expo config plugins.

Android is the supported release target. The repository includes web preview and an experimental iOS bridge; iOS releases and device behavior have not been verified.

## Build and release

Install JDK 21, Android SDK 36 and 37, build-tools 36.0.0 and 37.0.0, and NDK 27.1.12297006. Set `JAVA_HOME` and `ANDROID_HOME`.

Production builds require a private signing key. Never commit it or its passwords. The release script checks the version, package ID, and signing certificate before accepting an APK.

```sh
bun run release:check
bun run build:apk
```

Provide `PEEL_KEYSTORE_PATH`, `PEEL_KEYSTORE_PASSWORD`, `PEEL_KEY_ALIAS`, `PEEL_KEY_PASSWORD`, and `PEEL_SIGNING_CERT_SHA256` through your environment. The expected fingerprint contains hex characters without colons. Building locally does not publish anything.

GitHub Actions runs checks on pushes and pull requests. To release, update `package.json` and `app.json` to the same version, increase `expo.android.versionCode`, and push a matching `v` tag. Release candidates use a suffix such as `1.1.0-rc.1`. Never reuse a published version code or tag.

The release workflow needs repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`, plus the public repository variable `ANDROID_SIGNING_CERT_SHA256`. Keep an independent backup of the signing key; losing it prevents future updates with that identity.

Native conversion tests live in the local module's `androidTest` source set. `scripts/test-whatsapp-handoff/` is an emulator-only protocol fixture, not WhatsApp. Never install that fixture on a personal phone. Actual import confirmation and rendering still require a device with WhatsApp installed.

## Privacy and licenses

Android converts on-device. Peel has no analytics, account, or cloud sync. The optional web converter processes uploads in memory or temporary files and removes temporary video files after processing. Exported WhatsApp assets remain in Peel's private storage so WhatsApp can read them.

Peel is MIT licensed. Starter artwork is Twemoji under CC BY 4.0; fonts and libwebp have their own licenses. See [third-party notices](THIRD_PARTY_NOTICES.md). Peel is independent of WhatsApp and Meta.
