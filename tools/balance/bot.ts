// 強さの試算に使う、機械の打ち手。本物のルール（src/core）の写しの上で先読みして、いちばん良さそうな出し方を選ぶ。
// ずるはしない：山札の並びと運まかせの当たりはずれは、見えないものとして扱う（写しの山札は混ぜ直し、運まかせは平均で考える）。
import {
    ACTIVES, ActiveFx, Battle, Card, CardDef, Foe, FoeState, PlayerBattle, Rng, Trait, activesOf, actsOf, alive, allDone, atkBonus, beginRound, canMerge, cardCost, cardDef, defeated, effDef,
    allFled, cardStop, endRound, endTurn, foeCount, foeDef, foeHp, foeSt, grabCost, hardOf, liveFoes, maxHpIn, mergeInHand, orbOf, passiveSum, playCard, roadOf, stateOf, stepOf, stolenFrom, usePassive, wallOf,
} from "../../src/core/index";

/** beam＝何通りの続きを残して先読みするか（大きいほど上手）。sloppy＝見積もりのぶれ（人の見落としの代わり） */
export interface Skill { name: string; beam: number; sloppy: number }
export const SKILLS: Record<string, Skill> = {
    mid: { name: "ふつう", beam: 2, sloppy: 4 },
    good: { name: "上手", beam: 8, sloppy: 0 },
    test: { name: "測定用", beam: 4, sloppy: 0 },                               // カード・パッシブを1つずつ比べるとき（速さと正確さの間を取った）
};

export type Act = { t: "card"; i: number; e?: number } | { t: "merge"; a: number; b: number } | { t: "skill"; k: ActiveFx } | { t: "pick"; i: number; k: number };
const TURN_LIMIT = 80;                                                       // 1つの番に出せる枚数の見張り。これに当たったら「無限に続く」とみなす

const copyFoe = (f: Foe): Foe => ({ ...f, ...(f.bleed ? { bleed: f.bleed.map(x => ({ ...x })) } : {}), ...(f.t ? { t: { ...f.t } } : {}) });      // t＝強みの、いまの状態（先読みで書き換わるので、写しを取る）
function copyPlayer(s: PlayerBattle): PlayerBattle
{
    const c: PlayerBattle = { ...s, draw: s.draw.slice(), disc: s.disc.slice(), hand: s.hand.slice(), ...(s.spent ? { spent: s.spent.slice() } : {}) };
    if (s.pst) c.pst = { ...s.pst, used: s.pst.used.slice(), tu: s.pst.tu.slice(), arm: s.pst.arm.slice() };
    if (s.pwx) c.pwx = { ...s.pwx };
    return c;
}
const copyMap = <T>(m: Record<number, T> | undefined): Record<number, T> | undefined => (m ? { ...m } : m);
/** 戦いの写し。JSON を通すより速い（カードの中身は、戦いの間に書き換わらないので、共有してよい） */
export function copyBattle(b: Battle): Battle
{
    const c: Battle = { ...b, enemy: copyFoe(b.enemy), hp: { ...b.hp }, down: b.down.slice(), ps: b.ps.slice(), st: {} };
    for (const p of b.ps) c.st[p] = copyPlayer(b.st[p] as PlayerBattle);
    if (b.mobs) c.mobs = b.mobs.map(copyFoe);
    if (b.bleed) c.bleed = b.bleed.map(x => ({ ...x }));
    if (b.summons) c.summons = b.summons.map(x => ({ ...x }));
    if (b.bonus) c.bonus = Object.fromEntries(Object.entries(b.bonus).map(([k, v]) => [k, { ...v }])) as Record<number, { a: number; g: number }>;
    for (const k of ["luck", "coinGain", "counter", "gl", "mult"] as const) if (b[k]) c[k] = copyMap(b[k]) as Record<number, number>;
    if (b.gx) c.gx = { ...b.gx };
    for (const k of ["parry", "parryRet", "atkd", "noRevive"] as const) if (b[k]) c[k] = (b[k] as number[]).slice();
    return c;
}

/** 運まかせを、必ず当たる・必ず外れる、にするための乱数（先読みの中だけで使う） */
class FixedRng extends Rng
{
    constructor(private readonly v: number, seed: number) { super(seed); }
    override int(n: number): number { return n === 100 ? this.v : super.int(n); }
}

// ---- 敵の強みの見積もり ----

