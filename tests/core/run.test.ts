import { describe, expect, it } from "vitest";
import floors from "../../data/floors.json";
import { plainFight } from "./fights";
import { bossesFor, enemiesFor, newBossBattle, CARD_DEFS, MAX_FLOOR, Migration, Rng, SAVE_VERSION, addCard, allDone, canFight, beginRound, defeated, endRound, endTurn, joinRunBattle, battleOf, nextBattleRound, nextFloor, newRun, parseSave, playCard, restHeal, restUpgrade, rewardChoices, serialize, settleBattle, starterDeck, startBossBattle, startSoloBattle, trapHit, merchantDef, applyAction, Card, effDef, junkCard } from "../../src/core";

describe("run（新しい挑戦）", () =>
{
    it("全員が最初のデッキ9枚と体力40で、1階から始まる", () =>
    {
        const r = newRun(5, 3);
        expect(r.floorIndex).toBe(0); expect(r.status).toBe("playing"); expect(r.v).toBe(SAVE_VERSION);
        for (let p = 0; p < 3; p++) { expect(r.members[p]!.deck.length).toBe(9); expect(r.members[p]!.hp).toBe(floors.player.hp); }
    });
    it("同じ種なら、同じ挑戦", () => expect(newRun(9, 4)).toEqual(newRun(9, 4)));
    it("全員のデッキは別の入れ物（1人に足しても、他の人は増えない）", () =>
    {
        const r = newRun(1, 2); addCard(r, 0, { a: 8, g: 0, n: 0 });
        expect(r.members[0]!.deck.length).toBe(10); expect(r.members[1]!.deck.length).toBe(9);
    });
});

describe("run（戦いとのつなぎ）", () =>
{
    it("戦いに入ると、デッキと体力が戦いに渡り、手札が配られる", () =>
    {
        const r = newRun(2, 2); r.members[0]!.hp = 30;
        const b = startSoloBattle(r, 0);
        expect(r.solo[0]).toBe(b); expect(battleOf(r, 0)).toBe(b); expect(b.hp[0]).toBe(30); expect(b.st[0]!.hand.length).toBe(floors.player.hand);
    });
    it("勝つと体力が書き戻る。倒れていた人は、倒れたまま（体力0）。戦いは閉じる", () =>
    {
        const r = newRun(2, 2); const b = startBossBattle(r, 0);
        joinRunBattle(r, 1);
        b.hp[0] = 12; b.hp[1] = 0; b.down.push(1);
        settleBattle(r, b, true);
        expect(r.members[0]!.hp).toBe(12); expect(r.members[1]!.hp).toBe(0); expect(r.boss).toBeNull(); expect(r.status).toBe("playing");
        expect(canFight(r, 1)).toBe(false); expect(canFight(r, 0)).toBe(true);
    });
    it("倒れた人は、休憩の回復と、次の階の回復で戻る", () =>
    {
        const r = newRun(2, 2); r.members[1]!.hp = 0;
        expect(restHeal(r, 1)).toBe(floors.player.heal); expect(canFight(r, 1)).toBe(true);
        const q = newRun(2, 2); q.members[1]!.hp = 0; nextFloor(q);
        expect(q.members[1]!.hp).toBe(floors.player.floorHeal);
    });
    it("ひとりで遊んでいて負けると、挑戦が終わる", () =>
    {
        const r = newRun(2, 1); const b = startSoloBattle(r, 0); b.hp[0] = 0;
        settleBattle(r, b, false);
        expect(r.status).toBe("lost");
    });
    it("仲間がいるとき、ひとりの戦いに負けても、その人が倒れるだけ。全員が倒れたら、終わり", () =>
    {
        const r = newRun(2, 2); const b = startSoloBattle(r, 0); b.hp[0] = 0;
        settleBattle(r, b, false);
        expect(r.status).toBe("playing"); expect(r.members[0]!.hp).toBe(0); expect(r.solo[0]).toBeUndefined();
        const b2 = startSoloBattle(r, 1); b2.hp[1] = 0;
        settleBattle(r, b2, false);
        expect(r.status).toBe("lost");
    });
    it("ボス戦に負けても、戦っていた人が倒れるだけ。全員が倒れたら、終わり", () =>
    {
        const r = newRun(2, 3); const b = startBossBattle(r, 0); joinRunBattle(r, 1);
        b.hp[0] = 0; b.hp[1] = 0;
        settleBattle(r, b, false);
        expect(r.status).toBe("playing"); expect(r.boss).toBeNull();
        expect([0, 1, 2].map(p => r.members[p]!.hp)).toEqual([0, 0, floors.player.hp]);
        const b2 = startBossBattle(r, 2); b2.hp[2] = 0;
        settleBattle(r, b2, false);
        expect(r.status).toBe("lost");
        const solo = newRun(2, 1); const b3 = startBossBattle(solo, 0); b3.hp[0] = 0;      // ひとりで遊んでいるときは、負けたら終わり
        settleBattle(solo, b3, false);
        expect(solo.status).toBe("lost");
    });
    it("通しで1回、戦いを最後まで動かせる（番の終わり→次の番→勝ち）", () =>
    {
        const r = newRun(3, 2); const b = startSoloBattle(r, 0);
        for (let i = 0; i < 40 && !defeated(b); i++)
        {
            const s = b.st[0]!;
            while (s.energy > 0 && s.hand.length > 0 && !defeated(b)) playCard(b, 0, s.hand.findIndex(c => c.a > 0) >= 0 ? s.hand.findIndex(c => c.a > 0) : 0);
            if (defeated(b)) break;
            endTurn(b, 0); expect(allDone(b)).toBe(true);
            if (endRound(b).lost) break;
            nextBattleRound(r, b);
        }
        expect(defeated(b)).toBe(true);
        settleBattle(r, b, true);
        expect(r.members[0]!.hp).toBeGreaterThan(0);
    });
});

