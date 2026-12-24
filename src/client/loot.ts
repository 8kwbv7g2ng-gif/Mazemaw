// 戦いのご褒美の画面で、床に落ちている物の絵（コインの山・レリック・扇に開いたカード・見出しの後ろの墨）。
// 絵はコードで描く（素材は使わない）。線は地図と同じペンなので、ほかの画面と手ざわりがそろう。見た目は Tools/style-samples/reward-look/ の E「床に落ちた物」（ユーザーが選んだ）。
// 画面の中身は操作のたびに作り直すが、絵は1回だけ描いて使い回す（mountLoot が、枠の中へ入れ直す）。
import { Pt, Rand, seeded } from "./mapshape";
import { brush } from "./marks";
import { Pen } from "./mappen";
import { newCanvas } from "./mapsheet";
import { SKIN } from "./skin";

type Ctx = CanvasRenderingContext2D;
export type LootArt = "coin" | "relic" | "cards" | "title" | "pick";
/** 絵の範囲。x は物の中心が 0、y は舞台の座標。押す場所より広い（影や光が、はみ出すため） */
interface Art { w: number; top: number; h: number; draw: (c: Ctx, r: Rand) => void }

const FLOOR = 336;                     // 物が落ちている床の高さ
const hex = (c: string): number[] => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
/** 2つの色を混ぜる（t＝b の割合） */
const mix = (a: string, b: string, t: number): string => { const q = hex(b); return "#" + hex(a).map((v, i) => Math.round(v * (1 - t) + (q[i] as number) * t).toString(16).padStart(2, "0")).join(""); };
const fade = (c: string, a: number): string => c + Math.round(a * 255).toString(16).padStart(2, "0");
const poly = (p: readonly Pt[]): Path2D => new Path2D("M" + p.map(([x, y]) => x.toFixed(1) + " " + y.toFixed(1)).join("L") + "Z");
/** 弧の上の点（角度は度。0 が右、時計回り） */
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n = 16): Pt[] =>
    Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as const; });

/** 床に落ちた影 */
function shadow(c: Ctx, x: number, r: number): void
{
    const g = c.createRadialGradient(0, 0, r * 0.12, 0, 0, r);
    g.addColorStop(0, fade(SKIN.dark, 0.9)); g.addColorStop(1, fade(SKIN.dark, 0));
    c.save(); c.translate(x, FLOOR); c.scale(1, 0.22); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore();
}

/** 墨をさっと引いた帯。明るい床の上でも、文字が読める */
function swipe(c: Ctx, r: Rand, half: number, y: number, h: number, a: number): void
{
    c.fillStyle = SKIN.dark; c.globalAlpha = a * 0.6;
    for (const [d, k] of [[-0.16, 0.8], [0.14, 0.85], [0, 1]] as const) c.fill(new Path2D(brush([[-half + r() * 16, y + d * h + 2], [0, y + d * h - 2], [half - r() * 16, y + d * h + 1]], h * 0.8 * k, r, 1.6, 4, 0.4)));
    c.globalAlpha = 1;
}

/** コイン1枚。迷宮の硬貨なので、うずまきの道が彫ってある */
function coin(c: Ctx, r: Rand, x: number, y: number, size: number): void
{
    const k = 0.45, thick = size * 0.19, ring = (s: number, from = 0, to = 350, n = 20): Pt[] => arc(0, 0, size * s, size * s * k, from, to, n), pen = new Pen(c, SKIN.dark, r);
    c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.4);
    c.fillStyle = fade(SKIN.dark, 0.45); c.beginPath(); c.ellipse(2, thick + 3, size * 1.08, size * k * 1.1, 0, 0, 7); c.fill();
    const side = poly([...arc(0, thick, size, size * k, 0, 180), ...arc(0, 0, size, size * k, 180, 0)]);
    c.fillStyle = mix(SKIN.gold, SKIN.wood, 0.75); c.fill(side); c.strokeStyle = SKIN.dark; c.lineWidth = 1.6; c.stroke(side);
    const g = c.createLinearGradient(-size, -size * k, size, size * k);
    g.addColorStop(0, mix(SKIN.gold, SKIN.ink, 0.5)); g.addColorStop(0.45, SKIN.gold); g.addColorStop(1, mix(SKIN.gold, SKIN.wood, 0.55));
    c.fillStyle = g; c.fill(poly(ring(1, 0, 360, 24)));
    pen.outline(ring(1), 1.7, 0.95, 0);
    pen.ink = mix(SKIN.gold, SKIN.wood, 0.85); pen.outline(ring(0.74), 1, 0.9, 0.1);
    pen.line(maze(size * 0.42, size * 0.42 * k), 1.3, 0.95, 0, false);
    pen.ink = SKIN.onColor; pen.line(ring(0.88, 195, 262, 8), 1.3, 0.8, 0);
    c.restore();
}

