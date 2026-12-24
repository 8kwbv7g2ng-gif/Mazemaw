// 戦闘の動き（仮の見た目）：合成（錬金：錬成陣の上で2枚が溶けて混ざり、1枚になる）、エネルギーが増えた（光が飛んで、丸がともる）、状態異常が付いた（マークがはねる）。
// 何が起きたかは battlediff.ts が状態の差から見つけ、ここは見せるだけ。動いている間も操作は止めない。
// 画面の中身は操作のたびに作り直されるので、飛ぶ絵は消えない1枚の重ね（layer）に置く。作り直された物（手札・丸・マーク）の動きは、始まった時刻を覚えておき、同じ所から続ける（holds）。
import { Battle, mergeText } from "../core";
import { circleSvg } from "./alchemy";
import { calm } from "./backdrop";
import { Merge, Shot, ailsGained, energyGain, mergeOf, playedOf, snap } from "./battlediff";
import { Pt, seeded } from "./mapshape";
import { brush } from "./marks";
import { SIZE, SKIN } from "./skin";

/**
 * 時間（ミリ秒）。合成は、錬金しているように見せる（2026-12-24 ユーザー。変更前は、2枚が中央でぶつかるだけで、手札に入るまで 1010。5つの見本は Tools/style-samples/merge-look/）。
 * meet で2枚が錬成陣の左右に並び、melt で金に溶けだし、pour で中央に混ざり、hit で新しいカードが生まれ、hold まで見せて、land で手札に入る。end は暗い幕が明けるまで
 */
const MERGE = { meet: 260, melt: 340, pour: 640, hit: 860, hold: 1120, land: 1320, end: 1540 } as const;
/** エネルギー：fly＝光が飛ぶ時間、gap＝次の光までの間、pop＝丸がはねる時間、turn＝番の始まりに待つ時間（敵の攻撃の数字と重ならないように） */
const ENERGY = { fly: 400, gap: 90, pop: 300, turn: 450 } as const;
const MARK_POP = 340;
const SPARKS = 6;                       // 1回に飛ばす光の上限（それより多く増えても、数字で分かる）
const CARD: Pt = [104, 136];            // カードの大きさ（style.css の .card）
const MEET: Pt = [400, 216];            // 錬成陣のまん中（手札の上、画面の中央）
const APART = 112;                      // 溶ける前に、2枚が左右に並ぶ幅
const DROPS = 6, BUBBLES = 9;           // 1枚から落ちるしずくの数、煮えている間の泡の数

/** 作り直される要素の動き。画面を作り直すたびに find で探し直して、続きから動かす */
interface Hold { tag: "merge" | "energy" | "mark"; find: () => Element | null | undefined; frames: Keyframe[]; start: number; at: number; ms: number; easing: string }

/** 手札のカードと、その場所。場所は画面にあるうちに測る（作り直されて外れた要素からは、測れない） */
interface Slot { el: HTMLElement; x: number; y: number }

let last: Shot | null = null, cards: Slot[] = [], layer: HTMLElement | null = null, holds: Hold[] = [];

/**
 * 戦闘の画面を作り直したあとに毎回呼ぶ。前と変わった所があれば、動きを始める。戦闘の外では b を渡さない。
 * hit＝自分の攻撃が当たるまでの秒数（攻撃で付いたもの・増えたものは、当たった瞬間に見せる）。合成を見せたら true（いつもの浮かぶ数字は出さなくてよい）
 */
