// 手札の動き（仮の見た目。Slay the Spire 2 の動き方を参考に、2026-12-25 ユーザーの指示で足した）。
//   引く：（番の始まりは、「敵のターン」を見せ終わってから）山札から1枚ずつ、弧をえがいて飛んできて、大きくなりながら手札に入る。出す：画面のまん中を通って、捨て札へ飛ぶ。番の終わり：残った手札が、捨て札へまとめて飛ぶ（「敵のターン」の始まり。sweepHand）。
// 何が起きたかは battlediff.ts が状態の差から見つける（仲間の画面や観戦でも、同じように見せられる）。動いている間も、カードは押せる。
// 手札に残る物は、作り直されたカードそのものを、始まった時刻から続けて動かす。無くなる物は、写しを battlefx.ts の重ねに置いて動かす。
import { atkBonus, effDef, grdBonus, type Battle } from "../core";
import { calm } from "./backdrop";
import { BACK, DRAWN, HELD, MADE, handMoves, heldOf, keptOf, snap, type Person, type Shot } from "./battlediff";
import { ghost, play, run, showLayer, spot, type Slot } from "./battlefx";
import { cardHtml } from "./cardview";
import type { Pt } from "./mapshape";
import { HAND, HUD, TAGS } from "./skin";

/**
 * 時間（ミリ秒）。引く：fly＝1枚が飛ぶ時間、gap＝次の1枚までの間、始めるまでの待ちは start＝戦いの始まり、turn＝番の始まり（前の手札が捨て札へ行ってから）、more＝番の途中（出したカードが離れてから）。
 * 出す：out。捨てる：toss と、次の1枚までの間 tossGap。詰める：slide
 */
const T = { fly: 400, gap: 85, start: 350, turn: 400, more: 240, out: 620, toss: 300, tossGap: 35, slide: 200 } as const;
/**
 * 山札から勝手に出たカード（狂乱）の見せ方（仮の見た目）。中身も狙いも選べないので、何が出たかを読めるように、ふつうに出すより長く止める。
 * mid＝並びのまん中（ふつうに出すカードの通り道 PASS より左上。自分と敵の体力の数字に重ならない所）。size＝大きさの倍率（1より小さいと、説明の文字が 10 を下回って読めない）。side＝横に並べる間（カードの幅は 104）。
 * 時間（ミリ秒）：wait＝出てくるまでの待ち（狂乱のカードが、まん中を離れ始めてから）、gap＝次の1枚までの間、ms＝山札を出てから、捨て札に着くまで。stay＝そのうち、まん中で止まり終わる割合。hurry＝敵のターンに入ったら、残りを何倍の速さで飛ばすか
 */
const AUTO = { mid: [372, 152], size: 1, side: 106, wait: 370, gap: 160, ms: 1300, stay: 0.75, hurry: 2 } as const;
const PASS: Pt = [400, 176];        // 出したカードが通る所（自分と敵の間）
const SMALL = 0.2;                  // 束の中にあるときの大きさ（もとの大きさに対する倍率）
const BOW = { deal: 86, out: 24, toss: 56 } as const;          // 道が上へふくらむ量
const TURN = { deal: -58, out: 74, toss: 80 } as const;        // 束にあるときの傾き（度）。飛びながら、まっすぐになる・傾いていく
const SHOW = 0.92, FLASH = 1.12, RISE = 26;                    // 出したカードがまん中で止まるときの倍率と、「1戦1回」のカードが光って消えるときの倍率・上がる量
const HEAPS = { draw: [58, 400], disc: [720, 400] } as const;  // 束の枠が無い画面での、束の場所
const FEET: Pt = [HUD.heroMid, TAGS.top + 10];                 // 次の番に戻るカード（当たった「大当たり」など）が、行って、戻ってくる所。足もとの札「次の番に戻る」のあたり

/** 持ち上げて出したカードの、離した所（カードのまん中・倍率・傾き） */
export interface Origin { x: number; y: number; size: number; rot: number }
interface Place extends Slot { rot: number; down: number }
/** 引いている途中（deal）・詰まっている途中（slide）のカード。画面を作り直しても、時刻から続きを動かす。pile＝引いたカードが出てくる所（捨て札から戻すカードや、前の番から戻るカードもある） */
interface Move { start: number; at: number; dx: number; turn: number; kind: "deal" | "slide"; pile?: "draw" | "disc" | "feet" }

