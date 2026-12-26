// 戦闘・店・宝箱の背景。階ごとの絵に、光のゆれと、舞うチリを付ける（仮の見た目。絵は tools/make-backdrops.mjs で作る）。
// 光のゆれ：奥の光が弱い絵の上に、強い絵を重ね、その濃さだけを変える（style.css の @keyframes）。
//   濃さだけなら画面の合成で済むので、スマホでも軽い。絵ごとに光の場所が少し違うので、影も一緒にゆれて見える。
// 画面の中身は操作のたびに作り直すが、背景まで作り直すと、動きが毎回はじめに戻るので、背景の要素だけは残す（setStage）。
import floor1 from "./art/bg_floor1.webp";
import floor1Lit from "./art/bg_floor1_lit.webp";
import floor2 from "./art/bg_floor2.webp";
import floor2Lit from "./art/bg_floor2_lit.webp";
import floor3 from "./art/bg_floor3.webp";
import floor3Lit from "./art/bg_floor3_lit.webp";
import { prefs } from "./settings";
import { SIZE, SKIN } from "./skin";

/** チリの流れ方。x・y は1秒に進む量（舞台の px。y はマイナスが上） */
interface Look { base: string; lit: string; x: number; y: number }
const LOOKS: readonly Look[] = [
    { base: floor1, lit: floor1Lit, x: 3.0, y: 2.0 },      // 石の回廊：ほこりが、ゆっくり落ちる
    { base: floor2, lit: floor2Lit, x: -2.5, y: -2.5 },    // あばらの通路：胞子が、奥の光のほうへ流れる
    { base: floor3, lit: floor3Lit, x: 0.8, y: -5.0 },     // 心臓の間：床から、ふわりと上がる
];

/** チリを出す場所と数。near はキャラの手前（数を少なく、大きめ）。手前にも舞うと、キャラが背景の中にいるように見える。文字と行動の枠にはかけない */
interface Zone { x: number; y: number; w: number; h: number; count: number; size: number; alpha: number }
const FAR: Zone = { x: 0, y: 56, w: SIZE.stageW, h: 176, count: 60, size: 1, alpha: 1 };
const NEAR: Zone = { x: 44, y: 62, w: 250, h: 150, count: 9, size: 1.35, alpha: 0.42 };
const FRAME_MS = 1000 / 30;            // 30回/秒で足りる（docs/quality-bar.md。電池のため、それ以上は描かない）
const DOT = 32;                        // チリ1つの元の絵の大きさ（縮めて使う）
const DENSITY = 2;                     // 描く細かさ（舞台の何倍か）

/** チリ1つ。z は近さ（0＝遠い・小さい・遅い、1＝近い・大きい・速い） */
interface Mote { x: number; y: number; z: number; sway: number; phase: number; blink: number }

export const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;     // 「動きを減らす」設定の端末では動かさない
/** 背景（灯りとチリ）を止めておくか。設定の「背景の動き」がオフのときも止める（戦闘の動きには、この設定は効かない） */
const still = (): boolean => !prefs.dust || calm();
/** 階の見た目。階を増やして絵がまだ無いときは、いちばん奥の絵を使う */
const lookOf = (floorIndex: number): number => Math.min(floorIndex, LOOKS.length - 1);

interface Layer { zone: Zone; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null; motes: Mote[] }

let box: HTMLElement | null = null, layers: Layer[] = [], dot: HTMLCanvasElement | null = null;
let shown = -1, drawn = -1, raf = 0, last = 0;      // drawn＝チリを最後に描いた階
const loaded = new Map<string, HTMLImageElement>();

/** その階の絵（動きなしの1枚）。背景の絵が無いイベントで使う */
export const floorArt = (floorIndex: number): string => (LOOKS[lookOf(floorIndex)] as Look).lit;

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

/** 設定の「背景の動き」を変えたときに呼ぶ。オンに戻したら、チリをまた動かす（オフは、次のコマで自分から止まる） */
export function wakeBackdrop(): void
{
    if (box?.isConnected && !raf && !still()) { last = 0; raf = requestAnimationFrame(loop); }
}

