// ユノの戦いの光（打撃の火花・魔法の柱・ガードの盾・被ダメージの衝撃）。見本は Tools/pose-guides/yuno/index.html で、形と数値はそこから移した。
// 舞台（800×450）の手札より上に重ねる2枚の透明な画面にかく。1枚はキャラと敵のうしろ、1枚は手前（両方を手前にすると、キャラが白くとんで見えない）。
// 敵の動きは foe.ts、敵の大技の光は foe-fx.ts
import { SPELL } from "./skin";

export type P = [number, number];
/** 敵のいる場所（舞台の座標）。x＝体のまん中、edge＝こちらを向いた側の端、foot＝足もと、half＝足もとの幅の半分 */
export interface Mark { x: number; edge: number; foot: number; half: number }
/** 盾の形（見本のこまの画素）。ahead＝宝石から盾のまん中まで、up＝床からまん中まで、r＝縦の半分、flat＝横のつぶし方、dent＝当たった瞬間の横のへこみ、push＝そのとき押される長さ、bump＝まん中のふくらみ（横の半分に対する割合） */
export const WARD = { ahead: 130, up: 470, r: 478, flat: 0.4, dent: 0.42, push: 46, bump: 0.33 };
/** 当たった瞬間の、盾のまん中から表までの長さ */
export const wardFace = WARD.r * WARD.flat * (1 - WARD.dent) * (1 + WARD.bump);

/** 1こまぶんの、かくための値。場所はすべて舞台の座標 */
export interface Scene
{
    kind: "attack" | "cast" | "guard" | "damage";
    t: number;                       // 動きの中の秒
    hit: number; back: number; end: number; stop: number; stomp: number; wall: number;
    foes: readonly Mark[];           // 自分の攻撃が当たる敵（狙った敵が先）
    x: number; floor: number;        // うしろ足の先と、床
    home: number;                    // 動き出す前の、うしろ足の先
    gem: P; foot: P;                 // いまの、つえの宝石と、つえの下の端
    face: number; mid: number;       // 敵が当たる所と、光の盾の真ん中（どちらも、まだ下がっていないときの x）
    struck: P;                       // 当たる瞬間の宝石
    s: number;                       // 見本のこまの1画素が、舞台で何になるか
    slide(t: number): number;        // 受けて、体ごと下がる長さ（舞台の座標。マイナスがうしろ）
}

const W = 800, HIGH = [330, 276] as const, SHARP = 2;      // 光をかく範囲の幅・高さ [うしろ, 手前] と、細かさ。手前の光は、手札（276 から）にかからない所まで（style.css の .spell と合わせる）
const TAU = Math.PI * 2;
export const clamp = (v: number): number => Math.min(1, Math.max(0, v));
export const ease = (a: number, b: number, v: number): number => { const q = clamp((v - a) / (b - a)); return q * q * (3 - 2 * q); };

type C = CanvasRenderingContext2D;
const clear = (color: string): string => color + "00";
/** まん中から外へ消えていく、丸い光 */
function glow(c: C, x: number, y: number, r: number, color: string, a: number): void
{
    if (a <= 0 || r <= 0) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, clear(color));
    c.globalAlpha = Math.min(1, a); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
function oval(c: C, x: number, y: number, rx: number, ry: number, a: number, w: number, color: string): void
{
    if (a <= 0 || rx <= 0 || ry <= 0) return;
    c.globalAlpha = Math.min(1, a); c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.stroke();
}
function line(c: C, ax: number, ay: number, bx: number, by: number): void { c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); }

