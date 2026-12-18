# Artwork

Starter stickers use Twemoji graphics, copyright Twitter, Inc. and other contributors, maintained by jdecked/twemoji. Graphics licensed under Creative Commons Attribution 4.0 International.

- Source: https://github.com/jdecked/twemoji/tree/v17.0.2/assets/svg
- License: https://creativecommons.org/licenses/by/4.0/
- Changes: transparent padding, resizing and WebP conversion.

The Peel app icon is original vector artwork in scripts/icon.ts.

WhatsApp integration implements the documented sticker interchange protocol. Peel is not affiliated with WhatsApp or Meta.

## libwebp 1.6.0

Android bundles Google libwebp under its BSD-style license. Source and license are in `modules/whatsapp-stickers/android/src/main/cpp/vendor/libwebp-1.6.0`. Download: https://storage.googleapis.com/downloads.webmproject.org/releases/webp/libwebp-1.6.0.tar.gz. Archive SHA-256: `e4ab7009bf0629fd11982d4c2aa83964cf244cffba7347ecd39019a9e38c4564`.

## Fonts

DM Sans and DM Mono by Colophon Foundry are bundled under the SIL Open Font License 1.1. License texts are included in `licenses/DM-Sans-OFL.txt` and `licenses/DM-Mono-OFL.txt`.

## fflate

ZIP import uses fflate by Arjun Barrett under the MIT license. Source: https://github.com/101arrowz/fflate. License text is included in `licenses/fflate-MIT.txt`.

## Song trimming

Android uses [AndroidX Media3](https://github.com/androidx/media) under the Apache License 2.0. The web editor uses [Mediabunny](https://github.com/Vanilagy/mediabunny/tree/v1.66.8) by Vanilagy under the Mozilla Public License 2.0. See `licenses/mediabunny-MPL-2.0.txt`.

## YouTube audio on Android

Peel uses [Chaquopy](https://github.com/chaquo/chaquopy) (MIT) with Python 3.12 (PSF License), [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [yt-dlp-ejs](https://github.com/yt-dlp/ejs) (Unlicense). The EJS bundle includes astring (MIT) and meriyah (ISC), with their notices in `lib.min.js`. [QuickJS-NG](https://github.com/quickjs-ng/quickjs/tree/v0.18.0) is distributed under the MIT license in `licenses/quickjs-ng.txt`. [Certifi](https://github.com/certifi/python-certifi) supplies Mozilla's CA bundle (MPL 2.0).
