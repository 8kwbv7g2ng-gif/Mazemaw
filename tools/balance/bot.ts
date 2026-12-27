// 強さの試算に使う、機械の打ち手。本物のルール（src/core）の写しの上で先読みして、いちばん良さそうな出し方を選ぶ。
// ずるはしない：山札の並びと運まかせの当たりはずれは、見えないものとして扱う（写しの山札は混ぜ直し、運まかせは平均で考える）。
import {
    ACTIVES, ActiveFx, Battle, Card, CardDef, Foe, PlayerBattle, Rng, activesOf, alive, allDone, atkBonus, beginRound, canMerge, canPay, cardCost, defeated, effDef,
    endRound, endTurn, foeCount, foeHp, foeSt, isAttack, isHealCard, isHurtCard, liveFoes, maxHpIn, mergeInHand, passiveSum, playCard, summonAtk, usePassive,
} from "../../src/core/index";

/** beam＝何通りの続きを残して先読みするか（大きいほど上手）。sloppy＝見積もりのぶれ（人の見落としの代わり） */
export interface Skill { name: string; beam: number; sloppy: number }
export const SKILLS: Record<string, Skill> = {
    mid: { name: "ふつう", beam: 2, sloppy: 4 },
    good: { name: "上手", beam: 8, sloppy: 0 },
    test: { name: "測定用", beam: 4, sloppy: 0 },                               // カード・パッシブを1つずつ比べるとき（速さと正確さの間を取った）
};

export type Act = { t: "card"; i: number; e?: number } | { t: "merge"; a: number; b: number } | { t: "skill"; k: ActiveFx };
const TURN_LIMIT = 80;                                                       // 1つの番に出せる枚数の見張り。これに当たったら「無限に続く」とみなす

