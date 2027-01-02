// 2階（あばらの通路）の敵の強み。戦いの流れからの入口は traits.ts で、そこから、ここの関数を呼ぶ。型と共通の道具は foekit.ts。
// 関数の名前の後ろの 2 は「2階の分」。強みの種類（trait の k）が2階のものでなければ、何もしない（1階と3階の敵の動きは変わらない）
import type { Battle, Foe, PlayerBattle } from "./battle";
import { Card, baseName, isAttack, isStuck } from "./cards";
import { FoeDef, Trait, foeDef } from "./enemies";
import { alive, allFoes, coinNow, foeHp, foeSt, isLow, liveFoes, loseHp } from "./field";
import { FoeAct, FoeState, HurtBy, REST, TraitView, age, bornFoe, byHp, graded, isHit, plain, plainAct, rowName, say, scaled, share, stateOf, stepOf, traitOf, turnInto } from "./foekit";
import type { Rng } from "./rng";
import type { Skill } from "./skills";

// ---- 場を見る ----

const st = (b: Battle, p: number): PlayerBattle => b.st[p] as PlayerBattle;
/** ある強みを持つ、生きている敵の番号 */
const withTrait = (b: Battle, k: Trait["k"]): number[] => liveFoes(b).filter(i => traitOf(foeHp(b, i))?.k === k);
/** ほかの敵から出てきたものを除いて、はじめから1体だけの戦いか */
const lonely = (b: Battle): boolean => allFoes(b).filter(i => !foeHp(b, i).t?.minion).length === 1;
/** この敵から出てきた、生きている敵（小骨・小さなきのこ・骨玉）。出す敵は1つの戦いに1体なので、番号で結ばなくてよい */
const young = (b: Battle): number[] => liveFoes(b).filter(i => foeHp(b, i).t?.minion);

/** じゃんけん：いま見えている手に、勝つ出し方を、もうしたか */
export function beaten(b: Battle, i: number): boolean
{
    const f = foeHp(b, i), x = traitOf(f)?.need?.[stepOf(b, i)], t = f.t ?? {};
    if (!x) return false;
    return x.k === "hits" ? (t.hits ?? 0) >= x.n : x.k === "cards" ? (t.cards ?? 0) >= x.n : alive(b).some(p => st(b, p).block >= x.n);
}
/** 菌糸でつながっている相手の番号（いなければ undefined）。胞子かぶりは、ほかの生きている最初の敵とつながる */
export function mateOf(b: Battle, i: number): number | undefined
{
    const live = liveFoes(b), next = (k: number): number | undefined => live.find(m => m !== k);
    if (traitOf(foeHp(b, i))?.k === "link") return next(i);
    return live.find(k => k !== i && traitOf(foeHp(b, k))?.k === "link" && next(k) === i);
}
/** 骨玉の番号（ころがす敵のほかには、玉しかいない） */
export const orbOf = (b: Battle): number | undefined => allFoes(b).find(i => traitOf(foeHp(b, i))?.k === "orb");
/** 行列が墓に着くまでの歩数。1人のときは長い（かつぎ手を倒す手が足りないため） */
export const roadOf = (b: Battle, tr: Trait): number => Math.max(1, (b.ps.length <= 1 ? tr.turns : tr.n) ?? 1);
/** 指揮者が、この番に求める枚数（戦える人数の分） */
export const goalOf = (b: Battle, tr: Trait): number => (tr.beats?.[(Math.max(1, b.turn) - 1) % Math.max(1, tr.beats.length)] ?? 0) * Math.max(1, alive(b).length);
/** みんなで出した枚数が、いま、ちょうど合っているか */
export const inTune = (b: Battle, i: number): boolean => { const f = foeHp(b, i), tr = traitOf(f); return tr?.k === "beat" && (f.t?.cards ?? 0) === goalOf(b, tr); };
/** おりの中の人（倒れた人は除く） */
export const cagedOf = (b: Battle): number[] => withTrait(b, "cage").flatMap(i => foeHp(b, i).t?.caged ?? []).filter(p => alive(b).includes(p));
export const isCaged = (b: Battle, p: number): boolean => cagedOf(b).includes(p);
/** おりの中で効く守り（％）。おりの敵がいなければ 100 */
export const cagedGuard = (b: Battle, p: number): number => (isCaged(b, p) ? traitOf(foeHp(b, withTrait(b, "cage")[0] as number))?.g ?? 100 : 100);
/** その人から、ぬすまれたままのコイン（まだ戦っている敵と、逃げた敵の分）。財布からは、ぬすまれたときに、もう引いてある */
export const stolenFrom = (b: Battle, p: number): number => allFoes(b).reduce((n, i) => n + (foeHp(b, i).t?.loot?.[p] ?? 0), 0);
/** 逃げた敵しか残らなかった（1体も倒していない）戦いか。ごほうびは出ない */
export const allFled = (b: Battle): boolean => allFoes(b).every(i => { const { t } = foeHp(b, i); return !!t?.fled || !!t?.minion; });

