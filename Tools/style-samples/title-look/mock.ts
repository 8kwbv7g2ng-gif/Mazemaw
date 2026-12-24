// タイトル画面の見た目 5案（見本）。ゲームに入れたのは1番（src/client/title.ts）。絵・文字・色は、ゲームで使っている物をそのまま読む。
// 見方：README.md。ロゴ（牙ではさんだ文字）・文章・配置は、すべて仮。
import "../../../src/client/fonts.css";
import floor1 from "../../../src/client/art/bg_floor1_lit.webp";
import floor2 from "../../../src/client/art/bg_floor2_lit.webp";
import floor3 from "../../../src/client/art/bg_floor3_lit.webp";
import kiri from "../../../src/client/art/kiri.webp";
import noa from "../../../src/client/art/noa.webp";
import vio from "../../../src/client/art/vio.webp";
import yuno from "../../../src/client/art/yuno.webp";
import jack from "../../../src/client/art/jack.webp";
import { applySkin, MAP, SKIN } from "../../../src/client/skin";
import { drawSheet, newCanvas, WINDOW } from "../../../src/client/mapsheet";
import { Pen } from "../../../src/client/mappen";
import { roomOutline, seeded, type Pt } from "../../../src/client/mapshape";
import { brush, markSvg, pawnMark } from "../../../src/client/marks";
import "./mock.css";

applySkin(document.documentElement);

const HERO: Record<string, string> = { kiri, noa, vio, yuno, jack };
const TAGLINE = "道で別れた仲間と合流して、集めて合成したカードで、みんなで大ボスを倒す。";
const abs = (x: number, y: number, w: number, h: number, extra = ""): string => "left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px;" + extra;

/** あご1つ（歯ぐきと牙）。dir＝牙の向き（1＝下・-1＝上）。前歯は小さく、糸切り歯だけ長くする（同じ大きさで並べると、つるした旗に見える） */
function jaw(x0: number, x1: number, y: number, bow: number, gum: number, teeth: readonly number[], dir: 1 | -1, seed: number): string
{
    const rand = seeded(seed, teeth.length), total = teeth.reduce((n, l) => n + 9 + l * 0.42, 0);
    const at = (t: number, off = 0): Pt => [x0 + (x1 - x0) * t, y - dir * (bow + off) * Math.sin(t * Math.PI)], row = (off: number): Pt[] => Array.from({ length: 25 }, (_, i) => at(i / 24, off));
    let t = 0, fangs = "";
    for (const l of teeth)
    {
        const w = (9 + l * 0.42) / total, [ax, ay] = at(t + w * 0.04), [bx, by] = at(t + w * 0.96), up = -dir * 3, tx = (ax + bx) / 2 + (0.5 - t) * l * 0.35 + (rand() - 0.5) * 2, ty = (ay + by) / 2 + dir * l;
        fangs += '<path d="M' + ax + " " + (ay + up) + "Q" + (ax + 1) + " " + (ay + dir * l * 0.55) + " " + tx + " " + ty + "Q" + (bx - 1) + " " + (by + dir * l * 0.55) + " " + bx + " " + (by + up) + 'Z"/>';
        t += w;
    }
    const flesh = "M" + [...row(0), ...row(gum).reverse()].map(([u, v]) => u.toFixed(1) + " " + v.toFixed(1)).join("L") + "Z";
    return '<g fill="' + SKIN.ink + '">' + fangs + '</g><path d="' + flesh + '" fill="' + SKIN.boss + '"/><path d="' + brush(row(gum * 0.62).slice(3, 14), 2, rand, 0.3) + '" fill="' + SKIN.atk + '" stroke="none"/>';
}
const UPPER = [9, 13, 30, 15, 11, 10, 11, 10, 11, 10, 12, 16, 31, 13, 9], LOWER = [8, 12, 24, 12, 9, 8, 9, 8, 9, 8, 12, 25, 12, 8];

/** ロゴ（仮）。上下の牙が名前をかむ形＝Maze（迷路）＋Maw（大きな口） */
function logo(x: number, y: number, w: number, id: string): string
{
    return '<svg class="abs logo" style="left:' + x + "px;top:" + y + "px;width:" + w + 'px" viewBox="-20 -116 470 170"><defs><linearGradient id="g' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="' + SKIN.text + '"/><stop offset="1" stop-color="' + SKIN.gold + '"/></linearGradient></defs>' +
        '<g stroke="' + SKIN.dark + '" stroke-width="5" paint-order="stroke" stroke-linejoin="round">' + jaw(-14, 444, -80, 12, 15, UPPER, 1, 5) + jaw(8, 422, 24, 10, 13, LOWER, -1, 9) + "</g>" +
        '<text x="215" y="0" text-anchor="middle" font-size="98" font-family="Yusei Magic" fill="url(#g' + id + ')" stroke="' + SKIN.dark + '" stroke-width="11" paint-order="stroke" stroke-linejoin="round">Mazemaw</text></svg>';
}

