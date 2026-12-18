import { youtubeId } from "./youtube-link";

// Senders may include a title or other text alongside the URL.
export function sharedYoutubeLink(text: string): string | undefined {
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/gi)) {
    const id = youtubeId(match[0].replace(/[.,!;)\]]+$/, ""));
    if (id) return `https://youtu.be/${id}`;
  }
}
