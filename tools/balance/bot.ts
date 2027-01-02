// 強さの試算に使う、機械の打ち手。本物のルール（src/core）の写しの上で先読みして、いちばん良さそうな出し方を選ぶ。
// ずるはしない：山札の並びと運まかせの当たりはずれは、見えないものとして扱う（写しの山札は混ぜ直し、運まかせは平均で考える）。
import {
    ACTIVES, ActiveFx, Battle, Card, CardDef, Foe, FoeState, LUCK_CAP, LUCK_MAX, PlayerBattle, Rng, Trait, activesOf, actsOf, alive, allDone, atkBonus, beginRound, canMerge, canPay, cardCost, cardDef, chanceNow, coinNow, defeated, effDef,
    allFled, cardStop, endRound, endTurn, foeCount, foeDef, foeHp, foeSt, grabCost, hardOf, isAttack, isBetCard, isHealCard, isHurtCard, liveFoes, luckOf, maxHpIn, mergeInHand, orbOf, passiveSum, playCard, roadOf, stateOf, stepOf, stolenFrom, summonAtk, usePassive, wallOf,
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
    const c: PlayerBattle = { ...s, draw: s.draw.slice(), disc: s.disc.slice(), hand: s.hand.slice(), ...(s.spent ? { spent: s.spent.slice() } : {}), ...(s.held ? { held: s.held.slice() } : {}) };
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
    for (const k of ["luck", "coinGain", "counter", "gl", "mult", "parryVuln"] as const) if (b[k]) c[k] = copyMap(b[k]) as Record<number, number>;
    if (b.gx) c.gx = { ...b.gx };
    for (const k of ["parry", "parryRet", "counterAll", "atkd", "noRevive"] as const) if (b[k]) c[k] = (b[k] as number[]).slice();
    return c;
}

/** 運まかせを、必ず当たる・必ず外れる、にするための乱数（先読みの中だけで使う） */
class FixedRng extends Rng
{
    constructor(private readonly v: number, seed: number) { super(seed); }
    override int(n: number): number { return n === 100 ? this.v : super.int(n); }
}

/** 1つの番に得る守りの、おおよその数（守りの数で殴るカードの強さを見積もるため） */
const BLOCK = 12;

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
        case "bellows": return { ...t, was: x === 0 ? t.was ?? 0 : x === 1 ? t.took ?? 0 : 12 };      // はく番に当てた分は、次の攻撃を強くしない（変更前は、強くなると思いこんで、はく番にも攻めなかった）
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
    const n = Math.max(f.pat.length, Math.min(4, Math.ceil(turns))), st = foeSt(b, i), { weak, stun } = st, { half, turn } = b, t = f.t;
    let sum = 0;
    delete st.weak; delete st.stun; delete b.half;                                         // 弱体・しびれと、母なる壁（攻撃が半分）は、続く番の数が決まっているので、worth でべつに数える
    for (let x = 0; x < n; x++)
    {
        b.turn = turn + x; f.t = ahead(tr, t ?? {}, x);
        for (const a of actsOf(b, i)) sum += a.dmg * a.n * (a.target === "all" ? up : 1);
    }
    b.turn = turn; if (t) f.t = t; else delete f.t;
    if (weak !== undefined) st.weak = weak;
    if (stun !== undefined) st.stun = stun;
    if (half !== undefined) b.half = half;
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
export interface Ctx { dpt: number; w: number; inc: number; hits: number; atkShare: number; heal: number; hurt: number; rev: number; onces: number; healSum: number; revPerOnce: number; bet: Record<number, BetCtx> }
/**
 * 運まかせ・上乗せ・コインで遊ぶ人の見積もり（人ごと。そういうカードを持たない人には作らない）。
 * tab＝上乗せが0・10・…・100％のときの、1番に出せるダメージ（[体力が半分より多い, 半分以下]）／at＝いまの分／hit＝運まかせの攻撃1枚の、当たったときのダメージ／pct＝その平均の成功率／
 * n＝1番に出す運まかせの枚数／hurtN＝1番に出す、体力を減らすカードの枚数／g＝上乗せ1％につき増える、1番の守り／coinSum＝増やしたコインで強くなるカードの上限／coinA＝いまのコインで増えている攻撃
 */
