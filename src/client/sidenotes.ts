// 地図の画面の左右のバー「冒険の書きつけ」。古い紙きれを、びょうで留めた形（2026-12-26 ユーザーが5案から選んだ。見本は Tools/style-samples/side-look/ の4番）。
// 紙の絵だけを、文字とボタンの後ろに敷く。文字の色は style.css の「書きつけ」、紙の色は skin.ts の NOTE。
// 画面は操作のたびに作り直すので、描いた紙はとっておく（毎回描くと重く、破れ方も変わってしまう）。
import { seeded, type Pt, type Rand } from "./mapshape";
import { Pen } from "./mappen";
import { newCanvas } from "./mapsheet";
import { HUD, NOTE, SIDE, SKIN } from "./skin";

interface Box { x: number; y: number; w: number; h: number }
/** 紙1枚。turn＝傾き（ラジアン。文字は傾けないので、ごくわずかにする）、pin＝びょうの色と、紙の左上からの位置（無ければ、びょう無し） */
interface Note { box: Box; turn: number; pin?: { color: string; x: number; y: number } }
type Ctx = CanvasRenderingContext2D;

const shape = (p: readonly Pt[], dy = 0): Path2D => new Path2D("M" + p.map(([x, y]) => x.toFixed(2) + " " + (y + dy).toFixed(2)).join("L") + "Z");
/** 色に透け具合を付ける（16進の2けた） */
const clear = (color: string, hex: string): string => color + hex;

/** 手で破ったような、細かくでこぼこした四角 */
function torn({ x, y, w, h }: Box, rand: Rand): Pt[]
{
    const out: Pt[] = [], cut = 4, shake = (): number => (rand() - 0.5) * 3;
    const run = ([ax, ay]: Pt, [bx, by]: Pt): void =>
    {
        const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 4));
        for (let i = 0; i < n; i++) out.push([ax + (bx - ax) * i / n + shake(), ay + (by - ay) * i / n + shake()]);
    };
    run([x + cut, y], [x + w - cut, y]); run([x + w, y + cut], [x + w, y + h - cut]); run([x + w - cut, y + h], [x + cut, y + h]); run([x, y + h - cut], [x, y + cut]);
    return out;
}

function drawPin(c: Ctx, x: number, y: number, color: string): void
{
    const r = 4;
    c.save(); c.shadowColor = SKIN.dark; c.shadowBlur = 6; c.shadowOffsetY = 4;
    c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore();
    const shine = c.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, r + 1);      // 光は左上から
    shine.addColorStop(0, clear(SKIN.text, "b0")); shine.addColorStop(0.5, clear(SKIN.text, "00")); shine.addColorStop(1, clear(SKIN.dark, "60"));
    c.fillStyle = shine; c.fill();
    c.strokeStyle = SKIN.dark; c.lineWidth = 1; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
}

function drawNote(c: Ctx, { box: b, turn, pin }: Note, rand: Rand): void
{
    const pts = torn(b, rand), path = shape(pts), mx = b.x + b.w / 2, my = b.y + b.h / 2;
    c.save(); c.translate(mx, my); c.rotate(turn); c.translate(-mx, -my);
    c.save(); c.shadowColor = SKIN.dark; c.shadowBlur = 16; c.shadowOffsetY = 6; c.fillStyle = NOTE.paper; c.fill(path); c.restore();
    c.save(); c.clip(path);
    for (let i = 0; i < b.w * b.h / 900; i++)                                    // 大きなむら
    {
        const x = b.x + rand() * b.w, y = b.y + rand() * b.h, r = 14 + rand() * 34, tone = rand() < 0.55 ? NOTE.stain : SKIN.ink, g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, clear(tone, "33")); g.addColorStop(1, clear(tone, "00")); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < b.w * b.h / 38; i++)                                     // 細かいつぶ
    {
        c.fillStyle = rand() < 0.65 ? NOTE.stain : SKIN.ink; c.globalAlpha = 0.07 + rand() * 0.27;
        c.beginPath(); c.arc(b.x + rand() * b.w, b.y + rand() * b.h, 0.3 + rand() * 0.8, 0, 7); c.fill();
    }
    c.strokeStyle = NOTE.stain; c.globalAlpha = 0.5; c.lineWidth = 7; c.stroke(path);      // ふちは、焼けて濃い
    c.strokeStyle = NOTE.fold; c.globalAlpha = 0.3; c.lineWidth = 1; c.beginPath(); c.moveTo(b.x, b.y + b.h * 0.52); c.lineTo(b.x + b.w, b.y + b.h * 0.5); c.stroke();      // 折り目
    const pen = new Pen(c, NOTE.fold, rand);
    for (let i = 0; i < b.h / 4; i++) { const x = b.x + rand() * b.w, y = b.y + rand() * b.h; pen.flick([x, y], [x + 5 + rand() * 9, y + (rand() - 0.5) * 2], 0.5, 0.16); }      // 紙のすじ
    c.restore();
    c.strokeStyle = SKIN.ink; c.globalAlpha = 0.6; c.lineWidth = 0.9; c.stroke(shape(pts, -0.5));
    c.restore();
    if (pin) drawPin(c, b.x + pin.x, b.y + pin.y, pin.color);
}