const btn = (x: number, y: number, w: number, h: number, label: string, small = "", cls = ""): string =>
    '<div class="abs b ' + cls + '" style="' + abs(x, y, w, h) + '"><b>' + label + "</b>" + (small ? "<small>" + small + "</small>" : "") + "</div>";
const link = (x: number, y: number, w: number, label: string): string => '<div class="abs l" style="' + abs(x, y, w, 40) + '">' + label + "</div>";
const ver = (x: number, y: number, align = "left"): string => '<div class="abs v" style="' + abs(x, y, 120, 16, "text-align:" + align) + '">版 0.0.1</div>';
const bg = (url: string, css: string): string => '<div class="abs bg" style="background-image:url(' + url + ");" + css + '"></div>';
const hero = (id: string, x: number, y: number, w: number, css = ""): string => '<img class="abs" src="' + HERO[id] + '" style="left:' + x + "px;top:" + y + "px;width:" + w + "px;" + css + '">';

/** 1 迷宮の口：1階の門（牙の口）を真ん中に大きく */
function mouth(): string
{
    return bg(floor1, "left:-150px;top:-16px;width:1100px;height:619px") +
        '<div class="abs fill" style="background:radial-gradient(ellipse 330px 200px at 400px 190px,transparent 40%,color-mix(in srgb,var(--dark) 74%,transparent) 100%)"></div>' +
        '<div class="abs fill" style="background:linear-gradient(to bottom,color-mix(in srgb,var(--dark) 82%,transparent) 0,transparent 34%,transparent 46%,color-mix(in srgb,var(--dark) 88%,transparent) 88%)"></div>' +
        logo(218, 6, 364, "1") +
        btn(275, 226, 250, 50, "つづきから", "ひとり・2階・体力31", "go") + btn(275, 284, 250, 44, "ひとりで遊ぶ") + btn(275, 336, 250, 44, "みんなで遊ぶ") +
        link(290, 392, 104, "あそびかた") + link(406, 392, 104, "クレジット") + ver(14, 426);
}

/** 2 灯火隊：5人が並ぶ集合の絵 */
function party(): string
{
    const w = 224, y = 108, dim = "filter:brightness(.86) saturate(.9) drop-shadow(0 0 5px " + SKIN.dark + ");";
    return bg(floor2, "left:-60px;top:-60px;width:920px;height:518px") + '<div class="abs fill" style="background:color-mix(in srgb,var(--dark) 34%,transparent)"></div>' +
        hero("kiri", 18, y + 8, w - 14, dim) + hero("jack", 568, y + 6, w - 12, dim + "transform:scaleX(-1);") + hero("vio", 158, y, w - 4, dim) + hero("yuno", 440, y + 4, w - 4, dim + "transform:scaleX(-1);") + hero("noa", 274, y - 26, w + 30, dim) +
        '<div class="abs fill" style="background:linear-gradient(to bottom,color-mix(in srgb,var(--dark) 78%,transparent) 0,transparent 32%,transparent 58%,var(--dark) 86%)"></div>' +
        logo(236, 0, 328, "2") +
        btn(70, 352, 212, 52, "つづきから", "ひとり・2階・体力31", "go") + btn(294, 352, 212, 52, "ひとりで遊ぶ") + btn(518, 352, 212, 52, "みんなで遊ぶ") +
        link(290, 406, 104, "あそびかた") + link(406, 406, 104, "クレジット") + ver(14, 426);
}

