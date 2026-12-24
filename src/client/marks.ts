// 地図のマーク（戦闘・宝箱など）と、戦闘の状態異常のマークを、手で描いたように作る。地図・凡例・メモの印で、同じ絵を使う。
// 太さがそろった線はアイコンに見えるので、1本ずつ、太さがゆれて端が細くなる筆の線にする。色は、線から少しはみ出した淡い塗り。
// 描く人の手が毎回少し違うように、seed を変えると、同じマークでも線のゆれと傾きが変わる。
import { Pt, Rand, seeded } from "./mapshape";
import { Pen } from "./mappen";
import { SKIN } from "./skin";

const f1 = (n: number): string => n.toFixed(1);

/** 筆の線1本を、塗りつぶす形（SVG の path）にする。w＝太さ、shake＝ふるえ、step＝点の細かさ、slow＝ふるえの細かさ（小さいほど、ゆったりした線） */
export function brush(pts: readonly Pt[], w: number, rand: Rand, shake = 0.35, step = 1.7, slow = 1): string
{
    const p = Pen.smooth(pts, step), n = p.length, h1 = rand() * 6.3, h2 = rand() * 6.3, h3 = rand() * 6.3, l: string[] = [], r: string[] = [];
    if (n < 2) return "";
    const heavy = 0.25 + rand() * 0.5;      // 筆を押しつけた所（いちばん太い所）
    for (let i = 0; i < n; i++)
    {
        const a = p[Math.max(0, i - 1)] as Pt, b = p[Math.min(n - 1, i + 1)] as Pt, q = p[i] as Pt, k = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / (n - 1);
        const nx = -(b[1] - a[1]) / k, ny = (b[0] - a[0]) / k, o = Math.sin(i * 0.55 * slow + h1) * shake + Math.sin(i * 1.7 * slow + h3) * shake * 0.35;
        const press = (0.62 + 0.55 * Math.exp(-(((t - heavy) / 0.35) ** 2))) * (0.88 + 0.2 * Math.sin(i * 1.1 + h2)) * Math.min(1, 0.45 + Math.min(t, 1 - t) * 5), d = w * press / 2;
        l.push(f1(q[0] + nx * (o + d)) + " " + f1(q[1] + ny * (o + d))); r.push(f1(q[0] + nx * (o - d)) + " " + f1(q[1] + ny * (o - d)));
    }
    return "M" + l.join("L") + "L" + r.reverse().join("L") + "Z";
}

/** 閉じた形を、筆でぐるっとなぞる。始まりと終わりはぴったり合わず、少し行き過ぎる。grow＝形より外へ出す量 */
export function loop(pts: readonly Pt[], w: number, rand: Rand, turns = 1.08, grow = 0, shake = 0.5): string
{
    const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n, start = Math.floor(rand() * n), total = Math.round(n * turns), drift = 0.5 + rand();
    const q: Pt[] = Array.from({ length: total + 1 }, (_, i) =>
    {
        const [x, y] = pts[(start + i) % n] as Pt, d = Math.hypot(x - cx, y - cy) || 1, g = grow + drift * (i / total * 2 - 1);
        return [x + (x - cx) / d * g, y + (y - cy) / d * g] as const;
    });
    return brush(q, w, rand, shake, 2.6, 0.45);
}

/** 24×24 の中の絵。fill＝淡い塗り、line＝線（太さを省くと 1.7）、wash＝塗りの濃さ（省くと 0.55） */
interface Art { wash?: number; fill?: readonly { c: string; p: readonly Pt[] }[]; line: readonly { p: readonly Pt[]; w?: number }[] }
const L = (...n: number[]): Pt[] => Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2] as number, n[i * 2 + 1] as number] as const);