const TOP = 20;                      // 光の柱の先の高さ。上の帯（自分の体力とボタン）にかかる前に、うすくなって消える
/** 魔法：宝石に光がたまり、つえで床を突くと、敵の足もとから光の柱が立つ */
function pillars(c: C, m: Scene, front: boolean): void
{
    const z = 0.34, { t } = m, out = 1 - ease(m.back - 0.15, m.back + 0.3, t), up = ease(0, m.stomp, t), e = t - m.hit + 0.04, u = t - m.stomp;
    const ring = (x: number, y: number, r: number, a: number, w: number): void => oval(c, x, y, r * z, r * z * 0.2, a, w * z, SPELL.soft);
    if (front)
    {
        glow(c, ...m.gem, (40 + 60 * up) * z, SPELL.deep, (0.2 + 0.5 * up) * out); glow(c, ...m.gem, (14 + 24 * up) * z, SPELL.white, 0.7 * up * out);
        if (u >= 0)
        {
            glow(c, m.foot[0], m.floor, 90 * z, SPELL.mid, 1 - u / 0.3);
            for (const d of [0, 0.12]) { const q = clamp((u - d) / 0.55); if (u >= d) ring(m.foot[0], m.floor, 20 + 330 * (1 - (1 - q) ** 2), 0.9 * (1 - q), 5 * (1 - q) + 1); }
        }
    }
    if (e <= 0 || out <= 0) return;
    for (const { x, foot: y, half } of m.foes)
    {
        const high = (y - TOP) * (1 - (1 - clamp(e / 0.14)) ** 2), slim = 0.35 + 0.65 * out;
        if (!front) { glow(c, x, y, half * 2.4, SPELL.deep, 0.7 * out); ring(x, y, half / z * 1.24, out, 4); }
        for (const [wide, color, a] of [[1, SPELL.deep, 0.5], [0.62, SPELL.mid, 0.5], [0.27, SPELL.white, 0.8]] as const)
        {
            const w = wide * slim * half, g = c.createLinearGradient(0, y, 0, y - high);
            g.addColorStop(0, color); g.addColorStop(0.55, color); g.addColorStop(1, clear(color));
            c.globalAlpha = a * out * (front ? 0.3 : 1); c.fillStyle = g;                       // 手前の柱はうすくして、敵を隠さない
            c.beginPath(); c.ellipse(x, y, w, w * 0.2, 0, 0, Math.PI); c.lineTo(x - w, y - high); c.lineTo(x + w, y - high); c.fill();
        }
        if (front) for (let i = 0; i < 12; i++) { const h = (i * 0.37 + t * (0.6 + i % 3 * 0.25)) % 1; glow(c, x + Math.sin(i * 2.4) * half * 1.3, y - h * high * 0.8, (5 + i % 3 * 3) * z, SPELL.core, 0.9 * out * (1 - h)); }      // のぼっていく光の粒
    }
}

// ガードの盾の、六角形の板の中心。盾の半分の高さを1とした場所
const SIDE = 0.15, PLATES: P[] = [];
for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = i * SIDE * 1.5, y = (j + (i & 1) / 2) * SIDE * Math.sqrt(3); if (Math.hypot(x, y) < 1.02) PLATES.push([x, y]); }
let hexagon: Path2D | null = null;
function plate(): Path2D
{
    if (!hexagon) { hexagon = new Path2D(); for (let n = 0; n < 6; n++) hexagon[n ? "lineTo" : "moveTo"](Math.cos(n * Math.PI / 3), Math.sin(n * Math.PI / 3)); hexagon.closePath(); }
    return hexagon;
}

