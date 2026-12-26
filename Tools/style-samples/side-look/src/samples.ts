// 地図の画面の、左右のバーの見本5つ。本物の画面の後ろに絵を1枚敷き、枠を消して重ねる（ゲームには入っていない）。
// 絵は、地図・石板と同じペンと色で、コードで描く（素材は使わない）。文字と押す場所の位置は、いまのゲームのまま。
import { closedPath, seeded, type Pt, type Rand } from "../../../../src/client/mapshape";
import { Pen } from "../../../../src/client/mappen";
import { newCanvas } from "../../../../src/client/mapsheet";
import { MAP, SKIN, WARES } from "../../../../src/client/skin";

interface Box { x: number; y: number; w: number; h: number }
type C = CanvasRenderingContext2D;
const TOP = 54, END = 403;                                  // 上の帯の下から、下の帯の上まで
const rgb = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number): string => { const y = rgb(b); return "#" + rgb(a).map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join(""); };
const path = (p: readonly Pt[], dx = 0, dy = 0): Path2D => new Path2D("M" + p.map(([x, y]) => (x + dx) + " " + (y + dy)).join("L") + "Z");

/** ふちがでこぼこの四角 */
function rough({ x, y, w, h }: Box, r: Rand, amp: number, cut = 4, step = 8): Pt[]
{
    const out: Pt[] = [], s = (): number => (r() - 0.5) * 2 * amp;
    const run = (a: Pt, b: Pt): void => { const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let i = 0; i < n; i++) out.push([a[0] + (b[0] - a[0]) * i / n + s(), a[1] + (b[1] - a[1]) * i / n + s()]); };
    run([x + cut, y], [x + w - cut, y]); run([x + w, y + cut], [x + w, y + h - cut]); run([x + w - cut, y + h], [x + cut, y + h]); run([x, y + h - cut], [x, y + cut]);
    return out;
}
/** 形の中だけに、むらとつぶをのせる */
function grain(c: C, p: Path2D, b: Box, r: Rand, dark: string, light: string, a = 1): void
{
    c.save(); c.clip(p);
    for (let i = 0; i < b.w * b.h / 900; i++) { const x = b.x + r() * b.w, y = b.y + r() * b.h, q = 14 + r() * 34, t = r() < 0.55 ? dark : light, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, t + "38"); g.addColorStop(1, t + "00"); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
    for (let i = 0; i < b.w * b.h / 38; i++) { c.fillStyle = r() < 0.65 ? dark : light; c.globalAlpha = a * (0.08 + r() * 0.3); c.beginPath(); c.arc(b.x + r() * b.w, b.y + r() * b.h, 0.3 + r() * 0.8, 0, 7); c.fill(); }
    c.restore();
}
function shadow(c: C, p: Path2D, fill: string | CanvasGradient, blur = 9, dy = 3): void { c.save(); c.shadowColor = SKIN.dark; c.shadowBlur = blur * 2; c.shadowOffsetY = dy * 2; c.fillStyle = fill; c.fill(p); c.restore(); }
/** くぼみ：中を暗くし、上に影、下に光 */
function hollow(c: C, b: Box, r: Rand, fill: string, edge: string): void
{
    const pts = rough(b, r, 0.8, 5), p = path(pts);
    c.strokeStyle = edge; c.lineWidth = 2.4; c.globalAlpha = 0.5; c.stroke(path(pts, 0.5, 1.5)); c.globalAlpha = 1;
    c.globalAlpha = 0.74; c.fillStyle = fill; c.fill(p); c.globalAlpha = 1; grain(c, p, b, r, SKIN.dark, SKIN.stone, 0.35);
    c.save(); c.clip(p); c.shadowColor = SKIN.dark; c.shadowBlur = 16; c.strokeStyle = SKIN.dark; c.lineWidth = 5; c.stroke(path(pts, -1, -1.5)); c.stroke(p); c.restore();
    c.strokeStyle = SKIN.dark; c.lineWidth = 1.8; c.stroke(p);
}
function moss(c: C, x: number, y: number, w: number, h: number, n: number, r: Rand): void
{ for (let i = 0; i < n; i++) { c.fillStyle = mix(SKIN.enemy, SKIN.dark, 0.1 + r() * 0.55); c.globalAlpha = 0.8; c.beginPath(); c.arc(x + (r() + r() - 1) * w, y + (r() + r() - 1) * h, 0.7 + r() * 1.8, 0, 7); c.fill(); } c.globalAlpha = 1; }

