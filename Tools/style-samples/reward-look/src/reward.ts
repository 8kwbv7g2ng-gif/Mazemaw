// 報酬画面の見た目の案5つ（見本だけ。ゲームには入れていない）。ゲームの画面を開いて、上の仲間の欄・カード・下の帯はそのまま使い、間の絵を描きかえる。
// 使い方は run.cjs。色は skin.ts、線は地図と同じペン（mappen.ts）を使う。
import { Pen } from "../../../../src/client/mappen";
import { Pt, Rand, seeded } from "../../../../src/client/mapshape";
import { drawSheet, newCanvas } from "../../../../src/client/mapsheet";
import { arrowMark, brush, loop, markSvg } from "../../../../src/client/marks";
import { MAP, SKIN } from "../../../../src/client/skin";

export type Ctx = CanvasRenderingContext2D;
const W = 800, H = 450;
export const mix = (a: string, b: string, t: number): string => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
export const fade = (c: string, a: number): string => c + Math.round(a * 255).toString(16).padStart(2, "0");
export const BONE = mix(SKIN.ink, SKIN.stone, 0.25), FLESH = mix(SKIN.atk, SKIN.boss, 0.45), ROCK = mix(SKIN.stone, SKIN.tile, 0.45);

export const poly = (p: readonly Pt[]): Path2D => new Path2D("M" + p.map(([x, y]) => x.toFixed(1) + " " + y.toFixed(1)).join("L") + "Z");
export const smooth = (p: readonly Pt[], step = 3): Pt[] => Pen.smooth(p, step);
export const arc = (cx: number, cy: number, rx: number, ry: number, a: number, b: number, n = 16): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const g = (a + (b - a) * i / n) * Math.PI / 180; return [cx + Math.cos(g) * rx, cy + Math.sin(g) * ry] as const; });

export function lin(c: Ctx, x0: number, y0: number, x1: number, y1: number, ...s: [number, string][]): CanvasGradient { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [o, k] of s) g.addColorStop(o, k); return g; }
export function rad(c: Ctx, x: number, y: number, r0: number, r1: number, ...s: [number, string][]): CanvasGradient { const g = c.createRadialGradient(x, y, r0, x, y, r1); for (const [o, k] of s) g.addColorStop(o, k); return g; }
export function glow(c: Ctx, x: number, y: number, r: number, color: string, a: number, mode: GlobalCompositeOperation = "screen"): void
{ c.save(); c.globalCompositeOperation = mode; c.fillStyle = rad(c, x, y, 0, r, [0, fade(color, a)], [0.45, fade(color, a * 0.4)], [1, fade(color, 0)]); c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }

