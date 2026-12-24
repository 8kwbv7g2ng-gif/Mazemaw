// 地図の画面の絵を組み立てる：紙と下絵 → まだ行っていない所の闇 → 縁取り → 壁まわりの線 → 部屋と通路 → 自分のまわりの灯り。
// 1枚の canvas にまとめて描き、部屋の見え方が変わったときだけ描き直す（画面の中身は操作のたびに作り直すが、絵はそのまま使い回す）。
import { Hall, MapShape, Pt, Rand, RingKind, Spot, closedPath, closedPoints, seeded, wallDistance } from "./mapshape";
import { loop, pawnMark } from "./marks";
import { Pen } from "./mappen";
import { DENSITY, WINDOW, drawSheet, newCanvas } from "./mapsheet";
import { MAP, SIZE, SKIN } from "./skin";

/** 描くのに要るもの。colors は部屋（"x,y"）ごとの床の色、me は自分のいる部屋の中心 */
export interface MapScene { floorIndex: number; shape: MapShape; colors: Record<string, string>; me: Pt }

/** 1マスの大きさに対する広さ。light＝自分の灯り（隣の部屋の中ほどまで届く）、open＝行った部屋で闇を消す広さ（隣の部屋の手前まで。広いと、まだ見ていない所が見えた気になる）、
 *  peek＝見えているだけの部屋で消す広さ（部屋の形が分かるだけ） */
const REACH = { light: 2.3, open: 1.12, peek: 0.72 };

let canvas: HTMLCanvasElement | null = null, ctx: CanvasRenderingContext2D | null = null, drawn = "", placed = "";
let sheet: { floor: number; sheet: HTMLCanvasElement; border: HTMLCanvasElement } | null = null;

/** #mapart の中に、地図の絵を入れる。地図の画面でなければ何もしない */
export function mountMap(scene: MapScene | null): void
{
    const box = document.getElementById("mapart");
    if (!box || !scene) return;
    if (!canvas || !ctx) [canvas, ctx] = newCanvas();
    if (sheet?.floor !== scene.floorIndex) sheet = { floor: scene.floorIndex, ...drawSheet(scene.floorIndex) };
    const place = [scene.floorIndex, scene.shape.ts, ...(scene.shape.spots[0]?.pts[0] ?? [])].join();      // 階か地図の置き場所が変わったら、部品も作り直す
    if (placed !== place) { stamps.clear(); placed = place; }
    const key = JSON.stringify([scene.floorIndex, scene.shape.ts, scene.shape.spots.map(s => [s.x, s.y, s.known]), scene.shape.halls.length, scene.colors, scene.me]);
    if (drawn !== key) { compose(ctx, scene, sheet); drawn = key; }
    box.appendChild(canvas);
}

/** 描いた部品（部屋・通路・開けた闇）のとっておき。1歩で変わるのは数部屋だけなので、ほかは貼るだけにする（全部を描き直すと、遅いスマホで引っかかる） */
const stamps = new Map<string, HTMLCanvasElement>();
function stamp(c: CanvasRenderingContext2D, key: string, x: number, y: number, half: number, draw: (g: CanvasRenderingContext2D) => void): void
{
    const h = Math.ceil(half), left = Math.round(x) - h, top = Math.round(y) - h;      // ちょうどの点に貼る（ずれると、ぼける）
    let cv = stamps.get(key);
    if (!cv)
    {
        const [made, g] = newCanvas(h * 2, h * 2);
        g.translate(-left, -top); g.lineJoin = "round"; g.lineCap = "round"; draw(g);
        stamps.set(key, cv = made);
    }
    c.drawImage(cv, left, top, h * 2, h * 2);
}