/** そのカードの名前が刻まれていて、この番は使えないか */
export const engraved = (b: Battle, p: number, c: Card): boolean => withTrait(b, "engrave").some(i => { const { t } = foeHp(b, i); return t?.nameAt === b.turn && t.name?.[p] === baseName(c); });
/** 番の最初の1枚を、攻撃カードに決める敵（さそい灯）がいるか */
export const lured = (b: Battle): boolean => withTrait(b, "lure").length > 0;

// ---- 敵の行動 ----

/** 息ぶくろ：前の番に受けた傷から、次の「はく」に足す数 */
const breath = (f: Foe, tr: Trait, took: number): number => scaled(f, Math.min(tr.n ?? 0, Math.floor(took * (tr.pct ?? 0) / 100)));

/** 強みで変わる行動。2階の強みでなければ null */
export function acts2(b: Battle, i: number, one: FoeAct, tr: Trait, sk: Skill | null): FoeAct[] | null
{
    const f = foeHp(b, i), t: FoeState = f.t ?? {}, idle = (name: string | undefined): FoeAct[] => [{ ...REST, name: name ?? "" }], more = (n: number): FoeAct => (one.dmg > 0 ? { ...one, dmg: one.dmg + n } : one);
    switch (tr.k)
    {
        case "janken": return beaten(b, i) ? idle(tr.restName) : [one];
        case "heap": case "cocoon": case "sprout": case "orb": return idle(tr.restName);
        case "coil": return [graded(b, i, more(scaled(f, (tr.up ?? 0) * (t.lv ?? 0))))];
        case "scavenge": case "dregs": return [more(t.up ?? 0)];
        case "flute":
        {
            const n = tr.n ?? 1, now = t.lv ?? 0;
            if (now >= n) return [{ ...one, name: sk?.name ?? "", dmg: scaled(f, tr.dmg ?? 0), big: true }];
            return [{ ...one, name: rowName(b, i), big: false, ...(now === n - 1 && tr.fx ? { fx: tr.fx } : {}) }];      // 最後の音で、次の番に眠くなる
        }
        case "bellows": return [more(breath(f, tr, t.was ?? 0))];
        case "ball":
        {
            if (one.do !== "throw") return [one];
            const k = orbOf(b), n = k === undefined ? 0 : Math.max(0, foeHp(b, k).hp);
            return n > 0 ? [{ ...one, dmg: scaled(f, n), big: true }] : idle(tr.restName);
        }
        case "choice":
        {
            const x = tr.alt?.[stepOf(b, i)];
            return t.pick === 1 && x ? [{ ...REST, rest: false, name: x.name ?? "", dmg: scaled(f, x.dmg ?? 0), target: one.target, g: x.g ?? 0, ...(x.fx ? { fx: x.fx } : {}) }] : [one];
        }
        case "bully": return [alive(b).some(p => isLow(b, p)) ? { ...one, dmg: share(one.dmg, tr.pct ?? 100) } : one];
        case "charge": return t.trip === b.turn ? idle(tr.restName) : [one];
        case "thief": return age(b, f) >= (tr.turns ?? 99) - 1 ? [{ ...REST, name: tr.restName ?? "", do: "flee" }] : [one];
        case "coffin": return one.do === "spawn" && young(b).length >= (tr.n ?? 1) ? [{ ...plainAct(b, i, 0), big: false }] : [one];      // もう出せないときは、ふたで打つ
        case "march":
        {
            if (withTrait(b, "bearer").length === 0) return idle(tr.restName);                                                     // 棺が落ちた。次の番の始まりに、主が起きる
            const big = tr.big;
            return big && (t.lv ?? 0) >= roadOf(b, tr) - 1 ? [{ ...one, name: big.name, dmg: scaled(f, big.dmg), target: "all", big: true, do: "grave" }] : [one];
        }
        case "beat": return one.dmg <= 0 ? idle(one.name) : [inTune(b, i) ? { ...one, dmg: Math.max(1, share(one.dmg, tr.ok ?? 100)) } : one];
        case "rebuild": case "link": case "mist": case "fluff": case "suckup": case "thread": case "drill": case "shieldall": case "medic": case "lost": case "riposte": case "engrave": case "revive": case "chain": case "antler":
        case "fade": case "lure": case "cage": case "bearer": return [one];
        default: return null;
    }
}
/** 1人をねらう攻撃を、おりの中の人へ向ける（いなければ undefined） */
export function cageAim(b: Battle, i: number): number | undefined
{
    if (traitOf(foeHp(b, i))?.k !== "cage") return undefined;
    const in2 = cagedOf(b);
    return in2.length ? in2[(b.turn - 1) % in2.length] : undefined;
}
/** 掘る虫：守りに当たるたびに、次の1回に足す数 */
export const drillOf = (b: Battle, i: number): number => { const f = foeHp(b, i), tr = traitOf(f); return tr?.k === "drill" ? scaled(f, tr.up ?? 0) : 0; };