const ART: Record<string, Art> = {
    // 交差した剣：刃・つば・握り
    fight: {
        fill: [{ c: SKIN.steel, p: L(3, 3, 6.5, 4, 16.5, 14.5, 14.5, 16.5, 4, 6.5) }, { c: SKIN.steel, p: L(21, 3, 17.5, 4, 7.5, 14.5, 9.5, 16.5, 20, 6.5) }],
        line: [{ p: L(20.8, 3, 14, 10.2, 8, 16), w: 2.1 }, { p: L(3.2, 3, 10, 10, 16, 16), w: 2.1 }, { p: L(12.6, 18.6, 15.8, 16, 18.6, 12.6), w: 2 }, { p: L(5.4, 12.6, 8, 16, 11.4, 18.8), w: 2 }, { p: L(16.4, 16.4, 20.6, 20.8), w: 2.9 }, { p: L(7.6, 16.4, 3.4, 20.8), w: 2.9 }],
    },
    // 帯と錠のついた木の箱。ふたは少し開きかけ
    chest: {
        fill: [{ c: SKIN.wood, p: L(3.5, 11, 20.5, 11.6, 20, 20, 4, 19.6) }, { c: SKIN.woodLight, p: L(3.2, 10.6, 5, 5.6, 12, 4, 19, 5.8, 20.8, 11) }, { c: SKIN.gold, p: L(10, 10, 14.2, 10, 14, 14.6, 10.2, 14.6) }],
        line: [{ p: L(3.4, 11.2, 4, 7.4, 7, 4.8, 12, 4.2, 17, 4.9, 20.2, 7.6, 20.8, 11.4), w: 1.8 }, { p: L(2.6, 11, 12, 11.5, 21.4, 11.2), w: 1.9 }, { p: L(3.7, 11.4, 4.1, 19.8), w: 1.8 }, { p: L(20.4, 11.4, 20, 20), w: 1.8 }, { p: L(3.4, 19.8, 12, 20.4, 20.8, 19.7), w: 2 }, { p: L(7.6, 5.2, 7.4, 10.8), w: 1 }, { p: L(16.4, 5.2, 16.7, 10.8), w: 1 }, { p: L(10, 10.4, 10.2, 14.8, 14, 14.8, 14.2, 10.4), w: 1.3 }],
    },
    // たき火：外の炎・中の炎・組んだまき
    rest: {
        fill: [{ c: SKIN.fire, p: L(12.4, 2.6, 15.6, 7.6, 18, 11.4, 16.6, 16, 12, 17.6, 7.4, 16, 6, 11.8, 8.8, 8, 10.4, 7.4) }, { c: SKIN.gold, p: L(12.2, 9.6, 14.4, 13, 12.2, 16.8, 9.8, 13.6) }],
        line: [{ p: L(9.6, 16.6, 6.4, 13.6, 7, 9.6, 9.4, 7, 10.6, 9, 11.4, 5.6, 12.6, 2.4), w: 1.7 }, { p: L(12.6, 2.4, 14, 6, 17, 9, 17.8, 13, 14.8, 16.6), w: 1.8 }, { p: L(11.2, 16, 10.4, 13.4, 12.2, 10.4, 13.8, 13.4, 13, 16), w: 1.1 }, { p: L(4, 17.4, 12, 19.6, 20, 21.4), w: 2.5 }, { p: L(20, 17.2, 12.4, 19.4, 4.2, 21.6), w: 2.5 }],
    },
    // 床から突き出たとげ。片側に影の線
    trap: {
        fill: [{ c: SKIN.stone, p: L(2.6, 19.4, 6.4, 7, 9.4, 19) }, { c: SKIN.stone, p: L(8.4, 19.2, 12.4, 3.4, 16, 19) }, { c: SKIN.stone, p: L(15, 19, 18.4, 8, 21.6, 19.4) }],
        line: [{ p: L(3, 19, 5, 12.6, 6.6, 6.8), w: 1.7 }, { p: L(6.6, 6.8, 8, 13, 9, 18.6), w: 1.7 }, { p: L(8.8, 18.8, 10.8, 10, 12.4, 3.2), w: 1.8 }, { p: L(12.4, 3.2, 14.4, 11, 15.6, 18.8), w: 1.8 }, { p: L(15.4, 18.8, 17.2, 12.6, 18.4, 7.8), w: 1.7 }, { p: L(18.4, 7.8, 20, 13.6, 21.2, 18.8), w: 1.7 }, { p: L(1.8, 20, 8, 19.6, 15, 20.4, 22.4, 19.8), w: 2 }, { p: L(12.8, 9, 13.2, 17), w: 0.9 }, { p: L(6.9, 12, 7.1, 17.4), w: 0.8 }, { p: L(18.7, 12.4, 19, 17.4), w: 0.8 }],
    },
    // 大きく書きなぐった「？」
    mystery: { line: [{ p: L(6.8, 8.4, 8, 4.8, 12, 3, 16.4, 4.6, 17, 8.4, 14.2, 11.4, 12.2, 13.4, 11.9, 16.2), w: 2.9 }, { p: L(11.2, 19.6, 12.4, 20.2, 12.9, 21.2), w: 3.2 }] },
    // 口をしばった金袋と、こぼれた硬貨
    shop: {
        fill: [{ c: SKIN.woodLight, p: L(8.6, 9.6, 13.6, 9.6, 17.2, 14, 17.6, 18.4, 15, 21, 6.4, 21, 3.4, 18.4, 4.6, 13.6) }, { c: SKIN.woodLight, p: L(9, 8, 6.4, 2.6, 11, 4, 16, 2.6, 13.4, 8) }, { c: SKIN.gold, p: L(17.4, 16, 20.6, 15.2, 22.8, 17.6, 21.6, 20.8, 18.2, 21.2, 16.4, 19) }],
        line: [{ p: L(8.8, 9.4, 4.6, 13.2, 2.8, 17.6, 5, 21, 10, 21.6, 15, 21.2), w: 2.3 }, { p: L(13.6, 9.4, 16.6, 12.2, 17.6, 14.6), w: 2.3 }, { p: L(7, 9.2, 11.2, 8.4, 15.6, 9.4), w: 2.6 }, { p: L(8.8, 8.2, 5.6, 2.4), w: 2 }, { p: L(5.8, 2.6, 8.6, 3.8, 11.2, 2.2, 13.8, 3.8, 16.8, 2.4), w: 1.9 }, { p: L(16.6, 2.6, 13.8, 8.2), w: 2 }, { p: L(16.6, 19, 16.8, 16.4, 19.4, 15, 22, 16.6, 22.2, 19.6, 19.8, 21.4, 17, 20.2), w: 1.8 }, { p: L(8, 13, 7, 16.8), w: 1.2 }],
    },
    // 牙のある頭の骨
    boss: {
        wash: 0.28,
        fill: [{ c: SKIN.ink, p: L(4.6, 10, 6, 5, 12, 2.8, 18, 5, 19.4, 10, 17.6, 15, 15.6, 18, 8.4, 18, 6.4, 15) }],
        line: [{ p: L(7.6, 16.2, 4.6, 13.4, 4.2, 8.6, 7.2, 4.4, 12, 2.8, 16.8, 4.4, 19.8, 8.6, 19.4, 13.4, 16.4, 16.2), w: 1.9 }, { p: L(7.6, 16, 8, 21.4, 9.8, 18, 11, 20.2, 12, 18, 13.2, 20.2, 14.4, 18, 16, 21.4, 16.4, 16), w: 1.6 }, { p: L(7.4, 10.6, 9.2, 9.4, 10.4, 11, 9, 12.4, 7.8, 11.2), w: 2.3 }, { p: L(16.6, 10.6, 14.8, 9.4, 13.6, 11, 15, 12.4, 16.2, 11.2), w: 2.3 }, { p: L(12, 13, 11.4, 14.8), w: 1.3 }, { p: L(13.4, 3.4, 12.6, 5.4, 13.8, 6.8), w: 0.9 }],
    },
    // 済み（安全）：勢いよく払ったチェック
    safe: { line: [{ p: L(4.6, 12.4, 7.4, 14.6, 9.6, 18.8), w: 2.7 }, { p: L(9.4, 18.8, 13, 11.4, 20.6, 4.2), w: 2.6 }] },
    danger: { line: [{ p: L(12.4, 3.4, 7.6, 11.6, 3, 19.8), w: 1.9 }, { p: L(2.8, 19.6, 12, 20.4, 21.4, 19.8), w: 2 }, { p: L(21, 20, 16.8, 11.4, 12, 3.2), w: 1.9 }, { p: L(12.3, 8.2, 12.1, 11, 12, 14.8), w: 2.5 }, { p: L(11.2, 17, 12, 17.5, 13, 17.4), w: 2.6 }] },
    // 旗。布が風でたわむ
    rally: {
        fill: [{ c: SKIN.gold, p: L(7, 4, 12, 5.4, 19.8, 4.6, 17, 8.6, 19.6, 12.6, 12, 12.2, 7.2, 12.6) }],
        line: [{ p: L(6.6, 2.6, 7, 12, 6.4, 21.6), w: 2.3 }, { p: L(7, 4, 12, 5.6, 20.2, 4.4), w: 1.7 }, { p: L(20, 4.4, 16.8, 8.6, 19.8, 12.8), w: 1.6 }, { p: L(19.8, 12.8, 13, 12, 7, 12.8), w: 1.7 }],
    },
    // ここから状態異常（ails.ts）。20px ほどで使うので、線を少なく、塗りを濃くして、形と色で見分ける
    // 出血：血のしずく
    bleed: {
        wash: 0.95,
        fill: [{ c: SKIN.ail.bleed, p: L(12, 2.6, 15.4, 8.6, 18.4, 14, 16.8, 19.2, 12, 21.4, 7.2, 19.2, 5.6, 14, 8.6, 8.6) }],
        line: [{ p: L(12.2, 2.2, 8.4, 8.8, 5.4, 14.2, 7, 19.4, 12, 21.6), w: 1.9 }, { p: L(12, 21.6, 17, 19.4, 18.6, 14.2, 15.6, 8.6, 12.2, 2.2), w: 1.9 }, { p: L(8.8, 14.2, 9.4, 17, 11.4, 18.4), w: 1.7 }],
    },
    // 毒：泡の立つ、丸いびん
    poison: {
        wash: 0.95,
        fill: [{ c: SKIN.ail.poison, p: L(6, 13, 12, 12.2, 18, 13, 18.4, 17, 15.4, 20.6, 8.6, 20.6, 5.6, 17) }],
        line: [{ p: L(9.8, 5.2, 9.8, 9.6, 6.2, 12.8, 5.4, 17, 8.4, 21, 12, 21.6), w: 1.9 }, { p: L(12, 21.6, 15.6, 21, 18.6, 17, 17.8, 12.8, 14.2, 9.6, 14.2, 5.2), w: 1.9 }, { p: L(8.2, 4.8, 12, 5.2, 15.8, 4.8), w: 2.2 }, { p: L(9.2, 16.4, 10, 16.8, 10.8, 16.4), w: 2.6 }, { p: L(13.6, 18.2, 14.2, 18.5, 14.8, 18.2), w: 2 }, { p: L(17.6, 6.2, 18.4, 6.6, 19.2, 6.2), w: 2.8 }, { p: L(20, 2.2, 20.6, 2.5, 21.2, 2.2), w: 2.1 }],
    },
    // 弱体：折れた剣。先が折れて、上へ飛ぶ。小さいと線の色ばかりになるので、線を細くして塗りを見せる
    weak: {
        wash: 1,
        fill: [{ c: SKIN.ail.weak, p: L(5.8, 15.2, 10.6, 9.8, 12, 12.4, 14.4, 12, 14.6, 13.4, 8.8, 18.4) }, { c: SKIN.ail.weak, p: L(14.4, 7.2, 21, 0.8, 19.6, 10.2) }],
        line: [{ p: L(5.8, 15.2, 10.8, 9.6), w: 1.3 }, { p: L(8.8, 18.4, 14.8, 13.4), w: 1.3 }, { p: L(10.8, 9.6, 12, 12.4, 14.8, 11.6), w: 1.1 }, { p: L(14.2, 7.2, 21.4, 0.4), w: 1.4 }, { p: L(21.4, 0.4, 19.6, 10.4), w: 1.4 }, { p: L(19.6, 10.4, 17, 9.6, 16.6, 7.8, 14.2, 7.2), w: 1.1 }, { p: L(3.2, 12.8, 7, 17, 11.4, 20.8), w: 2.2 }, { p: L(6.4, 17.6, 2.2, 22), w: 2.8 }],
    },
    // しびれ：稲妻
    stun: {
        wash: 0.95,
        fill: [{ c: SKIN.ail.stun, p: L(12.8, 2.2, 6, 12.8, 10.8, 13, 8.8, 21.6, 18, 10, 13.2, 9.6, 16.8, 2.6) }],
        line: [{ p: L(12.8, 2.2, 9.4, 7.6, 6, 12.8), w: 1.8 }, { p: L(6, 12.8, 10.9, 13), w: 1.7 }, { p: L(10.9, 13, 8.8, 21.8), w: 1.8 }, { p: L(8.8, 21.8, 13.6, 16, 18.2, 10), w: 1.8 }, { p: L(18.2, 10, 13.2, 9.6), w: 1.7 }, { p: L(13.2, 9.6, 16.8, 2.6), w: 1.8 }, { p: L(16.8, 2.4, 12.8, 2.2), w: 1.7 }],
    },
    // 隙：まん中から割れた盾
    vuln: {
        wash: 0.95,
        fill: [{ c: SKIN.ail.vuln, p: L(10.6, 3.6, 4.4, 5, 5, 13.2, 10.2, 20.6, 8.8, 15.6, 11.4, 12.4, 8.2, 8.6) }, { c: SKIN.ail.vuln, p: L(14.2, 3.2, 19.8, 4.8, 19.2, 13.2, 13, 21.4, 12.4, 16.2, 15, 12.2, 11.8, 8.4) }],
        line: [{ p: L(10.8, 3.4, 4.2, 5, 4.8, 13.2, 10.2, 20.8), w: 1.9 }, { p: L(10.2, 20.8, 8.8, 15.6, 11.4, 12.4, 8.2, 8.6, 10.8, 3.4), w: 1.4 }, { p: L(14.2, 3, 20, 4.8, 19.4, 13.2, 13, 21.6), w: 1.9 }, { p: L(13, 21.6, 12.4, 16.2, 15, 12.2, 11.8, 8.4, 14.2, 3), w: 1.4 }],
    },
    avoid: { line: [{ p: L(15.6, 4, 9, 3.6, 4, 8.6, 4.2, 15.6, 9.4, 20.4, 16, 19.6, 20.4, 14.4, 19.6, 8, 14.6, 3.6, 11, 3.2), w: 2.2 }, { p: L(5.6, 5.8, 12, 12, 18.8, 18.4), w: 2.2 }] },
};