/** 強みの状態を、x 番あとの形にする（おおよそ。人が「次は火が1つ増えて…」と考えるくらいの先読み） */
function ahead(tr: Trait, t: FoeState, x: number): FoeState
{
    const n = tr.n ?? 1;
    switch (tr.k)
    {
        case "sleep": return { ...t, sleep: Math.max(0, (t.sleep ?? tr.turns ?? 0) - x) };
        case "flames": return { ...t, fire: Math.min(n, (t.fire ?? n) + (tr.back ?? 0)) };
        case "fires": return { ...t, fire: ((t.fire ?? 0) + x) % n + 1 };                  // 消さなければ、4つたまって大技、そのあと1つから
        case "duo": return { ...t, half: true };                                             // 半分になると、命令が2つ同時に出る
        case "mirror": return { ...t, prev: x ? 9 : t.top ?? 0 };                          // 次の番は、この番のいちばん大きい一撃。その先は、ふつうのカード1枚くらい
        // ---- 2階 ----
        case "janken": case "beat": return { ...t, hits: 0, cards: 0 };                      // 勝てる・合わせられる分は、threat でまとめて割り引く
        case "coil": return { ...t, lv: (t.lv ?? 0) + x };
        case "flute": return { ...t, lv: ((t.lv ?? 0) + x) % (n + 1) };
        case "bellows": return { ...t, was: x <= 1 ? t.took ?? 0 : 12 };
        case "charge": return { ...t, trip: -9 };
        case "march": return { ...t, lv: ((t.lv ?? 0) + x) % n };
        case "choice": { const { pick: _, ...rest } = t; return x ? rest : t; }
        default: return t;
    }
}
/**
 * 敵 i が、これからの番に出しそうなダメージの平均（弱体・しびれの分は、worth でべつに数える）。
 * 強みの無い敵は、行動の並びの平均（変更前と同じ）。強みのある敵は、だんだん強くなる・眠っている・残りの数だけ当てる などを、いまの状態から先を読んで入れる。
 * b は先読みの写し。番と状態を一時的に進めて数え、もとへ戻す
 */