interface Lay { left: Box; right: Box; mates: Box[]; key: Box; log: Box }

/** 1 石の門柱：ボタンと同じ石を積んだ柱に、くぼみを彫る */
function stone(c: C, l: Lay, r: Rand): void
{
    const base = mix(SKIN.stone, SKIN.dark, 0.5);
    for (const b of [l.left, l.right])
    {
        const p = path(rough(b, r, 1.2, 5)); shadow(c, p, base);
        c.save(); c.clip(p);
        for (let y = b.y, k = 0; y < b.y + b.h; k++)
        {
            const h = 24 + r() * 10; let x = b.x - (k % 2 ? 26 : 0) - r() * 8;
            while (x < b.x + b.w)
            {
                const w = 38 + r() * 26, q = { x: x + 1, y: y + 1, w: w - 2, h: h - 2 }, pts = rough(q, r, 0.8, 4), t = path(pts), g = c.createLinearGradient(0, y, 0, y + h), tone = mix(base, r() < 0.5 ? SKIN.dark : SKIN.stone, r() * 0.22);
                g.addColorStop(0, mix(tone, SKIN.ink, 0.13)); g.addColorStop(1, mix(tone, SKIN.dark, 0.3));
                c.fillStyle = SKIN.dark; c.fillRect(x, y, w, h); c.fillStyle = g; c.fill(t); grain(c, t, q, r, SKIN.dark, SKIN.ink, 0.7);
                c.strokeStyle = SKIN.ink; c.globalAlpha = 0.22; c.lineWidth = 1; c.stroke(path(pts, 0.4, 1)); c.globalAlpha = 1;
                x += w;
            }
            y += h;
        }
        c.restore();
        c.strokeStyle = SKIN.dark; c.lineWidth = 2; c.stroke(p);
    }
    for (const b of [...l.mates, l.key, l.log]) hollow(c, b, r, mix(SKIN.dark, SKIN.panel, 0.45), SKIN.ink);
    for (const b of [l.left, l.right]) { moss(c, b.x + 8, b.y + b.h - 3, 34, 9, 150, r); moss(c, b.x + b.w - 6, b.y + 4, 22, 9, 90, r); moss(c, b.x + b.w - 4, b.y + b.h * 0.62, 6, 26, 60, r); }
}