const copyFoe = (f: Foe): Foe => ({ ...f, ...(f.bleed ? { bleed: f.bleed.map(x => ({ ...x })) } : {}) });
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
/** 戦いの見積もりに使う数（デッキから、おおよそ1番で出せるダメージなど） */
export interface Ctx { dpt: number; w: number; inc: number; hits: number; atkShare: number; gam: number; heal: number; hurt: number; rev: number; onces: number; healSum: number; revPerOnce: number }
export function makeCtx(b: Battle): Ctx
{
    let dpt = 0, hits = 0, atk = 0, all = 0, gam = 0, heal = 0, hurt = 0, rev = 0, onces = 0, healSum = 0, revPerOnce = 0;
    for (const p of alive(b))
    {
        const s = b.st[p] as PlayerBattle, cs = [...s.draw, ...s.disc, ...(s.spent ?? []), ...s.hand], bo = atkBonus(b, p);
        const per: number[] = [];
        for (const c of cs)
        {
            const d = effDef(c), h = d?.xHits ? d.xHits * s.energy : d?.hits ?? 1, rise = (d?.hitsRise ?? 0) * (h - 1) / 2;      // rise＝当たるたびに強くなる分の、1回あたりの平均
            all++;
            if (d?.gamble) gam++;
            if (isHealCard(d)) heal++;
            if (d?.revHeal) rev++;
            healSum = Math.max(healSum, d?.healSum ?? 0); revPerOnce = Math.max(revPerOnce, d?.revPerOnce ?? 0);
            if (d?.once) onces++;                                              // まだ使っていない「1戦1回」のカード（使った物は、どこにも無い）
            if (isHurtCard(d)) hurt++;
            const base = c.a + (d?.blockAtk ?? 0) * BLOCK + (d?.perBuff ?? 0) * ((s.pst?.bufN ?? 0) + 1)      // 守りの数で殴るカードは、いつもの守りで見積もる。勝負どころは、もう1枚バフを出すとみる
                + (d?.perDisc ? d.perDisc.a * Math.floor(7 / d.perDisc.n) : 0) + ((d?.ifHealed ?? 0) + (d?.ifOnceHand ?? 0) + (d?.ifDown ?? 0)) * 0.5 + (d?.perSummon ?? 0) * (b.summons?.length ?? 0) + Math.min(d?.healSum ?? 0, s.pst?.healSum ?? 0);      // 回復の見直しで足した、数えて強くなる攻撃
            if (base > 0) { atk++; hits += d?.xHits ?? h; per.push((base + bo + rise) * h * (d?.gamble ? d.gamble.pct / 100 : 1 + passiveSum(s.pas, "critPct") / 100) / Math.max(1, cardCost(b, p, c))); }
            else if (d?.revHeal) per.push((d.revHeal + (d.revPerOnce ?? 0) * (s.pst?.onceN ?? 0)) / Math.max(1, cardCost(b, p, c)));      // 反転回復も、ダメージの柱（変更前は数えず、ネロの1番のダメージを低く見積もっていた）
        }
        per.sort((x, y) => y - x);
        const top = per.slice(0, Math.max(1, Math.ceil(per.length * 0.6)));
        dpt += top.reduce((n, x) => n + x, 0) / Math.max(1, top.length) * Math.min(3, 5 * per.length / Math.max(1, cs.length) + 0.5);
    }
    let inc = 0;
    for (const i of liveFoes(b)) { const f = foeHp(b, i); inc += f.pat.reduce((n, [d, t]) => n + d * (t === "all" ? alive(b).length : 1), 0) / f.pat.length; }
    dpt = Math.max(6, dpt);
    return { dpt, inc, w: Math.min(1.1, Math.max(0.2, inc * 0.75 / dpt)), hits: atk ? hits / atk : 1, atkShare: all ? atk / all : 0.5, gam: all ? gam / all : 0, heal: all ? heal / all : 0, hurt: all ? hurt / all : 0, rev: all ? rev / all : 0, onces, healSum, revPerOnce };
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
    if (!live.length)                                                         // 守りを残して勝つと回復する力（頑丈）は、勝ったときに数える
    {
        for (const p of up) if ((b.st[p]?.block ?? 0) > 0) v += Math.min(passiveSum(b.st[p]?.pas, "winGuardHeal"), maxHpIn(b, p) - (b.hp[p] ?? 0));
        return WON + v;
    }
    let left = 0, inc = 0, soft = 0, curse = 0;                                          // 残りの敵の体力／1番に来るダメージ／弱体・しびれで減る分
    const rough = Math.max(1, Math.min(8, live.reduce((n, i) => n + foeHp(b, i).hp, 0) / c.dpt + 0.5));
    for (const i of live)
    {
        const f = foeHp(b, i), st = foeSt(b, i), avg = f.pat.reduce((n, [d, t]) => n + d * (t === "all" ? up.length : 1), 0) / f.pat.length, po = st.poison ?? 0;
        let d = 0;
        for (let k = 0; k < Math.min(po, Math.ceil(rough)); k++) d += po - k;
        for (const x of st.bleed ?? []) d += x.dmg * Math.min(x.turns, rough + 0.5);
        left += Math.max(1, f.hp - d * 0.9 - (st.vulnNext ?? 0) * 1.5); inc += avg;
        curse += (st.curse ?? 0) * Math.min(2.5, 5 * c.rev) / live.length;      // 呪いの刻印：1番に出す反転回復の枚数だけ
        soft += Math.min(st.weak ?? 0, rough) * avg * 0.28 + (st.stun ?? 0) * avg * 0.9 + Math.min(Math.max(0, (b.half ?? 0) - 1), rough) * avg * 0.4;
        v -= avg * 0.4;                                                       // 敵の数を1体減らすと、来るダメージが減る
    }
    let more = curse, once = 0, save = 0, last = 0;                                       // 1番ごとのダメージの＋／1回きりのダメージ／1番ごとに防ぐ分
    const n0 = up.length, energy = c.dpt / 3 / n0;                            // エネルギー1で出せるダメージ
    for (const p of up)
    {
        const s = b.st[p] as PlayerBattle, x = s.pwx ?? {}, bo = b.bonus?.[p] ?? { a: 0, g: 0 }, apt = 2.4 * Math.min(1, c.atkShare * 1.6);   // apt＝1番に出す攻撃カードの数
        const luck = Math.min(40, (b.luck?.[p] ?? 0) + (x.luckEach ?? 0) * rough / 2);
        more += bo.a * c.hits * apt + energy * (s.powerEnergy ?? 0) + (x.assist ?? 0) * apt + (x.gAtk ? x.gAtk.a : 0) + (x.counter ?? 0) * 0.8 + (x.rage ? 2 * rough / 2 : 0) + (x.grow ? 2 : 0);
        more += c.dpt * c.gam * luck / 60 / n0 + (x.endAtk ?? 0) / 100 * 5 + (x.healDmg ?? 0) * c.heal * 4 + (x.healEcho ? 8 * c.heal * 4 : 0);
        more += (x.atkDrawN ?? 0) * apt / (x.atkDraw ?? 3) * energy * 0.5 + (x.hurtAoe ?? 0) * 3 * c.hurt * live.length + (x.rampAtk ?? 0) * c.hits * apt * rough / 2;      // 攻めの見直しで足した強化（残影の型・痛みの輪・修羅道）
        v -= (x.rampHurt ?? 0) * rough * 0.9;
        if (s.pwBleed) more += s.pwBleed.dmg * Math.min(s.pwBleed.turns, rough) * apt;
        if (s.splash && live.length > 1) more += s.splash / 100 * c.dpt * 0.7;
        once += energy * (s.nextEnergy ?? 0) + 0.9 * ((s.charge ?? 0) + (x.nextAtk ?? 0) * c.hits) + (x.nextMult ? 12 : 0) + (s.pst?.rage ?? 0) * 0.8 + (s.pst?.nextDraw ?? 0) * energy * 0.5;
        save += bo.g * 0.9 + (x.regen ?? 0) * 0.8 * n0 + (x.summonG ?? 0) * (b.summons?.length ?? 0) * 0.6 + (x.cut ?? 0) * 0.7;
        last += x.last ? 14 : 0;
        // 守りの見直しで足した効果：次の番まで残る守り（城壁）・次の番まで残した手札（軽い足取り）・根を張る
        if (s.pst?.keepG) save += Math.min(inc, Math.max(0, s.block - s.pst.soak)) * 0.8 / rough;
        once += s.hand.length * energy * 0.4; more += (x.blockEnergy ?? 0) * energy * 0.7;
        // 補助の見直しで足した強化：軍旗（全員の攻撃が、毎番増える）・二人三脚・時の砂（使い残しは、番に1つくらい）・毒見役
        more += (x.allyRamp ?? 0) * n0 * c.hits * apt * rough / 2 + (x.echo ?? 0) / 100 * c.dpt * 0.45 / n0 + (x.restCharge ?? 0) * 0.5;
        save += (x.poisonGuard ?? 0) * live.filter(i => foeSt(b, i).poison).length * 0.8;
        // 回復の見直しで足した分：墓標（残りの「1戦1回」を出すたび）・回復した量や「1戦1回」の数で強くなるカードを、まだ持っているとき
        once += (x.onceAoe ?? 0) * live.length * Math.min(c.onces / n0, rough) * 0.7;
        once += (Math.min(c.healSum, s.pst?.healSum ?? 0) + c.revPerOnce * (s.pst?.onceN ?? 0)) * 0.4;
        v += (x.coinEach ?? 0) * rough * 0.25 + (s.pst?.nextBlock ?? 0) * 0.6;
    }
    save += (b.gAll ?? 0) * 0.7 * n0;
    for (const m of b.summons ?? [])
    {
        const k = Math.min(1, m.turns / rough);
        more += k * (summonAtk(b, m) * (m.aoe ? live.length : 1) + (m.poison ?? 0) * 2); save += k * (m.g * n0 * 0.6 + m.h * 0.7);
        once += (m.burst ?? 0) * live.length * (m.turns <= rough ? 0.8 : 0.3);
    }
    const turns = Math.max(0.3, (left - once) / (c.dpt + more));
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
    !!(d?.gamble || d?.draw || d?.drawAttack || d?.guardToAttack || d?.drawIfBleed || d?.drawPerBleed || d?.redraw || d?.autoplay || d?.cliff || d?.drawIfBlock || d?.drawIfHit || d?.drawIfTaunt || d?.drawGuard || d?.drawAll || d?.ifStance || d?.drawPerBuff || d?.drawPerEnergy || d?.drawPerStatus || d?.drawPerFollow || d?.drawHeal || d?.drawIfDisc || d?.drawPerSummon || d?.drawIfPoison) || passiveSum(pas, "atkDrawN") > 0 || passiveSum(pas, "hurtDraw") > 0 || passiveSum(pas, "reviveDraw") > 0;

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
    const me = b.st[p] as PlayerBattle, c = me.hand[a.i] as Card, d = effDef(c), crit = isAttack(c) && !d?.gamble ? passiveSum(me.pas, "critPct") / 100 : 0;
    if (!d?.gamble && !crit) return playCard(x, p, a.i, rng, a.e) ? x : null;
    // 運まかせ・ときどき2倍になる攻撃：当たり・はずれの両方を試し、数字は平均、ほかは起きやすいほうを使う
    const y = copyBattle(b), pc = d?.gamble ? chanceOf(b, p, d) : crit;
    if (!playCard(x, p, a.i, new FixedRng(0, rng.int(1e9)), a.e)) return null;
    playCard(y, p, a.i, new FixedRng(99, rng.int(1e9)), a.e);
    if (pc >= 0.99) return x;
    const [m, o, q] = pc >= 0.5 ? [x, y, pc] : [y, x, 1 - pc];
    const mix = (u: number, w: number): number => u * q + w * (1 - q);
    for (let i = 0; i < foeCount(m); i++) foeHp(m, i).hp = Math.round(mix(foeHp(m, i).hp, foeHp(o, i).hp));
    for (const r of m.ps) { m.hp[r] = Math.max(0, Math.round(mix(m.hp[r] ?? 0, o.hp[r] ?? 0))); const s = m.st[r] as PlayerBattle, z = o.st[r] as PlayerBattle; s.block = Math.round(mix(s.block, z.block)); s.energy = Math.floor(mix(s.energy, z.energy)); }
    return m;
}