/** うずまきの道の印（コインとカードの裏）。ペンは角を丸めるので、同じ点を2つ置いて角を残す */
const maze = (x: number, y: number): Pt[] => ([[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 0.25], [0.35, 0.25], [0.35, -0.25]] as const).flatMap(([u, v]) => [[u * x, v * y], [u * x, v * y]] as Pt[]);

function coins(c: Ctx, r: Rand): void
{
    shadow(c, 0, 78);
    for (const [x, y, s] of [[-34, 20, 14], [34, 22, 14], [-12, 14, 14], [14, 12, 14], [-22, 30, 15], [4, 32, 16], [28, 36, 13], [-4, 2, 14], [-46, 34, 11], [52, 36, 11]] as const) coin(c, r, x, FLOOR - 40 + y, s);
    swipe(c, r, 80, 368, 40, 0.7);
}

/** 光を背にした首飾り。レリックごとの絵ができるまでは、どのレリックもこれを出す（仮） */
function relic(c: Ctx, r: Rand): void
{
    const y = 262, pen = new Pen(c, SKIN.gold, r);
    shadow(c, 0, 78);
    for (let i = 0; i < 18; i++)
    {
        const a = i / 18 * Math.PI * 2 + r() * 0.12, s = 46 + r() * 5, e = s + 32 * (i % 2 ? 0.55 : 1) * (0.8 + r() * 0.4);
        pen.flick([Math.cos(a) * s, y + Math.sin(a) * s], [Math.cos(a) * e, y + Math.sin(a) * e], 2.2, 0.65);
    }
    for (const s of [-1, 1])
    {
        const cord: Pt[] = [[s * 28, y - 72], [s * 22, y - 54], [s * 6, y - 45]];
        pen.ink = SKIN.dark; pen.line(cord, 5, 0.9, 0, false); pen.ink = mix(SKIN.woodLight, SKIN.ink, 0.25); pen.line(cord, 2.6, 1, 0.05, false);
    }
    c.save(); c.translate(0, y); c.scale(1.1, 1.1);
    const ring = arc(0, -37, 8, 8, 0, 345, 12), disk = Pen.smooth(arc(0, 0, 30, 30, 0, 360, 16).map(([u, v], i) => (i % 2 ? [u * 0.965, v * 0.965] : [u, v]) as Pt), 2.5), gem: Pt[] = [[0, -18], [13, 0], [0, 19], [-13, 0]];
    pen.ink = SKIN.dark; pen.outline(ring, 6, 1, 0); pen.ink = SKIN.gold; pen.outline(ring, 3, 1, 0);
    const metal = c.createRadialGradient(-8, -10, 2, -8, -10, 42);
    metal.addColorStop(0, mix(SKIN.gold, SKIN.ink, 0.35)); metal.addColorStop(0.5, SKIN.mix); metal.addColorStop(1, mix(SKIN.mix, SKIN.dark, 0.5));
    c.fillStyle = metal; c.fill(poly(disk));
    c.save(); c.clip(poly(disk)); pen.ink = SKIN.dark; pen.hatch(disk, 0.9, 3.4, 0.9, 0.6, [0.7, 0.6]); c.restore();
    pen.outline(disk, 2.4, 0.95, 0.04);
    c.fillStyle = mix(SKIN.mix, SKIN.dark, 0.7);
    for (const [u, v] of arc(0, 0, 24.5, 24.5, 0, 330, 11)) { c.beginPath(); c.arc(u, v, 1.7, 0, 7); c.fill(); }
    const stone = c.createLinearGradient(-10, -16, 10, 18);
    stone.addColorStop(0, mix(SKIN.cyan, SKIN.onColor, 0.55)); stone.addColorStop(0.4, SKIN.cyan); stone.addColorStop(1, mix(SKIN.def, SKIN.dark, 0.25));
    c.fillStyle = stone; c.fill(poly(gem));
    pen.ink = SKIN.dark; pen.outline(gem, 2, 1, 0);
    pen.ink = mix(SKIN.def, SKIN.dark, 0.3); for (const e of gem) pen.line([[-3, -3], e], 1, 0.8, 0, false);
    pen.ink = SKIN.onColor; pen.line([[-8, -3], [-2, -12]], 1.8, 0.9, 0); pen.line(arc(0, 0, 27.5, 27.5, 200, 262, 8), 1.5, 0.75, 0);
    c.restore();
    swipe(c, r, 98, 374, 54, 0.7);
}