/** 作った絵のとっておき（画面は操作のたびに作り直すので、同じ線を何度も計算しない） */
const cache = new Map<string, string>();
const VARIANTS = 6;      // 同じマークの描き分けの数

/** マークの絵。seed で線のゆれと傾きが変わる。plain＝塗りなし（色のついた紙片の上に置くとき） */
export function markSvg(m: string, size: number, seed = 0, plain = false): string
{
    const v = seed % VARIANTS, key = m + v + plain;
    let body = cache.get(key);
    if (body === undefined)
    {
        const art = ART[m], rand = seeded(m.length, m.charCodeAt(0), m.charCodeAt(1), v), j = (): number => (rand() - 0.5) * 1.1;
        const wash = plain ? "" : (art?.fill ?? []).map(({ c, p }) => { const dx = j(), dy = j(); return '<path d="M' + Pen.smooth([...p, p[0] as Pt], 2.5).map(([x, y]) => f1(x + dx + j() * 0.3) + " " + f1(y + dy + j() * 0.3)).join("L") + 'Z" fill="' + c + '" opacity="' + (art?.wash ?? 0.55) + '"/>'; }).join("");
        const ink = (art?.line ?? []).map(({ p, w }) => '<path d="' + brush(p.map(([x, y]) => [x + j() * 0.5, y + j() * 0.5] as const), w ?? 1.7, rand) + '"/>').join("");
        body = '<g transform="rotate(' + f1((rand() - 0.5) * 13) + ' 12 12)">' + wash + '<g fill="' + SKIN.ink + '">' + ink + "</g></g>";
        cache.set(key, body);
    }
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" style="display:block;pointer-events:none;overflow:visible">' + body + "</svg>";
}