function threat(b: Battle, i: number, turns: number): number
{
    const f = foeHp(b, i), tr = foeDef(f.id)?.trait, up = alive(b).length, plain = (): number => f.pat.reduce((n, [d, t]) => n + d * (t === "all" ? up : 1), 0) / f.pat.length;
    if (!tr) return plain();
    const pw = (f.pw ?? 100) / 100;
    if (tr.k === "order") return pw * ((tr.ok ?? 0) * 2 + (tr.ng ?? 0)) / 3;               // お触れは、3回に2回は守れるとみる
    if (tr.k === "heap") return turns > (f.t?.lv ?? 0) ? 12 * pw : 0;                      // 起き上がるまでに壊せば、来ない
    if (tr.k === "cocoon") { const left = (tr.turns ?? 0) - (b.turn - (f.t?.born ?? 1)); return turns > left ? 28 * pw * Math.min(1, (turns - left) / Math.max(1, turns)) : 0; }      // 羽化したあとの分
    if (tr.k === "ball")                                                                   // 3番めに、玉の体力の分だけ来る。玉は、それまでに大きくなる
    {
        const k = orbOf(b), step = stepOf(b, i), grow = Math.max(0, 2 - step) * (tr.up ?? 0), now = k === undefined ? 0 : Math.max(0, foeHp(b, k).hp);
        return plain() * 2 / 3 + Math.min(tr.n ?? 30, now + grow) * pw / 3;
    }
    const n = Math.max(f.pat.length, Math.min(4, Math.ceil(turns))), st = foeSt(b, i), { weak, stun } = st, turn = b.turn, t = f.t;
    let sum = 0;
    delete st.weak; delete st.stun;
    for (let x = 0; x < n; x++)
    {
        b.turn = turn + x; f.t = ahead(tr, t ?? {}, x);
        for (const a of actsOf(b, i)) sum += a.dmg * a.n * (a.target === "all" ? up : 1);
    }
    b.turn = turn; if (t) f.t = t; else delete f.t;
    if (weak !== undefined) st.weak = weak;
    if (stun !== undefined) st.stun = stun;
    const avg = sum / n;
    switch (tr.k)
    {
        case "bell": return avg + pw * (tr.dmg ?? 0) * 4 / (tr.n ?? 9) * 0.7;               // 鐘は、1番に4枚ほど出すとして、そのうち鳴る分
        case "janken": return avg * 0.45;                                                   // 半分より多く勝てるとみる
        case "beat": return avg * 0.8;
        case "flute": return avg + pw * 3;                                                  // 眠くて、1枚しか出せない番の分
        case "riposte": return avg + pw * (tr.dmg ?? 0) * 1.6;                              // 攻撃のカード1枚ごとに返ってくる分
        case "coffin": return avg + 5 * pw;
        case "march": return avg + (tr.big?.dmg ?? 0) * pw * up / Math.max(1, roadOf(b, tr));
        default: return avg;
    }
}
/** 番ごとに、どれくらいのダメージで、敵の強みが止まるか（ころぶ・ほどける）。届くなら、その分だけ来るダメージが減る */
const calmed = (b: Battle, i: number, dpt: number): number => { const tr = foeDef(foeHp(b, i).id)?.trait, near = Math.min(1, dpt / Math.max(1, tr?.min ?? 1)); return tr?.k === "charge" ? 1 - near * 0.45 : tr?.k === "coil" ? 1 - near * 0.6 : 1; };
/** 倒したあとに、もう1度起き上がってくる分の体力。これを戦いの長さに数えないと、「倒すと、敵の体力が増える」と見えて、あと一撃の敵を、いつまでも倒さない（2026-12-27。死化粧師と、5843番も続いた） */
function again(b: Battle, i: number): number
{
    const f = foeHp(b, i), tr = foeDef(f.id)?.trait;
    return tr?.k === "rebuild" ? foeDef(tr.to)?.max ?? 0 : tr?.k === "revive" && !f.t?.spent && foeCount(b) <= 1 ? f.max * (tr.pct ?? 50) / 100 : 0;
}
/** 倒しきるまでに要るダメージ（体力に、強みで余分にかかる分を足す）。each＝1回に当てるダメージの、おおよその大きさ */
function toFell(b: Battle, i: number, dpt: number, each: number, rough: number): number
{
    const f = foeHp(b, i), tr = foeDef(f.id)?.trait, wall = (f.block ?? 0) * 0.8;
    if (f.t?.minion && liveFoes(b).some(k => ["link", "coffin", "ball"].includes(foeDef(foeHp(b, k).id)?.trait?.k ?? ""))) return 0;      // もとの敵を倒せば、いっしょにくずれる
    if (!tr) return f.hp + wall;
    const part = Math.max(1, Math.ceil(f.max / Math.max(1, tr.n ?? 1)));
    switch (tr.k)
    {
        case "lock": return f.hp * ((f.t?.lock ?? 0) < 3 ? 1.5 : 1) + wall;                 // 錠が付いている間は、半分しか通らない
        case "split": return f.hp + f.max * 0.35 + wall;                                    // 分かれると、残った体力が2体分になる
        case "dodge": return Math.max(1, f.hp - ((f.t?.dodge ?? 0) || (f.t?.hits ?? 0) || !f.t?.on ? 0 : each * 0.6)) + wall;      // かわしただけで終わった番の次は、最初から当たる
        case "cap": return f.hp * Math.max(1, dpt / (tr.n ?? 99)) + wall;                   // 1つの番に減る量の上限
        case "swarm": return f.hp * Math.max(1, Math.min(2.5, each / part)) + wall;         // 1回で1匹までなので、大きい一撃はむだになる
        case "mend": return f.hp * 1.3 + wall;
        // ---- 2階 ----
        case "rebuild": case "revive": return f.hp + again(b, i) + wall;                    // 骨の山まで壊す／もう1度起き上がった分まで倒す
        case "mist": return f.hp * (each >= (tr.n ?? 0) * 1.4 ? 1.1 : each >= (tr.n ?? 0) ? 1.4 : 2.4) + wall;
        case "fluff": return f.hp + Math.min((f.t?.lv ?? tr.n ?? 0) * each * 0.5, f.hp) + wall;
        case "fade": return f.hp * each / Math.max(1, each - hardOf(b, i) * 0.5) + wall;
        case "antler": return f.hp + (f.t?.lv ?? tr.n ?? 0) * each * 0.6 + wall;
        case "medic": return f.hp + Math.min(f.t?.lv ?? tr.n ?? 0, rough) * (tr.heal ?? 0) * 0.6 + wall;
        case "melt": return Math.max(1, f.hp - Math.ceil(f.max / Math.max(1, tr.turns ?? 1)) * Math.min(4, rough) * 0.7);      // 待てば、ひとりでに減る
        default: return f.hp + wall;
    }
}

/** 戦いの見積もりに使う数（デッキから、おおよそ1番で出せるダメージなど） */
export interface Ctx { dpt: number; w: number; inc: number; hits: number; atkShare: number; gam: number; heal: number }
export function makeCtx(b: Battle): Ctx
{
    let dpt = 0, hits = 0, atk = 0, all = 0, gam = 0, heal = 0;
    for (const p of alive(b))
    {
        const s = b.st[p] as PlayerBattle, cs = [...s.draw, ...s.disc, ...(s.spent ?? []), ...s.hand], bo = atkBonus(b, p);
        const per: number[] = [];
        for (const c of cs)
        {
            const d = effDef(c), h = d?.hits ?? 1;
            all++;
            if (d?.gamble) gam++;
            if (d?.heal || d?.healAll || d?.revHeal) heal++;
            if (c.a > 0) { atk++; hits += h; per.push((c.a + bo) * h * (d?.gamble ? d.gamble.pct / 100 : 1 + passiveSum(s.pas, "critPct") / 100) / Math.max(1, cardCost(b, p, c))); }
        }
        per.sort((x, y) => y - x);
        const top = per.slice(0, Math.max(1, Math.ceil(per.length * 0.6)));
        dpt += top.reduce((n, x) => n + x, 0) / Math.max(1, top.length) * Math.min(3, 5 * per.length / Math.max(1, cs.length) + 0.5);
    }
    let inc = 0;
    for (const i of liveFoes(b)) inc += threat(b, i, 3);
    dpt = Math.max(6, dpt);
    return { dpt, inc, w: Math.min(1.1, Math.max(0.2, inc * 0.75 / dpt)), hits: atk ? hits / atk : 1, atkShare: all ? atk / all : 0.5, gam: all ? gam / all : 0, heal: all ? heal / all : 0 };
}

