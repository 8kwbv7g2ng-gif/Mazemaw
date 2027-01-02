// 戦闘の画面の「前」と「今」の状態を比べて、合成・エネルギーの増えた分・付いた状態異常を見つける（動きは battlefx.ts）。
// 操作の結果（Note）は操作した本人にしか届かない。状態の差から見つければ、仲間がくれたエネルギーも、観戦している人の合成も、同じように見せられる。
import { Action, ActiveFx, Battle, Card, Note, canMerge, cardCost, cardDef, effDef, foeCount, foeHp, foeHps, foeSt, isAttack, isInstant, liveFoes, lostHp, mergeCard } from "../core";
import floors from "../../data/floors.json";
import { ailsOf } from "./ails";
import { type Ready, readyOf } from "./special";

/** disc＝捨て札（いちばん上は、並びの最後）。spent＝この番に出したカード（番の終わりに捨て札へ行く）。costs＝手札を出すのに要るエネルギー。パッシブで変わるので、出す前の数を写しておく。redrew＝手札を全部引き直すパッシブを、使ったか。held＝次の番の始まりに、手札に戻るカード（当たった「大当たり」など）。auto＝いま出したカードの効果で、山札から勝手に出たカード（狂乱）。stay＝残した手札が、番の終わりに捨てられない（軽い足取り） */
export interface Person { hand: Card[]; disc: Card[]; spent: Card[]; held: Card[]; costs: number[]; energy: number; played: number; done: boolean; redrew: boolean; auto: Card[]; stay: boolean }
/** ある瞬間の戦い。who＝画面の左にいる人（自分か、観戦している相手）。ails は「敵の番号:種類」→ 強さ */
export interface Shot { who: number; turn: number; people: Record<number, Person>; ails: Record<string, number> }

/** いまの状態を写しておく。ひとり用は同じ入れものを直していくので、並びは写しを取る（カード1枚ずつは、作り替えられるだけで直されない） */
export function snap(b: Battle, who: number): Shot
{
    const people: Record<number, Person> = {}, ails: Record<string, number> = {};
    for (const p of b.ps)
    {
        const s = b.st[p];
        if (s) people[p] = { hand: [...s.hand], disc: [...s.disc], spent: [...(s.spent ?? [])], held: [...(s.held ?? [])], costs: s.hand.map(c => cardCost(b, p, c)), energy: s.energy, played: s.played ?? 0, done: s.done, redrew: s.pst?.used.includes("actRedraw") ?? false, auto: [...(s.pst?.auto ?? [])], stay: s.pst?.keepHand ?? false };
    }
    for (let i = 0; i < foeCount(b); i++) for (const a of ailsOf(foeSt(b, i))) ails[i + ":" + a.k] = a.power;
    return { who, turn: b.turn, people, ails };
}

const same = (x: Card | undefined, y: Card | undefined): boolean => x !== undefined && y !== undefined && x.id === y.id && x.a === y.a && x.g === y.g && x.n === y.n;

/** 合成：main・sub は前の手札での番号（メインが先）。rest は、残ったカードの前の番号（今の並び順）。できたカードは、今の手札の最後。recipe＝決まった2枚から、新しいカードができた（data/recipes.json） */
export interface Merge { main: number; sub: number; rest: number[]; made: Card; recipe: boolean }

/** その人が、前と今の間に合成したか。カードを出さずに手札が1枚減り、最後のカードが「なくなった2枚の合成」になっていれば、合成 */
export function mergeOf(prev: Shot, now: Shot, p: number): Merge | null
{
    const a = prev.people[p], b = now.people[p];
    if (!a || !b || prev.turn !== now.turn || a.played !== b.played || b.hand.length !== a.hand.length - 1) return null;
    const gone: number[] = [], rest: number[] = [];
    a.hand.forEach((c, i) => { if (rest.length < b.hand.length - 1 && same(c, b.hand[rest.length])) rest.push(i); else gone.push(i); });
    const [i, j] = gone, made = b.hand[b.hand.length - 1];
    if (gone.length !== 2 || i === undefined || j === undefined || !made) return null;
    for (const [main, sub] of [[i, j], [j, i]] as const)
    {
        const x = a.hand[main] as Card, y = a.hand[sub] as Card;
        if (canMerge(x, y) && same(mergeCard(x, y), made)) return { main, sub, rest, made, recipe: x.id !== y.id };
    }
    return null;
}