/** ガード：つえの前に、六角形の板を組んだ大きな丸い光の盾が開き、当たると光の波・衝撃の輪・かけらが散る */
function ward(c: C, m: Scene, front: boolean): void
{
    const { t, s, floor } = m, u = t - m.hit, v = u - m.stop;
    const o = clamp((t - m.wall) / 0.3), open = o < 1 ? 1 - (1 - o) ** 3 * Math.cos(o * 5) : 1, gone = ease(m.back - 0.16, m.back + 0.2, t), out = 1 - gone;
    const blow = u >= 0 ? Math.exp(-Math.max(0, v) * 4.5) : 0, a = out * Math.min(1, o * 2), fat = (q: number): number => Math.max(q > 6 ? 1.6 : 0.8, q * s);      // 線が細くなりすぎて、消えないように
    if (front) { const up = ease(0, m.wall + 0.1, t) * out; glow(c, ...m.gem, 200 * s, SPELL.deep, 0.75 * up); glow(c, ...m.gem, 72 * s, SPELL.white, 0.8 * up); }
    if (o <= 0 || out <= 0) return;
    // 当たると、盾がへこんで、はね返る
    const spring = u < 0 ? 0 : v > 0 ? Math.exp(-v * 6) * Math.cos(v * 24) : 1, R = WARD.r * s * open * (1 + 0.3 * gone), rx = R * WARD.flat * (1 - WARD.dent * spring), bulge = rx * 0.55;
    const px = m.mid + m.slide(t) * 0.8 - WARD.push * s * spring, py = floor - WARD.up * s, face = px + rx * (1 + WARD.bump), beat = 1 + 0.05 * Math.sin(t * 11);
    if (!front)
    {
        glow(c, px, py, 900 * s * open, SPELL.blue, (0.42 + 0.5 * blow) * a); glow(c, px + rx * 0.4, py, 520 * s * open, SPELL.mid, (0.3 + 0.5 * blow) * a);
        if (u >= 0) { const q = clamp(u / 0.4); glow(c, face, py, (700 + 700 * q) * s, SPELL.soft, (1 - q) ** 1.5); glow(c, face, py, (300 + 300 * q) * s, SPELL.core, 0.8 * (1 - q) ** 3); }
        return;
    }
    // 敵の方へふくらんだ、盾の表の丸み
    const g = c.createLinearGradient(px, 0, px + rx + bulge, 0);
    g.addColorStop(0, SPELL.deep + "10"); g.addColorStop(0.7, SPELL.mid + "90"); g.addColorStop(1, SPELL.white);
    c.globalAlpha = a * (0.8 + 0.2 * blow); c.fillStyle = g;
    c.beginPath(); c.ellipse(px, py, rx + bulge, R, 0, -Math.PI / 2, Math.PI / 2); c.ellipse(px, py, rx, R, 0, Math.PI / 2, -Math.PI / 2, true); c.closePath(); c.fill();
    // 六角形の板。当たった所から、光の波が2回広がる
    c.save(); c.beginPath(); c.ellipse(px, py, rx, R, 0, 0, TAU); c.clip(); c.globalAlpha = a * 0.5; c.fillStyle = SPELL.night; c.fill();
    PLATES.forEach(([X, Y], i) =>
    {
        const d = Math.hypot(X - 0.25, Y + 0.05), born = clamp((o * 1.5 - Math.hypot(X, Y) * 0.5) / 0.5), idle = 0.16 + 0.13 * Math.sin(t * 5 + i * 2.1), fall = gone * (40 + i * 37 % 60) * s;
        const wave = Math.max(0, ...[0, 0.17].map((late, n) => { const q = u - late; return q < 0 ? 0 : Math.exp(-(((d - q * 3) / 0.15) ** 2)) * (0.8 - 0.3 * n) * Math.exp(-q * 2); }));
        const k = 0.93 - 0.5 * gone;
        c.save(); c.translate(px + X * rx, py + Y * R - fall); c.scale(SIDE * rx * k, SIDE * R * k);
        c.globalAlpha = clamp(a * born * (idle + wave + 0.22 * blow * Math.exp(-d * 2))); c.fillStyle = wave > 0.3 ? SPELL.pale : SPELL.mid; c.fill(plate());
        c.scale(1 / k, 1 / k); c.globalAlpha = a * born * (0.55 + 0.45 * Math.max(wave, blow)); c.strokeStyle = SPELL.pale; c.lineWidth = fat(6) / (SIDE * R); c.stroke(plate()); c.restore();
    });
    c.restore();
    // ふちの光と、まわる魔法の輪
    for (const [w, k, color] of [[46, 0.16, SPELL.deep], [24, 0.4, SPELL.mid], [9, 1, SPELL.white]] as const) oval(c, px, py, rx, R, a * k * (0.8 + 0.4 * blow) * beat, fat(w), color);
    c.save();
    c.setLineDash([R * 0.34, R * 0.1]); c.lineDashOffset = -t * R * 0.9; oval(c, px, py, rx * 1.13, R * 1.09, a * 0.85, fat(11), SPELL.soft);
    c.setLineDash([R * 0.05, R * 0.09]); c.lineDashOffset = t * R * 1.3; oval(c, px, py, rx * 0.86, R * 0.88, a * 0.7, fat(8), SPELL.pale);
    c.restore();
    for (let i = 0; i < 6; i++) { const w = t * 1.9 + i * Math.PI / 3; glow(c, px + Math.cos(w) * rx * 1.13, py + Math.sin(w) * R * 1.09, 46 * s, SPELL.white, a * 0.8); }
    c.globalAlpha = a; c.strokeStyle = SPELL.core; c.lineWidth = fat(12 + 14 * blow); c.beginPath(); c.ellipse(px, py, rx + bulge, R, 0, -1.25, 1.25); c.stroke();      // 表のふちの、強い光
    if (u >= 0 && u <= 1) burst(c, u, face, py - 10 * s, px + rx * 0.5, floor, s, fat);
    if (v <= 0) return;
    const wind = Math.exp(-v * 3.2) * ease(0, 0.06, v) * out;      // うしろへ吹きぬける風
    c.strokeStyle = SPELL.pale; c.lineWidth = fat(7);
    for (let i = 0; i < 12; i++) { const q = (i * 0.37 + v * (2.6 + i % 3 * 0.5)) % 1, X = px - rx * 0.4 - q * 760 * s, Y = floor - (90 + i * 73 % 840) * s; c.globalAlpha = wind * 0.75 * Math.sin(Math.PI * q); line(c, X, Y, X - (120 + i * 41 % 130) * s, Y); }
    dust(c, v, m.x, floor, s);
}

