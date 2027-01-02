import { describe, expect, it } from "vitest";
import { atkBonus, handAttack, soloHpPercent } from "../../src/core/battle.js";
import { MERGE_NO, canUpgrade, mergeCard, partnersOf } from "../../src/core/cards.js";
import { POT_ID } from "../../src/core/map.js"; import { publicView } from "../../src/core/floor.js";
import { outcomeText } from "../../src/core/events.js";
import { parseAction } from "../../src/core/protocol.js";
import floors from "../../data/floors.json";
import type { EnemySpec } from "../../src/core/battle.js";
import { useFixedNumbers } from "./fixed";
import { plainFight, plainFoe, seedWith } from "./fights";
import { rarityOf, weightedOrder } from "../../src/core/cards.js"; import { EventDef, TIES, TIE_PERCENT, choiceBlock, choicesFor, runChoice, stepsText, tieOf } from "../../src/core/events.js"; import { endRound } from "../../src/core/battle.js"; import { cardDef } from "../../src/core/cards.js"; import { CHARACTERS, roleCardIds } from "../../src/core/characters.js";
import { MAX_FLOOR, starterDeck, PLAIN_MAX, cardLabel, bossHpAfterLoss, eventsFor, maxHpIn, maxHpOf, addNext, joinRunBattle, endTurn, beginRound, runSteps, useBattleItem, revealAround, visible, currencyName, cardPrice, effDef, newBossBattle, cardKind, canMerge, chestCards, nextFloor, rewardChoices, CARD_DEFS, enemiesFor, isStuck, skillNow, skillById, guardAgainst, intent, joinBattle, Rng, MEMO_MARKS, EVENTS, eventDef, Action, Run, applyAction, battleOf, shown, scouted, watchable, defeated, moves, newRun as newRunWithPick, passiveOptions, sceneOf, serialize, viewFor, parseSave, canMove, gearList, gearDef, makeStock, enemyPercent, dotDamage, pressureNote, startSoloBattle, startBossBattle, restHeal, trapHit, priceFor, itemTargets, playCard, reach, openShop, MERCHANTS, GOOD_GROUPS, groupOf, relicDef, sellPrice, Tile, buyBlock, shopSlots, passiveSum, RELICS, RELIC_DROP_PERCENT } from "../../src/core";

useFixedNumbers();                                                                 // ルールの確かめなので、決まった数字で見る（強さの調整に左右されない）

/** パッシブ以外のルールを確かめるので、1階のパッシブは選ばずに始める（選ぶ・効くの確かめは passives.test.ts） */
const newRun = (seed: number, players: number): Run => { const r = newRunWithPick(seed, players); r.picks = {}; return r; };

/** 操作を渡して、成功を確かめる */
function act(run: Run, p: number, a: Action): void { const r = applyAction(run, p, a); if (!r.ok) throw new Error("失敗：" + JSON.stringify(a) + " " + r.reason); }

/** その人が、いちばん近い「まだ見ていないマス」へ向かって、1マス進む（人と同じく、未見を先に調べる） */
function step(run: Run, p: number): void
{
    const fs = run.floor, t = (x: number, y: number) => fs.map.tiles[y]?.[x];
    const m = moves(fs, p);
    const start = fs.pos[p] as [number, number];
    // 幅優先で、最初の一歩ごとに、最も近い未見マスまでの道のりを調べる
    let best: [number, number] = m[0]!, bestD = Infinity;
    for (const first of m)
    {
        const seen = new Set<string>([start.join(), first.join()]); let q: [number, number][] = [first]; let d = 1;
        while (q.length && d < bestD)
        {
            if (q.some(([x, y]) => !t(x, y)!.seen)) { bestD = d; best = first; break; }
            const next: [number, number][] = [];
            for (const [x, y] of q) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
            { const n: [number, number] = [x + a, y + b]; if (t(n[0], n[1]) && t(n[0], n[1])!.type !== "wall" && !seen.has(n.join())) { seen.add(n.join()); next.push(n); } }
            q = next; d++;
        }
    }
    act(run, p, { t: "move", x: best[0], y: best[1] });
}

/** 場面に応じて、その人の操作を1つ進める。見張り用の簡単な打ち手 */
function play(run: Run, p: number): boolean
{
    const sc = sceneOf(run, p);
    if (sc === "map") { if (moves(run.floor, p).length === 0) return false; step(run, p); return true; }
    if (sc === "passive") { const l = passiveOptions(run.members[p]!.char, run.picks[p]![0]!); act(run, p, { t: "passive", id: l[(run.seed + p) % l.length]!.id }); return true; }
    if (sc === "battle")
    {
        const b = battleOf(run, p)!, s = b.st[p]!;
        if (!s.done && s.energy > 0)
        {
            const cost = (c: { id?: string }): number => CARD_DEFS.find(d => d.id === c.id)?.cost ?? 1;
            const ok = s.hand.map((c, k) => k).filter(k => !isStuck(s.hand[k]) && cost(s.hand[k]!) <= s.energy && !CARD_DEFS.find(d => d.id === s.hand[k]!.id && (d.revive || d.reviveAll)));
            let i = ok.find(k => s.hand[k]!.a > 0) ?? ok[0] ?? -1;
            if (i >= 0 && s.hand[i]) { act(run, p, { t: "card", i }); return true; }
        }
        if (!s.done) { act(run, p, { t: "end" }); return true; }
        return false;
    }
    if (sc === "event")
    {
        const ev = run.ev[p]!;
        act(run, p, { t: "event", c: ev.type === "rest" ? "heal" : ev.type === "trap" ? "hit" : ev.type === "shop" ? "leave" : ev.type === "mystery" ? "opt" : ev.type === "upgrade" || ev.type === "merge" ? "skip" : "pick", i: ev.type === "mystery" ? choicesFor(eventDef(ev.eid)!, run.members[p]!).filter(x => !choiceBlock(run.members[p]!, x.c)).at(-1)!.i : 0 });
        return true;
    }
    if (sc === "keep") { act(run, p, { t: "keep", i: 0 }); return true; }
    if (sc === "floorclear") { if (run.ready.includes(p)) return false; act(run, p, { t: "next" }); return true; }
    return false;
}

describe("actions（ひとり）", () =>
{
    it("マスへ動く：隣へ動ける。離れたマスや壁へは動けない", () =>
    {
        const r = newRun(1, 1);
        expect(applyAction(r, 0, { t: "move", x: r.floor.map.boss[0], y: r.floor.map.boss[1] }).ok).toBe(false);
        const [x, y] = moves(r.floor, 0)[0]!;
        expect(applyAction(r, 0, { t: "move", x, y }).ok).toBe(true);
    });
    it("通しで遊べる：1階から最後まで、操作だけで進められる（終わりは、クリアか全滅）", () =>
    {
        for (const seed of [1, 2, 3, 4, 5])
        {
            const r = newRun(seed, 1);
            let n = 0;
            while (r.status === "playing" && n++ < 3000) if (!play(r, 0)) throw new Error("止まった：" + sceneOf(r, 0) + " " + n);
            expect(r.status === "won" || r.status === "lost").toBe(true);
        }
    });
    it("状態を保存して読んでも、続きが同じになる（途中のどこでも）", () =>
    {
        const a = newRun(9, 1); const b = newRun(9, 1);
        for (let i = 0; i < 25 && a.status === "playing"; i++) { play(a, 0); play(b, 0); }
        const res = parseSave(serialize(a)); if (!res.ok) throw new Error(res.reason);
        const c = res.run;
        for (let i = 0; i < 40 && c.status === "playing"; i++) { play(c, 0); play(b, 0); }
        for (let i = 0; i < 40 && a.status === "playing"; i++) play(a, 0);
        expect(c).toEqual(a);
    });
    it("ルールに合わない操作は、断る（状態は変わらない）", () =>
    {
        const r = newRun(2, 1); const before = serialize(r);
        for (const a of [{ t: "card", i: 0 }, { t: "end" }, { t: "merge", a: 0, b: 1 }, { t: "event", c: "heal" }, { t: "next" }] as Action[])
            expect(applyAction(r, 0, a).ok).toBe(false);
        expect(applyAction(r, 7, { t: "end" }).ok).toBe(false);
        expect(serialize(r)).toBe(before);
    });
    it("宝箱で選べるのは、カードを取ることだけ。休憩で罠の操作はできない", () =>
    {
        const r = newRun(3, 1); r.ev[0] = { type: "rest", choices: [], back: [0, 0] };
        expect(applyAction(r, 0, { t: "event", c: "hit" }).ok).toBe(false);
        expect(applyAction(r, 0, { t: "event", c: "pick", i: 0 }).ok).toBe(false);
    });
});

describe("actions（仲間といっしょ）", () =>
{
    it("全員が片づけ終わるまで、次の一歩は始まらない。先に済んだ人は待つ", () =>
    {
        const r = newRun(4, 2);
        step(r, 0);
        // 0 が出来事を済ませても、1 が動くまでは、0 は動けない
        let guard = 0; while (r.floor.step[0] !== "wait" && guard++ < 200) play(r, 0);
        expect(r.floor.step[0]).toBe("wait");
        expect(moves(r.floor, 0).length).toBe(0);
        expect(applyAction(r, 0, { t: "move", x: 0, y: 0 }).ok).toBe(false);
        expect(r.floor.round).toBe(1);
        step(r, 1); guard = 0; while (r.floor.step[1] !== "wait" && guard++ < 200) play(r, 1);
        expect(r.floor.round).toBe(2);
        expect(moves(r.floor, 0).length).toBeGreaterThan(0);
    });
    it("人ごとの戦いは別々。1人の操作が、もう1人の手札を変えない", () =>
    {
        const r = newRun(6, 2);
        for (let tries = 0; tries < 400 && !(battleOf(r, 0) && battleOf(r, 1)); tries++) { play(r, 0); play(r, 1); }
        const b0 = battleOf(r, 0), b1 = battleOf(r, 1);
        if (b0 && b1)
        {
            expect(b0).not.toBe(b1);
            const before = JSON.stringify(b1.st[1]); act(r, 0, { t: "end" });
            expect(JSON.stringify(b1.st[1])).toBe(before);
        }
    });
    it("通しで遊べる：2人と4人が、最後まで（クリアか全滅）", () =>
    {
        for (const n of [2, 4]) for (const seed of [1, 2, 3])
        {
            const r = newRun(seed, n); let guard = 0;
            while (r.status === "playing" && guard++ < 20000)
            {
                let any = false;
                for (let p = 0; p < n; p++) any = play(r, p) || any;
                if (!any) throw new Error("全員が止まった：" + n + "人 seed" + seed + " " + [...Array(n).keys()].map(p => sceneOf(r, p)).join(","));
            }
            expect(r.status === "won" || r.status === "lost").toBe(true);
        }
    });
    it("ボス戦：見つけた人が始め、あとから着いた人が、途中から入れる", () =>
    {
        const r = newRun(8, 2);
        // ボスのマスの隣へ、2人を置く（テスト用）
        const [bx, by] = r.floor.map.boss;
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [bx + a, by + b] as [number, number]).find(([x, y]) => r.floor.map.tiles[y]?.[x] && r.floor.map.tiles[y]![x]!.type !== "wall")!;
        r.floor.pos[0] = [nb[0], nb[1]]; r.floor.pos[1] = [nb[0], nb[1]];
        act(r, 0, { t: "move", x: bx, y: by });
        expect(r.boss).not.toBeNull(); expect(r.floor.bossFinder).toBe(0); expect(r.boss!.ps).toEqual([0]);
        act(r, 1, { t: "move", x: bx, y: by });
        expect(r.boss!.ps).toEqual([0, 1]); expect(r.floor.bossJoined).toEqual([1]);
        // あとから入った人は、次の番の始まりまで待つ（その番は、すでに「終えた」扱い）。1人が番を終えれば、敵が動いて次の番になる
        expect(r.boss!.st[1]!.done).toBe(true);
        const turn = r.boss!.turn;
        act(r, 0, { t: "end" });
        expect(r.boss!.turn).toBe(turn + 1);
        expect(r.boss!.st[0]!.done).toBe(false); expect(r.boss!.st[1]!.done).toBe(false);
    });
    it("ボス戦に負けても、元気な仲間がいれば挑戦は続く。待っていた仲間が歩けるようになり、ボスに挑み直せる", () =>
    {
        const r = newRun(seedWith("z13"), 3);                                              // 体が1つのボス（2つの体のボスの残り体力は traits.test.ts）
        const [bx, by] = r.floor.map.boss;
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [bx + a, by + b] as [number, number]).find(([x, y]) => r.floor.map.tiles[y]?.[x] && r.floor.map.tiles[y]![x]!.type !== "wall")!;
        r.floor.pos[0] = [nb[0], nb[1]]; r.floor.pos[1] = [nb[0], nb[1]];
        act(r, 0, { t: "move", x: bx, y: by }); act(r, 1, { t: "move", x: bx, y: by });
        r.floor.step[2] = "wait"; r.floor.pos[2] = [nb[0], nb[1]];
        expect(moves(r.floor, 2)).toEqual([]);                                             // ボス戦の間、済んだ人は歩けない（今のまま）
        r.boss!.hp[0] = 1; r.boss!.hp[1] = 1; r.boss!.enemy.hp = 40; r.boss!.poison = 3;     // 敵の体力も減らしておく。挑み直すと、残った体力から始まる
        r.boss!.enemy.pat = [[99, "all"]];
        while (r.boss) for (const p of [0, 1]) if (r.boss && !r.boss.st[p]!.done) act(r, p, { t: "end" });
        expect(r.status).toBe("playing"); expect([r.members[0]!.hp, r.members[1]!.hp]).toEqual([0, 0]);
        expect([r.floor.step[0], r.floor.step[1], r.floor.step[2]]).toEqual(["wait", "wait", "move"]);
        expect(r.floor.bossFinder).toBe(0); expect(r.floor.bossJoined).toEqual([]);         // ボスの場所は、みんなの地図に出たまま
        expect(viewFor(r, 2).floor.map.boss).toEqual([bx, by]);
        act(r, 2, { t: "move", x: bx, y: by });
        expect(r.boss!.ps).toEqual([2]); expect(r.boss!.enemy.max).toBeGreaterThan(40); expect(r.boss!.poison ?? 0).toBe(0);
        expect(r.boss!.enemy.hp).toBe(bossHpAfterLoss(r.boss!.enemy.max, 40 - 3));          // 負けた番の終わりに、毒の3が入った分まで数える。減らした分の一部は戻る。毒そのものは残らない
        expect(r.boss!.enemy.hp).toBeGreaterThan(40 - 3); expect(r.boss!.enemy.hp).toBeLessThan(r.boss!.enemy.max);
        r.boss!.enemy.hp = 1; act(r, 2, { t: "card", i: r.boss!.st[2]!.hand.findIndex(c => c.a > 0) });
        for (const p of [0, 1, 2]) { expect(sceneOf(r, p)).toBe("floorclear"); act(r, p, { t: "next" }); }
        expect(r.floorIndex).toBe(1); expect(r.members[0]!.hp).toBe(floors.player.floorHeal);   // 倒れていた人も、次の階で起きる
        expect(r.floor.bossHp).toBeUndefined();                                             // 次の階のボスは、満タンから
    });
    it("ボスに負けると、減らした体力の一部が戻る。たくさん削ったほうが必ず得で、満タンは超えない", () =>
    {
        expect(bossHpAfterLoss(100, 100)).toBe(100); expect(bossHpAfterLoss(100, 99)).toBe(100);   // 削れなかったとき、1だけのとき（四捨五入で戻る）は、満タン
        for (const hp of [1, 30, 73, 98]) { const left = bossHpAfterLoss(100, hp); expect(left).toBeGreaterThanOrEqual(hp); expect(left).toBeLessThan(100); }
        for (let hp = 2; hp <= 100; hp++) expect(bossHpAfterLoss(100, hp)).toBeGreaterThanOrEqual(bossHpAfterLoss(100, hp - 1));   // たくさん削ったほうが、必ず得
    });
    it("ボスを倒すと階が終わり、全員が「次へ」と返事をしたら次の階へ進む", () =>
    {
        const r = newRun(seedWith("z13"), 2);
        const [bx, by] = r.floor.map.boss;
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [bx + a, by + b] as [number, number]).find(([x, y]) => r.floor.map.tiles[y]?.[x] && r.floor.map.tiles[y]![x]!.type !== "wall")!;
        r.floor.pos[0] = [nb[0], nb[1]]; act(r, 0, { t: "move", x: bx, y: by });
        r.boss!.enemy.hp = 1; act(r, 0, { t: "card", i: r.boss!.st[0]!.hand.findIndex(c => c.a > 0) });
        expect(defeated(r.boss ?? { enemy: { hp: 0 } } as never)).toBe(true);
        expect(r.boss).toBeNull(); expect(sceneOf(r, 0)).toBe("floorclear"); expect(sceneOf(r, 1)).toBe("floorclear");
        act(r, 0, { t: "next" }); expect(r.floorIndex).toBe(0);
        act(r, 1, { t: "next" }); expect(r.floorIndex).toBe(1); expect(r.ready).toEqual([]); expect(sceneOf(r, 0)).toBe("passive"); expect(r.picks).toEqual({ 0: [2], 1: [2] });   // 新しい階は、パッシブを選ぶところから
    });
});

describe("actions（通信に出す形）", () =>
{
    it("休憩所は、はじめから、全員の地図に見える（まだ見ていなくても）", () =>
    {
        const r = newRun(5, 2);
        const real = r.floor.map.tiles.flat().filter(t => t.type === "rest").length, seen = viewFor(r, 1).floor.map.tiles.flat().filter(t => t.type === "rest").length;
        expect(real).toBeGreaterThan(0); expect(seen).toBe(real);
        const [x, y] = r.floor.map.tiles.flatMap((row, yy) => row.map((t, xx) => [t, xx, yy] as const)).find(([t]) => t.type === "rest")!.slice(1) as [number, number];
        expect(shown(r.floor, x, y)).toBe(true);
    });
    it("配る状態から、乱数の状態・見ていないマスの種類・ボスの場所を取り除く。元は変えない", () =>
    {
        const r = newRun(5, 3); const before = serialize(r);
        const v = viewFor(r, 1);
        expect(v.seed).toBe(0); expect(v.rngState).toBe(0); expect(v.floor.map.boss).toEqual([-1, -1]);
        for (const row of v.floor.map.tiles) for (const t of row) if (!t.seen) expect(["empty", "wall", "rest"]).toContain(t.type);
        expect(serialize(r)).toBe(before);
        expect(canMove(v.floor, 0, 0, 0) || true).toBe(true);
    });
});

describe("actions（観戦とボスの発見）", () =>
{
    /** 2人。0 がボスのマスの隣から入って戦い、1 は待っている状態にする（テスト用） */
    function bossFight(): Run
    {
        const r = newRun(8, 3);
        const [bx, by] = r.floor.map.boss;
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [bx + a, by + b] as [number, number]).find(([x, y]) => r.floor.map.tiles[y]?.[x] && r.floor.map.tiles[y]![x]!.type !== "wall")!;
        r.floor.pos[0] = [nb[0], nb[1]]; act(r, 0, { t: "move", x: bx, y: by });
        return r;
    }
    it("ボスが見つかると、ボスのマスが全員の地図に出る（見つかるまでは隠れている）", () =>
    {
        const r = newRun(8, 3);
        expect(viewFor(r, 1).floor.map.boss).toEqual([-1, -1]);
        const f = bossFight();
        const v = viewFor(f, 1);
        expect(v.floor.map.boss).toEqual(f.floor.map.boss);
        expect(v.floor.map.tiles[f.floor.map.boss[1]]![f.floor.map.boss[0]]!.type).toBe("boss");
        expect(shown(v.floor, f.floor.map.boss[0], f.floor.map.boss[1])).toBe(true);     // 遠くの人にも、描かれる
        expect(f.floor.bossFinder).toBe(0);
    });
    it("あとからボスのマスに着いた人は、戦いの途中から入れる。倒れている人は歩けず、入れない", () =>
    {
        const f = bossFight();
        const [bx, by] = f.floor.map.boss;
        const near = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [bx + a, by + b] as [number, number]).find(([x, y]) => f.floor.map.tiles[y]?.[x] && f.floor.map.tiles[y]![x]!.type !== "wall")!;
        f.floor.pos[1] = [near[0], near[1]]; f.floor.pos[2] = [near[0], near[1]]; f.members[2]!.hp = 0;
        act(f, 1, { t: "move", x: bx, y: by });
        expect(f.boss!.ps).toEqual([0, 1]); expect(f.floor.bossJoined).toEqual([1]);
        expect(applyAction(f, 2, { t: "move", x: bx, y: by }).ok).toBe(false);          // 倒れている人は、歩けない（運んでもらう）
        expect(f.boss!.ps).toEqual([0, 1]);
    });
    it("先に済んだ人は、まだ戦っている・選んでいる人の画面を観戦できる。全員が済んだら、観戦先は無い", () =>
    {
        const r = newRun(5, 3);
        expect(watchable(r, 0)).toEqual([]);                                             // まだ誰も動いていない（観戦する相手がいない）
        // 0 は何もないマス（または済み）で、すぐ済み。1 は出来事の最中にする
        r.floor.step[0] = "wait"; r.floor.step[1] = "event"; r.ev[1] = { type: "rest", choices: [], back: [0, 0] }; r.floor.step[2] = "wait";
        expect(watchable(r, 0)).toEqual([1]); expect(watchable(r, 2)).toEqual([1]);
        expect(watchable(r, 1)).toEqual([]);                                             // 自分が選んでいる最中は、観戦しない
        delete r.ev[1]; r.floor.step[1] = "wait";
        expect(watchable(r, 0)).toEqual([]);                                             // 全員が済んだ
    });
    it("倒れている人（体力0）は、自分の番でも、ほかの人の戦いや選びを観戦できる", () =>
    {
        const r = newRun(5, 3);
        r.floor.step[1] = "event"; r.ev[1] = { type: "rest", choices: [], back: [0, 0] };
        expect(watchable(r, 0)).toEqual([]);                                             // 元気で、まだ動く番の人は、観戦できない
        r.members[0]!.hp = 0;
        expect(watchable(r, 0)).toEqual([1]);
        expect(watchable(r, 2)).toEqual([]);
        r.members[2]!.hp = 0;
        expect(watchable(r, 2)).toEqual([1]);
        r.status = "lost"; expect(watchable(r, 0)).toEqual([]);
    });
});

describe("actions（宝箱は人数分・戦闘か出来事まで進む）", () =>
{
    /** 宝箱のマスの隣に、全員を置く（テスト用） */
    function nearChest(players: number, seed = 5): { r: Run; x: number; y: number }
    {
        const r = newRun(seed, players);
        let found: [number, number] | null = null;
        for (let y = 0; y < r.floor.map.h && !found; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "chest") { found = [x, y]; break; }
        const [x, y] = found!;
        r.floor.map.tiles[y]![x]!.eid = "";      // まれに出る呪いの宝箱（くじ）にしない
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
        for (let p = 0; p < players; p++) r.floor.pos[p] = [nb[0], nb[1]];
        return { r, x, y };
    }
    it("宝箱の中身は、人数分。1枚ずつ取り、取ったカードは無くなる。全員が取ると、宝箱が無くなる", () =>
    {
        for (const n of [2, 3, 4])
        {
            const { r, x, y } = nearChest(n);
            for (let p = 0; p < n; p++) act(r, p, { t: "move", x, y });
            const loot = r.floor.map.tiles[y]![x]!.loot!;
            expect(loot.length).toBe(n);
            const decks = (p: number) => r.members[p]!.deck.length;
            for (let p = 0; p < n; p++)
            {
                expect(r.floor.map.tiles[y]![x]!.loot!.length).toBe(n - p);
                const pick = r.floor.map.tiles[y]![x]!.loot![0]!;
                act(r, p, { t: "event", c: "pick", i: 0 });
                expect(decks(p)).toBe(10);
                expect(r.members[p]!.deck.some(c => c.a === pick.a && c.g === pick.g)).toBe(true);
            }
            expect(r.floor.map.tiles[y]![x]!.loot!.length).toBe(0);
            expect(r.floor.map.tiles[y]![x]!.cleared).toBe(true);              // 全員が取って、宝箱は無くなった
        }
    });
    it("あとから来た人は、残りの中から選ぶ。空になった宝箱は、もう開けられない", () =>
    {
        const { r, x, y } = nearChest(2);
        act(r, 0, { t: "move", x, y }); act(r, 0, { t: "event", c: "pick", i: 1 });
        expect(r.floor.map.tiles[y]![x]!.loot!.length).toBe(1);
        act(r, 1, { t: "move", x, y });
        expect(applyAction(r, 1, { t: "event", c: "pick", i: 1 }).ok).toBe(false);   // もう無い
        act(r, 1, { t: "event", c: "pick", i: 0 });
        expect(r.floor.map.tiles[y]![x]!.cleared).toBe(true);
        r.floor.step[1] = "move"; r.floor.pos[1] = r.floor.pos[0]!;
    });
    it("戦闘や出来事が起きないマスでは、番が終わらず、続けて進める。起きたら、そこで止まる", () =>
    {
        const r = newRun(7, 2);
        let moved = 0, guard = 0;
        while (r.floor.step[0] === "move" && guard++ < 400) { step(r, 0); moved++; if (sceneOf(r, 0) !== "map") break; }
        expect(moved).toBeGreaterThanOrEqual(1);
        expect(sceneOf(r, 0)).not.toBe("map");                                    // 戦闘か出来事で止まった
        expect(r.floor.step[0]).toBe("event");
        expect(r.floor.step[1]).toBe("move");                                     // もう1人は、まだ動ける（待たされない）
    });
});

