// 手札を持ち上げて出す操作（Slay the Spire 2 の操作を参考に、2026-12-25 ユーザーの指示で足した。見た目は仮）。
//   マウス：乗せると大きく見える（style.css の :hover）。つかんで動かすと、カードが付いてくる。
//   指：押している間、大きく見える。横へすべらせると、隣のカードに移る。上へ動かすと、持ち上がる。長く押して離しても、出ない（読んだだけ）。
//   線（HAND.line）より上で離すと出る。敵1体をねらうカードは、手札の上に残り、矢印が伸びる。手札のほうへ戻して離す・右クリック・Esc で、やめる。
// 短く押して出す操作（設定の「カードの出し方」）は、いままでどおり app.ts の onClick が受け持つ。
// 持っている間も、仲間の操作で画面は作り直される。持っているカードは写しにして、作り直しで消えない要素（data-keep）に置く。
import type { Card } from "../core";
import { calm } from "./backdrop";
import { aimsOne } from "./handfan";
import { WALL_NOTE } from "./traitview";
import { leaveFrom } from "./handfx";
import { HAND, SIZE, SKIN } from "./skin";

/** 手札の操作が、ゲームに聞くこと・頼むこと */
export interface HandHost
{
    /** 手札の i 枚目。上に別の画面が開いているときは undefined */
    card(i: number): Card | undefined;
    /** 持ち上げて出してよいか。合成する2枚を選んでいる間は false（大きくして読むのは、いつでもできる） */
    movable(): boolean;
    /** 出せないなら、その理由。出せるなら空 */
    refusal(i: number): string;
    /** 敵を選んでいないときに、ねらう敵 */
    target(): number;
    /** 敵 i の上で離したとき、本当に当たる敵。通せんぼする敵がいると、その敵になる */
    reach(i: number): number;
    /** 手札を並べる、まん中 */
    mid(): number;
    /** 手札の今の状態の印。カードを出すと変わる（同じカードが並んでいると、番号と中身だけでは、出せたか分からない） */
    stamp(): string;
    /** 出す。true なら、もう結果が出ている。false なら、ホストの返事待ち */
    play(i: number, foe: number | null): boolean;
    /** 下の帯のひとこと。null で元に戻す */
    tell(text: string | null): void;
}

/** SLOP・SLIDE＝マウスと指で、これより動いたら、押したのではなく動かした（舞台の値。指は、押すだけでも少しずれるので、大きくする）。READ＝これより長く押したら、読むために押した（ミリ秒）。BACK＝手札へ戻る時間。WAIT＝ホストの返事を待つ上限 */
const SLOP = 6, SLIDE = 12, READ = 320, BACK = 170, WAIT = 1500;
const FOLLOW = 26;                      // 指やマウスに付いてくる速さ（1秒あたり。大きいほど、ぴったり付いてくる）
const LEAN = { max: 16, per: 1.1, ease: 0.7 };      // 動かした向きへの傾き（度）：上限・1コマに動いた長さあたり・なじむ速さ
const FOE_PAD = 10;                     // 敵の枠の上に足す、ねらえる所（頭の上の印のあたりで離しても、当たるように）
const ARROW = { head: 24, wing: 15, root: 2, grow: 4.5, shake: 0.7, bow: 0.12, up: 12 };      // 矢印：先の長さと半分の幅・根元の太さ・先へ行くほど太くなる量・線のゆれ・曲がり具合・上へふくらむ量

/** 持っているカード。x・y はカードのまん中（舞台の値）で、行き先（tx・ty・size）へなめらかに近づく。foe＝ねらっている敵、shut＝後ろの敵をねらおうとして、通せんぼされている、stamp＝出そうとしたときの、手札の印 */
interface Held { box: HTMLElement; body: HTMLElement; x: number; y: number; tx: number; ty: number; size: number; to: number; rot: number; armed: boolean; aims: boolean; foe: number | null; shut: boolean; state: "held" | "sent" | "back"; stamp: string }
/** 押している指（マウス）。i＝手札の番号、key＝その中身（作り直されたとき、同じカードかを見る） */
interface Press { id: number; touch: boolean; i: number; key: string; x0: number; y0: number; x: number; y: number; at: number; moved: boolean; own: boolean }

let stage: HTMLElement, host: HandHost, press: Press | null = null, held: Held | null = null, raf = 0, before = 0, timer = 0, mute = 0;