let last: Shot | null = null, places: Place[] = [], moves: (Move | null)[] = [], origin: Origin | null = null, swept = false;      // swept＝手札は、もう捨て札へ飛ばした
let autos: { el: HTMLElement; leave: number }[] = [];          // まん中に並べている、勝手に出たカード。leave＝まん中を離れる時刻（動き始めてからのミリ秒）

/** 次に無くなるカードは、手札の場所ではなく、ここから飛ばす（handdrag.ts が、離した直後に呼ぶ）。null で取り消す */
export function leaveFrom(o: Origin | null): void { origin = o; }

const middle = (s: Slot): Pt => [s.x + HAND.w / 2, s.y + HAND.h / 2];
const pileOf = (stage: HTMLElement, pile: "draw" | "disc"): Pt => { const el = stage.querySelector('[data-pile="' + pile + '"]'); return el ? spot(stage, el) : [...HEAPS[pile]]; };
/** 2点の間を、上へふくらんで通る道 */
const curve = (a: Pt, b: Pt, bow: number, t: number): Pt =>
{
    const c: Pt = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - bow], u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const px = (p: Pt): string => p[0].toFixed(1) + "px " + p[1].toFixed(1) + "px";
const STEPS = 12;
const sample = <X>(make: (t: number) => X): X[] => Array.from({ length: STEPS + 1 }, (_, i) => make(i / STEPS));

/** 戦闘の画面を作り直したあと、battlefx.ts の mountBattleFx の次に、毎回呼ぶ。戦闘の外では b を渡さない */
export function mountHandFx(stage: HTMLElement, b: Battle | null | undefined, who: number): void
{
    const prev = last?.who === who ? last : null, old = places, before = moves, from = origin, gone = swept;
    swept = false;
    last = b ? snap(b, who) : null;
    places = b ? Array.from(stage.querySelectorAll<HTMLElement>("#stage>.card.hand"), el => ({ el, x: el.offsetLeft, y: el.offsetTop, rot: parseFloat(el.style.getPropertyValue("--r")), down: parseFloat(el.style.getPropertyValue("--y")) })) : [];
    moves = [];
    if (!last || calm()) return;
    const now = last, start = performance.now(), m = handMoves(prev, now, who), fresh = prev === null || prev.turn !== now.turn, merged = m.from.includes(MADE);
    let order = 0;
    m.from.forEach((k, i) =>
    {
        const was = old[k], to = places[i], kept = before[k];
        if (k === DRAWN || k === BACK || k === HELD) moves[i] = { start, at: (prev === null ? T.start : !fresh ? T.more : gone ? T.start : T.turn) + order++ * T.gap, dx: 0, turn: 0, kind: "deal", pile: k === BACK ? "disc" : k === HELD ? "feet" : "draw" };
        else if (kept && start < kept.start + kept.at + spanOf(kept)) moves[i] = kept;
        else moves[i] = was && to && !merged && was.x !== to.x ? { start, at: 0, dx: was.x - to.x, turn: was.rot - to.rot, kind: "slide" } : null;      // 合成のあとに詰まる動きは、battlefx.ts が見せる
    });
    const deck = pileOf(stage, "draw"), heap = pileOf(stage, "disc");
    for (const pile of ["draw", "disc"] as const) { const l = moves.filter(x => x?.pile === pile && x.start === start), one = l[0]; if (one) bump(stage, pile, T.gap * l.length, start, one.at); }
    places.forEach((p, i) => { const mv = moves[i]; if (mv) apply(p, mv, mv.pile === "disc" ? heap : mv.pile === "feet" ? FEET : deck); });
    if (merged || !prev || (fresh && gone)) return;
    const kept = keptOf(prev, now, who);
    let k = 0;
    for (const i of m.gone)
    {
        const p = old[i];
        if (!p) continue;
        if (i === m.played) out(p, from, kept ? heap : heldOf(prev, now, who) ? FEET : null, start);
        else toss(p, heap, start, (m.played >= 0 ? T.out / 2 : 0) + k++ * T.tossGap);
    }
    if (m.played >= 0) { origin = null; if (now.people[who]?.auto.length) showAuto(stage, b as Battle, who, now.people[who] as Person, deck, heap, start); }
    if (k) bump(stage, "disc", k * T.tossGap, start, T.toss * 0.8);
    else if (m.played >= 0 && kept) bump(stage, "disc", 0, start, T.out * 0.94);
}