export interface BetCtx { tab: [number[], number[]]; at: number; hit: number; pct: number; n: number; hurtN: number; g: number; coinSum: number; coinA: number }
/** コイン1枚の値打ち（体力いくつ分か）。通しの試算（sim.ts の COIN）と同じ */
const COIN = 0.15;
const lowHp = (b: Battle, p: number): boolean => (b.hp[p] ?? 0) * 2 <= maxHpIn(b, p);
/** 持っているコインで増える攻撃（大儲け） */
const coinAtk = (b: Battle, p: number): number => { const v = b.st[p]?.pas, per = passiveSum(v, "coinAtkPer"); return per ? Math.min(passiveSum(v, "coinAtkMax"), Math.floor(coinNow(b, p) / per)) : 0; };
/** 運まかせのカード（と、上乗せで強くなるカード）の、1枚のダメージの見積もり。luck＝上乗せ、low＝体力が半分以下か、とみなして数える。base は、ふつうに数えた1回分のダメージ */
function betDamage(b: Battle, p: number, c: Card, d: CardDef, base: number, h: number, luck: number, low: boolean): number
{
    const t = b.st[p]?.pst, v = (k: Parameters<typeof passiveSum>[1]): number => passiveSum(b.st[p]?.pas, k);
    const a = base + luck * (d.aByLuck ?? 0) / 100 + (d.ifHitMult ? (d.ifHitMult - 1) * c.a * 0.5 : 0);
    if (!d.gamble) return a * h;
    const pct = Math.min(LUCK_CAP + v("luckCap"), d.gamble.pct + (low ? d.lowPct ?? 0 : 0) + (d.growPct ?? 0) * c.n + (d.pctPerMiss ?? 0) * (t?.missN ?? 0) + luck), q = pct / 100;
    let n = (d.discardHits ? 2.5 : h) * q;
    if (d.untilMiss) { n = 0; for (let k = 1, x = q; k <= d.untilMiss; k++, x *= q) n += x; }
    // 1戦1回の大技は、1番ごとに出せるダメージには少しだけ入れる（全部数えると「あと1番で終わる」と思いこみ、守りも準備もしなくなる）。体力を1にする大技は、もっと少なく
    const rare = (d.once ? 0.4 : 1) * (d.hurtPct ? 0.25 : 1);
    return rare * a * n * (v("luckDmg") && pct >= v("luckDmgMin") ? 1 + v("luckDmg") / 100 : 1) * (low ? 1 + v("lowLuckDmg") / 100 : 1) * (isBetCard(d) ? 1 + v("betDmg") / 100 : 1);
}
/** 表の、あいだの値（10％きざみ） */
const between = (tab: readonly number[], luck: number): number => { const x = Math.max(0, Math.min(100, luck)) / 10, i = Math.min(9, Math.floor(x)); return (tab[i] as number) + ((tab[i + 1] as number) - (tab[i] as number)) * (x - i); };
export function makeCtx(b: Battle): Ctx
{
    const bet: Record<number, BetCtx> = {};
    let dpt = 0, hits = 0, atk = 0, all = 0, heal = 0, hurt = 0, rev = 0, onces = 0, healSum = 0, revPerOnce = 0;
    for (const p of alive(b))
    {
        const s = b.st[p] as PlayerBattle, cs = [...s.draw, ...s.disc, ...(s.spent ?? []), ...s.hand], bo = atkBonus(b, p);
        const per: number[] = [], bets: { c: Card; d: CardDef; base: number; h: number; cost: number; i: number }[] = [];
        for (const c of cs)
        {
            const d = effDef(c), h = d?.xHits ? d.xHits * s.energy : d?.hits ?? 1, rise = (d?.hitsRise ?? 0) * (h - 1) / 2;      // rise＝当たるたびに強くなる分の、1回あたりの平均
            all++;
            if (isHealCard(d)) heal++;
            if (d?.revHeal) rev++;
            healSum = Math.max(healSum, d?.healSum ?? 0); revPerOnce = Math.max(revPerOnce, d?.revPerOnce ?? 0);
            if (d?.once) onces++;                                              // まだ使っていない「1戦1回」のカード（使った物は、どこにも無い）
            if (isHurtCard(d)) hurt++;
            const base = c.a + (d?.blockAtk ?? 0) * BLOCK + (d?.perBuff ?? 0) * ((s.pst?.bufN ?? 0) + 1)      // 守りの数で殴るカードは、いつもの守りで見積もる。勝負どころは、もう1枚バフを出すとみる
                + (d?.perDisc ? d.perDisc.a * Math.floor(7 / d.perDisc.n) : 0) + ((d?.ifHealed ?? 0) + (d?.ifOnceHand ?? 0) + (d?.ifDown ?? 0)) * 0.5 + (d?.perSummon ?? 0) * (b.summons?.length ?? 0) + Math.min(d?.healSum ?? 0, s.pst?.healSum ?? 0);      // 回復の見直しで足した、数えて強くなる攻撃
            if (base > 0)
            {
                atk++; hits += d?.xHits ?? h;
                if (d && (d.gamble || d.aByLuck)) bets.push({ c, d, base: base + bo + rise, h, cost: Math.max(1, cardCost(b, p, c)), i: per.length });      // 上乗せで変わる分は、下でまとめて入れる
                per.push((base + bo + rise) * h * (1 + passiveSum(s.pas, "critPct") / 100) / Math.max(1, cardCost(b, p, c)));
            }
            else if (d?.revHeal) per.push((d.revHeal + (d.revPerOnce ?? 0) * (s.pst?.onceN ?? 0)) / Math.max(1, cardCost(b, p, c)));      // 反転回復も、ダメージの柱（変更前は数えず、ネロの1番のダメージを低く見積もっていた）
        }
        const turn = (l: readonly number[]): number =>                           // 1番に出せるダメージ
        {
            const top = l.slice().sort((x, y) => y - x).slice(0, Math.max(1, Math.ceil(l.length * 0.6)));
            return top.reduce((n, x) => n + x, 0) / Math.max(1, top.length) * Math.min(3, 5 * l.length / Math.max(1, cs.length) + 0.5);
        };
        const at = (luck: number, low: boolean): number => { const l = per.slice(); for (const x of bets) l[x.i] = betDamage(b, p, x.c, x.d, x.base, x.h, luck, low) / x.cost; return turn(l); };
        const now = at(luckOf(b, p) + (lowHp(b, p) ? passiveSum(s.pas, "lowLuck") : 0), lowHp(b, p));
        dpt += now;
        const defs = cs.map(c => effDef(c)), gam = defs.filter(d => d?.gamble).length, deal = 5 / Math.max(1, cs.length);
        if (!gam && !defs.some(d => d?.aByLuck || d?.gByLuck || d?.payCoin || d?.coinSum) && !passiveSum(s.pas, "coinAtkPer")) continue;
        const swing = bets.filter(x => x.d.gamble), avg = (f: (x: (typeof bets)[number]) => number): number => swing.reduce((n, x) => n + f(x), 0) / Math.max(1, swing.length), steps = Array.from({ length: 11 }, (_, i) => i * 10);
        bet[p] = {
            tab: [steps.map(x => at(x, false)), steps.map(x => at(x, true))], at: now, hit: avg(x => x.base * x.h), pct: avg(x => chanceNow(b, p, x.c)), n: Math.min(3, gam * deal), hurtN: Math.min(2, defs.filter(d => isHurtCard(d)).length * deal),
            g: defs.reduce((n, d) => n + (d?.gByLuck ? d.gByLuck.g / d.gByLuck.per : 0), 0) * deal, coinSum: defs.reduce((n, d) => Math.max(n, d?.coinSum?.max ?? 0), 0), coinA: coinAtk(b, p),
        };
    }
    let inc = 0;
    for (const i of liveFoes(b)) inc += threat(b, i, 3);
    dpt = Math.max(6, dpt);
    return { dpt, inc, w: Math.min(1.1, Math.max(0.2, inc * 0.75 / dpt)), hits: atk ? hits / atk : 1, atkShare: all ? atk / all : 0.5, heal: all ? heal / all : 0, hurt: all ? hurt / all : 0, rev: all ? rev / all : 0, onces, healSum, revPerOnce, bet };
}

