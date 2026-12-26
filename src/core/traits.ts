// 敵の強み（1体に1つ。data/enemies.json の trait）の効き目。
// 戦いの流れは battle.ts にあり、その決まった所から、ここの関数を呼ぶ：
//   番の始まり（foesBegin・foesDealt）／カードを出したとき（noteCard）／守りを積んだとき（noteGuard）／敵の体力が減るとき（hurtFoe）／敵の行動（actsOf・foeWakes・beforeHit・afterAct・afterTurn）
// 強みの無い敵（2階・3階の敵、floors.json の仮の敵）は、どの関数も、強みを足す前と同じ結果になる。
import type { Battle, Foe, PlayerBattle, Target } from "./battle";
import { Card, junkCard, roundHalfUp } from "./cards";
import { ActDo, FoeDef, Trait, foeDef } from "./enemies";
import { alive, allFoes, defeated, foeHp, foeSt, liveFoes, loseHp } from "./field";
import type { Rng } from "./rng";
import { Skill, SkillFx, skillById, weaken } from "./skills";

/** 強みの、いまの状態（番をまたいで覚えておく数。無い項目は 0 と同じ）。ただのデータなので、そのまま保存・通信できる */
export interface FoeState
{
    on?: boolean;       // はじめの用意が済んだか
    born?: number;      // 何番目の番に現れたか（はじめからいる敵は 1）
    minion?: boolean;   // ボスから落ちた敵（ボスが倒れると、いっしょに倒れる）
    hits?: number;      // この番、攻撃が当たった回数
    took?: number;      // この番、減った体力
    top?: number;       // この番に受けた、いちばん大きい一撃
    prev?: number;      // 前の番に受けた、いちばん大きい一撃
    did?: number;       // 前の番に出したダメージ（回数も入れた合計）
    keep?: number;      // 守りを、あと何回残すか（ふつうは、自分の行動の前に消える）
    sleep?: number;     // 眠っている残りの番
    stir?: number;      // 起きた番（その番は、まだ動けない）
    dodge?: number;     // この番、あと何回かわすか
    fire?: number;      // ともっている火の数
    beat?: number;      // 火を消すための、当たった回数
    wall?: number;      // 火を消すための、積んだ守り
    lock?: number;      // 錠：攻撃→守り→攻撃の、何番目まで来たか（3で外れる）
    hold?: number;      // つかんでいる：あと何ダメージで放すか
    who?: number;       // つかんでいる人
    key?: boolean;      // 次に配られた手札の1枚に、鍵をかける
    smoke?: number;     // 敵みんなの行動がかくれる番
    twice?: number;     // 2回行動する番
    calm?: number;      // 大技にしない番（ほかの敵の大技と重なるため）
    cards?: number;     // 鐘：出したカードの数
    ring?: boolean;     // 鐘が鳴る番か
    half?: boolean;     // ボス：体力が半分になったときのことが、もう起きた
    back?: number;      // 倒れている：あと何番でもどるか
}
/** 食べられたカード（だれの、どのカードか） */
export interface Eaten { p: number; c: Card }
/** 強みが起こしたこと（直前の操作の分だけ。画面で知らせるため）。i＝敵、p＝人、n＝数、lost＝はじけたときに、人が実際に失った体力（守りで減った分を引いた数。何人もいれば、いちばん大きい数） */
export interface News { k: NewsKind; i: number; p?: number; n?: number; lost?: number }
export type NewsKind = "dodge" | "bite" | "wake" | "split" | "join" | "open" | "shell" | "burst" | "free" | "grab" | "out" | "eat" | "back" | "junk" | "key" | "light" | "ring" | "mend" | "melt" | "sweep" | "heal" | "return" | "drop" | "half" | "floor" | "smoke" | "cap";
/** 何によるダメージか。card＝カードと追撃、pet＝召喚獣、back＝反撃など、end＝番の終わりの効果、item＝アイテム、dot＝出血・毒、boom＝敵の破裂、self＝自分で減る分 */
export type HurtBy = "card" | "pet" | "back" | "end" | "item" | "dot" | "boom" | "self";

/** 敵の行動1つ分（強みと状態を入れたあと）。n＝当てる回数、g＝行動のあとに付く守り、big＝その敵だけの動きを見せる行動か、rest＝何もしない番 */
export interface FoeAct { name: string; dmg: number; n: number; target: Target; g: number; fx?: SkillFx; big: boolean; do?: ActDo; rest?: boolean; stun?: boolean }

export const traitOf = (f: Foe): Trait | undefined => foeDef(f.id)?.trait;
const stateOf = (f: Foe): FoeState => (f.t = f.t ?? {});
const say = (b: Battle, x: News): void => { (b.news = b.news ?? []).push(x); };
/** 群れや、長引いた階で変わる強さ（％）を、強みのダメージにもかける。もとが1以上なら、1は残す */
const scaled = (f: Foe, n: number): number => (n > 0 ? Math.max(1, roundHalfUp(n * (f.pw ?? 100) / 100)) : 0);
const share = (n: number, percent: number): number => roundHalfUp(n * percent / 100);
/** 体力の上限を n つに分けた、1つ分（ねずみ1匹の体力、とけて減る量） */
const part = (f: Foe, n: number): number => Math.max(1, Math.ceil(f.max / Math.max(1, n)));
/** もとの体力（data の max）と比べた、いまの体力の上限の割合で、回復の量などを増やす */
const byHp = (f: Foe, d: FoeDef, n: number): number => Math.max(1, roundHalfUp(n * f.max / d.max));
/** ねずみなどの、残りの数 */
const heads = (f: Foe, tr: Trait): number => Math.max(0, Math.ceil(f.hp / part(f, tr.n ?? 1)));
/** 数で押す敵の、残りの数（ほかの敵は 1）。絵の数を合わせるため */
export const headsOf = (f: Foe): number => { const tr = traitOf(f); return tr?.k === "swarm" ? heads(f, tr) : 1; };
/** 現れてから、何番たったか（現れた番は 0） */
const age = (b: Battle, f: Foe): number => Math.max(0, b.turn - (f.t?.born ?? 1));