/** 筆の跡：形の中に、短い線をたくさん重ねる（戦闘の背景と同じ、絵の具のむら） */
export function streaks(c: Ctx, rand: Rand, clip: Path2D | null, box: readonly [number, number, number, number], n: number, cols: readonly string[], ang: number, len: number, a: number, w = 1.6): void
{
    const p = new Pen(c, "", rand); c.save(); if (clip) c.clip(clip);
    for (let i = 0; i < n; i++)
    {
        const x = box[0] + rand() * box[2], y = box[1] + rand() * box[3], g = ang + (rand() - 0.5) * 0.7, l = len * (0.4 + rand());
        p.ink = cols[Math.floor(rand() * cols.length)] as string; p.flick([x, y], [x + Math.cos(g) * l, y + Math.sin(g) * l], w * (0.5 + rand()), a, 3);
    }
    c.restore();
}
/** 立体に見せた形：塗り・筆の跡・影の斜線・黒いペンの輪郭 */
export function solid(c: Ctx, rand: Rand, pts: readonly Pt[], fill: string | CanvasGradient, tone: string, o: { ang?: number; n?: number; edge?: number; side?: Pt; hatch?: number; smooth?: boolean } = {}): Path2D
{
    const p = o.smooth === false ? [...pts] : smooth([...pts, pts[0] as Pt], 2.5), path = poly(p), xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
    c.fillStyle = fill; c.fill(path);
    streaks(c, rand, path, [x, y, w, h], o.n ?? Math.round(w * h / 90), [mix(tone, SKIN.dark, 0.45), mix(tone, SKIN.ink, 0.35), mix(tone, SKIN.dark, 0.2)], o.ang ?? 0.5, 9, 0.4);
    const pen = new Pen(c, SKIN.dark, rand);
    if (o.hatch !== 0) { c.save(); c.clip(path); pen.hatch(p, 0.9, 3.4, 0.9, o.hatch ?? 0.5, o.side ?? [0.7, 0.6]); c.restore(); }      // 大きな形では、斜線が長くなりすぎるので引かない
    pen.ink = SKIN.dark; pen.outline(p, o.edge ?? 2.2, 0.95, 0.04);
    return path;
}
/** 牙。base の両はしから先へ、少し曲がって細くなる */
export function tooth(c: Ctx, rand: Rand, x: number, y: number, w: number, len: number, lean: number, color = BONE): void
{
    const s = Math.sign(len), q: Pt[] = [[x - w / 2, y - s * 8], [x - w * 0.52, y + len * 0.18], [x - w * 0.30 + lean * 0.4, y + len * 0.62], [x + lean, y + len], [x + w * 0.27 + lean * 0.6, y + len * 0.6], [x + w * 0.5, y + len * 0.15], [x + w / 2, y - s * 8]];
    solid(c, rand, q, lin(c, 0, y, 0, y + len, [0, mix(color, SKIN.wood, 0.55)], [0.35, mix(color, SKIN.stoneDark, 0.15)], [1, color]), color, { ang: 1.5, side: [1, 0.1], hatch: 0.55, n: Math.round(w * Math.abs(len) / 34) });
    const pen = new Pen(c, SKIN.onColor, rand); pen.line([[x - w * 0.22, y + len * 0.12], [x - w * 0.16 + lean * 0.3, y + len * 0.45], [x + lean * 0.7 - w * 0.03, y + len * 0.78]], 1.8, 0.5, 0.3);
}
/** コイン1枚。k は見る角度（1で真上から）。迷宮の硬貨なので、うずまきの道が彫ってある */
export function coin(c: Ctx, rand: Rand, x: number, y: number, r: number, k = 0.45, turn = 0): void
{
    c.save(); c.translate(x, y); c.rotate(turn); const t = r * 0.26 * (1 - k * 0.6), pen = new Pen(c, SKIN.dark, rand);
    c.fillStyle = fade(SKIN.dark, 0.45); c.beginPath(); c.ellipse(2, t + 3, r * 1.08, r * k * 1.1, 0, 0, 7); c.fill();
    const side = poly([...arc(0, t, r, r * k, 0, 180), ...arc(0, 0, r, r * k, 180, 0)]); c.fillStyle = mix(SKIN.gold, SKIN.wood, 0.75); c.fill(side); c.strokeStyle = SKIN.dark; c.lineWidth = 1.6; c.stroke(side);
    const top = poly(arc(0, 0, r, r * k, 0, 360, 24)); c.fillStyle = lin(c, -r, -r * k, r, r * k, [0, mix(SKIN.gold, SKIN.ink, 0.5)], [0.45, SKIN.gold], [1, mix(SKIN.gold, SKIN.wood, 0.55)]); c.fill(top);
    pen.outline(arc(0, 0, r, r * k, 0, 350, 20), 1.7, 0.95, 0); pen.ink = mix(SKIN.gold, SKIN.wood, 0.85); pen.outline(arc(0, 0, r * 0.74, r * 0.74 * k, 0, 350, 18), 1, 0.9, 0.1);
    if (r > 8) pen.line(([[-0.42, 0.40], [0.44, 0.40], [0.44, -0.40], [-0.40, -0.40], [-0.40, 0.10], [0.14, 0.10], [0.14, -0.10]] as Pt[]).flatMap(([u, v]) => [[u * r, v * r * k], [u * r, v * r * k]] as Pt[]), 1.3, 0.95, 0, false);
    pen.ink = SKIN.onColor; pen.line(arc(0, 0, r * 0.88, r * 0.88 * k, 195, 262, 8), 1.3, 0.8, 0);
    c.restore();
}
/** レリックの見本（古い護符）。s=1 で台座の半径 30 */
export function amulet(c: Ctx, rand: Rand, x: number, y: number, s: number, cord: readonly Pt[][]): void
{
    const pen = new Pen(c, SKIN.dark, rand);
    for (const l of cord) { pen.ink = SKIN.dark; pen.line(l, 5, 0.9, 0, false); pen.ink = mix(SKIN.woodLight, SKIN.ink, 0.25); pen.line(l, 2.6, 1, 0.05, false); }
    const ring = arc(0, -37, 8, 8, 0, 345, 12);
    c.save(); c.translate(x, y); c.scale(s, s);
    pen.ink = SKIN.dark; pen.outline(ring, 6, 1, 0); pen.ink = SKIN.gold; pen.outline(ring, 3, 1, 0);
    const disk = arc(0, 0, 30, 30, 0, 345, 15).map(([u, v], i) => [u * (i % 2 ? 1 : 0.965), v * (i % 2 ? 1 : 0.965)] as const);
    solid(c, rand, disk, rad(c, -8, -10, 2, 42, [0, mix(SKIN.gold, SKIN.ink, 0.35)], [0.5, SKIN.mix], [1, mix(SKIN.mix, SKIN.dark, 0.5)]), SKIN.mix, { edge: 2.4, hatch: 0.6 });
    for (let i = 0; i < 12; i++) { const g = i * Math.PI / 6; c.fillStyle = mix(SKIN.mix, SKIN.dark, 0.7); c.beginPath(); c.arc(Math.cos(g) * 24.5, Math.sin(g) * 24.5, 1.7, 0, 7); c.fill(); }
    const gem: Pt[] = [[0, -18], [13, 0], [0, 19], [-13, 0]], path = poly(gem);
    c.fillStyle = lin(c, -10, -16, 10, 18, [0, mix(SKIN.cyan, SKIN.onColor, 0.55)], [0.4, SKIN.cyan], [1, mix(SKIN.def, SKIN.dark, 0.25)]); c.fill(path);
    pen.ink = SKIN.dark; pen.outline(gem, 2, 1, 0); pen.ink = mix(SKIN.def, SKIN.dark, 0.3); for (const e of [[-13, 0], [13, 0], [0, 19], [0, -18]] as Pt[]) pen.line([[-3, -3], e], 1, 0.8, 0, false);
    pen.ink = SKIN.onColor; pen.line([[-8, -3], [-2, -12]], 1.8, 0.9, 0); pen.line(arc(0, 0, 27.5, 27.5, 200, 262, 8), 1.5, 0.75, 0);
    c.restore();
}
/** 光のすじ */
export function beams(c: Ctx, rand: Rand, x: number, y: number, r0: number, r1: number, n: number, color: string, a: number): void
{ const pen = new Pen(c, color, rand); for (let i = 0; i < n; i++) { const g = i / n * Math.PI * 2 + rand() * 0.12, s = r0 + rand() * 5, e = s + (r1 - r0) * (i % 2 ? 0.55 : 1) * (0.8 + rand() * 0.4); pen.flick([x + Math.cos(g) * s, y + Math.sin(g) * s], [x + Math.cos(g) * e, y + Math.sin(g) * e], 2.2, a); } }
/** カードの下の影（床や布に置いた・浮いている） */
export function under(c: Ctx, x: number, y: number, rot: number, dx: number, dy: number, blur: number, a: number): void
{ c.save(); c.translate(x + 52 + dx, y + 68 + dy); c.rotate(rot * Math.PI / 180); c.shadowColor = SKIN.dark; c.shadowBlur = blur * 2; c.fillStyle = fade(SKIN.dark, a); c.fillRect(-52, -68, 104, 136); c.restore(); }