const LOST = -400, WON = 2;                                                    // 勝つ点は小さくする。大きいと「体力を1にしてでも、いま倒す」ようになり、次の戦いを考えない
/**
 * 番を終えて敵が動いたあとの、戦いの良さ（大きいほど良い）。体力1を1点とする。
 * 「残りの敵の体力 ÷ 1番に出せるダメージ ＝ あと何番かかるか」を出し、その間に受けそうなダメージを引く。
 * 続く効果は、1番ごとのダメージ（more）か、1番ごとの守り（save）に直して入れる。こうすると、敵を減らすほど必ず良くなる（強くなったまま、倒さずに待つことをしない）
 */
function worth(b: Battle, c: Ctx): number
{
    const up = alive(b), live = liveFoes(b);
    let v = 0;
    for (const p of b.ps)
    {
        const hp = b.hp[p] ?? 0;
        if (hp <= 0 || b.down.includes(p)) { v -= 45; continue; }
        const near = c.inc / Math.max(1, up.length) * 1.3;
        v += hp - Math.max(0, near - hp) * 0.9;
        v += Math.min(20, b.coinGain?.[p] ?? 0) * 0.25 + Math.min(20, b.gl?.[p] ?? 0) * 0.1 + (b.gx?.[p] ? 1 : 0);
        v -= (b.st[p]?.pst?.used.length ?? 0) * 1.5;                           // 1戦に1回の力は、使いどきを選ぶ
    }
    if (up.length === 0) return LOST - c.w * live.reduce((n, i) => n + foeHp(b, i).hp, 0);
    for (const p of up) v -= Math.min(30, stolenFrom(b, p)) * 0.25;                                   // ぬすまれたコイン
    if (!live.length && allFled(b)) return WON + v - 8;                       // 逃げられた：ごほうびのカードが無い
    if (!live.length)                                                         // 守りを残して勝つと回復する力（頑丈）は、勝ったときに数える
    {
        for (const p of up) if ((b.st[p]?.block ?? 0) > 0) v += Math.min(passiveSum(b.st[p]?.pas, "winGuardHeal"), maxHpIn(b, p) - (b.hp[p] ?? 0));
        return WON + v;
    }
    let left = 0, inc = 0, soft = 0;                                          // 残りの敵の体力／1番に来るダメージ／弱体・しびれで減る分
    const rough = Math.max(1, Math.min(8, live.reduce((n, i) => n + foeHp(b, i).hp + again(b, i), 0) / c.dpt + 0.5));
    const each = c.dpt / 3 / c.hits;                                          // 攻撃1回の、おおよその大きさ
    for (const i of live)
    {
        const f = foeHp(b, i), st = foeSt(b, i), avg = threat(b, i, rough) * calmed(b, i, c.dpt), po = st.poison ?? 0;
        let d = 0;
        for (let k = 0; k < Math.min(po, Math.ceil(rough)); k++) d += po - k;
        for (const x of st.bleed ?? []) d += x.dmg * Math.min(x.turns, rough + 0.5);
        left += Math.max(1, toFell(b, i, c.dpt, each, rough) - d * 0.9 - (st.vulnNext ?? 0) * 1.5); inc += avg;
        soft += Math.min(st.weak ?? 0, rough) * avg * 0.28 + (st.stun ?? 0) * avg * 0.9;
        v -= avg * 0.4;                                                       // 敵の数を1体減らすと、来るダメージが減る
    }
    for (let i = 0; i < foeCount(b); i++) { const f = foeHp(b, i); if (f.hp <= 0 && f.t?.back) left += f.max * (foeDef(f.id)?.trait?.pct ?? 50) / 100 * 0.8; }      // 片方だけ倒したボスは、少しあとに、もどってくる
    for (const i of live)                                                     // 生きているだけで、ほかの敵が倒れにくくなる・攻めるほど痛い敵
    {
        const tr = foeDef(foeHp(b, i).id)?.trait;
        if (tr?.k === "shieldall") left += (tr.g ?? 0) * 0.7 * Math.min(8, rough);
        if (tr?.k === "revive") for (let k = 0; k < foeCount(b); k++) { const o = foeHp(b, k); if (k !== i && !o.t?.raised && !o.t?.minion) left += o.max * (tr.pct ?? 50) / 100 * 0.7; }
        if (tr?.k === "chain") v -= foeHp(b, i).hp * (tr.pct ?? 0) / 100 * 0.5;
        if (tr?.k === "thief" && rough > (tr.turns ?? 5) - (b.turn - (foeHp(b, i).t?.born ?? 1))) v -= 5;                    // 間に合わず、逃げられそう
    }
    let more = 0, once = 0, save = 0, last = 0;                                       // 1番ごとのダメージの＋／1回きりのダメージ／1番ごとに防ぐ分
    const n0 = up.length, energy = c.dpt / 3 / n0;                            // エネルギー1で出せるダメージ
    for (const p of up)
    {
        const s = b.st[p] as PlayerBattle, x = s.pwx ?? {}, bo = b.bonus?.[p] ?? { a: 0, g: 0 }, apt = 2.4 * Math.min(1, c.atkShare * 1.6);   // apt＝1番に出す攻撃カードの数
        const luck = Math.min(40, (b.luck?.[p] ?? 0) + (x.luckEach ?? 0) * rough / 2);
        more += bo.a * c.hits * apt + energy * (s.powerEnergy ?? 0) + (x.assist ?? 0) * apt + (x.gAtk ? x.gAtk.a : 0) + (x.counter ?? 0) * 0.8 + (x.rage ? 2 * rough / 2 : 0) + (x.grow ? 2 : 0);
        more += c.dpt * c.gam * luck / 60 / n0 + (x.endAtk ?? 0) / 100 * 5 + (x.healDmg ?? 0) * c.heal * 4 + (x.healEcho ? 8 * c.heal * 4 : 0);
        if (s.pwBleed) more += s.pwBleed.dmg * Math.min(s.pwBleed.turns, rough) * apt;
        if (s.splash && live.length > 1) more += s.splash / 100 * c.dpt * 0.7;
        once += energy * (s.nextEnergy ?? 0) + 0.9 * ((s.charge ?? 0) + (x.nextAtk ?? 0) * c.hits) + (x.nextMult ? 12 : 0) + (s.pst?.rage ?? 0) * 0.8 + (s.pst?.nextDraw ?? 0) * energy * 0.5;
        save += bo.g * 0.9 + (x.regen ?? 0) * 0.8 * n0 + (x.summonG ?? 0) * (b.summons?.length ?? 0) * 0.6 + (x.cut ?? 0) * 0.7;
        last += x.last ? 14 : 0;
        const junk = s.hand.concat(s.draw, s.disc, s.spent ?? []), bad = junk.filter(k => cardDef(k.id)?.junk).length;      // じゃまな札は、引くとエネルギーが減る
        more -= energy * 5 * bad / Math.max(5, junk.length); once -= energy * grabCost(b, p);
        v += (x.coinEach ?? 0) * rough * 0.25 + (s.pst?.nextBlock ?? 0) * 0.6;
    }
    save += (b.gAll ?? 0) * 0.7 * n0;
    for (const m of b.summons ?? [])
    {
        const q = b.st[m.owner]?.pas, k = Math.min(1, m.turns / rough);
        more += k * (m.a > 0 ? m.a + passiveSum(q, "summonA") : 0) * Math.max(1, passiveSum(q, "summonMult")); save += k * (m.g * n0 * 0.6 + m.h * 0.7);
    }
    // ボスは、体力が半分になると強くなる。その分を、半分になる前から数えておく（数えないと、半分の手前で、攻めるのをやめて待ち続ける）
    for (const i of live)
    {
        const f = foeHp(b, i), tr = foeDef(f.id)?.trait, to = tr?.k === "jaw" && !f.t?.half ? foeDef(tr.to) : undefined;
        if (!tr || !to) continue;
        left += 2 * to.max * f.max * (tr.toPct ?? 100) / ((foeDef(f.id)?.max ?? f.max) * 100); inc += 2 * to.pat.reduce((n, x) => n + x[0], 0) / to.pat.length;
    }
    if (live.every(i => foeDef(foeHp(b, i).id)?.trait?.k === "cap")) once = Math.min(once, 15);      // 1つの番に減る量に上限がある敵には、ためた一撃がむだになる（ためるほど、もうすぐ勝てると思いこんで、攻めなくなった）
    once = Math.min(once, Math.max(...live.map(i => foeHp(b, i).hp + (foeHp(b, i).block ?? 0))));                                          // ためた一撃で減らせるのは、1体の、いまの体力まで（起き上がった後の分は減らせない。これが無いと、ためすぎた人が、もう勝った気になって、攻めなくなる）
    const need = Math.max(0, left - once) / (c.dpt + more), turns = Math.max(0.3, need) + need * Math.max(0, b.turn - 25) * 0.05;      // 25番をこえたら、少しずつあせる（人は、守るだけの番を何十回も続けない。変更前は、負けない相手の前で、いつまでも待つことがあった）
    const hurt = Math.max(inc * 0.12, c.dpt * 0.15, inc * 0.75 - save);        // 守りを足しても、長引けば少しは損をする
    // 「1度だけ立ち上がる」は、これから受けそうなダメージの分だけの値打ち。いつも同じ値打ちにすると、使わずに勝つのを惜しんで、弱い敵を残して待ち続ける
    return v - turns * hurt + Math.min(soft, turns * hurt * 0.8) + Math.min(last, turns * hurt * 0.6);
}