// ---- 狙い ----

/** 後ろの敵をねらえなくする敵（かみしめ扉）。いなければ undefined */
export const wallOf = (b: Battle): number | undefined => liveFoes(b).find(i => traitOf(foeHp(b, i))?.k === "wall");
/** 狙う敵：通せんぼする敵がいればその敵、指定があって生きていればその敵、でなければ生きている最初の敵 */
export const pickFoe = (b: Battle, e?: number): number => wallOf(b) ?? (e !== undefined && e >= 0 && e < 1 + (b.mobs?.length ?? 0) && foeHp(b, e).hp > 0 ? e : (liveFoes(b)[0] ?? 0));

// ---- 敵の行動 ----

/** 敵 i が、いま行動の並び pat の何番目にいるか（0から） */
export function stepOf(b: Battle, i: number): number
{
    const f = foeHp(b, i), n = f.pat.length;
    return (((b.turn - 1 - (f.late ?? 0)) % n) + n) % n;     // 1番目の番から延ばすと負になるので、並びの最後へ回す
}

const REST: FoeAct = { name: "", dmg: 0, n: 1, target: "self", g: 0, big: false, rest: true };
const total = (a: FoeAct): number => a.dmg * a.n;

/** 並び pat の、いまの番の行動（強みを入れる前） */
function plainAct(b: Battle, i: number, step: number): FoeAct
{
    const f = foeHp(b, i), d = foeDef(f.id), sk = skillById(f.id), row = f.pat[step], x = d?.pat[step]?.[2], big = !!sk && sk.at - 1 === step;
    const fx = big ? sk.fx ?? x?.fx : x?.fx;
    return { name: (big ? sk.name : x?.name) ?? "", dmg: row?.[0] ?? 0, n: x?.n ?? 1, target: row?.[1] ?? "self", g: x?.g ?? 0, big, ...(fx ? { fx } : {}), ...(x?.do ? { do: x.do } : {}) };
}

/** お触れが、いま守れているか（戦える人みんなが守っていること） */
export function orderKept(b: Battle, tr: Trait): boolean
{
    const o = orderNow(b, tr);
    return !o || alive(b).every(p =>
    {
        const s = b.st[p] as PlayerBattle;
        return o.k === "atk" ? (s.pst?.atk ?? 0) <= o.n : o.k === "guard" ? s.block >= o.n : s.energy >= o.n;
    });
}
export const orderNow = (b: Battle, tr: Trait): { k: "atk" | "guard" | "energy"; n: number; text: string } | undefined => tr.list?.[(Math.max(1, b.turn) - 1) % Math.max(1, tr.list.length)];

/** 2つの体のボスの、もう片方（いなければ undefined） */
const partnerOf = (b: Battle, i: number): Foe | undefined => allFoes(b).filter(k => k !== i).map(k => foeHp(b, k)).find(f => { const k = traitOf(f)?.k; return k === "duo" || k === "head"; });

/** 強みで変わる行動（だんだん強くなる、眠っている、火の数だけ当てる など） */
function traitActs(b: Battle, i: number, one: FoeAct, tr: Trait, sk: Skill | null): FoeAct[]
{
    const f = foeHp(b, i), t: FoeState = f.t ?? {};
    if (t.minion && t.born === b.turn) return [{ ...REST, name: "落ちてきた" }];                                  // ボスから落ちた番は、まだ動けない（いきなり殴られないように）
    /** 強さが変わる行動：合計が skill の min 以上のときだけ、大技（名前も変わる） */
    const main = (a: FoeAct): FoeAct[] => { const big = total(a) >= scaled(f, sk?.min ?? 0); return [{ ...a, big, name: big ? a.name : rowName(b, i) }]; };
    switch (tr.k)
    {
        case "sleep":
            if ((t.sleep ?? tr.turns ?? 0) > 0) return [{ ...REST, name: tr.restName ?? "" }];
            return t.stir === b.turn ? [{ ...REST, name: tr.stirName ?? "" }] : [one];
        case "crumble":
        {
            const more = tr.more ?? [], now = more.filter(x => f.hp * x.den <= f.max * x.num).at(-1);
            return [now ? { ...one, name: now.name, dmg: scaled(f, now.dmg), n: now.n, big: now === more.at(-1) } : { ...one, name: rowName(b, i), big: false }];
        }
        case "melt": case "grow": return main({ ...one, dmg: one.dmg + scaled(f, (tr.up ?? 0) * age(b, f)) });
        case "flames": return (t.fire ?? tr.n ?? 0) > 0 ? main({ ...one, n: t.fire ?? tr.n ?? 0 }) : [{ ...REST, name: tr.restName ?? "" }];
        case "mirror":
        {
            // はじめの番は、まだ何も受けていないので、見ているだけ。次からは、弱い一撃しか受けていなくても、tr.dmg だけは返す（0 にすると、攻撃しなければ安全に居座れて、体力を回復し放題になる）
            const back = age(b, f) > 0 ? Math.min(one.dmg, Math.max(scaled(f, tr.dmg ?? 0), t.prev ?? 0)) : 0;
            return back > 0 ? main({ ...one, dmg: back }) : [{ ...REST, name: tr.restName ?? "" }];
        }
        case "swarm": return main({ ...one, n: Math.max(1, heads(f, tr)) });
        case "bell": return t.ring ? [{ ...one, name: sk?.name ?? "", dmg: scaled(f, tr.dmg ?? 0), big: true }] : [{ ...one, name: rowName(b, i), big: false }];
        case "order":
        {
            const kept = orderKept(b, tr);
            return [{ ...one, name: kept ? tr.restName ?? "" : sk?.name ?? "", dmg: scaled(f, (kept ? tr.ok : tr.ng) ?? 0), big: !kept }];
        }
        case "jaw": return one.do === "crush" ? [{ ...one, dmg: one.dmg + scaled(f, (tr.n ?? 0) * (f.ate?.length ?? 0)) }] : [one];
        case "duo":
        {
            const head = partnerOf(b, i);
            if (tr.alone && (!head || head.hp <= 0)) return [{ ...one, name: tr.alone.name, dmg: scaled(f, tr.alone.dmg), target: "one", big: false }];      // 命令が無いので、やみくもに振る
            if (!t.half) return [one];
            return [one, ...f.pat.flatMap((_, k) => (k === stepOf(b, i) ? [] : [plainAct(b, i, k)]))];                                                     // 半分になると、命令が2つ同時に出る
        }
        case "fires":
        {
            const n = t.fire ?? 0, big = tr.big;
            if (big && n >= (tr.n ?? 4)) return [{ ...one, name: big.name, dmg: scaled(f, big.dmg), target: "all", big: true, ...(big.fx ? { fx: big.fx } : {}) }];
            return [{ ...one, dmg: one.dmg + scaled(f, (one.target === "all" ? tr.upAll ?? 0 : tr.up ?? 0) * n), big: false }];
        }
        default: return [one];
    }
}