// ---- 文字と、置き場所 ----
export interface Loot { coin: number; relic: string; text: string }
interface Look { cards: { x: number; y: number; r: number }[]; html: string }
export const shade = "text-shadow:0 0 5px var(--dark),0 0 3px var(--dark),0 2px 2px var(--dark);";
export const text = (x: number, y: number, w: number, size: number, s: string, o = ""): string => '<div class="abs" style="left:' + x + "px;top:" + y + "px;width:" + w + "px;font-size:" + size + "px;line-height:1.35;z-index:3;" + shade + o + '">' + s + "</div>";
export const head = (x: number, y: number, w: number, size: number, s: string, o = ""): string => text(x, y, w, size, s, "font-family:var(--font-head);" + o);
const C = "text-align:center;", G = "color:var(--gold);";
export const coinText = (l: Loot): string => 'コイン <span style="' + G + 'font-size:1.45em">＋' + l.coin + "</span>";

/** 墨をさっと引いた帯。明るい背景の上でも、文字が読める */
export function swipe(c: Ctx, rand: Rand, x0: number, x1: number, y: number, h: number, a = 0.82): void
{ c.fillStyle = SKIN.dark; for (const [d, k] of [[-0.16, 0.8], [0.14, 0.85], [0, 1]] as const) { c.globalAlpha = a * 0.6; c.fill(new Path2D(brush([[x0 + rand() * 16, y + d * h + 2], [(x0 + x1) / 2, y + d * h - 2], [x1 - rand() * 16, y + d * h + 1]], h * 0.8 * k, rand, 1.6, 4, 0.4))); } c.globalAlpha = 1; }

/** 1. 倒した場所で拾う：戦った場所のまま、敵のいた所に、落とした物が残る */
function onTheSpot(c: Ctx, l: Loot, bg: HTMLImageElement, hero: HTMLImageElement): Look
{
    const r = seeded(1, 51); c.drawImage(bg, 0, 0, W, H);
    c.fillStyle = lin(c, 0, 0, 0, H, [0, fade(SKIN.paper, 0.85)], [0.14, fade(SKIN.paper, 0.6)], [0.24, fade(SKIN.paper, 0.05)], [0.55, fade(SKIN.paper, 0.12)], [0.9, fade(SKIN.paper, 0.8)], [1, SKIN.paper]); c.fillRect(0, 0, W, H);
    c.fillStyle = rad(c, 400, 250, 180, 520, [0, fade(SKIN.dark, 0)], [1, fade(SKIN.dark, 0.7)]); c.fillRect(0, 0, W, H);
    c.fillStyle = rad(c, 104, 392, 4, 80, [0, fade(SKIN.dark, 0.85)], [1, fade(SKIN.dark, 0)]); c.save(); c.translate(0, 392 * 0.78); c.scale(1, 0.22); c.fillRect(0, 300, 300, 200); c.restore();
    c.save(); c.filter = "brightness(.86) saturate(.9)"; c.drawImage(hero, 16, 142, 176, 257); c.restore();
    glow(c, 698, 176, 150, SKIN.gold, 0.55); glow(c, 698, 176, 60, SKIN.cyan, 0.35); beams(c, r, 698, 170, 50, 88, 18, SKIN.gold, 0.6);
    amulet(c, r, 698, 178, 1.12, [smooth([[672, 104], [676, 122], [692, 132]]), smooth([[724, 104], [720, 122], [704, 132]])]);
    const cards = [{ x: 226, y: 190, r: -4 }, { x: 348, y: 180, r: 0 }, { x: 470, y: 190, r: 4 }];
    for (const k of cards) { glow(c, k.x + 52, k.y + 80, 105, SKIN.gold, 0.32); c.save(); c.translate(k.x + 52, 362); c.scale(1, 0.2); c.fillStyle = rad(c, 0, 0, 8, 62, [0, fade(SKIN.dark, 0.85)], [1, fade(SKIN.dark, 0)]); c.fillRect(-70, -70, 140, 140); c.restore(); }
    for (const [x, y, s] of [[664, 344, 12], [730, 346, 12], [700, 340, 13], [646, 362, 12], [682, 358, 14], [718, 360, 13], [752, 364, 11], [668, 376, 13], [704, 376, 14], [738, 380, 12], [606, 384, 10], [628, 340, 9]] as const) coin(c, r, x, y, s, 0.42, (r() - 0.5) * 0.4);
    swipe(c, r, 258, 542, 98, 46); swipe(c, r, 262, 538, 152, 25, 0.75);
    return { cards, html: head(200, 76, 400, 30, "戦いに勝った！", C + G) + head(250, 142, 300, 15, "落とした物から、カードを1枚ひろう", C) +
        head(590, 226, 216, 18, l.relic, C + G) + text(596, 250, 204, 12, l.text, C) + head(610, 296, 180, 17, coinText(l), C) };
}

