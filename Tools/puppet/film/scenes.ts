// 撮る場面：その人の、その動きが出る戦いの途中を、セーブの形で作る（film.mjs が読む。単体なら node scenes.mjs kiri:attack,noa:magic）
// 特技のカードは、src/client/special.ts の SKILLS に合わせる。条件を変えたら、ここも変える（ちがう動きが出たら、film.mjs が「NG 別の動きが出た」と書く）
import { CARD_DEFS, PASSIVES, applyAction, battleOf, foeCount, newRun, serialize, startBossBattle, startSoloBattle, type Battle, type Card } from "../../../src/core/index";

const card = (name: string): Card =>
{
    const d = CARD_DEFS.find(c => c.name === name);
    if (!d) throw new Error("カードが無い：" + name);
    return { a: d.a, g: d.g, n: 0, id: d.id };
};
/** その効き目のあるパッシブの id */
const passive = (fx: string): string =>
{
    const d = PASSIVES.find(p => JSON.stringify(p).includes('"' + fx + '"'));
    if (!d) throw new Error("パッシブが無い：" + fx);
    return d.id;
};

/** hand＝手札の前に足すカード、hp＝自分の体力、mates＝仲間（いるとボスの戦いになる）、win＝運まかせのカードが当たる種を選ぶ */
interface Opt { hand?: string[]; hp?: number; mates?: string[]; win?: boolean; change?: (b: Battle) => void }
/** キャラ ch の、敵が1体の戦い。敵の体力は多くして、倒れないようにする */
function make(ch: string, o: Opt = {}): string
{
    const mates = o.mates ?? [];
    for (let seed = 1; seed < 3000; seed++)
    {
        const r = newRun(seed, 1 + mates.length, [ch, ...mates]);
        r.picks = {}; r.floorIndex = 0;
        const b = mates.length ? startBossBattle(r, 0) : startSoloBattle(r, 0, true), me = b.st[0];
        if (!me || (!mates.length && foeCount(b) !== 1)) continue;
        for (let q = 1; q <= mates.length; q++) { b.ps.push(q); b.st[q] = { ...structuredClone(me), done: true }; b.hp[q] = 40; r.floor.step[q] = "event"; }
        r.floor.step[0] = "event"; b.enemy.hp = b.enemy.max = 300;
        Object.assign(me, { hand: [...(o.hand ?? []).map(card), { a: 6, g: 0, n: 0 }, { a: 0, g: 5, n: 0 }, { a: 6, g: 0, n: 0 }], energy: 6 });
        if (o.hp) b.hp[0] = o.hp;
        o.change?.(b);
        if (o.win) { const t = structuredClone(r); applyAction(t, 0, { t: "card", i: 0 }); if ((battleOf(t, 0)?.enemy.hp ?? 300) >= 300) continue; }
        return serialize(r);
    }
    throw new Error("条件に合う戦いが無い：" + ch);
}

/** 特技の出るカード。守りの3人（ノア・ダリオ・レイ）は、敵の攻撃を受けたとき */
const SPECIAL: Readonly<Record<string, string>> = {
    kiri: "影走り", zakuro: "傷口をえぐる", kanna: "血の誓い", zanku: "捨て身", berta: "皆の盾", vio: "鼓舞", kuroe: "力をためる", yohan: "毒の霧", tomoe: "隙を突く",
    yuno: "手当て", carlo: "目覚めの鐘", nero: "反転の癒し", jack: "賭けの一撃", tobi: "願掛け", lotta: "へそくり", noel: "血を賭ける",
};
/** その人のビルドの、名前つきの攻撃カード。書いていない人は「速攻」 */
const MAGIC: Readonly<Record<string, string>> = {
    kiri: "連斬", zakuro: "変幻の刃", kanna: "死の舞踏", zanku: "ひるませ斬り", noa: "盾の嵐", dario: "逆襲", berta: "守りの槍", rei: "残心の太刀", vio: "采配の一突き", kuroe: "流星の一撃",
    yohan: "蝕む刃", tomoe: "予言の矢", yuno: "光の槍", carlo: "弔いの刃", marin: "灯の一打", nero: "毒を含む薬", tobi: "笑いの大トリ", lotta: "金貨の嵐",
};
/** マリンの獣：子狼と大鷲は、カードで決まる。熊は、獣が決まっていないカードで、くじ（rand）を熊にする */
const BEAST: Readonly<Record<string, string>> = { special1: "子狼を呼ぶ", special2: "大鷲を呼ぶ", special3: "森の主" };
/** 仲間にかかる特技は、仲間がいる画面で撮る（左の仲間の枠が光る） */
const TOGETHER: readonly string[] = ["berta", "vio", "tomoe", "yuno", "carlo"];