describe("run（報酬・イベント）", () =>
{
    it("報酬の候補は3枚。階が上がるほど強い", () =>
    {
        const a = newRun(4, 2); const c1 = rewardChoices(a);
        expect(c1.length).toBe(3);
        const b = newRun(4, 2); b.floorIndex = 2; const c3 = rewardChoices(b);
        const sum = (cs: { a: number; g: number }[]) => cs.reduce((s, c) => s + c.a + c.g, 0);
        expect(sum(c3)).toBeGreaterThan(sum(c1));
    });
    it("報酬を引くと乱数が進む。同じ操作を同じ順にすれば、同じ結果になる", () =>
    {
        const a = newRun(4, 2), b = newRun(4, 2);
        const start = a.rngState;
        const a1 = rewardChoices(a), b1 = rewardChoices(b);
        expect(a1).toEqual(b1);
        expect(a.rngState).not.toBe(start);
        expect(rewardChoices(a)).toEqual(rewardChoices(b));   // 2回目も同じ
    });
    it("休憩：回復は40まで。強化は、自分で選んだカードの、攻撃も守りも25%増える", () =>
    {
        const r = newRun(6, 2); r.members[0]!.hp = 35;
        expect(restHeal(r, 0)).toBe(5); expect(r.members[0]!.hp).toBe(40);
        r.members[1]!.deck = starterDeck();             // 役割で数字が変わるので、共通のデッキで見る
        const d = r.members[1]!.deck, atk = d.findIndex(c => c.a === 6), def = d.findIndex(c => c.g > 0), g = d[def]!.g;
        expect(restUpgrade(r, 1, atk)).toEqual({ a: 8, g: 0, n: 1 });       // 6 × 1.25 = 7.5 → 8（.5 は切り上げ）
        expect(restUpgrade(r, 1, def)).toEqual({ a: 0, g: Math.floor(g * 1.25 + 0.5), n: 1 });
        expect(d.filter(c => c.n === 1).length).toBe(2);                     // 選んだ2枚だけ
        r.members[0]!.deck = [{ a: 4, g: 6, n: 0 }];
        expect(restUpgrade(r, 0, 0)).toEqual({ a: 5, g: 8, n: 1 });          // 両方あるカードは、両方増える
    });
    it("休憩の強化：効果つきのカードは、効果（id）を残したまま強くなる。もう強いカード・もう出ない効果だけのカード・じゃまな札・無い番号は選べない（いま出る効果だけのカードは、upgrade-cards.test.ts）", () =>
    {
        const r = newRun(6, 1), m = r.members[0]!;
        m.deck = [{ a: 4, g: 0, n: 0, id: "k1" }, { a: 0, g: 0, n: 0, id: "k40" }, junkCard(), { a: 15, g: 0, n: 1 }];
        expect(restUpgrade(r, 0, 0)).toEqual({ a: 5, g: 0, n: 1, id: "k1" });
        const before = JSON.stringify(m.deck);
        for (const i of [0, 1, 2, 3, 4, -1, 0.5]) expect(restUpgrade(r, 0, i), "番号" + i).toBeNull();
        expect(JSON.stringify(m.deck)).toBe(before);
    });
    it("罠：体力を失うが、倒れはしない", () =>
    {
        const r = newRun(6, 2); expect(trapHit(r, 0)).toBe(floors.player.trap);
        r.members[1]!.hp = 3; expect(trapHit(r, 1)).toBe(2); expect(r.members[1]!.hp).toBe(1);
        r.members[0]!.hp = 0; expect(trapHit(r, 0)).toBe(0); expect(r.members[0]!.hp).toBe(0);   // 倒れている人は、罠で戻らない
    });
});

describe("run（階の進み）", () =>
{
    it("次の階へ進むと、新しい階の地図になり、全員が少し回復する", () =>
    {
        const r = newRun(7, 2); r.members[0]!.hp = 20; const first = JSON.stringify(r.floor.map);
        nextFloor(r);
        expect(r.floorIndex).toBe(1); expect(JSON.stringify(r.floor.map)).not.toBe(first);
        expect(r.members[0]!.hp).toBe(20 + floors.player.floorHeal);
        expect(r.members[1]!.hp).toBe(floors.player.hp);
    });
    it("最後の階のあとは、挑戦に勝つ", () =>
    {
        const r = newRun(7, 2); r.floorIndex = MAX_FLOOR - 1; nextFloor(r);
        expect(r.status).toBe("won"); expect(r.floorIndex).toBe(MAX_FLOOR - 1);
    });
});