export function mountBattleFx(stage: HTMLElement, b: Battle | null | undefined, who: number, hit: number): boolean
{
    const prev = last?.who === who ? last : null, old = cards;
    last = b ? snap(b, who) : null;
    cards = b ? Array.from(stage.querySelectorAll<HTMLElement>("#stage>.card[data-i]"), el => ({ el, x: el.offsetLeft, y: el.offsetTop })) : [];
    if (!last || calm()) { layer?.remove(); layer = null; holds = []; return false; }
    if (!layer) { layer = document.createElement("div"); layer.className = "bfx"; layer.inert = true; layer.setAttribute("aria-hidden", "true"); }
    layer.hidden = stage.querySelector(".over") !== null;      // 持ち物などの画面を開いている間は、その上にかぶせない
    stage.append(layer);
    const now = last, start = performance.now(), merge = prev ? mergeOf(prev, now, who) : null;
    if (merge || (prev && JSON.stringify(prev.people[who]?.hand) !== JSON.stringify(now.people[who]?.hand))) drop("merge");      // できたカードをすぐ使ったときは、合成の動きをそこで終える
    if (merge && prev) showMerge(prev, now, merge, old, start);
    showEnergy(stage, prev, now, old, start, hit * 1000);
    if (prev) showMarks(stage, prev, now, start, hit * 1000);
    holds = holds.filter(h => start < h.start + h.at + h.ms);
    for (const h of holds) run(h.find(), h.frames, h.start, h.at, h.ms, h.easing);
    return merge !== null;
}

function drop(tag: Hold["tag"]): void
{
    holds = holds.filter(h => h.tag !== tag);
    layer?.querySelectorAll("." + tag).forEach(e => e.remove());
}