/** いま番を終えたら、どれくらい良いか（ほかの人は、もう番を終えたとみなす） */
function ifEnd(b: Battle, p: number, c: Ctx): number
{
    const x = copyBattle(b);
    if (defeated(x)) return worth(x, c);
    for (const q of alive(x)) endTurn(x, q);
    if (b.st[p]) endRound(x);
    return worth(x, c);
}

interface Node { b: Battle; path: Act[]; v: number; rank: number; rnd: number }

/** 乱数が関わるカードか（引く・運まかせ）。出したら、見えたものを見て考え直す */
const isRandom = (d: CardDef | undefined, pas: readonly string[] | undefined): boolean =>
    !!(d?.gamble || d?.draw || d?.drawAttack || d?.guardToAttack) || passiveSum(pas, "atkDrawN") > 0 || passiveSum(pas, "hurtDraw") > 0 || passiveSum(pas, "reviveDraw") > 0;

/** 運まかせの成功率（battle.ts の計算と同じ考え方の、おおよその値） */
function chanceOf(b: Battle, p: number, d: CardDef): number
{
    const s = b.st[p] as PlayerBattle, v = (k: Parameters<typeof passiveSum>[1]): number => passiveSum(s.pas, k), hp = b.hp[p] ?? 0;
    if (s.pst?.arm.includes("actHit")) return 1;
    const base = d.lowPct && hp <= 20 ? d.lowPct : d.gamble?.pct ?? 100;
    return Math.min(95 + v("luckCap"), base + (b.luck?.[p] ?? 0) + (s.pst?.missed ? v("missLuck") : 0) + (hp === 1 ? v("oneLuck") : 0)) / 100;
}

