// ボタンの見た目「石板」。タイトルの大きいボタン（.stone）と、ほかの画面の全部のボタン（.btn）に付ける。
// 2026-12-24 ユーザーが、それぞれ5案から選んだ（見本は Tools/style-samples/title-buttons/ の1番と、stone-buttons/ の3番）。
// 後ろの門と同じ石を、厚みのある板に切り出した形。画像は使わず、ひび・こけ・欠けまでコードで描く。
// 画面の中身は操作のたびに作り直すので、描いた絵はとっておき、作り直したボタンへ付け直す（毎回描くと重く、ひびの形も変わってしまう）。
import { seeded, type Pt, type Rand } from "./mapshape";
import { Pen } from "./mappen";
import { newCanvas } from "./mapsheet";
import { SKIN } from "./skin";

/** タイトルの板の大きさ（舞台の px）。hGo＝いちばん押してほしいボタンの高さ、deep＝板の厚み、sink＝押したときの厚み。w・h・hGo は style.css の .stone と同じにする */
const STONE = { w: 270, h: 44, hGo: 54, deep: 6, sink: 2, pad: 26 } as const;
/** 石の色と灯りの調整値。dark・darkDown＝石をどれだけ暗くするか（ふだん・押したとき）、side＝板の側面の暗さ、halo・haloBlur＝板のまわりの灯りの濃さとぼかし、lineBlur＝溝の灯りのぼかし */
const TONE = { dark: 0.48, darkDown: 0.62, side: 0.62, halo: 0.55, haloBlur: 11, lineBlur: 5 } as const;
/** .btn の厚みの決め方。per＝高さの何分の1か、min＝いちばん薄いとき、press＝押すと何分の1になるか */
const THICK = { per: 9, min: 2, press: 3 } as const;
/** 光らせ方。gold＝押してほしい、cyan＝合成モード・選びかけ・構え中（色の意味は skin.ts） */
type Lit = "gold" | "cyan" | null;
/** 1枚の石板。w・h＝表の面の大きさ、deep＝板の厚み（面の下に付く） */
interface Slab { w: number; h: number; deep: number; lit: Lit; down: boolean }

const rgb = (hex: string): number[] => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/** 2つの色を混ぜる（t＝b の割合）。石の明るい所・暗い所を、skin.ts の色だけから作るため */
function mix(a: string, b: string, t: number): string
{
    const y = rgb(b);
    return "#" + rgb(a).map((v, i) => Math.round(v + ((y[i] ?? 0) - v) * t).toString(16).padStart(2, "0")).join("");
}
const shape = (pts: readonly Pt[], dx = 0, dy = 0): Path2D => new Path2D("M" + pts.map(([x, y]) => (x + dx).toFixed(2) + " " + (y + dy).toFixed(2)).join("L") + "Z");

/** ふちが少しでこぼこした四角。rough＝でこぼこの大きさ、cut＝角の落とし方、chip＝欠けの出やすさ */
function slab(w: number, h: number, rand: Rand, rough: number, cut: number, chip: number): Pt[]
{
    const out: Pt[] = [], shake = (): number => (rand() - 0.5) * 2 * rough, corner = (): number => cut * (0.6 + rand() * 0.8);
    // nx・ny は、板の内側への向き。でこぼこと欠けは、この向きにだけ付ける
    const side = (a: Pt, b: Pt, nx: number, ny: number): void =>
    {
        const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
        for (let i = 0; i <= n; i++)
        {
            const t = i / n, bite = i > 0 && i < n && rand() < chip ? 2 + rand() * 3.4 : 0;
            out.push([a[0] + (b[0] - a[0]) * t + shake() * Math.abs(nx) + nx * bite, a[1] + (b[1] - a[1]) * t + shake() * Math.abs(ny) + ny * bite]);
        }
    };
    const c1 = corner(), c2 = corner(), c3 = corner(), c4 = corner();
    side([c1, 0], [w - c2, 0], 0, 1); side([w, c2], [w, h - c3], -1, 0); side([w - c3, h], [c4, h], 0, -1); side([0, h - c4], [0, c1], 1, 0);
    return out;
}

