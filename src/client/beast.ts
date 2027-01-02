// 召喚獣の霊（2026-12-26 ユーザーが見本 A3 を選んだ。Tools/style-samples/summon-look）：主人公のうしろに、すける大きな姿で立つ。
// 番の終わりに、敵をすりぬけて消え、次の番に、また現れる。絵は tools/make-summon-art.mjs で作る。名前・攻・守・残り番数の札（app.ts の summonsHtml）は、別に出る。守りや回復の獣は、番の始まりに、主人公へ光を送る。
// マリンの獣だけは、霊を立たせない（2027-01-01 ユーザー「あとから精霊が出てこないようにして」）。札は残し、番の終わりに、特技と同じ絵の獣が左からかけて来て、敵に当たって走りぬける（人形の動き herd。acts/marin.ts）。
// ルールには関わらない（攻撃は core が計算し終えている）。「動きを減らす」設定の端末では、止まった姿だけを出す
import bird from "./art/summon/bird.webp";
import eagle from "./art/summon/eagle.webp";
import fox from "./art/summon/fox.webp";
import guard from "./art/summon/guard.webp";
import king from "./art/summon/king.webp";
import lord from "./art/summon/lord.webp";
import phantom from "./art/summon/phantom.webp";
import pup from "./art/summon/pup.webp";
import snake from "./art/summon/snake.webp";
import turtle from "./art/summon/turtle.webp";
import { Battle, Card, PetHit, effDef, previewPets, summonAtk } from "../core";
import { calm } from "./backdrop";
import { type Beast, beastSpot, hitText } from "./fightshow";
import { CALLS } from "./dolls";
import { lastBeast, playHerd } from "./hero";
import type { Comer } from "./lamp";
import type { Beast as Animal } from "./pets";
import { BEAST, FIELD, HUD, SIZE, SKIN } from "./skin";
import { beastMove } from "./special";
import type { Mark } from "./spells";

/**
 * 召喚獣の名前（data の summon・ghost）と絵。コマは横に5つずつで、はじめの idle 個が待っている動き（行って戻る）、その次がとびかかる姿（tools/make-summon-art.mjs の flier・walker と同じ）。
 * rows＝段の数／size＝立つ場所の幅に掛ける大きさ／foot＝足もとが、コマの上から何割の所か（0＝飛んでいる：足もとをそろえない）／beat＝1秒に動く回数
 */
interface Look { url: string; idle: number; rows: number; size: number; foot: number; beat: number }
const flier = (url: string, size: number): Look => ({ url, idle: 9, rows: 2, size, foot: 0, beat: BEAST.flap }), walker = (url: string, rows: number, size: number, foot: number): Look => ({ url, idle: 5, rows, size, foot, beat: BEAST.breath });
const ART: Record<Beast, Look> & Record<string, Look | undefined> = {
    "大鷲": flier(eagle, 1), "天翔ける王": flier(king, 1.12), "子狼": walker(pup, 2, 0.80, 0.87), "笛の獣": walker(fox, 2, 0.88, 0.90), "森の主": walker(lord, 2, 0.96, 0.92), "亡霊": walker(phantom, 2, 0.92, 0.94),
    "守護獣": walker(guard, 1, 0.92, 0.84), "亀": walker(turtle, 1, 0.82, 0.78), "鳥": walker(bird, 1, 0.60, 0.80), "子蛇": walker(snake, 2, 0.74, 0.86),
};
const COLS = 5;

const images = new Map<string, HTMLImageElement>();
/** 絵を読む */
function load(name: string): void
{
    const url = ART[name]?.url;
    if (!url || images.has(name)) return;
    const im = new Image();
    im.onload = () => { if (back?.isConnected) draw(performance.now()); };      // 「動きを減らす」設定では描き直さないので、読み終わったときに1回描く
    im.src = url; images.set(name, im);
}
/** そのデッキで呼べる召喚獣の絵を、読んでおく */
export function preloadBeasts(deck: readonly Card[]): void { for (const c of deck) { const d = effDef(c); load(d?.summon?.name ?? d?.ghost?.name ?? ""); } }

