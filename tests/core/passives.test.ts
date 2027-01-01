import { describe, expect, it } from "vitest";
import { useFixedNumbers } from "./fixed";
import floors from "../../data/floors.json";
import { ACTIVES, Action, Battle, Card, EnemySpec, PASSIVES, PassiveFx, Run, Rng, SAVE_VERSION, activesOf, addLuck, applyAction, atkBonus, battleOf, beginRound, cardCost, cardDef, chanceNow, endRound, endTurn, grdBonus, joinBattle, luckOf, maxHpOf, newBattle, newRun, nextAtkOf, nextFloor, parseAction, parseSave, passiveDef, passiveOptions, picking, playCard, previewHit, priceFor, restHeal, restPay, sceneOf, serialize, startSoloBattle, usePassive, viewFor } from "../../src/core";

useFixedNumbers();
/*
 * パッシブ180個が、説明文（data/passives.json の text）のとおりに働くかの確かめ。
 * 数字は、強さの調整に左右されないように、決まった数字（fixed/numbers.json）で見る。いまの data/ の数字と説明文が合っているかは numbers.test.ts で見る。
 * 期待する数は、コードではなく、文から手で出している。1つのパッシブに1つ以上の確かめを必ず置く（無いと落ちる）。
 */
const P = floors.player;

/** いつも同じ目が出る乱数（％の判定で v が出る。v が成功率より小さければ成功） */
class Fixed extends Rng { constructor(private v: number) { super(1); } override next(): number { return (this.v + 0.5) / 100; } }
const roll = (v: number): Rng => new Fixed(v);
const MISS = roll(99);

const A: Card = { a: 6, g: 0, n: 0 }, G: Card = { a: 0, g: 5, n: 0 };
const card = (c: string | Card): Card => { if (typeof c !== "string") return { ...c }; const d = cardDef(c)!; return { a: d.a, g: d.g, n: 0, id: c }; };

interface Opt { n?: number; hp?: number; coin?: number; dmg?: number; to?: "self" | "one" | "all"; foes?: number; max?: number; kind?: "solo" | "boss"; keep?: boolean }
/** 0番の人が ids を持って戦いに入り、最初の番が始まったところ。手札は空にしておく（keep なら配られたまま） */
function fight(ids: string[], o: Opt = {}): Battle
{
    const spec: EnemySpec = { name: "まと", max: o.max ?? 500, pat: [[o.dmg ?? 0, o.to ?? "self"]] };
    const b = newBattle(o.kind ?? "solo", spec, []), rng = new Rng(3), deck = Array.from({ length: 30 }, () => ({ ...A }));
    if ((o.foes ?? 1) > 1) b.mobs = Array.from({ length: (o.foes ?? 1) - 1 }, (_, i) => ({ name: "手下" + i, max: 500, hp: 500, pat: [[o.dmg ?? 0, "self"]] as [number, "self"][] }));
    for (let p = 0; p < (o.n ?? 1); p++) joinBattle(b, p, deck, rng, p === 0 ? (o.hp ?? P.hp) : P.hp, p === 0 ? ids : [], p === 0 ? (o.coin ?? 0) : 0);
    beginRound(b, rng, {});
    if (!o.keep) for (const q of b.ps) b.st[q]!.hand = [];
    return b;
}
const me = (b: Battle, p = 0) => b.st[p]!;
/** 手札にそのカードを足して、すぐ出す（エネルギーが足りなければ足す） */
function cast(b: Battle, c: string | Card, o: { p?: number; rng?: Rng; e?: number; pay?: boolean } = {}): void
{
    const p = o.p ?? 0, s = me(b, p), h = card(c);
    if (!o.pay) s.energy = Math.max(s.energy, 9);
    s.hand.push(h);
    if (!playCard(b, p, s.hand.length - 1, o.rng, o.e)) throw new Error("カードを出せない：" + JSON.stringify(c));
}
/** そのカードで、敵の体力が減った量 */
function hit(b: Battle, c: string | Card, o: { p?: number; rng?: Rng; e?: number } = {}): number { const h = b.enemy.hp; cast(b, c, o); return h - b.enemy.hp; }
/** そのカードを出して、エネルギーが減った量（カードの効果でもらった分も入る） */
function spend(b: Battle, c: string | Card, o: { rng?: Rng } = {}): number { me(b).energy = 20; cast(b, c, o); return 20 - me(b).energy; }
/** 番を終えて、次の番の始まりまで進める（手札は空にする。keep なら配られたまま） */
function turn(b: Battle, keep = false): void
{
    for (const p of b.ps) endTurn(b, p);
    endRound(b); beginRound(b, new Rng(5), {});
    if (!keep) for (const p of b.ps) me(b, p).hand = [];
}
/** 敵の番だけ行い、0番の人の体力が減った量 */
function hurtBy(b: Battle): number { const h = b.hp[0]!; endTurn(b, 0); endRound(b); return h - b.hp[0]!; }
const seq = (b: Battle, n: number, c: string | Card = A): number[] => Array.from({ length: n }, () => hit(b, c));

/** 挑戦（ひとり）。パッシブを持った状態で、マップの場面から始める */
function run1(ids: string[], coin = 0): Run { const r = newRun(5, 1); r.picks = {}; r.members[0]!.passives = [...ids]; r.members[0]!.coin = coin; return r; }
const act = (r: Run, a: Action, p = 0) => { const x = applyAction(r, p, a); if (!x.ok) throw new Error(x.reason); return x; };
/** ひとりの戦いに勝って、増えたコインと体力 */
function winOnce(ids: string[]): { coin: number; hp: number }
{
    const r = run1(ids); r.members[0]!.hp = 20; startSoloBattle(r, 0);
    const b = battleOf(r, 0)!; b.enemy.hp = 1; b.st[0]!.hand = [{ ...A }];
    act(r, { t: "card", i: 0 });
    return { coin: r.members[0]!.coin, hp: r.members[0]!.hp };
}
/** 宝箱を1つ開けて、増えたコイン */
function chest(ids: string[]): number
{
    const r = run1(ids), [x, y] = r.floor.pos[0]!;
    r.floor.map.tiles[y]![x]!.type = "chest"; r.floor.map.tiles[y]![x]!.loot = [{ ...A }];
    r.ev[0] = { type: "chest", choices: [{ ...A }], at: [x, y], back: [x, y] };
    act(r, { t: "event", c: "pick", i: 0 });
    return r.members[0]!.coin;
}
/** ギャンブルマス（当たれば＋10、外れれば－10）を、種を変えて何度も行い、出たコインの増減を数える */
function gamble(ids: string[]): { win: number; diffs: number[] }
{
    const diffs = new Set<number>(); let win = 0;
    for (let s = 1; s <= 400; s++)
    {
        const r = newRun(s, 1); r.picks = {}; r.members[0]!.passives = [...ids]; r.members[0]!.coin = 50;
        const [x, y] = r.floor.pos[0]!; r.ev[0] = { type: "mystery", eid: "e5", at: [x, y], back: [x, y] } as Run["ev"][number];
        act(r, { t: "event", c: "opt", i: 0 });
        const d = r.members[0]!.coin - 50; diffs.add(d); if (d > 0) win++;
    }
    return { win, diffs: [...diffs].sort((a, b) => a - b) };
}
/** 倒れる攻撃を体力1で耐えるパッシブ（1戦に1回） */
const endure = (id: string) => (): void => { const b = fight([id], { hp: 5, dmg: 10 }); turn(b); expect(b.hp[0]).toBe(1); expect(b.down).toEqual([]); endTurn(b, 0); endRound(b); expect(b.hp[0]).toBe(0); expect(b.down).toEqual([0]); };
const firstAttackCheap = (id: string) => (): void => { const b = fight([id]); expect(spend(b, A)).toBe(0); expect(spend(b, A)).toBe(1); turn(b); expect(spend(b, A)).toBe(0); };
const drawMore = (id: string) => (): void => { const b = fight([id], { keep: true }); expect(me(b).hand.length).toBe(P.hand + 1); turn(b, true); expect(me(b).hand.length).toBe(P.hand + 1); };
const startPoison = (id: string) => (): void => { const b = fight([id], { foes: 2 }); expect(b.poison).toBe(2); expect(b.mobs![0]!.poison).toBe(2); };
const hurtStart = (id: string) => (): void => { const b = fight([id]); expect(b.hp[0]).toBe(P.hp - 3); expect(hit(b, A)).toBe(9); turn(b); expect(b.hp[0]).toBe(P.hp - 3); expect(hit(b, A)).toBe(9); };
const rest = (id: string, plus: number) => (): void => { const r = run1([id]); r.members[0]!.hp = 1; restHeal(r, 0); expect(r.members[0]!.hp).toBe(1 + P.heal + plus); };
const moreHp = (id: string, plus: number) => (): void => { expect(maxHpOf({ passives: [id] })).toBe(P.hp + plus); const b = fight([id], { hp: P.hp }); cast(b, "k40"); expect(b.hp[0]).toBe(P.hp + plus); };
const healThenHit = (id: string, c: string) => (): void => { const b = fight([id]); cast(b, c); expect(hit(b, A)).toBe(9); expect(hit(b, A)).toBe(6); };