/** 骨1本：太さが変わる帯。pts は中心の線、w は太さ */
function bone(c: C, pts: Pt[], w: (t: number) => number, r: Rand): void
{
    const p = Pen.smooth(pts, 2.5), n = p.length - 1, up: Pt[] = [], dn: Pt[] = [];
    p.forEach(([x, y], i) => { const a = p[Math.max(0, i - 1)]!, b = p[Math.min(n, i + 1)]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, k = w(i / n) / 2 * (0.94 + r() * 0.12); up.push([x + nx * k, y + ny * k]); dn.push([x - nx * k, y - ny * k]); });
    const pts2 = [...up, ...dn.reverse()], shape = path(pts2), light = mix(SKIN.ink, WARES.leatherDark, 0.12);
    shadow(c, shape, mix(light, WARES.leatherDark, 0.12), 5, 2);
    c.save(); c.clip(shape); c.strokeStyle = WARES.leatherDark; c.globalAlpha = 0.55; c.lineWidth = 3; c.stroke(path(pts2, -0.3, -1.6)); c.globalAlpha = 1;
    const pen = new Pen(c, WARES.leatherDark, r); for (let i = 3; i < n; i += 3) if (r() < 0.6) { const [x, y] = p[i]!; pen.flick([x - 3, y + 1], [x + 3, y + 1.6], 0.6, 0.5); }
    c.restore();
    c.strokeStyle = SKIN.dark; c.lineWidth = 1.7; c.stroke(shape);
}
/** 2 あばら骨：背骨とあばらが、左右から中身を抱える */
function ribs(c: C, l: Lay, r: Rand): void
{
    for (const [b, s] of [[l.left, 1], [l.right, -1]] as const)
    {
        const p = path(rough(b, r, 1.6, 10)), g = c.createLinearGradient(b.x, 0, b.x + b.w, 0), a = mix(SKIN.dark, SKIN.boss, 0.38), z = mix(SKIN.dark, SKIN.boss, 0.12);
        g.addColorStop(0, s > 0 ? a : z); g.addColorStop(1, s > 0 ? z : a); shadow(c, p, g); grain(c, p, b, r, SKIN.dark, SKIN.boss, 0.7);
        const out = s > 0 ? b.x + 3 : b.x + b.w - 3, inn = s > 0 ? b.x + b.w : b.x, rib = (y: number, big: number): void => bone(c, [[out, y - 1], [out + s * 30, y - 3], [out + s * 88, y - 2], [inn - s * 5, y + 3], [inn + s * 4, y + 15 * big]], t => 8 * big * (1 - t * 0.62), r);
        const pen = new Pen(c, SKIN.boss, r);
        for (let i = 0; i < 7; i++) { const y = b.y + r() * b.h; pen.line([[out, y], [out + s * 30, y + (r() - 0.5) * 30], [out + s * (60 + r() * 60), y + (r() - 0.5) * 70]], 1.1, 0.4, 0); }
        const at = s > 0 ? [b.y + 2, ...l.mates.map(m => m.y + m.h + 3)] : [b.y + 2, b.y + 292];
        at.forEach((y, i) => rib(y, i ? 0.95 : 1.1)); rib(b.y + b.h - 9, 1.1);
        for (let y = b.y + 6; y < b.y + b.h - 6; y += 17) { const q = path(rough({ x: out - 8, y, w: 15, h: 14 }, r, 0.7, 2.5, 4)); shadow(c, q, mix(SKIN.ink, WARES.leatherDark, 0.2), 3, 1); c.strokeStyle = SKIN.dark; c.lineWidth = 1.5; c.stroke(q); }
    }
}

/** 3 地図をくわえる口：歯ぐきと牙が、左右から地図をかむ */
function maw(c: C, l: Lay, r: Rand): void
{
    for (const [b, s] of [[l.left, 1], [l.right, -1]] as const)
    {
        const edge = s > 0 ? b.x + b.w - 1 : b.x + 1, gum = mix(SKIN.boss, SKIN.dark, 0.3);
        for (let y = b.y + 14, k = 0; y < b.y + b.h - 30; k++)
        {
            const h = 17 + r() * 8, len = (k % 3 === 1 ? 21 : 14) + r() * 3, m = y + h / 2 + (r() - 0.5) * 4, q: Pt[] = Pen.smooth([[edge - s * 6, y], [edge + s * len * 0.45, y + h * 0.16], [edge + s * len, m], [edge + s * len * 0.4, y + h * 0.86], [edge - s * 6, y + h]], 2), t = path(q);
            const g = c.createLinearGradient(edge, 0, edge + s * len, 0); g.addColorStop(0, mix(SKIN.ink, WARES.bronze, 0.55)); g.addColorStop(0.5, SKIN.ink); shadow(c, t, g, 5, 2);
            c.save(); c.clip(t); new Pen(c, WARES.leatherDark, r).hatch(q, 0.25, 2.6, 0.7, 0.55, [0, 1]); c.restore(); c.strokeStyle = SKIN.dark; c.lineWidth = 1.6; c.stroke(t);
            y += h + 1;
        }
        const pts = rough(b, r, 2.6, 12, 11), sm = new Path2D(closedPath(pts)), g = c.createLinearGradient(b.x, 0, b.x + b.w, 0);
        g.addColorStop(s > 0 ? 0 : 1, mix(gum, SKIN.dark, 0.55)); g.addColorStop(s > 0 ? 1 : 0, gum); shadow(c, sm, g, 7, 2); grain(c, sm, b, r, SKIN.dark, SKIN.atk, 0.8);
        c.save(); c.clip(sm); c.globalAlpha = 0.5; c.strokeStyle = SKIN.hurt; c.lineWidth = 1.4; c.stroke(new Path2D(closedPath(pts.map(([x, y]) => [x + 1.6, y + 2.4] as const)))); c.restore();
        c.strokeStyle = SKIN.dark; c.lineWidth = 2; c.stroke(sm);
    }
    for (const b of [...l.mates, l.key, l.log])
    {
        const pts = rough({ x: b.x + 1, y: b.y + 1, w: b.w - 4, h: b.h - 2 }, r, 1.6, 8, 12), p = new Path2D(closedPath(pts));
        c.fillStyle = mix(SKIN.dark, SKIN.boss, 0.12); c.fill(p); c.save(); c.clip(p); c.shadowColor = SKIN.dark; c.shadowBlur = 18; c.strokeStyle = SKIN.dark; c.lineWidth = 5; c.stroke(p); c.restore();
        c.strokeStyle = SKIN.dark; c.lineWidth = 1.6; c.stroke(p);
    }
}