/** 2. 迷宮の口：生きている迷宮が、のみこんだ物を吐き出す */
function theMaw(c: Ctx, l: Loot): Look
{
    const r = seeded(2, 52), pen = new Pen(c, SKIN.dark, r), deep = mix(FLESH, SKIN.dark, 0.72);
    c.fillStyle = rad(c, 400, 196, 20, 470, [0, SKIN.dark], [0.2, mix(deep, SKIN.dark, 0.6)], [0.55, deep], [1, mix(FLESH, SKIN.dark, 0.42)]); c.fillRect(0, 0, W, H);
    // のどの奥へ続く、ひだ
    for (let i = 0; i < 9; i++)
    {
        const k = 70 + i * 44, ring = arc(400, 196, k * 1.2, k * 0.62, 178, 362, 26).map(([x, y], j) => [x + (r() - 0.5) * 6, y + Math.sin(j * 0.9 + i) * 3] as const);
        pen.ink = SKIN.dark; pen.line(ring, 3 + i * 0.5, 0.75, 0.06); pen.ink = mix(FLESH, SKIN.ink, 0.25); pen.line(ring.map(([x, y]) => [x, y + 4 + i * 0.4] as const), 1.4, 0.16 + i * 0.03, 0.3);
    }
    streaks(c, r, null, [0, 60, W, 360], 900, [mix(FLESH, SKIN.dark, 0.3), mix(FLESH, SKIN.dark, 0.75), mix(FLESH, SKIN.ink, 0.2)], 0.2, 12, 0.16);
    // 舌
    const tongue: Pt[] = [[338, 214], [400, 203], [462, 214], [560, 252], [668, 306], [738, 372], [752, 440], [400, 456], [48, 440], [62, 372], [132, 306], [240, 252]];
    solid(c, r, tongue, lin(c, 0, 205, 0, 430, [0, mix(FLESH, SKIN.dark, 0.68)], [0.35, mix(FLESH, SKIN.dark, 0.3)], [1, mix(FLESH, SKIN.ink, 0.06)]), FLESH, { ang: 1.4, n: 1300, edge: 3, hatch: 0 });
    pen.ink = mix(FLESH, SKIN.dark, 0.72); pen.line([[400, 212], [402, 290], [396, 370], [400, 450]], 5, 0.7, 0.05);
    for (let i = 0; i < 150; i++) { const x = 80 + r() * 640, y = 270 + r() * 150; if (Math.abs(x - 400) < (y - 200) * 1.35) { c.fillStyle = fade(r() < 0.5 ? mix(FLESH, SKIN.ink, 0.4) : mix(FLESH, SKIN.dark, 0.5), 0.45); c.beginPath(); c.ellipse(x, y, 2.4, 1.5, 0, 0, 7); c.fill(); } }
    // 歯ぐきと牙。両はしほど長い
    const gum = (y: number, s: number): void => { const e = Array.from({ length: 21 }, (_, i) => [i * 42 - 20, y + s * (Math.abs(i - 10) * 1.6 + (i % 2) * 6)] as Pt); solid(c, r, [[-30, y - s * 60], ...e, [830, y - s * 60]], mix(FLESH, SKIN.dark, 0.38), mix(FLESH, SKIN.dark, 0.2), { ang: 0.1, n: 500, edge: 2.6, hatch: 0 }); };
    for (let i = 0; i < 17; i++) { const x = 8 + i * 49, d = Math.abs(x - 400) / 400; if (i === 2 || i === 14) continue; tooth(c, r, x, 76 + d * 12, 40 + r() * 8, 16 + d * 52 + (i % 2) * 9, (400 - x) * 0.02); }
    tooth(c, r, 106, 82, 56, 122, 12); tooth(c, r, 694, 82, 56, 118, -6); gum(72, 1);
    glow(c, 694, 262, 120, SKIN.gold, 0.5); glow(c, 694, 262, 52, SKIN.cyan, 0.3); beams(c, r, 694, 262, 40, 66, 16, SKIN.gold, 0.55);
    amulet(c, r, 694, 264, 0.92, [smooth([[676, 146], [670, 180], [684, 226]]), smooth([[704, 146], [712, 180], [702, 226]])]);
    for (let i = 0; i < 15; i++) { const x = 14 + i * 55, d = Math.abs(x - 400) / 400; tooth(c, r, x, 420, 38 + r() * 8, -(8 + d * 40 + (i % 2) * 7), (400 - x) * 0.012); } gum(424, -1);
    for (const [x, y, s] of [[104, 318, 13], [142, 312, 14], [176, 322, 12], [88, 336, 13], [124, 332, 15], [160, 338, 14], [194, 344, 11], [108, 352, 13], [146, 356, 13]] as const) coin(c, r, x, y, s, 0.5, (r() - 0.5) * 0.5);
    const cards = [{ x: 226, y: 218, r: -3 }, { x: 348, y: 226, r: 0 }, { x: 470, y: 218, r: 3 }]; for (const k of cards) under(c, k.x, k.y, k.r, 3, 9, 9, 0.6);
    return { cards, html: head(200, 112, 400, 30, "戦いに勝った！", C + G) + text(200, 154, 400, 13, "迷宮が、のみこんだ物をはき出した。", C) + head(250, 182, 300, 15, "カードを1枚えらぼう", C) +
        head(52, 268, 180, 17, coinText(l), C) + head(590, 306, 208, 18, l.relic, C + G) + text(590, 330, 208, 12, l.text, C) };
}

