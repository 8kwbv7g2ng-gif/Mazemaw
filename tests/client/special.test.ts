// 戦いで、いつ、どの動きを出すか（src/client/special.ts）。本物のルール（core の applyAction）でカードを出して、選ばれた動きを確かめる
import { describe, expect, it } from "vitest";
import { callsBeast, ownMove, type Own, type Ready, readyOf, replyOf, SKILLS, wasOf } from "../../src/client/special";
import { type Drawn, cameAt, drawnOf, wonBack } from "../../src/client/battlediff";
import { type Action, type Battle, type Card, type Note, type PlayerBattle, applyAction, beginRound, bossesFor, CHARACTERS, cardDef, defeated, effDef, endRound, enemiesFor, foeHps, newBattle, newRun, Rng } from "../../src/core";
import { boss, meet } from "../core/meet";
import people from "../../data/characters.json";
import passives from "../../data/passives.json";

const A = (a: number): Card => ({ a, g: 0, n: 0 }), G = (g: number): Card => ({ a: 0, g, n: 0 });
/** 名前から、カードを1枚作る（番号だけだと、何のカードか読めないので）。数の大きさは見ないので、いまの data/cards.json をそのまま使う */
const NAMES = new Map(Array.from({ length: 500 }, (_, i) => "k" + i).flatMap(id => { const d = cardDef(id); return d ? [[d.name, id] as const] : []; }));
function named(name: string): Card
{
    const id = NAMES.get(name), d = cardDef(id);
    if (!id || !d) throw new Error("そんなカードは無い：" + name);
    return { a: d.a, g: d.g, n: 0, id };
}
/** その効果を持つパッシブの番号 */
function pas(fx: string): string
{
    const p = (passives.passives as { id: string; fx?: object }[]).find(x => x.fx && fx in x.fx);
    if (!p) throw new Error("そんなパッシブは無い：" + fx);
    return p.id;
}

interface Stage { b: Battle; me: PlayerBattle; act: (a: Action, spent?: boolean) => Own & { note: Note }; play: (spent?: boolean) => Own & { note: Note } }
/** 戦いの途中を作る。自分は0番、mates＝仲間の人数、foes＝敵の数。play＝手札のいちばん左のカードを、1体目の敵へ出す */
function stage(char: string, hand: (string | Card)[], o: { mates?: number; foes?: number; seed?: number; change?: (b: Battle) => void } = {}): Stage
{
    const n = 1 + (o.mates ?? 0), run = newRun(o.seed ?? 3, n, [char]), b = newBattle("boss", { name: "的", max: 500, pat: [[9, "all"]] }, Array.from({ length: n }, (_, p) => p));
    if ((o.foes ?? 1) > 1) b.mobs = Array.from({ length: (o.foes ?? 1) - 1 }, () => ({ name: "的", max: 500, hp: 500, pat: [[9, "all"]] as [number, "all"][] }));
    const deck = Array.from({ length: 12 }, () => A(1));
    beginRound(b, new Rng(7), Object.fromEntries(b.ps.map(p => [p, deck.map(c => ({ ...c }))])));
    run.boss = b;
    const me = b.st[0] as PlayerBattle;
    me.hand = hand.map(c => typeof c === "string" ? named(c) : { ...c }); me.energy = 9;
    o.change?.(b);
    const act = (a: Action, spent = false): Own & { note: Note } =>
    {
        const was = wasOf(b, 0, a, 0), r = applyAction(run, 0, a);
        if (!r.ok) throw new Error(r.reason);
        return { ...ownMove(char, was, b, 0, r.note.fx, spent), note: r.note };
    };
    return { b, me, act, play: spent => act({ t: "card", i: 0, e: 0 }, spent) };
}