/** 立っている霊1体。key＝どの召喚獣か（画面を作り直しても、同じ霊の続きから動かすため）、atk＝番の終わりに与えるダメージ、aid＝仲間を助ける獣か（守り・回復）、born＝現れ始めた時刻。hid＝霊を立たせない（マリンの獣）、kind＝番の終わりに来る、絵の獣（呼んだ本人の画面だけ。仲間の画面では、つめあとと数字だけ） */
interface Ghost { key: string; name: string; atk: number; aid: "" | "guard" | "heal"; born: number; hid: boolean; kind?: Animal | undefined }
let ghosts: Ghost[] = [], raf = 0, last = 0, who = -1, turn = 0, aided = 0;      // turn＝最後に描いたラウンド、aided＝助ける獣が、光を送り始めた時刻（0＝送っていない）
let plan: ReturnType<typeof previewPets> = { hits: [], bye: [], won: false }, mates = false;      // plan＝いま番が終わったら、霊がどの敵にいくつ当てるか（core の計算）。mates＝仲間がいるか
/** とびかかっている間の情報。start＝始めた時刻、marks＝霊ごとの、当てる場所（敵全体に当たる霊は、敵の数だけ）、bye＝去るときのダメージが当たる場所と、当たるまでの秒数、herd＝絵の獣が来ている（つめあとは、人形の側が描く） */
let leap: { start: number; marks: Mark[][]; bye: Mark[]; byeAt: number; herd: boolean } | null = null;

const make = (cls: string, x: number, y: number, w: number, h: number): HTMLCanvasElement =>
{
    const c = document.createElement("canvas");
    c.className = cls; c.width = w * BEAST.px; c.height = h * BEAST.px;
    c.style.cssText = "left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px";
    return c;
};
let back: HTMLCanvasElement | null = null, front: HTMLCanvasElement | null = null;      // back＝主人公のうしろ、front＝敵の手前（とびかかる間だけ）

/** 戦闘の画面を作り直すたびに呼ぶ。いまいる召喚獣に合わせて、霊を立たせる。wait＝いま始めた動きで、霊が現れるまでの秒数（呼ぶ動きの、決まる所まで待つ）。null＝動きを始めていない（画面を作り直しただけ）。own＝その人の獣は、霊を立たせないか */
export function mountBeasts(stage: HTMLElement, b: Battle | null | undefined, p: number, wait: number | null = null, own: (owner: number) => boolean = () => false): void
{
    const now = performance.now(), at = now + (wait ?? 0) * 1000, count: Record<string, number> = {}, past = p !== who ? [] : ghosts, old = leap ? past.filter(g => g.atk <= 0) : past;      // とびかかって消えた霊は、また現れる所から
    leap = null; front?.remove();
    const same = b !== null && b !== undefined && p === who;
    if (!same) aided = 0; else if (b.turn > turn && (b.summons ?? []).some(m => m.g > 0 || m.h > 0)) aided = now + BEAST.aidWait * 1000;      // 守りは番の始まり、回復は番の終わりに付く。どちらも、新しいラウンドの画面で見せる
    who = b ? p : -1; turn = b?.turn ?? 0;
    ghosts = (b?.summons ?? []).filter(m => ART[m.name]).map(m =>
    {
        const base = m.owner + ":" + m.name, k = (count[base] = (count[base] ?? 0) + 1), key = base + ":" + k, was = old.find(g => g.key === key)?.born, hid = own(m.owner);
        return { hid, kind: hid && m.owner === p ? past.find(g => g.key === key)?.kind ?? CALLS[beastMove(m.name) ?? ""] ?? lastBeast() : undefined, key, name: m.name, atk: summonAtk(b as Battle, m), aid: m.g > 0 ? "guard" as const : m.h > 0 ? "heal" as const : "" as const, born: was === undefined ? at : wait === null ? was : Math.min(was, at) };      // 画面を作り直しただけなら、続きから。呼ぶ動きの途中で次のカードを出したら、もう待たない
    });
    if (!b || !ghosts.length) { back?.remove(); return; }
    ghosts.forEach(g => { if (!g.hid) load(g.name); });
    mates = Object.keys(b.st).length > 1; plan = previewPets(b);
    back ??= make("abs beasts", 0, 0, BEAST.w, BEAST.h);
    stage.insertBefore(back, stage.querySelector(".hero") ?? stage.querySelector(".backdrop")?.nextSibling ?? null);      // 主人公より奥
    draw(now);
    if (!calm() && !raf) raf = requestAnimationFrame(loop);
}

/** いま立っている霊の攻撃で、残りの敵を倒しきれるか。だれの攻撃で勝ったのかは届かないので、最後に描いた戦いから計算しておく。もう見せたあとは false（くり返さない） */
export const beastsCouldWin = (): boolean => !leap && plan.won;