/** 3. 夜の古地図に書きとめる：地図の画面と同じ紙に、手に入れた物を描き足す */
function onTheMap(c: Ctx, l: Loot): Look
{
    const r = seeded(3, 53), { sheet, border } = drawSheet(0), pen = new Pen(c, MAP.line, r);
    c.fillStyle = SKIN.paper; c.fillRect(0, 0, W, H); c.drawImage(sheet, 0, 0, W, H);
    c.fillStyle = fade(SKIN.dark, 0.44); c.fillRect(16, 68, 768, 338);
    glow(c, 170, 160, 230, MAP.paper[1], 0.5); glow(c, 560, 270, 270, MAP.paper[1], 0.35);
    c.drawImage(border, 0, 0, W, H);
    // 見出しの下線、コインのしるし、レリックの写し絵
    c.fillStyle = SKIN.gold; c.globalAlpha = 0.9; c.fill(new Path2D(brush([[48, 128], [130, 124], [252, 127]], 3.4, r, 0.5))); c.fill(new Path2D(brush([[70, 134], [150, 131], [228, 133]], 2, r, 0.5))); c.globalAlpha = 1;
    pen.ink = MAP.line;
    c.save(); c.translate(94, 286); c.scale(1.18, 1.18);
    const disk = arc(0, 0, 30, 30, 0, 345, 15), gem: Pt[] = [[0, -18], [13, 0], [0, 19], [-13, 0]];
    pen.wash(disk, SKIN.gold, 0.32); pen.wash(gem, SKIN.cyan, 0.5); pen.hatch(disk, 0.8, 3, 0.8, 0.7, [0.7, 0.6]);
    pen.outline(disk, 2, 1, 0.03); pen.outline(arc(0, 0, 24, 24, 0, 345, 14), 0.9, 0.8, 0.2); pen.outline(gem, 1.7, 1, 0); for (const e of gem) pen.line([[-3, -3], e], 0.9, 0.9, 0, false);
    pen.outline(arc(0, -37, 7, 7, 0, 340, 9), 1.8, 1, 0); pen.line([[-26, -66], [-20, -48], [-6, -40]], 1.8, 1, 0.05); pen.line([[26, -66], [20, -48], [6, -40]], 1.8, 1, 0.05);
    c.restore();
    c.fillStyle = SKIN.atk; c.fill(new Path2D(loop(arc(94, 280, 53, 58, 0, 340, 22), 3.6, r, 1.12, 2, 0.8)));
    c.save(); c.translate(162, 258); c.fill(new Path2D(brush([[-10, 6], [2, -3], [16, -8]], 3, r))); c.restore();
    const cards = [{ x: 372, y: 184, r: -3 }, { x: 502, y: 178, r: 1.5 }, { x: 632, y: 186, r: 4 }];
    for (const k of cards) under(c, k.x, k.y, k.r, 3, 5, 5, 0.6);
    const tape = (x: number, y: number, a: number): string => '<div class="abs" style="left:' + (x - 26) + "px;top:" + (y - 9) + "px;width:52px;height:18px;transform:rotate(" + a + "deg);z-index:4;background:" + mix(MAP.frame, SKIN.paper, 0.18) + ";opacity:.88;clip-path:polygon(0 0,4% 18%,0 36%,4% 55%,0 74%,3% 100%,100% 100%,97% 78%,100% 60%,96% 40%,100% 20%,97% 0);box-shadow:inset 0 0 6px " + fade(SKIN.wood, 0.5) + '"></div>';
    const ln = "color:" + MAP.line + ";";
    return { cards, html: head(46, 84, 300, 30, "戦いに勝った！", ln) + '<div class="abs" style="left:46px;top:148px;z-index:3">' + markSvg("shop", 44, 2) + "</div>" + head(100, 154, 220, 19, coinText(l), ln) +
        head(182, 234, 160, 14, "めずらしい物！", "color:var(--atk);transform:rotate(-3deg);") + head(166, 260, 180, 20, l.relic, G) + text(166, 288, 204, 13, l.text, ln) +
        head(372, 128, 300, 18, "カードを1枚えらんで、持っていく", ln + "transform:rotate(-1deg);") +
        '<svg class="abs" style="left:640px;top:126px;z-index:3;overflow:visible" width="60" height="40"><g transform="translate(6 4) rotate(48) scale(1.7)">' + arrowMark(2) + "</g></svg>" +
        cards.map((k, i) => tape(k.x + 52, k.y + 1, [-7, 5, -3][i] as number)).join("") };
}

