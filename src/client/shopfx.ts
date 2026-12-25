// 店の売り買いの動き：品物が手元へ飛び、金貨が財布と商人の間を跳ねる（2026-12-24 ユーザーが決めた）。
// 画面は操作のたびに作り直すので、動きの途中で作り直されても、同じ所から続ける（始まった時刻を覚えておく）。
// 動いている間も、操作は止めない。飛んでいる絵は押せないので、続けて売り買いできる。
import { Member } from "../core";
import { calm } from "./backdrop";
import { Pt } from "./mapshape";
import { ART, MERCHANT_AT, PURSE_AT, bagAt, ghostArt, goodAt } from "./shopview";
import { coinImg } from "./inkart";
import { Shelf, Trade, bagIndex, tradesSince } from "./trades";
import { wareArt } from "./wares";

/** 時間（ミリ秒）。待たされていると感じないよう、全部で1秒ほどにおさめる */
const T = { lift: 110, fly: 520, old: 430, coin: 400, gap: 55, pop: 280, slide: 240, end: 1200 } as const;
/** 飛ぶ金貨は、値段が高いほど多い（8コインで1枚。2〜6枚） */
const coinsFor = (n: number): number => Math.min(6, Math.max(2, Math.ceil(n / 8)));

interface Show { start: number; trades: Trade[]; from: Shelf; to: Shelf; me: number }
let last: Shelf | null = null, shows: Show[] = [], raf = 0;

/** 画面を作り直したあとに毎回呼ぶ。前と変わった所があれば、動きを始める。店の外では null を渡す */
export function mountShopFx(stage: HTMLElement, shelf: Shelf | null, me: number, members: Readonly<Record<number, Member>>): void
{
    const prev = last, now = performance.now();
    last = shelf;
    if (!shelf || calm() || prev?.key !== shelf.key) { shows = []; return; }
    const trades = tradesSince(prev, shelf, me);
    if (trades.length) shows.push({ start: now, trades, from: prev, to: shelf, me });
    shows = shows.filter(s => now - s.start < T.end);
    for (const s of shows) for (const t of s.trades) play(stage, s, t, members[t.who], Object.keys(members).length - 1);
    if (shows.length && !raf) raf = requestAnimationFrame(() => tick(stage));
    countPurse(stage, now);
}