/** 戦いの間だけの体力（聖女の奇跡・体を張るで、もとの上限より上にある分）。戦いが終わると消える */
const extraHp = (b: Battle, p: number): number => Math.max(0, (b.hp[p] ?? 0) - maxHpIn(b, p) + (b.st[p]?.pst?.maxUp ?? 0));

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
        v += hp - extraHp(b, p) - Math.max(0, near - hp) * 0.9;               // 戦いの間だけの体力は、下で数える（変更前は、ふつうの体力と同じ。もう勝てる番に、わざわざ使っていた）
        v += coinNow(b, p) * COIN + Math.min(20, b.gl?.[p] ?? 0) * 0.1 + (b.gx?.[p] ? 1 : 0);      // コインは、払う・もらうの両方を見る（変更前は、この戦いで増えた分 × 0.25、20まで）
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
    let left = 0, inc = 0, soft = 0, curse = 0;                                          // 残りの敵の体力／1番に来るダメージ／弱体・しびれで減る分
    const rough = Math.max(1, Math.min(8, live.reduce((n, i) => n + foeHp(b, i).hp + again(b, i), 0) / c.dpt + 0.5));
    const each = c.dpt / 3 / c.hits;                                          // 攻撃1回の、おおよその大きさ
    // ためた一撃（次の攻撃＋・敵に付けた「次に受けるダメージ＋」）は、使わないなら、無いのと同じ。25番をこえたら、少しずつ数えなくする。
    // 数え続けると、「もう勝てる」と思いこんで、ためるだけで攻めない（かわす蛾の前と、息ぶくろの前で、5700番より長く続いた。2027-01-02）
    const fresh = Math.max(0, 1 - Math.max(0, b.turn - 25) / 20);
    for (const i of live)
    {
        const f = foeHp(b, i), st = foeSt(b, i), avg = threat(b, i, rough) * calmed(b, i, c.dpt), po = st.poison ?? 0;
        let d = 0;
        for (let k = 0; k < Math.min(po, Math.ceil(rough)); k++) d += po - k;
        for (const x of st.bleed ?? []) d += x.dmg * Math.min(x.turns, rough + 0.5);
        left += Math.max(1, toFell(b, i, c.dpt, each, rough) - d * 0.9 - (st.vulnNext ?? 0) * 1.5 * fresh); inc += avg;
        curse += (st.curse ?? 0) * Math.min(2.5, 5 * c.rev) / live.length;      // 呪いの刻印：1番に出す反転回復の枚数だけ
        soft += Math.min(st.weak ?? 0, rough) * avg * 0.28 + (st.stun ?? 0) * avg * 0.9 + Math.min(Math.max(0, (b.half ?? 0) - 1), rough) * avg * 0.4;
        v -= avg * 0.4;                                                       // 敵の数を1体減らすと、来るダメージが減る
    }
    for (const p of up) soft += extraHp(b, p);                                // これから受けそうなダメージの分だけの値打ち
    for (let i = 0; i < foeCount(b); i++) { const f = foeHp(b, i); if (f.hp <= 0 && f.t?.back) left += f.max * (foeDef(f.id)?.trait?.pct ?? 50) / 100 * 0.8; }      // 片方だけ倒したボスは、少しあとに、もどってくる
    for (const i of live)                                                     // 生きているだけで、ほかの敵が倒れにくくなる・攻めるほど痛い敵
    {
        const tr = foeDef(foeHp(b, i).id)?.trait;
        if (tr?.k === "shieldall") left += (tr.g ?? 0) * 0.7 * Math.min(8, rough);
        if (tr?.k === "revive") for (let k = 0; k < foeCount(b); k++) { const o = foeHp(b, k); if (k !== i && !o.t?.raised && !o.t?.minion) left += o.max * (tr.pct ?? 50) / 100 * 0.7; }
        if (tr?.k === "chain") v -= foeHp(b, i).hp * (tr.pct ?? 0) / 100 * 0.5;
        if (tr?.k === "thief" && rough > (tr.turns ?? 5) - (b.turn - (foeHp(b, i).t?.born ?? 1))) v -= 5;                    // 間に合わず、逃げられそう
    }
    let more = curse, once = 0, save = 0, last = 0;                                       // 1番ごとのダメージの＋／1回きりのダメージ／1番ごとに防ぐ分
    const n0 = up.length, energy = c.dpt / 3 / n0;                            // エネルギー1で出せるダメージ
    for (const p of up)
    {
        const s = b.st[p] as PlayerBattle, x = s.pwx ?? {}, bo = b.bonus?.[p] ?? { a: 0, g: 0 }, apt = 2.4 * Math.min(1, c.atkShare * 1.6);   // apt＝1番に出す攻撃カードの数
        const k = c.bet[p], t = s.pst, pv = (f: Parameters<typeof passiveSum>[1]): number => passiveSum(s.pas, f);
        if (k)                                                                // 運まかせ・上乗せ・コイン（運まかせの見直しで足した分。変更前は、上乗せの40までを、だれにも同じ割合で数えていた）
        {
            const luck = Math.min(LUCK_MAX, luckOf(b, p) + (x.luckEach ?? 0) * rough / 2), room = Math.max(0, LUCK_CAP - k.pct), one = lowHp(b, p) ? pv("lowLuck") : 0;
            more += between(k.tab[lowHp(b, p) ? 1 : 0], luck + one) - k.at;
            once += k.hit * 0.8 * Math.min(room, (t?.luckNext ?? 0) + (t?.missed ? pv("missLuck") : 0)) / 100;                                       // 次の1回だけの上乗せ
            if (k.n) once += Math.min(pv("streakMax"), pv("streakAtk") * (t?.streak ?? 0)) * k.pct / 100 * 0.9;
            more += (x.hitUp ?? 0) * k.n * k.pct / 100 * rough / 2 * c.hits * apt + (x.missEnergy ?? 0) * k.n * (1 - k.pct / 100) * energy * 0.8;
            save += (x.hurtG ?? 0) * k.hurtN * 0.8 + luck * k.g * 0.8;
            once += (s.held?.length ?? 0) * energy * 0.6 + Math.min(k.coinSum, t?.coinUp ?? 0) * 0.4;
            more += (coinAtk(b, p) - k.coinA) * c.hits * apt;
        }
        more += bo.a * c.hits * apt + energy * (s.powerEnergy ?? 0) + (x.assist ?? 0) * apt + (x.gAtk ? x.gAtk.a : 0) + (x.counter ?? 0) * 0.8 + (x.rage ? 2 * rough / 2 : 0) + (x.grow ? 2 : 0);
        more += (x.endAtk ?? 0) / 100 * 5 + (x.healDmg ?? 0) * c.heal * 4 + (x.healEcho ? 8 * c.heal * 4 : 0);
        more += (x.atkDrawN ?? 0) * apt / (x.atkDraw ?? 3) * energy * 0.5 + (x.hurtAoe ?? 0) * 3 * c.hurt * live.length + (x.rampAtk ?? 0) * c.hits * apt * rough / 2;      // 攻めの見直しで足した強化（残影の型・痛みの輪・修羅道）
        v -= (x.rampHurt ?? 0) * rough * 0.9;
        if (s.pwBleed) more += s.pwBleed.dmg * Math.min(s.pwBleed.turns, rough) * apt;
        if (s.splash && live.length > 1) more += s.splash / 100 * c.dpt * 0.7;
        once += energy * (s.nextEnergy ?? 0) + 0.9 * ((s.charge ?? 0) + (x.nextAtk ?? 0) * c.hits) + (x.nextMult ? 12 * Math.min(1, x.nextMult - 1) : 0) + (s.pst?.rage ?? 0) * 0.8 + (s.pst?.nextDraw ?? 0) * energy * 0.5;
        save += bo.g * 0.9 + (x.regen ?? 0) * 0.8 * n0 + (x.summonG ?? 0) * (b.summons?.length ?? 0) * 0.6 + (x.cut ?? 0) * 0.7;
        last += x.last ? 14 : 0;
        const junk = s.hand.concat(s.draw, s.disc, s.spent ?? []), bad = junk.filter(k => cardDef(k.id)?.junk).length;      // じゃまな札は、引くとエネルギーが減る
        more -= energy * 5 * bad / Math.max(5, junk.length); once -= energy * grabCost(b, p);
        // 合成した見切り・完全回避・庇い流し：次の番からの受け流しは、その人に来る分（かばう間は、1人を狙う攻撃も全部）を防ぐ
        if (s.pst?.parryTurns) soft += Math.min(s.pst.parryTurns, rough) * inc * (s.pst.tauntTurns ? 0.75 : 0.9 / n0);
        // 守りの見直しで足した効果：次の番まで残る守り（城壁）・次の番まで残した手札（軽い足取り）・根を張る
        if (s.pst?.keepG) save += Math.min(inc, Math.max(0, s.block - s.pst.soak)) * 0.8 / rough;
        once += s.hand.length * energy * 0.4; more += (x.blockEnergy ?? 0) * energy * 0.7;
        // 補助の見直しで足した強化：軍旗（全員の攻撃が、毎番増える）・二人三脚・時の砂（使い残しは、番に1つくらい）・毒見役
        more += (x.allyRamp ?? 0) * n0 * c.hits * apt * rough / 2 + (x.echo ?? 0) / 100 * c.dpt * 0.45 / n0 + (x.restCharge ?? 0) * 0.5;
        save += (x.poisonGuard ?? 0) * live.filter(i => foeSt(b, i).poison).length * 0.8;
        // 回復の見直しで足した分：墓標（残りの「1戦1回」を出すたび）・回復した量や「1戦1回」の数で強くなるカードを、まだ持っているとき
        once += (x.onceAoe ?? 0) * live.length * Math.min(c.onces / n0, rough) * 0.7;
        once += (Math.min(c.healSum, s.pst?.healSum ?? 0) + c.revPerOnce * (s.pst?.onceN ?? 0)) * 0.4;
        v += (x.coinEach ?? 0) * rough * COIN + (s.pst?.nextBlock ?? 0) * 0.6;
    }
    save += (b.gAll ?? 0) * 0.7 * n0;
    for (const m of b.summons ?? [])
    {
        const k = Math.min(1, m.turns / rough);
        more += k * (summonAtk(b, m) * (m.aoe ? live.length : 1) + (m.poison ?? 0) * 2); save += k * (m.g * n0 * 0.6 + m.h * 0.7);
        once += (m.burst ?? 0) * live.length * (m.turns <= rough ? 0.8 : 0.3);
    }
    // ボスは、体力が半分になると強くなる。その分を、半分になる前から数えておく（数えないと、半分の手前で、攻めるのをやめて待ち続ける）
    for (const i of live)
    {
        const f = foeHp(b, i), tr = foeDef(f.id)?.trait, to = tr?.k === "jaw" && !f.t?.half ? foeDef(tr.to) : undefined;
        if (!tr || !to) continue;
        left += 2 * to.max * f.max * (tr.toPct ?? 100) / ((foeDef(f.id)?.max ?? f.max) * 100); inc += 2 * to.pat.reduce((n, x) => n + x[0], 0) / to.pat.length;
    }
    if (live.every(i => (foeHp(b, i).t?.dodge ?? 0) > 0)) once *= 0.3;       // 最初の攻撃をかわす敵には、ためた一撃が、かわされて消える
    once *= fresh;
    if (live.every(i => foeDef(foeHp(b, i).id)?.trait?.k === "cap")) once = Math.min(once, 15);      // 1つの番に減る量に上限がある敵には、ためた一撃がむだになる（ためるほど、もうすぐ勝てると思いこんで、攻めなくなった）
    once = Math.min(once, Math.max(...live.map(i => foeHp(b, i).hp + (foeHp(b, i).block ?? 0))));                                          // ためた一撃で減らせるのは、1体の、いまの体力まで（起き上がった後の分は減らせない。これが無いと、ためすぎた人が、もう勝った気になって、攻めなくなる）
    const need = Math.max(0, left - once) / (c.dpt + more);
    const cost = Math.max(0.3, need) * Math.max(inc * 0.12, c.dpt * 0.15, inc * 0.75 - save);        // 守りを足しても、長引けば少しは損をする
    // 25番をこえたら、少しずつあせる（人は、守るだけの番を何十回も続けない。変更前は、負けない相手の前で、いつまでも待つことがあった）。
    // あせる分は、守りを足しても減らない数で数える。守りで減る数で数えていたときは、攻めと守りの値打ちが同じ割合で上がり、「守りの亀」を出すほうを5900番も選び続けた（2027-01-02）
    const hurry = need * Math.max(0, b.turn - 25) * 0.05 * Math.max(inc * 0.75, c.dpt * 0.15);
    // 「1度だけ立ち上がる」は、これから受けそうなダメージの分だけの値打ち。いつも同じ値打ちにすると、使わずに勝つのを惜しんで、弱い敵を残して待ち続ける
    return v - cost - hurry + Math.min(soft, cost * 0.8) + Math.min(last, cost * 0.6);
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
    !!(d?.gamble || d?.draw || d?.drawAttack || d?.guardToAttack || d?.drawIfBleed || d?.drawPerBleed || d?.redraw || d?.autoplay || d?.cliff || d?.drawIfBlock || d?.drawIfHit || d?.drawIfTaunt || d?.drawGuard || d?.drawAll || d?.ifStance || d?.drawPerBuff || d?.drawPerEnergy || d?.drawPerStatus || d?.drawPerFollow || d?.drawHeal || d?.drawIfDisc || d?.drawPerSummon || d?.drawIfPoison || d?.drawIfLuck) || passiveSum(pas, "atkDrawN") > 0 || passiveSum(pas, "hurtDraw") > 0 || passiveSum(pas, "reviveDraw") > 0;