const T: Record<string, () => void> = {
    // ---- キリ ----
    "kiri-1A": () => { expect(hit(fight(["kiri-1A"]), "k1")).toBe(10); expect(hit(fight(["kiri-1A"]), A)).toBe(6); },
    "kiri-1B": () => { const b = fight(["kiri-1B"], { keep: true }); expect(me(b).hand.length).toBe(P.hand + 1); turn(b, true); expect(me(b).hand.length).toBe(P.hand); },
    "kiri-1C": firstAttackCheap("kiri-1C"),
    "kiri-2A": () => { const b = fight(["kiri-2A"]); expect([1, 2, 3, 4].map(() => spend(b, A))).toEqual([1, 1, 0, 1]); },
    "kiri-2B": () => { const b = fight(["kiri-2B"]); expect(seq(b, 4)).toEqual([6, 7, 8, 9]); turn(b); expect(hit(b, A)).toBe(6); },
    "kiri-2C": () => { const b = fight(["kiri-2C"]); expect(hit(b, "k1")).toBe(8); expect(hit(b, { ...card("k1"), n: 1 })).toBe(12); },
    "kiri-3A": () => { const b = fight(["kiri-3A"]); expect(hit(b, "k1")).toBe(12); expect(hit(b, A)).toBe(6); },
    "kiri-3B": () => { const b = fight(["kiri-3B"], { dmg: 10 }); turn(b); expect(b.hp[0]).toBe(P.hp); turn(b); expect(b.hp[0]).toBe(P.hp - 10); },
    "kiri-3C": () => { const b = fight(["kiri-3C"]); seq(b, 5); turn(b); expect(me(b).energy).toBe(P.energy + 2); seq(b, 4); turn(b); expect(me(b).energy).toBe(P.energy); },
    // ---- ザクロ ----
    "zakuro-1A": () => { const b = fight(["zakuro-1A"]); cast(b, "k21"); expect(b.bleed).toEqual([{ dmg: 4, turns: 3 }]); },
    "zakuro-1B": () => { const b = fight(["zakuro-1B"]); seq(b, 2); expect(b.bleed).toEqual([{ dmg: 1, turns: 2 }]); },
    "zakuro-1C": () => { const b = fight(["zakuro-1C"]); seq(b, 2); expect(b.poison).toBe(2); },
    "zakuro-2A": () => { const b = fight(["zakuro-2A"]); expect(hit(b, A)).toBe(6); b.bleed = [{ dmg: 1, turns: 2 }]; expect(hit(b, A)).toBe(8); },
    "zakuro-2B": () => { const b = fight(["zakuro-2B"], { hp: 20 }); b.bleed = [{ dmg: 8, turns: 1 }]; turn(b); expect(b.hp[0]).toBe(22); },
    "zakuro-2C": () => { const b = fight(["zakuro-2C"], { foes: 2 }); b.enemy.hp = 3; b.bleed = [{ dmg: 1, turns: 2 }]; cast(b, A, { e: 0 }); expect(b.coinGain?.[0]).toBe(3); b.mobs![0]!.hp = 3; cast(b, A, { e: 1 }); expect(b.coinGain?.[0]).toBe(3); },
    "zakuro-3A": () => { const b = fight(["zakuro-3A"]); cast(b, "k21"); expect(b.bleed).toEqual([{ dmg: 3, turns: 4 }]); },
    "zakuro-3B": () => { const b = fight(["zakuro-3B"], { foes: 2 }); b.enemy.hp = 3; b.bleed = [{ dmg: 2, turns: 2 }]; cast(b, A, { e: 0 }); expect(b.mobs![0]!.bleed).toEqual([{ dmg: 2, turns: 2 }]); },
    "zakuro-3C": () => { const b = fight(["zakuro-3C"], { foes: 2 }); expect(b.bleed).toEqual([{ dmg: 2, turns: 3 }]); expect(b.mobs![0]!.bleed).toEqual([{ dmg: 2, turns: 3 }]); },
    // ---- カンナ ----
    "kanna-1A": () => { const b = fight(["kanna-1A"]); cast(b, "k15"); expect(b.hp[0]).toBe(P.hp - 4); },
    "kanna-1B": rest("kanna-1B", 3),
    "kanna-1C": () => { expect(hurtBy(fight(["kanna-1C"], { dmg: 10 }))).toBe(9); expect(hurtBy(fight(["kanna-1C"], { dmg: 0 }))).toBe(0); },
    "kanna-2A": () => { const b = fight(["kanna-2A"]); cast(b, "k15"); expect(hit(b, A)).toBe(9); expect(hit(b, A)).toBe(6); },
    "kanna-2B": () => { const b = fight(["kanna-2B"], { hp: 20 }); expect(b.hp[0]).toBe(22); turn(b); expect(b.hp[0]).toBe(24); },
    "kanna-2C": () => { const b = fight(["kanna-2C"]); cast(b, "k50"); expect(me(b).block).toBe(5); },
    "kanna-3A": endure("kanna-3A"),
    "kanna-3B": () => { const b = fight(["kanna-3B"]); expect(spend(b, "k15")).toBe(0); expect(spend(b, "k15")).toBe(1); turn(b); expect(spend(b, "k15")).toBe(0); },
    "kanna-3C": () => { const b = fight(["kanna-3C"]); expect(hit(b, A)).toBe(6); cast(b, "k15"); expect(hit(b, A)).toBe(11); cast(b, "k15"); expect(hit(b, A)).toBe(14); turn(b); expect(hit(b, A)).toBe(14); },
    // ---- ザンク ----
    "zanku-1A": () => { expect(hit(fight(["zanku-1A"], { hp: 20 }), A)).toBe(8); expect(hit(fight(["zanku-1A"], { hp: 21 }), A)).toBe(6); },
    "zanku-1B": () => { const b = fight(["zanku-1B"]); expect(seq(b, 7)).toEqual([6, 7, 8, 9, 10, 11, 11]); turn(b); expect(hit(b, A)).toBe(11); },
    "zanku-1C": hurtStart("zanku-1C"),
    "zanku-2A": () =>
    {
        // エネルギーと引く枚数は最初の番から、守りが付かないのは2番目の番から
        const b = fight(["zanku-2A"], { keep: true });
        expect([me(b).energy, me(b).hand.length]).toEqual([P.energy + 1, P.hand + 1]); cast(b, G); expect(me(b).block).toBe(5);
        for (let k = 0; k < 2; k++) { turn(b, true); expect([me(b).energy, me(b).hand.length]).toEqual([P.energy + 1, P.hand + 1]); cast(b, G); expect(me(b).block).toBe(0); }
    },
    "zanku-2B": () => { const b = fight(["zanku-2B"]); expect(usePassive(b, 0, "actDouble", MISS)).toBe(true); cast(b, G); expect(me(b).block).toBe(5); expect(hit(b, A)).toBe(12); expect(hit(b, A)).toBe(6); expect(usePassive(b, 0, "actDouble", MISS)).toBe(false); },
    "zanku-2C": () => { const b = fight(["zanku-2C"], { dmg: 7 }); turn(b); expect(hit(b, A)).toBe(13); expect(hit(b, A)).toBe(6); turn(b); turn(b); expect(hit(b, A)).toBe(16); },
    "zanku-3A": () => { expect(hit(fight(["zanku-3A"], { hp: 10 }), A)).toBe(12); expect(hit(fight(["zanku-3A"], { hp: 11 }), A)).toBe(6); },
    "zanku-3B": () => { const b = fight(["zanku-3B"], { hp: 5, dmg: 10 }); expect(hurtBy(b)).toBe(5); expect(b.enemy.hp).toBe(500 - 20); expect(b.down).toEqual([0]); const c = fight(["zanku-3B"], { hp: 5, dmg: 10 }); c.enemy.hp = 20; hurtBy(c); expect(c.enemy.hp).toBe(0); expect(c.hp[0]).toBe(1); expect(c.down).toEqual([]); },
    "zanku-3C": () => { const b = fight(["zanku-3C"]); cast(b, "k15", { rng: MISS }); expect(me(b).hand.length).toBe(1); cast(b, A, { rng: MISS }); expect(me(b).hand.length).toBe(1); },
    // ---- ノア ----
    "noa-1A": () =>
    {
        const win = (block: number, hp: number): number => { const r = run1(["noa-1A"]); r.members[0]!.hp = hp; startSoloBattle(r, 0); const b = battleOf(r, 0)!; b.enemy.hp = 1; me(b).block = block; me(b).hand = [{ ...A }]; act(r, { t: "card", i: 0 }); return r.members[0]!.hp; };
        expect([win(5, 20), win(0, 20), win(5, P.hp - 1)]).toEqual([23, 20, P.hp]);
    },
    "noa-1B": () => { const b = fight(["noa-1B"]); for (const n of [5, 14, 19]) { cast(b, G); expect(me(b).block).toBe(n); } turn(b); cast(b, G); expect(me(b).block).toBe(5); cast(b, A); expect(me(b).block).toBe(5); cast(b, G); expect(me(b).block).toBe(14); },
    "noa-1C": () => { const b = fight(["noa-1C"]); cast(b, G); expect(me(b).block).toBe(7); },
    "noa-2A": () => { const b = fight(["noa-2A"], { dmg: 4 }); cast(b, G); cast(b, G); turn(b); expect(me(b).block).toBe(3); },
    "noa-2B": () => { const b = fight(["noa-2B"]); cast(b, G); expect(cardCost(b, 0, A)).toBe(1); cast(b, G); expect(cardCost(b, 0, G)).toBe(1); expect(spend(b, A)).toBe(0); expect(spend(b, A)).toBe(1); turn(b); expect(spend(b, A)).toBe(1); cast(b, G); cast(b, G); expect(spend(b, A)).toBe(1); },
    "noa-2C": () =>
    {
        const next = (o: Opt, g: number, second = 0): number => { const b = fight(["noa-2C"], o); if (second) b.mobs![0]!.pat = [[second, "self"]]; for (let i = 0; i < g; i++) cast(b, G); turn(b, true); return me(b).hand.length - P.hand; };
        expect([next({ dmg: 10 }, 2), next({ dmg: 10 }, 1), next({ dmg: 0 }, 2), next({ dmg: 5, foes: 2 }, 2), next({ dmg: 5, foes: 2 }, 2, 12)]).toEqual([1, 0, 0, 1, 0]);   // 全部防いだ／足りない／攻撃されていない／2体とも防いだ／2体目が通った
    },
    "noa-3A": () => { const b = fight(["noa-3A"], { dmg: 25 }); for (let i = 0; i < 3; i++) cast(b, G); expect(hurtBy(b)).toBe(5); const c = fight(["noa-3A"], { dmg: 25 }); cast(c, G); cast(c, G); expect(hurtBy(c)).toBe(15); },
    "noa-3B": () => { const b = fight(["noa-3B"]); cast(b, G); cast(b, G); endTurn(b, 0); endRound(b); expect(b.enemy.hp).toBe(495); },
    "noa-3C": endure("noa-3C"),
    // ---- ダリオ ----
    "dario-1A": () => { const b = fight(["dario-1A"], { dmg: 5 }); cast(b, "k26"); hurtBy(b); expect(b.enemy.hp).toBe(500 - 9); const c = fight(["dario-1A"], { dmg: 5 }); hurtBy(c); expect(c.enemy.hp).toBe(500); },
    "dario-1B": () => { const b = fight(["dario-1B"], { dmg: 1 }); turn(b); expect(hit(b, A)).toBe(7); for (let i = 0; i < 6; i++) turn(b); expect(hit(b, A)).toBe(11); },
    "dario-1C": () => { const b = fight(["dario-1C"], { dmg: 5 }); turn(b); expect(b.enemy.hp).toBe(498); turn(b); expect(b.enemy.hp).toBe(496); },
    "dario-2A": () => { const b = fight(["dario-2A"], { dmg: 5 }); turn(b); expect(b.enemy.hp).toBe(497); },
    "dario-2B": () => { const f = (hp: number): number => { const b = fight(["dario-2B"], { hp, dmg: 5 }); cast(b, "k26"); hurtBy(b); return 500 - b.enemy.hp; }; expect(f(20)).toBe(11); expect(f(30)).toBe(6); },
    "dario-2C": () => { const b = fight(["dario-2C"]); cast(b, "k26"); expect(me(b).block).toBe(11); cast(b, G); expect(me(b).block).toBe(16); },
    "dario-3A": () => { const b = fight(["dario-3A"], { dmg: 10 }); expect(hurtBy(b)).toBe(10); expect(b.enemy.hp).toBe(495); },
    "dario-3B": () => { const b = fight(["dario-3B"], { dmg: 5 }); cast(b, "k26"); turn(b, true); expect(me(b).hand.length).toBe(P.hand + 1); turn(b, true); expect(me(b).hand.length).toBe(P.hand); },
    "dario-3C": () => { const b = fight(["dario-3C"], { dmg: 5, foes: 2 }); cast(b, "k26"); turn(b); expect(me(b).energy).toBe(P.energy + 1); turn(b); expect(me(b).energy).toBe(P.energy); },
    // ---- ベルタ ----
    "berta-1A": () => { const b = fight(["berta-1A"]); cast(b, G); turn(b); expect(me(b).energy).toBe(P.energy + 1); cast(b, G); cast(b, A); turn(b); expect(me(b).energy).toBe(P.energy); turn(b); expect(me(b).energy).toBe(P.energy + 1); turn(b); expect(me(b).energy).toBe(P.energy); },      // 3回目からは、1戦の上限（2回）を過ぎている
    "berta-1B": () => { const b = fight(["berta-1B"], { hp: 20 }), l = [1, 2, 3, 4, 5].map(() => { cast(b, G); cast(b, G); const hp = b.hp[0]; turn(b); return hp; }); expect(l).toEqual([21, 22, 23, 23, 23]);
        const full = fight(["berta-1B"]); cast(full, G); turn(full); full.hp[0] = 20; cast(full, G); expect(full.hp[0]).toBe(21); },      // 満タンで回復しなかった番は、上限に数えない
    "berta-1C": () => { const b = fight(["berta-1C"]); b.enemy.pat = [[3, "self"], [9, "self"], [9, "self"]]; const l = [1, 2, 3, 4].map(() => { turn(b); return me(b).block; }); expect(l).toEqual([5, 5, 0, 5]); b.stun = 2; turn(b); expect(me(b).block).toBe(0); expect(me(fight(["berta-1C"])).block).toBe(0); },
    "berta-2A": () => { const b = fight(["berta-2A"], { n: 2 }); cast(b, "k3"); expect(me(b).block).toBe(6); expect(me(b, 1).block).toBe(4); },
    "berta-2B": () => { const b = fight(["berta-2B"], { dmg: 20 }); cast(b, "k11"); expect(hurtBy(b)).toBe(9); expect(hurtBy(fight(["berta-2B"], { dmg: 20 }))).toBe(20); },
    "berta-2C": () => { const b = fight(["berta-2C"], { dmg: 7 }); cast(b, G); cast(b, G); expect(hit(b, A)).toBe(6); turn(b); expect(nextAtkOf(b, 0)).toBe(5); expect(hit(b, A)).toBe(11); expect(hit(b, A)).toBe(6); },
    "berta-3A": () => { const b = fight(["berta-3A"]); expect(spend(b, "k11")).toBe(0); },
    "berta-3B": () => { const b = fight(["berta-3B"], { hp: 20 }); expect(me(b).block).toBe(10); },
    "berta-3C": () => { const b = fight(["berta-3C"], { hp: 5, dmg: 10 }); turn(b); expect(b.hp[0]).toBe(1); expect(me(b).block).toBe(10); turn(b); expect(b.hp[0]).toBe(1); },
    // ---- レイ ----
    "rei-1A": () =>
    {
        const b = fight(["rei-1A"]); b.enemy.pat = [[5, "self"], [9, "self"], [9, "self"], [9, "self"]];                  // 次の番は 9（前は5なので違う）→ 9（同じ）→ 9（1戦に1回なので、もう効かない）
        const l = [1, 2, 3].map(() => { turn(b); return [b.parry?.includes(0) ?? false, previewHit(b, 0)]; }); expect(l).toEqual([[false, 9], [true, 0], [false, 9]]);
        const two = fight(["rei-1A"], { n: 2 }); two.enemy.pat = [[7, "one"], [7, "one"], [7, "one"]]; turn(two); expect(two.parry).toBeUndefined(); turn(two); expect(two.parry).toEqual([0]);   // 仲間が狙われた番には、使わない
        const none = fight(["rei-1A"]); turn(none); expect(none.parry).toBeUndefined();                                // 攻撃してこない番（0ダメージ）は、数えない
    },
    "rei-1B": () => { const left = (n: number, foes = 1): number => { const b = fight(["rei-1B"], { dmg: 10, foes }); me(b).hand = Array.from({ length: n }, () => ({ ...A })); expect(previewHit(b, 0)).toBe(n >= 2 ? 6 * foes : 10 * foes); return hurtBy(b); }; expect([left(0), left(1), left(2), left(5), left(2, 2)]).toEqual([10, 10, 6, 6, 12]); },
    "rei-1C": () => { const b = fight(["rei-1C"], { dmg: 10 }); turn(b); expect(b.hp[0]).toBe(P.hp); turn(b); expect(b.hp[0]).toBe(P.hp - 10); },
    "rei-2A": () => { const b = fight(["rei-2A"], { dmg: 10 }); cast(b, "k28"); hurtBy(b); expect(b.enemy.hp).toBe(495); },
    "rei-2B": () => { const b = fight(["rei-2B"], { dmg: 10 }); cast(b, "k28"); turn(b); expect(me(b).energy).toBe(P.energy + 1); },
    "rei-2C": () => { const next = (parry: boolean, foes = 1): number => { const b = fight(["rei-2C"], { dmg: 10, foes }); if (parry) b.parry = [0]; turn(b, true); return me(b).hand.length - P.hand; }; expect([next(true), next(true, 2), next(false)]).toEqual([1, 1, 0]); },
    "rei-3A": () => { const b = fight(["rei-3A"], { dmg: 10, foes: 3 }); turn(b); expect(b.hp[0]).toBe(P.hp); turn(b); expect(b.hp[0]).toBe(P.hp - 30); },
    "rei-3B": () => { const b = fight(["rei-3B"], { dmg: 10 }); cast(b, "k28"); expect(hurtBy(b)).toBe(0); expect(b.enemy.hp).toBe(490); },
    "rei-3C": () => { const b = fight(["rei-3C"], { dmg: 10 }); cast(b, "k28"); turn(b); expect(hit(b, A)).toBe(12); expect(hit(b, A)).toBe(6); },
    // ---- ヴィオ ----
    "vio-1A": () => { const b = fight(["vio-1A"]); cast(b, "k31"); expect(hit(b, A)).toBe(9); },
    "vio-1B": () => { const b = fight(["vio-1B"], { n: 2 }); expect(hit(b, A)).toBe(7); expect(hit(b, A, { p: 1 })).toBe(7); turn(b); expect(hit(b, A, { p: 1 })).toBe(7); },
    "vio-1C": () => { const b = fight(["vio-1C"]); expect(spend(b, "k31")).toBe(1); expect(spend(b, "k31")).toBe(2); },
    "vio-2A": () => { const b = fight(["vio-2A"]); cast(b, "k31"); expect(hit(b, A)).toBe(11); expect(hit(b, A)).toBe(8); },
    "vio-2B": () => { const b = fight(["vio-2B"]); cast(b, "k33"); expect(me(b).block).toBe(0); cast(b, "k32"); expect(me(b).block).toBe(3); cast(b, "k31"); expect(me(b).block).toBe(6); },
    "vio-2C": drawMore("vio-2C"),
    "vio-3A": () => { const b = fight(["vio-3A"]); expect(spend(b, "k31")).toBe(2); expect(spend(b, "k31")).toBe(1); expect(spend(b, "k31")).toBe(2); },
    "vio-3B": () => { const b = fight(["vio-3B"]); cast(b, "k31"); cast(b, G); expect(me(b).block).toBe(6); },
    "vio-3C": () => { const b = fight(["vio-3C"]); usePassive(b, 0, "actFree", MISS); expect(cardCost(b, 0, card("k31"))).toBe(0); expect(spend(b, "k31")).toBe(0); expect(spend(b, "k31")).toBe(2); },
    // ---- クロエ ----
    "kuroe-1A": () => { const b = fight(["kuroe-1A"]); expect(me(b).energy).toBe(P.energy + 1); turn(b); expect(me(b).energy).toBe(P.energy + 1); me(b).energy = 0; turn(b); expect(me(b).energy).toBe(P.energy); },
    "kuroe-1B": () => { const b = fight(["kuroe-1B"]); expect(me(b).energy).toBe(P.energy + 1); turn(b); expect(me(b).energy).toBe(P.energy); },
    "kuroe-1C": () => { const b = fight(["kuroe-1C"]); cast(b, "k33"); expect(me(b).charge).toBe(12); },
    "kuroe-2A": () => { const b = fight(["kuroe-2A"]); cast(b, "k33"); expect(spend(b, A)).toBe(0); expect(spend(b, A)).toBe(1); },
    "kuroe-2B": () => { const b = fight(["kuroe-2B"]); cast(b, "k34"); turn(b); expect(hit(b, A)).toBe(9); turn(b); expect(hit(b, A)).toBe(6); },
    "kuroe-2C": () => { const b = fight(["kuroe-2C"], { n: 2 }); expect(spend(b, "k35")).toBe(0); expect(me(b, 1).energy).toBe(P.energy + 1); },
    "kuroe-3A": () => { const b = fight(["kuroe-3A"]); turn(b); expect(me(b).energy).toBe(P.energy + 3); turn(b); expect(me(b).energy).toBe(P.energy + 3); const c = fight(["kuroe-1A", "kuroe-3A"]); turn(c); expect(me(c).energy).toBe(P.energy + 3); },
    "kuroe-3B": () => { const b = fight(["kuroe-3B"]); cast(b, "k33"); expect(hit(b, A)).toBe(21); expect(hit(b, A)).toBe(6); },
    "kuroe-3C": () => { const b = fight(["kuroe-3C"]); me(b).hand = [card(G), card(G)]; expect(usePassive(b, 0, "actRedraw", new Rng(1))).toBe(true); expect(me(b).hand).toEqual([A, A]); expect(me(b).disc).toEqual([G, G]); expect(usePassive(b, 0, "actRedraw", new Rng(1))).toBe(false); },
    // ---- ヨハン ----
    "yohan-1A": () => { const b = fight(["yohan-1A"]); cast(b, "k36"); expect(b.poison).toBe(5); },
    "yohan-1B": () => { const b = fight(["yohan-1B"], { foes: 2 }); expect([b.weak, b.mobs![0]!.weak]).toEqual([2, 2]); cast(b, "k37"); expect(b.weak).toBe(3); },
    "yohan-1C": startPoison("yohan-1C"),
    "yohan-2A": () => { const b = fight(["yohan-2A"]); expect(hit(b, A)).toBe(6); b.poison = 1; expect(hit(b, A)).toBe(8); },
    "yohan-2B": () => { const b = fight(["yohan-2B"]); expect(hit(b, A)).toBe(6); b.stun = 1; expect(hit(b, A)).toBe(10); b.weak = 1; expect(hit(b, A)).toBe(10); b.stun = 0; expect(hit(b, A)).toBe(10); },
    "yohan-2C": () => { const b = fight(["yohan-2C"]); expect(spend(b, "k36")).toBe(0); expect(spend(b, "k163")).toBe(1); expect(spend(b, A)).toBe(1); },
    "yohan-3A": () => { const b = fight(["yohan-3A"], { foes: 2 }); expect([b.poison, b.mobs![0]!.poison]).toEqual([2, 2]); turn(b); expect([b.poison, b.mobs![0]!.poison]).toEqual([3, 3]); b.enemy.hp = 3; b.poison = 4; cast(b, A, { e: 0 }); expect(b.mobs![0]!.poison).toBe(7); },
    "yohan-3B": () => { const b = fight(["yohan-3B"], { dmg: 10 }); b.poison = 3; expect(hurtBy(b)).toBe(7); expect(hurtBy(fight(["yohan-3B"], { dmg: 10 }))).toBe(10); },
    "yohan-3C": () => { const b = fight(["yohan-3C"]); cast(b, "k36"); cast(b, "k37"); expect(b.coinGain?.[0]).toBe(4); },
    // ---- トモエ ----
    "tomoe-1A": () => { expect(hit(fight(["tomoe-1A"]), A)).toBe(8); },
    "tomoe-1B": () => { const b = fight(["tomoe-1B"]); expect(seq(b, 6)).toEqual([6, 7, 8, 9, 10, 10]); },
    "tomoe-1C": firstAttackCheap("tomoe-1C"),
    "tomoe-2A": () => { expect(hit(fight(["tomoe-2A"]), A)).toBe(9); const b = fight(["tomoe-2A"], { n: 2 }); expect(hit(b, A)).toBe(6); expect(hit(b, A, { p: 1 })).toBe(9); },
    "tomoe-2B": () => { const b = fight(["tomoe-2B"]); expect(seq(b, 2)).toEqual([6, 6]); turn(b); expect(hit(b, A)).toBe(8); turn(b); expect(hit(b, A)).toBe(7); turn(b); turn(b); expect(hit(b, A)).toBe(6); },
    "tomoe-2C": () => { const b = fight(["tomoe-2C"]); seq(b, 2); expect(me(b).block).toBe(4); },
    "tomoe-3A": () => { const b = fight(["tomoe-3A"]); for (let i = 0; i < 2; i++) cast(b, A, { rng: MISS }); expect(me(b).hand.length).toBe(0); cast(b, A, { rng: MISS }); expect(me(b).hand.length).toBe(1); },
    "tomoe-3B": () => { expect(hit(fight(["tomoe-1A", "tomoe-3B"]), A)).toBe(10); expect(hit(fight(["tomoe-2A", "tomoe-3B"]), A)).toBe(12); },
    "tomoe-3C": () => { expect(hit(fight(["tomoe-1A", "tomoe-3C"], { hp: 30 }), A)).toBe(10); expect(hit(fight(["tomoe-3C"], { hp: 10 }), A)).toBe(12); expect(hit(fight(["tomoe-3C"]), A)).toBe(6); },
    // ---- ユノ ----
    "yuno-1A": () => { const b = fight(["yuno-1A"], { hp: 10 }); cast(b, "k186"); expect(b.hp[0]).toBe(20); },
    "yuno-1B": () => { expect(winOnce(["yuno-1B"]).hp).toBe(23); expect(winOnce([]).hp).toBe(20); },
    "yuno-1C": () => { const b = fight(["yuno-1C"], { hp: 10 }); expect(spend(b, "k5")).toBe(1); expect(spend(b, "k186")).toBe(0); expect(spend(b, "k217")).toBe(0); expect(spend(b, A)).toBe(1); },      // 1のカードは0になる（変更前は、最低1で効かなかった）
    "yuno-2A": () => { const b = fight(["yuno-2A"], { n: 2, hp: 20 }); cast(b, "k186"); expect([atkBonus(b, 0), atkBonus(b, 1)]).toEqual([2, 2]); cast(b, A); cast(b, "k217"); turn(b); expect([atkBonus(b, 0), atkBonus(b, 1)]).toEqual([4, 4]); },      // 反転回復も回復カード。攻撃では増えず、番が変わっても残る
    "yuno-2B": () => { const b = fight(["yuno-2B"], { n: 2 }); b.hp[1] = 5; cast(b, "k186"); expect(me(b, 1).block).toBe(3); expect(me(b).block).toBe(0); },
    "yuno-2C": () => { const b = fight(["yuno-2C"], { hp: 20 }); expect(b.hp[0]).toBe(21); turn(b); expect(b.hp[0]).toBe(22); },
    "yuno-3A": healThenHit("yuno-3A", "k186"),
    "yuno-3B": () => { const b = fight(["yuno-3B"], { hp: P.hp - 3 }); cast(b, "k186"); expect(b.hp[0]).toBe(P.hp); expect(me(b).block).toBe(5); },
    "yuno-3C": () => { const b = fight(["yuno-3C"], { hp: 5 }); usePassive(b, 0, "actHeal2", MISS); cast(b, "k186"); expect(b.hp[0]).toBe(21); cast(b, "k186"); expect(b.hp[0]).toBe(29); },
    // ---- カルロ ----
    "carlo-1A": () => { const b = fight(["carlo-1A"], { n: 2 }); expect(b.summons ?? []).toEqual([]); b.hp[1] = 0; b.down = [1]; cast(b, "k41"); expect(b.hp[1]).toBe(35); const c = fight(["carlo-1A"]); expect(c.summons!.map(m => [m.name, m.a, m.turns, m.ghost])).toEqual([["亡霊", 4, 3, true]]); },      // 亡霊は、1人で戦うときだけ
    "carlo-1B": moreHp("carlo-1B", 6),
    "carlo-1C": () => { const b = fight(["carlo-1C"], { n: 2 }); b.hp[1] = 0; b.down = [1]; expect(spend(b, "k41")).toBe(2); expect(cardCost(b, 0, card("k196"))).toBe(0); expect(cardCost(b, 0, card("k198"))).toBe(2); expect(cardCost(b, 0, card("k366"))).toBe(1); expect(cardCost(b, 0, card("k39"))).toBe(2); expect(cardCost(b, 0, A)).toBe(1); },      // 還る魂は「1戦1回」の蘇生カードだが、下がるのは1つだけ
    "carlo-2A": () => { const b = fight(["carlo-2A"]); expect(me(b).block).toBe(6); turn(b); expect(me(b).block).toBe(0); },
    "carlo-2B": () => { const b = fight(["carlo-2B"], { n: 2, dmg: 5, to: "all", kind: "boss" }); b.hp[1] = 3; turn(b); expect(b.down).toEqual([1]); expect(hit(b, A)).toBe(11); turn(b); expect(hit(b, A)).toBe(11); const c = fight(["carlo-2B"]), l: number[] = []; for (let i = 0; i < 4; i++) { cast(c, "k196"); l.push(hit(c, A)); } expect(l).toEqual([8, 10, 12, 12]); },
    "carlo-2C": () => { const b = fight(["carlo-2C"], { hp: 5, dmg: 35 }); turn(b); expect(b.hp[0]).toBe(30); expect(b.down).toEqual([]); endTurn(b, 0); endRound(b); expect(b.down).toEqual([0]); },
    "carlo-3A": () => { const b = fight(["carlo-3A"], { n: 2 }); b.hp[1] = 0; b.down = [1]; cast(b, "k41"); expect(me(b, 1).block).toBe(30); const c = fight(["carlo-3A"]); cast(c, "k196"); expect(me(c).block).toBe(5); },
    "carlo-3B": () => { const b = fight(["carlo-3B"], { n: 2 }); b.hp[1] = 0; b.down = [1]; cast(b, "k41", { rng: MISS }); expect(me(b).hand.length).toBe(2); const c = fight(["carlo-3B"]); cast(c, "k196", { rng: MISS }); expect(me(c).hand.length).toBe(2); },
    "carlo-3C": endure("carlo-3C"),
    // ---- マリン ----
    "marin-1A": () => { const b = fight(["marin-1A"]); expect(b.summons!.map(m => [m.name, m.turns])).toEqual([["子狼", 3]]); cast(b, "k206"); endTurn(b, 0); endRound(b); expect(b.enemy.hp).toBe(500 - 5 - 5); },
    "marin-1B": () => { const b = fight(["marin-1B"]); expect(b.summons!.map(m => m.turns)).toEqual([4]); cast(b, "k206"); expect(b.summons!.map(m => m.turns)).toEqual([4, 4]); turn(b); expect(b.enemy.hp).toBeLessThan(500); },
    "marin-1C": () => { const b = fight(["marin-1C"], { dmg: 10 }); expect(hurtBy(b)).toBe(8); expect(hurtBy(fight([], { dmg: 10 }))).toBe(10); b.summons = []; expect(hurtBy(b)).toBe(10); },
    "marin-2A": () => { const b = fight(["marin-2A"]); expect(hit(b, A)).toBe(6); cast(b, "k206"); cast(b, "k206"); expect(hit(b, A)).toBe(8); },
    "marin-2B": () => { const b = fight(["marin-2B"]); cast(b, "k206"); expect(b.summons![0]!.turns).toBe(4); },
    "marin-2C": () => { const b = fight(["marin-2C"]); expect(me(b).block).toBe(0); cast(b, "k206"); turn(b); expect(me(b).block).toBe(3); },
    "marin-3A": () => { const b = fight(["marin-3A"]); cast(b, "k206"); endTurn(b, 0); endRound(b); expect(b.enemy.hp).toBe(494); },
    "marin-3B": () => { const b = fight(["marin-3B"]); expect(spend(b, "k206")).toBe(0); expect(spend(b, A)).toBe(1); },
    "marin-3C": () => { const b = fight(["marin-3C"]); cast(b, "k206"); turn(b); expect(b.summons![0]!.turns).toBe(2); expect(usePassive(b, 0, "actSummon", MISS)).toBe(true); expect(b.summons!.map(m => m.turns)).toEqual([3, 3]); expect(usePassive(b, 0, "actSummon", MISS)).toBe(false); },
    // ---- ネロ ----
    "nero-1A": () => { const b = fight(["nero-1A"], { hp: 10 }); expect(hit(b, "k217")).toBe(6 + 3); expect(hit(b, "k186")).toBe(3); expect(b.hp[0]).toBe(18); expect(hit(b, A)).toBe(6); },
    "nero-1B": drawMore("nero-1B"),
    "nero-1C": startPoison("nero-1C"),
    "nero-2A": () => { const b = fight(["nero-2A"]); b.poison = 3; expect(hit(b, "k217")).toBe(9); },
    "nero-2B": healThenHit("nero-2B", "k217"),
    "nero-2C": () => { const b = fight(["nero-2C"]); cast(b, "k217"); expect(me(b).block).toBe(3); },
    "nero-3A": () => { const b = fight(["nero-3A"], { hp: 10 }); expect(hit(b, "k186")).toBe(8); expect(b.hp[0]).toBe(18); expect(hit(b, "k217")).toBe(6); expect(b.hp[0]).toBe(21); },
    "nero-3B": () => { const b = fight(["nero-3B"], { hp: 10, foes: 2 }); cast(b, "k217", { e: 0 }); expect(b.hp[0]).toBe(10); b.enemy.hp = 3; cast(b, "k217", { e: 0 }); expect(b.hp[0]).toBe(15); },
    "nero-3C": () => { const b = fight(["nero-3C"], { hp: 10, foes: 2 }); usePassive(b, 0, "actHealAoe", MISS); cast(b, "k186"); expect(b.enemy.hp).toBe(492); expect(b.mobs![0]!.hp).toBe(492); expect(b.hp[0]).toBe(18); cast(b, "k186"); expect(b.enemy.hp).toBe(492); },
    // ---- ジャック（k13＝成功率50％・攻撃14） ----
    "jack-1A": () => { const b = fight(["jack-1A"]); expect([hit(b, A, { rng: roll(29) }), me(b).pst!.crit]).toEqual([12, true]); expect([hit(b, A, { rng: roll(30) }), me(b).pst!.crit]).toEqual([6, undefined]); expect(hit(b, "k13", { rng: roll(29) })).toBe(14); expect(hit(b, A)).toBe(6); },
    "jack-1B": () => { const flip = (n: number): Battle => { const b = newBattle("solo", { name: "まと", max: 500, pat: [[0, "self"]] }, []); joinBattle(b, 0, [A, A, A], new Rng(3), P.hp, ["jack-1B"]); beginRound(b, roll(n), {}); return b; }; const x = flip(49), y = flip(50); expect([me(x).pst!.flip, hit(x, A), me(x).block]).toEqual(["atk", 9, 0]); expect([me(y).pst!.flip, hit(y, A), me(y).block]).toEqual(["def", 6, 8]); turn(x); expect(hit(x, A)).toBe(9); turn(y); expect(me(y).block).toBe(0); },
    "jack-1C": () => { const go = (n?: number): unknown[] => { const b = fight(["jack-1C"]), h = b.enemy.hp; endTurn(b, 0); endRound(b, n === undefined ? undefined : roll(n)); const lost = h - b.enemy.hp; beginRound(b, new Rng(5), {}); return [lost, me(b).hand.length - P.hand, me(b).pst!.dice]; }; expect([go(49), go(50), go()]).toEqual([[6, 0, true], [0, 1, false], [0, 0, undefined]]); },
    "jack-2A": () => { const b = fight(["jack-2A"]); const n = (): number => me(b).hand.length; let was = n(); expect(hit(b, "k13", { rng: roll(69) })).toBe(0); expect(n()).toBe(was + 1); was = n(); expect(hit(b, "k13", { rng: roll(69) })).toBe(14); expect(n()).toBe(was); expect(hit(b, "k13", { rng: roll(69) })).toBe(0); },
    "jack-2B": () => { const b = fight(["jack-2B"]); cast(b, "k13", { rng: roll(0) }); expect(me(b).block).toBe(0); cast(b, "k13", { rng: MISS }); expect(me(b).block).toBe(3); },
    "jack-2C": () => { const b = fight(["jack-2C"]); expect([1, 2, 3, 4, 5, 6].map(() => hit(b, "k13", { rng: roll(0) }))).toEqual([14, 16, 18, 20, 22, 22]); cast(b, "k13", { rng: MISS }); expect(hit(b, "k13", { rng: roll(0) })).toBe(14); },
    "jack-3A": () => { const f = (ids: string[]): number => { const b = fight(ids); b.luck = { 0: 90 }; return hit(b, "k13", { rng: MISS }); }; expect(f(["jack-3A"])).toBe(14); expect(f([])).toBe(0); },
    "jack-3B": () => { const b = fight(["jack-3B"]); expect(spend(b, "k13", { rng: roll(0) })).toBe(0); expect(spend(b, "k13", { rng: MISS })).toBe(1); },
    "jack-3C": () => { const b = fight(["jack-3C"]); usePassive(b, 0, "actHit", MISS); expect(hit(b, "k13", { rng: MISS })).toBe(14); expect(hit(b, "k13", { rng: MISS })).toBe(0); },
    // ---- トビ ----
    "tobi-1A": () => { const b = fight(["tobi-1A"]); expect(hit(b, "k13", { rng: roll(59) })).toBe(14); expect(hit(b, "k13", { rng: roll(60) })).toBe(0); turn(b); expect(hit(b, "k13", { rng: roll(59) })).toBe(14); },
    "tobi-1B": () => { const b = fight(["tobi-1B"]), go = (n: number): void => { endTurn(b, 0); endRound(b); beginRound(b, roll(n), {}); }; go(29); expect(cardCost(b, 0, card("k15"))).toBe(0); expect(spend(b, A)).toBe(0); expect(spend(b, A)).toBe(1); go(30); expect(spend(b, A)).toBe(1); go(0); go(99); expect(spend(b, A)).toBe(1); },
    "tobi-1C": () => { const b = fight(["tobi-1C"]); expect(hit(b, A)).toBe(6); expect(hit(b, A)).toBe(6); expect(grdBonus(b, 0)).toBe(3); cast(b, G); expect(me(b).block).toBe(8); cast(b, G); expect(me(b).block).toBe(13); expect(atkBonus(b, 0)).toBe(3); expect(hit(b, A)).toBe(9); turn(b); cast(b, G); expect(me(b).block).toBe(5); turn(b); expect(hit(b, A)).toBe(6); },
    "tobi-2A": () => { const b = fight(["tobi-2A"]); cast(b, "k48"); expect(b.luck?.[0]).toBe(20); },
    "tobi-2B": () => { const b = fight(["tobi-2B"]); cast(b, "k13", { rng: MISS }); cast(b, "k13", { rng: MISS }); expect(hit(b, "k13", { rng: roll(59) })).toBe(14); expect(hit(b, "k13", { rng: roll(60) })).toBe(0); },
    "tobi-2C": () => { const b = fight(["tobi-2C"]); cast(b, "k48"); expect(me(b).block).toBe(4); },
    "tobi-3A": () => { const b = fight(["tobi-3A"]); b.luck = { 0: 30 }; expect(hit(b, "k13", { rng: roll(0) })).toBe(18); b.luck = { 0: 29 }; expect(hit(b, "k13", { rng: roll(0) })).toBe(14); },
    "tobi-3B": () => { const b = fight(["tobi-3B"]); expect(spend(b, "k48")).toBe(0); expect(spend(b, "k48")).toBe(1); },
    "tobi-3C": () => { const b = fight(["tobi-3C"]); expect(hit(b, "k13", { rng: MISS })).toBe(14); expect(hit(b, "k13", { rng: MISS })).toBe(0); },
    // ---- ロッタ ----
    "lotta-1A": () => { expect(winOnce(["lotta-1A"]).coin).toBe(winOnce([]).coin + 3); },
    "lotta-1B": () => { const base = chest([]); expect(base).toBeGreaterThan(0); expect(chest(["lotta-1B"])).toBe(Math.floor(base * 1.3 + 0.5)); },
    "lotta-1C": () => { expect(me(fight(["lotta-1C"], { coin: 35 })).block).toBe(3); const b = fight(["lotta-1C"], { coin: 100 }); expect(me(b).block).toBe(5); turn(b); expect(me(b).block).toBe(5); },
    "lotta-2A": () => { const w0 = gamble([]).win, w1 = gamble(["lotta-2A"]).win; expect(w1 - w0).toBeGreaterThan(400 * 0.08); expect(w1 - w0).toBeLessThan(400 * 0.22); },
    "lotta-2B": () =>
    {
        expect(gamble(["lotta-2B"]).diffs).toEqual([-10, 20]);
        const b = fight(["lotta-2B"], { coin: 30 }), up = cardDef("k264")!.coin! + 2; cast(b, "k264"); expect(b.coinGain![0]).toBe(up); cast(b, "k381"); expect(b.coinGain![0]).toBe(up - cardDef("k381")!.payCoin!);      // 戦いの中で増えるたび＋2。払うときは、多くならない
    },
    "lotta-2C": () => { expect(priceFor({ weapon: null, armor: null, items: [], relics: [], passives: ["lotta-2C"] }, 100)).toBe(90); expect(priceFor({ weapon: null, armor: null, items: [], relics: [], passives: ["lotta-2C"] }, 0)).toBe(0); },
    "lotta-3A": () => { expect(hit(fight(["lotta-3A"], { coin: 35 }), A)).toBe(9); expect(hit(fight(["lotta-3A"], { coin: 500 }), A)).toBe(14); },
    "lotta-3B": () =>
    {
        const r = run1(["lotta-3B"], 12), m = r.members[0]!, [x, y] = r.floor.pos[0]!; m.hp = 20;
        r.ev[0] = { type: "rest", at: [x, y], back: [x, y] } as Run["ev"][number];
        act(r, { t: "event", c: "pay" }); expect(m.coin).toBe(7); expect(m.hp).toBe(25); expect(r.ev[0]).toBeDefined();
        act(r, { t: "event", c: "pay" }); expect(m.coin).toBe(2); expect(m.hp).toBe(30);
        expect(applyAction(r, 0, { t: "event", c: "pay" }).ok).toBe(false);
        act(r, { t: "event", c: "heal" }); expect(m.hp).toBe(Math.min(P.hp, 30 + P.heal));
        expect(restPay({ ...m, passives: [], coin: 50, hp: 5 })).toBeNull();
    },
    "lotta-3C": () =>
    {
        expect(gamble(["lotta-3C"]).diffs).toEqual([-5, 10]); for (const [coin, luck] of [[1, 0], [9, 4], [35, 10]] as const) expect(luckOf(fight(["lotta-3C"], { coin }), 0), "コイン" + coin).toBe(luck);
        const b = fight(["lotta-3C"], { coin: 7 }), pct = (): number => chanceNow(b, 0, card("k13")), base = cardDef("k13")!.gamble!.pct; expect(pct()).toBe(base + 3);      // いま持っているコインで決まる：増えると上がり、払うと下がる。ほかの上乗せとも、2回数えずに足される
        cast(b, "k264"); expect(pct()).toBe(base + 4); cast(b, "k381"); expect(pct()).toBe(base + 2); cast(b, "k253"); expect(luckOf(b, 0)).toBe(2 + cardDef("k253")!.luck!);
        const c = fight(["lotta-3C"], { coin: 20 }); addLuck(c, 0, -8); expect(luckOf(c, 0)).toBe(2); me(c).pst!.coin = 5; expect(luckOf(c, 0)).toBe(0); addLuck(c, 0, 10); expect(luckOf(c, 0)).toBe(4);      // コインの分を「笑いの渦」で使ったあと、コインを払っても、もとの成功率より下がらない
    },
    // ---- ノエル（k50＝成功率65％・体力10を賭けて攻撃30） ----
    "noel-1A": () => { const b = fight(["noel-1A"]); cast(b, "k50"); expect(b.hp[0]).toBe(P.hp - 8); expect(me(b).block).toBe(3); cast(b, "k15"); expect(b.hp[0]).toBe(P.hp - 13); expect(me(b).block).toBe(3); },
    "noel-1B": () => { expect(hit(fight(["noel-1B"], { hp: 20 }), "k13")).toBe(18); expect(hit(fight(["noel-1B"], { hp: 21 }), "k13")).toBe(14); expect(hit(fight(["noel-1B"], { hp: 20 }), A)).toBe(6); },
    "noel-1C": hurtStart("noel-1C"),
    "noel-2A": () => { const b = fight(["noel-2A"]); cast(b, "k50", { rng: roll(0) }); expect(b.hp[0]).toBe(P.hp); cast(b, "k50", { rng: MISS }); expect(b.hp[0]).toBe(P.hp - 10); },
    "noel-2B": () => { const b = fight(["noel-2B"]); expect(hit(b, "k50")).toBe(36); expect(hit(b, "k13")).toBe(14); },
    "noel-2C": () => { const b = fight(["noel-2C"]); expect(spend(b, "k50")).toBe(1); expect(cardCost(b, 0, card("k282"))).toBe(0); expect(spend(b, "k14")).toBe(2); },
    "noel-3A": () => { const b = fight(["noel-3A"]); cast(b, "k50"); expect(me(b).block).toBe(0); turn(b); expect(me(b).block).toBe(20); turn(b); expect(me(b).block).toBe(0); },
    "noel-3B": () => { expect(hit(fight(["noel-3B"], { hp: 20 }), "k13", { rng: roll(79) })).toBe(14); expect(hit(fight(["noel-3B"], { hp: 21 }), "k13", { rng: roll(79) })).toBe(0); },
    "noel-3C": () => { const b = fight(["noel-3C"]); for (let i = 0; i < 2; i++) { cast(b, "k50", { rng: MISS }); expect(b.hp[0]).toBe(P.hp); } cast(b, "k50", { rng: roll(0) }); expect(b.hp[0]).toBe(P.hp - 10); },
};

