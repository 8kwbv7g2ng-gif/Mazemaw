// 戦闘画面の自分のキャラの絵と、待機の動き（呼吸と、布・羽根・髪の揺れ）。
// 動きは、部品に分けた立ち絵の人形（dolls.ts・puppet.ts）。人形を読めなかったときは、1枚の絵を揺らすだけにする。
// 揺らす方：絵は1枚の画像のまま。部品に分けず、決めた範囲だけを少しずらして描く（WebGL）。使えない端末では、止まった絵を出す
import { STANDS } from "./art/stands";
import { type Doll, dollOf, loadDoll } from "./dolls";
import type { Comer } from "./lamp";
import type { Beast } from "./pets";
import type { Foe, Shake as Quake } from "./puppet";
import { Relight } from "./relight";
import { prefs, SHAKE } from "./settings";
import { follow, hitOnly, readySounds } from "./sfx";
import { HUD } from "./skin";
import type { Mark } from "./spells";

/** 揺れる範囲。座標は 260×380 の絵の中の数値 */
interface Sway
{
    c: [number, number];   // 範囲（だ円）の中心
    r: [number, number];   // だ円の半径。ふちに近いほど動きが弱くなる
    a: [number, number];   // 根元（動かない所）
    b: [number, number];   // 先（一番動く所）
    m: [number, number];   // 先が動く大きさ（横・縦）
    s: number;             // 1往復の秒数
}

/** 立ち絵1枚（20人ぶんの一覧は art/stands.ts。Tools/draw-stand/game.py が作る）。数値は、260×380 の枠（左上が 0,0）の座標 */
export interface Stand
{
    url: string;
    at: [number, number, number, number];                 // 絵の枠（左・上・幅・高さ）。ふつうは 0,0,260,380。大鎌などではみ出す人だけ広い
    head: number; sole: number;                           // 頭のてっぺんと、足の裏の高さ
    feet: [number, number][];                             // 左右の足の裏の場所（足もとの影を置く）
    face: [number, number, number];                       // 顔のまん中と半径（仲間の行・上の帯・選ぶ画面の札に切り抜いて出す）
    sway: Sway[];
}

const W = 260, H = 380;
const PLACE = { left: 166, top: 62, k: 111 / W };         // 枠の左上を置く場所と、枠の1が舞台の何pxか（style.css の .hero と同じ値）
const MAX_SWAY = 4;
const BREATH_SEC = 3.4, BREATH_Y = 4.5;   // 呼吸の1往復の秒数と、頭が上下する大きさ（背の高さが BREATH_H のとき。小さい人は、背に合わせて小さくなる）
const BREATH_H = 320, BREATH_TOP = 0.76, BREATH_FOOT = 0.07;      // 呼吸で動く所：足の裏から、背の何割の高さまで動かないか・何割から上が全部動くか
const FRAME_MS = 33;                      // 約30コマ／秒。電池を使いすぎないため

/** 絵の枠を、戦闘の画面に置く場所（舞台の値。左・上・幅・高さ） */
function boxOf(at: Stand["at"]): [number, number, number, number] { return [PLACE.left + at[0] * PLACE.k, PLACE.top + at[1] * PLACE.k, at[2] * PLACE.k, at[3] * PLACE.k]; }

/** 戦闘の画面での、絵の左と右のはし（選ぶ画面で、大きな武器の人を、両わきの文字にかからない所へ寄せるため。人形も、立ち絵と同じ場所に立つ） */
export function heroSpan(id: string): [number, number] | null
{
    const h = STANDS[id];
    if (!h) return null;
    const [x, , w] = boxOf(h.at);
    return [x, x + w];
}

/** 立ち絵の枠の置き場所。広い枠（大鎌など）のキャラだけに要る。ほかのキャラは style.css のまま（空の文字） */
function wideBox(id: string): string
{
    const h = STANDS[id];
    if (!h || (h.at[2] === W && h.at[3] === H)) return "";
    const [x, y, w, t] = boxOf(h.at);
    return "left:" + x.toFixed(1) + "px;top:" + y.toFixed(1) + "px;width:" + w.toFixed(1) + "px;height:" + t.toFixed(1) + "px";
}
export const heroStyle = (id: string): string => wideBox(id) ? ' style="' + wideBox(id) + '"' : "";

/** 顔だけの絵。絵がまだ無いキャラは、空の文字を返す。zoom が 1 より小さいと、顔をまん中にしたまま、まわりまで広く写す */
export function faceHtml(id: string, size: number, zoom = 1): string
{
    const h = STANDS[id];
    if (!h) return "";
    const [x, y, r] = h.face, k = size * zoom / (r * 2), mid = size / 2;
    return '<i style="background:url(' + h.url + ") " + (mid + (h.at[0] - x) * k).toFixed(1) + "px " + (mid + (h.at[1] - y) * k).toFixed(1) + "px/" + (h.at[2] * k).toFixed(1) + 'px auto no-repeat"></i>';
}