/** その敵の、いまの番の、ふつうの行動の名前（大技の名前ではないほう） */
const rowName = (b: Battle, i: number): string => foeDef(foeHp(b, i).id)?.pat[stepOf(b, i)]?.[2]?.name ?? "攻撃";
/** ともされた敵の、2つ目の行動：大技のほかで、いちばん強い攻撃。無ければ、同じことをもう1回（大技が、同じ番に2回出ないように） */
function encore(b: Battle, i: number, list: FoeAct[]): FoeAct[]
{
    const { id, pat } = foeHp(b, i), big = (skillById(id)?.at ?? 0) - 1, hit = (k: number): number => pat[k]?.[0] ?? 0, other = pat.map((_, k) => k).filter(k => k !== big && hit(k) > 0);
    return other.length ? [plainAct(b, i, other.reduce((m, k) => (hit(k) > hit(m) ? k : m)))] : list.map(a => ({ ...a, big: false, name: a.big ? rowName(b, i) : a.name }));
}

/** ほかの敵の攻撃に足される数（つりランタンの灯り） */
const lampOf = (b: Battle, i: number): number => liveFoes(b).reduce((n, k) => { const f = foeHp(b, k), tr = traitOf(f); return k !== i && tr?.k === "lamp" ? n + scaled(f, tr.up ?? 0) : n; }, 0);

/** 敵 i の、この番の行動。ふつうは1つ。2回行動する番や、命令が2つの番は、2つ並ぶ。しびれている番は、何もしない1つだけ */
export function actsOf(b: Battle, i: number): FoeAct[]
{
    const f = foeHp(b, i), st = foeSt(b, i), tr = traitOf(f), sk = skillById(f.id), one = plainAct(b, i, stepOf(b, i));
    if ((st.stun ?? 0) > 0) return [{ ...REST, target: one.target, stun: true }];       // 麻痺＝動けない
    const list = tr ? traitActs(b, i, one, tr, sk) : [{ ...one, big: one.big && one.dmg > 0 }];
    const lamp = lampOf(b, i), weak = (st.weak ?? 0) > 0, calm = f.t?.calm === b.turn;
    return (f.t?.twice === b.turn ? list.concat(encore(b, i, list)) : list).map(a =>
    {
        const d = a.dmg > 0 && lamp > 0 ? a.dmg + Math.max(1, roundHalfUp(lamp / a.n)) : a.dmg;          // 灯りの分は、何回も当てる攻撃では、分けて足す（1回ごとに全部足すと、強くなりすぎる）
        return { ...a, dmg: weak ? weaken(d) : d, ...(calm && a.big ? { big: false, name: rowName(b, i) } : {}) };      // 弱体＝弱まる
    });
}

/** だれをねらう行動か。「one」は、番ごとに生きている人を順に狙う（敵ごとに1人ずつずらす） */
export function victimsOf(b: Battle, i: number, a: { dmg: number; target: Target }): number[]
{
    const up = alive(b);
    if (up.length === 0) return [];
    if (a.target === "all") return [...up];
    if (a.dmg > 0 && b.taunt !== undefined && up.includes(b.taunt)) return [b.taunt];     // かばう：1人を狙う攻撃は、かばった人が受ける
    return a.target === "self" ? [up[0] as number] : [up[(b.turn - 1 + i) % up.length] as number];
}

/** 敵みんなの次の行動が、けむりで見えない番か */
export const hiddenNow = (b: Battle): boolean => liveFoes(b).some(i => foeHp(b, i).t?.smoke === b.turn);

// ---- 敵の体力が減る ----

