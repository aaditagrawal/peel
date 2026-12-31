# Peel

Turn photos, GIFs and short videos into WhatsApp stickers on Android. Add a sound to a still photo or turn a whole ZIP into sticker packs. Peel converts local files offline, without an account.

[Download the Android APK](https://github.com/aaditagrawal/peel/releases/latest) · [Add to Obtainium](https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/aaditagrawal/peel)

<p>
  <img src="docs/screenshots/library.png" width="260" alt="Peel library with starter packs, search and the Import to WhatsApp button" />
  <img src="docs/screenshots/settings.png" width="260" alt="Dark mode settings with Export backup and Restore backup" />
</p>

_Library and Settings in an earlier Android build._

## Start with three photos

1. Tap **New pack**, name it and open **Gallery**.
2. Pick three photos and tap **Save 3 stickers**.
3. Tap **Import to WhatsApp** and confirm in WhatsApp.

Mix photos, GIFs and animated WebP files in one selection. Peel keeps transparent backgrounds and sorts still and animated stickers into separate packs.

WhatsApp accepts 3–30 stickers per pack. Pick 31 photos and Peel makes two packs of 28 and 3, both ready to import. Packs with one or two stickers stay in **My packs** as drafts.

## Give a reaction its own sound

Choose **Video** to trim a silent animation of 1–6 seconds. Tap **Add sound** under any sticker and choose an audio file. Zoom in on the waveform, fine-tune the timing in tenths of a second and try a fade. Tap **Preview**, then **Use clip** to save up to 10 seconds.

You can also share a YouTube video or Short to Peel. Open a pack, tap the music note on a sticker and choose **Load audio**. This connects to YouTube. Only use public videos you have permission to download. Older WhatsApp versions may play stickers silently.

## Bring your packs together

- **Import a ZIP.** Tap **Photos, GIFs & ZIPs**. If the archive has images in a `stickers/` folder, Peel skips cover art and sheets outside it. **Retry failed files** retries only the images that didn't convert.
- **Combine packs.** Select two or more packs to preview the unique sticker count. Peel skips duplicates, keeps versions with different sounds and leaves your originals intact.
- **Move to a new phone.** Use **Settings → Export backup** before uninstalling. Keep the file private. **Restore backup** merges the saved packs into your new library without replacing existing ones.

<details>
<summary>File and duration limits</summary>

- Images up to 50 MB each, including GIFs and animated WebP files up to 10 seconds long
- Videos, local audio and ZIPs up to 100 MB each
- ZIPs with up to 500 images and 200 MB of uncompressed content
- YouTube videos up to 20 minutes with up to 30 MB of audio, subject to availability
- Backups up to 128 MB

</details>

[Build from source](docs/build.md) · [MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)

Peel is independent of WhatsApp and Meta. Starter stickers use Twemoji under CC BY 4.0.
