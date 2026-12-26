import assert from "node:assert/strict";
import test from "node:test";
import { libraryFiles } from "../src/library-files";
import { createLibraryStore, type Pack } from "../src/library-store";

const packs: Pack[] = Array.from({ length: 6 }, (_, i) => ({
  id: `pack-${i}`,
  name: `Pack ${i}`,
  animated: false,
  color: "#ffffff",
  createdAt: "2026-10-08T00:00:00Z",
  stickers: [
    {
      id: "1",
      name: "Hi",
      animated: false,
      data: `image-${i}`,
      tray: "tray",
      bytes: 7,
    },
  ],
}));

function fixture() {
  const disk = new Map([["peel-library.json", JSON.stringify(packs)]]);
  const writes: string[] = [];
  const files = {
    list: async () => [...disk.keys()],
    read: async (name: string) => disk.get(name)!,
    write: async (name: string, data: string) => {
      writes.push(name);
      disk.set(name, data);
    },
    move: async (from: string, to: string) => {
      disk.set(to, disk.get(from)!);
      disk.delete(from);
    },
    remove: async (name: string) => {
      disk.delete(name);
    },
  };
  return { disk, writes, files };
}

test("legacy library migrates on save, then renaming and reordering reuse artwork after restart", async () => {
  const { disk, writes, files } = fixture();
  const storage = libraryFiles(files);
  const legacy = await storage.read();
  assert.deepEqual(legacy, packs);
  assert.equal(writes.length, 0);
  await storage.write(legacy!);
  const restarted = libraryFiles(files);
  const loaded = await restarted.read();
  assert.deepEqual(loaded, packs);
  const edited = [{ ...loaded![4], name: "Renamed" }, loaded![1]];
  writes.length = 0;
  await restarted.write(edited);
  assert.deepEqual(writes, ["peel-library.json.pending"]);
  assert.equal(disk.size, 3);
  assert.deepEqual(await libraryFiles(files).read(), edited);
});

test("failed migration and failed artwork replacement preserve the committed library and allow retry", async () => {
  const { files, disk, writes } = fixture();
  const move = files.move;
  const store = createLibraryStore(libraryFiles(files), []);
  await store.load();
  for (const name of ["First", "Second"]) {
    const before = store.getSnapshot().packs;
    const edited = [...before];
    edited[0] = {
      ...before[0],
      stickers: [{ ...before[0].stickers[0], name }],
    };
    files.move = async () => {
      throw Error("full");
    };
    writes.length = 0;
    store.persist(edited);
    await store.save();
    assert.equal(store.getSnapshot().dirty, true);
    assert.equal(writes.length, name === "First" ? 7 : 2);
    assert.deepEqual(await libraryFiles(files).read(), before);
    files.move = move;
    await store.save();
    assert.equal(disk.size, 7);
    assert.deepEqual(await libraryFiles(files).read(), edited);
  }
});

test("missing artwork blocks writes rather than replacing the library with starter packs", async () => {
  const { files, disk, writes } = fixture();
  await libraryFiles(files).write(packs);
  disk.delete(writes[0]);
  writes.length = 0;
  const store = createLibraryStore(libraryFiles(files), []);
  await store.load();
  assert.equal(store.getSnapshot().ready, false);
  store.persist([]);
  await store.save();
  assert.deepEqual(writes, []);
});
