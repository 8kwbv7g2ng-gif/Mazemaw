// 合成の動きの見本5つ（ユーザーに選んでもらう用。ゲームには未使用）。動く見本は five.webp、コマ送りは steps.webp。
// 結果（2026-12-24）：この5つではなく、「錬金しているみたいに」に決まり、src/client/battlefx.ts の showMerge を作り直した。
// 使うときは、showMerge の中身と入れ替える。Kit は battlefx.ts の動きの部品（同じ名前）。
// どの案でも守ること：「6 ＋ 6 → 15」の数字を出す（ui-rules）、動いている間も操作を止めない、時間は動きの始まりからのミリ秒で書く。
type Pt = readonly [number, number];
interface Slot { el: HTMLElement; x: number; y: number }
export interface Kit
{
    put: (cls: string, p: Pt, html?: string) => HTMLElement;
    play: (el: HTMLElement, frames: Keyframe[], start: number, at: number, ms: number, easing?: string) => void;
    run: (el: Element | null | undefined, frames: Keyframe[], start: number, at: number, ms: number, easing: string, fill?: FillMode) => unknown;
    ghost: (card: Slot, tag: "merge") => HTMLElement;
    ring: (p: Pt, start: number, at: number, color: string, tag: "merge") => void;
    burst: () => string;
    brush: (pts: readonly Pt[], w: number, rand: () => number, taper?: number) => string;
    rand: () => number;
    gold: string; ink: string;
}
/** main＝最初に選んだカード、sub＝次に選んだカード、made＝できたカード（手札の中の場所） */
export interface Scene { main: Slot; sub: Slot; made: Slot; text: string; start: number; stage: HTMLElement }
/** land＝できたカードが手札に入る時刻（それまで手札のカードを隠す）。end＝動きがすべて終わる時刻 */
export interface Look { name: string; land: number; end: number; show: (k: Kit, s: Scene) => void }

const CARD: Pt = [104, 136], MEET: Pt = [400, 212], FLAT = "rotate(0deg) translateY(0px)";
const center = (c: Slot): Pt => [c.x + CARD[0] / 2, c.y + CARD[1] / 2];
/** カード c を、まん中が p に来るように動かす */
const to = (c: Slot, p: Pt, deg = 0, size = 1, more = ""): string => "translate(" + (p[0] - center(c)[0]).toFixed(1) + "px," + (p[1] - center(c)[1]).toFixed(1) + "px) " + more + "rotate(" + deg.toFixed(1) + "deg) scale(" + size.toFixed(3) + ")";
const box = (w: number, h: number, css: string): string => '<div style="flex:none;width:' + w + "px;height:" + h + "px;" + css + '"></div>';