describe("自分の番の動き", () =>
{
    it("20人ぜんぶに、特技の出し方が決まっている", () => { expect(Object.keys(SKILLS).sort()).toEqual(CHARACTERS.map(c => c.id).sort()); });
    it("守りの3人のほかは、どの人のビルドにも、特技の出るカードが4枚はある（ビルドを変えたら、特技の条件も合わせる）", () =>
    {
        for (const c of people.characters)
        {
            const mine = c.build.filter(id => { const d = effDef(named(cardDef(id)?.name ?? "")); return !!d && [true, false].some(dmg => (!dmg || d.a > 0 || !!d.revHeal || !!d.usePoison) && SKILLS[c.id]!.card(d, { dmg, bled: true })); });
            if (["noa", "dario", "rei"].includes(c.id)) expect(mine, c.name).toHaveLength(0); else expect(mine.length, c.name).toBeGreaterThanOrEqual(4);
        }
    });
    it("ふつうの攻撃は「攻撃」、名前のついた攻撃は「魔法」、守りだけなら動かない", () =>
    {
        expect(stage("yuno", [A(6)]).play()).toMatchObject({ name: "attack", foes: [0], hits: true, once: false });
        expect(stage("yuno", ["速攻"]).play()).toMatchObject({ name: "cast", foes: [0], hits: true });
        expect(stage("yuno", [G(5)]).play()).toMatchObject({ name: "", foes: [], hits: false });
    });
    it("敵にかわされても、守りで全部止められても、当たったときと同じ動きで斬りかかる（変更前は、キャラが立ったままだった）", () =>
    {
        const wall = (b: Battle): void => { b.enemy.block = 999; }, moth = (b: Battle): void => { b.enemy.id = "a8"; b.enemy.t = { dodge: 9 }; }, bled = (b: Battle): void => { b.bleed = [{ dmg: 2, turns: 3 }]; };
        for (const [change, text] of [[wall, "防がれた"], [moth, ""]] as const)
        {
            expect(stage("yuno", [A(6)], { change }).play()).toMatchObject({ name: "attack", foes: [0], hits: true, note: { fx: { text } } });
            expect(stage("yuno", ["速攻"], { change }).play()).toMatchObject({ name: "cast", foes: [0], hits: true });
            expect(stage("zakuro", ["傷口をえぐる"], { change: b => { bled(b); change(b); } }).play()).toMatchObject({ name: "special", foes: [0], hits: true });
            expect(stage("yuno", [G(5)], { change }).play()).toMatchObject({ name: "", foes: [], hits: false });
        }
    });
    it("敵に当てるアイテムは、攻撃の動き。カードを出していなくても動く", () =>
    {
        const { b } = stage("vio", []);
        expect(ownMove("vio", null, b, 0, { text: "", side: "me", act: "hit", foes: [0] }, false)).toMatchObject({ name: "attack", foes: [0], hits: true });      // かわされた
        expect(ownMove("vio", null, b, 0, { text: "－9", side: "me", act: "hurt" }, false).name).toBe("");                                                       // 敵の攻撃を受けた知らせでは、動かない
        expect(ownMove("vio", null, b, 0, { text: "－8", side: "enemy", act: "hit", foes: [0] }, false)).toMatchObject({ name: "attack", foes: [0], hits: true });
        expect(ownMove("vio", null, b, 0, { text: "守り ＋8", side: "me" }, false).name).toBe("");
    });
    it("敵に当たる長い特技は、1ターンに1回だけ。2枚目からは「魔法」にして、待たせない", () =>
    {
        const bled = (b: Battle): void => { b.bleed = [{ dmg: 2, turns: 3 }]; };
        expect(stage("zakuro", ["傷口をえぐる"], { change: bled }).play()).toMatchObject({ name: "special", foes: [0], hits: true, once: true });
        expect(stage("zakuro", ["傷口をえぐる"], { change: bled }).play(true)).toMatchObject({ name: "cast", foes: [0], hits: true, once: false });
        expect(stage("zakuro", ["傷口をえぐる"]).play().name).toBe("cast");      // まだ血が出ていない敵には、特技を使わない
    });
    it("毒を付けただけのカードは、付けた敵へ向ける。敵全体なら、ねらった敵を先にして全員へ", () =>
    {
        expect(stage("kuroe", ["凶星"]).play()).toMatchObject({ name: "cast", foes: [0], hits: true });
        expect(stage("yohan", ["毒の霧"], { foes: 3 }).play()).toMatchObject({ name: "special", foes: [0, 1, 2], hits: true });
    });
    it("運まかせがはずれたら、魔法の動きだけをして、敵には当てない。当たれば、ジャックは特技", () =>
    {
        const seen = new Map<string, Own>();
        for (let seed = 1; seed < 40; seed++) { const r = stage("jack", ["福引き"], { seed }).play(); seen.set(r.note.fx?.text === "はずれ…" ? "はずれ" : "当たり", r); }
        expect(seen.get("当たり")).toMatchObject({ name: "special", foes: [0], hits: true, once: true });
        expect(seen.get("はずれ")).toMatchObject({ name: "cast", foes: [], hits: false });
    });
    it("自分が倒れるカードでは、番の動きをしない（倒れる動きだけを見せる）", () =>
    {
        const r = stage("carlo", ["命の献上"], { mates: 2, change: b => { b.hp[1] = 0; b.down = [1]; } });
        expect(r.play().name).toBe(""); expect(r.b.hp[0]).toBe(0);
    });
    it("すぐ効くボタンは、押したときに特技。構えるボタンは、効くカードを出したときに特技", () =>
    {
        const now = stage("kuroe", [A(6), A(6)], { change: b => { b.st[0]!.pas = [pas("actRedraw")]; } }), later = stage("zanku", [A(6)], { change: b => { b.st[0]!.pas = [pas("actDouble")]; } });
        expect(now.act({ t: "skill", k: "actRedraw" }).name).toBe("special");
        expect(later.act({ t: "skill", k: "actDouble" }).name).toBe("");
        expect(later.play()).toMatchObject({ name: "special", foes: [0], hits: true, once: false });
    });
    it("マリンの獣：カードの名前に獣がいれば、その獣。ほかは呼ぶたびに変わる。獣の帰る技だけ、霊を待たせる", () =>
    {
        expect(stage("marin", ["子狼を呼ぶ"]).play().name).toBe("special1");
        expect(stage("marin", ["大鷲を呼ぶ"]).play().name).toBe("special2");
        expect(stage("marin", ["森の主"]).play().name).toBe("special");
        expect([callsBeast("marin", "special1"), callsBeast("marin", "special"), callsBeast("carlo", "special"), callsBeast("marin", "cast"), callsBeast("yuno", "special")]).toEqual([true, true, true, false, false]);
    });
});

