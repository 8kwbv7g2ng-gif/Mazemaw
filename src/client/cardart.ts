// カードの絵。絵のファイルは src/client/art/cards/（tools/make-card-art.mjs が作る）。どのカードにどの絵を出すかは、ここだけで決める。
import type { Card } from "../core";
import artIndex from "./art/cards/index.json";
import characters from "../../data/characters.json";
import recipes from "../../data/recipes.json";

/** 絵のある id → 中身のしるし。しるしを URL に付けて、描き直したときに古い絵が残らないようにする */
const INDEX = artIndex as Record<string, string>;

/** カードの id → 役割。合成でだけ手に入るカードは専用カードの表に無いので、材料のカードの役割にする */
const ROLE_OF = new Map<string, string>();
for (const [role, r] of Object.entries(characters.roles)) for (const id of r.cards) ROLE_OF.set(id, role);
for (const r of recipes.recipes) { const role = ROLE_OF.get(r.a); if (role && !ROLE_OF.has(r.result)) ROLE_OF.set(r.result, role); }

/** そのカードの絵の id。自分の絵 → まだ無ければ役割の絵 → id の無いふつうのカード（斬撃・防御・反撃）の絵 */
export function cardArtId(c: Pick<Card, "id" | "a" | "g">): string
{
    if (c.id && INDEX[c.id]) return c.id;
    const role = c.id ? "role_" + ROLE_OF.get(c.id) : "";
    if (INDEX[role]) return role;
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