function lift(k: Kit, c: Slot, z: number, start: number, ms: number): HTMLElement
{
    const g = k.ghost(c, "merge");
    g.style.zIndex = String(z);
    k.run(g.firstElementChild, [{ transform: FLAT }], start, 0, ms, "ease-out", "both");      // 扇の傾きを戻す
    return g;
}
function veil(k: Kit, start: number, end: number, p: Pt = [MEET[0], MEET[1] - 24]): void
{
    k.play(k.put("veil merge", p), [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], start, 0, end);
}
function say(k: Kit, text: string, p: Pt, start: number, at: number, ms: number, size = 1): void
{
    const el = k.put("say merge", p);
    el.textContent = text;
    k.play(el, [{ opacity: 0, transform: "scale(" + 0.6 * size + ")" }, { opacity: 1, transform: "scale(" + 1.14 * size + ")", offset: 0.14 }, { opacity: 1, transform: "scale(" + size + ")", offset: 0.24 }, { opacity: 1, transform: "scale(" + size + ")", offset: 0.82 }, { opacity: 0, transform: "scale(" + size + ")" }], start, at, ms);
}
function glow(k: Kit, p: Pt, start: number, at: number, ms: number, size = 1): void
{
    k.play(k.put("glow merge", p), [{ opacity: 0, transform: "scale(" + 0.3 * size + ")" }, { opacity: 1, transform: "scale(" + size + ")", offset: 0.22 }, { opacity: 0, transform: "scale(" + 1.25 * size + ")" }], start, at, ms);
}
function burst(k: Kit, p: Pt, start: number, at: number, ms: number, size = 1): void
{
    k.play(k.put("burst merge", p, k.burst()), [{ opacity: 1, transform: "scale(" + 0.45 * size + ")" }, { opacity: 1, transform: "scale(" + size + ")", offset: 0.45 }, { opacity: 0, transform: "scale(" + 1.16 * size + ")" }], start, at, ms);
}
/** できたカード：p に大きく出て、hold まで見せて、land で手札に入る */
function born(k: Kit, c: Slot, p: Pt, start: number, at: number, hold: number, land: number, size: number): void
{
    const g = k.ghost(c, "merge"), len = land - at, h = (hold - at) / len;
    g.style.zIndex = "3";
    k.run(g.firstElementChild, [{ transform: FLAT, offset: 0 }, { transform: FLAT, offset: h }], start, at, len, "linear", "both");
    k.play(g, [
        { transform: to(c, p, 0, size * 0.8), filter: "brightness(2.6)", easing: "ease-out" },
        { transform: to(c, p, 0, size * 1.12), filter: "brightness(1.5)", offset: h * 0.3, easing: "ease-in-out" },
        { transform: to(c, p, 0, size), filter: "brightness(1)", offset: h * 0.62 },
        { transform: to(c, p, 0, size), filter: "brightness(1)", offset: h, easing: "cubic-bezier(.5,0,.4,1)" },
        { transform: "none", filter: "brightness(1)" },
    ], start, at, len);
}

/** 1 さっと：画面を暗くせず、手札のすぐ上で重なる。何度も合成する人が待たされない */
const quick: Look = { name: "さっと", land: 480, end: 900, show(k, { main, sub, made, text, start })
{
    const a = center(main), b = center(sub), p: Pt = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 74], left = a[0] <= b[0];
    for (const [c, side, z] of [[sub, left ? 1 : -1, 1], [main, left ? -1 : 1, 2]] as const)
        k.play(lift(k, c, z, start, 100), [{ transform: "none", easing: "cubic-bezier(.3,.6,.6,1)" }, { transform: to(c, [p[0] + side * 46, p[1] + 14], side * 6), offset: 0.55, easing: "cubic-bezier(.6,0,1,.7)" }, { transform: to(c, p, side * 2, 0.98) }], start, 0, 190);
    burst(k, p, start, 190, 280, 0.72);
    glow(k, p, start, 175, 300, 0.6);
    born(k, made, p, start, 190, 340, 480, 1.04);
    say(k, text, [p[0], p[1] - 92], start, 200, 700, 0.86);
} };

