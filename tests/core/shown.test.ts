// 手札のカードに出る攻撃の数が、いま出したときに、本当に当たる数と同じか。カードもパッシブも、いまの data の全部で確かめる（1枚ずつ確かめていたころは、パッシブで倍になる分などが、手札の数に入っていなかった）
import { describe, expect, it } from "vitest";
import { CARD_DEFS, PASSIVES, atkBonus, handAttack, isAttack, playCard, type CardDef, type PassiveFx } from "../../src/core";
import { HIT, WALL, card, fight, lost, type Fight } from "./one-fight";

/** 1枚で何回も当たる・ほかのダメージも出る・守りが足りないと当たらないカードは、減った体力から「1回分」が分からないので、ここでは見ない */
const MANY: (keyof CardDef)[] = ["hits", "xHits", "xSum", "handHits", "hpHits", "untilMiss", "discardHits", "needBlock", "poisonDmg"];
const ONE = CARD_DEFS.filter(d => !d.retired && isAttack(card({ id: d.id })) && !MANY.some(k => d[k]));
/** 攻撃の数を変えるパッシブ */
const FX: PassiveFx[] = ["multiAtk", "quarterMult", "chargeDmg", "streakAtk", "luckDmg", "lowLuckDmg", "betDmg", "coinLuckPer", "missLuck", "lowLuck"], PAS = [undefined, ...PASSIVES.filter(p => FX.some(k => p.fx[k])).map(p => p.id)];
/** 戦いの様子。数えて強くなるカードや、次の攻撃の＋が、どれも働くようにする */
const SCENES: [string, { hp?: number; block?: number }, (t: Fight) => void][] = [
    ["はじまったばかり", {}, () => undefined],
    ["体力が半分より下で、いろいろ重なっている", { hp: 14, block: 12 }, t => { t.s.charge = 5; Object.assign(t.s.pst!, { streak: 2, coinUp: 10, hurtN: 1, bufN: 2, tauntN: 1, healSum: 9, parN: 1 }); t.b.luck = { 0: 30 }; t.b.bonus = { 0: { a: 3, g: 2 } }; t.b.atkd = [0]; }],
    ["体力がほとんど無く、運まかせがはずれたあと", { hp: 8 }, t => { Object.assign(t.s.pst!, { missed: true, missN: 1, streak: 0 }); t.s.pwx = { ...t.s.pwx, nextAtk: 4, nextMult: 2 }; t.s.dbl = true; }],
];

describe("手札に出る攻撃の数", () =>
{
    it("どのカードも、どのパッシブでも、いま出したときに当たる数と同じ（敵に何も付いていないとき）", () =>
    {
        expect(ONE.length).toBeGreaterThan(80); expect(PAS.length).toBeGreaterThan(8);
        for (const d of ONE) for (const pas of PAS) for (const [name, o, set] of SCENES)
        {
            const t = fight([{ id: d.id }, HIT, WALL], { ...o, energy: 3, pas: pas ? [pas] : [] }); t.s.pst!.coin = 60; set(t);
            const shown = handAttack(t.b, 0, 0) + atkBonus(t.b, 0);
            if (playCard(t.b, 0, 0)) expect(lost(t.b), d.name + "・" + (pas ?? "パッシブ無し") + "・" + name).toBe(shown);
        }
    });
});