/**
 * 「敵のターン」を見せ始めるときに呼ぶ（app.ts の showFoeTurn）。いま描いてある手札を、捨て札へ飛ばす。
 * 画面は、敵のターンが終わるまで前のラウンドのままなので、手札は隠し、捨て札の枚数も、飛んだ分だけ先に増やす
 */
export function sweepHand(stage: HTMLElement): void
{
    hurryAuto();
    if (calm() || !places.length) return;
    swept = true;
    if (last?.people[last.who]?.stay) return;               // 軽い足取り：残した手札は、捨て札へ行かない
    const start = performance.now(), heap = pileOf(stage, "disc"), count = stage.querySelector('[data-pile="disc"] b');
    showLayer();
    places.forEach((p, k) => { toss(p, heap, start, k * T.tossGap); p.el.style.visibility = "hidden"; });
    bump(stage, "disc", places.length * T.tossGap, start, T.toss * 0.8);
    if (count) count.textContent = String(Number(count.textContent) + places.length);
}

/** まん中に並べているカードを、すぐ捨て札へ飛ばす。「敵のターン」の帯と同じ場所なので、残っていると帯の文字が読めない */
function hurryAuto(): void
{
    for (const x of autos) for (const a of x.el.getAnimations()) { a.currentTime = Math.max(Number(a.currentTime), x.leave); a.playbackRate = AUTO.hurry; }
    autos = [];
}

const spanOf = (m: Move): number => m.kind === "deal" ? T.fly : T.slide;

/** 手札に残るカードを動かす。傾きや大きさは style.css の transform が受け持つので、ここでは、それに重ねる分だけを動かす */
function apply(p: Place, m: Move, pile: Pt): void
{
    if (m.kind === "slide") { run(p.el, [{ translate: m.dx + "px 0", rotate: m.turn + "deg" }, { translate: "0 0", rotate: "0deg" }], m.start, m.at, T.slide, "cubic-bezier(.2,.8,.3,1)"); return; }
    const to = middle(p), away: Pt = [pile[0] - to[0], pile[1] - to[1]], turn = away[0] < 0 ? TURN.deal : -TURN.deal;      // 左の束からは左へ、右の束からは右へ傾いて出てくる
    const frames = sample(t =>
    {
        const e = 1 - (1 - t) ** 2.2, at = curve(away, [0, 0], BOW.deal, e);      // はじめに勢いよく飛び出して、手札にそっと入る
        return { opacity: Math.min(1, t * 9), translate: px(at), rotate: mix(turn, 0, e).toFixed(1) + "deg", scale: (mix(SMALL / HAND.rest, 1, e) + 0.1 * Math.sin(Math.PI * Math.min(1, t * 1.05))).toFixed(3) };
    });
    run(p.el, frames, m.start, m.at, T.fly, "linear", "backwards");
}

/** 写しの、中のカードの傾きと大きさを外す。写し全体を動かして、大きさも一緒に決めるため */
function plain(p: Slot): HTMLElement
{
    const g = ghost(p, "hand");
    (g.firstElementChild as HTMLElement).classList.remove("hand", "sel", "rdy");
    (g.firstElementChild as HTMLElement).style.transform = "none";
    return g;
}
const pose = (p: Slot, at: Pt, rot: number, size: number): string => { const c = middle(p); return "translate(" + (at[0] - c[0]).toFixed(1) + "px," + (at[1] - c[1]).toFixed(1) + "px) rotate(" + rot.toFixed(1) + "deg) scale(" + size.toFixed(3) + ")"; };

/** 出したカードの、まん中での見せ方。pass＝止まる所、size＝止まったときの倍率、at＝始めるまでの待ち、ms＝始めてから終わるまで、stay＝そのうち、まん中で止まり終わる割合（残りで、捨て札へ飛ぶ） */
interface Stop { pass: Pt; size: number; at: number; ms: number; stay: number }
const PLAYED: Stop = { pass: PASS, size: SHOW, at: 0, ms: T.out, stay: 0.5 };

