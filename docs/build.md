# Building Peel

Android is the supported release platform. The web preview and iOS bridge are experimental.

Install Node.js 24.22.1, Bun 1.4.4 and FFmpeg with WebP support. From the project root, install the locked dependencies and run the checks.

```sh
bun install --frozen-lockfile
bun run lint
bun run typecheck
bun run test
bun run release:check
node --test scripts/release.test.mjs
```

## Android

Set `JAVA_HOME` to JDK 21 and `ANDROID_HOME` to the Android SDK. Put Python 3.12 on your path. Install the same SDK components as [CI](../.github/workflows/ci.yml).

```sh
sdkmanager 'platform-tools' 'platforms;android-36' 'platforms;android-37.0' \
  'build-tools;36.0.0' 'build-tools;37.0.0' 'ndk;27.1.12297006' 'cmake;3.22.1'
bun run android
```

Use a development device without the production app. Debug builds share its package name, `app.peel.stickers`, and use a different signing key.

Peel uses Expo SDK 58. Change native configuration in [app.json](../app.json) and [config plugins](../plugins). Expo generates the native projects. The [Android module](../modules/whatsapp-stickers/android) bundles libwebp for conversion. Gradle packages yt-dlp and its JavaScript solver with Chaquopy. CMake fetches checksum-pinned QuickJS-NG source. Changes to these components require a native rebuild.

Native tests live in the module's `androidTest` source set. The [handoff fixture](../scripts/test-whatsapp-handoff/README.txt) is for an emulator only. Confirm actual sticker import and playback separately with WhatsApp.

## Web preview

Run `bun run dev` to start the web preview on port 8081 and the converter on port 4311. The converter listens on all interfaces and has no authentication. Restrict network access and configure `ALLOWED_ORIGINS` in [the environment file](../.env.example) when using another host. The web app sends images and videos to the converter. YouTube imports send the video ID to the converter and fetch details and artwork from YouTube.

For optional YouTube imports, put Node and yt-dlp on the converter's path. The [Dockerfile](../server/Dockerfile) includes both. With Python 3.11 or newer, install the same yt-dlp version locally with `uv tool install 'yt-dlp[default]==2026.12.12'`.

## Production builds

Use the original production key and keep an independent backup. Set `PEEL_KEYSTORE_PATH` to its absolute path outside the checkout. Supply `PEEL_KEYSTORE_PASSWORD`, `PEEL_KEY_ALIAS`, `PEEL_KEY_PASSWORD` and `PEEL_SIGNING_CERT_SHA256` through the environment. Never commit the key or passwords.

The production certificate SHA-256 is `73f6873772c4d869c4219d7b828221a43c6cb11213c8518f01d2c22b3525a2aa`.

```sh
bun run build:apk
```

The local build checks package identity, version, signature, alignment and packaged code for arm64-v8a and x86_64. The APK, checksum and release metadata go into `artifacts/release/`. Building locally does not publish them.

For a new release, match the versions in `package.json` and `app.json` and increase `expo.android.versionCode`. Only matching version tags such as `v1.4.1` or `v1.4.1-rc.1` should trigger the [release workflow](../.github/workflows/release.yml). Never reuse a tag or version code. The workflow needs secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`, plus the public variable `ANDROID_SIGNING_CERT_SHA256`.

## Migrating an early test installation

Only an installation signed with the original development key needs this procedure. Its certificate SHA-256 is `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. You need Android 9 or later (API 28+) and both original private keys. On older devices, preserve the installation and export a backup if possible.

1. Confirm the package, certificate, Android API level, version code, UID and first-install time. Export a backup outside Peel and verify the packs and stickers. If the old version lacks export, first use a separately verified local update signed with the original development key that adds backup support.
2. Keep the verified production APK from the normal build above. It must support API 24 and both 64-bit architectures. Supply `PEEL_LEGACY_KEYSTORE_PATH`, `PEEL_LEGACY_KEYSTORE_PASSWORD`, `PEEL_LEGACY_KEY_ALIAS` and `PEEL_LEGACY_KEY_PASSWORD` privately alongside the production variables.
3. Run `bun run test:signing-migration` and `bash scripts/build-signing-migration.sh`. The script writes a separate migration APK, signing lineage and verification record under `artifacts/migration/<version>/`. Keep these files out of public releases.
4. Check the [migration verifier](../scripts/verify-signing-migration.mjs) output. Require minimum API 28, v3-only signing with the production key, and exactly the original-to-production lineage with installed-data permission. Keep rollback disabled. See the [Android signing tool reference](https://developer.android.com/tools/apksigner).
5. Install the migration APK over the test build. Confirm the production certificate is active, the UID and first-install time are unchanged and all packs load. Install the ordinary production APK of the same version and repeat those checks.

Stop on any failed check. Keep the independent backup and installed app. Never uninstall, clear data or force a downgrade to resolve a signature mismatch. Future updates use the ordinary production key.