const cards = (): HTMLElement[] => Array.from(stage.querySelectorAll<HTMLElement>("#stage>.card.hand"));
const keyOf = (c: Card | undefined): string => c ? JSON.stringify(c) : "";
/** 画面の座標を、舞台（800×450）の値にする */
function toStage(e: { clientX: number; clientY: number }): [number, number]
{
    const r = stage.getBoundingClientRect(), k = r.width / SIZE.stageW;
    return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
}

export function initHand(on: HTMLElement, h: HandHost): void
{
    stage = on; host = h;
    on.addEventListener("pointerdown", onDown);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", e => { if (press?.id === e.pointerId) cancelHand(); });
    addEventListener("blur", () => void cancelHand());
    on.addEventListener("contextmenu", e => { if (cancelHand() || (e.target as HTMLElement).closest(".card.hand")) e.preventDefault(); });      // 指の長押しで、ブラウザのメニューを出さない
    on.addEventListener("click", e => { if (performance.now() < mute) { e.stopPropagation(); mute = 0; } }, true);                         // 持ち上げて離したあとの click で、もう1枚出さない
}

/** 画面を作り直したあとに、毎回呼ぶ。持っているカードを隠し直す。手札が変わって、もう無いカードなら、手を離す */
export function mountHand(): void
{
    if (!press && !held) return;
    const list = cards(), same = press !== null && list.length > 0 && (held?.state === "sent" ? held.stamp === host.stamp() : keyOf(host.card(press.i)) === press.key);
    if (!same) { if (held) drop(); press = null; return; }
    if (held) { list[(press as Press).i]?.classList.add("out"); if (held.state === "held") hint(held); }
    else if ((press as Press).touch) list[(press as Press).i]?.classList.add("lift");
}

/** 持ち上げるのをやめて、手札に戻す。持っていなければ false */
export function cancelHand(): boolean
{
    const busy = held?.state === "held";
    if (busy) back(); else if (press && !held) { unlift(); press = null; }
    return busy;
}

function unlift(): void { stage.querySelectorAll(".card.lift").forEach(e => e.classList.remove("lift")); }

function onDown(e: PointerEvent): void
{
    mute = 0;
    if (held || !e.isPrimary || e.button !== 0) return;      // 2本めの指では、つかまない
    unlift(); press = null;
    const el = (e.target as HTMLElement).closest<HTMLElement>("#stage>.card.hand");
    if (!el || stage.classList.contains("won")) return;
    const i = Number(el.dataset.i), key = keyOf(host.card(i)), [x, y] = toStage(e), own = el.dataset.act === "card";      // own＝自分の手札（観戦中は、見るだけ）
    if (own && !key) return;
    press = { id: e.pointerId, touch: e.pointerType !== "mouse", i, key, x0: x, y0: y, x, y, at: performance.now(), moved: false, own };
    if (press.touch) el.classList.add("lift");
}

function onMove(e: PointerEvent): void
{
    if (!press || press.id !== e.pointerId || held?.state === "sent" || held?.state === "back") return;
    const p = press;
    if (!p.touch && e.buttons === 0) { if (!cancelHand()) press = null; return; }      // 画面の外でボタンを離したとき（離したことが届かない）
    [p.x, p.y] = toStage(e);
    if (held) { aim(held); return; }
    if (!p.moved && Math.hypot(p.x - p.x0, p.y - p.y0) < (p.touch ? SLIDE : SLOP)) return;
    p.moved = true;
    if (p.own && host.movable() && (!p.touch || p.y < Math.min(HAND.pick, p.y0 - SLIDE))) { pickUp(p, e.pointerId); return; }
    if (p.touch) slideTo(p);
}

/** 指を横へすべらせたら、その下のカードに移る（1枚ずつ押し直さずに読めるように）。カードは右の物ほど上に重なるので、左のはしが指より左にある、いちばん右のカードが、見えているカード */
function slideTo(p: Press): void
{
    const list = cards(), edge = HAND.w * (1 - HAND.rest) / 2, i = Math.max(0, list.filter(el => el.offsetLeft + edge <= p.x).length - 1);
    if (i === p.i) return;
    unlift(); list[i]?.classList.add("lift");
    p.i = i; p.key = keyOf(host.card(i));
}

