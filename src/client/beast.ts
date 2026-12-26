// 召喚獣の霊（2026-12-26 ユーザーが見本 A3 を選んだ。Tools/style-samples/summon-look）：主人公のうしろに、すける大きな姿で立つ。
// 番の終わりに、敵をすりぬけて消え、次の番に、また現れる。絵は tools/make-summon-art.mjs で作る。絵がまだ無い召喚獣は、札（app.ts の summonsHtml）だけを出す。
// ルールには関わらない（攻撃は core が計算し終えている）。「動きを減らす」設定の端末では、止まった姿だけを出す
import eagle from "./art/summon/eagle.webp";
import { Battle, Card, effDef, foeHps, foeSt, summonAtk } from "../core";
import { calm } from "./backdrop";
import { aims, beastSpot } from "./fightshow";
import { BEAST, SIZE, SKIN } from "./skin";
import type { Mark } from "./spells";

/** 絵のある召喚獣。コマは横に5つずつ。0〜8＝羽を上げてから下げるまで、9＝とびかかる姿（tools/make-summon-art.mjs の frames と同じ） */
const ART: Record<string, string> = { "大鷲": eagle };
const COLS = 5, ROWS = 2, FLY = 9, LEAP = 9;

const images = new Map<string, HTMLImageElement>();
/** 絵を読む */
function load(name: string): void
{
    const url = ART[name];
    if (!url || images.has(name)) return;
    const im = new Image();
    im.onload = () => { if (back?.isConnected) draw(performance.now()); };      // 「動きを減らす」設定では描き直さないので、読み終わったときに1回描く
    im.src = url; images.set(name, im);
}
/** そのデッキで呼べる召喚獣の絵を、読んでおく */
export function preloadBeasts(deck: readonly Card[]): void { for (const c of deck) load(effDef(c)?.summon?.name ?? ""); }

/** 立っている霊1体。key＝どの召喚獣か（画面を作り直しても、同じ霊の続きから動かすため）、atk＝番の終わりに与えるダメージ、born＝現れ始めた時刻 */
interface Ghost { key: string; name: string; atk: number; born: number }
let ghosts: Ghost[] = [], raf = 0, last = 0, who = -1;
let hps: number[] = [], sick = false;                    // 最後に描いたときの、敵の残り体力と、毒や出血があるか
/** とびかかっている間の情報。start＝始めた時刻、marks＝霊ごとの、当てる場所 */
let leap: { start: number; marks: Mark[] } | null = null;

const make = (cls: string, x: number, y: number, w: number, h: number): HTMLCanvasElement =>
{
    const c = document.createElement("canvas");
    c.className = cls; c.width = w * BEAST.px; c.height = h * BEAST.px;
    c.style.cssText = "left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px";
    return c;
};
let back: HTMLCanvasElement | null = null, front: HTMLCanvasElement | null = null;      // back＝主人公のうしろ、front＝敵の手前（とびかかる間だけ）

/** 戦闘の画面を作り直すたびに呼ぶ。いまいる召喚獣に合わせて、霊を立たせる */
export function mountBeasts(stage: HTMLElement, b: Battle | null | undefined, p: number): void
{
    const now = performance.now(), count: Record<string, number> = {}, old = p !== who ? [] : leap ? ghosts.filter(g => g.atk <= 0) : ghosts;      // とびかかって消えた霊は、また現れる所から
    leap = null; front?.remove();
    who = b ? p : -1;
    ghosts = (b?.summons ?? []).filter(m => ART[m.name]).map(m =>
    {
        const base = m.owner + ":" + m.name, k = (count[base] = (count[base] ?? 0) + 1), key = base + ":" + k;
        return { key, name: m.name, atk: summonAtk(b as Battle, m), born: old.find(g => g.key === key)?.born ?? now };      // 画面を作り直しただけなら、続きから
    });
    if (!b || !ghosts.length) { back?.remove(); return; }
    ghosts.forEach(g => load(g.name));
    hps = foeHps(b); sick = hps.some((h, i) => h > 0 && ((foeSt(b, i).poison ?? 0) > 0 || (foeSt(b, i).bleed ?? []).length > 0));
    back ??= make("abs beasts", 0, 0, BEAST.w, BEAST.h);
    stage.insertBefore(back, stage.querySelector(".hero") ?? stage.querySelector(".backdrop")?.nextSibling ?? null);      // 主人公より奥
    draw(now);
    if (!calm() && !raf) raf = requestAnimationFrame(loop);
}

