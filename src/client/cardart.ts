// カードの絵。絵のファイルは src/client/art/cards/（tools/make-card-art.mjs が作る）。どのカードにどの絵を出すかは、ここだけで決める。
import type { Card } from "../core";
import artIndex from "./art/cards/index.json";

/** 絵のある id → 中身のしるし。しるしを URL に付けて、描き直したときに古い絵が残らないようにする */
const INDEX = artIndex as Record<string, string>;

/** そのカードの絵の id。自分の絵 → まだ無ければ、ふつうのカード（斬撃・防御・反撃）の絵 */
export function cardArtId(c: Pick<Card, "id" | "a" | "g">): string
{
    if (c.id && INDEX[c.id]) return c.id;
    return c.a > 0 && c.g > 0 ? "mix" : c.a > 0 ? "atk" : "def";
}

export const cardArtUrl = (c: Pick<Card, "id" | "a" | "g">): string => { const id = cardArtId(c); return "assets/cards/" + id + ".webp?v=" + INDEX[id]; };

const loaded = new Map<string, HTMLImageElement>();
/** 手札に出る前に読んでおく（出た瞬間に絵が抜けて見えないように） */
export function preloadCardArt(cards: readonly Card[]): void
{
    for (const c of cards)
    {
        const url = cardArtUrl(c);
        if (loaded.has(url)) continue;
        const img = new Image(); img.src = url; loaded.set(url, img);
    }
}