function pickUp(p: Press, id: number): void
{
    const el = cards()[p.i], c = host.card(p.i);
    if (!el || !c) return;
    try { stage.setPointerCapture(id); } catch { /* もう離れていれば、次の pointerup か cancel で終わる */ }
    const box = document.createElement("div"), body = el.cloneNode(true) as HTMLElement;
    box.className = "holding"; box.dataset.keep = "1"; box.inert = true;
    body.classList.remove("lift", "hand", "rdy", "sel"); body.removeAttribute("data-act"); body.removeAttribute("style");
    box.innerHTML = '<svg width="' + SIZE.stageW + '" height="' + SIZE.stageH + '" viewBox="0 0 ' + SIZE.stageW + " " + SIZE.stageH + '"></svg><div class="aim" hidden></div>';
    box.append(body); stage.append(box); stage.classList.add("holding-on");
    unlift(); el.classList.add("out");
    const y = HAND.foot - HAND.h * HAND.big / 2;      // 大きく見えていた所から始める
    held = { box, body, x: el.offsetLeft + HAND.w / 2 + (parseFloat(el.style.getPropertyValue("--in")) || 0), y, tx: p.x, ty: p.y, size: HAND.big, to: HAND.held, rot: 0, armed: false, aims: aimsOne(c), foe: null, shut: false, state: "held", stamp: "" };
    aim(held); hint(held);
    before = performance.now(); raf = requestAnimationFrame(follow);
}

/** 指の場所から、カードの行き先と、ねらう敵を決める */
function aim(h: Held): void
{
    const p = press as Press, armed = p.y < HAND.line, was = h.armed, foe = h.foe, shut = h.shut, dock = armed && h.aims, over = dock ? foeAt(p.x, p.y) : null;
    h.armed = armed;
    h.foe = !dock ? null : over === null ? host.target() : host.reach(over);
    h.shut = over !== null && over !== h.foe;
    h.tx = dock ? host.mid() : p.x;
    h.ty = dock ? HAND.dock : p.y - (p.touch ? HAND.thumb : 0);
    h.to = dock ? HAND.aimed : HAND.held;
    if (was !== armed || foe !== h.foe || shut !== h.shut) hint(h);
}

/** その場所にいる、生きている敵の番号。重なっているときは、手前の（あとに描いた）敵。押したときに当たる敵と、同じにする */
function foeAt(x: number, y: number): number | null
{
    for (const el of Array.from(stage.querySelectorAll<HTMLElement>(".foebtn")).reverse()) if (x >= el.offsetLeft && x <= el.offsetLeft + el.offsetWidth && y >= el.offsetTop - FOE_PAD && y <= el.offsetTop + el.offsetHeight) return Number(el.dataset.i);
    return null;
}

/** いま離すとどうなるかを、光・敵の四すみのかぎ・下の帯で見せる */
function hint(h: Held): void
{
    const why = host.refusal((press as Press).i), can = !why, mark = h.box.querySelector<HTMLElement>(".aim"), foe = h.foe === null ? null : stage.querySelector<HTMLElement>('.foebtn[data-i="' + h.foe + '"]');
    h.body.classList.toggle("armed", h.armed && can); h.body.classList.toggle("cant", !can);
    if (mark) { mark.hidden = !foe || !can; if (foe) { mark.style.left = foe.offsetLeft + "px"; mark.style.width = foe.offsetWidth + "px"; } }
    host.tell(why ? why : !h.armed ? "上へ持ち上げて離すと、出す。手札に戻すと、やめる" : h.shut ? WALL_NOTE : h.aims ? "ねらう敵の上で離すと、出す" : "ここで離すと、出す");
}

function follow(t: number): void
{
    raf = 0;
    const h = held;
    if (!h) return;
    const k = calm() ? 1 : 1 - Math.exp(-Math.min(0.05, (t - before) / 1000) * FOLLOW), vx = (h.tx - h.x) * k;
    before = t;
    h.x += vx; h.y += (h.ty - h.y) * k; h.size += (h.to - h.size) * k;
    if (!calm()) h.rot += (Math.max(-LEAN.max, Math.min(LEAN.max, vx * LEAN.per)) - h.rot) * Math.min(1, k * LEAN.ease);      // 動かした向きへ、紙のようにしなって傾く
    place(h);
    raf = requestAnimationFrame(follow);
}

function place(h: Held): void
{
    h.body.style.transform = "translate(" + (h.x - HAND.w / 2).toFixed(1) + "px," + (h.y - HAND.h / 2).toFixed(1) + "px) rotate(" + h.rot.toFixed(1) + "deg) scale(" + h.size.toFixed(3) + ")";
    const svg = h.box.querySelector("svg"), p = press;
    if (svg && p) svg.innerHTML = h.armed && h.aims && h.state === "held" && h.body.classList.contains("armed") ? arrow(h.x, h.y - HAND.h * h.size / 2 + 6, p.x, p.y) : "";
}

