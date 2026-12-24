// 錬成陣（カードの合成で、カードの後ろに描かれる輪）。仮の見た目。
// 図は、昔の錬金術の本にある形だけで組む：円の中に三角・四角・円（賢者の石の図）、三角の角に硫黄・水銀・塩の記号。よその作品の陣には似せない。
// 線は地図のマークと同じ筆の線。色は付けず（currentColor）、動かす側が決める。
import { Pt, Rand } from "./mapshape";
import { brush } from "./marks";

const R = 146, IN = 134, NODE = 19;      // 外の輪・内の輪・記号の丸の半径
const polar = (deg: number, r: number): Pt => [Math.cos(deg * Math.PI / 180) * r, Math.sin(deg * Math.PI / 180) * r];
const arc = (from: number, to: number, r: number, c: Pt = [0, 0]): Pt[] => Array.from({ length: 13 }, (_, i) => { const p = polar(from + (to - from) * i / 12, r); return [c[0] + p[0], c[1] + p[1]] as const; });

/** 記号の線（まん中が 0,0）。硫黄＝三角と十字、水銀＝角のある丸と十字、塩＝横線の入った丸 */
const SIGNS: readonly (readonly (readonly Pt[])[])[] = [
    [[[0, -10], [8, 3], [-8, 3], [0, -10]], [[0, 3], [0, 12]], [[-5, 7.5], [5, 7.5]]],
    [arc(-90, 280, 5), [[-5, -11], [-3, -7], [0, -5.5], [3, -7], [5, -11]], [[0, 5], [0, 13]], [[-4.5, 9], [4.5, 9]]],
    [arc(-90, 280, 8.5), [[-8.5, 0], [8.5, 0]]],
];

/** 子の並びは、描く順（外の輪 → 内の輪と目盛り → 三角・四角・円 → 記号）。1つずつ見せると、描いているように見える */
export function circleSvg(rand: Rand): string
{
    const line = (pts: readonly Pt[], w: number, shake = 0.4): string => brush(pts, w, rand, shake), path = (d: string): string => '<path d="' + d + '"/>', out: string[] = [];
    for (let i = 0; i < 10; i++) out.push(path(line(arc(i * 36 - 91, i * 36 - 53, R), 4)));
    for (let i = 0; i < 6; i++)
    {
        const ticks = [0, 1, 2, 3, 4].map(k => { const a = i * 60 - 84 + k * 12; return line([polar(a, IN + 2), polar(a + 0.6, R - (k % 2 ? 2 : 5))], 2, 0.2); }).join("");
        out.push(path(line(arc(i * 60 - 92, i * 60 - 28, IN), 2.2) + ticks));
    }
    const tri = [-90, 30, 150].map(a => polar(a, IN)), box: Pt[] = [[-44, -44], [44, -44], [44, 44], [-44, 44]];
    tri.forEach((p, i) => out.push(path(line([p, tri[(i + 1) % 3] as Pt], 3.2))));
    out.push(path(box.map((p, i) => line([p, box[(i + 1) % 4] as Pt], 2.6)).join("")), path(line(arc(-90, 280, 41), 2.6)));
    tri.forEach((p, i) => out.push('<g transform="translate(' + p[0].toFixed(1) + " " + p[1].toFixed(1) + ')"><circle r="' + NODE + '" class="hole"/>' + path(line(arc(-100, 272, NODE), 2.6) + (SIGNS[i] ?? []).map(s => line(s, 2.2, 0.2)).join("")) + "</g>"));
    return '<svg width="340" height="340" viewBox="-170 -170 340 340" fill="currentColor">' + out.join("") + "</svg>";
}

/** 特別な合成（レシピ）だけに出る、外側の大きな輪。colors を順にぬり、つなぎ目に菱形の飾りを置く。逆向きに回す */
export function outerSvg(rand: Rand, colors: readonly string[]): string
{
    const r = 178, n = colors.length * 2, step = 360 / n, out: string[] = [];
    for (let i = 0; i < n; i++)
    {
        const a = i * step - 90, c = polar(a, r), d = i % 2 ? 6 : 10, gem = [polar(a, r + d * 1.5), polar(a + d * 0.32, r), polar(a, r - d * 1.5), polar(a - d * 0.32, r)];
        out.push('<g fill="' + colors[i % colors.length] + '"><path d="' + brush(arc(a + 5, a + step - 5, r), 3.4, rand, 0.4) + brush(arc(a + 9, a + step - 9, r - 9), 1.8, rand, 0.3) + '"/><path d="M' + gem.map(p => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + 'Z"/><circle cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="' + d * 0.28 + '" class="hole"/></g>');
    }
    return '<svg width="420" height="420" viewBox="-210 -210 420 420">' + out.join("") + "</svg>";
}
