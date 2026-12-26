import type { Pack, Sticker } from "./library-store";

type Files = {
  list(): Promise<string[]>;
  read(name: string): Promise<string>;
  write(name: string, data: string): Promise<void>;
  move(from: string, to: string): Promise<void>;
  remove(name: string): Promise<void>;
};

const index = "peel-library.json";
const pending = index + ".pending";
const artwork = /^peel-stickers-\d+\.json$/;

export function libraryFiles(files: Files) {
  // Edits replace the stickers array. A pack rename keeps its existing file.
  let saved = new Map<Sticker[], string>();
  let allocated = new Set<string>();

  async function read() {
    const names = await files.list();
    allocated = new Set(names.filter((name) => artwork.test(name)));
    if (!names.includes(index)) {
      if (!names.includes(pending)) return null;
      await files.move(pending, index);
    }
    const value = JSON.parse(await files.read(index));
    // Existing installs keep their single-file library until the next edit.
    if (Array.isArray(value)) return value;
    if (value?.version !== 2 || !Array.isArray(value.packs))
      throw Error("Invalid library index");
    const packs: Pack[] = [];
    saved = new Map();
    // Bound the number of large JSON strings held during startup.
    for (let i = 0; i < value.packs.length; i += 4) {
      const batch = value.packs.slice(i, i + 4);
      const loaded = await Promise.all(
        batch.map(async ({ file, ...pack }: Pack & { file: string }) => {
          if (!allocated.has(file)) throw Error("Missing sticker file");
          const stickers = JSON.parse(await files.read(file));
          return { file, pack: { ...pack, stickers } };
        }),
      );
      for (const { file, pack } of loaded) {
        saved.set(pack.stickers, file);
        packs.push(pack);
      }
    }
    return packs;
  }

  async function write(packs: Pack[]) {
    const next = new Map<Sticker[], string>();
    const entries = [];
    // Reuse orphaned slots after an interrupted or out-of-space save.
    const reserved = new Set(saved.values());
    let slot = 0;
    for (const { stickers, ...pack } of packs) {
      let file = saved.get(stickers) ?? next.get(stickers);
      if (!file) {
        do file = `peel-stickers-${slot++}.json`;
        while (reserved.has(file));
        allocated.add(file);
        await files.write(file, JSON.stringify(stickers));
      }
      next.set(stickers, file);
      entries.push({ ...pack, file });
    }
    // The rename commits the snapshot. Until then the old index and every
    // file it references must remain readable, even if a write fails.
    await files.write(pending, JSON.stringify({ version: 2, packs: entries }));
    await files.move(pending, index);
    saved = next;
    const live = new Set(next.values());
    for (const file of allocated) {
      if (live.has(file)) continue;
      try {
        await files.remove(file);
        allocated.delete(file);
      } catch {
        // Retry cleanup on the next save without reporting a failed commit.
      }
    }
  }
  return { read, write };
}