/** 前と今の間に出したカードの、前の手札での番号。出していなければ -1 */
export function playedOf(prev: Shot, now: Shot, p: number): number
{
    const a = prev.people[p], b = now.people[p];
    if (!a || !b || prev.turn !== now.turn || b.played !== a.played + 1) return -1;
    if (b.auto.length) return a.hand.findIndex(c => cardDef(c.id)?.autoplay);              // 狂乱：脇に置かれるのは、山札から勝手に出たカード。手札から出したのは、狂乱そのもの
    const thrown = b.spent[a.spent.length];                                                // 出したカードは、番の終わりまで脇に置かれる（ほかの手札も減るカードがあるため、まずここを見る。変更前は捨て札を見ていた）
    const k = thrown ? a.hand.findIndex(c => same(c, thrown)) : -1;
    return k >= 0 ? k : a.hand.findIndex((c, i) => !same(c, b.hand[i]));                   // 脇に置かれない「1戦1回」のカード
}

/** 出したカードそのものが、脇（番の終わりに捨て札へ行く所）に置かれたか。「1戦1回」のカードは置かれず、その場で消える。狂乱で勝手に出たカードが置かれた分は、数えない */
export function keptOf(prev: Shot, now: Shot, p: number): boolean
{
    const a = prev.people[p], b = now.people[p];
    return !!a && !!b && b.spent.length - a.spent.length > b.auto.filter(c => !cardDef(c.id)?.once).length;
}

/** 出したカードそのものが、次の番に手札へ戻る所に置かれたか（当たった「大当たり」など）。捨て札には行かない */
export const heldOf = (prev: Shot, now: Shot, p: number): boolean => prev.turn === now.turn && (now.people[p]?.held.length ?? 0) > (prev.people[p]?.held.length ?? 0);

/**
 * その人のエネルギーが、いくつ増えたか（使った分は、引く前に戻して数える：コスト1で＋2のカードなら 2）。
 * 番の始まりは、いつもの数（data/floors.json）を超えた分だけを数える。毎番の回復は「増えた」に入れない
 */
export function energyGain(prev: Shot | null, now: Shot, p: number): number
{
    const b = now.people[p], a = prev?.people[p], base = floors.player.energy;
    if (!b || b.done) return 0;
    if (!prev || !a) return now.turn === 1 && b.played === 0 ? Math.max(0, b.energy - base) : 0;      // 戦いの始まりだけ。途中から観戦したときは、カードで増えた分が混ざるので数えない
    if (prev.turn !== now.turn) return Math.max(0, b.energy - base);
    const k = playedOf(prev, now, p), cost = k >= 0 ? a.costs[k] ?? 0 : mergeOf(prev, now, p) ? floors.player.mergeCost : 0;
    return Math.max(0, b.energy - (a.energy - cost));
}

/** 新しく付いた（強くなった）状態異常。fresh＝いままで無かったもの */
export function ailsGained(prev: Shot, now: Shot): { key: string; fresh: boolean }[]
{
    return Object.entries(now.ails).filter(([k, n]) => n > (prev.ails[k] ?? 0)).map(([key]) => ({ key, fresh: prev.ails[key] === undefined }));
}

