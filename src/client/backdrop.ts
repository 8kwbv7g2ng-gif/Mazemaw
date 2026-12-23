// 戦闘の背景。階ごとの絵に、光のゆれと、舞うチリを付ける（仮の見た目。絵は tools/make-backdrops.mjs で作る）。
// 光のゆれ：奥の光が弱い絵の上に、強い絵を重ね、その濃さだけを変える（style.css の @keyframes）。
//   濃さだけなら画面の合成で済むので、スマホでも軽い。絵ごとに光の場所が少し違うので、影も一緒にゆれて見える。
// 画面の中身は操作のたびに作り直すが、背景まで作り直すと、動きが毎回はじめに戻るので、背景の要素だけは残す（setStage）。
import floor1 from "./art/bg_floor1.webp";
import floor1Lit from "./art/bg_floor1_lit.webp";
import floor2 from "./art/bg_floor2.webp";
import floor2Lit from "./art/bg_floor2_lit.webp";
import floor3 from "./art/bg_floor3.webp";
import floor3Lit from "./art/bg_floor3_lit.webp";
import { SIZE, SKIN } from "./skin";

/** チリの流れ方。x・y は1秒に進む量（舞台の px。y はマイナスが上） */
interface Look { base: string; lit: string; x: number; y: number }
const LOOKS: readonly Look[] = [
    { base: floor1, lit: floor1Lit, x: 3.0, y: 2.0 },      // 石の回廊：ほこりが、ゆっくり落ちる
    { base: floor2, lit: floor2Lit, x: -2.5, y: -2.5 },    // あばらの通路：胞子が、奥の光のほうへ流れる
    { base: floor3, lit: floor3Lit, x: 0.8, y: -5.0 },     // 心臓の間：床から、ふわりと上がる
];

const COUNT = 64;                      // チリの数（変更前 46。スマホの大きさでは気づけなかった）
const TOP = 56, BOTTOM = 236;          // チリを出す高さ（上の帯の下から、足もとまで）
const FRAME_MS = 1000 / 30;            // 30回/秒で足りる（docs/quality-bar.md。電池のため、それ以上は描かない）
const DOT = 32;                        // チリ1つの元の絵の大きさ（縮めて使う）
const DENSITY = 2;                     // 描く細かさ（舞台の何倍か）

/** チリ1つ。z は近さ（0＝遠い・小さい・遅い、1＝近い・大きい・速い） */
interface Mote { x: number; y: number; z: number; sway: number; phase: number; blink: number }

const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;     // 「動きを減らす」設定の端末では動かさない
/** 階の見た目。階を増やして絵がまだ無いときは、いちばん奥の絵を使う */
const lookOf = (floorIndex: number): number => Math.min(floorIndex, LOOKS.length - 1);

let box: HTMLElement | null = null, ctx: CanvasRenderingContext2D | null = null, dot: HTMLCanvasElement | null = null;
let motes: Mote[] = [], shown = -1, raf = 0, last = 0;
const loaded = new Map<string, HTMLImageElement>();

/** 先に読んでおく（戦闘に入った瞬間に、絵が遅れて出ないように） */
export function preloadBackdrop(floorIndex: number): void
{
    const k = LOOKS[lookOf(floorIndex)] as Look;
    for (const url of [k.base, k.lit])
    {
        if (loaded.has(url)) continue;
        const im = new Image(); im.src = url;
        loaded.set(url, im);
    }
}

/** 舞台の中身を入れ替える。floorIndex が null なら背景なし（ふつうの黒い紙）。背景の要素は、作り直さずに残す */
export function setStage(stage: HTMLElement, html: string, floorIndex: number | null): void
{
    for (const c of Array.from(stage.childNodes)) if (c !== box) c.remove();
    if (floorIndex === null) hide(stage);
    else show(stage, lookOf(floorIndex));
    stage.insertAdjacentHTML("beforeend", html);
}

function hide(stage: HTMLElement): void
{
    delete stage.dataset.backdrop;
    box?.remove();                     // 外すと、ループは次の回で止まる
}