describe("パッシブ：180個が、説明文のとおりに働く", () =>
{
    it("20キャラ×3階×3つ。全部に効果の数値と、確かめがある", () =>
    {
        expect(PASSIVES.length).toBe(180);
        expect(PASSIVES.filter(d => !d.fx || Object.values(d.fx).some(n => !(n! > 0)) || Object.keys(d.fx).length === 0).map(d => d.id)).toEqual([]);
        expect(PASSIVES.filter(d => !T[d.id]).map(d => d.id)).toEqual([]);
        for (const ch of new Set(PASSIVES.map(d => d.char))) for (const f of [1, 2, 3]) expect(passiveOptions(ch, f).map(d => d.slot)).toEqual(["A", "B", "C"]);
    });
    for (const d of PASSIVES) it(d.id + " " + d.name, () => T[d.id]!());
});

describe("パッシブを選ぶ", () =>
{
    const pick = (r: Run, p: number, i: number) => applyAction(r, p, { t: "passive", id: passiveOptions(r.members[p]!.char, r.picks[p]![0]!)[i]!.id });
    it("階の最初に、3つから1つ選ぶ。選ぶまで歩けない。選んだら変えられない", () =>
    {
        const r = newRun(5, 1), [x, y] = r.floor.pos[0]!;
        expect(sceneOf(r, 0)).toBe("passive"); expect(picking(r, 0)).toBe(true);
        expect(applyAction(r, 0, { t: "move", x: x + 1, y }).ok).toBe(false);
        expect(pick(r, 0, 1).ok).toBe(true);
        expect(r.members[0]!.passives).toEqual([passiveOptions(r.members[0]!.char, 1)[1]!.id]); expect(sceneOf(r, 0)).toBe("map");
        expect(applyAction(r, 0, { t: "passive", id: passiveOptions(r.members[0]!.char, 1)[0]!.id }).ok).toBe(false);
    });
    it("ほかのキャラのもの・先の階のもの・無いものは選べない", () =>
    {
        const r = newRun(5, 2), ch = r.members[0]!.char;
        for (const id of [passiveOptions(r.members[1]!.char, 1)[0]!.id, passiveOptions(ch, 2)[0]!.id, "なぞ"]) expect(applyAction(r, 0, { t: "passive", id }).ok).toBe(false);
        expect(r.members[0]!.passives).toEqual([]);
    });
    it("前の階のものは残り、次の階でまた1つ選ぶ。3階では3つが働く", () =>
    {
        const r = newRun(5, 1);
        for (let f = 1; f <= 3; f++) { expect(r.picks[0]).toEqual([f]); expect(pick(r, 0, 0).ok).toBe(true); if (f < 3) nextFloor(r); }
        expect(r.members[0]!.passives).toEqual([1, 2, 3].map(f => passiveOptions(r.members[0]!.char, f)[0]!.id));
        startSoloBattle(r, 0); expect(battleOf(r, 0)!.st[0]!.pas).toEqual(r.members[0]!.passives);
    });
    it("仲間は、自分の分を別々に選ぶ。先に選んだ人から歩ける", () =>
    {
        const r = newRun(5, 2); pick(r, 0, 0);
        expect(sceneOf(r, 0)).toBe("map"); expect(sceneOf(r, 1)).toBe("passive"); expect(r.members[1]!.passives).toEqual([]);
    });
    it("体力の上限が増えるものを選ぶと、いまの体力も同じだけ増える", () =>
    {
        const r = newRun(5, 1); r.members[0]!.char = "carlo"; expect(pick(r, 0, 1).ok).toBe(true);
        expect(maxHpOf(r.members[0]!)).toBe(P.hp + 6); expect(r.members[0]!.hp).toBe(P.hp + 6);
    });
    it("選べない・壊れた操作は、通信の読み取りで落とす", () =>
    {
        expect(parseAction({ t: "passive", id: "kiri-1A" })).toEqual({ t: "passive", id: "kiri-1A" });
        expect(parseAction({ t: "passive", id: 5 })).toBeNull(); expect(parseAction({ t: "skill", k: "なぞ" })).toBeNull();
        expect(parseAction({ t: "skill", k: "actHit" })).toEqual({ t: "skill", k: "actHit" }); expect(parseAction({ t: "event", c: "pay" })).toMatchObject({ t: "event", c: "pay" });
    });
});