/** メモの印：はさみで切った色紙を貼ったような紙片。ふちは、書いた人の色 */
export function scrap(m: string, size: number, color: string, frame: string, seed: number): string
{
    const rand = seeded(seed, m.length, 77), j = (): number => (rand() - 0.5) * 4.5;
    const c = L(2.5 + j(), 3 + j(), 25.5 + j(), 2.5 + j(), 25 + j(), 25.5 + j(), 3 + j(), 25 + j()), sides = c.flatMap((p, i) => { const q = c[(i + 1) % 4] as Pt; return [p, [(p[0] + q[0]) / 2 + j() * 0.2, (p[1] + q[1]) / 2 + j() * 0.2] as const]; });
    const path = "M" + sides.map(([x, y]) => f1(x) + " " + f1(y)).join("L") + "Z";
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 28 28" style="display:block;overflow:visible"><g transform="rotate(' + f1((rand() - 0.5) * 16) + ' 14 14)"><path d="' + path + '" transform="translate(1.2 1.8)" fill="' + SKIN.dark + '" opacity=".6"/><path d="' + path + '" fill="' + color + '"/><path d="' +
        sides.filter((_, i) => i % 2 === 0).map((p, i) => brush([p, sides[i * 2 + 1] as Pt, sides[(i * 2 + 2) % 8] as Pt], 3.4, rand, 0.3, 3)).join("") + '" fill="' + frame + '"/><g transform="translate(4 4) scale(.84)">' + markSvg(m, 24, seed, true) + "</g></g></svg>";
}