// ---- 敵の体力が減る ----

/** 受けるダメージの増減（守りより前）。すきだらけ・おりの中から なら増え、すりぬけ・わた・こうら なら減る */
export function soften2(b: Battle, i: number, n: number, tr: Trait, t: FoeState, p?: number): number
{
    let x = n;
    if (t.slack === b.turn || (tr.k === "beat" && plainAct(b, i, stepOf(b, i)).dmg === 0)) x = share(x, tr.pct ?? 100);
    if (tr.k === "cage" && p !== undefined && t.caged?.includes(p)) x = share(x, tr.pct ?? 100);
    if (tr.k === "mist" && x < (tr.n ?? 0)) x = Math.min(x, tr.dmg ?? 0);
    if (tr.k === "fluff" && (t.lv ?? tr.n ?? 0) > 0) x = Math.max(1, share(x, tr.pct ?? 100));
    if (tr.k === "fade") x = Math.max(1, x - hardOf(b, i));
    return x;
}
/** どくろ亀の、いまのこうらの硬さ（受けるダメージが減る数） */
export const hardOf = (b: Battle, i: number): number => { const f = foeHp(b, i), tr = traitOf(f); return tr?.k === "fade" ? Math.max(0, (tr.n ?? 0) - (tr.up ?? 0) * age(b, f)) : 0; };

/** ダメージを受けた（まだ生きている）敵の強み。n＝もとのダメージ、x＝実際に減った体力 */
export function react2(b: Battle, i: number, n: number, x: number, how: HurtBy, tr: Trait, p?: number): void
{
    const f = foeHp(b, i), t = stateOf(f), hit = isHit(how);
    switch (tr.k)
    {
        case "coil": if ((t.took ?? 0) >= (tr.min ?? 0) && (t.lv ?? 0) > 0) { t.lv = 0; say(b, { k: "loose", i }); } break;
        case "flute":
        {
            const full = tr.n ?? 1;                                                          // 三つそろったあとは、もう消せない（眠くなったあとに消せると、また3つめが鳴って、眠りが続いてしまう）
            if ((t.lv ?? 0) <= 0 || (t.lv as number) >= full) break;
            t.beat = (t.beat ?? 0) + x;
            while (t.beat >= (tr.min ?? 99) && (t.lv as number) > 0) { t.beat -= tr.min ?? 99; t.lv = (t.lv as number) - 1; say(b, { k: "hush", i }); }
            if (!t.lv) t.beat = 0;
            break;
        }
        case "mist": if (hit && n > 0 && n < (tr.n ?? 0)) say(b, { k: "pass", i }); break;
        case "fluff": if (hit && (t.lv ?? 0) > 0) { t.lv = (t.lv as number) - 1; say(b, { k: "puff", i, n: t.lv }); } break;
        // ころんだ次の番は、ころばない。毎番ころばせると、守らずに攻めるだけで、一度も攻撃されずに勝ててしまう
        case "charge": if ((t.took ?? 0) >= (tr.min ?? 0) && (t.trip ?? -9) < b.turn - 1) { t.trip = b.turn; f.late = b.turn; delete f.lateAt; say(b, { k: "trip", i }); } break;
        case "cage":
            if (!t.half && f.hp * 2 <= f.max) { t.half = true; say(b, { k: "half", i }); }
            if (t.caged?.length && hit && (p === undefined || !t.caged.includes(p) || alive(b).every(q => t.caged?.includes(q))))      // みんなが中にいるとき（1人で遊ぶときも）は、自分でこじあける
            {
                t.bars = (t.bars ?? 0) - x;
                if (t.bars <= 0) { delete t.caged; delete t.bars; say(b, { k: "uncage", i }); }
            }
            break;
        case "beat": if (!t.half && f.hp * 2 <= f.max) { t.half = true; say(b, { k: "half", i }); } break;
        default: break;
    }
}