/** 出したカード：まん中へ上がって一瞬止まり、捨て札へ飛ぶ。「1戦1回」のカードは、捨て札へ行かない（heap が null）ので、その場で光って消える。返すのは、動かしている写し */
function out(p: Slot, from: Origin | null, heap: Pt | null, start: number, by: Stop = PLAYED): HTMLElement
{
    const { pass, size, at, ms, stay } = by, g = plain(p), c = middle(p), a: Origin = from ?? { x: c[0], y: HAND.foot - HAND.h * HAND.big / 2, size: HAND.big, rot: 0 }, rise = 0.3 * T.out / ms;      // rise＝まん中へ着くまでの割合。長く止めるカードも、着くまでの速さは同じにする
    const up = sample(t => ({ offset: t * rise, transform: pose(p, curve([a.x, a.y], pass, 0, 1 - (1 - t) ** 3), mix(a.rot, 0, t), mix(a.size, size, t)) }));
    if (!heap) { play(g, [...up, { offset: stay, transform: pose(p, pass, 0, size), filter: "brightness(1)" }, { opacity: 0, transform: pose(p, [pass[0], pass[1] - RISE], 0, FLASH), filter: "brightness(2.4)" }], start, at, ms); return g; }
    const down = sample(t => ({ offset: mix(stay, 1, t), opacity: t > 0.9 ? 0.5 : 1, transform: pose(p, curve(pass, heap, BOW.out, t ** 1.7), mix(0, TURN.out, t), mix(size, SMALL, t ** 0.8)) }));
    play(g, [...up, ...down], start, at, ms);
    return g;
}

/** 山札から勝手に出たカード（狂乱）：山札から1枚ずつ、まん中に並んで出てきて、捨て札へ飛ぶ */
function showAuto(stage: HTMLElement, b: Battle, who: number, me: Person, deck: Pt, heap: Pt, start: number): void
{
    const ba = atkBonus(b, who), bg = grdBonus(b, who), weak = !!b.st[who]?.ail?.weak, n = me.auto.length;      // 手札のカードと同じ数字を出す
    autos = autos.filter(x => x.el.isConnected).concat(me.auto.map((c, k) =>      // 続けて2枚めの狂乱を出したときは、まだ飛んでいる前の分も覚えておく
    {
        const box = document.createElement("div"), pass: Pt = [AUTO.mid[0] + (k - (n - 1) / 2) * AUTO.side, AUTO.mid[1]], at = AUTO.wait + k * AUTO.gap;
        box.innerHTML = cardHtml(c, -1, false, { left: 0, top: 0, act: "noop", ba, bg, weak });
        const slot: Slot = { el: box.firstElementChild as HTMLElement, x: pass[0] - HAND.w / 2, y: pass[1] - HAND.h / 2 };
        return { el: out(slot, { x: deck[0], y: deck[1], size: SMALL, rot: TURN.deal }, effDef(c)?.once ? null : heap, start, { pass, size: AUTO.size, at, ms: AUTO.ms, stay: AUTO.stay }), leave: at + AUTO.ms * AUTO.stay };
    }));
    if (me.auto.some(c => !effDef(c)?.once)) bump(stage, "disc", (n - 1) * AUTO.gap, start, AUTO.wait + AUTO.ms * 0.94);
}

/** 捨てるカード：手札の場所から、捨て札へ、小さくなりながら飛ぶ */
function toss(p: Place, heap: Pt, start: number, at: number): void
{
    const g = plain(p), c = middle(p), a: Pt = [c[0], c[1] + p.down];
    if (at > 0) run(g, [{ opacity: 1, transform: pose(p, a, p.rot, HAND.rest) }, { opacity: 1, transform: pose(p, a, p.rot, HAND.rest) }], start, 0, at, "linear");      // 自分の番が来るまでは、手札にあるまま
    play(g, sample(t => ({ opacity: t > 0.9 ? 0.5 : 1, transform: pose(p, curve(a, heap, BOW.toss, t ** 1.6), mix(p.rot, TURN.toss, t), mix(HAND.rest, SMALL, t ** 0.9)) })), start, at, T.toss);
}

/** 束の枠が、カードの出入りに合わせてはねる。数字が変わったことに気づけるように */
function bump(stage: HTMLElement, pile: "draw" | "disc", ms: number, start: number, at: number): void
{
    run(stage.querySelector('[data-pile="' + pile + '"]'), [{ scale: "1" }, { scale: "1.12", offset: 0.25 }, { scale: "1.06", offset: 0.75 }, { scale: "1" }], start, at, ms + 220, "ease-out");
}
