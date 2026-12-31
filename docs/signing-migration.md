# Moving an early test installation to the production key

This procedure applies only to an existing `app.peel.stickers` installation signed with Peel's original development key. Ordinary production updates use the [normal build](build.md#production-builds). Keep migration artifacts out of public releases.

Android 9 or later (API 28+) and both original private keys are required. On older devices, preserve the installation and export a backup if possible. Never uninstall, clear data or force a downgrade to resolve a signature mismatch.

## Before the update

Confirm the installed package, certificate, Android API level, version code, UID and first-install time. Verify the certificate SHA-256 fingerprints against these public values.

| Certificate          | SHA-256                                                            |
| -------------------- | ------------------------------------------------------------------ |
| Original development | `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` |
| Production           | `73f6873772c4d869c4219d7b828221a43c6cb11213c8518f01d2c22b3525a2aa` |

Export a backup to a folder outside Peel and verify the packs and stickers. If the old version lacks export, first use a separately verified local update signed with the original development key that adds backup support. Keep the original package ID and use a version code compatible with the subsequent migration. Stop if the library or backup cannot be verified.

## Prepare and verify the migration

1. Follow the [production build instructions](build.md) and retain the verified production APK. It must support API 24 and both 64-bit architectures.
2. Supply `PEEL_LEGACY_KEYSTORE_PATH`, `PEEL_LEGACY_KEYSTORE_PASSWORD`, `PEEL_LEGACY_KEY_ALIAS` and `PEEL_LEGACY_KEY_PASSWORD` privately alongside the production variables. Keep both keystores outside the checkout.
3. Run `bun run test:signing-migration` and `bash scripts/build-signing-migration.sh`. The script writes a separate migration APK, signing lineage and verification record under `artifacts/migration/<version>/`.
4. Check the [migration verifier](../scripts/verify-signing-migration.mjs) output. Require minimum API 28, v3-only signing with the production key, and exactly the original-to-production lineage with installed-data permission. Keep rollback disabled. See the [Android signing tool reference](https://developer.android.com/tools/apksigner).

## Update in place

Install the verified migration APK over the test build. Confirm that the production certificate is active, the UID and first-install time are unchanged and all packs and stickers load. Then install the ordinary production APK of the same version and repeat those checks.

Stop on any failed check. Keep the installed app and independent backup. Retain checksums, public certificate fingerprints, versions and verification results separately from private keys and library contents. Future updates use the ordinary production key.
