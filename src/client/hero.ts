// 戦闘画面の自分のキャラの絵と、待機の動き（呼吸と、布・羽根・髪の揺れ）。
// キリは骨組み（rig.ts）、ノアは部品に分けたコマ送り（frames.ts）、ジャックは1枚ずつのコマ送り（flip.ts。コインが敵まで飛ぶので、枠が広い）、ユノは1秒に約60枚の、全部のこまの絵（cels.ts）で動く。ほかのキャラは、動きができるまで1枚の絵を揺らすだけ。
// 揺らす方：絵は1枚の画像のまま。部品に分けず、決めた範囲だけを少しずらして描く（WebGL）。使えない端末では、止まった絵を出す
import kiri from "./art/kiri.webp";
import noa from "./art/noa.webp";
import vio from "./art/vio.webp";
import yuno from "./art/yuno.webp";
import jack from "./art/jack.webp";
import kiriRig from "./art/kiri_rig.webp";
import kiriGlow from "./art/kiri_glow.webp";
import kiriParts from "./art/kiri_rig.json";
import noaFrames from "./art/noa_frames.webp";
import noaSheet from "./art/noa_frames.json";
import jackFrames from "./art/jack_frames.webp";
import jackSheet from "./art/jack_frames.json";
import yunoIdle from "./art/yuno_idle.webp";
import yunoStrike from "./art/yuno_strike.webp";
import yunoMagic from "./art/yuno_magic.webp";
import yunoGuard from "./art/yuno_guard.webp";
import yunoHurt from "./art/yuno_hurt.webp";
import yunoSheet from "./art/yuno_cels.json";
import { CEL_VIEW, celHits, CelHero, celShield, preloadCels } from "./cels";
import { FlipHero, JACK } from "./flip";
import { FrameHero, NOA, type Quake } from "./frames";
import { Relight } from "./relight";
import { Rig } from "./rig";
import { KIRI } from "./rigs";
import { prefs, SHAKE } from "./settings";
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

const W = 260, H = 380;
const MAX_SWAY = 4;
const BREATH_SEC = 3.4, BREATH_Y = 4.5;   // 呼吸の1往復の秒数と、頭が上下する大きさ
const FRAME_MS = 33;                      // 約30コマ／秒。電池を使いすぎないため

/** feet は、足の裏の場所（足もとの影を置く） */
const HEROES: Record<string, { url: string; feet: [number, number, number][]; sway: Sway[] }> = {
    kiri: { url: kiri, feet: [[128, 352, 0], [192, 345, 0]], sway: [
        { c: [78, 200], r: [56, 110], a: [112, 200], b: [50, 200], m: [7, 13], s: 2.6 },      // なびく布
        { c: [147, 45], r: [34, 24], a: [147, 66], b: [140, 34], m: [3.5, 0], s: 3.4 },       // 髪
    ] },
    noa: { url: noa, feet: [[100, 371, 0], [200, 362, 0]], sway: [
        { c: [143, 248], r: [15, 48], a: [143, 208], b: [143, 280], m: [6, 0], s: 2.8 },      // 腰の布
    ] },
    vio: { url: vio, feet: [[97, 351, 0], [172, 347, 0]], sway: [
        { c: [96, 47], r: [32, 24], a: [122, 47], b: [74, 47], m: [2, 6], s: 2.4 },           // 帽子の羽根
        { c: [92, 285], r: [30, 60], a: [92, 225], b: [92, 315], m: [8, 0], s: 3.0 },         // コートのすそ（左）
        { c: [180, 285], r: [22, 60], a: [180, 225], b: [180, 315], m: [8, 0], s: 3.0 },      // コートのすそ（右）
    ] },
    yuno: { url: yuno, feet: [[80, 350, 0], [146, 350, 0]], sway: [                               // 横向きの立ち絵（変更前は正面向きで、足 82・150、つえのしずく 205, 80、すそ 105, 325）
        { c: [193, 82], r: [20, 34], a: [193, 58], b: [193, 100], m: [5, 0], s: 2.2 },         // つえのしずく
        { c: [110, 325], r: [85, 75], a: [110, 250], b: [110, 350], m: [7, 0], s: 3.4 },      // 服のすそ
    ] },
    jack: { url: jack, feet: [[112, 346, 0], [182, 350, 0]], sway: [
        { c: [75, 262], r: [50, 55], a: [118, 235], b: [45, 275], m: [5, 11], s: 2.6 },       // コートのすそ（左）
        { c: [186, 270], r: [20, 50], a: [186, 225], b: [186, 298], m: [6, 0], s: 2.6 },      // コートのすそ（右）
        { c: [165, 138], r: [18, 32], a: [160, 112], b: [168, 160], m: [6, 0], s: 2.2 },      // えりまきの先
        { c: [96, 46], r: [24, 20], a: [114, 52], b: [84, 42], m: [1, 5], s: 2.2 },           // 帽子の羽根
    ] },
};