/** 4. 壁のくぼみ：石の壁のくぼみにカードが1枚ずつ。左の扉は、ふだん閉じていて、レリックがあるときだけ開く */
function theNiches(c: Ctx, l: Loot, open = true): Look
{
    const r = seeded(4, 54), pen = new Pen(c, SKIN.dark, r);
    c.fillStyle = mix(ROCK, SKIN.dark, 0.72); c.fillRect(0, 0, W, H);
    for (let row = 0, y = 58; y < 420; row++, y += 34) for (let x = -40 + (row % 2) * 38; x < W; x += 76)
    {
        const j = (): number => (r() - 0.5) * 4, t = mix(ROCK, SKIN.dark, 0.32 + r() * 0.2), q: Pt[] = [[x + 3 + j(), y + 3 + j()], [x + 38, y + 1.5 + j()], [x + 73 + j(), y + 3 + j()], [x + 74, y + 17], [x + 73 + j(), y + 31 + j()], [x + 38, y + 32.5 + j()], [x + 3 + j(), y + 31 + j()], [x + 2, y + 17]];
        solid(c, r, q, lin(c, 0, y, 0, y + 34, [0, mix(t, SKIN.ink, 0.1)], [1, mix(t, SKIN.dark, 0.3)]), t, { n: 34, edge: 1.6, side: [0.3, 1], hatch: 0.5 });
        if (r() < 0.35) streaks(c, r, poly(q), [x, y + 16, 76, 16], 26, [SKIN.enemy, mix(SKIN.enemy, SKIN.dark, 0.4)], 0.1, 8, 0.4);
    }
    const base = 392;
    const niche = (cx: number, hw: number, top: number, lit: string, power: number): void =>
    {
        const ry = 40, y0 = top + ry, inner: Pt[] = [...arc(cx, y0, hw, ry, 180, 360, 18), [cx + hw, base], [cx - hw, base]], n = 9, o = 17;
        for (let i = 0; i < n; i++) { const s = 180 + 180 * i / n, e = 180 + 180 * (i + 1) / n, k = r() * 3, t = mix(ROCK, SKIN.ink, r() * 0.14); solid(c, r, [...arc(cx, y0, hw + o + k, ry + o + k, s, e, 3), ...arc(cx, y0, hw, ry, e, s, 3)], t, t, { n: 26, edge: 2, smooth: false }); }
        for (const s of [-1, 1]) for (let y = y0; y < base; y += 38) { const h = Math.min(38, base - y), t = mix(ROCK, SKIN.ink, r() * 0.12), a = cx + s * hw, b = cx + s * (hw + o + r() * 2); solid(c, r, [[a, y + 1], [b, y + 1], [b, y + h - 1], [a, y + h - 1]], t, t, { n: 26, edge: 2, smooth: false }); }
        const p = poly(inner); c.fillStyle = lin(c, 0, top, 0, base, [0, SKIN.dark], [1, mix(SKIN.dark, lit, 0.16)]); c.fill(p);
        c.save(); c.clip(p); glow(c, cx, base - 60, hw * 2.1, lit, power); streaks(c, r, null, [cx - hw, top, hw * 2, base - top], 130, [mix(ROCK, SKIN.dark, 0.6), SKIN.dark, mix(lit, SKIN.dark, 0.5)], 1.5, 10, 0.25); c.restore();
        pen.ink = SKIN.dark; pen.outline(inner, 2.6, 1, 0);
        // くぼみの上に、小さな牙（1階の門と同じ、口の形）
        for (let i = 0; i < 5; i++) { const g = 212 + i * 29, [x, y] = arc(cx, y0, hw - 1, ry - 1, g, g, 1)[0] as Pt; tooth(c, r, x, y, 13, 14 + (i % 2 ? 0 : 4), 0, mix(ROCK, SKIN.ink, 0.35)); }
    };
    for (const cx of [340, 492, 644]) niche(cx, 60, 196, SKIN.fire, 0.42);
    niche(136, 82, 150, SKIN.gold, open ? 0.75 : 0.1);
    if (open)
    {
        beams(c, r, 136, 238, 44, 70, 18, SKIN.gold, 0.6); glow(c, 136, 238, 70, SKIN.cyan, 0.25);
        amulet(c, r, 136, 244, 1.05, [smooth([[118, 178], [122, 192], [132, 200]]), smooth([[154, 178], [150, 192], [140, 200]])]);
    }
    else
    {
        const t = mix(ROCK, SKIN.ink, 0.04), door: Pt[] = [...arc(136, 190, 80, 39, 180, 360, 18), [216, base], [56, base]];
        solid(c, r, door, lin(c, 0, 150, 0, base, [0, mix(t, SKIN.ink, 0.12)], [1, mix(t, SKIN.dark, 0.45)]), t, { n: 520, edge: 3, smooth: false, hatch: 0 });
        pen.ink = SKIN.dark; pen.line([[136, 152], [137, 214]], 2.6, 0.9, 0.02, false); pen.line([[136, 318], [135, base]], 2.6, 0.9, 0.02, false);
        // 閉じたまぶた：迷宮が、宝を見張ったまま眠っている
        const lid: Pt[] = [...arc(136, 262, 54, 40, 180, 360, 14), ...arc(136, 262, 54, 40, 0, 180, 14)]; solid(c, r, lid, rad(c, 124, 244, 4, 66, [0, mix(t, SKIN.ink, 0.28)], [1, mix(t, SKIN.dark, 0.35)]), t, { n: 160, edge: 2.6 });
        pen.line(arc(136, 256, 50, 24, 172, 8, 18), 4.4, 1, 0); for (let i = 0; i < 7; i++) { const g = 150 - i * 20, [x, y] = arc(136, 256, 50, 24, g, g, 1)[0] as Pt; pen.line([[x, y], [x + (x - 136) * 0.12, y + 11]], 2.6, 1, 0); }
        for (const d of [0, 8]) pen.line(arc(136, 262, 40 - d, 32 - d, 200, 340, 12), 1.3, 0.6, 0.15);
    }
    // 棚と、見出しを彫った石
    const shelf: Pt[] = [[-10, 388], [200, 386], [420, 389], [640, 386], [810, 388], [810, 424], [-10, 424]]; solid(c, r, shelf, lin(c, 0, 386, 0, 424, [0, mix(ROCK, SKIN.ink, 0.18)], [0.4, mix(ROCK, SKIN.dark, 0.3)], [1, mix(ROCK, SKIN.dark, 0.7)]), ROCK, { n: 700, ang: 0, edge: 2.6, smooth: false, hatch: 0 });
    const slab: Pt[] = [[268, 72], [500, 68], [716, 73], [722, 100], [714, 140], [490, 144], [272, 139], [264, 106]]; solid(c, r, slab, lin(c, 0, 68, 0, 144, [0, mix(ROCK, SKIN.ink, 0.12)], [1, mix(ROCK, SKIN.dark, 0.5)]), mix(ROCK, SKIN.dark, 0.2), { n: 420, edge: 2.8, hatch: 0 });
    c.fillStyle = fade(SKIN.dark, 0.35); c.fill(poly(smooth([...slab.map(([x, y]) => [x + (492 - x) * 0.05, y + (106 - y) * 0.2] as const), [283, 79]])));
    for (const [x, y, s] of [[602, 104, 11], [622, 98, 11], [612, 114, 12]] as const) coin(c, r, x - 26, y + 2, s, 0.8, 0.2);
    for (const x of [266, 418, 566, 718]) glow(c, x, 300, 60, SKIN.fire, 0.12);
    c.fillStyle = rad(c, 400, 260, 260, 560, [0, fade(SKIN.dark, 0)], [1, fade(SKIN.dark, 0.6)]); c.fillRect(0, 60, W, 390);
    const cards = [{ x: 288, y: 240, r: 0 }, { x: 440, y: 240, r: 0 }, { x: 592, y: 240, r: 0 }]; for (const k of cards) under(c, k.x, k.y, 0, 0, 8, 10, 0.7);
    return { cards, html: head(290, 86, 270, 28, "戦いに勝った！", G) + head(610, 94, 100, 13, coinText(l).replace("1.45em", "1.6em")) + head(292, 156, 400, 15, "くぼみのカードを、1枚もらおう", C) +
        (open ? head(46, 298, 180, 19, l.relic, C + G) + text(56, 324, 160, 12, l.text.replace("、", "、<br>"), C) : head(56, 326, 160, 13, "扉は閉じている", C + "color:var(--sub);")) };
}

