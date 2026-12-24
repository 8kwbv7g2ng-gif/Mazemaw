// 報酬画面の案・その2：手に入れた物を1つずつ押して受け取り、カードは大きく開いて選ぶ流れ（見本だけ。ゲームには入れていない）。
// 流れだけを借りて、入れ物の形・絵・並びは、このゲームの物にする（「似せない」の決まりのため）。描く道具は reward.ts のものを使う。
import { Pen } from "../../../../src/client/mappen";
import { Pt, Rand, seeded } from "../../../../src/client/mapshape";
import { newCanvas } from "../../../../src/client/mapsheet";
import { MAP, SKIN } from "../../../../src/client/skin";
import { BONE, Ctx, Loot, amulet, arc, beams, coin, coinText, fade, glow, head, lin, load, mix, poly, rad, smooth, solid, streaks, swipe, text, tooth } from "./reward";

const W = 800, H = 450, ROCK = mix(SKIN.stone, SKIN.tile, 0.45), C = "text-align:center;", G = "color:var(--gold);";
/** 1行の場所。icon は絵の中心、x は文字の左 */
interface Row { x: number; y: number; w: number; h: number; icon: Pt; tx: number }

/** 角ばった形の辺を、細かい点で埋める（ペンは点の間をなめらかにつなぐので、角だけだと辺がふくらむ） */
const dense = (q: readonly Pt[]): Pt[] => q.flatMap((a, i) => { const b = q[(i + 1) % q.length] as Pt, n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n] as const); });

/** 戦った場所を暗くして、左に主人公を残す */
function scene(c: Ctx, bg: HTMLImageElement, hero: HTMLImageElement | null, dim: number): void
{
    c.drawImage(bg, 0, 0, W, H);
    c.fillStyle = lin(c, 0, 0, 0, H, [0, fade(SKIN.paper, 0.85)], [0.16, fade(SKIN.paper, 0.5)], [0.6, fade(SKIN.paper, 0.15)], [0.92, fade(SKIN.paper, 0.85)], [1, SKIN.paper]); c.fillRect(0, 0, W, H);
    if (hero)
    {
        c.save(); c.translate(104, 392); c.scale(1, 0.18); c.fillStyle = rad(c, 0, 0, 6, 84, [0, fade(SKIN.dark, 0.85)], [1, fade(SKIN.dark, 0)]); c.fillRect(-90, -90, 180, 180); c.restore();
        c.save(); c.filter = "brightness(.86) saturate(.9)"; c.drawImage(hero, 16, 142, 176, 257); c.restore();
    }
    c.fillStyle = fade(SKIN.dark, dim); c.fillRect(0, 0, W, H);
}
/** 扇に開いた3枚のカード（中身はまだ見えない。裏は、うずまきの迷路） */
function fan(c: Ctx, r: Rand, x: number, y: number, s: number): void
{
    for (const [a, dx, col] of [[-0.32, -13, SKIN.def], [0.04, 0, SKIN.mix], [0.38, 13, SKIN.atk]] as const)
    {
        c.save(); c.translate(x + dx * s, y + Math.abs(dx) * 0.14 * s); c.rotate(a); c.scale(s, s);
        const q: Pt[] = [[-11, -16], [11, -16], [11, 16], [-11, 16]], pen = new Pen(c, SKIN.dark, r);
        c.fillStyle = fade(SKIN.dark, 0.5); c.fillRect(-9, -13, 23, 32); c.fillStyle = mix(SKIN.tile, SKIN.dark, 0.2); c.fill(poly(q)); pen.outline(q, 4.4, 1, 0); pen.ink = col; pen.outline(q, 2.4, 1, 0);
        pen.ink = SKIN.ink; pen.line(([[-6, 7], [6, 7], [6, -7], [-6, -7], [-6, 2], [2, 2], [2, -2]] as Pt[]).flatMap(p => [p, p]), 1.3, 0.85, 0, false); c.restore();
    }
}
const pile = (c: Ctx, r: Rand, x: number, y: number, s: number): void => { for (const [dx, dy] of [[-12, 6], [12, 7], [0, 10], [-5, -2], [8, -1]] as const) coin(c, r, x + dx * s, y + dy * s, 10 * s, 0.55, (r() - 0.5) * 0.5); };
/** 3行の絵。レリックの行だけ、光る */
function icons(c: Ctx, r: Rand, rows: readonly Row[], s = 1): void
{
    const [a, b, d] = rows as [Row, Row, Row];
    pile(c, r, a.icon[0], a.icon[1], s);
    glow(c, b.icon[0], b.icon[1], 58 * s, SKIN.gold, 0.6); beams(c, r, b.icon[0], b.icon[1] + 2, 22 * s, 34 * s, 14, SKIN.gold, 0.6); amulet(c, r, b.icon[0], b.icon[1] + 5 * s, 0.56 * s, []);
    fan(c, r, d.icon[0], d.icon[1], s);
}
/** 3行の文字。押せる場所は、行の全体 */
function words(l: Loot, rows: readonly Row[], o: { sub?: string; main?: string } = {}): string
{
    const [a, b, d] = rows as [Row, Row, Row], m = o.main ?? "", s = o.sub ?? "";
    return head(a.tx, a.y + a.h / 2 - 17, 200, 17, coinText(l), m) + head(b.tx, b.y + b.h / 2 - 23, 220, 17, l.relic + ' <span style="font-size:12px;border:1px solid var(--gold);border-radius:4px;padding:0 5px">レア</span>', G) + text(b.tx, b.y + b.h / 2 + 2, 220, 12, l.text, s || m) +
        head(d.tx, d.y + d.h / 2 - 12, 220, 17, "カードを1枚えらぶ", m);
}
const go = (x: number, y: number, label = "先へ進む"): string => '<button class="btn go" style="left:' + x + "px;top:" + y + 'px;width:132px;height:52px;font-size:18px;z-index:3">' + label + "</button>";
const rowsAt = (x: number, y: number, w: number, h: number, gap: number, ix = 38, tx = 78): Row[] => [0, 1, 2].map(i => ({ x, y: y + i * (h + gap), w, h, icon: [x + ix, y + i * (h + gap) + h / 2] as const, tx: x + tx }));

