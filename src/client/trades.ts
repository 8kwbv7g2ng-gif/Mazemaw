// 店の「前」と「後」を見比べて、だれが何を買ったか・売ったかを見つける。店の動き（shopfx.ts）が使う。
// 操作した瞬間ではなく見比べて決めるのは、ひとり用・ホスト・ゲスト・観戦のどれでも、同じ動きを出すため（ゲストは、ホストの返事が来るまで、買えたか分からない）。
// 画面に頼らない計算だけを置く（tests/client で確かめる）。
import type { GearKind, Good, GoodGroup, Member } from "../core";

/** 1人の持ち物の写し。cards＝デッキの枚数 */
export interface Held { coin: number; weapon: string | null; armor: string | null; items: readonly string[]; cards: number; relics: readonly string[] }
/** ある瞬間の店。key＝どの店か、fav＝得意な品（置き場所が変わる）、held＝全員の持ち物（何人目か → 持ち物） */
export interface Shelf { key: string; fav?: GoodGroup; stock: readonly Good[]; held: Readonly<Record<number, Held>> }
/** old＝買い替えで引き取られた装備。i＝持ち物の何番目か */
export type Trade = { t: "buy"; who: number; good: Good; old: string | null } | { t: "sell"; who: number; slot: GearKind; i: number; id: string };

/** いまの店を写し取る。core は持ち物を直接書きかえるので、写しておかないと「前」が残らない */
export function takeShelf(key: string, stock: readonly Good[], members: Readonly<Record<number, Member>>, fav?: GoodGroup): Shelf
{
    const held = Object.entries(members).map(([p, m]): [string, Held] => [p, { coin: m.coin, weapon: m.weapon, armor: m.armor, items: [...m.items], cards: m.deck.length, relics: [...m.relics] }]);
    return { key, fav, stock: [...stock], held: Object.fromEntries(held) };
}

/** その品を、この人が手に入れたか */
function got(a: Held, b: Held, g: Good): boolean
{
    if (g.kind === "card") return b.cards > a.cards;
    if (g.kind === "relic") return b.relics.includes(g.id) && !a.relics.includes(g.id);
    if (g.kind === "item") return b.items.length > a.items.length && b.items[b.items.length - 1] === g.id;
    return b[g.kind] === g.id && (a[g.kind] !== g.id || a.coin !== b.coin);      // 同じ武器に買い替えたときは、名前では分からないので、お金の動きで見る
}

/** 前と後の間にあった売り買い。売ったことは、見ている人（me）の分だけ（ほかの人の荷物は、画面に並んでいない） */
export function tradesSince(prev: Shelf, next: Shelf, me: number): Trade[]
{
    const out: Trade[] = [];
    for (const good of prev.stock)
    {
        if (next.stock.some(g => g.sid === good.sid)) continue;
        const who = Object.keys(next.held).map(Number).find(p => { const a = prev.held[p], b = next.held[p]; return a && b && got(a, b, good); });
        if (who !== undefined) out.push({ t: "buy", who, good, old: good.kind === "weapon" || good.kind === "armor" ? prev.held[who]?.[good.kind] ?? null : null });
    }
    const a = prev.held[me], b = next.held[me];
    if (!a || !b || b.coin <= a.coin || out.some(x => x.who === me)) return out;      // お金が増えていなければ、売ったのではなく、捨てた
    if (a.weapon && !b.weapon) out.push({ t: "sell", who: me, slot: "weapon", i: 0, id: a.weapon });
    else if (a.armor && !b.armor) out.push({ t: "sell", who: me, slot: "armor", i: 0, id: a.armor });
    else if (b.items.length < a.items.length)
    {
        const k = a.items.findIndex((id, i) => id !== b.items[i]);
        out.push({ t: "sell", who: me, slot: "item", i: k, id: a.items[k] as string });
    }
    return out;
}

/** 自分の荷物の列で、左から何番目に並ぶか（武器・防具・アイテムの順。持っていない所は詰める） */
export function bagIndex(h: Held, slot: GearKind, i: number): number
{
    const gear = (h.weapon ? 1 : 0) + (h.armor ? 1 : 0);
    return slot === "weapon" ? 0 : slot === "armor" ? (h.weapon ? 1 : 0) : gear + i;
}