function compose(c: CanvasRenderingContext2D, scene: MapScene, s: { sheet: HTMLCanvasElement; border: HTMLCanvasElement }): void
{
    const { shape, floorIndex } = scene, W = SIZE.stageW, H = SIZE.stageH;
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    c.drawImage(s.sheet, 0, 0, W, H);
    c.drawImage(darkness(shape), 0, 0, W, H);
    c.globalAlpha = 0.9; c.drawImage(s.border, 0, 0, W, H); c.globalAlpha = 1;
    around(c, shape, floorIndex);
    rooms(c, scene);
    // 自分のまわりは、ランタンで照らしたように明るくする
    const [mx, my] = scene.me, r = shape.ts * REACH.light, g = c.createRadialGradient(mx, my, 0, mx, my, r);
    g.addColorStop(0, SKIN.gold + "4a"); g.addColorStop(0.45, SKIN.gold + "1e"); g.addColorStop(1, SKIN.gold + "00");
    c.globalCompositeOperation = "soft-light"; c.fillStyle = g; c.fillRect(mx - r, my - r, r * 2, r * 2); c.fillRect(mx - r, my - r, r * 2, r * 2);
    c.globalCompositeOperation = "source-over";
}

/** まだ行っていない所の闇。紙を木炭で塗りつぶし、見えている部屋のまわりだけを、こすって消したように開ける（ぼかしだけだと、機械で作った光に見える） */
function darkness(shape: MapShape): HTMLCanvasElement
{
    const [cv, c] = newCanvas(), { x, y, w, h } = WINDOW;
    const slash = (g: CanvasRenderingContext2D, cx: number, cy: number, len: number, tilt: number, lw: number, a: number): void =>
    {
        const dx = Math.cos(tilt) * len / 2, dy = Math.sin(tilt) * len / 2;
        g.globalAlpha = a; g.lineWidth = lw; g.beginPath(); g.moveTo(cx - dx, cy - dy); g.quadraticCurveTo(cx + dy * 0.12, cy - dx * 0.12, cx + dx, cy + dy); g.stroke();
    };
    c.beginPath(); c.rect(x, y, w, h); c.clip();      // 描くのは紙の上だけ（外の机は、ほかの画面と同じ地の色）
    stamp(c, "coal", x + w / 2, y + h / 2, w / 2 + 2, g =>
    {
        const coal = seeded(7, 23);
        g.globalAlpha = MAP.night; g.fillStyle = SKIN.dark; g.fillRect(x, y, w, h);
        g.strokeStyle = MAP.paper[1];
        for (let i = 0; i < 620; i++) slash(g, x + coal() * w, y + coal() * h, 22 + coal() * 46, -0.85 + (coal() - 0.5) * 0.22, 0.7 + coal() * 1.1, 0.05 + coal() * 0.10);      // 木炭のかすれ
    });
    c.globalCompositeOperation = "destination-out";
    for (const s of shape.spots) stamp(c, "open" + s.x + "," + s.y + s.known, s.cx, s.cy, shape.ts * 1.75, g =>
    {
        const rand = seeded(s.x, s.y, 21), reach = shape.ts * (s.known ? REACH.open : REACH.peek), n = s.known ? 60 : 18;
        const f = g.createRadialGradient(s.cx, s.cy, reach * 0.2, s.cx, s.cy, reach * 1.15); f.addColorStop(0, SKIN.dark + "b8"); f.addColorStop(1, SKIN.dark + "00");
        g.fillStyle = f; g.fillRect(s.cx - reach * 1.2, s.cy - reach * 1.2, reach * 2.4, reach * 2.4); g.strokeStyle = SKIN.dark;
        for (let i = 0; i < n; i++) { const a = rand() * 6.3, d = Math.sqrt(rand()) * reach; slash(g, s.cx + Math.cos(a) * d, s.cy + Math.sin(a) * d, shape.ts * (0.35 + rand() * 0.5), -0.75 + (rand() - 0.5) * 0.7, 3 + rand() * 6, 0.16 + rand() * 0.28); }
    });
    return cv;
}