/** 5. たき火のそばで荷物を広げる：敷いた布の上に、手に入れた物を並べる */
function onTheCloth(c: Ctx, l: Loot): Look
{
    const r = seeded(5, 55), pen = new Pen(c, SKIN.dark, r), soil = mix(SKIN.wood, SKIN.dark, 0.72);
    c.fillStyle = soil; c.fillRect(0, 0, W, H); streaks(c, r, null, [0, 50, W, 400], 2600, [mix(soil, SKIN.ink, 0.16), mix(soil, SKIN.dark, 0.6), mix(soil, SKIN.fire, 0.22)], 0.15, 14, 0.4);
    for (let i = 0; i < 26; i++) { const x = r() * W, y = 66 + r() * 340, s = 3 + r() * 7, t = mix(SKIN.stone, SKIN.dark, 0.45); solid(c, r, arc(x, y, s, s * 0.7, 0, 320, 6), t, t, { n: 8, edge: 1.4 }); }
    // 布
    const cloth: Pt[] = [[214, 86], [360, 78], [520, 84], [660, 76], [778, 84], [772, 190], [782, 300], [774, 398], [620, 392], [470, 402], [330, 394], [204, 402], [212, 300], [202, 190]], K = mix(SKIN.tileMystery, SKIN.boss, 0.32);
    c.save(); c.shadowColor = SKIN.dark; c.shadowBlur = 22; c.shadowOffsetY = 8; c.fillStyle = K; c.fill(poly(smooth([...cloth, cloth[0] as Pt]))); c.restore();
    const cp = solid(c, r, cloth, lin(c, 200, 0, 790, 0, [0, mix(K, SKIN.fire, 0.24)], [0.4, K], [1, mix(K, SKIN.dark, 0.4)]), K, { n: 2400, ang: 0, edge: 2.4, hatch: 0 });
    c.save(); c.clip(cp);
    for (let x = 204; x < 784; x += 4) { pen.ink = SKIN.dark; pen.flick([x, 70], [x + 1, 410], 0.7, 0.10); }
    const band = (o: number, w: number, col: string, a: number): void => { pen.ink = col; for (const s of [[[212 + o, 84 + o], [490, 81 + o], [776 - o, 84 + o]], [[776 - o, 84 + o], [774 - o, 240], [774 - o, 396 - o]], [[774 - o, 396 - o], [490, 396 - o], [210 + o, 397 - o]], [[210 + o, 397 - o], [209 + o, 240], [212 + o, 84 + o]]] as Pt[][]) pen.line(s, w, a, 0.08, false); };
    band(12, 3, SKIN.mix, 0.9); band(19, 1.3, SKIN.gold, 0.7);
    pen.ink = SKIN.gold; for (let x = 246; x < 760; x += 22) for (const y of [109, 372]) pen.line([[x - 7, y + (y > 200 ? -5 : 5)], [x, y + (y > 200 ? 4 : -4)], [x + 7, y + (y > 200 ? -5 : 5)]], 1.2, 0.5, 0, false);      // 牙の形のししゅう
    for (const f of [[[350, 70], [366, 180], [344, 290], [360, 410]], [[610, 70], [596, 200], [616, 410]]] as Pt[][]) { pen.ink = SKIN.dark; pen.line(f, 6, 0.10, 0); pen.ink = SKIN.ink; pen.line(f.map(([x, y]) => [x + 5, y] as const), 2.4, 0.12, 0); }
    c.restore();
    pen.ink = mix(K, SKIN.ink, 0.35); for (let y = 92; y < 398; y += 7) { pen.flick([206 + r() * 4, y], [194 + r() * 4, y + 3], 1.5, 0.9); pen.flick([776 + r() * 4, y], [789 + r() * 4, y + 3], 1.5, 0.6); }   // ふさ
    // たき火：石の輪・まき・炎
    const fx = 96, fy = 178;
    for (let i = 0; i < 11; i++) { const g = i / 11 * Math.PI * 2, t = mix(SKIN.stone, SKIN.dark, 0.3 + r() * 0.2); if (Math.sin(g) < 0) solid(c, r, arc(fx + Math.cos(g) * 62, fy + 26 + Math.sin(g) * 26, 14, 10, 0, 320, 7), t, t, { n: 14, edge: 2 }); }
    glow(c, fx, fy, 300, SKIN.fire, 0.6); glow(c, fx, fy - 10, 90, SKIN.gold, 0.7);
    for (const [a, b] of [[[52, 214], [138, 190]], [[56, 190], [142, 214]], [[92, 222], [104, 184]]] as [Pt, Pt][]) { pen.ink = SKIN.dark; pen.line([a, b], 17, 1, 0, false); pen.ink = SKIN.wood; pen.line([a, b], 12, 1, 0, false); pen.ink = SKIN.woodLight; pen.line([[a[0], a[1] - 3], [b[0], b[1] - 3]], 2.4, 0.8, 0.2, false); }
    const flame = (s: number, col: string, a: number): void => { c.globalAlpha = a; const q = ([[0, -88], [14, -52], [32, -36], [34, -6], [18, 16], [0, 20], [-20, 14], [-34, -10], [-24, -34], [-12, -30], [-10, -60]] as Pt[]).map(([x, y]) => [fx + x * s, fy + 14 + y * s] as const), p = smooth([...q, q[0] as Pt], 3); c.fillStyle = col; c.fill(poly(p)); c.globalAlpha = 1; };
    flame(1.05, SKIN.atk, 0.9); { const q = ([[0, -88], [14, -52], [32, -36], [34, -6], [18, 16], [0, 20], [-20, 14], [-34, -10], [-24, -34], [-12, -30], [-10, -60]] as Pt[]).map(([x, y]) => [fx + x * 1.05, fy + 14 + y * 1.05] as const); pen.ink = SKIN.dark; pen.outline(smooth([...q, q[0] as Pt], 3), 2, 0.9, 0.05); } flame(0.8, SKIN.fire, 0.95); flame(0.5, SKIN.gold, 1); flame(0.26, SKIN.onColor, 0.85);
    for (let i = 0; i < 11; i++) { const g = i / 11 * Math.PI * 2, t = mix(SKIN.stone, SKIN.fire, 0.18); if (Math.sin(g) >= 0) solid(c, r, arc(fx + Math.cos(g) * 62, fy + 26 + Math.sin(g) * 26, 15, 11, 0, 320, 7), mix(t, SKIN.dark, 0.25), t, { n: 14, edge: 2, side: [0, 1] }); }
    for (let i = 0; i < 16; i++) { const x = fx + (r() - 0.5) * 110, y = fy - 40 - r() * 80; c.fillStyle = SKIN.gold; c.globalAlpha = 0.4 + r() * 0.5; c.beginPath(); c.arc(x, y, 0.8 + r(), 0, 7); c.fill(); } c.globalAlpha = 1;
    // 金袋と、こぼれたコイン
    const bag: Pt[] = [[70, 312], [96, 316], [114, 308], [138, 336], [142, 372], [118, 390], [66, 390], [42, 372], [46, 338]], L = mix(SKIN.woodLight, SKIN.dark, 0.12);
    c.fillStyle = fade(SKIN.dark, 0.5); c.beginPath(); c.ellipse(98, 390, 62, 10, 0, 0, 7); c.fill();
    solid(c, r, bag, rad(c, 78, 338, 6, 74, [0, mix(L, SKIN.fire, 0.35)], [1, mix(L, SKIN.dark, 0.5)]), L, { n: 190, edge: 2.6 }); solid(c, r, [[70, 312], [58, 288], [78, 296], [92, 284], [106, 296], [126, 288], [114, 310], [92, 317]], mix(L, SKIN.dark, 0.2), L, { n: 40, edge: 2.4 });
    pen.ink = SKIN.dark; pen.line([[68, 311], [92, 318], [116, 309]], 7, 1, 0, false); pen.ink = SKIN.gold; pen.line([[68, 311], [92, 318], [116, 309]], 3.6, 1, 0, false);
    for (const [x, y, s] of [[150, 366, 11], [172, 376, 12], [142, 386, 12], [166, 392, 12], [192, 388, 11], [214, 378, 10], [226, 392, 11]] as const) coin(c, r, x, y, s, 0.62, (r() - 0.5) * 0.8);
    // レリックは、光る小さな敷物の上
    glow(c, 700, 210, 110, SKIN.gold, 0.45); beams(c, r, 700, 208, 46, 70, 16, SKIN.gold, 0.5);
    amulet(c, r, 700, 214, 1.05, [smooth([[660, 146], [668, 168], [694, 172]]), smooth([[748, 150], [730, 164], [706, 172]])]);
    const cards = [{ x: 246, y: 206, r: -5 }, { x: 370, y: 198, r: 2 }, { x: 494, y: 206, r: -2 }]; for (const k of cards) under(c, k.x, k.y, k.r, 5, 5, 5, 0.6);
    return { cards, html: head(244, 114, 360, 28, "戦いに勝った！", G) + head(246, 156, 360, 15, "手に入れた物を、火のそばで広げる。カードを1枚えらぼう") + head(8, 252, 180, 18, coinText(l), C) +
        head(610, 266, 180, 19, l.relic, C + G) + text(618, 292, 158, 12, l.text.replace("、", "、<br>"), C) };
}

