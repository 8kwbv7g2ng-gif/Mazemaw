// 品物（武器・防具・アイテム・レリック）の絵。地図のマークと同じ筆の線に、淡い色と、影の斜線をのせる（絵は素材を使わず、コードで描く）。
// 絵は 64×64 の升目で書く。形は SVG の path と同じ書き方（大文字の M L Q C Z と、だ円の O cx cy rx ry だけ）。
// 光は左上から当たる。どの品物も同じ向きから照らすと、同じ棚に並べたときに、そろって見える。
import { Pt, Rand, seeded } from "./mapshape";
import { brush } from "./marks";
import { SKIN, WARES as W } from "./skin";

/** 形1つ。c＝塗り（省くと線だけ）、w＝線の太さ（0 で線なし）、ink＝線の色、a＝塗りの濃さ、flat＝影を付けない（光る物・液体のつや） */
export interface Shape { d: string; c?: string; w?: number; ink?: string; a?: number; flat?: boolean }

/** path の書き方を、線のひと筆ごとの点の並びにする。角で筆を止めて、次の線を引き直す（角まで丸くなると、やわらかい物に見える） */
export function strokes(d: string): Pt[][]
{
    const out: Pt[][] = [], tok = d.match(/[MLQCZO]|-?[\d.]+/g) ?? [];
    let i = 0, cmd = "", cur: Pt = [0, 0], from: Pt = [0, 0], run: Pt[] = [];
    const num = (): number => Number(tok[i++]), pt = (): Pt => { const x = num(); return [x, num()]; };
    const add = (seg: Pt[]): void =>
    {
        const a = run[run.length - 2], b = run[run.length - 1], c = seg[1];
        if (a && b && c)
        {
            const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
            if (Math.cos(t) > 0.82) { run.push(...seg.slice(1)); return; }
        }
        if (run.length > 1) out.push(run);
        run = [...seg];
    };
    const curve = (f: (t: number) => Pt, n: number): Pt[] => Array.from({ length: n + 1 }, (_, k) => f(k / n));
    while (i < tok.length)
    {
        if (/[A-Z]/.test(tok[i] as string)) cmd = tok[i++] as string;
        const p = cur;
        if (cmd === "M") { if (run.length > 1) out.push(run); run = []; cur = from = pt(); cmd = "L"; }
        else if (cmd === "L") { cur = pt(); const q = cur; add(curve(t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], 4)); }
        else if (cmd === "Q") { const a = pt(); cur = pt(); const q = cur; add(curve(t => { const u = 1 - t; return [u * u * p[0] + 2 * u * t * a[0] + t * t * q[0], u * u * p[1] + 2 * u * t * a[1] + t * t * q[1]]; }, 8)); }
        else if (cmd === "C") { const a = pt(), b = pt(); cur = pt(); const q = cur; add(curve(t => { const u = 1 - t; return [u * u * u * p[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * q[0], u * u * u * p[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * q[1]]; }, 10)); }
        else if (cmd === "O") { const [x, y] = pt(), [rx, ry] = pt(); if (run.length > 1) out.push(run); run = []; out.push(curve(t => { const g = -2.2 + t * Math.PI * 2.08; return [x + Math.cos(g) * rx, y + Math.sin(g) * ry]; }, 22)); }
        else { if (Math.hypot(p[0] - from[0], p[1] - from[1]) > 0.3) { const q = from; add(curve(t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], 4)); } cur = from; cmd = "L"; }
    }
    if (run.length > 1) out.push(run);
    return out;
}

/** だ円（O）を、Path2D で読める書き方に直す */
const toPath = (d: string): Path2D => new Path2D(d.replace(/O\s*(-?[\d.]+)\s+(-?[\d.]+)\s+([\d.]+)\s+([\d.]+)/g, (_, x: string, y: string, rx: string, ry: string) => "M" + (Number(x) - Number(rx)) + " " + y + "a" + rx + " " + ry + " 0 1 0 " + 2 * Number(rx) + " 0a" + rx + " " + ry + " 0 1 0 " + -2 * Number(rx) + " 0Z"));