const isHit = (how: HurtBy): boolean => how !== "dot" && how !== "boom" && how !== "self";
/** 攻撃1回が、強みと守りで、いくつになるか（状態は変えない）。g＝守りで止まる分 */
function soften(b: Battle, i: number, n: number, how: HurtBy): { x: number; g: number; dodged: boolean }
{
    const f = foeHp(b, i), tr = traitOf(f), t: FoeState = f.t ?? {};
    let x = n;
    if (isHit(how) && tr)
    {
        if ((t.dodge ?? 0) > 0) return { x: 0, g: 0, dodged: true };
        if (tr.k === "lock" && (t.lock ?? 0) < 3) x = share(x, tr.pct ?? 100);
        if (tr.k === "perch") x = share(x, stepOf(b, i) === 0 ? tr.pct ?? 100 : tr.up ?? 100);
        if (tr.k === "jaw" && plainAct(b, i, stepOf(b, i)).do === "open") x = share(x, tr.pct ?? 100);
        if (tr.k === "swarm") x = Math.min(x, part(f, tr.n ?? 1));
    }
    const g = how === "dot" || how === "self" ? 0 : Math.min(f.block ?? 0, x);
    x -= g;
    if (tr?.k === "cap") x = Math.min(x, Math.max(0, (tr.n ?? 0) - (t.took ?? 0)));
    return { x, g, dodged: false };
}
/** 敵 i に n ダメージを1回当てたら、体力がいくつ減るか（試しに見るだけ） */
export const wouldLose = (b: Battle, i: number, n: number): number => (traitOf(foeHp(b, i)) || foeHp(b, i).block ? soften(b, i, n, "card").x : n);

/** 敵の番ではない時に、敵が人に返すダメージ。守りで減り、これだけでは倒れない（体力は1で止まる。出血や毒と同じ） */
const nip = (b: Battle, p: number, n: number): number => loseHp(b, p, Math.max(0, n - (b.st[p]?.block ?? 0)));

/**
 * 敵の体力を減らす、ただ1つの入口。how＝何によるダメージか、p＝カードを出した人。返すのは、実際に減った量。
 * 強みも守りも無い敵と、もう倒れている敵は、そのまま引く（倒したあとの余りを数えるカードがあるので、0 で止めない）
 */
export function hurtFoe(b: Battle, i: number, n: number, how: HurtBy, p?: number): number
{
    const f = foeHp(b, i), tr = traitOf(f);
    if (f.hp <= 0 || n <= 0 || (!tr && !f.block && !f.ate && !f.t)) { f.hp -= n; return n; }
    const t = stateOf(f), { x, g, dodged } = soften(b, i, n, how);
    if (dodged) { t.dodge = (t.dodge ?? 0) - 1; say(b, { k: "dodge", i }); return 0; }
    if (tr?.k === "cap" && x < n - g) say(b, { k: "cap", i });
    if (g) f.block = (f.block ?? 0) - g;
    f.hp -= x;
    t.took = (t.took ?? 0) + x;
    if (isHit(how)) { t.hits = (t.hits ?? 0) + 1; t.top = Math.max(t.top ?? 0, x); }
    if (f.hp <= 0) die(b, i); else if (tr) react(b, i, x, how, tr, p);
    return x;
}

/** ダメージを受けた（まだ生きている）敵の強み */
function react(b: Battle, i: number, x: number, how: HurtBy, tr: Trait, p?: number): void
{
    const f = foeHp(b, i), t = stateOf(f), hit = isHit(how);
    if (hit && tr.k === "bite" && how === "card" && p !== undefined && plainAct(b, i, stepOf(b, i)).do === "open") say(b, { k: "bite", i, p, n: nip(b, p, scaled(f, tr.dmg ?? 0)) });
    if (hit && tr.k === "sleep" && (t.sleep ?? 0) > 0 && (t.hits ?? 0) >= (tr.hits ?? 1)) { t.sleep = 0; t.stir = b.turn; say(b, { k: "wake", i }); }
    if (hit && tr.k === "flames" && (t.fire ?? 0) > 0) { t.fire = (t.fire as number) - 1; say(b, { k: "out", i }); }
    if (hit && tr.k === "shell" && x >= (tr.min ?? 0)) { f.block = Math.max(f.block ?? 0, tr.g ?? 0); t.keep = 1; say(b, { k: "shell", i }); }       // こもった殻は、次の番の終わりまで残る
    if (tr.k === "split" && f.hp * 100 <= f.max * (tr.pct ?? 0)) split(b, i, tr);
    if ((t.hold ?? 0) > 0 && (tr.k !== "jaw" || p === undefined || p !== t.who || alive(b).length <= 1))                 // ボスの舌は、仲間が助ける（1人のときは、自分で振りほどく）
    {
        t.hold = Math.max(0, (t.hold as number) - x);
        if (!t.hold) { say(b, { k: "free", i, ...(t.who === undefined ? {} : { p: t.who }) }); delete t.who; }
    }
    if (tr.k === "fires" && hit) { t.beat = (t.beat ?? 0) + 1; douse(b, i, tr, t); }
    if (!t.half && (tr.k === "jaw" || tr.k === "fires") && f.hp * 2 <= f.max) { t.half = true; say(b, { k: "half", i }); if (tr.k === "jaw") toothFall(b, i, tr, t); }
    if (tr.k === "duo" || tr.k === "head") halfPair(b);
}

/** 2つの体のボス：合わせた体力が半分になったら、命令が2つ同時に出るようになる */
function halfPair(b: Battle): void
{
    const all = allFoes(b).filter(k => { const x = traitOf(foeHp(b, k))?.k; return x === "duo" || x === "head"; }), body = all.find(k => traitOf(foeHp(b, k))?.k === "duo");
    if (body === undefined) return;
    const t = stateOf(foeHp(b, body)), hp = all.reduce((n, k) => n + Math.max(0, foeHp(b, k).hp), 0), max = all.reduce((n, k) => n + foeHp(b, k).max, 0);
    if (!t.half && hp * 2 <= max) { t.half = true; say(b, { k: "half", i: body }); }
}