/** 体力が0になったときに、倒れずに立っているか（灯が残っている・骨の山になる・自分を起こす）。立っていれば true */
export function stands(b: Battle, i: number): boolean
{
    const f = foeHp(b, i), tr = traitOf(f), t = f.t;
    if (!tr || !t) return false;
    if (tr.k === "antler" && (t.lv ?? 0) > 0) { t.lv = (t.lv as number) - 1; f.hp = 1; say(b, { k: "stand", i, n: t.lv }); return true; }
    if (tr.k === "rebuild" && tr.to)
    {
        const d = foeDef(f.id) as FoeDef, hp = byHp(f, d, foeDef(tr.to)?.max ?? 1);
        t.full = f.max; t.lv = tr.back ?? 1;
        delete f.block;
        turnInto(b, f, tr.to, hp, hp);
        say(b, { k: "heap", i });
        return true;
    }
    if (tr.k === "revive" && !t.spent && lonely(b)) { t.spent = true; wake(b, i, tr.pct ?? 50); return true; }
    return false;
}
/** 倒れないで残るかだけを見る（倒したときのごほうびを、早まって渡さないように） */
export const wouldStand = (b: Battle, i: number): boolean => { const f = foeHp(b, i), tr = traitOf(f); return tr?.k === "rebuild" || (tr?.k === "antler" && (f.t?.lv ?? 0) > 0) || (tr?.k === "revive" && !f.t?.spent && lonely(b)); };
/** 倒れた敵を、体力 percent ％で起こす。毒などは消える */
function wake(b: Battle, i: number, percent: number): void
{
    const f = foeHp(b, i), s = foeSt(b, i);
    f.hp = Math.max(1, share(f.max, percent));
    delete s.bleed; delete s.poison; delete s.weak; delete s.stun; delete s.vuln; delete s.vulnNext; delete s.curse; delete f.block;
    say(b, { k: "raise", i });
}

/** 人のコインを、敵が n 取る（負なら返す）。財布は、操作のあとに、この分だけ変わる（run.ts の settleCoin） */
function takeCoin(b: Battle, p: number, n: number): void { b.coinGain = b.coinGain ?? {}; b.coinGain[p] = (b.coinGain[p] ?? 0) - n; }
/** 本当に倒れたとき：出てきた敵がいっしょにくずれる、ぬすまれたコインが返る、骨ひろいが骨をつぎ足す */
export function die2(b: Battle, i: number, tr: Trait | undefined, t: FoeState): void
{
    if (tr?.k === "heap") t.raised = true;                                                    // くだけた骨は、もう起こせない
    if (tr?.k === "link" || tr?.k === "coffin" || tr?.k === "ball") for (const k of young(b)) if (k !== i) foeHp(b, k).hp = 0;
    if (tr?.k === "thief" && t.loot)
    {
        for (const [q, n] of Object.entries(t.loot)) { takeCoin(b, Number(q), -n * 2); say(b, { k: "loot", i, p: Number(q), n: n * 2 }); }
        delete t.loot;
    }
    for (const k of withTrait(b, "scavenge"))
    {
        if (k === i) continue;
        const f = foeHp(b, k), d = foeDef(f.id) as FoeDef, x = d.trait as Trait, o = stateOf(f);
        f.hp += byHp(f, d, x.heal ?? 0); f.max = Math.max(f.max, f.hp);
        o.up = (o.up ?? 0) + scaled(f, x.up ?? 0);
        say(b, { k: "scrap", i: k, n: byHp(f, d, x.heal ?? 0) });
    }
}

// ---- 番の始まり ----

