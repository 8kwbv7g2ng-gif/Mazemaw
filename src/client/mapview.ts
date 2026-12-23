// 地図の画面の絵を組み立てる：紙と下絵 → まだ行っていない所の闇 → 縁取り → 壁まわりの線 → 部屋と通路 → 自分のまわりの灯り。
// 1枚の canvas にまとめて描き、部屋の見え方が変わったときだけ描き直す（画面の中身は操作のたびに作り直すが、絵はそのまま使い回す）。
import { Hall, MapShape, Pt, Spot, closedPath, seeded, wallDistance } from "./mapshape";
import { Pen } from "./mappen";
import { DENSITY, WINDOW, drawSheet, newCanvas } from "./mapsheet";
import { MAP_LOOKS, MapLook, SIZE, SKIN } from "./skin";

/** 描くのに要るもの。colors は部屋（"x,y"）ごとの床の色、me は自分のいる部屋の中心 */
export interface MapScene { floorIndex: number; shape: MapShape; colors: Record<string, string>; me: Pt }

/** 見た目の案の番号（0から）。確認用：?map=1〜5。決まったら、この切り替えは消す */
export const lookIndex = (): number => { const n = Number(new URLSearchParams(location.search).get("map") ?? 1); return MAP_LOOKS[n - 1] ? n - 1 : 0; };

let canvas: HTMLCanvasElement | null = null, ctx: CanvasRenderingContext2D | null = null, drawn = "";
let sheet: { key: string; sheet: HTMLCanvasElement; border: HTMLCanvasElement } | null = null;

/** #mapart の中に、地図の絵を入れる。地図の画面でなければ何もしない */
export function mountMap(scene: MapScene | null): void
{
    const box = document.getElementById("mapart");
    if (!box || !scene) return;
    if (!canvas || !ctx) [canvas, ctx] = newCanvas();
    const li = lookIndex(), look = MAP_LOOKS[li] as MapLook, sk = li + ":" + scene.floorIndex;
    if (sheet?.key !== sk) sheet = { key: sk, ...drawSheet(scene.floorIndex, look) };
    const key = sk + JSON.stringify([scene.shape.ts, scene.shape.spots.map(s => [s.x, s.y, s.known]), scene.shape.halls.length, scene.colors, scene.me]);
    if (drawn !== key) { compose(ctx, scene, look, sheet); drawn = key; }
    box.appendChild(canvas);
}

function compose(c: CanvasRenderingContext2D, scene: MapScene, look: MapLook, s: { sheet: HTMLCanvasElement; border: HTMLCanvasElement }): void
{
    const { shape, floorIndex } = scene, W = SIZE.stageW, H = SIZE.stageH;
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    c.drawImage(s.sheet, 0, 0, W, H);
    c.drawImage(darkness(shape, look), 0, 0, W, H);
    c.globalAlpha = 0.8; c.drawImage(s.border, 0, 0, W, H); c.globalAlpha = 1;
    around(c, shape, look, floorIndex);
    if (look.trail) trails(c, shape.halls, look, floorIndex);
    rooms(c, scene, look);
    // 自分のまわりは、ランタンで照らしたように明るくする
    const [mx, my] = scene.me, r = shape.ts * 2.3, g = c.createRadialGradient(mx, my, 0, mx, my, r);
    g.addColorStop(0, SKIN.gold + "4a"); g.addColorStop(0.45, SKIN.gold + "1e"); g.addColorStop(1, SKIN.gold + "00");
    c.globalCompositeOperation = "soft-light"; c.fillStyle = g; c.fillRect(mx - r, my - r, r * 2, r * 2); c.fillRect(mx - r, my - r, r * 2, r * 2);
    c.globalCompositeOperation = "source-over";
}

/** まだ行っていない所の闇。見えている部屋のまわりだけ、丸くぼかして開ける（進むほど、地図が明るくなっていく） */
function darkness(shape: MapShape, look: MapLook): HTMLCanvasElement
{
    const [cv, c] = newCanvas(SIZE.stageW, SIZE.stageH, 0.5);      // ぼけた絵なので、粗くてよい
    c.globalAlpha = look.night; c.fillStyle = look.dark; c.fillRect(0, 0, SIZE.stageW, SIZE.stageH);
    // 開けるのは、縁取りの中だけ（外まで明るいと、上の欄の後ろが光って見える）
    c.beginPath(); c.rect(WINDOW.x + 4, WINDOW.y + 4, WINDOW.w - 8, WINDOW.h - 8); c.clip();
    c.globalAlpha = 1; c.globalCompositeOperation = "destination-out";
    for (const s of shape.spots)
    {
        const rand = seeded(s.x, s.y, 21), open = s.known ? "a0" : "48";      // 開ける強さ（透明度の16進。約0.63 と 0.28）
        for (let i = 0; i < 4; i++)      // 少しずらして重ね、開いた所のふちも、きれいな円にしない
        {
            const r = shape.ts * (s.known ? 1.25 : 0.95) * (0.8 + rand() * 0.45), x = s.cx + (rand() - 0.5) * shape.ts * 0.7, y = s.cy + (rand() - 0.5) * shape.ts * 0.7, g = c.createRadialGradient(x, y, r * 0.25, x, y, r);
            g.addColorStop(0, SKIN.dark + open); g.addColorStop(1, SKIN.dark + "00");
            c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
        }
    }
    return cv;
}