// ---------- 合成 ----------
function showMerge(prev: Shot, now: Shot, m: Merge, old: readonly Slot[], start: number): void
{
    const a = old[m.main], b = old[m.sub], made = cards[cards.length - 1], hand = prev.people[now.who]?.hand;
    if (!a || !b || !made || !hand) return;
    const veil = put("veil merge", [MEET[0], MEET[1] - 24]), left = a.x <= b.x;
    play(veil, [{ opacity: 0 }, { opacity: 1, offset: 0.22 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], start, 0, MERGE.end);
    // 錬成陣：線が順に描かれ（合成モードのシアン）、カードが溶けると金に変わり、新しいカードが生まれると、外へ広がって消える
    const rand = seeded(start), circle = put("circle merge", MEET, circleSvg(rand)), svg = circle.firstElementChild, lines = Array.from(svg?.children ?? []);
    const turn = (deg: number, size: number): string => "rotate(" + deg + "deg) scale(" + size + ")";
    play(circle, [{ transform: turn(-40, 0.94), easing: "ease-out" }, { transform: turn(-8, 1), offset: 0.3, easing: "ease-in" }, { transform: turn(58, 1), offset: MERGE.hit / (MERGE.hit + 300), easing: "ease-out" }, { opacity: 0, transform: turn(84, 1.3) }], start, 0, MERGE.hit + 300);
    run(svg, [{ color: SKIN.cyan }, { color: SKIN.gold }], start, MERGE.melt, 220, "ease-in", "both");
    lines.forEach((l, i) => run(l, [{ opacity: 0 }, { opacity: 1 }], start, 30 + i * 11, 70, "linear", "both"));
    // 2枚：手札から持ち上がって陣の左右に並び、金に光って、とろりと溶けて、中央へ流れこむ
    for (const [c, side] of [[a, left ? -1 : 1], [b, left ? 1 : -1]] as const)
    {
        const g = ghost(c, "merge"), at: Pt = [MEET[0] + side * APART, MEET[1] - 4], dx = at[0] - c.x - CARD[0] / 2, dy = at[1] - c.y - CARD[1] / 2, gone = MERGE.melt + 170;
        run(g.firstElementChild, [{ transform: FLAT }], start, 0, MERGE.meet, "ease-out", "both");      // 扇の傾きと、選んで上がっていた分を戻す
        play(g, [
            { transform: "none", filter: golden(0), easing: "cubic-bezier(.2,.8,.3,1)" },
            { transform: move(dx, dy, side * 3), filter: golden(0), offset: MERGE.meet / gone },
            { transform: move(dx, dy, side * 3), filter: golden(.4), offset: MERGE.melt / gone },
            { opacity: 0, transform: move(dx, dy + 3, side * 2), filter: golden(.9) },
        ], start, 0, gone);
        const melt = put("melt merge", at, "<i></i>"), len = MERGE.pour + 40 - MERGE.melt;
        play(melt, [{ opacity: 0, transform: "none" }, { opacity: 0.9, transform: "translate(0px,3px)", offset: 0.32 }, { opacity: 1, transform: "translate(" + side * -6 + "px,14px)", offset: 0.55, easing: "cubic-bezier(.6,0,.9,.6)" }, { transform: "translate(" + -side * APART + "px,4px)" }], start, MERGE.melt, len);
        run(melt.firstElementChild, [
            { borderRadius: "8px 8px 8px 8px/8px 8px 8px 8px", transform: "rotate(" + side * 3 + "deg) scale(1)" },
            { borderRadius: "34px 26px 52px 44px/22px 34px 60px 74px", transform: "rotate(" + side * 2 + "deg) scale(.96,.97)", offset: 0.3 },
            { borderRadius: "56px 46px 50px 54px/84px 78px 54px 50px", transform: "scale(.76,.6)", offset: 0.55 },
            { borderRadius: "52px 52px 52px 52px/68px 68px 68px 68px", transform: "scale(.46,.3)" },
        ], start, MERGE.melt, len, "ease-in", "both");
        for (let i = 0; i < DROPS; i++)      // しずく：カードの下のほうから落ちて、弧をえがいて中央へ
        {
            const from: Pt = [at[0] + (rand() - 0.5) * 80, at[1] + 10 + rand() * 50], x = MEET[0] - from[0], y = MEET[1] - from[1], sag = 34 + rand() * 40, drop = put("drop merge", from), size = 0.6 + rand() * 0.7;
            play(drop, Array.from({ length: 9 }, (_, j) => { const t = j / 8, e = t * t; return { opacity: Math.min(1, t * 5), transform: "translate(" + (x * e).toFixed(1) + "px," + (y * e + Math.sin(Math.PI * Math.sqrt(t)) * sag).toFixed(1) + "px) scale(" + (size * (1 - 0.35 * t)).toFixed(2) + ")" }; }), start, MERGE.melt + 60 + i * 22, 270);
        }
    }
    // 中央：流れこんだ金が、1つの玉になって煮え、縮んでから、はじける
    const boil = MERGE.pour - 70, orb = put("orb merge", MEET, "<i></i>"), life = MERGE.hit + 90 - boil, when = (t: number): number => (t - boil) / life;
    play(orb, [{ transform: "scale(.15)", easing: "ease-out" }, { transform: "scale(1.15,.9)", offset: when(MERGE.pour + 40) }, { transform: "scale(.94,1.12)", offset: when(MERGE.pour + 95) }, { transform: "scale(1.16,.98)", offset: when(MERGE.pour + 150) }, { transform: "scale(.6)", offset: when(MERGE.hit - 15), easing: "ease-out" }, { opacity: 0, transform: "scale(2.6)" }], start, boil, life);
    run(orb.firstElementChild, [{ borderRadius: "50%" }, { borderRadius: "58% 42% 46% 54%/48% 56% 44% 52%" }, { borderRadius: "44% 56% 58% 42%/56% 46% 54% 44%" }, { borderRadius: "50%" }], start, boil, life, "linear", "both");
    for (let i = 0; i < BUBBLES; i++)
    {
        const size = 0.5 + rand() * 0.9, x = (rand() - 0.5) * 60;
        play(put("bubble merge", [MEET[0] + x, MEET[1] - 14 - rand() * 14]), [{ opacity: 0, transform: "scale(" + size * 0.3 + ")" }, { opacity: 1, transform: "translate(" + (x * 0.3).toFixed(1) + "px,-22px) scale(" + size + ")", offset: 0.5 }, { opacity: 0, transform: "translate(" + (x * 0.5).toFixed(1) + "px,-52px) scale(" + size * 1.35 + ")" }], start, boil + 20 + i * 24, 280);
    }
    // 生まれるとき：金の光が広がり、筆の線がはじけ、湯気が立つ
    play(put("glow merge", MEET), [{ opacity: 0, transform: "scale(.3)" }, { opacity: 0.55, transform: "scale(.7)", offset: 0.35 }, { opacity: 1, transform: "scale(1.05)", offset: 0.55 }, { opacity: 0, transform: "scale(1.25)" }], start, MERGE.melt + 60, 1000);
    play(put("burst merge", MEET, burst()), [{ opacity: 1, transform: "scale(.45)" }, { opacity: 1, transform: "scale(1)", offset: 0.45 }, { opacity: 0, transform: "scale(1.16)" }], start, MERGE.hit, 400);
    for (const [x, size, late] of [[-58, 1, 0], [52, 1.2, 50], [-16, 0.8, 90], [22, 0.9, 20]] as const)
        play(put("steam merge", [MEET[0] + x, MEET[1] - 20]), [{ opacity: 0, transform: "scale(" + size * 0.5 + ")" }, { opacity: 0.85, transform: "translate(" + x * 0.35 + "px,-34px) scale(" + size + ")", offset: 0.3 }, { opacity: 0, transform: "translate(" + x * 0.8 + "px,-104px) scale(" + size * 1.7 + ")" }], start, MERGE.hit + late, 620, "ease-out");
    // できたカード：大きく出て、少し見せてから、手札の自分の場所へ
    const g = ghost(made, "merge"), dx = MEET[0] - made.x - CARD[0] / 2, dy = MEET[1] - made.y - CARD[1] / 2, len = MERGE.land - MERGE.hit, at = (t: number): number => (t - MERGE.hit) / len;
    g.style.zIndex = "3";
    run(g.firstElementChild, [{ transform: FLAT, offset: 0 }, { transform: FLAT, offset: at(MERGE.hold) }], start, MERGE.hit, len, "linear", "both");      // 着くときに、扇の傾きになる
    play(g, [
        { transform: move(dx, dy, 0, 0.35), filter: golden(1), easing: "ease-out" },
        { transform: move(dx, dy, 0, 1.26), filter: golden(.4), offset: at(MERGE.hit + 90), easing: "ease-in-out" },
        { transform: move(dx, dy, 0, 1.12), filter: golden(0), offset: at(MERGE.hit + 210) },
        { transform: move(dx, dy, 0, 1.12), filter: golden(0), offset: at(MERGE.hold), easing: "cubic-bezier(.5,0,.4,1)" },
        { transform: "none", filter: golden(0) },
    ], start, MERGE.hit, len);
    const say = put("say merge", [MEET[0], MEET[1] - 104]);
    say.textContent = mergeText(hand[m.main] ?? m.made, hand[m.sub] ?? m.made, m.made);
    play(say, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1.12)", offset: 0.14 }, { opacity: 1, transform: "scale(1)", offset: 0.24 }, { opacity: 1, transform: "scale(1)", offset: 0.8 }, { opacity: 0, transform: "scale(1)" }], start, MERGE.hit + 40, MERGE.end - MERGE.hit - 100);      // 暗い幕より先に消す（後ろの文字と重なって読めなくなるため）
    // 手札：残ったカードは、前の場所から詰まる。できたカードは、絵が着くまで隠す
    const n = cards.length - 1;
    hold("merge", () => cards[n]?.el, [{ opacity: 0 }, { opacity: 0 }], start, 0, MERGE.land);
    m.rest.forEach((from, to) =>
    {
        const x = old[from], y = cards[to];
        if (x && y) hold("merge", () => cards[to]?.el, [{ translate: x.x - y.x + "px " + (x.y - y.y) + "px" }, { translate: "0 0" }], start, 60, 260);
    });
}

/** 手札のカードの、傾きも上げ下げも無い形（style.css の .card の transform と同じ並び） */
const FLAT = "rotate(0deg) translateY(0px)";
/** カードが金に光る度合い（0＝いつもの色、1＝まぶしい金） */
const golden = (k: number): string => "sepia(" + k + ") saturate(" + (1 + 2.2 * k) + ") brightness(" + (1 + 1.3 * k) + ")";
const move = (x: number, y: number, deg: number, size = 1): string => "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + deg.toFixed(1) + "deg) scale(" + size + ")";