export const load = (src: string): Promise<HTMLImageElement> => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = src; });

/** いま開いているご褒美の画面を、案 n の見た目に描きかえる */
async function paint(n: number, loot: Loot, open = true): Promise<void>
{
    const stage = document.getElementById("stage") as HTMLElement, [cv, c] = newCanvas(W, H, 2), bg = await load("/art/bg_floor1_lit.webp"), hero = await load("/art/noa.webp");
    const look = n === 1 ? onTheSpot(c, loot, bg, hero) : n === 2 ? theMaw(c, loot) : n === 3 ? onTheMap(c, loot) : n === 4 ? theNiches(c, loot, open) : onTheCloth(c, loot);
    for (const e of [...stage.children]) if (!e.matches(".pl,.card,.bar,[data-act=inv]")) e.remove();
    cv.style.cssText = "position:absolute;left:0;top:0;width:800px;height:450px"; stage.prepend(cv);
    stage.querySelectorAll<HTMLElement>(".card").forEach((e, i) => { const k = look.cards[i] as Look["cards"][0]; e.style.left = k.x + "px"; e.style.top = k.y + "px"; e.style.setProperty("--r", k.r + "deg"); e.style.transformOrigin = "50% 50%"; e.style.zIndex = "3"; });
    stage.insertAdjacentHTML("beforeend", look.html);
}
(window as unknown as { paint: typeof paint }).paint = paint;
