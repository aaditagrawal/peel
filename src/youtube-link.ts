export function youtubeId(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.port ||
    url.username ||
    url.password
  )
    return null;
  const path = url.pathname.replace(/\/$/, "");
  let id: string | null;
  if (url.hostname === "youtu.be") id = path.slice(1);
  else if (
    [
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "music.youtube.com",
    ].includes(url.hostname)
  ) {
    id =
      path === "/watch"
        ? url.searchParams.get("v")
        : (path.match(/^\/(?:shorts|embed|live)\/([^/]+)$/)?.[1] ?? null);
  } else return null;
  return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
}