/** 盾に当たった瞬間（u＝当たってからの秒）：十字の光・広がる輪・走る光・盾のかけら */
function burst(c: C, u: number, face: number, y: number, ring: number, floor: number, s: number, fat: (q: number) => number): void
{
    const q = clamp(u / 0.5), k = (1 - q) ** 1.6, f = 1 - clamp(u / 0.16);
    glow(c, face, y, 210 * s, SPELL.core, 1.2 * f);
    if (f > 0) for (const [w, len] of [[0.5, 620], [2.35, 520], [1.45, 760]] as const)
    {
        c.save(); c.translate(face, y); c.rotate(w); c.scale(len * s * (1.1 - 0.3 * f), 26 * s * f); c.globalAlpha = f; c.fillStyle = SPELL.core;
        c.beginPath(); c.moveTo(-1, 0); c.quadraticCurveTo(0, -0.25, 0, -1); c.quadraticCurveTo(0, -0.25, 1, 0); c.quadraticCurveTo(0, 0.25, 0, 1); c.quadraticCurveTo(0, 0.25, -1, 0); c.fill(); c.restore();
    }
    for (const [late, far] of [[0, 1500], [0.09, 1150]] as const) { const w = clamp((u - late) / 0.6), r = far * s * (1 - (1 - w) ** 3); if (u >= late && w < 1) oval(c, ring, y, r * 0.5, r * 0.62, 0.8 * (1 - w) ** 1.5, fat(34 * (1 - w)) + 0.5, SPELL.pale); }
    for (let i = 0; i < 11; i++)
    {
        const w = (i - 5) * 0.27 + 0.06 * Math.sin(i * 7), far = (200 + 620 * (1 - (1 - q) ** 2) + i * 53 % 160) * s, near = far * (0.35 + 0.4 * q);
        c.globalAlpha = k; c.strokeStyle = i % 2 ? SPELL.core : SPELL.spark; c.lineWidth = fat(20 * k + 3); line(c, face + Math.cos(w) * near, y + Math.sin(w) * near, face + Math.cos(w) * far, y + Math.sin(w) * far);
    }
    for (let i = 0; i < 22; i++)
    {
        const life = clamp(u / (0.55 + i % 5 * 0.09)), w = -2.2 + i * 2.399 % 4.4, speed = 900 + i * 97 % 700, z = (15 + i * 7 % 20) * s;
        if (life >= 1) continue;
        c.save(); c.translate(face + Math.cos(w) * speed * u * s * (1 - 0.3 * life), Math.min(floor, y + (i * 61 % 300 - 150) * s + (Math.sin(w) * speed * u + 1300 * u * u) * s));
        c.rotate(u * (6 + i % 7)); c.scale(z, z * (0.5 + 0.5 * Math.abs(Math.cos(u * 13 + i)))); c.globalAlpha = 1 - life; c.fillStyle = i % 3 ? SPELL.soft : SPELL.core; c.fill(plate()); c.restore();
    }
}