/** 壁の外側の描き込み。岩の中を掘った場所に見せる。階ごとに描き方を変える：1階＝斜線の束、2階＝土の点と短い弧、3階＝壁から生えた細い毛 */
function around(c: CanvasRenderingContext2D, shape: MapShape, floorIndex: number): void
{
    const step = 6.5, reach = shape.ts * 0.24, x1 = WINDOW.x + WINDOW.w, y1 = WINDOW.y + WINDOW.h;
    for (let gy = WINDOW.y; gy < y1; gy += step) for (let gx = WINDOW.x; gx < x1; gx += step)
    {
        const rand = seeded(gx * 2, gy * 2, 31), x = gx + rand() * step, y = gy + rand() * step, d = wallDistance(shape, x, y);
        if (d < 0.5 || d > reach * (0.75 + rand() * 0.5)) continue;
        const pen = new Pen(c, SKIN.ink, rand), a = 0.75 * (1 - d / (reach * 1.35));
        if (floorIndex === 0)
        {
            const g = rand() * Math.PI, ux = Math.cos(g), uy = Math.sin(g), l = 3.6 + rand() * 1.4;
            for (let k = -1; k <= 1; k++) pen.flick([x - ux * l - uy * k * 2.3, y - uy * l + ux * k * 2.3], [x + ux * l - uy * k * 2.3, y + uy * l + ux * k * 2.3], 0.8, a);
        }
        else
        {
            const e = 0.6, nx = wallDistance(shape, x + e, y) - d, ny = wallDistance(shape, x, y + e) - d, k = Math.hypot(nx, ny) || 1, ux = nx / k, uy = ny / k;      // 壁から離れる向き
            if (floorIndex === 1)
            {
                if (rand() < 0.45) { c.globalAlpha = a; c.fillStyle = SKIN.ink; c.beginPath(); c.ellipse(x, y, 0.6 + rand() * 0.7, 0.5 + rand() * 0.5, rand() * 3, 0, 7); c.fill(); c.globalAlpha = 1; }
                else pen.line([[x - uy * 4.4 - ux, y + ux * 4.4 - uy], [x + ux * 1.2, y + uy * 1.2], [x + uy * 4.4 - ux, y - ux * 4.4 - uy]], 0.9, a, 0);
            }
            else { const l = 4 + rand() * 4, s = (rand() - 0.5) * 5; pen.flick([x, y], [x + ux * l - uy * s, y + uy * l + ux * s], 0.9, a, 3); }
        }
    }
}

/** 通路の塗り。途中で闇に消える道は、先に向かって透明にする */
function fade(c: CanvasRenderingContext2D, h: Hall, color: string): string | CanvasGradient
{
    if (!h.open) return color;
    const g = c.createLinearGradient(h.a[0], h.a[1], h.b[0], h.b[1]);
    g.addColorStop(0, color); g.addColorStop(0.52, color); g.addColorStop(0.96, color + "00");
    return g;
}

/** 2つの色を混ぜる（t＝0 で a、1 で b） */
const mix = (a: string, b: string, t: number): string => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");