function applyTo(b: Battle, p: number, a: Act, rng: Rng): Battle | null
{
    const x = copyBattle(b);
    if (a.t === "merge") return mergeInHand(x, p, a.a, a.b) ? x : null;
    if (a.t === "skill") return usePassive(x, p, a.k, rng) ? x : null;
    if (a.t === "pick") { stateOf(foeHp(x, a.i)).pick = a.k; return x; }
    const me = b.st[p] as PlayerBattle, c = me.hand[a.i] as Card, d = effDef(c), crit = c.a > 0 && !d?.gamble ? passiveSum(me.pas, "critPct") / 100 : 0;
    if (!d?.gamble && !crit) return playCard(x, p, a.i, rng, a.e) ? x : null;
    // 運まかせ・ときどき2倍になる攻撃：当たり・はずれの両方を試し、数字は平均、ほかは起きやすいほうを使う
    const y = copyBattle(b), pc = d?.gamble ? chanceOf(b, p, d) : crit;
    if (!playCard(x, p, a.i, new FixedRng(0, rng.int(1e9)), a.e)) return null;
    playCard(y, p, a.i, new FixedRng(99, rng.int(1e9)), a.e);
    if (pc >= 0.99) return x;
    const [m, o, q] = pc >= 0.5 ? [x, y, pc] : [y, x, 1 - pc];
    const mix = (u: number, w: number): number => u * q + w * (1 - q);
    if (foeCount(m) === foeCount(o)) for (let i = 0; i < foeCount(m); i++) foeHp(m, i).hp = Math.round(mix(foeHp(m, i).hp, foeHp(o, i).hp));      // 片方だけ、敵が分かれたときは、起きやすいほうのまま
    for (const r of m.ps) { m.hp[r] = Math.max(0, Math.round(mix(m.hp[r] ?? 0, o.hp[r] ?? 0))); const s = m.st[r] as PlayerBattle, z = o.st[r] as PlayerBattle; s.block = Math.round(mix(s.block, z.block)); s.energy = Math.floor(mix(s.energy, z.energy)); }
    return m;
}