/** 明るい紙きれ。破れたふち・しみ・影つき */
function scrap(c: C, b: Box, r: Rand, turn: number): void
{
    c.save(); c.translate(b.x + b.w / 2, b.y + b.h / 2); c.rotate(turn); c.translate(-b.x - b.w / 2, -b.y - b.h / 2);
    const pts = rough(b, r, 1.5, 3, 4), p = path(pts), col = mix(MAP.frame, MAP.paper[1], 0.12);
    shadow(c, p, col, 8, 3); grain(c, p, b, r, MAP.paper[1], SKIN.ink, 0.9);
    c.save(); c.clip(p); c.strokeStyle = MAP.paper[1]; c.globalAlpha = 0.5; c.lineWidth = 7; c.stroke(p); c.globalAlpha = 0.3; c.strokeStyle = MAP.paper[0]; c.lineWidth = 1; c.beginPath(); c.moveTo(b.x, b.y + b.h * 0.52); c.lineTo(b.x + b.w, b.y + b.h * 0.5); c.stroke();
    const pen = new Pen(c, MAP.paper[0], r); for (let i = 0; i < b.h / 4; i++) { const x = b.x + r() * b.w, y = b.y + r() * b.h; pen.flick([x, y], [x + 5 + r() * 9, y + (r() - 0.5) * 2], 0.5, 0.16); }
    c.restore(); c.strokeStyle = SKIN.ink; c.globalAlpha = 0.6; c.lineWidth = 0.9; c.stroke(path(pts, 0, -0.5)); c.restore();
}
function pin(c: C, x: number, y: number, color: string): void
{ const g = c.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, 5); g.addColorStop(0, mix(color, SKIN.text, 0.6)); g.addColorStop(1, mix(color, SKIN.dark, 0.25)); c.save(); c.shadowColor = SKIN.dark; c.shadowBlur = 6; c.shadowOffsetY = 4; c.fillStyle = g; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.restore(); c.strokeStyle = SKIN.dark; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 4, 0, 7); c.stroke(); }
/** 4 冒険の書きつけ：古い紙きれを、びょうで留める */
function notes(c: C, l: Lay, r: Rand): void
{
    l.mates.forEach((b, i) => { scrap(c, b, r, i % 2 ? 0.008 : -0.01); pin(c, b.x + b.w - 7, b.y + 5, SKIN.allies[i + 1] ?? SKIN.atk); });
    scrap(c, l.key, r, 0.004); pin(c, l.key.x + l.key.w / 2, l.key.y + 4, SKIN.atk);
    scrap(c, { ...l.log, x: l.log.x + 1, w: l.log.w - 1 }, r, 0.012); scrap(c, l.log, r, -0.004); pin(c, l.log.x + l.log.w / 2, l.log.y + 4, SKIN.atk);
}