/** 舞台の中身を入れ替える。scene は、階の番号（戦闘）か "title"（タイトルと、そこから開く画面）。null なら背景なし（ふつうの黒い紙）。背景の要素は、作り直さずに残す。place は、暗くする場所の違い（style.css の [data-place]） */
export function setStage(stage: HTMLElement, html: string, scene: number | "title" | null, place: "battle" | "shop" | "chest" = "battle"): void
{
    stage.dataset.place = place;
    for (const c of Array.from(stage.childNodes)) if (c !== box && c !== layers[1]?.canvas && !(c instanceof HTMLElement && c.dataset.keep)) c.remove();      // data-keep＝設定の画面など、つまんでいる途中で消えると困る物
    if (scene === null) hide(stage);
    else if (scene === "title") { show(stage, 0); stage.dataset.backdrop = "title"; }      // 1階の門の絵を、口が真ん中に来るように大きく使う（置き方と幕は style.css）
    else show(stage, lookOf(scene));
    stage.insertAdjacentHTML("beforeend", html);
}

function hide(stage: HTMLElement): void
{
    delete stage.dataset.backdrop;
    box?.remove(); layers[1]?.canvas.remove();      // 外すと、ループは次の回で止まる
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
    if (!box.isConnected) stage.prepend(box, (layers[1] as Layer).canvas);
    if (!raf && !(still() && drawn === n)) { last = 0; raf = requestAnimationFrame(loop); }      // 止めている間は、階ごとに1回だけ描く（変更前は、画面を作り直すたびに1コマ描いて、チリが少し動いていた）
}

/** 重ねる順：弱い光の絵 → 強い光の絵 → 奥のチリ → 文字の所を暗くする幕。手前のチリだけは、キャラより前に置く（style.css の .dust） */
function build(): HTMLElement
{
    const b = document.createElement("div");
    b.className = "backdrop";
    b.innerHTML = '<i></i><i class="lit"></i><i class="veil"></i>';
    layers = [FAR, NEAR].map(makeLayer);
    (layers[1] as Layer).canvas.className = "dust";
    b.insertBefore((layers[0] as Layer).canvas, b.lastChild);
    return b;
}

function makeLayer(z: Zone): Layer
{
    const cv = document.createElement("canvas");
    cv.width = z.w * DENSITY; cv.height = z.h * DENSITY;
    Object.assign(cv.style, { left: z.x + "px", top: z.y + "px", width: z.w + "px", height: z.h + "px" });
    const motes = Array.from({ length: z.count }, () => ({ x: Math.random() * z.w, y: Math.random() * z.h, z: Math.random() ** 1.6, sway: 4 + Math.random() * 9, phase: Math.random() * Math.PI * 2, blink: 0.25 + Math.random() * 0.5 }));
    return { zone: z, canvas: cv, ctx: cv.getContext("2d"), motes };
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
    if (!box?.isConnected) return;     // 背景のある画面を離れたら止まる
    if (now - last >= FRAME_MS - 2)
    {
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;      // ほかのタブから戻ったときに、粒が飛ばないように上限を付ける
        for (const l of layers) drawMotes(l, now / 1000, dt);
        last = now; drawn = shown;
    }
    if (!still()) raf = requestAnimationFrame(loop);
}

function drawMotes(l: Layer, t: number, dt: number): void
{
    const { ctx, zone } = l;
    if (!ctx || !dot) return;
    const k = LOOKS[shown] as Look;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (const m of l.motes)
    {
        const speed = (0.5 + m.z) * zone.size;
        m.x = (m.x + k.x * speed * dt + zone.w) % zone.w;
        m.y = (m.y + k.y * speed * dt + zone.h) % zone.h;
        const x = m.x + Math.sin(t * 0.35 + m.phase) * m.sway, y = m.y + Math.sin(t * 0.27 + m.phase * 2) * m.sway * 0.5;
        const edge = Math.min(1, m.y / 24, (zone.h - m.y) / 24, m.x / 24, (zone.w - m.x) / 24);       // 端で急に消えたり出たりしないように、うすくする
        const size = (4.5 + m.z * 9) * zone.size;             // ぼけた縁まで入れた大きさ
        ctx.globalAlpha = Math.max(0, edge) * zone.alpha * (0.45 + 0.50 * (0.5 + 0.5 * Math.sin(t * m.blink * 2 + m.phase)));
        ctx.drawImage(dot, (x - size / 2) * DENSITY, (y - size / 2) * DENSITY, size * DENSITY, size * DENSITY);
    }
}