/** 形を順に描く。size＝升目の大きさ（斜線の間かくと線のふるえを、これに合わせる） */
export function drawShapes(ctx: CanvasRenderingContext2D, shapes: readonly Shape[], rand: Rand, size = 64, line = 1.7): void
{
    const big = size / 64;      // 大きい絵ほど、斜線とふるえを広げる。ただし同じ割合では広げない（線が太く粗くなり、拡大した絵に見える）
    for (const s of shapes)
    {
        if (s.c)
        {
            const path = toPath(s.d), all = strokes(s.d).flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
            const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
            ctx.save(); ctx.globalAlpha = s.a ?? 1; ctx.fillStyle = s.c; ctx.fill(path); ctx.clip(path);
            if (!s.flat)
            {
                const g = ctx.createLinearGradient(x0, y0, x0 + (x1 - x0) * 0.75, y1);
                g.addColorStop(0, W.light + "66"); g.addColorStop(0.35, W.light + "10"); g.addColorStop(0.6, SKIN.dark + "20"); g.addColorStop(1, SKIN.dark + "a0");
                ctx.fillStyle = g; ctx.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
                // 影の斜線：光の反対側（右下）だけ
                const len = Math.hypot(x1 - x0, y1 - y0), gap = 2.5 * big ** 0.45;
                ctx.strokeStyle = SKIN.dark; ctx.lineCap = "round";
                for (let o = len * 0.52; o < len * 1.1; o += gap * (0.75 + rand() * 0.5))
                {
                    const k = 0.707, cx = x0 + o * (x1 - x0) / len, cy = y0 + o * (y1 - y0) / len, l = len * (0.2 + rand() * 0.35);
                    ctx.lineWidth = 0.7 * big ** 0.3 * (0.7 + rand() * 0.6); ctx.globalAlpha = 0.30 + rand() * 0.25;
                    ctx.beginPath(); ctx.moveTo(cx - k * l, cy + k * l); ctx.quadraticCurveTo(cx + rand() * 2, cy + rand() * 2, cx + k * l, cy - k * l); ctx.stroke();
                }
            }
            ctx.restore();
        }
        const w = s.w ?? line;
        if (w > 0) { ctx.fillStyle = s.ink ?? SKIN.ink; for (const p of strokes(s.d)) { const b = brush(p, w, rand, 0.22 * big ** 0.5, 1.9 * big ** 0.4); if (b) ctx.fill(new Path2D(b)); } }
    }
}