/** 壁の外側の描き込み。岩の中を掘った場所に見せる。階ごとに描き方を変える：1階＝斜線の束、2階＝土の点と短い弧、3階＝壁から生えた細い毛 */
function around(c: CanvasRenderingContext2D, shape: MapShape, look: MapLook, floorIndex: number): void
{
    const step = 6.5, reach = shape.ts * 0.24, x1 = WINDOW.x + WINDOW.w, y1 = WINDOW.y + WINDOW.h;
    for (let gy = WINDOW.y; gy < y1; gy += step) for (let gx = WINDOW.x; gx < x1; gx += step)
    {
        const rand = seeded(gx * 2, gy * 2, 31), x = gx + rand() * step, y = gy + rand() * step, d = wallDistance(shape, x, y);
        if (d < 0.5 || d > reach * (0.75 + rand() * 0.5)) continue;
        const pen = new Pen(c, look.wall, rand), a = 0.75 * (1 - d / (reach * 1.35));
        if (floorIndex === 0)
        {
            const g = rand() * Math.PI, ux = Math.cos(g), uy = Math.sin(g), l = 3.6 + rand() * 1.4;
            for (let k = -1; k <= 1; k++) pen.line([[x - ux * l - uy * k * 2.3, y - uy * l + ux * k * 2.3], [x + ux * l - uy * k * 2.3, y + uy * l + ux * k * 2.3]], 0.8, a, 0);
        }
        else
        {
            const e = 0.6, nx = wallDistance(shape, x + e, y) - d, ny = wallDistance(shape, x, y + e) - d, k = Math.hypot(nx, ny) || 1, ux = nx / k, uy = ny / k;      // 壁から離れる向き
            if (floorIndex === 1)
            {
                if (rand() < 0.45) { c.globalAlpha = a; c.fillStyle = look.wall; c.beginPath(); c.ellipse(x, y, 0.6 + rand() * 0.7, 0.5 + rand() * 0.5, rand() * 3, 0, 7); c.fill(); c.globalAlpha = 1; }
                else pen.line([[x - uy * 4.4 - ux, y + ux * 4.4 - uy], [x + ux * 1.2, y + uy * 1.2], [x + uy * 4.4 - ux, y - ux * 4.4 - uy]], 0.9, a, 0);
            }
            else { const l = 4 + rand() * 4, s = (rand() - 0.5) * 5; pen.line([[x, y], [x + ux * l * 0.5 - uy * s * 0.3, y + uy * l * 0.5 + ux * s * 0.3], [x + ux * l - uy * s, y + uy * l + ux * s]], 0.9, a, 0); }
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

/** 部屋と通路。先に全部のふちを太く引き、その上に全部の床を塗ると、つながった1つの間取りになる */
function rooms(c: CanvasRenderingContext2D, scene: MapScene, look: MapLook): void
{
    const { shape, colors, floorIndex } = scene, halls = look.trail ? [] : shape.halls, key = (s: Spot): string => s.x + "," + s.y;
    const spotPaths = shape.spots.map(s => new Path2D(closedPath(s.pts))), hallPaths = halls.map(h => new Path2D(closedPath(h.pts)));
    c.save(); c.lineJoin = "round"; c.lineCap = "round";
    // 紙に落ちる、うすい影
    c.save(); c.translate(1.5, 2.5); c.globalAlpha = 0.35; c.lineWidth = 6; c.strokeStyle = look.dark; spotPaths.forEach(p => c.stroke(p)); c.restore();
    hallPaths.forEach((p, i) => { c.lineWidth = 3.6; c.strokeStyle = fade(c, halls[i] as Hall, look.wall); c.stroke(p); });
    spotPaths.forEach((p, i) =>
    {
        const s = shape.spots[i] as Spot, rand = seeded(s.x, s.y, 41);
        c.strokeStyle = look.wall; c.lineWidth = 3.8; c.globalAlpha = s.known ? 1 : 0.55; c.stroke(p);
        // もう1本、少しずれた線をなぞって、手で描いた感じにする
        c.save(); c.translate(s.cx, s.cy); c.rotate((rand() - 0.5) * 0.22); c.scale(1.06 + rand() * 0.05, 1.05 + rand() * 0.05); c.translate(-s.cx, -s.cy);
        c.globalAlpha = s.known ? 0.55 : 0.3; c.lineWidth = 0.8; c.stroke(p); c.restore();
    });
    c.globalAlpha = 1;
    hallPaths.forEach((p, i) => { c.fillStyle = fade(c, halls[i] as Hall, look.floor); c.fill(p); });
    spotPaths.forEach((p, i) =>
    {
        const s = shape.spots[i] as Spot, rand = seeded(s.x, s.y, 42), color = colors[key(s)] ?? look.floor;
        c.fillStyle = s.known ? look.floor : look.dark; c.fill(p);
        c.save(); c.clip(p);
        if (s.known)
        {
            c.fillStyle = color; c.fill(p);
            const g = c.createRadialGradient(s.cx - s.r * 0.3, s.cy - s.r * 0.3, 0, s.cx, s.cy, s.r * 1.25);      // 淡い色のむら。左上を明るく
            g.addColorStop(0, SKIN.ink + "24"); g.addColorStop(0.7, SKIN.ink + "00"); g.addColorStop(1, look.dark + "66");
            c.fillStyle = g; c.fill(p);
            floorMarks(new Pen(c, SKIN.ink, rand), s, floorIndex);
        }
        c.strokeStyle = look.dark; c.globalAlpha = 0.55; c.lineWidth = 3; c.translate(1, 1.6); c.stroke(p);                // 壁の内側の影
        c.restore();
    });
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

/** 点線の道（「宝の地図」の案だけ）。通路の代わりに、足あとのような短い線でつなぐ */
function trails(c: CanvasRenderingContext2D, halls: readonly Hall[], look: MapLook, floorIndex: number): void
{
    for (const h of halls)
    {
        const rand = seeded(h.a[0], h.a[1], h.b[0], h.b[1], floorIndex), pen = new Pen(c, look.wall, rand), dx = h.b[0] - h.a[0], dy = h.b[1] - h.a[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, off = (rand() - 0.5) * 8;
        for (let d = 3; d < len - 3; d += 7) { const t = d / len, b = Math.sin(t * Math.PI) * off, x = h.a[0] + dx * t - uy * b, y = h.a[1] + dy * t + ux * b; pen.line([[x - ux * 1.9, y - uy * 1.9], [x + ux * 1.9, y + uy * 1.9]], 2.4, h.open ? 1 - t : 0.95, 0, false); }
    }
}

/** 部屋の上に重ねる、押せる・自分がいる・ボスの合図（部屋と同じ形の線）。光のぼかしは重いので、太さの違う線を重ねて光に見せる */
export function roomRing(s: Spot, box: { x: number; y: number; size: number }, kind: "near" | "cur" | "boss" | ""): string
{
    if (!kind) return "";
    const d = closedPath(s.pts), color = kind === "boss" ? SKIN.atk : SKIN.gold;
    const halo = kind === "cur" ? "" : '<g class="halo">' + [[14, 0.12], [9, 0.20], [5.5, 0.45]].map(([w, a]) => '<path d="' + d + '" stroke="' + color + '" stroke-width="' + w + '" opacity="' + a + '"/>').join("") + "</g>";
    const fill = kind === "cur" ? SKIN.goldBg2 : kind === "boss" ? SKIN.atkBg : "none";
    return '<svg class="ring" viewBox="' + [box.x, box.y, box.size, box.size].join(" ") + '" fill="none" stroke-linejoin="round">' + halo + '<path d="' + d + '" fill="' + fill + '" stroke="' + color + '" stroke-width="2.2"/></svg>';
}

/** 人の駒（色は人ごと）。(x, y) は足もと */
export const pawn = (color: string, x: number, y: number): string =>
    '<svg class="pawn" style="left:' + (x - 9).toFixed(1) + "px;top:" + (y - 23).toFixed(1) + 'px" width="18" height="25" viewBox="-9 -23 18 25">' + pawnPath(color) + "</svg>";
/** 駒の形。凡例でも同じ絵を使う */
export const pawnPath = (color: string): string =>
    '<ellipse cx="0" cy="0" rx="7.5" ry="2" fill="' + SKIN.dark + '" opacity=".6"/><path d="M.4-21.6C3.6-21.8 5.7-19.2 5.2-16.4 4.9-14.6 3.8-13.4 2.9-12.7L7-1.6Q3.6.7-.4.5-4.2.6-7.2-1.2L-2.8-12.6C-4.3-13.6-5.3-15.3-5-17.2-4.6-19.8-2.4-21.5.4-21.6Z" fill="' + color + '" stroke="' + SKIN.dark + '" stroke-width="1.7" stroke-linejoin="round"/><path d="M-1.9-10.6L-3.6-3.4" stroke="' + SKIN.onColor + '" stroke-width="1.3" stroke-linecap="round" opacity=".7" fill="none"/>';