describe("shop（通貨と商人）", () =>
{
    /** 商人のマスの隣に、全員を置く（テスト用） */
    function nearShop(players: number, seed = 5): { r: Run; x: number; y: number }
    {
        const r = newRun(seed, players);
        let found: [number, number] | null = null;
        for (let y = 0; y < r.floor.map.h && !found; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "shop") { found = [x, y]; break; }
        const [x, y] = found!;
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
        for (let p = 0; p < players; p++) r.floor.pos[p] = [nb[0], nb[1]];
        return { r, x, y };
    }
    it("地図には、各階1〜3か所の商人マスがある", () =>
    {
        for (const n of [2, 3, 4]) for (let seed = 1; seed <= 30; seed++)
        {
            const cnt = newRun(seed, n).floor.map.tiles.flat().filter(t => t.type === "shop").length;
            expect(cnt).toBeGreaterThanOrEqual(1); expect(cnt).toBeLessThanOrEqual(3);
        }
        const counts = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(sd => newRun(sd, 2).floor.map.tiles.flat().filter(t => t.type === "shop").length));
        expect(counts.size).toBeGreaterThanOrEqual(2);                                        // 数もランダム
    });
    it("通貨は人ごと。戦闘に勝つと増える", () =>
    {
        let won = 0;                                                                          // 最初に着くマスは種で変わるので、いくつかの種で、戦いに勝った回だけを見る
        for (let seed = 1; seed <= 40; seed++)
        {
            const r = newRun(seed, 2); expect(r.members[0]!.coin).toBe(0);
            for (let i = 0; i < 400 && !battleOf(r, 0); i++) if (!play(r, 0)) break;
            if (!battleOf(r, 0)) continue;
            const c = r.members[0]!.coin;
            for (let i = 0; i < 400 && battleOf(r, 0); i++) play(r, 0);
            if (r.ev[0]?.type === "reward") { won++; expect(r.members[0]!.coin).toBeGreaterThan(c); }
            expect(r.members[1]!.coin).toBe(0);
        }
        expect(won).toBeGreaterThan(3);
    });
    it("商人の在庫は、全員で共通。1人が買うと、その分は無くなり、あとの人は買えない", () =>
    {
        const { r, x, y } = nearShop(2);
        act(r, 0, { t: "move", x, y }); act(r, 1, { t: "move", x, y });
        const stock = r.floor.map.tiles[y]![x]!.stock!;
        expect(stock.length).toBe(14);                                                     // 13 と、得意な品の1つ
        const g = stock[0]!;
        r.members[0]!.coin = 100; r.members[1]!.coin = 100;
        act(r, 0, { t: "buy", sid: g.sid });
        expect(r.members[0]!.coin).toBe(100 - g.price); expect(r.members[0]!.deck.length).toBe(10);
        expect(r.floor.map.tiles[y]![x]!.stock!.length).toBe(13);
        const again = applyAction(r, 1, { t: "buy", sid: g.sid });
        expect(again.ok).toBe(false); expect(r.members[1]!.coin).toBe(100);                // 売り切れ（通貨は減らない）
        act(r, 1, { t: "buy", sid: r.floor.map.tiles[y]![x]!.stock![0]!.sid });
        expect(r.members[1]!.deck.length).toBe(10);
    });
    // 値段が「攻撃＋守り」だけで決まり、回復などの効果だけのカードがタダで並んでいた（2026-12-24 直した）
    it("商人のカードは、レアリティごとの最低の値段より安くならない（効果だけのカードも、タダにならない）", () =>
    {
        const least = [12, 20, 32];
        let effectOnly = 0;
        for (const [k, c] of CHARACTERS.entries()) for (const floor of [0, 1, 2]) for (const seed of [k + 1, k + 101])
        {
            const r = newRun(seed, 1); r.members[0]!.char = c.id; r.floorIndex = floor;
            for (const g of makeStock(r)) if (g.kind === "card")
            {
                if (g.card.a + g.card.g === 0) effectOnly++;
                expect(g.price).toBeGreaterThanOrEqual(least[rarityOf(g.card) - 1]!);
            }
        }
        expect(effectOnly).toBeGreaterThan(0);                                             // 効果だけのカードが並ぶ場面を、たしかに試している
    });
    it("カードの値段：強いカードは「攻撃＋守り」で決まり、最低の値段では変わらない", () =>
    {
        expect(cardPrice({ a: 10, g: 0, n: 0 })).toBe(16);
        expect(cardPrice({ a: 6, g: 0, n: 0 })).toBe(12);                                  // 計算では 10。通常の最低 12
        expect(cardPrice({ a: 0, g: 0, n: 0, id: "k10" })).toBe(12);                       // 集中（通常）
        expect(cardPrice({ a: 0, g: 0, n: 0, id: "k5" })).toBe(20);                        // 手当て（コスト2＝レア）
        expect(cardPrice({ a: 0, g: 0, n: 0, id: "k188" })).toBe(32);                      // 命の光（コスト3＝超レア）
        for (const d of CARD_DEFS) expect(cardPrice({ a: d.a, g: d.g, n: 0, id: d.id }), d.name).toBeGreaterThanOrEqual(12);   // どのカードも、タダにならない
    });
    it("通貨が足りないと、買えない。店を出ても、店はそのまま（また入れる）", () =>
    {
        const { r, x, y } = nearShop(2);
        act(r, 0, { t: "move", x, y });
        const g = r.floor.map.tiles[y]![x]!.stock![0]!;
        r.members[0]!.coin = g.price - 1;
        expect(applyAction(r, 0, { t: "buy", sid: g.sid }).ok).toBe(false);
        expect(r.floor.map.tiles[y]![x]!.stock!.length).toBe(14);
        expect(applyAction(r, 0, { t: "buy", sid: "なぞ" }).ok).toBe(false);
        act(r, 0, { t: "event", c: "leave" });
        expect(sceneOf(r, 0)).toBe("map");
        r.floor.step[0] = "move"; r.floor.pos[0] = r.floor.pos[1]!;
        act(r, 0, { t: "move", x, y });                                                    // 2回目は、通っただけでは開かず、番も終わらない（#80）
        expect(sceneOf(r, 0)).toBe("map"); expect(r.floor.step[0]).toBe("move");
        act(r, 0, { t: "shop" });                                                          // 自分で入る
        expect(sceneOf(r, 0)).toBe("event"); expect(r.ev[0]!.type).toBe("shop"); expect(r.floor.map.tiles[y]![x]!.stock!.length).toBe(14);
        r.members[0]!.coin = g.price; act(r, 0, { t: "buy", sid: g.sid });                 // 中では、いつもどおり買える
        act(r, 0, { t: "event", c: "leave" }); expect(r.floor.step[0]).toBe("wait");       // 出ると、番が終わる
    });
    it("店に入る操作は、店のマスにいて、歩く番のときだけ。仲間だけが行った店は、初めてなので開く", () =>
    {
        const { r, x, y } = nearShop(2);
        expect(applyAction(r, 0, { t: "shop" }).ok).toBe(false);                            // 店の隣
        act(r, 0, { t: "move", x, y }); expect(applyAction(r, 0, { t: "shop" }).ok).toBe(false);      // もう中にいる
        act(r, 0, { t: "event", c: "leave" }); expect(applyAction(r, 0, { t: "shop" }).ok).toBe(false);      // 番が終わって、待っている
        r.floor.step[1] = "move"; act(r, 1, { t: "move", x, y }); expect(r.ev[1]!.type).toBe("shop");
        act(r, 1, { t: "event", c: "leave" }); r.members[0]!.hp = 0; r.floor.step[0] = "move";
        expect(applyAction(r, 0, { t: "shop" }).ok).toBe(false);                            // 倒れている
    });
    it("店の外では、買えない。宝箱・休憩・罠・戦闘に勝ったときに、通貨が増える", () =>
    {
        const r = newRun(2, 2);
        expect(applyAction(r, 0, { t: "buy", sid: "c0" }).ok).toBe(false);
        r.ev[0] = { type: "rest", choices: [], back: [0, 0] }; r.floor.step[0] = "event";
        const before = r.members[0]!.coin; act(r, 0, { t: "event", c: "heal" });
        expect(r.members[0]!.coin).toBeGreaterThan(before);
    });
    it("保存して読んでも、通貨と在庫が戻る", () =>
    {
        const { r, x, y } = nearShop(2);
        act(r, 0, { t: "move", x, y }); r.members[0]!.coin = 50;
        const res = parseSave(serialize(r)); if (!res.ok) throw new Error(res.reason);
        expect(res.run.members[0]!.coin).toBe(50); expect(res.run.floor.map.tiles[y]![x]).toEqual(r.floor.map.tiles[y]![x]);
    });
});

describe("merchant（商人5種類）", () =>
{
    const shops = (r: Run): Tile[] => r.floor.map.tiles.flat().filter(t => t.type === "shop");
    /** 決まった商人の店を開く（その商人が出る種を探す） */
    function openAs(id: string, seed0 = 1): { r: Run; t: Tile }
    {
        for (let seed = seed0; seed < seed0 + 200; seed++)
        {
            const r = newRun(seed, 2), t = shops(r)[0]!;
            openShop(r, t);
            if (t.mer === id) return { r, t };
        }
        throw new Error(id + " が出ない");
    }
    it("どの階でも5人のだれかに会う。同じ階で、同じ商人には会わない", () =>
    {
        for (let floor = 0; floor < 3; floor++)
        {
            const met = new Set<string>();
            for (let seed = 1; seed <= 60; seed++)
            {
                const r = newRun(seed, 2);
                for (let k = 0; k < floor; k++) nextFloor(r);
                for (const t of shops(r)) openShop(r, t);
                const ids = shops(r).map(t => t.mer!);
                expect(new Set(ids).size).toBe(ids.length);
                ids.forEach(id => met.add(id));
            }
            expect([...met].sort()).toEqual(MERCHANTS.map(m => m.id).sort());
        }
    });
    it("得意な品は、1つ多く並び、2割安い。ほかの品は、いつもの数と値段", () =>
    {
        const usual = { card: 4, gear: 4, item: 3, relic: 2 };
        for (const m of MERCHANTS)
        {
            const { t } = openAs(m.id);
            if (m.good !== "any") expect(t.fav).toBe(m.good);
            for (const g of GOOD_GROUPS)
            {
                const list = t.stock!.filter(k => groupOf(k.kind) === g);
                expect(list.length).toBe(usual[g] + (g === t.fav ? 1 : 0));
                for (const k of list)
                {
                    if (g === t.fav) expect(k.price).toBe(Math.floor(k.was! * 0.8 + 0.5)); else expect(k.was).toBeUndefined();
                    const base = k.kind === "card" ? cardPrice(k.card) : k.kind === "relic" ? relicDef(k.id)!.price : gearDef(k.kind, k.id)!.price;
                    expect(k.was ?? k.price).toBe(base);
                }
            }
            expect(new Set(t.stock!.map(k => k.sid)).size).toBe(t.stock!.length);               // 品物の名前が重ならない（買うときに取り違えない）
        }
    });
    it("カランの得意な品は、店ごとに変わる", () =>
    {
        const favs = new Set<string>();
        for (let seed = 1; seed <= 1500 && favs.size < 4; seed++) { const r = newRun(seed, 2), t = shops(r)[0]!; openShop(r, t); if (t.mer === "karan") favs.add(t.fav!); }
        expect([...favs].sort()).toEqual([...GOOD_GROUPS].sort());
    });
    it("2回目からは、商人も品物も変わらない", () =>
    {
        const { r, t } = openAs("agito"), before = JSON.stringify(t), rng = r.rngState;
        openShop(r, t);
        expect(JSON.stringify(t)).toBe(before); expect(r.rngState).toBe(rng);
    });
});

describe("pressure（階が長引くと、きびしくなる）", () =>
{
    it("10回までは変わらず、超えると小鬼が強くなる。15回を超えると継続ダメージ。ボスは変わらない", () =>
    {
        expect(enemyPercent(1)).toBe(100); expect(enemyPercent(10)).toBe(100); expect(enemyPercent(11)).toBe(106); expect(enemyPercent(14)).toBe(124); expect(enemyPercent(15)).toBe(130); expect(enemyPercent(99)).toBe(130);   // 130％で止まる
        expect(dotDamage(15)).toBe(0); expect(dotDamage(16)).toBe(2);
        const base = newRun(3, 2); const bb = plainFight(base, 0);
        const late = newRun(3, 2); late.floor.round = 20; const lb = plainFight(late, 0);
        expect(lb.enemy.max).toBe(Math.floor((bb.enemy.max * 130 + 50) / 100));
        expect(lb.enemy.pat.map(x => x[0])).toEqual(bb.enemy.pat.map(x => x[0] > 0 ? Math.floor((x[0] * 130 + 50) / 100) : 0));       // 休み（0）は、0 のまま
        const b1 = startBossBattle(base, 0), b2 = startBossBattle(late, 0);
        expect(b2.enemy.max).toBe(b1.enemy.max);                                            // ボスは強くならない
        expect(pressureNote(1)).toBe(""); expect(pressureNote(12)).not.toBe(""); expect(pressureNote(20)).toContain("ダメージ");
    });
    it("階が変わると、数え直し（round は 1）。継続ダメージは全員に入り、体力は0より下がらない", () =>
    {
        const r = newRun(4, 2); r.floor.round = 16;
        r.members[1]!.hp = 1; r.floor.step[0] = "wait"; r.floor.step[1] = "wait";
        const hp0 = r.members[0]!.hp;
        // 全員が済むと次の一歩へ（move の続きで advance が呼ばれる）
        r.floor.step[0] = "event"; r.floor.step[1] = "event"; r.ev[0] = { type: "rest", choices: [], back: [0, 0] }; r.ev[1] = { type: "rest", choices: [], back: [0, 0] };
        act(r, 0, { t: "event", c: "up", i: 0 }); act(r, 1, { t: "event", c: "up", i: 0 });
        expect(r.floor.round).toBe(17);
        expect(r.members[0]!.hp).toBe(hp0 - 2); expect(r.members[1]!.hp).toBe(0);
    });
});

describe("gear（持ち物と装備）", () =>
{
    function shopAt(seed = 5): { r: Run; x: number; y: number; stock: NonNullable<ReturnType<typeof newRun>["floor"]["map"]["tiles"][0][0]["stock"]> }
    {
        const r = newRun(seed, 2); let f: [number, number] | null = null;
        for (let y = 0; y < r.floor.map.h && !f; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "shop") { f = [x, y]; break; }
        const [x, y] = f!;
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
        r.floor.pos[0] = nb; r.floor.pos[1] = nb;
        r.members[0]!.coin = 500; act(r, 0, { t: "move", x, y });
        return { r, x, y, stock: r.floor.map.tiles[y]![x]!.stock! };
    }
    it("商品は、カード4・武器2・防具2・アイテム3・レリック2。買うと、装備や持ち物になる", () =>
    {
        const { r, stock } = shopAt();
        expect(makeStock(r).map(g => g.kind)).toEqual(["card", "card", "card", "card", "weapon", "weapon", "armor", "armor", "item", "item", "item", "relic", "relic"]);   // 得意な品が無いときの並び
        for (const kind of ["weapon", "armor", "item"]) for (const g of stock.filter(k => k.kind === kind).slice(0, 3)) act(r, 0, { t: "buy", sid: g.sid });
        const m = r.members[0]!;
        expect(m.weapon).not.toBeNull(); expect(m.armor).not.toBeNull(); expect(m.items.length).toBe(3);
    });
    it("武器は攻撃のダメージに、防具は守りに＋。ふつうは0", () =>
    {
        const base = newRun(3, 1); const b0 = plainFight(base, 0);
        expect(b0.bonus).toBeUndefined();
        const r = newRun(3, 1); r.members[0]!.weapon = "w2"; r.members[0]!.armor = "a1";
        const b = plainFight(r, 0);
        const a = gearDef("weapon", "w2")!.bonus!, g = gearDef("armor", "a1")!.bonus!;      // 数値は調整で変わるので、データから読む
        expect(b.bonus![0]).toEqual({ a, g });
        const s = b.st[0]!; s.hand = [{ a: 6, g: 0, n: 0 }, { a: 0, g: 5, n: 0 }]; s.energy = 3; b.enemy.hp = 100; s.block = 0;
        playCard(b, 0, 0); expect(b.enemy.hp).toBe(100 - 6 - a);
        playCard(b, 0, 0); expect(s.block).toBe(5 + g);
    });
    it("店の置き場所は、並ぶ品物の sid と同じ（売れた所を、画面で空けて見せるため）", () =>
    {
        // 得意な品が無いときと、4つの段それぞれが得意なとき。増えた1つは、画面の並びが決めた場所に入る
        const r = newRun(5, 2);
        for (const fav of [undefined, ...GOOD_GROUPS])
        {
            const stock = makeStock(r, fav);
            expect(shopSlots(fav).map(x => x.sid).sort()).toEqual(stock.map(g => g.sid).sort());
            expect(new Set(stock.map(g => g.sid)).size).toBe(stock.length);
            for (const g of stock) expect(shopSlots(fav).find(x => x.sid === g.sid)!.group).toBe(groupOf(g.kind));
        }
    });
    it("買えない理由は、買う前に分かる。買えるなら null で、理由があるときは本当に買えない", () =>
    {
        const { r, stock } = shopAt(); const m = r.members[0]!;
        const item = stock.find(g => g.kind === "item")!, relic = stock.find(g => g.kind === "relic")!, card = stock.find(g => g.kind === "card")!;
        for (const g of stock) expect(buyBlock(m, g)).toBeNull();
        m.items = ["i1", "i1", "i1"]; expect(buyBlock(m, item)).toContain("3 個まで");
        if (relic.kind === "relic") m.relics = [relic.id];
        expect(buyBlock(m, relic)).toContain("もう持っている");
        m.coin = 0; expect(buyBlock(m, card)).toContain("足りない");
        for (const g of [item, relic, card]) { const res = applyAction(r, 0, { t: "buy", sid: g.sid }); expect(res).toMatchObject({ ok: false, reason: buyBlock(m, g) }); }
        expect(stock.length).toBe(14);                                  // 断られた品は、減らない（ふだんの13＋得意な品1）
    });
    it("アイテムは3個まで。買い替えると、前の装備は半値で売れる。店の中で売れる", () =>
    {
        const { r, stock } = shopAt(); const m = r.members[0]!;
        m.items = ["i1", "i1", "i1"];
        const item = stock.find(g => g.kind === "item")!;
        expect(applyAction(r, 0, { t: "buy", sid: item.sid }).ok).toBe(false);
        act(r, 0, { t: "sell", slot: "item", i: 0 }); expect(m.items.length).toBe(2);
        act(r, 0, { t: "buy", sid: item.sid }); expect(m.items.length).toBe(3);
        m.weapon = "w2"; const c0 = m.coin; const w = stock.find(g => g.kind === "weapon")!;
        act(r, 0, { t: "buy", sid: w.sid });
        expect(m.coin).toBe(c0 + 20 - w.price);                         // 鋼の剣（40）の半値 20 が戻る
        expect(applyAction(r, 0, { t: "sell", slot: "armor" }).ok).toBe(false);   // 防具は、まだ持っていない
        r.ev[0] = undefined as never; delete r.ev[0];
        expect(applyAction(r, 0, { t: "sell", slot: "item", i: 0 }).ok).toBe(false);   // 店の外では売れない
    });
});

describe("drop（アイテムを捨てる）", () =>
{
    it("いつでも捨てられる。店の外でも、戦闘中でも。通貨は戻らない。無いものは捨てられない", () =>
    {
        const r = newRun(3, 1); const m = r.members[0]!; m.items = ["i1", "i2", "i3"]; m.coin = 5;
        act(r, 0, { t: "drop", i: 1 }); expect(m.items).toEqual(["i1", "i3"]); expect(m.coin).toBe(5);
        plainFight(r, 0);
        act(r, 0, { t: "drop", i: 0 }); expect(m.items).toEqual(["i3"]);
        expect(applyAction(r, 0, { t: "drop", i: 5 }).ok).toBe(false);
        expect(applyAction(r, 0, { t: "drop", i: -1 }).ok).toBe(false);
    });
});