const D = SKIN.dark, thin = 1.1;
const BOOT = "M22 8 L40 7 L41 34 Q44 40 54 42 Q60 45 58 53 L18 54 Q15 46 19 38 Z";
const boot = (c: string, cuff: string, more: Shape[]): Shape[] => [{ d: BOOT, c }, { d: "M20 7 Q31 3 42 6 L42 15 Q31 12 21 16 Z", c: cuff }, { d: "M17 53 L59 52 L59 57 Q38 60 17 58 Z", c: W.leatherDark }, { d: "M33 27 L42 25 M34 33 L43 31", w: 1.4, ink: D }, ...more];
/** びんの共通の形。liquid＝中身の色 */
const flask = (liquid: string, more: Shape[]): Shape[] => [{ d: "M26 16 L26 26 C10 32 8 56 24 58 L40 58 C56 56 54 32 38 26 L38 16 Z", c: W.glass, a: 0.85 }, { d: "M13 41 Q22 37 32 41 Q42 45 51 40 C52 50 48 56 40 57 L24 57 C16 56 12 50 13 41 Z", c: liquid, w: 0 }, { d: "M13 41 Q22 37 32 41 Q42 45 51 40", w: thin }, { d: "M18 36 Q14 42 16 48", w: 2, ink: W.light }, { d: "M24 12 L40 12 L40 18 L24 18 Z", c: W.glass }, { d: "M27 5 L37 5 L38 13 L26 13 Z", c: W.cork }, ...more];
const feather = (c: string, tip: string, more: Shape[]): Shape[] => [{ d: "M12 56 C10 36 22 12 54 6 C56 26 44 46 20 50 Z", c }, { d: "M40 10 Q50 6 54 6 C55 14 53 22 49 28 Q40 22 40 10 Z", c: tip, w: 0, a: 0.8 }, { d: "M8 60 Q22 40 48 13", w: 1.9 }, { d: "M20 43 L18 33 M27 35 L26 22 M35 27 L36 15 M22 42 L33 42 M29 34 L42 34 M37 26 L49 25", w: thin }, { d: "M24 51 L28 44 M43 41 L38 35", w: 1.8, ink: D }, ...more];
const pouch = (c: string, more: Shape[]): Shape[] => [{ d: "M23 20 Q8 34 9 48 Q11 59 32 59 Q53 59 55 48 Q56 34 41 20 Z", c }, { d: "M24 18 Q18 10 16 5 Q24 9 28 5 Q32 9 37 5 Q41 9 48 6 Q46 12 40 18 Z", c }, { d: "M21 17 Q32 22 43 17 L43 22 Q32 26 21 22 Z", c: W.rope }, { d: "M17 34 Q14 40 15 47", w: thin }, ...more];
const bell = (c: string, more: Shape[]): Shape[] => [{ d: "O 32 53 5 5", c: W.goldDark }, { d: "M32 14 C46 14 47 26 48 36 Q49 44 56 50 L8 50 Q15 44 16 36 C17 26 18 14 32 14 Z", c }, { d: "M12 45 Q32 49 52 45", w: thin }, { d: "M22 24 Q20 32 20 38", w: 2, ink: W.light }, ...more];
/** 体力の印。白地に赤い十字は「赤十字」の印で、法律で使えないので、薬の印はハートにする */
const heart = (x: number, y: number, r: number, c: string): Shape => { const f = (n: number, m: number): string => (x + n * r).toFixed(1) + " " + (y + m * r).toFixed(1); return { d: "M" + f(0, 1) + " Q" + f(-1.25, 0.1) + " " + f(-0.95, -0.55) + " Q" + f(-0.45, -1.15) + " " + f(0, -0.4) + " Q" + f(0.45, -1.15) + " " + f(0.95, -0.55) + " Q" + f(1.25, 0.1) + " " + f(0, 1) + " Z", c, flat: true, w: 1 }; };
const spark = (x: number, y: number, r: number, c: string = SKIN.gold): Shape => ({ d: "M" + x + " " + (y - r) + " Q" + x + " " + y + " " + (x + r) + " " + y + " Q" + x + " " + y + " " + x + " " + (y + r) + " Q" + x + " " + y + " " + (x - r) + " " + y + " Q" + x + " " + y + " " + x + " " + (y - r) + " Z", c, flat: true, w: 0 });