/** はじける筆の線。毎回ちがう向きに散らばる（並びに意味は無いので、時刻を種にする） */
function burst(): string
{
    const rand = seeded(performance.now()), n = 15;
    const rays = Array.from({ length: n }, (_, i) =>
    {
        const t = (i + rand() * 0.7) / n * Math.PI * 2, x = Math.cos(t), y = Math.sin(t), r0 = 74 + rand() * 14, r1 = r0 + 26 + rand() * 44, bend = (rand() - 0.5) * 8;
        const mid = (r0 + r1) / 2, d = brush([[x * r0, y * r0], [x * mid - y * bend, y * mid + x * bend], [x * r1, y * r1]], 4 + rand() * 4, rand, 0.5);
        return '<path d="' + d + '" fill="' + (i % 3 ? SKIN.gold : SKIN.ink) + '"/>';
    }).join("");
    return '<svg width="320" height="320" viewBox="-160 -160 320 320">' + rays + "</svg>";
}

// ---------- エネルギー ----------
function showEnergy(stage: HTMLElement, prev: Shot | null, now: Shot, old: readonly Slot[], start: number, hit: number): void
{
    const who = now.who, turned = prev !== null && prev.turn !== now.turn, played = prev ? playedOf(prev, now, who) : -1, card = old[played];
    const giver = prev && played < 0 ? Object.keys(now.people).map(Number).find(p => p !== who && playedOf(prev, now, p) >= 0) : undefined;
    // 光の出る所：出したカード → カードをくれた仲間の欄 → 番の始まりは自分のキャラ → どれでもなければ、アイテムを使った「持ち物」のボタン
    const from: Pt = card ? [card.x + CARD[0] / 2, card.y + CARD[1] / 2] : giver !== undefined ? frame(giver) : !prev || turned ? [185, 150] : frame(who, 57);
    const wait = turned || !prev ? ENERGY.turn : hit, mine = energyGain(prev, now, who);
    if (mine > 0)
    {
        const energy = now.people[who]?.energy ?? 0, dot = (k: number): Element | null | undefined => stage.querySelectorAll(".en i")[k], n = Math.min(SPARKS, mine, energy);
        for (let k = 0; k < n; k++)
        {
            const i = energy - n + k, el = dot(i), at = wait + k * ENERGY.gap;
            if (!el) continue;
            const to = spot(stage, el);
            spark(from, to, start, at, k);
            hold("energy", () => dot(i), [{ opacity: 0.15 }, { opacity: 0.15 }], start, 0, at + ENERGY.fly);
            hold("energy", () => dot(i), [{ scale: "1" }, { scale: "2.1" }, { scale: ".85" }, { scale: "1" }], start, at + ENERGY.fly, ENERGY.pop);
        }
        const end = dot(energy - 1);
        if (end) plus(mine, [spot(stage, end)[0] + 26, spot(stage, end)[1]], start, wait + ENERGY.fly);
    }
    // 仲間にあげた分（番の始まりの分は、自分の分だけを見せる）
    if (prev && !turned) for (const p of Object.keys(now.people).map(Number)) if (p !== who)
    {
        const n = energyGain(prev, now, p), to = frame(p);
        if (n <= 0) continue;
        for (let k = 0; k < Math.min(SPARKS, n); k++) spark(from, to, start, wait + k * ENERGY.gap, k);
        plus(n, [to[0], to[1] + 6], start, wait + ENERGY.fly);
    }
}

