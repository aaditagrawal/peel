import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { soundFormat } from "../src/sticker-sound";
import {
  mergeBackup,
  parseBackup,
  serializeBackup,
} from "../src/backup-format";
import { planCombination } from "../src/combine-packs";
import starterPacks from "../src/starter-packs.json";

function tone(extension: string, duration: number, ...args: string[]) {
  const dir = mkdtempSync(join(tmpdir(), "peel-tone-"));
  try {
    const file = join(dir, `clip.${extension}`);
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      `sine=duration=${duration}`,
      ...args,
      file,
    ]);
    return readFileSync(file, "base64");
  } finally {
    rmSync(dir, { recursive: true });
  }
}

test("WhatsApp sound formats, duration and edit list restrictions", () => {
  const opus = tone("opus", 10, "-c:a", "libopus");
  assert.equal(soundFormat(opus), "opus");
  assert.throws(() => soundFormat(opus.slice(0, -4)));
  assert.throws(() => soundFormat(tone("opus", 10.01)), /10 seconds/);
  assert.equal(soundFormat(tone("m4a", 2, "-use_editlist", "0")), "m4a");
  assert.throws(() => soundFormat(tone("m4a", 2)), /edit list/);
  assert.throws(
    () => soundFormat(tone("m4a", 11, "-use_editlist", "0")),
    /10 seconds/,
  );
  assert.throws(() => soundFormat(tone("ogg", 1, "-c:a", "libvorbis")));
});

test("backups and combinations keep sound variants of the same artwork", () => {
  const pack = starterPacks[0];
  const sound = tone("opus", 1);
  const withSound = {
    ...pack,
    stickers: pack.stickers.map((s, i) => (i ? s : { ...s, sound })),
  };
  const restored = mergeBackup(
    [pack],
    parseBackup(serializeBackup([withSound])),
  );
  assert.equal(restored.added, 1);
  assert.equal(restored.packs[1].stickers[0].sound, sound);
  assert.equal(
    planCombination(restored.packs).stickers.length,
    pack.stickers.length + 1,
  );
  assert.equal(mergeBackup(restored.packs, [withSound]).added, 0);
  for (const invalid of [
    "file:///private",
    Buffer.alloc(1_000_001).toString("base64"),
  ]) {
    const raw = serializeBackup([withSound]).replace(sound, invalid);
    assert.throws(() => parseBackup(raw));
  }
});