/**
 * 番の終わり：攻撃する霊が、順に敵をすりぬける。去る霊の、最後の全体ダメージ（還る魂の亡霊）は、みんなが当て終わってから出す。
 * hit＝最初の1体が当たるまで、last＝最後のダメージまで、all＝見せ終わるまでの秒数。見せる物が無ければ 0
 */
export function beastsStrike(stage: HTMLElement, markOf: (foe: number) => Mark | null): { hit: number; last: number; all: number }
{
    const on = ghosts.filter(g => g.atk > 0), { hits, bye } = plan, first = (hits[0] ?? []).map(h => h.i);
    const to = on.reduce<number[][]>((l, _, i) => { const at = (hits[i] ?? []).map(h => h.i); l.push(at.length ? at : l.at(-1) ?? first); return l; }, []);      // みんな倒れたあとの霊は、前の霊と同じ敵の所へ向かう（数字は出さない）
    const spare = markOf(first[0] ?? 0), at = (i: number): Mark | null => markOf(i) ?? spare;                                            // 攻撃の間に分かれて増えた敵は、まだ絵が無いので、もとの敵の所へ
    const marks = to.map(l => l.map(at).filter(m => m !== null));
    if (!on.length || marks.some(l => !l.length) || !back?.isConnected || calm()) return { hit: 0, last: 0, all: 0 };
    const foes = [...new Set(to.flat())].filter(i => at(i)), herd = on.flatMap((g, i): Comer[] => (g.kind ? [{ kind: g.kind, sec: BEAST.run + i * BEAST.gap, foes: (to[i] as number[]).map(n => foes.indexOf(n)).filter(n => n >= 0) }] : []));
    const came = herd.length > 0 && playHerd(herd, foes.map(at).filter(m => m !== null));
    const late = came ? BEAST.run - BEAST.hit : 0;            // 絵の獣は遠くから来るので、当たるまでが少し長い。ほかの人の霊も、それに合わせて待つ
    const end = BEAST.hit + (on.length - 1) * BEAST.gap, byeAt = end + BEAST.gap, left = [...new Set(bye.map(h => h.i))].flatMap(i => { const m = at(i), all = bye.filter(h => h.i === i), n = all.reduce((x, h) => x + h.n, 0); return m ? [{ m, h: n > 0 ? { i, n } : all[0] }] : []; });      // 何体もいっしょに去るときは、敵ごとに1つの数にまとめる
    leap = { start: performance.now() + late * 1000, marks, bye: left.map(x => x.m), byeAt, herd: came };
    front ??= make("abs beastfx", 0, 0, SIZE.stageW, BEAST.fxH);
    stage.append(front);
    const seen: Record<number, number> = {}, pop = (h: PetHit | undefined, x: number, sec: number): void =>      // seen＝同じ所に、先に出した数。数字が重ならないように、1つずつ下へずらす
    {
        const e = document.createElement("div"), k = seen[x] ?? 0;
        seen[x] = k + 1;
        e.className = "fx on"; e.textContent = hitText(h);
        e.style.cssText = "width:" + FIELD.fxW + "px;left:" + Math.min(SIZE.stageW - FIELD.fxW, x - FIELD.fxW / 2) + "px;top:" + (BEAST.numY + k * BEAST.numStep) + "px;animation-delay:" + (sec + late) + "s";
        stage.append(e);
    };
    on.forEach((_, i) => (hits[i] ?? []).forEach((h, j) => pop(h, ((marks[i] as Mark[])[j] as Mark).x, BEAST.hit + i * BEAST.gap)));
    for (const x of left) pop(x.h, x.m.x, byeAt);
    if (!raf) raf = requestAnimationFrame(loop);
    const last = left.length ? byeAt : end;
    return { hit: BEAST.hit + late, last: last + late, all: last + late + BEAST.after };
}