/** 荷物の列に並ばない物（カード・レリックと、仲間が買った物）の行き先。自分なら、カードは「デッキ」のボタン、レリックは上の帯。仲間なら、左の行の顔（hud.ts） */
function homeOf(stage: HTMLElement, who: number, card: boolean): { el: HTMLElement | null; at: Pt }
{
    const row = stage.querySelector<HTMLElement>('.pl[data-p="' + who + '"]'), self = row?.classList.contains("me");
    const el = !self ? row?.querySelector<HTMLElement>(".face") ?? null : stage.querySelector<HTMLElement>(card ? '.btn[data-act="deck"]' : ".bagbar .got");
    let x = (el?.offsetWidth ?? 0) / 2, y = (el?.offsetHeight ?? 0) / 2;
    for (let e: Element | null = el; e instanceof HTMLElement && e !== stage; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    return { el, at: [x, y] };
}

/** mates＝左に並ぶ仲間の行の数（品物の置き場所が変わる） */
function play(stage: HTMLElement, s: Show, t: Trade, m: Member | undefined, mates: number): void
{
    const start = s.start, mine = t.who === s.me, a = s.from.held[t.who], b = s.to.held[t.who];
    if (!m || !a || !b) return;
    const bag = (slot: string, i: number): HTMLElement | null => stage.querySelector('[data-act="shopbag"][data-slot="' + slot + '"][data-i="' + i + '"]');
    const merchant = stage.querySelector(".talk"), purse = stage.querySelector(".purse .coin");
    if (t.t === "sell")
    {
        const k = bagIndex(a, t.slot, t.i);
        fly(stage, start, { art: wareArt(t.slot, t.id, ART.bag), from: bagAt(k), to: MERCHANT_AT, at: 0, ms: T.old, lift: 70, size: [1.1, 0.7], turn: [0, -25], gone: true });
        slide(stage, start, k, 1);
        nod(merchant, start, T.old);
        const n = coinsFor(b.coin - a.coin), at = T.old * 0.6;
        coins(stage, start, n, MERCHANT_AT, PURSE_AT, at);
        for (let i = 0; i < n; i++) nod(purse, start, at + i * T.gap + T.coin * 0.75, 5, 170);
        return;
    }
    const g = t.good, src = goodAt(g, mates, s.from.fav), land = T.lift + T.fly;
    fade(stage.querySelector('[data-spot="' + g.sid + '"]'), start, 260);
    // カードとレリックは荷物の列に並ばないので、上の帯へ。仲間が買ったものは、その人の行へ飛ばす（だれに先を越されたかが分かる）
    const slot = mine && g.kind !== "card" && g.kind !== "relic" ? g.kind : null;
    const k = slot ? bagIndex(b, slot, b.items.length - 1) : -1, home = homeOf(stage, t.who, g.kind === "card"), to = slot ? bagAt(k) : home.at;
    fly(stage, start, { art: ghostArt(g, m), from: src.at, to, at: 0, ms: land, lift: slot ? 46 : 26, size: [1, slot ? ART.bag / ART.good : g.kind === "card" ? 0.3 : 0.45], turn: [src.tilt, 0], pick: T.lift / land });
    const dest = slot ? bag(slot, slot === "item" ? b.items.length - 1 : 0) : home.el;
    if (slot) run(dest, [{ opacity: 0 }, { opacity: 0 }], start, 0, land);      // 飛んでいる間は、行き先の絵を隠す（2つに見えないように）
    run(dest, [{ scale: "1" }, { scale: "1.28" }, { scale: ".94" }, { scale: "1" }], start, land, T.pop);
    ping(stage, start, to, land);
    if (!mine) return;
    if (t.old && slot) fly(stage, start, { art: wareArt(slot, t.old, ART.bag), from: bagAt(k), to: MERCHANT_AT, at: 0, ms: T.old, lift: 60, size: [1, 0.7], turn: [0, -25], gone: true });
    else if (slot && slot !== "item") slide(stage, start, k + 1, -1);
    const n = coinsFor(Math.max(0, a.coin - b.coin));
    coins(stage, start, n, PURSE_AT, MERCHANT_AT, 0);
    for (let i = 0; i < Math.min(3, n); i++) nod(purse, start, i * T.gap * 2, 3, 130);
    nod(merchant, start, T.coin);
}

// ---------- 動きの部品 ----------
const over = (start: number, ms: number): boolean => performance.now() - start >= ms;

/** 1つの要素を動かす。start＝売り買いの時刻（もう終わっている動きは、出さない）。fill＝出番を待つ間も、はじめの形にしておくか（飛ぶ絵は、出番まで見せないので none） */
function run(el: Element | null, frames: Keyframe[], start: number, at: number, ms: number, easing = "ease-out", fill: FillMode = "backwards"): Animation | null
{
    if (!el || over(start, at + ms)) return null;
    const a = el.animate(frames, { delay: at, duration: ms, easing, fill });
    a.startTime = start;      // 「いまから」ではなく時刻で決めると、途中で画面を作り直しても、同じ所から続く
    return a;
}

/** 上へ小さく跳ねる。translate だけを動かすので、商人の息（transform）とぶつからない */
const nod = (el: Element | null, start: number, at: number, px = 6, ms = 240): void => void run(el, [{ translate: "0 0" }, { translate: "0 -" + px + "px" }, { translate: "0 0" }], start, at, ms, "ease-in-out");
const fade = (el: Element | null, start: number, at: number): void => void run(el, [{ opacity: 0 }, { opacity: 1 }], start, at, 260);

/** 荷物の列が詰まる（あく）のを、すべらせて見せる。first 番目から右が、by 個分ずれた所から動く */
function slide(stage: HTMLElement, start: number, first: number, by: 1 | -1): void
{
    const px = by * (bagAt(1)[0] - bagAt(0)[0]);
    stage.querySelectorAll('[data-act="shopbag"]').forEach((el, i) => { if (i >= first) run(el, [{ translate: px + "px 0" }, { translate: "0 0" }], start, 60, T.slide); });
}

/** size・turn＝はじめと終わりの大きさ・傾き（度）、lift＝山なりの高さ、pick＝はじめに持ち上げている時間の割合、gone＝着くころに消える、hop＝着いてから1回はねる高さ */
interface Flight { art: string; from: Pt; to: Pt; at: number; ms: number; lift: number; size: readonly [number, number]; turn: readonly [number, number]; pick?: number; gone?: boolean; hop?: number }

function fly(stage: HTMLElement, start: number, f: Flight): void
{
    if (over(start, f.at + f.ms)) return;
    const el = document.createElement("div");
    el.className = "fly"; el.setAttribute("aria-hidden", "true"); el.innerHTML = "<span>" + f.art + "</span>";
    el.style.left = f.from[0] + "px"; el.style.top = f.from[1] + "px";
    const pick = f.pick ?? 0, hop = f.hop ? 0.3 : 0, dx = f.to[0] - f.from[0], dy = f.to[1] - f.from[1], frames: Keyframe[] = [];
    // 山なりの道は、細かく区切った点をつないで作る（ブラウザの動きには、曲がった道が無いため）
    for (let i = 0; i <= 16; i++)
    {
        const t = i / 16, q = Math.min(1, Math.max(0, (t - pick) / (1 - pick - hop))), e = q * q * (3 - 2 * q), r = hop ? Math.max(0, (t - 1 + hop) / hop) : 0;
        const up = pick ? Math.min(1, t / pick) * (1 - e) : 0;      // 持ち上げた分は、着くまでに戻す
        const x = dx * e, y = dy * e - f.lift * 4 * e * (1 - e) - 10 * up - (f.hop ?? 0) * 4 * r * (1 - r);
        frames.push({ offset: t, opacity: f.gone ? Math.min(1, (1 - t) * 5) : 1, transform: "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + (f.turn[0] + (f.turn[1] - f.turn[0]) * e).toFixed(1) + "deg) scale(" + ((f.size[0] + (f.size[1] - f.size[0]) * e) * (1 + 0.14 * up)).toFixed(3) + ")" });
    }
    stage.append(el);
    const a = run(el, frames, start, f.at, f.ms, "linear", "none");
    if (a) a.onfinish = () => el.remove();
}

/** 金貨を、少しずつずらして飛ばす。着いた所で1回はねてから消える */
function coins(stage: HTMLElement, start: number, n: number, from: Pt, to: Pt, at: number): void
{
    for (let i = 0; i < n; i++)
    {
        const off = (i % 3 - 1) * 9;      // 同じ所に重ならないように、着く場所を散らす
        fly(stage, start, { art: coinImg(32), from, to: [to[0] + off, to[1] + (i % 2) * 5], at: at + i * T.gap, ms: T.coin, lift: 74 + (i % 3) * 16, size: [1, 0.9], turn: [0, 200 + i * 40], gone: true, hop: 12 });
    }
}

/** 着いた所に広がる、金色の光 */
function ping(stage: HTMLElement, start: number, p: Pt, at: number): void
{
    if (over(start, at + T.pop)) return;
    const el = document.createElement("div");
    el.className = "ping"; el.style.left = p[0] + "px"; el.style.top = p[1] + "px";
    stage.append(el);
    const a = run(el, [{ opacity: 0.95, transform: "scale(.3)" }, { opacity: 0, transform: "scale(1.5)" }], start, at, T.pop, "ease-out", "none");
    if (a) a.onfinish = () => el.remove();
}

// ---------- 財布の数字 ----------
function tick(stage: HTMLElement): void
{
    raf = 0;
    if (countPurse(stage, performance.now())) raf = requestAnimationFrame(() => tick(stage));
}

/** 財布の数字を、金貨の動きに合わせて数え上げる（下げる）。まだ途中なら true。続けて売り買いしたときは、最後の分だけを数える */
function countPurse(stage: HTMLElement, now: number): boolean
{
    const s = shows[shows.length - 1], el = stage.querySelector(".purse b"), a = s?.from.held[s.me]?.coin, b = s?.to.held[s.me]?.coin;
    if (!s || !el || a === undefined || b === undefined || a === b) return false;
    const wait = b > a ? T.old * 0.6 + T.coin * 0.75 : 0, q = Math.min(1, Math.max(0, (now - s.start - wait) / 320));
    el.textContent = String(Math.round(a + (b - a) * q));
    return q < 1;
}
