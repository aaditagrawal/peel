import { makePacks } from "./import-packs";
import type { Pack, Sticker } from "./library-store";

export function planCombination(packs: Pack[]) {
  const sources = [...new Map(packs.map((pack) => [pack.id, pack])).values()];
  const seen = new Map<string, Set<string | undefined>>();
  const stickers: Sticker[] = [];
  let duplicates = 0;
  for (const pack of sources) {
    for (const sticker of pack.stickers) {
      const sounds = seen.get(sticker.data) ?? new Set<string | undefined>();
      if (sounds.has(sticker.sound)) duplicates += 1;
      else {
        sounds.add(sticker.sound);
        seen.set(sticker.data, sounds);
        stickers.push(sticker);
      }
    }
  }
  const staticCount = stickers.filter((sticker) => !sticker.animated).length;
  const animatedCount = stickers.length - staticCount;
  return {
    sourceCount: sources.length,
    stickers,
    duplicates,
    packCount: Math.ceil(staticCount / 30) + Math.ceil(animatedCount / 30),
    mixed: staticCount > 0 && animatedCount > 0,
    hasDrafts:
      (staticCount > 0 && staticCount < 3) ||
      (animatedCount > 0 && animatedCount < 3),
  };
}

/** Copy content into new packs so edits never affect the source packs. */
export function combinePacks(packs: Pack[], name: string): Pack[] {
  const plan = planCombination(packs);
  if (plan.sourceCount < 2)
    throw Error("Choose at least two packs to combine.");
  if (!name.trim()) throw Error("Give your combined pack a name.");
  if (!plan.stickers.length) throw Error("Choose packs with stickers in them.");
  return makePacks(plan.stickers, name).map((pack) => ({
    ...pack,
    stickers: pack.stickers.map((sticker, index) => ({
      ...sticker,
      id: `${pack.id}-sticker-${index}`,
    })),
  }));
}