const clamp = (v: number): number => Math.min(1, Math.max(0, v)), ease = (v: number): number => { const q = clamp(v); return q * q * (3 - 2 * q); }, mix = (a: number, b: number, q: number): number => a + (b - a) * q;
/** 決まった散り方の数（描くたびに変わると、ちらつく） */
const seed = (n: number): number => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** コマ f（とちゅうの数なら、前後のコマを混ぜる）を、まん中 x・上の端 y・幅 w で描く */
function sprite(g: CanvasRenderingContext2D, name: string, f: number, x: number, y: number, w: number, alpha: number): void
{
    const im = images.get(name);
    if (!im?.complete || !im.naturalWidth || alpha <= 0) return;
    const { idle, rows } = ART[name] as Look, sw = im.naturalWidth / COLS, sh = im.naturalHeight / rows, h = w * sh / sw, k = Math.floor(f), q = f - k;
    const put = (i: number, a: number): void => { if (a > 0) { g.globalAlpha = a; g.drawImage(im, (i % COLS) * sw, Math.floor(i / COLS) * sh, sw, sh, x - w / 2, y, w, h); } };
    put(k, alpha); put(k + 1, q > 0 && k + 1 < idle ? alpha * q : 0);
    g.globalAlpha = 1;
}
/** 待っている動きのコマ。始めから終わりまで、行って戻る */
const pose = (a: Look, sec: number): number => (1 - Math.cos(sec * a.beat * Math.PI * 2)) / 2 * (a.idle - 1);
/** 絵の縦と横の比。読み終わるまでは、だいたいの値 */
const tall = (name: string): number => { const im = images.get(name), a = ART[name]; return im?.naturalWidth && a ? im.naturalHeight / a.rows / (im.naturalWidth / COLS) : 0.857; };
/** 霊の場所 [まん中 x, 上の端 y, 幅]。地面に立つ獣は、足もとを床にそろえる。霊を立たせない獣は、主人公の頭の上（守りと回復の光が、そこから降りてくる） */
function placeOf(x: Ghost): [number, number, number]
{
    if (x.hid) return [BEAST.hero[0], BEAST.top, 60];
    const list = ghosts.filter(q => !q.hid), i = list.indexOf(x), n = list.length, a = ART[x.name] as Look, [cx, y, w0] = beastSpot(i, n), w = w0 * a.size;
    return a.foot ? [cx + (n > 1 ? 0 : BEAST.walkX), BEAST.stand[Math.min(n, 3) - 1]![i]! - w * tall(x.name) * a.foot, w] : [cx, y + (w0 - w) * 0.45, w];
}

function draw(now: number): void
{
    const g = back?.getContext("2d"), still = calm(), sec = now / 1000, striking = ghosts.filter(x => x.atk > 0);
    if (!g) return;
    g.setTransform(BEAST.px, 0, 0, BEAST.px, 0, 0); g.clearRect(0, 0, BEAST.w, BEAST.h);
    g.save(); g.beginPath(); g.rect(0, BEAST.top, BEAST.w, BEAST.h); g.clip();
    const t = leap ? (now - leap.start) / 1000 : 0;
    ghosts.forEach((x, i) =>
    {
        if (!x.hid && !images.get(x.name)?.naturalWidth) x.born = Math.max(x.born, now);          // 絵を読み終わってから、現れる（呼ぶ動きを待っているときは、その時刻のまま）
        if (!still && now < x.born) return;                                           // 呼ぶ動きが終わるのを待っている
        const a = ART[x.name] as Look, [cx, y, w] = placeOf(x), come = still ? 1 : ease((now - x.born) / 1000 / BEAST.come), order = striking.indexOf(x);
        if (leap && order >= 0 && t > order * BEAST.gap) return;                      // とびかかっている霊は、手前の canvas に描く
        if (aided && x.aid && !still) light(g, (now - aided) / 1000, cx, y + w * 0.45, x.aid, i);
        if (x.hid) return;
        const size = w * (still ? 1 : mix(0.8, 1, come) * (a.foot ? 1 : 1 + 0.025 * Math.sin(sec * 2.6 + i)));
        sprite(g, x.name, still ? Math.floor(a.idle / 2) : pose(a, sec + i * 0.37), cx, y + (w - size) * (a.foot ? tall(x.name) * a.foot : 0.45), size, BEAST.alpha * come);
        if (come < 1) { g.globalAlpha = 1 - come; g.strokeStyle = SKIN.foeFx.soul[1]; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, BEAST.floor, 16 + 60 * come, 5 + 17 * come, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; }
    });
    g.restore();
    const f = leap && front?.isConnected ? front.getContext("2d") : null;
    if (!f || !leap) return;
    f.setTransform(BEAST.px, 0, 0, BEAST.px, 0, 0); f.clearRect(0, 0, SIZE.stageW, BEAST.fxH);
    const left = mates ? HUD.mateLeft + HUD.mateW : 0;                              // 左に仲間の行があるときは、名前と体力に霊を重ねない
    f.save(); f.beginPath(); f.rect(left, BEAST.top, SIZE.stageW, BEAST.fxH); f.clip();
    const { marks, bye, byeAt } = leap;
    striking.forEach((x, i) =>
    {
        const q = t - i * BEAST.gap, [cx, y, w] = placeOf(x), a = ART[x.name] as Look, hit = marks[i] ?? [], mark = middle(hit);
        if (q <= 0 || !mark) return;
        const go = ease(q / (BEAST.hit + 0.10)), gone = ease((q - BEAST.hit) / BEAST.gone), big = mix(w, a.foot ? BEAST.leapW * BEAST.leapWalk * a.size : BEAST.leapW, go);
        if (!x.hid) sprite(f, x.name, a.idle, mix(cx, mark.x + (a.foot ? -14 : 46), go), mix(y, mark.foot - big * (a.foot ? tall(x.name) * a.foot + 0.05 : 0.70), go) - Math.sin(Math.PI * go) * (a.foot ? 20 : 14), big, BEAST.leapA * (1 - gone));
        if (!x.kind || !leap?.herd) hit.forEach((m, j) => cut(f, q - BEAST.hit - j * BEAST.step, m, i));          // 敵全体に当たる霊は、手前から順に、つめあとを付ける
    });
    bye.forEach((m, j) => cut(f, t - byeAt - j * BEAST.step, m, striking.length));
    f.restore();
}