/** 上の欄（人 p）の場所。dx＝まん中からのずれ */
const frame = (p: number, dx = 0): Pt => [12 + p * 196 + 94 + dx, 40];

/** 光の粒が、山なりに飛んで、着いた所で輪が広がる */
function spark(from: Pt, to: Pt, start: number, at: number, k: number): void
{
    const el = put("spark energy", from), dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1, bow = Math.min(60, len * 0.28) * (k % 2 ? -0.6 : 1), frames: Keyframe[] = [];
    for (let i = 0; i <= 14; i++)      // 曲がった道は、細かく区切った点をつないで作る
    {
        const t = i / 14, e = t * t * (3 - 2 * t), side = Math.sin(Math.PI * e) * bow;
        frames.push({ offset: t, opacity: Math.min(1, t * 6), transform: "translate(" + (dx * e + dy / len * side).toFixed(1) + "px," + (dy * e - dx / len * side).toFixed(1) + "px) rotate(" + Math.round(Math.atan2(dy, dx) * 180 / Math.PI) + "deg) scale(" + (1.35 - 0.5 * e).toFixed(2) + ")" });
    }
    play(el, frames, start, at, ENERGY.fly);
    ring(to, start, at + ENERGY.fly, SKIN.gold, "energy");
}

/** 増えた数（＋2）を、大きく出す */
function plus(n: number, p: Pt, start: number, at: number): void
{
    const el = put("plus energy", p);
    el.textContent = "＋" + n;
    play(el, [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1.3)", offset: 0.15 }, { opacity: 1, transform: "scale(1)", offset: 0.3 }, { opacity: 1, transform: "scale(1)", offset: 0.75 }, { opacity: 0, transform: "translateY(-8px)" }], start, at, 950);
}

// ---------- 状態異常のマーク ----------
function showMarks(stage: HTMLElement, prev: Shot, now: Shot, start: number, hit: number): void
{
    for (const { key, fresh } of ailsGained(prev, now))
    {
        const find = (): HTMLElement | null => stage.querySelector('[data-ail="' + key + '"]'), el = find();
        if (!el) continue;
        if (fresh && hit > 0) hold("mark", find, [{ opacity: 0 }, { opacity: 0 }], start, 0, hit);      // 攻撃が当たるまでは、まだ付いていない
        hold("mark", find, [{ scale: fresh ? ".2" : "1" }, { scale: "1.45" }, { scale: ".92" }, { scale: "1" }], start, hit, MARK_POP);
        ring(spot(stage, el), start, hit + 40, getComputedStyle(el).borderTopColor, "mark");
    }
}

// ---------- 動きの部品 ----------
/** 舞台（800×450）の上での、要素のまん中。舞台は画面に合わせて拡大されているので、その分を戻す */
function spot(stage: HTMLElement, el: Element): Pt
{
    const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect(), k = s.width / SIZE.stageW;
    return [(r.left + r.width / 2 - s.left) / k, (r.top + r.height / 2 - s.top) / k];
}

/** 重ねの上に、p をまん中にして置く（CSS で、幅も高さも 0 の箱から、まん中にそろえる） */
function put(cls: string, p: Pt, html = ""): HTMLElement
{
    const el = document.createElement("div");
    el.className = cls; el.style.left = p[0] + "px"; el.style.top = p[1] + "px"; el.innerHTML = html;
    layer?.append(el);
    return el;
}

/** 手札のカードの写しを、同じ場所に置く */
function ghost(card: Slot, tag: Hold["tag"]): HTMLElement
{
    const w = document.createElement("div"), c = card.el.cloneNode(true) as HTMLElement;
    w.className = "ghost " + tag; w.style.left = card.x + "px"; w.style.top = card.y + "px";
    c.removeAttribute("data-act"); c.style.left = c.style.top = "0";
    w.append(c); layer?.append(w);
    return w;
}

function ring(p: Pt, start: number, at: number, color: string, tag: Hold["tag"]): void
{
    const el = put("ring2 " + tag, p);
    el.style.borderColor = color;
    play(el, [{ opacity: 1, transform: "scale(.3)" }, { opacity: 0, transform: "scale(1.6)" }], start, at, 360, "ease-out");
}

const hold = (tag: Hold["tag"], find: Hold["find"], frames: Keyframe[], start: number, at: number, ms: number, easing = "ease-out"): void => void holds.push({ tag, find, frames, start, at, ms, easing });

/** 要素を動かす。「いまから」ではなく時刻で決めるので、途中で画面を作り直しても、同じ所から続く */
function run(el: Element | null | undefined, frames: Keyframe[], start: number, at: number, ms: number, easing: string, fill: FillMode = "none"): Animation | null
{
    if (!el) return null;
    const a = el.animate(frames, { delay: at, duration: ms, easing, fill });
    a.startTime = start;
    return a;
}

/** 重ねの上の絵を動かし、終わったら消す。出番が来るまでは見せない（.bfx の子は、はじめは透明） */
function play(el: HTMLElement, frames: Keyframe[], start: number, at: number, ms: number, easing = "linear"): void
{
    const shown = frames.map(f => ({ opacity: 1, ...f })), a = run(el, shown, start, at, ms, easing);
    if (a) a.onfinish = () => el.remove();
}
