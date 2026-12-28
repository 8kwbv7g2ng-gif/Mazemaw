// 手札のカードに出る攻撃の数が、いま出したときに、本当に当たる1回分の数と同じか。いまの data の、攻撃カード全部とパッシブ全部で確かめる（1枚ずつ確かめていたころは、パッシブで倍になる分などが、手札の数に入っていなかった）
import { describe, expect, it } from "vitest";
import { CARD_DEFS, PASSIVES, atkBonus, cardDef, handAttack, isAttack, playCard, weaken, type CardDef, type PassiveFx } from "../../src/core";
import { HIT, WALL, card, fight, lost, type Fight } from "./one-fight";

/** 減った体力から「1回分」が分からないので、全部まとめての確かめでは見ないカード（下の「特別なカード」で見る）：当たるたびに強くなる（千本突き）・使った分をまとめて1回で当てる（星降ろし）・守りが足りないと当たらない（重い一撃）・敵の毒の分も当たる（致死の毒）・出た追い打ちの合計も、最後に当たる（千の連携） */
const SKIP: (keyof CardDef)[] = ["hitsRise", "xSum", "needBlock", "poisonDmg"], ATK = CARD_DEFS.filter(d => !d.retired && isAttack(card({ id: d.id })) && !SKIP.some(k => d[k]) && !(d.followEach && d.followSum));
/** 何回も当たるカード。減った体力が、手札の数のちょうど何回分かになっているかを見る */
const MANY: (keyof CardDef)[] = ["hits", "xHits", "handHits", "hpHits", "untilMiss", "discardHits"];
/** 攻撃の数や当たる回数を変えるパッシブは、どの様子でも確かめる。ほかのパッシブは、いろいろ重なった様子だけ（全部を掛け合わせると、時間がかかりすぎる） */
const FX: PassiveFx[] = ["multiAtk", "mergedHits", "multiHits", "quarterMult", "chargeDmg", "streakAtk", "luckDmg", "lowLuckDmg", "betDmg", "coinLuckPer", "missLuck", "lowLuck"], MAIN = (id: string): boolean => FX.some(k => PASSIVES.find(p => p.id === id)?.fx[k]);
/** 戦いの様子。数えて強くなるカードや、次の攻撃の＋が、どれも働くようにする */
const SCENES: [string, { hp?: number; block?: number }, (t: Fight) => void][] = [
    ["体力が半分より下で、いろいろ重なっている", { hp: 14, block: 12 }, t => { t.s.charge = 5; Object.assign(t.s.pst!, { streak: 2, coinUp: 10, hurtN: 1, bufN: 2, tauntN: 1, healSum: 9, parN: 1 }); t.b.luck = { 0: 30 }; t.b.bonus = { 0: { a: 3, g: 2 } }; t.b.atkd = [0]; }],
    ["はじまったばかり", {}, () => undefined],
    ["体力がほとんど無く、運まかせがはずれたあと", { hp: 8 }, t => { Object.assign(t.s.pst!, { missed: true, missN: 1, streak: 0 }); t.s.pwx = { ...t.s.pwx, nextAtk: 4, nextMult: 2 }; t.s.dbl = true; }],
    ["やけどで、出した瞬間に体力が半分を切る", { hp: 22 }, t => { t.s.ail = { burn: 3 }; }],
    ["弱体", { hp: 30, block: 4 }, t => { t.s.ail = { weak: true }; t.s.charge = 6; }],
];

describe("手札に出る攻撃の数", () =>
{
    // 1つのテストが長くなりすぎないように、カードを5つに分ける（遅い機械だと、時間切れになるため）
    for (const k of [0, 1, 2, 3, 4]) it("いま出したときに当たる、1回分の数と同じ。攻撃カード全部×パッシブ全部で、敵に何も付いていないとき（" + (k + 1) + "／5）", () =>
    {
        const list = ATK.filter((_, i) => i % 5 === k); expect(list.length).toBeGreaterThan(20);
        for (const d of list) for (const pas of [undefined, ...PASSIVES.map(p => p.id)]) for (const [name, o, set] of !pas || MAIN(pas) ? SCENES : SCENES.slice(0, 1))
        {
            const t = fight([{ id: d.id }, HIT, WALL], { ...o, energy: 3, pas: pas ? [pas] : [] }); t.s.pst!.coin = 60; set(t);
            const raw = handAttack(t.b, 0, 0) + atkBonus(t.b, 0), shown = t.s.ail?.weak ? weaken(raw) : raw;
            if (!playCard(t.b, 0, 0)) continue;
            const hit = lost(t.b) - (t.s.pst!.fol ?? 0), many = MANY.some(m => d[m]) || (d.mergeOnly && pas === "kiri-2C"), what = d.name + "・" + (pas ?? "パッシブ無し") + "・" + name;      // fol＝追い打ち・追撃（カードの数には入らない）
            expect(shown, what).toBeGreaterThan(0); expect(many ? hit % shown : hit - shown, what + "：出る " + shown + "・当たる " + hit).toBe(0); expect(hit, what).toBeGreaterThanOrEqual(shown);
        }
    });
    it("数え方が特別なカードも、手札の数は、文の「○ダメージ」の1回分（星降ろしは、support-cards.test.ts で見る）", () =>
    {
        const one = (id: string, block = 0): [number, number] => { const t = fight([{ id }], { block }); t.s.charge = 5; const n = handAttack(t.b, 0, 0); playCard(t.b, 0, 0); return [n, lost(t.b)]; };
        const [rise, all] = one("k55"), n = cardDef("k55")!.hits!; expect([rise, all]).toEqual([cardDef("k55")!.a + 5, rise * n + n * (n - 1) / 2]);      // 千本突き：はじめの1回分。あとは、当たるたび＋1
        const d = cardDef("k103")!, own = d.a + 5; expect([one("k103", d.needBlock! - d.g), one("k103", d.needBlock! - d.g - 1)]).toEqual([[own, own], [own, 0]]);                // 重い一撃：守りが足りたときに当たる数
        for (const [id, k] of [["k181", 1], ["k184", cardDef("k184")!.hits!]] as const) expect(one(id), id).toEqual([cardDef(id)!.a + 5, (cardDef(id)!.a + 5) * k]);                 // 致死の毒（敵に毒が無いとき）・千の連携（追い打ちが無いとき）
    });
});
