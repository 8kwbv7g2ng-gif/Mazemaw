// e2e-show.mjs 用：召喚獣と「手品」を試せる、戦闘中のセーブを作って、JSON で出す
import { CARD_DEFS, addSummon, applyAction, foeCount, foeDef, newRun, parseSave, serialize, startSoloBattle, type Battle, type Run } from "../src/core/index";
const EAGLE = { name: "大鷲", a: 10, turns: 3 }, card = (name: string): { a: number; g: number; n: number; id: string } => { const d = CARD_DEFS.find(c => c.name === name)!; return { a: d.a, g: d.g, n: 0, id: d.id }; };
/** 受けるダメージが変わらない敵（石割り根・掃除番・鍵番・灯し番・鐘つき番）。かわす敵や半分にする敵に当たると、見せ方が正しくても、数の点検が落ちる */
const PLAIN = ["a20", "a26", "a27", "a28", "a29"];
/** 種 seed で、キャラ ch の戦闘中の状態を作る。foes＝敵の数 */
function make(ch: string, foes: number, change: (b: Battle, r: Run) => void, good: (json: string) => boolean = () => true): string
{
    for (let s = 1; s < 3000; s++)
    {
        const r = newRun(s, 1, [ch]); r.picks = {};
        const b = startSoloBattle(r, 0, true);
        if (foeCount(b) !== foes || !PLAIN.includes(b.enemy.id ?? "") || b.mobs?.some(m => m.id === "a3")) continue;      // a3＝かみしめ扉（攻撃を全部引き受ける）
        r.floor.step[0] = "event";
        Object.assign(b.st[0]!, { hand: [{ a: 6, g: 0, n: 0 }, { a: 0, g: 5, n: 0 }], energy: 3 });
        change(b, r);
        const json = serialize(r);
        if (good(json)) return json;
    }
    throw new Error("条件に合う戦いが無い");
}
/** 手札の1枚目を出した結果が、当たりか */
const hits = (json: string): boolean => { const r = parseSave(json); if (!r.ok) throw new Error(r.reason); const x = applyAction(r.run, 0, { t: "card", i: 0, e: 0 }); return x.ok && /－\d/.test(x.note.fx?.text ?? ""); };
/** 合成した「聖女の奇跡」（戦いの間だけ、体力の上限が増える）。n＝合成の回数 */
const miracle = (n: number): { a: number; g: number; n: number; id: string } => ({ ...card("聖女の奇跡"), n });
/** 倒れるとはじける敵（ふくれ胞子）が、あと一撃。先に「聖女の奇跡」を出して、体力の上限が増えている */
function burst(): string
{
    const r = newRun(1, 1, ["yuno"]); r.picks = {};
    const b = startSoloBattle(r, 0, false, [], foeDef("a17")!);
    r.floor.step[0] = "event"; b.enemy.hp = 5; Object.assign(b.st[0]!, { hand: [miracle(2), { a: 6, g: 0, n: 0 }, { a: 0, g: 5, n: 0 }], energy: 3 });
    if (!applyAction(r, 0, { t: "card", i: 0 }).ok) throw new Error("聖女の奇跡が出せない");
    return serialize(r);
}
const trick = (b: Battle): void => { b.st[0]!.hand.unshift(card("手品")); }, beasts = (n: number) => (b: Battle): void => { b.enemy.hp = b.enemy.max = 60; for (let i = 0; i < n; i++) addSummon(b, 0, EAGLE); };
console.log(JSON.stringify({
    call: make("yuno", 1, b => { b.enemy.hp = b.enemy.max = 60; b.st[0]!.hand.unshift(card("大鷲を呼ぶ")); }),
    three: make("yuno", 1, beasts(3)), mobs: make("yuno", 2, b => { addSummon(b, 0, EAGLE); addSummon(b, 0, EAGLE); b.enemy.hp = 8; b.mobs![0]!.hp = b.mobs![0]!.max = 60; }),
    all: make("yuno", 2, b => { addSummon(b, 0, { name: "大鷲", a: 8, turns: 3, aoe: true }); addSummon(b, 0, { name: "子蛇", a: 5, turns: 3, poison: 2 }); b.enemy.hp = b.enemy.max = 60; b.mobs![0]!.hp = b.mobs![0]!.max = 60; }),
    bye: make("yuno", 2, b => { addSummon(b, 0, { name: "亡霊", a: 10, turns: 1, burst: 13 }); b.enemy.hp = b.enemy.max = 60; b.mobs![0]!.hp = b.mobs![0]!.max = 60; }),
    byewin: make("yuno", 2, b => { addSummon(b, 0, { name: "亡霊", a: 10, turns: 1, burst: 13 }); b.enemy.hp = 20; b.mobs![0]!.hp = 12; }),
    aid: make("yuno", 1, b => { b.enemy.hp = b.enemy.max = 60; addSummon(b, 0, { name: "亀", g: 5, turns: 3 }); addSummon(b, 0, { name: "鳥", h: 2, turns: 3 }); addSummon(b, 0, { name: "森の主", a: 14, turns: 99 }); }),
    kill: make("yuno", 1, b => { addSummon(b, 0, EAGLE); b.enemy.hp = 7; }),
    win: make("jack", 1, b => { b.enemy.hp = b.enemy.max = 60; trick(b); }, hits), lose: make("jack", 1, b => { b.enemy.hp = b.enemy.max = 60; trick(b); }, j => !hits(j)),
    big: make("jack", 1, b => { b.enemy.hp = b.enemy.max = 200; b.st[0]!.hand.unshift(card("命懸けの一撃")); }, hits), bigmiss: make("jack", 1, b => { b.enemy.hp = b.enemy.max = 200; b.st[0]!.hand.unshift(card("大当たり")); }, j => !hits(j)),
    small: make("jack", 1, b => { b.enemy.hp = b.enemy.max = 60; b.st[0]!.hand.unshift(card("賭けの一撃")); }, hits),
    last: make("jack", 1, b => { b.enemy.hp = 9; trick(b); }, hits),
    heal: make("yuno", 1, b => { b.hp[0] = 20; b.st[0]!.hand.unshift(card("手当て")); }),
    maxup: make("yuno", 1, b => { b.hp[0] = 25; b.st[0]!.hand.unshift(miracle(1)); }), burst: burst(), burstBy: String(foeDef("a17")?.trait?.dmg ?? 0),      // burstBy＝はじけるときのダメージ（data の数）
}));