/** とびかかる先。敵全体に当たる霊は、まん中をすりぬける */
const middle = (l: readonly Mark[]): Mark | null => (l.length ? { ...(l[0] as Mark), x: l.reduce((n, m) => n + m.x, 0) / l.length, foot: Math.max(...l.map(m => m.foot)) } : null);

/** 助ける獣：主人公へ光の粒を送り、主人公のうしろを光らせる。守りは青、回復は緑 */
function light(g: CanvasRenderingContext2D, t: number, x: number, y: number, aid: "guard" | "heal", n: number): void
{
    if (t < 0 || t > BEAST.aid) return;
    const [hx, hy] = BEAST.hero, color = aid === "guard" ? SKIN.defText : SKIN.foeFx.moss[0], halo = ease((t - 0.35) / 0.25) * (1 - ease((t - 0.75) / (BEAST.aid - 0.75)));
    g.save();
    if (halo > 0) { const s = g.createRadialGradient(hx, hy, 10, hx, hy, BEAST.halo); s.addColorStop(0, color); s.addColorStop(1, "transparent"); g.globalAlpha = BEAST.haloA * halo; g.fillStyle = s; g.fillRect(hx - BEAST.halo, hy - BEAST.halo, BEAST.halo * 2, BEAST.halo * 2); }
    if (halo > 0 && aid === "guard") { g.globalAlpha = halo; g.strokeStyle = color; g.lineWidth = 3; g.beginPath(); g.arc(hx, hy, BEAST.ring + 8 * ease(t / BEAST.aid), 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = color;
    for (let i = 0; i < BEAST.motes; i++) { const q = (t - 0.03 * i) / 0.45; if (q <= 0 || q >= 1) continue; const e = ease(q), s = seed(i + n * 17); g.globalAlpha = Math.sin(Math.PI * q); g.beginPath(); g.arc(mix(x + (s - 0.5) * 60, hx, e), mix(y + (seed(i * 5 + 2) - 0.5) * 50, hy, e) - Math.sin(Math.PI * e) * 34 * s, 2 + 2 * s, 0, 7); g.fill(); }
    g.restore();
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
    for (let i = 0; i < BEAST.sparks; i++) { const a = seed(i + n * 31) * 6.28, v = 150 * (0.35 + seed(i * 3 + 1)); g.globalAlpha = 1 - ease((q - 0.35) / 0.5); g.beginPath(); g.arc(mark.x + Math.cos(a) * v * q, mark.foot - 55 + Math.sin(a) * v * q * 0.8 - 80 * q + 230 * q * q, 1.4 + 2 * seed(i * 7), 0, 7); g.fill(); }
    g.restore();
}

function loop(now: number): void
{
    raf = 0;
    if (!back?.isConnected || !ghosts.length || calm()) return;
    if (now - last >= (leap ? 15 : BEAST.frame)) { last = now; draw(now); }                // ふだんは、ゆっくりした動きなので、間を空けて軽くする
    raf = requestAnimationFrame(loop);
}