describe("パッシブとセーブ（版7）", () =>
{
    it("保存して読んでも、選んだもの・選んでいない階・戦いの途中の数えが戻る", () =>
    {
        const r = run1(["kiri-2B", "zanku-1B"]); r.picks = { 0: [2] }; startSoloBattle(r, 0);
        const b = battleOf(r, 0)!; b.enemy.hp = 300; b.st[0]!.hand = [{ ...A }, { ...A }]; act(r, { t: "card", i: 0 });
        const back = parseSave(serialize(r)); if (!back.ok) throw new Error(back.reason);
        expect(back.run).toEqual(r);
        act(r, { t: "card", i: 0 }); act(back.run, { t: "card", i: 0 }); expect(back.run).toEqual(r);
    });
    it("版6（パッシブが無い）のセーブは、いまの階までの分を選べる形で読める。戦いの途中なら、終わってから選ぶ", () =>
    {
        const r = run1([]); r.floorIndex = 1; startSoloBattle(r, 0);
        const old = JSON.parse(serialize(r)); delete old.picks; old.v = 6; for (const m of Object.values(old.members) as { passives?: unknown }[]) delete m.passives;
        const back = parseSave(JSON.stringify(old)); if (!back.ok) throw new Error(back.reason);
        expect(back.run.v).toBe(SAVE_VERSION); expect(back.run.picks[0]).toEqual([1, 2]); expect(sceneOf(back.run, 0)).toBe("battle");
        const b = battleOf(back.run, 0)!; b.enemy.hp = 1; b.st[0]!.hand = [{ ...A }]; act(back.run, { t: "card", i: 0 });
        expect(sceneOf(back.run, 0)).toBe("event"); act(back.run, { t: "event", c: "pick", i: 0 }); expect(sceneOf(back.run, 0)).toBe("passive");
    });
});