/** 番の始まりの、敵 i の分（生きている敵だけ。数え直しの前に呼ぶ）。fresh＝いま現れたばかりか */
export function begin2(b: Battle, i: number, tr: Trait, t: FoeState, fresh: boolean): void
{
    const f = foeHp(b, i);
    switch (tr.k)
    {
        case "janken": t.cards = 0; break;
        case "heap":
            if (fresh || --(t.lv as number) > 0 || !tr.to) break;
            { const max = Math.max(1, share(t.full ?? f.max, tr.pct ?? 50)); delete t.lv; delete t.full; turnInto(b, f, tr.to, max, max); say(b, { k: "return", i }); }      // 起き上がるたびに、上限も半分になる（いつまでも続かないように）
            break;
        case "scavenge": if (!fresh && liveFoes(b).length === 1 && age(b, f) % Math.max(1, tr.turns ?? 1) === 0) { t.up = (t.up ?? 0) + scaled(f, tr.n ?? 0); say(b, { k: "scrap", i }); } break;
        case "bellows": t.was = t.took ?? 0; break;
        case "fluff": case "medic": case "antler": if (fresh) t.lv = tr.n ?? 0; break;
        case "cocoon": if (age(b, f) >= (tr.turns ?? 1) && tr.to) { turnInto(b, f, tr.to, f.hp, f.max); say(b, { k: "hatch", i }); } break;
        case "choice": delete t.pick; break;                                                  // 何も選ばなければ、1つめの道具
        case "engrave": case "beat":
            t.cards = 0; delete t.seen;
            if (tr.k === "beat" && t.half && f.pat.length > 3) { f.pat = f.pat.slice(0, 3); const late = (b.turn - 1) % 3; if (late) f.late = late; else delete f.late; }      // 3拍子になる：休みの番が無くなり、この番から数えなおす
            break;
        case "cage": if (t.caged) { t.caged = t.caged.filter(p => alive(b).includes(p)); if (!t.caged.length) { delete t.caged; delete t.bars; } } break;
        case "march": if (tr.to && (withTrait(b, "bearer").length === 0 || f.hp * 2 <= f.max)) { turnInto(b, f, tr.to, f.hp, f.max); say(b, { k: "rise", i }); } break;
        default: break;
    }
}
/** 番の始まりの、みんなの分が済んでから：盾持ちが守りを配る、小さなきのこや骨玉が出てくる */
export function spawn2(b: Battle): void
{
    for (const i of withTrait(b, "shieldall")) for (const k of liveFoes(b)) { const f = foeHp(b, k); f.block = Math.max(f.block ?? 0, traitOf(foeHp(b, i))?.g ?? 0); }      // 盾持ちが2体いても、重ねない
    for (const i of withTrait(b, "ball")) if (orbOf(b) === undefined) hatch(b, i, 0);
    for (const i of withTrait(b, "link")) { const t = stateOf(foeHp(b, i)); if (!t.spent && liveFoes(b).length === 1) { t.spent = true; hatch(b, i, 0); say(b, { k: "sprout", i }); } }
}
/** 敵の体に付いているもの（新しい体になるときに、消す） */
const SORES = ["bleed", "poison", "weak", "stun", "vuln", "vulnNext", "curse", "block"] as const;
/** 敵 i から、もう1体が出てくる（行動するのは、wait 番あとから）。前に出てきて倒れたものがいれば、その場所を使う（長い戦いで、並びがのび続けないように） */
function hatch(b: Battle, i: number, wait: number): void
{
    const f = foeHp(b, i), d = foeDef(f.id) as FoeDef, tr = d.trait as Trait, to = foeDef(tr.to);
    if (!to) return;
    const ball = tr.k === "ball", max = ball ? tr.n ?? to.max : byHp(f, d, to.max);          // 骨玉の体力は、そのまま当たる強さなので、人数や群れで変えない
    const x = bornFoe(to.id, max, f.pw ?? 100, f.pat[0]?.[1] ?? "self", (b.turn - 1 + wait) % to.pat.length);
    if (ball) x.hp = Math.min(max, tr.up ?? max);
    x.t = { on: true, born: b.turn, minion: true };
    const kin = allFoes(b).map(k => foeHp(b, k)).filter(o => o.id === to.id), gap = kin.find(o => o.hp <= 0);
    if (gap)
    {
        const { name } = gap;
        for (const k of SORES) delete gap[k];
        delete gap.late; delete gap.lateAt;
        Object.assign(gap, x, { name });
        return;
    }
    if (kin.length) { x.name += "ＡＢＣＤＥＦ"[kin.length] ?? ""; if (kin[0]?.name === to.name) kin[0].name += "Ａ"; }
    b.mobs = [...(b.mobs ?? []), x];
}

/** 手札が配られたあと：いちばん強いカードを山札の底へもどす、手札の2枚を糸でつなぐ。draw＝その人に、カードを1枚配る */
export function dealt2(b: Battle, rng: Rng, draw: (p: number) => void): void
{
    for (const i of withTrait(b, "lost")) for (const p of alive(b))
    {
        const s = st(b, p), big = (c: Card): number => Math.max(c.a, c.g), few = s.hand.filter(isAttack).length <= 1;       // 手札の、さいごの攻撃は取らない（攻撃できない番が続かないように）
        const at = s.hand.reduce((m, c, k) => (isStuck(c) || big(c) <= 0 || (few && isAttack(c)) || (m >= 0 && big(c) <= big(s.hand[m] as Card)) ? m : k), -1), c = s.hand[at];
        if (!c) continue;
        if (s.draw.length === 0) { s.draw = rng.shuffle(s.disc); s.disc = []; }
        if (s.draw.length === 0) continue;                                                    // もどす先に1枚も無いと、同じカードをまた引くだけ
        s.hand = s.hand.filter((_, k) => k !== at);
        s.draw = [plain(c), ...s.draw];
        draw(p);
        say(b, { k: "lost", i, p });
    }
    for (const i of withTrait(b, "thread"))
    {
        const t = stateOf(foeHp(b, i));
        if (!t.key) continue;
        delete t.key;
        for (const p of alive(b))
        {
            const s = st(b, p), can = rng.shuffle(s.hand.flatMap((c, k) => (isStuck(c) || c.tie ? [] : [k]))).slice(0, 2);
            if (can.length < 2) continue;
            s.hand = s.hand.map((c, k) => (can.includes(k) ? { ...c, tie: i + 1 } : c));      // カードの写しを置きかえる（先読みの写しと、カードを共有していることがあるので、書き換えない）
            say(b, { k: "tie", i, p });
        }
    }
}