/** 3 夜の古地図：メニューが、地図の部屋になっている */
function chart(): string
{
    return '<div class="abs" id="sheet" style="left:0;top:0;width:800px;height:450px"></div>' + logo(82, 32, 300, "3") + '<div id="rooms"></div>' + ver(88, 408);
}
interface Room { x: number; y: number; r: number; label: string; small?: string; mark: string; go?: boolean; lx: number; ly: number }
const ROOMS: readonly Room[] = [
    { x: 196, y: 318, r: 41, label: "つづきから", small: "ひとり・2階", mark: "rest", go: true, lx: 0, ly: 60 },
    { x: 366, y: 262, r: 39, label: "ひとりで遊ぶ", mark: "pawn1", lx: 0, ly: 54 },
    { x: 540, y: 316, r: 41, label: "みんなで遊ぶ", mark: "pawn4", lx: 0, ly: 56 },
    { x: 522, y: 128, r: 30, label: "あそびかた", mark: "mystery", lx: 0, ly: 42 },
    { x: 660, y: 206, r: 28, label: "クレジット", mark: "rally", lx: 0, ly: 40 },
];
function mountChart(): void
{
    const host = document.getElementById("sheet") as HTMLElement, { sheet, border } = drawSheet(0), [cv, ctx] = newCanvas(), k = 1.44;
    const ox = 400 - (WINDOW.x + WINDOW.w / 2) * k, oy = 225 - (WINDOW.y + WINDOW.h / 2) * k * 0.89;
    ctx.save(); ctx.drawImage(sheet, ox, oy, 800 * k, 450 * k * 0.89);
    // 夜の闇。部屋と道のまわりだけ、灯りで見える
    const [night, n] = newCanvas(); n.fillStyle = SKIN.dark; n.globalAlpha = 0.72; n.fillRect(0, 0, 800, 450); n.globalAlpha = 1; n.globalCompositeOperation = "destination-out";
    const lamp = (x: number, y: number, r: number, a: number): void => { const g = n.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, "rgba(0,0,0," + a + ")"); g.addColorStop(1, "rgba(0,0,0,0)"); n.fillStyle = g; n.fillRect(0, 0, 800, 450); };
    for (const r of ROOMS) lamp(r.x, r.y, r.r * 2.7, r.go ? 0.85 : 0.6);
    ctx.drawImage(night, 0, 0, 800, 450); ctx.drawImage(border, ox, oy, 800 * k, 450 * k * 0.89); ctx.restore();
    const pen = new Pen(ctx, MAP.line, seeded(3, 21)), path = (a: number, b: number, bend: number): void =>
    {
        const p = ROOMS[a] as Room, q = ROOMS[b] as Room, d = Math.hypot(q.x - p.x, q.y - p.y), nx = -(q.y - p.y) / d, ny = (q.x - p.x) / d, m: Pt = [(p.x + q.x) / 2 + nx * bend, (p.y + q.y) / 2 + ny * bend];
        for (const o of [-9, 9]) pen.line([[p.x + nx * o, p.y + ny * o], [m[0] + nx * o, m[1] + ny * o], [q.x + nx * o, q.y + ny * o]], 1.8, 0.9, 0.2);
    };
    path(0, 1, -10); path(1, 2, 12); path(1, 3, -14); path(2, 4, 12);
    let h = "";
    ROOMS.forEach((r, i) =>
    {
        const pts = roomOutline(seeded(i, 5), r.x, r.y, r.r, 0);
        pen.wash(pts, SKIN.paper, 1); pen.wash(pts, r.go ? SKIN.goldBg2 : SKIN.tile, 0.9);
        const col = new Pen(ctx, SKIN.gold, seeded(i, 6)); col.outline(pts, r.go ? 4 : 2.6, 1, 0); if (r.go) col.outline(pts.map(([x, y]) => [r.x + (x - r.x) * 1.12, r.y + (y - r.y) * 1.12] as const), 1.2, 0.8, 0.2);
        const pawns = (n: number): string => { const c = [SKIN.gold, SKIN.def, SKIN.enemy, SKIN.atk], at: Pt[] = n === 1 ? [[0, 15]] : [[-20, 13], [-6.5, 17], [7, 14], [20, 18]]; return '<svg class="abs" style="left:' + (r.x - 40) + "px;top:" + (r.y - 40) + 'px" width="80" height="80" viewBox="-40 -40 80 80">' + at.map(([x, y], j) => '<g transform="translate(' + x + " " + y + ") scale(" + (n === 1 ? 1.5 : 1.08) + ')">' + pawnMark(c[j] as string) + "</g>").join("") + "</svg>"; };
        const s = r.r * 1.15;
        h += r.mark === "pawn1" ? pawns(1) : r.mark === "pawn4" ? pawns(4) : '<div class="abs" style="left:' + (r.x - s / 2) + "px;top:" + (r.y - s / 2) + 'px">' + markSvg(r.mark, s, i) + "</div>";
        h += '<div class="abs rl" style="' + abs(r.x - 80 + r.lx, r.y + r.ly - 8, 160, 20) + '">' + r.label + (r.small ? "<small>" + r.small + "</small>" : "") + "</div>";
    });
    host.append(cv); cv.style.cssText = "width:800px;height:450px;display:block";
    (document.getElementById("rooms") as HTMLElement).innerHTML = h;
}