/** 2 どーん：左右に大きく離れてから激しくぶつかり、画面がゆれて火の粉が散る */
const heavy: Look = { name: "どーん", land: 1480, end: 1750, show(k, { main, sub, made, text, start, stage })
{
    const left = center(main)[0] <= center(sub)[0], hit = 600, p: Pt = [MEET[0], MEET[1] + 6];
    veil(k, start, 1750, p);
    for (const [c, side, z] of [[sub, left ? 1 : -1, 1], [main, left ? -1 : 1, 2]] as const)
        k.play(lift(k, c, z, start, 250), [
            { transform: "none", easing: "cubic-bezier(.2,.8,.3,1)" },
            { transform: to(c, [p[0] + side * 170, p[1] - 8], side * 12, 1.12), offset: 0.48, easing: "ease-in-out" },
            { transform: to(c, [p[0] + side * 205, p[1] - 8], side * 20, 1.16), offset: 0.8, easing: "cubic-bezier(.8,0,1,.5)" },
            { transform: to(c, p, side * -4, 1.05) },
        ], start, 0, hit);
    k.play(k.put("flash merge", [400, 225], box(800, 450, "background:var(--onColor)")), [{ opacity: 0.35 }, { opacity: 0 }], start, hit, 160, "ease-out");      // まぶしすぎないよう、うすく短く（変更前 0.75・200）
    const shake = [0, -9, 8, -6, 5, -3, 2, 0].map((x, i) => ({ translate: x + "px " + (i % 2 ? 1 : -1) * Math.abs(x) * 0.6 + "px" }));
    k.run(stage, shake, start, hit, 380, "linear");
    glow(k, p, start, hit - 20, 800, 1.35);
    burst(k, p, start, hit, 460, 1.25); burst(k, p, start, hit + 110, 480, 0.95);
    for (let i = 0; i < 16; i++)      // 火の粉：はじけて、落ちながら消える
    {
        const t = (i + k.rand() * 0.8) / 16 * Math.PI * 2, r = 130 + k.rand() * 120, x = Math.cos(t) * r, y = Math.sin(t) * r * 0.75, s = 5 + k.rand() * 5;
        k.play(k.put("ember merge", p, box(s, s, "border-radius:50%;background:" + (i % 3 ? k.gold : k.ink))), [{ opacity: 1, transform: "none", easing: "cubic-bezier(.1,.7,.4,1)" }, { opacity: 1, transform: "translate(" + x + "px," + y + "px)", offset: 0.55, easing: "ease-in" }, { opacity: 0, transform: "translate(" + x * 1.15 + "px," + (y + 70) + "px) scale(.4)" }], start, hit, 750 + k.rand() * 250);
    }
    born(k, made, p, start, hit, 1230, 1480, 1.36);
    say(k, text, [p[0], p[1] - 122], start, hit + 90, 980, 1.3);
} };

/** 3 くるくる：2枚が回りながら近づき、光の渦になって、新しいカードが飛び出す */
const spin: Look = { name: "くるくる", land: 1200, end: 1420, show(k, { main, sub, made, text, start })
{
    const p: Pt = [MEET[0], MEET[1] + 4], hit = 680, a = center(main), b = center(sub), side = a[0] <= b[0] ? Math.PI : 0;
    veil(k, start, 1420);
    for (const [c, from, z] of [[sub, side + Math.PI, 1], [main, side, 2]] as const)
    {
        const o = center(c), frames: Keyframe[] = [];
        for (let i = 0; i <= 24; i++)      // 円の道は、細かく区切った点をつないで作る。だんだん速く、だんだん近く
        {
            const t = i / 24, join = Math.min(1, t / 0.3), e = 1 - (1 - join) ** 3, turn = from + t ** 1.8 * Math.PI * 3.2, r = 112 * (1 - Math.max(0, (t - 0.3) / 0.7) ** 1.7);
            const q: Pt = [p[0] + Math.cos(turn) * r, p[1] + Math.sin(turn) * r * 0.62];
            frames.push({ offset: t, transform: to(c, [o[0] + (q[0] - o[0]) * e, o[1] + (q[1] - o[1]) * e], Math.sin(turn) * 14, 1 - 0.62 * t ** 2.4), filter: "brightness(" + (1 + 1.4 * t ** 4).toFixed(2) + ")" });
        }
        k.play(lift(k, c, z, start, 200), frames, start, 0, hit);
    }
    const arcs = [0, 1, 2, 3].map(i =>
    {
        const pts: Pt[] = Array.from({ length: 9 }, (_, j) => { const t = i * Math.PI / 2 + j / 8 * 1.25, r = 128 - j * 7; return [Math.cos(t) * r, Math.sin(t) * r]; });
        return '<path d="' + k.brush(pts, 7, k.rand, 0.5) + '" fill="' + (i % 2 ? k.ink : k.gold) + '"/>';
    }).join("");
    k.play(k.put("swirl merge", p, '<svg width="320" height="320" viewBox="-160 -160 320 320">' + arcs + "</svg>"), [{ opacity: 0, transform: "scale(1.15,.75) rotate(0deg)" }, { opacity: 0.9, transform: "scale(.95,.62) rotate(300deg)", offset: 0.55 }, { opacity: 0, transform: "scale(.12,.1) rotate(760deg)" }], start, 180, hit - 170, "ease-in");
    glow(k, p, start, hit - 60, 560);
    k.ring(p, start, hit, k.gold, "merge");
    burst(k, p, start, hit + 20, 360, 0.9);
    born(k, made, p, start, hit - 10, 990, 1200, 1.14);
    say(k, text, [p[0], p[1] - 106], start, hit + 60, 660);
} };