/** 運まかせの、当たる確率（何回か振るカードは、1回でも当たる確率）と、全部当たったときの何割のダメージになるか */
function odds(b: Battle, p: number, c: Card, d: CardDef): { win: number; share: number }
{
    const q = chanceNow(b, p, c) / 100, s = b.st[p] as PlayerBattle, n = d.untilMiss ?? (d.discardHits ? Math.max(1, s.hand.length - 1) : d.hits ?? 1);
    let win = q, share = q;
    if (d.untilMiss) { share = 0; for (let k = 1, x = q; k <= n; k++, x *= q) share += x / n; }      // はずれたら、そこで終わる
    else if (n > 1) win = 1 - (1 - q) ** n;
    if (s.pst?.reroll) { share += (1 - win) * share; win += (1 - win) * win; }                       // イカサマ札：全部はずれたときだけ、もう1度振る
    return { win, share };
}

function applyTo(b: Battle, p: number, a: Act, rng: Rng): Battle | null
{
    const x = copyBattle(b);
    if (a.t === "merge") return mergeInHand(x, p, a.a, a.b) ? x : null;
    if (a.t === "skill") return usePassive(x, p, a.k, rng) ? x : null;
    if (a.t === "pick") { stateOf(foeHp(x, a.i)).pick = a.k; return x; }
    const me = b.st[p] as PlayerBattle, c = me.hand[a.i] as Card, d = effDef(c), crit = isAttack(c) && !d?.gamble ? passiveSum(me.pas, "critPct") / 100 : 0;
    if (!d?.gamble && !crit) return playCard(x, p, a.i, rng, a.e) ? x : null;
    // 運まかせ・ときどき2倍になる攻撃：当たり・はずれの両方を試し、数字は平均、ほかは起きやすいほうを使う
    const y = copyBattle(b), { win, share } = d?.gamble ? odds(b, p, c, d) : { win: crit, share: crit };
    if (!playCard(x, p, a.i, new FixedRng(0, rng.int(1e9)), a.e)) return null;
    playCard(y, p, a.i, new FixedRng(99, rng.int(1e9)), a.e);
    if (share >= 0.99) return x;
    const [m, o, q] = win >= 0.5 ? [x, y, win] : [y, x, 1 - win];
    const mix = (u: number, w: number): number => u * q + w * (1 - q);
    // 倒しすぎた分は数えない（0より下を平均に入れると、大技がはずれる分まで帳消しになり、「必ず倒せる」と思いこむ）
    if (foeCount(m) === foeCount(o)) for (let i = 0; i < foeCount(m); i++) foeHp(m, i).hp = Math.round(Math.max(0, foeHp(x, i).hp) * share + Math.max(0, foeHp(y, i).hp) * (1 - share));      // 片方だけ、敵が分かれたときは、起きやすいほうのまま
    for (const r of m.ps)
    {
        m.hp[r] = Math.max(0, Math.round(mix(m.hp[r] ?? 0, o.hp[r] ?? 0)));
        const s = m.st[r] as PlayerBattle, z = o.st[r] as PlayerBattle, e = mix(s.energy, z.energy);
        s.block = Math.round(mix(s.block, z.block));
        s.energy = Math.floor(e + 1e-6); s.nextEnergy = mix(s.nextEnergy ?? 0, z.nextEnergy ?? 0) + (e - s.energy) * 0.8;      // 半分だけ得られるエネルギーは、いま使えるとはみなさず、値打ちだけ数える
        if (s.charge || z.charge) s.charge = mix(s.charge ?? 0, z.charge ?? 0);
        const u = s.pwx?.nextMult ?? 1, w = z.pwx?.nextMult ?? 1; if (u !== w) (s.pwx ??= {}).nextMult = mix(u, w);
    }
    if (d?.gamble)                                                            // 上乗せ・コイン・当たるたびに増える攻撃も、平均にする
    {
        for (const k of ["luck", "coinGain"] as const) if (m[k]?.[p] !== o[k]?.[p]) m[k] = { ...m[k], [p]: Math.round(mix(m[k]?.[p] ?? 0, o[k]?.[p] ?? 0)) };
        const g = m.bonus?.[p], h = o.bonus?.[p]; if (g && h) g.a = mix(g.a, h.a);
    }
    return m;
}