describe("技の光をもらう仲間（左の行が光る）", () =>
{
    const hurt = (...hp: number[]) => (b: Battle): void => { hp.forEach((n, p) => { b.hp[p] = n; }); };
    it("1人だけを回復するカードは、回復した人だけ。自分を回復したときは、だれも光らない", () =>
    {
        expect(stage("yuno", ["手当て"], { mates: 2, change: hurt(30, 40, 10) }).play()).toMatchObject({ name: "special", gifts: [2] });
        expect(stage("yuno", ["手当て"], { mates: 2, change: hurt(10, 40, 40) }).play()).toMatchObject({ name: "special", gifts: [] });
    });
    it("全員にかかるカードは、倒れていない仲間みんな。自分だけのカードは、だれも光らない", () =>
    {
        const down = (b: Battle): void => { b.hp[2] = 0; b.down = [2]; };
        for (const [id, name] of [["yuno", "癒しの雨"], ["yuno", "灯守りの誓い"], ["kuroe", "満月の祈り"], ["vio", "鼓舞"], ["vio", "守りの号令"], ["vio", "軍旗"], ["berta", "皆の盾"], ["berta", "かばう"], ["berta", "母なる壁"], ["berta", "守りの輪"], ["tobi", "道化の踊り"]] as const)
            expect(stage(id, [name], { mates: 3, change: down }).play(), name).toMatchObject({ name: "special", gifts: [1, 3] });
        for (const [id, name] of [["kuroe", "力をためる"], ["tobi", "願掛け"]] as const)
            expect(stage(id, [name], { mates: 3 }).play(), name).toMatchObject({ name: "special", gifts: [] });
    });
    it("仲間の体力が減るカードでは、光らせない。トモエは、この番に先に攻撃していた仲間と、刃を合わせる", () =>
    {
        expect(stage("noel", ["全員の賭け"], { mates: 2 }).play().gifts).toEqual([]);
        expect(stage("tomoe", ["隙を突く"], { mates: 3, change: b => { b.atkd = [2]; } }).play()).toMatchObject({ name: "special", foes: [0], gifts: [2] });
    });
});