function show(stage: HTMLElement, n: number): void
{
    stage.dataset.backdrop = String(n + 1);
    box ??= build();
    if (shown !== n)
    {
        const k = LOOKS[n] as Look;
        (box.children[0] as HTMLElement).style.backgroundImage = 'url("' + k.base + '")';
        (box.children[1] as HTMLElement).style.backgroundImage = 'url("' + k.lit + '")';
        dot = drawDot(SKIN.motes[n] ?? SKIN.motes[0]);
        shown = n;
    }
    if (!box.isConnected) stage.prepend(box);
    if (!raf) { last = 0; raf = requestAnimationFrame(loop); }
}

/** 重ねる順：弱い光の絵 → 強い光の絵 → チリ → 文字の所を暗くする幕 */
function build(): HTMLElement
{
    const b = document.createElement("div");
    b.className = "backdrop";
    b.innerHTML = '<i></i><i class="lit"></i><canvas></canvas><i class="veil"></i>';
    const cv = b.querySelector("canvas") as HTMLCanvasElement;
    cv.width = SIZE.stageW * DENSITY; cv.height = (BOTTOM - TOP) * DENSITY;
    cv.style.top = TOP + "px"; cv.style.height = BOTTOM - TOP + "px";
    ctx = cv.getContext("2d");
    motes = Array.from({ length: COUNT }, () => ({ x: Math.random() * SIZE.stageW, y: TOP + Math.random() * (BOTTOM - TOP), z: Math.random() ** 1.6, sway: 4 + Math.random() * 9, phase: Math.random() * Math.PI * 2, blink: 0.25 + Math.random() * 0.5 }));
    return b;
}

/** まわりがぼけた粒。毎回ぼかすと重いので、先に1つ描いておく */
function drawDot(color: string): HTMLCanvasElement
{
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = c.height = DOT;
    if (!g) return c;
    const r = g.createRadialGradient(DOT / 2, DOT / 2, 0, DOT / 2, DOT / 2, DOT / 2);
    r.addColorStop(0, color); r.addColorStop(0.28, color + "b0"); r.addColorStop(1, color + "00");
    g.fillStyle = r; g.fillRect(0, 0, DOT, DOT);
    return c;
}

function loop(now: number): void
{
    raf = 0;
    if (!box?.isConnected) return;     // 戦闘の画面を離れたら止まる
    if (now - last >= FRAME_MS - 2)
    {
        drawMotes(now / 1000, last ? Math.min(0.1, (now - last) / 1000) : 0);      // ほかのタブから戻ったときに、粒が飛ばないように上限を付ける
        last = now;
    }
    if (!calm()) raf = requestAnimationFrame(loop);
}

function drawMotes(t: number, dt: number): void
{
    if (!ctx || !dot) return;
    const k = LOOKS[shown] as Look, h = BOTTOM - TOP;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (const m of motes)
    {
        const speed = 0.5 + m.z;
        m.x = (m.x + k.x * speed * dt + SIZE.stageW) % SIZE.stageW;
        m.y = TOP + (m.y - TOP + k.y * speed * dt + h) % h;
        const x = m.x + Math.sin(t * 0.35 + m.phase) * m.sway, y = m.y + Math.sin(t * 0.27 + m.phase * 2) * m.sway * 0.5;
        const edge = Math.min(1, (m.y - TOP) / 24, (BOTTOM - m.y) / 24, m.x / 20, (SIZE.stageW - m.x) / 20);       // 端で急に消えたり出たりしないように、うすくする
        const size = 4.5 + m.z * 9;             // ぼけた縁まで入れた大きさ（変更前 2.6〜8）
        ctx.globalAlpha = Math.max(0, edge) * (0.45 + 0.50 * (0.5 + 0.5 * Math.sin(t * m.blink * 2 + m.phase)));
        ctx.drawImage(dot, (x - size / 2) * DENSITY, (y - TOP - size / 2) * DENSITY, size * DENSITY, size * DENSITY);
    }
}