/** act＝する操作（film.mjs の press）、before＝撮り始める前に、済ませておく操作、rand＝見た目だけのくじの値、co＝仲間がいる画面 */
interface Scene { save: string; act: string; before?: string; rand?: number; co?: boolean }
function scene(id: string, kind: string): Scene
{
    const pas = (b: Battle, fx: string): void => { const s = b.st[0]; if (s) s.pas = [...(s.pas ?? []), passive(fx)]; }, wall = (b: Battle): void => { const s = b.st[0]; if (s) s.block = 60; };
    if (/^idle\d$/.test(kind)) return { save: make(id), act: "play:" + kind };      // 待機の案（film.mjs の TRIAL）
    switch (kind)
    {
        case "attack": return { save: make(id), act: "card0" };
        case "magic": return { save: make(id, { hand: [MAGIC[id] ?? "速攻"] }), act: "card0" };
        case "guard": return { save: make(id, { change: wall }), act: "end" };
        case "damage": return { save: make(id), act: "end" };
        case "idle": return { save: make(id), act: "play:idle" };
        case "herd": return { save: make(id, { hand: ["森の主"], change: b => { b.summons = [{ name: "子狼", a: 9, g: 0, h: 0, turns: 3, owner: 0, max: 3 }, { name: "大鷲", a: 8, g: 0, h: 0, turns: 3, owner: 0, max: 3, aoe: true }]; } }), before: "card0", act: "end", rand: 0.999 };      // マリンの番の終わり：狼・鷹・熊が、順に来る
        case "revive": return { save: make(id, { hp: 2, change: b => pas(b, "endure") }), act: "end" };
    }
    const beast = BEAST[kind], hand = [beast ?? SPECIAL[id] ?? ""];
    if (beast) return { save: make(id, { hand }), act: "card0", rand: 0.999 };
    if (id === "noa") return { save: make(id, { change: b => { wall(b); pas(b, "halfPct"); } }), act: "end" };
    if (id === "dario") return { save: make(id, { change: b => { wall(b); b.counter = { 0: 30 }; } }), act: "end" };
    if (id === "rei") return { save: make(id, { change: b => { b.parry = [0]; b.parryRet = [0]; } }), act: "end" };
    const ready = (b: Battle): void =>
    {
        if (id === "zakuro") b.bleed = [{ dmg: 2, turns: 3 }];      // もう出血している敵
        if (id === "nero") b.hp[0] = 20;
        if (id === "yuno") { b.hp[0] = 30; b.hp[1] = 10; }          // 回復をもらう仲間
        if (id === "carlo") { b.hp[1] = 0; b.down = [1]; }          // 倒れている仲間
        if (id === "tomoe") b.atkd = [2];                           // この番に、先に攻撃した仲間
    };
    const co = TOGETHER.includes(id);
    return { save: make(id, { hand, change: ready, win: id === "noel" || id === "jack", ...(co ? { mates: ["carlo", "yuno", "kiri"].filter(x => x !== id) } : {}) }), act: "card0", co };
}
const keys = (process.argv[2] ?? "").split(",").filter(Boolean);
console.log(JSON.stringify(Object.fromEntries(keys.map(k => { const [id = "", kind = ""] = k.split(":"); return [k, scene(id, kind)]; }))));