/** 石の表面：むら・つぶ・ふちの明暗・ひび・こけ */
function surface(c: CanvasRenderingContext2D, pts: readonly Pt[], { w, h }: Slab, base: string, rand: Rand): void
{
    const k = scaleOf(h), area = Math.max(0.2, w / STONE.w) * k;      // 小さい板は、つぶ・ひび・こけも減らす（文字が読みにくくなる）
    c.save(); c.clip(shape(pts));
    for (let i = 0; i < 9; i++)
    {
        const x = rand() * w, y = rand() * h, r = 14 + rand() * 30, tone = rand() < 0.5 ? SKIN.dark : SKIN.stone, g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, tone + "38"); g.addColorStop(1, tone + "00"); c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
    const grains = (n: number, color: string, a: number, size: number): void =>
    {
        c.fillStyle = color;
        for (let i = 0; i < n * area; i++) { c.globalAlpha = a * (0.3 + rand() * 0.7); c.beginPath(); c.ellipse(rand() * w, rand() * h, size * (0.3 + rand()), size * (0.25 + rand() * 0.6), rand() * 3, 0, 7); c.fill(); }
        c.globalAlpha = 1;
    };
    grains(260, SKIN.dark, 0.5, 1); grains(130, SKIN.ink, 0.28, 0.8);
    c.lineWidth = 3 * k; c.strokeStyle = mix(base, SKIN.ink, 0.6); c.stroke(shape(pts, 0.6 * k, 1.4 * k));         // 上と左のふちに光
    c.lineWidth = 3.4 * k; c.strokeStyle = SKIN.dark + "90"; c.stroke(shape(pts, -0.8 * k, -1.8 * k));             // 下と右のふちに影
    const pen = new Pen(c, SKIN.dark, rand);
    for (const [x0, y0, a0, n] of [[w * 0.10, 0, 1.2, 4], [w * 0.92, h, -2, 4], [w, h * 0.35, 3, 3]] as const)
    {
        const line: Pt[] = [[x0, y0]]; let x = x0, y = y0, a = a0 as number;
        for (let i = 0; i < n; i++) { a += (rand() - 0.5) * 1.1; x += Math.cos(a) * 7 * k; y += Math.sin(a) * 7 * k; line.push([x, y]); }
        pen.line(line, 1.5 * k, 0.95, 0);
    }
    for (const [x, y, n] of [[4, h - 2, 70], [w - 26 * k, 1, 46], [w * 0.62, h, 30]] as const)               // こけは、角とふちにだけ生やす（文字の後ろを汚さない）
        for (let i = 0; i < n * Math.min(1, area * 1.4); i++) { c.fillStyle = mix(SKIN.enemy, SKIN.dark, 0.1 + rand() * 0.5); c.globalAlpha = 0.75; c.beginPath(); c.arc(x + (rand() + rand() - 1) * 24 * k, y + (rand() + rand() - 1) * 7 * k, 0.7 + rand() * 1.7, 0, 7); c.fill(); }
    c.restore();
}

/** ふちや彫りの細かさ（タイトルの板の高さを 1 とする。それより大きい板でも 1 のまま） */
const scaleOf = (h: number): number => Math.min(1, h / STONE.h);

/** 石板を1枚描く。slot＝何枚目か（ひびの形が変わる） */
function drawSlab(slot: number, s: Slab): HTMLCanvasElement
{
    const { w, h, deep, lit } = s, { pad } = STONE, k = scaleOf(h), [cv, c] = newCanvas(w + pad * 2, h + pad * 2), dense = cv.width / (w + pad * 2);      // 影のぼかしは、canvas の細かさに合わせて大きくする
    const rand = seeded(slot, 41), pts = slab(w, h, rand, 0.9 * k, 5 * k, 0.09), base = mix(SKIN.stone, SKIN.dark, s.down ? TONE.darkDown : TONE.dark);      // 押すと、薄く・暗くなる
    const line = lit === "cyan" ? SKIN.cyan : SKIN.gold, glow = lit === "cyan" ? SKIN.cyan : SKIN.fire;
    c.translate(pad, pad); c.lineJoin = "round";
    if (lit) { c.save(); c.globalAlpha = TONE.halo; c.shadowColor = c.fillStyle = glow; c.shadowBlur = TONE.haloBlur * k * dense; c.fill(shape(pts, 0, deep)); c.restore(); }
    c.fillStyle = mix(base, SKIN.dark, TONE.side);
    for (let d = deep; d > 0; d--) c.fill(shape(pts, 0, d));
    c.strokeStyle = SKIN.dark; c.lineWidth = 2.6; c.stroke(shape(pts, 0, deep));
    const light = c.createLinearGradient(0, 0, 0, h); light.addColorStop(0, mix(base, SKIN.ink, 0.16)); light.addColorStop(0.5, base); light.addColorStop(1, mix(base, SKIN.dark, 0.28));
    c.fillStyle = light; c.fill(shape(pts));
    surface(c, pts, s, base, rand);
    // 彫った溝を1周。押してほしいボタンは、溝に灯りが入る
    const groove = slab(w - 18 * k, h - 14 * k, rand, 0.5 * k, 5 * k, 0).map(([x, y]) => [x + 9 * k, y + 7 * k] as const);
    c.save();
    if (lit) { c.shadowColor = glow; c.shadowBlur = TONE.lineBlur * dense; }
    c.strokeStyle = lit ? line : SKIN.dark; c.globalAlpha = lit ? 0.95 : 0.75; c.lineWidth = lit ? 1.5 : 1.7 * k; c.stroke(shape(groove));
    c.restore();
    if (!lit) { c.strokeStyle = SKIN.ink; c.globalAlpha = 0.2; c.lineWidth = 0.9; c.stroke(shape(groove, 0.4, 1.3 * k)); c.globalAlpha = 1; }
    c.strokeStyle = SKIN.dark; c.lineWidth = 2; c.stroke(shape(pts));
    cv.className = s.down ? "down" : "up"; cv.style.cssText = "left:" + -pad + "px;top:" + -pad + "px;width:" + (w + pad * 2) + "px;height:" + (h + pad * 2) + "px";
    return cv;
}

