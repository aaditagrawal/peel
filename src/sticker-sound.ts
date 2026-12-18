import { toByteArray } from "base64-js";

export const MAX_SOUND_BYTES = 1_000_000;
const invalid = () =>
  new Error("Choose an Ogg Opus (.opus) or AAC (.m4a) sound.");

// Ogg Opus granule positions always count 48 kHz samples, including pre-skip.
function opusSeconds(view: DataView) {
  let skip = 0;
  let offset = 0;
  let page = 0;
  const serial = view.getUint32(14);
  while (offset + 27 <= view.byteLength) {
    const flags = view.getUint8(offset + 5);
    if (
      view.getUint32(offset) !== 0x4f676753 ||
      view.getUint8(offset + 4) !== 0 ||
      view.getUint32(offset + 14) !== serial ||
      view.getUint32(offset + 18, true) !== page ||
      Boolean(flags & 2) !== (page === 0)
    )
      throw invalid();
    const segments = view.getUint8(offset + 26);
    const body = offset + 27 + segments;
    if (body > view.byteLength) throw invalid();
    let end = body;
    for (let i = offset + 27; i < body; i++) end += view.getUint8(i);
    if (end > view.byteLength) throw invalid();
    if (page === 0) {
      if (
        end - body < 19 ||
        view.getUint32(body) !== 0x4f707573 ||
        view.getUint32(body + 4) !== 0x48656164
      )
        throw invalid();
      skip = view.getUint16(body + 10, true);
    }
    if (flags & 4) {
      if (
        page < 2 ||
        end !== view.byteLength ||
        end === body ||
        view.getUint32(offset + 10) !== 0
      )
        throw invalid();
      return (view.getUint32(offset + 6, true) - skip) / 48000;
    }
    offset = end;
    page++;
  }
  throw invalid();
}

// Walk box boundaries rather than searching for strings inside compressed audio.
function aacSeconds(view: DataView) {
  function boxes(start: number, end: number) {
    const result = new Map<string, { start: number; end: number }>();
    while (start < end) {
      if (start + 8 > end) throw invalid();
      const size = view.getUint32(start);
      if (size < 8 || start + size > end) throw invalid();
      const type = String.fromCharCode(
        ...new Uint8Array(view.buffer, start + 4, 4),
      );
      if (type === "edts")
        throw new Error(
          "WhatsApp rejects M4A edit lists. Choose an Opus sound or export M4A without an edit list.",
        );
      if (type === "trak" && result.has(type)) throw invalid();
      result.set(type, { start: start + 8, end: start + size });
      start += size;
    }
    return (type: string) => {
      const box = result.get(type);
      if (!box || box.start === box.end) throw invalid();
      return box;
    };
  }
  const root = boxes(0, view.byteLength);
  root("ftyp");
  root("mdat");
  const moov = root("moov");
  const track = boxes(moov.start, moov.end)("trak");
  const children = boxes(track.start, track.end);
  const media = children("mdia");
  const mdia = boxes(media.start, media.end);
  const header = mdia("mdhd");
  const version = view.getUint8(header.start);
  const scale = header.start + (version === 1 ? 20 : 12);
  if (
    version > 1 ||
    scale + (version ? 12 : 8) > header.end ||
    (version && view.getUint32(scale + 4))
  )
    throw invalid();
  const info = mdia("minf");
  const table = boxes(info.start, info.end)("stbl");
  const description = boxes(table.start, table.end)("stsd");
  if (
    description.start + 8 > description.end ||
    view.getUint32(description.start + 4) !== 1
  )
    throw invalid();
  const audio = boxes(description.start + 8, description.end)("mp4a");
  const esds = boxes(audio.start + 28, audio.end)("esds");
  // DecoderConfigDescriptor: MPEG-4 audio object type followed by audio stream type.
  let i = esds.start + 4;
  while (i < esds.end && view.getUint8(i) !== 4) i++;
  i++;
  while (i < esds.end && view.getUint8(i) & 128) i++;
  if (
    i + 2 >= esds.end ||
    view.getUint8(i + 1) !== 0x40 ||
    view.getUint8(i + 2) >> 2 !== 5
  )
    throw invalid();
  return view.getUint32(scale + (version ? 8 : 4)) / view.getUint32(scale);
}

export function soundFormat(data: string) {
  if (
    !data ||
    data.length > Math.ceil(MAX_SOUND_BYTES / 3) * 4 ||
    data.length % 4 ||
    /[^A-Za-z0-9+/]/.test(data.replace(/={1,2}$/, ""))
  )
    throw invalid();
  const bytes = toByteArray(data);
  if (bytes.length > MAX_SOUND_BYTES || bytes.length < 32) throw invalid();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const opus = view.getUint32(0) === 0x4f676753;
  const seconds = opus ? opusSeconds(view) : aacSeconds(view);
  if (!(seconds > 0)) throw invalid();
  if (seconds > 10)
    throw new Error("Choose a sound no longer than 10 seconds.");
  return opus ? "opus" : "m4a";
}
