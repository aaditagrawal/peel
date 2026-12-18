import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Hono } from "hono";

const exec = promisify(execFile);
const limit = 30 * 1024 * 1024;

async function download(id: string, signal: AbortSignal) {
  const { stdout } = await exec(
    "yt-dlp",
    [
      "--ignore-config",
      "--no-plugin-dirs",
      "--no-cache-dir",
      "--no-playlist",
      "--js-runtimes",
      "node",
      "--no-progress",
      "--quiet",
      "--socket-timeout",
      "12",
      "--retries",
      "1",
      "--extractor-retries",
      "1",
      "--match-filters",
      "!is_live & duration <= 1200",
      "--max-filesize",
      String(limit),
      "-f",
      "bestaudio[ext=m4a][protocol=https][abr<=160]/bestaudio[ext=webm][protocol=https][abr<=160]",
      "-o",
      "-",
      "--",
      `https://www.youtube.com/watch?v=${id}`,
    ],
    { encoding: "buffer", maxBuffer: limit, timeout: 90000, signal },
  );
  return stdout;
}

export function youtubeRoutes(fetchAudio = download) {
  let active = 0;
  return new Hono().post("/youtube/:id", async (c) => {
    const id = c.req.param("id");
    if (
      !/^[a-zA-Z0-9_-]{11}$/.test(id) ||
      c.req.header("X-Peel-Import") !== "audio"
    )
      return c.json({ error: "Choose a YouTube video." }, 400);
    if (active >= 2)
      return c.json(
        { error: "The converter is busy. Try again shortly." },
        429,
      );
    active++;
    try {
      const bytes = await fetchAudio(id, c.req.raw.signal);
      const mime =
        bytes.toString("ascii", 4, 8) === "ftyp"
          ? "audio/mp4"
          : bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
            ? "audio/webm"
            : null;
      if (!mime || bytes.length > limit)
        return c.json(
          {
            error:
              "Choose a public video up to 20 minutes with an audio track under 30 MB.",
          },
          422,
        );
      return c.body(
        new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.length),
        200,
        {
          "Content-Type": mime,
          "Content-Length": String(bytes.length),
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT")
        return c.json(
          {
            error: "This converter needs yt-dlp installed for YouTube imports.",
          },
          503,
        );
      return c.json(
        {
          error:
            "YouTube audio unavailable. Try another public video or choose an audio file.",
        },
        422,
      );
    } finally {
      active--;
    }
  });
}