const kept = new Map<string, HTMLCanvasElement[]>();
/** とっておいた絵を出す（無ければ描く）。1枚の canvas は1か所にしか置けないので、同じ絵を使うボタンの数だけ持つ */
function slabFor(slot: number, s: Slab): HTMLCanvasElement
{
    const key = [slot, s.w, s.h, s.lit, s.down].join(), list = kept.get(key) ?? [], free = list.find(c => !c.isConnected);      // いま画面に付いている絵は使わない（設定の画面と、その後ろのゲームの画面で、取り合いになる）
    if (free) return free;
    const cv = drawSlab(slot, s);
    list.push(cv); kept.set(key, list);
    return cv;
}

const SHAPES = 5, FIRST = 10;                              // .btn の石の形は5種類（タイトルの 0〜3 とは別の番号）。増やすと、とっておく絵が増える
/** ボタンの data-*（操作の名前や番号）から、石の形を決める。画面を作り直しても、同じボタンは同じ形になる */
const shapeOf = (b: HTMLElement): number => FIRST + [...Object.values(b.dataset).join("")].reduce((n, ch) => n + ch.charCodeAt(0), 0) % SHAPES;

/** 石板の絵を、画面の全部のボタンに付ける。画面を作り直すたびに呼ぶ */
export function mountStones(stage: HTMLElement): void
{
    stage.querySelectorAll<HTMLElement>("[data-stone]").forEach(b =>
    {
        const slot = Number(b.dataset.stone), go = b.classList.contains("go"), box = { w: STONE.w, h: go ? STONE.hGo : STONE.h, lit: go ? "gold" : null } as const;
        b.prepend(slabFor(slot, { ...box, deep: STONE.deep, down: false }), slabFor(slot, { ...box, deep: STONE.sink, down: true }));
    });
    // 敵を選ぶ透明の枠（foe）は、石にしない。大きさは先に全部測る（測る・書くを交互にすると、そのたびに並べ直しが起きて遅い）
    const btns = Array.from(stage.querySelectorAll<HTMLElement>(".btn:not([data-act=foe])"), b => ({ b, w: b.offsetWidth, h: b.offsetHeight })).filter(x => x.w > 0 && !x.b.querySelector(":scope>.cap"));      // .cap があれば、もう石板が付いている（設定の画面は、作り直さずに残る）
    for (const { b, w, h } of btns)
    {
        // 厚みは、ボタンの枠の中に収める（タイトルのように外へ出すと、すぐ下の帯や隣のボタンに重なる）。低いボタンほど薄い
        const deep = Math.max(THICK.min, Math.min(STONE.deep, Math.round(h / THICK.per))), low = Math.max(1, Math.round(deep / THICK.press)), slot = shapeOf(b), cap = document.createElement("span");
        const box = { w, h: h - deep, lit: b.classList.contains("on") ? "cyan" : b.classList.contains("go") ? "gold" : null } as const;
        cap.className = "cap"; cap.append(...Array.from(b.childNodes));
        b.style.setProperty("--deep", deep + "px"); b.style.setProperty("--sink", deep - low + "px");
        b.append(slabFor(slot, { ...box, deep, down: false }), slabFor(slot, { ...box, deep: low, down: true }), cap);
    }
}

/** 石板のボタン。文字だけを span に入れ、押したときに石と一緒に沈める */
export const stoneBtn = (slot: number, act: string, label: string, go: boolean, small = ""): string =>
    '<button class="stone' + (go ? " go" : "") + '" data-act="' + act + '" data-stone="' + slot + '"><span>' + label + (small ? "<small>" + small + "</small>" : "") + "</span></button>";
