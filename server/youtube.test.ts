import assert from "node:assert/strict";
import test from "node:test";
import { youtubeId } from "../src/youtube-link";
import { sharedYoutubeLink } from "../src/shared-youtube";
import { youtubeRoutes } from "./youtube";

const id = "aqz-KE_bpKQ";
const post = { method: "POST", headers: { "X-Peel-Import": "audio" } };

test("Android shares extract a single YouTube link without the title or tracking", () => {
  assert.equal(
    sharedYoutubeLink(
      `Watch (https://music.youtube.com/watch?v=${id}&si=123).`,
    ),
    `https://youtu.be/${id}`,
  );
  assert.equal(
    sharedYoutubeLink(`https://youtube.com.invalid/watch?v=${id}`),
    undefined,
  );
});

test("YouTube links keep only the video ID, including Shorts and Music shares", () => {
  for (const url of [
    `https://youtu.be/${id}?si=tracking`,
    `https://www.youtube.com/watch?list=playlist&v=${id}&t=123`,
    `https://music.youtube.com/watch?v=${id}`,
    `https://m.youtube.com/shorts/${id}/`,
    `https://youtube.com/embed/${id}`,
  ])
    assert.equal(youtubeId(url), id);
  for (const url of [
    `https://youtube.com.example.org/watch?v=${id}`,
    `https://example.com@youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}/more`,
    `https://youtube.com/playlist?list=${id}`,
    `file://youtu.be/${id}`,
    "https://youtu.be/bad",
  ])
    assert.equal(youtubeId(url), null);
});

test("converter rejects non-IDs before downloading, and returns audio without caching", async () => {
  const seen: string[] = [];
  const audio = Buffer.from("\0\0\0\x18ftypM4A ");
  const app = youtubeRoutes(async (video) => {
    seen.push(video);
    return audio;
  });
  for (const input of [
    "bad",
    "https%3A%2F%2Fexample.com",
    id + "x",
    "--help%20test",
  ]) {
    assert.equal((await app.request(`/youtube/${input}`, post)).status, 400);
  }
  assert.equal(
    (await app.request(`/youtube/${id}`, { method: "POST" })).status,
    400,
  );
  const res = await app.request(`/youtube/${id}`, post);
  assert.deepEqual(seen, [id]);
  assert.equal(res.headers.get("content-type"), "audio/mp4");
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), audio);
});

test("YouTube failures release download slots and hide subprocess details", async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const app = youtubeRoutes(async () => {
    await pending;
    throw Error("private details");
  });
  const send = () => app.request(`/youtube/${id}`, post);
  const first = send(),
    second = send();
  assert.equal((await send()).status, 429);
  finish();
  const failures = await Promise.all([first, second]);
  for (const res of [...failures, await send()]) {
    assert.equal(res.status, 422);
    assert.doesNotMatch(await res.text(), /private details/);
  }
});