/** 足もとの土けむり。v＝押されてからの秒、feet＝うしろ足の先 */
function dust(c: C, v: number, feet: number, floor: number, s: number): void
{
    for (let i = 0; i < 12; i++)
    {
        const born = i * 0.022, q = clamp((v - born) / 0.55);
        if (v < born || q >= 1) continue;
        glow(c, feet + (i * 47 % 300) * s + 200 * s * q * (1 - i % 3 * 0.35), floor - (12 + (50 + i % 4 * 26) * q) * s, (40 + 80 * q) * s, SPELL.dust, 0.35 * (1 - q));
    }
}

/** 当たった所の火花。heavy＝体力が減ったときの、重い衝撃の輪つき */
function sparks(c: C, x: number, y: number, q: number, heavy: boolean): void
{
    if (heavy)
    {
        const g = c.createRadialGradient(x, y, 0, x, y, 62);
        g.addColorStop(0, SPELL.spark); g.addColorStop(0.35, SPELL.heat + "90"); g.addColorStop(1, clear(SPELL.heat));
        c.globalAlpha = (1 - q) ** 2; c.fillStyle = g; c.fillRect(x - 62, y - 62, 124, 124);
        const r = 1 - (1 - q) ** 2; oval(c, x, y, 8 + 34 * r, 14 + 58 * r, (1 - q) ** 1.5, 7 * (1 - q) + 0.5, SPELL.spark);
    }
    c.strokeStyle = SPELL.spark; c.globalAlpha = 1 - q; c.lineWidth = 4 * (1 - q) + 1;
    for (let i = 0; i < 9; i++) { const w = i * 0.698 + 0.3, r = (14 + 34 * q + i % 3 * 7) * (heavy ? 1.5 : 1); line(c, x + Math.cos(w) * r * 0.5, y + Math.sin(w) * r * 0.5, x + Math.cos(w) * r, y + Math.sin(w) * r); }
}

export class Spells
{
    private readonly layers: HTMLCanvasElement[] = [];
    private on = false;

    /** 画面を作り直すたびに呼ぶ。box＝キャラの枠 */
    mount(box: HTMLElement): void
    {
        const stage = box.parentElement;
        if (!stage) return;
        while (this.layers.length < 2) { const cv = document.createElement("canvas"); cv.width = W * SHARP; cv.height = (this.layers.length ? HIGH[1] : HIGH[0]) * SHARP; cv.className = "spell"; cv.hidden = true; this.layers.push(cv); }
        const [back, front] = this.layers as [HTMLCanvasElement, HTMLCanvasElement];
        box.before(back); box.after(front);      // 手前の光も、大技の名前（.call）よりは奥
        for (const cv of this.layers) cv.hidden = !this.on;
    }

    /** 遅い端末では、光の細かさも半分にする */
    coarse(): void { for (const cv of this.layers) if (cv.width > W) { cv.height = Math.round(cv.height * W / cv.width); cv.width = W; } }

    off(): void { if (this.on) for (const cv of this.layers) cv.hidden = true; this.on = false; }

    draw(m: Scene): void
    {
        this.on = true;
        this.layers.forEach((cv, front) =>
        {
            const c = cv.getContext("2d"), u = m.t - m.hit;
            if (!c) return;
            cv.hidden = false;
            c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
            c.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
            if (m.kind === "cast") pillars(c, m, front === 1);
            else if (m.kind === "guard") ward(c, m, front === 1);
            else if (front && u >= 0 && m.kind === "attack") { const f = m.foes[0]; if (f && u < 0.22) sparks(c, f.edge + 6, m.struck[1] - 14, u / 0.22, false); }
            else if (front && u >= 0 && m.kind === "damage") { dust(c, u - m.stop, m.x, m.floor, m.s); if (u < 0.26) sparks(c, m.x + (m.face - m.home) - 8, m.floor - 82, u / 0.26, true); }
        });
    }
}