/** 扇に開いた3枚のカード。まだ中身は見えない */
function cards(c: Ctx, r: Rand): void
{
    const s = 2.1, face: Pt[] = [[-11, -16], [11, -16], [11, 16], [-11, 16]];
    shadow(c, 0, 78);
    for (const [turn, x, color] of [[-0.32, -13, SKIN.def], [0.04, 0, SKIN.mix], [0.38, 13, SKIN.atk]] as const)
    {
        c.save(); c.translate(x * s, FLOOR - 46 + Math.abs(x) * 0.14 * s); c.rotate(turn); c.scale(s, s);
        const pen = new Pen(c, SKIN.dark, r);
        c.fillStyle = fade(SKIN.dark, 0.5); c.fillRect(-9, -13, 23, 32);
        c.fillStyle = mix(SKIN.tile, SKIN.dark, 0.2); c.fill(poly(face));
        pen.outline(face, 4.4, 1, 0); pen.ink = color; pen.outline(face, 2.4, 1, 0);
        pen.ink = SKIN.ink; pen.line(maze(6, 7), 1.3, 0.85, 0, false);
        c.restore();
    }
    swipe(c, r, 84, 368, 40, 0.7);
}

const ART: Record<LootArt, Art> = {
    coin: { w: 180, top: 270, h: 130, draw: coins },
    relic: { w: 210, top: 170, h: 240, draw: relic },
    cards: { w: 190, top: 220, h: 180, draw: cards },
    title: { w: 300, top: 64, h: 72, draw: (c, r) => swipe(c, r, 138, 100, 46, 0.82) },
    pick: { w: 200, top: 340, h: 60, draw: (c, r) => swipe(c, r, 92, 372, 44, 0.7) },      // 選んだカードの下の、文字の後ろだけ
};

const made = new Map<LootArt, HTMLCanvasElement>();
function art(kind: LootArt): HTMLCanvasElement
{
    let cv = made.get(kind);
    if (!cv)
    {
        const a = ART[kind], [fresh, c] = newCanvas(a.w, a.h);
        c.translate(a.w / 2, -a.top); c.lineJoin = "round";
        a.draw(c, seeded(10, Object.keys(ART).indexOf(kind)));
        fresh.style.cssText = "width:" + a.w + "px;height:" + a.h + "px";
        made.set(kind, cv = fresh);
    }
    return cv;
}

/** 絵を入れる枠。x は物の中心。look は、薄くする（dim）・拾って消える（gone） */
export const lootArt = (kind: LootArt, x: number, look: "" | "dim" | "gone" = ""): string => '<i class="lootart ' + look + '" data-art="' + kind + '" style="left:' + (x - ART[kind].w / 2) + "px;top:" + ART[kind].top + 'px"></i>';

/** 画面を作り直したあとに呼ぶ。枠があれば、絵を入れる */
export function mountLoot(stage: HTMLElement): void
{
    stage.querySelectorAll<HTMLElement>(".lootart").forEach(e => e.replaceChildren(art(e.dataset.art as LootArt)));
}