/** いま立っている霊の攻撃で、残りの敵を倒しきれたか。だれの攻撃で勝ったのかは届かないので、体力から考える（毒や出血があるときは、合わせて倒したとみなす）。もう見せたあとは false（くり返さない） */
export const beastsCouldWin = (): boolean => !leap && ghosts.some(g => g.atk > 0) && (sick || ghosts.reduce((n, g) => n + g.atk, 0) >= hps.reduce((n, h) => n + h, 0));

/**
 * 番の終わり：攻撃する霊が、順に敵をすりぬける。hit＝最初の1体が当たるまで、last＝最後の1体が当たるまで、all＝見せ終わるまでの秒数。見せる物が無ければ 0
 */
export function beastsStrike(stage: HTMLElement, markOf: (foe: number) => Mark | null): { hit: number; last: number; all: number }
{
    const on = ghosts.filter(g => g.atk > 0), to = aims(on.map(g => g.atk), hps), marks = to.map(markOf).filter(m => m !== null);
    if (!on.length || marks.length < on.length || !back?.isConnected || calm()) return { hit: 0, last: 0, all: 0 };
    leap = { start: performance.now(), marks };
    front ??= make("abs beastfx", 0, 0, SIZE.stageW, BEAST.fxH);
    stage.append(front);
    on.forEach((g, i) =>
    {
        const e = document.createElement("div"), x = (marks[i] as Mark).x, k = to.slice(0, i).filter(n => n === to[i]).length;      // k＝同じ敵に、先に当たった数。数字が重ならないように、上へずらす
        e.className = "fx on"; e.textContent = "－" + g.atk;
        e.style.cssText = "width:170px;left:" + Math.min(SIZE.stageW - 170, x - 85) + "px;top:" + (BEAST.numY + k * 30) + "px;animation-delay:" + (BEAST.hit + i * BEAST.gap) + "s";
        stage.append(e);
    });
    if (!raf) raf = requestAnimationFrame(loop);
    const end = BEAST.hit + (on.length - 1) * BEAST.gap;
    return { hit: BEAST.hit, last: end, all: end + BEAST.after };
}

const clamp = (v: number): number => Math.min(1, Math.max(0, v)), ease = (v: number): number => { const q = clamp(v); return q * q * (3 - 2 * q); }, mix = (a: number, b: number, q: number): number => a + (b - a) * q;
/** 決まった散り方の数（描くたびに変わると、ちらつく） */
const seed = (n: number): number => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** コマ f（とちゅうの数なら、前後のコマを混ぜる）を、まん中 x・上の端 y・幅 w で描く */
function sprite(g: CanvasRenderingContext2D, name: string, f: number, x: number, y: number, w: number, alpha: number): void
{
    const im = images.get(name);
    if (!im?.complete || !im.naturalWidth || alpha <= 0) return;
    const sw = im.naturalWidth / COLS, sh = im.naturalHeight / ROWS, h = w * sh / sw, k = Math.floor(f), q = f - k;
    const put = (i: number, a: number): void => { if (a > 0) { g.globalAlpha = a; g.drawImage(im, (i % COLS) * sw, Math.floor(i / COLS) * sh, sw, sh, x - w / 2, y, w, h); } };
    put(k, alpha); put(k + 1, q > 0 && k + 1 < FLY ? alpha * q : 0);
    g.globalAlpha = 1;
}
/** 羽ばたきのコマ。0 → 8 → 0 と行って戻る */
const flap = (sec: number): number => (1 - Math.cos(sec * BEAST.flap * Math.PI * 2)) / 2 * (FLY - 1);