/** カードの上から、指まで伸びる矢印。根元は細く、先ほど太い1本の筆の線 */
function arrow(x0: number, y0: number, x1: number, y1: number): string
{
    const cx = x0 + (x1 - x0) * ARROW.bow, cy = Math.min(y0, y1) - Math.abs(y1 - y0) * ARROW.bow - ARROW.up, n = 16, left: string[] = [], right: string[] = [], at = (t: number): [number, number] => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1];
    const [ex, ey] = [x1 - cx, y1 - cy], el = Math.hypot(ex, ey) || 1, ux = ex / el, uy = ey / el, { head, wing } = ARROW, end = Math.max(0.2, 1 - head * 0.8 / (Math.hypot(x1 - x0, y1 - y0) || 1));
    for (let i = 0; i <= n; i++)
    {
        const t = i / n * end, [x, y] = at(t), [a, b] = at(Math.min(1, t + 0.01)), d = Math.hypot(a - x, b - y) || 1, w = ARROW.root + ARROW.grow * i / n + ARROW.shake * Math.sin(i * 2.4);
        left.push((x - (b - y) / d * w).toFixed(1) + " " + (y + (a - x) / d * w).toFixed(1));
        right.unshift((x + (b - y) / d * w).toFixed(1) + " " + (y - (a - x) / d * w).toFixed(1));
    }
    const tip = [[x1, y1], [x1 - ux * head - uy * wing, y1 - uy * head + ux * wing], [x1 - ux * head * 0.7, y1 - uy * head * 0.7], [x1 - ux * head + uy * wing, y1 - uy * head - ux * wing]].map(([x, y]) => (x as number).toFixed(1) + " " + (y as number).toFixed(1));
    const d = "M" + [...left, ...right].join("L") + "ZM" + tip.join("L") + "Z";
    return '<path d="' + d + '" fill="' + SKIN.dark + '" stroke="' + SKIN.dark + '" stroke-width="5" stroke-linejoin="round"/><path d="' + d + '" fill="' + SKIN.gold + '"/>';
}

function onUp(e: PointerEvent): void
{
    if (!press || press.id !== e.pointerId) return;
    const p = press, h = held;
    if (!h)
    {
        unlift(); press = null;
        if (p.touch && (p.moved || performance.now() - p.at > READ)) quiet();      // 読むために押した・すべらせた。出さない
        return;
    }
    quiet();
    if (h.state !== "held") return;
    [p.x, p.y] = toStage(e); aim(h);
    if (!h.armed) { back(); return; }
    // 出す。手札から無くなったカードの動き（handfx.ts）は、離した所から始める
    h.state = "sent"; h.stamp = host.stamp(); host.tell(null);
    leaveFrom({ x: h.x, y: h.y, size: h.size, rot: h.rot });
    const answered = host.play(p.i, h.foe);
    if (held !== h) return;                                                         // 出せた。作り直した画面に、もう同じカードが無い（mountHand）
    if (stage.classList.contains("rolling")) return;                                // 運まかせの、くじを見せている間。カードはそのまま置いておき、結果の画面で手を離す（mountHand）
    if (stage.classList.contains("won")) { drop(); return; }                        // とどめを刺した。手札は消えていく
    if (answered) back(); else timer = window.setTimeout(() => { if (held === h) back(); }, WAIT);
}

/** 次の click を、少しの間だけ聞かない */
function quiet(): void { mute = performance.now() + 400; }

/** 手札の、もとの場所へ戻してから、手を離す */
function back(): void
{
    const h = held, el = press ? cards()[press.i] : undefined;
    if (!h) return;
    leaveFrom(null); host.tell(null);
    h.state = "back"; h.armed = false; h.body.classList.remove("armed"); (h.box.querySelector(".aim") as HTMLElement).hidden = true;
    if (!el) { drop(); return; }
    h.tx = el.offsetLeft + HAND.w / 2; h.ty = el.offsetTop + HAND.h / 2 + (parseFloat(el.style.getPropertyValue("--y")) || 0); h.to = HAND.rest;
    clearTimeout(timer); timer = window.setTimeout(() => { if (held === h) drop(); }, calm() ? 0 : BACK);
}

/** 手を離す。写しを片づけて、手札のカードを見えるようにする */
function drop(): void
{
    clearTimeout(timer); cancelAnimationFrame(raf); raf = 0;
    held?.box.remove(); held = null; press = null; leaveFrom(null);
    stage.classList.remove("holding-on");
    stage.querySelectorAll(".card.out").forEach(e => e.classList.remove("out"));
}