function optionsOf(b: Battle, p: number): Act[]
{
    const s = b.st[p] as PlayerBattle, out: Act[] = [], seen = new Set<string>(), wall = wallOf(b), live = wall === undefined ? liveFoes(b) : [wall];      // 通せんぼする敵がいる間は、その敵しかねらえない
    if (s.done || !alive(b).includes(p)) return out;
    s.hand.forEach((c, i) =>
    {
        const k = (c.id ?? "") + "/" + c.a + "/" + c.g + "/" + c.n + (c.tie ? "t" : "");
        if (seen.has(k) || cardCost(b, p, c) > s.energy || cardStop(b, p, c)) return;
        seen.add(k);
        const d = effDef(c), aimed = (c.a > 0 || d?.bleed || d?.poison || d?.weak || d?.stun || d?.revHeal || d?.blockAtk || d?.gate || d?.poisonDmg || d?.bleedBurst || d?.extendBleed) && !d?.aoe;
        if (!aimed || live.length < 2) out.push({ t: "card", i }); else for (const e of live) out.push({ t: "card", i, e });
    });
    if (s.energy >= 1)
    {
        const done = new Set<string>();
        for (let i = 0; i < s.hand.length; i++) for (let j = 0; j < s.hand.length; j++)
        {
            const x = s.hand[i] as Card, y = s.hand[j] as Card;
            if (i === j || !canMerge(x, y) || (x.id === undefined && (x.a > 0) !== (y.a > 0)) || (x.a < y.a)) continue;   // ふつうの攻撃と守りは、混ぜない
            const k = [x.id, x.a, x.g, x.n, y.id, y.a, y.g, y.n].join();
            if (done.has(k)) continue;
            done.add(k); out.push({ t: "merge", a: i, b: j });
        }
    }
    for (const i of liveFoes(b)) if (foeDef(foeHp(b, i).id)?.trait?.k === "choice" && !foeHp(b, i).t?.pick) out.push({ t: "pick", i, k: 1 });      // 運び屋の道具：もう片方を選ぶ
    for (const { k } of activesOf(s.pas)) if (ACTIVES.includes(k) && !s.pst?.used.includes(k) && !s.pst?.arm.includes(k)) out.push({ t: "skill", k });
    return out;
}

/** 2つの体のボスの片方を倒した途中で、残りの手札で、もう片方も倒せそうか。片方だけ倒した所は点が大きく下がる（あとで、もどってくるため）ので、これが無いと、その先を調べずに、いつまでも倒さない（2026-12-26。体力1と4の相手に、5900番まで守り続けた） */
function canFinish(b: Battle, p: number): boolean
{
    if (!Array.from({ length: foeCount(b) }, (_, i) => foeHp(b, i)).some(f => f.hp <= 0 && f.t?.back)) return false;
    const s = b.st[p] as PlayerBattle, bo = atkBonus(b, p);
    let e = s.energy, dmg = 0;
    for (const x of [...s.hand].sort((u, w) => w.a - u.a)) if (x.a > 0 && !cardStop(b, p, x) && cardCost(b, p, x) <= e) { e -= cardCost(b, p, x); dmg += (x.a + bo) * (effDef(x)?.hits ?? 1); }
    return liveFoes(b).reduce((n, i) => n + foeHp(b, i).hp + (foeHp(b, i).block ?? 0), 0) <= dmg;
}

/** 手札とエネルギーが残っている分の、伸びしろ（先読みの途中の順位づけだけに使う） */
function potential(b: Battle, p: number, c: Ctx): number
{
    if (canFinish(b, p)) return 900;                                          // 勝ちが決まる枝（1000）の次に、先に調べる
    const s = b.st[p] as PlayerBattle;
    let need = 0;
    const free = s.ail?.lull === undefined ? 99 : Math.max(0, s.ail.lull - (s.pst?.n ?? 0));                                              // 眠い番に、あと何枚出せるか
    for (const x of s.hand) if (!cardStop(b, p, x) || (x.a <= 0 && !x.lock && free > 0)) need += Math.max(0.3, cardCost(b, p, x));        // さそい灯の番は、守りのカードも、攻撃のあとに出せる
    // miss＝最初の1回をかわす敵。かわさせただけでは体力が減らないので、「次が当たるようになった」分を、ここで足す（足さないと、その先を調べずに、守ってばかりになる）
    const per = c.w * c.dpt / 3 / Math.max(1, alive(b).length), miss = liveFoes(b).reduce((n, i) => n + (foeHp(b, i).t?.dodge ?? 0), 0) / Math.max(1, liveFoes(b).length);
    return -miss * per * 3 + per * 0.9 * Math.min(s.energy + (s.free ? 6 : 0), need, free * 1.5) + per * 0.1 * Math.min(8, s.hand.length);
}
/** 強みの状態のうち、同じ手札・同じ体力でも、出した順番で変わるもの */
const mood = (f: Foe): string => (f.t || f.block ? [f.block ?? 0, f.t?.lock ?? 0, f.t?.fire ?? 0, f.t?.hits ?? 0, f.t?.top ?? 0, f.t?.beat ?? 0, f.t?.wall ?? 0, f.t?.hold ?? 0, f.t?.ring ? 1 : 0, f.t?.lv ?? 0, f.t?.cards ?? 0, f.t?.trip ?? 0, f.t?.pick ?? 0, f.t?.took ?? 0, f.t?.bars ?? 0, JSON.stringify(f.t?.seen ?? "")].join(".") : "");
const signature = (b: Battle, p: number): string =>
{
    const s = b.st[p] as PlayerBattle;
    return [liveFoes(b).map(i => foeHp(b, i).hp + mood(foeHp(b, i))).join("/"), s.energy, s.block, s.pst?.last ?? "", s.charge ?? 0, s.pwx?.nextAtk ?? 0, b.hp[p], b.bonus?.[p]?.a ?? 0, b.bonus?.[p]?.g ?? 0, b.summons?.length ?? 0, b.taunt ?? "", s.hand.map(c => (c.id ?? "") + c.a + "." + c.g).sort().join()].join("|");
};