/** 部屋と通路。先に全部のふちを引き、その上に全部の床を塗ると、つながった1つの間取りになる。線は1本ずつペンで引き、床は色えんぴつで塗る */
function rooms(c: CanvasRenderingContext2D, scene: MapScene): void
{
    const { shape, colors, floorIndex } = scene, { spots, halls } = shape;
    const spotPaths = spots.map(s => new Path2D(closedPath(s.pts))), hallPaths = halls.map(h => new Path2D(closedPath(h.pts))), rims = spots.map(s => closedPoints(s.pts));
    const around = (pts: readonly Pt[], rand: Rand, grow: number): Pt[] =>      // なぞるたびに、少しずつ外れる線。終わりは、始まりを少し行き過ぎる
    {
        const n = pts.length, k = Math.floor(rand() * n), h1 = rand() * 6.3, h2 = rand() * 6.3, cx = pts.reduce((v, p) => v + p[0], 0) / n, cy = pts.reduce((v, p) => v + p[1], 0) / n;
        return Array.from({ length: n + 4 }, (_, i) => { const [x, y] = pts[(k + i) % n] as Pt, d = Math.hypot(x - cx, y - cy) || 1, g = grow + Math.sin(i / n * 12.6 + h1) * 0.7 + Math.sin(i / n * 31 + h2) * 0.35; return [x + (x - cx) / d * g, y + (y - cy) / d * g] as const; });
    };
    c.save(); c.lineJoin = "round"; c.lineCap = "round";
    // 紙ににじんだ、うすいインク
    c.globalAlpha = 0.30; c.strokeStyle = SKIN.dark; c.lineWidth = 8; for (const p of [...spotPaths, ...hallPaths.filter((_, i) => !(halls[i] as Hall).open)]) c.stroke(p);
    c.globalAlpha = 1;
    const hallStamp = (h: Hall, part: string, draw: (g: CanvasRenderingContext2D) => void): void =>
        stamp(c, part + h.a.join() + ">" + h.b.join() + h.open, (h.a[0] + h.b[0]) / 2, (h.a[1] + h.b[1]) / 2, shape.ts * 0.62 + 6, draw);
    const spotStamp = (s: Spot, part: string, draw: (g: CanvasRenderingContext2D) => void): void => stamp(c, part + s.x + "," + s.y + s.known + (colors[s.x + "," + s.y] ?? ""), s.cx, s.cy, s.r * 1.45 + 8, draw);
    halls.forEach(h => hallStamp(h, "wall", g =>
    {
        const pen = new Pen(g, fade(g, h, SKIN.ink), seeded(h.a[0], h.b[1], 43)), n = h.pts.length / 2;
        for (const side of [h.pts.slice(0, n), h.pts.slice(n)]) { pen.line(side, 4.6, 1, 0, false); if (h.a[0] < h.b[0]) pen.line(side.map(([x, y]) => [x + 0.8, y - 0.9] as const), 1.4, 0.6, 0.4, false); }
    }));
    spots.forEach((s, i) => spotStamp(s, "rim", g =>
    {
        const rand = seeded(s.x, s.y, 41), pen = new Pen(g, SKIN.ink, rand), a = s.known ? 1 : 0.6;
        pen.line(around(rims[i] as Pt[], rand, 0.2), 4.4, a, 0, false);
        pen.line(around(rims[i] as Pt[], rand, 2.4), 0.9, a * 0.7, 0.35, false);      // もう1回、軽くなぞった線
    }));
    halls.forEach((h, i) => hallStamp(h, "floor", g => { g.fillStyle = fade(g, h, SKIN.tile); g.fill(hallPaths[i] as Path2D); if (!h.open) new Pen(g, mix(SKIN.tile, SKIN.ink, 0.35), seeded(h.a[0], h.b[1], 44)).hatch(closedPoints(h.pts), -0.8, 3.4, 1, 0.5); }));
    spots.forEach((s, i) => spotStamp(s, "fill", g =>
    {
        const p = spotPaths[i] as Path2D, rim = rims[i] as Pt[], rand = seeded(s.x, s.y, 42), color = s.known ? colors[s.x + "," + s.y] ?? SKIN.tile : SKIN.dark, tilt = -0.75 + (rand() - 0.5) * 0.5;
        g.fillStyle = color; g.fill(p);
        // 色えんぴつ：同じ向きに往復して塗る。すき間と塗り残しが、手で塗った感じになる
        if (s.known) { new Pen(g, mix(color, SKIN.ink, 0.30), rand).hatch(rim, tilt, 2.7, 1.9, 0.50); new Pen(g, mix(color, SKIN.ink, 0.16), rand).hatch(rim, tilt + 0.5, 4.2, 1.5, 0.45); }
        new Pen(g, SKIN.dark, rand).hatch(rim, tilt + 1.4, 2.6, 1, s.known ? 0.6 : 0.4, [0.55, 0.83]);      // 右下の影の斜線
        if (s.known) { g.save(); g.clip(p); floorMarks(new Pen(g, SKIN.ink, rand), s, floorIndex); g.restore(); }
        new Pen(g, SKIN.dark, rand).line(around(rim, rand, -1.6), 1.2, 0.6, 0.3, false);
    }));
    c.restore();
}