/** A. 石の口：床から持ち上がった石の口が、奥の棚に物をのせて差し出す */
function stoneMouth(c: Ctx, l: Loot): string
{
    const r = seeded(6, 61), cx = 400, L = 246, R = 554, T = 132, B = 392, rows = rowsAt(272, 162, 256, 62, 8);
    c.fillStyle = fade(SKIN.dark, 0.5); c.beginPath(); c.ellipse(cx, 398, 200, 16, 0, 0, 7); c.fill();
    const outer: Pt[] = [[L - 24, 404], [L - 28, 250], [L - 18, 128], [L + 30, 84], [cx, 66], [R - 30, 84], [R + 18, 128], [R + 28, 250], [R + 24, 404]];
    solid(c, r, outer, lin(c, 0, 66, 0, 404, [0, mix(ROCK, SKIN.ink, 0.14)], [1, mix(ROCK, SKIN.dark, 0.5)]), ROCK, { n: 1300, edge: 3.2, hatch: 0 });
    const inner = smooth([[L + 6, B], [L + 2, 260], [L + 8, T + 16], [cx, T - 4], [R - 8, T + 16], [R - 2, 260], [R - 6, B], [cx, B + 3], [L + 6, B]], 3), pen = new Pen(c, SKIN.dark, r), p = poly(inner);
    c.fillStyle = lin(c, 0, T, 0, B, [0, SKIN.dark], [1, mix(SKIN.dark, SKIN.fire, 0.14)]); c.fill(p); c.save(); c.clip(p); glow(c, cx, B, 230, SKIN.fire, 0.3); c.restore(); pen.outline(inner, 3, 1, 0);
    // 石の継ぎ目とこけ
    for (const q of [[[L - 26, 200], [L + 2, 204]], [[L - 28, 290], [L + 2, 284]], [[R + 26, 190], [R - 2, 196]], [[R + 28, 300], [R - 2, 296]], [[L + 26, 88], [L + 34, 134]], [[R - 26, 88], [R - 34, 134]]] as Pt[][]) { pen.ink = SKIN.dark; pen.line(q, 2.4, 0.9, 0.1, false); }
    streaks(c, r, null, [L - 24, 340, 26, 58], 60, [SKIN.enemy, mix(SKIN.enemy, SKIN.dark, 0.4)], 0.2, 8, 0.5); streaks(c, r, null, [R, 210, 24, 50], 46, [SKIN.enemy, mix(SKIN.enemy, SKIN.dark, 0.4)], 0.2, 8, 0.5);
    for (const q of rows) solid(c, r, dense([[q.x + 6, q.y], [q.x + q.w * 0.6, q.y + 2], [q.x + q.w - 5, q.y], [q.x + q.w, q.y + 7], [q.x + q.w - 2, q.y + q.h - 6], [q.x + q.w - 8, q.y + q.h], [q.x + q.w * 0.4, q.y + q.h - 2], [q.x + 5, q.y + q.h], [q.x, q.y + q.h - 8], [q.x + 2, q.y + 6]]), lin(c, 0, q.y, 0, q.y + q.h, [0, mix(ROCK, SKIN.ink, 0.06)], [1, mix(ROCK, SKIN.dark, 0.42)]), mix(ROCK, SKIN.dark, 0.15), { n: 150, edge: 2.4, smooth: false, hatch: 0 });
    const b = rows[1] as Row; pen.ink = SKIN.gold; pen.outline(dense([[b.x + 6, b.y + 6], [b.x + b.w - 6, b.y + 6], [b.x + b.w - 6, b.y + b.h - 6], [b.x + 6, b.y + b.h - 6]]), 1.8, 0.95, 0.06);
    icons(c, r, rows);
    for (let i = 0; i < 9; i++) { const x = L + 22 + i * 33, d = Math.abs(x - cx) / 154; tooth(c, r, x, T - 2 + d * d * 16, 25, 17 + d * 20, 0); }
    for (let i = 0; i < 8; i++) { const x = L + 28 + i * 36; if (i > 0 && i < 7) continue; tooth(c, r, x - (i ? -4 : 4), B + 2, 26, -34, 0); }
    return head(250, 88, 300, 26, "戦いに勝った！", C + G) + words(l, rows) + go(632, 322);
}
/** B. 地図のきれはし：紙に書いた「見つけた物」の書きつけ。受け取ると、線で消す */
function mapScrap(c: Ctx, l: Loot): string
{
    const r = seeded(7, 62), rows = rowsAt(256, 146, 300, 68, 6, 44, 88), pen = new Pen(c, MAP.line, r), rim: Pt[] = [], cs: Pt[] = [[236, 72], [566, 68], [572, 398], [232, 402]];
    cs.forEach((p, i) => { const q = cs[(i + 1) % 4] as Pt; for (let k = 0; k < 30; k++) rim.push([p[0] + (q[0] - p[0]) * k / 30 + (r() - 0.5) * 4, p[1] + (q[1] - p[1]) * k / 30 + (r() - 0.5) * 4]); });
    const path = poly(rim); c.save(); c.shadowColor = SKIN.dark; c.shadowBlur = 26; c.shadowOffsetY = 10; c.fillStyle = MAP.paper[0]; c.fill(path); c.restore();
    c.save(); c.clip(path); c.fillStyle = rad(c, 380, 220, 20, 270, [0, mix(MAP.paper[1], SKIN.dark, 0.22)], [1, mix(MAP.paper[0], MAP.paper[1], 0.2)]); c.fillRect(220, 60, 370, 360);
    streaks(c, r, null, [230, 64, 350, 344], 900, [MAP.paper[0], mix(MAP.paper[1], SKIN.ink, 0.12), mix(MAP.paper[0], SKIN.dark, 0.3)], 0.1, 16, 0.18);
    for (const g of [[[236, 236], [400, 232], [572, 238]], [[402, 66], [398, 230], [404, 404]]] as Pt[][]) { pen.ink = SKIN.dark; pen.line(g, 3, 0.35, 0); pen.ink = MAP.line; pen.line(g.map(([x, y]) => [x + 2, y + 2] as const), 1, 0.25, 0.2); } c.restore();
    pen.ink = MAP.frame; pen.outline(rim, 1.3, 0.8, 0.05); const fr: Pt[] = [[246, 82], [557, 79], [562, 389], [243, 392]]; pen.line([...fr, fr[0] as Pt].flatMap(p => [p, p]), 1.2, 0.55, 0.25, false);
    pen.ink = SKIN.gold; pen.line([[290, 130], [400, 126], [512, 129]], 3, 0.9, 0.1);
    for (const y of [217, 291]) { pen.ink = MAP.line; pen.line([[258, y], [400, y + 2], [548, y - 1]], 1.2, 0.6, 0.3); }
    icons(c, r, rows);
    for (const q of rows) { const x = 530, y = q.y + q.h / 2; pen.ink = MAP.line; pen.outline([[x - 9, y - 9], [x + 9, y - 10], [x + 10, y + 9], [x - 10, y + 9]], 1.8, 1, 0.04); }     // 受け取ったら、しるしを付ける四角
    pen.ink = SKIN.atk; const b = rows[1] as Row; pen.line(arc(b.icon[0], b.icon[1] + 1, 33, 31, -20, 345, 24), 2.6, 0.95, 0.04);
    const tp = (x: number, y: number, a: number): string => '<div class="abs" style="left:' + (x - 32) + "px;top:" + (y - 10) + "px;width:64px;height:20px;transform:rotate(" + a + "deg);z-index:4;background:" + mix(MAP.frame, SKIN.paper, 0.18) + ';opacity:.9"></div>', ln = "color:" + MAP.line + ";";
    return head(250, 88, 300, 26, "戦いに勝った！", C + ln) + words(l, rows, { main: ln }) + tp(300, 72, -6) + tp(506, 70, 5) + go(632, 322);
}
/** C. 旗：壁に掛けた布。すそが牙の形で、物が1つずつ縫いとめてある */
function banner(c: Ctx, l: Loot): string
{
    const r = seeded(8, 63), rows = rowsAt(270, 146, 262, 62, 9), K = mix(SKIN.tileMystery, SKIN.boss, 0.3), pen = new Pen(c, SKIN.dark, r);
    const hem: Pt[] = Array.from({ length: 13 }, (_, i) => [566 - i * 27.7, i % 2 ? 404 : 374] as Pt), cloth: Pt[] = [[234, 82], [566, 82], [570, 230], ...hem, [230, 230]];
    c.save(); c.shadowColor = SKIN.dark; c.shadowBlur = 24; c.shadowOffsetY = 10; c.fillStyle = K; c.fill(poly(cloth)); c.restore();
    const cp = solid(c, r, dense(cloth), lin(c, 230, 0, 570, 0, [0, mix(K, SKIN.dark, 0.3)], [0.2, mix(K, SKIN.ink, 0.08)], [0.5, K], [0.8, mix(K, SKIN.ink, 0.06)], [1, mix(K, SKIN.dark, 0.35)]), K, { n: 1500, ang: 1.5, edge: 2.8, smooth: false, hatch: 0 });
    c.save(); c.clip(cp); for (const x of [262, 330, 470, 540]) { pen.ink = SKIN.dark; pen.line([[x, 80], [x + 4, 240], [x - 2, 410]], 7, 0.12, 0); } c.restore();
    pen.ink = SKIN.gold; pen.line(hem.map(([x, y]) => [x, y - 9] as const).flatMap(p => [p, p]), 2.2, 0.85, 0.05, false); pen.line([[243, 90], [240, 230], [243, 360]], 2.2, 0.85, 0.05); pen.line([[557, 90], [560, 230], [557, 360]], 2.2, 0.85, 0.05);
    const rod: Pt[] = [[214, 70], [400, 68], [586, 70], [586, 83], [400, 82], [214, 83]]; solid(c, r, dense(rod), lin(c, 0, 68, 0, 84, [0, SKIN.woodLight], [1, mix(SKIN.wood, SKIN.dark, 0.3)]), SKIN.wood, { n: 90, ang: 0, edge: 2.4, smooth: false, hatch: 0 });
    for (const x of [252, 326, 400, 474, 548]) { pen.ink = SKIN.dark; pen.outline(arc(x, 77, 8, 12, 0, 345, 12), 6, 1, 0); pen.ink = SKIN.gold; pen.outline(arc(x, 77, 8, 12, 0, 345, 12), 2.8, 1, 0); }
    for (const [i, q] of rows.entries())
    {
        const t = mix(i === 1 ? SKIN.goldBg2 : K, SKIN.dark, i === 1 ? 0 : 0.45), e: Pt[] = [[q.x + 2, q.y], [q.x + q.w, q.y + 2], [q.x + q.w - 2, q.y + q.h], [q.x, q.y + q.h - 2]];
        solid(c, r, dense(e), t, t, { n: 160, ang: 0, edge: 1.8, smooth: false, hatch: 0 }); pen.ink = i === 1 ? SKIN.gold : mix(K, SKIN.ink, 0.6);
        for (let x = q.x + 8; x < q.x + q.w - 8; x += 11) for (const y of [q.y + 5, q.y + q.h - 5]) pen.line([[x, y], [x + 6, y]], 1.6, 0.9, 0, false); for (let y = q.y + 9; y < q.y + q.h - 8; y += 10) for (const x of [q.x + 5, q.x + q.w - 5]) pen.line([[x, y], [x, y + 5]], 1.6, 0.9, 0, false);
    }
    icons(c, r, rows);
    return head(250, 100, 300, 26, "戦いに勝った！", C + G) + words(l, rows) + go(632, 322);
}
/** D. あばら骨：たおれた獣のあばらが、左右から物を抱えている */
function ribs(c: Ctx, l: Loot): string
{
    const r = seeded(9, 64), rows = rowsAt(272, 148, 256, 64, 12), pen = new Pen(c, SKIN.dark, r);
    glow(c, 400, 260, 260, SKIN.enemy, 0.22); const back = smooth([[262, 100], [400, 92], [538, 100], [556, 250], [532, 396], [400, 402], [268, 396], [244, 250], [262, 100]], 4); c.fillStyle = fade(SKIN.dark, 0.72); c.fill(poly(back));
    const bone = (q: readonly Pt[], w: number): void =>
    {
        const m = smooth(q, 5), a: Pt[] = [], b: Pt[] = [];
        m.forEach((p, i) => { const s = m[Math.max(0, i - 1)] as Pt, e = m[Math.min(m.length - 1, i + 1)] as Pt, k = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1, t = w * (1 - 0.8 * i / m.length) / 2; a.push([p[0] - (e[1] - s[1]) / k * t, p[1] + (e[0] - s[0]) / k * t]); b.push([p[0] + (e[1] - s[1]) / k * t, p[1] - (e[0] - s[0]) / k * t]); });
        solid(c, r, [...a, ...b.reverse()], lin(c, 0, (q[0] as Pt)[1] - 30, 0, (q[0] as Pt)[1] + 40, [0, BONE], [1, mix(BONE, SKIN.wood, 0.5)]), BONE, { n: 70, edge: 2.4, hatch: 0.4, smooth: false });
    };
    for (const q of rows) { const t = mix(SKIN.tile, SKIN.dark, 0.25); solid(c, r, dense([[q.x, q.y + 3], [q.x + q.w, q.y], [q.x + q.w - 2, q.y + q.h], [q.x + 3, q.y + q.h - 2]]), t, t, { n: 130, ang: 0, edge: 2, smooth: false, hatch: 0 }); }
    icons(c, r, rows);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = 138 + i * 76, X = (d: number): number => 400 + s * d; bone([[X(170), y - 34], [X(200), y - 26], [X(206), y - 6], [X(178), y + 9], [X(130), y + 7], [X(78 - (i % 2) * 16), y - 3]], 30); }
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const y = 92 + i * 30.5, x = 400 + s * (178 + Math.sin(i / 10 * Math.PI) * 10); solid(c, r, [[x - 15, y - 11], [x, y - 14], [x + 15, y - 11], [x + 11, y], [x + 16, y + 11], [x, y + 14], [x - 16, y + 11], [x - 11, y]], rad(c, x - 5, y - 5, 2, 24, [0, BONE], [1, mix(BONE, SKIN.wood, 0.5)]), BONE, { n: 34, edge: 2.4, hatch: 0.5 }); }
    swipe(c, r, 276, 524, 98, 40, 0.8);
    return head(250, 78, 300, 26, "戦いに勝った！", C + G) + words(l, rows) + go(632, 322);
}
/** E. 床に落ちた物：入れ物を作らず、倒した場所に横へ並ぶ。物そのものを押してひろう */
function onFloor(c: Ctx, l: Loot): string
{
    const r = seeded(10, 65), at: Pt[] = [[286, 296], [442, 262], [600, 290]];
    for (const [i, [x]] of at.entries()) { c.save(); c.translate(x, 336); c.scale(1, 0.22); c.fillStyle = rad(c, 0, 0, 10, 78, [0, fade(SKIN.dark, 0.9)], [1, fade(SKIN.dark, 0)]); c.fillRect(-90, -90, 180, 180); c.restore(); glow(c, x, 300, i === 1 ? 130 : 88, SKIN.gold, i === 1 ? 0.6 : 0.34); }
    for (const [dx, dy, s] of [[-34, 20, 14], [34, 22, 14], [-12, 14, 14], [14, 12, 14], [-22, 30, 15], [4, 32, 16], [28, 36, 13], [-4, 2, 14], [-46, 34, 11], [52, 36, 11]] as const) coin(c, r, 286 + dx, 296 + dy, s, 0.45, (r() - 0.5) * 0.4);
    beams(c, r, 442, 262, 46, 78, 18, SKIN.gold, 0.65); amulet(c, r, 442, 262, 1.1, [smooth([[414, 190], [420, 208], [436, 217]]), smooth([[470, 190], [464, 208], [448, 217]])]); fan(c, r, 600, 290, 2.1);
    swipe(c, r, 262, 538, 100, 46); swipe(c, r, 206, 366, 368, 40, 0.7); swipe(c, r, 344, 540, 372, 50, 0.7); swipe(c, r, 516, 684, 368, 40, 0.7);
    return head(200, 78, 400, 30, "戦いに勝った！", C + G) + head(206, 352, 160, 17, coinText(l), C) + head(342, 348, 200, 17, l.relic + ' <span style="font-size:12px;border:1px solid var(--gold);border-radius:4px;padding:0 5px">レア</span>', C + G) + text(342, 372, 200, 12, l.text, C) + head(500, 356, 200, 17, "カードを1枚えらぶ", C) + go(656, 150);
}
/** カードを開いた画面。どの入れ物でも同じ */
function open(stage: HTMLElement, c: Ctx): string
{
    const r = seeded(11, 66); swipe(c, r, 240, 560, 98, 46);
    [214, 400, 586].forEach((x, i) =>
    {
        glow(c, x, 246, 170, SKIN.gold, 0.22); const e = stage.querySelectorAll<HTMLElement>(".card")[i] as HTMLElement;
        e.style.cssText += ";left:" + (x - 52) + "px;top:172px;z-index:3;transform-origin:50% 50%;transform:scale(1.42);display:block;box-shadow:0 8px 14px " + SKIN.dark;
    });
    return head(200, 80, 400, 24, "カードを1枚えらぼう", C + G) + '<button class="btn" style="left:330px;top:356px;width:140px;height:44px;font-size:16px;z-index:3">もらわない</button>';
}

async function paintList(n: number, l: Loot): Promise<void>
{
    const stage = document.getElementById("stage") as HTMLElement, [cv, c] = newCanvas(W, H, 2), bg = await load("/art/bg_floor1_lit.webp"), hero = await load("/art/noa.webp");
    for (const e of [...stage.children]) if (!e.matches(".pl,.card,.bar,[data-act=inv]")) e.remove();
    stage.querySelectorAll<HTMLElement>(".card").forEach(e => { e.style.display = "none"; });
    scene(c, bg, hero, n === 6 ? 0.62 : n === 5 ? 0.05 : 0.3);
    const html = n === 6 ? open(stage, c) : ([stoneMouth, mapScrap, banner, ribs, onFloor][n - 1] as typeof banner)(c, l);
    cv.style.cssText = "position:absolute;left:0;top:0;width:800px;height:450px"; stage.prepend(cv); stage.insertAdjacentHTML("beforeend", html);
    (stage.querySelector(".bar") as HTMLElement).textContent = n === 6 ? "選んだカードは、デッキに入る。" : "押すと、1つずつ受け取れる。";
}
(window as unknown as { paintList: typeof paintList }).paintList = paintList;