describe("save（版つきのセーブ）", () =>
{
    it("保存して読むと、同じ状態に戻る（戦いの最中も）", () =>
    {
        const r = newRun(8, 3); startBossBattle(r, 1); playCard(r.boss!, 1, 0);
        const res = parseSave(serialize(r));
        expect(res.ok).toBe(true);
        if (res.ok) expect(res.run).toEqual(r);
    });
    it("読んだあとの続きが、読む前と同じ結果になる（乱数の状態が戻る）", () =>
    {
        const r = newRun(8, 2);
        const res = parseSave(serialize(r)); if (!res.ok) throw new Error("読めない");
        expect(rewardChoices(res.run)).toEqual(rewardChoices(r));
    });
    it("古い版は、変換して読める", () =>
    {
        // 版1→2 の変換の例（仮の版2：「名前」の項目が増えた）
        const r = newRun(1, 2); const old = { ...JSON.parse(serialize(r)), v: 1 };
        const mig: Record<number, Migration> = { 1: o => ({ ...o, v: 2, extra: "既定" }) };
        const res = parseSave(JSON.stringify(old), mig, 2);
        expect(res.ok).toBe(true);
        if (res.ok) { expect(res.run.v).toBe(2); expect((res.run as unknown as { extra: string }).extra).toBe("既定"); }
    });
    it("版1（戦いが1つだけの形）のセーブを、いまの版に変換して読める", () =>
    {
        const r = newRun(3, 2); const b = startSoloBattle(r, 0);
        const { solo: _s, boss: _b, ev: _e, ready: _r, ...rest } = JSON.parse(serialize(r));
        const v1 = { ...rest, v: 1, battle: b };
        const res = parseSave(JSON.stringify(v1));
        expect(res.ok).toBe(true);
        if (res.ok) { expect(res.run.v).toBe(SAVE_VERSION); expect(res.run.solo[0]).toEqual(b); expect(res.run.members[0]!.coin).toBe(0); expect(res.run.boss).toBeNull(); expect(res.run.ev).toEqual({}); }
        const bossRun = newRun(3, 2); const bb = startBossBattle(bossRun, 0);
        const { solo: _s2, boss: _b2, ev: _e2, ready: _r2, ...rest2 } = JSON.parse(serialize(bossRun));
        const res2 = parseSave(JSON.stringify({ ...rest2, v: 1, battle: bb }));
        expect(res2.ok && res2.run.boss).toEqual(bb);
    });
    it("版11・12（イベントの新しい効果が無い形）のセーブを、いまの版に変換して読める", () =>
    {
        for (const v of [11, 12])
        {
            const old = JSON.parse(serialize(newRun(3, 2))); old.v = v; delete old.used; delete old.after;
            for (const m of Object.values(old.members) as Record<string, unknown>[]) { delete m.hpPlus; delete m.next; }
            const res = parseSave(JSON.stringify(old)); if (!res.ok) throw new Error(res.reason);
            expect(res.run.v).toBe(SAVE_VERSION); expect(res.run.used).toEqual([]); expect(res.run.after).toEqual({}); expect(res.run.members[1]).toMatchObject({ hpPlus: 0, next: {}, passives: [] });
        }
    });
    it("版6（ご褒美に、もらった物の記録が無い形）のセーブも、選びかけのまま読める", () =>
    {
        const r = newRun(3, 1); const old = JSON.parse(serialize(r));
        const v6 = { ...old, v: 6, ev: { 0: { type: "reward", choices: [{ a: 8, g: 0, n: 0 }], back: [0, 0] } } };
        const res = parseSave(JSON.stringify(v6));
        expect(res.ok).toBe(true);
        if (res.ok) { expect(res.run.v).toBe(SAVE_VERSION); expect(res.run.ev[0]!.choices.length).toBe(1); expect(res.run.ev[0]!.coin).toBeUndefined(); expect(res.run.members[0]!.passives).toEqual([]); expect(res.run.picks[0]).toEqual([1]); }
    });
    it("版7〜9（パッシブはあり、もらった物の記録が無い形）のセーブも、選んだパッシブと選びかけのまま読める", () =>
    {
        const r = newRun(3, 1); const old = JSON.parse(serialize(r)); old.members[0].passives = ["kiri-1A"]; old.picks = { 0: [] };
        for (const v of [7, 8, 9])
        {
            const res = parseSave(JSON.stringify({ ...old, v, ev: { 0: { type: "reward", choices: [{ a: 8, g: 0, n: 0 }], back: [0, 0] } } }));
            expect(res.ok).toBe(true);
            if (res.ok) { expect(res.run.v).toBe(SAVE_VERSION); expect(res.run.members[0]!.passives).toEqual(["kiri-1A"]); expect(res.run.picks[0]).toEqual([]); expect(res.run.ev[0]!.choices.length).toBe(1); expect(res.run.ev[0]!.coin).toBeUndefined(); }
        }
    });
    it("版6〜8のセーブ：戦っている最中の敵に、名前から id が付く（大技を引けるように）。群れの印は外して引き、ボスには付かない", () =>
    {
        const r = newRun(3, 1), b = startSoloBattle(r, 0), old = JSON.parse(serialize(r)); old.v = 6;
        old.solo[0].enemy = { name: "石ネズミＡ", max: 20, hp: 20, pat: [[4, "self"]] }; old.solo[0].mobs = [{ name: "小鬼", max: 20, hp: 20, pat: [[4, "self"]] }];
        expect(b.enemy.id).toBeDefined();
        const v8 = { ...old, v: 8, picks: {}, members: r.members }, reads = [old, { ...v8, v: 7 }, v8].map(x => parseSave(JSON.stringify(x)));
        for (const res of reads) if (!res.ok) throw new Error(res.reason); else { expect(res.run.v).toBe(SAVE_VERSION); expect([res.run.solo[0]!.enemy.id, res.run.solo[0]!.mobs![0]!.id, res.run.solo[0]!.enemy.name]).toEqual(["s6", "s1", "石ネズミＡ"]); }
        const boss = newRun(3, 1); boss.boss = newBossBattle(0, 1, [0]); expect(boss.boss.enemy.id).toBeUndefined(); const again = parseSave(JSON.stringify({ ...JSON.parse(serialize(boss)), v: 6 })); expect(again.ok && again.run.boss).toEqual(boss.boss);
    });
    it("版15（1階の敵を入れかえる前）のセーブ：前の敵やボスと戦っている途中でも読めて、その戦いを最後まで続けられる。次に会うのは新しい敵", () =>
    {
        const r = newRun(3, 1), b = plainFight(r, 0), old = { ...JSON.parse(serialize(r)), v: 15 }; expect(b.enemy.id).toBe("s1");
        const res = parseSave(JSON.stringify(old)); if (!res.ok) throw new Error(res.reason);
        const q = res.run, f = battleOf(q, 0)!; expect(q.v).toBe(SAVE_VERSION); expect(f.enemy).toEqual(b.enemy);
        for (let n = 0; n < 3; n++) { endTurn(f, 0); endRound(f); beginRound(f, new Rng(1), {}); }      // 前の敵も、並びどおりに動く
        expect(f.hp[0]).toBeLessThan(q.members[0]!.hp); f.enemy.hp = 1; f.st[0]!.hand = [{ a: 6, g: 0, n: 0 }]; expect(playCard(f, 0, 0)).toBe(true); expect(defeated(f)).toBe(true);
        const boss = newRun(3, 1); boss.boss = newBossBattle(0, 1, [0]);
        const again = parseSave(JSON.stringify({ ...JSON.parse(serialize(boss)), v: 15 })); expect(again.ok && again.run.boss!.enemy.name).toBe(floors.floors[0]!.boss.name);
        delete q.solo[0]; expect(enemiesFor(0).map(e => e.id)).toContain(startSoloBattle(q, 0).enemy.id); expect(bossesFor(0).map(e => e.id)).toContain(startBossBattle(q, 0).enemy.id);
    });
    it("版10（だれが踏んだかの記録が無い形）のセーブは、見えているマスを、全員が踏んだことにして読める", () =>
    {
        const old = JSON.parse(serialize(newRun(3, 2))), [sx, sy] = old.floor.map.start; old.v = 10;
        for (const row of old.floor.map.tiles) for (const t of row) delete t.trod;
        const res = parseSave(JSON.stringify(old));
        if (!res.ok) throw new Error(res.reason);
        expect(res.run.v).toBe(SAVE_VERSION);
        for (const [y, row] of res.run.floor.map.tiles.entries()) for (const [x, t] of row.entries()) expect(t.trod).toEqual(x === sx && y === sy ? [0, 1] : undefined);
    });
    it("地図のマスが壊れたセーブは、変換の途中で落ちずに、理由つきで断る", () =>
    {
        const base = JSON.parse(serialize(newRun(3, 2))), { map } = base.floor;
        const maps = [undefined, null, {}, { ...map, tiles: [null, [null]] }, { ...map, tiles: map.tiles.slice(1) }, { ...map, tiles: map.tiles.map((row: unknown[]) => row.map(() => null)) }];
        for (const v of [10, SAVE_VERSION])
        {
            for (const m of maps) expect(parseSave(JSON.stringify({ ...base, v, floor: { ...base.floor, map: m } })).ok).toBe(false);
            expect(parseSave(JSON.stringify({ ...base, v })).ok).toBe(true);
        }
    });
    it("版7（ボスの残り体力が無い形）のセーブは、ボスが満タンのまま読める。残り体力は、保存しても残る", () =>
    {
        const r = newRun(3, 2);
        const res = parseSave(JSON.stringify({ ...JSON.parse(serialize(r)), v: 7 }));
        expect(res.ok).toBe(true);
        if (res.ok) { expect(res.run.v).toBe(SAVE_VERSION); const b = startBossBattle(res.run, 0); expect(b.enemy.hp).toBe(b.enemy.max); }
        r.floor.bossHp = 40;
        const kept = parseSave(serialize(r));
        expect(kept.ok).toBe(true); if (kept.ok) expect(startBossBattle(kept.run, 0).enemy.hp).toBe(40);
        const v8 = parseSave(JSON.stringify({ ...r, v: 8 })); expect(v8.ok && v8.run.floor.bossHp).toBe(40);
        for (const bad of [0, -5, "40", null]) expect(parseSave(JSON.stringify({ ...r, floor: { ...r.floor, bossHp: bad } })).ok).toBe(false);
    });
    it("版6〜11（商人が1種類の形）のセーブ：開いている店に、重ならないように商人が付く。品物と値段は変わらない", () =>
    {
        const r = newRun(5, 2), old = JSON.parse(serialize(r));
        const at: [number, number][] = [];
        old.floor.map.tiles.forEach((row: { type: string; stock?: unknown }[], y: number) => row.forEach((t, x) => { if (at.length < 2 && t.type !== "wall") { t.type = "shop"; t.stock = [{ sid: "i0", kind: "item", id: "i1", price: 10 }]; at.push([x, y]); } }));
        for (const v of [6, 7, 8, 9, 10, 11])
        {
            const res = parseSave(JSON.stringify({ ...old, v })); if (!res.ok) throw new Error(res.reason);
            expect(res.run.v).toBe(SAVE_VERSION);
            const got = at.map(([x, y]) => res.run.floor.map.tiles[y]![x]!);
            expect(got.every(t => merchantDef(t.mer) !== undefined)).toBe(true); expect(got[0]!.mer).not.toBe(got[1]!.mer);
            expect(got.map(t => t.stock)).toEqual(at.map(() => [{ sid: "i0", kind: "item", id: "i1", price: 10 }]));
            expect(res.run.floor.map.tiles.flat().filter(t => t.mer).length).toBe(2);                   // まだ開いていない店は、入ったときに決まる
            for (const floor of [undefined, null, {}, { map: null }, { map: { tiles: [null, [null]] } }]) expect(() => parseSave(JSON.stringify({ ...old, v, floor }))).not.toThrow();
        }
    });
    it("版15（攻めのカードを見直す前）のセーブ：デッキ・手札・宝箱・ご褒美・店・残すカードの候補の、数字が変わったカードを、強くなった割合のまま直して読める。ほかは変えない", () =>
    {
        const r = newRun(3, 1), b = startSoloBattle(r, 0), was = (id: string, a: number, g: number, n = 0): Card => ({ id, a, g, n });
        const deck = [was("k78", 4, 0, 1), was("k69", 30, 0), was("k294", 0, 14), was("k16", 92, 0), was("k1", 7, 0), was("k17", 21, 0), { a: 12, g: 0, n: 1 }];
        r.members[0]!.deck = deck; b.st[0]!.hand = [was("k297", 0, 5)]; b.st[0]!.draw = [was("k92", 7, 0)];
        r.ev = { 0: { type: "reward", choices: [was("k91", 51, 0)], back: [0, 0] } }; r.after = { 0: [{ type: "reward", choices: [was("k93", 17, 0)], back: [0, 0] }] };
        const t = r.floor.map.tiles.flat().find(x => x.type !== "wall")!; t.loot = [was("k298", 13, 0)]; t.stock = [{ sid: "c0", kind: "card", card: was("k61", 0, 5), price: 20 }];
        r.keep = { 0: [{ from: [was("k69", 30, 0), was("k69", 30, 0)], made: was("k69", 75, 0, 1) }] };
        const res = parseSave(JSON.stringify({ ...JSON.parse(serialize(r)), v: 15 })); if (!res.ok) throw new Error(res.reason);
        expect(res.run.v).toBe(SAVE_VERSION); expect(res.run.keep).toEqual({ 0: [{ from: [was("k69", 40, 0), was("k69", 40, 0)], made: was("k69", 100, 0, 1) }] });
        expect(res.run.members[0]!.deck).toEqual([was("k78", 8, 0, 1), was("k69", 40, 0), was("k294", 0, 8), was("k16", 0, 0), was("k1", 7, 0), was("k17", 21, 0), { a: 12, g: 0, n: 1 }]);
        expect([res.run.solo[0]!.st[0]!.hand, res.run.solo[0]!.st[0]!.draw]).toEqual([[was("k297", 0, 7)], [was("k92", 9, 0)]]);
        expect([res.run.ev[0]!.choices, res.run.after[0]![0]!.choices]).toEqual([[was("k91", 62, 0)], [was("k93", 23, 0)]]);
        const now = res.run.floor.map.tiles.flat().find(x => x.stock)!; expect([now.loot, now.stock]).toEqual([[was("k298", 17, 0)], [{ sid: "c0", kind: "card", card: was("k61", 0, 4), price: 20 }]]);
        const same = parseSave(serialize(r)); expect(same.ok && same.run).toEqual(r);                        // いまの版のセーブは、直さない
        const deep = "[".repeat(20000) + "]".repeat(20000);                                                 // 入れ子が深すぎる、壊れたセーブ。直す途中で落ちない
        expect(() => parseSave(JSON.stringify({ ...JSON.parse(serialize(newRun(3, 1))), v: 15, used: "ここ" }).replace('"ここ"', deep))).not.toThrow();
    });
    it("版16（守りのカードを見直す前）のセーブ：強くなった割合のまま、新しい数字に直して読める。攻撃と守りが入れかわったカード・攻撃が増えたカードも、同じ割合になる", () =>
    {
        const r = newRun(3, 1), b = startSoloBattle(r, 0), was = (id: string, a: number, g: number, n = 0): Card => ({ id, a, g, n });
        r.members[0]!.deck = [was("k129", 10, 0, 1), was("k133", 6, 0), was("k103", 0, 12), was("k12", 0, 10), was("k30", 0, 36), was("k18", 0, 10), was("k69", 40, 0), was("k26", 0, 8), { a: 0, g: 9, n: 1 }];
        b.st[0]!.hand = [was("k126", 0, 12)]; const t = r.floor.map.tiles.flat().find(x => x.type !== "wall")!; t.stock = [{ sid: "c0", kind: "card", card: was("k300", 0, 4), price: 20 }];
        r.keep = { 0: [{ from: [was("k123", 0, 6), was("k123", 0, 6)], made: was("k123", 0, 15, 1) }] };
        const res = parseSave(JSON.stringify({ ...JSON.parse(serialize(r)), v: 16 })); if (!res.ok) throw new Error(res.reason);
        expect(res.run.v).toBe(SAVE_VERSION);
        // 期待する数字は、data から計算せずに書く。あとでカードの数字を変えても、この版の直し方（run.ts の RENEWED17）は変わらないため
        // 数字が変わらなかったカード（k18）・攻めのカード（k69）・やめたカード（k26）・ふつうのカードは、そのまま
        expect(res.run.members[0]!.deck).toEqual([was("k129", 0, 0, 1), was("k133", 0, 6), was("k103", 24, 12), was("k12", 0, 3), was("k30", 0, 20), was("k18", 0, 10), was("k69", 40, 0), was("k26", 0, 8), { a: 0, g: 9, n: 1 }]);
        expect(res.run.solo[0]!.st[0]!.hand).toEqual([was("k126", 0, 0)]); expect(res.run.floor.map.tiles.flat().find(x => x.stock)!.stock).toEqual([{ sid: "c0", kind: "card", card: was("k300", 0, 8), price: 20 }]);
        expect(res.run.keep[0]).toEqual([{ from: [was("k123", 0, 8), was("k123", 0, 8)], made: was("k123", 0, 20, 1) }]);
        const old = parseSave(JSON.stringify({ ...JSON.parse(serialize(r)), v: 15 })); expect(old.ok && old.run.members[0]!.deck.slice(0, 6)).toEqual(res.run.members[0]!.deck.slice(0, 6));      // 2つ前の版からも、続けて直る
    });
    it("版17（補助のカードを見直す前）のセーブ：強くなった割合のまま、新しい数字に直して読める。攻撃が守りに変わったカード・守りが無くなったカードも、同じ決まりで直る", () =>
    {
        const r = newRun(3, 1), b = startSoloBattle(r, 0), was = (id: string, a: number, g: number, n = 0): Card => ({ id, a, g, n });
        r.members[0]!.deck = [was("k173", 15, 0, 1), was("k169", 14, 0), was("k174", 0, 8), was("k32", 0, 12), was("k150", 0, 0), was("k161", 3, 0), was("k159", 0, 0), was("k129", 0, 0, 1), was("k34", 0, 5), { a: 0, g: 9, n: 1 }];
        b.st[0]!.hand = [was("k171", 8, 0)]; const t = r.floor.map.tiles.flat().find(x => x.type !== "wall")!; t.stock = [{ sid: "c0", kind: "card", card: was("k308", 0, 4), price: 20 }];
        r.keep = { 0: [{ from: [was("k31", 0, 3), was("k32", 0, 6)], made: was("k177", 0, 12, 1) }] };
        const res = parseSave(JSON.stringify({ ...JSON.parse(serialize(r)), v: 17 })); if (!res.ok) throw new Error(res.reason);
        expect(res.run.v).toBe(SAVE_VERSION);
        // 期待する数字は、data から計算せずに書く（版16のテストと同じ理由）。数字が変わらなかったカード（k159）・守りのカード（k129）・やめたカード（k34）・ふつうのカードは、そのまま
        expect(res.run.members[0]!.deck).toEqual([was("k173", 29, 0, 1), was("k169", 0, 14), was("k174", 0, 14), was("k32", 0, 0), was("k150", 0, 3), was("k161", 0, 0), was("k159", 0, 0), was("k129", 0, 0, 1), was("k34", 0, 5), { a: 0, g: 9, n: 1 }]);
        expect(res.run.solo[0]!.st[0]!.hand).toEqual([was("k171", 12, 0)]); expect(res.run.floor.map.tiles.flat().find(x => x.stock)!.stock).toEqual([{ sid: "c0", kind: "card", card: was("k308", 0, 8), price: 20 }]);
        expect(res.run.keep[0]).toEqual([{ from: [was("k31", 0, 3), was("k32", 0, 0)], made: was("k177", 0, 10, 1) }]);
        const old = parseSave(JSON.stringify({ ...JSON.parse(serialize(r)), v: 16 })); expect(old.ok && old.run.members[0]!.deck).toEqual(res.run.members[0]!.deck);      // 2つ前の版からも、続けて直る
    });
    it("版18（回復のカードを見直す前）のセーブ：強くなった割合のまま、新しい数字に直して読める。戦いの途中（前の召喚獣がいる）でも、続きから遊べる", () =>
    {
        const r = newRun(3, 1), b = startSoloBattle(r, 0), was = (id: string, a: number, g: number, n = 0): Card => ({ id, a, g, n });
        r.members[0]!.deck = [was("k194", 20, 0, 1), was("k201", 14, 0), was("k222", 0, 8), was("k39", 0, 0), was("k322", 4, 0), was("k5", 0, 0, 1), was("k129", 0, 0, 1), was("k191", 0, 5), { a: 0, g: 9, n: 1 }];
        b.st[0]!.hand = [was("k221", 14, 0)]; b.summons = [{ name: "大鷲", a: 8, g: 0, h: 0, turns: 2, owner: 0, max: 3 }];
        const t = r.floor.map.tiles.flat().find(x => x.type !== "wall")!; t.stock = [{ sid: "c0", kind: "card", card: was("k225", 0, 12), price: 20 }];
        r.keep = { 0: [{ from: [was("k39", 0, 0), was("k193", 0, 0)], made: was("k228", 0, 12, 1) }] };
        const res = parseSave(JSON.stringify({ ...JSON.parse(serialize(r)), v: 18 })); if (!res.ok) throw new Error(res.reason);
        expect(res.run.v).toBe(SAVE_VERSION);
        // 期待する数字は、data から計算せずに書く（版16のテストと同じ理由）。数字が無いままのカード（k5）・守りのカード（k129）・やめたカード（k191）・ふつうのカードは、そのまま
        expect(res.run.members[0]!.deck).toEqual([was("k194", 25, 0, 1), was("k201", 12, 0), was("k222", 0, 12), was("k39", 0, 6), was("k322", 0, 0), was("k5", 0, 0, 1), was("k129", 0, 0, 1), was("k191", 0, 5), { a: 0, g: 9, n: 1 }]);
        const s = res.run.solo[0]!; expect(s.st[0]!.hand).toEqual([was("k221", 18, 0)]); expect(res.run.floor.map.tiles.flat().find(x => x.stock)!.stock).toEqual([{ sid: "c0", kind: "card", card: was("k225", 0, 14), price: 20 }]);
        expect(res.run.keep[0]).toEqual([{ from: [was("k39", 0, 6), was("k193", 0, 0)], made: was("k228", 0, 20, 1) }]);
        const hp = s.enemy.hp; endTurn(s, 0); endRound(s, new Rng(1)); expect(hp - s.enemy.hp).toBe(8);      // 前の召喚獣は、前の強さのまま戦う
        const old = parseSave(JSON.stringify({ ...JSON.parse(serialize(r)), v: 17 })); expect(old.ok && old.run.members[0]!.deck).toEqual(res.run.members[0]!.deck);      // 2つ前の版からも、続けて直る
    });
    it("版19（運まかせのカードを見直す前）のセーブ：強くなった割合のまま、新しい数字に直して読める。戦いの途中で、まだ財布に入っていないコインも、無くならない", () =>
    {
        const r = newRun(3, 1), b = startSoloBattle(r, 0), was = (id: string, a: number, g: number, n = 0): Card => ({ id, a, g, n });
        r.members[0]!.deck = [was("k278", 42, 0, 1), was("k255", 10, 0), was("k256", 0, 8), was("k269", 0, 6), was("k329", 0, 9, 1), was("k264", 5, 0), was("k5", 0, 0, 1), was("k47", 20, 0), { a: 0, g: 9, n: 1 }];
        b.st[0]!.hand = [was("k278", 28, 0), { a: 6, g: 0, n: 0 }]; b.st[0]!.energy = 9; b.enemy.hp = b.enemy.max = 300; b.coinGain = { 0: 7 };
        const t = r.floor.map.tiles.flat().find(x => x.type !== "wall")!; t.stock = [{ sid: "c0", kind: "card", card: was("k265", 18, 0), price: 20 }];
        r.keep = { 0: [{ from: [was("k269", 0, 6), was("k272", 0, 6)], made: was("k288", 0, 9, 1) }] };
        const res = parseSave(JSON.stringify({ ...JSON.parse(serialize(r)), v: 19 })); if (!res.ok) throw new Error(res.reason);
        expect(res.run.v).toBe(SAVE_VERSION);
        // 期待する数字は、data から計算せずに書く（版16のテストと同じ理由）。数字が変わらなかったカード（k272）・回復のカード（k5）・やめたカード（k47）・ふつうのカードは、そのまま
        expect(res.run.members[0]!.deck).toEqual([was("k278", 21, 0, 1), was("k255", 34, 0), was("k256", 0, 5), was("k269", 0, 10), was("k329", 0, 6, 1), was("k264", 7, 0), was("k5", 0, 0, 1), was("k47", 20, 0), { a: 0, g: 9, n: 1 }]);
        const s = res.run.solo[0]!; expect(s.st[0]!.hand[0]).toEqual(was("k278", 14, 0)); expect(res.run.floor.map.tiles.flat().find(x => x.stock)!.stock).toEqual([{ sid: "c0", kind: "card", card: was("k265", 26, 0), price: 20 }]);
        expect(res.run.keep[0]![0]!.from).toEqual([was("k269", 0, 10), was("k272", 0, 6)]);
        const purse = res.run.members[0]!.coin, x = applyAction(res.run, 0, { t: "card", i: 1 }); expect(x.ok).toBe(true); expect(res.run.members[0]!.coin).toBe(purse + 7);
        const old = parseSave(JSON.stringify({ ...JSON.parse(serialize(r)), v: 18 })); expect(old.ok && old.run.members[0]!.deck).toEqual(res.run.members[0]!.deck);      // 2つ前の版からも、続けて直る
    });
    it("版20（数字の無いカードを、合成で強くする前）のセーブ：戦いの途中で「攻撃が2倍の番」だったら、2倍のまま続く。合成してあるカードは、読んだときから、新しい強さになる", () =>
    {
        const r = newRun(3, 2), solo = startSoloBattle(r, 0), boss = startBossBattle(r, 1), s = solo.st[0]!; solo.enemy.hp = solo.enemy.max = 300;
        s.hand = [{ a: 6, g: 0, n: 0 }, { id: "k33", a: 0, g: 0, n: 1 }]; s.energy = 9; r.members[0]!.deck = [{ id: "k131", a: 0, g: 0, n: 1 }, { a: 8, g: 0, n: 0 }];
        const old = JSON.parse(serialize(r)); old.v = 20; old.solo[0].st[0].dbl = true; old.boss.st[1].dbl = false;
        const res = parseSave(JSON.stringify(old)); if (!res.ok) throw new Error(res.reason);
        expect([res.run.v, res.run.solo[0]!.st[0]!.dbl, res.run.boss!.st[1]!.dbl]).toEqual([SAVE_VERSION, 2, 0]); expect(res.run.members[0]!.deck).toEqual(r.members[0]!.deck);
        const hp = res.run.solo[0]!.enemy.hp; expect(applyAction(res.run, 0, { t: "card", i: 0 }).ok).toBe(true); expect(hp - res.run.solo[0]!.enemy.hp).toBe(12);
        const lone = effDef({ id: "k33", a: 0, g: 0, n: 0 })!.charge!; expect(applyAction(res.run, 0, { t: "card", i: 0 }).ok).toBe(true); expect(res.run.solo[0]!.st[0]!.charge).toBeGreaterThan(lone);      // 前の版では、合成しても、もとと同じ数だった
        const same = parseSave(serialize(res.run)); expect(same.ok && same.run).toEqual(res.run);                      // いまの版のセーブは、直さない
        for (const st of [{ 0: null }, null, "なし"]) expect(() => parseSave(JSON.stringify({ ...old, boss: { ...boss, st } }))).not.toThrow();      // 壊れた形でも、変換の途中で落ちない
    });
    it("変換が無い古い版・新しすぎる版・壊れたデータは、落ちずに理由つきで断る", () =>
    {
        const base = JSON.parse(serialize(newRun(1, 2)));
        const noMig = parseSave(JSON.stringify({ ...base, v: 1 }), {}, 2);
        expect(noMig.ok).toBe(false);
        const future = parseSave(JSON.stringify({ ...base, v: 99 }));
        expect(future.ok).toBe(false); if (!future.ok) expect(future.reason).toContain("新しい版");
        for (const bad of ["", "{", "null", "[]", JSON.stringify({ v: 1 }), JSON.stringify({ ...base, players: 9 }), JSON.stringify({ ...base, members: {} }), JSON.stringify({ ...base, status: "なぞ" })])
            expect(parseSave(bad).ok).toBe(false);
    });
    it("いまの版は SAVE_VERSION と一致する", () => expect(JSON.parse(serialize(newRun(1, 2))).v).toBe(SAVE_VERSION));
});