/** 品物の id と絵。data/gear.json・data/relics.json に足したら、ここにも足す（無いときは「？」の包みが出る） */
export const GOODS_ART: Record<string, readonly Shape[]> = {
    // ---- 武器 ----
    w1: [{ d: "M53 6 L58 11 L27 45 L19 37 Z", c: SKIN.steel }, { d: "M53 11 L25 40", w: thin }, { d: "M11 34 Q14 31 17 34 L31 48 Q34 51 30 54 Q27 56 25 52 L13 40 Q9 37 11 34 Z", c: W.iron }, { d: "M19 43 L23 47 L13 57 L8 52 Z", c: W.leather }, { d: "M12 49 L16 53 M15 46 L19 50", w: thin }, { d: "O 9 56 4 4", c: W.iron }],
    w2: [{ d: "M58 4 L60 17 L31 48 L17 34 L46 5 Z", c: W.steelBlue }, { d: "M55 9 L26 40 L22 36", w: 1.3 }, { d: "M50 9 L24 35", w: 2.2, ink: W.light }, { d: "M8 30 L14 27 L20 33 L32 45 L38 51 L34 57 L28 52 L13 37 Z", c: SKIN.gold }, { d: "M17 43 L22 48 L12 58 L7 53 Z", c: W.cloth }, { d: "O 8 57 5 5", c: SKIN.gold }, { d: "O 23 42 3.6 3.6", c: SKIN.cyan, flat: true, w: 1 }],
    w3: [{ d: "M50 13 L51 21 L47 23 L45 28 L40 30 L29 42 L21 34 Z", c: W.rust }, { d: "M46 18 L26 38", w: thin }, { d: "M15 33 L20 30 L33 43 L30 48 Z", c: W.leatherDark }, { d: "M20 41 L24 45 L14 55 L9 50 Z", c: W.leather }, { d: "M13 47 L18 51 M16 44 L21 48 M11 50 L15 54", w: 1.3, ink: W.rope }, { d: "M38 22 L41 25 M34 29 L36 31", w: 1.2, ink: D }],
    // ---- 防具 ----
    a1: [{ d: "M19 8 Q23 17 32 17 Q41 17 45 8 L56 14 Q52 24 52 32 L53 55 Q32 61 11 55 L12 32 Q12 24 8 14 Z", c: W.leather }, { d: "M32 18 L32 58", w: 1.3 }, { d: "M27 24 L37 29 M37 24 L27 29 M27 33 L37 38 M37 33 L27 38", w: 1.5, ink: W.rope }, { d: "M12 44 Q32 50 52 44 L53 50 Q32 56 12 50 Z", c: W.leatherDark }, { d: "M29 45 L36 45 L36 54 L29 54 Z", c: SKIN.gold }, { d: "M17 16 Q18 28 17 38 M47 16 Q46 28 47 38", w: thin }],
    a2: [{ d: "M19 9 Q24 18 32 18 Q40 18 45 9 L51 16 L50 40 Q48 54 32 59 Q16 54 14 40 L13 16 Z", c: W.steelBlue }, { d: "M20 9 Q7 9 4 24 Q10 30 17 27 Q19 18 20 9 Z", c: SKIN.steel }, { d: "M44 9 Q57 9 60 24 Q54 30 47 27 Q45 18 44 9 Z", c: SKIN.steel }, { d: "M32 19 L32 57", w: 1.4 }, { d: "M18 34 Q26 40 32 34 Q38 40 46 34", w: 1.4 }, { d: "M17 44 Q32 51 47 44", w: thin }, { d: "M32 21 L36 27 L32 33 L28 27 Z", c: SKIN.gold, flat: true }, { d: "M20 20 Q19 28 21 32", w: 2, ink: W.light }],
    a3: [{ d: "O 32 32 25 25", c: W.wood }, { d: "M20 10 L20 54 M32 7 L32 57 M44 10 L44 54", w: 1.3, ink: D }, { d: "O 32 32 25 25", w: 3.4, ink: W.iron }, { d: "O 32 32 25 25", w: 1.2 }, { d: "O 32 32 8 8", c: W.iron }, { d: "M28 29 Q30 27 33 27", w: 1.6, ink: W.light }, { d: "M24 17 L26 23 M39 42 L38 48 M48 25 L49 30", w: thin, ink: D }],
    // ---- アイテム：戦闘で使う ----
    i1: flask(SKIN.atk, [heart(32, 48, 6.5, W.light)]),
    b1: [{ d: "M25 14 L25 24 Q15 28 15 36 L15 56 Q32 61 49 56 L49 36 Q49 28 39 24 L39 14 Z", c: W.glass, a: 0.85 }, { d: "M16 37 Q32 33 48 37 L48 55 Q32 60 16 55 Z", c: SKIN.fire, w: 0 }, { d: "M16 37 Q32 33 48 37", w: thin }, { d: "M23 11 L41 11 L41 17 L23 17 Z", c: W.glass }, { d: "M26 4 L38 4 L38 12 L26 12 Z", c: W.cork }, { d: "M32 39 L40 47 L35 47 L35 54 L29 54 L29 47 L24 47 Z", c: W.light, flat: true, w: 1 }, { d: "M19 40 L19 50", w: 2, ink: W.light }],
    b2: [{ d: "M22 16 L42 16 L42 23 L52 28 L52 57 L12 57 L12 28 L22 23 Z", c: W.glass, a: 0.85 }, { d: "M13 33 L51 33 L51 56 L13 56 Z", c: SKIN.def, w: 0 }, { d: "M13 33 L51 33", w: thin }, { d: "M24 7 L40 7 L40 17 L24 17 Z", c: W.iron }, { d: "M32 37 Q36 39 41 39 Q41 49 32 53 Q23 49 23 39 Q28 39 32 37 Z", c: W.light, flat: true, w: 1 }, { d: "M16 37 L16 50", w: 2, ink: W.light }],
    b3: [{ d: "M23 28 L23 34 Q13 38 13 46 L14 59 L46 59 L47 46 Q47 38 37 34 L37 28 Z", c: W.bottle }, { d: "M14 47 Q30 43 46 47 L46 58 L14 58 Z", c: SKIN.fire, w: 0, a: 0.75 }, { d: "M21 25 L39 25 L39 30 L21 30 Z", c: W.bottle }, { d: "M25 26 Q24 18 31 17 L37 20 L35 26 Z", c: W.cloth }, { d: "M31 19 Q22 14 28 7 Q30 10 33 2 Q43 8 42 15 Q46 13 45 9 Q51 17 43 22 Q37 26 31 19 Z", c: SKIN.atk, flat: true }, { d: "M34 19 Q30 15 35 9 Q41 14 38 19 Z", c: SKIN.gold, flat: true, w: 0 }, { d: "M18 47 L18 55", w: 2, ink: W.light }],
    b4: [{ d: "M10 38 Q32 46 54 38 Q52 56 32 57 Q12 56 10 38 Z", c: W.wood }, { d: "M12 38 Q20 20 32 18 Q44 20 52 38 Q32 45 12 38 Z", c: SKIN.cyan, a: 0.75 }, { d: "M22 32 L23 33 M30 25 L31 26 M38 31 L39 32 M31 36 L32 37 M43 36 L44 36", w: 2, ink: W.light }, spark(32, 10, 9), spark(48, 16, 6, SKIN.cyan), spark(16, 18, 6, W.light), { d: "M17 46 Q32 52 47 46", w: thin }],
    // ---- アイテム：地図で使う（ひとり用） ----
    m1: boot(W.leather, W.moss, [{ d: "M4 22 Q12 17 15 23 Q16 28 11 27 M2 33 L14 33 M5 43 Q12 40 13 45", w: 1.7, ink: W.wind }]),
    m6: boot(W.cloth, SKIN.gold, [{ d: "M26 30 Q12 30 3 16 Q12 20 15 18 Q8 14 6 7 Q18 16 28 20 Z", c: W.light }, { d: "M10 21 Q18 25 25 26", w: thin, ink: D }, { d: "M2 42 L13 42 M5 49 L14 49", w: 1.6, ink: W.wind }]),
    m7: feather(W.wind, W.light, [{ d: "M44 52 L51 45 L58 52 M44 60 L51 53 L58 60", w: 2, ink: SKIN.gold }]),
    m8: [{ d: "M20 12 L42 7 L56 26 L52 48 L34 58 L12 50 L8 28 Z", c: SKIN.stone }, { d: "M20 12 L26 24 L8 28 M26 24 L48 22 L56 26 M48 22 L42 7", w: thin }, { d: "M20 41 L34 41 L34 47 L45 37 L34 28 L34 34 L20 34 Z", c: SKIN.cyan, flat: true }, { d: "M14 36 L16 42", w: 1.4, ink: D }],
    // ---- アイテム：地図で使う（みんな用） ----
    m3: [{ d: "M6 47 L11 55 L58 21 L53 12 Z", c: W.wood }, { d: "M53 12 Q58 14 58 21", w: thin }, { d: "M14 42 L19 49 M46 17 L51 25", w: 2.6, ink: SKIN.gold }, { d: "M25 38 L26 39 M32 33 L33 34 M39 28 L40 29", w: 4, ink: D }, { d: "M12 23 L12 8 L25 5 L25 19", w: 1.8, ink: SKIN.gold }, { d: "O 9 24 4 3", c: SKIN.gold, flat: true }, { d: "O 22 20 4 3", c: SKIN.gold, flat: true }],
    m4: [{ d: "M28 4 L36 4 L37 22 L27 22 Z", c: W.wood }, ...bell(SKIN.gold, [{ d: "M52 22 Q58 28 57 36 M12 22 Q6 28 7 36", w: 1.8, ink: W.wind }])],
    m5: [{ d: "M14 5 L50 8 L47 60 L12 57 Z", c: W.paper }, { d: "M18 9 L46 12 L44 55 L16 53 Z", w: 1.2, ink: W.cloth }, { d: "M20 25 L38 26 L38 20 L45 29 L37 36 L37 31 L20 30 Z", c: SKIN.atk, flat: true, w: 0 }, { d: "M42 43 L25 42 L25 37 L17 45 L25 52 L25 47 L42 48 Z", c: SKIN.def, flat: true, w: 0 }],
    m9: [{ d: "M22 9 Q32 -1 42 9 Q38 15 32 16 Q26 15 22 9 Z", c: W.cloth }, { d: "O 32 36 22 21", c: SKIN.gold }, { d: "M10 36 Q32 43 54 36", w: 1.5 }, { d: "M32 40 L32 55", w: 3.2, ink: D }, { d: "O 32 41 3.6 3.6", c: D, flat: true, w: 0 }, heart(32, 27, 6.5, SKIN.enemy), { d: "M16 27 Q19 21 24 19", w: 2, ink: W.light }],
    m10: [{ d: "M8 6 L56 6 L56 12 L8 12 Z", c: W.wood }, { d: "M27 12 Q32 6 37 12 L36 16 L28 16 Z", c: W.iron }, ...bell(W.bronze, [heart(32, 33, 8, SKIN.enemy)])],
    m11: pouch(W.moss, [{ d: "O 25 42 8 8", c: SKIN.gold }, { d: "O 40 44 8 8", c: SKIN.gold }, { d: "M25 38 L25 46 M40 40 L40 48", w: 1.6, ink: W.goldDark }]),
    m12: [{ d: "M8 10 L22 9 L23 30 Q26 35 33 37 Q37 40 36 46 L6 47 Q4 40 7 33 Z", c: W.leatherDark }, { d: "M6 9 Q15 6 24 8 L24 14 Q15 12 7 15 Z", c: SKIN.def }, { d: "M30 21 L45 20 L46 41 Q49 46 57 48 Q61 51 60 57 L28 58 Q26 51 29 44 Z", c: W.leather }, { d: "M28 20 Q38 17 47 19 L47 26 Q38 23 29 26 Z", c: SKIN.gold }, { d: "M39 35 L47 33 M40 40 L47 38", w: 1.3, ink: D }],
    // ---- レリック ----
    r1: [{ d: "M12 4 Q14 20 28 26 M52 4 Q50 20 36 26", w: 2, ink: W.rope }, { d: "M32 20 L50 32 L46 52 L32 61 L18 52 L14 32 Z", c: W.bronze }, { d: "M32 27 L43 35 L41 48 L32 54 L23 48 L21 35 Z", c: W.moss }, { d: "M32 32 L32 49 M26 37 L32 42 L38 37 M27 46 L32 42 L37 46", w: 1.7, ink: SKIN.gold }],
    r2: [{ d: "M4 32 Q18 10 32 10 Q46 10 60 32 Q46 54 32 54 Q18 54 4 32 Z", c: W.bronze }, { d: "M11 32 Q21 17 32 17 Q43 17 53 32 Q43 47 32 47 Q21 47 11 32 Z", c: W.light }, { d: "O 32 32 12 12", c: SKIN.atk }, { d: "M32 22 Q36 32 32 42 Q28 32 32 22 Z", c: D, flat: true, w: 0 }, { d: "O 27 27 2.4 2.4", c: W.light, flat: true, w: 0 }, { d: "M14 14 L10 8 M32 9 L32 3 M50 14 L54 8", w: 1.9 }],
    r3: [{ d: "M32 20 C49 20 54 31 54 40 C54 52 44 60 32 60 C20 60 10 52 10 40 C10 31 15 20 32 20 Z M32 28 C22 28 18 34 18 41 C18 48 24 53 32 53 C40 53 46 48 46 41 C46 34 42 28 32 28 Z", c: SKIN.gold }, { d: "M24 8 L40 8 L46 16 L32 29 L18 16 Z", c: SKIN.atk }, { d: "M18 16 L46 16 M24 8 L28 16 L32 28 M40 8 L36 16 L32 28", w: thin }, spark(52, 12, 7, W.light)],
    r4: pouch(W.leather, [{ d: "M27 14 Q14 10 15 -1 Q26 1 29 12 Z", c: SKIN.enemy }, { d: "M33 13 Q33 3 44 0 Q47 9 37 15 Z", c: W.moss }, { d: "M17 1 L27 12 M43 2 L35 13", w: thin }, { d: "M32 52 L32 38 M32 45 Q24 44 23 37 Q31 37 32 45 M32 42 Q40 41 41 34 Q33 34 32 42", w: 1.8, ink: SKIN.enemy }]),
    r5: pouch(W.sack, [{ d: "M35 34 L48 36 L46 49 L34 47 Z", c: W.cloth }, { d: "M33 37 L37 37 M46 40 L50 41 M38 32 L38 36 M42 46 L41 51 M33 44 L37 44", w: 1.5, ink: W.light }, { d: "M18 50 L24 45 M20 45 L23 50", w: 1.6, ink: D }]),
    r6: [{ d: "M30 8 L34 8 L35 50 L46 57 L18 57 L29 50 Z", c: W.bronze }, { d: "M8 18 Q32 8 56 14", w: 3, ink: SKIN.gold }, { d: "M10 18 L4 36 M10 18 L20 36 M54 14 L46 30 M54 14 L61 30", w: 1.2 }, { d: "M2 36 L22 36 Q20 45 12 45 Q4 45 2 36 Z", c: SKIN.gold }, { d: "M44 30 L63 30 Q61 39 53 39 Q46 39 44 30 Z", c: SKIN.gold }, { d: "O 12 33 5 3.4", c: SKIN.fire }, { d: "O 32 7 4 4", c: SKIN.gold }],
    r7: [{ d: "M12 14 Q32 22 52 14 L49 50 Q32 58 15 50 Z", c: W.iron }, { d: "M12 14 Q32 6 52 14 Q32 22 12 14 Z", c: D, flat: true }, { d: "M13 22 Q32 30 51 22 M15 44 Q32 52 49 44", w: 2.6, ink: SKIN.gold }, { d: "M32 28 L39 36 L32 45 L25 36 Z", c: SKIN.def }, { d: "M18 32 L19 33 M45 32 L46 33", w: 3.4 }],
    r8: feather(SKIN.def, W.light, [{ d: "M8 52 L18 46 L21 52 L12 58 Z", c: SKIN.gold }, { d: "M42 52 Q52 50 55 43 Q56 37 50 38 M44 58 L60 55", w: 1.8, ink: W.wind }]),
    r9: [{ d: "M14 22 L50 22 Q56 30 54 44 Q52 58 32 59 Q12 58 10 44 Q8 30 14 22 Z", c: W.bottle }, { d: "M12 34 L53 34 L53 49 Q32 53 11 49 Z", c: W.light }, heart(32, 42, 7, SKIN.atk), { d: "M15 13 L49 13 L50 23 L14 23 Z", c: W.cork }, { d: "M13 20 Q32 25 51 20 L51 25 Q32 30 13 25 Z", c: W.rope }],
    r10: [{ d: "O 32 32 26 26", c: SKIN.gold }, { d: "O 32 32 20 20", w: thin }, { d: "M32 32 Q20 30 22 21 Q31 18 32 32 Q33 18 42 21 Q44 30 32 32 Q44 34 42 42 Q33 45 32 32 Q31 45 22 42 Q20 34 32 32 Z", c: SKIN.enemy }, { d: "M32 32 Q34 42 39 49", w: 1.7 }, { d: "M13 24 Q17 14 26 10", w: 2, ink: W.light }],
    r11: [{ d: "M16 6 L48 6 L48 12 L16 12 Z", c: W.bronze }, { d: "M19 12 L45 12 Q45 25 34 32 L30 32 Q19 25 19 12 Z", c: W.glass, a: 0.85 }, { d: "M23 20 Q32 17 41 20 Q39 27 33 31 L31 31 Q25 27 23 20 Z", c: SKIN.gold, w: 0 }, { d: "M30 32 L34 32 Q39 36 42 42 L36 40 L34 47 L28 43 L20 50 Q21 38 30 32 Z", c: W.glass, a: 0.85 }, { d: "M14 58 Q28 48 45 58 Z", c: SKIN.gold }, { d: "M46 46 L54 43 L52 53 Z", c: W.glass, a: 0.85 }, { d: "M32 34 L32 44", w: 1.4, ink: SKIN.gold }],
};
/** 絵がある品物の id（金貨も入れる） */
export const GOODS_IDS: readonly string[] = ["coin", ...Object.keys(GOODS_ART)];
const UNKNOWN: readonly Shape[] = [...pouch(W.sack, []), { d: "M25 36 Q26 30 32 30 Q39 31 38 37 Q36 41 32 43 L32 47 M32 52 L32 53", w: 2.8 }];