function draw(now: number): void
{
    const g = back?.getContext("2d"), still = calm(), sec = now / 1000, striking = ghosts.filter(x => x.atk > 0);
    if (!g) return;
    g.setTransform(BEAST.px, 0, 0, BEAST.px, 0, 0); g.clearRect(0, 0, BEAST.w, BEAST.h);
    g.save(); g.beginPath(); g.rect(0, BEAST.top, BEAST.w, BEAST.h); g.clip();
    const t = leap ? (now - leap.start) / 1000 : 0;
    ghosts.forEach((x, i) =>
    {
        const [cx, y, w] = beastSpot(i, ghosts.length), come = still ? 1 : ease((now - x.born) / 1000 / BEAST.come), order = striking.indexOf(x);
        if (leap && order >= 0 && t > order * BEAST.gap) return;                      // とびかかっている霊は、手前の canvas に描く
        const size = w * (still ? 1 : mix(0.8, 1, come) * (1 + 0.025 * Math.sin(sec * 2.6 + i)));
        sprite(g, x.name, still ? 4 : flap(sec + i * 0.37), cx, y + (w - size) * 0.45, size, BEAST.alpha * come);
        if (come < 1) { g.globalAlpha = 1 - come; g.strokeStyle = SKIN.foeFx.soul[1]; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, BEAST.floor, 16 + 60 * come, 5 + 17 * come, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
    });
    g.restore();
    const f = leap && front?.isConnected ? front.getContext("2d") : null;
    if (!f || !leap) return;
    f.setTransform(BEAST.px, 0, 0, BEAST.px, 0, 0); f.clearRect(0, 0, SIZE.stageW, BEAST.fxH);
    f.save(); f.beginPath(); f.rect(0, BEAST.top, SIZE.stageW, BEAST.fxH); f.clip();
    const { marks } = leap;
    striking.forEach((x, i) =>
    {
        const q = t - i * BEAST.gap, [cx, y, w] = beastSpot(ghosts.indexOf(x), ghosts.length), mark = marks[i];
        if (q <= 0 || !mark) return;
        const go = ease(q / (BEAST.hit + 0.10)), gone = ease((q - BEAST.hit) / 0.32), big = mix(w, BEAST.leapW, go);
        sprite(f, x.name, LEAP, mix(cx, mark.x + 46, go), mix(y, mark.foot - big * 0.70, go) - Math.sin(Math.PI * go) * 14, big, 0.8 * (1 - gone));
        cut(f, q - BEAST.hit, mark, i);
    });
    f.restore();
}

/** 当たった瞬間の、つめあと3本と、散る光 */
function cut(g: CanvasRenderingContext2D, q: number, mark: Mark, n: number): void
{
    if (q < 0 || q > 0.9) return;
    const x0 = mark.x + n * 12, y0 = mark.foot - 92 + n * 8;
    g.save(); g.lineCap = "round"; g.globalAlpha = 1 - ease((q - 0.16) / 0.24);
    if (q < 0.4) for (let i = 0; i < 3; i++)
    {
        const l = ease((q - 0.02 * i) / 0.10), x = x0 - 36 + i * 22, y = y0 + i * 6;
        for (const [w, c] of [[9, SKIN.dark], [4.5, SKIN.foeFx.soul[0]]] as const) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 24 * l, y + 26 * l, x + 34 * l, y + 78 * l); g.stroke(); }
    }
    g.fillStyle = SKIN.foeFx.soul[1];
    for (let i = 0; i < 24; i++) { const a = seed(i + n * 31) * 6.28, v = 150 * (0.35 + seed(i * 3 + 1)); g.globalAlpha = 1 - ease((q - 0.35) / 0.5); g.beginPath(); g.arc(mark.x + Math.cos(a) * v * q, mark.foot - 55 + Math.sin(a) * v * q * 0.8 - 80 * q + 230 * q * q, 1.4 + 2 * seed(i * 7), 0, 7); g.fill(); }
    g.restore();
}

function loop(now: number): void
{
    raf = 0;
    if (!back?.isConnected || !ghosts.length || calm()) return;
    if (now - last >= (leap ? 15 : BEAST.frame)) { last = now; draw(now); }                // ふだんは、ゆっくりした動きなので、間を空けて軽くする
    raf = requestAnimationFrame(loop);
}