describe("敵の攻撃を受けたときの動き", () =>
{
    const READY: Ready = { foes: [0], big: false, wall: false, parry: false, ret: false, back: false, chip: false, cover: [], used: [], last: false };
    it("防げば「防ぐ」、体力が減れば「ダメージ」、攻撃されていなければ動かない。体力が0なら「倒れる」", () =>
    {
        const { b } = stage("yuno", []);
        expect((["guard", "damage", ""] as const).map(t => replyOf("yuno", READY, b, 0, t, 20))).toEqual(["guard", "damage", ""]);
        expect(replyOf("yuno", READY, b, 0, "damage", 0)).toBe("fall");
        expect(replyOf("yuno", READY, null, 0, "guard", 20)).toBe("guard");      // 敵が倒れて、戦いが終わっていても
    });
    it("守りの3人の特技：不動（守りが厚い・何体もの攻撃を防いだ）、倍返し、受けた力を返す", () =>
    {
        const ready = (id: string, change: (b: Battle) => void, foes = 1): Ready => readyOf(stage(id, [], { foes, change }).b, 0), { b } = stage("noa", []);
        const wall = (block: number) => (x: Battle): void => { x.st[0]!.pas = [pas("halfPct")]; x.st[0]!.block = block; };
        expect(ready("noa", wall(60)).wall).toBe(true); expect(ready("noa", wall(0)).wall).toBe(false); expect(ready("noa", () => undefined, 3)).toMatchObject({ foes: [0, 1, 2], big: true });
        expect(replyOf("noa", ready("noa", wall(60)), b, 0, "damage", 20)).toBe("special");
        expect(replyOf("noa", ready("noa", () => undefined, 3), b, 0, "guard", 20)).toBe("special");
        expect(replyOf("noa", ready("noa", () => undefined, 3), b, 0, "damage", 20)).toBe("damage");
        expect(replyOf("dario", ready("dario", x => { x.counter = { 0: 9 }; }), b, 0, "damage", 20)).toBe("special");
        expect(replyOf("rei", ready("rei", x => { x.parry = [0]; x.parryRet = [0]; }), b, 0, "guard", 20)).toBe("special");
        expect(replyOf("rei", ready("rei", x => { x.parry = [0]; }), b, 0, "guard", 20)).toBe("guard");      // 受け流しただけなら、ふつうの「防ぐ」
        expect(replyOf("yuno", { ...READY, back: true, wall: true, big: true }, b, 0, "guard", 20)).toBe("guard");
    });
    it("かばっている仲間が分かる（ノアの盾のうしろで、左の行が光る）", () =>
    {
        expect(readyOf(stage("noa", [], { mates: 2, change: b => { b.taunt = 0; } }).b, 0).cover).toEqual([1, 2]);
        expect(readyOf(stage("noa", [], { mates: 2, change: b => { b.taunt = 1; } }).b, 0).cover).toEqual([]);
    });
    it("キリの残像：その戦いで初めて、攻撃を無効にしたときだけ。倒れる攻撃に耐えたら、だれでも「立ち上がる」", () =>
    {
        const { b } = stage("kiri", [], { change: x => { x.st[0]!.pst!.used = ["nullHit"]; } });
        expect(replyOf("kiri", READY, b, 0, "guard", 20)).toBe("special");
        expect(replyOf("kiri", { ...READY, used: ["nullHit"] }, b, 0, "guard", 20)).toBe("guard");
        for (const k of ["endure", "deathReturn", "riseHp"]) expect(replyOf("dario", { ...READY, back: true }, stage("dario", [], { change: x => { x.st[0]!.pst!.used = [k]; } }).b, 0, "damage", 1), k).toBe("revive");
    });
    it("やり返して勝ったことが分かる。番の初めに出血などで先に倒れた敵は、数えない", () =>
    {
        const d = { who: 0, round: 2, foe: 2, hp: 30, early: false, ready: { ...READY, back: true } } as Drawn;
        expect(wonBack(d)).toBe(true);
        for (const x of [{ early: true }, { foe: 1 }, { ready: READY }, { ready: { ...READY, back: true, chip: true } }, { ready: { ...READY, back: true, foes: [] } }]) expect(wonBack({ ...d, ...x } as Drawn)).toBe(false);
    });
    it("倒れた敵は、攻撃してこない", () =>
    {
        const { b } = stage("noa", [], { foes: 3, change: x => { x.mobs![0]!.hp = 0; } });
        expect(foeHps(b)).toEqual([500, 0, 500]); expect(readyOf(b, 0).foes).toEqual([0, 2]);
    });
    it("1・2階のどの敵の、どの番でも、攻撃してくる敵がいると見た番だけ、本当に攻撃される（2回行動する敵も、強みで行動が変わる敵も）", () =>
    {
        const kinds = [0, 1].flatMap(f => [...enemiesFor(f).map(e => () => meet(e.id)), ...bossesFor(f).map(e => () => boss(e.id))]); let twice = 0;
        expect(kinds).toHaveLength(66);
        for (const go of kinds)
        {
            const b = go();
            for (let k = 0; k < 9 && !defeated(b); k++)
            {
                b.hp[0] = 40; const from = readyOf(b, 0).foes, name = b.enemy.name + " " + b.turn, r = endRound(b, new Rng(3 + k));
                if (from.some(i => i < foeHps(b).length)) twice++;
                expect(r.attacked?.includes(0) ?? false, name).toBe(from.length > 0);
                if (!defeated(b)) beginRound(b, new Rng(9), {});
            }
        }
        expect(twice).toBeGreaterThan(200);
    });
    it("攻撃してきた敵：番の初めに毒などで先に倒れた敵は、入れない。やり返されて倒れた敵は、攻撃したあとなので入れる", () =>
    {
        const { b } = stage("noa", [], { foes: 3 }), prev = { ...drawnOf(b, 0), early: true }, next = structuredClone(b); next.mobs![0]!.hp = 0;
        expect(cameAt(prev, next)).toEqual([0, 2]); expect(cameAt({ ...prev, early: false }, next)).toEqual([0, 1, 2]);
        expect(cameAt(prev, null)).toEqual([]); expect(cameAt({ ...prev, early: false }, null)).toEqual([0, 1, 2]);
    });
});
