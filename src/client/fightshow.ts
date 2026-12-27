// 召喚獣の霊（beast.ts）と運まかせのくじ（reel.ts）の、画面に頼らない計算。テスト（画面なし）からも読めるように分けた
import { CARD_DEFS } from "../core";
import { BEAST, REEL } from "./skin";

/** 絵のある召喚獣の名前。data に新しい召喚獣を足したら、ここと beast.ts の絵にも足す（tests/client/beast.test.ts が、足し忘れを見つける） */
export const BEASTS = ["子狼", "大鷲", "亀", "鳥", "森の主", "天翔ける王", "守護獣", "亡霊", "笛の獣", "子蛇"] as const;
export type Beast = typeof BEASTS[number];

/** 何体いるかで、立つ場所と大きさを変える [まん中 x, 上の端 y, 幅] */
export function beastSpot(i: number, n: number): readonly [number, number, number]
{
    const row = BEAST.spots[Math.min(n, BEAST.spots.length) - 1] ?? [];
    return row[i] ?? row[0] ?? [0, 0, 0];
}

/**
 * 攻撃する霊を、順に敵へ当てる。core の summonAct と同じく、生きている先頭の敵（倒したら、次の霊は次の敵へ）。all＝敵全体に当たる霊（大鷲など。2026-12-27 に足した）。
 * to＝霊ごとの、当たる敵の番号、won＝残りの敵を、全部倒しきるか
 */
export function strikes(beasts: readonly { atk: number; all?: boolean | undefined }[], foes: readonly number[]): { to: number[][]; won: boolean }
{
    const hp = [...foes], to = beasts.map(g =>
    {
        const live = hp.flatMap((h, i) => (h > 0 ? [i] : [])), hit = g.all && live.length ? live : [live[0] ?? 0];
        for (const i of hit) hp[i] = (hp[i] ?? 0) - g.atk;
        return hit;
    });
    return { to, won: hp.every(h => h <= 0) };
}

/** くじを見せるカード：見本で選んだ「手品」と、運まかせの大技（もとの攻撃が REEL.big 以上）。小さい技にも出すと、毎回待たせてしまう */
const REELS: ReadonlySet<string> = new Set(CARD_DEFS.filter(d => d.gamble && (d.id === "k259" || d.a >= REEL.big)).map(d => d.id));
export const hasReel = (id: string | undefined): boolean => id !== undefined && REELS.has(id);
/** 出したカード id と、結果の数字の文（actions.ts の doCard の fx.text。当たれば「－17」、はずれたら「守り ＋8」やカードの名前）から、くじの当たりはずれ。くじを見せないカードなら null */
export const reelOf = (id: string, text: string): boolean | null => hasReel(id) ? /－\d/.test(text) : null;
/** くじがはずれたときに、自分の所に浮かべる文。カードの名前のままだと、「大当たり」がはずれたときに「大当たり」と出てしまう */
export const missText = (text: string): string => text.startsWith("守り") ? text : "はずれ…";

/** i 番目の窓に、最後に止まる絵（0＝コイン・1＝帽子・2＝鳥）。はずれは、2つそろって、最後だけ外れる */
export const stopsAt = (i: number, hit: boolean): number => hit || i < 2 ? 0 : 1;