describe("use（マップで使うアイテム）", () =>
{
    /** 3人。全員を、スタートのマスに置く */
    function three(): Run
    {
        const r = newRun(5, 3);
        return r;
    }
    const open = (r: Run, p: number, fn: (x: number, y: number) => boolean): [number, number] | null =>
    {
        const [px, py] = r.floor.pos[p]!;
        let best: [number, number] | null = null;
        for (let y = 0; y < r.floor.map.h; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type !== "wall" && fn(x, y)) { if (!best || Math.abs(x - px) + Math.abs(y - py) < Math.abs(best[0] - px) + Math.abs(best[1] - py)) best = [x, y]; }
        return best;
    };
    it("道しるべの石：来たことのあるマスへ、どこでも移動。来ていないマス・いまのマスは断る。使い道のないアイテムは使えない", () =>
    {
        const r = three(); const start: [number, number] = [...r.floor.pos[0]!];
        const far = open(r, 0, (x, y) => r.floor.map.tiles[y]![x]!.type === "empty" && Math.abs(x - start[0]) + Math.abs(y - start[1]) > 3)!;
        r.floor.map.tiles[far[1]]![far[0]]!.seen = true; r.members[0]!.items = ["m8", "i1"];
        expect(applyAction(r, 0, { t: "use", i: 1 }).ok).toBe(false);                       // 回復薬は、マップでは使えない
        expect(applyAction(r, 0, { t: "use", i: 5 }).ok).toBe(false);
        expect(applyAction(r, 0, { t: "use", i: 0, x: start[0], y: start[1] }).ok).toBe(false);   // いまのマス
        const unseen = open(r, 0, (x, y) => !r.floor.map.tiles[y]![x]!.seen)!;
        expect(applyAction(r, 0, { t: "use", i: 0, x: unseen[0], y: unseen[1] }).ok).toBe(false);
        act(r, 0, { t: "use", i: 0, x: far[0], y: far[1] });
        expect(r.floor.pos[0]).toEqual(far); expect(r.members[0]!.items).toEqual(["i1"]);
    });
    it("跳躍の羽：上下左右にちょうど2マス先へ（間が壁でもよい）。斜め・3マス先・壁の上は断る", () =>
    {
        const r = three();
        // 2マス先が道で、間が壁のところを探す
        let from: [number, number] | null = null, to: [number, number] | null = null;
        const t = (x: number, y: number) => r.floor.map.tiles[y]?.[x]?.type;
        for (let y = 0; y < r.floor.map.h && !from; y++) for (let x = 0; x < r.floor.map.w && !from; x++)
            for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as [number, number][])
                if (t(x, y) && t(x, y) !== "wall" && t(x + a, y + b) && t(x + a, y + b) !== "wall" && t(x + a / 2, y + b / 2) === "wall") { from = [x, y]; to = [x + a, y + b]; break; }
        expect(from).not.toBeNull();
        r.floor.pos[0] = from!; r.floor.map.tiles[to![1]]![to![0]]!.seen = true; r.members[0]!.items = ["m7"];
        expect(applyAction(r, 0, { t: "use", i: 0, x: from![0] + 1, y: from![1] + 1 }).ok).toBe(false);
        expect(applyAction(r, 0, { t: "use", i: 0, x: from![0] + 3, y: from![1] }).ok).toBe(false);
        act(r, 0, { t: "use", i: 0, x: to![0], y: to![1] });
        expect(r.floor.pos[0]).toEqual(to!); expect(r.members[0]!.items).toEqual([]);
    });
    it("ひとり用の移動アイテムは4種、みんな用は7種。ひとりで遊ぶときは、みんな用は店に並ばない", () =>
    {
        const solo = gearList("item").filter(d => d.group === "solo"), multi = gearList("item").filter(d => d.group === "multi");
        expect(solo.length).toBe(4); expect(multi.length).toBe(7);
        for (let seed = 1; seed <= 40; seed++)
        {
            const r = newRun(seed, 1);
            for (const t of r.floor.map.tiles.flat()) if (t.type === "shop") { r.members[0]!.coin = 0; }
            const stock = makeStock(r);
            for (const g of stock) if (g.kind === "item") expect(gearDef("item", g.id)!.group).not.toBe("multi");
        }
    });
    it("集いの笛：全員を自分のマスに呼ぶ。戦闘や出来事の最中の人は、呼ばれない", () =>
    {
        const r = three();
        const there = open(r, 0, (x, y) => r.floor.map.tiles[y]![x]!.type === "empty")!;
        r.floor.pos[0] = there; r.members[0]!.items = ["m3"];
        r.ev[2] = { type: "rest", choices: [], back: [0, 0] }; r.floor.step[2] = "event"; const p2 = [...r.floor.pos[2]!];
        act(r, 0, { t: "use", i: 0 });
        expect(r.floor.pos[1]).toEqual(there); expect(r.floor.pos[2]).toEqual(p2);
    });
    it("呼び鈴：指名した1人を呼ぶ。入れ替えの札：マスを入れ替える。自分や、いない人は指名できない", () =>
    {
        const r = three(); const a = open(r, 0, (x, y) => r.floor.map.tiles[y]![x]!.type === "empty")!;
        r.floor.pos[0] = a; const b: [number, number] = [...r.floor.pos[1]!];
        r.members[0]!.items = ["m4", "m5"];
        expect(applyAction(r, 0, { t: "use", i: 0, to: 0 }).ok).toBe(false);
        expect(applyAction(r, 0, { t: "use", i: 0 }).ok).toBe(false);
        expect(applyAction(r, 0, { t: "use", i: 0, to: 3 }).ok).toBe(false);
        act(r, 0, { t: "use", i: 0, to: 1 }); expect(r.floor.pos[1]).toEqual(a);
        r.floor.pos[1] = b;
        act(r, 0, { t: "use", i: 0, to: 1 });                                               // 入れ替えの札（呼び鈴は使い終わった）
        expect(r.floor.pos[0]).toEqual(b); expect(r.floor.pos[1]).toEqual(a);
    });
    it("風の靴：3マス以内の見えているマスへ移動。着いたマスは、ふつうに入る。遠い・壁・見えないマスは断る", () =>
    {
        const r = three(); r.members[0]!.items = ["m1"];
        const [sx, sy] = r.floor.pos[0]!;
        const reachable = [...reach(r.floor, [sx, sy], 3).entries()].filter(([, v]) => v.d >= 2).map(([k]) => k.split(",").map(Number) as [number, number]);
        const seen = reachable.find(([x, y]) => scouted(r.floor, x, y));
        const unseen = reachable.find(([x, y]) => !scouted(r.floor, x, y));
        if (unseen) expect(applyAction(r, 0, { t: "use", i: 0, x: unseen[0], y: unseen[1] }).ok).toBe(false);
        expect(applyAction(r, 0, { t: "use", i: 0, x: sx, y: sy }).ok).toBe(false);          // いまのマス
        expect(applyAction(r, 0, { t: "use", i: 0, x: 99, y: 99 }).ok).toBe(false);
        expect(r.members[0]!.items).toEqual(["m1"]);                                          // 失敗したら、使ったことにならない
        // 見えているマスまで届くか、確かめる（無ければ、隣の1マス先を見せて確かめる）
        let tgt = seen;
        if (!tgt) { tgt = reachable[0]!; r.floor.map.tiles[tgt[1]]![tgt[0]]!.seen = true; }
        const res = applyAction(r, 0, { t: "use", i: 0, x: tgt[0], y: tgt[1] });
        expect(res.ok).toBe(true); expect(r.floor.pos[0]).toEqual(tgt); expect(r.members[0]!.items).toEqual([]);
    });
    it("自分の番でないとき（待っている・出来事の最中）は使えない", () =>
    {
        const r = three(); r.members[0]!.items = ["m2"]; r.floor.step[0] = "wait";
        expect(applyAction(r, 0, { t: "use", i: 0 }).ok).toBe(false);
    });
});

describe("use（みんな用を増やす）", () =>
{
    it("癒しの鈴：指名した仲間を回復。癒しの鐘：全員を回復。倒れている人（体力0）には効かず、蘇生はしない。上限は超えない", () =>
    {
        const r = newRun(5, 3); const top = r.members[0]!.hp;
        r.members[1]!.hp = 0; r.members[2]!.hp = top - 3; r.members[0]!.hp = top - 10;
        r.members[0]!.items = ["m9", "m10"];
        expect(applyAction(r, 0, { t: "use", i: 0 }).ok).toBe(false);
        expect(applyAction(r, 0, { t: "use", i: 0, to: 0 }).ok).toBe(false);
        expect(applyAction(r, 0, { t: "use", i: 0, to: 1 }).ok).toBe(false);                 // 倒れている仲間には使えない（使ったことにならない）
        expect(r.members[0]!.items.length).toBe(2); expect(r.members[1]!.hp).toBe(0);
        act(r, 0, { t: "use", i: 1 });                                                       // 鐘：倒れている人は、そのまま
        expect(r.members[0]!.hp).toBe(top - 4); expect(r.members[1]!.hp).toBe(0); expect(r.members[2]!.hp).toBe(top);
        expect(r.members[0]!.items).toEqual(["m9"]);
        r.members[1]!.hp = 5; act(r, 0, { t: "use", i: 0, to: 1 }); expect(r.members[1]!.hp).toBe(17);
    });
    it("分け合いの袋：コインを渡す。足りないと断る（使ったことにならない）", () =>
    {
        const r = newRun(5, 2); r.members[0]!.items = ["m11"]; r.members[0]!.coin = 9;
        expect(applyAction(r, 0, { t: "use", i: 0, to: 1 }).ok).toBe(false); expect(r.members[0]!.items.length).toBe(1);
        r.members[0]!.coin = 25; act(r, 0, { t: "use", i: 0, to: 1 });
        expect(r.members[0]!.coin).toBe(15); expect(r.members[1]!.coin).toBe(10);
    });
    it("道連れの靴：指名した仲間と2人で、同じマスへ移動する", () =>
    {
        const r = newRun(5, 2); r.members[0]!.items = ["m12"];
        const [sx, sy] = r.floor.pos[0]!;
        const tgt = [...itemTargets(r.floor, [sx, sy], "move", 3)].map(k => k.split(",").map(Number) as [number, number]).find(([x, y]) => r.floor.map.tiles[y]![x]!.type === "empty");
        if (!tgt) { return; }                                                                // 3マス以内に空きマスが無い地図は、飛ばす
        r.floor.map.tiles[tgt[1]]![tgt[0]]!.seen = true;
        expect(applyAction(r, 0, { t: "use", i: 0, x: tgt[0], y: tgt[1] }).ok).toBe(false);   // 仲間を指名していない
        act(r, 0, { t: "use", i: 0, x: tgt[0], y: tgt[1], to: 1 });
        expect(r.floor.pos[0]).toEqual(tgt); expect(r.floor.pos[1]).toEqual(tgt);
    });
});

describe("move（踏んだマスを飛ばす）", () =>
{
    it("飛ばして罠のマスに着き、引き返すと、罠の1つ手前に戻る（1マスずつ歩いたときと同じ）", () =>
    {
        const r = newRun(5, 1), types = ["start", "empty", "empty", "trap"] as const;
        r.floor.map = { w: 4, h: 1, start: [0, 0], boss: [-1, -1], tiles: [types.map(type => ({ type, seen: true, cleared: type !== "trap", trod: [0] }))] };
        r.floor.pos[0] = [0, 0];
        act(r, 0, { t: "move", x: 3, y: 0 });
        expect(r.ev[0]?.type).toBe("trap"); expect(r.ev[0]?.back).toEqual([2, 0]);
    });
    it("踏んだ記録は、動いた人にだけ付く。始めのマスは全員", () =>
    {
        const r = newRun(5, 2), [sx, sy] = r.floor.map.start, [x, y] = moves(r.floor, 0)[0]!;
        act(r, 0, { t: "move", x, y });
        expect(r.floor.map.tiles[sy]![sx]!.trod).toEqual([0, 1]); expect(r.floor.map.tiles[y]![x]!.trod).toEqual([0]);
    });
});