/** 4 分かれ道：左＝ひとり、右＝みんな。画面の半分ずつが大きなボタン。さかい目は牙 */
function fork(): string
{
    const rand = seeded(4, 9), edge: Pt[] = [], n = 11;
    for (let i = 0; i <= n; i++) { const y = -10 + 470 * i / n, mid = 424 - 48 * i / n; edge.push([mid + (i % 2 ? 17 : -17) + (rand() - 0.5) * 8, y]); }
    const poly = (left: boolean): string => "polygon(" + [...edge.map(([x, y]) => x + "px " + y + "px"), left ? "0 460px,0 -10px" : "800px 460px,800px -10px"].join(",") + ")";
    const dim = "filter:brightness(.9) saturate(.92) drop-shadow(0 0 5px " + SKIN.dark + ");", shade = '<div class="abs fill" style="background:linear-gradient(to bottom,color-mix(in srgb,var(--dark) 86%,transparent) 0,transparent 42%,transparent 56%,color-mix(in srgb,var(--dark) 94%,transparent) 84%)"></div>';
    return '<div class="abs fill" style="clip-path:' + poly(true) + '">' + bg(floor1, "left:-190px;top:-30px;width:960px;height:540px") + hero("noa", 76, 104, 216, dim) + shade + "</div>" +
        '<div class="abs fill" style="clip-path:' + poly(false) + '">' + bg(floor2, "left:190px;top:-66px;width:960px;height:540px") + hero("jack", 610, 112, 200, dim + "transform:scaleX(-1);") + hero("kiri", 392, 116, 200, dim) + hero("yuno", 540, 108, 200, dim + "transform:scaleX(-1);") + hero("vio", 462, 112, 200, dim) + shade + "</div>" +
        '<svg class="abs fill" viewBox="0 0 800 450"><path d="M' + edge.map(p => p.map(v => v.toFixed(1)).join(" ")).join("L") + '" fill="none" stroke="' + SKIN.dark + '" stroke-width="9" stroke-linejoin="round"/><path d="M' + edge.map(p => p.map(v => v.toFixed(1)).join(" ")).join("L") + '" fill="none" stroke="' + SKIN.ink + '" stroke-width="3" stroke-linejoin="round"/></svg>' +
        logo(238, 0, 324, "4") +
        '<div class="abs big" style="' + abs(24, 312, 330, 34) + '">ひとりで遊ぶ</div><div class="abs big" style="' + abs(440, 312, 330, 34) + '">みんなで遊ぶ</div>' +
        btn(38, 352, 176, 46, "つづきから", "2階・体力31", "go") + btn(222, 352, 128, 46, "はじめから") + btn(446, 352, 156, 46, "部屋を作る", "", "go") + btn(610, 352, 156, 46, "部屋に入る") +
        link(137, 406, 104, "あそびかた") + link(553, 406, 104, "クレジット") + ver(14, 426);
}

/** 5 旅のつづき：前に遊んだ階と、自分のキャラが出る */
function journey(): string
{
    return bg(floor3, "left:-60px;top:-14px;width:1000px;height:563px") +
        '<div class="abs fill" style="background:linear-gradient(to right,color-mix(in srgb,var(--dark) 92%,transparent) 0,color-mix(in srgb,var(--dark) 74%,transparent) 36%,transparent 62%)"></div>' +
        hero("noa", 424, 8, 366, "filter:brightness(.92) saturate(.92) drop-shadow(0 0 8px " + SKIN.dark + ");") +
        '<div class="abs fill" style="background:linear-gradient(to bottom,transparent 74%,color-mix(in srgb,var(--dark) 80%,transparent) 100%)"></div>' +
        logo(34, 2, 340, "5") + '<div class="abs tag" style="' + abs(46, 133, 330, 40) + '">' + TAGLINE.replace("、集めて", "、<br>集めて") + "</div>" +
        btn(46, 184, 312, 62, "つづきから", "ノア・3階・体力31／40・カード18枚", "go") + btn(46, 256, 312, 44, "ひとりで遊ぶ") + btn(46, 310, 312, 44, "みんなで遊ぶ") +
        link(46, 366, 104, "あそびかた") + link(162, 366, 104, "クレジット") + ver(46, 420);
}

const LOOKS: Record<string, () => string> = { "1": mouth, "2": party, "3": chart, "4": fork, "5": journey };
document.body.innerHTML = Object.entries(LOOKS).map(([k, f]) => '<div class="stage" id="s' + k + '">' + f() + "</div>").join("");
mountChart();