/** 金貨 */
export const COIN: readonly Shape[] = [{ d: "O 32 32 24 24", c: SKIN.gold, w: 3 }, { d: "O 32 32 17 17", w: 2, ink: W.goldDark }, { d: "M32 22 L32 42 M26 27 L38 27 M26 34 L38 34", w: 3, ink: W.goldDark }];

const kept = new Map<string, string>();
const DENSITY = 3;                       // 絵の細かさ（64 の升目の何倍で描いて、とっておくか）

/** 形を1枚の絵にして、とっておく（画面は操作のたびに作り直すので、毎回は描かない） */
export function artUrl(key: string, shapes: readonly Shape[], w = 64, h = 64, density = DENSITY, line = 1.7): string
{
    const have = kept.get(key);
    if (have !== undefined) return have;
    const cv = document.createElement("canvas"), pad = 4; cv.width = (w + pad * 2) * density; cv.height = (h + pad * 2) * density;
    const ctx = cv.getContext("2d");
    if (!ctx) return "";
    ctx.scale(density, density); ctx.translate(pad, pad);
    drawShapes(ctx, shapes, seeded(...[...key].map(c => c.charCodeAt(0))), Math.max(w, h), line);
    const url = cv.toDataURL(); kept.set(key, url);
    return url;
}

/** 品物の絵（id は gear.json・relics.json のもの） */
export const goodsImg = (id: string, size: number, extra = ""): string => '<img alt="" draggable="false" src="' + artUrl("g:" + id, id === "coin" ? COIN : GOODS_ART[id] ?? UNKNOWN) + '" style="width:' + size + "px;height:" + size + "px;pointer-events:none;" + extra + '">';