function optionsOf(b: Battle, p: number): Act[]
{
    const s = b.st[p] as PlayerBattle, out: Act[] = [], seen = new Set<string>(), live = liveFoes(b);
    if (s.done || !alive(b).includes(p)) return out;
    s.hand.forEach((c, i) =>
    {
        const k = (c.id ?? "") + "/" + c.a + "/" + c.g + "/" + c.n;
        if (seen.has(k) || !canPay(b, p, c)) return;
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
    for (const { k } of activesOf(s.pas)) if (ACTIVES.includes(k) && !s.pst?.used.includes(k) && !s.pst?.arm.includes(k)) out.push({ t: "skill", k });
    return out;
}

/** 手札とエネルギーが残っている分の、伸びしろ（先読みの途中の順位づけだけに使う） */
function potential(b: Battle, p: number, c: Ctx): number
{
    const s = b.st[p] as PlayerBattle;
    let need = 0;
    for (const x of s.hand) need += Math.max(0.3, cardCost(b, p, x));
    const per = c.w * c.dpt / 3 / Math.max(1, alive(b).length);
    return per * 0.9 * Math.min(s.energy + (s.free ? 6 : 0), need) + per * 0.1 * Math.min(8, s.hand.length);
}
const signature = (b: Battle, p: number): string =>
{
    const s = b.st[p] as PlayerBattle;
    return [liveFoes(b).map(i => foeHp(b, i).hp).join("/"), s.energy, s.block, s.pst?.last ?? "", s.charge ?? 0, s.pwx?.nextAtk ?? 0, s.pst?.guardPct ?? "", s.pst?.skillLess ?? "", s.pst?.buffLess ?? "", s.pst?.buf ?? 0, s.pst?.skl ?? 0, s.pst?.hitPoison ?? 0, s.pst?.atkGuard ?? 0, s.pst?.folDraw ?? 0, s.pst?.healDraw ?? 0, s.pst?.healG ?? 0, s.pst?.healFree ?? 0, s.pst?.onceLess ?? 0, s.pst?.healSum ?? 0, s.pst?.onceN ?? 0, s.disc.length, liveFoes(b).map(i => foeSt(b, i).poison ?? 0).join("/"), liveFoes(b).map(i => foeSt(b, i).curse ?? 0).join("/"), b.hp[p], b.bonus?.[p]?.a ?? 0, b.bonus?.[p]?.g ?? 0, (b.summons ?? []).map(m => m.name + m.a + "." + m.turns).join("/"), b.taunt ?? "", s.hand.map(c => (c.id ?? "") + c.a + "." + c.g).sort().join()].join("|");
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
            const n = playTurn(() => b, p, k, c, brain, a => (a.t === "card" ? playCard(b, p, a.i, rng, a.e) : a.t === "merge" ? mergeInHand(b, p, a.a, a.b) : usePassive(b, p, a.k, rng)));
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
    const foe = Array.from({ length: foeCount(b) }, (_, i) => Math.max(0, foeHp(b, i).hp)).reduce((n, x) => n + x, 0) / full;
    return { win: defeated(b), hp: b.ps.map(p => Math.max(0, b.hp[p] ?? 0)), foe, turns: turns + 1, maxPlays, loop };
}