// ---- 人の番のあいだ ----

/** カードを出したとき（効果の前）：枚数を数える、名前を覚える、傷を数えはじめる */
export function note2(b: Battle, i: number, p: number, c: Card, tr: Trait, t: FoeState): void
{
    if (tr.k === "janken" || tr.k === "beat") t.cards = (t.cards ?? 0) + 1;
    if (tr.k === "engrave") t.seen = { ...t.seen, [p]: baseName(c) };
    if (tr.k === "chain") t.mark = t.took ?? 0;
}
/** カードの効果のあと：切り返し、痛みの鎖（倒した敵からは返らない） */
export function after2(b: Battle, p: number, c: Card): void
{
    for (const i of liveFoes(b))
    {
        const f = foeHp(b, i), tr = traitOf(f), t = f.t ?? {};
        if (tr?.k === "riposte" && isAttack(c)) say(b, { k: "slash", i, p, n: sting(b, p, scaled(f, tr.dmg ?? 0)) });
        if (tr?.k === "chain")
        {
            const n = Math.floor(((t.took ?? 0) - (t.mark ?? 0)) * (tr.pct ?? 0) / 100);
            t.mark = t.took ?? 0;                                                             // ここまでは返した。狂乱は、中で出たカードの分が先に返るので、外のカードの分で、もう1度返さないように
            if (n > 0) say(b, { k: "chain", i, p, n: sting(b, p, n) });
        }
    }
}
/** 人の番に返ってくるダメージ。守りで防ぐと、その分の守りが減る。これだけでは倒れない。返すのは、減った体力 */
function sting(b: Battle, p: number, n: number): number
{
    const s = st(b, p), g = Math.min(s.block, n);
    s.block -= g;
    return loseHp(b, p, n - g);
}

// ---- 敵の番 ----

/** 敵 i が動く直前：残ったエネルギーを吸う */
export function wakes2(b: Battle, i: number): void
{
    const f = foeHp(b, i), d = foeDef(f.id), tr = d?.trait;
    if (!d || tr?.k !== "dregs") return;
    const n = alive(b).reduce((m, p) => Math.max(m, st(b, p).energy), 0), t = stateOf(f);
    if (n <= 0) return;
    f.hp = Math.min(f.max, f.hp + byHp(f, d, (tr.heal ?? 0) * n));
    t.up = (t.up ?? 0) + scaled(f, (tr.up ?? 0) * n);
    say(b, { k: "sip", i, n });
}
/** 攻撃が、守りをぬけて当たった（d＝減った体力、times＝ぬけた回数）：吸って育つ、コインをぬすむ */
export function landed(b: Battle, i: number, p: number, d: number, times: number): void
{
    const f = foeHp(b, i), tr = traitOf(f);
    if (!tr || d <= 0 || f.hp <= 0) return;
    if (tr.k === "suckup") { f.max += d; f.hp += d; say(b, { k: "suckup", i, n: d }); }
    if (tr.k === "thief")
    {
        const t = stateOf(f), n = Math.min((tr.n ?? 0) * times, coinNow(b, p));
        if (n > 0) { takeCoin(b, p, n); t.loot = { ...t.loot, [p]: (t.loot?.[p] ?? 0) + n }; say(b, { k: "steal", i, p, n }); }
    }
}