/** 火の巨像：当たった回数か、積んだ守りが決まった量になるたびに、火が1つ消える */
function douse(b: Battle, i: number, tr: Trait, t: FoeState): void
{
    const n = Math.max(1, Math.min(4, b.ps.length)) - 1, hits = tr.hitsBy?.[n] ?? 99, wall = tr.guardBy?.[n] ?? 999;
    while ((t.fire ?? 0) > 0 && ((t.beat ?? 0) >= hits || (t.wall ?? 0) >= wall))
    {
        if ((t.beat ?? 0) >= hits) t.beat = (t.beat as number) - hits; else t.wall = (t.wall as number) - wall;
        t.fire = (t.fire as number) - 1;
        say(b, { k: "out", i });
    }
}

/** もとの敵から生まれた敵を作る。体力と、攻撃の強さ（％）は、呼ぶ側が決める */
function bornFoe(id: string, hp: number, pw: number, target: Target, late = 0): Foe
{
    const d = foeDef(id) as FoeDef, one = { max: hp, hp, pw } as Foe;
    return { id, name: d.name, max: hp, hp, pat: d.pat.map(x => [scaled(one, x[0]), target] as [number, Target]), ...(pw === 100 ? {} : { pw }), ...(late ? { late } : {}) };
}

/** こけ玉：半分になったら、残った体力の2体に分かれる。1体目は、毒や出血をそのまま持つ */
function split(b: Battle, i: number, tr: Trait): void
{
    const f = foeHp(b, i);
    if (!tr.to) return;
    const a = bornFoe(tr.to, f.hp, f.pw ?? 100, f.pat[0]?.[1] ?? "self", f.late ?? 0), c = bornFoe(tr.to, f.hp, f.pw ?? 100, f.pat[0]?.[1] ?? "self", f.late ?? 0), base = a.name;
    a.name = base + "Ａ"; c.name = base + "Ｂ";
    delete f.block; delete f.late; delete f.lateAt;
    Object.assign(f, a, { t: { on: true, born: 1 } });
    c.t = { on: true, born: 1 };
    b.mobs = [...(b.mobs ?? []), c];
    say(b, { k: "split", i });
}

/** 大あご：半分になったら、抜けた歯が2体落ち、舌が1人をつかむ */
function toothFall(b: Battle, i: number, tr: Trait, t: FoeState): void
{
    const f = foeHp(b, i), d = foeDef(f.id), up = alive(b), to = tr.to ? foeDef(tr.to) : undefined;
    if (d && to)
    {
        const hp = Math.max(1, roundHalfUp(to.max * f.max * (tr.toPct ?? 100) / (d.max * 100)));
        b.mobs = [...(b.mobs ?? []), ...["Ａ", "Ｂ"].map((s): Foe => { const x = bornFoe(to.id, hp, tr.toHit ?? 100, "one", b.turn); return { ...x, name: x.name + s, t: { on: true, born: b.turn, minion: true } }; })];
        say(b, { k: "drop", i });
    }
    if (up.length && tr.hits) hold(b, i, t, up.reduce((m, q) => ((b.hp[q] ?? 0) > (b.hp[m] ?? 0) ? q : m), up[0] as number), tr.hits);
}
function hold(b: Battle, i: number, t: FoeState, p: number, n: number): void { t.hold = n; t.who = p; say(b, { k: "grab", i, p, n }); }

/** 食べられていたカードを、持ち主の捨て札へもどす */
function giveBack(b: Battle, i: number): void
{
    const f = foeHp(b, i);
    if (!f.ate?.length) return;
    for (const { p, c } of f.ate) { const s = b.st[p]; if (s) s.disc = s.disc.concat({ ...c }); }
    say(b, { k: "back", i, n: f.ate.length });
    delete f.ate;
}

/** 倒れたとき */
function die(b: Battle, i: number): void
{
    const f = foeHp(b, i), tr = traitOf(f), t = stateOf(f);
    giveBack(b, i);
    delete f.block; delete t.hold; delete t.who;
    if (!tr) return;
    if (tr.k === "burst")
    {
        const n = scaled(f, tr.dmg ?? 0);
        const x: News = { k: "burst", i, n, lost: 0 };
        say(b, x);
        for (const p of alive(b)) x.lost = Math.max(x.lost ?? 0, nip(b, p, n));
        for (const k of liveFoes(b)) if (foeHp(b, k).hp > 0) hurtFoe(b, k, n, "boom");
    }
    if (tr.k === "jaw") for (const k of liveFoes(b)) { const x = foeHp(b, k); if (x.t?.minion) x.hp = 0; }           // 歯は、大あごといっしょに崩れる
    if ((tr.k === "duo" || tr.k === "head") && !defeated(b)) t.back = (b.ps.length <= 1 ? tr.backSolo : tr.back) ?? 0;
    if (tr.k === "duo" || tr.k === "head") halfPair(b);
}

// ---- 番の始まり ----