/** 4 吸いこむ：サブのカードが光の粒になって、メインのカードに入る。「メインが強くなる」決まりが目で分かる */
const absorb: Look = { name: "吸いこむ", land: 1180, end: 1400, show(k, { main, sub, made, text, start })
{
    const left = center(main)[0] <= center(sub)[0], side = left ? 1 : -1, m: Pt = [MEET[0] - side * 62, MEET[1] + 4], s: Pt = [MEET[0] + side * 82, MEET[1] + 4], p: Pt = [MEET[0], MEET[1] + 4], hit = 760;
    veil(k, start, 1400);
    const pulse = [0, 1, 2].flatMap(i => [{ transform: to(main, m, 0, 1.04 + i * 0.03), filter: "brightness(1)", offset: 0.46 + i * 0.14 }, { transform: to(main, m, 0, 1.12 + i * 0.03), filter: "brightness(" + (1.35 + i * 0.25) + ")", offset: 0.53 + i * 0.14 }]);
    k.play(lift(k, main, 2, start, 240), [{ transform: "none", filter: "brightness(1)", easing: "cubic-bezier(.2,.8,.3,1)" }, { transform: to(main, m, 0, 1.04), filter: "brightness(1)", offset: 0.3 }, ...pulse, { transform: to(main, p, 0, 1.16), filter: "brightness(2.6)" }], start, 0, hit);
    k.play(lift(k, sub, 1, start, 240), [{ transform: "none", easing: "cubic-bezier(.2,.8,.3,1)", filter: "brightness(1)" }, { transform: to(sub, s, side * 4, 0.96), offset: 0.36, filter: "brightness(1)" }, { transform: to(sub, s, side * 4, 0.94), offset: 0.48, filter: "brightness(2.2)" }, { opacity: 0, transform: to(sub, [s[0] - side * 40, s[1]], side * 8, 0.42), filter: "brightness(3)" }], start, 0, 640);
    for (let i = 0; i < 16; i++)      // カードのあちこちから出た光が、少し外へふくらんでから、メインに吸いこまれる
    {
        const from: Pt = [s[0] + (k.rand() - 0.5) * 84, s[1] + (k.rand() - 0.5) * 116], end: Pt = [m[0] + (k.rand() - 0.5) * 40 - from[0], m[1] + (k.rand() - 0.5) * 60 - from[1]], bow = (k.rand() - 0.5) * 130, frames: Keyframe[] = [];
        for (let j = 0; j <= 10; j++)
        {
            const t = j / 10, e = t ** 1.9, x = end[0] * e + side * 22 * Math.sin(Math.PI * t) * (1 - t), y = end[1] * e + bow * Math.sin(Math.PI * e);
            const n = Math.min(1, t + 0.1), f = n ** 1.9, dir = Math.atan2(end[1] * f + bow * Math.sin(Math.PI * f) - y, end[0] * f + side * 22 * Math.sin(Math.PI * n) * (1 - n) - x) * 180 / Math.PI;
            frames.push({ offset: t, opacity: t === 1 ? 0 : Math.min(1, t * 5), transform: "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + (j === 10 ? (left ? 180 : 0) : dir).toFixed(0) + "deg) scale(" + (0.75 + 0.35 * t).toFixed(2) + ")" });
        }
        const el = k.put("spark merge", from);
        el.style.zIndex = "3";
        k.play(el, frames, start, 260 + i * 15, 300);
    }
    glow(k, p, start, hit - 40, 560);
    k.ring(p, start, hit, k.gold, "merge");
    burst(k, p, start, hit, 360, 0.95);
    born(k, made, p, start, hit, 980, 1180, 1.16);
    say(k, text, [p[0], p[1] - 108], start, hit + 30, 600);
} };

/** 5 めくる：2枚がぴたりと重なり、くるっと裏返ると新しいカードになっている。静かで上品 */
const flip: Look = { name: "めくる", land: 1230, end: 1420, show(k, { main, sub, made, text, start })
{
    const p: Pt = [MEET[0], MEET[1] + 4], stack = 400, half = 570, open = 760, side = center(main)[0] <= center(sub)[0] ? 1 : -1, deep = (d: number): string => "perspective(700px) rotateY(" + d + "deg) ";
    veil(k, start, 1420);
    for (const [c, dx, z] of [[sub, side * 7, 1], [main, 0, 2]] as const)
        k.play(lift(k, c, z, start, 260), [
            { transform: "translate(0px,0px) " + deep(0) + "rotate(0deg) scale(1)", easing: "cubic-bezier(.3,.7,.3,1)" },
            { transform: to(c, [p[0] + dx * 9, p[1]], dx ? side * 6 : 0, 1.05, deep(0)), offset: 0.42, easing: "ease-in-out" },
            { transform: to(c, [p[0] + dx * 0.6, p[1] + (dx ? 4 : 0)], 0, 1.05, deep(0)), offset: stack / half, easing: "ease-in" },
            { transform: to(c, p, 0, 1.12, deep(90)) },
        ], start, 0, half);
    const g = k.ghost(made, "merge"), len = 1230 - half, h = (1020 - half) / len;
    g.style.zIndex = "3";
    k.run(g.firstElementChild, [{ transform: FLAT, offset: 0 }, { transform: FLAT, offset: h }], start, half, len, "linear", "both");
    k.play(g, [
        { transform: to(made, p, 0, 1.12, deep(-90)), filter: "brightness(1.8)", easing: "ease-out" },
        { transform: to(made, p, 0, 1.2, deep(12)), filter: "brightness(1.35)", offset: (open - half) / len * 0.75, easing: "ease-in-out" },
        { transform: to(made, p, 0, 1.15, deep(0)), filter: "brightness(1)", offset: (open - half) / len * 1.25 },
        { transform: to(made, p, 0, 1.15, deep(0)), filter: "brightness(1)", offset: h, easing: "cubic-bezier(.5,0,.4,1)" },
        { transform: "translate(0px,0px) " + deep(0) + "rotate(0deg) scale(1)", filter: "brightness(1)" },
    ], start, half, len);
    glow(k, p, start, half - 20, 620, 0.8);
    for (let i = 0; i < 10; i++)      // めくれたときに、細かい光がふわりと上がる
    {
        const x = (k.rand() - 0.5) * 170, y = (k.rand() - 0.5) * 120, s = 3 + k.rand() * 4;
        k.play(k.put("ember merge", [p[0] + x, p[1] + y], box(s, s, "border-radius:50%;background:" + k.gold)), [{ opacity: 0, transform: "none" }, { opacity: 1, transform: "translate(" + x * 0.12 + "px,-14px)", offset: 0.3 }, { opacity: 0, transform: "translate(" + x * 0.25 + "px,-46px)" }], start, half + 40 + k.rand() * 120, 520, "ease-out");
    }
    say(k, text, [p[0], p[1] - 108], start, half + 110, 700);
} };

export const LOOKS: readonly Look[] = [quick, heavy, spin, absorb, flip];