/** 顔の場所（260×380 の絵の中の、中心と半径）。仲間の行や上の帯に、丸く切り抜いて出す */
const FACES: Record<string, [number, number, number]> = { kiri: [154, 66, 34], noa: [151, 62, 34], vio: [140, 66, 38], yuno: [102, 80, 36], jack: [134, 60, 38] };      // ユノは横向きの絵に合わせた（変更前 130, 80, 36。正面向きの絵）

/** 顔だけの絵。絵がまだ無いキャラは、空の文字を返す */
export function faceHtml(id: string, size: number): string
{
    const f = FACES[id], h = HEROES[id];
    if (!f || !h) return "";
    const k = size / (f[2] * 2);
    return '<i style="background:url(' + h.url + ") " + (-(f[0] - f[2]) * k).toFixed(1) + "px " + (-(f[1] - f[2]) * k).toFixed(1) + "px/" + (W * k).toFixed(1) + 'px auto no-repeat"></i>';
}

/** 立ち絵（止まった絵）。大きさは、置く側の CSS で決める。絵がまだ無いキャラは、空の文字を返す */
export const standHtml = (id: string): string => HEROES[id] ? '<img src="' + HEROES[id].url + '" alt="">' : "";

const VERT = "attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;
varying vec2 v;uniform sampler2D tex;uniform float t;
uniform vec4 area[${MAX_SWAY}];uniform vec4 axis[${MAX_SWAY}];uniform vec3 move[${MAX_SWAY}];
void main(){
  vec2 q=v*vec2(${W}.,${H}.),d=vec2(0.);
  d.y-=${BREATH_Y.toFixed(1)}*(.5-.5*cos(t*6.2832/${BREATH_SEC.toFixed(1)}))*smoothstep(330.,110.,q.y);
  for(int i=0;i<${MAX_SWAY};i++){
    vec4 e=area[i],x=axis[i];vec3 m=move[i];
    if(m.z<=0.)continue;
    vec2 k=(q-e.xy)/e.zw,l=x.zw-x.xy;
    float in_=1.-smoothstep(.55,1.,length(k)),far=clamp(dot(q-x.xy,l)/dot(l,l),0.,1.2);
    d+=m.xy*in_*far*sin(t*6.2832/m.z-far*1.8);
  }
  vec2 u=(q-d)/vec2(${W}.,${H}.);
  gl_FragColor=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?vec4(0.):texture2D(tex,u);
}`;

let canvas: HTMLCanvasElement | null = null, gl: WebGLRenderingContext | null = null, prog: WebGLProgram | null = null;
let relight: Relight | null = null, restore: () => void = () => {};
let broken = false, shown = "", raf = 0, last = 0;
const images: Record<string, HTMLImageElement> = {};
const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;   // 「動きを減らす」設定の端末では動かさない

export const hasHero = (id: string): boolean => id in HEROES;

/** 動きのあるキャラ（骨組みか、コマ送りか、全部のこまの絵）。view は描く範囲で、踏み込みや武器の分だけ絵の枠より広い（style.css の .hero.rig と合わせる）。px は座標1あたりの画素数 */
interface Actor
{
    readonly canvas: HTMLCanvasElement; readonly feet: [number, number, number][]; busy: boolean;
    play(name: string, aim?: [number, number], foes?: readonly Mark[]): void; step(dt: number): void; draw(): void;
    prepare?(): Promise<void>;          // 動きの大きい絵を読みこむ（このキャラで遊ぶときだけ）
    has?(name: string): boolean;        // その動きの絵を、もう読みこんだか
    mounted?(box: HTMLElement): void;   // 画面を作り直して、枠に入れたとき
    reset?(): void;                     // 別の戦いが始まったとき
    quake?: Quake[];                    // いま始めた動きの、画面の揺れ
}
/** hit＝動きの名前ごとの、当たるまでの秒数。later＝あとから読む、動きの大きい絵、shield＝盾の表の場所（画面の中の位置） */
interface ActorDef { urls: string[]; later?: string[]; shield?: readonly [number, number]; view: [number, number, number, number]; px: number; hit: Record<string, number>; quake?: Record<string, Quake[]>; make(cv: HTMLCanvasElement, ims: HTMLImageElement[], view: [number, number, number, number]): Actor }
const hits = (m: Record<string, { hit?: number }>): Record<string, number> => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.hit ?? 0]));
const YUNO = { attack: yunoStrike, cast: yunoMagic, guard: yunoGuard, damage: yunoHurt };
const RIGS: Record<string, ActorDef> = {
    kiri: { urls: [kiriRig, kiriGlow], view: [-40, -10, 490, 390], px: 1.5, hit: hits(KIRI.motions), make: (cv, ims, view) => new Rig(cv, KIRI, kiriParts.parts, [ims[0] as HTMLImageElement, ims[1] as HTMLImageElement], view) },
    noa: { urls: [noaFrames], view: [-215, -600, 925, 620], px: 1, hit: hits(NOA.motions), quake: Object.fromEntries(Object.entries(NOA.motions).map(([k, m]) => [k, m.quake ?? []])), make: (cv, ims, view) => new FrameHero(cv, NOA, noaSheet, ims[0] as HTMLImageElement, view) },
    jack: { urls: [jackFrames], view: [-190, -560, 1980, 580], px: 1, hit: hits(JACK.motions), make: (cv, ims, view) => new FlipHero(cv, JACK, jackSheet, ims[0] as HTMLImageElement, view) },
    yuno: { urls: [yunoIdle], later: Object.values(YUNO), shield: celShield(yunoSheet), view: CEL_VIEW, px: 1, hit: celHits(yunoSheet), make: (cv, ims) => new CelHero(cv, yunoSheet, ims[0] as HTMLImageElement, YUNO) },
};
const SLOW_MS = 24;                                // こまの間隔が、予定（FRAME_MS）よりこれ以上のび続ける端末では、絵を粗くして軽くする
const made: Record<string, Actor> = {};            // 作った物は、使い回す。キャラ選択で切り替えるたびに作ると、ブラウザが持てる描画の数（16くらい）を超えて、古い物から止められる
let rig: Actor | null = null, rigId = "", rigRaf = 0, rigLast = 0, gaps: number[] = [];
const rigReady: Record<string, HTMLImageElement[]> = {};
const rigFailed = new Set<string>();

function rigLoop(now: number): void
{
    rigRaf = 0;
    if (!rig?.canvas.isConnected) return;
    const real = now - rigLast, dt = Math.min(0.1, real / 1000);
    if (rig.busy || dt * 1000 >= FRAME_MS - 2)      // 待機は約30コマ／秒、攻撃中は画面の速さで描く。刃の軌跡がなめらかになるよう、攻撃中は計算も細かくする
    {
        rigLast = now;
        const n = Math.max(1, Math.round(dt * (rig.busy ? 240 : 120)));
        for (let i = 0; i < n; i++) rig.step(dt / n);
        rig.draw();
        moveShade(rig.feet);
        // 描くのが追いつかず、こまの間隔がのび続けたら、一度だけ細かさを半分にする
        gaps.push(real);
        if (gaps.length >= 20)
        {
            const mid = gaps.sort((a, b) => a - b)[10] as number, cv = rig.canvas;
            if (mid > FRAME_MS + SLOW_MS && !cv.dataset.small) { cv.dataset.small = "1"; cv.width = Math.round(cv.width / 2); cv.height = Math.round(cv.height / 2); rig.draw(); }      // 大きさを変えると絵が消えるので、すぐに描き直す（変更前は、次のこままで、キャラが一瞬消えた）
            gaps = [];
        }
    }
    rigRaf = requestAnimationFrame(rigLoop);
}

/** 動くキャラを用意する。絵がまだか、作れなければ null */
function makeRig(id: string): Actor | null
{
    const r = RIGS[id], ims = rigReady[id] ?? [], old = made[id];
    if (old || !r || rigFailed.has(id) || !loaded(r, ims)) return old ?? null;
    const cv = document.createElement("canvas");
    cv.width = r.view[2] * r.px; cv.height = r.view[3] * r.px;
    try { made[id] = r.make(cv, ims, r.view); }
    catch { rigFailed.add(id); return null; }
    cv.addEventListener("webglcontextlost", () => { made[id]?.reset?.(); delete made[id]; if (rigId === id) rig = null; rigFailed.add(id); mountHero(); });
    return made[id] ?? null;
}
const loaded = (r: ActorDef, ims: readonly HTMLImageElement[]): boolean => ims.length >= r.urls.length && ims.every(im => im.complete && im.naturalWidth > 0);

/** 骨組みの絵を枠に入れる。使えないときは false（1枚の絵に切りかえる） */
function mountRig(box: HTMLElement, id: string): boolean
{
    const r = RIGS[id];
    if (!r || rigFailed.has(id)) return false;
    if (!loaded(r, rigReady[id] ?? [])) return true;      // 読み込み中。終わったら、もう一度呼ばれる
    const next = makeRig(id);
    if (!next) { rig = null; return false; }
    if (!rigRaf || rig !== next) next.reset?.();          // 止まっていた＝前の戦いから離れていた
    rig = next; rigId = id;
    box.classList.add("rig");
    box.replaceChildren(rig.canvas);
    rig.mounted?.(box);
    rig.draw();
    addShade(box, r.view);
    moveShade(rig.feet);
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

/** いま出ているキャラが、その動きをできるか（動きが無い・絵を読みこみ中・「動きを減らす」設定なら false） */
export const canPlay = (name: string): boolean => !!rig?.canvas.isConnected && !calm() && RIGS[rigId]?.hit[name] !== undefined && (rig.has?.(name) ?? true);
/** 敵の攻撃を受ける動き（guard・damage）の用意。sec＝始めてから当たるまでの秒数（動かないキャラは 0）、at＝盾で受ける場所（画面の中の位置。体で受けるなら無し） */
export const heroTake = (name: string): { sec: number; at?: readonly [number, number] } => canPlay(name) ? { sec: RIGS[rigId]?.hit[name] ?? 0, at: name === "guard" ? RIGS[rigId]?.shield : undefined } : { sec: 0 };

/** 動きを始める。at＝ねらった敵の、当てる場所（800×450 の画面の中）、foes＝当たった敵の場所。相手に当たるまでの秒数を返す（動かないキャラは 0） */
export function playHero(name: string, at?: [number, number], foes: readonly Mark[] = []): number
{
    if (!rig || !canPlay(name)) return 0;
    const box = rig.canvas.parentElement, [vx, vy, vw, vh] = (RIGS[rigId] as ActorDef).view;
    rig.play(name, at && box ? [(at[0] - box.offsetLeft) / box.offsetWidth * vw + vx, (at[1] - box.offsetTop) / box.offsetHeight * vh + vy] : undefined, foes);
    shaking.forEach(a => a.cancel()); shaking = [];      // 続けて攻撃したら、前の揺れは止める
    for (const q of rig.quake ?? RIGS[rigId]?.quake?.[name] ?? []) shake(q);
    return RIGS[rigId]?.hit[name] ?? 0;
}

const playing = new Set<string>();                 // 自分が遊んでいるキャラ
/** 動きの大きい絵を用意する。待機の絵がまだなら、読めたときにもう一度呼ばれる */
function warm(id: string): void { if (playing.has(id) && !calm()) void makeRig(id)?.prepare?.(); }

/** 絵を先に読んでおく（最初の戦闘で待たせない）。mine＝自分が遊んでいるキャラ。動きの大きい絵は、このときだけ読む（選ぶ画面で、全員の分を読まないように） */
export function preloadHero(id: string, mine = false): void
{
    const h = HEROES[id];
    const r = RIGS[id];
    if (r && !rigReady[id]) rigReady[id] = r.urls.map(u => { const im = new Image(); im.onload = () => { warm(id); mountHero(); }; im.onerror = () => { rigFailed.add(id); mountHero(); }; im.src = u; return im; });
    if (mine && r?.later && !calm()) { playing.add(id); preloadCels(r.later); warm(id); }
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
    canvas.width = W * 2; canvas.height = H * 2;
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
    relight = new Relight(g, () => cv.offsetWidth, [0.08, 0.93], 0.35);       // 1枚の絵には、うすい光のふちが焼きこまれているので落とす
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
    const h = HEROES[id];
    if (!h) return;
    box.innerHTML = '<img src="' + h.url + '" alt="">';
    addShade(box, [0, 0, W, H]); moveShade(h.feet);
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
    const box = document.getElementById("hero"), id = box?.dataset.char ?? "", h = HEROES[id];
    if (!box || !h) return;
    preloadHero(id);
    if (mountRig(box, id)) return;
    box.classList.remove("rig");
    const im = images[id] as HTMLImageElement;
    if (!im.complete || !im.naturalWidth) { im.addEventListener("load", mountHero, { once: true }); return; }
    if (!setup() || !gl || !prog || !canvas) { still(box, id); return; }
    if (shown !== id)
    {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        const pad = Array.from({ length: MAX_SWAY }, (_, i) => h.sway[i]);
        gl.uniform4fv(gl.getUniformLocation(prog, "area"), pad.flatMap(s => s ? [...s.c, ...s.r] : [0, 0, 1, 1]));
        gl.uniform4fv(gl.getUniformLocation(prog, "axis"), pad.flatMap(s => s ? [...s.a, ...s.b] : [0, 0, 1, 1]));
        gl.uniform3fv(gl.getUniformLocation(prog, "move"), pad.flatMap(s => s ? [...s.m, s.s] : [0, 0, 0]));
        shown = id;
    }
    box.replaceChildren(canvas);
    addShade(box, [0, 0, W, H]); moveShade(h.feet);
    draw(performance.now());
    if (!raf) raf = requestAnimationFrame(loop);
}