/** 番の始まり（手札が配られる前、大技をずらす前）：この番の数え直し、火がともる、合体する、もどってくる */
export function foesBegin(b: Battle): void
{
    for (const i of allFoes(b))
    {
        const f = foeHp(b, i), tr = traitOf(f);
        if (!tr) continue;
        const t = stateOf(f);
        if (f.hp <= 0)
        {
            if (!t.back || defeated(b)) continue;
            if (--t.back > 0) continue;
            f.hp = Math.max(1, share(f.max, tr.pct ?? 50)); delete t.back;
            say(b, { k: "return", i });
        }
        const fresh = !t.on;
        if (fresh)
        {
            t.on = true; t.born = t.born ?? Math.max(1, b.turn);
            if (tr.k === "sleep") t.sleep = tr.turns ?? 0;
            if (tr.k === "flames") t.fire = tr.n ?? 0;
        }
        else if (tr.k === "flames") t.fire = Math.min(tr.n ?? 0, (t.fire ?? 0) + (tr.back ?? 0));
        if (tr.k === "fires") { t.fire = Math.min(tr.n ?? 0, (t.fire ?? 0) + 1); t.beat = 0; t.wall = 0; }
        // かわしただけで、1回も当たらずに番が終わったら、つかれて、次はかわせない（当たると、またかわせるようになる）。
        // 毎番かわすと、攻撃カードを1枚に合成しきった人は、いつまでも倒せない（2026-12-26 試し遊びで見つけた行き止まり）
        if (tr.k === "dodge") t.dodge = fresh || (t.dodge ?? 0) > 0 || (t.hits ?? 0) > 0 ? tr.n ?? 0 : 0;
        if (tr.k === "lock" && (t.lock ?? 0) < 3) t.lock = 0;                                    // 1つの番のうちに、順番どおりに出さないと外れない
        t.prev = t.top ?? 0; t.top = 0; t.hits = 0; t.took = 0;
    }
    joinFoes(b);
}

/** 歯ころ：2体いると、決まった番の始まりに、くっついて1体になる（体力も攻撃も、2体を足した数） */
function joinFoes(b: Battle): void
{
    const ready = liveFoes(b).filter(i => { const f = foeHp(b, i), tr = traitOf(f); return tr?.k === "join" && age(b, f) >= (tr.at ?? 0) - 1; });
    const [i, k] = ready;
    if (i === undefined || k === undefined) return;
    const f = foeHp(b, i), o = foeHp(b, k), to = foeDef(traitOf(f)?.to), a = foeSt(b, i), c = foeSt(b, k);
    if (!to) return;
    f.id = to.id; f.name = to.name; f.max += o.max; f.hp += o.hp;
    f.pat = f.pat.map(([d, t], x) => [d + (o.pat[x]?.[0] ?? 0), t] as [number, Target]);
    if (o.block) f.block = (f.block ?? 0) + o.block;
    if (c.bleed?.length) a.bleed = (a.bleed ?? []).concat(c.bleed);
    if (c.poison) a.poison = (a.poison ?? 0) + c.poison;
    if (c.weak) a.weak = Math.max(a.weak ?? 0, c.weak);
    if (c.stun) a.stun = Math.max(a.stun ?? 0, c.stun);
    if (c.vuln) a.vuln = (a.vuln ?? 0) + c.vuln;
    delete c.bleed; delete c.poison; delete c.weak; delete c.stun; delete c.vuln; delete c.vulnNext;
    o.hp = 0; o.gone = true;
    say(b, { k: "join", i });
}

/** 手札が配られたあと：鍵番が、いちばん数字の大きいカード1枚に鍵をかける */
export function foesDealt(b: Battle): void
{
    for (const i of liveFoes(b))
    {
        const f = foeHp(b, i);
        if (traitOf(f)?.k !== "padlock" || !f.t?.key) continue;
        delete f.t.key;
        for (const p of alive(b))
        {
            const s = b.st[p] as PlayerBattle, best = s.hand.reduce((m, c, k) => (c.lock || Math.max(c.a, c.g) <= 0 || (m >= 0 && Math.max(c.a, c.g) <= Math.max((s.hand[m] as Card).a, (s.hand[m] as Card).g)) ? m : k), -1);
            if (best < 0) continue;
            s.hand[best] = { ...(s.hand[best] as Card), lock: true };      // カードの写しを置きかえる（先読みの写しと、カードを共有していることがあるので、書き換えない）
            say(b, { k: "key", i, p });
        }
    }
}

/** つかまれていて減る、その人のエネルギー */
export const grabCost = (b: Battle, p: number): number => liveFoes(b).filter(i => { const t = foeHp(b, i).t; return (t?.hold ?? 0) > 0 && t?.who === p; }).length;

// ---- 人の番のあいだ ----

/** カードを出したとき（効果の前）：錠の順番、鐘の枚数、燃える床 */
export function noteCard(b: Battle, p: number, c: Card): void
{
    for (const i of liveFoes(b))
    {
        const f = foeHp(b, i), tr = traitOf(f);
        if (!tr) continue;
        const t = stateOf(f);
        if (tr.k === "lock" && (t.lock ?? 0) < 3)
        {
            const now = t.lock ?? 0;
            if (now === 1 ? c.g > 0 : c.a > 0) t.lock = now + 1;                                // 攻撃 → 守り → 攻撃
            if (t.lock === 3) say(b, { k: "open", i });
        }
        if (tr.k === "bell") { t.cards = (t.cards ?? 0) + 1; if (t.cards >= (tr.n ?? 1)) { t.cards -= tr.n ?? 1; t.ring = true; say(b, { k: "ring", i }); } }
        if (tr.k === "fires" && t.half) { const n = loseHp(b, p, 1); if (n) say(b, { k: "floor", i, p, n }); }
    }
}
/** 守りを積んだとき（人の番のあいだだけ） */
export function noteGuard(b: Battle, n: number): void
{
    for (const i of liveFoes(b)) { const f = foeHp(b, i), tr = traitOf(f); if (tr?.k === "fires" && f.t?.on) { const t = stateOf(f); t.wall = (t.wall ?? 0) + n; douse(b, i, tr, t); } }
}