/** 紙の傾き（ラジアン）。row＝仲間の行（1枚ごとに交互）、key＝凡例、under・log＝出来事の下の紙と上の紙。文字は傾かないので、ずれて見えない大きさまで */
const TURN = { row: [-0.01, 0.008], key: 0.004, under: 0.012, log: -0.004 } as const;
/** びょうの位置。side・rowY＝仲間の行の右はしからと上から（名前と体力の棒を隠さない所）、y＝大きい紙の上から */
const PIN = { side: 7, rowY: 5, y: 4 } as const;
/** 仲間の行の高さ（style.css の .pl.mate と同じ） */
const ROW_H = 46;
/** 紙のまわりに空ける幅（影と傾きの分） */
const PAD = 12;
const kept = new Map<string, HTMLCanvasElement>();
/** 1列分の紙を描いた絵。同じ並びなら、とっておいた物を出す */
function column(key: string, x: number, w: number, notes: readonly Note[]): HTMLCanvasElement
{
    const old = kept.get(key);
    if (old) return old;
    const top = SIDE.top - PAD, width = w + PAD * 2, height = SIDE.end - SIDE.top + PAD * 2, [cv, c] = newCanvas(width, height);
    c.translate(PAD - x, -top); c.lineJoin = "round";
    notes.forEach((n, i) => drawNote(c, n, seeded(i, 77, Math.round(x))));
    cv.style.cssText = "position:absolute;left:" + (x - PAD) + "px;top:" + top + "px;width:" + width + "px;height:" + height + "px";
    kept.set(key, cv);
    return cv;
}

/** 紙を入れる所。地図の絵のすぐ後に置く（あとに続く文字とボタンの、後ろになる）。mates＝左に並ぶ仲間の番号（びょうを、その人の駒の色にする） */
export const notesHtml = (mates: readonly number[]): string => '<div id="notes" class="abs" data-mates="' + mates.join() + '"></div>';

/** #notes の中に、紙の絵を入れる。地図の画面でなければ何もしない */
export function mountNotes(): void
{
    const box = document.getElementById("notes");
    if (!box) return;
    const list = box.dataset.mates ?? "", mates = list ? list.split(",").map(Number) : [], w = HUD.mateW, keyTop = mates.length ? HUD.mateTop + mates.length * HUD.mateStep : SIDE.top;
    const rows = mates.map((p, i): Note => ({ box: { x: HUD.mateLeft, y: HUD.mateTop + i * HUD.mateStep, w, h: ROW_H }, turn: TURN.row[i % 2] ?? 0, pin: { color: SKIN.allies[p] ?? SKIN.atk, x: w - PIN.side, y: PIN.rowY } }));
    const log = { x: SIDE.logLeft, y: SIDE.top, w: SIDE.logW, h: SIDE.end - SIDE.top };
    box.append(
        column("left:" + list, HUD.mateLeft, w, [...rows, { box: { x: HUD.mateLeft, y: keyTop, w, h: SIDE.end - keyTop }, turn: TURN.key, pin: { color: SKIN.atk, x: w / 2, y: PIN.y } }]),
        column("right", log.x, log.w, [{ box: log, turn: TURN.under }, { box: log, turn: TURN.log, pin: { color: SKIN.atk, x: log.w / 2, y: PIN.y } }]));      // 出来事は、書きためた紙の束に見せる
}