/** 行動のあと。p＝ねらわれた人 */
export function did2(b: Battle, i: number, a: FoeAct, d: FoeDef, tr: Trait, t: FoeState, p: number): void
{
    const f = foeHp(b, i), up = alive(b);
    switch (tr.k)
    {
        case "janken": if (a.rest) { t.slack = b.turn + 1; say(b, { k: "win", i, p }); } break;
        case "coil": t.lv = (t.lv ?? 0) + 1; break;
        case "flute":
            if ((t.lv ?? 0) >= (tr.n ?? 1)) { t.lv = 0; t.beat = 0; break; }                  // 強い一節を吹き終えた
            t.lv = (t.lv ?? 0) + 1;
            say(b, { k: t.lv >= (tr.n ?? 1) ? "lull" : "note", i, p, n: t.lv });
            break;
        case "medic":
        {
            const hurt = liveFoes(b).filter(k => { const x = foeHp(b, k); return x.hp < x.max && !x.t?.minion && traitOf(x)?.k !== "heap"; });
            if ((t.lv ?? 0) <= 0 || !hurt.length) break;
            const k = hurt.reduce((m, x) => (foeHp(b, x).hp * foeHp(b, m).max < foeHp(b, m).hp * foeHp(b, x).max ? x : m)), x = foeHp(b, k), n = Math.min(x.max - x.hp, byHp(f, d, tr.heal ?? 0));      // いちばん傷ついた敵（残りの割合で見る）
            x.hp += n; t.lv = (t.lv as number) - 1;
            say(b, { k: "care", i: k, n });
            break;
        }
        case "revive":
        {
            const k = allFoes(b).find(x => { const o = foeHp(b, x); return x !== i && o.hp <= 0 && !o.gone && !o.t?.minion && !o.t?.raised; });
            if (k === undefined) break;
            foeHp(b, k).t = { on: true, born: foeHp(b, k).t?.born ?? 1, raised: true };
            wake(b, k, tr.pct ?? 50);
            break;
        }
        case "beat": if (inTune(b, i)) { t.slack = b.turn + 1; say(b, { k: "tune", i }); } break;
        default: break;
    }
    switch (a.do)
    {
        case "plant": t.lv = Math.min(tr.n ?? 0, (t.lv ?? 0) + (tr.back ?? 0)); say(b, { k: "plant", i, n: t.lv }); break;
        case "thread": t.key = true; break;
        case "roll": case "throw":
        {
            const k = orbOf(b);
            if (k === undefined) break;
            const x = foeHp(b, k);
            if (x.hp <= 0) for (const s of SORES) delete x[s];                                        // こわれた玉のかわりに、新しい玉
            x.hp = a.do === "throw" ? tr.up ?? 0 : Math.min(x.max, Math.max(0, x.hp) + (tr.up ?? 0));      // ぶつけたあとは、小さい玉から、また転がしなおす
            say(b, { k: "grow", i: k, n: x.hp });
            break;
        }
        case "engrave": if (t.seen && Object.keys(t.seen).length) { t.name = { ...t.seen }; t.nameAt = b.turn + 1; say(b, { k: "name", i, p }); } break;
        case "spawn": hatch(b, i, 1); say(b, { k: "spawn", i }); break;
        case "flee": f.hp = 0; f.gone = true; t.fled = true; say(b, { k: "flee", i }); break;
        case "cage":
        {
            const n = Math.min(up.length, t.half ? 2 : 1), k = t.turn ?? 0;
            t.caged = Array.from({ length: n }, (_, x) => up[(k + x) % up.length] as number); t.turn = k + n;
            t.bars = barsOf(b, tr, !!t.half);
            for (const q of t.caged) say(b, { k: "cage", i, p: q, n: t.bars });
            break;
        }
        case "march": t.lv = (t.lv ?? 0) + 1; say(b, { k: "step", i, n: roadOf(b, tr) - t.lv }); break;
        case "grave": t.lv = 0; say(b, { k: "grave", i }); break;
        default: break;
    }
}
/** おりを開けるのに要るダメージ（いま戦っている人数で決まる。半分になったあとは、多く要る） */
export const barsOf = (b: Battle, tr: Trait, half: boolean): number => (half ? tr.guardBy : tr.hitsBy)?.[Math.max(1, Math.min(4, b.ps.length)) - 1] ?? 0;

// ---- 画面に出す ----