function optionsOf(b: Battle, p: number): Act[]
{
    const s = b.st[p] as PlayerBattle, out: Act[] = [], seen = new Set<string>(), wall = wallOf(b), live = wall === undefined ? liveFoes(b) : [wall];      // 通せんぼする敵がいる間は、その敵しかねらえない
    if (s.done || !alive(b).includes(p)) return out;
    s.hand.forEach((c, i) =>
    {
        const k = (c.id ?? "") + "/" + c.a + "/" + c.g + "/" + c.n + (c.tie ? "t" : "");
        if (seen.has(k) || !canPay(b, p, c) || cardStop(b, p, c)) return;
        seen.add(k);
        const d = effDef(c), aimed = (isAttack(c) || d?.bleed || d?.poison || d?.weak || d?.stun || d?.revHeal || d?.poisonDmg || d?.bleedBurst || d?.extendBleed || d?.poisonMult || d?.curse || d?.actNow) && !d?.aoe;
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
    return [liveFoes(b).map(i => foeHp(b, i).hp + mood(foeHp(b, i))).join("/"), s.energy, s.block, s.pst?.last ?? "", s.charge ?? 0, s.pwx?.nextAtk ?? 0, s.pst?.guardPct ?? "", s.pst?.skillLess ?? "", s.pst?.buffLess ?? "", s.pst?.buf ?? 0, s.pst?.skl ?? 0, s.pst?.hitPoison ?? 0, s.pst?.atkGuard ?? 0, s.pst?.folDraw ?? 0, s.pst?.healDraw ?? 0, s.pst?.healG ?? 0, s.pst?.healFree ?? 0, s.pst?.onceLess ?? 0, s.pst?.healSum ?? 0, s.pst?.onceN ?? 0, s.disc.length, luckOf(b, p), coinNow(b, p), s.pst?.luckNext ?? 0, s.pst?.reroll ?? 0, s.held?.length ?? 0, s.pst?.missed ? 1 : 0, s.pst?.streak ?? 0, liveFoes(b).map(i => foeSt(b, i).poison ?? 0).join("/"), liveFoes(b).map(i => foeSt(b, i).curse ?? 0).join("/"), b.hp[p], b.bonus?.[p]?.a ?? 0, b.bonus?.[p]?.g ?? 0, (b.summons ?? []).map(m => m.name + m.a + "." + m.turns).join("/"), b.taunt ?? "", s.dbl ?? 0, s.pst?.parryTurns ?? 0, s.hand.map(c => (c.id ?? "") + c.a + "." + c.g).sort().join()].join("|");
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
            const rnd = n.rnd >= 0 ? n.rnd : (a.t === "card" && (isRandom(d, s0.pas) || (card !== undefined && isAttack(card) && (passiveSum(s0.pas, "critPct") > 0 || !!(n.b.st[p] as PlayerBattle).pst?.folDraw)) || (isHealCard(d) && !!(n.b.st[p] as PlayerBattle).pst?.healDraw))) || (a.t === "skill" && a.k === "actRedraw") ? n.path.length : -1;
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