describe("carry（倒れた仲間を運ぶ）", () =>
{
    /** 3人。2番が倒れている。0番と2番は同じマス。休憩所の隣まで、0番を連れて行く */
    function setup(): { r: Run; rest: [number, number]; nb: [number, number] } 
    {
        const r = newRun(5, 3); let rest: [number, number] | null = null;
        for (let y = 0; y < r.floor.map.h && !rest; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "rest") { rest = [x, y]; break; }
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [rest![0] + a, rest![1] + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
        r.floor.pos[0] = nb; r.floor.pos[2] = nb; r.members[2]!.hp = 0; r.floor.step[2] = "wait";
        return { r, rest: rest!, nb };
    }
    it("倒れた人は、自分では歩けない。運ぶには、同じマスにいる倒れた仲間だけ。元気な仲間・別のマスの仲間は運べない", () =>
    {
        const { r, rest } = setup();
        expect(applyAction(r, 2, { t: "move", x: rest[0], y: rest[1] }).ok).toBe(false);
        expect(applyAction(r, 0, { t: "carry", to: 1 }).ok).toBe(false);                    // 元気
        r.floor.pos[2] = [0, 0];
        expect(applyAction(r, 0, { t: "carry", to: 2 }).ok).toBe(false);                    // 別のマス
    });
    it("運ぶと、運ぶ人が進むたびに、いっしょに動く。降ろすと、そこに残る", () =>
    {
        const { r, rest, nb } = setup();
        act(r, 0, { t: "carry", to: 2 });
        expect(applyAction(r, 1, { t: "carry", to: 2 }).ok).toBe(false);                    // もう運ばれている
        const other = r.floor.map.tiles.flatMap((row, y) => row.map((t, x) => [t, x, y] as const)).find(([t, x, y]) => t.type === "empty" && Math.abs(x - nb[0]) + Math.abs(y - nb[1]) === 1)?.slice(1) as [number, number] | undefined;
        if (other) { act(r, 0, { t: "move", x: other[0], y: other[1] }); expect(r.floor.pos[2]).toEqual(other); }
        act(r, 0, { t: "putdown" }); const at = [...r.floor.pos[2]!];
        r.floor.pos[0] = r.floor.pos[0]!; expect(r.floor.carrying![0]).toBeUndefined();
        expect(at).toEqual(r.floor.pos[0]);
        void rest;
    });
    it("休憩所に着くと、運ばれた人だけが回復する。運んだ人は何も起きない（休憩は残る）", () =>
    {
        const { r, rest } = setup();
        act(r, 0, { t: "carry", to: 2 });
        const hp0 = r.members[0]!.hp = 20;
        act(r, 0, { t: "move", x: rest[0], y: rest[1] });
        expect(r.members[2]!.hp).toBe(12); expect(r.members[0]!.hp).toBe(hp0);
        expect(r.floor.carrying![0]).toBeUndefined(); expect(r.ev[0]).toBeUndefined(); expect(r.floor.step[0]).toBe("move");
        expect(r.floor.map.tiles[rest[1]]![rest[0]]!.done ?? []).not.toContain(0);          // 運んだ人は、あとで自分の休憩を使える
        expect(r.floor.pos[2]).toEqual(rest);
    });
    it("運ぶ人が倒れると、降ろされる。次の一歩でも、倒れた人は歩かない", () =>
    {
        const { r } = setup(); act(r, 0, { t: "carry", to: 2 });
        r.members[0]!.hp = 0;
        const [mx, my] = moves(r.floor, 1)[0]!; act(r, 1, { t: "move", x: mx, y: my });       // 何か1つ操作が通ると、降ろされる
        expect(r.floor.carrying![0]).toBeUndefined();
    });
    it("仲間がいるとき、ひとりの戦いで倒れると、その人は倒れたまま、ほかの人は続ける", () =>
    {
        const r = newRun(5, 2); let t: [number, number] | null = null;
        for (let y = 0; y < r.floor.map.h && !t; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "fight") { t = [x, y]; break; }
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [t![0] + a, t![1] + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
        r.floor.pos[0] = nb; act(r, 0, { t: "move", x: t![0], y: t![1] });
        const b = plainFight(r, 0); b.hp[0] = 1; b.enemy.pat = [[99, "self"]]; b.st[0]!.block = 0;
        act(r, 0, { t: "end" });
        expect(r.status).toBe("playing"); expect(r.members[0]!.hp).toBe(0); expect(battleOf(r, 0) ?? null).toBeNull();
        expect(r.floor.step[0]).toBe("wait");
    });
});

describe("battle items（戦闘で使うアイテム）", () =>
{
    function fight(items: string[]): { r: Run; b: NonNullable<ReturnType<typeof battleOf>> } 
    {
        const r = newRun(3, 1); r.members[0]!.items = items;
        const b = plainFight(r, 0);
        return { r, b };
    }
    it("回復薬：自分の体力を回復（上限まで）。強化は、その戦いの間ずっと。火炎びんは敵にダメージ。ひらめきの粉はエネルギー", () =>
    {
        const { r, b } = fight(["i1", "b1", "b2", "b3", "b4"]);
        b.hp[0] = 20; act(r, 0, { t: "use", i: 0 }); expect(b.hp[0]).toBe(35);
        b.hp[0] = 38; r.members[0]!.items.unshift("i1"); act(r, 0, { t: "use", i: 0 }); expect(b.hp[0]).toBe(40);
        act(r, 0, { t: "use", i: 0 });                                                       // 力の薬
        act(r, 0, { t: "use", i: 0 });                                                       // 鉄の薬
        expect(b.bonus![0]).toEqual({ a: 3, g: 3 });
        b.enemy.hp = b.enemy.max = 100;                                                      // 出る敵の体力によらず、途中で倒れないように
        const e0 = b.enemy.hp; act(r, 0, { t: "use", i: 0 }); expect(b.enemy.hp).toBe(e0 - 12);
        const en = b.st[0]!.energy; act(r, 0, { t: "use", i: 0 }); expect(b.st[0]!.energy).toBe(en + 2);
        expect(r.members[0]!.items).toEqual([]);
        // 強化は、カードに入る
        const s = b.st[0]!; s.hand = [{ a: 5, g: 0, n: 0 }, { a: 0, g: 4, n: 0 }]; s.energy = 3; s.block = 0; const h = b.enemy.hp;
        act(r, 0, { t: "card", i: 0 }); expect(b.enemy.hp).toBe(h - 8);
        act(r, 0, { t: "card", i: 0 }); expect(s.block).toBe(7);
    });
    it("戦闘中のアイテムは、マップでは使えず、番を終えたあとも使えない。使えなかったら、減らない。火炎びんで敵が倒れると勝ち", () =>
    {
        const r = newRun(3, 1); r.members[0]!.items = ["b3", "b1"];
        expect(applyAction(r, 0, { t: "use", i: 0 }).ok).toBe(false); expect(r.members[0]!.items.length).toBe(2);
        const b = plainFight(r, 0);
        b.st[0]!.done = true;
        expect(applyAction(r, 0, { t: "use", i: 0 }).ok).toBe(false); expect(r.members[0]!.items.length).toBe(2);
        b.st[0]!.done = false; b.enemy.hp = 5;
        act(r, 0, { t: "use", i: 0 });
        expect(battleOf(r, 0) ?? null).toBeNull(); expect(r.ev[0]!.type).toBe("reward");   // 勝って、ご褒美へ
    });
    it("倒れている人は、使えない", () =>
    {
        const { r } = fight(["i1"]); r.members[0]!.hp = 0;
        expect(applyAction(r, 0, { t: "use", i: 0 }).ok).toBe(false);
    });
});

describe("relic（レリック）", () =>
{
    function shopAt2(): { r: Run; stock: NonNullable<ReturnType<typeof newRun>["floor"]["map"]["tiles"][0][0]["stock"]> }
    {
        const r = newRun(5, 2); let f: [number, number] | null = null;
        for (let y = 0; y < r.floor.map.h && !f; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "shop") { f = [x, y]; break; }
        const [x, y] = f!;
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
        r.floor.pos[0] = nb; r.floor.pos[1] = nb; r.members[0]!.coin = 500; r.members[1]!.coin = 500; act(r, 0, { t: "move", x, y }); act(r, 1, { t: "move", x, y });
        return { r, stock: r.floor.map.tiles[y]![x]!.stock! };
    }
    it("商人でレリックが買える。同じ店の同じレリックは、先に買った人だけ。もう持っているものは買えない", () =>
    {
        const { r, stock } = shopAt2();
        const rel = stock.filter(g => g.kind === "relic");
        expect(rel.length).toBeGreaterThanOrEqual(2);                                       // レリックが得意な商人なら、3つ並ぶ
        act(r, 0, { t: "buy", sid: rel[0]!.sid });
        expect(r.members[0]!.relics.length).toBe(1);
        expect(applyAction(r, 1, { t: "buy", sid: rel[0]!.sid }).ok).toBe(false);          // 売り切れ
        r.members[0]!.relics = [(rel[1] as { id: string }).id];
        expect(applyAction(r, 0, { t: "buy", sid: rel[1]!.sid }).ok).toBe(false);          // もう持っている
    });
    it("効果：戦闘のはじめの守り・攻撃＋・勝ったときのコイン・休憩の回復", () =>
    {
        const r = newRun(3, 1); r.members[0]!.relics = ["r1", "r2", "r3", "r4"];
        const b = plainFight(r, 0);
        expect(b.st[0]!.block).toBe(5); expect(b.bonus![0]!.a).toBe(1);
        r.members[0]!.hp = 10; expect(restHeal(r, 0)).toBe(12 + 6);
        const c0 = r.members[0]!.coin; b.enemy.hp = 1; b.st[0]!.hand = [{ a: 5, g: 0, n: 0 }]; b.st[0]!.energy = 1;
        act(r, 0, { t: "card", i: 0 });                                                      // 勝つ
        expect(r.members[0]!.coin - c0).toBe(10 + 5);                                        // 1階の勝ちの収入 + 金の指輪
    });
});

describe("戦いのご褒美（カード3枚から1枚・コイン・レアドロップのレリック）", () =>
{
    /** その種で始めて、ひとりの戦いにすぐ勝つ */
    function winNow(seed: number, relics: string[] = [], players = 1): Run
    {
        const r = newRun(seed, players); r.members[0]!.relics = [...relics];
        const b = plainFight(r, 0); b.enemy.hp = 1; b.st[0]!.hand = [{ a: 5, g: 0, n: 0 }]; b.st[0]!.energy = 1;
        act(r, 0, { t: "card", i: 0 });
        return r;
    }
    const dropSeed = (): number => { for (let s = 1; s < 500; s++) if (winNow(s).ev[0]!.relic) return s; throw new Error("レリックが落ちる種が無い"); };

    it("カードの候補は3枚。コインはもう受け取っていて、画面に出す額と、増えた額が同じ", () =>
    {
        for (const relics of [[], ["r3"]])                                                   // r3＝金の指輪（勝つとコイン＋5）
        {
            const r = winNow(3, relics), ev = r.ev[0]!;
            expect(ev.type).toBe("reward"); expect(ev.choices.length).toBe(3);
            expect(ev.coin).toBe(10 + (relics.length ? 5 : 0)); expect(r.members[0]!.coin).toBe(ev.coin);
        }
    });
    it("パッシブで増えたコインも、画面に出す額に入る", () =>
    {
        const r = newRun(3, 1); r.members[0]!.passives = ["lotta-1A"];                       // 貯め込み：勝つたびコインが増える
        const more = passiveSum(["lotta-1A"], "winCoin"); expect(more).toBeGreaterThan(0);
        const b = plainFight(r, 0); b.enemy.hp = 1; b.st[0]!.hand = [{ a: 5, g: 0, n: 0 }]; b.st[0]!.energy = 1;
        act(r, 0, { t: "card", i: 0 });
        expect(r.ev[0]!.coin).toBe(10 + more); expect(r.members[0]!.coin).toBe(10 + more);
    });
    it("戦いの中でカードが増やしたコインは、そのとき財布に入る。勝ったときの画面には、勝った分だけを出す（変更前は、勝ったときにまとめて入れた）", () =>
    {
        const r = newRun(3, 1), b = plainFight(r, 0); b.enemy.hp = 1; b.coinGain = { 0: 11 }; b.st[0]!.hand = [{ a: 5, g: 0, n: 0 }]; b.st[0]!.energy = 1;
        act(r, 0, { t: "card", i: 0 });
        expect(r.ev[0]!.coin).toBe(10); expect(r.members[0]!.coin).toBe(10 + 11);
    });
    it("カードを1枚選ぶと、デッキが1枚増えて、地図にもどる。コインとレリックは、二重にもらえない", () =>
    {
        const r = winNow(dropSeed()), m = r.members[0]!, coin = m.coin, n = m.deck.length, relics = [...m.relics], want = r.ev[0]!.choices[1]!;
        act(r, 0, { t: "event", c: "pick", i: 1 });
        expect(m.deck.length).toBe(n + 1); expect(m.deck[n]).toEqual(want);
        expect(m.coin).toBe(coin); expect(m.relics).toEqual(relics); expect(r.ev[0]).toBeUndefined();
    });
    it("カードは、もらわずに進める。デッキは増えず、その場にいて、コインとレリックはそのまま", () =>
    {
        const r = winNow(dropSeed()), m = r.members[0]!, coin = m.coin, n = m.deck.length, relics = [...m.relics], pos = [...r.floor.pos[0]!];
        act(r, 0, { t: "event", c: "skip" });
        expect(m.deck.length).toBe(n); expect(m.coin).toBe(coin); expect(m.relics).toEqual(relics); expect(relics.length).toBe(1);
        expect(r.ev[0]).toBeUndefined(); expect(r.floor.pos[0]).toEqual(pos);
        expect(applyAction(r, 0, { t: "event", c: "skip" }).ok).toBe(false);                 // 二度は断れない
    });
    it("カードを断れるのは、戦いのご褒美だけ。宝箱では断れない", () =>
    {
        const r = newRun(5, 1); r.ev[0] = { type: "chest", choices: [], back: [0, 0], at: [1, 1] }; r.floor.map.tiles[1]![1]!.loot = [{ a: 5, g: 0, n: 0 }]; r.floor.step[0] = "event";
        expect(applyAction(r, 0, { t: "event", c: "skip" }).ok).toBe(false); expect(r.ev[0]).toBeDefined();
    });
    it("レリックは、決めた確率くらいでしか落ちない。落ちたら、もう持っている", () =>
    {
        const N = 1000; let n = 0;                                                           // 1回ごとに迷宮を作るので重い。1000回で、ずれの目安は約1％（変更前 2000）
        for (let s = 1; s <= N; s++)
        {
            const r = winNow(s), id = r.ev[0]!.relic;
            expect(r.members[0]!.relics).toEqual(id ? [id] : []);
            if (id) n++;
        }
        expect(Math.abs(n / N * 100 - RELIC_DROP_PERCENT)).toBeLessThan(3);
    });
    it("もう持っているレリックは落ちない。全部持っていたら、何も落ちない", () =>
    {
        const all = RELICS.map(x => x.id), last = all[all.length - 1]!, but1 = all.slice(0, -1); let got = 0;
        for (let s = 1; s <= 300; s++)
        {
            const id = winNow(s, but1).ev[0]!.relic;
            if (id) { got++; expect(id).toBe(last); }
            expect(winNow(s, all).ev[0]!.relic).toBeUndefined();
        }
        expect(got).toBeGreaterThan(0);
    });
    it("落ちた金の指輪は、次の勝ちから効く（その勝ちのコインは増えない）", () =>
    {
        const but = RELICS.map(x => x.id).filter(id => id !== "r3"); let seen = 0;
        for (let s = 1; s <= 300; s++) { const r = winNow(s, but); if (r.ev[0]!.relic === "r3") { seen++; expect(r.ev[0]!.coin).toBe(10); } }
        expect(seen).toBeGreaterThan(0);
    });
    it("レリックをもらうのは勝った人だけ。同じ種なら同じ結果になる", () =>
    {
        const s = dropSeed(); expect(serialize(winNow(s))).toBe(serialize(winNow(s)));
        for (let k = 1; k <= 100; k++) { const r = winNow(k, [], 2); expect(r.members[1]!.relics).toEqual([]); expect(r.members[1]!.coin).toBe(0); }
    });
});

describe("relic（追加の7つ）", () =>
{
    it("守り＋1・最初の番のエネルギー＋1・罠が半分・傷薬・砂時計", () =>
    {
        const r = newRun(3, 1); const m = r.members[0]!;
        m.relics = ["r7", "r8", "r9", "r10", "r11"];
        const b = plainFight(r, 0);
        expect(b.bonus![0]!.g).toBe(1);
        expect(b.st[0]!.energy).toBe(4);                                                    // ふつうは3
        const t = newRun(3, 1); t.members[0]!.relics = ["r10"]; t.members[0]!.hp = 30;
        expect(trapHit(t, 0)).toBe(3); expect(t.members[0]!.hp).toBe(27);                    // 罠5が、半分（切り上げて3）
        b.hp[0] = 30; b.enemy.hp = 1; b.st[0]!.hand = [{ a: 5, g: 0, n: 0 }]; b.st[0]!.energy = 1;
        act(r, 0, { t: "card", i: 0 });
        expect(m.hp).toBe(33);                                                              // 勝って、3回復
        // 砂時計の欠片：継続ダメージを受けない
        const q = newRun(3, 2); q.floor.round = 20; q.members[0]!.relics = ["r11"];
        const hp0 = q.members[0]!.hp, hp1 = q.members[1]!.hp;
        q.floor.step[0] = "event"; q.floor.step[1] = "event"; q.ev[0] = { type: "rest", choices: [], back: [0, 0] }; q.ev[1] = { type: "rest", choices: [], back: [0, 0] };
        act(q, 0, { t: "event", c: "up", i: 0 }); act(q, 1, { t: "event", c: "up", i: 0 });
        expect(q.members[0]!.hp).toBe(hp0); expect(q.members[1]!.hp).toBe(hp1 - 2);
    });
    it("拾い屋の袋：宝箱でコイン。商人の友：1割安い（足りなければ買えない・払うのは安くなった値段）", () =>
    {
        const r = newRun(5, 2); r.members[0]!.relics = ["r5", "r6"];
        expect(priceFor(r.members[0]!, 20)).toBe(18); expect(priceFor(r.members[1]!, 20)).toBe(20); expect(priceFor(r.members[0]!, 1)).toBe(1);
        r.ev[0] = { type: "chest", choices: [], back: [0, 0], at: [1, 1] }; r.floor.map.tiles[1]![1]!.loot = [{ a: 5, g: 0, n: 0 }]; r.floor.step[0] = "event";
        const c0 = r.members[0]!.coin; act(r, 0, { t: "event", c: "pick", i: 0 });
        expect(r.members[0]!.coin - c0).toBe(4 + 6);                                        // 1階の宝箱の収入4 + 袋6
    });
});

describe("？イベント（data/events.json の表で増やせる）", () =>
{
    function enter(r: Run, p: number): void
    {
        let f: [number, number] | null = null;
        for (let y = 0; y < r.floor.map.h && !f; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "mystery" && r.floor.map.tiles[y]![x]!.eid !== POT_ID) { f = [x, y]; break; }      // 錬金の釜は、下で別に確かめる
        const [x, y] = f!;
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
        r.floor.pos[p] = nb; act(r, p, { t: "move", x, y });
    }
    it("？イベントのマスがあり、踏むと、表のどれかのイベントが起きる。選ぶと済みになる（人ごと）", () =>
    {
        const r = newRun(5, 2); enter(r, 0);
        const ev = r.ev[0]!; expect(ev.type).toBe("mystery"); expect(eventDef(ev.eid)).toBeDefined();
        expect(applyAction(r, 0, { t: "event", c: "opt", i: 99 }).ok).toBe(false);
        r.members[0]!.coin = 50; act(r, 0, { t: "event", c: "opt", i: 0 });
        if (battleOf(r, 0)) return;                                                             // 戦いになるイベントは、下で確かめる
        expect(r.ev[0]).toBeUndefined();
    });
    it("全イベントの全選択肢が、最後まで動く（体力は0にならない・コインは負にならない）", () =>
    {
        for (const def of [...EVENTS, ...TIES]) for (let k = 0; k < def.choices.length; k++) for (let seed = 1; seed <= 20; seed++)
        {
            const r = newRun(seed, 2); const m = r.members[0]!; m.coin = 50; m.hp = 5; m.char = def.choices[k]!.who ?? m.char;
            if (seed % 2 && def.choices[k]!.boost) m.passives = [def.choices[k]!.boost!.p];     // 合うパッシブがあるときも
            enter(r, 0); r.ev[0]!.eid = def.id;
            const res = applyAction(r, 0, { t: "event", c: "opt", i: k });
            expect(res.ok, def.id + "/" + k).toBe(true);
            expect(m.hp).toBeGreaterThanOrEqual(1); expect(m.coin).toBeGreaterThanOrEqual(0);
            if (res.ok) { expect(res.note.ev!.id).toBe(def.id); expect(res.note.ev!.fight).toBe(battleOf(r, 0) !== null); expect(res.note.ev!.story.length + res.note.ev!.gains.length, def.id + "/" + k).toBeGreaterThan(0); }
            while (r.ev[0]?.type === "upgrade") act(r, 0, { t: "event", c: "up", i: m.deck.findIndex(c => canUpgrade(c)) });      // カードを強くする選択肢は、続けて選ぶ
            if (r.ev[0]?.type === "merge") act(r, 0, { t: "event", c: "merge", i: 0, j: partnersOf(m.deck, 0)[0]! });              // 錬金の釜も、続けて2枚を選ぶ
            expect(r.ev[0]).toBeUndefined(); expect(parseSave(serialize(r)).ok).toBe(true);
        }
    });
    it("コインが足りない選択肢は選べない。選べないときは何も起きない", () =>
    {
        const r = newRun(5, 2); enter(r, 0); r.ev[0]!.eid = "e2"; r.members[0]!.coin = 3;
        expect(applyAction(r, 0, { t: "event", c: "opt", i: 0 }).ok).toBe(false);
        expect(r.ev[0]).toBeDefined(); expect(r.members[0]!.coin).toBe(3);
    });
    it("確かめ：呪いの宝箱は体力－8でカード1枚／賭けは当たりで＋10・外れで－10", () =>
    {
        const r = newRun(5, 2); enter(r, 0); r.ev[0]!.eid = "e4"; const d0 = r.members[0]!.deck.length, h0 = r.members[0]!.hp;
        act(r, 0, { t: "event", c: "opt", i: 0 });
        expect(r.members[0]!.deck.length).toBe(d0 + 1); expect(r.members[0]!.hp).toBe(h0 - 8);
        const outcomes = new Set<number>();
        for (let s = 1; s <= 30; s++) { const q = newRun(s, 2); enter(q, 0); q.ev[0]!.eid = "e5"; q.members[0]!.coin = 50; act(q, 0, { t: "event", c: "opt", i: 0 }); outcomes.add(q.members[0]!.coin); }
        expect([...outcomes].sort()).toEqual([40, 60]);
    });
    it("保存して読んでも、イベントの途中が戻る", () =>
    {
        const r = newRun(5, 2); enter(r, 0);
        const back = parseSave(serialize(r)); expect(back.ok).toBe(true);
        if (back.ok) expect(back.run.ev[0]!.eid).toBe(r.ev[0]!.eid);
    });
    /** イベント id を開いた状態にして、who の選択肢（無ければ k 番目）を選ぶ */
    function choose(r: Run, p: number, id: string, k: number, char?: string): void { r.ev[p]!.eid = id; if (char) r.members[p]!.char = char; act(r, p, { t: "event", c: "opt", i: k }); }
    const all = [...EVENTS, ...TIES], idx = (id: string, label: string): number => eventDef(id)!.choices.findIndex(c => c.label === label);

    it("数：新しい50個（どの階でも14・各階12ずつ）と、前からの4つと、錬金の釜。2人のイベント21個。id は重ならない", () =>
    {
        expect(all.length).toBe(55 + 21); expect(new Set(all.map(e => e.id)).size).toBe(76);
        const fresh = EVENTS.filter(e => !/^e\d$/.test(e.id) && !e.placed), at = (f: number): number => fresh.filter(e => e.floors?.[0] === f).length;
        expect([fresh.filter(e => !e.floors).length, at(1), at(2), at(3)]).toEqual([14, 12, 12, 12]);
        for (const f of [1, 2, 3]) expect(eventsFor(f, 1).length).toBe(14 + 12 + 4);
    });
    it("表に書いた効果は、どれも画面に出す文がある（書き間違いを見つける）", () =>
    {
        for (const e of all) for (const c of e.choices) { const t = stepsText(c.steps); expect(t.length, e.id + c.label).toBeGreaterThan(0); expect(/undefined|NaN|、、|と $/.test(t), e.id + t).toBe(false); }
        expect(stepsText([{ next: { atk: 2, bleed: [2, 3], energy: -1 } }, { chance: 50, then: [{ coin: 5 }], else: [{ hp: -3 }] }, { msg: "あ" }], 10)).toBe("次の戦いで 攻撃＋2・最初の番のエネルギー－1・敵に出血2×3、60％で " + currencyName + "＋5／外れると 体力－3");
    });
    it("得意なキャラだけの選択肢は、そのキャラにだけ出て、ほかの人は選べない", () =>
    {
        const def = eventDef("c01")!, k = def.choices.findIndex(c => c.who === "noa");
        const r = newRun(5, 2); enter(r, 0); expect(r.members[0]!.char).toBe("kiri"); r.ev[0]!.eid = "c01";
        expect(choicesFor(def, r.members[0]!).map(x => x.i)).toEqual([0, 1]);
        expect(applyAction(r, 0, { t: "event", c: "opt", i: k }).ok).toBe(false); expect(r.ev[0]).toBeDefined();
        r.members[0]!.char = "noa"; expect(choicesFor(def, r.members[0]!).map(x => x.i)).toEqual([0, 1, k]);
        r.members[0]!.hp = 30; choose(r, 0, "c01", k); expect(maxHpOf(r.members[0]!)).toBe(43); expect(r.members[0]!.hp).toBe(34);
    });
    it("合うパッシブを選んでいると、さらに得をする（追加の効果・成功率）", () =>
    {
        const def = eventDef("c01")!, k = def.choices.findIndex(c => c.who === "noa");
        const r = newRun(5, 2); enter(r, 0); r.members[0]!.passives = ["noa-1A"]; choose(r, 0, "c01", k, "noa"); expect(maxHpOf(r.members[0]!)).toBe(45);
        const lucky = all.flatMap(e => e.choices).find(c => c.boost?.luck)!, base = (lucky.steps.find(s => "chance" in s) as { chance: number }).chance;
        let hit = 0, plain = 0;                                                               // 同じ種で比べる：上乗せがあると、当たりが増えるだけで、減らない
        const probe = { ...lucky, steps: [{ chance: base, then: [{ coin: 1 }], else: [] }] };
        for (let seed = 1; seed <= 300; seed++) for (const on of [true, false]) { const q = newRun(seed, 1); q.members[0]!.passives = on ? [lucky.boost!.p] : []; runChoice(q, 0, probe); if (q.members[0]!.coin) { if (on) hit++; else plain++; } }
        expect(hit).toBeGreaterThan(plain); expect(Math.abs(hit / 3 - Math.min(95, base + lucky.boost!.luck!))).toBeLessThan(9);
    });
    it("同じイベントは、1回の挑戦に1度だけ（全部起きたら、また出る）", () =>
    {
        expect(eventsFor(1, 1, ["c01"]).some(e => e.id === "c01")).toBe(false);
        expect(eventsFor(1, 1, EVENTS.map(e => e.id)).length).toBe(eventsFor(1, 1).length);
        const r = newRun(5, 2); enter(r, 0); expect(r.used).toEqual([r.ev[0]!.eid]);
        r.floor.step[0] = "wait"; enter(r, 1); expect(r.used.filter(id => !id.startsWith("t")).length).toBe(1);                 // 2人目は同じイベント。数は増えない
    });
    it("戦いになる選択肢：小鬼と戦い、勝つと、いつものごほうびに足した分ももらえて、マスが済みになる", () =>
    {
        const r = newRun(5, 2); enter(r, 0); const [x, y] = r.floor.pos[0]!, m = r.members[0]!;
        choose(r, 0, "f206", idx("f206", "戦ってみせる"));
        expect(sceneOf(r, 0)).toBe("battle"); expect(r.floor.map.tiles[y]![x]!.done ?? []).toEqual([]);
        const b = battleOf(r, 0)!; for (const f of [b.enemy, ...(b.mobs ?? [])]) f.hp = 1;
        b.st[0]!.hand = Array.from({ length: 5 }, () => ({ a: 9, g: 0, n: 0 })); b.st[0]!.energy = 5;
        while (battleOf(r, 0)) act(r, 0, { t: "card", i: 0 });
        expect(m.relics.length).toBe(1); expect(r.ev[0]!.type).toBe("reward"); expect(r.ev[0]!.extra).toContain("レリック");
        act(r, 0, { t: "event", c: "pick", i: 0 });
        expect(r.floor.map.tiles[y]![x]!.done).toEqual([0]); expect(r.floor.step[0]).toBe("wait");
    });
    it("次の戦いだけの効果：次に始まる戦いで働き、その次の戦いでは働かない。2つもらうと足し合わさる", () =>
    {
        const r = newRun(5, 1), m = r.members[0]!;
        const give = (next: Parameters<typeof addNext>[1]): void => addNext(m.next, next);
        give({ atk: 2, block: 5, energy: 1, draw: 1, counter: 3, poison: 2, bleed: [2, 3] }); give({ atk: 1, def: 2, luck: 10, summon: 1, weak: 1, foeAtk: 1, bleed: [1, 2] });
        const plain = plainFight(newRun(5, 1), 0), b = plainFight(r, 0), s = b.st[0]!;
        expect(b.bonus![0]).toEqual({ a: 3, g: 2 }); expect(s.block).toBe(5); expect(s.energy).toBe(4); expect(s.hand.length).toBe(6); expect(b.counter![0]).toBe(3);
        expect(b.luck![0]).toBe(10); expect(b.summons!.length).toBe(1); expect(b.poison).toBe(2); expect(b.weak).toBe(1); expect(b.bleed!.length).toBe(2);
        expect(b.enemy.pat[0]![0]).toBe(plain.enemy.pat[0]![0] + 1); expect(m.next).toEqual({});
        endTurn(b, 0); b.enemy.hp = 200; endRound(b); beginRound(b, new Rng(1), {}); expect(b.st[0]!.energy).toBe(3); expect(b.st[0]!.hand.length).toBe(5);     // 最初の番だけ
        delete r.solo[0]; const c = plainFight(r, 0); expect(c.bonus?.[0]).toBeUndefined(); expect(c.st[0]!.block).toBe(0); expect(c.poison).toBeUndefined();
    });
    it("次の戦いだけの効果は、ボス戦に途中から入った人にも、その人の最初の番で働く", () =>
    {
        const r = newRun(3, 2); r.members[1]!.next = { block: 6, energy: -1 }; r.members[1]!.hpPlus = 5; r.members[1]!.hp = 45;
        const b = startBossBattle(r, 0); joinRunBattle(r, 1); expect(b.st[1]!.block).toBe(0); expect(b.hpPlus).toEqual({ 1: 5 }); expect(maxHpIn(b, 1)).toBe(45);
        endTurn(b, 0); endRound(b); beginRound(b, new Rng(1), {}); expect(b.st[1]!.block).toBe(6); expect(b.st[1]!.energy).toBe(2); expect(b.st[0]!.block).toBe(0);
    });
    it("体力の上限：増えた分まで回復でき、減ると今の体力も下がる。戦いの中の回復も、その上限まで", () =>
    {
        const r = newRun(5, 1), m = r.members[0]!;
        runSteps(r, 0, [{ maxHp: 4 }, { hp: 99 }]); expect(m.hp).toBe(44);
        const b = plainFight(r, 0); b.hp[0] = 41; useBattleItem(b, 0, "healSelf", 15); expect(b.hp[0]).toBe(44); delete r.solo[0];
        runSteps(r, 0, [{ maxHp: -6 }]); expect(m.hp).toBe(38); expect(maxHpOf(m)).toBe(38);
    });
    it("全員の体力：倒れている人は起こさず、戦っている人は、その戦いの体力が増える", () =>
    {
        const r = newRun(5, 4); for (const p of [0, 1, 2, 3]) r.members[p]!.hp = 10;
        r.members[1]!.hp = 0; const b = plainFight(r, 2); runSteps(r, 0, [{ hpAll: 8 }]);
        expect([0, 1, 3].map(p => r.members[p]!.hp)).toEqual([18, 0, 18]); expect(b.hp[2]).toBe(18);
    });
    it("nマス先まで見える：歩いて届くマスの種類が地図に出る。踏んだことにはならない", () =>
    {
        const r = newRun(5, 2), fs = r.floor, before = fs.map.tiles.flat().filter(t => t.seen).length;
        const n = revealAround(fs, 0, 3); expect(n).toBeGreaterThan(2); expect(fs.map.tiles.flat().filter(t => t.seen).length).toBe(before);
        const near = [...reach(fs, fs.pos[0]!, 3).keys()].map(k => k.split(",").map(Number) as [number, number]);
        for (const [x, y] of near) { expect(visible(fs, x, y)).toBe(fs.map.tiles[y]![x]!.type); expect(viewFor(r, 1).floor.map.tiles[y]![x]!.type).toBe(fs.map.tiles[y]![x]!.type); }
        expect(revealAround(fs, 0, 3)).toBe(0);
    });
    it("効果つきのカードを強くしても、効果は消えない", () =>
    {
        const r = newRun(5, 1), d = CARD_DEFS.find(c => c.a > 0 && c.g === 0)!; r.members[0]!.deck = [{ a: d.a, g: 0, n: 0, id: d.id }];
        r.ev[0] = { type: "rest", choices: [], back: [0, 0] }; r.floor.step[0] = "event"; act(r, 0, { t: "event", c: "up", i: 0 }); expect(r.members[0]!.deck[0]!.id).toBe(d.id); expect(r.members[0]!.deck[0]!.a).toBeGreaterThan(d.a);
    });
    it("カードを強くするイベント：結果のあとに、1枚ずつ自分で選ぶ。選ぶ途中で保存しても続く", () =>
    {
        const r = newRun(5, 1), m = r.members[0]!, at = r.floor.pos[0]!, e = EVENTS.find(x => x.choices.some(c => !c.who && c.steps.some(s => "upgrade" in s && s.upgrade === 2)))!;
        const k = e.choices.findIndex(c => !c.who && c.steps.some(s => "upgrade" in s && s.upgrade === 2)), def = m.deck.findIndex(c => c.g > 0), before = JSON.stringify(m.deck);
        r.ev[0] = { type: "mystery", choices: [], back: at, at, eid: e.id }; r.floor.step[0] = "event";
        act(r, 0, { t: "event", c: "opt", i: k }); expect(JSON.stringify(m.deck)).toBe(before);              // まだ、何も強くなっていない
        expect(r.ev[0]!.type).toBe("upgrade"); expect(r.after[0]!.length).toBe(1); expect(r.floor.step[0]).toBe("event");
        const back = parseSave(serialize(r)); if (!back.ok) throw new Error(back.reason);
        const q = back.run, d = q.members[0]!.deck, coin = q.members[0]!.coin;
        expect(applyAction(q, 0, { t: "event", c: "up" }).ok).toBe(false);                                   // どのカードかが無い
        expect(applyAction(q, 0, { t: "event", c: "heal" }).ok).toBe(false);
        act(q, 0, { t: "event", c: "up", i: def }); expect(d[def]!.n).toBe(1); expect(q.ev[0]!.type).toBe("upgrade");
        expect(applyAction(q, 0, { t: "event", c: "up", i: def }).ok).toBe(false);                           // 同じカードは2回強くできない
        act(q, 0, { t: "event", c: "skip" }); expect(q.ev[0]).toBeUndefined(); expect(q.after).toEqual({}); expect(d.filter(c => c.n).length).toBe(1);
        expect(q.members[0]!.coin).toBe(coin);                                                               // 休憩のコインは、もらえない
    });
    it("強くできるカードが足りなければ、その分だけ選ぶ。1枚も無ければ、選ぶ画面は出ない", () =>
    {
        const r = newRun(5, 1); r.members[0]!.deck = [{ a: 6, g: 0, n: 0 }, { a: 15, g: 0, n: 1 }];
        expect(outcomeText(runSteps(r, 0, [{ upgrade: 2 }]))).toContain("1枚"); expect(r.after[0]!.length).toBe(1);
        expect(outcomeText(runSteps(r, 0, [{ upgrade: 1 }]))).toContain("なかった"); expect(r.after[0]!.length).toBe(1);
    });
    it("選ぶ前に、仲間がボスを倒して階が終わったら、自動で強くなる（もらった分は、なくならない）", () =>
    {
        const r = newRun(5, 2), at = r.floor.pos[0]!, up = { type: "upgrade" as const, choices: [], back: at }, b = startBossBattle(r, 1);
        r.ev[0] = up; r.after[0] = [up]; r.floor.step[0] = "event"; r.floor.step[1] = "event";
        b.enemy.hp = 1; b.st[1]!.hand = [{ a: 9, g: 0, n: 0 }]; b.st[1]!.energy = 1;
        act(r, 1, { t: "card", i: 0 }); expect(r.floor.cleared).toBe(true);
        expect(r.members[0]!.deck.filter(c => c.n === 1).length).toBe(2); expect(r.ev).toEqual({}); expect(r.after).toEqual({});
    });
    it("通信：強くする操作は、どのカードかが無ければ受け取らない", () =>
    {
        expect(parseAction({ t: "event", c: "up", i: 3 })).toEqual({ t: "event", c: "up", i: 3 });
        for (const i of [undefined, -1, 1.5, "0"]) expect(parseAction({ t: "event", c: "up", i })).toBeNull();
    });
    /** 錬金の釜のマスを踏ませる */
    function enterPot(r: Run, p: number): [number, number]
    {
        const ts = r.floor.map.tiles, y = ts.findIndex(l => l.some(t => t.eid === POT_ID)), x = ts[y]!.findIndex(t => t.eid === POT_ID);
        r.floor.pos[p] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => ts[b]?.[a] && ts[b]![a]!.type !== "wall")!;
        r.floor.step[p] = "move"; act(r, p, { t: "move", x, y }); return [x, y];
    }
    it("錬金の釜は、どの階にも必ず1か所ある。くじの？イベントからは出ない", () =>
    {
        const pots = (r: Run): number => r.floor.map.tiles.flat().filter(t => t.type === "mystery" && t.eid === POT_ID).length, where = new Set<string>();
        for (const n of [1, 2, 3, 4]) for (let s = 1; s <= 30; s++)
        {
            const r = newRun(s, n); expect(pots(r)).toBe(1); where.add(r.floor.map.tiles.flat().findIndex(t => t.eid === POT_ID) + "");
            for (let f = 1; f < 3; f++) { nextFloor(r); expect(r.floorIndex).toBe(f); expect(pots(r)).toBe(1); }
        }
        expect(where.size).toBeGreaterThan(20);                                                              // いつも同じ場所にはならない
        expect(eventDef(POT_ID)?.placed).toBe(true); for (const f of [1, 2, 3]) for (const n of [1, 2]) expect(eventsFor(f, n).some(e => e.id === POT_ID)).toBe(false);
    });
    it("釜の合成：選んだ2枚が1枚になって、デッキにずっと残る。選んでいる途中でも保存できる", () =>
    {
        const r = newRun(5, 1); enterPot(r, 0); expect(r.ev[0]!.eid).toBe(POT_ID); expect(r.used).toEqual([]);
        act(r, 0, { t: "event", c: "opt", i: 0 }); expect(r.ev[0]!.type).toBe("merge"); expect(r.floor.step[0]).toBe("event");
        const back = parseSave(serialize(r)); if (!back.ok) throw new Error(back.reason);
        const q = back.run, m = q.members[0]!, n0 = m.deck.length, x = m.deck[1]!, y = m.deck[0]!, other = m.deck.findIndex(c => c.g > 0), rest = JSON.stringify(m.deck.slice(2));
        m.deck.push({ a: 5, g: 0, n: 0, id: "k7" });
        for (const [i, j] of [[0, 0], [0, n0], [0, 99], [-1, 0]] as const) expect(applyAction(q, 0, { t: "event", c: "merge", i, j }).ok, i + "/" + j).toBe(false);
        expect(applyAction(q, 0, { t: "event", c: "merge" }).ok).toBe(false); expect(m.deck.length).toBe(n0 + 1); expect(other).toBeGreaterThan(1);
        m.deck.pop(); const note = applyAction(q, 0, { t: "event", c: "merge", i: 1, j: 0 });
        expect(m.deck.length).toBe(n0 - 1); expect(m.deck[0]).toEqual(mergeCard(x, y)); expect(JSON.stringify(m.deck.slice(1))).toBe(rest);
        expect(note.ok && note.note.ev!.id).toBe(POT_ID); expect(q.ev[0]).toBeUndefined(); expect(sceneOf(q, 0)).toBe("map");
        const b = plainFight(q, 0); expect([...b.st[0]!.hand, ...b.st[0]!.draw].filter(c => c.n === 1).length).toBe(1);      // 次の戦いにも、合成したまま出る
        b.enemy.hp = 1; b.st[0]!.hand = [{ a: 99, g: 0, n: 0 }]; b.st[0]!.energy = 1; act(q, 0, { t: "card", i: 0 }); expect(m.deck.filter(c => c.n === 1).length).toBe(1);
    });
    it("釜は1人1回ずつ。やめても、ほかの人は使える。合わせられる2枚が無ければ、入れられない", () =>
    {
        const r = newRun(5, 2), [x, y] = enterPot(r, 0), t = r.floor.map.tiles[y]![x]!;
        act(r, 0, { t: "event", c: "opt", i: 0 }); const n = r.members[0]!.deck.length; act(r, 0, { t: "event", c: "skip" }); expect(r.members[0]!.deck.length).toBe(n); expect(t.done).toEqual([0]);
        enterPot(r, 1); expect(r.ev[1]!.eid).toBe(POT_ID); r.members[1]!.deck = [{ a: 6, g: 0, n: 0 }, { a: 5, g: 0, n: 0, id: "k7" }];
        const no = applyAction(r, 1, { t: "event", c: "opt", i: 0 }); expect(no.ok ? "" : no.reason).toContain("合わせられる2枚"); act(r, 1, { t: "event", c: "opt", i: 1 }); expect(t.done).toEqual([0, 1]);
    });
    it("釜の場所は、見つけるまで、通信で配る地図に入らない。操作は、2枚が決まっていなければ受け取らない", () =>
    {
        const r = newRun(5, 2), pots = (): number => publicView(r.floor).map.tiles.flat().filter(t => t.eid !== undefined).length;
        expect(pots()).toBe(0); enterPot(r, 0); expect(pots()).toBe(1);
        expect(parseAction({ t: "event", c: "merge", i: 3, j: 0 })).toEqual({ t: "event", c: "merge", i: 3, j: 0 });
        for (const [i, j] of [[undefined, 1], [1, undefined], [-1, 0], [0, -1], [0, 1.5], ["0", 1]]) expect(parseAction({ t: "event", c: "merge", i, j })).toBeNull();
    });
    it("？イベントのマスの数：1〜2人は各階3個、3〜4人は4個", () =>
    {
        for (const [n, want] of [[1, 3], [2, 3], [3, 4], [4, 4]] as const) for (let s = 1; s <= 30; s++) expect(newRun(s, n).floor.map.tiles.flat().filter(t => t.type === "mystery").length, n + "人・種" + s).toBe(want);
    });
});

describe("関係のある2人のイベント（data/ties.json）", () =>
{
    /** p と q が、同じ番に同じ？マスに着いて、2人のイベントが起きた状態（起きる種を探す） */
    function pair(done: boolean, players = 2): { r: Run; x: number; y: number }
    {
        for (let seed = 1; seed < 400; seed++)
        {
            const r = newRun(seed, players);
            let f: [number, number] | null = null;
            for (let y = 0; y < r.floor.map.h && !f; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "mystery") { f = [x, y]; break; }
            const [x, y] = f!, nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
            for (const p of r.floor.players) r.floor.pos[p] = [...nb];
            r.floor.map.tiles[y]![x]!.eid = "c01"; r.used = ["c01"];
            act(r, 0, { t: "move", x, y }); if (done) act(r, 0, { t: "event", c: "opt", i: 0 });
            act(r, 1, { t: "move", x, y });
            if (r.used.includes("t01")) return { r, x, y };
        }
        throw new Error("起きなかった");
    }
    it("組は、2人のつながりから決まる。関係の無い2人には無い", () =>
    {
        expect(tieOf("kiri", "noa")!.id).toBe("t01"); expect(tieOf("noa", "kiri")!.id).toBe("t01"); expect(tieOf("kiri", "vio")).toBeUndefined(); expect(tieOf("kiri", "kiri")).toBeUndefined();
        expect(TIES.length).toBe(21); expect(TIE_PERCENT).toBe(10);
    });
    it("先に着いた人が、もう選び終えていても、2人とも起きる。それぞれが選び、終わると、マスのイベントの続きへ", () =>
    {
        const { r, x, y } = pair(true);
        expect(r.ev[0]!.eid).toBe("t01"); expect(r.ev[1]!.eid).toBe("t01"); expect(r.floor.step[0]).toBe("event");
        const round = r.floor.round;
        act(r, 1, { t: "event", c: "opt", i: 0 }); expect(maxHpOf(r.members[1]!)).toBe(43); expect(r.ev[1]!.eid).toBe("c01");      // まだのイベントは、消えない
        act(r, 0, { t: "event", c: "opt", i: 0 }); expect(r.floor.step[0]).toBe("wait"); expect(maxHpOf(r.members[0]!)).toBe(43);
        act(r, 1, { t: "event", c: "opt", i: 0 }); expect(r.after).toEqual({}); expect(r.floor.round).toBe(round + 1);
        expect(r.floor.map.tiles[y]![x]!.done!.sort()).toEqual([0, 1]);
    });
    it("先に着いた人が、まだ選んでいるときは、選び終えてから起きる。途中で保存しても続く", () =>
    {
        const { r } = pair(false); expect(r.ev[0]!.eid).toBe("c01"); expect(r.ev[1]!.eid).toBe("t01");
        const back = parseSave(serialize(r)); expect(back.ok).toBe(true); if (!back.ok) return;
        const q = back.run; act(q, 0, { t: "event", c: "opt", i: 0 }); expect(q.ev[0]!.eid).toBe("t01"); expect(q.floor.step[0]).toBe("event");
    });
    it("割合は約10％。同じ番でなければ起きない。関係の無い人（3人目）には起きない", () =>
    {
        let n = 0, late = 0;
        for (let seed = 1; seed <= 600; seed++) for (const same of [true, false])
        {
            const r = newRun(seed, 2); let f: [number, number] | null = null;
            for (let y = 0; y < r.floor.map.h && !f; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "mystery") { f = [x, y]; break; }
            const [x, y] = f!, nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
            r.floor.pos[0] = [...nb]; r.floor.pos[1] = [...nb]; r.floor.map.tiles[y]![x]!.eid = "c01"; r.used = ["c01"];
            act(r, 0, { t: "move", x, y }); if (!same) r.floor.round++;
            act(r, 1, { t: "move", x, y }); if (r.used.includes("t01")) { if (same) n++; else late++; }
        }
        expect(late).toBe(0); expect(n / 6).toBeGreaterThan(6); expect(n / 6).toBeLessThan(14);
        const { r } = pair(true, 3); expect(r.ev[2]).toBeUndefined();
    });
});

describe("地図のメモ・イベントは全員同じ", () =>
{
    it("メモ：安全・危険・戦闘の印を、いつでも付けられ、消せる。全員の地図に見える。壁や変な印は不可", () =>
    {
        const r = newRun(5, 2); const [x, y] = r.floor.map.start;
        act(r, 0, { t: "memo", x, y: y, m: "danger" }); act(r, 1, { t: "memo", x, y, m: "safe" });
        expect(r.floor.memos![x + "," + y]).toEqual({ 0: "danger", 1: "safe" });
        expect(viewFor(r, 1).floor.memos![x + "," + y]![0]).toBe("danger");                    // 他の人のメモも見える
        act(r, 0, { t: "memo", x, y, m: "fight" }); expect(r.floor.memos![x + "," + y]![0]).toBe("fight");
        act(r, 0, { t: "memo", x, y, m: null }); act(r, 1, { t: "memo", x, y, m: null });
        expect(r.floor.memos![x + "," + y]).toBeUndefined();
        for (const m of MEMO_MARKS) expect(applyAction(r, 0, { t: "memo", x, y, m }).ok, m).toBe(true);   // 10種類の印
        expect(MEMO_MARKS.length).toBe(10);
        expect(applyAction(r, 0, { t: "memo", x, y, m: "x" }).ok).toBe(false);
        expect(applyAction(r, 0, { t: "memo", x: -5, y: 0, m: "safe" }).ok).toBe(false);
        expect(parseSaveRoundTrip(r)).toBe(true);
    });
    it("？イベントは、最初に踏んだ人が決め、あとの人も同じイベントになる", () =>
    {
        const r = newRun(5, 3); let f: [number, number] | null = null;
        for (let y = 0; y < r.floor.map.h && !f; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "mystery") { f = [x, y]; break; }
        const [x, y] = f!;
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
        for (const p of [0, 1, 2]) { r.floor.pos[p] = nb; act(r, p, { t: "move", x, y }); }
        expect(r.ev[0]!.eid).toBeTruthy(); expect(r.ev[1]!.eid).toBe(r.ev[0]!.eid); expect(r.ev[2]!.eid).toBe(r.ev[0]!.eid);
    });
    it("宝箱の一部は呪いの宝箱になる（割合は表）。なったマスは、全員が呪いの宝箱", () =>
    {
        let cursed = 0, normal = 0;
        for (let s = 1; s <= 60; s++)
        {
            const r = newRun(s, 2); let f: [number, number] | null = null;
            for (let y = 0; y < r.floor.map.h && !f; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "chest") { f = [x, y]; break; }
            const [x, y] = f!;
            const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
            r.floor.pos[0] = nb; r.floor.pos[1] = nb; act(r, 0, { t: "move", x, y }); act(r, 1, { t: "move", x, y });
            if (r.ev[0]!.type === "mystery") { cursed++; expect(r.ev[1]!.type).toBe("mystery"); expect(r.ev[0]!.eid).toBe("e4"); }
            else { normal++; expect(r.ev[1]!.type).toBe("chest"); }
        }
        expect(cursed).toBeGreaterThan(3); expect(normal).toBeGreaterThan(30);
    });
});

function parseSaveRoundTrip(r: Run): boolean { const b = parseSave(serialize(r)); return b.ok && JSON.stringify(b.run.floor.memos) === JSON.stringify(r.floor.memos); }

describe("効果つきカードと、階ごとの敵", () =>
{
    function duel(n = 2): { r: Run; b: NonNullable<ReturnType<typeof battleOf>> }
    {
        const r = newRun(3, n); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 100;
        if (n > 1) joinBattle(b, 1, r.members[1]!.deck, new Rng(9), 40);
        return { r, b };
    }
    const put = (b: NonNullable<ReturnType<typeof battleOf>>, p: number, id: string, a: number, g: number) => { b.st[p]!.hand = [{ a, g, n: 0, id }]; b.st[p]!.energy = 3; b.st[p]!.block = 0; };
    type Listed = EnemySpec & { id: string; text: string; skill: { name: string; at: number; min?: number }; trait?: { k: string; name: string; text: string } };
    const all = floors.floors.flatMap((_, i) => enemiesFor(i)) as Listed[], sum = (x: EnemySpec["pat"][number]): number => (x[0] as number) * ((x[2] as { n?: number } | undefined)?.n ?? 1);
    it("カードは389種（最初のデッキだけの5種と、もう出ない84種を含む）、敵は1・2階に30種ずつ、3階に10種。全部、数値と文章がある", () =>
    {
        expect(CARD_DEFS.length).toBe(389); expect(new Set(CARD_DEFS.map(c => c.id)).size).toBe(389);
        for (const d of CARD_DEFS) expect(d.name.length).toBeGreaterThan(0);
        expect(floors.floors.map((_, i) => enemiesFor(i).length)).toEqual([30, 30, 10]);
        expect(new Set(all.map(e => e.id)).size).toBe(70); expect(new Set(all.map(e => e.name)).size).toBe(70);
        for (const e of all) { expect(e.max).toBeGreaterThan(0); if (e.trait?.k !== "cocoon") expect(e.pat.some(x => (x[0] as number) > 0), e.name).toBe(true); expect(e.text.length).toBeGreaterThan(0); expect(e.name).not.toMatch(/[ＡＢＣ]$/); }      // 末尾のＡＢＣは、群れの印に使う
    });
    it("1階と2階の敵は、1体ずつ違う種類の強みを持つ（60種類）。強みには、名前と説明がある", () =>
    {
        const traits = [...enemiesFor(0), ...enemiesFor(1)].map(e => (e as Listed).trait);
        expect(new Set(traits.map(t => t?.k)).size).toBe(60); expect(new Set(traits.map(t => t?.name)).size).toBe(60);
        for (const t of traits) { expect(t!.name.length, t!.name).toBeLessThanOrEqual(7); expect(t!.text).toMatch(/。$/); }      // 名前は、敵の足もとの札に入る長さ
    });
    it("3階の敵は、その階の小鬼（floors.json の solo）と比べた強さの割合が、前の1階の敵（old）とだいたい同じ（1・2階は強みで強さが変わるので、比べない）", () =>
    {
        const power = (e: EnemySpec): number => e.max * e.pat.reduce((n, x) => n + (x[0] as number), 0) / e.pat.length, old = ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9", "s10"].map(plainFoe);
        const rate = (l: readonly EnemySpec[], i: number): number => l.reduce((n, e) => n + power(e), 0) / l.length / power(floors.floors[i]!.solo);
        for (const i of [2]) expect(Math.abs(rate(enemiesFor(i), i) - rate(old, 0)), i + 1 + "階").toBeLessThan(0.05);
    });
    it("敵70体は、それぞれ違う名前の大技を1つ持つ（ねむりまゆは、羽化してから）。大技は、いちばん強い攻撃の番に出し、ほかの番より強い", () =>
    {
        const own = all.map(e => (e.trait?.k === "cocoon" ? { ...(plainFoe("b13m") as Listed) } : e));
        expect(new Set(own.map(e => e.skill.name)).size).toBe(70);
        for (const e of own)
        {
            const dmg = e.pat.map(sum), big = dmg[e.skill.at - 1] ?? 0;
            expect(e.skill.name.length, e.name).toBeLessThanOrEqual(7);      // 群れのとき、敵1体の幅に入る長さ
            expect(dmg.filter((_, i) => i !== e.skill.at - 1).every(x => x < big), e.name).toBe(true);
        }
    });
    /** 大技の番の直前の戦い。相手は id の敵で、狙いは0番の人 */
    function foeTurn(id: string, block = 0, n = 1): { r: Run; b: NonNullable<ReturnType<typeof battleOf>>; dmg: number }
    {
        const { r, b } = duel(n), e = plainFoe(id), sk = skillById(id)!;
        b.enemy.id = id; b.enemy.name = e.name; b.enemy.pat = e.pat.map(x => [x[0] as number, "self"]); b.enemy.max = 100; b.enemy.hp = 50; b.turn = sk.at;
        for (const p of b.ps) { b.st[p]!.done = false; b.st[p]!.block = block; b.hp[p] = 40; }
        return { r, b, dmg: e.pat[sk.at - 1]![0] as number };
    }
    const endAll = (r: Run, b: NonNullable<ReturnType<typeof battleOf>>) => act(r, b.ps[0]!, { t: "end" });
    it("skillNow：大技を出す番だけ返す。しびれて動けない番と、id の無い敵（ボスなど）は出さない", () =>
    {
        const { b } = foeTurn("s6"), names = (): (string | null)[] => [1, 2, 3, 4, 5, 8].map(t => { b.turn = t; return skillNow(b, 0)?.name ?? null; });
        expect(names()).toEqual([null, null, null, "石かみくだき", null, "石かみくだき"]);
        b.turn = 4; b.stun = 1; expect(skillNow(b, 0)).toBeNull(); b.stun = 0;
        delete b.enemy.id; expect(skillNow(b, 0)).toBeNull();
    });
    it("大技の効果は、くらうと付き、守りで全部防げば付かない（8種類とも）", () =>
    {
        const kinds: Record<string, string> = { s6: "bleed", s7: "poison", s1: "daze", t5: "weak", t4: "snare", u8: "burn" };
        for (const [id, k] of Object.entries(kinds))
        {
            const a = foeTurn(id); endAll(a.r, a.b); expect(Object.keys(a.b.st[0]!.ail ?? {}), id).toEqual([k]); expect(a.b.hp[0], id).toBe(40 - a.dmg);
            const g = foeTurn(id, 99); endAll(g.r, g.b); expect(g.b.st[0]!.ail, id).toBeUndefined(); expect(g.b.hp[0], id).toBe(40);
        }
    });
    it("出血・毒：次の番の終わりから減る。体力は1で止まり、敵が先に倒れたら受けない", () =>
    {
        const bleed = foeTurn("s6"); endAll(bleed.r, bleed.b);                    // 出血2を2回。大技のあとの、ふつうの攻撃は、守りで全部防ぐ
        const loss = (x: typeof bleed): number => { for (const p of x.b.ps) x.b.st[p]!.block = 99; const h = x.b.hp[0]!; endAll(x.r, x.b); return h - x.b.hp[0]!; };
        expect([loss(bleed), loss(bleed), loss(bleed)]).toEqual([2, 2, 0]); expect(bleed.b.st[0]!.ail).toBeUndefined();
        const poison = foeTurn("s7"); endAll(poison.r, poison.b);
        expect([loss(poison), loss(poison)]).toEqual([3, 2]);
        const low = foeTurn("s6"); endAll(low.r, low.b); low.b.hp[0] = 2; expect(loss(low)).toBe(1); expect(low.b.hp[0]).toBe(1); expect(low.b.down).toEqual([]);
        const win = foeTurn("s6"); endAll(win.r, win.b); win.b.enemy.hp = 1; win.b.poison = 5; const h = win.b.hp[0]!; endAll(win.r, win.b); expect(win.r.members[0]!.hp).toBeGreaterThanOrEqual(h);
    });
    it("よろけ・からめ取り：次の番だけ、エネルギー・手札が1つ減る。続けて付いても、重ならない", () =>
    {
        const d = foeTurn("s1"); endAll(d.r, d.b); expect(d.b.st[0]!.energy).toBe(2); d.b.st[0]!.block = 99; endAll(d.r, d.b); expect(d.b.st[0]!.energy).toBe(3);
        const n = foeTurn("t4"); endAll(n.r, n.b); expect(n.b.st[0]!.hand.length).toBe(4); n.b.st[0]!.block = 99; endAll(n.r, n.b); expect(n.b.st[0]!.hand.length).toBe(5);
        const two = foeTurn("s1"); two.b.mobs = [{ ...two.b.enemy }]; endAll(two.r, two.b); expect(two.b.st[0]!.energy).toBe(2); expect(two.b.hp[0]).toBe(40 - two.dmg * 2);
    });
    it("弱体：次の番、カードの攻撃が3割減る。やけど：カードを使うたびに減る（体力は1で止まる）", () =>
    {
        const w = foeTurn("t5"); endAll(w.r, w.b); put(w.b, 0, "k1", 10, 0); const e0 = w.b.enemy.hp; act(w.r, 0, { t: "card", i: 0 }); expect(e0 - w.b.enemy.hp).toBe(14);      // 連斬（2回）：10 → 7 が2回
        const b = foeTurn("u8"); endAll(b.r, b.b); const h = b.b.hp[0]!; put(b.b, 0, "k1", 1, 0); act(b.r, 0, { t: "card", i: 0 }); expect(b.b.hp[0]).toBe(h - 2);
        b.b.hp[0] = 2; put(b.b, 0, "k1", 1, 0); act(b.r, 0, { t: "card", i: 0 }); expect(b.b.hp[0]).toBe(1);
    });
    it("守りくずし：守りが半分しか効かない。大技でない番は、ふつうに効く。吸い取り：くらった分の半分、敵が回復（上限まで）", () =>
    {
        const p = foeTurn("s4", 10); expect(guardAgainst(p.b, 0, 10)).toBe(5); endAll(p.r, p.b); expect(p.b.hp[0]).toBe(40 - (p.dmg - 5)); expect(guardAgainst(p.b, 0, 10)).toBe(10);
        const full = foeTurn("s4", p.dmg * 2); endAll(full.r, full.b); expect(full.b.hp[0]).toBe(40);
        const u = foeTurn("u1", 1); endAll(u.r, u.b); expect(u.b.enemy.hp).toBe(50 + Math.floor((u.dmg - 1) / 2));
        const top = foeTurn("u1"); top.b.enemy.hp = 99; endAll(top.r, top.b); expect(top.b.enemy.hp).toBe(100);
        for (const id of ["s4", "u1"]) expect(skillById(id)!.fx!.n).toBe(50);      // 画面の文は「半分」と書いてある
    });
    it("2人のとき、効果は攻撃された人にだけ付く。下の帯に、何が起きるかを書く", () =>
    {
        const { b } = foeTurn("s6", 0, 2), r = endRound(b); expect(b.st[0]!.ail).toBeDefined(); expect(b.st[1]!.ail).toBeUndefined(); expect(Object.keys(r.got ?? {})).toEqual(["0"]);
        const one = foeTurn("s6"), res = applyAction(one.r, 0, { t: "end" }); expect(res.ok).toBe(true);
        if (res.ok) { expect(res.note.msg).toContain("出血：番の終わりに2ダメージ×2回"); expect(res.note.fx?.sub).toBe("出血"); }
    });
    it("連斬は2回当たる／運まかせは、当たりとはずれがある／捨て身は体力が減る（0にはならない）", () =>
    {
        const { r, b } = duel(1);
        put(b, 0, "k1", 4, 0); act(r, 0, { t: "card", i: 0 }); expect(b.enemy.hp).toBe(92);
        const seen = new Set<number>();
        for (let s = 1; s <= 30; s++) { const q = newRun(s, 1); const bb = plainFight(q, 0); bb.enemy.hp = 100; put(bb, 0, "k13", 14, 0); act(q, 0, { t: "card", i: 0 }); seen.add(bb.enemy.hp); }
        expect([...seen].sort((x, y) => x - y)).toEqual([86, 100]);
        const { r: r2, b: b2 } = duel(1); b2.hp[0] = 3; put(b2, 0, "k15", 14, 0); act(r2, 0, { t: "card", i: 0 }); expect(b2.hp[0]).toBe(1);
    });
    it("皆の盾は全員に守り／手当ては体力のいちばん低い仲間を回復／かばうは1人狙いを引き受ける", () =>
    {
        const { r, b } = duel();
        put(b, 0, "k3", 0, 4); act(r, 0, { t: "card", i: 0 }); expect(b.st[0]!.block).toBe(4); expect(b.st[1]!.block).toBe(4);
        b.hp[1] = 10; put(b, 0, "k5", 0, 0); act(r, 0, { t: "card", i: 0 }); expect(b.hp[1]).toBe(22);
        put(b, 0, "k11", 0, 8); act(r, 0, { t: "card", i: 0 }); expect(b.taunt).toBe(0);
        b.enemy.pat = [[10, "one"]]; b.turn = 2;                                        // ふつうは、2番目の人（index 1）が狙われる番
        expect(intent(b).victims).toEqual([0]);
    });
    it("先読みは2枚引き、気合いはエネルギーが戻る。効果つきは、同じカードどうしだけ合成できる", () =>
    {
        const { r, b } = duel(1);
        b.st[0]!.draw = [{ a: 6, g: 0, n: 0 }, { a: 6, g: 0, n: 0 }, { a: 6, g: 0, n: 0 }]; put(b, 0, "k7", 3, 0);
        act(r, 0, { t: "card", i: 0 }); expect(b.st[0]!.hand.length).toBe(2);
        put(b, 0, "k9", 2, 0); act(r, 0, { t: "card", i: 0 }); expect(b.st[0]!.energy).toBe(3);   // 3 - 1 + 1
        b.st[0]!.hand = [{ a: 4, g: 0, n: 0, id: "k1" }, { a: 4, g: 0, n: 0, id: "k1" }, { a: 6, g: 0, n: 0 }, { a: 6, g: 0, n: 0 }]; b.st[0]!.energy = 3;
        expect(applyAction(r, 0, { t: "merge", a: 0, b: 2 }).ok).toBe(false);          // 効果つき×ふつう
        act(r, 0, { t: "merge", a: 0, b: 1 });
        expect(b.st[0]!.hand.at(-1)).toEqual({ a: 10, g: 0, n: 1, id: "k1" });
    });
    it("合成できる相手の番号が分かる。合わない2枚と、エネルギー不足は、理由を分けて断る", () =>
    {
        const { r, b } = duel(1), s = b.st[0]!;
        s.hand = [{ a: 4, g: 0, n: 0, id: "k1" }, { a: 6, g: 0, n: 0 }, { a: 5, g: 0, n: 1, id: "k1" }, { a: 0, g: 5, n: 0 }, { a: 1, g: 0, n: 0, id: "k7" }]; s.energy = 3;
        expect(s.hand.map((_, i) => partnersOf(s.hand, i))).toEqual([[2], [3], [0], [1], []]); expect(partnersOf(s.hand, 9)).toEqual([]);
        const why = (x: number, y: number): string => { const q = applyAction(r, 0, { t: "merge", a: x, b: y }); return q.ok ? "できた" : q.reason; };
        expect(why(0, 1)).toBe(MERGE_NO); expect(why(0, 0)).toBe(MERGE_NO); expect(s.hand.length).toBe(5); expect(s.energy).toBe(3);
        s.energy = 0; expect(why(0, 2)).toContain("エネルギー"); expect(s.hand.length).toBe(5);
        s.energy = 1; expect(why(0, 2)).toBe("できた");
    });
    it("敵は、その階の敵の中から、出会うたびにランダムに出る。保存して読んでも同じ", () =>
    {
        for (const i of [0, 1, 2])
        {
            const names = new Set<string>();
            for (let s = 1; s <= (i > 1 ? 120 : 300); s++) { const r = newRun(s, 1); r.floorIndex = i; names.add(startSoloBattle(r, 0).enemy.name); }
            expect([...names].sort()).toEqual(enemiesFor(i).map(e => e.name).sort());
        }
        const r = newRun(5, 1); startSoloBattle(r, 0);
        const back = parseSave(serialize(r)); expect(back.ok && back.run.solo[0]!.enemy.name).toBe(r.solo[0]!.enemy.name);
    });
    it("全カードが、実際に出せる（止まらない）", () =>
    {
        for (const d of CARD_DEFS)
        {
            const { r, b } = duel(); b.hp[0] = 20; if (d.revive || d.reviveAll) { b.hp[1] = 0; b.down.push(1); } put(b, 0, d.id, d.a, d.g); b.st[0]!.block = d.payBlock ?? 0; b.luck = { 0: d.payLuck ?? 0 }; b.st[0]!.pst!.coin = d.payCoin ?? 0; if (d.discardHits) b.st[0]!.hand.push({ a: 5, g: 0, n: 0 });
            expect(applyAction(r, 0, { t: "card", i: 0 }).ok, d.id).toBe(true);
        }
    });
});

describe("キャラごとのカード", () =>
{
  it("人ごとに、割り当てのキャラの専用カードが多めに出る。宝箱は人数分で、1人1枚ぶんずつ役割に合わせる", () =>
  {
    const r = newRun(3, 3);
    expect(r.members[0]!.char).toBe("kiri"); expect(r.members[1]!.char).toBe("noa"); expect(r.members[2]!.char).toBe("vio");
    let mine = 0, total = 0;
    for (let s = 1; s <= 80; s++) { const q = newRun(s, 4); for (const c of rewardChoices(q, 3, 3)) { total++; if (c.id && roleCardIds("heal").includes(c.id)) mine++; } }
    expect(mine / total).toBeGreaterThan(0.4);      // 回復役（ユノ）には、回復の専用カードが約6割
    const q = newRun(5, 3); expect(q.floor.players.flatMap(p => rewardChoices(q, 1, p)).length).toBe(3);
    expect(parseSave(serialize(r)).ok).toBe(true);
  });
  it("戦いのご褒美の3枚：ふつうのカードは最大1枚。同じ名前で数字だけ違うカードは、並ばない（どのキャラでも、どの階でも）", () =>
  {
    let plain = 0, total = 0;
    for (const ch of CHARACTERS) for (let s = 1; s <= 40; s++)
    {
        const q = newRun(s, 1); q.members[0]!.char = ch.id; q.floorIndex = s % 3;
        const l = rewardChoices(q, 3, 0), names = l.map(cardLabel), few = l.filter(c => c.id === undefined).length;
        expect(l.length).toBe(3); expect(few).toBeLessThanOrEqual(PLAIN_MAX); expect(new Set(names).size, names.join("、")).toBe(3);
        plain += few; total++;
    }
    expect(PLAIN_MAX).toBe(1); expect(plain / total).toBeGreaterThan(0.5);                 // ふつうのカードも、合成の材料として、ちゃんと出る
  });
});

describe("攻めのカード（出血・手札で強くなる・守りなし）", () =>
{
    it("出血：番の終わりごとにダメージ、3回で消える。重なる。出血で敵が倒れると、敵は行動せず、勝ちになる", () =>
    {
        const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 100; b.enemy.pat = [[5, "self"]];
        b.st[0]!.hand = [{ a: 5, g: 0, n: 0, id: "k21" }, { a: 8, g: 0, n: 0, id: "k21" }]; b.st[0]!.energy = 3;
        act(r, 0, { t: "card", i: 0 }); act(r, 0, { t: "card", i: 0 });
        expect(b.enemy.hp).toBe(100 - 5 - 8); expect(b.bleed!.length).toBe(2);
        act(r, 0, { t: "end" }); expect(b.enemy.hp).toBe(87 - 6);                          // 出血 3+3
        act(r, 0, { t: "end" }); act(r, 0, { t: "end" });
        expect(b.bleed ?? []).toEqual([]);
        const q = newRun(3, 1); const c = plainFight(q, 0); c.enemy.hp = 5; c.bleed = [{ dmg: 6, turns: 2 }];
        const hp0 = q.members[0]!.hp; act(q, 0, { t: "end" });
        expect(battleOf(q, 0) ?? null).toBeNull(); expect(q.ev[0]!.type).toBe("reward"); expect(q.members[0]!.hp).toBe(hp0);
    });
    it("猛攻：手札の、ほかの攻撃カード1枚ごとにダメージが増える", () =>
    {
        const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 100;
        b.st[0]!.hand = [{ a: 4, g: 0, n: 0, id: "k23" }, { a: 6, g: 0, n: 0 }, { a: 6, g: 0, n: 0 }, { a: 0, g: 5, n: 0 }]; b.st[0]!.energy = 3;
        act(r, 0, { t: "card", i: 0 }); expect(b.enemy.hp).toBe(100 - (4 + 3 * 2));
    });
    it("攻めのキャラには、守りだけのカードは出ない。専用カードも多い", () =>
    {
        let guard = 0, k = 0, total = 0;
        for (let s = 1; s <= 80; s++) { const q = newRun(s, 1); for (const c of rewardChoices(q, 3, 0)) { total++; if (c.a === 0 && c.g > 0 && !c.id) guard++; if (c.id && (CARD_DEFS.filter(d => d.id === c.id).length > 0 && ATTACK_IDS.includes(c.id))) k++; } }
        expect(guard).toBe(0); expect(k / total).toBeGreaterThan(0.4);
    });
});

describe("守りのカード（反撃・受け流し・全体防御）", () =>
{
    it("反撃の盾：守りで防いでも、敵に6ダメージ。受け流し：この番の攻撃のダメージは0。次の番には残らない", () =>
    {
        const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 100; b.enemy.pat = [[10, "self"]];
        b.st[0]!.hand = [{ a: 0, g: 8, n: 0, id: "k26" }, { a: 0, g: 3, n: 0, id: "k28" }]; b.st[0]!.energy = 3;
        act(r, 0, { t: "card", i: 0 }); act(r, 0, { t: "card", i: 0 });
        const hp0 = r.members[0]!.hp; const bh = b.hp[0]!;
        act(r, 0, { t: "end" });
        expect(b.enemy.hp).toBe(94); expect(b.hp[0]).toBe(bh);                           // 反撃6・ダメージ0
        expect(b.counter).toBeUndefined(); expect(b.parry).toBeUndefined();               // 次の番に持ち越さない
        void hp0;
    });
    it("反撃で敵が倒れたら、勝ち", () =>
    {
        const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = 4; b.enemy.pat = [[10, "self"]];
        b.st[0]!.hand = [{ a: 0, g: 6, n: 0, id: "k27" }]; b.st[0]!.energy = 3;
        act(r, 0, { t: "card", i: 0 }); act(r, 0, { t: "end" });
        expect(battleOf(r, 0) ?? null).toBeNull(); expect(r.ev[0]!.type).toBe("reward");
    });
});

describe("補助のカード（バフ・ためる・エナジー・状態異常）", () =>
{
    const mk = (n = 2) => { const r = newRun(3, n); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 100; if (n > 1) joinBattle(b, 1, r.members[1]!.deck, new Rng(9), 40); return { r, b }; };
    it("鼓舞：仲間みんなの攻撃が、この戦いの間＋2。守りの号令も同じ", () =>
    {
        const { r, b } = mk();
        b.st[0]!.hand = [{ a: 0, g: 0, n: 0, id: "k31" }, { a: 0, g: 0, n: 0, id: "k32" }]; b.st[0]!.energy = 6;
        act(r, 0, { t: "card", i: 0 }); act(r, 0, { t: "card", i: 0 });
        expect(b.bonus![0]).toEqual({ a: 2, g: 2 }); expect(b.bonus![1]).toEqual({ a: 2, g: 2 });
    });
    it("力をためる：次の攻撃に足されて、使い切る。気を集める：次の番のエネルギー＋2。エナジー分与：仲間のエネルギー＋1", () =>
    {
        const { r, b } = mk();
        b.st[0]!.hand = [{ a: 0, g: 0, n: 0, id: "k33" }, { a: 6, g: 0, n: 0 }, { a: 6, g: 0, n: 0 }, { a: 0, g: 0, n: 0, id: "k34" }, { a: 0, g: 0, n: 0, id: "k35" }]; b.st[0]!.energy = 5;
        act(r, 0, { t: "card", i: 0 }); act(r, 0, { t: "card", i: 0 }); expect(b.enemy.hp).toBe(100 - 14);
        act(r, 0, { t: "card", i: 0 }); expect(b.enemy.hp).toBe(100 - 14 - 6);
        const e1 = b.st[1]!.energy; act(r, 0, { t: "card", i: 1 }); expect(b.st[1]!.energy).toBe(e1 + 1);
        act(r, 0, { t: "card", i: 0 }); expect(b.st[0]!.nextEnergy).toBe(2);
        b.st[0]!.done = true; b.st[1]!.done = true; b.enemy.pat = [[1, "self"]];
    });
    it("毒：番の終わりごとにダメージ、1ずつ減る。弱体：敵の攻撃が7割・2回。痺れ：動けない（ボスには効かない）", () =>
    {
        const { r, b } = mk(1); b.enemy.pat = [[10, "self"]];
        b.st[0]!.hand = [{ a: 0, g: 0, n: 0, id: "k36" }, { a: 0, g: 0, n: 0, id: "k37" }]; b.st[0]!.energy = 3;
        act(r, 0, { t: "card", i: 0 }); act(r, 0, { t: "card", i: 0 });
        expect(intent(b).dmg).toBe(7);
        const h = b.hp[0]!; act(r, 0, { t: "end" });
        expect(b.enemy.hp).toBe(96); expect(b.hp[0]).toBe(h - 7); expect(b.poison).toBe(3); expect(b.weak).toBe(1);
        const q = mk(1); q.b.enemy.pat = [[10, "self"]]; q.b.st[0]!.hand = [{ a: 2, g: 0, n: 0, id: "k38" }]; q.b.st[0]!.energy = 3;
        act(q.r, 0, { t: "card", i: 0 }); expect(intent(q.b).dmg).toBe(0);
        const hq = q.b.hp[0]!; act(q.r, 0, { t: "end" }); expect(q.b.hp[0]).toBe(hq); expect(intent(q.b).dmg).toBe(10);       // 1回だけ
        const boss = newRun(3, 1); const bb = plainFight(boss, 0); bb.kind = "boss"; bb.st[0]!.hand = [{ a: 2, g: 0, n: 0, id: "k38" }]; bb.st[0]!.energy = 3;
        act(boss, 0, { t: "card", i: 0 }); expect(bb.stun ?? 0).toBe(0);
    });
});

describe("回復のカード（重い・全体・蘇生・犠牲・回復バフ）", () =>
{
    const mk = () => { const r = newRun(3, 2); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 100; joinBattle(b, 1, r.members[1]!.deck, new Rng(9), 40); return { r, b }; };
    const hand = (b: NonNullable<ReturnType<typeof battleOf>>, ...ids: string[]) => { b.st[0]!.hand = ids.map(id => ({ a: 0, g: 0, n: 0, id })); b.st[0]!.energy = 3; };
    it("エネルギーが重い：命の水は3、エネルギーが足りなければ出せない。癒しの雨は全員を回復", () =>
    {
        const { r, b } = mk(); b.hp[0] = 20; b.hp[1] = 20;
        hand(b, "k40", "k39"); b.st[0]!.energy = 2;
        expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(false);
        b.st[0]!.energy = 3; act(r, 0, { t: "card", i: 0 }); expect(b.st[0]!.energy).toBe(0); expect(b.hp[0] + b.hp[1]).toBe(40 + 20);
        const c = mk(); c.b.hp[0] = 20; c.b.hp[1] = 20; hand(c.b, "k39"); act(c.r, 0, { t: "card", i: 0 }); expect(c.b.hp[0]).toBe(28); expect(c.b.hp[1]).toBe(28);
    });
    it("蘇生：倒れた仲間を立ち上がらせる。仲間がいなければ出せない。回復バフ：回復した人の攻撃・守りが増える", () =>
    {
        const { r, b } = mk(); hand(b, "k41");
        expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(false);
        b.hp[1] = 0; b.down.push(1); act(r, 0, { t: "card", i: 0 });
        expect(b.hp[1]).toBe(15); expect(b.down).not.toContain(1);
        const c = mk(); c.b.hp[1] = 10; c.b.hp[0] = 40; hand(c.b, "k43"); act(c.r, 0, { t: "card", i: 0 });
        expect(c.b.hp[1]).toBe(16); expect(c.b.bonus![1]!.a).toBe(2);
    });
    it("命の献上：自分が倒れ、倒れた仲間みんなを蘇生。その階では、休憩でも蘇生されない。次の階では起きられる", () =>
    {
        const { r, b } = mk(); const q = newRun(3, 3); const bb = plainFight(q, 0); joinBattle(bb, 1, q.members[1]!.deck, new Rng(9), 40); joinBattle(bb, 2, q.members[2]!.deck, new Rng(9), 40);
        bb.enemy.pat = [[0, "self"]]; bb.hp[1] = 0; bb.hp[2] = 0; bb.down.push(1, 2); bb.st[0]!.hand = [{ a: 0, g: 0, n: 0, id: "k42" }]; bb.st[0]!.energy = 3; bb.st[1]!.done = true; bb.st[2]!.done = true;
        act(q, 0, { t: "card", i: 0 });
        expect(bb.hp[1]).toBe(20); expect(bb.hp[2]).toBe(20); expect(bb.hp[0]).toBe(0); expect(bb.down).toContain(0);
        expect(q.floor.noRevive).toEqual([0]);
        q.members[0]!.hp = 0; expect(restHeal(q, 0)).toBe(0); expect(q.members[0]!.hp).toBe(0);      // 休憩でも蘇生されない
        nextFloor(q); expect(q.members[0]!.hp).toBeGreaterThan(0);                                    // 次の階では起きられる
        void r; void b;
    });
});

describe("運まかせのカード（確率・成功率アップ・コイン・体力を賭ける）", () =>
{
    const fresh = (seed: number) => { const r = newRun(seed, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 200; b.enemy.pat = [[1, "self"]]; return { r, b }; };
    const play = (r: Run, b: NonNullable<ReturnType<typeof battleOf>>, id: string, a: number) => { b.st[0]!.hand = [{ a, g: 0, n: 0, id }]; b.st[0]!.energy = 3; act(r, 0, { t: "card", i: 0 }); };
    it("成功率は、だいたいその％。幸運のおまじないで上がる（上限95）", () =>
    {
        let hit = 0, hitLuck = 0; const N = 300;
        for (let s = 1; s <= N; s++)
        {
            const { r, b } = fresh(s); play(r, b, "k45", 10); if (b.enemy.hp < 200) hit++;                // 70％
            const q = fresh(s + 1000); q.b.luck = { 0: 100 }; play(q.r, q.b, "k45", 10); if (q.b.enemy.hp < 200) hitLuck++;
        }
        expect(hit / N).toBeGreaterThan(0.6); expect(hit / N).toBeLessThan(0.8);
        expect(hitLuck / N).toBeGreaterThan(0.9); expect(hitLuck / N).toBeLessThan(1);                    // 95％で頭打ち
    });
    it("古い金のさいころ・福の神：コインが増える（はずれても）。勝つ前に、その場で財布に入る", () =>
    {
        const { r, b } = fresh(3); const c0 = r.members[0]!.coin;
        play(r, b, "k47", 8); b.st[0]!.hand = [{ a: 0, g: 0, n: 0, id: "k49" }]; act(r, 0, { t: "card", i: 0 });
        expect(b.luck![0]).toBe(10); expect(r.members[0]!.coin - c0).toBe(11);
        b.enemy.hp = 1; b.st[0]!.hand = [{ a: 5, g: 0, n: 0 }]; b.st[0]!.energy = 3; act(r, 0, { t: "card", i: 0 });
        expect(r.members[0]!.coin - c0).toBe(10 + 11);                                                   // 1階の勝ちの収入10 + カードの11
    });
    it("体力を賭ける：体力が減る。身を削る大博打は半分、命懸けの一撃は1になる（0にはならない）", () =>
    {
        const { r, b } = fresh(4); b.hp[0] = 40; play(r, b, "k50", 30); expect(b.hp[0]).toBe(30);
        const q = fresh(4); q.b.hp[0] = 40; play(q.r, q.b, "k51", 50); expect(q.b.hp[0]).toBe(20);
        const w = fresh(4); w.b.hp[0] = 40; play(w.r, w.b, "k52", 70); expect(w.b.hp[0]).toBe(1);
    });
});

describe("攻めのカード30案・1戦1回・強化・合成で成長", () =>
{
    const fresh = () => { const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 200; b.enemy.pat = [[1, "self"]]; r.members[0]!.hp = 40; b.hp[0] = 40; return { r, b }; };
    const hand = (b: NonNullable<ReturnType<typeof battleOf>>, ...cs: { id?: string; a: number; n?: number }[]) => { b.st[0]!.hand = cs.map(c => ({ a: c.a, g: 0, n: c.n ?? 0, ...(c.id ? { id: c.id } : {}) })); b.st[0]!.energy = 5; };
    it("1戦1回のカードは、出すと捨て札に行かず、その戦いの間は消える（デッキは減らない）", () =>
    {
        const { r, b } = fresh(); hand(b, { id: "k62", a: 0 }); const d0 = r.members[0]!.deck.length;
        act(r, 0, { t: "card", i: 0 });
        expect(b.st[0]!.disc.some(c => c.id === "k62")).toBe(false); expect(b.st[0]!.draw.some(c => c.id === "k62")).toBe(false);
        expect(r.members[0]!.deck.length).toBe(d0);
        expect(b.hp[0]).toBe(34); expect(b.bonus![0]!.a).toBe(4);
    });
    it("連続攻撃・二刀乱舞・燕返し・先手必勝・とどめ・瀕死・剣の山", () =>
    {
        let t = fresh(); hand(t.b, { id: "k53", a: 2 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(190);
        t = fresh(); hand(t.b, { id: "k54", a: 5 }, { a: 6 }, { a: 6 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(200 - 5 * 4);
        t = fresh(); hand(t.b, { id: "k56", a: 7 }); t.b.enemy.hp = 7; const e = t.b.st[0]!.energy; act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBeLessThan(1); void e;
        t = fresh(); hand(t.b, { id: "k71", a: 9 }, { id: "k71", a: 9 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(182); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(173);
        t = fresh(); t.b.enemy.hp = 90; hand(t.b, { id: "k70", a: 10 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(70);
        t = fresh(); t.b.hp[0] = 20; hand(t.b, { id: "k65", a: 12 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(200 - 36);
        t = fresh(); hand(t.b, { id: "k67", a: 6 }, { a: 4 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(180);
        t = fresh(); hand(t.b, { id: "k67", a: 6 }, { a: 0 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(194);
    });
    it("剣の山：画面のカードに出す攻撃（handAttack）は、実際のダメージと同じ。武器と、強くした分も合う", () =>
    {
        for (const [mine, other] of [[6, 4], [6, 0], [9, 4], [9, 0]] as const)
        {
            const t = fresh(); hand(t.b, { id: "k67", a: mine }, { a: other });
            t.b.bonus = { ...t.b.bonus, 0: { a: 2, g: 0 } };
            const shown = handAttack(t.b, 0, 0) + atkBonus(t.b, 0), before = t.b.enemy.hp;
            act(t.r, 0, { t: "card", i: 0 });
            expect(before - t.b.enemy.hp).toBe(shown);
        }
        const t = fresh(); hand(t.b, { a: 5 }, { a: 4 }); expect(handAttack(t.b, 0, 0)).toBe(5);      // ふつうのカードは、そのまま
    });
    it("出血爆発・傷口をえぐる・止まらぬ出血・血を吸う刃", () =>
    {
        let t = fresh(); t.b.bleed = [{ dmg: 3, turns: 3 }, { dmg: 4, turns: 2 }]; hand(t.b, { id: "k58", a: 0 }); act(t.r, 0, { t: "card", i: 0 });
        expect(t.b.enemy.hp).toBe(200 - 9 - 8); expect(t.b.bleed).toEqual([]);
        t = fresh(); t.b.bleed = [{ dmg: 1, turns: 1 }, { dmg: 1, turns: 1 }]; hand(t.b, { id: "k59", a: 4 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(200 - 10);
        t = fresh(); t.b.bleed = [{ dmg: 1, turns: 1 }]; hand(t.b, { id: "k61", a: 0 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.bleed![0]!.turns).toBe(3);
        t = fresh(); t.b.hp[0] = 20; hand(t.b, { id: "k60", a: 6 }); act(t.r, 0, { t: "card", i: 0 }); act(t.r, 0, { t: "end" }); expect(t.b.hp[0]).toBe(20 - 1 + 1);   // 敵の攻撃1・出血3の半分
    });
    it("狂戦士の咆哮：この番の攻撃が2倍。紅い月：コスト0。無防備の一撃：守りが0。攻撃の構え：攻撃を引く", () =>
    {
        let t = fresh(); hand(t.b, { id: "k64", a: 0 }, { a: 6 }); act(t.r, 0, { t: "card", i: 0 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(188);
        t = fresh(); hand(t.b, { id: "k66", a: 0 }, { a: 6 }); t.b.st[0]!.energy = 2; act(t.r, 0, { t: "card", i: 0 }); expect(t.b.st[0]!.energy).toBe(0); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(194);
        t = fresh(); hand(t.b, { id: "k69", a: 20 }, { a: 0, id: "k18" }); t.b.st[0]!.block = 7; act(t.r, 0, { t: "card", i: 0 }); expect(t.b.st[0]!.block).toBe(0);
        t = fresh(); t.b.st[0]!.draw = [{ a: 0, g: 5, n: 0 }, { a: 6, g: 0, n: 0 }, { a: 6, g: 0, n: 0 }]; hand(t.b, { id: "k68", a: 0 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.st[0]!.hand.filter(c => c.a > 0).length).toBe(2);
    });
    it("強化：闘気の目覚めは毎番エネルギー＋1、血の流儀は攻撃のたびに出血、鍛錬は攻撃＋3。種類の表示", () =>
    {
        let t = fresh(); hand(t.b, { id: "k73", a: 0 }); act(t.r, 0, { t: "card", i: 0 });
        act(t.r, 0, { t: "end" }); expect(t.b.st[0]!.energy).toBe(4);
        t = fresh(); hand(t.b, { id: "k74", a: 0 }, { a: 6 }); act(t.r, 0, { t: "card", i: 0 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.bleed!.length).toBe(1);
        t = fresh(); hand(t.b, { id: "k75", a: 0 }, { a: 6 }); act(t.r, 0, { t: "card", i: 0 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(191);
        expect(cardKind({ a: 0, g: 0, n: 0, id: "k73" })).toBe("power"); expect(cardKind({ a: 6, g: 0, n: 0 })).toBe("attack"); expect(cardKind({ a: 0, g: 5, n: 0 })).toBe("skill");
    });
    it("合成で成長：成長する刃は合成のたび＋3（合成したカードは、同じカードどうし）", () =>
    {
        const base = { id: "k76", a: 6, g: 0, n: 0 };
        const t = fresh(); hand(t.b, base, { ...base }); act(t.r, 0, { t: "merge", a: 0, b: 1 });
        const m = t.b.st[0]!.hand.at(-1)!; expect(m.n).toBe(1); expect(m.a).toBe(15);
        const q = fresh(); hand(q.b, { ...m }); act(q.r, 0, { t: "card", i: 0 }); expect(q.b.enemy.hp).toBe(200 - (15 + 3));
        const w = fresh(); hand(w.b, { id: "k77", a: 2, n: 2 }); act(w.r, 0, { t: "card", i: 0 }); expect(w.b.enemy.hp).toBe(200 - 2 * 5);
    });
});

const ATTACK_IDS = roleCardIds("attack");

describe("攻めのカード追加・メインとサブの合成・レシピ", () =>
{
    const fresh = () => { const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[1, "self"]]; r.members[0]!.hp = 40; b.hp[0] = 40; return { r, b }; };
    const hand = (b: ReturnType<typeof fresh>["b"], ...cs: { id?: string; a: number; g?: number; n?: number }[]) => { b.st[0]!.hand = cs.map(c => ({ a: c.a, g: c.g ?? 0, n: c.n ?? 0, ...(c.id ? { id: c.id } : {}) })); b.st[0]!.energy = 6; };
    it("千本桜：体力が1になるまで1ずつ。体力1では出せない", () =>
    {
        const t = fresh(); hand(t.b, { id: "k83", a: 1 }); act(t.r, 0, { t: "card", i: 0 });
        expect(t.b.enemy.hp).toBe(300 - 39); expect(t.b.hp[0]).toBe(1);
        const u = fresh(); u.b.hp[0] = 1; hand(u.b, { id: "k83", a: 1 }); expect(() => act(u.r, 0, { t: "card", i: 0 })).toThrow();
    });
    it("百裂拳・刃の舞・守りなき刃・剣の極み・全力の構え", () =>
    {
        let t = fresh(); hand(t.b, { id: "k78", a: 2 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(300 - 2 * 3 * 6);      // エネルギー6を全部使う
        t = fresh(); hand(t.b, { id: "k80", a: 3 }, { a: 6 }, { a: 6 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(300 - 9);
        t = fresh(); hand(t.b, { id: "k81", a: 8 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(284);
        t = fresh(); hand(t.b, { id: "k81", a: 8 }); t.b.st[0]!.block = 3; act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(292);
        t = fresh(); hand(t.b, { id: "k79", a: 0 }, { a: 0, g: 5 }, { a: 0, g: 5 }); t.b.st[0]!.draw = [{ a: 4, g: 0, n: 0 }, { a: 0, g: 5, n: 0 }, { a: 4, g: 0, n: 0 }];
        act(t.r, 0, { t: "card", i: 0 }); expect(t.b.st[0]!.hand.filter(c => c.a > 0).length).toBe(2); expect(t.b.st[0]!.hand.some(c => c.g > 0)).toBe(false);
    });
    it("合成：最初に選んだほうがメイン（番号が増える・IDはメインのまま）", () =>
    {
        const t = fresh(); hand(t.b, { id: "k76", a: 6, n: 2 }, { id: "k76", a: 6, n: 0 });
        act(t.r, 0, { t: "merge", a: 0, b: 1 }); const m = t.b.st[0]!.hand.at(-1)!; expect(m.id).toBe("k76"); expect(m.n).toBe(3);
        const u = fresh(); hand(u.b, { id: "k76", a: 6, n: 0 }, { id: "k76", a: 6, n: 2 });
        act(u.r, 0, { t: "merge", a: 0, b: 1 }); expect(u.b.st[0]!.hand.at(-1)!.n).toBe(1);
    });
    it("レシピ：血の誓い×紅い月→血月の契り（どちらがメインでも同じ）。レシピのない別カードは合成できない。できたカードは宝箱に出ない", () =>
    {
        for (const [x, y] of [["k62", "k66"], ["k66", "k62"]] as const)
        {
            const t = fresh(); hand(t.b, { id: x, a: 0 }, { id: y, a: 0 }); act(t.r, 0, { t: "merge", a: 0, b: 1 });
            expect(t.b.st[0]!.hand.at(-1)!.id).toBe("k84");
        }
        const u = fresh(); hand(u.b, { id: "k62", a: 0 }, { id: "k58", a: 0 }); expect(() => act(u.r, 0, { t: "merge", a: 0, b: 1 })).toThrow();
        const ids = new Set<string>(); for (let i = 0; i < 300; i++) for (const c of chestCards(1, pool => pool.slice(i % 50, (i % 50) + 3))) if (c.id) ids.add(c.id);
        expect(["k84", "k85", "k86"].some(i => ids.has(i))).toBe(false);
        expect(canMerge({ a: 0, g: 0, n: 0, id: "k58" }, { a: 0, g: 0, n: 0, id: "k61" })).toBe(true);
    });
});

describe("敵が複数の戦闘・全体攻撃", () =>
{
    const mob = (name: string, hp: number, pat: [number, "self" | "one" | "all"][] = [[3, "self"]]) => ({ name, max: hp, hp, pat });
    const fresh = () =>
    {
        const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 100; b.enemy.pat = [[2, "self"]];
        b.mobs = [mob("B", 60), mob("C", 40)]; r.members[0]!.hp = 80; b.hp[0] = 80; return { r, b };
    };
    const hand = (b: ReturnType<typeof fresh>["b"], ...cs: { id?: string; a: number; g?: number }[]) => { b.st[0]!.hand = cs.map(c => ({ a: c.a, g: c.g ?? 0, n: 0, ...(c.id ? { id: c.id } : {}) })); b.st[0]!.energy = 6; };
    it("1枚の攻撃は、狙った敵だけに当たる。狙いが無い・倒れていれば、生きている最初の敵", () =>
    {
        let t = fresh(); hand(t.b, { a: 6 }); act(t.r, 0, { t: "card", i: 0, e: 1 }); expect([t.b.enemy.hp, t.b.mobs![0]!.hp, t.b.mobs![1]!.hp]).toEqual([100, 54, 40]);
        t = fresh(); hand(t.b, { a: 6 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(94);
        t = fresh(); t.b.enemy.hp = 0; hand(t.b, { a: 6 }); act(t.r, 0, { t: "card", i: 0, e: 0 }); expect(t.b.mobs![0]!.hp).toBe(54);
    });
    it("全体攻撃：旋風斬・剣圧・大破断・死の舞踏は、生きている敵みんなに", () =>
    {
        let t = fresh(); hand(t.b, { id: "k87", a: 4 }); act(t.r, 0, { t: "card", i: 0 }); expect([t.b.enemy.hp, t.b.mobs![0]!.hp, t.b.mobs![1]!.hp]).toEqual([92, 52, 32]);
        t = fresh(); hand(t.b, { id: "k89", a: 3 }, { a: 6 }, { a: 6 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.mobs![1]!.hp).toBe(40 - 7);
        t = fresh(); t.b.mobs![1]!.hp = 0; hand(t.b, { id: "k91", a: 25 }); act(t.r, 0, { t: "card", i: 0 }); expect([t.b.enemy.hp, t.b.mobs![0]!.hp, t.b.mobs![1]!.hp]).toEqual([75, 35, 0]);
        t = fresh(); t.b.hp[0] = 20; hand(t.b, { id: "k92", a: 2 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.enemy.hp).toBe(100 - (2 + 20));
    });
    it("血の雨：みんなに出血。血を吸う…ではなく番の終わりに敵ごとに出血ダメージ", () =>
    {
        const t = fresh(); hand(t.b, { id: "k88", a: 0 }); act(t.r, 0, { t: "card", i: 0 });
        act(t.r, 0, { t: "end" }); expect([t.b.enemy.hp, t.b.mobs![0]!.hp, t.b.mobs![1]!.hp]).toEqual([97, 57, 37]);
    });
    it("乱戦の構え：攻撃のたび、ほかの敵にも半分。連鎖斬り：倒した余りが次の敵へ", () =>
    {
        let t = fresh(); hand(t.b, { id: "k90", a: 0 }, { a: 10 }); act(t.r, 0, { t: "card", i: 0 }); act(t.r, 0, { t: "card", i: 0, e: 0 });
        expect([t.b.enemy.hp, t.b.mobs![0]!.hp, t.b.mobs![1]!.hp]).toEqual([90, 55, 35]);
        t = fresh(); t.b.enemy.hp = 5; hand(t.b, { id: "k93", a: 8 }); act(t.r, 0, { t: "card", i: 0, e: 0 }); expect([t.b.enemy.hp, t.b.mobs![0]!.hp]).toEqual([-3, 57]);
    });
    it("全員倒すまで戦いは続く。敵ごとに行動して、守りで減らす。反撃は殴った敵に返る", () =>
    {
        const t = fresh(); const h = t.b.hp[0]!; t.b.enemy.hp = 0; hand(t.b, { a: 0, g: 0 }); t.b.st[0]!.block = 1; t.b.counter = { 0: 5 };
        expect(defeated(t.b)).toBe(false);
        act(t.r, 0, { t: "end" }); expect(t.b.hp[0]).toBe(h - 2 - 2); expect([t.b.mobs![0]!.hp, t.b.mobs![1]!.hp]).toEqual([55, 35]);   // 2体目と3体目が、3－守り1＝2ずつ。反撃5が、それぞれに返る
    });
    it("全員倒したら勝ち。倒した敵は行動しない。保存して読み直しても同じ", () =>
    {
        const t = fresh(); t.b.enemy.hp = 0; t.b.mobs![0]!.hp = 0; t.b.mobs![1]!.hp = 5; hand(t.b, { a: 6 }); act(t.r, 0, { t: "card", i: 0 });
        expect(defeated(t.b)).toBe(true);
        const back = parseSave(serialize(fresh().r)); expect(back.ok).toBe(true);
    });
    it("敵が複数になる戦闘は、ふつうの戦闘で出る（1〜3体）。ボスは1体", () =>
    {
        const sizes = new Set<number>();
        for (let s = 1; s <= 60; s++) { const r = newRun(s, 1); const b = startSoloBattle(r, 0, true); sizes.add(1 + (b.mobs?.length ?? 0)); if (b.mobs) expect(b.enemy.max).toBeLessThan(40 * soloHpPercent(1) / 100); }
        expect([...sizes].sort()).toEqual([1, 2, 3]);
        expect(newBossBattle(0, 2, [0]).mobs).toBeUndefined();
    });
});

describe("合成で能力が変わるカード", () =>
{
    const fresh = () => { const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 100; b.enemy.pat = [[1, "self"]]; b.mobs = [{ name: "B", max: 50, hp: 50, pat: [[1, "self"]] }]; return { r, b }; };
    const hand = (b: ReturnType<typeof fresh>["b"], ...cs: { id: string; a: number; n: number }[]) => { b.st[0]!.hand = cs.map(c => ({ g: 0, ...c })); b.st[0]!.energy = 6; };
    it("変幻の刃：n=0 は攻撃だけ、n=1 で出血が付き、n=2 で全体になる", () =>
    {
        let t = fresh(); hand(t.b, { id: "k94", a: 6, n: 0 }); act(t.r, 0, { t: "card", i: 0, e: 0 }); expect(t.b.enemy.hp).toBe(94); expect(t.b.bleed).toBeUndefined(); expect(t.b.mobs![0]!.hp).toBe(50);
        t = fresh(); hand(t.b, { id: "k94", a: 9, n: 1 }); act(t.r, 0, { t: "card", i: 0, e: 0 }); expect(t.b.bleed!.length).toBe(1); expect(t.b.mobs![0]!.hp).toBe(50);
        t = fresh(); hand(t.b, { id: "k94", a: 12, n: 2 }); act(t.r, 0, { t: "card", i: 0, e: 0 }); expect(t.b.mobs![0]!.hp).toBe(38); expect(t.b.mobs![0]!.bleed!.length).toBe(1);
    });
    it("覚醒の構え：合成するとエネルギーを増やすだけでなく、次の攻撃を強くする", () =>
    {
        let t = fresh(); hand(t.b, { id: "k95", a: 0, n: 1 }); act(t.r, 0, { t: "card", i: 0 }); expect(t.b.st[0]!.charge).toBe(8);
        t = fresh(); hand(t.b, { id: "k95", a: 0, n: 2 }); t.b.st[0]!.energy = 3; act(t.r, 0, { t: "card", i: 0 }); expect(t.b.st[0]!.energy).toBe(3 - 2 + 2); expect(t.b.st[0]!.charge).toBe(14);
        expect(effDef({ a: 0, g: 0, n: 2, id: "k95" })!.text).toContain("合成");
    });
});

describe("Slayer のレシピ8つ", () =>
{
    const fresh = () => { const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[1, "self"]]; r.members[0]!.hp = 40; b.hp[0] = 40; return { r, b }; };
    const RECIPES: [string, string, string][] = [["k62", "k66", "k84"], ["k58", "k61", "k85"], ["k80", "k23", "k86"], ["k55", "k1", "k96"], ["k60", "k59", "k97"], ["k24", "k15", "k98"], ["k16", "k64", "k99"], ["k65", "k69", "k100"]];
    it("8つとも、どちらの順番でも、合成すると新しいカードになる。新しいカードは出せる", () =>
    {
        for (const [x, y, z] of RECIPES) for (const [m, s] of [[x, y], [y, x]] as const)
        {
            const t = fresh(); t.b.st[0]!.energy = 6; t.b.st[0]!.hand = [{ a: 0, g: 0, n: 0, id: m }, { a: 0, g: 0, n: 0, id: s }];
            act(t.r, 0, { t: "merge", a: 0, b: 1 }); expect(t.b.st[0]!.hand.at(-1)!.id).toBe(z);
        }
        expect(RECIPES.length).toBe(8);
    });
    it("万刃乱舞：1×20。吸血鬼の牙・贖罪の刃・修羅の太刀・捨て身の極致", () =>
    {
        const play = (id: string, a: number, setup?: (b: ReturnType<typeof fresh>["b"]) => void) => { const t = fresh(); setup?.(t.b); t.b.st[0]!.energy = 6; t.b.st[0]!.hand = [{ a, g: 0, n: 0, id }]; act(t.r, 0, { t: "card", i: 0 }); return t; };
        expect(play("k96", 1).b.enemy.hp).toBe(280);
        const m = play("k97", 6, b => { b.bleed = [{ dmg: 1, turns: 1 }, { dmg: 1, turns: 1 }]; }); expect(m.b.enemy.hp).toBe(300 - (6 + 8)); expect(m.b.bleed!.length).toBe(3);
        const g = play("k98", 30); expect(g.b.enemy.hp).toBe(270); expect(g.b.hp[0]).toBe(34); expect(g.b.bleed!.length).toBe(1);
        const s = play("k99", 25); expect(s.b.enemy.hp).toBe(275); expect(s.b.hp[0]).toBe(30);
        const e = play("k100", 30, b => { b.hp[0] = 10; }); expect(e.b.enemy.hp).toBe(300 - 90);
    });
});

describe("Guardian の守りで攻撃するカード", () =>
{
    const fresh = () => { const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[10, "one"]]; r.members[0]!.hp = 40; b.hp[0] = 40; b.st[0]!.energy = 9; return b; };
    const give = (b: ReturnType<typeof fresh>, ...ids: string[]) => { b.st[0]!.hand = ids.map(id => ({ a: cardDef(id)!.a, g: cardDef(id)!.g, n: 0, id })); };
    it("盾撃ち・破城の一撃・盾突進・重い一撃", () =>
    {
        const b = fresh(); b.st[0]!.block = 12; give(b, "k101"); playCard(b, 0, 0); expect(b.enemy.hp).toBe(285); expect(b.st[0]!.block).toBe(15);
        const c = fresh(); c.st[0]!.block = 10; give(c, "k102"); playCard(c, 0, 0); expect(c.enemy.hp).toBe(270); expect(c.st[0]!.block).toBe(0);
        const d = fresh(); d.st[0]!.block = 6; give(d, "k104"); playCard(d, 0, 0); expect(d.enemy.hp).toBe(295);
        const e = fresh(); e.st[0]!.block = 4; give(e, "k103"); playCard(e, 0, 0); expect(e.enemy.hp).toBe(288);
        const f = fresh(); f.st[0]!.block = 1; give(f, "k103"); playCard(f, 0, 0); expect(f.enemy.hp).toBe(300);
    });
    it("鉄壁の拳は番の終わりに、守りの半分を敵に与える／守りの力で攻撃が増える", () =>
    {
        const b = fresh(); give(b, "k105", "k109"); playCard(b, 0, 0); playCard(b, 0, 0); expect(b.st[0]!.block).toBe(13); endRound(b); expect(b.enemy.hp).toBe(300 - 6 - 6);
        const c = fresh(); c.st[0]!.block = 10; give(c, "k106", "k112"); playCard(c, 0, 0); playCard(c, 0, 0); expect(c.enemy.hp).toBe(300 - 5 - 3);
    });
    it("構えて撃つ・盾の嵐・守りを力に", () =>
    {
        const b = fresh(); give(b, "k107", "k112"); playCard(b, 0, 0); playCard(b, 0, 0); expect(b.enemy.hp).toBe(300 - 9);
        const c = fresh(); give(c, "k111", "k114", "k114"); playCard(c, 0, 0); expect(c.enemy.hp).toBe(300 - 14);
        const d = fresh(); give(d, "k110", "k114", "k112"); playCard(d, 0, 0); playCard(d, 0, 0); playCard(d, 0, 0); expect(d.enemy.hp).toBe(300 - 7);
    });
    it("倍返し・返し技・怒りの盾・揺れる羽織・全体防御・かばう・城壁の砲撃", () =>
    {
        const b = fresh(); give(b, "k115"); playCard(b, 0, 0); endRound(b); expect(b.enemy.hp).toBe(280);
        const c = fresh(); give(c, "k135"); playCard(c, 0, 0); endRound(c); expect(c.enemy.hp).toBe(290); expect(c.hp[0]).toBe(40);
        const d = fresh(); give(d, "k136"); playCard(d, 0, 0); endRound(d); expect(d.hp[0]).toBe(36);
        const e = fresh(); give(e, "k132"); playCard(e, 0, 0); endRound(e); expect(e.hp[0]).toBe(40);
        const f = fresh(); give(f, "k134"); playCard(f, 0, 0); expect(f.st[0]!.block).toBe(0); f.hp[0] = 20; give(f, "k134"); playCard(f, 0, 0); expect(f.st[0]!.block).toBe(10);
        const g = fresh(); g.st[0]!.block = 7; g.mobs = [{ name: "B", max: 50, hp: 50, pat: [[1, "self"]] }]; give(g, "k108"); playCard(g, 0, 0); expect(g.enemy.hp).toBe(282); expect(g.mobs![0]!.hp).toBe(32);
    });
    it("育つ盾は合成で守りが増える。専用カードは50枚", () =>
    {
        const x = { a: 0, g: 6, n: 1, id: "k137" }; const b = fresh(); b.st[0]!.hand = [x]; playCard(b, 0, 0); expect(b.st[0]!.block).toBe(10);
        expect(CHARACTERS.length).toBe(20);
    });
});

describe("Tactician の補助カード", () =>
{
    const fresh = (n = 1) => { const r = newRun(3, n); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[1, "self"]]; b.st[0]!.energy = 9; return b; };
    const give = (b: ReturnType<typeof fresh>, ...ids: string[]) => { b.st[0]!.hand = ids.map(id => ({ a: cardDef(id)!.a, g: cardDef(id)!.g, n: 0, id })); };
    const id = (name: string) => CARD_DEFS.find(c => c.name === name)!.id;
    it("次の攻撃＋・流星の一撃・全員の次の攻撃", () =>
    {
        const b = fresh(); give(b, id("蓄える手"), id("流星の一撃")); playCard(b, 0, 0); playCard(b, 0, 0); expect(b.enemy.hp).toBe(300 - 6 - 28);
        const c = fresh(); give(c, id("作戦指示"), id("指揮棒")); playCard(c, 0, 0); playCard(c, 0, 0); expect(c.enemy.hp).toBe(300 - 5 - 7);
    });
    it("毒：腐食の薬・毒爆発・蝕む刃・毒の霧", () =>
    {
        const b = fresh(); give(b, id("猛毒の瓶"), id("腐食の薬"), id("毒爆発"), id("蝕む刃")); playCard(b, 0, 0); playCard(b, 0, 0); expect(b.enemy.hp).toBe(294); playCard(b, 0, 0); expect(b.enemy.hp).toBe(282); expect(b.poison).toBe(0);
        const c = fresh(); give(c, id("毒針"), id("蝕む刃")); playCard(c, 0, 0); playCard(c, 0, 0); expect(c.enemy.hp).toBe(300 - 3 - 12);
        const d = fresh(); d.mobs = [{ name: "B", max: 50, hp: 50, pat: [[1, "self"]] }]; give(d, id("毒の霧")); playCard(d, 0, 0); expect(d.poison).toBe(4); expect(d.mobs![0]!.poison).toBe(4);
    });
    it("アシスト：一人のときは自分の攻撃に追撃／隙を突く／合わせ技", () =>
    {
        const b = fresh(); give(b, id("援護射撃"), id("指揮棒")); playCard(b, 0, 0); expect(b.enemy.hp).toBe(294); playCard(b, 0, 0); expect(b.enemy.hp).toBe(294 - 4 - 3);
        const c = fresh(); give(c, id("追い風"), id("指揮棒"), id("指揮棒")); playCard(c, 0, 0); playCard(c, 0, 0); playCard(c, 0, 0); expect(c.enemy.hp).toBe(300 - 14);
        const d = fresh(); give(d, id("隙を突く"), id("隙を突く")); playCard(d, 0, 0); expect(d.enemy.hp).toBe(293); playCard(d, 0, 0); expect(d.enemy.hp).toBe(293 - 14);
        const e = fresh(); give(e, id("援護射撃"), id("指揮棒"), id("合わせ技")); for (let i = 0; i < 3; i++) playCard(e, 0, 0); expect(e.enemy.hp).toBe(300 - 6 - (4 + 3) - (8 + 3 + 3));      // 合わせ技には、先に出た追撃3が足される
    });
    it("エネルギー付与・次の番のエネルギー", () =>
    {
        const b = fresh(); give(b, id("満月の祈り")); const e0 = b.st[0]!.energy; playCard(b, 0, 0); expect(b.st[0]!.energy).toBe(e0 - 3 + 2 + 2); expect(b.st[0]!.charge).toBe(8);
    });
    it("8つのレシピ", () =>
    {
        const rs = ["鼓舞|守りの号令", "勝負どころ|作戦指示", "力をためる|満ちる刻", "天啓|満月の祈り", "毒針|腐食の薬", "痺れ薬|混合薬", "援護射撃|追い風", "合わせ技|剣の舞"];
        for (const r of rs) { const [x, y] = r.split("|") as [string, string]; expect(canMerge({ a: 0, g: 0, n: 0, id: id(x) }, { a: 0, g: 0, n: 0, id: id(y) })).toBe(true); }
        expect(CARD_DEFS.filter(c => c.mergeOnly).length).toBe(40);
    });
});

describe("Cleric の回復・蘇生・召喚獣・反転回復", () =>
{
    const fresh = () => { const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[1, "self"]]; b.st[0]!.energy = 9; b.hp[0] = 20; return b; };
    const id = (name: string) => CARD_DEFS.find(c => c.name === name)!.id;
    const give = (b: ReturnType<typeof fresh>, ...names: string[]) => { b.st[0]!.hand = names.map(n => ({ a: cardDef(id(n))!.a, g: cardDef(id(n))!.g, n: 0, id: id(n) })); };
    it("回復・反転回復（敵へのダメージ）・呪い返し・呪いの本", () =>
    {
        const b = fresh(); give(b, "癒しの祈り"); playCard(b, 0, 0); expect(b.hp[0]).toBe(28);
        const c = fresh(); give(c, "呪いの注射"); playCard(c, 0, 0); expect(c.enemy.hp).toBe(288); expect(c.hp[0]).toBe(18);
        const d = fresh(); give(d, "呪い返し", "癒しの祈り"); playCard(d, 0, 0); playCard(d, 0, 0); expect(d.enemy.hp).toBe(297);
        const e = fresh(); give(e, "呪いの本", "反転の癒し"); playCard(e, 0, 0); playCard(e, 0, 0); expect(e.enemy.hp).toBe(288);
        const f = fresh(); give(f, "反転の盾", "癒しの祈り"); playCard(f, 0, 0); playCard(f, 0, 0); expect(f.st[0]!.block).toBe(6 + 3);
    });
    it("蘇生・倒れた仲間がいると強くなる", () =>
    {
        const b = fresh(); b.down = [1]; b.hp[1] = 0; give(b, "弔いの刃"); playCard(b, 0, 0); expect(b.enemy.hp).toBe(300 - 20);
        const c = fresh(); c.down = [1]; c.hp[1] = 0; give(c, "命の灯火"); playCard(c, 0, 0); expect(c.down.length).toBe(0); expect(c.hp[1]).toBe(4);
    });
    it("召喚獣：番の終わりに攻撃・守り・回復。残り番数がなくなると消える。最大3体", () =>
    {
        const b = fresh(); give(b, "子狼を呼ぶ", "獣の咆哮"); playCard(b, 0, 0); playCard(b, 0, 0); expect(b.enemy.hp).toBe(300 - 10); endRound(b); expect(b.enemy.hp).toBe(300 - 13); expect(b.summons![0]!.turns).toBe(2);
        const c = fresh(); give(c, "癒しの鳥を呼ぶ".replace("を呼ぶ", ""), "守りの亀"); playCard(c, 0, 0); endRound(c); expect(c.hp[0]).toBe(23 - 1);
        const d = fresh(); for (const n of ["子狼を呼ぶ", "子狼を呼ぶ", "子狼を呼ぶ", "大鷲を呼ぶ"]) { give(d, n); d.st[0]!.energy = 9; playCard(d, 0, 0); } expect(d.summons!.length).toBe(3);
        const e = fresh(); give(e, "子狼を呼ぶ", "呼び寄せ", "獣笛"); playCard(e, 0, 0); playCard(e, 0, 0); playCard(e, 0, 0); expect(e.summons![0]!.turns).toBe(5); expect(e.summons![0]!.a).toBe(5);
    });
    it("最後の灯：倒れるはずが体力1で立ち上がる（1度だけ）", () =>
    {
        const b = fresh(); b.enemy.pat = [[99, "one"]]; give(b, "最後の灯"); playCard(b, 0, 0); endRound(b); expect(b.hp[0]).toBe(1); expect(b.down.length).toBe(0); endRound(b); expect(b.down.length).toBe(1);
    });
    it("8つのレシピ", () =>
    {
        const rs = ["手当て|大いなる癒し", "癒しの雨|加護", "還る魂|全員を起こす", "墓掘りの一撃|弔いの刃", "大鷲を呼ぶ|森の主", "守りの亀|癒しの鳥", "反転の癒し|呪いの注射", "呪い返し|呪いの本"];
        for (const r of rs) { const [x, y] = r.split("|") as [string, string]; expect(canMerge({ a: 0, g: 0, n: 0, id: id(x) }, { a: 0, g: 0, n: 0, id: id(y) })).toBe(true); }
    });
});

describe("Guardian のレシピ8つ", () =>
{
    const id = (name: string) => CARD_DEFS.find(c => c.name === name)!.id;
    it("8つとも合成できて、できたカードは出せる", () =>
    {
        const rs = ["盾撃ち|鉄壁の拳", "破城の一撃|城壁", "反撃の嵐|とげの盾", "倍返し|痛み分け", "団結の盾|皆の盾", "守護の咆哮|身代わり", "見切り|柳の舞", "空振り誘い|返し技"];
        for (const r of rs) { const [x, y] = r.split("|") as [string, string]; expect(canMerge({ a: 0, g: 0, n: 0, id: id(x) }, { a: 0, g: 0, n: 0, id: id(y) })).toBe(true); }
        const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[1, "self"]]; b.st[0]!.energy = 9; b.st[0]!.block = 10;
        b.st[0]!.hand = [{ a: 0, g: 0, n: 0, id: id("崩城") }]; playCard(b, 0, 0); expect(b.enemy.hp).toBe(270); expect(b.st[0]!.block).toBe(0);
    });
});

describe("Wildcard の運まかせカード", () =>
{
    const fresh = () => { const r = newRun(3, 1); const b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[1, "self"]]; b.st[0]!.energy = 9; return { r, b }; };
    const id = (name: string) => CARD_DEFS.find(c => c.name === name)!.id;
    const give = (b: ReturnType<typeof fresh>["b"], ...names: string[]) => { b.st[0]!.hand = names.map(n => ({ a: cardDef(id(n))!.a, g: cardDef(id(n))!.g, n: 0, id: id(n) })); };
    it("複数回の賭けは1回ずつ当たりはずれ。体力が低いと確率が上がる（死中に活）", () =>
    {
        const { b } = fresh(); give(b, "二度打ち"); playCard(b, 0, 0); expect(b.enemy.hp).toBe(286);
        let tot = 0, runs = 60; for (let s = 1; s <= runs; s++) { const t = fresh(); give(t.b, "破れかぶれ", "賭けの一撃", "賭けの一撃", "賭けの一撃"); playCard(t.b, 0, 0, new Rng(s)); tot += 300 - t.b.enemy.hp; } expect(tot / runs).toBeGreaterThan(10 * 3 * 0.6 * 0.7); expect(tot / runs).toBeLessThan(10 * 3 * 0.6 * 1.3);
        const wins = (hp: number): number => { let n = 0; for (let s = 1; s <= 200; s++) { const a = fresh(); a.b.hp[0] = hp; give(a.b, "死中に活"); playCard(a.b, 0, 0, new Rng(s)); if (a.b.enemy.hp === 275) n++; } return n / 200; };
        expect(wins(30)).toBeGreaterThan(0.35); expect(wins(30)).toBeLessThan(0.55); expect(wins(8)).toBeGreaterThan(0.83); expect(wins(8)).toBeLessThan(0.97);
    });
    it("当たり・はずれの追加効果／体力を賭ける／仲間の命（一人のときは自分）／全員", () =>
    {
        const a = fresh(); give(a.b, "勝負の目", "ツキの流れ"); const d0 = a.b.st[0]!.hand.length; playCard(a.b, 0, 0, new Rng(1)); expect(a.b.st[0]!.hand.length).toBeGreaterThanOrEqual(d0 - 1);
        const b = fresh(); b.b.hp[0] = 40; give(b.b, "仲間の命を賭ける"); b.b.luck = { 0: -100 }; playCard(b.b, 0, 0, new Rng(1)); expect(b.b.hp[0]).toBe(36);
        const c = fresh(); c.b.hp[0] = 40; give(c.b, "全員の運命"); playCard(c.b, 0, 0); expect(c.b.hp[0]).toBe(35); expect(c.b.enemy.hp).toBe(245);
        const d = fresh(); d.b.hp[0] = 40; give(d.b, "勝てば倍", "当たりくじ"); playCard(d.b, 0, 0); playCard(d.b, 0, 0); expect(d.b.enemy.hp).toBe(300 - 20 - 24);
    });
    it("成功率アップ・毎番の成功率・コイン・ギャンブルマス強化", () =>
    {
        const a = fresh(); give(a.b, "笑う運命"); playCard(a.b, 0, 0); expect(a.b.st[0]!.pwx!.luckEach).toBe(5);
        const b = fresh(); give(b.b, "賭場の常連", "胴元の目", "大儲け"); playCard(b.b, 0, 0); playCard(b.b, 0, 0); playCard(b.b, 0, 0); expect(b.b.gl![0]).toBe(10); expect(b.b.gx![0]).toBe(true); expect(b.b.coinGain![0]).toBe(16);
    });
    it("ギャンブルマス：確率の上乗せ（最大95％）と、報酬2倍は1回だけ", () =>
    {
        const r = newRun(3, 1); const m = r.members[0]!; m.gl = 45; m.gx = true; m.coin = 0;
        const ch = { label: "賭ける", steps: [{ chance: 50, then: [{ coin: 10 }], else: [] }] } as Parameters<typeof runChoice>[2];
        runChoice(r, 0, ch); expect(m.gx).toBe(true); m.coin = 0;                              // 賭けのイベントでなければ、使わない
        runChoice(r, 0, ch, { gamble: true } as EventDef); expect(m.gx).toBe(false); expect([0, 20]).toContain(m.coin);
    });
    it("8つのレシピ。Wildcard の専用カードは52枚", () =>
    {
        const rs = ["大当たり|乾坤一擲", "二度打ち|はずれるまで", "願掛け|四つ葉の祈り", "幸運の鈴|笑う運命", "大儲け|金のさいころ", "賭場の常連|貯めて増やす", "仲間の命を賭ける|全員の運命", "運命の逆転|死中に活"];
        for (const r of rs) { const [x, y] = r.split("|") as [string, string]; expect(canMerge({ a: 0, g: 0, n: 0, id: id(x) }, { a: 0, g: 0, n: 0, id: id(y) })).toBe(true); }
        expect(roleCardIds("luck").length).toBe(52);      // 2026-12-27 の見直しで 58 → 52（ほかの役割は、もう52）
    });
});

describe("レアリティ：強いカードほど報酬に出にくい", () =>
{
    it("コスト3は超レア・コスト2か1戦1回はレア・ほかは通常。重みつきの並べ替えは、重ならず、軽いものが多く先頭に来る", () =>
    {
        const nm = (n: string) => CARD_DEFS.find(c => c.name === n)!;
        expect(rarityOf(nm("乾坤一擲"))).toBe(3); expect(rarityOf(nm("大当たり"))).toBe(2); expect(rarityOf(nm("お守り"))).toBe(1); expect(rarityOf({ a: 5, g: 0, n: 0 })).toBe(1);
        const items = [{ id: "a", w: 100 }, { id: "b", w: 10 }]; let first = 0;
        for (let s = 1; s <= 200; s++) { const o = weightedOrder(items, x => x.w, new Rng(s)); expect(o.length).toBe(2); expect(new Set(o.map(x => x.id)).size).toBe(2); if (o[0]!.id === "a") first++; }
        expect(first).toBeGreaterThan(160);
    });
    it("報酬に出るカードの、超レアの割合が、全体の割合より低い", () =>
    {
        let rare = 0, total = 0;
        for (let s = 1; s <= 150; s++) { const q = newRun(s, 4); for (const c of rewardChoices(q, 3, 1)) { total++; if (rarityOf(c) === 3) rare++; } }
        const pool = CARD_DEFS.filter(c => !c.mergeOnly && roleCardIds("attack").includes(c.id)); const share = pool.filter(c => rarityOf(c) === 3).length / pool.length;
        expect(rare / total).toBeLessThan(share);
    });
});

describe("引くカード（キャラごとに2枚）", () =>
{
    it("20キャラ×2枚。どのキャラ用かが決まっている。どれも1枚以上引く（見直しで中身を変えた、紅の導き・怒りの呼吸・笑いの渦・小銭の勘定・運命の読み＝エネルギー、鈍い目覚め＝攻撃、毒見役＝守りのほかは）", () =>
    {
        const ds = CARD_DEFS.filter(c => c.by);
        expect(ds.length).toBe(40);
        expect(ds.filter(c => !(c.draw || c.drawAttack || c.onHit?.draw || c.drawIfBleed || c.redraw || c.drawIfBlock || c.drawIfHit || c.drawIfTaunt || c.drawAll || c.drawGuard || c.drawPerBuff || c.drawPerEnergy || c.drawPerStatus || c.drawPerFollow || c.drawPerHeal || c.drawHeal || c.drawIfDisc || c.fromDisc || c.drawPerSummon || c.drawIfPoison)).map(c => c.name)).toEqual(["紅の導き", "鈍い目覚め", "怒りの呼吸", "笑いの渦", "小銭の勘定", "運命の読み", "毒見役"]);
        for (const ch of CHARACTERS) expect(ds.filter(c => c.by === ch.id).length).toBe(2);
        const r = newRun(3, 1); const b = plainFight(r, 0); b.st[0]!.energy = 5; const c = CARD_DEFS.find(x => x.name === "情報収集")!;
        b.st[0]!.hand = [{ a: 0, g: 0, n: 0, id: c.id }]; b.st[0]!.draw = Array.from({ length: 5 }, () => ({ a: 5, g: 0, n: 0 })); playCard(b, 0, 0, new Rng(1)); expect(b.st[0]!.hand.length).toBe(c.draw);
    });
    it("手札がいっぱいで引けなかったときは、ひとことで知らせる。全部引けたときは出さない", () =>
    {
        const c = CARD_DEFS.find(x => x.name === "情報収集")!, n = c.draw ?? 0, max = floors.player.handMax;
        const say = (others: number): string =>
        {
            const r = newRun(3, 1), s = plainFight(r, 0).st[0]!, plain = (n: number) => Array.from({ length: n }, () => ({ a: 1, g: 0, n: 0 }));
            s.energy = 5; s.hand = [{ a: 0, g: 0, n: 0, id: c.id }, ...plain(others)]; s.draw = plain(9);
            const res = applyAction(r, 0, { t: "card", i: 0 });
            if (!res.ok) throw new Error(res.reason);
            expect(s.hand).toHaveLength(Math.min(max, others + n));
            return res.note.msg;
        };
        expect(n).toBeGreaterThan(1);
        expect(say(max - 1)).toMatch(/^手札がいっぱい（10枚まで）　情報収集：/);       // 頭に出す（長い説明の後ろだと、帯からはみ出す）
        expect(say(max - n + 1)).toContain("手札がいっぱい");
        expect(say(max - n)).not.toContain("手札がいっぱい");                          // ちょうど10枚。全部引けた
    });
    it("パッシブで引く分や、2回出したときの2回目が、いっぱいで引けなかったときも知らせる", () =>
    {
        const max = floors.player.handMax;
        /** others 枚のほかに1枚持って、それを出す。返すのは、ひとことに出たか */
        const say = (pas: string, name: string, others: number, arm = false, draw = 9): boolean =>
        {
            const d = CARD_DEFS.find(x => x.name === name)!, r = newRun(3, 1); r.members[0]!.passives = [pas];
            const b = plainFight(r, 0), s = b.st[0]!, plain = (n: number) => Array.from({ length: n }, () => ({ a: 1, g: 0, n: 0 }));
            b.enemy.hp = b.enemy.max = 5000; s.energy = 9; s.hand = [{ a: d.a, g: d.g, n: 0, id: d.id }, ...plain(others)]; s.draw = plain(draw); s.disc = [];
            if (arm) { const a = applyAction(r, 0, { t: "skill", k: "actDouble" }); if (!a.ok) throw new Error(a.reason); }
            const res = applyAction(r, 0, { t: "card", i: 0 });
            if (!res.ok) throw new Error(res.reason);
            return res.note.msg.includes("手札がいっぱい");
        };
        const hurt = CARD_DEFS.find(x => (x.hurt ?? 0) > 0 && (x.draw ?? 0) >= 2 && !x.gamble)!, twice = CARD_DEFS.find(x => x.a > 0 && x.draw === 2 && !x.gamble && !x.hurt && !x.hpHits && !x.mergeOnly)!;
        expect(say("zanku-3C", hurt.name, max - 2)).toBe(true);                      // 狂戦士の血：先にパッシブで2枚引き、カードの分が引けない
        expect(say("zanku-3C", hurt.name, max - 2 - hurt.draw!)).toBe(false);        // 全部引けた
        expect(say("zanku-2B", twice.name, max - 2, true)).toBe(true);               // 狂気の連打：2回目の2枚が引けない
        expect(say("zanku-2B", twice.name, max - 2)).toBe(false);
        expect(say("zanku-2B", twice.name, max - 1, false, 1)).toBe(false);          // 山札も捨て札も無くなって引けないのは、手札のせいではない
    });
});

describe("ボスに勝つと、合成したカードが1枚残る（#76）", () =>
{
    const A = { a: 6, g: 0, n: 0 }, D = { a: 0, g: 5, n: 0 }, same = (x: { a: number; g: number; n: number }, y: { a: number; g: number; n: number }): boolean => x.a === y.a && x.g === y.g && x.n === y.n;
    /** ボス戦を始め、手札を決めて、エネルギーを足す */
    const boss = (players: number, floor = 0): Run =>
    {
        const r = newRun(seedWith("z13"), players); r.picks = {}; r.floorIndex = floor;
        for (let p = 0; p < players; p++) r.members[p]!.deck = starterDeck();      // 役割ごとのデッキの数字に左右されないように、みんな共通のデッキにする
        const b = startBossBattle(r, 0); for (let p = 1; p < players; p++) joinRunBattle(r, p);
        for (let p = 0; p < players; p++) { b.st[p]!.hand = [A, A, A, A, D].map(c => ({ ...c })); b.st[p]!.energy = 9; b.st[p]!.done = false; r.floor.step[p] = "event"; }
        return r;
    };
    const kill = (r: Run): void => { const b = r.boss!; b.enemy.hp = 1; b.st[0]!.hand.push({ a: 50, g: 0, n: 0 }); act(r, 0, { t: "card", i: b.st[0]!.hand.length - 1 }); };
    it("選んだ1枚がデッキに入り、もとの2枚は無くなる。選ぶまで、次の階へ進めない", () =>
    {
        const r = boss(1), before = r.members[0]!.deck.length, atk = r.members[0]!.deck.filter(c => same(c, A)).length;
        act(r, 0, { t: "merge", a: 0, b: 1 }); act(r, 0, { t: "merge", a: 0, b: 2 });      // 6＋6→15、6＋5（守り）→反撃
        kill(r);
        expect(sceneOf(r, 0)).toBe("keep"); expect(r.keep[0]!.length).toBe(2);
        expect(applyAction(r, 0, { t: "next" }).ok).toBe(false); expect(applyAction(r, 0, { t: "keep", i: 9 }).ok).toBe(false);
        const i = r.keep[0]!.findIndex(m => m.made.a === 15); expect(i).toBeGreaterThanOrEqual(0);
        const back = parseSave(serialize(r)); expect(back.ok && sceneOf(back.run, 0)).toBe("keep");      // 選んでいる途中で保存しても、続きから選べる
        act(r, 0, { t: "keep", i });
        const deck = r.members[0]!.deck;
        expect(deck.length).toBe(before - 1); expect(deck.filter(c => same(c, A)).length).toBe(atk - 2); expect(deck.filter(c => same(c, { a: 15, g: 0, n: 1 })).length).toBe(1);
        expect(sceneOf(r, 0)).toBe("floorclear"); expect(applyAction(r, 0, { t: "keep", i: 0 }).ok).toBe(false);
        act(r, 0, { t: "next" }); expect(r.floorIndex).toBe(1);
    });
    it("重ねて合成したカードは、もとの4枚と引きかえに残る。途中のカードは、候補に出ない", () =>
    {
        const r = boss(1), before = r.members[0]!.deck.length;
        act(r, 0, { t: "merge", a: 0, b: 1 }); act(r, 0, { t: "merge", a: 0, b: 1 });      // 15 と 15
        const h = r.boss!.st[0]!.hand, two = h.map((c, k) => (c.a === 15 ? k : -1)).filter(k => k >= 0); expect(two.length).toBe(2);
        act(r, 0, { t: "merge", a: two[0]!, b: two[1]! }); kill(r);
        expect(r.keep[0]!.length).toBe(1); expect(r.keep[0]![0]!.from).toEqual([A, A, A, A]);
        const made = r.keep[0]![0]!.made; act(r, 0, { t: "keep", i: 0 });
        expect(r.members[0]!.deck.length).toBe(before - 3); expect(r.members[0]!.deck.some(c => same(c, made))).toBe(true);
    });
    it("残さないことも選べる。合成しなかった人には、聞かない。仲間は、それぞれ選ぶ", () =>
    {
        const r = boss(3), deck = JSON.stringify(r.members[0]!.deck);
        act(r, 0, { t: "merge", a: 0, b: 1 }); act(r, 1, { t: "merge", a: 0, b: 1 }); kill(r);
        expect([0, 1, 2].map(p => sceneOf(r, p))).toEqual(["keep", "keep", "floorclear"]);
        act(r, 0, { t: "keep", i: null }); expect(JSON.stringify(r.members[0]!.deck)).toBe(deck); expect(sceneOf(r, 1)).toBe("keep");
        act(r, 1, { t: "keep", i: 0 }); for (const p of [0, 1, 2]) act(r, p, { t: "next" });
        expect(r.floorIndex).toBe(1);
    });
    it("ふつうの戦いと、最後の階のボスでは残らない。残せる戦いでは、合成したときのひとことにも出る", () =>
    {
        const last = boss(1, MAX_FLOOR - 1), n = applyAction(last, 0, { t: "merge", a: 0, b: 1 }); expect(n.ok && n.note.msg).not.toContain("残せる");
        kill(last); expect(sceneOf(last, 0)).toBe("floorclear");
        const b1 = boss(1), m = applyAction(b1, 0, { t: "merge", a: 0, b: 1 }); expect(m.ok && m.note.msg).toContain("1枚だけデッキに残せる");
        const s = newRun(7, 1); s.picks = {}; const b = plainFight(s, 0); b.st[0]!.hand = [{ ...A }, { ...A }]; b.st[0]!.energy = 3; s.floor.step[0] = "event";
        act(s, 0, { t: "merge", a: 0, b: 1 }); expect(b.merged).toBeUndefined();
    });
    it("通信：残す操作を読める。形の違うものは読まない", () =>
    {
        expect(parseAction({ t: "keep", i: 2 })).toEqual({ t: "keep", i: 2 }); expect(parseAction({ t: "keep", i: null })).toEqual({ t: "keep", i: null });
        expect(parseAction({ t: "keep" })).toBeNull(); expect(parseAction({ t: "keep", i: "0" })).toBeNull();
    });
    it("版14のセーブを読むと、選びかけは無い。壊れた候補は、読まない", () =>
    {
        const old = JSON.parse(serialize(newRun(3, 2))) as Record<string, unknown>; delete old.keep; old.v = 14;
        const res = parseSave(JSON.stringify(old)); expect(res.ok && res.run.keep).toEqual({});
        expect(parseSave(JSON.stringify({ ...JSON.parse(serialize(newRun(3, 2))), keep: { 0: [{ made: 1 }] } })).ok).toBe(false);
    });
});