// ---- 敵の番 ----

/** 敵 i が動く直前：苔が傷をなおし、前の番の守りが消える */
export function foeWakes(b: Battle, i: number): void
{
    const f = foeHp(b, i), tr = traitOf(f);
    if (!tr) { delete f.block; return; }
    const t = stateOf(f);
    if (tr.k === "mend") { const n = Math.min(f.max - f.hp, Math.floor((t.took ?? 0) * (tr.pct ?? 0) / 100)); if (n > 0) { f.hp += n; say(b, { k: "mend", i, n }); } }
    if (tr.k === "stance") return;                                                                 // 解かない構え：守りが消えない
    if (t.keep) { t.keep--; return; }
    delete f.block;
}

/** 当てる直前：はき清める（敵みんなの毒・出血・弱体が消え、人の守りが減る） */
export function beforeHit(b: Battle, i: number, a: FoeAct): void
{
    if (a.do !== "sweep") return;
    const pct = traitOf(foeHp(b, i))?.pct ?? 100;
    for (const k of liveFoes(b)) { const st = foeSt(b, k); delete st.bleed; delete st.poison; delete st.weak; }
    for (const p of alive(b)) { const s = b.st[p] as PlayerBattle; s.block = Math.floor(s.block * pct / 100); }
    say(b, { k: "sweep", i });
}

const plain = (c: Card): Card => { const x = { ...c }; delete x.lock; return x; };
/** 手札の左はしを食べる。食べられたら true。さいごの攻撃カードは食べない（食べられると、もう攻撃できず、倒してカードを取りもどすこともできなくなる） */
function swallow(b: Battle, i: number, p: number): boolean
{
    const s = b.st[p] as PlayerBattle, f = foeHp(b, i), few = s.hand.concat(s.draw, s.disc, s.spent ?? []).filter(c => c.a > 0).length <= 1;
    const at = s.hand.findIndex(c => !isJunk(c) && !(few && c.a > 0)), c = s.hand[at];
    if (!c) return false;
    s.hand = s.hand.filter((_, k) => k !== at);
    f.ate = [...(f.ate ?? []), { p, c: plain(c) }];
    say(b, { k: "eat", i, p });
    return true;
}
const isJunk = (c: Card): boolean => c.id !== undefined && c.id === junkCard().id;

/** 行動のあと（当て終わってから）：守りを固める、カードを食べる、つかむ、ともす など */
export function afterAct(b: Battle, i: number, a: FoeAct, rng?: Rng): void
{
    const f = foeHp(b, i), d = foeDef(f.id), tr = d?.trait, up = alive(b), p = victimsOf(b, i, a)[0];
    if (!d || f.hp <= 0 || a.stun) return;                                                          // しびれている番は、何もしない（鳴るはずの鐘は、次の番へ残る）
    if (a.g > 0) f.block = (f.block ?? 0) + a.g;
    if (!tr) return;
    const t = stateOf(f);
    if (tr.k === "bell") { delete t.ring; return; }
    if (tr.k === "fires" && a.big) { t.fire = 0; return; }
    if (p === undefined) return;
    switch (a.do)
    {
        case "eat": if (swallow(b, i, p)) { const n = Math.min(f.max - f.hp, byHp(f, d, tr.heal ?? 0)); f.hp += n; if (n > 0) say(b, { k: "heal", i, n }); } break;
        case "giggle": { const s = b.st[p] as PlayerBattle, k = rng ? rng.int(s.draw.length + 1) : 0; s.draw = [...s.draw.slice(0, k), junkCard(), ...s.draw.slice(k)]; say(b, { k: "junk", i, p }); break; }
        case "grab": hold(b, i, t, p, tr.n ?? 1); break;
        case "padlock": t.key = true; break;
        case "smoke": t.smoke = b.turn + 1; say(b, { k: "smoke", i }); break;
        case "light":
        {
            const next = (x: number): number => { const { pat, t: o } = foeHp(b, x); return (o?.sleep ?? 0) > 1 ? 0 : pat[(stepOf(b, x) + 1) % pat.length]?.[0] ?? 0; }, mates = liveFoes(b).filter(x => x !== i);
            const k = mates.length ? mates.reduce((m, x) => (next(x) > next(m) ? x : m), mates[0] as number) : i;              // 次の番の攻撃が、いちばん強い敵に。1体だけなら、自分に
            stateOf(foeHp(b, k)).twice = b.turn + 1; say(b, { k: "light", i: k }); break;
        }
        case "suck": for (const q of up) swallow(b, i, q); break;
        case "crush": giveBack(b, i); break;
        default: break;
    }
}

/** 敵 i の番の終わり：とけて減る、眠りがあさくなる */
export function afterTurn(b: Battle, i: number, did: number): void
{
    const f = foeHp(b, i), tr = traitOf(f);
    if (!tr) return;
    const t = stateOf(f);
    t.did = did;
    if (f.hp <= 0) return;
    if (tr.k === "sleep" && (t.sleep ?? 0) > 0) { t.sleep = (t.sleep as number) - 1; if (!t.sleep) say(b, { k: "wake", i }); }
    if (tr.k === "melt" && alive(b).length > 0) { const n = part(f, tr.turns ?? 1); say(b, { k: "melt", i, n }); hurtFoe(b, i, n, "self"); }      // 人がみんな倒れたあとに、とけて勝ちにならないように
}

// ---- 画面に出す ----