/** 観戦している人が出したカード（または、すぐ効くボタンのパッシブ）と、狙った敵と、その結果。結果は、本人に届く知らせ（core の Note）と同じ形 */
export interface Seen { act: Action; foe: number; fx: NonNullable<Note["fx"]> }
/** 見ている人が、前と今の間にしたこと。していなければ null。prev は、描いたときの写し（今の戦いと、別の入れもの） */
export function seenPlay(prev: Battle, now: Battle, who: number): Seen | null
{
    const a = snap(prev, who), b = snap(now, who), s = prev.st[who], t = now.st[who];
    if (!s || !t || prev.turn !== now.turn) return null;
    const k = (t.pst?.used ?? []).find(u => !(s.pst?.used ?? []).includes(u) && isInstant(u as ActiveFx)) as ActiveFx | undefined;
    if (k) return { act: { t: "skill", k }, foe: 0, fx: { text: "", side: "me" } };
    const i = playedOf(a, b, who), c = s.hand[i], def = effDef(c), lost = foeHps(prev).map((h, n) => (h > 0 ? lostHp(now, n, h) : 0)), dealt = lost.reduce((x, n) => x + n, 0);      // 合計の差で数えないのは、分かれて増えた敵の体力が、引かれてしまうため（core の doCard と同じ）
    if (i < 0) return null;
    const swung = dealt === 0 && !!c && isAttack(c), block = (x: Battle, n: number): number => foeHp(x, n).block ?? 0;      // swung＝攻撃したのに、敵の体力が減らなかった
    const held = swung ? lost.flatMap((_, n) => (block(now, n) < block(prev, n) ? [n] : [])) : [], away = swung && !held.length ? (now.news ?? []).flatMap(x => (x.k === "dodge" ? [x.i] : [])) : [];      // held＝守りで全部止めた敵、away＝かわした敵
    const foes = dealt > 0 ? lost.flatMap((n, f) => n > 0 ? [f] : []).sort((x, y) => (lost[y] as number) - (lost[x] as number)) : held.length ? held : away, foe = foes[0] ?? ailsGained(a, b).map(x => parseInt(x.key, 10))[0] ?? liveFoes(now)[0] ?? 0;      // 狙った敵は分からないので、いちばん減った敵か、状態異常が付いた敵とみなす
    const act = def ? "cast" : "hit", aimed = foes.length ? { act, foes } as const : {};
    return { act: { t: "card", i, e: foe }, foe, fx: dealt > 0 || held.length ? { text: dealt > 0 ? "－" + dealt : "防がれた", side: "enemy", ...aimed } : { text: t.block > s.block ? "守り ＋" + (t.block - s.block) : def?.name ?? "", side: "me", ...aimed } };
}

/** 今の手札が、どこから来たか */
export const DRAWN = -1, MADE = -2, BACK = -3, HELD = -4;
/** 手札の動き。from は、今の手札1枚ずつの、前の手札での番号（DRAWN＝引いた、MADE＝合成でできた、BACK＝捨て札から戻した、HELD＝前の番に出したカードが戻った）。gone は、手札から無くなったカードの前の番号。played は、そのうち出したカード（無ければ -1） */
export interface HandMoves { from: number[]; gone: number[]; played: number }

/**
 * 前と今の間に、手札がどう動いたか。引いたカードは、いつも手札の最後に足されるので、残ったカードを左から順に突き合わせ、合わなくなった所から先を「引いた」とみなす。
 * 途中から観戦したときは、引いた瞬間を見ていないので、動いていないことにする（戦いの始まりだけは、全部引いたことにする）
 */
export function handMoves(prev: Shot | null, now: Shot, p: number): HandMoves
{
    const a = prev?.people[p], b = now.people[p], hand = b?.hand ?? [];
    if (!prev || !a) return { from: hand.map((_, i) => now.turn === 1 && b?.played === 0 ? DRAWN : i), gone: [], played: -1 };
    const all = a.hand.map((_, i) => i);
    if (prev.turn !== now.turn)                                                            // 番の始まり：左から、残した手札（軽い足取り）、前の番から戻ったカード（大当たり）、引いたカードの順に並ぶ
    {
        const left = a.stay ? a.hand.length : 0, from = hand.map((c, i) => i < left && same(a.hand[i], c) ? i : same(a.held[i - left], c) ? HELD : DRAWN);
        return { from, gone: all.filter(i => !from.includes(i)), played: -1 };
    }
    if (b?.redrew && !a.redrew) return { from: hand.map(() => DRAWN), gone: all, played: -1 };
    const m = mergeOf(prev, now, p);
    if (m) return { from: [...m.rest, MADE], gone: [m.main, m.sub], played: -1 };
    const played = playedOf(prev, now, p), from: number[] = [];
    if (b && played >= 0 && [a.hand[played], ...b.auto].some(c => cardDef(c?.id)?.redraw)) return { from: hand.map(() => DRAWN), gone: all, played };      // 残りの手札も捨てて、引き直すカード（暴走の昂ぶり）
    const up = effDef(a.hand[played])?.fromDisc ?? 0, back = up ? a.disc.slice(-up).reverse() : [];      // 弔いの静けさ：捨て札の上から戻すカード（戻る順）
    let next = 0, drawing = false;
    for (const c of hand)
    {
        let k = next;
        while (k < a.hand.length && (k === played || !same(a.hand[k], c))) k++;
        drawing ||= k >= a.hand.length;
        if (!drawing) { from.push(k); next = k + 1; }
        else if (same(back[0], c)) { from.push(BACK); back.shift(); }
        else from.push(DRAWN);
    }
    return { from, gone: all.filter(i => !from.includes(i)), played };
}