/** 5 旅のかばん：ぬい目と金具のある革に、中身をはさむ */
function bag(c: C, l: Lay, r: Rand): void
{
    const patch = (b: Box, col: string, cut: number, blur: number): void =>
    {
        const pts = rough(b, r, 0.7, cut), p = path(pts), g = c.createLinearGradient(0, b.y, 0, b.y + b.h);
        g.addColorStop(0, mix(col, SKIN.ink, 0.1)); g.addColorStop(1, mix(col, SKIN.dark, 0.25)); shadow(c, p, g, blur); grain(c, p, b, r, SKIN.dark, WARES.wood, 0.75);
        c.strokeStyle = SKIN.dark; c.lineWidth = 2; c.stroke(p);
        const s = path(rough({ x: b.x + 4, y: b.y + 4, w: b.w - 8, h: b.h - 8 }, r, 0.2, cut)); c.setLineDash([5, 3.5]); c.strokeStyle = SKIN.dark; c.lineWidth = 2.4; c.globalAlpha = 0.7; c.stroke(s); c.strokeStyle = MAP.frame; c.lineWidth = 1.2; c.globalAlpha = 0.9; c.stroke(s); c.setLineDash([]); c.globalAlpha = 1;
    };
    for (const b of [l.left, l.right])
    {
        patch(b, WARES.leatherDark, 9, 9);
    }
    for (const b of [...l.mates, l.key, l.log]) { const q = path(rough(b, r, 0.6, 6)); shadow(c, q, mix(WARES.leatherDark, SKIN.dark, 0.58), 4, 1); grain(c, q, b, r, SKIN.dark, WARES.wood, 0.4); c.strokeStyle = mix(WARES.wood, SKIN.dark, 0.1); c.lineWidth = 1.6; c.stroke(q); }
    for (const b of [l.left, l.right]) for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const)
    {
        const X = b.x + x * b.w, Y = b.y + y * b.h, sx = x ? -1 : 1, sy = y ? -1 : 1, q: Pt[] = [[X - sx, Y - sy], [X + sx * 19, Y - sy], [X + sx * 13, Y + sy * 6], [X + sx * 6, Y + sy * 13], [X - sx, Y + sy * 19]], p = path(q);
        shadow(c, p, WARES.bronze, 4, 1); grain(c, p, { x: X - 20, y: Y - 20, w: 40, h: 40 }, r, SKIN.dark, WARES.light, 0.9); c.strokeStyle = SKIN.dark; c.lineWidth = 1.4; c.stroke(p); pin(c, X + sx * 5, Y + sy * 5, WARES.bronze);
    }
}

const PAPER_CSS = `.panel.key,.panel.sidelog,.pl.mate,.pl.mate b,.panel.key div,.panel.sidelog div{color:var(--dark)!important}
.panel.key h4,.panel.sidelog h4{color:color-mix(in srgb,var(--atk) 45%,var(--dark))!important}.pl.mate small{color:color-mix(in srgb,var(--wood) 45%,var(--dark))!important}
.pl.mate .hp span{color:var(--text)}`;
const LOOKS: readonly [(c: C, l: Lay, r: Rand) => void, string][] = [[stone, ""], [ribs, ""], [maw, ""], [notes, PAPER_CSS], [bag, ""]];
/** 見本用の出来事の文（いまのゲームが出す文に似せた、長さの違うもの） */
const LOG = ["P3 が釜を見つけた。", "P2 が戦いに勝った。コイン＋12", "宝箱を開けた。", "P3 が罠をふんだ。体力 −3", "続きから始めた。"];

(window as unknown as { sideLook: (n: number) => void }).sideLook = n =>
{
    const stage = document.getElementById("stage") as HTMLElement, evt = [...stage.querySelectorAll<HTMLElement>(".panel")].find(p => p.style.left === "652px") as HTMLElement;
    evt.classList.add("sidelog");
    (evt.querySelector(".logs") as HTMLElement).innerHTML = LOG.map((t, i) => '<div style="opacity:' + (1 - i * 0.05) + '">・' + t + "</div>").join("");
    const look = LOOKS[n - 1];
    if (!look) return;
    const box = (e: HTMLElement): Box => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }), key = stage.querySelector(".panel.key") as HTMLElement;
    const lay: Lay = { left: { x: 3, y: TOP + 1, w: 147, h: END - TOP - 1 }, right: { x: 648, y: TOP + 1, w: 149, h: END - TOP - 1 }, mates: [...stage.querySelectorAll<HTMLElement>(".pl.mate")].map(box), key: box(key), log: box(evt) };
    const [cv, c] = newCanvas(), css = document.createElement("style");
    c.lineJoin = "round"; look[0](c, lay, seeded(n, 77));
    cv.style.cssText = "position:absolute;left:0;top:0;width:800px;height:450px;pointer-events:none";
    (stage.querySelector("#mapart") as HTMLElement).after(cv);
    css.textContent = ".panel.key,.panel.sidelog,.pl.mate{background:none!important;border-color:transparent!important}" + look[1]; document.head.append(css);
};