/**
 * 強みの、いまの見せ方。name＝名前、count＝名前の横の短い数や文字（無ければ名前だけ）、text＝説明（いまの数を入れたもの）、hot＝いま気をつける時か、goal＝いま、みんなでめざすこと（かがり火の巨像の、火の消し方。1行ずつ）。
 * 敵が並んでいるときは、せまくて count だけを出すことがあるので、count だけでも意味が分かる言葉にする
 */
export interface TraitView { k: string; name: string; text: string; count?: string; hot?: boolean; goal?: string[] }
export function traitView(b: Battle, i: number): TraitView | null
{
    const f = foeHp(b, i), d = foeDef(f.id), tr = d?.trait;
    if (!d || !tr) return null;
    const t: FoeState = f.t ?? {}, now = plainAct(b, i, stepOf(b, i)), num = (n: number | undefined): string => String(n ?? 0), ps = Math.max(1, Math.min(4, b.ps.length)) - 1;
    const word: Record<string, string> = {
        n: num(tr.k === "swarm" ? part(f, tr.n ?? 1) : tr.n), dmg: num(scaled(f, tr.dmg ?? 0)), up: num(tr.k === "perch" ? tr.up : scaled(f, tr.up ?? 0)), g: num(tr.g), min: num(tr.min), turns: num(tr.turns), hits: num(tr.hits), back: num(b.ps.length <= 1 ? tr.backSolo ?? tr.back : tr.back),
        heal: num(byHp(f, d, tr.heal ?? 0)), loss: num(part(f, tr.turns ?? 1)), ok: num(scaled(f, tr.ok ?? 0)), ng: num(scaled(f, tr.ng ?? 0)), max: num(f.pat[0]?.[0]), order: orderNow(b, tr)?.text ?? "", beat: num(tr.hitsBy?.[ps]), wall: num(tr.guardBy?.[ps]), at: num(tr.at),
    };
    const text = tr.text.replace(/\{(\w+)\}/g, (_, k: string) => word[k] ?? ""), v = (count?: string, hot = false): TraitView => ({ k: tr.k, name: tr.name, text, ...(count === undefined ? {} : { count }), ...(hot ? { hot } : {}) });
    switch (tr.k)
    {
        case "join": { const left = (tr.at ?? 0) - 1 - age(b, f), two = liveFoes(b).filter(k => traitOf(foeHp(b, k))?.k === "join").length > 1; return two && left > 0 ? v("あと" + left, left <= 1) : v(); }
        case "bite": return now.do === "open" ? v(num(scaled(f, tr.dmg ?? 0)), true) : v();
        case "sleep": return (t.sleep ?? tr.turns ?? 0) > 0 ? v("あと" + Math.max(1, (tr.hits ?? 0) - (t.hits ?? 0)) + "回で起きる", (tr.hits ?? 0) - (t.hits ?? 0) <= 1) : v();
        case "melt": return v("毎番 －" + part(f, tr.turns ?? 1));
        case "lamp": case "grow": return v("＋" + scaled(f, tr.up ?? 0));
        case "dodge": return v((t.dodge ?? 0) > 0 ? "かわす" : "当たる", (t.dodge ?? 0) > 0);
        case "flames": return v(num(t.fire));
        case "smoke": return v(undefined, hiddenNow(b));
        case "eat": return f.ate?.length ? v(f.ate.length + "枚食べた", true) : v();
        case "lock": return (t.lock ?? 0) >= 3 ? v("外れた") : v((t.lock ?? 0) + "／3");
        case "mirror": return v(num(Math.min(f.pat[0]?.[0] ?? 0, Math.max(scaled(f, tr.dmg ?? 0), t.top ?? 0))));
        case "burst": return v(num(scaled(f, tr.dmg ?? 0)), f.hp * 3 <= f.max);
        case "mend": { const n = Math.floor((t.took ?? 0) * (tr.pct ?? 0) / 100); return n > 0 ? v("＋" + n) : v(); }
        case "swarm": return v(heads(f, tr) + "匹");
        case "perch": return stepOf(b, i) === 0 ? v("ダメージ半分") : v("ダメージ1.5倍", true);
        case "shell": return v(num(tr.min));
        case "cap": return v("あと" + Math.max(0, (tr.n ?? 0) - (t.took ?? 0)), (t.took ?? 0) >= (tr.n ?? 0));
        case "grab": return (t.hold ?? 0) > 0 ? v("あと" + t.hold + "で放す", true) : v();
        case "light": return v(undefined, now.do === "light");
        case "bell": return t.ring ? v("鳴る", true) : v("あと" + Math.max(0, (tr.n ?? 0) - (t.cards ?? 0)) + "枚", (tr.n ?? 0) - (t.cards ?? 0) <= 2);
        case "order": return v(orderNow(b, tr)?.text, !orderKept(b, tr));
        case "jaw": return (t.hold ?? 0) > 0 ? v("あと" + t.hold + "で放す", true) : now.do === "open" ? v("ダメージ1.5倍", true) : v(f.ate?.length ? f.ate.length + "枚飲みこんだ" : undefined);
        case "fires":
        {
            const hits = Math.max(1, (tr.hitsBy?.[ps] ?? 0) - (t.beat ?? 0)), wall = Math.max(1, (tr.guardBy?.[ps] ?? 0) - (t.wall ?? 0));
            return { ...v((t.fire ?? 0) + "／" + (tr.n ?? 0), (t.fire ?? 0) >= (tr.n ?? 0) - 1), ...((t.fire ?? 0) > 0 ? { goal: ["火を1つ消す", "攻撃 あと" + hits + "回", "または", "守り あと" + wall] } : {}) };
        }
        case "duo": case "head": return t.back ? v("あと" + t.back + "番でもどる", true) : v();
        default: return v();
    }
}