/** 立ち絵（止まった絵）。大きさは、置く側の CSS で決める。絵がまだ無いキャラは、空の文字を返す */
export const standHtml = (id: string): string => STANDS[id] ? '<img src="' + STANDS[id].url + '" alt="">' : "";

const VERT = "attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;
varying vec2 v;uniform sampler2D tex;uniform float t;
uniform vec4 area[${MAX_SWAY}];uniform vec4 axis[${MAX_SWAY}];uniform vec3 move[${MAX_SWAY}];uniform vec4 at;uniform vec3 breath;
void main(){
  vec2 q=at.xy+v*at.zw,d=vec2(0.);
  d.y-=breath.z*(.5-.5*cos(t*6.2832/${BREATH_SEC.toFixed(1)}))*(1.-smoothstep(breath.y,breath.x,q.y));
  for(int i=0;i<${MAX_SWAY};i++){
    vec4 e=area[i],x=axis[i];vec3 m=move[i];
    if(m.z<=0.)continue;
    vec2 k=(q-e.xy)/e.zw,l=x.zw-x.xy;
    float in_=1.-smoothstep(.55,1.,length(k)),far=clamp(dot(q-x.xy,l)/dot(l,l),0.,1.2);
    d+=m.xy*in_*far*sin(t*6.2832/m.z-far*1.8);
  }
  vec2 u=(q-d-at.xy)/at.zw;
  gl_FragColor=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?vec4(0.):texture2D(tex,u);
}`;

let canvas: HTMLCanvasElement | null = null, gl: WebGLRenderingContext | null = null, prog: WebGLProgram | null = null;
let relight: Relight | null = null, restore: () => void = () => {};
let broken = false, shown = "", raf = 0, last = 0;
const images: Record<string, HTMLImageElement> = {};
const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;   // 「動きを減らす」設定の端末では動かさない

export const hasHero = (id: string): boolean => id in STANDS;

const SLOW_MS = 24;                                // こまの間隔が、予定（FRAME_MS）よりこれ以上のび続ける端末では、絵を粗くして軽くする
/** 当たった敵の場所（舞台の値）を、人形の座標（立ち絵の枠と同じ）に直す。aim＝狙った敵の、当てる場所（舞台の値） */
function foesOf(aim: [number, number] | undefined, marks: readonly Mark[]): Foe[]
{
    const x = (v: number): number => (v - PLACE.left) / PLACE.k, y = (v: number): number => (v - PLACE.top) / PLACE.k;
    // 当たりの光は、マネキンの的のまん中より、こちら側（0.2m 手前）に書いてあるので、その分だけ奥を「的のまん中」とみなす
    return marks.map((m, i) => { const half = m.half / PLACE.k, at = x(i === 0 && aim ? aim[0] : m.edge); return { x: at + Math.min(63, Math.max(32, half)), y: i === 0 && aim ? y(aim[1]) : y(m.foot) - 160, foot: y(m.foot), half }; });
}
let rig: Doll | null = null, rigRaf = 0, rigLast = 0, gaps: number[] = [];

function rigLoop(now: number): void
{
    rigRaf = 0;
    if (!rig?.canvas.isConnected) return;
    const real = now - rigLast, dt = Math.min(rig.busy ? 0.4 : 0.1, real / 1000);      // 描くのが重くて間があいても、動きの間は、あいた分だけ進める。遅れると、先に数字が出て、敵の体力が減ってから当たる（変更前は、いつも 0.1 まで）
    if (rig.busy || dt * 1000 >= FRAME_MS - 2)      // 待機は約30コマ／秒、攻撃中は画面の速さで描く。刃の軌跡がなめらかになるよう、攻撃中は計算も細かくする
    {
        rigLast = now;
        const n = Math.max(1, Math.round(dt * (rig.busy ? 240 : 120)));
        for (let i = 0; i < n; i++) rig.step(dt / n);
        follow(rig.id, rig.moment, rig.herd, now);
        rig.draw();
        moveShade(rig.feet);
        // 描くのが追いつかず、こまの間隔がのび続けたら、一度だけ細かさを半分にする
        gaps.push(real);
        if (gaps.length >= 20)
        {
            const mid = gaps.sort((a, b) => a - b)[10] as number, cv = rig.canvas;
            if (mid > FRAME_MS + SLOW_MS && !cv.dataset.small) { cv.dataset.small = "1"; cv.width = Math.round(cv.width / 2); cv.height = Math.round(cv.height / 2); rig.draw(); }      // 大きさを変えると絵が消えるので、すぐ描き直す（変更前は、1こまだけ人が消えた）
            gaps = [];
        }
    }
    rigRaf = requestAnimationFrame(rigLoop);
}

/** 人形を枠に入れる。使えないときは false（1枚の絵に切りかえる） */
function mountRig(box: HTMLElement, id: string): boolean
{
    const doll = dollOf(id, () => { rig = null; mountHero(); });
    if (doll === "wait") { still(box, id); return true; }      // 読み込み中：その間は、立ち絵を置いておく（変更前は、何も出ていなかった）。終わったら、もう一度呼ばれる
    if (!doll) { rig = null; return false; }
    const down = box.dataset.down === "1", fresh = !rigRaf || rig !== doll;      // fresh＝止まっていた（前の戦いから離れていた）か、見ている人が替わった
    rig = doll;
    if (fresh) { readySounds(id); doll.reset(); if (down) doll.fall(true); }      // もう倒れている人は、倒れる所は見せずに、寝かせておく
    else if (down && !doll.down) quake(() => doll.fall());       // いま倒れた（命の献上など）
    else if (!down && doll.down) quake(() => doll.rise());       // 仲間によみがえらせてもらった
    box.classList.add("rig"); box.style.cssText = "";     // 広い枠の立ち絵（大鎌など）から替わるとき、枠を .hero の大きさに戻す
    box.replaceChildren(doll.canvas);
    doll.mounted(box);
    doll.draw();
    addShade(box, [0, 0, W, H]);
    moveShade(doll.feet);
    if (!calm() && !rigRaf) { rigLast = performance.now(); rigRaf = requestAnimationFrame(rigLoop); }
    return true;
}

/** 画面を揺らす。translate は、画面の大きさ合わせ（transform）とは別に効く。強さは、設定の「画面の揺れ」で変わる */
let shaking: Animation[] = [];
function shake(q: Quake): void
{
    const power = SHAKE[prefs.shake] ?? 1;
    if (!power) return;
    const n = 9, frames = Array.from({ length: n + 1 }, (_, i) => { const p = i === 0 || i === n ? 0 : q.px * power * (1 - i / n) ** 1.4; return { translate: (i % 2 ? p : -p * 0.7).toFixed(1) + "px " + (i % 3 ? p * 0.35 : -p * 0.45).toFixed(1) + "px" }; });
    const a = document.getElementById("stage")?.animate(frames, { delay: q.t * 1000, duration: q.sec * 1000, easing: "linear" });
    if (a) shaking.push(a);
}

/** 設定で強さを選んだとき、その強さで1回揺らして見せる */
export function tryShake(): void { if (!calm()) shake({ t: 0, px: 7, sec: 0.4 }); }

/** 動きを始めて、その動きの「画面の揺れ」を予約する。前の動きの揺れは止める（続けて攻撃したとき） */
function quake(start: () => void): void
{
    start();
    shaking.forEach(a => a.cancel()); shaking = [];
    for (const q of rig?.quake ?? []) shake(q);
}

/** いま出ているキャラが、その動きをできるか（倒れている・動きが無い・絵を読みこみ中・「動きを減らす」設定なら false） */
export const canPlay = (name: string): boolean => !!rig?.canvas.isConnected && !calm() && !rig.down && rig.has(name);
/** 敵の攻撃を受ける動き（guard・damage・special・revive）の用意。sec＝始めてから受けるまでの秒数（動かないキャラは 0）、at＝盾や武器で受ける場所（画面の中の位置。体で受けるなら無し）、back＝受けてから、返した攻撃が敵に当たるまでの秒数（返さない動きは 0）、hold＝受けてから、倒れきるまでの秒数（倒れない動きは 0） */
export function heroTake(name: string): { sec: number; at?: readonly [number, number]; back: number; hold: number }
{
    if (!rig || !canPlay(name)) return { sec: 0, back: 0, hold: 0 };
    const { sec, at, down } = rig.take(name);
    return { sec, back: Math.max(0, rig.hit(name) - sec), hold: Math.max(0, down - sec), ...(at ? { at: [PLACE.left + at[0] * PLACE.k, PLACE.top + at[1] * PLACE.k] as const } : {}) };
}

/** 動きの相手。at＝ねらった敵の、当てる場所（800×450 の画面の中）、foes＝当たった敵の場所、raid＝敵の攻撃を受けている所（自分の番ではない）、rows＝技の光をもらう仲間が、左の何行目にいるか（上から 0。その行が光る） */
export interface Party { at?: [number, number] | undefined; foes?: readonly Mark[]; raid?: boolean; rows?: readonly number[] }
/** 動きを始める。相手に当たるまでの秒数を返す（動かないキャラは 0） */
export function playHero(name: string, { at, foes = [], raid = false, rows = [] }: Party = {}): number
{
    const doll = rig;
    if (doll && calm()) hitOnly(doll.id, doll.real(name), doll.hit(name));
    if (!doll || !canPlay(name)) return 0;
    doll.raid = raid; doll.rows = rows.map(k => [HUD.mateLeft, HUD.mateTop + k * HUD.mateStep, HUD.mateW, HUD.mateH]);
    quake(() => doll.play(name, foesOf(at, foes)));
    return doll.hit(name);
}
/** いま出ているキャラが、いちばん新しく呼んだ獣（マリンだけ） */
export const lastBeast = (): Beast | undefined => rig?.beast;
/** 番の終わりに、呼んである獣が来て、敵に当たる（マリン）。marks＝当たる敵の場所、herd の foes＝その番号。見せられなければ false */
export function playHerd(herd: readonly Comer[], marks: readonly Mark[]): boolean
{
    const doll = rig;
    if (!doll || !canPlay("herd")) return false;
    doll.herd = herd; doll.raid = false; doll.rows = [];
    quake(() => doll.play("herd", foesOf(undefined, marks)));
    return true;
}
/** いま出ているキャラの、その動きの長さ（秒。動かないキャラは 0） */
export const heroLong = (name: string): number => rig && canPlay(name) ? rig.long(name) : 0;
/** 倒れる。寝た姿のまま、体力が戻るまで動かない（起き上がらせるのは mountHero） */
export function fallHero(): void
{
    const doll = rig;
    if (doll && canPlay("revive")) quake(() => doll.fall());
}

/** 絵を先に読んでおく（最初の戦闘で待たせない） */
export function preloadHero(id: string): void { void loadDoll(id, mountHero); preloadStand(id); readySounds(id); }
/** キャラを選ぶ画面：いま見ている人（first）の人形を先に、残りは前から順に1人ずつ読む（人形は20人で約5MBある。変更前は、全員ぶんをいっぺんに読みはじめて、見たい人が後まわしになった） */
export function preloadHeroes(first: string, ids: readonly string[]): void
{
    preloadHero(first);
    if (line.length) return;                              // もう、順に読んでいる
    line = [first, ...ids];
    const next = (): void => { const id = line[0]; if (id) void loadDoll(id, mountHero).then(() => { line.shift(); next(); }); };
    next();
}
let line: string[] = [];
/** 立ち絵だけを読む（人形を読んでいる間と、人形を使えない端末で出す） */
export function preloadStand(id: string): void
{
    const h = STANDS[id];
    if (!h || images[id]) return;
    const im = new Image();
    im.src = h.url;
    images[id] = im;
}

function setup(): boolean
{
    if (gl) return true;
    if (broken) return false;
    canvas = document.createElement("canvas");
    gl = canvas.getContext("webgl", { premultipliedAlpha: true });
    const g = gl, pr = g?.createProgram() ?? null;
    if (!g || !pr) { broken = true; gl = null; return false; }
    for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]] as const)
    {
        const s = g.createShader(type) as WebGLShader;
        g.shaderSource(s, src); g.compileShader(s); g.attachShader(pr, s);
    }
    g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) { broken = true; gl = null; return false; }
    g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const loc = g.getAttribLocation(pr, "p");
    g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
    const tex = g.createTexture(), points = g.getParameter(g.ARRAY_BUFFER_BINDING) as WebGLBuffer | null, cv = canvas;
    g.bindTexture(g.TEXTURE_2D, tex);
    relight = new Relight(g, () => cv.offsetWidth, [0, 1]);
    restore = () => { g.useProgram(pr); g.bindTexture(g.TEXTURE_2D, tex); g.bindBuffer(g.ARRAY_BUFFER, points); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0); };
    for (const [k, val] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]] as const) g.texParameteri(g.TEXTURE_2D, k, val);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    prog = pr;
    // 端末が描画の資源を取り上げたら、作り直さずに止まった絵へ切りかえる
    canvas.addEventListener("webglcontextlost", () => { const box = canvas?.parentElement, id = shown; broken = true; gl = null; shown = ""; if (box) still(box, id); });
    return true;
}

function still(box: HTMLElement, id: string): void
{
    const h = STANDS[id];
    if (!h) return;
    box.innerHTML = '<img src="' + h.url + '" alt="">';
    addShade(box, h.at); moveShade(stand(h));
}

// ---- 足もとの影。影が無いと、背景の床に立って見えない。左右の足の下に濃い影、間に広く薄い影を置き、足の動きに付いていく ----
const WIDE = 64;                                   // 広い影の、もとの幅の半分（style.css の .shade i:first-child）
const shade = document.createElement("div");
shade.className = "shade"; shade.innerHTML = "<i></i><i></i><i></i>";
let shadeView: [number, number, number, number] = [0, 0, W, H], shadeK = 1;      // 絵の座標から、舞台の座標へ直すための値

function addShade(box: HTMLElement, view: [number, number, number, number]): void
{
    box.prepend(shade);
    shadeView = view; shadeK = box.offsetWidth / view[2];
}

/** 立ったままの足。3つめは、床から上げた高さ */
const stand = (h: Stand): [number, number, number][] => h.feet.map(([x, y]) => [x, y, 0]);

function moveShade(feet: [number, number, number][]): void
{
    const at = feet.map(([x, y, up]) => ({ x: (x - shadeView[0]) * shadeK, y: (y - shadeView[1]) * shadeK, up: up * shadeK })), [a, b] = at, [wide, ...spots] = Array.from(shade.children) as HTMLElement[];
    if (!a || !b || !wide) return;
    wide.style.transform = "translate(" + ((a.x + b.x) / 2).toFixed(1) + "px," + ((a.y + b.y) / 2).toFixed(1) + "px) scaleX(" + (0.62 + Math.abs(a.x - b.x) / 2 / WIDE).toFixed(3) + ")";
    spots.forEach((e, i) =>
    {
        const f = at[i];
        if (!f) return;
        const low = Math.max(0.25, 1 - f.up / 18);        // 足を上げたら、影は薄く小さくなる
        e.style.transform = "translate(" + f.x.toFixed(1) + "px," + f.y.toFixed(1) + "px) scale(" + low.toFixed(2) + ")";
        e.style.opacity = low.toFixed(2);
    });
}

function draw(now: number): void
{
    if (!gl || !prog) return;
    const lit = relight?.begin() ?? false;
    gl.uniform1f(gl.getUniformLocation(prog, "t"), calm() ? 0 : now / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (lit) { relight?.end(); restore(); }
}

function loop(now: number): void
{
    raf = 0;
    if (!gl || !canvas?.isConnected) return;          // 戦闘の画面を離れたら止まる
    if (now - last >= FRAME_MS - 2) { last = now; draw(now); }
    if (!calm()) raf = requestAnimationFrame(loop);
}

/** 画面を作り直したあとに呼ぶ。id="hero" の枠があれば、絵を入れて動かす */
export function mountHero(): void
{
    const box = document.getElementById("hero"), id = box?.dataset.char ?? "", h = STANDS[id];
    if (!box || !h) return;
    preloadHero(id);
    if (mountRig(box, id)) return;
    box.classList.remove("rig"); box.style.cssText = wideBox(id);
    const im = images[id] as HTMLImageElement;
    if (!im.complete || !im.naturalWidth) { im.addEventListener("load", mountHero, { once: true }); return; }
    if (!setup() || !gl || !prog || !canvas) { still(box, id); return; }
    if (shown !== id)
    {
        const tall = h.sole - h.head, [x, y, w, t] = h.at;
        canvas.width = w * 2; canvas.height = t * 2; gl.viewport(0, 0, w * 2, t * 2);
        if (relight) relight.body = [(h.head - y) / t, (h.sole - y) / t];
        gl.uniform4f(gl.getUniformLocation(prog, "at"), x, y, w, t);
        gl.uniform3f(gl.getUniformLocation(prog, "breath"), h.sole - tall * BREATH_FOOT, h.sole - tall * BREATH_TOP, BREATH_Y * tall / BREATH_H);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        const pad = Array.from({ length: MAX_SWAY }, (_, i) => h.sway[i]);
        gl.uniform4fv(gl.getUniformLocation(prog, "area"), pad.flatMap(s => s ? [...s.c, ...s.r] : [0, 0, 1, 1]));
        gl.uniform4fv(gl.getUniformLocation(prog, "axis"), pad.flatMap(s => s ? [...s.a, ...s.b] : [0, 0, 1, 1]));
        gl.uniform3fv(gl.getUniformLocation(prog, "move"), pad.flatMap(s => s ? [...s.m, s.s] : [0, 0, 0]));
        shown = id;
    }
    box.replaceChildren(canvas);
    addShade(box, h.at); moveShade(stand(h));
    draw(performance.now());
    if (!raf) raf = requestAnimationFrame(loop);
}