// ---------- ラウンドの区切り（見せ方は turnband.ts と app.ts の showFoeTurn） ----------
// ルール（core）は、ターンを終えると、敵の行動と次のラウンドの始まりまで一度に進める。画面では分けて見せたいので、間に敵の番があったかを、ここで見つける。
/** だれの番か。mates＝自分は動けないが、仲間が動ける番（倒れている・観戦している） */
export type Side = "me" | "mates" | "foe";
/** 画面に描いた戦い。who＝見ている人、foe＝ここまでのラウンドは、敵の番を見せ終わった、hp＝見ている人の体力、early＝敵の体力が、敵の行動より先に減る（出血・毒・召喚獣）、foes＝描いた敵の種類と体力、ready＝その人の、敵の攻撃を受ける用意 */
export interface Drawn { who: number; round: number; foe: number; hp: number; early: boolean; foes: { id: string | undefined; hp: number }[]; ready: Ready }

export function drawnOf(b: Battle, who: number): Drawn
{
    const sick = Array.from({ length: foeCount(b) }, (_, i) => i).some(i => foeHp(b, i).hp > 0 && ((foeSt(b, i).bleed ?? []).length > 0 || (foeSt(b, i).poison ?? 0) > 0));
    return { who, round: b.turn, foe: b.turn, hp: b.hp[who] ?? 0, early: sick || (b.summons ?? []).some(m => m.a > 0), ready: readyOf(b, who),
        foes: Array.from({ length: foeCount(b) }, (_, i) => ({ id: foeHp(b, i).id, hp: foeHp(b, i).hp })) };
}

/**
 * 敵の番の間、前に描いた画面のまま見せる、敵ごとの体力（now＝次のラウンドの戦い）。undefined＝いまの棒と絵のままにして、次の画面まで待つ所：
 * くっついた・分かれた敵は、別の敵になっているので、前の敵の棒に入れると「78／39」のようになる。倒れていてもどってきた敵も、もどる動きの前に棒だけ増えてしまう
 */
export const hpsMeanwhile = (prev: Drawn, now: Battle): (number | undefined)[] => Array.from({ length: foeCount(now) }, (_, i) =>
{
    const was = prev.foes[i], f = foeHp(now, i);
    return was && was.hp > 0 && was.id === f.id && !f.gone ? f.hp : undefined;
});

/** 前に描いた戦いのあと、まだ見せていない敵の番があるか。now＝今の戦い（終わっていれば null）、lost＝見ている人が、その戦いで倒れて終わった */
export const foeTurnUnseen = (prev: Drawn, now: Battle | null, lost: boolean): boolean => now ? now.turn > prev.foe : lost && prev.hp > 0 && prev.foe === prev.round;

/** 敵の番に、攻撃してきた敵の番号。攻撃する前に、出血などで倒れた敵は数えない。now＝次のラウンドの戦い（終わっていれば null） */
export const cameAt = (prev: Drawn, now: Battle | null): number[] => prev.ready.foes.filter(i => !prev.early || (now !== null && i < foeCount(now) && foeHp(now, i).hp > 0));

/** まだ見せていない敵の番に、やり返して（反撃・倍返しなど）勝ったか。敵の攻撃を見せてから倒したいので、見分ける。出血・毒・召喚獣・鉄壁の拳などは、敵が動くより先に効くので、それで勝ったのかもしれないときは数えない */
export const wonBack = (prev: Drawn): boolean => prev.foe === prev.round && prev.ready.back && !prev.ready.chip && !prev.early && prev.ready.foes.length > 0;

/** 今の戦いを描いたときに出す帯。ラウンドが変わっていなければ null。途中から見始めた観戦や、途中から戦いに入って待っている間は、出さない（区切りではないため） */
export function bandFor(prev: Drawn | null, now: Battle, who: number, me: number): Side | null
{
    const mine = who === me && !(now.st[who]?.done ?? true), same = prev?.who === who;
    if (same && prev.round === now.turn) return null;
    return mine ? "me" : same ? "mates" : null;
}