/** 床の描き込み。印が読めなくならないように、うすく、ふち寄りにだけ描く */
function floorMarks(p: Pen, s: Spot, floorIndex: number): void
{
    const { rand } = p, a = 0.20;
    for (let i = 0; i < 5; i++)
    {
        const g = rand() * Math.PI * 2, d = s.r * (0.72 + rand() * 0.25), x = s.cx + Math.cos(g) * d, y = s.cy + Math.sin(g) * d, l = s.r * 0.3;
        if (floorIndex === 0) { p.line([[x - l, y], [x + l, y + (rand() - 0.5) * 2]], 0.7, a, 0.2); p.line([[x, y], [x + 1, y + l]], 0.7, a, 0.2); }
        else if (floorIndex === 1) p.line([[x - l * 0.7, y], [x, y - 2], [x + l * 0.7, y + 1]], 0.8, a, 0.1);
        else p.line([[x, y], [x - Math.cos(g + 0.5) * l, y - Math.sin(g + 0.5) * l], [x - Math.cos(g - 0.2) * l * 1.9, y - Math.sin(g - 0.2) * l * 1.9]], 0.9, a, 0);
    }
}

/** 部屋の上に重ねる、押せる・自分がいる・ボスの合図。色えんぴつで、部屋をぐるぐる囲んだように描く */
export function roomRing(s: Spot, box: { x: number; y: number; size: number }, kind: RingKind): string
{
    if (!kind) return "";
    const rim = closedPoints(s.pts), rand = seeded(s.x, s.y, 51), color = kind === "boss" || kind === "bossnear" ? SKIN.atk : SKIN.gold;
    const line = (w: number, turns: number, grow: number, shake: number, a: number, color2 = color): string => '<path d="' + loop(rim, w, rand, turns, grow, shake) + '" fill="' + color2 + '" opacity="' + a + '"/>';
    if (kind === "far") return '<svg class="ring" viewBox="' + [box.x, box.y, box.size, box.size].join(" ") + '">' + line(2.2, 1.12, 0.6, 0.6, 0.75) + "</svg>";      // 離れたマス：細い金の線だけ。光らせない
    const fill = kind === "near" ? "" : '<path d="' + closedPath(s.pts) + '" fill="' + (kind === "cur" ? SKIN.goldBg2 : SKIN.atkBg) + '" opacity=".8"/>';
    // 光って見えるように、外側に淡い太い線を重ねて、ゆっくり明るさを変える
    const halo = kind === "cur" ? "" : '<g class="halo">' + line(13, 1, 2.5, 0.8, 0.16) + line(7.5, 1, 2, 0.8, 0.28) + "</g>";
    // 隣にいて押せるボスは、危険の赤を残したまま、外側に「押せる」の金を重ねる（金だけにすると、下の帯の「赤い印」がどこにも無くなる）
    const push = kind === "bossnear" ? line(3, 1.12, 5, 0.7, 1, SKIN.gold) : "";
    return '<svg class="ring" viewBox="' + [box.x, box.y, box.size, box.size].join(" ") + '">' + halo + fill + line(kind === "cur" ? 2.8 : 3.3, 1.12, 0.6, 0.6, 1) + (kind === "cur" ? "" : line(1.5, 1.3, 3.4, 0.9, 0.85)) + push + "</svg>";
}

/** 人の駒（色は人ごと）を、地図の (x, y) に立たせる。(x, y) は足もと */
export const pawn = (color: string, x: number, y: number): string =>
    '<svg class="pawn" style="left:' + (x - 9).toFixed(1) + "px;top:" + (y - 23).toFixed(1) + 'px" width="18" height="25" viewBox="-9 -23 18 25">' + pawnMark(color) + "</svg>";
