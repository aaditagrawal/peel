# Peel

Make WhatsApp sticker packs from photos, GIFs, animated WebP files and short videos. Peel converts local files on your Android device. You don't need an account.

[Download the Android APK](https://github.com/aaditagrawal/peel/releases/latest) · [Add to Obtainium](https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/aaditagrawal/peel)

<p>
  <img src="docs/screenshots/library.png" width="260" alt="Peel library with starter packs, search and the Import to WhatsApp button" />
  <img src="docs/screenshots/settings.png" width="260" alt="Dark mode settings with Export backup and Restore backup" />
</p>

_Library and Settings in an earlier Android build._

## Make a pack

1. Tap **New pack**. Choose images, a ZIP of images or a 1–6 second video clip.
2. Give the pack a name. To add a sound, tap **Add sound** on a sticker, choose an audio file or a YouTube link, trim up to 10 seconds and tap **Use clip**.
3. Tap **Import to WhatsApp** and confirm in WhatsApp. Older WhatsApp versions may play stickers silently.

Peel separates static and animated stickers and splits large selections into packs of up to 30. Packs with fewer than three stickers stay as drafts. **Combine packs** skips duplicates and keeps the originals.

Images are limited to 50 MB each and animations to 10 seconds. Videos, local audio and ZIPs can be up to 100 MB each. A ZIP can contain up to 500 images and expand to 200 MB. If there are images in `stickers/` folders, Peel uses only those.

YouTube imports contact YouTube directly on Android. Use public videos you have permission to download, up to 20 minutes and 30 MB of audio. Availability depends on YouTube.

**Before uninstalling**, use **Settings → Export backup**. Backups include names, images and sound clips. Keep them private. **Restore backup** merges packs into your existing library.

## Run from source

Use Node.js 24.22.1, Bun 1.4.4 and FFmpeg with WebP support.

```sh
bun install --frozen-lockfile
bun run dev
```

The web preview runs on port 8081 and sends images and videos to a local converter on port 4311. See [.env.example](.env.example) for configuration. Keep the converter on a trusted network.

For Android, [install the native toolchain](docs/build.md) and run `bun run android` on a development device. Android is the supported release platform. The web preview and iOS bridge are experimental.

Run `bun run lint`, `bun run typecheck` and `bun run test` to check changes.

## Credits

Peel is [MIT licensed](LICENSE) and independent of WhatsApp and Meta. Starter stickers use Twemoji under CC BY 4.0. See [third-party notices](THIRD_PARTY_NOTICES.md) for artwork, fonts and libraries.