describe("ボタンで使うパッシブ", () =>
{
    it("どのキャラのどれがボタンか。構えたものは、もう一度押すとやめられ、使ったことにならない", () =>
    {
        expect(PASSIVES.flatMap(d => activesOf([d.id]).map(x => x.k)).sort()).toEqual([...ACTIVES].sort());
        const r = run1(["zanku-2B"]); startSoloBattle(r, 0); const b = battleOf(r, 0)!; b.enemy.hp = 300;
        act(r, { t: "skill", k: "actDouble" }); expect(b.st[0]!.pst!.arm).toEqual(["actDouble"]);
        act(r, { t: "skill", k: "actDouble" }); expect(b.st[0]!.pst!.arm).toEqual([]);
        b.st[0]!.hand = [{ ...A }]; act(r, { t: "card", i: 0 }); expect(b.enemy.hp).toBe(294);
        act(r, { t: "skill", k: "actDouble" }); expect(applyAction(r, 0, { t: "skill", k: "actFree" }).ok).toBe(false);
    });
});

describe("亡霊（1人で戦うときの蘇生カード）", () =>
{
    const can = (b: Battle, c: string): boolean => { const s = me(b); s.energy = 9; s.hand = [card(c)]; return playCard(b, 0, 0); };
    it("蘇生カードで亡霊を呼ぶ。毎番の終わりに攻撃し、3番で去る", () =>
    {
        const b = fight([]); cast(b, "k196"); expect(b.summons).toMatchObject([{ name: "亡霊", a: 3, turns: 3, owner: 0 }]);
        const left = [1, 2, 3, 4].map(() => { turn(b); return 500 - b.enemy.hp; }); expect(left).toEqual([3, 6, 9, 9]); expect(b.summons).toEqual([]);
    });
    it("蘇生カードは、どれも1人で出せる。強いカードほど、強い亡霊", () =>
    {
        const all = (id: string): number => { const b = fight([]); expect(can(b, id), id).toBe(true); return b.summons!.reduce((n, m) => n + m.a * m.turns, 0); };
        expect(["k196", "k197", "k41", "k198", "k199", "k229"].map(all)).toEqual([9, 15, 24, 30, 30, 48]);
    });
    it("自分が倒れるカード（命の献上）は、1人では、体力を失って守りを得る（変更前は、出せなかった）", () => { const b = fight([]); expect(can(b, "k42")).toBe(true); expect([b.hp[0], b.down.length]).toEqual([P.hp - 8, 0]); expect(me(b).block).toBe(20); });
    it("仲間といっしょのときは、いままでどおり：倒れた仲間がいれば蘇生、いなければ出せない。亡霊は出ない", () =>
    {
        const b = fight([], { n: 2 }); expect(can(b, "k196")).toBe(false);
        b.hp[1] = 0; b.down = [1]; expect(can(b, "k196")).toBe(true); expect(b.hp[1]).toBe(5); expect(b.summons ?? []).toEqual([]);
    });
    it("操作として出すと、亡霊が現れたと知らせる", () =>
    {
        const r = run1([]); startSoloBattle(r, 0); const b = battleOf(r, 0)!; b.enemy.hp = 300; b.st[0]!.hand = [card("k196")];
        expect(act(r, { t: "card", i: 0 }).note.msg).toBe("墓守の祈り：亡霊が現れた。いっしょに戦ってくれる。");
        const back = parseSave(serialize(r)); expect(back.ok && back.run).toEqual(r);
    });
});