/** 人の駒：木の駒を、筆でさっと描いた形。原点は足もと。凡例でも同じ絵を使う */
export function pawnMark(color: string): string
{
    const key = "pawn" + color, kept = cache.get(key);
    if (kept !== undefined) return kept;
    const rand = seeded(color.charCodeAt(1), color.charCodeAt(3), 61), head = L(0.6, -22.4, 4, -20.8, 5.2, -17.4, 3, -13.6), body = L(3, -13.6, 4.2, -8, 7.6, -1.4, 3, 0.6, -3.4, 0.4, -7.6, -1.2, -4.6, -7.6, -3, -13.4), back = L(-3, -13.4, -5.4, -16.8, -4.2, -20.8, 0.6, -22.4);
    const shape = "M" + Pen.smooth([...head, ...body.slice(1), ...back.slice(1)], 1.6).map(([x, y]) => f1(x) + " " + f1(y)).join("L") + "Z";
    const s = '<ellipse cx="1" cy="0.4" rx="8.5" ry="2.4" fill="' + SKIN.dark + '" opacity=".55"/><path d="' + shape + '" fill="' + color + '"/><g fill="' + SKIN.dark + '">' + [head, body, back].map(p => '<path d="' + brush(p, 2.6, rand, 0.25, 1.6) + '"/>').join("") + '</g><g fill="' + SKIN.onColor + '" opacity=".75"><path d="' + brush(L(-1.6, -19.4, -2.4, -17), 1.5, rand, 0.1, 1) + '"/><path d="' + brush(L(-1.4, -11, -2.6, -6, -4, -2.8), 1.5, rand, 0.2, 1.4) + '"/></g>';
    cache.set(key, s);
    return s;
}

/** ボスの方向の矢印（右向き）。赤えんぴつで書き足した感じ。from＝書きはじめの x */
export function arrowMark(from: number): string
{
    const lines = [L(from, 0.6, from + 8, -0.5, from + 16, 0), L(from + 8.5, -7.5, from + 12.5, -3.6, from + 17, 0), L(from + 17, 0, from + 12.5, 3.8, from + 8, 7.4)];
    return [[SKIN.dark, 6], [SKIN.atk, 3.1]].map(([c, w]) => { const rand = seeded(from, 71); return '<g fill="' + c + '">' + lines.map(p => '<path d="' + brush(p, w as number, rand, 0.3) + '"/>').join("") + "</g>"; }).join("");
}