/** 強みの説明文（data の text）に入れる、いまの数や文字。traits.ts の traitView の表に足す */
export function words2(b: Battle, i: number, tr: Trait, t: FoeState): Record<string, string>
{
    const f = foeHp(b, i), low = (k: Trait["k"]): boolean => tr.k === k;
    return {
        pct: String(tr.pct ?? 0),
        ...(low("scavenge") ? { n: String(scaled(f, tr.n ?? 0)) } : {}),
        ...(low("bellows") ? { n: String(scaled(f, tr.n ?? 0)) } : {}),
        ...(low("march") ? { n: String(roadOf(b, tr)), dmg: String(scaled(f, tr.big?.dmg ?? 0)) } : {}),
        ...(low("cage") ? { n: String(barsOf(b, tr, !!t.half)) } : {}),
        ...(low("beat") ? { n: String(goalOf(b, tr)) } : {}),
        ...(low("janken") ? { need: tr.need?.[stepOf(b, i)]?.text ?? "" } : {}),
        ...(low("orb") ? { n: String(Math.max(0, f.hp)) } : {}),
    };
}
/** 強みの、名前の横に出す短い文字。v は、文字と「いま気をつける時か」から TraitView を作る（traits.ts） */
export function view2(b: Battle, i: number, tr: Trait, t: FoeState, v: (count?: string, hot?: boolean) => TraitView): TraitView
{
    const f = foeHp(b, i), lv = t.lv ?? 0, one = plainAct(b, i, stepOf(b, i)), left = Math.max(0, (tr.min ?? 0) - (t.took ?? 0));
    switch (tr.k)
    {
        case "janken":
        {
            const x = tr.need?.[stepOf(b, i)];
            if (!x || beaten(b, i)) return v(x ? "勝ち！" : undefined);
            const now = x.k === "hits" ? t.hits ?? 0 : x.k === "cards" ? t.cards ?? 0 : Math.max(0, ...alive(b).map(p => st(b, p).block));
            return v({ guard: "守り", cards: "カード", hits: "当てる" }[x.k] + " " + now + "／" + x.n);
        }
        case "heap": return { ...v("あと" + lv + "番", true), brief: "あと" + lv + "番で起きる" };
        case "coil": return lv > 0 ? v("あと" + left + "でほどける") : v();
        case "scavenge": case "dregs": return t.up ? v("攻撃＋" + t.up) : v();
        case "flute": return v("音" + lv + "／" + (tr.n ?? 0), lv >= (tr.n ?? 1) - 1);
        case "bellows": { const n = breath(f, tr, one.dmg > 0 ? t.was ?? 0 : t.took ?? 0); return n > 0 ? v("攻撃＋" + n, n * 2 >= scaled(f, tr.n ?? 0)) : v(); }
        case "link": return v(mateOf(b, i) === undefined ? undefined : "半分ずつ");
        case "mist": return v((tr.n ?? 0) + "未満は" + (tr.dmg ?? 0));
        case "fluff": return v("わた" + lv);
        case "cocoon": { const n = Math.max(1, (tr.turns ?? 1) - age(b, f)); return { ...v("あと" + n + "番", n <= 1), brief: "あと" + n + "番で起きる" }; }
        case "shieldall": return v("守り" + (tr.g ?? 0));
        case "medic": return v(lv > 0 ? "薬" + lv : "薬なし");
        case "riposte": return v(String(scaled(f, tr.dmg ?? 0)));
        case "engrave": { const name = t.nameAt === b.turn ? Object.values(t.name ?? {})[0] : undefined; return name === undefined ? v() : v("「" + name + "」", true); }
        case "coffin": return v((foeDef(tr.to ?? "")?.name ?? "") + young(b).length + "／" + (tr.n ?? 0));
        case "bully": return alive(b).some(p => isLow(b, p)) ? v("いま1.5倍", true) : v();
        case "charge": return t.trip === b.turn ? v("ころんだ") : t.trip === b.turn - 1 ? v("ころばない") : v("あと" + left + "でころぶ");
        case "thief": { const n = Math.max(0, (tr.turns ?? 1) - 1 - age(b, f)); return n > 0 ? v("あと" + n + "番で逃げる", n <= 1) : v("逃げる！", true); }
        case "antler": return v("灯" + lv);
        case "fade": { const n = hardOf(b, i); return n > 0 ? v("ダメージ－" + n) : v("やわらかい", true); }
        case "lure": return v(undefined, alive(b).some(p => !st(b, p).pst?.n));
        case "cage": return t.caged?.length ? v("あと" + (t.bars ?? 0) + "で開く", true) : v();
        case "march": { const n = roadOf(b, tr) - lv; return withTrait(b, "bearer").length === 0 || f.hp * 2 <= f.max ? v("起きる！", true) : v("あと" + n + "歩", n <= 1); }
        case "beat":
        {
            const now = t.cards ?? 0, goal = goalOf(b, tr), more = goal - now;
            return { ...v(now + "／" + goal + "枚", more === 0), goal: more > 0 ? [(alive(b).length > 1 ? "みんなで" : "カードを"), "あと" + more + "枚で", "ぴったり"] : more === 0 ? ["ぴったり！", "もう出さない"] : ["出しすぎ", "＋" + -more + "枚"] };
        }
        default: return v();
    }
}

/** この操作で、敵 i の体力がいくつ減ったか（was＝操作の前の体力）。骨の山になった・起き上がった敵は、いまの体力と比べるだけでは減っていないように見えるので、残っていた体力の全部を数える */
export function lostHp(b: Battle, i: number, was: number): number
{
    const f = foeHp(b, i), now = Math.max(0, f.hp), up = b.news?.some(x => x.i === i && (x.k === "heap" || x.k === "raise")) ? (traitOf(f)?.k === "heap" ? f.max : Math.max(1, share(f.max, traitOf(f)?.pct ?? 50))) : undefined;
    return up === undefined ? Math.max(0, was - now) : was + Math.max(0, up - now);
}