describe("画面に出す数", () =>
{
    it("攻撃・守りの＋、次の攻撃の＋、コストは、実際に出したときと同じ", () =>
    {
        const b = fight(["zanku-1B", "berta-2C", "vio-3B"]); b.bonus = { 0: { a: 2, g: 1 } };
        cast(b, G); cast(b, A); turn(b); cast(b, "k31");
        const up = atkBonus(b, 0), next = nextAtkOf(b, 0); expect(next).toBeGreaterThan(0); expect(hit(b, A)).toBe(6 + up + next);
        const g = grdBonus(b, 0), before = me(b).block; cast(b, G); expect(me(b).block - before).toBe(5 + g);
    });
    it("いろいろな組み合わせで最後まで戦っても、体力やエネルギーがおかしな数にならない", () =>
    {
        const rng = new Rng(11), keys = new Set<PassiveFx>();
        for (let k = 0; k < 400; k++)
        {
            const ids = [1, 2, 3].map(f => rng.pick(PASSIVES.filter(d => d.floor === f)).id);
            for (const id of ids) for (const f of Object.keys(passiveDef(id)!.fx) as PassiveFx[]) keys.add(f);
            const b = fight(ids, { n: 1 + rng.int(3), foes: 1 + rng.int(3), max: 80, dmg: 9, coin: rng.int(90) }), max = maxHpOf({ passives: ids });
            const pool = ["k1", "k3", "k11", "k15", "k21", "k26", "k28", "k31", "k33", "k36", "k50", "k13", "k48", "k186", "k206", "k217", A, G];
            for (let t = 0; t < 12 && b.enemy.hp > 0 && b.hp[0]! > 0; t++)
            {
                for (const a of activesOf(ids)) usePassive(b, 0, a.k, rng);
                for (let c = 0; c < 4; c++) { const s = me(b); s.hand.push(card(rng.pick(pool))); playCard(b, 0, s.hand.length - 1, rng, rng.int(3)); }
                const s = me(b);
                for (const n of [b.hp[0]!, s.energy, s.block, b.enemy.hp, atkBonus(b, 0), grdBonus(b, 0), nextAtkOf(b, 0)]) expect(Number.isInteger(n), ids.join() + " " + n).toBe(true);
                expect(b.hp[0]!).toBeGreaterThan(0); expect(b.hp[0]!).toBeLessThanOrEqual(max); expect(s.energy).toBeGreaterThanOrEqual(0); expect(s.block).toBeGreaterThanOrEqual(0);
                turn(b, true);
            }
        }
        expect(keys.size).toBeGreaterThan(170);
    });
    it("仲間に送る形にしても、自分のパッシブの選び途中は残る", () =>
    {
        const r = newRun(5, 2), v = viewFor(r, 0); expect(v.picks[0]).toEqual([1]); expect(sceneOf(v, 0)).toBe("passive");
    });
});