/** この番の出し方を考える。返すのは、続けて出してよい操作の並び（空なら、番を終える） */
export function plan(b: Battle, p: number, k: Skill, c: Ctx, rng: Rng): Act[]
{
    const root = copyBattle(b), s0 = root.st[p] as PlayerBattle;
    s0.draw = rng.shuffle(s0.draw);                                           // 山札の並びは、見えない
    const noise = (): number => (k.sloppy ? (rng.next() + rng.next() - 1) * k.sloppy : 0);
    let best: Node = { b: root, path: [], v: ifEnd(root, p, c), rank: 0, rnd: -1 }, beam: Node[] = [best];
    for (let depth = 0; depth < 16 && beam.length; depth++)
    {
        const next = new Map<string, Node>();
        for (const n of beam) for (const a of optionsOf(n.b, p))
        {
            const x = applyTo(n.b, p, a, rng);
            if (!x) continue;
            const id = signature(x, p);
            if (next.has(id)) continue;
            const v = ifEnd(x, p, c) + noise(), card = a.t === "card" ? (n.b.st[p] as PlayerBattle).hand[a.i] : undefined, d = effDef(card);
            const rnd = n.rnd >= 0 ? n.rnd : (a.t === "card" && (isRandom(d, s0.pas) || ((card?.a ?? 0) > 0 && passiveSum(s0.pas, "critPct") > 0))) || (a.t === "skill" && a.k === "actRedraw") ? n.path.length : -1;
            next.set(id, { b: x, path: [...n.path, a], v, rank: defeated(x) ? v + 1000 : v + potential(x, p, c), rnd });
        }
        beam = [...next.values()].sort((x, y) => y.rank - x.rank).slice(0, k.beam);
        for (const n of next.values()) if (n.v > best.v + 0.01) best = n;
        if (beam[0] && defeated(beam[0].b)) break;
    }
    return best.rnd >= 0 ? best.path.slice(0, best.rnd + 1) : best.path;       // 乱数が入った所で、いったん止めて考え直す
}

/** 1人分の番を遊ぶ。do_ は実際に操作する関数（本番の戦いでも、挑戦の中でも使えるように、渡してもらう）。出した枚数を返す */
export function playTurn(get: () => Battle | null, p: number, k: Skill, c: Ctx, rng: Rng, do_: (a: Act) => boolean): number
{
    let n = 0;
    while (n < TURN_LIMIT)
    {
        const b = get();
        if (!b || defeated(b) || (b.st[p] as PlayerBattle).done || !alive(b).includes(p)) break;
        const acts = plan(b, p, k, c, rng);
        if (!acts.length) break;
        for (const a of acts)
        {
            const now = get();
            if (!now || defeated(now)) return n;
            if (!do_(a)) return n;
            n++;
        }
    }
    return n;
}

export interface FightResult { win: boolean; hp: number[]; foe: number; turns: number; maxPlays: number; loop: boolean }
/** 1つの戦いを最後まで遊ぶ（挑戦の外で、カード・パッシブだけを比べるとき） */
export function fight(b: Battle, k: Skill, seed: number): FightResult
{
    const rng = new Rng(seed), brain = new Rng(seed ^ 0x5bd1e995), full = Array.from({ length: foeCount(b) }, (_, i) => foeHp(b, i).max).reduce((n, x) => n + x, 0);
    beginRound(b, rng, {});
    let maxPlays = 0, turns = 0, loop = false;
    for (; turns < 40; turns++)
    {
        const c = makeCtx(b);
        for (const p of [...b.ps])
        {
            if (defeated(b)) break;
            const n = playTurn(() => b, p, k, c, brain, a => (a.t === "card" ? playCard(b, p, a.i, rng, a.e) : a.t === "merge" ? mergeInHand(b, p, a.a, a.b) : a.t === "pick" ? (stateOf(foeHp(b, a.i)).pick = a.k) === a.k : usePassive(b, p, a.k, rng)));
            maxPlays = Math.max(maxPlays, n);
            if (n >= TURN_LIMIT) loop = true;
            endTurn(b, p);
        }
        if (defeated(b)) break;
        if (!allDone(b)) throw new Error("番が終わっていない");
        const r = endRound(b, rng);
        if (r.lost || defeated(b)) break;
        beginRound(b, rng, {});
    }
    const foe = allFled(b) ? 0.5 : Array.from({ length: foeCount(b) }, (_, i) => Math.max(0, foeHp(b, i).hp)).reduce((n, x) => n + x, 0) / full;
    return { win: defeated(b) && !allFled(b), hp: b.ps.map(p => Math.max(0, b.hp[p] ?? 0)), foe, turns: turns + 1, maxPlays, loop };
}
