import { get, set } from "idb-keyval";
import type { Pack } from "./library-store";
export async function readLibrary(): Promise<string | null> {
  return (await get<string>("peel.library.v1")) ?? null;
}
export async function writeLibrary(packs: Pack[]) {
  await set("peel.library.v1", JSON.stringify(packs));
}
